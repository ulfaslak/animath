import { editedTileAt, type WorldEdits } from './edits.js';
import type { Moved } from './slide.js';
import { step, type Direction, type GridPos, type TileKind } from './types.js';

/**
 * The sandboard ([[PRODUCT]] §4 "The Desert's shop"): a slide down a dune's
 * steep side (`travel`) runs on past its foot. The slide gives the board a
 * tile for every level it dropped, at most `BOARD_MOST`; each tile on takes
 * one, and one more for every level it climbs, until it is used up. It runs
 * over bare ground and scrub, and stops in front of anything else.
 *
 * Every tile of the run is ground a kid walks on, beside the last one, so the
 * way back from its end is a walk ([[INVARIANTS]] § World, "Nobody is ever
 * stranded in The Desert").
 */

/** The most tiles a board runs on past the foot of a dune. */
export const BOARD_MOST = 8;

/** What a board runs over. */
const runsOver = (kind: TileKind) => kind === 'bare' || kind === 'scrub';

/** Whether `moved`, a move from `from`, went down a dune's steep side. */
export function wentDownSlip(seed: number, edits: WorldEdits, moved: Moved): boolean {
	const first = moved.path[0]!;
	return moved.path.length > 1 && editedTileAt(seed, edits, first.x, first.y).kind === 'slip';
}

/**
 * The slide `moved` down a steep side from `from` (`wentDownSlip`) with the
 * board: the same slide and the run on past its foot.
 */
export function boardOn(
	seed: number,
	edits: WorldEdits,
	from: GridPos,
	dir: Direction,
	moved: Moved
): Moved {
	const heightAt = (p: GridPos) => editedTileAt(seed, edits, p.x, p.y).height;
	const path = [...moved.path];
	let { tile } = moved;
	// A foot the board can't run over (quicksand, something buried) holds it there.
	if (!runsOver(tile.kind)) return moved;
	let left = Math.min(BOARD_MOST, heightAt(from) - tile.height);
	for (;;) {
		const next = step(path[path.length - 1]!, dir);
		const ahead = editedTileAt(seed, edits, next.x, next.y);
		left -= 1 + Math.max(0, ahead.height - tile.height);
		if (left < 0 || !runsOver(ahead.kind)) return { path, tile };
		path.push(next);
		tile = ahead;
	}
}
