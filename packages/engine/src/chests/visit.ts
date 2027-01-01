import type { PuzzleRecord } from '../puzzles/record.js';
import { puzzleTopic } from '../puzzles/record.js';
import { checkAnswer } from '../puzzles/registry.js';
import type { Puzzle, PuzzleKind, PuzzleTopic } from '../puzzles/types.js';
import { hashInts } from '../rng.js';
import { editedTileAt, type WorldEdits } from '../world/edits.js';
import { step, type Direction, type GridPos } from '../world/types.js';
import { CHEST_CHANCES, type ChestFate, type ChestPuzzle, type ChestRef } from './marks.js';
import { chestPuzzle, drawChestPuzzle } from './puzzle.js';

/**
 * A kid at a treasure chest ([[PRODUCT]] §4 "Treasure chests"): one puzzle,
 * three chances. Pure, like the druid's visit: a state and an intent give the
 * next state and what happened. Whether a chest solved is this kid's is not
 * decided here: another kid may have been first, which the server alone
 * knows ([[DECISIONS]] § Multiplayer), so a right answer waits (`solved`).
 */
export interface ChestState {
	chest: ChestRef;
	/** The puzzle as it is kept, and as it is asked. */
	drawn: ChestPuzzle;
	puzzle: Puzzle;
	/** Chances left. */
	left: number;
	/** `solving`; `solved`, waiting for the word on who was first; `ended`: put away, or no chance left. */
	phase: 'solving' | 'solved' | 'ended';
}

export type ChestIntent = { type: 'answer'; input: string } | { type: 'leave' };

export type ChestEvent = {
	type: 'answer-judged';
	input: string;
	correct: boolean;
	left: number;
	topic: PuzzleTopic;
	kind: PuzzleKind;
	difficulty: number;
};

/** The chest the player faces, standing beside it, in the world as `edits` leave it; else null. */
export function chestAhead(
	seed: number,
	edits: WorldEdits,
	pos: GridPos,
	facing: Direction
): GridPos | null {
	const front = step(pos, facing);
	return editedTileAt(seed, edits, front.x, front.y).kind === 'chest' ? front : null;
}

/** How often a first visit draws again before it gives in. */
const REDRAWS = 8;

/**
 * The kid turns to `chest`: the puzzle it asked before, with the chances
 * left (`fate`), or on a first visit a new one, drawn from `seed`, with
 * another prompt than `avoid`, the last chest's, when a few redraws find one.
 */
export function startChestVisit(
	chest: ChestRef,
	fate: ChestFate | null,
	seed: number,
	record: PuzzleRecord,
	avoid?: string
): ChestState {
	const kept = fate?.state === 'trying' ? fate : null;
	let drawn = kept?.puzzle ?? drawChestPuzzle(seed, record, chest.land);
	for (let i = 1; !kept && i <= REDRAWS && chestPuzzle(drawn).prompt === avoid; i++)
		drawn = drawChestPuzzle(hashInts(seed, i), record, chest.land);
	return {
		chest,
		drawn,
		puzzle: chestPuzzle(drawn),
		left: kept?.left ?? CHEST_CHANCES,
		phase: 'solving'
	};
}

/** One intent at the chest. Anything but an answer or leaving, or either once it is over, changes nothing. */
export function applyChestIntent(
	state: ChestState,
	intent: ChestIntent
): { state: ChestState; events: ChestEvent[] } {
	if (state.phase !== 'solving') return { state, events: [] };
	if (intent?.type === 'leave') return { state: { ...state, phase: 'ended' }, events: [] };
	if (intent?.type !== 'answer' || typeof intent.input !== 'string') return { state, events: [] };
	const { puzzle } = state;
	const correct = checkAnswer(puzzle, intent.input);
	const left = correct ? state.left : state.left - 1;
	const phase = correct ? 'solved' : left > 0 ? 'solving' : 'ended';
	const judged: ChestEvent = {
		type: 'answer-judged',
		input: intent.input,
		correct,
		left,
		topic: puzzleTopic(puzzle),
		kind: puzzle.kind,
		difficulty: puzzle.difficulty
	};
	return { state: { ...state, left, phase }, events: [judged] };
}

/** What a kid who owns every skin finds in a chest instead: money of the land they are in. */
export const CHEST_TOKENS = 10;
