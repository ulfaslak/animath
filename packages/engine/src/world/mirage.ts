import { landOfSeed } from '../lands/ids.js';
import { miragesInBox } from './desert.js';
import { editedTileAt, type WorldEdits } from './edits.js';
import type { GridPos } from './types.js';

/**
 * A mirage: an oasis on the salt that is not there ([[PRODUCT]] §4 "The
 * Desert's cacti, quicksand and buried things"). It fades as the kid comes near, and in the middle of
 * where it stood something is buried. Until that is dug up it comes back
 * whenever they walk off. It blocks nothing and is no tile: where it stands is
 * the world's (`miragesInBox`), how much of it shows is the distance's.
 */

/** From this many tiles away a mirage shows whole; at `MIRAGE_GONE` nothing of it is left. */
export const MIRAGE_FULL = 8;
export const MIRAGE_GONE = 4;

/** How much of a mirage shows from `distance` tiles away, 0 to 1. */
export function mirageShows(distance: number): number {
	return Math.min(1, Math.max(0, (distance - MIRAGE_GONE) / (MIRAGE_FULL - MIRAGE_GONE)));
}

/** Whether a mirage stands on tile `pos` of the world of `seed`, as the seed made it. */
export function isMirage(seed: number, pos: GridPos): boolean {
	if (landOfSeed(seed) !== 'desert') return false;
	return miragesInBox(seed, { x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y }).length > 0;
}

/** The mirage nearest to `pos`, not dug up yet and at most `reach` tiles across or down from it, or null. */
export function nearestMirage(
	seed: number,
	edits: WorldEdits,
	pos: GridPos,
	reach: number
): GridPos | null {
	if (landOfSeed(seed) !== 'desert') return null;
	const box = { x0: pos.x - reach, y0: pos.y - reach, x1: pos.x + reach, y1: pos.y + reach };
	let best: GridPos | null = null;
	let least = Infinity;
	for (const at of miragesInBox(seed, box)) {
		const far = Math.hypot(at.x - pos.x, at.y - pos.y);
		if (far >= least || editedTileAt(seed, edits, at.x, at.y).kind !== 'buried') continue;
		best = at;
		least = far;
	}
	return best;
}
