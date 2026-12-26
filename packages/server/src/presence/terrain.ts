import {
	MAX_SERVER_MESSAGE_BYTES,
	WorldEdits,
	canEverClear,
	inArea,
	landSeed,
	type ChunkArea,
	type ClearMessage,
	type LookMessage,
	type MarkKind,
	type Marks,
	type ServerMessage
} from '@mathgame/engine';
import { codeOf } from '../db/index.js';
import { alreadyMade, changesIn, makeChanges, type Place } from '../world-changes.js';
import type { Peer, PresenceHub } from './hub.js';

/**
 * The shared landscape ([[ARCHITECTURE]] § The shared landscape): what the
 * players of a land of a world changed in it, told to every page there. The
 * store is `world-changes.ts`; this is the talk about it on the presence
 * socket, and the rule for clearing.
 *
 * - **`look`**: the changes in an area, read from the database each time, so
 *   two copies of the server never disagree for long. A change made while the
 *   read is under way is added to its answer (`tell`).
 * - **`clear`**: the server takes a page's word that its kid had the tool and
 *   stood there, but only for a tile that can be cleared in that land at all
 *   (`canEverClear`). How many is up to the players: worlds may change
 *   freely, and there are thousands more.
 * - **Another kind** of change has its own message and rule, and calls
 *   `makeChanges` and then `tell`.
 */
/** A read under way, and what changed in its area meanwhile. */
interface Read {
	place: Place;
	area: ChunkArea;
	since: Map<MarkKind, WorldEdits>;
}

/** How long checking tiles may hold up everyone else: making a chunk of the world takes a millisecond or two. */
const CHECK_MS = 8;

export class Terrain {
	private readonly reads = new Set<Read>();
	private readonly looking = new WeakSet<Peer>();
	private readonly clearing = new WeakSet<Peer>();

	constructor(
		private readonly hub: PresenceHub,
		private readonly log: (line: string) => void = () => {}
	) {}

	/** Answer a `look`. One the database can't answer has none: the page asks again. */
	async look(peer: Peer, m: LookMessage): Promise<void> {
		if (this.looking.has(peer) || !this.isIn(peer, m)) return;
		this.looking.add(peer);
		const read: Read = { place: m, area: m.area, since: new Map() };
		this.reads.add(read);
		try {
			const marks = await changesIn(m, m.area);
			// The player may have gone to another world meanwhile, which has its own changes.
			if (!this.isIn(peer, m)) return;
			for (const [kind, tiles] of read.since) {
				marks[kind] = [
					...WorldEdits.decode(marks[kind] ?? [])
						.union(tiles)
						.encode()
				];
			}
			for (const part of split(m.area, marks)) {
				peer.send({ t: 'marks', world: m.world, land: m.land, ...part });
			}
		} catch (error) {
			this.log(`terrain: an area was not read (${codeOf(error)})`);
		} finally {
			this.reads.delete(read);
			this.looking.delete(peer);
		}
	}

	/** Take what a page says its kid cleared, and tell everyone there. No answer when the database is away. */
	async clear(peer: Peer, m: ClearMessage): Promise<void> {
		if (!this.hub.present(peer) || this.clearing.has(peer)) return;
		this.clearing.add(peer);
		try {
			const told = WorldEdits.decode(m.cells);
			const news = told.minus(await alreadyMade(m, 'cleared', told));
			const made = await makeChanges(m, 'cleared', await this.clearable(m, news));
			this.tell(m, 'cleared', made, peer);
			peer.send({ t: 'kept', n: m.n });
		} catch (error) {
			this.log(`terrain: clearings were not kept (${codeOf(error)})`);
		} finally {
			this.clearing.delete(peer);
		}
	}

	/**
	 * `tiles` just changed in `place`: every player there hears it, but for
	 * `except`, whose page made the change. Call it as soon as `makeChanges`
	 * has answered, with what it answered.
	 */
	tell(place: Place, kind: MarkKind, tiles: WorldEdits, except?: Peer | string): void {
		if (tiles.size === 0) return;
		for (const read of this.reads) {
			if (read.place.land !== place.land || read.place.world !== place.world) continue;
			const inside = tiles.filter((cx, cy) => inArea(read.area, cx, cy));
			read.since.set(kind, (read.since.get(kind) ?? WorldEdits.none).union(inside));
		}
		for (const cells of pieces(tiles.encode())) {
			const { land, world } = place;
			const message: ServerMessage = { t: 'marked', world, land, marks: { [kind]: cells } };
			this.hub.tellPlace(land, world, message, except);
		}
	}

	private isIn(peer: Peer, place: Place): boolean {
		const present = this.hub.present(peer);
		return present?.world === place.world && present.land === place.land;
	}

	/** The tiles that can be cleared in that world, checked a few milliseconds at a time. */
	private async clearable(place: Place, tiles: WorldEdits): Promise<WorldEdits> {
		const seed = landSeed(place.land, place.world);
		let out = tiles;
		let since = performance.now();
		for (const pos of tiles.tiles()) {
			if (!canEverClear(seed, pos)) out = out.minus(WorldEdits.none.with(pos));
			if (performance.now() - since > CHECK_MS) {
				await new Promise((resolve) => setImmediate(resolve));
				since = performance.now();
			}
		}
		return out;
	}
}

/** Room for a message's other fields, whatever they are. */
const MOST_TEXT = MAX_SERVER_MESSAGE_BYTES - 512;

/** Entries of `WorldEdits`' text form in lists that each fit in a message. */
function pieces(entries: readonly string[]): string[][] {
	const out: string[][] = [[]];
	let length = 0;
	for (const e of entries) {
		length += e.length + 3;
		if (length > MOST_TEXT) {
			out.push([]);
			length = e.length + 3;
		}
		out[out.length - 1]!.push(e);
	}
	return out;
}

/** An area and its marks as answers that each fit in a message: halved until they do. */
export function split(area: ChunkArea, marks: Marks): { area: ChunkArea; marks: Marks }[] {
	if (JSON.stringify(marks).length <= MOST_TEXT || (area.w === 1 && area.h === 1)) {
		return [{ area, marks }];
	}
	const { cx, cy, w, h } = area;
	const half = Math.ceil(Math.max(w, h) / 2);
	const halves: ChunkArea[] =
		w >= h
			? [
					{ cx, cy, w: half, h },
					{ cx: cx + half, cy, w: w - half, h }
				]
			: [
					{ cx, cy, w, h: half },
					{ cx, cy: cy + half, w, h: h - half }
				];
	return halves.flatMap((part) => {
		const inside: Marks = {};
		for (const [kind, cells] of Object.entries(marks) as [MarkKind, string[]][]) {
			const kept = WorldEdits.decode(cells).filter((x, y) => inArea(part, x, y));
			if (kept.size > 0) inside[kind] = [...kept.encode()];
		}
		return split(part, inside);
	});
}
