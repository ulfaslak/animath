import {
	WorldEdits,
	isChestSpot,
	landSeed,
	seekChests,
	type ChestMessage,
	type OpenMessage
} from '@mathgame/engine';
import { codeOf } from '../db/index.js';
import { makeChanges, madeBy } from '../world-changes.js';
import type { Peer, PresenceHub } from './hub.js';
import type { Terrain } from './terrain.js';

/**
 * Who opened a treasure chest ([[ARCHITECTURE]] § The shared landscape): an
 * opened chest is a mark, `opened`, on its tile, and the store makes each
 * mark once, whoever is first and on whichever copy of the server, so it
 * decides the race. The server takes a page's word that its kid solved the
 * puzzle, as it does that a kid had the axe, but only for a tile a chest
 * stands on (the engine's placement), and only so many: a player and an
 * address each have an allowance that fills slowly again.
 */
export interface ChestOptions {
	/** Chests a player may open at once, and the seconds each takes to come back. */
	playerChests?: number;
	playerSeconds?: number;
	/** The same for everyone at one address together. */
	addressChests?: number;
	addressSeconds?: number;
	log?: (line: string) => void;
	now?: () => number;
}

/** Stretches of a search for a chest between two looks at the server's other work (`seekChests`). */
const STRETCHES = 4;
const MAX_ALLOWANCES = 5_000;

export class Chests {
	private readonly opening = new WeakSet<Peer>();
	private readonly allowances = new Map<string, { left: number; at: number }>();
	private readonly player: { most: number; seconds: number };
	private readonly address: { most: number; seconds: number };
	private readonly log: (line: string) => void;
	private readonly now: () => number;

	constructor(
		private readonly hub: PresenceHub,
		private readonly terrain: Terrain,
		options: ChestOptions = {}
	) {
		// A kid finds one in many minutes; a page that was offline for long tells several at once.
		this.player = { most: options.playerChests ?? 20, seconds: options.playerSeconds ?? 60 };
		this.address = { most: options.addressChests ?? 100, seconds: options.addressSeconds ?? 10 };
		this.log = options.log ?? (() => {});
		this.now = options.now ?? Date.now;
	}

	/** Answer an `open`. None when the database is away: the page goes on without one. */
	async open(peer: Peer, address: string, m: OpenMessage): Promise<void> {
		const present = this.hub.present(peer);
		if (!present || this.opening.has(peer)) return;
		this.opening.add(peer);
		const { key: maker, name } = present;
		const spot = { land: m.land, world: m.world, x: m.x, y: m.y };
		const answer = (rest: Pick<ChestMessage, 'word' | 'name' | 'wait'>): void =>
			peer.send({ t: 'chest', ...spot, ...rest });
		try {
			const wait = this.spend(maker, address);
			if (wait > 0) return answer({ word: 'wait', wait });
			if (!(await this.isChest(m))) {
				// No chest was ever here: only a page that makes things up asks.
				this.log(`chests: no chest stands where a page opened one in ${m.land} ${m.world}`);
				return;
			}
			const tile = WorldEdits.none.with(m);
			const made = await makeChanges(m, 'opened', tile, maker, true);
			if (made.size > 0) {
				answer({ word: 'yours' });
				// Who it was goes first: the mark alone says only that somebody did.
				const taken: ChestMessage = { t: 'chest', ...spot, word: 'taken', name };
				this.hub.tellPlace(m.land, m.world, taken, peer);
				this.terrain.tell(m, 'opened', made, peer);
				return;
			}
			const by = await madeBy(m, 'opened', m, maker);
			answer(by.own ? { word: 'yours' } : { word: 'taken', ...(by.name ? { name: by.name } : {}) });
		} catch (error) {
			this.log(`chests: a chest was not kept (${codeOf(error)})`);
		} finally {
			this.opening.delete(peer);
		}
	}

	/** Whether a chest stands there in the seeded world, looked for a few milliseconds at a time. */
	private async isChest({ land, world, x, y }: OpenMessage): Promise<boolean> {
		const seed = landSeed(land, world);
		while (!seekChests(seed, { x0: x, y0: y, x1: x, y1: y }, STRETCHES)) {
			await new Promise((resolve) => setImmediate(resolve));
		}
		return isChestSpot(seed, x, y);
	}

	/** Take one chest off the player's and the address's allowance, or answer how many ms until both have one. */
	private spend(maker: string, address: string): number {
		const now = this.now();
		const both = [
			{ key: maker, ...this.player },
			{ key: `address:${address}`, ...this.address }
		].map((a) => {
			const had = this.allowances.get(a.key) ?? { left: a.most, at: now };
			const left = Math.min(a.most, had.left + (now - had.at) / 1000 / a.seconds);
			return { ...a, left };
		});
		const wait = Math.max(...both.map((a) => (1 - a.left) * a.seconds * 1000));
		if (wait > 0) return Math.ceil(wait);
		for (const a of both) this.allowances.set(a.key, { left: a.left - 1, at: now });
		if (this.allowances.size > MAX_ALLOWANCES) {
			// The ones full again are as if never touched.
			for (const [key, a] of this.allowances) {
				const kind = key.startsWith('address:') ? this.address : this.player;
				if (a.left + (now - a.at) / 1000 / kind.seconds >= kind.most) this.allowances.delete(key);
			}
		}
		return 0;
	}
}
