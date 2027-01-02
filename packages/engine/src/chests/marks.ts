import { isLandId, type LandId } from '../lands/ids.js';
import { ALL_PUZZLE_KINDS, MAX_DIFFICULTY, MIN_DIFFICULTY } from '../puzzles/types.js';
import type { PuzzleKind } from '../puzzles/types.js';

/**
 * What a kid's game remembers of the treasure chests they touched
 * ([[PRODUCT]] §4 "Treasure chests"), one mark a chest, as short text in the
 * save (`SaveV9.chests`):
 *
 *     nordland:42:120,-7:2.mul.6.3735928559   tried: 2 chances left, the puzzle's kind, difficulty and seed
 *     nordland:42:120,-7:solved.3735928559    solved, the server's word not heard yet
 *     nordland:42:120,-7:owed                 opened with no server to ask: it is still to be told
 *     nordland:42:120,-7:opened               opened, and the server knows
 *     nordland:42:120,-7:gone                 three wrong answers: gone for this kid alone
 *
 * A chest the kid never talked to has no mark. The puzzle is kept as what
 * makes it again (`chestPuzzle`), so walking off, backing out and reloading
 * give neither new chances nor a new puzzle. An entry this build cannot read
 * is a later build's: kept as it is, and never acted on.
 */

/** A chest, wherever it is: its land, world and tile. */
export interface ChestRef {
	land: LandId;
	world: number;
	x: number;
	y: number;
}

/** A chest's puzzle, as what makes it again (`chestPuzzle`). */
export interface ChestPuzzle {
	kind: PuzzleKind;
	difficulty: number;
	seed: number;
}

export type ChestFate =
	| { state: 'trying'; left: number; puzzle: ChestPuzzle }
	| { state: 'solved'; seed: number }
	| { state: 'owed' }
	| { state: 'opened' }
	| { state: 'gone' };

export interface ChestMark {
	ref: ChestRef;
	fate: ChestFate;
}

/** The chances a kid gets at a chest's puzzle. */
export const CHEST_CHANCES = 3;

/**
 * The most marks a save keeps: past it the oldest opened chests are
 * forgotten first (the server remembers those), then the oldest gone ones.
 * With none of those left, the oldest still being tried. Never one the
 * server is still to hear of or answer, nor the newest.
 */
export const MAX_CHEST_MARKS = 60;

/** The longest entry a save may hold, a later build's included. */
const MAX_ENTRY = 100;

const ENTRY = /^([a-z0-9-]+):([1-9]\d{0,3}):(-?\d{1,15}),(-?\d{1,15}):(.+)$/;
const TRYING = /^([1-9])\.([a-z]+)\.(\d{1,2})\.(\d{1,10})$/;
const SOLVED = /^solved\.(\d{1,10})$/;

/** Whether `value` is a list of marks a save can hold: short texts, whoever wrote them. */
export function isChestsText(value: unknown): value is string[] {
	return (
		Array.isArray(value) &&
		value.every((e) => typeof e === 'string' && e.length > 0 && e.length <= MAX_ENTRY)
	);
}

/** The mark an entry holds, or null for one this build cannot read. */
export function readChestMark(entry: string): ChestMark | null {
	const m = ENTRY.exec(entry);
	if (!m || !isLandId(m[1])) return null;
	const ref = { land: m[1], world: Number(m[2]), x: Number(m[3]) + 0, y: Number(m[4]) + 0 };
	const fate = readFate(m[5]!);
	return fate && { ref, fate };
}

function readFate(text: string): ChestFate | null {
	if (text === 'owed' || text === 'opened' || text === 'gone') return { state: text };
	const solved = SOLVED.exec(text);
	if (solved) return { state: 'solved', seed: Number(solved[1]) >>> 0 };
	const m = TRYING.exec(text);
	if (!m) return null;
	const left = Number(m[1]);
	const kind = m[2] as PuzzleKind;
	const difficulty = Number(m[3]);
	if (left > CHEST_CHANCES || !ALL_PUZZLE_KINDS.includes(kind)) return null;
	if (difficulty < MIN_DIFFICULTY || difficulty > MAX_DIFFICULTY) return null;
	return { state: 'trying', left, puzzle: { kind, difficulty, seed: Number(m[4]) >>> 0 } };
}

/** A mark as a save holds it. */
export function chestEntry({ ref, fate }: ChestMark): string {
	const at = `${ref.land}:${ref.world}:${ref.x},${ref.y}`;
	if (fate.state === 'solved') return `${at}:solved.${fate.seed}`;
	if (fate.state !== 'trying') return `${at}:${fate.state}`;
	const { kind, difficulty, seed } = fate.puzzle;
	return `${at}:${fate.left}.${kind}.${difficulty}.${seed}`;
}

/** Whether two chests are the same one. */
export function sameChest(a: ChestRef, b: ChestRef): boolean {
	return a.land === b.land && a.world === b.world && a.x === b.x && a.y === b.y;
}

/** What `entries` say of the chest at `ref`, or null when the kid never talked to it. */
export function chestFate(entries: readonly string[], ref: ChestRef): ChestFate | null {
	for (const entry of entries) {
		const mark = readChestMark(entry);
		if (mark && sameChest(mark.ref, ref)) return mark.fate;
	}
	return null;
}

/** `entries` with the chest at `ref` marked `fate`, the newest last, within `MAX_CHEST_MARKS`. */
export function markChest(entries: readonly string[], ref: ChestRef, fate: ChestFate): string[] {
	const others = entries.filter((entry) => {
		const mark = readChestMark(entry);
		return !mark || !sameChest(mark.ref, ref);
	});
	return fitChests([...others, chestEntry({ ref, fate })]);
}

/** `entries` within `MAX_CHEST_MARKS`, the ones to forget first as it says. */
export function fitChests(entries: readonly string[]): string[] {
	let out = [...entries];
	for (const state of ['opened', 'gone', 'trying'] as const) {
		for (let i = 0; out.length > MAX_CHEST_MARKS && i < out.length - 1;) {
			if (readChestMark(out[i]!)?.fate.state === state)
				out = [...out.slice(0, i), ...out.slice(i + 1)];
			else i++;
		}
	}
	return out;
}

/**
 * The chests of `world` in `land` that are no longer there for this kid:
 * opened, or gone. One solved stands until the word on who was first.
 */
export function chestsSpent(entries: readonly string[], land: LandId, world: number): ChestRef[] {
	const out: ChestRef[] = [];
	for (const entry of entries) {
		const mark = readChestMark(entry);
		if (!mark || mark.ref.land !== land || mark.ref.world !== world) continue;
		const { state } = mark.fate;
		if (state !== 'trying' && state !== 'solved') out.push(mark.ref);
	}
	return out;
}

/** The chests of `entries` in `state`, oldest first. */
function chestsIn(entries: readonly string[], state: ChestFate['state']): ChestRef[] {
	const marks = entries.map(readChestMark);
	return marks.flatMap((mark) => (mark?.fate.state === state ? [mark.ref] : []));
}

/** The chests opened that the server is still to hear of, oldest first. */
export const chestsOwed = (entries: readonly string[]): ChestRef[] => chestsIn(entries, 'owed');

/** The chests solved, with no word yet on who was first, oldest first. */
export const chestsAwaiting = (entries: readonly string[]): ChestRef[] =>
	chestsIn(entries, 'solved');
