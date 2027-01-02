import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/**
 * Where a `mirror` face's line is, its first number: `upright` down the
 * middle, `level` across it, `both`, or `slanted` from the top left corner
 * to the bottom right.
 */
export const MIRROR = { upright: 0, level: 1, both: 2, slanted: 3 } as const;
type How = (typeof MIRROR)[keyof typeof MIRROR];

/** The most rows a rug has: a face holds as many, the ones it has not 0. */
const MAX_ROWS = 8;

/**
 * One step of the mirror ladder: where the line may be, how wide and high
 * the rug is, how many tiles one whole side has (a quarter with two lines;
 * tiles on a slanted line apart), how many are missing (`all`: the other
 * sides are empty), whether every side misses some (`scattered`) or one is
 * whole, and how many tiles lie on a slanted line.
 */
export interface MirrorStep {
	how: readonly How[];
	wide: number;
	high: number;
	tiles: Band;
	missing: Band | 'all';
	scattered?: true;
	onLine?: Band;
}

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay): an empty side at 1 and 2; one with some tiles at 3 to 5, the
 * line level too from 4; both sides with holes at 6; two lines at 7 and 8;
 * a slanted line at 9, and both its sides with holes at 10.
 */
export const MIRROR_LADDER: readonly MirrorStep[] = [
	{ how: [MIRROR.upright], wide: 4, high: 3, tiles: [2, 5], missing: 'all' },
	{ how: [MIRROR.upright], wide: 6, high: 4, tiles: [5, 9], missing: 'all' },
	{ how: [MIRROR.upright], wide: 6, high: 4, tiles: [5, 9], missing: [2, 5] },
	{ how: [MIRROR.upright, MIRROR.level], wide: 6, high: 6, tiles: [7, 11], missing: [3, 6] },
	{ how: [MIRROR.upright, MIRROR.level], wide: 8, high: 6, tiles: [9, 13], missing: [4, 8] },
	{
		how: [MIRROR.upright, MIRROR.level],
		wide: 6,
		high: 6,
		tiles: [8, 11],
		missing: [4, 7],
		scattered: true
	},
	{ how: [MIRROR.both], wide: 6, high: 6, tiles: [2, 7], missing: 'all' },
	{ how: [MIRROR.both], wide: 6, high: 6, tiles: [3, 5], missing: [5, 10], scattered: true },
	{ how: [MIRROR.slanted], wide: 5, high: 5, tiles: [5, 8], missing: [3, 6], onLine: [1, 3] },
	{
		how: [MIRROR.slanted],
		wide: 6,
		high: 6,
		tiles: [7, 11],
		missing: [5, 8],
		scattered: true,
		onLine: [1, 3]
	}
];

/** A square of the rug, and its mirror images: itself first, one in each other side. */
function images(how: How, wide: number, high: number, x: number, y: number): [number, number][] {
	const [over, under] = [wide - 1 - x, high - 1 - y];
	if (how === MIRROR.upright)
		return [
			[x, y],
			[over, y]
		];
	if (how === MIRROR.level)
		return [
			[x, y],
			[x, under]
		];
	if (how === MIRROR.slanted)
		return [
			[x, y],
			[y, x]
		];
	return [
		[x, y],
		[over, y],
		[x, under],
		[over, under]
	];
}

/** Every pair of mirror images (four squares with two lines), the first side's first. */
function groups(how: How, wide: number, high: number): [number, number][][] {
	const all: [number, number][][] = [];
	for (let y = 0; y < high; y++)
		for (let x = 0; x < wide; x++) {
			const first =
				how === MIRROR.slanted
					? x > y
					: (how === MIRROR.level || x < wide / 2) && (how === MIRROR.upright || y < high / 2);
			if (first) all.push(images(how, wide, high, x, y));
		}
	return all;
}

/** What a `mirror` face shows: the tiles of a whole side, and how many each side has. */
export interface MirrorTiles {
	whole: number;
	sides: readonly number[];
	missing: number;
	onLine: number;
}

/** Counts a `mirror` face's tiles, side by side: the whole side, each side's own, and the ones missing. */
export function mirrorTiles(numbers: readonly number[]): MirrorTiles {
	const [how, wide, high, ...rows] = numbers as [How, number, number, ...number[]];
	const has = ([x, y]: readonly [number, number]) => Math.floor(rows[y]! / 2 ** x) % 2 === 1;
	const used = groups(how, wide, high).filter((group) => group.some(has));
	const sides = images(how, wide, high, 0, 0).map(
		(_, side) => used.filter((group) => has(group[side]!)).length
	);
	const onLine =
		how === MIRROR.slanted
			? Array.from({ length: wide }, (_, i) => i).filter((i) => has([i, i]))
			: [];
	return {
		whole: used.length,
		sides,
		missing: sides.reduce((sum, side) => sum + used.length - side, 0),
		onLine: onLine.length
	};
}

const within = (n: number, [lo, hi]: Band) => n >= lo && n <= hi;

/** Whether a step of the ladder could ask the face with these numbers. */
export function mirrorMakes(step: MirrorStep, numbers: readonly number[]): boolean {
	const [how, wide, high, ...rows] = numbers as [How, number, number, ...number[]];
	if (!step.how.includes(how) || wide !== step.wide || high !== step.high) return false;
	if (rows.some((row, y) => row >= (y < high ? 2 ** wide : 1))) return false;
	const { whole, sides, missing, onLine } = mirrorTiles(numbers);
	const full = sides.filter((side) => side === whole).length;
	return (
		within(whole, step.tiles) &&
		within(onLine, step.onLine ?? [0, 0]) &&
		(step.missing === 'all'
			? full === 1 && missing === whole * (sides.length - 1)
			: within(missing, step.missing) &&
				// An emptied side is the steps that ask for all of it.
				(step.scattered ? full === 0 : full > 0 && sides.every((side) => side > 0)))
	);
}

/**
 * Mirror patterns ([[PRODUCT]] §4 "Puzzles"): a rug's pattern is the same on
 * both sides of a line (or in all four quarters of two), and some tiles are
 * missing. At least one of every group of mirror images always lies there,
 * or nothing would say that the others are missing.
 */
export const mirror: PuzzleGenerator = {
	kind: 'mirror',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['mirror'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = MIRROR_LADDER[difficulty - 1]!;
		const how = rng.pick(step.how);
		const { wide, high } = step;
		for (;;) {
			const used = rng.shuffle(groups(how, wide, high)).slice(0, rng.int(...step.tiles));
			const sides = used[0]!.length;
			/** The side that is whole, where one is. */
			const whole = rng.int(0, sides - 1);
			const tiles = new Set<[number, number]>(used.flat());
			if (step.missing === 'all') {
				for (const group of used)
					group.forEach((tile, side) => side !== whole && tiles.delete(tile));
			} else {
				let gone = rng.int(...step.missing);
				for (const tile of rng.shuffle([...tiles])) {
					const group = used.find((g) => g.includes(tile))!;
					if (!step.scattered && group[whole] === tile) continue;
					if (gone === 0 || group.filter((t) => tiles.has(t)).length === 1) continue;
					tiles.delete(tile);
					gone--;
				}
			}
			const rows = Array<number>(MAX_ROWS).fill(0);
			for (const [x, y] of tiles) rows[y]! += 2 ** x;
			if (step.onLine) {
				const line = rng.shuffle(Array.from({ length: wide }, (_, i) => i));
				for (const i of line.slice(0, rng.int(...step.onLine))) rows[i]! += 2 ** i;
			}
			const numbers = [how, wide, high, ...rows];
			if (!mirrorMakes(step, numbers)) continue;
			return {
				kind: 'mirror',
				difficulty,
				prompt: facePrompt({ kind: 'mirror', numbers }),
				answer: mirrorTiles(numbers).missing
			};
		}
	}
};
