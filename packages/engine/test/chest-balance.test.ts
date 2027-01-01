import { describe, expect, it } from 'vitest';
import { CHEST_CHANCES } from '../src/chests/marks.js';
import { CHEST_FLOOR, chestDifficulty, chestKinds, drawChestPuzzle } from '../src/chests/puzzle.js';
import type { LandId } from '../src/lands/ids.js';
import { puzzleTopic, recordAnswers, type PuzzleRecord } from '../src/puzzles/record.js';
import { generatePuzzle, getGenerator } from '../src/puzzles/registry.js';
import type { PuzzleKind } from '../src/puzzles/types.js';
import { Rng } from '../src/rng.js';

/**
 * How hard a treasure chest is for simulated kids ([[PRODUCT]] §4 "Treasure
 * chests"). A kid has a level (the difficulty they get right half the time),
 * a little better or worse at each kind, and a slope: how fast sums go from
 * easy to impossible for them. They play battles near their level, then meet
 * a chest. A kid who did not see a puzzle at once is less sure to on a second
 * look at the same one (`STUCK`), so the chances are not three fresh throws.
 */
const LEVELS = [2, 4, 6, 8] as const;
const SLOPES = [0.7, 1, 1.5] as const;
/** After a miss, a kid's level at that very puzzle is this much lower. */
const STUCK = 0.5;

const right = (level: number, difficulty: number, slope: number): number =>
	1 / (1 + Math.exp((difficulty - level) * slope));

const gauss = (rng: Rng): number =>
	Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

function kid(rng: Rng, land: LandId, level: number, slope: number, answers: number) {
	const skill = new Map<PuzzleKind, number>();
	const at = (kind: PuzzleKind): number => {
		let s = skill.get(kind);
		if (s === undefined) skill.set(kind, (s = level + gauss(rng) * 0.8));
		return s;
	};
	const kinds = rng.shuffle([...chestKinds({}, land), ...KINDS[land]]).slice(0, 6);
	let record: PuzzleRecord = {};
	for (let i = 0; i < answers; i++) {
		const kind = rng.pick(kinds);
		const { minDifficulty, maxDifficulty } = getGenerator(kind);
		// Battles are fought a little under the kid's level.
		const wanted = Math.round(level - 1 + gauss(rng) * 1.2);
		const difficulty = Math.min(maxDifficulty, Math.max(minDifficulty, wanted));
		const puzzle = generatePuzzle(rng, difficulty, [kind]);
		const correct = rng.chance(right(at(kind), puzzle.difficulty, slope));
		const judged = {
			type: 'answer-judged' as const,
			input: '',
			correct,
			left: 1,
			topic: puzzleTopic(puzzle),
			kind,
			difficulty: puzzle.difficulty
		};
		record = recordAnswers(record, [judged], { where: 'chest' });
	}
	return { record, at };
}

const KINDS: Record<LandId, PuzzleKind[]> = {
	nordland: ['mul', 'div', 'sequence', 'missing', 'double', 'sqrt'],
	arctic: ['thermometer', 'kroner', 'fraction', 'barchart', 'clock', 'units'],
	desert: ['glyphs', 'route', 'pyramid', 'coords', 'mirror', 'percent', 'chance']
};

/** Of `kids` simulated kids, the share who open their chest, and the mean difficulty asked. */
function simulate(land: LandId, level: number, slope: number, answers: number, kids = 150) {
	const rng = new Rng(level * 1000 + slope * 10 + answers + (land === 'arctic' ? 7 : 0));
	let opened = 0;
	let first = 0;
	let asked = 0;
	for (let k = 0; k < kids; k++) {
		const { record, at } = kid(rng, land, level, slope, answers);
		const { kind, difficulty } = drawChestPuzzle(rng.int(0, 2 ** 31), record, land);
		asked += difficulty;
		for (let chance = 0; chance < CHEST_CHANCES; chance++) {
			if (!rng.chance(right(at(kind) - chance * STUCK, difficulty, slope))) continue;
			opened++;
			if (chance === 0) first++;
			break;
		}
	}
	return { opened: opened / kids, first: first / kids, asked: asked / kids };
}

describe('a treasure chest is hard for the kid who finds it', () => {
	it('opens for about half the kids, whatever they manage', { timeout: 180_000 }, () => {
		const rows: string[] = [];
		const shares: { level: number; slope: number; opened: number }[] = [];
		for (const land of ['nordland', 'arctic'] as const) {
			for (const level of LEVELS) {
				for (const slope of SLOPES) {
					const s = simulate(land, level, slope, 100);
					rows.push(
						`| ${land} | ${level} | ${slope} | ${s.asked.toFixed(1)} | ${Math.round(s.first * 100)}% | ${Math.round(s.opened * 100)}% |`
					);
					shares.push({ level, slope, opened: s.opened });
				}
			}
		}
		if (process.env.CHEST_TABLE) console.log(rows.join('\n'));
		// Level 2 meets the floor (`CHEST_FLOOR`): harder for them, by design.
		const met = shares.filter((s) => s.level > 2);
		const mean = met.reduce((a, s) => a + s.opened, 0) / met.length;
		expect(mean).toBeGreaterThan(0.45);
		expect(mean).toBeLessThan(0.65);
		// The estimate assumes a slope of 1; a kid whose sums go from easy to impossible faster or
		// slower than that lands further from half, never out of reach nor handed over.
		for (const { opened } of shares) {
			expect(opened).toBeGreaterThan(0.15);
			expect(opened).toBeLessThan(0.85);
		}
	});

	it('never asks a new kid less than the floor, nor anyone past the end of a ladder', () => {
		for (const land of ['nordland', 'arctic'] as const) {
			for (const kind of chestKinds({}, land)) {
				const { maxDifficulty } = getGenerator(kind);
				const difficulty = chestDifficulty({}, kind);
				expect(difficulty).toBeGreaterThanOrEqual(Math.min(CHEST_FLOOR, maxDifficulty));
				expect(difficulty).toBeLessThanOrEqual(maxDifficulty);
			}
		}
	});

	it('asks a kid who gets more right a harder puzzle', () => {
		const counts = (tried: number, ok: number): PuzzleRecord => ({
			mul: {
				tried,
				right: ok,
				recent: '',
				byDifficulty: {
					mul: [
						[0, 0],
						[0, 0],
						[0, 0],
						[tried, ok]
					]
				}
			}
		});
		const asked = [2, 10, 19].map((ok) => chestDifficulty(counts(20, ok), 'mul'));
		expect(asked[0]!).toBeLessThan(asked[1]!);
		expect(asked[1]!).toBeLessThan(asked[2]!);
	});
});
