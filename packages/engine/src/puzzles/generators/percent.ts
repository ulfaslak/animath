import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/**
 * What a `percent` face's first number says it asks: how many of 100 squares
 * have a flower (`squares`), the same as a percent (`flowers`), the percent
 * with none (`bare`), or so many percent of an amount (`part`).
 */
export const PERCENT = { squares: 0, flowers: 1, bare: 2, part: 3 } as const;

/** So many percent of an amount that is `times` many of `of`, which makes the part a whole number. */
interface Share {
	p: number;
	of: number;
	times: Band;
}

/**
 * One step of the percent ladder: the squares' counts it takes (`rows` full
 * rows of ten and `more`), and as what; or the shares of an amount.
 */
export type PercentStep =
	{ how: readonly (0 | 1 | 2)[]; rows: Band; more: Band } | { shares: readonly Share[] };

/** The first difficulty of the ladder: a percent is no puzzle for a kid of 6 or 7. */
const FIRST = 3;

/**
 * Index = difficulty − 3, on the school-year scale ([[DECISIONS]] §
 * Gameplay). "Out of 100", read by full rows, at 3 and 4; the word percent,
 * with flowers or without, at 5; then a part of an amount: a half and a
 * tenth at 6, a fifth and a quarter at 7, tenths and three quarters at 8 and
 * 9, and at 10 the fives, and 90%.
 */
export const PERCENT_LADDER: readonly PercentStep[] = [
	{ how: [PERCENT.squares], rows: [1, 5], more: [1, 5] },
	{ how: [PERCENT.squares], rows: [5, 9], more: [6, 9] },
	{ how: [PERCENT.flowers, PERCENT.bare], rows: [2, 8], more: [1, 9] },
	{
		shares: [
			{ p: 50, of: 2, times: [6, 30] },
			{ p: 10, of: 10, times: [2, 10] }
		]
	},
	{
		shares: [
			{ p: 10, of: 10, times: [11, 20] },
			{ p: 20, of: 10, times: [2, 6] },
			{ p: 25, of: 4, times: [3, 10] }
		]
	},
	{
		shares: [
			{ p: 20, of: 10, times: [7, 12] },
			{ p: 30, of: 10, times: [2, 10] },
			{ p: 25, of: 4, times: [11, 20] },
			{ p: 75, of: 4, times: [2, 10] }
		]
	},
	{
		shares: [
			{ p: 40, of: 10, times: [3, 15] },
			{ p: 60, of: 10, times: [3, 15] },
			{ p: 70, of: 10, times: [2, 12] },
			{ p: 80, of: 10, times: [2, 12] },
			{ p: 75, of: 4, times: [11, 20] }
		]
	},
	{
		shares: [
			{ p: 5, of: 20, times: [3, 20] },
			{ p: 15, of: 20, times: [2, 10] },
			{ p: 35, of: 20, times: [2, 8] },
			{ p: 45, of: 20, times: [2, 8] },
			{ p: 90, of: 10, times: [4, 20] }
		]
	}
];

const within = (n: number, [lo, hi]: Band) => n >= lo && n <= hi;

/** Whether a step of the ladder could ask the face with these numbers. */
export function percentMakes(step: PercentStep, numbers: readonly number[]): boolean {
	const [how, p, amount] = numbers as [number, number, number];
	if ('shares' in step)
		return (
			how === PERCENT.part &&
			step.shares.some(
				(share) =>
					share.p === p && amount % share.of === 0 && within(amount / share.of, share.times)
			)
		);
	return (
		step.how.some((asked) => asked === how) &&
		amount === 100 &&
		within(Math.floor(p / 10), step.rows) &&
		within(p % 10, step.more)
	);
}

/**
 * Percent ([[PRODUCT]] §4 "Puzzles"): squares in bloom out of 100, then a
 * part of an amount of water. It starts at 3, as measuring sums do.
 */
export const percent: PuzzleGenerator = {
	kind: 'percent',
	minDifficulty: FIRST,
	maxDifficulty: 10,
	topics: () => ['percent'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = PERCENT_LADDER[difficulty - FIRST]!;
		const asks = (how: number, p: number, amount: number, answer: number): Puzzle => ({
			kind: 'percent',
			difficulty,
			prompt: facePrompt({ kind: 'percent', numbers: [how, p, amount] }),
			answer
		});
		if ('shares' in step) {
			const { p, of, times } = rng.pick(step.shares);
			const amount = of * rng.int(...times);
			return asks(PERCENT.part, p, amount, (amount * p) / 100);
		}
		const how = rng.pick(step.how);
		const p = rng.int(...step.rows) * 10 + rng.int(...step.more);
		return asks(how, p, 100, how === PERCENT.bare ? 100 - p : p);
	}
};
