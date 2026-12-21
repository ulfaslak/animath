import { MAX_DIFFICULTY, MIN_DIFFICULTY, Rng, generatePuzzle, puzzleFace } from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import {
	BOX,
	NEEDLE_HALF,
	NEEDLE_X,
	WIDTH,
	balancePlates,
	balanceSides
} from '../src/ui/pictures/balance-layout';

/** The faces of balance puzzles the engine makes at `difficulty`, as the page reads them. */
function faces(difficulty: number, count: number): number[][] {
	const rng = new Rng(7000 + difficulty);
	return Array.from({ length: count }, () => {
		const face = puzzleFace(generatePuzzle(rng, difficulty, ['balance']));
		if (!face || face.kind !== 'balance') throw new Error('not a balance face');
		return [...face.numbers];
	});
}

/**
 * The balance's picture ([[UI_SPEC]] § Battle mode, "Puzzle pictures"):
 * every weight of every face the ladder asks stands on its own side of the
 * needle, inside the picture, at full size, so its numbers are never under
 * 16 px on a phone's slot.
 */
describe("the balance's picture", () => {
	const all = Array.from({ length: MAX_DIFFICULTY - MIN_DIFFICULTY + 1 }, (_, i) =>
		faces(MIN_DIFFICULTY + i, 200)
	).flat();

	it('keeps each side clear of the needle and inside the picture, at full size', () => {
		const wrong: string[] = [];
		for (const numbers of all) {
			const [left, right] = balancePlates(numbers);
			const leftEnd = Math.max(...left.weights.map((w) => w.x + w.width));
			const leftStart = Math.min(...left.weights.map((w) => w.x));
			const rightStart = Math.min(...right.weights.map((w) => w.x));
			const rightEnd = Math.max(...right.weights.map((w) => w.x + w.width));
			// A weight's outline is 2.5 wide, half of it outside the weight: all of it inside
			// the picture, and 2 clear of the needle's tip.
			const outline = 1.25;
			if (
				leftEnd + outline > NEEDLE_X - NEEDLE_HALF - 2 ||
				rightStart - outline < NEEDLE_X + NEEDLE_HALF + 2 ||
				leftStart - outline < 0 ||
				rightEnd + outline > WIDTH ||
				left.scale !== 1 ||
				right.scale !== 1
			) {
				wrong.push(numbers.join(','));
			}
		}
		expect(wrong).toEqual([]);
	});

	it('puts the box on the left, in one weight, and every number of the sum on a weight', () => {
		for (const numbers of all) {
			const [left, right] = balanceSides(numbers);
			expect(left.filter((w) => w.includes(BOX))).toHaveLength(1);
			expect(right.some((w) => w.includes(BOX))).toBe(false);
			const written = [...left, ...right].flat().filter((p) => typeof p === 'number');
			expect(written.sort((a, b) => a - b)).toEqual(numbers.slice(1).sort((a, b) => a - b));
		}
	});

	it('draws the longest side the ladder asks, "9 × □ − 20", at full size', () => {
		const [left] = balancePlates([4, 9, 20, 61]);
		expect(left.scale).toBe(1);
		expect(left.weights).toHaveLength(1);
	});
});
