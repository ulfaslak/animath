import { editedTileAt, type WorldEdits } from './edits.js';
import { DELTA, MAX_SLIDE, travel } from './travel.js';
import { NO_GEAR, type Direction, type Gear, type GridPos, type Tile } from './types.js';

export { MAX_SLIDE };

/**
 * A step, on the ice too ([[PRODUCT]] §4 "The Arctic's map", #191): a step
 * onto ice slides the kid on the way they stepped, over every tile of ice,
 * until something stops them, like the ice puzzles of the Game Boy games.
 * The same with skis or without (#191: "ski-agnostic").
 *
 * - A tile they could not step onto (an ice block, a rock, a tree, a tent, a
 *   fishing hole, water without the boat) stops them on the ice in front of
 *   it, facing it: sliding dead into a fishing hole leaves them facing the
 *   hole, ready to fish.
 * - A tile they can step onto that is not ice (snow, deep snow, the water in
 *   the boat) stops them on it, as an ordinary step onto it would: a slide
 *   onto deep snow is a step onto deep snow.
 * - A slide never goes past `MAX_SLIDE` tiles. The Arctic never makes a run
 *   of ice longer than `ICE_RUN` (`arctic.ts`), so the cap is never what
 *   stops one there; it keeps a slide finite whatever the ground.
 *
 * In the Desert a dune's steep side and a geyser carry a kid on too
 * (`travel.ts`).
 *
 * The whole slide is one move, decided at once by the authority: a save is
 * never taken in the middle of one, and every tile of it is a step.
 */

/** One move: every tile entered, in order, the last the tile the kid stands on, and that tile. */
export interface Moved {
	/** Every tile entered or flown over, in order: one for a step, more for a slide or a throw. Never empty. */
	path: GridPos[];
	/** The tile the move ends on, as the world shows it there. */
	tile: Tile;
}

/**
 * Where a move `dir` from `from` takes a player with `gear`, in the world of
 * `seed` as `edits` leave it: null when the tile in front can't be stepped
 * onto (the player only turns), else the path: one tile, or every tile of a
 * slide on the ice, a slide down a dune's steep side or a geyser's throw
 * (`travel`), those passed over on the way included.
 */
export function moveFrom(
	seed: number,
	edits: WorldEdits,
	from: GridPos,
	dir: Direction,
	gear: Gear = NO_GEAR
): Moved | null {
	const kindAt = (x: number, y: number) => editedTileAt(seed, edits, x, y).kind;
	const tiles = travel(kindAt, from.x, from.y, dir, gear);
	if (tiles === 0) return null;
	const d = DELTA[dir];
	const path = Array.from({ length: tiles }, (_, i) => ({
		x: from.x + d.x * (i + 1),
		y: from.y + d.y * (i + 1)
	}));
	const end = path[path.length - 1]!;
	return { path, tile: editedTileAt(seed, edits, end.x, end.y) };
}
