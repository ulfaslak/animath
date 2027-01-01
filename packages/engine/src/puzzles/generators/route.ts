import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/** What a `route` face's second number says: how long the shortest way is, or how much longer the longest is. */
export const ROUTE = { shortest: 0, gap: 1 } as const;

/** The most legs a map has: a face holds as many, the ones its map has not 0. */
const MAX_LEGS = 8;

/**
 * The maps a route is drawn on, by a `route` face's first number: every way
 * through each, as the legs it takes (`RouteMap.svelte` draws the same legs
 * by the same numbers). One road of two legs or three; two roads; three
 * roads; two roads with a track between them; two roads of three legs with
 * two tracks between them. The tracks between are the legs from `track` on.
 * Never renumbered: a battle
 * saved mid-puzzle names its map by it.
 */
export const ROUTE_MAPS: readonly {
	legs: number;
	track?: number;
	ways: readonly (readonly number[])[];
}[] = [
	{ legs: 2, ways: [[0, 1]] },
	{ legs: 3, ways: [[0, 1, 2]] },
	{
		legs: 4,
		ways: [
			[0, 1],
			[2, 3]
		]
	},
	{
		legs: 6,
		ways: [
			[0, 1],
			[2, 3],
			[4, 5]
		]
	},
	{
		legs: 5,
		track: 4,
		ways: [
			[0, 1],
			[2, 3],
			[0, 4, 3],
			[2, 4, 1]
		]
	},
	{
		legs: 8,
		track: 6,
		ways: [
			[0, 1, 2],
			[3, 4, 5],
			[0, 6, 4, 5],
			[0, 1, 7, 5],
			[3, 6, 1, 2],
			[3, 4, 7, 2],
			[0, 6, 4, 7, 2],
			[3, 6, 1, 7, 5]
		]
	}
];

/**
 * One step of the route ladder: its map (`ROUTE_MAPS`), how long a leg is
 * (`leg`, in steps of `every`, 1 unless said) and a track between the roads
 * (`track`, shorter, or the best way would never take one), the most the best way beats
 * the next best by (`close`, so no way is shorter at a glance), and whether
 * it asks how much longer the longest way is (`gap`).
 */
export interface RouteStep {
	map: number;
	leg: Band;
	track?: Band;
	every?: number;
	close?: number;
	gap?: true;
}

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay). One road added up at 1 and 2; two roads compared at 3 and 4,
 * three at 5; a track between them at 6 and 7, which makes four ways; the
 * longest less the shortest at 8; fives at 9; eight ways at 10.
 */
export const ROUTE_LADDER: readonly RouteStep[] = [
	{ map: 0, leg: [1, 5] },
	{ map: 1, leg: [2, 6] },
	{ map: 2, leg: [1, 9], close: 4 },
	{ map: 2, leg: [3, 15], close: 5 },
	{ map: 3, leg: [3, 15], close: 5 },
	{ map: 4, leg: [2, 12], track: [1, 6] },
	{ map: 4, leg: [5, 20], track: [2, 9] },
	{ map: 3, leg: [8, 30], gap: true },
	{ map: 4, leg: [15, 95], track: [5, 30], every: 5 },
	{ map: 5, leg: [2, 9], track: [1, 4] }
];

/** How often the shortest way takes a track between the roads, on a map with one. */
const CROSSES = 0.6;

/** How long each way through a map is, in `ROUTE_MAPS`' order. */
function lengths(map: number, legs: readonly number[]): number[] {
	return ROUTE_MAPS[map]!.ways.map((way) => way.reduce((sum, leg) => sum + legs[leg]!, 0));
}

/** Whether these legs are a puzzle the step asks: one way the shortest, and as close as it says. */
function asks(step: RouteStep, legs: readonly number[]): boolean {
	const [best, next] = lengths(step.map, legs).sort((a, b) => a - b) as [number, number?];
	return next === undefined || (next > best && next - best <= (step.close ?? Infinity));
}

/** How long leg `i` of a step's map can be, or null for a leg the map has not. */
function bandOf(step: RouteStep, i: number): Band | null {
	const { legs, track = legs } = ROUTE_MAPS[step.map]!;
	if (i >= legs) return null;
	return i < track ? step.leg : (step.track ?? step.leg);
}

/** Whether a step of the ladder could ask the face with these numbers. */
export function routeMakes(step: RouteStep, numbers: readonly number[]): boolean {
	const [map, how] = numbers;
	const legs = numbers.slice(2);
	if (map !== step.map || how !== (step.gap ? ROUTE.gap : ROUTE.shortest)) return false;
	return (
		legs.every((leg, i) => {
			const band = bandOf(step, i);
			if (!band) return leg === 0;
			return leg >= band[0] && leg <= band[1] && leg % (step.every ?? 1) === 0;
		}) && asks(step, legs)
	);
}

/**
 * The shortest way ([[PRODUCT]] §4 "Puzzles"): a map of tracks from a camel
 * to an oasis, each leg's length written on it. Reading a map, adding up
 * and comparing; where there is a track between the roads, the best way
 * takes it more often than not (`CROSSES`), so it is always worth a look.
 */
export const route: PuzzleGenerator = {
	kind: 'route',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['route'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = ROUTE_LADDER[difficulty - 1]!;
		const every = step.every ?? 1;
		const { ways, track } = ROUTE_MAPS[step.map]!;
		const cross = track !== undefined && rng.chance(CROSSES);
		for (;;) {
			const legs = Array.from({ length: MAX_LEGS }, (_, i) => {
				const band = bandOf(step, i);
				return band ? every * rng.int(band[0] / every, band[1] / every) : 0;
			});
			if (!asks(step, legs)) continue;
			const all = lengths(step.map, legs);
			const best = Math.min(...all);
			const crosses = ways[all.indexOf(best)]!.some((leg) => leg >= (track ?? MAX_LEGS));
			if (crosses !== cross) continue;
			return {
				kind: 'route',
				difficulty,
				prompt: facePrompt({
					kind: 'route',
					numbers: [step.map, step.gap ? ROUTE.gap : ROUTE.shortest, ...legs]
				}),
				answer: step.gap ? Math.max(...all) - best : best
			};
		}
	}
};
