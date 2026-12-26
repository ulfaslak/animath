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
 *   (`canEverClear`), and only so many: each player, and each address, has an
 *   allowance of tiles that fills again slowly, so one bad page clears a
 *   grove, never a world, and an operator can undo it (`admin undo-changes`).
 *   What is over the allowance is not lost: the page tells it again later.
 * - **Another kind** of change has its own message and rule, and calls
 *   `makeChanges` and then `tell`.
 */
export interface TerrainOptions {
	/** Tiles a player may add at once, and how many come back each second. */
	playerTiles?: number;
	playerPerSecond?: number;
	/** The same for everyone at one address together: a classroom, or one machine making up guests. */
	addressTiles?: number;
	addressPerSecond?: number;
	log?: (line: string) => void;
	now?: () => number;
}

/** A read under way, and what changed in its area meanwhile. */
interface Read {
	place: Place;
	area: ChunkArea;
	since: Map<MarkKind, WorldEdits>;
}

/** An allowance: `left` tiles as of `at`. */
interface Allowance {
	left: number;
	at: number;
}

/**
 * The part of an allowance a page telling an old save leaves, so that what its kid clears
 * meanwhile (`fresh`) is shared at once. The rest holds a full message (`MAX_CLEAR_TILES`).
 */
const RESERVE = 1 / 4;
/** How long checking tiles may hold up everyone else: making a chunk of the world takes a millisecond or two. */
const CHECK_MS = 8;
/** Allowances kept before the full ones are let go of. */
const MAX_ALLOWANCES = 5_000;

export class Terrain {
	private readonly reads = new Set<Read>();
	private readonly looking = new WeakSet<Peer>();
	private readonly clearing = new WeakSet<Peer>();
	private readonly allowances = new Map<string, Allowance>();
	private readonly player: { most: number; perSecond: number };
	private readonly address: { most: number; perSecond: number };
	private readonly log: (line: string) => void;
	private readonly now: () => number;

	constructor(
		private readonly hub: PresenceHub,
		options: TerrainOptions = {}
	) {
		this.player = {
			most: options.playerTiles ?? 2_000,
			perSecond: options.playerPerSecond ?? 1 / 2
		};
		this.address = {
			most: options.addressTiles ?? 6_000,
			perSecond: options.addressPerSecond ?? 2
		};
		this.log = options.log ?? (() => {});
		this.now = options.now ?? Date.now;
	}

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
	async clear(peer: Peer, address: string, m: ClearMessage): Promise<void> {
		const maker = this.hub.present(peer)?.key;
		if (maker === undefined || this.clearing.has(peer)) return;
		this.clearing.add(peer);
		try {
			const told = WorldEdits.decode(m.cells);
			const fresh = m.fresh === true;
			const news = told.minus(await alreadyMade(m, 'cleared', told, maker, fresh));
			const wait = this.spend(maker, address, news.size, fresh ? 0 : RESERVE);
			if (wait > 0) {
				this.log(`terrain: a player told more than their allowance in ${m.land} ${m.world}`);
				peer.send({ t: 'kept', n: m.n, wait });
				return;
			}
			const made = await makeChanges(m, 'cleared', await this.clearable(m, news), maker, fresh);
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
	tell(place: Place, kind: MarkKind, tiles: WorldEdits, except?: Peer): void {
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

	/**
	 * Take `tiles` off the player's and the address's allowance, or answer how many ms until
	 * both have them with `reserve` of the whole to spare.
	 */
	private spend(maker: string, address: string, tiles: number, reserve: number): number {
		if (tiles === 0) return 0;
		const now = this.now();
		const both = [
			{ key: maker, ...this.player },
			{ key: `address:${address}`, ...this.address }
		].map((a) => {
			const had = this.allowances.get(a.key) ?? { left: a.most, at: now };
			const left = Math.min(a.most, had.left + ((now - had.at) / 1000) * a.perSecond);
			return { ...a, left };
		});
		const wait = Math.max(
			...both.map((a) => ((tiles + reserve * a.most - a.left) / a.perSecond) * 1000)
		);
		if (wait > 0) return Math.ceil(wait);
		for (const a of both) this.allowances.set(a.key, { left: a.left - tiles, at: now });
		this.trim(now);
		return 0;
	}

	/** Let go of the allowances that have filled up again: they are as if never touched. */
	private trim(now: number): void {
		if (this.allowances.size <= MAX_ALLOWANCES) return;
		for (const [key, a] of this.allowances) {
			const kind = key.startsWith('address:') ? this.address : this.player;
			if (a.left + ((now - a.at) / 1000) * kind.perSecond >= kind.most) this.allowances.delete(key);
		}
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
