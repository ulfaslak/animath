import { ICE_RUN } from './arctic.js';
import {
	NO_GEAR,
	isIce,
	isPassable,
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
 * It reads kinds of tile and nothing else, through `kindAt`, so a search can
 * keep its own cache of them.
 */

/** The most tiles a slide on the ice goes: a run of ice as long as the world has, and the tile it ends on. */
export const MAX_SLIDE = ICE_RUN + 1;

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
 * player only turns), 1 for a step, more for a slide on the ice.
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
