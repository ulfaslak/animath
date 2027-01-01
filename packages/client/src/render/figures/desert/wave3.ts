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
	curvedTube,
	eagle,
	ears,
	eyes,
	hoofed,
	hopper,
	lizard,
	part,
	rot,
	runningBird,
	sized,
	spots,
	stretched,
	tube,
	winding
} from '../parts';
import { WAVE_3_DETAILS as MORE } from './wave3-colors';

/** A forked tongue of `hex` from a mouth at (0, `y`, `z`), `size` long. */
const forkedTongue = (hex: number, y: number, z: number, size: number): THREE.Mesh[] => [
	box(0.016, 0.01, size, hex, 0, y, z + size / 2),
	...both((side) => [
		rot(box(0.012, 0.01, size * 0.5, hex, side * size * 0.1, y, z + size * 1.15), 0, side * 0.45, 0)
	])
];

/** The figures of the Desert's species, wave 3, by id: its big ones, tiers 4 and 5. */
export const WAVE_3_BUILDERS: Readonly<Record<string, Builder>> = {
	// Long, thin and spotted, a small head with a black tear under each eye.
	cheetah: ({ fur, accent }) => [
		...catBody(0.95, fur, MORE.cheetah.belly, 0.48, 0.82),
		...spots(26, 0.024, accent, [0.157, 0.157, 0.39], 0.59, -0.04, -0.15),
		rot(ball(0.1, fur, 0, 0.74, 0.28, 0.9, 1.5, 1), 0.5, 0, 0),
		...catHead(0.115, fur, MORE.cheetah.belly, 0.86, 0.38),
		...both((side) => [
			rot(box(0.016, 0.1, 0.016, accent, side * 0.052, 0.83, 0.483), 0.25, 0, side * 0.1),
			ball(0.035, fur, side * 0.08, 0.96, 0.35, 1, 1, 0.6),
			ball(0.02, accent, side * 0.08, 0.965, 0.33, 1, 1, 0.6)
		]),
		...winding(
			[
				[0, 0.56, -0.42],
				[0, 0.42, -0.56],
				[0, 0.46, -0.74],
				[0, 0.66, -0.84]
			],
			0.034,
			[fur, fur, fur, fur, accent, fur, accent],
			{ taper: 0, bands: 7 }
		),
		ball(0.042, COLORS.white, 0, 0.72, -0.85)
	],
	// A giant lizard, its neck held high, rings of cream all down its back.
	perentie: ({ fur, accent }) => {
		const { belly, tongue } = MORE.perentie;
		return [
			...lizard(
				1.1,
				fur,
				belly,
				[
					[0, 0.12, -0.25],
					[0, 0.02, -0.46],
					[0.05, 0, -0.68],
					[0, 0, -0.9]
				],
				{ thick: 0.08 }
			),
			...winding(
				[
					[0, 0.14, 0.24],
					[0, 0.27, 0.36],
					[0, 0.47, 0.4],
					[0, 0.58, 0.46]
				],
				0.075,
				[fur, accent, fur, accent],
				{ taper: 0, bands: 8 }
			),
			...([0.28, 0.16, 0.04, -0.08, -0.2] as const).flatMap((z) => [
				...([-0.9, -0.3, 0.3, 0.9] as const).map((a) => {
					const deep = Math.sqrt(1 - ((z - 0.033) / 0.34) ** 2);
					return ball(
						0.03,
						accent,
						Math.sin(a) * 0.165 * deep,
						0.187 + Math.cos(a) * 0.12 * deep,
						z,
						1,
						0.5,
						1
					);
				})
			]),
			onHead(ball(0.095, fur, 0, 0.66, 0.5, 0.95, 0.75, 1.4)),
			ball(0.07, accent, 0, 0.635, 0.57, 0.95, 0.6, 1.5),
			...eyes(0.021, 0.075, 0.69, 0.54),
			...forkedTongue(tongue, 0.625, 0.66, 0.13)
		];
	},
	// Dark and huge, feathered trousers, and a long tail shaped like a diamond.
	'wedge-tailed-eagle': ({ fur, accent }) => [
		...eagle({
			size: 1.12,
			body: fur,
			head: fur,
			beak: MORE['wedge-tailed-eagle'].beak,
			bill: 1.25,
			feet: MORE['wedge-tailed-eagle'].feet,
			tail: fur,
			wedge: false
		}),
		...both((side) => [
			ball(0.075, accent, side * 0.08, 0.17, 0.03, 0.9, 1.35, 0.95),
			ball(0.05, accent, side * 0.06, 0.66, 0.02, 0.8, 1.4, 0.8)
		]),
		ball(0.1, accent, 0, 0.69, 0.05, 0.9, 1.2, 0.75),
		stretched(
			rot(part(new THREE.CylinderGeometry(0.2, 0.2, 0.036, 4), fur, 0, 0.19, -0.42), -0.3, 0, 0),
			0.75,
			1,
			1.35
		)
	],
	// White with a rust-red neck, and two horns that sweep back like swords.
	'scimitar-oryx': ({ fur, accent }) => [
		...hoofed(0.3, 0.34, 0.68, 0.42, fur, fur),
		rot(ball(0.12, accent, 0, 0.78, 0.33, 0.85, 1.8, 1), 0.5, 0, 0),
		ball(0.15, accent, 0, 0.62, 0.24, 0.95, 1, 0.9),
		onHead(ball(0.095, fur, 0, 0.98, 0.45, 0.9, 0.95, 1.3)),
		ball(0.06, fur, 0, 0.93, 0.57, 0.9, 0.9, 1.15),
		ball(0.026, COLORS.dark, 0, 0.935, 0.635),
		box(0.05, 0.09, 0.02, accent, 0, 1, 0.555),
		...eyes(0.024, 0.075, 1, 0.5),
		...both((side) => [
			box(0.02, 0.075, 0.05, accent, side * 0.077, 0.965, 0.5),
			part(
				curvedTube(
					[
						[0, 0],
						[0.14, 0.22],
						[0.34, 0.36],
						[0.6, 0.38]
					],
					0.03,
					Math.PI - side * 0.14
				),
				MORE['scimitar-oryx'].horn,
				side * 0.045,
				1.05,
				0.42
			),
			rot(stretched(ball(0.04, fur, side * 0.14, 1, 0.37), 0.5, 1.7, 0.7), 0, 0, -side * 1)
		]),
		rot(box(0.03, 0.2, 0.03, fur, 0, 0.56, -0.36), 0.15, 0, 0),
		ball(0.045, COLORS.dark, 0, 0.43, -0.375, 0.8, 1.4, 0.8)
	],
	// Great curled horns, and a curtain of hair from its chin right down to its feet.
	'barbary-sheep': ({ fur, accent }) => [
		...hoofed(0.34, 0.38, 0.68, 0.34, fur, accent, fur),
		rot(ball(0.14, fur, 0, 0.72, 0.28, 0.9, 1.4, 1), 0.45, 0, 0),
		onHead(ball(0.11, fur, 0, 0.9, 0.38, 0.9, 0.95, 1.25)),
		ball(0.068, accent, 0, 0.855, 0.5, 0.95, 0.9, 1),
		ball(0.026, COLORS.dark, 0, 0.87, 0.562),
		...eyes(0.023, 0.083, 0.925, 0.445),
		...([0, 1, 2, 3] as const).flatMap((row) =>
			([-0.09, 0, 0.09] as const).map((x) =>
				rot(
					cone(
						0.065,
						0.3,
						accent,
						x * (1 + row * 0.12),
						0.68 - row * 0.14,
						0.44 - Math.abs(row - 1) * 0.03 - Math.abs(x) * 0.5
					),
					Math.PI,
					0,
					0
				)
			)
		),
		...both((side) => [
			rot(cone(0.06, 0.26, accent, side * 0.12, 0.15, 0.24), Math.PI, 0, 0),
			part(
				curvedTube(
					[
						[0, 0],
						[0.1, 0.13],
						[0.25, 0.14],
						[0.34, 0.02],
						[0.3, -0.12]
					],
					0.062,
					Math.PI - side * 0.95,
					0.012
				),
				MORE['barbary-sheep'].horn,
				side * 0.05,
				0.97,
				0.36
			),
			stretched(rot(ball(0.035, fur, side * 0.13, 0.9, 0.35), 0, 0, -side * 1.2), 0.6, 1.6, 0.7)
		]),
		rot(box(0.045, 0.18, 0.04, fur, 0, 0.52, -0.35), 0.2, 0, 0),
		ball(0.04, accent, 0, 0.41, -0.37)
	],
	// Plain grey in black and white zebra socks, with very big ears.
	'wild-donkey': ({ fur, accent }) => {
		const { muzzle } = MORE['wild-donkey'];
		return [
			...hoofed(0.32, 0.35, 0.72, 0.44, fur, muzzle, muzzle),
			...both((side) =>
				([1, -1] as const).flatMap((end) =>
					([0.1, 0.19, 0.28, 0.37] as const).map((y) =>
						box(0.095, 0.035, 0.095, accent, side * 0.096, y, end * 0.2232)
					)
				)
			),
			box(0.035, 0.05, 0.56, accent, 0, 0.745, -0.02),
			rot(ball(0.12, fur, 0, 0.8, 0.33, 0.8, 1.9, 1), 0.5, 0, 0),
			rot(box(0.045, 0.36, 0.06, accent, 0, 0.92, 0.25), 0.5, 0, 0),
			onHead(ball(0.11, fur, 0, 1.02, 0.44, 0.9, 0.95, 1.3)),
			ball(0.085, muzzle, 0, 0.95, 0.575, 0.95, 0.9, 1),
			...both((side) => [ball(0.014, COLORS.dark, side * 0.03, 0.965, 0.652)]),
			...eyes(0.025, 0.085, 1.045, 0.51),
			...ears(0.062, 0.34, fur, accent, 0.095, 1.24, 0.36, 0.32),
			rot(box(0.03, 0.26, 0.03, fur, 0, 0.58, -0.38), 0.12, 0, 0),
			ball(0.055, accent, 0, 0.42, -0.4, 0.8, 1.5, 0.8)
		];
	},
	// Standing tall on its own coil, its hood spread flat as an open book.
	'egyptian-cobra': ({ fur, accent }) => {
		const { band } = MORE['egyptian-cobra'];
		const coil = Array.from({ length: 13 }, (_, i) => {
			const a = (i / 12) * Math.PI * 3.5;
			const r = 0.23 + 0.06 * Math.min(1, i / 8);
			return [Math.sin(a) * r, i < 6 ? 0.13 * (1 - i / 6) : 0, Math.cos(a) * r - 0.08] as const;
		});
		return centred([
			...winding(coil, 0.09, fur, { taper: 0.3 }),
			...winding(
				[
					[0, 0.13, 0.15],
					[0, 0.24, 0.17],
					[0, 0.5, 0.02],
					[0, 0.82, 0.06]
				],
				0.085,
				[fur, fur, fur],
				{ taper: 0, bands: 3 }
			),
			rot(ball(0.2, fur, 0, 0.8, 0.05, 1.3, 1.5, 0.3), 0.06, 0, 0),
			rot(ball(0.17, accent, 0, 0.78, 0.075, 1.2, 1.5, 0.28), 0.06, 0, 0),
			...([0.62, 0.72] as const).map((y) =>
				rot(box(0.3 + (y - 0.62) * 0.8, 0.045, 0.03, band, 0, y, 0.112), 0.1, 0, 0)
			),
			onHead(ball(0.1, fur, 0, 1.06, 0.14, 1, 0.75, 1.45)),
			ball(0.08, accent, 0, 1.03, 0.16, 1, 0.5, 1.4),
			...eyes(0.022, 0.078, 1.085, 0.2),
			...forkedTongue(0xe8485a, 1.035, 0.27, 0.11)
		]);
	},
	// Dark with rows of yellow rings, and a tall flat tail to swim with.
	'nile-monitor': ({ fur, accent }) => {
		const { belly, tongue } = MORE['nile-monitor'];
		const tail = winding(
			[
				[0, 0.045, -0.2],
				[-0.05, 0.02, -0.4],
				[-0.18, 0.01, -0.57],
				[-0.32, 0.01, -0.66]
			],
			0.075,
			[fur, fur, accent],
			{ taper: 0.9, bands: 12 }
		);
		return centred([
			...lizard(
				1.05,
				fur,
				belly,
				[
					[0, 0.12, -0.2],
					[0, 0.1, -0.26],
					[0, 0.1, -0.3]
				],
				{ thick: 0.06, wide: 1.15 }
			),
			...tail.map((t) => stretched(t, 1, 1.6, 1)),
			...winding(
				[
					[0, 0.12, 0.24],
					[0, 0.2, 0.4],
					[0, 0.27, 0.56]
				],
				0.085,
				[fur, accent],
				{ taper: 0, bands: 6 }
			),
			...([0.24, 0.1, -0.04, -0.18] as const).flatMap((z, i) =>
				(i % 2 ? [-0.95, -0.32, 0.32, 0.95] : [-0.65, 0, 0.65]).map((a) => {
					const deep = Math.sqrt(1 - ((z - 0.03) / 0.33) ** 2);
					return ball(
						0.036,
						accent,
						Math.sin(a) * 0.18 * deep,
						0.18 + Math.cos(a) * 0.113 * deep,
						z,
						1,
						0.5,
						1
					);
				})
			),
			onHead(ball(0.1, fur, 0, 0.375, 0.64, 0.95, 0.75, 1.45)),
			ball(0.075, belly, 0, 0.345, 0.69, 0.95, 0.6, 1.5),
			...eyes(0.022, 0.08, 0.405, 0.68),
			...forkedTongue(tongue, 0.335, 0.8, 0.14)
		]);
	},

	// The biggest, tier 5. One great round hump, and its nose in the air.
	dromedary: ({ fur, accent }) => {
		const { tuft } = MORE.dromedary;
		return sized(0.955, [
			...hoofed(0.5, 0.46, 0.9, 0.66, fur, fur),
			ball(0.25, fur, 0, 1.07, -0.06, 0.95, 1.15, 1.05),
			ball(0.12, tuft, 0, 1.26, -0.06, 0.95, 0.7, 1.1),
			part(
				curvedTube(
					[
						[0, 0.84],
						[0.18, 0.76],
						[0.34, 0.88],
						[0.38, 1.12],
						[0.4, 1.36]
					],
					0.115,
					0,
					0.075
				),
				fur,
				0,
				0,
				0.26
			),
			ball(0.08, tuft, 0, 0.77, 0.52, 0.9, 1.3, 1),
			onHead(ball(0.115, fur, 0, 1.44, 0.7, 0.9, 0.9, 1.3)),
			rot(ball(0.085, accent, 0, 1.43, 0.86, 1, 0.85, 1.2), -0.2, 0, 0),
			box(0.11, 0.014, 0.05, tuft, 0, 1.4, 0.935),
			...both((side) => [
				ball(0.013, tuft, side * 0.03, 1.475, 0.945),
				ball(0.026, COLORS.dark, side * 0.088, 1.475, 0.765),
				box(0.03, 0.014, 0.07, tuft, side * 0.1, 1.502, 0.775),
				stretched(rot(ball(0.035, fur, side * 0.1, 1.54, 0.62), 0, 0, -side * 0.6), 0.7, 1.5, 0.7),
				...([1, -1] as const).map((end) =>
					box(0.17, 0.05, 0.2, accent, side * 0.15, 0.025, end * 0.279 + 0.02)
				)
			]),
			rot(box(0.035, 0.3, 0.035, fur, 0, 0.74, -0.45), 0.12, 0, 0),
			ball(0.055, tuft, 0, 0.56, -0.47, 0.8, 1.4, 0.8)
		]);
	},
	// A boxer's chest and arms, and a baby looking out of its pouch.
	'red-kangaroo': ({ fur, accent }) => {
		const { nose, baby } = MORE['red-kangaroo'];
		return sized(0.93, [
			...hopper(1.12, fur, accent),
			...both((side) => [
				ball(0.1, fur, side * 0.2, 0.96, 0.14, 1, 1.15, 1),
				rot(ball(0.07, fur, side * 0.22, 0.83, 0.25, 0.95, 1.6, 0.95), -0.9, 0, 0),
				ball(0.07, nose, side * 0.19, 0.84, 0.39),
				box(0.02, 0.04, 0.11, accent, side * 0.108, 1.235, 0.28)
			]),
			rot(ball(0.11, fur, 0, 1.1, 0.14, 0.9, 1.3, 0.9), 0.3, 0, 0),
			onHead(ball(0.125, fur, 0, 1.25, 0.2, 0.9, 0.95, 1.2)),
			ball(0.082, accent, 0, 1.205, 0.33, 0.9, 0.8, 1.15),
			ball(0.034, nose, 0, 1.235, 0.425, 1.1, 0.8, 0.8),
			...eyes(0.026, 0.085, 1.285, 0.29),
			...ears(0.058, 0.25, fur, accent, 0.09, 1.46, 0.13, 0.3),
			ball(0.15, accent, 0, 0.5, 0.16, 1, 0.75, 0.7),
			box(0.24, 0.03, 0.03, nose, 0, 0.585, 0.235),
			ball(0.07, baby, 0, 0.66, 0.24, 1, 1, 1),
			ball(0.038, accent, 0, 0.64, 0.3, 1, 0.8, 1),
			...eyes(0.014, 0.036, 0.675, 0.298),
			...both((side) => [rot(cone(0.022, 0.1, baby, side * 0.04, 0.745, 0.22), 0, 0, -side * 0.3)]),
			...winding(
				[
					[0, 0.36, -0.22],
					[0, 0.18, -0.48],
					[0, 0.02, -0.74],
					[0, 0, -1]
				],
				0.11,
				fur,
				{ taper: 1 }
			)
		]);
	},
	// A puff of black with white plumes, on long bare pink legs, and the biggest eyes on land.
	ostrich: ({ fur, accent }) => {
		const { plume } = MORE.ostrich;
		return sized(0.975, [
			...runningBird(1.06, 0.33, fur, accent),
			...both((side) => [
				ball(0.14, plume, side * 0.3, 0.72, -0.16, 0.45, 0.8, 1.7),
				ball(0.1, plume, side * 0.27, 0.76, -0.36, 0.7, 0.9, 1),
				box(0.13, 0.04, 0.27, accent, side * 0.1485, 0.02, 0.08),
				tube(0.045, 0.44, accent, side * 0.1485, 0.25, 0)
			]),
			...([-0.1, 0, 0.1] as const).map((x) =>
				rot(ball(0.1, plume, x, 0.94, -0.46, 0.8, 1.5, 0.8), -0.5, 0, x * 2)
			),
			part(
				curvedTube(
					[
						[0, 0.84],
						[0.14, 0.98],
						[0.1, 1.18],
						[0.14, 1.4]
					],
					0.07,
					0,
					0.05
				),
				accent,
				0,
				0,
				0.22
			),
			onHead(ball(0.1, accent, 0, 1.45, 0.4, 1, 0.85, 1.15)),
			rot(stretched(cone(0.062, 0.14, COLORS.dark, 0, 1.425, 0.54), 1, 1, 0.5), Math.PI / 2, 0, 0),
			...both((side) => [
				ball(0.05, COLORS.white, side * 0.075, 1.49, 0.44),
				ball(0.033, COLORS.dark, side * 0.095, 1.495, 0.468),
				ball(0.012, COLORS.white, side * 0.098, 1.512, 0.495),
				rot(box(0.045, 0.012, 0.06, fur, side * 0.095, 1.545, 0.45), 0, 0, side * 0.3)
			])
		]);
	},
	// The biggest of all on land, if not the tallest: ears like sails, white tusks, and its trunk curled up high.
	'desert-elephant': ({ fur, accent }) => {
		const { ear, nail } = MORE['desert-elephant'];
		return sized(0.94, [
			ball(0.5, fur, 0, 0.88, -0.16, 0.92, 0.98, 1.3),
			...both((side) =>
				([0.24, -0.5] as const).flatMap((z) => [
					part(new THREE.CylinderGeometry(0.13, 0.15, 0.62, 7), fur, side * 0.26, 0.31, z),
					...([-0.07, 0, 0.07] as const).map((dx) =>
						box(0.05, 0.06, 0.04, nail, side * 0.26 + dx, 0.03, z + 0.14 - Math.abs(dx) * 0.4)
					)
				])
			),
			onHead(ball(0.31, fur, 0, 1.18, 0.5, 1, 1.05, 0.95)),
			...both((side) => [
				rot(ball(0.34, fur, side * 0.48, 1.16, 0.4, 0.95, 1.15, 0.13), 0, -side * 0.45, 0),
				rot(ball(0.28, ear, side * 0.48, 1.14, 0.43, 0.92, 1.12, 0.1), 0, -side * 0.45, 0),
				ball(0.035, COLORS.dark, side * 0.18, 1.24, 0.73),
				ball(0.013, COLORS.white, side * 0.17, 1.255, 0.76),
				part(
					curvedTube(
						[
							[0, 0],
							[0.14, -0.1],
							[0.3, -0.08],
							[0.42, 0.05]
						],
						0.048,
						side * 0.25,
						0.01
					),
					accent,
					side * 0.13,
					0.98,
					0.68
				)
			]),
			part(
				curvedTube(
					[
						[0, 1.1],
						[0.16, 0.9],
						[0.34, 0.92],
						[0.42, 1.14],
						[0.36, 1.4],
						[0.46, 1.56]
					],
					0.13,
					0,
					0.05
				),
				fur,
				0,
				0,
				0.68
			),
			ball(0.058, ear, 0, 1.57, 1.15, 1.1, 0.8, 1),
			rot(box(0.035, 0.4, 0.035, fur, 0, 0.82, -0.82), 0.12, 0, 0),
			ball(0.05, COLORS.dark, 0, 0.6, -0.85, 0.8, 1.5, 0.8)
		]);
	},
	// A mane like a dark sun round its face, and its mouth open wide in a roar.
	lion: ({ fur, accent }) => {
		const { muzzle } = MORE.lion;
		const ray = (i: number) => (i / 12) * Math.PI * 2;
		return [
			...catBody(1.2, fur, muzzle, 0.4, 1.05),
			ball(0.3, accent, 0, 0.82, 0.34, 1, 1.05, 0.7),
			ball(0.24, accent, 0, 0.66, 0.32, 1, 1.1, 0.85),
			...Array.from({ length: 12 }, (_, i) =>
				rot(
					cone(0.1, 0.2, accent, Math.sin(ray(i)) * 0.33, 0.84 + Math.cos(ray(i)) * 0.33, 0.4),
					0,
					0,
					-ray(i)
				)
			),
			onHead(ball(0.2, fur, 0, 0.87, 0.5, 1, 1, 0.85)),
			ball(0.1, muzzle, -0.055, 0.84, 0.66, 1, 0.75, 0.8),
			ball(0.1, muzzle, 0.055, 0.84, 0.66, 1, 0.75, 0.8),
			rot(cone(0.045, 0.05, COLORS.dark, 0, 0.885, 0.735), Math.PI, 0, 0),
			ball(0.08, 0x7a2430, 0, 0.755, 0.65, 1, 0.9, 0.7),
			ball(0.075, muzzle, 0, 0.69, 0.635, 1.05, 0.5, 0.9),
			ball(0.045, 0xf08a8a, 0, 0.72, 0.68, 1, 0.4, 1),
			...both((side) => [
				cone(0.014, 0.05, COLORS.white, side * 0.05, 0.725, 0.7),
				rot(cone(0.016, 0.06, COLORS.white, side * 0.05, 0.785, 0.71), Math.PI, 0, 0),
				ball(0.06, fur, side * 0.17, 1.05, 0.46, 1, 1, 0.5),
				ball(0.034, muzzle, side * 0.17, 1.05, 0.485, 1, 1, 0.4)
			]),
			...eyes(0.027, 0.085, 0.95, 0.645),
			...winding(
				[
					[0, 0.62, -0.5],
					[0, 0.44, -0.66],
					[0, 0.4, -0.82],
					[0, 0.58, -0.94]
				],
				0.036,
				fur,
				{ taper: 0 }
			),
			ball(0.07, accent, 0, 0.67, -0.97, 0.9, 1.4, 0.9)
		];
	},
	// A mouth as long as its body, wide open and full of teeth.
	'desert-crocodile': ({ fur, accent }) => {
		const { belly, mouth, ridge } = MORE['desert-crocodile'];
		const jaw = (up: number, hex: number, y: number) => [
			rot(box(0.24, 0.075, 0.6, fur, 0, y, 0.78), up, 0, 0),
			rot(box(0.19, 0.03, 0.54, hex, 0, y + (up < 0 ? -0.045 : 0.045), 0.77), up, 0, 0)
		];
		return centred([
			...lizard(
				1.35,
				fur,
				belly,
				[
					[0, 0.14, -0.3],
					[-0.02, 0.05, -0.56],
					[-0.18, 0.01, -0.8],
					[-0.45, 0, -0.88]
				],
				{ wide: 1.35, tall: 1.05, thick: 0.13 }
			),
			ball(0.2, fur, 0, 0.3, 0.44, 1, 0.85, 1.1),
			onHead(ball(0.13, fur, 0, 0.46, 0.46, 1.2, 0.7, 1)),
			...jaw(-0.5, mouth, 0.52),
			...jaw(0.06, mouth, 0.2),
			...both((side) => [
				ball(0.062, fur, side * 0.1, 0.56, 0.47),
				ball(0.042, 0xf2c230, side * 0.12, 0.575, 0.5),
				ball(0.022, COLORS.dark, side * 0.135, 0.578, 0.53, 0.7, 1.4, 1),
				ball(0.03, fur, side * 0.06, 0.7, 1.02),
				...([0, 1, 2, 3, 4] as const).flatMap((i) => [
					rot(cone(0.022, 0.085, accent, side * 0.1, 0.265, 0.58 + i * 0.105), 0, 0, 0),
					rot(
						cone(0.022, 0.085, accent, side * 0.1, 0.385 + i * 0.053, 0.585 + i * 0.1),
						Math.PI - 0.5,
						0,
						0
					)
				]),
				...([0.18, 0.02, -0.14, -0.3] as const).map((z) =>
					cone(0.035, 0.09, ridge, side * 0.08, 0.37 - Math.abs(z) * 0.12, z)
				)
			]),
			...(
				[
					[0, 0.31, -0.42],
					[-0.01, 0.27, -0.55],
					[-0.07, 0.2, -0.68],
					[-0.19, 0.14, -0.79]
				] as const
			).map(([x, y, z]) => cone(0.035, 0.1, ridge, x, y, z))
		]);
	},
	// Heavy and grey, its front horn as long as its head, the second behind it.
	'black-rhino': ({ fur, accent }) => {
		const { horn, fold } = MORE['black-rhino'];
		return [
			ball(0.42, fur, 0, 0.66, -0.12, 0.88, 0.85, 1.4),
			ball(0.3, fur, 0, 0.78, 0.22, 0.95, 0.95, 0.95),
			...([0.06, -0.34] as const).map((z) =>
				stretched(
					part(new THREE.TorusGeometry(0.35, 0.025, 4, 12), fold, 0, 0.67, z),
					0.98 - Math.abs(z + 0.12) * 0.3,
					0.97 - Math.abs(z + 0.12) * 0.3,
					1
				)
			),
			...both((side) =>
				([0.24, -0.46] as const).flatMap((z) => [
					part(new THREE.CylinderGeometry(0.11, 0.125, 0.44, 7), fur, side * 0.21, 0.22, z),
					...([-0.06, 0.06] as const).map((dx) =>
						box(0.07, 0.05, 0.04, accent, side * 0.21 + dx, 0.025, z + 0.115)
					)
				])
			),
			onHead(ball(0.2, fur, 0, 0.72, 0.54, 0.9, 0.95, 1.2)),
			ball(0.145, fur, 0, 0.62, 0.76, 0.95, 0.85, 1.1),
			rot(cone(0.05, 0.1, fold, 0, 0.55, 0.9), Math.PI * 0.85, 0, 0),
			rot(cone(0.082, 0.42, horn, 0, 0.92, 0.86), 0.18, 0, 0),
			rot(cone(0.062, 0.2, horn, 0, 0.94, 0.66), 0.05, 0, 0),
			...both((side) => [
				ball(0.018, accent, side * 0.07, 0.63, 0.9),
				ball(0.029, COLORS.dark, side * 0.155, 0.77, 0.67),
				ball(0.011, COLORS.white, side * 0.152, 0.784, 0.692)
			]),
			...ears(0.062, 0.19, fur, accent, 0.14, 0.97, 0.42, 0.4),
			rot(box(0.035, 0.26, 0.035, fur, 0, 0.66, -0.71), 0.15, 0, 0),
			ball(0.045, accent, 0, 0.52, -0.73, 0.8, 1.4, 0.8)
		];
	}
};
