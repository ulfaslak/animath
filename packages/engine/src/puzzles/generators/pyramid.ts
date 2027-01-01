import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/**
 * The stones of a number pyramid, by their place in a `pyramid` face: three
 * at the bottom (0 1 2), two over them (3 4) and one on top (5), each the
 * two it stands on added together. A pyramid of two rows is stones 0, 1 and 3.
 */
type Stone = 0 | 1 | 2 | 3 | 4 | 5;

/** The same stones seen from the other side: left and right change places. */
const TURNED: readonly Stone[] = [2, 1, 0, 4, 3, 5];

/**
 * One step of the pyramid ladder: how many rows, what the bottom stones are
 * drawn from, which stones show their number, and which is asked. A pyramid
 * of three rows is drawn either way round.
 */
export interface PyramidStep {
	rows: 2 | 3;
	bottom: Band;
	shown: readonly Stone[];
	asked: Stone;
}

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay). Up from the bottom at 1 to 4, two rows and then three; down
 * from the top at 5 to 8, two steps (the middle stone) and then three (the
 * far corner); at 9 and 10 the top and both corners, where the middle is in
 * the top twice.
 */
export const PYRAMID_LADDER: readonly PyramidStep[] = [
	{ rows: 2, bottom: [1, 5], shown: [0, 1], asked: 3 },
	{ rows: 2, bottom: [4, 9], shown: [0, 1], asked: 3 },
	{ rows: 3, bottom: [1, 5], shown: [0, 1, 2], asked: 5 },
	{ rows: 3, bottom: [3, 9], shown: [0, 1, 2], asked: 5 },
	{ rows: 3, bottom: [2, 9], shown: [2, 3, 5], asked: 1 },
	{ rows: 3, bottom: [5, 15], shown: [2, 3, 5], asked: 1 },
	{ rows: 3, bottom: [5, 15], shown: [0, 3, 5], asked: 2 },
	{ rows: 3, bottom: [11, 25], shown: [0, 3, 5], asked: 2 },
	{ rows: 3, bottom: [2, 12], shown: [0, 2, 5], asked: 1 },
	{ rows: 3, bottom: [8, 25], shown: [0, 2, 5], asked: 1 }
];

/** Every stone's number, from the bottom ones. */
function built(a: number, b: number, c: number): number[] {
	return [a, b, c, a + b, b + c, a + 2 * b + c];
}

/**
 * A corner asked for that is the same as the one that shows: the answer
 * stands on the pyramid, and in the hint ((46 − 23) − (23 − 13)). Never asked.
 */
const givenAway = (step: PyramidStep, a: number, c: number) => step.asked === 2 && a === c;

/** The bottom stones of a pyramid a step shows this way round, worked out from the ones with a number. */
function bottomOf(step: PyramidStep, n: readonly number[]): [number, number, number] {
	const at = (i: Stone) => n[i]!;
	const shows = (i: Stone) => step.shown.includes(i);
	if (step.rows === 2) return [at(0), at(1), 0];
	// The corner that shows, or the far one (0) from the middle stone over it and the next.
	if (shows(0) && shows(1)) return [at(0), at(1), at(2)];
	if (shows(0) && shows(2)) return [at(0), (at(5) - at(0) - at(2)) / 2, at(2)];
	if (shows(0)) {
		const b = at(3) - at(0);
		return [at(0), b, at(5) - at(3) - b];
	}
	const b = at(5) - at(3) - at(2);
	return [at(3) - b, b, at(2)];
}

/** Whether a step of the ladder could ask the face with these numbers. */
export function pyramidMakes(step: PyramidStep, numbers: readonly number[]): boolean {
	const [rows, asked] = numbers;
	const stones = numbers.slice(2);
	if (rows !== step.rows) return false;
	const sides = step.rows === 2 ? [stones] : [stones, TURNED.map((i) => stones[i]!)];
	return sides.some((n, turned) => {
		if (asked !== (turned ? TURNED[step.asked] : step.asked)) return false;
		if (n.some((x, i) => x > 0 !== step.shown.includes(i as Stone))) return false;
		const bottom = bottomOf(step, n);
		const [lo, hi] = step.bottom;
		const drawn = step.rows === 2 ? bottom.slice(0, 2) : bottom;
		// Whole numbers from the step's band, and every stone that shows is the two under it.
		return (
			!givenAway(step, bottom[0], bottom[2]) &&
			drawn.every((x) => Number.isInteger(x) && x >= lo && x <= hi) &&
			step.shown.every((i) => built(...bottom)[i] === n[i])
		);
	});
}

/**
 * Number pyramids ([[PRODUCT]] §4 "Puzzles"): two stones added together
 * make the stone over them, and one is asked. Adding on the way up, working
 * backwards in several steps on the way down.
 */
export const pyramid: PuzzleGenerator = {
	kind: 'pyramid',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['pyramid'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = PYRAMID_LADDER[difficulty - 1]!;
		const draw = () => rng.int(...step.bottom);
		const [a, b] = [draw(), draw()];
		let c = step.rows === 3 ? draw() : 0;
		while (givenAway(step, a, c)) c = draw();
		const all = built(a, b, c);
		const turned = step.rows === 3 && rng.chance(0.5);
		const shown = all.map((x, i) => (step.shown.includes(i as Stone) ? x : 0));
		return {
			kind: 'pyramid',
			difficulty,
			prompt: facePrompt({
				kind: 'pyramid',
				numbers: [
					step.rows,
					turned ? TURNED[step.asked]! : step.asked,
					...(turned ? TURNED.map((i) => shown[i]!) : shown)
				]
			}),
			answer: all[step.asked]!
		};
	}
};
