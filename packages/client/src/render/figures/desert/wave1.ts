import * as THREE from 'three';
import { onHead } from '../../animal-hats';
import { COLORS } from '../../palette';
import {
	ball,
	both,
	box,
	type Builder,
	cone,
	ears,
	eyes,
	legs,
	lizard,
	part,
	raised,
	rot,
	sized,
	stretched,
	tube,
	winding,
	wings
} from '../parts';
import { WAVE_1_DETAILS as MORE } from './wave1-colors';

/** The figures of the Desert's species, wave 1, by id: its thirteen small ones. */
export const WAVE_1_BUILDERS: Readonly<Record<string, Builder>> = {
	// Sand-coloured and tiny, under two ears taller than its whole head.
	'fennec-fox': ({ fur, accent }) =>
		sized(0.84, [
			ball(0.1, fur, 0, 0.19, -0.04, 0.95, 0.85, 1.5),
			ball(0.075, MORE['fennec-fox'].belly, 0, 0.17, 0.06, 0.95, 0.85, 1),
			...legs(0.036, 0.13, MORE['fennec-fox'].belly, 0.055, 0.09),
			onHead(ball(0.1, fur, 0, 0.33, 0.13, 1.1, 0.9, 0.95)),
			ball(0.06, MORE['fennec-fox'].belly, 0, 0.3, 0.18, 1.2, 0.75, 0.8),
			rot(cone(0.035, 0.09, MORE['fennec-fox'].belly, 0, 0.3, 0.255), Math.PI / 2, 0, 0),
			ball(0.018, COLORS.dark, 0, 0.305, 0.3),
			...eyes(0.02, 0.05, 0.345, 0.215),
			...ears(0.085, 0.27, fur, accent, 0.1, 0.5, 0.11, 0.36),
			rot(ball(0.06, fur, 0, 0.19, -0.27, 1, 1, 2), 0.35, 0, 0),
			ball(0.045, COLORS.dark, 0, 0.235, -0.38)
		]),
	// A round ball on two stilts, and a tail twice as long with a black and white flag.
	jerboa: ({ fur, accent }) => [
		rot(ball(0.095, fur, 0, 0.25, -0.03, 1, 0.95, 1.25), -0.3, 0, 0),
		ball(0.075, accent, 0, 0.235, 0.02, 1, 0.95, 1),
		onHead(ball(0.075, fur, 0, 0.36, 0.08, 1, 0.95, 1.1)),
		ball(0.042, accent, 0, 0.335, 0.14, 1, 0.8, 1),
		ball(0.014, MORE.jerboa.ear, 0, 0.345, 0.18),
		...eyes(0.022, 0.05, 0.38, 0.13),
		...ears(0.04, 0.17, fur, MORE.jerboa.ear, 0.055, 0.49, 0.06, 0.35),
		...both((side) => [
			ball(0.05, fur, side * 0.075, 0.2, -0.05, 0.7, 1, 1.2),
			rot(box(0.02, 0.15, 0.02, accent, side * 0.08, 0.1, -0.06), -0.35, 0, 0),
			box(0.03, 0.02, 0.17, accent, side * 0.08, 0.01, 0.01),
			rot(box(0.018, 0.06, 0.018, accent, side * 0.035, 0.24, 0.1), -0.8, 0, 0)
		]),
		...winding(
			[
				[0, 0.2, -0.13],
				[0, 0.1, -0.24],
				[0, 0.14, -0.38],
				[0, 0.3, -0.46]
			],
			0.014,
			fur,
			{ taper: 0 }
		),
		ball(0.032, COLORS.dark, 0, 0.34, -0.465, 0.8, 1.2, 0.8),
		ball(0.03, accent, 0, 0.395, -0.475, 0.8, 1.2, 0.8)
	],
	// Thorns all over, and behind its real head a second, make-believe one.
	'thorny-devil': ({ fur, accent }) => {
		const thorn = MORE['thorny-devil'].thorn;
		const spike = (x: number, y: number, z: number, lean: number, back = -0.3, size = 1) =>
			rot(cone(0.022 * size, 0.085 * size, thorn, x, y, z), back, 0, lean);
		return [
			...lizard(
				0.62,
				fur,
				accent,
				[
					[0, 0.07, -0.13],
					[0, 0.05, -0.22],
					[0, 0.1, -0.3],
					[0, 0.18, -0.33]
				],
				{ wide: 1.3, thick: 0.06 }
			),
			...both((side) => [
				ball(0.04, accent, side * 0.06, 0.155, 0.06, 1, 0.5, 1.3),
				ball(0.035, accent, side * 0.06, 0.15, -0.09, 1, 0.5, 1.3),
				...([0.12, 0.03, -0.06, -0.14] as const).flatMap((z) => [
					spike(side * 0.05, 0.205, z, -side * 0.25),
					spike(side * 0.115, 0.15, z, -side * 1.15)
				]),
				spike(side * 0.045, 0.33, 0.24, -side * 0.45, 0, 1.25),
				spike(side * 0.03, 0.29, 0.14, -side * 0.5, -0.2, 0.9)
			]),
			spike(0, 0.13, -0.27, 0, -1.2),
			ball(0.045, accent, 0, 0.245, 0.14),
			onHead(ball(0.07, fur, 0, 0.235, 0.25, 1, 0.85, 1.1)),
			ball(0.045, accent, 0, 0.21, 0.29, 1.1, 0.6, 1),
			...eyes(0.016, 0.052, 0.25, 0.295)
		];
	},
	// Bolt upright on its back legs, arms hanging, in a robber's black mask.
	meerkat: ({ fur, accent }) => [
		ball(0.085, fur, 0, 0.25, -0.01, 1, 2, 0.9),
		ball(0.075, MORE.meerkat.belly, 0, 0.24, 0.022, 0.9, 1.9, 0.8),
		...both((side) => [
			ball(0.055, fur, side * 0.055, 0.1, 0, 0.8, 1.3, 1),
			box(0.05, 0.03, 0.12, fur, side * 0.06, 0.015, 0.04),
			rot(box(0.03, 0.17, 0.032, fur, side * 0.085, 0.27, 0.06), -0.25, 0, side * 0.12),
			ball(0.019, accent, side * 0.075, 0.19, 0.085),
			ball(0.03, accent, side * 0.04, 0.495, 0.07, 1, 1.15, 0.6),
			ball(0.011, COLORS.white, side * 0.038, 0.505, 0.09),
			ball(0.024, accent, side * 0.078, 0.505, 0, 0.5, 1, 1)
		]),
		onHead(ball(0.08, fur, 0, 0.49, 0.015, 1, 0.95, 1.05)),
		rot(cone(0.038, 0.1, MORE.meerkat.belly, 0, 0.465, 0.115), Math.PI / 2, 0, 0),
		ball(0.016, accent, 0, 0.47, 0.165),
		...winding(
			[
				[0, 0.1, -0.06],
				[0, 0.03, -0.14],
				[0, 0.008, -0.26]
			],
			0.022,
			fur,
			{ taper: 0.3 }
		),
		ball(0.018, accent, 0, 0.03, -0.27, 1, 1, 1.5)
	],
	// A rabbit's ears on a long pink snout, and a tail half black, half white.
	bilby: ({ fur, accent }) =>
		sized(0.92, [
			ball(0.12, fur, 0, 0.2, -0.05, 0.95, 1, 1.25),
			ball(0.1, MORE.bilby.belly, 0, 0.17, 0, 0.95, 0.9, 1.1),
			...legs(0.04, 0.11, MORE.bilby.belly, 0.06, 0.08),
			onHead(ball(0.085, fur, 0, 0.3, 0.12, 1, 0.9, 1.15)),
			rot(cone(0.05, 0.19, accent, 0, 0.265, 0.27), Math.PI / 2 + 0.22, 0, 0),
			ball(0.018, accent, 0, 0.245, 0.36),
			...eyes(0.018, 0.055, 0.325, 0.18),
			...ears(0.05, 0.27, fur, accent, 0.075, 0.49, 0.06, 0.28),
			...winding(
				[
					[0, 0.16, -0.18],
					[0, 0.2, -0.27],
					[0, 0.3, -0.33]
				],
				0.024,
				MORE.bilby.tail,
				{ taper: 0 }
			),
			ball(0.04, MORE.bilby.belly, 0, 0.385, -0.35, 0.8, 1.7, 0.8)
		]),
	// Green as a leaf with a yellow face, bars on its back, and a long thin tail.
	budgie: ({ fur, accent }) => [
		rot(ball(0.095, fur, 0, 0.2, -0.02, 1, 1.3, 1), 0.3, 0, 0),
		onHead(ball(0.082, accent, 0, 0.36, 0.05)),
		ball(0.075, fur, 0, 0.29, 0.03),
		rot(cone(0.024, 0.055, MORE.budgie.beak, 0, 0.335, 0.135), Math.PI * 0.8, 0, 0),
		...eyes(0.015, 0.045, 0.375, 0.11),
		...both((side) => [
			ball(0.016, MORE.budgie.cheek, side * 0.045, 0.325, 0.115),
			tube(0.01, 0.07, MORE.budgie.beak, side * 0.035, 0.035, 0.01),
			box(0.035, 0.012, 0.06, MORE.budgie.beak, side * 0.035, 0.006, 0.025)
		]),
		...([-0.035, 0, 0.035] as const).map((dy) =>
			box(0.08, 0.012, 0.03, MORE.budgie.bars, 0, 0.36 + dy, -0.02 + Math.abs(dy) * 0.25)
		),
		rot(box(0.045, 0.02, 0.22, MORE.budgie.cheek, 0, 0.11, -0.18), -0.75, 0, 0),
		...wings(0.085, 0.27, (side) => [
			rot(ball(0.07, fur, side * 0.095, 0.21, -0.05, 0.35, 1, 1.4), 0.35, 0, 0),
			rot(ball(0.045, MORE.budgie.bars, side * 0.1, 0.17, -0.11, 0.35, 0.8, 1.3), 0.35, 0, 0)
		])
	],
	// Black and shiny, a crown of teeth on its brow, and a ball of dung bigger than itself.
	scarab: ({ fur, accent }) => [
		...raised(0.03, [
			ball(0.11, fur, 0, 0.1, 0.03, 1.05, 0.7, 1.15),
			box(0.012, 0.012, 0.17, MORE.scarab.shine, 0, 0.176, 0.01),
			ball(0.085, MORE.scarab.shine, 0, 0.105, 0.13, 1.1, 0.65, 0.7),
			onHead(ball(0.06, fur, 0, 0.1, 0.19, 1.2, 0.6, 0.9)),
			...([-0.9, -0.45, 0, 0.45, 0.9] as const).map((a) =>
				rot(
					cone(0.016, 0.06, fur, Math.sin(a) * 0.075, 0.1, 0.2 + Math.cos(a) * 0.055),
					Math.PI / 2,
					0,
					-a
				)
			),
			...eyes(0.014, 0.05, 0.135, 0.215),
			...both((side) =>
				([0.13, 0.03, -0.07] as const).flatMap((z) => [
					rot(box(0.1, 0.02, 0.022, fur, side * 0.145, 0.075, z), 0, 0, side * 0.3),
					box(0.02, 0.09, 0.02, fur, side * 0.19, 0.015, z)
				])
			)
		]),
		ball(0.165, accent, 0, 0.165, -0.2),
		...([0, 1, 2, 3, 4] as const).map((i) =>
			ball(
				0.04,
				0x6e4520,
				Math.sin(i * 2.4) * 0.12,
				0.21 + 0.05 * Math.cos(i * 1.7),
				-0.2 + Math.cos(i * 2.4) * 0.1
			)
		)
	],
	// Hot pink, back legs folded high over its back like a spring.
	'desert-locust': ({ fur, accent }) => [
		ball(0.06, fur, 0, 0.155, -0.05, 1, 0.9, 2.8),
		rot(box(0.07, 0.03, 0.34, MORE['desert-locust'].wing, 0, 0.21, -0.1), 0.06, 0, 0),
		ball(0.07, fur, 0, 0.18, 0.09, 1, 1.05, 0.9),
		onHead(ball(0.065, accent, 0, 0.2, 0.17, 0.95, 1.2, 0.8)),
		...both((side) => [
			ball(0.026, COLORS.dark, side * 0.052, 0.235, 0.185, 0.7, 1.2, 1),
			rot(box(0.01, 0.15, 0.01, accent, side * 0.045, 0.32, 0.23), 0.5, 0, -side * 0.35),
			rot(box(0.035, 0.27, 0.05, fur, side * 0.1, 0.24, -0.13), -0.75, 0, side * 0.1),
			ball(0.026, accent, side * 0.115, 0.335, -0.225),
			rot(box(0.018, 0.34, 0.02, accent, side * 0.125, 0.171, -0.265), 0.22, 0, 0),
			box(0.03, 0.014, 0.07, accent, side * 0.125, 0.007, -0.28),
			...([0.11, 0.01] as const).map((z) => box(0.016, 0.14, 0.016, accent, side * 0.085, 0.07, z))
		])
	],
	// Two legs up in a dance, and a rainbow fan spread behind its big eyes.
	'peacock-spider': ({ fur, accent }) => {
		const { teal, gold, leg } = MORE['peacock-spider'];
		const fan = [accent, gold, teal, fur, accent, fur, teal, gold, accent];
		return [
			ball(0.085, leg, 0, 0.12, 0.05, 1.1, 0.85, 1),
			onHead(ball(0.07, leg, 0, 0.15, 0.1, 1.15, 0.9, 0.8)),
			...eyes(0.03, 0.035, 0.16, 0.155),
			...both((side) => [ball(0.016, COLORS.dark, side * 0.078, 0.175, 0.13)]),
			...fan.map((hex, i) => {
				const a = ((i - 4) / 4) * 1.35;
				return rot(
					stretched(
						ball(0.05, hex, Math.sin(a) * 0.15, 0.2 + Math.cos(a) * 0.15, -0.05),
						0.85,
						1.9,
						0.35
					),
					0,
					0,
					-a
				);
			}),
			ball(0.085, teal, 0, 0.21, -0.045, 1, 1, 0.45),
			ball(0.042, accent, 0, 0.22, -0.02, 1, 1, 0.6),
			...both((side) => [
				...([0.11, 0.03, -0.05] as const).flatMap((z) => [
					rot(box(0.11, 0.022, 0.022, leg, side * 0.125, 0.12, z), 0, 0, side * 0.35),
					box(0.022, 0.13, 0.022, leg, side * 0.175, 0.065, z)
				]),
				rot(box(0.022, 0.24, 0.022, leg, side * 0.19, 0.27, 0.06), 0, 0, -side * 0.55),
				ball(0.024, COLORS.white, side * 0.255, 0.38, 0.06)
			])
		];
	},
	// A golden sausage with no eyes at all: a horny nose, and two great claws to swim with.
	'marsupial-mole': ({ fur, accent }) => [
		...raised(0.035, [
			ball(0.13, fur, 0, 0.135, -0.03, 1, 0.9, 1.6),
			onHead(ball(0.1, fur, 0, 0.15, 0.14, 1, 0.9, 1)),
			box(0.1, 0.06, 0.05, accent, 0, 0.15, 0.23),
			box(0.07, 0.03, 0.04, accent, 0, 0.11, 0.235)
		]),
		...both((side) => [
			ball(0.05, fur, side * 0.12, 0.075, 0.1, 1, 0.9, 1),
			...([-0.03, 0.025] as const).map((dx) =>
				rot(
					cone(
						0.036,
						0.15,
						MORE['marsupial-mole'].claw,
						side * (0.15 + dx),
						0.045,
						0.2 - Math.abs(dx)
					),
					Math.PI / 2 - 0.1,
					0,
					-side * 0.25
				)
			),
			box(0.06, 0.09, 0.09, accent, side * 0.08, 0.045, -0.14)
		]),
		rot(cone(0.035, 0.1, accent, 0, 0.13, -0.26), -Math.PI / 2, 0, 0)
	],
	// Pale and flat-headed, with eyes at its sides and a round sticky pad on every toe.
	'desert-tree-frog': ({ fur, accent }) => {
		const { stripe, belly } = MORE['desert-tree-frog'];
		return [
			rot(ball(0.12, fur, 0, 0.17, -0.06, 1.05, 0.75, 1.3), -0.45, 0, 0),
			ball(0.09, belly, 0, 0.16, 0.02, 1.1, 0.85, 0.9),
			onHead(ball(0.105, fur, 0, 0.255, 0.08, 1.2, 0.6, 1)),
			box(0.17, 0.012, 0.015, stripe, 0, 0.232, 0.178),
			...both((side) => [
				ball(0.045, fur, side * 0.1, 0.305, 0.09),
				ball(0.037, accent, side * 0.118, 0.315, 0.105),
				ball(0.021, COLORS.dark, side * 0.138, 0.317, 0.125),
				rot(box(0.02, 0.03, 0.2, stripe, side * 0.117, 0.205, -0.03), -0.35, 0, 0),
				ball(0.06, fur, side * 0.13, 0.09, -0.1, 0.75, 0.9, 1.5),
				rot(box(0.035, 0.15, 0.035, fur, side * 0.12, 0.09, 0.11), -0.25, 0, side * 0.2),
				...([-0.035, 0, 0.035] as const).flatMap((dx) => [
					ball(0.021, accent, side * 0.15 + dx, 0.021, 0.17 - Math.abs(dx) * 0.4),
					ball(0.021, accent, side * 0.18 + dx, 0.021, 0.015 - Math.abs(dx) * 0.4)
				]),
				box(0.07, 0.05, 0.14, fur, side * 0.155, 0.025, -0.07)
			])
		];
	},
	// A chubby loaf with no tail, a yellow patch on its back, and an elephant's two little tusks.
	'rock-hyrax': ({ fur, accent }) => [
		ball(0.13, fur, 0, 0.19, -0.06, 1, 0.95, 1.35),
		ball(0.11, MORE['rock-hyrax'].belly, 0, 0.15, -0.02, 1, 0.8, 1.3),
		ball(0.045, MORE['rock-hyrax'].patch, 0, 0.3, -0.08, 0.9, 0.4, 1.3),
		...legs(0.06, 0.1, MORE['rock-hyrax'].belly, 0.07, 0.1),
		onHead(ball(0.095, fur, 0, 0.3, 0.12, 1, 0.95, 1.15)),
		ball(0.06, MORE['rock-hyrax'].belly, 0, 0.27, 0.2, 1.05, 0.8, 0.8),
		ball(0.02, COLORS.dark, 0, 0.29, 0.25),
		...eyes(0.02, 0.055, 0.33, 0.195),
		...both((side) => [
			ball(0.03, fur, side * 0.08, 0.375, 0.08, 1, 1, 0.5),
			rot(cone(0.016, 0.075, accent, side * 0.028, 0.205, 0.235), Math.PI, 0, 0)
		])
	],
	// Pink, bald and wrinkled, its two great teeth outside its lips.
	'naked-mole-rat': ({ fur, accent }) => [
		ball(0.115, fur, 0, 0.14, -0.05, 1, 0.9, 1.7),
		...([-0.16, -0.08, 0, 0.07] as const).map((z) =>
			stretched(
				part(new THREE.TorusGeometry(0.1, 0.014, 4, 10), MORE['naked-mole-rat'].fold, 0, 0.142, z),
				1.02 - Math.abs(z + 0.05) * 1.3,
				0.98 - Math.abs(z + 0.05) * 1.3,
				1
			)
		),
		...legs(0.04, 0.07, fur, 0.085, 0.11),
		onHead(ball(0.095, fur, 0, 0.18, 0.16, 1, 0.9, 1.1)),
		ball(0.05, MORE['naked-mole-rat'].fold, 0, 0.17, 0.25, 1.15, 0.8, 0.6),
		...both((side) => [
			box(0.03, 0.1, 0.02, accent, side * 0.018, 0.125, 0.285),
			ball(0.013, COLORS.dark, side * 0.06, 0.225, 0.225),
			ball(0.018, MORE['naked-mole-rat'].fold, side * 0.085, 0.225, 0.14)
		]),
		rot(cone(0.022, 0.16, fur, 0, 0.12, -0.3), -Math.PI / 2, 0, 0)
	]
};
