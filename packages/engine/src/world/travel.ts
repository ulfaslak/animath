import { ICE_RUN } from './arctic.js';
import {
	NO_GEAR,
	isIce,
	isPassable,
	isWalkable,
	type Direction,
	type Gear,
	type GridPos,
	type TileKind
} from './types.js';

/**
 * How a kid gets about: the one rule of where a move takes them, for the
 * move itself (`slide.ts`) and for every search that asks where a kid can go
 * (the way to a tent, the room round a spawn or a chest, a spot beside a
 * friend). A search that walked by a rule of its own would send a kid where
 * their next step does not go.
 *
 * Most moves are one step. Three kinds of tile carry a kid further, in a
 * straight line and as one move:
 *
 * - **Ice** slides them on over every tile of it, until something stops them.
 * - A dune's **steep side** (`slip`) always faces down the screen: a step down
 *   onto it slides them to the ground at its foot. From its foot and from the
 *   side it can't be stepped onto.
 * - A **geyser** (`vent`) throws them over whatever lies ahead to the next
 *   geyser in line, and down on the ground behind that one; with none ahead,
 *   or no ground behind it, it can't be stepped onto. The move back throws
 *   them back: the next geyser in line, seen from the other side, is the first.
 *
 * It reads kinds of tile and nothing else, through `kindAt`, so a search can
 * keep its own cache of them.
 */

/** The most tiles a slide on the ice goes: a run of ice as long as the world has, and the tile it ends on. */
export const MAX_SLIDE = ICE_RUN + 1;

/** The most tiles of steep side a dune has below its crest. */
export const MAX_SLIP = 3;

/** How far ahead a geyser throws: the next one is at most this many tiles on. */
export const VENT_REACH = 12;

/** One tile on, the way each direction points. */
export const DELTA: Readonly<Record<Direction, Readonly<GridPos>>> = {
	up: { x: 0, y: -1 },
	down: { x: 0, y: 1 },
	left: { x: -1, y: 0 },
	right: { x: 1, y: 0 }
};

/**
 * How many tiles one move `dir` from (x, y) goes for a player with `gear`,
 * in a straight line: 0 where the tile in front can't be stepped onto (the
 * player only turns), 1 for a step, more for a slide or
 * a geyser's throw.
 */
export function travel(
	kindAt: (x: number, y: number) => TileKind,
	x: number,
	y: number,
	dir: Direction,
	gear: Gear = NO_GEAR
): number {
	const d = DELTA[dir];
	let kind = kindAt(x + d.x, y + d.y);
	if (kind === 'slip') {
		if (dir !== 'down') return 0;
		let foot = 2;
		while (foot <= MAX_SLIP && kindAt(x, y + foot) === 'slip') foot++;
		return isWalkable(kindAt(x, y + foot)) ? foot : 0;
	}
	if (kind === 'vent') {
		for (let far = 2; far <= VENT_REACH + 1; far++) {
			if (kindAt(x + d.x * far, y + d.y * far) !== 'vent') continue;
			return isWalkable(kindAt(x + d.x * (far + 1), y + d.y * (far + 1))) ? far + 1 : 0;
		}
		return 0;
	}
	if (!isPassable(kind, gear)) return 0;
	let tiles = 1;
	while (isIce(kind) && tiles < MAX_SLIDE) {
		const next = kindAt(x + d.x * (tiles + 1), y + d.y * (tiles + 1));
		if (!isPassable(next, gear)) break;
		kind = next;
		tiles++;
	}
	return tiles;
}
