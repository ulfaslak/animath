import type { Tier } from '../animals/types.js';
import { Rng, hashInts, hashString } from '../rng.js';
import { isClearable } from './clearing.js';
import { isFirstBuried } from './desert.js';
import { editedTileAt, type WorldEdits } from './edits.js';
import { distanceFromSpawn, encounterTable } from './encounters.js';
import { tileAtWorld } from './generate.js';
import { isMirage } from './mirage.js';
import { step, type Direction, type GridPos } from './types.js';

/**
 * Digging up what is buried in the Desert, with the shovel ([[PRODUCT]] §4
 * "The Desert's cacti, quicksand and buried things"). What lies there is the world's and the
 * tile's alone, whoever digs and however often a game is reloaded: opals, or a
 * small animal that had dug itself in. Under a mirage it is always opals, and
 * more of them.
 */

/** The opals under a mirage. */
export const MIRAGE_OPALS = 2;
/** The opals of a find anywhere else. */
export const FOUND_OPALS = 1;
/**
 * The share of finds that are an animal, away from mirages. High enough that a kid who does
 * nothing but dig never earns more than one who battles ([[PRODUCT]] §4).
 */
export const ANIMAL_SHARE = 0.85;
/** What digs itself into the sand is small: sized as what meets a lead of this tier (`encounterTable`). */
const DUG_IN_TIER: Tier = 1;

const FIND_SALT = hashString('buried');

/** What is buried: opals, or an animal, by its species. */
export type Find = { what: 'opals'; opals: number } | { what: 'animal'; speciesId: string };

/**
 * What is buried at `pos` of the world of `seed`, whose spawn is `spawn`. The
 * one beside the first tent is always an animal: every world has it a few
 * steps from the spawn, and opals there would pay for hopping from world to
 * world.
 */
export function findAt(seed: number, pos: GridPos, spawn: GridPos): Find {
	if (isMirage(seed, pos)) return { what: 'opals', opals: MIRAGE_OPALS };
	const rng = new Rng(hashInts(seed, pos.x, pos.y, FIND_SALT));
	const animal = rng.chance(ANIMAL_SHARE) || isFirstBuried(pos);
	const { biome } = tileAtWorld(seed, pos.x, pos.y);
	const table = animal
		? encounterTable(biome, distanceFromSpawn(pos, spawn), DUG_IN_TIER, 'land')
		: [];
	if (table.length === 0) return { what: 'opals', opals: FOUND_OPALS };
	let r = rng.next();
	for (const entry of table) {
		r -= entry.weight;
		if (r < 0) return { what: 'animal', speciesId: entry.species.id };
	}
	// Float rounding can leave a sliver above the last share.
	return { what: 'animal', speciesId: table[table.length - 1]!.species.id };
}

/**
 * The buried thing a kid at `pos` facing `facing` would dig up: the one
 * ahead, or the one they stand on; else null. What they face comes first: a
 * cactus, a tree or a rock ahead is what Enter is for, not the ground underfoot.
 */
export function buriedNear(
	seed: number,
	edits: WorldEdits,
	pos: GridPos,
	facing: Direction
): GridPos | null {
	const here = { x: pos.x, y: pos.y };
	const ahead = step(pos, facing);
	const { kind } = editedTileAt(seed, edits, ahead.x, ahead.y);
	if (kind === 'buried') return ahead;
	if (isClearable(kind)) return null;
	return editedTileAt(seed, edits, here.x, here.y).kind === 'buried' ? here : null;
}
