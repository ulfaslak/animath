import { boardOn, wentDownSlip } from './board.js';
import { editedTileAt, type WorldEdits } from './edits.js';
import { TOP, carried, coastWith, skiLevel, type Ski, type SkiMoved } from './skis.js';
import { moveFrom } from './slide.js';
import {
	isEncounterTile,
	isWalkable,
	step,
	type Direction,
	type GridPos,
	type TileKind
} from './types.js';

/**
 * The dune buggy ([[PRODUCT]] §4 "The Desert's shop"): on the Desert's sand a
 * kid who owns one picks up speed while they hold a way and rolls on when
 * they let go, by the skis' own table (`skis.ts`: the levels, the turns, the
 * roll-out, a tap still one step). What is the buggy's own:
 *
 * - **Rough ground**: at top speed the first `ROUGH_CARRY` (2) tiles of scrub
 *   or quicksand in a row keep the speed, start no battle and hold nobody;
 *   the next one slows the kid to a walk, and is scrub or quicksand as ever.
 * - **Uphill** each tile goes a level slower, and the run goes on building.
 * - **A jump**: over a dune's crest at level `JUMP_LEVEL` (2) or more the
 *   buggy flies over the whole steep side and on past its foot, a tile for
 *   each level of its speed and one more off a crest `HIGH_CREST` (5) levels
 *   up or higher, coming down in front of anything it can't drive on, at the
 *   speed it left with. Slower than that it slides down, as on foot, with the
 *   board's run if the kid owns one (`boardOn`), and stands still after it.
 * - **A geyser** throws it as it does a kid on foot, and its speed is gone.
 *
 * It never gets up a steep side, and every tile it comes down on is ground a
 * kid stands on, joined to the dune's foot by tiles a kid walks.
 */

/** Tiles of scrub or quicksand in a row crossed at top speed as if they were not there. */
export const ROUGH_CARRY = 2;
/** The slowest level that jumps off a crest. */
export const JUMP_LEVEL = 2;
/** A crest this high, or higher, throws the buggy a tile further. */
export const HIGH_CREST = 5;

/** One buggy move: a ski move, and what it went through on its way. */
export interface BuggyMoved extends SkiMoved {
	/** It ends with a jump off a crest. */
	jump?: true;
	/** It ends with a slide that ran on with the board. */
	board?: true;
	/** It ends on quicksand crossed at top speed, and goes on: it holds nobody there. Never with `ski` null. */
	skimmed?: true;
}

/**
 * The kid holding `dir` from `from` in the buggy, carrying `ride`, in the
 * world of `seed` as `edits` leave it; `board`: they own the sandboard too.
 * Null when the way is blocked (the buggy stops dead and turns).
 */
export function buggyMove(
	seed: number,
	edits: WorldEdits,
	from: GridPos,
	dir: Direction,
	ride: Ski | null,
	board = false
): BuggyMoved | null {
	const { run, deep } = carried(ride, dir);
	return drive(seed, edits, from, { dir, run, deep }, board, true);
}

/** Letting go at speed: the buggy rolls on, as skis coast (`coastWith`). */
export function buggyCoast(
	seed: number,
	edits: WorldEdits,
	from: GridPos,
	ride: Ski | null,
	board = false
): BuggyMoved | null {
	const moved = coastWith(from, ride, (at, slower) => drive(seed, edits, at, slower, board, false));
	// It stands still after it: quicksand at its end is crossed no longer.
	if (moved) delete moved.skimmed;
	return moved;
}

/** One move on, carrying `ride`; `held`: the arrow is down, and the run builds. */
function drive(
	seed: number,
	edits: WorldEdits,
	from: GridPos,
	ride: Ski,
	board: boolean,
	held: boolean
): BuggyMoved | null {
	const { dir, run, deep } = ride;
	const level = skiLevel(ride);
	const moved = moveFrom(seed, edits, from, dir);
	if (!moved) return null;
	const at = editedTileAt(seed, edits, from.x, from.y);
	if (moved.path.length > 1) {
		const slid = wentDownSlip(seed, edits, moved);
		if (slid && level >= JUMP_LEVEL) {
			return jump(seed, edits, moved.path, ride, at.height, held);
		}
		const on = slid && board ? boardOn(seed, edits, from, dir, moved) : moved;
		return {
			path: on.path,
			speeds: on.path.map(() => level),
			tile: on.tile,
			ski: null,
			roll: isEncounterTile(on.tile.kind),
			...(on.path.length > moved.path.length ? { board: true as const } : {})
		};
	}
	const { path, tile } = moved;
	const speeds = [tile.height > at.height ? Math.max(0, level - 1) : level];
	return { path, tile, ...onto(tile.kind, { dir, run, deep }, level, held, speeds) };
}

/** What coming onto a tile of `kind` at `level` makes of the speed, and whether it is rolled for. */
function onto(
	kind: TileKind,
	ride: Ski,
	level: number,
	held: boolean,
	speeds: number[]
): Pick<BuggyMoved, 'speeds' | 'ski' | 'roll' | 'skimmed'> {
	const { dir, run, deep } = ride;
	if (kind === 'scrub' || kind === 'quicksand') {
		if (level === TOP && deep < ROUGH_CARRY) {
			return {
				speeds,
				ski: { dir, run: run + 1, deep: deep + 1 },
				roll: false,
				...(kind === 'quicksand' ? { skimmed: true as const } : {})
			};
		}
		const slow = [...speeds.slice(0, -1), 0];
		// Quicksand at a walk holds them: no speed is left, and a roll-out ends in it.
		const ski = kind === 'scrub' ? { dir, run: 0, deep: deep + 1 } : null;
		return { speeds: slow, ski, roll: kind === 'scrub' };
	}
	return { speeds, ski: { dir, run: held ? run + 1 : run, deep: 0 }, roll: false };
}

/** Off a crest `crest` levels up, over the slide `down` the steep side and on past its foot. */
function jump(
	seed: number,
	edits: WorldEdits,
	down: readonly GridPos[],
	ride: Ski,
	crest: number,
	held: boolean
): BuggyMoved {
	const level = skiLevel(ride);
	const path = [...down];
	const far = level + (crest >= HIGH_CREST ? 1 : 0);
	for (let n = 0; n < far; n++) {
		const next = step(path[path.length - 1]!, ride.dir);
		if (!isWalkable(editedTileAt(seed, edits, next.x, next.y).kind)) break;
		path.push(next);
	}
	const end = path[path.length - 1]!;
	const tile = editedTileAt(seed, edits, end.x, end.y);
	const speeds = path.map(() => level);
	// In the air over whatever scrub and sand lay between: the row starts where it comes down.
	const landed = onto(tile.kind, { ...ride, deep: 0 }, level, held, speeds);
	// A roll-out ends where it comes down.
	return { path, tile, ...landed, speeds, ski: held ? landed.ski : null, jump: true };
}
