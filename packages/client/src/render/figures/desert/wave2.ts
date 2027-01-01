import * as THREE from 'three';
import { onHead } from '../../animal-hats';
import { COLORS } from '../../palette';
import {
	ball,
	both,
	box,
	type Builder,
	catBody,
	catHead,
	centred,
	cone,
	curledTail,
	curvedTube,
	ears,
	eyes,
	hoofed,
	hopper,
	legs,
	lizard,
	part,
	rot,
	runningBird,
	spines,
	stretched,
	tube,
	winding,
	wings
} from '../parts';
import { WAVE_2_DETAILS as MORE } from './wave2-colors';

/** One half of a ball, the left (-1) or the right (1), for an animal of two colours. */
function halfBall(
	side: -1 | 1,
	r: number,
	hex: number,
	y: number,
	z: number,
	sx: number,
	sy: number,
	sz: number
): THREE.Mesh {
	const geo = new THREE.SphereGeometry(r, 5, 6, side < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
	geo.scale(sx, sy, sz);
	return part(geo, hex, 0, y, z);
}

/** The figures of the Desert's species, wave 2, by id: its middle-sized ones, tiers 2 and 3. */
export const WAVE_2_BUILDERS: Readonly<Record<string, Builder>> = {
	// A wide flat head with ears out to the sides, and paws like slippers.
	'sand-cat': ({ fur, accent }) => [
		...catBody(0.62, fur, MORE['sand-cat'].belly, 0.3),
		...catHead(0.14, fur, MORE['sand-cat'].belly, 0.38, 0.27, 1.3),
		...ears(0.08, 0.15, fur, MORE['sand-cat'].ear, 0.17, 0.45, 0.25, 1),
		...both((side) => [
			box(0.07, 0.016, 0.016, accent, side * 0.14, 0.36, 0.375),
			box(0.075, 0.02, 0.068, accent, side * 0.068, 0.12, 0.15),
			box(0.075, 0.02, 0.068, accent, side * 0.068, 0.12, -0.186)
		]),
		...winding(
			[
				[0, 0.22, -0.24],
				[0, 0.16, -0.38],
				[0, 0.24, -0.5]
			],
			0.032,
			fur,
			{ taper: 0 }
		),
		ball(0.036, accent, 0, 0.27, -0.49, 1, 1, 1.3)
	],
	// A ball of long cream spikes with a thin straw of a nose.
	echidna: ({ fur, accent }) => {
		const coat = new THREE.Group();
		coat.add(...spines(accent, 0.115, 0, 0));
		coat.scale.setScalar(1.75);
		coat.position.set(0, 0.2, -0.06);
		return [
			ball(0.2, fur, 0, 0.19, -0.06, 1, 0.85, 1.15),
			coat,
			onHead(ball(0.095, fur, 0, 0.17, 0.17, 1, 0.95, 1.1)),
			rot(tube(0.018, 0.2, MORE.echidna.face, 0, 0.14, 0.33), Math.PI / 2 + 0.15, 0, 0),
			...eyes(0.017, 0.058, 0.2, 0.235),
			...both((side) => [
				box(0.08, 0.1, 0.09, fur, side * 0.12, 0.05, 0.09),
				box(0.08, 0.1, 0.09, fur, side * 0.12, 0.05, -0.17),
				...([-0.025, 0.025] as const).map((dx) =>
					box(0.018, 0.02, 0.08, accent, side * 0.12 + dx, 0.01, 0.16)
				)
			])
		];
	},
	// A barrel on stumpy legs, a wide furry nose, and a broad flat behind.
	wombat: ({ fur, accent }) => [
		ball(0.2, fur, 0, 0.27, -0.06, 1, 0.95, 1.4),
		ball(0.19, fur, 0, 0.27, -0.24, 1.02, 0.92, 0.6),
		...legs(0.1, 0.14, fur, 0.1, 0.17),
		onHead(ball(0.15, fur, 0, 0.34, 0.24, 1.1, 0.9, 1)),
		ball(0.085, accent, 0, 0.29, 0.36, 1.25, 0.85, 0.7),
		ball(0.045, COLORS.dark, 0, 0.335, 0.415, 1.3, 0.7, 0.6),
		...eyes(0.022, 0.09, 0.385, 0.345),
		...ears(0.045, 0.12, fur, MORE.wombat.muzzle, 0.11, 0.49, 0.2, 0.3)
	],
	// A black beard of spikes puffed out under an open mouth.
	'bearded-dragon': ({ fur, accent }) => [
		...lizard(
			0.78,
			fur,
			MORE['bearded-dragon'].belly,
			[
				[0, 0.08, -0.18],
				[0, 0.01, -0.34],
				[0, 0, -0.5],
				[0, 0, -0.66]
			],
			{ wide: 1.25, thick: 0.065 }
		),
		rot(ball(0.1, fur, 0, 0.19, 0.24, 1.1, 1, 1), 0, 0, 0),
		onHead(rot(ball(0.1, fur, 0, 0.32, 0.32, 1.15, 0.6, 1.2), -0.25, 0, 0)),
		ball(0.07, MORE['bearded-dragon'].mouth, 0, 0.275, 0.36, 1.1, 0.5, 1),
		ball(0.11, accent, 0, 0.2, 0.3, 1.15, 0.85, 0.7),
		...([-1.5, -1, -0.5, 0, 0.5, 1, 1.5] as const).map((a) =>
			rot(
				cone(0.03, 0.11, accent, Math.sin(a) * 0.15, 0.2 - Math.cos(a) * 0.08, 0.32),
				0.35,
				0,
				Math.PI + a
			)
		),
		...eyes(0.02, 0.095, 0.345, 0.37),
		...both((side) =>
			([0.1, 0, -0.1, -0.2] as const).map((z) =>
				rot(cone(0.02, 0.07, MORE['bearded-dragon'].belly, side * 0.16, 0.14, z), 0, 0, -side * 1.3)
			)
		)
	],
	// Two horns over its eyes, and its body thrown sideways across the sand.
	'horned-viper': ({ fur, accent }) => {
		const way = [
			[0.2, 0, 0.02],
			[0.1, 0.03, 0.12],
			[-0.12, 0, 0.06],
			[-0.2, 0, -0.06],
			[0, 0.02, -0.1],
			[0.2, 0, -0.14],
			[0.16, 0, -0.26],
			[-0.06, 0, -0.28],
			[-0.22, 0, -0.24]
		] as const;
		return centred([
			...winding(way, 0.052, [fur, accent, fur], { taper: 0.5, bands: 24 }),
			...winding(
				[
					[0.2, 0.01, 0.02],
					[0.22, 0.06, 0.13],
					[0.12, 0.17, 0.2],
					[0.02, 0.2, 0.27]
				],
				0.046,
				fur,
				{ taper: 0 }
			),
			onHead(ball(0.07, fur, 0, 0.255, 0.31, 1.15, 0.7, 1.35)),
			ball(0.05, MORE['horned-viper'].belly, 0, 0.232, 0.335, 1.15, 0.6, 1.3),
			...both((side) => [
				rot(cone(0.022, 0.11, accent, side * 0.05, 0.34, 0.31), 0.1, 0, -side * 0.25),
				ball(0.017, COLORS.dark, side * 0.062, 0.27, 0.35)
			])
		]);
	},
	// A thick coil in broad stripes all the way round, like a scarf, and a golden head.
	'woma-python': ({ fur, accent }) => {
		const coil = Array.from({ length: 13 }, (_, i) => {
			const a = (i / 12) * Math.PI * 3.6;
			const r = 0.13 + 0.035 * Math.min(1, i / 8);
			// The top turn lies on the one under it.
			return [Math.sin(a) * r, i < 6 ? 0.1 * (1 - i / 6) : 0, Math.cos(a) * r - 0.03] as const;
		});
		return centred([
			...winding(coil, 0.062, [fur, accent], { taper: 0.25, bands: 22 }),
			...winding(
				[
					[0, 0.1, 0.1],
					[0.03, 0.17, 0.17],
					[0, 0.26, 0.16],
					[0, 0.31, 0.21]
				],
				0.05,
				[MORE['woma-python'].head, accent, fur, MORE['woma-python'].head],
				{ taper: 0, bands: 4 }
			),
			onHead(ball(0.068, MORE['woma-python'].head, 0, 0.365, 0.25, 1, 0.75, 1.5)),
			...eyes(0.016, 0.05, 0.385, 0.29)
		]);
	},
	// Round and short-legged, a white and brown collar, and two long threads in its tail.
	sandgrouse: ({ fur, accent }) => [
		ball(0.14, fur, 0, 0.21, -0.03, 1, 0.95, 1.3),
		ball(0.11, accent, 0, 0.2, 0.06, 1.05, 0.85, 1),
		rot(ball(0.1, COLORS.white, 0, 0.285, 0.08, 1.12, 0.35, 1.05), 0.5, 0, 0),
		rot(ball(0.1, MORE.sandgrouse.collar, 0, 0.262, 0.088, 1.14, 0.33, 1.07), 0.5, 0, 0),
		onHead(ball(0.082, MORE.sandgrouse.face, 0, 0.37, 0.09)),
		rot(cone(0.022, 0.06, MORE.sandgrouse.collar, 0, 0.36, 0.185), Math.PI / 2, 0, 0),
		...eyes(0.015, 0.05, 0.385, 0.15),
		...both((side) => [
			box(0.05, 0.1, 0.06, COLORS.white, side * 0.055, 0.06, 0.01),
			box(0.05, 0.02, 0.08, accent, side * 0.055, 0.01, 0.03),
			rot(box(0.012, 0.012, 0.28, accent, side * 0.03, 0.245, -0.32), 0.12, side * 0.16, 0)
		]),
		rot(box(0.1, 0.025, 0.16, fur, 0, 0.215, -0.23), 0.1, 0, 0),
		...wings(0.12, 0.27, (side) => [
			ball(0.09, fur, side * 0.135, 0.22, -0.05, 0.35, 0.8, 1.6),
			ball(0.05, COLORS.white, side * 0.145, 0.19, -0.03, 0.35, 0.5, 1.2),
			ball(0.045, MORE.sandgrouse.collar, side * 0.135, 0.22, -0.18, 0.35, 0.6, 1.3)
		])
	],
	// Grey with a pale stripe on its cheek, and a thick tail held up like a bottle brush.
	'rock-wallaby': ({ fur, accent }) => [
		...hopper(0.5, fur, accent, MORE['rock-wallaby'].flank),
		onHead(ball(0.085, fur, 0, 0.54, 0.1, 0.95, 0.95, 1.15)),
		ball(0.055, MORE['rock-wallaby'].flank, 0, 0.515, 0.185, 0.85, 0.75, 1),
		...eyes(0.018, 0.055, 0.56, 0.165),
		...both((side) => [
			box(0.012, 0.03, 0.1, accent, side * 0.074, 0.52, 0.14),
			ball(0.05, MORE['rock-wallaby'].flank, side * 0.1, 0.27, 0, 0.5, 1.5, 0.9)
		]),
		...ears(0.04, 0.14, fur, accent, 0.06, 0.66, 0.08, 0.3),
		...winding(
			[
				[0, 0.15, -0.12],
				[0, 0.14, -0.27],
				[0, 0.28, -0.35],
				[0, 0.42, -0.34]
			],
			0.04,
			fur,
			{ taper: 0 }
		),
		ball(0.07, MORE['rock-wallaby'].flank, 0, 0.51, -0.35, 1, 2, 1)
	],
	// A tail of fat beads curled right over its back, two claws held wide, and a green glow.
	'fat-tailed-scorpion': ({ fur, accent }) => [
		ball(0.11, fur, 0, 0.13, 0.04, 1.15, 0.6, 1.4),
		...([-0.04, 0.04, 0.12] as const).map((z) =>
			ball(0.08, accent, 0, 0.165, z - 0.02, 1.15, 0.5, 0.28)
		),
		onHead(ball(0.075, fur, 0, 0.145, 0.19, 1.2, 0.65, 0.8)),
		...eyes(0.02, 0.035, 0.19, 0.225),
		...(
			[
				[0.16, -0.15, 0.06],
				[0.25, -0.23, 0.068],
				[0.36, -0.24, 0.07],
				[0.45, -0.17, 0.068],
				[0.49, -0.06, 0.06]
			] as const
		).map(([y, z, r], i) =>
			ball(r, i % 2 ? MORE['fat-tailed-scorpion'].joint : fur, 0, y, z, 1.05, 1, 1)
		),
		ball(0.05, accent, 0, 0.47, 0.03),
		rot(cone(0.026, 0.11, accent, 0, 0.42, 0.08), Math.PI - 0.5, 0, 0),
		...both((side) => [
			rot(box(0.045, 0.045, 0.16, fur, side * 0.17, 0.12, 0.21), 0, side * 0.75, 0),
			rot(box(0.045, 0.045, 0.12, fur, side * 0.235, 0.14, 0.3), -0.2, 0, 0),
			ball(0.06, fur, side * 0.235, 0.16, 0.39, 1, 0.8, 1.2),
			rot(cone(0.03, 0.14, accent, side * 0.27, 0.165, 0.48), Math.PI / 2, 0, side * 0.2),
			rot(cone(0.024, 0.12, accent, side * 0.205, 0.165, 0.48), Math.PI / 2, 0, -side * 0.25),
			...([0.12, 0.04, -0.04, -0.12] as const).flatMap((z, i) => [
				rot(
					box(0.12, 0.024, 0.026, fur, side * 0.165, 0.14, z + (1.5 - i) * 0.012),
					0,
					0,
					side * 0.3
				),
				rot(box(0.022, 0.15, 0.024, accent, side * 0.235, 0.075, z), 0, 0, 0)
			])
		])
	],
	// Two colours at once, split down its middle: dark on the cold side, pale on the sunny one.
	'namaqua-chameleon': ({ fur, accent }) => {
		const { dark } = MORE['namaqua-chameleon'];
		const hue = (side: -1 | 1) => (side < 0 ? dark : fur);
		const tail = curledTail(0.075, 0.022, fur, 0, 0.19, -0.25);
		return [
			...both((side) => [
				halfBall(side, 0.15, hue(side), 0.27, -0.02, 0.62, 1, 1.35),
				halfBall(side, 0.115, hue(side), 0.33, 0.22, 0.85, 0.85, 1.25),
				ball(0.05, hue(side), side * 0.085, 0.36, 0.27),
				ball(0.032, accent, side * 0.115, 0.365, 0.285),
				ball(0.016, COLORS.dark, side * 0.137, 0.367, 0.3),
				...([0.1, -0.14] as const).flatMap((z) => [
					rot(box(0.11, 0.032, 0.035, hue(side), side * 0.11, 0.2, z), 0, 0, side * 0.3),
					box(0.032, 0.19, 0.035, hue(side), side * 0.155, 0.095, z),
					box(0.05, 0.03, 0.08, accent, side * 0.155, 0.015, z + 0.01)
				])
			]),
			...([0.12, 0.05, -0.02, -0.09, -0.16] as const).map((z, i) =>
				ball(0.022, accent, 0, 0.415 - Math.abs(i - 2) * 0.012, z)
			),
			onHead(rot(cone(0.06, 0.13, fur, 0, 0.44, 0.15), -0.7, 0, 0)),
			box(0.09, 0.012, 0.16, accent, 0, 0.292, 0.31),
			tail
		];
	},
	// A flat green cushion that is nearly all mouth, with a yellow chin.
	'african-bullfrog': ({ fur, accent }) => {
		const { mouth, wart } = MORE['african-bullfrog'];
		return [
			ball(0.24, fur, 0, 0.19, -0.07, 1.15, 0.72, 1),
			ball(0.22, fur, 0, 0.23, 0.06, 1.25, 0.6, 1),
			// The crown between its eyes wears a hat: one as wide as its head would hide all of it.
			onHead(ball(0.1, fur, 0, 0.29, 0.06, 1, 0.75, 1)),
			ball(0.215, accent, 0, 0.16, 0.075, 1.22, 0.6, 1),
			box(0.44, 0.022, 0.06, mouth, 0, 0.212, 0.235),
			...both((side) => [
				ball(0.055, fur, side * 0.13, 0.335, 0.12),
				ball(0.042, COLORS.white, side * 0.14, 0.35, 0.15),
				ball(0.025, COLORS.dark, side * 0.145, 0.353, 0.182),
				ball(0.11, fur, side * 0.26, 0.11, -0.12, 0.75, 0.9, 1.3),
				box(0.13, 0.03, 0.16, fur, side * 0.27, 0.015, 0),
				box(0.07, 0.12, 0.07, fur, side * 0.2, 0.06, 0.2),
				box(0.11, 0.025, 0.09, fur, side * 0.21, 0.0125, 0.24),
				...([-0.02, -0.12, -0.2] as const).map((z) =>
					ball(0.022, wart, side * 0.1, 0.345 + z * 0.28, z, 1, 0.7, 1.8)
				)
			])
		];
	},
	// A slim gazelle with ringed horns bent like a lyre, and a dark stripe along its white side.
	'dorcas-gazelle': ({ fur, accent }) => [
		...hoofed(0.2, 0.22, 0.46, 0.32, fur, accent, fur),
		...both((side) => [
			box(0.014, 0.035, 0.3, MORE['dorcas-gazelle'].stripe, side * 0.098, 0.4, 0),
			part(
				curvedTube(
					[
						[0, 0],
						[-0.05, 0.1],
						[-0.11, 0.18],
						[-0.07, 0.29]
					],
					0.022,
					side * 0.5
				),
				MORE['dorcas-gazelle'].horn,
				side * 0.035,
				0.74,
				0.24
			),
			rot(stretched(ball(0.032, fur, side * 0.1, 0.735, 0.2), 0.5, 1.7, 0.7), 0, 0, -side * 0.9),
			box(0.01, 0.018, 0.11, MORE['dorcas-gazelle'].stripe, side * 0.05, 0.69, 0.33)
		]),
		rot(ball(0.06, fur, 0, 0.57, 0.22, 0.85, 2.3, 0.95), 0.35, 0, 0),
		onHead(ball(0.07, fur, 0, 0.71, 0.28, 0.9, 0.9, 1.3)),
		ball(0.042, accent, 0, 0.685, 0.37, 0.9, 0.85, 1.1),
		ball(0.018, COLORS.dark, 0, 0.695, 0.415),
		...eyes(0.02, 0.055, 0.735, 0.31),
		rot(ball(0.03, accent, 0, 0.45, -0.24, 0.8, 1.6, 0.7), 0.3, 0, 0)
	],

	// Its bigger ones, tier 3. A shaggy haystack of feathers on long legs, with a blue neck.
	emu: ({ fur, accent }) => [
		...runningBird(0.72, 0.21, fur, MORE.emu.skin),
		rot(ball(0.19, MORE.emu.tuft, 0, 0.5, -0.2, 0.95, 1.05, 0.9), 0.3, 0, 0),
		...both((side) => [
			rot(cone(0.08, 0.3, fur, side * 0.13, 0.42, -0.2), Math.PI - 0.35, 0, 0),
			rot(cone(0.08, 0.28, fur, side * 0.14, 0.44, -0.02), Math.PI, 0, side * 0.1)
		]),
		part(
			curvedTube(
				[
					[0, 0.6],
					[0.1, 0.72],
					[0.1, 0.86],
					[0.13, 0.97]
				],
				0.065,
				0,
				0.04
			),
			accent,
			0,
			0,
			0.1
		),
		onHead(ball(0.07, accent, 0, 1, 0.25, 0.95, 0.95, 1.15)),
		rot(cone(0.032, 0.12, COLORS.dark, 0, 0.99, 0.37), Math.PI / 2, 0, 0),
		...eyes(0.019, 0.052, 1.02, 0.295),
		...([-0.35, 0, 0.35] as const).map((a) =>
			rot(cone(0.012, 0.1, MORE.emu.tuft, a * 0.08, 1.085, 0.22), -0.35, 0, -a)
		)
	],
	// Hot pink on one thin leg, the other tucked up, its neck a great S.
	flamingo: ({ fur, accent }) => [
		tube(0.014, 0.46, MORE.flamingo.deep, 0, 0.23, 0),
		box(0.1, 0.014, 0.1, MORE.flamingo.deep, 0, 0.007, 0.025),
		rot(box(0.02, 0.17, 0.02, MORE.flamingo.deep, 0.05, 0.4, 0.07), -0.9, 0, 0),
		rot(box(0.02, 0.16, 0.02, MORE.flamingo.deep, 0.05, 0.36, 0.07), 0.9, 0, 0),
		ball(0.14, fur, 0, 0.55, -0.05, 1, 0.9, 1.45),
		rot(cone(0.07, 0.18, MORE.flamingo.deep, 0, 0.53, -0.3), -Math.PI / 2 - 0.35, 0, 0),
		part(
			curvedTube(
				[
					[0, 0.56],
					[0.11, 0.64],
					[0.07, 0.78],
					[0.01, 0.9],
					[0.07, 1.02],
					[0.14, 0.99]
				],
				0.046,
				0,
				0.034
			),
			fur,
			0,
			0,
			0.1
		),
		onHead(ball(0.065, fur, 0, 0.985, 0.26, 0.95, 0.95, 1.1)),
		ball(0.032, MORE.flamingo.bill, 0, 0.96, 0.33, 0.9, 0.9, 1.2),
		rot(cone(0.032, 0.11, accent, 0, 0.9, 0.36), Math.PI - 0.15, 0, 0),
		...eyes(0.014, 0.05, 1, 0.295),
		...wings(0.12, 0.6, (side) => [
			ball(0.1, MORE.flamingo.deep, side * 0.125, 0.56, -0.09, 0.35, 0.8, 1.7),
			ball(0.05, accent, side * 0.13, 0.53, -0.24, 0.35, 0.6, 1.3)
		])
	],
	// A white bird behind a beak as long as itself, with a great pink bag under it.
	pelican: ({ fur, accent }) => [
		ball(0.18, fur, 0, 0.3, -0.1, 1, 0.9, 1.45),
		rot(box(0.16, 0.03, 0.15, MORE.pelican.wing, 0, 0.31, -0.38), 0.15, 0, 0),
		...both((side) => [
			tube(0.022, 0.14, MORE.pelican.bill, side * 0.07, 0.07, -0.05),
			box(0.1, 0.02, 0.13, MORE.pelican.bill, side * 0.07, 0.01, -0.01)
		]),
		part(
			curvedTube(
				[
					[0, 0.36],
					[0.09, 0.44],
					[0.04, 0.56],
					[0.07, 0.68]
				],
				0.065,
				0,
				0.052
			),
			fur,
			0,
			0,
			0.02
		),
		onHead(ball(0.088, fur, 0, 0.71, 0.12, 0.95, 0.9, 1.1)),
		...eyes(0.019, 0.07, 0.73, 0.165),
		rot(box(0.075, 0.026, 0.46, MORE.pelican.bill, 0, 0.645, 0.4), 0.14, 0, 0),
		rot(ball(0.1, accent, 0, 0.585, 0.35, 0.5, 0.85, 1.9), 0.14, 0, 0),
		rot(cone(0.02, 0.06, COLORS.dark, 0, 0.6, 0.625), Math.PI * 0.85, 0, 0),
		...wings(0.15, 0.38, (side) => [
			ball(0.12, fur, side * 0.17, 0.32, -0.12, 0.35, 0.8, 1.6),
			ball(0.09, MORE.pelican.wing, side * 0.175, 0.29, -0.24, 0.35, 0.7, 1.7)
		])
	],
	// Ginger, white socks and a white tail tip, its head thrown back to howl.
	dingo: ({ fur, accent }) => [
		ball(0.15, fur, 0, 0.44, -0.04, 0.9, 0.9, 1.8),
		ball(0.12, accent, 0, 0.42, 0.14, 0.95, 0.95, 1),
		...both((side) =>
			([0.17, -0.22] as const).flatMap((z) => [
				box(0.065, 0.32, 0.075, fur, side * 0.08, 0.22, z),
				box(0.072, 0.13, 0.085, accent, side * 0.08, 0.065, z + 0.005)
			])
		),
		rot(ball(0.09, fur, 0, 0.58, 0.2, 0.95, 1.6, 1), 0.3, 0, 0),
		onHead(ball(0.11, fur, 0, 0.72, 0.25, 0.95, 0.95, 1)),
		rot(box(0.085, 0.07, 0.17, fur, 0, 0.8, 0.35), -0.8, 0, 0),
		rot(box(0.07, 0.035, 0.14, accent, 0, 0.74, 0.37), -0.35, 0, 0),
		ball(0.026, COLORS.dark, 0, 0.875, 0.41),
		...eyes(0.02, 0.07, 0.775, 0.31),
		...ears(0.055, 0.15, fur, MORE.dingo.inner, 0.085, 0.83, 0.18, 0.35),
		...winding(
			[
				[0, 0.42, -0.26],
				[0, 0.42, -0.4],
				[0, 0.56, -0.5]
			],
			0.05,
			fur,
			{ taper: 0 }
		),
		ball(0.058, accent, 0, 0.65, -0.52, 1, 1.5, 1)
	],
	// A plain sandy cat whose ears end in long black tufts, like antennas.
	caracal: ({ fur, accent }) => [
		...catBody(0.88, fur, MORE.caracal.belly, 0.44, 0.85),
		...catHead(0.135, fur, MORE.caracal.belly, 0.72, 0.36),
		...both((side) => [
			rot(cone(0.062, 0.18, fur, side * 0.09, 0.88, 0.33), 0, 0, -side * 0.22),
			rot(cone(0.05, 0.13, accent, side * 0.097, 0.91, 0.322), 0, 0, -side * 0.22),
			rot(cone(0.02, 0.2, accent, side * 0.135, 1.05, 0.33), 0, 0, -side * 0.35),
			box(0.014, 0.07, 0.014, accent, side * 0.04, 0.74, 0.487)
		]),
		...winding(
			[
				[0, 0.46, -0.38],
				[0, 0.36, -0.5],
				[0, 0.3, -0.64]
			],
			0.035,
			fur,
			{ taper: 0.2 }
		)
	],
	// Snow white above, black below, and not afraid of anybody.
	'honey-badger': ({ fur, accent }) => [
		ball(0.19, fur, 0, 0.26, -0.06, 1, 0.85, 1.75),
		ball(0.185, accent, 0, 0.315, -0.07, 1, 0.72, 1.72),
		...legs(0.095, 0.18, fur, 0.11, 0.19),
		...both((side) =>
			([-0.03, 0, 0.03] as const).map((dx) =>
				box(0.016, 0.02, 0.07, accent, side * 0.11 + dx, 0.01, 0.26)
			)
		),
		onHead(ball(0.13, fur, 0, 0.34, 0.3, 1, 0.9, 1.15)),
		ball(0.128, accent, 0, 0.38, 0.275, 0.98, 0.78, 1.1),
		ball(0.07, fur, 0, 0.32, 0.42, 1, 0.8, 1),
		ball(0.05, MORE['honey-badger'].mouth, 0, 0.275, 0.43, 1, 0.5, 1),
		...both((side) => [
			cone(0.012, 0.035, COLORS.white, side * 0.028, 0.293, 0.475),
			ball(0.02, COLORS.white, side * 0.075, 0.345, 0.4),
			ball(0.013, COLORS.dark, side * 0.08, 0.347, 0.413)
		]),
		ball(0.024, COLORS.dark, 0, 0.345, 0.49),
		...winding(
			[
				[0, 0.24, -0.34],
				[0, 0.28, -0.45],
				[0, 0.38, -0.52]
			],
			0.045,
			fur,
			{ taper: 0.3 }
		)
	],
	// A rabbit's ears, a pig's snout and a kangaroo's tail, all on one arched back.
	aardvark: ({ fur, accent }) => [
		ball(0.2, fur, 0, 0.42, -0.08, 0.95, 1, 1.5),
		ball(0.17, MORE.aardvark.belly, 0, 0.36, -0.06, 0.95, 0.9, 1.4),
		...both((side) => [
			box(0.085, 0.26, 0.09, MORE.aardvark.belly, side * 0.1, 0.13, 0.12),
			box(0.1, 0.28, 0.13, MORE.aardvark.belly, side * 0.11, 0.14, -0.24),
			...([-0.025, 0.025] as const).map((dx) =>
				box(0.03, 0.03, 0.08, accent, side * 0.1 + dx, 0.015, 0.19)
			)
		]),
		rot(ball(0.11, fur, 0, 0.47, 0.22, 0.9, 0.95, 1.5), 0.15, 0, 0),
		onHead(ball(0.095, fur, 0, 0.47, 0.37, 0.95, 0.95, 1.2)),
		rot(tube(0.05, 0.28, fur, 0, 0.385, 0.54), Math.PI / 2 + 0.45, 0, 0),
		rot(
			part(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 8), accent, 0, 0.325, 0.67),
			Math.PI / 2 + 0.45,
			0,
			0
		),
		...both((side) => [ball(0.014, COLORS.dark, side * 0.024, 0.32, 0.692)]),
		...eyes(0.02, 0.07, 0.495, 0.445),
		...ears(0.06, 0.3, fur, accent, 0.085, 0.68, 0.3, 0.3),
		...winding(
			[
				[0, 0.3, -0.3],
				[0, 0.12, -0.48],
				[0, 0.02, -0.7]
			],
			0.085,
			fur,
			{ taper: 1 }
		)
	],
	// A silver cape as wide as it is tall, round a bright pink face.
	'hamadryas-baboon': ({ fur, accent }) => {
		const { body, hand } = MORE['hamadryas-baboon'];
		return [
			ball(0.17, body, 0, 0.26, -0.14, 1, 1.1, 1.1),
			ball(0.25, fur, 0, 0.48, 0, 1.05, 1.1, 0.95),
			...both((side) => [
				ball(0.13, fur, side * 0.2, 0.42, 0.02, 0.8, 1.5, 1),
				ball(0.14, fur, side * 0.15, 0.68, 0.1, 0.85, 1.25, 0.9),
				box(0.075, 0.3, 0.08, body, side * 0.15, 0.17, 0.17),
				box(0.09, 0.04, 0.13, hand, side * 0.15, 0.02, 0.2),
				ball(0.12, body, side * 0.17, 0.15, -0.1, 0.7, 1, 1.3),
				box(0.09, 0.04, 0.2, hand, side * 0.17, 0.02, 0.02),
				ball(0.065, accent, side * 0.065, 0.16, -0.32, 1, 1.1, 0.5)
			]),
			onHead(ball(0.13, fur, 0, 0.76, 0.13, 1, 0.9, 0.95)),
			ball(0.085, accent, 0, 0.725, 0.215, 1, 1.05, 0.75),
			box(0.095, 0.08, 0.16, accent, 0, 0.685, 0.31),
			...both((side) => [ball(0.012, COLORS.dark, side * 0.022, 0.71, 0.392)]),
			box(0.07, 0.014, 0.014, hand, 0, 0.66, 0.388),
			box(0.15, 0.025, 0.04, hand, 0, 0.785, 0.265),
			...eyes(0.019, 0.042, 0.755, 0.28),
			...winding(
				[
					[0, 0.26, -0.3],
					[0, 0.3, -0.42],
					[0, 0.12, -0.52],
					[0, 0.04, -0.6]
				],
				0.024,
				body,
				{ taper: 0 }
			),
			ball(0.04, fur, 0, 0.06, -0.6)
		];
	},
	// A long olive-gold snake, raised in an S, with a head like black glass.
	'inland-taipan': ({ fur, accent }) =>
		centred([
			...winding(
				[
					[0, 0, 0.1],
					[0.24, 0, 0.1],
					[0.33, 0, -0.06],
					[0.12, 0, -0.14],
					[-0.16, 0, -0.1],
					[-0.33, 0, -0.18],
					[-0.22, 0, -0.34],
					[0.06, 0, -0.34],
					[0.26, 0, -0.38]
				],
				0.062,
				fur,
				{ taper: 0.5 }
			),
			...winding(
				[
					[0.06, 0.01, 0.1],
					[-0.1, 0.03, 0.14],
					[-0.13, 0.17, 0.12],
					[-0.01, 0.31, 0.06],
					[0, 0.43, 0.12],
					[0, 0.47, 0.22]
				],
				0.056,
				[fur, fur, fur, accent],
				{ taper: 0, bands: 4 }
			),
			ball(0.045, MORE['inland-taipan'].belly, 0, 0.44, 0.17, 0.8, 1.2, 0.8),
			onHead(ball(0.08, accent, 0, 0.53, 0.27, 1, 0.7, 1.55)),
			...both((side) => [
				ball(0.02, 0xffb02e, side * 0.064, 0.55, 0.325),
				ball(0.01, COLORS.dark, side * 0.078, 0.55, 0.335)
			]),
			box(0.01, 0.006, 0.09, 0xe8485a, 0, 0.5, 0.42)
		]),
	// A high dome of ringed brown squares on four legs like a little elephant's.
	'spurred-tortoise': ({ fur, accent }) => {
		const { skin, rim } = MORE['spurred-tortoise'];
		const shield = (x: number, y: number, z: number, rx: number, rz: number, s = 1) => {
			const plate = new THREE.Group();
			plate.add(
				part(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.05, 6), accent, 0, 0, 0),
				part(new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 0.05, 6), fur, 0, 0.018, 0)
			);
			plate.position.set(x, y, z);
			plate.rotation.set(rx, 0, rz);
			return plate;
		};
		const dome = part(
			new THREE.SphereGeometry(0.34, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
			fur,
			0,
			0.17,
			-0.03
		);
		dome.scale.set(0.92, 1, 1.15);
		const edge = part(new THREE.CylinderGeometry(0.34, 0.33, 0.06, 10), rim, 0, 0.17, -0.03);
		edge.scale.set(0.97, 1, 1.18);
		return [
			dome,
			edge,
			shield(0, 0.5, -0.03, 0, 0, 1.15),
			shield(0, 0.43, 0.2, 0.65, 0),
			shield(0, 0.43, -0.26, -0.65, 0),
			...both((side) => [
				shield(side * 0.19, 0.42, 0.06, 0.15, -side * 0.7),
				shield(side * 0.19, 0.42, -0.14, -0.2, -side * 0.7),
				box(0.14, 0.2, 0.15, skin, side * 0.21, 0.1, 0.2),
				box(0.13, 0.18, 0.14, skin, side * 0.2, 0.09, -0.26),
				...([-0.04, 0.04] as const).map((dx) =>
					rot(cone(0.022, 0.06, accent, side * 0.21 + dx, 0.13, 0.285), Math.PI / 2, 0, 0)
				)
			]),
			rot(ball(0.075, skin, 0, 0.23, 0.38, 0.95, 1, 1.5), -0.3, 0, 0),
			onHead(ball(0.09, skin, 0, 0.3, 0.49, 0.95, 0.85, 1.1)),
			box(0.1, 0.012, 0.05, rim, 0, 0.27, 0.56),
			...eyes(0.018, 0.065, 0.325, 0.545),
			rot(cone(0.03, 0.09, skin, 0, 0.11, -0.44), -Math.PI / 2 - 0.4, 0, 0)
		];
	}
};
