import { MAX_DIFFICULTY, MIN_DIFFICULTY, Rng, generatePuzzle, puzzleFace } from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import {
	BOX,
	CENTRES,
	FONT,
	NEEDLE_HALF,
	NEEDLE_X,
	PLATE_W,
	PLATE_Y,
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
 * every weight of every face the ladder asks stands on its own plate, clear
 * of the needle, inside the picture, at full size. `scripts/doctor-fit.mjs`
 * measures its numbers on screen, at every size a kid plays on.
 */
describe("the balance's picture", () => {
	const all = Array.from({ length: MAX_DIFFICULTY - MIN_DIFFICULTY + 1 }, (_, i) =>
		faces(MIN_DIFFICULTY + i, 200)
	).flat();

	it('stands every weight on its own plate, inside the picture, at full size', () => {
		const wrong: string[] = [];
		for (const numbers of all) {
			balancePlates(numbers).forEach((plate, i) => {
				const centre = CENTRES[i]!;
				// A weight's outline is 2.5 wide, half of it outside the weight: all of it on the plate.
				const outline = 1.25;
				for (const w of plate.weights) {
					if (
						w.x - outline < centre - PLATE_W / 2 ||
						w.x + w.width + outline > centre + PLATE_W / 2 ||
						w.y - outline < 0 ||
						w.y + w.height > PLATE_Y ||
						plate.scale !== 1
					) {
						wrong.push(numbers.join(','));
					}
				}
			});
		}
		expect(wrong).toEqual([]);
		// The plates are clear of the needle's tip, so every weight on them is.
		expect(CENTRES[0] + PLATE_W / 2).toBeLessThan(NEEDLE_X - NEEDLE_HALF);
		expect(CENTRES[1] - PLATE_W / 2).toBeGreaterThan(NEEDLE_X + NEEDLE_HALF);
	});

	it('draws its numbers at 16 px or more in its narrowest slot, 140 px wide', () => {
		// A 667×375 phone held sideways, beside the number pad (`.with-pad.pictured.balance .picture-slot`).
		expect((FONT * 140) / WIDTH).toBeGreaterThanOrEqual(16);
	});

	it('puts the box on the left, in one weight, and every number of the sum on a weight', () => {
		for (const numbers of all) {
			const [left, right] = balanceSides(numbers);
			expect(left.filter((w) => w.flat().includes(BOX))).toHaveLength(1);
			expect(right.some((w) => w.flat().includes(BOX))).toBe(false);
			const written = [...left, ...right].flat(2).filter((p) => typeof p === 'number');
			expect(written.sort((a, b) => a - b)).toEqual(numbers.slice(1).sort((a, b) => a - b));
		}
	});

	it('writes a side with a minus as a column sum, the minus starting its last line', () => {
		expect(balanceSides([1, 73, 41, 18])).toEqual([[[[73], ['−', BOX]]], [[[41], ['−', 18]]]]);
		expect(balanceSides([4, 9, 20, 61])[0]).toEqual([
			[
				[9, '×', BOX],
				['−', 20]
			]
		]);
		expect(balanceSides([3, 4, 5, 25])).toEqual([[[[4, '×', BOX]], [[5]]], [[[25]]]]);
	});
});
