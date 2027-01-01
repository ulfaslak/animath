import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';
import type { Band } from './arithmetic.js';

/** What a `glyphs` face's first number says: read the signs, or how much is missing up to a total. */
export const GLYPHS = { read: 0, missing: 1 } as const;

/** What the signs are worth, in a face's order: a flower, a coil, an arch, a stroke. */
export const GLYPH_WORTH = [1000, 100, 10, 1] as const;

/**
 * One step of the Egyptian numbers' ladder: how many of each sign
 * (`GLYPH_WORTH`'s order) the stone has; how often one of them, never the
 * biggest, is left out (`gap`, a share of the puzzles: 302 has no arches);
 * and, where the kid is asked how much is missing, the round number the
 * stone must come up to (`upTo`: the next whole hundred or thousand, or the
 * one after it).
 */
export interface GlyphsStep {
	signs: readonly [Band, Band, Band, Band];
	gap?: number;
	upTo?: 100 | 1000;
}

const NONE: Band = [0, 0];

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay). Tens and ones at 1 and 2, hundreds at 3, an empty place at 4,
 * thousands at 5; more than nine of a sign at 6 and 7, so ten of one must be
 * seen as one of the next; and from 8 how much is missing up to a whole
 * hundred or thousand.
 */
export const GLYPHS_LADDER: readonly GlyphsStep[] = [
	{ signs: [NONE, NONE, [1, 3], [1, 9]] },
	{ signs: [NONE, NONE, [4, 8], [2, 9]] },
	{ signs: [NONE, [1, 3], [1, 5], [1, 5]] },
	{ signs: [NONE, [2, 5], [3, 9], [3, 9]], gap: 1 },
	{
		signs: [
			[1, 3],
			[1, 5],
			[1, 5],
			[1, 5]
		],
		gap: 0.5
	},
	{ signs: [NONE, [1, 3], [10, 14], [2, 6]] },
	{ signs: [NONE, [1, 4], [10, 14], [10, 14]] },
	{ signs: [NONE, [1, 6], [1, 8], [1, 8]], upTo: 100 },
	{ signs: [NONE, [1, 6], [10, 14], [2, 8]], upTo: 100 },
	{
		signs: [
			[1, 3],
			[1, 6],
			[1, 6],
			[1, 6]
		],
		upTo: 1000
	}
];

/** The signs a step may leave out: each it has but its biggest. */
function leavable(step: GlyphsStep): number[] {
	const biggest = step.signs.findIndex(([, most]) => most > 0);
	return step.signs.flatMap(([, most], i) => (i > biggest && most > 0 ? [i] : []));
}

function worth(signs: readonly number[]): number {
	return signs.reduce((sum, n, i) => sum + n * GLYPH_WORTH[i]!, 0);
}

/** Whether a step of the ladder could ask the face with these numbers. */
export function glyphsMakes(step: GlyphsStep, numbers: readonly number[]): boolean {
	const [how, total] = [numbers[0], numbers[5]!];
	const signs = numbers.slice(1, 5);
	const may = step.gap ? leavable(step) : [];
	const gaps = may.filter((i) => signs[i] === 0).length;
	if (gaps > 1 || (step.gap === 1 && gaps === 0)) return false;
	const fits = step.signs.every(
		([lo, hi], i) => (signs[i]! >= lo && signs[i]! <= hi) || (signs[i] === 0 && may.includes(i))
	);
	if (!fits) return false;
	if (!step.upTo) return how === GLYPHS.read && total === 0;
	const next = (Math.floor(worth(signs) / step.upTo) + 1) * step.upTo;
	return how === GLYPHS.missing && (total === next || total === next + step.upTo);
}

/**
 * Egyptian numbers ([[PRODUCT]] §4 "Puzzles"): place value as the signs on
 * a stone, each worth ten of the one below it and counted like money. What
 * each sign is worth stands over them, so nothing has to be known first.
 */
export const glyphs: PuzzleGenerator = {
	kind: 'glyphs',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['glyphs'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = GLYPHS_LADDER[difficulty - 1]!;
		const signs = step.signs.map((band) => rng.int(...band));
		if (step.gap && rng.chance(step.gap)) signs[rng.pick(leavable(step))] = 0;
		const shown = worth(signs);
		const total = step.upTo ? (Math.floor(shown / step.upTo) + rng.int(1, 2)) * step.upTo : 0;
		const how = step.upTo ? GLYPHS.missing : GLYPHS.read;
		return {
			kind: 'glyphs',
			difficulty,
			prompt: facePrompt({ kind: 'glyphs', numbers: [how, ...signs, total] }),
			answer: step.upTo ? total - shown : shown
		};
	}
};
