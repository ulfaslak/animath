/**
 * Where a balance puzzle's weights stand on its pan balance (`Balance.svelte`),
 * in the picture's own units: pure, so a test can lay out every face the
 * engine makes. Each plate holds its side of the "=" as a stack of weights,
 * the first on top, so it reads top to bottom as the sum reads left to
 * right: a side that is a sum is its numbers as weights of their own ("8"
 * over "□"); a side with a minus is one weight written as a column sum
 * ("73" over "− □", its lines lined up on the right, ones under ones); a times is one weight ("6 × □"); and "a × □ + b" the
 * weight "a × □" over the weight "b". Stacked, every side the ladder asks
 * fits a plate as narrow as the picture is beside a phone's number pad.
 */

/** The box, as the engine's prompt writes it: the weight whose number is missing. */
export const BOX = '□';

/** One line written on a weight: numbers and signs, in order. */
export type Line = readonly (number | string)[];
/** One weight: its lines, top to bottom (two for a column sum, "73" over "− □"). */
export type Weight = readonly Line[];

/**
 * The picture's width, and the size of its numbers, both in its own units.
 * Its narrowest slot is 140 px wide (23% of a 667×375 phone's card, beside
 * the number pad: [[UI_SPEC]] § Battle mode), which draws the numbers at
 * 26 × 140 / 220 = 16.5 px; `scripts/doctor-fit.mjs` measures them on screen.
 */
export const WIDTH = 220;
export const HEIGHT = 182;
export const FONT = 26;
/** A line of a weight's words, the room above and below them, and either side. */
export const LINE = 30;
const PAD_Y = 5;
export const PAD_X = 6;
/** The gap between two weights stacked on a plate. */
const GAP = 4;
/** The narrowest weight, a two-digit one's, so "5" is a block like "15", not a sliver. */
const MIN_W = 1.24 * FONT + 2 * PAD_X;
/** Where the needle stands, straight up from the post between the plates, and half its tip's width. */
export const NEEDLE_X = 110;
export const NEEDLE_HALF = 5;
/** The needle tip's top, and the beam's: the beam and the post stand under the plates. */
export const NEEDLE_TOP = 48;
export const BEAM_Y = 116;
/** The plates' tops, their width, and each plate's middle: 3 in from the picture's sides, 2 clear of the needle. */
export const PLATE_Y = 92;
export const PLATE_W = 100;
export const CENTRES = [53, 167] as const;

/** A side with a minus as a column sum: what comes before its last minus, over "− " and what follows it. */
function column(parts: Line): Weight {
	const at = parts.lastIndexOf('−');
	return [parts.slice(0, at), parts.slice(at)];
}

/** Each side's weights, top to bottom, by the balance's form (`BALANCE_FORMS` in the engine's `face.ts`). */
export function balanceSides(numbers: readonly number[]): [Weight[], Weight[]] {
	const [form, a, b, c] = [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0, numbers[3] ?? 0];
	switch (form) {
		case 1:
			return [[column([a, '−', BOX])], [column([b, '−', c])]];
		case 2:
			return [[[[a, '×', BOX]]], [[[b, '×', c]]]];
		case 3:
			return [[[[a, '×', BOX]], [[b]]], [[[c]]]];
		case 4:
			return [[column([a, '×', BOX, '−', b])], [[[c]]]];
		default:
			return [
				[[[a]], [[BOX]]],
				[[[b]], [[c]]]
			];
	}
}

/** About how wide a line's words are, in ems: a digit or a sign 0.62, the box 0.78, a space 0.3. */
function ems(line: Line): number {
	const glyphs = line.reduce<number>(
		(sum, part) => sum + (part === BOX ? 0.78 : String(part).length * 0.62),
		0
	);
	return glyphs + (line.length - 1) * 0.3;
}

/** A weight where it stands: its top-left corner and size, what is written on it, and whether it holds the box. */
export interface PlacedWeight {
	x: number;
	y: number;
	width: number;
	height: number;
	lines: Weight;
	box: boolean;
}

/** A plate's weights, how much smaller they are drawn (1: full size, about the plate's middle at its top). */
export interface Plate {
	weights: PlacedWeight[];
	scale: number;
}

/**
 * A plate's weights stacked on it, the first on top, each centred on the
 * plate. Every side the engine makes fits at full size; a face longer than
 * any it makes (one read off the wire) is drawn smaller to stay on its plate.
 */
function placed(weights: Weight[], plate: 0 | 1): Plate {
	const centre = CENTRES[plate];
	const sizes = weights.map((lines) => ({
		width: Math.max(MIN_W, ...lines.map((line) => ems(line) * FONT + 2 * PAD_X)),
		height: lines.length * LINE + 2 * PAD_Y
	}));
	const widest = Math.max(...sizes.map((s) => s.width));
	const tall = sizes.reduce((sum, s) => sum + s.height, 0) + GAP * (weights.length - 1);
	const scale = Math.min(1, PLATE_W / widest, PLATE_Y / tall);
	let y = PLATE_Y - tall;
	const out = weights.map((lines, i) => {
		const { width, height } = sizes[i]!;
		const at = { x: centre - width / 2, y, width, height, lines, box: lines.flat().includes(BOX) };
		y += height + GAP;
		return at;
	});
	return { weights: out, scale };
}

/** Both plates of a balance face (`[form, a, b, c]`): the left side's, then the right's. */
export function balancePlates(numbers: readonly number[]): [Plate, Plate] {
	const [left, right] = balanceSides(numbers);
	return [placed(left, 0), placed(right, 1)];
}
