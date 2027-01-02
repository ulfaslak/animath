import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/**
 * What a `chance` face's first number says it asks of a bag of stones, the
 * circles the ones it is about: how many chances out of all of them
 * (`chances`), or of not getting one (`not`); how many circles must go in
 * before they are as many as the rest (`even`); how many to expect in so
 * many draws, each put back (`expect`); how many stones to take to be sure
 * of so many (`sure`); or the chance in percent (`percent`).
 */
export const CHANCE = { chances: 0, not: 1, even: 2, expect: 3, sure: 4, percent: 5 } as const;

/** The most stones in a bag: four rows of five. */
const MAX_STONES = 20;

/**
 * One step of the chance ladder: what it asks; how many circles, triangles
 * and squares there are, and how many stones in all where that is drawn
 * first (`totals`); how many circles must go in (`more`); and the face's
 * last number: how many times over the whole bag is drawn (`rounds`), or how
 * many circles to be sure of (`sure`).
 */
export interface ChanceStep {
	how: (typeof CHANCE)[keyof typeof CHANCE];
	circles: Band;
	triangles: Band;
	squares: Band;
	totals?: readonly number[];
	atLeast?: number;
	more?: Band;
	rounds?: Band;
	sure?: Band;
}

const ANY: Band = [1, MAX_STONES];
const NONE: Band = [0, 0];

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay): chances out of a bag of two shapes and of three, the chance of
 * not getting one, and as many as the other shape, then as all the rest;
 * what to expect of one circle at 6 and of several at 8; being sure of one
 * at 7 and of two or three at 9; and percent at 10.
 */
export const CHANCE_LADDER: readonly ChanceStep[] = [
	{ how: CHANCE.chances, circles: ANY, triangles: ANY, squares: NONE, totals: [4, 5, 6, 7, 8] },
	{ how: CHANCE.chances, circles: [2, 6], triangles: [1, 5], squares: [1, 5], atLeast: 8 },
	{ how: CHANCE.not, circles: [1, 5], triangles: [2, 6], squares: [2, 6] },
	{ how: CHANCE.even, circles: [1, 5], triangles: [3, 12], squares: NONE, more: [2, 7] },
	{ how: CHANCE.even, circles: [1, 5], triangles: [2, 7], squares: [2, 7], more: [2, 13] },
	{
		how: CHANCE.expect,
		circles: [1, 1],
		triangles: ANY,
		squares: [0, MAX_STONES],
		totals: [2, 3, 4, 5],
		rounds: [3, 10]
	},
	{ how: CHANCE.sure, circles: [2, 6], triangles: [1, 7], squares: [1, 7], sure: [1, 1] },
	{
		how: CHANCE.expect,
		circles: [2, 4],
		triangles: ANY,
		squares: ANY,
		totals: [4, 5, 6, 7, 8],
		rounds: [3, 9]
	},
	{ how: CHANCE.sure, circles: [4, 7], triangles: [2, 7], squares: [2, 7], sure: [2, 3] },
	{ how: CHANCE.percent, circles: ANY, triangles: ANY, squares: ANY, totals: [4, 5, 10, 20] }
];

const within = (n: number, [lo, hi]: Band) => n >= lo && n <= hi;

/**
 * As many circles as another shape, where circles are to be made as many as
 * all the rest: the other third shape is the answer, standing in the bag and
 * in the hint ((4 + 5) − 4). Never asked.
 */
const givenAway = (how: number, circles: number, others: readonly number[]) =>
	how === CHANCE.even && others.includes(circles);

/** Whether a step of the ladder could ask the face with these numbers. */
export function chanceMakes(step: ChanceStep, numbers: readonly number[]): boolean {
	const [how, circles, triangles, squares, n] = numbers as [number, number, number, number, number];
	const total = circles + triangles + squares;
	const last = step.sure
		? within(n, step.sure)
		: step.rounds
			? n % total === 0 && within(n / total, step.rounds)
			: n === 0;
	return (
		how === step.how &&
		within(circles, step.circles) &&
		within(triangles, step.triangles) &&
		within(squares, step.squares) &&
		total >= (step.atLeast ?? 2) &&
		total <= MAX_STONES &&
		(!step.totals || step.totals.includes(total)) &&
		!givenAway(how, circles, [triangles, squares]) &&
		(!step.more || within(triangles + squares - circles, step.more)) &&
		last
	);
}

/**
 * Chance ([[PRODUCT]] §4 "Puzzles"): a bag of stones of up to three shapes,
 * and one taken without looking. Every answer is a whole number, and the
 * words never make a game of it: nothing is won.
 */
export const chance: PuzzleGenerator = {
	kind: 'chance',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['chance'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = CHANCE_LADDER[difficulty - 1]!;
		for (;;) {
			const total = step.totals ? rng.pick(step.totals) : MAX_STONES;
			const upTo = ([lo, hi]: Band, left: number) => rng.int(lo, Math.max(lo, Math.min(hi, left)));
			const circles = upTo(step.circles, total - 1 - step.squares[0]);
			const triangles =
				step.totals && step.squares === NONE
					? total - circles
					: upTo(step.triangles, total - circles - step.squares[0]);
			const squares = step.totals
				? total - circles - triangles
				: upTo(step.squares, total - circles - triangles);
			const rest = triangles + squares;
			const n = step.sure
				? rng.int(...step.sure)
				: step.rounds
					? total * rng.int(...step.rounds)
					: 0;
			const numbers = [step.how, circles, triangles, squares, n];
			if (!chanceMakes(step, numbers)) continue;
			const answer = {
				[CHANCE.chances]: circles,
				[CHANCE.not]: rest,
				[CHANCE.even]: rest - circles,
				[CHANCE.expect]: (n / total) * circles,
				[CHANCE.sure]: rest + n,
				[CHANCE.percent]: (100 / total) * circles
			}[step.how];
			return {
				kind: 'chance',
				difficulty,
				prompt: facePrompt({ kind: 'chance', numbers }),
				answer
			};
		}
	}
};
