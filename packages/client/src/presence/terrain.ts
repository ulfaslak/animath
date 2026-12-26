import {
	MAX_AREA_SIDE,
	MAX_CLEAR_TILES,
	MAX_WIRE_CHUNK,
	WorldEdits,
	chunkOf,
	chunksOf,
	type ChunkArea,
	type ChunkRef,
	type ClientMessage,
	type GridPos,
	type LandId,
	type PlaceEdits,
	type ServerMessage
} from '@mathgame/engine';

/**
 * The shared landscape, from the page's side ([[ARCHITECTURE]] § The shared
 * landscape). Two streams on the presence socket, one message of each under
 * way at a time, so neither ever floods the server:
 *
 * - **Telling** (`clear`): what this page's kid cleared. Everything the game
 *   holds is told once a page, every world of it, and every clearing after
 *   that as it happens; what the server has not confirmed (`kept`) is told
 *   again when the socket is back. So nothing has to be remembered about what
 *   was sent: a save from before sharing and a day offline are told the same
 *   way, and the server joins what it is told as a union.
 * - **Asking** (`look`): what the players changed in the chunks round the
 *   kid, before they come on screen, and under the whole map while it is
 *   open. Known chunks are asked for again after `STALE_MS`, which mends
 *   whatever was missed; after that the server says each change live.
 *
 * What comes back goes to the authority (`share-clearings`), which decides.
 */

/** Chunks known round the kid's own, each way: one more than are drawn. */
export const NEAR = 3;
/** Known chunks near the kid are asked for again after this long. */
export const STALE_MS = 120_000;
/** An answer that takes longer is not coming (a database that is away): asked or told again. */
export const ANSWER_MS = 10_000;
/** A clearing told within this long of being made is `fresh`. */
const FRESH_MS = 10_000;
/** The most characters of tiles in one `clear`: with the rest of it, under `MAX_MESSAGE_BYTES`. */
const MAX_CELLS_LENGTH = 3_500;

interface Place {
	land: LandId;
	world: number;
}

export interface TerrainDeps {
	send(message: ClientMessage): boolean;
	/** What the server said was cleared: `area`'s chunks whole, or tiles cleared just now. */
	apply(place: Place, cleared: readonly string[], area?: ChunkArea): void;
	/** Milliseconds. */
	now(): number;
}

const placeKey = (p: Place): string => `${p.land}:${p.world}`;
const chunkKey = (c: ChunkRef): string => `${c.cx},${c.cy}`;
const onWire = (c: ChunkRef): boolean =>
	Math.abs(c.cx) <= MAX_WIRE_CHUNK && Math.abs(c.cy) <= MAX_WIRE_CHUNK;

export class TerrainSync {
	private place: Place | null = null;
	/** The chunks of this place the server has said, and when. */
	private known = new Map<string, number>();
	private asked: { area: ChunkArea; left: Set<string>; at: number } | null = null;
	/** What the kid cleared that the server has not confirmed, by place. */
	private untold = new Map<string, { place: Place; edits: WorldEdits }>();
	/** Clearings made a moment ago, in this place. */
	private fresh: { pos: GridPos; at: number }[] = [];
	private telling: { n: number; key: string; edits: WorldEdits; at: number } | null = null;
	private tellAgainAt = 0;
	private n = 0;

	constructor(private readonly deps: TerrainDeps) {}

	/** A game under way in `place`, having cleared `own` itself. */
	begin(place: Place, own: readonly PlaceEdits[]): void {
		this.untold.clear();
		this.telling = null;
		for (const p of own) this.owe(p, WorldEdits.decode(p.edits));
		this.moveTo(place);
	}

	/** Another land or world: nothing of it is known. */
	moveTo(place: Place): void {
		this.place = place;
		this.fresh = [];
		this.forget();
	}

	/** A new socket: the server may have changes this page never heard of. */
	connected(): void {
		this.forget();
		this.telling = null;
		this.tellAgainAt = 0;
	}

	/** The kid cleared `pos`; the chunks `regrown` were let go of, so they are asked for again. */
	cleared(pos: GridPos, regrown: readonly ChunkRef[]): void {
		if (!this.place) return;
		this.owe(this.place, WorldEdits.none.with(pos));
		this.fresh.push({ pos, at: this.deps.now() });
		for (const c of regrown) this.known.delete(chunkKey(c));
	}

	/** Whether the chunk holding `pos` is as the server says it is. */
	knows(pos: GridPos): boolean {
		return this.known.has(chunkKey(chunkOf(pos)));
	}

	receive(m: ServerMessage): void {
		switch (m.t) {
			case 'kept': {
				const told = this.telling;
				if (told?.n !== m.n) return;
				this.telling = null;
				if (m.wait !== undefined) {
					this.tellAgainAt = this.deps.now() + m.wait;
					return;
				}
				const owed = this.untold.get(told.key);
				if (!owed) return;
				owed.edits = owed.edits.minus(told.edits);
				if (owed.edits.size === 0) this.untold.delete(told.key);
				return;
			}
			case 'marks': {
				if (!this.isHere(m)) return;
				const now = this.deps.now();
				for (const c of chunksOf(m.area)) {
					this.known.set(chunkKey(c), now);
					this.asked?.left.delete(chunkKey(c));
				}
				if (this.asked?.left.size === 0) this.asked = null;
				this.deps.apply(this.place!, m.marks.cleared ?? [], m.area);
				return;
			}
			case 'marked':
				if (this.isHere(m) && m.marks.cleared) this.deps.apply(this.place!, m.marks.cleared);
		}
	}

	/**
	 * Once a frame while the socket is on, after the page said where it is.
	 * `at`: where the kid stands, and where they are about to be put. `map`:
	 * the chunks on the whole map while it is open.
	 */
	update(at: readonly GridPos[], map: () => readonly ChunkRef[]): void {
		if (!this.place) return;
		const now = this.deps.now();
		this.tell(now);
		if (this.asked && now - this.asked.at > ANSWER_MS) this.asked = null;
		if (this.asked) return;
		const area = this.wanted(at, now) ?? this.wantedOnMap(map());
		if (!area) return;
		const left = new Set(chunksOf(area).map(chunkKey));
		if (this.deps.send({ t: 'look', ...this.place, area })) this.asked = { area, left, at: now };
	}

	private forget(): void {
		this.known.clear();
		this.asked = null;
	}

	private isHere(p: Place): boolean {
		return this.place !== null && placeKey(p) === placeKey(this.place);
	}

	/** To be told to the server, what the wire can carry of it. */
	private owe(place: Place, edits: WorldEdits): void {
		const told = edits.filter((cx, cy) => onWire({ cx, cy }));
		if (told.size === 0) return;
		const key = placeKey(place);
		const owed = this.untold.get(key)?.edits ?? WorldEdits.none;
		this.untold.set(key, {
			place: { land: place.land, world: place.world },
			edits: owed.union(told)
		});
	}

	private tell(now: number): void {
		if (this.telling && now - this.telling.at > ANSWER_MS) this.telling = null;
		if (this.telling || this.untold.size === 0 || now < this.tellAgainAt || !this.place) return;
		const here = this.untold.get(placeKey(this.place));
		this.fresh = this.fresh.filter((f) => now - f.at < FRESH_MS);
		// What just happened goes first: the friend beside the kid is watching.
		let edits = WorldEdits.none;
		if (here) {
			for (const f of this.fresh) if (here.edits.has(f.pos.x, f.pos.y)) edits = edits.with(f.pos);
		}
		const isFresh = edits.size > 0;
		const from = isFresh ? here! : (here ?? [...this.untold.values()][0]!);
		if (!isFresh) edits = from.edits;
		const batch = firstOf(edits);
		const n = ++this.n;
		const sent = this.deps.send({
			t: 'clear',
			n,
			...from.place,
			cells: [...batch.encode()],
			...(isFresh ? { fresh: true as const } : {})
		});
		if (sent) this.telling = { n, key: placeKey(from.place), edits: batch, at: now };
	}

	/** The smallest area holding every chunk round `at` that is not known, or not known lately. */
	private wanted(at: readonly GridPos[], now: number): ChunkArea | null {
		for (const pos of at) {
			const { cx, cy } = chunkOf(pos);
			const round = chunksOf({ cx: cx - NEAR, cy: cy - NEAR, w: 2 * NEAR + 1, h: 2 * NEAR + 1 });
			const missing = round.filter(
				(c) => onWire(c) && now - (this.known.get(chunkKey(c)) ?? -Infinity) > STALE_MS
			);
			if (missing.length > 0) return areaOf(missing);
		}
		return null;
	}

	/** The first block of the map's chunks with one that is not known. */
	private wantedOnMap(chunks: readonly ChunkRef[]): ChunkArea | null {
		const first = chunks.find((c) => onWire(c) && !this.known.has(chunkKey(c)));
		if (!first) return null;
		const [x, y] = [Math.floor(first.cx / MAX_AREA_SIDE), Math.floor(first.cy / MAX_AREA_SIDE)];
		return areaOf(
			chunks.filter(
				(c) =>
					onWire(c) &&
					Math.floor(c.cx / MAX_AREA_SIDE) === x &&
					Math.floor(c.cy / MAX_AREA_SIDE) === y
			)
		);
	}
}

function areaOf(chunks: readonly ChunkRef[]): ChunkArea {
	const xs = chunks.map((c) => c.cx);
	const ys = chunks.map((c) => c.cy);
	const [cx, cy] = [Math.min(...xs), Math.min(...ys)];
	return { cx, cy, w: Math.max(...xs) - cx + 1, h: Math.max(...ys) - cy + 1 };
}

/** As much of `edits` as one `clear` carries, whole chunks. */
export function firstOf(edits: WorldEdits): WorldEdits {
	const cells: string[] = [];
	let length = 0;
	let tiles = 0;
	for (const entry of edits.encode()) {
		length += entry.length + 3;
		tiles += (entry.length - entry.indexOf(':') - 1) / 2;
		if (length > MAX_CELLS_LENGTH || tiles > MAX_CLEAR_TILES) break;
		cells.push(entry);
	}
	return WorldEdits.decode(cells);
}
