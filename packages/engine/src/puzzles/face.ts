import { DOUBLE } from './generators/double.js';
import { GLYPHS_LADDER, glyphsMakes } from './generators/glyphs.js';
import { ROUTE_LADDER, routeMakes } from './generators/route.js';
import { PYRAMID_LADDER, pyramidMakes } from './generators/pyramid.js';
import { COORDS_LADDER, coordsMakes } from './generators/coords.js';
import { MIRROR_LADDER, mirrorMakes } from './generators/mirror.js';
import { PERCENT_LADDER, percentMakes } from './generators/percent.js';
import { CHANCE_LADDER, chanceMakes } from './generators/chance.js';
import { isPictureKind, type Puzzle, type PuzzleKind } from './types.js';

/**
 * A puzzle's question as numbers: what its prompt is written from
 * (`facePrompt`, the one formatter every prompt goes through), and all of a
 * puzzle a player near a battle is sent (`net/fight.ts`): numbers in the
 * places a kind puts them, never words and never the answer. Whoever sends
 * one can put numbers in it, but only numbers: the formatter on the other
 * side writes the sum, and a picture kind's words and picture are the
 * client's, drawn from these numbers alone.
 *
 * - `add`, `sub`, `mul`, `div`: `a + b = ?`, `a − b = ?`, `a × b = ?`,
 *   `a ÷ b = ?`, `numbers` `[a, b]`;
 * - `missing`: `a + ? = total`, or `a × ? = total` (`times`), `[a, total]`;
 * - `sequence`: the four numbers shown before the "?";
 * - `sqrt`: `√n = ?`, `[n]`;
 * - `double`: `[how, n]`, `how` one of `DOUBLE`: double `n` (0), or half of
 *   `n` (1), which is even. Worded by the client ("Double 8 = ?"), so its
 *   prompt is the face written out, `double(0, 8)`, as a picture kind's is;
 * - `balance`: `[form, a, b, c]`, one of `BALANCE_FORMS` ("8 + □ = 5 + 6");
 * - the picture kinds (#191), each a fixed row of numbers, and nothing in it
 *   the kid is not shown:
 *   - `thermometer`: `[how, a, b]`, `how` one of `THERMOMETER`: it is `a`°
 *     and gets `b`° colder or warmer, or it went from `a`° to `b`° (how many
 *     degrees warmer, or colder). The one face whose numbers go below 0;
 *   - `kroner`: `[how, ones, twos, fives, tens, twenties, fifties, hundreds,
 *     two-hundreds, p, q]`: the coins and notes in the picture (`KRONER`
 *     their values), counted (`how` 0), paid for a thing costing `p` (1), or
 *     for two costing `p` and `q` (2);
 *   - `fraction`: `[n, d, amount]`, n/d of `amount`;
 *   - `shape`: `[how, w, h, cw, ch, grid]`, the floor (`how` 0) or the fence
 *     (1) of a `w` × `h` rectangle with a `cw` × `ch` corner cut away at its
 *     top right (an L, or none when both are 0), drawn in squares when
 *     `grid` is 1 and with its sides' lengths written on it when 0; or a
 *     side missing (`how` 2, the floor has `h` squares; 3, the fence is `h`
 *     long), the bottom `w` long and the other `cw`, `ch` and `grid` 0;
 *   - `barchart`: `[how, scale, i, j, bars, v1 … v5]`: `bars` bars of
 *     those heights (the rest 0), the lines across every `scale`; read bar
 *     `i` (`how` 0), by how much `i` beats `j` (1), `i` and `j` together
 *     (2) or every bar (3);
 *   - `clock`: `[how, h, m, dh, dm]`: the clock shows `h`:`m` (1 to 12,
 *     0 to 59); what time it is (`how` 0), `dh` hours and `dm` minutes
 *     later (1), or that long before (2);
 *   - `numberline`: `[from, step, gaps, every, mark, half]`: a line from
 *     `from`, a mark every `step`, `gaps` gaps long, a number written every
 *     `every` marks from the first (on both ends, and in the middle when
 *     there are two such stretches); the arrow on mark `mark` (counted from
 *     0, never one with a number), or halfway past it (`half`, one of
 *     `NUMBERLINE`);
 *   - `blocks`: `[how, l, w, n]`, `how` one of `BLOCKS`: a stack of ice
 *     blocks `l` long, `w` deep and `n` layers high, counted (`how` 0: a
 *     row when `w` and `n` are 1, a flat layer when `n` is 1, else a box);
 *     or a box with a bottom layer `l` by `w` holding `n` blocks, how many
 *     layers high it is (1);
 *   - `glyphs`: `[how, flowers, coils, arches, strokes, total]`, `how` one
 *     of `GLYPHS`: how many of each Egyptian sign the stone has, 1000, 100,
 *     10 and 1 each (`GLYPH_WORTH`); what number they are (`how` 0, `total`
 *     0), or how much is missing up to `total` (1);
 *   - `route`: `[map, how, l1 … l8]`: one of the maps `ROUTE_MAPS`, its
 *     legs' lengths in their order (the rest 0); how long the shortest way
 *     through it is, or how much longer the longest is (`how`, `ROUTE`);
 *   - `pyramid`: `[rows, asked, s1 … s6]`: a number pyramid of 2 rows or 3,
 *     the stone asked by its place, and each stone's number (0 where it is
 *     not told), three at the bottom, two over them and the top one;
 *   - `coords`: `[how, x, y, dx, dy, s1 … s6]`: what is asked (`how`,
 *     `COORDS`) from the crossing (x, y), by a walk kept as 0 to 8 for −4 to
 *     4 or to the corner opposite (0 where there is neither), and six stones,
 *     each its digit × 100 + its x × 10 + its y;
 *   - `mirror`: `[how, wide, high, r1 … r8]`: where the line is (`how`,
 *     `MIRROR`), the rug's size in squares and its rows from the top, each
 *     its tiles as 1, 2, 4 … from the left added up (the rest 0);
 *   - `percent`: `[how, p, amount]`: what is asked (`how`, `PERCENT`), the
 *     percent, and what it is a percent of (100 squares, or an amount);
 *   - `chance`: `[how, circles, triangles, squares, n]`: a bag's stones, what
 *     is asked of them (`how`, `CHANCE`), and how many draws, or how many
 *     circles to be sure of (`n`, else 0).
 * - `units`, a kind of words with no picture: `[how, pair, a, b]`, of the
 *   pair of units `UNIT_PAIRS[pair]` and `how` one of `UNITS`: `a` big
 *   units in small ones ("3 m = ? cm"), `a` big and `b` small in small
 *   ones ("2 m 35 cm = ? cm"), `a` small in big ones ("300 cm = ? m"), or
 *   `a` small as `b` big and how many small ("130 minutes = 2 hours and
 *   ? minutes").
 */
export interface PuzzleFace {
	kind: PuzzleKind;
	numbers: readonly number[];
	/** `missing` only: a number missing in a times table ("4 × ? = 20"), not in a sum ("7 + ? = 12"). */
	times?: true;
}

/** How many numbers each kind's prompt shows. */
export const FACE_NUMBERS: Readonly<Record<PuzzleKind, number>> = {
	add: 2,
	sub: 2,
	mul: 2,
	div: 2,
	missing: 2,
	sequence: 4,
	sqrt: 1,
	double: 2,
	thermometer: 3,
	kroner: 11,
	fraction: 3,
	shape: 6,
	barchart: 10,
	clock: 5,
	numberline: 6,
	blocks: 4,
	glyphs: 6,
	route: 10,
	pyramid: 8,
	coords: 11,
	mirror: 11,
	percent: 3,
	chance: 5,
	balance: 4,
	units: 4
};

/**
 * The biggest number a face holds. The biggest any puzzle shows is a
 * difficulty-10 take-away's 20,000 (10,000 + 10,000 − 10,000), so a face
 * never needs more than five digits: a thought bubble stays short.
 * `face.test.ts` pins it over every kind and difficulty.
 */
export const MAX_FACE_NUMBER = 99_999;

/** What a thermometer face's first number says: colder, warmer, or how far it went up or down. */
export const THERMOMETER = { colder: 0, warmer: 1, rose: 2, fell: 3 } as const;

/** Where a number line face's arrow is: on its mark, or halfway past it to the next. */
export const NUMBERLINE = { on: 0, half: 1 } as const;

/** The most gaps a number line has, and the most stretches with a number at each end: more would not fit the picture. */
const MAX_LINE_GAPS = 10;
const MAX_LINE_STRETCHES = 2;

/**
 * The furthest a number line reaches: the end of the longest line any step
 * of its ladder draws (`puzzle-kinds.test.ts`). So no line, and no hint
 * counted along one, is longer than the panel was measured with.
 */
export const MAX_LINE_TOP = 10_000;

/** The Danish money a `kroner` face counts, in its order: coins of 1 to 20 kroner, notes of 50 to 200. */
export const KRONER = [1, 2, 5, 10, 20, 50, 100, 200] as const;

/** The coins and notes a kroner face may show at once: more would not fit the picture. */
const MAX_KRONER_PIECES = 10;

/** The lines a bar chart may be drawn with, and the most bars and lines it has. */
const BAR_SCALES = [1, 2, 5, 10] as const;
export const MAX_BARS = 5;
export const MAX_BAR_LINES = 10;

/**
 * The most big units a `units` face holds, shown ("12 m 75 cm"), turned back
 * ("84 days = ? weeks") or left over: the most any step of the ladder asks,
 * which `puzzle-kinds.test.ts` pins. So no face is wider than the panel was
 * measured with.
 */
export const MAX_BIG_UNITS = 12;

/**
 * What a `blocks` face's first number says: count the ice blocks of the
 * stack in the picture, or find how many layers high a box is from its
 * bottom layer and the blocks it holds.
 */
export const BLOCKS = { count: 0, high: 1 } as const;

/**
 * The biggest stack of ice blocks a face holds, so every block's edge stays
 * countable on a phone: a row or a flat layer up to `long` blocks long, a box
 * up to `boxLong`, any stack up to `deep` deep and `high` layers, and a box
 * whose layers are asked `fewest` to `layers` of them. What the ladder asks
 * (`puzzle-kinds.test.ts` pins it).
 */
export const MAX_BLOCKS = {
	long: 9,
	boxLong: 6,
	deep: 5,
	high: 6,
	layers: 9,
	fewest: 3
} as const;

/** The biggest number doubled or halved: the most any step of doubling's ladder shows (`puzzle-kinds.test.ts`). */
export const MAX_DOUBLED = 999;

/** The longest side of a shape drawn in squares, and of one with its lengths written on. */
const MAX_GRID_SIDE = 10;
const MAX_SHAPE_SIDE = 30;

/**
 * What a `units` face's first number says: a whole number of big units in
 * small ones (`whole`), big and small units together in small ones
 * (`mixed`), small units in big ones (`back`), or small units as big ones
 * and what is left over (`rest`). Never renumbered, and a new one bumps
 * `PROTOCOL_VERSION`: a page of the version before cannot read its faces.
 */
export const UNITS = { whole: 0, mixed: 1, back: 2, rest: 3 } as const;

/** The units a measuring puzzle asks about, by id: the client words each one. */
export type UnitId =
	| 'week'
	| 'day'
	| 'hour'
	| 'minute'
	| 'second'
	| 'year'
	| 'month'
	| 'km'
	| 'm'
	| 'cm'
	| 'mm'
	| 'kg'
	| 'g'
	| 'l'
	| 'dl';

/**
 * A big unit and a small one of the same thing, and how many small ones
 * make a big one (`per`). Time's units are words ("2 hours"), the others
 * the signs a kid's ruler, scales and jug show ("2 m", "3 kg", "4 dl").
 */
export interface UnitPair {
	big: UnitId;
	small: UnitId;
	per: number;
	quantity: 'time' | 'length' | 'weight' | 'volume';
}

/**
 * The pairs a `units` face names, by its second number: never reordered,
 * only added to, and each one added bumps `PROTOCOL_VERSION`, since a page
 * of the version before cannot read a face that names it.
 */
export const UNIT_PAIRS: readonly UnitPair[] = [
	{ big: 'week', small: 'day', per: 7, quantity: 'time' },
	{ big: 'day', small: 'hour', per: 24, quantity: 'time' },
	{ big: 'hour', small: 'minute', per: 60, quantity: 'time' },
	{ big: 'minute', small: 'second', per: 60, quantity: 'time' },
	{ big: 'year', small: 'month', per: 12, quantity: 'time' },
	{ big: 'km', small: 'm', per: 1000, quantity: 'length' },
	{ big: 'm', small: 'cm', per: 100, quantity: 'length' },
	{ big: 'cm', small: 'mm', per: 10, quantity: 'length' },
	{ big: 'kg', small: 'g', per: 1000, quantity: 'weight' },
	{ big: 'l', small: 'dl', per: 10, quantity: 'volume' }
];

/**
 * The balance's forms, by `form`: the box stands for the number missing, and
 * both sides weigh the same.
 */
const BALANCE_FORMS: readonly ((a: number, b: number, c: number) => string)[] = [
	(a, b, c) => `${a} + □ = ${b} + ${c}`,
	(a, b, c) => `${a} − □ = ${b} − ${c}`,
	(a, b, c) => `${a} × □ = ${b} × ${c}`,
	(a, b, c) => `${a} × □ + ${b} = ${c}`,
	(a, b, c) => `${a} × □ − ${b} = ${c}`
];

/**
 * The prompt a face is written as: "7 × 8 = ?", "7 + ? = 12", "2, 4, 8, 16, ?",
 * "√144 = ?", "8 + □ = 5 + 6", and a picture kind's or a worded kind's
 * numbers as they are, "thermometer(0, 3, 5)", "double(0, 8)", "units(0, 6, 3, 0)". Every puzzle's prompt is made here, the
 * generators' and the doctor's alike, so a face read back from a prompt
 * (`puzzleFace`) is written again the same.
 */
export function facePrompt(face: PuzzleFace): string {
	const [a, b, c, d] = face.numbers as number[];
	switch (face.kind) {
		case 'add':
			return `${a} + ${b} = ?`;
		case 'sub':
			return `${a} − ${b} = ?`;
		case 'mul':
			return `${a} × ${b} = ?`;
		case 'div':
			return `${a} ÷ ${b} = ?`;
		case 'missing':
			return face.times ? `${a} × ? = ${b}` : `${a} + ? = ${b}`;
		case 'sequence':
			return `${face.numbers.join(', ')}, ?`;
		case 'sqrt':
			return `√${a} = ?`;
		case 'balance':
			return BALANCE_FORMS[a!]?.(b!, c!, d!) ?? '';
		case 'double':
		case 'thermometer':
		case 'kroner':
		case 'fraction':
		case 'shape':
		case 'barchart':
		case 'clock':
		case 'numberline':
		case 'blocks':
		case 'glyphs':
		case 'route':
		case 'pyramid':
		case 'coords':
		case 'mirror':
		case 'percent':
		case 'chance':
		case 'units':
			return `${face.kind}(${face.numbers.join(', ')})`;
	}
}

/**
 * The face a puzzle's prompt was written from: the numbers in it, in order,
 * taken only when `facePrompt` writes exactly that prompt again from them
 * and they are a face the kind could show (`faceFits`), so nothing but a
 * prompt the formatter could have written is ever read as one. Null for any
 * other text, or a number past `MAX_FACE_NUMBER`.
 */
export function puzzleFace(puzzle: Pick<Puzzle, 'kind' | 'prompt'>): PuzzleFace | null {
	const { kind, prompt } = puzzle;
	if (
		!Object.prototype.hasOwnProperty.call(FACE_NUMBERS, kind) ||
		prompt.length > MAX_PROMPT_LENGTH
	)
		return null;
	const numbers = (prompt.match(isPictureKind(kind) ? /-?\d+/g : /\d+/g) ?? []).map(Number);
	const size = kind === 'balance' ? FACE_NUMBERS[kind] - 1 : FACE_NUMBERS[kind];
	if (numbers.length !== size) return null;
	if (numbers.some((n) => !Number.isSafeInteger(n) || Math.abs(n) > MAX_FACE_NUMBER)) return null;
	const faces: PuzzleFace[] =
		kind === 'missing'
			? [
					{ kind, numbers },
					{ kind, numbers, times: true }
				]
			: kind === 'balance'
				? BALANCE_FORMS.map((_, form) => ({ kind, numbers: [form, ...numbers] }))
				: [{ kind, numbers }];
	return faces.find((face) => faceFits(face) && facePrompt(face) === prompt) ?? null;
}

/** Longer than any prompt a face writes: a kroner face's eleven numbers, its two prices in the hundreds. */
export const MAX_PROMPT_LENGTH = 64;

/**
 * A face off the wire: a kind, exactly as many numbers as it shows, each
 * whole and from 0 to `MAX_FACE_NUMBER` (down to −`MAX_FACE_NUMBER` on a
 * thermometer), `times` only on a `missing` one, and a face the kind could
 * show (`faceFits`). A new object of those fields alone, or null.
 */
export function readPuzzleFace(value: unknown): PuzzleFace | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
	const { kind, numbers, times } = value as Record<string, unknown>;
	if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(FACE_NUMBERS, kind)) {
		return null;
	}
	const size = FACE_NUMBERS[kind as PuzzleKind];
	if (!Array.isArray(numbers) || numbers.length !== size) return null;
	const lowest = kind === 'thermometer' ? -MAX_FACE_NUMBER : 0;
	const read: number[] = [];
	for (const n of numbers as readonly unknown[]) {
		if (!Number.isSafeInteger(n) || (n as number) < lowest || (n as number) > MAX_FACE_NUMBER) {
			return null;
		}
		read.push(n as number);
	}
	const face: PuzzleFace =
		times === undefined
			? { kind: kind as PuzzleKind, numbers: read }
			: { kind: kind as PuzzleKind, numbers: read, times: true };
	if (times !== undefined && (times !== true || kind !== 'missing')) return null;
	return faceFits(face) ? face : null;
}

/**
 * Whether a face is one its kind could show: a sum's always is (its numbers
 * are checked for size alone); a balance must have a whole answer of 1 or
 * more, and a picture kind's numbers must be ones its picture can be drawn
 * from (a known `how`, as many coins as fit, a bar chart's bars on its
 * lines). So a page draws nothing a generator could not have made.
 */
function faceFits(face: PuzzleFace): boolean {
	const n = face.numbers;
	if (n.length !== FACE_NUMBERS[face.kind]) return false;
	// Only a thermometer reads below 0.
	if (face.kind !== 'thermometer' && n.some((x) => x < 0)) return false;
	const at = (i: number) => n[i] as number;
	switch (face.kind) {
		case 'balance': {
			const [form, a, b, c] = [at(0), at(1), at(2), at(3)];
			const answer = balanceAnswer(form, a, b, c);
			// Neither side below 1: `a − □ = b − c` has b over c.
			if (form === 1 && b <= c) return false;
			return answer !== null && Number.isInteger(answer) && answer >= 1;
		}
		case 'double': {
			const [how, shown] = [at(0), at(1)];
			if (shown < 1 || shown > MAX_DOUBLED) return false;
			if (how === DOUBLE.double) return true;
			return how === DOUBLE.half && shown % 2 === 0;
		}
		case 'thermometer': {
			const [how, a, b] = [at(0), at(1), at(2)];
			if (Math.abs(a) > MAX_DEGREES || Math.abs(b) > MAX_DEGREES) return false;
			// Where it ends up stays on the thermometer too.
			if (how === THERMOMETER.colder) return b >= 1 && a - b >= -MAX_DEGREES;
			if (how === THERMOMETER.warmer) return b >= 1 && a + b <= MAX_DEGREES;
			if (how === THERMOMETER.rose) return b > a;
			if (how === THERMOMETER.fell) return a > b;
			return false;
		}
		case 'kroner': {
			const how = at(0);
			const counts = n.slice(1, 9);
			const pieces = counts.reduce((s, c) => s + c, 0);
			if (pieces < 1 || pieces > MAX_KRONER_PIECES) return false;
			const paid = counts.reduce((s, c, i) => s + c * KRONER[i]!, 0);
			const [p, q] = [at(9), at(10)];
			if (how === 0) return p === 0 && q === 0;
			if (how === 1) return p >= 1 && q === 0 && paid > p;
			if (how === 2) return p >= 1 && q >= 1 && paid > p + q;
			return false;
		}
		case 'fraction': {
			const [num, den, amount] = [at(0), at(1), at(2)];
			return (
				num >= 1 &&
				num < den &&
				FRACTION_PIECES.includes(den) &&
				gcd(num, den) === 1 &&
				amount > 0 &&
				amount % den === 0
			);
		}
		case 'shape': {
			const [how, w, h, cw, ch, grid] = [at(0), at(1), at(2), at(3), at(4), at(5)];
			if (w < 1 || w > MAX_SHAPE_SIDE) return false;
			if (how === 2 || how === 3) {
				if (cw !== 0 || ch !== 0 || grid !== 0) return false;
				// The floor's squares or the fence's length, and the side missing at least 1.
				return how === 2
					? h >= w && h % w === 0 && h / w <= MAX_SHAPE_SIDE
					: h % 2 === 0 && h / 2 > w && h / 2 - w <= MAX_SHAPE_SIDE;
			}
			if (how !== 0 && how !== 1) return false;
			if (h < 1 || h > MAX_SHAPE_SIDE || (grid !== 0 && grid !== 1)) return false;
			if (grid === 1 && (w > MAX_GRID_SIDE || h > MAX_GRID_SIDE)) return false;
			if (cw === 0 && ch === 0) return true;
			return cw >= 1 && cw < w && ch >= 1 && ch < h;
		}
		case 'barchart': {
			const [how, scale, i, j, bars] = [at(0), at(1), at(2), at(3), at(4)];
			const values = n.slice(5);
			if (!(BAR_SCALES as readonly number[]).includes(scale)) return false;
			if (bars < 2 || bars > MAX_BARS || i >= bars || j >= bars) return false;
			// Each bar on a line or halfway between two, the bars past the last 0.
			const half = scale % 2 === 0 ? scale / 2 : scale;
			if (values.some((v, k) => (k < bars ? v > scale * MAX_BAR_LINES || v % half !== 0 : v !== 0)))
				return false;
			if (how === 0) return j === 0;
			if (how === 1) return i !== j && values[i]! > values[j]!;
			if (how === 2) return i !== j;
			if (how === 3) return i === 0 && j === 0;
			return false;
		}
		case 'clock': {
			const [how, h, m, dh, dm] = [at(0), at(1), at(2), at(3), at(4)];
			if (h < 1 || h > 12 || m > 59) return false;
			if (how === 0) return dh === 0 && dm === 0;
			return (how === 1 || how === 2) && dh <= 12 && dm <= 59 && dh + dm > 0;
		}
		case 'numberline': {
			const [from, step, gaps, every, mark, half] = [at(0), at(1), at(2), at(3), at(4), at(5)];
			if (step < 1 || gaps < 2 || gaps > MAX_LINE_GAPS || every < 1 || gaps % every !== 0)
				return false;
			if (gaps / every > MAX_LINE_STRETCHES || from + gaps * step > MAX_LINE_TOP) return false;
			// Halfway between two marks, a whole number; on a mark, one with no number written on it.
			if (half === NUMBERLINE.half) return mark < gaps && step % 2 === 0;
			return half === NUMBERLINE.on && mark >= 1 && mark < gaps && mark % every !== 0;
		}
		case 'blocks': {
			const [how, l, w, n] = [at(0), at(1), at(2), at(3)];
			// Two blocks long at least, and as deep as the picture draws.
			if (l < 2 || w < 1 || w > MAX_BLOCKS.deep) return false;
			if (how === BLOCKS.count) {
				// A row or a flat layer; else a box, 2 each way, never a wall or a tower with nothing hidden.
				if (n === 1) return l <= MAX_BLOCKS.long;
				return w >= 2 && n >= 2 && n <= MAX_BLOCKS.high && l <= MAX_BLOCKS.boxLong;
			}
			if (how !== BLOCKS.high || w < 2 || l > MAX_BLOCKS.boxLong) return false;
			// A whole number of layers, as many as the ladder asks.
			const layers = n / (l * w);
			return Number.isInteger(layers) && layers >= MAX_BLOCKS.fewest && layers <= MAX_BLOCKS.layers;
		}
		case 'glyphs':
			return GLYPHS_LADDER.some((step) => glyphsMakes(step, n));
		case 'route':
			return ROUTE_LADDER.some((step) => routeMakes(step, n));
		case 'pyramid':
			return PYRAMID_LADDER.some((step) => pyramidMakes(step, n));
		case 'coords':
			return COORDS_LADDER.some((step) => coordsMakes(step, n));
		case 'mirror':
			return MIRROR_LADDER.some((step) => mirrorMakes(step, n));
		case 'percent':
			return PERCENT_LADDER.some((step) => percentMakes(step, n));
		case 'chance':
			return CHANCE_LADDER.some((step) => chanceMakes(step, n));
		case 'units': {
			const [how, pair, a, b] = [at(0), at(1), at(2), at(3)];
			const per = UNIT_PAIRS[pair]?.per;
			if (per === undefined || a < 1) return false;
			if (how === UNITS.whole) return b === 0 && a <= MAX_BIG_UNITS;
			// The small units added are fewer than make a big one: "2 m 35 cm", never "2 m 135 cm".
			if (how === UNITS.mixed) return b >= 1 && b < per && a <= MAX_BIG_UNITS;
			if (how === UNITS.back) return b === 0 && a % per === 0 && a / per <= MAX_BIG_UNITS;
			// What is left over is at least one small unit and fewer than a big one.
			if (how === UNITS.rest)
				return b >= 1 && b <= MAX_BIG_UNITS && a - b * per >= 1 && a - b * per < per;
			return false;
		}
		default:
			return true;
	}
}

/** The coldest and warmest a thermometer face reads: the ladder's ±40 and a little room. */
const MAX_DEGREES = 99;

/**
 * The pieces a whole is cut into: the ones a kid meets at school, never
 * sevenths, ninths or elevenths.
 */
export const FRACTION_PIECES: readonly number[] = [2, 3, 4, 5, 6, 8, 10, 12];

function gcd(a: number, b: number): number {
	return b === 0 ? a : gcd(b, a % b);
}

/** The number in the box of a balance, or null for a form there is not. */
function balanceAnswer(form: number, a: number, b: number, c: number): number | null {
	switch (form) {
		case 0:
			return b + c - a;
		case 1:
			return a - b + c;
		case 2:
			return a === 0 ? null : (b * c) / a;
		case 3:
			return a === 0 ? null : (c - b) / a;
		case 4:
			return a === 0 ? null : (c + b) / a;
		default:
			return null;
	}
}
