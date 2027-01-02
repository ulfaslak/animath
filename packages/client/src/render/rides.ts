import type { GridPos } from '@mathgame/engine';
import { groundTop } from './tiles';
import { SLIDE_SECONDS, tileIn, type WorldAt } from './trainer';

/**
 * How a trainer crosses the tiles of a move that is no walk ([[UI_SPEC]] §
 * Explore mode, "The Desert's rides"): down a dune's steep side, on past its
 * foot on the sandboard, off its crest in the buggy, and over the lava from
 * geyser to geyser. Read from the kinds of the tiles and what the trainer
 * owns, so a friend's ride is drawn just as the kid's own is
 * (`controller.ts`, `others.ts`); where they end was the engine's to say
 * (`travel`, `boardOn`, `buggyMove`).
 */

/** Down a steep side, on the board past its foot, off a crest, or thrown by a geyser. */
export type RideWay = 'slide' | 'board' | 'jump' | 'throw';

/** One tile of a ride: the way it is crossed, and where the whole stretch of it began and ends. */
export interface Leg {
	way: RideWay;
	/** The tile the stretch leaves from, and the one it ends on. */
	from: GridPos;
	to: GridPos;
	/** How many tiles the stretch is, and which of them this one is, from 0. */
	tiles: number;
	index: number;
}

/** Seconds a tile of a geyser's throw takes: twelve of them in 1.1 s. */
export const THROW_SECONDS = 0.092;
/** How high a throw and a jump go over the straight line between their ends: a jump, higher the longer it is. */
const THROW_HIGH = 2.3;
const JUMP_HIGH = 0.3;
const JUMP_HIGH_TILE = 0.11;
/** With reduced motion, a low hop instead. */
const CALM_HIGH = 0.3;

/**
 * The legs of a move from `from` over `path`, one for each of its tiles:
 * null for a tile walked or driven. `jump`: the buggy flew off the crest to
 * the end of the move; `board`: a slide runs on with the board.
 */
export function legsOf(
	world: WorldAt,
	from: GridPos,
	path: readonly GridPos[],
	how: { jump?: boolean; board?: boolean } = {}
): (Leg | null)[] {
	const kinds = path.map((p) => tileIn(world, p.x, p.y).kind);
	const out: (Leg | null)[] = path.map(() => null);
	const stretch = (way: RideWay, first: number, last: number) => {
		const ends = { from: first === 0 ? from : path[first - 1]!, to: path[last]! };
		for (let k = first; k <= last; k++) {
			out[k] = { way, ...ends, tiles: last - first + 1, index: k - first };
		}
	};
	const end = path.length - 1;
	for (let k = 0; k <= end; k++) {
		if (kinds[k] === 'vent') {
			// Out of this one, over the next, and down behind it.
			const next = kinds.indexOf('vent', k + 1);
			const last = Math.min(end, (next < 0 ? k : next) + 1);
			// A step onto it, and then up.
			if (last > k) stretch('throw', k + 1, last);
			k = last;
		} else if (kinds[k] === 'slip') {
			let foot = k;
			while (foot < end && kinds[foot] === 'slip') foot++;
			if (how.jump) {
				stretch('jump', k, end);
				return out;
			}
			stretch('slide', k, foot);
			if (how.board && foot < end) stretch('board', foot + 1, end);
			if (how.board) return out;
			k = foot;
		}
	}
	return out;
}

/** Seconds a tile of `leg` takes; null for a jump, which goes at the buggy's speed. */
export function legSeconds(leg: Leg): number | null {
	if (leg.way === 'throw') return THROW_SECONDS;
	if (leg.way === 'jump') return null;
	// The board's run slows to its end, tile by tile.
	if (leg.way === 'board') return SLIDE_SECONDS * (1 + (0.7 * (leg.index + 1)) / leg.tiles);
	return SLIDE_SECONDS;
}

/**
 * How high a trainer's feet are `progress` of the way over the tile of
 * `leg`: down the smooth ramp a steep side is drawn as (from the crest's edge
 * to the foot's), along the ground on the board, or in an arc through the air.
 */
export function legHeight(world: WorldAt, leg: Leg, progress: number, calm: boolean): number {
	const top = (p: GridPos) => groundTop(tileIn(world, p.x, p.y));
	const [a, b] = [top(leg.from), top(leg.to)];
	const at = leg.index + progress;
	if (leg.way === 'slide') {
		const down = Math.min(1, Math.max(0, (at - 0.5) / (leg.tiles - 1)));
		// Off the ramp onto the flat, held up a little: a board's nose never digs into the foot.
		const level = 1 - Math.min(1, Math.abs(at - (leg.tiles - 0.5)) / 0.5);
		return a + (b - a) * down + Math.sin(slopeOf(world, leg)) * 0.2 * level;
	}
	if (leg.way === 'board') {
		const d = { x: Math.sign(leg.to.x - leg.from.x), y: Math.sign(leg.to.y - leg.from.y) };
		const tile = (k: number) => top({ x: leg.from.x + d.x * k, y: leg.from.y + d.y * k });
		const [lo, hi] = [tile(leg.index), tile(leg.index + 1)];
		// Up a level before its nose meets the edge, down one once its tail is over it.
		const over = hi > lo ? progress / 0.2 : (progress - 0.8) / 0.2;
		return lo + (hi - lo) * Math.min(1, Math.max(0, over));
	}
	const u = at / leg.tiles;
	const high = calm
		? CALM_HIGH
		: leg.way === 'throw'
			? THROW_HIGH
			: JUMP_HIGH + JUMP_HIGH_TILE * leg.tiles;
	return a + (b - a) * u + 4 * high * u * (1 - u);
}

/**
 * The top of a steep side's ramp in the middle of its tile, as it is drawn
 * (`desert-tiles.ts` `slide`): what a lead on its way down walks on.
 */
export function rampTop(world: WorldAt, p: GridPos): number {
	const slip = (y: number) => tileIn(world, p.x, y).kind === 'slip';
	let crest = p.y - 1;
	while (slip(crest)) crest--;
	let foot = p.y + 1;
	while (slip(foot)) foot++;
	const top = (y: number) => groundTop(tileIn(world, p.x, y));
	const down = (p.y - crest - 0.5) / (foot - crest - 1);
	return top(crest) + (top(foot) - top(crest)) * down;
}

/** How much of a slope a trainer on their feet leans with; the board under them takes it all. */
export const BODY_LEAN = 0.3;

/** How steep the ramp of a slide is, in radians. */
function slopeOf(world: WorldAt, leg: Leg): number {
	const top = (p: GridPos) => groundTop(tileIn(world, p.x, p.y));
	return Math.atan((top(leg.from) - top(leg.to)) / (leg.tiles - 1));
}

/** Whether `leg` is through the air. */
export const airborne = (leg: Leg | null) => leg?.way === 'jump' || leg?.way === 'throw';

/**
 * How far a trainer on `leg` leans, in turns about their own x (the nose
 * down is positive): along the ramp, and up then down over a jump's arc (not
 * with reduced motion).
 */
export function legLean(world: WorldAt, leg: Leg, progress: number, calm: boolean): number {
	if (leg.way === 'slide') {
		// Tipping over the crest's edge, and level again past the foot's.
		const at = leg.index + progress;
		const on = Math.min(1, Math.max(0, (at - 0.3) / 0.4));
		const off = Math.min(1, Math.max(0, (leg.tiles - 0.3 - at) / 0.4));
		return slopeOf(world, leg) * Math.min(on, off);
	}
	if (calm) return 0;
	if (leg.way === 'jump') return ((leg.index + progress) / leg.tiles - 0.5) * 0.9;
	return 0;
}

/** How far round a trainer thrown by a geyser has spun: once, from leaving to landing. */
export function legSpin(leg: Leg, progress: number, calm: boolean): number {
	if (calm || leg.way !== 'throw') return 0;
	const u = (leg.index + progress) / leg.tiles;
	return u * u * (3 - 2 * u) * Math.PI * 2;
}
