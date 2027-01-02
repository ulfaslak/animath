import { getAnimal } from '../animals/catalog.js';
import type { AnimalInstance } from '../animals/types.js';
import { hasItem } from '../items/catalog.js';
import { leadIndex } from '../party/bundles.js';
import { editedTileAt, type WorldEdits } from './edits.js';
import { step, type Direction, type GridPos } from './types.js';

/**
 * A cactus pricks the animal in front when the kid walks into it ([[PRODUCT]]
 * §4 "The Desert's cacti, quicksand and buried things"): the one thing outside a battle that takes HP, and
 * it never takes the last one, so nobody is ever knocked out by it. With the
 * gloves nothing pricks, and the cactus can be pulled up (`world/clearing.ts`).
 */

/** The share of its full HP a prick takes off the lead. */
export const PRICK_SHARE = 0.05;

/** What a prick takes off an animal at `hp` of `maxHp`: at least 1, and never the last HP. */
export function prickLoss(maxHp: number, hp: number): number {
	return Math.max(0, Math.min(Math.max(1, Math.round(maxHp * PRICK_SHARE)), hp - 1));
}

/** An animal pricked: which, how much it lost, and the HP it has left. */
export interface Prick {
	animalId: string;
	lost: number;
	hp: number;
	/** The party after it. */
	party: AnimalInstance[];
}

/**
 * What walking into the tile ahead of `pos` does to `party`: the lead on land
 * (`leadIndex`) pricked when a cactus stands there and the kid has no gloves.
 * Null when nothing is pricked: no cactus, the gloves on, nobody standing, or
 * a lead with a single HP left.
 */
export function prickAhead(
	seed: number,
	edits: WorldEdits,
	pos: GridPos,
	dir: Direction,
	owner: { readonly items: readonly string[] },
	party: readonly AnimalInstance[]
): Prick | null {
	const front = step(pos, dir);
	if (editedTileAt(seed, edits, front.x, front.y).kind !== 'cactus') return null;
	if (hasItem(owner, 'gloves')) return null;
	const at = leadIndex(party, 'land');
	const lead = party[at];
	if (!lead) return null;
	const lost = prickLoss(getAnimal(lead.speciesId).maxHp, lead.hp);
	if (lost === 0) return null;
	const hp = lead.hp - lost;
	return {
		animalId: lead.id,
		lost,
		hp,
		party: party.map((a, i) => (i === at ? { ...a, hp } : a))
	};
}
