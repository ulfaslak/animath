/**
 * Where a balance puzzle's weights stand on its pan balance (`Balance.svelte`),
 * in the picture's own units: pure, so a test can lay out every face the
 * engine makes. A side that is a sum is its numbers as weights of their own
 * ("8" and "□"); any other side, with a minus or a times in it, is one
 * weight with the side written on it ("8 × □"), and "a × □ + b" the weights
 * "a × □" and "b".
 */

/** The box, as the engine's prompt writes it: the weight whose number is missing. */
export const BOX = '□';

/** One weight: the numbers and signs written on it, in order. */
export type Weight = readonly (number | string)[];

/** The picture's width, and where the needle stands: straight up from the post, between the plates. */
export const WIDTH = 340;
export const NEEDLE_X = 170;
/** Half the needle tip's width. */
export const NEEDLE_HALF = 6;
/** The numbers' size, in the picture's units: 17 px on a phone's smallest slot. */
export const FONT = 28;
/** A weight's height, the room either side of its words, and the gap between two weights. */
export const WEIGHT_H = 46;
const PAD = 8;
const GAP = 8;
/** The narrowest weight, a two-digit one's, so "5" is a block like "15", not a sliver. */
const MIN_W = 1.24 * FONT + 2 * PAD;
/** The plates' tops, their width, and each plate's middle; their outer edges are 10 in from the picture's. */
export const PLATE_Y = 112;
export const PLATE_W = 150;
export const CENTRES = [85, 255] as const;

/** Each side's weights, by the balance's form (`BALANCE_FORMS` in the engine's `face.ts`). */
export function balanceSides(numbers: readonly number[]): [Weight[], Weight[]] {
	const [form, a, b, c] = [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0, numbers[3] ?? 0];
	switch (form) {
		case 1:
			return [[[a, '−', BOX]], [[b, '−', c]]];
		case 2:
			return [[[a, '×', BOX]], [[b, '×', c]]];
		case 3:
			return [[[a, '×', BOX], [b]], [[c]]];
		case 4:
			return [[[a, '×', BOX, '−', b]], [[c]]];
		default:
			return [
				[[a], [BOX]],
				[[b], [c]]
			];
	}
}

/** About how wide a weight's words are, in ems: a digit or a sign 0.62, the box 0.78, a space 0.3. */
function ems(weight: Weight): number {
	const glyphs = weight.reduce<number>(
		(sum, part) => sum + (part === BOX ? 0.78 : String(part).length * 0.62),
		0
	);
	return glyphs + (weight.length - 1) * 0.3;
}

/** A weight where it stands: its left edge and width, what is written on it, and whether it holds the box. */
export interface PlacedWeight {
	x: number;
	width: number;
	weight: Weight;
	box: boolean;
}

/** A plate's weights, how much smaller they are drawn (1: full size), and the plate's inner edge, which a scale keeps. */
export interface Plate {
	weights: PlacedWeight[];
	scale: number;
	inner: number;
}

/**
 * A plate's weights side by side, centred on it. A side wider than its
 * plate never reaches past the plate's inner edge, where the needle
 * stands: it stands out past the outer edge instead, to the picture's
 * edge, so the longest side the ladder asks ("9 × □ − 20") keeps its full
 * size, never under 16 px on a phone's slot. Only a side longer than any
 * the engine makes is drawn smaller (`scale`, about the inner edge).
 */
function placed(weights: Weight[], plate: 0 | 1): Plate {
	const centre = CENTRES[plate];
	const widths = weights.map((w) => Math.max(MIN_W, ems(w) * FONT + 2 * PAD));
	const total = widths.reduce((s, w) => s + w, 0) + GAP * (weights.length - 1);
	const left = plate === 0;
	const inner = left ? centre + PLATE_W / 2 : centre - PLATE_W / 2;
	const room = PLATE_W + (left ? centre - PLATE_W / 2 : WIDTH - centre - PLATE_W / 2);
	const scale = Math.min(1, room / total);
	let x = left ? Math.min(centre - total / 2, inner - total) : Math.max(centre - total / 2, inner);
	const out = weights.map((weight, i) => {
		const at = { x, width: widths[i]!, weight, box: weight.includes(BOX) };
		x += widths[i]! + GAP;
		return at;
	});
	return { weights: out, scale, inner };
}

/** Both plates of a balance face (`[form, a, b, c]`): the left side's, then the right's. */
export function balancePlates(numbers: readonly number[]): [Plate, Plate] {
	const [left, right] = balanceSides(numbers);
	return [placed(left, 0), placed(right, 1)];
}
