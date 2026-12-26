import {
	WorldEdits,
	isChestSpot,
	landSeed,
	seekChests,
	type ChestMessage,
	type OpenMessage
} from '@mathgame/engine';
import { codeOf } from '../db/index.js';
import { chestOpener, openChest } from '../world-changes.js';
import type { Peer, PresenceHub } from './hub.js';
import type { Terrain } from './terrain.js';

/**
 * Who opened a treasure chest ([[ARCHITECTURE]] § The shared landscape): an
 * opened chest is a mark, `opened`, on its tile, and the store makes each
 * mark once, whoever is first and on whichever copy of the server, so it
 * decides the race. The server takes a page's word that its kid solved the
 * puzzle, as it does that a kid had the axe, but only for a tile a chest
 * stands on (the engine's placement), one at a time a page.
 */
export class Chests {
	private readonly opening = new WeakSet<Peer>();

	constructor(
		private readonly hub: PresenceHub,
		private readonly terrain: Terrain,
		private readonly log: (line: string) => void = () => {}
	) {}

	/** Answer an `open` from `guest`'s browser. None when the database is away: the page goes on without one. */
	async open(peer: Peer, guest: string, m: OpenMessage): Promise<void> {
		const present = this.hub.present(peer);
		if (!present || this.opening.has(peer)) return;
		this.opening.add(peer);
		const { key, name } = present;
		const opener = { key, guest };
		const spot = { land: m.land, world: m.world, x: m.x, y: m.y };
		const answer = (rest: Pick<ChestMessage, 'word' | 'name'>): void =>
			peer.send({ t: 'chest', ...spot, ...rest });
		try {
			if (!(await this.isChest(m))) {
				// No chest was ever here: only a page that makes things up asks.
				this.log(`chests: no chest stands where a page opened one in ${m.land} ${m.world}`);
				return;
			}
			if (await openChest(m, m, opener)) {
				answer({ word: 'yours' });
				// Who it was goes first: the mark alone says only that somebody did. Never to the
				// winner, who may be back on a new socket by now, asking again.
				const taken: ChestMessage = { t: 'chest', ...spot, word: 'taken', name };
				this.hub.tellPlace(m.land, m.world, taken, key);
				this.terrain.tell(m, 'opened', WorldEdits.none.with(m), key);
				return;
			}
			const by = await chestOpener(m, m, opener);
			answer(by.own ? { word: 'yours' } : { word: 'taken', ...(by.name ? { name: by.name } : {}) });
		} catch (error) {
			this.log(`chests: a chest was not kept (${codeOf(error)})`);
		} finally {
			this.opening.delete(peer);
		}
	}

	/** Whether a chest stands there in the seeded world, looked for a stretch at a time, with the server's other work in between: a millisecond or two each, 20 at the worst. */
	private async isChest({ land, world, x, y }: OpenMessage): Promise<boolean> {
		const seed = landSeed(land, world);
		while (!seekChests(seed, { x0: x, y0: y, x1: x, y1: y }, 1)) {
			await new Promise((resolve) => setImmediate(resolve));
		}
		return isChestSpot(seed, x, y);
	}
}
