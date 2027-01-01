import { describe, expect, it } from 'vitest';
import { tokenPuzzle } from '../src/doctor/tokens.js';
import {
	FACE_NUMBERS,
	MAX_FACE_NUMBER,
	UNIT_PAIRS,
	facePrompt,
	puzzleFace,
	readPuzzleFace,
	type PuzzleFace
} from '../src/puzzles/face.js';
import { generatePuzzle } from '../src/puzzles/registry.js';
import { ALL_PUZZLE_KINDS, MAX_DIFFICULTY, MIN_DIFFICULTY } from '../src/puzzles/types.js';
import { Rng } from '../src/rng.js';

/**
 * A puzzle's face ([[ARCHITECTURE]] `puzzles/face.ts`): the numbers every
 * prompt is written from, and all of a puzzle a player near a battle is
 * sent. The formatter and the reader must be each other's inverse over
 * everything the game asks, and neither may let anything but a sum through.
 */

describe('a puzzle and its face', () => {
	it('reads every prompt the game asks back to the numbers it was written from, and writes it again the same', () => {
		const bad: string[] = [];
		let biggest = 0;
		for (const kind of ALL_PUZZLE_KINDS) {
			for (let d = MIN_DIFFICULTY; d <= MAX_DIFFICULTY; d++) {
				// Every kind at every difficulty, its fallback edge included (a kind asked outside its range).
				const rng = new Rng(1000 * d + ALL_PUZZLE_KINDS.indexOf(kind));
				for (let i = 0; i < 60; i++) {
					const puzzle = generatePuzzle(rng, d, [kind]);
					const face = puzzleFace(puzzle);
					if (!face) {
						bad.push(`${kind}@${d}: no face for ${puzzle.prompt}`);
						continue;
					}
					if (face.kind !== kind || face.numbers.length !== FACE_NUMBERS[kind]) {
						bad.push(`${kind}@${d}: ${JSON.stringify(face)}`);
					}
					if (facePrompt(face) !== puzzle.prompt) bad.push(`${kind}@${d}: ${puzzle.prompt}`);
					if (
						JSON.stringify(readPuzzleFace(JSON.parse(JSON.stringify(face)))) !==
						JSON.stringify(face)
					) {
						bad.push(`${kind}@${d}: ${JSON.stringify(face)} does not read back`);
					}
					biggest = Math.max(biggest, ...face.numbers);
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
		// Every number any puzzle shows fits a face: the bound is never what drops one.
		expect(biggest).toBeLessThanOrEqual(MAX_FACE_NUMBER);
		// And the sample reached five digits (a difficulty-10 take-away's), so the bound was tried.
		expect(biggest).toBeGreaterThanOrEqual(10_000);
	});

	it('writes the prompts the game has always written', () => {
		const cases: [PuzzleFace, string][] = [
			[{ kind: 'add', numbers: [7, 5] }, '7 + 5 = ?'],
			[{ kind: 'sub', numbers: [12, 5] }, '12 − 5 = ?'],
			[{ kind: 'mul', numbers: [7, 8] }, '7 × 8 = ?'],
			[{ kind: 'div', numbers: [56, 7] }, '56 ÷ 7 = ?'],
			[{ kind: 'missing', numbers: [7, 12] }, '7 + ? = 12'],
			[{ kind: 'missing', numbers: [4, 20], times: true }, '4 × ? = 20'],
			[{ kind: 'sequence', numbers: [2, 4, 8, 16] }, '2, 4, 8, 16, ?'],
			[{ kind: 'sequence', numbers: [0, 1, 2, 3] }, '0, 1, 2, 3, ?'],
			[{ kind: 'sqrt', numbers: [144] }, '√144 = ?'],
			[{ kind: 'double', numbers: [0, 8] }, 'double(0, 8)'],
			[{ kind: 'double', numbers: [1, 70] }, 'double(1, 70)'],
			[{ kind: 'numberline', numbers: [300, 10, 10, 5, 4, 0] }, 'numberline(300, 10, 10, 5, 4, 0)'],
			[{ kind: 'numberline', numbers: [200, 20, 10, 5, 7, 1] }, 'numberline(200, 20, 10, 5, 7, 1)'],
			[
				{ kind: 'numberline', numbers: [9000, 100, 10, 5, 7, 0] },
				'numberline(9000, 100, 10, 5, 7, 0)'
			],
			[{ kind: 'balance', numbers: [0, 8, 5, 6] }, '8 + □ = 5 + 6'],
			[{ kind: 'balance', numbers: [1, 30, 25, 12] }, '30 − □ = 25 − 12'],
			[{ kind: 'balance', numbers: [2, 6, 4, 3] }, '6 × □ = 4 × 3'],
			[{ kind: 'balance', numbers: [3, 3, 4, 25] }, '3 × □ + 4 = 25'],
			[{ kind: 'balance', numbers: [4, 3, 2, 25] }, '3 × □ − 2 = 25'],
			[{ kind: 'thermometer', numbers: [0, 3, 5] }, 'thermometer(0, 3, 5)'],
			[{ kind: 'thermometer', numbers: [2, -4, 7] }, 'thermometer(2, -4, 7)'],
			[
				{ kind: 'kroner', numbers: [1, 0, 0, 0, 0, 0, 1, 0, 0, 37, 0] },
				'kroner(1, 0, 0, 0, 0, 0, 1, 0, 0, 37, 0)'
			],
			[{ kind: 'fraction', numbers: [3, 5, 35] }, 'fraction(3, 5, 35)'],
			[{ kind: 'shape', numbers: [1, 6, 4, 2, 1, 1] }, 'shape(1, 6, 4, 2, 1, 1)'],
			[
				{ kind: 'barchart', numbers: [1, 2, 0, 2, 3, 8, 5, 3, 0, 0] },
				'barchart(1, 2, 0, 2, 3, 8, 5, 3, 0, 0)'
			],
			[{ kind: 'clock', numbers: [1, 3, 15, 1, 20] }, 'clock(1, 3, 15, 1, 20)'],
			[{ kind: 'units', numbers: [0, 6, 3, 0] }, 'units(0, 6, 3, 0)'],
			[{ kind: 'units', numbers: [1, 2, 1, 20] }, 'units(1, 2, 1, 20)'],
			[{ kind: 'units', numbers: [2, 8, 3000, 0] }, 'units(2, 8, 3000, 0)'],
			[{ kind: 'units', numbers: [3, 2, 130, 2] }, 'units(3, 2, 130, 2)'],
			[{ kind: 'blocks', numbers: [0, 4, 1, 1] }, 'blocks(0, 4, 1, 1)'],
			[{ kind: 'blocks', numbers: [0, 9, 5, 1] }, 'blocks(0, 9, 5, 1)'],
			[{ kind: 'blocks', numbers: [0, 4, 3, 2] }, 'blocks(0, 4, 3, 2)'],
			[{ kind: 'blocks', numbers: [1, 6, 5, 270] }, 'blocks(1, 6, 5, 270)'],
			[{ kind: 'glyphs', numbers: [0, 0, 3, 0, 4, 0] }, 'glyphs(0, 0, 3, 0, 4, 0)'],
			[{ kind: 'glyphs', numbers: [1, 0, 4, 12, 4, 600] }, 'glyphs(1, 0, 4, 12, 4, 600)'],
			[
				{ kind: 'route', numbers: [4, 0, 3, 9, 8, 4, 2, 0, 0, 0] },
				'route(4, 0, 3, 9, 8, 4, 2, 0, 0, 0)'
			],
			[
				{ kind: 'pyramid', numbers: [3, 1, 0, 0, 9, 12, 0, 24] },
				'pyramid(3, 1, 0, 0, 9, 12, 0, 24)'
			],
			[{ kind: 'chance', numbers: [3, 4, 1, 1, 36] }, 'chance(3, 4, 1, 1, 36)'],
			[{ kind: 'percent', numbers: [3, 30, 60] }, 'percent(3, 30, 60)'],
			[
				{ kind: 'mirror', numbers: [0, 4, 3, 1, 3, 0, 0, 0, 0, 0, 0] },
				'mirror(0, 4, 3, 1, 3, 0, 0, 0, 0, 0, 0)'
			],
			[
				{ kind: 'coords', numbers: [0, 1, 1, 6, 7, 100, 234, 321, 543, 766, 860] },
				'coords(0, 1, 1, 6, 7, 100, 234, 321, 543, 766, 860)'
			]
		];
		for (const [face, prompt] of cases) {
			expect(facePrompt(face)).toBe(prompt);
			expect(puzzleFace({ kind: face.kind, prompt })).toStrictEqual(face);
		}
		// The doctor's sums go through the same formatter.
		expect(tokenPuzzle(23, 5).prompt).toBe('23 + 5 = ?');
		expect(tokenPuzzle(23, -5).prompt).toBe('23 − 5 = ?');
	});

	it('names each pair of units by the place it has always had, so a saved measuring puzzle reads the same', () => {
		// A battle saved mid-puzzle holds `units(how, pair, a, b)` and its answer: a pair
		// moved to another place would ask a kid "2 minutes = ? seconds" and judge 48 right.
		// Add a pair at the end, here and in `UNIT_PAIRS`; never move one.
		expect(UNIT_PAIRS.map((p) => `${p.big}-${p.small} ${p.per}`)).toEqual([
			'week-day 7',
			'day-hour 24',
			'hour-minute 60',
			'minute-second 60',
			'year-month 12',
			'km-m 1000',
			'm-cm 100',
			'cm-mm 10',
			'kg-g 1000',
			'l-dl 10'
		]);
	});

	it('reads no face from text the formatter did not write', () => {
		const notPrompts: [PuzzleFace['kind'], string][] = [
			['mul', '7 × 8 = ? hi'],
			['mul', 'Hi 7 × 8 = ?'],
			['mul', '7 × 8'],
			['mul', '7  × 8 = ?'],
			['mul', '7 + 8 = ?'],
			['add', '07 + 8 = ?'],
			['add', '100000 + 1 = ?'],
			['add', `${'9'.repeat(400)} + 1 = ?`],
			['sub', '-5 − 3 = ?'],
			['sequence', '1, 2, 3, ?'],
			['sequence', '1, 2, 3, 4, 5, ?'],
			['sqrt', '√144 = 12'],
			['missing', '7 − ? = 12'],
			['missing', 'Hello'],
			['sqrt', ''],
			['double', 'double(1, 7)'],
			['double', 'double(2, 8)'],
			['double', 'double(0, 0)'],
			['double', 'double(0, -8)'],
			['double', 'double(0,8)'],
			['double', 'double(0, 8, 1)'],
			['double', 'Double 8 = ?'],
			// The arrow on a number written (the middle, either end), or past the line's end.
			['numberline', 'numberline(300, 10, 10, 5, 5, 0)'],
			['numberline', 'numberline(300, 10, 10, 5, 0, 0)'],
			['numberline', 'numberline(300, 10, 10, 5, 10, 0)'],
			['numberline', 'numberline(300, 10, 10, 5, 10, 1)'],
			// Halfway between marks 5 apart is not a whole number; a third place for the arrow.
			['numberline', 'numberline(300, 5, 10, 5, 4, 1)'],
			['numberline', 'numberline(300, 10, 10, 5, 4, 2)'],
			// More numbers written than fit, a line too long, numbers not on its ends.
			['numberline', 'numberline(0, 1, 10, 2, 3, 0)'],
			['numberline', 'numberline(0, 1, 12, 6, 3, 0)'],
			['numberline', 'numberline(0, 1, 10, 3, 4, 0)'],
			['numberline', 'numberline(0, 0, 10, 5, 4, 0)'],
			['numberline', 'numberline(-10, 1, 10, 5, 3, 0)'],
			['numberline', 'numberline(99990, 10, 10, 5, 3, 0)'],
			// A line further than any step of the ladder goes: to 20,000, or to 10,010.
			['numberline', 'numberline(0, 2000, 10, 5, 3, 0)'],
			['numberline', 'numberline(9010, 100, 10, 5, 3, 0)'],
			['numberline', 'numberline(300, 10, 10, 5, 4)'],
			['balance', '8 + □ = 5 + 6 = ?'],
			['balance', '8 ÷ □ = 5 + 6'],
			['balance', '2 + □ = 1 + 1'],
			['balance', '7 × □ = 2 × 3'],
			['thermometer', 'thermometer(0, 3)'],
			['thermometer', 'thermometer(4, 3, 5)'],
			['thermometer', 'thermometer(2, 7, -4)'],
			['thermometer', 'thermometer(0,3,5)'],
			['thermometer', 'kroner(0, 3, 5)'],
			['kroner', 'kroner(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)'],
			['kroner', 'kroner(0, 11, 0, 0, 0, 0, 0, 0, 0, 0, 0)'],
			['kroner', 'kroner(1, 0, 0, 0, 0, 0, 1, 0, 0, 50, 0)'],
			['kroner', 'kroner(0, -1, 2, 0, 0, 0, 0, 0, 0, 0, 0)'],
			['fraction', 'fraction(3, 5, 34)'],
			['fraction', 'fraction(5, 5, 35)'],
			['fraction', 'fraction(1, 13, 26)'],
			['shape', 'shape(0, 11, 4, 0, 0, 1)'],
			['shape', 'shape(0, 6, 4, 6, 1, 0)'],
			['shape', 'shape(2, 5, 24, 0, 0, 0)'],
			['shape', 'shape(3, 5, 10, 0, 0, 0)'],
			['barchart', 'barchart(1, 2, 0, 2, 3, 3, 5, 8, 0, 0)'],
			['barchart', 'barchart(0, 3, 0, 0, 3, 3, 5, 8, 0, 0)'],
			['barchart', 'barchart(0, 1, 0, 0, 3, 3, 5, 11, 0, 0)'],
			['barchart', 'barchart(0, 1, 0, 0, 3, 3, 5, 8, 4, 0)'],
			['barchart', 'barchart(0, 1, 5, 0, 3, 3, 5, 8, 0, 0)'],
			['clock', 'clock(0, 13, 15, 0, 0)'],
			['clock', 'clock(0, 3, 60, 0, 0)'],
			['clock', 'clock(0, 3, 15, 1, 0)'],
			['clock', 'clock(1, 3, 15, 0, 0)'],
			['balance', '1 − □ = 2 − 9'],
			['barchart', 'barchart(0, 10, 0, 0, 2, 37, 0, 0, 0, 0)'],
			['shape', 'shape(2, 5, 0, 0, 0, 0)'],
			['fraction', 'fraction(2, 4, 8)'],
			['fraction', 'fraction(1, 7, 14)'],
			['thermometer', 'thermometer(1, 99, 99)'],
			// No such pair, no such ask; "2 m 100 cm", "250 cm = ? m", "130 minutes = 3 hours and ? minutes".
			['units', 'units(0, 10, 3, 0)'],
			['units', 'units(4, 6, 3, 0)'],
			['units', 'units(0, 6, 0, 0)'],
			['units', 'units(0, 6, 3, 5)'],
			['units', 'units(1, 6, 2, 100)'],
			['units', 'units(1, 6, 2, 0)'],
			['units', 'units(2, 6, 250, 0)'],
			['units', 'units(3, 2, 130, 3)'],
			['units', 'units(3, 2, 120, 2)'],
			['units', 'units(0, -6, 3, 0)'],
			// More big units than any step asks: "13 m", "13 m 5 cm", "780 minutes = ? hours", "13 hours and 10".
			['units', 'units(0, 6, 13, 0)'],
			['units', 'units(1, 6, 13, 5)'],
			['units', 'units(2, 2, 780, 0)'],
			['units', 'units(3, 2, 790, 13)'],
			// A stack with no blocks, too big to draw, or a box whose layers do not come out whole.
			['blocks', 'blocks(0, 0, 1, 1)'],
			['blocks', 'blocks(0, 10, 1, 1)'],
			['blocks', 'blocks(0, 7, 2, 2)'],
			['blocks', 'blocks(0, 4, 6, 1)'],
			['blocks', 'blocks(0, 4, 3, 7)'],
			['blocks', 'blocks(2, 4, 3, 2)'],
			['blocks', 'blocks(1, 4, 3, 25)'],
			['blocks', 'blocks(1, 4, 3, 12)'],
			['blocks', 'blocks(1, 6, 5, 300)'],
			['blocks', 'blocks(1, 1, 3, 9)'],
			['blocks', 'blocks(0, 4, 3)'],
			// One block, a tower, walls one block thick (nothing hidden), a box only 2 layers high.
			['blocks', 'blocks(0, 1, 1, 1)'],
			['blocks', 'blocks(0, 1, 1, 6)'],
			['blocks', 'blocks(0, 1, 5, 6)'],
			['blocks', 'blocks(0, 6, 1, 6)'],
			['blocks', 'blocks(1, 2, 2, 8)'],
			['blocks', 'blocks(1, 6, 5, 60)'],
			// A number bigger than doubling's ladder shows.
			['double', 'double(0, 1000)'],
			['double', 'double(1, 1000)'],
			// Egyptian signs no stone has: none, two kinds left out, nine arches with no gap or coil,
			// a total on a stone that is only read, and totals not the next whole hundred or two.
			['glyphs', 'glyphs(0, 0, 0, 0, 0, 0)'],
			['glyphs', 'glyphs(0, 2, 0, 0, 3, 0)'],
			['glyphs', 'glyphs(0, 0, 0, 9, 3, 0)'],
			['glyphs', 'glyphs(0, 0, 0, 2, 5, 100)'],
			['glyphs', 'glyphs(1, 0, 4, 3, 4, 434)'],
			['glyphs', 'glyphs(1, 0, 4, 3, 4, 700)'],
			['glyphs', 'glyphs(1, 2, 4, 3, 4, 2500)'],
			['glyphs', 'glyphs(2, 0, 4, 3, 4, 500)'],
			// A map there is not, a leg its map has not, one with no length, two ways as short, one way
			// shorter at a glance, the longest asked where the ladder does not, and fives with a 7.
			['route', 'route(6, 0, 3, 4, 0, 0, 0, 0, 0, 0)'],
			['route', 'route(0, 0, 3, 4, 2, 0, 0, 0, 0, 0)'],
			['route', 'route(0, 0, 3, 0, 0, 0, 0, 0, 0, 0)'],
			['route', 'route(2, 0, 3, 4, 2, 5, 0, 0, 0, 0)'],
			['route', 'route(2, 0, 3, 3, 9, 9, 0, 0, 0, 0)'],
			['route', 'route(2, 1, 3, 4, 5, 6, 0, 0, 0, 0)'],
			['route', 'route(4, 0, 45, 60, 37, 90, 15, 0, 0, 0)'],
			// A pyramid of four rows, one with a third stone in two rows, one that tells the stone it
			// asks, one with too few told, a middle stone that is no whole number, and a stone that
			// is not the two under it; and a corner asked that is the same as the one that shows.
			['pyramid', 'pyramid(4, 5, 1, 2, 3, 0, 0, 0)'],
			['pyramid', 'pyramid(2, 3, 4, 3, 2, 0, 0, 0)'],
			['pyramid', 'pyramid(2, 3, 4, 3, 0, 7, 0, 0)'],
			['pyramid', 'pyramid(3, 1, 0, 0, 0, 12, 0, 24)'],
			['pyramid', 'pyramid(3, 1, 4, 0, 5, 0, 0, 20)'],
			['pyramid', 'pyramid(3, 1, 0, 0, 20, 12, 0, 24)'],
			['pyramid', 'pyramid(3, 2, 7, 0, 0, 18, 0, 36)'],
			['pyramid', 'pyramid(3, 0, 0, 0, 13, 0, 23, 46)'],
			// A way to ask there is not, a walk off the grid, one that stands still, no stone where it
			// ends, a stone under the camel, two stones on a crossing, two with a digit, their
			// digits out of order, and none where along and up swapped lead.
			['coords', 'coords(8, 1, 1, 6, 7, 100, 234, 321, 543, 766, 860)'],
			['coords', 'coords(0, 5, 1, 6, 7, 100, 234, 321, 543, 766, 860)'],
			['coords', 'coords(0, 3, 4, 4, 4, 100, 234, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 100, 235, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 111, 234, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 134, 234, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 100, 134, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 234, 100, 321, 543, 766, 860)'],
			['coords', 'coords(0, 1, 1, 6, 7, 100, 234, 321, 553, 766, 860)'],
			// A rug of another size, a tile past its edge, one below its last row, one of the other
			// side there where the step leaves it empty, and a rug with nothing missing.
			['mirror', 'mirror(0, 4, 4, 1, 3, 0, 0, 0, 0, 0, 0)'],
			['mirror', 'mirror(0, 4, 3, 17, 3, 0, 0, 0, 0, 0, 0)'],
			['mirror', 'mirror(0, 4, 3, 1, 3, 0, 1, 0, 0, 0, 0)'],
			['mirror', 'mirror(0, 4, 3, 1, 7, 0, 0, 0, 0, 0, 0)'],
			['mirror', 'mirror(0, 4, 3, 9, 15, 0, 0, 0, 0, 0, 0)'],
			// Squares out of 90, a whole row and no more, a percent the ladder never asks, and a part
			// that is no whole number.
			['percent', 'percent(0, 43, 90)'],
			['percent', 'percent(1, 40, 100)'],
			['percent', 'percent(3, 55, 60)'],
			['percent', 'percent(3, 25, 50)'],
			// No circles, a way to ask there is not, draws the bag does not divide, more to be sure of
			// than there are, a percent that is no whole number, more stones than the bag holds, and as
			// many circles as triangles where the squares are then the answer.
			['chance', 'chance(0, 0, 4, 0, 0)'],
			['chance', 'chance(6, 4, 1, 1, 0)'],
			['chance', 'chance(3, 4, 1, 1, 35)'],
			['chance', 'chance(4, 4, 2, 2, 5)'],
			['chance', 'chance(5, 1, 1, 4, 0)'],
			['chance', 'chance(4, 7, 7, 7, 2)'],
			['chance', 'chance(2, 4, 4, 5, 0)'],
			['__proto__' as PuzzleFace['kind'], '1 + 1 = ?'],
			['constructor' as PuzzleFace['kind'], '1 + 1 = ?']
		];
		for (const [kind, prompt] of notPrompts)
			expect(puzzleFace({ kind, prompt }), prompt).toBeNull();
	});

	it('reads a face off the wire only as a kind and as many whole numbers in bounds as it shows', () => {
		const good: PuzzleFace = { kind: 'mul', numbers: [7, 8] };
		expect(readPuzzleFace(good)).toStrictEqual(good);
		// A thermometer is the one face that reads below 0.
		const cold: PuzzleFace = { kind: 'thermometer', numbers: [2, -4, 7] };
		expect(readPuzzleFace(cold)).toStrictEqual(cold);
		expect(readPuzzleFace({ kind: 'missing', numbers: [4, 20], times: true })).toStrictEqual({
			kind: 'missing',
			numbers: [4, 20],
			times: true
		});
		// A new object of the known fields: nothing added passes.
		const read = readPuzzleFace({ ...good, words: 'hello', prompt: 'hi' });
		expect(read).toStrictEqual(good);
		expect(read).not.toBe(good);
		for (const junk of [
			null,
			undefined,
			'7 × 8 = ?',
			[7, 8],
			{ kind: 'mul' },
			{ kind: 'mul', numbers: [7] },
			{ kind: 'mul', numbers: [7, 8, 9] },
			{ kind: 'mul', numbers: [7, 8.5] },
			{ kind: 'mul', numbers: [7, -8] },
			{ kind: 'mul', numbers: [7, MAX_FACE_NUMBER + 1] },
			{ kind: 'mul', numbers: [7, '8'] },
			{ kind: 'mul', numbers: [7, Number.NaN] },
			{ kind: 'mul', numbers: { 0: 7, 1: 8, length: 2 } },
			{ kind: 'mul', numbers: [7, 8], times: true },
			{ kind: 'missing', numbers: [4, 20], times: false },
			{ kind: 'missing', numbers: [4, 20], times: 'yes' },
			{ kind: 'divide', numbers: [7, 8] },
			{ kind: '__proto__', numbers: [7, 8] },
			{ kind: 'sequence', numbers: [1, 2, 3] },
			{ kind: 'mul', numbers: [-7, 8] },
			{ kind: 'thermometer', numbers: [0, 3] },
			{ kind: 'thermometer', numbers: [0, 3, -5] },
			{ kind: 'thermometer', numbers: [0, -MAX_FACE_NUMBER - 1, 5] },
			{ kind: 'kroner', numbers: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
			{ kind: 'fraction', numbers: [3, 5, 34] },
			{ kind: 'shape', numbers: [0, 40, 4, 0, 0, 0] },
			{ kind: 'barchart', numbers: [0, 1, 0, 0, 3, 3, 5, 80, 0, 0] },
			{ kind: 'clock', numbers: [0, 0, 15, 0, 0] },
			{ kind: 'balance', numbers: [5, 1, 2, 3] },
			{ kind: 'units', numbers: [1, 6, 2, 100] },
			{ kind: 'units', numbers: [0, 6, 3] }
		]) {
			expect(readPuzzleFace(junk), JSON.stringify(junk)).toBeNull();
		}
	});
});
