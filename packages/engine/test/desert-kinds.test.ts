import { describe, expect, it } from 'vitest';
import { puzzleFace, type PuzzleFace } from '../src/puzzles/face.js';
import {
	GLYPHS,
	GLYPHS_LADDER,
	GLYPH_WORTH,
	glyphsMakes
} from '../src/puzzles/generators/glyphs.js';
import { ROUTE, ROUTE_LADDER, ROUTE_MAPS, routeMakes } from '../src/puzzles/generators/route.js';
import { PYRAMID_LADDER, pyramidMakes } from '../src/puzzles/generators/pyramid.js';
import { COORDS_LADDER, coordsMakes } from '../src/puzzles/generators/coords.js';
import {
	MIRROR,
	MIRROR_LADDER,
	mirrorMakes,
	mirrorTiles
} from '../src/puzzles/generators/mirror.js';
import { PERCENT_LADDER, percentMakes } from '../src/puzzles/generators/percent.js';
import { CHANCE_LADDER, chanceMakes } from '../src/puzzles/generators/chance.js';
import { puzzleHint } from '../src/puzzles/hint.js';
import { getGenerator } from '../src/puzzles/registry.js';
import type { PuzzleKind } from '../src/puzzles/types.js';
import { Rng } from '../src/rng.js';

/**
 * The desert's puzzle kinds: each climbs its own ladder, and a face is one
 * its ladder could ask, step by step (`<kind>Makes`, which `faceFits` reads
 * a face off the wire with). Their answers against an independent solver are
 * in `puzzles.test.ts`, and their hints' truth in `hint.test.ts`.
 */

type Band = readonly [number, number];

/** Where a band's end falls from one step to the next, over the difficulties given. */
function falls(ds: readonly number[], band: (d: number) => Band): string[] {
	const bad: string[] = [];
	for (let i = 1; i < ds.length; i++) {
		const [lo, hi] = band(ds[i]!);
		const [plo, phi] = band(ds[i - 1]!);
		if (lo < plo || hi < phi) bad.push(`d${ds[i]}: [${lo}, ${hi}] after [${plo}, ${phi}]`);
	}
	return bad;
}

/** The numbers of `count` puzzles of a kind at a difficulty, the answer last. */
function faces(kind: PuzzleKind, d: number, count = 1000): number[][] {
	const rng = new Rng(5000 + 100 * d);
	return Array.from({ length: count }, () => {
		const p = getGenerator(kind).generate(rng, d);
		const face = puzzleFace(p);
		if (!face) throw new Error(`no face for ${p.prompt}`);
		return [...face.numbers, p.answer];
	});
}

/** A hint's sum as text, or the hint itself when it is no sum. */
function hintText(kind: PuzzleFace['kind'], numbers: number[]): unknown {
	const hint = puzzleHint({ kind, numbers });
	return hint?.form === 'equation' ? hint.tokens.join(' ') : hint;
}

/**
 * Each kind's steps, as "could step d ask these numbers", and the most of a
 * step's puzzles the step below it could ask too: a harder level that asks
 * the same is no harder.
 */
const KINDS: readonly {
	kind: PuzzleKind;
	makes: (d: number, n: readonly number[]) => boolean;
	shared: number;
}[] = [
	{ kind: 'glyphs', makes: (d, n) => glyphsMakes(GLYPHS_LADDER[d - 1]!, n), shared: 0.35 },
	{ kind: 'route', makes: (d, n) => routeMakes(ROUTE_LADDER[d - 1]!, n), shared: 0.35 },
	{ kind: 'pyramid', makes: (d, n) => pyramidMakes(PYRAMID_LADDER[d - 1]!, n), shared: 0.35 },
	{ kind: 'coords', makes: (d, n) => coordsMakes(COORDS_LADDER[d - 1]!, n), shared: 0.35 },
	{ kind: 'mirror', makes: (d, n) => mirrorMakes(MIRROR_LADDER[d - 1]!, n), shared: 0.35 },
	{ kind: 'percent', makes: (d, n) => percentMakes(PERCENT_LADDER[d - 3]!, n), shared: 0.35 },
	{ kind: 'chance', makes: (d, n) => chanceMakes(CHANCE_LADDER[d - 1]!, n), shared: 0.35 }
];

describe('every step of a desert ladder', () => {
	for (const { kind, makes, shared } of KINDS) {
		const { minDifficulty: from, maxDifficulty: to } = getGenerator(kind);
		it(`${kind}: could ask each puzzle it asks, and the step below it could ask few of them`, () => {
			expect(to).toBe(10);
			const bad: string[] = [];
			for (let d = from; d <= to; d++) {
				const all = faces(kind, d).map((n) => n.slice(0, -1));
				for (const n of all) if (!makes(d, n)) bad.push(`d${d}: ${n}`);
				if (d === from) continue;
				const below = all.filter((n) => makes(d - 1, n)).length / all.length;
				if (below > shared) bad.push(`d${d}: ${Math.round(100 * below)}% are also at ${d - 1}`);
			}
			expect(bad.slice(0, 20)).toEqual([]);
		});
	}
});

describe('Egyptian numbers', () => {
	it('climb by skill: tens, hundreds, a gap, thousands, more than nine, what is missing', () => {
		for (const skill of [
			[1, 2],
			[6, 7],
			[8, 9]
		])
			for (const sign of [0, 1, 2])
				expect(falls(skill, (d) => GLYPHS_LADDER[d - 1]!.signs[sign]!)).toEqual([]);
		expect(GLYPHS_LADDER.map((s) => s.upTo ?? 0)).toEqual([0, 0, 0, 0, 0, 0, 0, 100, 100, 1000]);
		// Ten or more of a sign, which is one of the next, only from 6.
		expect(GLYPHS_LADDER.map((s) => s.signs.some(([, most]) => most > 9))).toEqual([
			...Array(5).fill(false),
			true,
			true,
			false,
			true,
			false
		]);
	});

	it('leave a place empty in every puzzle at 4 and in half of them at 5, never the biggest', () => {
		const gaps = (d: number) =>
			faces('glyphs', d).filter((n) => {
				const signs = n.slice(1, 5);
				return signs.slice(signs.findIndex((c) => c > 0)).includes(0);
			}).length / 1000;
		expect([1, 2, 3, 4].map(gaps)).toEqual([0, 0, 0, 1]);
		expect(gaps(5)).toBeGreaterThan(0.45);
		expect(gaps(5)).toBeLessThan(0.55);
	});

	it('never ask for a number the stone shows: a count of signs, or the stone itself', () => {
		const bad: string[] = [];
		for (let d = 1; d <= 10; d++)
			for (const n of faces('glyphs', d)) {
				const signs = n.slice(1, 5);
				const answer = n[6]!;
				const value = signs.reduce((sum, c, i) => sum + c * GLYPH_WORTH[i]!, 0);
				if (n[0] === GLYPHS.read && answer === signs.reduce((a, b) => a + b))
					bad.push(`d${d}: ${n}`);
				if (n[0] === GLYPHS.missing && (answer < 1 || answer > 2 * GLYPHS_LADDER[d - 1]!.upTo!))
					bad.push(`d${d}: ${answer} missing from ${value} to ${n[5]}`);
			}
		expect(bad.slice(0, 20)).toEqual([]);
	});

	it('have a hint that writes each sign as its worth', () => {
		expect(hintText('glyphs', [0, 0, 3, 2, 4, 0])).toBe('? = ( 3 × 100 ) + ( 2 × 10 ) + 4');
		// One of a sign is its worth, never "1 ×"; a sign left out is not there.
		expect(hintText('glyphs', [0, 1, 3, 0, 4, 0])).toBe('? = 1000 + ( 3 × 100 ) + 4');
		expect(hintText('glyphs', [1, 0, 4, 12, 4, 600])).toBe('? = 600 − 400 − 120 − 4');
	});
});

describe('the shortest way', () => {
	it('climbs: on a map that stays or comes back, no leg gets shorter; more ways to compare as it goes', () => {
		for (const map of [2, 3, 4]) {
			const ds = ROUTE_LADDER.flatMap((s, i) => (s.map === map ? [i + 1] : []));
			expect(ds.length, `map ${map}`).toBeGreaterThan(1);
			expect(
				falls(ds, (d) => ROUTE_LADDER[d - 1]!.leg),
				`map ${map}`
			).toEqual([]);
		}
		expect(ROUTE_LADDER.map((s) => ROUTE_MAPS[s.map]!.ways.length)).toEqual([
			1, 1, 2, 2, 3, 4, 4, 3, 4, 8
		]);
	});

	it('has one shortest way, close to the next up to 5, and changes road in three puzzles of five where it can', () => {
		const bad: string[] = [];
		for (let d = 3; d <= 10; d++) {
			const step = ROUTE_LADDER[d - 1]!;
			const { ways } = ROUTE_MAPS[step.map]!;
			const best = ways.map(() => 0);
			for (const n of faces('route', d)) {
				const long = ways.map((way) => way.reduce((sum, leg) => sum + n[leg + 2]!, 0));
				const [first, second] = [...long].sort((a, b) => a - b) as [number, number];
				if (first === second) bad.push(`d${d}: a tie in ${n}`);
				if (d <= 5 && second - first > 5) bad.push(`d${d}: ${second - first} apart in ${n}`);
				if (n[10] !== (n[1] === ROUTE.gap ? Math.max(...long) - first : first))
					bad.push(`d${d}: ${n}`);
				best[long.indexOf(first)]!++;
			}
			// Every way is the best one now and then, and none so often that it is a good guess.
			if (Math.min(...best) < 1 || Math.max(...best) > (ways.length === 2 ? 600 : 450))
				bad.push(`d${d}: best ${best}`);
			const plain = Math.min(...ways.map((way) => way.length));
			const crossing = ways.reduce((s, way, i) => s + (way.length > plain ? best[i]! : 0), 0);
			if (ways.length > 3 && (crossing < 550 || crossing > 650))
				bad.push(`d${d}: ${crossing} of 1000 cross`);
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});

	it('has a hint that writes each way out, and never which is best', () => {
		expect(hintText('route', [0, 0, 3, 4, 0, 0, 0, 0, 0, 0])).toEqual({
			form: 'dots',
			a: 3,
			b: 4,
			take: false
		});
		expect(hintText('route', [1, 0, 3, 4, 6, 0, 0, 0, 0, 0])).toBe('? = ( 3 + 4 ) + 6');
		expect(hintText('route', [4, 0, 3, 9, 8, 4, 2, 0, 0, 0])).toEqual({
			form: 'ways',
			ways: [
				[3, 9],
				[8, 4],
				[3, 2, 4],
				[8, 2, 9]
			]
		});
		expect(hintText('route', [5, 0, 2, 3, 4, 5, 6, 7, 8, 9])).toBeNull();
	});
});

describe('number pyramids', () => {
	it('climb: up two rows, up three, down two steps, down three, then from the corners, none falling in each', () => {
		const skill = (d: number) => {
			const { rows, shown, asked } = PYRAMID_LADDER[d - 1]!;
			return `${rows} rows, ${shown.join('')} asks ${asked}`;
		};
		for (const pair of [
			[1, 2],
			[3, 4],
			[5, 6],
			[7, 8],
			[9, 10]
		]) {
			expect(new Set(pair.map(skill)).size, `${pair}`).toBe(1);
			expect(falls(pair, (d) => PYRAMID_LADDER[d - 1]!.bottom)).toEqual([]);
		}
		expect(new Set(PYRAMID_LADDER.map((_, i) => skill(i + 1))).size).toBe(5);
	});

	it('never tell the stone asked, nor leave fewer than are needed, and lean either way as often', () => {
		const bad: string[] = [];
		for (let d = 1; d <= 10; d++) {
			const step = PYRAMID_LADDER[d - 1]!;
			let plain = 0;
			for (const n of faces('pyramid', d)) {
				const stones = n.slice(2, 8);
				if (stones[n[1]!] !== 0) bad.push(`d${d}: tells it: ${n}`);
				if (stones.filter((x) => x > 0).length !== step.shown.length) bad.push(`d${d}: ${n}`);
				if (step.shown.every((i) => stones[i]! > 0) && n[1] === step.asked) plain++;
			}
			// One that leans (a stone told on one side only) is drawn both ways round.
			if (step.shown.includes(3) && (plain < 430 || plain > 570)) bad.push(`d${d}: ${plain} lean`);
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});

	it('have a hint that says what to work out first', () => {
		expect(hintText('pyramid', [2, 3, 8, 7, 0, 0, 0, 0])).toBe('? = 8 + 2 + 5');
		expect(hintText('pyramid', [3, 5, 4, 3, 6, 0, 0, 0])).toBe('? = ( 4 + 3 ) + ( 3 + 6 )');
		// Either way round, the same help.
		expect(hintText('pyramid', [3, 1, 0, 0, 9, 12, 0, 24])).toBe('? = ( 24 − 12 ) − 9');
		expect(hintText('pyramid', [3, 1, 9, 0, 0, 0, 12, 24])).toBe('? = ( 24 − 12 ) − 9');
		expect(hintText('pyramid', [3, 2, 7, 0, 0, 18, 0, 43])).toBe('? = ( 43 − 18 ) − ( 18 − 7 )');
		expect(hintText('pyramid', [3, 1, 12, 0, 2, 0, 0, 32])).toBe('? + ? = 32 − 12 − 2');
	});
});

describe('places on a grid', () => {
	it('have a stone where a mix-up leads, and the answer is no digit more often than another', () => {
		const bad: string[] = [];
		for (let d = 1; d <= 10; d++) {
			const digits = Array<number>(10).fill(0);
			let swapped = 0;
			for (const n of faces('coords', d)) {
				digits[n[11]!]!++;
				if (n.slice(5, 11).some((stone) => stone % 100 === n[2]! * 10 + n[1]!)) swapped++;
			}
			if (Math.max(...digits) > 170 || Math.min(...digits.slice(1)) < 60)
				bad.push(`d${d}: ${digits}`);
			// (2, 3) for (3, 2) lands on a stone, always.
			if ([4, 5, 7].includes(d) && swapped !== 1000 && d !== 7) bad.push(`d${d}: ${swapped}`);
			if (d === 7 && swapped < 650) bad.push(`d${d}: ${swapped}`);
		}
		expect(bad).toEqual([]);
	});

	it('walk every way from 3, name every quarter at 7, and mirror in both axes at 9', () => {
		const seen = (d: number, key: (n: readonly number[]) => string) =>
			new Set(faces('coords', d).map(key)).size;
		const way = (n: readonly number[]) => `${n[3]! > 4} ${n[4]! > 4}`;
		expect([2, 3, 6, 8].map((d) => seen(d, way))).toEqual([1, 3, 4, 4]);
		const quarter = (n: readonly number[]) => `${n[1]! < 3} ${n[2]! < 3}`;
		// The top right one never, the other three always.
		expect(seen(7, quarter)).toBe(3);
		expect(seen(9, (n) => `${n[0]} ${quarter(n)}`)).toBe(8);
	});
});

describe('mirror patterns', () => {
	it('climb: the next step of a skill has no fewer tiles and none fewer missing', () => {
		for (const later of [
			[1, 2],
			[4, 5]
		])
			for (const key of ['tiles', 'missing'] as const) {
				const bands = later.map((d) => MIRROR_LADDER[d - 1]![key]);
				if (bands.includes('all')) continue;
				expect(falls([0, 1], (i) => bands[i] as readonly [number, number])).toEqual([]);
			}
	});

	it('leave a tile of every group, the whole side on any side, the line both ways', () => {
		const bad: string[] = [];
		for (let d = 1; d <= 10; d++) {
			const step = MIRROR_LADDER[d - 1]!;
			const wholes = new Map<number, number>();
			const hows = new Map<number, number>();
			for (const n of faces('mirror', d)) {
				const { whole, sides, missing } = mirrorTiles(n.slice(0, 11));
				if (missing !== n[11]) bad.push(`d${d}: ${n}`);
				hows.set(n[0]!, (hows.get(n[0]!) ?? 0) + 1);
				if (!step.scattered)
					wholes.set(sides.indexOf(whole), (wholes.get(sides.indexOf(whole)) ?? 0) + 1);
				else if (sides.includes(whole)) bad.push(`d${d}: a whole side in ${n}`);
			}
			const sides = step.scattered ? 0 : step.how[0] === MIRROR.both ? 4 : 2;
			if (wholes.size !== sides) bad.push(`d${d}: ${wholes.size} sides`);
			if ([...wholes.values()].some((c) => c < 180)) bad.push(`d${d}: ${[...wholes.values()]}`);
			if (hows.size !== step.how.length || [...hows.values()].some((c) => c < 400))
				bad.push(`d${d}: lines ${[...hows.values()]}`);
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});

	it('have a hint where a side is whole and the other not empty', () => {
		// 3 tiles on the left, 2 of them on the right; the same with a tile on a slanted line.
		expect(hintText('mirror', [0, 6, 4, 33, 1, 33, 0, 0, 0, 0, 0])).toBe('? = 3 − 2');
		expect(hintText('mirror', [3, 5, 5, 3, 1, 1, 0, 16, 0, 0, 0])).toBe('? = 2 − 1');
		expect(hintText('mirror', [2, 6, 6, 3, 1, 0, 0, 0, 0, 0, 0])).toBe('? = 3 + 3 + 3');
		expect(hintText('mirror', [0, 4, 3, 1, 3, 0, 0, 0, 0, 0, 0])).toBeNull();
	});
});

describe('percent', () => {
	it('starts at 3, and asks every share of a step about as often', () => {
		expect(getGenerator('percent').minDifficulty).toBe(3);
		const bad: string[] = [];
		for (let d = 5; d <= 10; d++) {
			const asked = new Map<string, number>();
			for (const n of faces('percent', d)) {
				const key = d === 5 ? `how ${n[0]}` : `${n[1]}%`;
				asked.set(key, (asked.get(key) ?? 0) + 1);
			}
			const step = PERCENT_LADDER[d - 3]!;
			const ways = 'shares' in step ? step.shares.length : step.how.length;
			if (asked.size !== ways || [...asked.values()].some((c) => c < 700 / ways))
				bad.push(`d${d}: ${[...asked]}`);
		}
		expect(bad).toEqual([]);
	});

	it('has a hint by full rows, or by the nearest easy part', () => {
		expect(hintText('percent', [0, 43, 100])).toBe('? = ( 4 × 10 ) + 3');
		expect(hintText('percent', [0, 13, 100])).toBe('? = 10 + 3');
		expect(hintText('percent', [2, 64, 100])).toBe('? = 100 − 64');
		expect(hintText('percent', [3, 50, 46])).toBe('? = 46 ÷ 2');
		expect(hintText('percent', [3, 75, 40])).toBe('? = ( 40 ÷ 4 ) × 3');
		expect(hintText('percent', [3, 30, 60])).toBe('? = ( 60 ÷ 10 ) × 3');
		expect(hintText('percent', [3, 35, 80])).toBe('? = ( 80 ÷ 20 ) × 7');
	});
});

describe('chance', () => {
	it('climb within a skill, and bag sizes come as often as each other where they are drawn first', () => {
		for (const pair of [
			[6, 8],
			[7, 9]
		])
			expect(falls(pair, (d) => CHANCE_LADDER[d - 1]!.circles)).toEqual([]);
		const bad: string[] = [];
		for (const d of [1, 6, 8, 10]) {
			const sizes = new Map<number, number>();
			for (const n of faces('chance', d)) {
				const total = n[1]! + n[2]! + n[3]!;
				sizes.set(total, (sizes.get(total) ?? 0) + 1);
			}
			const totals = CHANCE_LADDER[d - 1]!.totals!;
			if (sizes.size !== totals.length || [...sizes.values()].some((c) => c < 600 / totals.length))
				bad.push(`d${d}: ${[...sizes]}`);
		}
		expect(bad).toEqual([]);
	});

	it('has a hint that adds up the others first, or finds what one stone is worth', () => {
		expect(hintText('chance', [1, 3, 6, 5, 0])).toBe('? = 6 + 5');
		expect(hintText('chance', [2, 3, 7, 0, 0])).toBe('? = 7 − 3');
		expect(hintText('chance', [2, 2, 7, 5, 0])).toBe('? = ( 7 + 5 ) − 2');
		expect(hintText('chance', [3, 1, 2, 0, 30])).toBe('? = 30 ÷ 3');
		expect(hintText('chance', [3, 4, 1, 1, 36])).toBe('? = ( 36 ÷ 6 ) × 4');
		expect(hintText('chance', [4, 4, 3, 7, 2])).toBe('? = ( 3 + 7 ) + 2');
		expect(hintText('chance', [5, 3, 8, 9, 0])).toBe('? = ( 100 ÷ 20 ) × 3');
		expect(hintText('chance', [0, 3, 2, 0, 0])).toBeNull();
	});
});
