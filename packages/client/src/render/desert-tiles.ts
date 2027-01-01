import { biomeLand, type Rng, type Tile } from '@mathgame/engine';
import { BIOME_LOOK, DESERT_COLORS, TILE_COLORS } from './palette';
import type { Decorate, Props } from './tiles';

/**
 * What stands on the Desert's tiles ([[DESIGN]] § Palette, "The Desert"),
 * with the shapes every land's props share (`PROP_GEOMETRY`), so it costs no
 * draw call of its own but the lava's, which glows.
 *
 * Rock is two things. Standing alone it is a boulder a kid walks round: a
 * termite mound in the outback, a lump of basalt on the lava field. Part of
 * something bigger (`isMassif`) the tile itself is the rock, as high as its
 * height says and nothing on top, so it hides exactly what the generator
 * reckoned with: a canyon's wall, a great red rock, a volcano.
 */

/** Whether a tile of rock is part of a wall, a great rock or a volcano of the Desert's, rather than a boulder, or any other land's rock. */
export function isMassif(tile: Tile): boolean {
	if (tile.kind !== 'rock' || biomeLand(tile.biome) !== 'desert') return false;
	return tile.biome === 'canyon' || tile.height >= (tile.biome === 'lava-field' ? 1 : 2);
}

/** A random pick from a list, by the tile's own draw. */
function pick<T>(rng: Rng, list: readonly T[]): T {
	return list[Math.floor(rng.next() * list.length) % list.length]!;
}

type Near = (r: number) => [number, number];
type Around = Parameters<Decorate>[8];

/** What stands on a tile of the Desert's, drawn its own way; false for a tile drawn as Nordland's. */
export const decorateDesert: Decorate = (props, _group, rng, tile, x, z, top, near, around) => {
	const look = BIOME_LOOK[tile.biome];
	switch (tile.kind) {
		case 'bare': {
			if (tile.cleared === 'buried') dugHole(props, rng, tile, x, z, top);
			else if (tile.cleared === 'cactus') uprooted(props, rng, tile, top, near);
			else if (tile.cleared) return false;
			if (tile.cleared) return true;
			if (tile.trail) trail(props, rng, tile, x, z, top, near, around);
			else litter(props, rng, tile, x, z, top, near);
			return true;
		}
		case 'scrub':
			scrub(props, rng, tile, look.blade, x, z, top, near);
			return true;
		case 'slip':
			slide(props, rng, x, z, top, around);
			return true;
		case 'quicksand':
			quicksand(props, rng, x, z, top);
			return true;
		case 'cactus':
			cactus(props, rng, x, z, top);
			return true;
		case 'buried':
			buried(props, rng, tile, x, z, top);
			return true;
		case 'lava':
			lava(props, rng, x, z, top, near);
			return true;
		case 'vent':
			vent(props, rng, x, z, top);
			return true;
		case 'rock':
			if (isMassif(tile)) massif(props, rng, tile, x, z, top, around);
			else if (tile.biome === 'lava-field') basalt(props, rng, x, z, top, near);
			else termites(props, rng, x, z, top);
			return true;
		case 'tree':
			if (tile.biome === 'oasis') palm(props, rng, x, z, top);
			else acacia(props, rng, x, z, top);
			return true;
		default:
			return false;
	}
};

/**
 * The trail: a trodden path, paler than the ground, from tile to tile the way
 * the trail goes (`Tile.trail`), its middle a little off each tile's so it
 * never runs along the grid, and now and then a pair of footprints on it.
 */
function trail(
	props: Props,
	rng: Rng,
	tile: Tile,
	x: number,
	z: number,
	top: number,
	near: Near,
	around: Around
): void {
	const colour = DESERT_COLORS.trail[tile.biome as keyof typeof DESERT_COLORS.trail];
	const [mx, mz] = near(0.12);
	const lift = (x + z) % 2 === 0 ? 0 : 0.0007;
	let layer = 0;
	const patch = (px: number, pz: number, r: number): void => {
		// Each a hair over the last, and every other tile's between its neighbours', so no two
		// fight over the same height where the trail crosses into another biome.
		props.add(
			'disc',
			px,
			top + 0.004 + lift + layer++ * 0.0015,
			pz,
			colour,
			[r, 0.01, r],
			[0, rng.next(), 0]
		);
	};
	patch(mx, mz, 0.27 + rng.next() * 0.05);
	for (const [dx, dz] of SIDES) {
		const next = around(dx, dz);
		if (!next?.trail) continue;
		// To the middle of the edge the two tiles share; no further where the ground drops there.
		const reach = next.height < tile.height ? 0.28 : 0.5;
		const [ex, ez] = [x + dx * reach, z + dz * reach];
		patch((mx + ex) / 2, (mz + ez) / 2, 0.25 + rng.next() * 0.04);
		patch(ex, ez, 0.23);
	}
	if (!rng.chance(0.4)) return;
	const turn = rng.next() * Math.PI;
	for (const side of [-1, 1]) {
		const [across, along] = [side * 0.06, side * 0.1];
		props.add(
			'disc',
			mx + Math.cos(turn) * across + Math.sin(turn) * along,
			top + 0.018,
			mz - Math.sin(turn) * across + Math.cos(turn) * along,
			BIOME_LOOK[tile.biome].tallgrass,
			[0.035, 0.01, 0.065],
			[0, turn, 0]
		);
	}
}
const SIDES = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1]
] as const;

/** What lies about on the bare ground of each biome, small enough never to look like a thing in the way. */
function litter(
	props: Props,
	rng: Rng,
	tile: Tile,
	x: number,
	z: number,
	top: number,
	near: Near
): void {
	const look = BIOME_LOOK[tile.biome];
	switch (tile.biome) {
		case 'dunes': {
			// Ripples the wind made, across its way.
			if (!rng.chance(0.16)) return;
			for (let k = 0; k < 2; k++) {
				const [rx] = near(0.12);
				props.add(
					'slab',
					rx,
					top + 0.004,
					z - 0.18 + k * 0.28 + rng.next() * 0.08,
					DESERT_COLORS.ripple,
					[0.45 + rng.next() * 0.25, 0.01, 0.035],
					[0, (rng.next() - 0.5) * 0.3, 0]
				);
			}
			return;
		}
		case 'salt-pan': {
			// Cracks in the dried salt.
			if (!rng.chance(0.3)) return;
			const turn = rng.next() * Math.PI;
			for (const [at, length] of [
				[0, 0.62],
				[2.1, 0.34],
				[4.2, 0.34]
			] as const) {
				const a = turn + at;
				const l = length * (0.8 + rng.next() * 0.3);
				props.add(
					'slab',
					x + Math.cos(a) * l * 0.5,
					top + 0.003,
					z - Math.sin(a) * l * 0.5,
					DESERT_COLORS.crack,
					[l, 0.008, 0.025],
					[0, a, 0]
				);
			}
			return;
		}
		case 'outback':
		case 'canyon':
		case 'lava-field': {
			if (!rng.chance(0.28)) return;
			const colours =
				tile.biome === 'lava-field' ? DESERT_COLORS.basalt : [look.tallgrass, DESERT_COLORS.rock];
			const count = 1 + Math.floor(rng.next() * 3);
			for (let k = 0; k < count; k++) {
				const [px, pz] = near(0.38);
				const s = 0.035 + rng.next() * 0.045;
				props.add('rock', px, top + s * 0.3, pz, pick(rng, colours), s, [
					rng.next(),
					rng.next(),
					0
				]);
			}
			return;
		}
		default:
			return;
	}
}

/**
 * Where animals hide, one way a biome: the outback's spinifex, round golden
 * cushions; the salt pan's low grey-green saltbush; the oasis' thick green;
 * and thin dry tussocks elsewhere.
 */
function scrub(
	props: Props,
	rng: Rng,
	tile: Tile,
	blade: number,
	x: number,
	z: number,
	top: number,
	near: Near
): void {
	const tuft = (bx: number, bz: number, count: number, size: number, lean: number): void => {
		const from = rng.next() * Math.PI * 2;
		for (let k = 0; k < count; k++) {
			const a = from + (k / count) * Math.PI * 2;
			const s = size * (0.85 + rng.next() * 0.3);
			props.add(
				'blade',
				bx + Math.cos(a) * 0.07,
				top + 0.16 * s,
				bz + Math.sin(a) * 0.07,
				blade,
				[s * 0.8, s, s * 0.8],
				[Math.sin(a) * lean, 0, -Math.cos(a) * lean]
			);
		}
	};
	switch (tile.biome) {
		case 'outback': {
			const count = 2 + (rng.chance(0.5) ? 1 : 0);
			for (let k = 0; k < count; k++) {
				const [bx, bz] = near(0.27);
				const r = 0.13 + rng.next() * 0.05;
				props.add('ball', bx, top + r * 0.35, bz, blade, [r, r * 0.75, r]);
				tuft(bx, bz, 5, 0.95, 0.5);
			}
			return;
		}
		case 'salt-pan': {
			const count = 3 + (rng.chance(0.5) ? 1 : 0);
			for (let k = 0; k < count; k++) {
				const [bx, bz] = near(0.3);
				const r = 0.1 + rng.next() * 0.07;
				props.add('ball', bx, top + r * 0.5, bz, blade, [r * 1.25, r, r * 1.1], [0, rng.next(), 0]);
			}
			return;
		}
		case 'oasis': {
			for (let k = 0; k < 5; k++) {
				const [bx, bz] = near(0.33);
				const s = 1.05 + rng.next() * 0.45;
				props.add('blade', bx, top + 0.17 * s, bz, blade, s, [0, rng.next() * Math.PI, 0]);
			}
			return;
		}
		default: {
			for (let k = 0; k < 3; k++) {
				const [bx, bz] = near(0.3);
				tuft(bx, bz, 3, 0.9 + rng.next() * 0.2, 0.35);
			}
		}
	}
}

/**
 * A dune's steep side: one smooth ramp from the crest to the sand below it,
 * never the steps the ground is built of, darker than the dune's back, with
 * pale streaks running down it where the sand slid, and a tongue of it at the
 * foot. Smooth and streaked down the screen is what says "slide" from afar.
 */
function slide(props: Props, rng: Rng, x: number, z: number, top: number, around: Around): void {
	let up = 1;
	while (around(0, -up)?.kind === 'slip' && up < 4) up++;
	let down = 1;
	while (around(0, down)?.kind === 'slip' && down < 4) down++;
	const here = around(0, 0)!.height;
	const crest = (around(0, -up)?.height ?? here + up) - here;
	const foot = here - (around(0, down)?.height ?? 0);
	const tiles = up + down - 1;
	// How far this tile's middle is over its own ground, and how much the ramp falls over a tile.
	const fall = ((crest + foot) * 0.25) / tiles;
	const middle = top + crest * 0.25 - fall * (up - 0.5);
	const tilt = Math.atan(fall);
	const length = Math.hypot(1, fall);
	const thick = 0.5;
	props.add(
		'slab',
		x,
		middle - (thick / 2) * Math.cos(tilt),
		z - (thick / 2) * Math.sin(tilt),
		DESERT_COLORS.slide,
		[1, thick, length],
		[tilt, 0, 0]
	);
	for (const at of [-0.3, 0, 0.3]) {
		const sx = x + at + (rng.next() - 0.5) * 0.14;
		const l = length * (0.55 + rng.next() * 0.4);
		const off = (rng.next() - 0.5) * (length - l);
		props.add(
			'slab',
			sx,
			middle - off * Math.sin(tilt) + 0.004,
			z + off * Math.cos(tilt),
			DESERT_COLORS.streak,
			[0.05 + rng.next() * 0.04, 0.012, l],
			[tilt, 0, 0]
		);
	}
	if (down !== 1) return;
	for (let k = 0; k < 2; k++) {
		const r = 0.16 + rng.next() * 0.1;
		props.add(
			'ball',
			x + (k - 0.5) * 0.5 + (rng.next() - 0.5) * 0.2,
			top - foot * 0.25,
			z + 0.5 + rng.next() * 0.1,
			DESERT_COLORS.streak,
			[r * 1.3, r * 0.35, r]
		);
	}
}

/** Quicksand: wet and dark, rings round a soft middle that sinks, and a bubble or two. */
function quicksand(props: Props, rng: Rng, x: number, z: number, top: number): void {
	const { quickRing, quickDeep, quickBubble } = DESERT_COLORS;
	const [cx, cz] = [x + (rng.next() - 0.5) * 0.3, z + (rng.next() - 0.5) * 0.3];
	// Not one on every tile, nor two alike, so a patch of it reads as one wet pool.
	if (rng.chance(0.6)) {
		const size = 0.6 + rng.next() * 0.45;
		const rings = [
			[0.44, quickRing],
			[0.34, TILE_COLORS.quicksand],
			[0.25, quickRing],
			[0.14, quickDeep]
		] as const;
		rings.forEach(([r, colour], k) => {
			props.add('disc', cx, top + 0.004 + k * 0.003, cz, colour, [r * size, 0.01, r * size * 0.9]);
		});
	}
	const bubbles = Math.floor(rng.next() * 3);
	for (let k = 0; k < bubbles; k++) {
		const a = rng.next() * Math.PI * 2;
		const r = 0.03 + rng.next() * 0.03;
		props.add('ball', cx + Math.cos(a) * 0.3, top + 0.02, cz + Math.sin(a) * 0.3, quickBubble, r);
	}
}

/** A prickly pear: flat green pads, one on the other, pale prickles on them and a pink flower on top. */
function cactus(props: Props, rng: Rng, x: number, z: number, top: number): void {
	const { cactus: green, cactusLight, prickle, flower } = DESERT_COLORS;
	const turn = (rng.next() - 0.5) * 0.7;
	const side = rng.chance(0.5) ? 1 : -1;
	const pad = (px: number, py: number, w: number, h: number, colour: number, lean: number) => {
		const [sx, sz] = [x + Math.cos(turn) * px, z - Math.sin(turn) * px];
		props.add('ball', sx, top + py, sz, colour, [w, h, 0.09], [0, turn, lean]);
		for (let k = 0; k < 4; k++) {
			const a = (k / 4) * Math.PI * 2 + 0.6;
			props.add(
				'slab',
				sx + Math.cos(turn) * Math.cos(a) * w * 0.5 + Math.sin(turn) * 0.085,
				top + py + Math.sin(a) * h * 0.5,
				sz - Math.sin(turn) * Math.cos(a) * w * 0.5 + Math.cos(turn) * 0.085,
				prickle,
				[0.022, 0.05, 0.05],
				[0, turn, 0.4]
			);
		}
	};
	pad(0, 0.28, 0.2, 0.3, green, 0);
	pad(side * 0.2, 0.55, 0.14, 0.2, cactusLight, -side * 0.6);
	pad(-side * 0.13, 0.66, 0.13, 0.19, green, side * 0.35);
	const [fx, fz] = [x - Math.cos(turn) * side * 0.2, z + Math.sin(turn) * side * 0.2];
	props.add('ball', fx, top + 0.86, fz, flower, [0.075, 0.06, 0.075]);
}

/** Something buried: loose sand heaped up, and the corner of a wooden box with a gold edge out of it. */
function buried(props: Props, rng: Rng, tile: Tile, x: number, z: number, top: number): void {
	const heap = BIOME_LOOK[tile.biome].tallgrass;
	props.add('ball', x, top, z, heap, [0.36, 0.13, 0.33], [0, rng.next(), 0]);
	props.add('ball', x + 0.22, top, z + 0.16, heap, [0.16, 0.07, 0.15]);
	const turn: [number, number, number] = [0.5, 0.5 + rng.next() * 0.5, 0.55];
	props.add('slab', x - 0.03, top + 0.14, z + 0.02, DESERT_COLORS.box, [0.26, 0.22, 0.24], turn);
	props.add('slab', x - 0.03, top + 0.14, z + 0.02, DESERT_COLORS.gold, [0.27, 0.05, 0.25], turn);
}

/** Where something was dug up: a shallow dark hole, the sand out of it heaped behind. */
function dugHole(props: Props, rng: Rng, tile: Tile, x: number, z: number, top: number): void {
	const heap = BIOME_LOOK[tile.biome].tallgrass;
	props.add('disc', x, top + 0.004, z, heap, [0.36, 0.012, 0.32], [0, rng.next(), 0]);
	props.add('disc', x, top + 0.012, z, DESERT_COLORS.dug, [0.26, 0.012, 0.22], [0, rng.next(), 0]);
	props.add('ball', x - 0.28, top, z - 0.24, heap, [0.17, 0.1, 0.15], [0, rng.next(), 0]);
	props.add('ball', x + 0.02, top, z - 0.34, heap, [0.15, 0.08, 0.12], [0, rng.next(), 0]);
}

/** Where a cactus was pulled up: a few crumbs of earth. */
function uprooted(props: Props, rng: Rng, tile: Tile, top: number, near: Near): void {
	for (let k = 0; k < 4; k++) {
		const [px, pz] = near(0.2);
		const s = 0.04 + rng.next() * 0.04;
		props.add('rock', px, top + s * 0.2, pz, BIOME_LOOK[tile.biome].tallgrass, s);
	}
}

/** Lava: glowing, with a brighter patch in it and crusts of black rock afloat. */
function lava(props: Props, rng: Rng, x: number, z: number, top: number, near: Near): void {
	props.add('lava', x, top, z, DESERT_COLORS.lava, [1, 0.04, 1]);
	// A brighter streak or two, all the way the lava creeps.
	const streaks = rng.chance(0.6) ? 1 + (rng.chance(0.3) ? 1 : 0) : 0;
	for (let k = 0; k < streaks; k++) {
		const [bx, bz] = near(0.3);
		props.add(
			'lava',
			bx,
			top + 0.006 + k * 0.002,
			bz,
			DESERT_COLORS.lavaBright,
			[0.3 + rng.next() * 0.45, 0.04, 0.05 + rng.next() * 0.05],
			[0, 0.5 + (rng.next() - 0.5) * 0.5, 0]
		);
	}
	const crusts = rng.chance(0.45) ? 1 + (rng.chance(0.3) ? 1 : 0) : 0;
	for (let k = 0; k < crusts; k++) {
		const [cx, cz] = near(0.36);
		const s = 0.1 + rng.next() * 0.14;
		props.add('disc', cx, top + 0.03, cz, pick(rng, DESERT_COLORS.basalt), [s * 1.3, 0.05, s]);
	}
}

/** A geyser's hole: dark, in rings of pale stone its water left. */
function vent(props: Props, rng: Rng, x: number, z: number, top: number): void {
	props.add('disc', x, top + 0.006, z, DESERT_COLORS.sinter, [0.47, 0.012, 0.47]);
	for (let k = 0; k < 9; k++) {
		const a = (k / 9) * Math.PI * 2;
		const r = 0.1 + rng.next() * 0.03;
		props.add(
			'ball',
			x + Math.cos(a) * 0.3,
			top + 0.05,
			z + Math.sin(a) * 0.3,
			k % 2 ? DESERT_COLORS.sinter : DESERT_COLORS.sinterDark,
			[r, r * 1.1, r]
		);
	}
	props.add('disc', x, top + 0.05, z, DESERT_COLORS.hole, [0.24, 0.02, 0.24]);
}

/** The bands of a wall of red rock, from the ground up: how high over it, how thick, and the colour. */
const BANDS = [
	[0.14, 0.1, 'bandDark'],
	[0.42, 0.14, 'bandPale'],
	[0.74, 0.08, 'bandDark'],
	[1.04, 0.16, 'bandPale'],
	[1.34, 0.07, 'bandDark']
] as const;

/**
 * A tile of a wall, a great rock or a volcano: the ground itself risen, banded
 * as red sandstone is, or dark and streaked with old lava. Nothing stands on
 * top, and the bands run on from tile to tile.
 */
function massif(
	props: Props,
	rng: Rng,
	tile: Tile,
	x: number,
	z: number,
	top: number,
	around: Around
): void {
	const high = tile.height * 0.25;
	const base = top - high;
	if (tile.biome === 'lava-field') {
		// Lava over the crater's rim, running down the sides the camera sees.
		let up = 1;
		while (up < 3 && around(0, -up)?.kind === 'rock') up++;
		const crater = around(0, -up);
		if (crater?.kind === 'lava' && crater.height > 1) {
			const fall = ((around(0, -1)?.height ?? tile.height) - tile.height) * 0.25;
			const wide = 0.42 - up * 0.09;
			props.add('lava', x, top, z - 0.04, DESERT_COLORS.lava, [wide, 0.04, 0.94]);
			if (fall > 0) {
				props.add('lava', x, top + fall / 2, z - 0.49, DESERT_COLORS.lava, [wide, fall, 0.04]);
			}
		} else if (rng.chance(0.5)) {
			const r = 0.12 + rng.next() * 0.1;
			props.add(
				'rock',
				x + (rng.next() - 0.5) * 0.5,
				top,
				z + (rng.next() - 0.5) * 0.5,
				pick(rng, DESERT_COLORS.basalt),
				[r, r * 0.5, r],
				[0, rng.next() * Math.PI, 0]
			);
		}
		return;
	}
	for (const [at, thick, colour] of BANDS) {
		if (at + thick / 2 > high - 0.06) break;
		props.add('slab', x, base + at, z, DESERT_COLORS[colour], [1.02, thick, 1.02]);
	}
	props.add('slab', x, top - 0.035, z, pick(rng, DESERT_COLORS.wallTop), [1.04, 0.08, 1.04]);
	// A flat stone or two on the top, and never more: what stands there could hide a kid behind it.
	if (!rng.chance(0.3)) return;
	const r = 0.1 + rng.next() * 0.12;
	props.add(
		'rock',
		x + (rng.next() - 0.5) * 0.6,
		top + 0.01,
		z + (rng.next() - 0.5) * 0.6,
		DESERT_COLORS.bandPale,
		[r, r * 0.3, r * 0.8],
		[0, rng.next() * Math.PI, 0]
	);
}

/** A lump of basalt on the lava field, a smaller one often beside it. */
function basalt(props: Props, rng: Rng, x: number, z: number, top: number, near: Near): void {
	const r = 0.3 + rng.next() * 0.14;
	props.add(
		'rock',
		x,
		top + r * 0.5,
		z,
		pick(rng, DESERT_COLORS.basalt),
		[r, r * 1.1, r],
		[0, rng.next() * Math.PI, 0]
	);
	if (!rng.chance(0.6)) return;
	const [bx, bz] = near(0.34);
	const s = 0.11 + rng.next() * 0.08;
	props.add('rock', bx, top + s * 0.4, bz, pick(rng, DESERT_COLORS.basalt), s, [
		rng.next(),
		rng.next(),
		0
	]);
}

/** A termite mound: a lumpy tower of red earth, smaller spires leaning on it. */
function termites(props: Props, rng: Rng, x: number, z: number, top: number): void {
	const { mound, moundLight } = DESERT_COLORS;
	const s = 0.95 + rng.next() * 0.25;
	const turn = rng.next() * Math.PI;
	props.add('canopy', x, top + 0.5 * s, z, mound, [0.62 * s, 0.92 * s, 0.56 * s], [0, turn, 0]);
	const from = rng.next() * Math.PI * 2;
	for (let k = 0; k < 3; k++) {
		const a = from + k * 2.1;
		const h = (0.42 + rng.next() * 0.24) * s;
		props.add(
			'canopy',
			x + Math.cos(a) * 0.17,
			top + h * 0.5,
			z + Math.sin(a) * 0.17,
			k === 1 ? moundLight : mound,
			[0.34 * s, h, 0.34 * s],
			[0, a, 0]
		);
	}
}

/** A date palm: a slender leaning trunk, a crown of drooping fronds and dates under it. */
function palm(props: Props, rng: Rng, x: number, z: number, top: number): void {
	const h = 1.05 + rng.next() * 0.35;
	const lean = (rng.next() - 0.5) * 0.24;
	const [hx, hy] = [x - Math.sin(lean) * h, top + Math.cos(lean) * h];
	props.add(
		'trunk',
		(x + hx) / 2,
		top + h / 2,
		z,
		DESERT_COLORS.palmTrunk,
		[0.62, h * 2, 0.62],
		[0, 0, lean]
	);
	const from = rng.next() * Math.PI * 2;
	const fronds = 8;
	for (let k = 0; k < fronds; k++) {
		const a = from + (k / fronds) * Math.PI * 2;
		const green = pick(rng, DESERT_COLORS.palm);
		// Each in two parts: out from the top, then hanging.
		props.add(
			'ball',
			hx + Math.cos(a) * 0.2,
			hy + 0.05,
			z + Math.sin(a) * 0.2,
			green,
			[0.46, 0.05, 0.17],
			[0, -a, -0.12]
		);
		props.add(
			'ball',
			hx + Math.cos(a) * 0.5,
			hy - 0.1,
			z + Math.sin(a) * 0.5,
			green,
			[0.34, 0.04, 0.13],
			[0, -a, -0.85]
		);
	}
	for (let k = 0; k < 3; k++) {
		const a = from + k * 2.1 + 0.4;
		props.add(
			'ball',
			hx + Math.cos(a) * 0.1,
			hy - 0.1,
			z + Math.sin(a) * 0.1,
			DESERT_COLORS.dates,
			[0.06, 0.09, 0.06]
		);
	}
}

/** An acacia: a forked trunk under a wide flat crown. */
function acacia(props: Props, rng: Rng, x: number, z: number, top: number): void {
	const h = 0.72 + rng.next() * 0.2;
	const turn = rng.next() * Math.PI;
	for (const side of [-1, 1]) {
		props.add(
			'trunk',
			x + Math.cos(turn) * side * 0.1,
			top + h / 2,
			z - Math.sin(turn) * side * 0.1,
			DESERT_COLORS.acaciaTrunk,
			[0.5, h * 2, 0.5],
			[0, turn, -side * 0.3]
		);
	}
	const green = pick(rng, DESERT_COLORS.acacia);
	props.add('ball', x, top + h, z, green, [0.56, 0.13, 0.5], [0, turn, 0]);
	props.add(
		'ball',
		x + (rng.next() - 0.5) * 0.3,
		top + h + 0.13,
		z,
		green,
		[0.36, 0.11, 0.32],
		[0, turn + 0.6, 0]
	);
}
