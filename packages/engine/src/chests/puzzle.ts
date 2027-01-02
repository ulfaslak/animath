import { getAnimal } from '../animals/catalog.js';
import type { LandId } from '../lands/ids.js';
import { getLand } from '../lands/lands.js';
import type { PuzzleRecord } from '../puzzles/record.js';
import { generatePuzzle, getGenerator } from '../puzzles/registry.js';
import {
	ALL_PUZZLE_KINDS,
	MAX_DIFFICULTY,
	type Puzzle,
	type PuzzleKind
} from '../puzzles/types.js';
import { Rng } from '../rng.js';
import type { ChestPuzzle } from './marks.js';

/**
 * How hard a treasure chest's puzzle is ([[PRODUCT]] §4 "Treasure chests"):
 * hard for the kid who opens it. The puzzle record's counts by kind and
 * difficulty say what a kid manages: `chestLevel` is the difficulty of a kind
 * they get right half the time, and the chest asks the step where they would
 * be right about `FIRST_TRY` of the time at the first try, so that three
 * chances at the same puzzle open about half the chests
 * (`chest-balance.test.ts` simulates it).
 */

/** How often a chest means a kid to be right at their first try. */
export const FIRST_TRY = 0.33;

/** The easiest puzzle a chest asks, however new the kid. */
export const CHEST_FLOOR = 3;

/** The difficulty a kid with nothing on record is taken to get right half the time. */
const NEW_KID_LEVEL = 3;
/** How far kids are from that, and how far one kid's kinds are from each other, in steps of difficulty. */
const KID_SPREAD = 2.5;
const KIND_SPREAD = 1;
/** Answers at one difficulty that count at most: a kid grows, and old easy sums must not drown the rest. */
const COUNTED = 30;
/** A kind asked at least this often is one the kid knows. */
const KNOWN = 5;

/** The answers to `kind` on record, by difficulty: `[difficulty, right, wrong]`, each at most `COUNTED` answers. */
function answersOf(record: PuzzleRecord, kind: PuzzleKind): [number, number, number][] {
	const out: [number, number, number][] = [];
	for (const topic of Object.values(record)) {
		const steps = topic?.byDifficulty?.[kind] ?? [];
		steps.forEach(([tried, right], i) => {
			if (tried === 0) return;
			const scale = Math.min(1, COUNTED / tried);
			out.push([i + 1, right * scale, (tried - right) * scale]);
		});
	}
	return out;
}

/** The chance of a right answer at `difficulty` for a kid whose level is `level`. */
function chance(level: number, difficulty: number): number {
	return 1 / (1 + Math.exp(difficulty - level));
}

/** The level that explains `answers` best, given it is about `around`, give or take `spread`. */
function levelOf(answers: [number, number, number][], around: number, spread: number): number {
	let best = around;
	let most = -Infinity;
	for (let level = -1; level <= MAX_DIFFICULTY + 3; level += 0.25) {
		let fit = -((level - around) ** 2) / (2 * spread ** 2);
		for (const [difficulty, right, wrong] of answers) {
			const p = chance(level, difficulty);
			fit += right * Math.log(p) + wrong * Math.log(1 - p);
		}
		if (fit > most) {
			most = fit;
			best = level;
		}
	}
	return best;
}

/** The difficulty of `kind` the kid of `record` gets right half the time, as the record tells it. */
export function chestLevel(record: PuzzleRecord, kind: PuzzleKind): number {
	const all = ALL_PUZZLE_KINDS.flatMap((k) => answersOf(record, k));
	const kid = levelOf(all, NEW_KID_LEVEL, KID_SPREAD);
	return levelOf(answersOf(record, kind), kid, KIND_SPREAD);
}

/** The difficulty a chest asks of `kind`: the step nearest to `FIRST_TRY`, within the kind's own ladder. */
export function chestDifficulty(record: PuzzleRecord, kind: PuzzleKind): number {
	const { minDifficulty, maxDifficulty } = getGenerator(kind);
	const level = chestLevel(record, kind);
	const wanted = Math.round(level + Math.log((1 - FIRST_TRY) / FIRST_TRY));
	return Math.min(maxDifficulty, Math.max(minDifficulty, CHEST_FLOOR, wanted));
}

/** The kinds the animals `species` ask, each once. */
function kindsAsked(species: readonly string[]): PuzzleKind[] {
	const asked = new Set(species.flatMap((id) => getAnimal(id).attacks.flatMap((a) => a.kinds)));
	return ALL_PUZZLE_KINDS.filter((k) => asked.has(k));
}

/**
 * The kinds a chest in `land` may ask the kid of `record`: of the ones the
 * land's animals ask, those the kid has met often enough to know what is
 * asked (`KNOWN`); with none, the ones the land's starters ask.
 */
export function chestKinds(record: PuzzleRecord, land: LandId): PuzzleKind[] {
	const { species, starters } = getLand(land);
	const known = kindsAsked(species).filter((kind) => {
		const tried = answersOf(record, kind).reduce((n, [, right, wrong]) => n + right + wrong, 0);
		return tried >= KNOWN;
	});
	return known.length > 0 ? known : kindsAsked(starters);
}

/** A chest's puzzle for the kid of `record`, drawn from `seed`: kept as it is from then on. */
export function drawChestPuzzle(seed: number, record: PuzzleRecord, land: LandId): ChestPuzzle {
	const kind = new Rng(seed).pick(chestKinds(record, land));
	return { kind, difficulty: chestDifficulty(record, kind), seed: seed >>> 0 };
}

/** The puzzle itself: the same one every time. */
export function chestPuzzle({ kind, difficulty, seed }: ChestPuzzle): Puzzle {
	return generatePuzzle(new Rng(seed).fork(), difficulty, [kind]);
}
