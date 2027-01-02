import type { Rng } from '../../rng.js';
import { facePrompt } from '../face.js';
import type { Puzzle, PuzzleGenerator } from '../types.js';

/**
 * What a `coords` face's first number says: the number the camel reaches by
 * walking (`walk`), the one at a place (`place`), the one reached by going
 * from a place (`go`), the same two on a grid of four quarters, the one a
 * place is mirrored onto in the upright axis or the level one, or the one at
 * a rectangle's fourth corner.
 */
export const COORDS = {
	walk: 0,
	place: 1,
	go: 2,
	placeInFour: 3,
	goInFour: 4,
	mirrorUpright: 5,
	mirrorLevel: 6,
	corner: 7
} as const;
type How = (typeof COORDS)[keyof typeof COORDS];

/**
 * The grid: crossings 0 to `LAST` each way. On a grid of four quarters (from
 * `COORDS.placeInFour` on) the axes cross at `MIDDLE`, so crossing 0 is −3.
 */
const LAST = 6;
const MIDDLE = 3;
/** The most steps one way; a face holds a walk of −4 to 4 as 0 to 8. */
const MOST_STEPS = 4;
/** How many stones with a number lie on the grid. */
const STONES = 6;
/** The most of them laid on purpose where a mix-up leads. */
const MOST_TRAPS = 3;

type Spot = readonly [number, number];

/** Where the camel or the place asked from is, and the walk (or the opposite corner). */
interface Ask {
	how: How;
	x: number;
	y: number;
	dx: number;
	dy: number;
}

const across = (a: number, b: number) => (a - MIDDLE) * (b - MIDDLE) < 0;

/**
 * Index = difficulty − 1, on the school-year scale ([[DECISIONS]] §
 * Gameplay): one direction, right and up, any two directions; a place
 * inside the grid, one on its edge, a place and a walk from it; the four
 * quarters, a walk across an axis, a place mirrored in an axis, and a
 * rectangle's fourth corner. `ok` is what the step asks of the crossings.
 */
export const COORDS_LADDER: readonly { how: readonly How[]; ok: (ask: Ask) => boolean }[] = [
	{ how: [COORDS.walk], ok: ({ dx, dy }) => (dx === 0) !== (dy === 0) },
	{ how: [COORDS.walk], ok: ({ dx, dy }) => dx > 0 && dy > 0 },
	{ how: [COORDS.walk], ok: ({ dx, dy }) => dx !== 0 && dy !== 0 && (dx < 0 || dy < 0) },
	{ how: [COORDS.place], ok: ({ x, y }) => x !== y && [x, y].every((v) => v > 0 && v < LAST) },
	{ how: [COORDS.place], ok: ({ x, y }) => x !== y && [x, y].some((v) => v === 0 || v === LAST) },
	{ how: [COORDS.go], ok: ({ dx, dy }) => dx !== 0 && dy !== 0 },
	{ how: [COORDS.placeInFour], ok: ({ x, y }) => x !== y && (x < MIDDLE || y < MIDDLE) },
	{
		how: [COORDS.goInFour],
		ok: ({ x, y, dx, dy }) => dx !== 0 && dy !== 0 && (across(x, x + dx) || across(y, y + dy))
	},
	{
		how: [COORDS.mirrorUpright, COORDS.mirrorLevel],
		ok: ({ x, y }) => x !== MIDDLE && y !== MIDDLE
	},
	{
		how: [COORDS.corner],
		ok: ({ x, y, dx, dy }) =>
			Math.abs(x - dx) > 1 && Math.abs(y - dy) > 1 && (across(x, dx) || across(y, dy))
	}
];

const walks = (how: How) => how === COORDS.walk || how === COORDS.go || how === COORDS.goInFour;

/** The crossing whose number is the answer. */
function goal({ how, x, y, dx, dy }: Ask): Spot {
	if (walks(how)) return [x + dx, y + dy];
	if (how === COORDS.mirrorUpright) return [LAST - x, y];
	if (how === COORDS.mirrorLevel) return [x, LAST - y];
	if (how === COORDS.corner) return [dx, y];
	return [x, y];
}

/** The crossings the question names or the camel stands on: no stone lies there. */
function named({ how, x, y, dx, dy }: Ask): Spot[] {
	if (how === COORDS.place || how === COORDS.placeInFour) return [];
	if (how === COORDS.corner)
		return [
			[x, y],
			[x, dy],
			[dx, dy]
		];
	return [[x, y]];
}

/** The crossings a mix-up leads to: along and up swapped, the other direction, the wrong quarter. */
function mixUps({ how, x, y, dx, dy }: Ask): Spot[] {
	if (walks(how))
		return [
			[x + dy, y + dx],
			[x - dx, y - dy],
			[x + dx, y - dy],
			[x - dx, y + dy]
		];
	if (how === COORDS.place) return [[y, x]];
	if (how === COORDS.corner)
		return [
			[y, dx],
			[LAST - dx, y],
			[dx, LAST - y]
		];
	return [
		[y, x],
		[LAST - x, y],
		[x, LAST - y],
		[LAST - x, LAST - y]
	];
}

const onGrid = ([x, y]: Spot) => x >= 0 && y >= 0 && x <= LAST && y <= LAST;
const same =
	([a, b]: Spot) =>
	([x, y]: Spot) =>
		a === x && b === y;

/** The crossings a mix-up leads to where a stone may lie, each once. */
function traps(ask: Ask): Spot[] {
	const taken = [goal(ask), ...named(ask)];
	return mixUps(ask).filter(
		(spot, i, all) => onGrid(spot) && !taken.some(same(spot)) && all.findIndex(same(spot)) === i
	);
}

/** Whether a step of the ladder could ask the face with these numbers. */
export function coordsMakes(
	step: (typeof COORDS_LADDER)[number],
	numbers: readonly number[]
): boolean {
	const [how, x, y, right, up, ...stones] = numbers as [How, ...number[]] & number[];
	if (!step.how.includes(how)) return false;
	const still = !walks(how) && how !== COORDS.corner;
	if (still && (right !== 0 || up !== 0)) return false;
	const less = walks(how) ? MOST_STEPS : 0;
	const ask: Ask = { how, x: x!, y: y!, dx: right! - less, dy: up! - less };
	if (walks(how) && (right! > 2 * MOST_STEPS || up! > 2 * MOST_STEPS)) return false;
	if (how === COORDS.corner && !onGrid([right!, up!])) return false;
	const at = goal(ask);
	if (!onGrid([x!, y!]) || !onGrid(at) || !step.ok(ask)) return false;
	const digits = stones.map((stone) => Math.floor(stone / 100));
	const spots = stones.map((stone): Spot => [Math.floor(stone / 10) % 10, stone % 10]);
	const trapped = traps(ask);
	return (
		// In the order of their digits, no two alike: the order says nothing.
		digits.every((digit, i) => digit >= 1 && digit <= 9 && (i === 0 || digit > digits[i - 1]!)) &&
		spots.every((spot, i) => onGrid(spot) && spots.findIndex(same(spot)) === i) &&
		spots.some(same(at)) &&
		!named(ask).some((spot) => spots.some(same(spot))) &&
		// A stone where a mix-up leads, or a wrong turn meets none and says so.
		trapped.filter((spot) => spots.some(same(spot))).length >= Math.min(MOST_TRAPS, trapped.length)
	);
}

/**
 * Places on a grid ([[PRODUCT]] §4 "Puzzles"): stones with a digit lie on a
 * grid's crossings, and the one asked is found by walking, by its place or
 * by both. There is always a stone where a mix-up leads, up to three.
 */
export const coords: PuzzleGenerator = {
	kind: 'coords',
	minDifficulty: 1,
	maxDifficulty: 10,
	topics: () => ['coords'],
	generate(rng: Rng, difficulty: number): Puzzle {
		const step = COORDS_LADDER[difficulty - 1]!;
		const how = rng.pick(step.how);
		const crossing = () => rng.int(0, LAST);
		const far = () =>
			walks(how) ? rng.int(-MOST_STEPS, MOST_STEPS) : how === COORDS.corner ? crossing() : 0;
		for (;;) {
			const ask: Ask = { how, x: crossing(), y: crossing(), dx: far(), dy: far() };
			const at = goal(ask);
			if (!onGrid(at) || !step.ok(ask)) continue;
			const spots: Spot[] = [at];
			const free = (spot: Spot) => onGrid(spot) && ![...spots, ...named(ask)].some(same(spot));
			for (const spot of rng.shuffle(mixUps(ask)))
				if (spots.length <= MOST_TRAPS && free(spot)) spots.push(spot);
			while (spots.length < STONES) {
				const spot: Spot = [crossing(), crossing()];
				if (free(spot)) spots.push(spot);
			}
			const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
			const stones = spots.map(([x, y], i) => digits[i]! * 100 + x * 10 + y);
			const less = walks(how) ? MOST_STEPS : 0;
			return {
				kind: 'coords',
				difficulty,
				prompt: facePrompt({
					kind: 'coords',
					numbers: [
						how,
						ask.x,
						ask.y,
						ask.dx + less,
						ask.dy + less,
						...stones.sort((a, b) => a - b)
					]
				}),
				answer: digits[0]!
			};
		}
	}
};
