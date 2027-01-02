import * as THREE from 'three';
import { onHead } from '../animal-hats';
import { COLORS } from '../palette';
import {
	antler,
	backFin,
	ball,
	box,
	type Builder,
	cone,
	curledTail,
	curvedTube,
	eagle,
	jaws,
	jellyBell,
	legs,
	limb,
	paddleTail,
	part,
	rot,
	shovel,
	spines,
	spots,
	spout,
	tentacle,
	threads,
	tube,
	whiskers,
	wings,
	zigzag
} from './parts';

/**
 * An octopus's arm, `[out, up]`: from under its head, down to the ground, then
 * up round the head, curling out and over at the top. The two in front stay
 * lower, clear of its eyes.
 */
const OCTOPUS_ARM = [
	[0.08, 0.14],
	[0.17, 0.035],
	[0.26, 0.1],
	[0.3, 0.25],
	[0.31, 0.4],
	[0.35, 0.5],
	[0.42, 0.52],
	[0.46, 0.47],
	[0.44, 0.41],
	[0.4, 0.41]
] as const;
const OCTOPUS_ARM_LOW = [
	[0.08, 0.13],
	[0.18, 0.035],
	[0.28, 0.07],
	[0.33, 0.17],
	[0.35, 0.29],
	[0.4, 0.36],
	[0.46, 0.35],
	[0.47, 0.3],
	[0.43, 0.28]
] as const;

/** A bison's horn, `[out, up]` from the side of its head: out sideways, then curving up. */
const BISON_HORN = [
	[0, 0],
	[0.07, 0.01],
	[0.11, 0.06],
	[0.115, 0.13]
] as const;

/** A starfish's arms, and where its middle is: an arm's length up, on the arm it stands on. */
const STAR_ARM = 0.3;
const STAR_MIDDLE = STAR_ARM;
/**
 * A starfish's arm, standing up: a cone from the middle at (0, `cy`) to its
 * tip the way `angle` points in the x–y plane (0 is +x, π/2 straight up),
 * flat front to back. The turn is in the shape itself, so its bounds are its
 * own: the arm it stands on ends exactly on the ground.
 */
function starArm(r: number, length: number, hex: number, angle: number, cy: number): THREE.Mesh {
	const geo = new THREE.ConeGeometry(r, length, 5);
	geo.translate(0, length / 2, 0); // its base in the middle, its tip up
	geo.scale(1, 1, 0.45);
	geo.rotateZ(angle - Math.PI / 2);
	geo.translate(0, cy, 0);
	return part(geo, hex, 0, 0, 0);
}

/** Nordland's species, by id: how each one's figure is made. */
export const NORDLAND_BUILDERS: Readonly<Record<string, Builder>> = {
	// Small and round, with a curled tail taller than the animal itself.
	squirrel: ({ fur, accent }) => [
		ball(0.13, fur, 0, 0.17, 0, 1, 0.9, 1.3),
		ball(0.07, accent, 0, 0.14, 0.1, 1, 0.7, 1),
		onHead(ball(0.1, fur, 0, 0.3, 0.17)),
		cone(0.03, 0.08, fur, -0.05, 0.4, 0.16),
		cone(0.03, 0.08, fur, 0.05, 0.4, 0.16),
		curledTail(0.16, 0.08, fur, 0, 0.33, -0.2),
		box(0.06, 0.05, 0.08, fur, -0.07, 0.025, 0.02),
		box(0.06, 0.05, 0.08, fur, 0.07, 0.025, 0.02)
	],
	// Round body, big back feet, a bob of a tail — and ears twice the head's height.
	rabbit: ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.18, 0, 1, 0.85, 1.2),
		onHead(ball(0.12, fur, 0, 0.34, 0.16)),
		rot(ball(0.045, fur, -0.06, 0.6, 0.13, 1, 4, 0.6), 0, 0, 0.14),
		rot(ball(0.045, fur, 0.06, 0.6, 0.13, 1, 4, 0.6), 0, 0, -0.14),
		rot(ball(0.03, accent, -0.065, 0.6, 0.155, 0.7, 3.5, 0.4), 0, 0, 0.14),
		rot(ball(0.03, accent, 0.065, 0.6, 0.155, 0.7, 3.5, 0.4), 0, 0, -0.14),
		ball(0.065, COLORS.white, 0, 0.22, -0.2),
		box(0.09, 0.05, 0.16, fur, -0.1, 0.025, 0.03),
		box(0.09, 0.05, 0.16, fur, 0.1, 0.025, 0.03)
	],
	// Squat and wide, big eyes on top of the head, a mouth right across it, and
	// back legs folded along its sides.
	frog: ({ fur, accent }) => [
		ball(0.185, fur, 0, 0.142, -0.044, 1.3, 0.72, 1.15),
		onHead(ball(0.142, fur, 0, 0.196, 0.109, 1.3, 0.75, 1)),
		ball(0.109, accent, 0, 0.142, 0.164, 1.3, 0.6, 0.8),
		box(0.26, 0.018, 0.022, COLORS.dark, 0, 0.18, 0.245),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.076, fur, side * 0.104, 0.294, 0.109),
			ball(0.061, COLORS.white, side * 0.104, 0.311, 0.136),
			ball(0.031, COLORS.dark, side * 0.104, 0.316, 0.187),
			ball(0.093, fur, side * 0.207, 0.098, -0.109, 0.75, 0.95, 1.55),
			box(0.109, 0.026, 0.185, fur, side * 0.24, 0.013, 0.044),
			box(0.049, 0.098, 0.049, fur, side * 0.109, 0.049, 0.196),
			box(0.076, 0.022, 0.065, fur, side * 0.12, 0.011, 0.218)
		])
	],
	// Slim, pointed ears, dark legs, and a long tail with a white tip.
	fox: ({ fur, accent }) => [
		box(0.2, 0.18, 0.42, fur, 0, 0.3, 0),
		box(0.16, 0.12, 0.1, accent, 0, 0.26, 0.19),
		onHead(box(0.18, 0.16, 0.18, fur, 0, 0.42, 0.28)),
		rot(cone(0.06, 0.16, accent, 0, 0.38, 0.43), Math.PI / 2, 0, 0),
		ball(0.03, COLORS.dark, 0, 0.38, 0.51),
		cone(0.05, 0.14, fur, -0.07, 0.56, 0.26),
		cone(0.05, 0.14, fur, 0.07, 0.56, 0.26),
		...legs(0.06, 0.22, COLORS.dark, 0.07, 0.15),
		ball(0.09, fur, 0, 0.32, -0.36, 1, 1, 2.2),
		ball(0.075, accent, 0, 0.34, -0.53)
	],
	// Long and low, a small round head, and a flat paddle of a tail.
	otter: ({ fur, accent }) => [
		ball(0.15, fur, 0, 0.15, 0, 1, 0.9, 2.5),
		ball(0.1, accent, 0, 0.13, 0.26, 1, 0.7, 1.2),
		onHead(ball(0.11, fur, 0, 0.25, 0.4)),
		ball(0.065, accent, 0, 0.21, 0.49, 1, 0.8, 1),
		ball(0.028, COLORS.dark, 0, 0.23, 0.54),
		ball(0.04, fur, -0.1, 0.34, 0.38),
		ball(0.04, fur, 0.1, 0.34, 0.38),
		paddleTail(fur, 0, 0.06, -0.52),
		box(0.08, 0.06, 0.09, fur, -0.13, 0.03, 0.2),
		box(0.08, 0.06, 0.09, fur, 0.13, 0.03, 0.2),
		box(0.08, 0.06, 0.09, fur, -0.13, 0.03, -0.2),
		box(0.08, 0.06, 0.09, fur, 0.13, 0.03, -0.2)
	],
	// Tall thin legs, a raised neck, and antlers on top of everything.
	deer: ({ fur, accent }) => [
		box(0.26, 0.28, 0.58, fur, 0, 0.62, 0),
		...legs(0.07, 0.5, fur, 0.09, 0.2),
		rot(box(0.13, 0.13, 0.36, fur, 0, 0.86, 0.32), -0.9, 0, 0),
		onHead(box(0.14, 0.14, 0.26, fur, 0, 1.06, 0.5)),
		ball(0.03, COLORS.dark, 0, 1.04, 0.64),
		ball(0.035, fur, -0.1, 1.14, 0.44, 1, 1.6, 0.6),
		ball(0.035, fur, 0.1, 1.14, 0.44, 1, 1.6, 0.6),
		...antler(accent, -1),
		...antler(accent, 1),
		ball(0.05, COLORS.white, 0, 0.66, -0.3)
	],
	// A bigger, greyer fox with a light chest and a tail held straight up (it
	// lays it down behind when it rests: the `tail` joint, see `liePose`).
	wolf: ({ fur, accent }) => [
		box(0.3, 0.28, 0.62, fur, 0, 0.44, 0),
		box(0.26, 0.12, 0.14, accent, 0, 0.38, 0.28),
		...legs(0.09, 0.3, fur, 0.1, 0.22),
		onHead(box(0.24, 0.22, 0.26, fur, 0, 0.62, 0.38)),
		box(0.12, 0.1, 0.16, accent, 0, 0.57, 0.54),
		ball(0.035, COLORS.dark, 0, 0.6, 0.63),
		cone(0.06, 0.15, fur, -0.09, 0.79, 0.34),
		cone(0.06, 0.15, fur, 0.09, 0.79, 0.34),
		limb(
			'tail',
			0,
			0.42,
			[
				rot(ball(0.08, fur, 0, 0.66, -0.36, 1, 3.2, 1), -0.35, 0, 0),
				ball(0.07, accent, 0, 0.9, -0.45)
			],
			-0.27
		)
	],
	// Big and round on thick legs, a tan muzzle, ears too small for its head.
	bear: ({ fur, accent }) => [
		ball(0.4, fur, 0, 0.52, 0, 1, 0.95, 1.2),
		tube(0.1, 0.32, fur, -0.2, 0.16, -0.26),
		tube(0.1, 0.32, fur, 0.2, 0.16, -0.26),
		tube(0.1, 0.32, fur, -0.2, 0.16, 0.26),
		tube(0.1, 0.32, fur, 0.2, 0.16, 0.26),
		onHead(ball(0.24, fur, 0, 0.8, 0.44)),
		ball(0.12, accent, 0, 0.73, 0.62, 1, 0.8, 1),
		ball(0.05, COLORS.dark, 0, 0.78, 0.72),
		ball(0.07, fur, -0.17, 0.98, 0.4),
		ball(0.07, fur, 0.17, 0.98, 0.4)
	],
	// The small animals of the Nordic countryside (#89 wave 1), each sized as in
	// nature within its tier: the shrew, the beetle and the robin are smaller than
	// the squirrel. The birds' wings hang from joints (`wingL`, `wingR`, at the
	// shoulder), so a bird can beat them in the air.
	//
	// Tiny, low and long, with a long pointed snout that twitches ahead of it.
	shrew: ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.115, -0.02, 1, 0.85, 1.7),
		ball(0.072, accent, 0, 0.09, 0, 1, 0.55, 1.45),
		onHead(ball(0.07, fur, 0, 0.135, 0.14)),
		rot(cone(0.034, 0.19, fur, 0, 0.125, 0.28), Math.PI / 2 - 0.1, 0, 0),
		ball(0.017, COLORS.dark, 0, 0.135, 0.375),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.011, COLORS.dark, side * 0.042, 0.165, 0.18),
			ball(0.024, fur, side * 0.05, 0.19, 0.09, 1, 1, 0.5),
			box(0.04, 0.03, 0.05, accent, side * 0.055, 0.015, 0.09),
			box(0.04, 0.03, 0.05, accent, side * 0.055, 0.015, -0.1)
		]),
		rot(tube(0.012, 0.17, fur, 0, 0.08, -0.25), Math.PI / 2 + 0.2, 0, 0)
	],
	// Sitting up, a tail as long as its body behind it: huge round ears and big black eyes.
	'wood-mouse': ({ fur, accent }) => [
		ball(0.095, fur, 0, 0.13, -0.02, 1, 1.25, 1.1),
		ball(0.07, accent, 0, 0.12, 0.05, 0.9, 1.1, 0.7),
		onHead(ball(0.075, fur, 0, 0.28, 0.06)),
		ball(0.035, fur, 0, 0.26, 0.13, 1, 0.8, 1.3),
		ball(0.012, COLORS.dark, 0, 0.26, 0.175),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.06, fur, side * 0.075, 0.38, 0.02, 1, 1, 0.35),
			ball(0.045, accent, side * 0.075, 0.38, 0.035, 1, 1, 0.3),
			ball(0.027, COLORS.dark, side * 0.048, 0.3, 0.115),
			box(0.05, 0.03, 0.08, fur, side * 0.06, 0.015, 0.05)
		]),
		part(
			curvedTube(
				[
					[0, 0.05],
					[0.12, 0.025],
					[0.26, 0.03],
					[0.36, 0.07]
				],
				0.018,
				Math.PI
			),
			fur,
			0,
			0,
			-0.1
		)
	],
	// Chunkier than the mouse, on pink feet, with pink ears and a long bare pink tail.
	'brown-rat': ({ fur, accent }) => [
		ball(0.12, fur, 0, 0.13, -0.02, 1, 0.85, 1.6),
		onHead(ball(0.08, fur, 0, 0.15, 0.2, 1, 0.9, 1.2)),
		rot(cone(0.045, 0.1, fur, 0, 0.14, 0.3), Math.PI / 2, 0, 0),
		ball(0.016, accent, 0, 0.14, 0.355),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.015, COLORS.dark, side * 0.045, 0.18, 0.26),
			ball(0.038, accent, side * 0.06, 0.23, 0.16, 1, 1, 0.4),
			box(0.05, 0.03, 0.07, accent, side * 0.08, 0.015, 0.11),
			box(0.05, 0.03, 0.07, accent, side * 0.08, 0.015, -0.14)
		]),
		part(
			curvedTube(
				[
					[0, 0.1],
					[0.15, 0.05],
					[0.32, 0.035],
					[0.46, 0.07]
				],
				0.024,
				Math.PI
			),
			accent,
			0,
			0,
			-0.18
		)
	],
	// A dome of spines bristling over a pointed pale face with a black nose.
	hedgehog: ({ fur, accent }) => [
		onHead(
			part(
				new THREE.SphereGeometry(0.17, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
				fur,
				0,
				0.04,
				-0.02
			)
		),
		...spines(fur, 0.17, 0.04, -0.02),
		rot(cone(0.07, 0.16, accent, 0, 0.1, 0.18), Math.PI / 2, 0, 0),
		ball(0.022, COLORS.dark, 0, 0.1, 0.265),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.014, COLORS.dark, side * 0.04, 0.13, 0.17),
			box(0.04, 0.04, 0.05, accent, side * 0.08, 0.02, 0.08),
			box(0.04, 0.04, 0.05, accent, side * 0.08, 0.02, -0.1)
		])
	],
	// A dark velvet barrel with no eyes to see: two huge pink digging hands turned
	// outward, and a pink nose.
	mole: ({ fur, accent }) => [
		ball(0.13, fur, 0, 0.16, -0.02, 1, 0.9, 1.35),
		onHead(ball(0.085, fur, 0, 0.16, 0.15)),
		rot(cone(0.035, 0.08, fur, 0, 0.15, 0.24), Math.PI / 2, 0, 0),
		ball(0.026, accent, 0, 0.15, 0.285),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.075, accent, side * 0.16, 0.075, 0.12, 0.45, 1, 1.1), 0, side * 0.5, 0),
			...[-0.04, 0, 0.04].map((dz) =>
				rot(cone(0.012, 0.05, COLORS.white, side * 0.2, 0.05, 0.16 + dz), Math.PI / 2, 0, 0)
			),
			box(0.05, 0.05, 0.06, accent, side * 0.08, 0.025, -0.14)
		]),
		rot(cone(0.02, 0.06, accent, 0, 0.14, -0.2), -Math.PI / 2, 0, 0)
	],
	// Low and sprawled, basking with its head up on straight front legs, and a
	// long tail tapering to a point along the ground.
	'common-lizard': ({ fur, accent }) => {
		const tail = tentacle(
			[
				[0, 0.06],
				[0.2, 0.04],
				[0.4, 0.035],
				[0.58, 0.05]
			],
			0.045,
			fur,
			Math.PI
		);
		tail.position.z = -0.1;
		return [
			rot(ball(0.075, fur, 0, 0.105, 0.02, 1, 0.7, 2.1), -0.2, 0, 0),
			rot(ball(0.06, accent, 0, 0.09, 0.03, 1, 0.5, 1.9), -0.2, 0, 0),
			onHead(ball(0.06, fur, 0, 0.155, 0.2, 1, 0.8, 1.3)),
			...([-1, 1] as const).flatMap((side) => [
				ball(0.012, COLORS.dark, side * 0.038, 0.175, 0.23),
				box(0.03, 0.1, 0.03, fur, side * 0.07, 0.05, 0.12),
				box(0.05, 0.02, 0.05, fur, side * 0.09, 0.01, 0.14),
				rot(box(0.12, 0.025, 0.035, fur, side * 0.09, 0.03, -0.07), 0, -side * 0.35, 0),
				box(0.04, 0.03, 0.05, fur, side * 0.14, 0.015, -0.09)
			]),
			tail
		];
	},
	// Squat and wide like the frog, but browner and bumpier: warts all over its
	// back, and copper-orange eyes.
	'common-toad': ({ fur, accent }) => [
		ball(0.19, fur, 0, 0.14, -0.04, 1.3, 0.7, 1.15),
		onHead(ball(0.14, fur, 0, 0.19, 0.11, 1.3, 0.72, 1)),
		box(0.25, 0.016, 0.02, COLORS.dark, 0, 0.17, 0.24),
		...[
			[0, 0.25, -0.02],
			[0.11, 0.23, -0.08],
			[-0.11, 0.23, -0.08],
			[0.06, 0.22, -0.16],
			[-0.06, 0.22, -0.16],
			[0.17, 0.18, 0.02],
			[-0.17, 0.18, 0.02],
			[0, 0.2, -0.2],
			[0.07, 0.25, 0.06],
			[-0.07, 0.25, 0.06]
		].map(([x, y, z]) => ball(0.032, fur, x!, y!, z!)),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.07, fur, side * 0.1, 0.27, 0.11),
			ball(0.052, accent, side * 0.1, 0.285, 0.14),
			ball(0.024, COLORS.dark, side * 0.1, 0.29, 0.185),
			ball(0.09, fur, side * 0.2, 0.095, -0.1, 0.75, 0.95, 1.5),
			box(0.1, 0.026, 0.17, fur, side * 0.235, 0.013, 0.04),
			box(0.05, 0.095, 0.05, fur, side * 0.105, 0.048, 0.19),
			box(0.075, 0.022, 0.065, fur, side * 0.115, 0.011, 0.21)
		])
	],
	// A round little bird on thin legs, with a big round orange-red breast.
	robin: ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.19, -0.02, 1, 1, 1.15),
		ball(0.085, accent, 0, 0.19, 0.05, 1, 1, 0.8),
		onHead(ball(0.07, fur, 0, 0.3, 0.04)),
		ball(0.052, accent, 0, 0.29, 0.08, 1, 1, 0.6),
		rot(cone(0.018, 0.05, COLORS.dark, 0, 0.3, 0.13), Math.PI / 2, 0, 0),
		rot(box(0.08, 0.02, 0.13, fur, 0, 0.2, -0.16), -0.45, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.013, COLORS.dark, side * 0.04, 0.32, 0.09),
			tube(0.008, 0.1, COLORS.dark, side * 0.035, 0.05, 0),
			box(0.03, 0.01, 0.05, COLORS.dark, side * 0.035, 0.005, 0.02)
		]),
		...wings(0.09, 0.23, (side) => [ball(0.06, fur, side * 0.1, 0.19, -0.03, 0.35, 0.9, 1.4)])
	],
	// A shiny dark oval on six short legs, and two giant antler jaws.
	'stag-beetle': ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.08, -0.04, 1, 0.55, 1.5),
		onHead(ball(0.065, fur, 0, 0.085, 0.12, 1.2, 0.6, 0.9)),
		ball(0.03, COLORS.white, 0.03, 0.12, -0.08, 1, 0.4, 1.4),
		...([-1, 1] as const).flatMap((side) =>
			[0.09, -0.02, -0.12].flatMap((z) => [
				box(0.1, 0.02, 0.02, fur, side * 0.12, 0.035, z),
				box(0.02, 0.035, 0.02, fur, side * 0.17, 0.0175, z)
			])
		),
		...([-1, 1] as const).map((side) => ball(0.012, COLORS.dark, side * 0.05, 0.11, 0.18)),
		jaws(accent)
	],
	// Slim, on long legs, smaller than the red deer, with short three-point
	// antlers and a white heart-shaped patch on its rump.
	'roe-deer': ({ fur, accent }) => [
		box(0.2, 0.2, 0.44, fur, 0, 0.45, 0),
		...legs(0.05, 0.36, fur, 0.065, 0.15),
		rot(box(0.1, 0.1, 0.26, fur, 0, 0.62, 0.24), -0.9, 0, 0),
		onHead(box(0.1, 0.1, 0.19, fur, 0, 0.76, 0.36)),
		ball(0.022, COLORS.dark, 0, 0.75, 0.46),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.013, COLORS.dark, side * 0.05, 0.79, 0.4),
			ball(0.025, fur, side * 0.075, 0.84, 0.31, 1, 1.6, 0.6),
			rot(tube(0.013, 0.14, COLORS.dark, side * 0.035, 0.89, 0.33), 0, 0, -side * 0.2),
			rot(tube(0.01, 0.07, COLORS.dark, side * 0.045, 0.9, 0.37), 0.8, 0, 0),
			rot(tube(0.01, 0.06, COLORS.dark, side * 0.05, 0.93, 0.3), -0.8, 0, 0),
			ball(0.05, accent, side * 0.035, 0.5, -0.215, 1, 1, 0.35)
		]),
		ball(0.042, accent, 0, 0.455, -0.215, 1, 1, 0.35)
	],
	// Low, wide and stocky on short dark legs: a white face with two black stripes
	// running back over the eyes.
	badger: ({ fur, accent }) => [
		ball(0.2, fur, 0, 0.21, -0.03, 1.1, 0.75, 1.5),
		...legs(0.07, 0.11, COLORS.dark, 0.13, 0.17),
		onHead(ball(0.11, accent, 0, 0.2, 0.3, 1, 0.9, 1.3)),
		ball(0.028, COLORS.dark, 0, 0.19, 0.44),
		...([-1, 1] as const).flatMap((side) => [
			rot(box(0.035, 0.02, 0.22, COLORS.dark, side * 0.045, 0.285, 0.29), -0.2, 0, 0),
			ball(0.013, COLORS.white, side * 0.045, 0.27, 0.38),
			ball(0.032, accent, side * 0.1, 0.29, 0.21)
		]),
		rot(cone(0.05, 0.12, fur, 0, 0.2, -0.36), -Math.PI / 2, 0, 0)
	],
	// Long and slim with a bushy tail, and a creamy-yellow bib on its throat.
	'pine-marten': ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.21, -0.02, 1, 0.85, 2.3),
		...legs(0.05, 0.17, fur, 0.06, 0.15),
		onHead(ball(0.08, fur, 0, 0.31, 0.25)),
		rot(cone(0.04, 0.09, fur, 0, 0.3, 0.34), Math.PI / 2, 0, 0),
		ball(0.015, COLORS.dark, 0, 0.3, 0.39),
		ball(0.07, accent, 0, 0.24, 0.26, 1, 1.1, 0.6),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.013, COLORS.dark, side * 0.035, 0.33, 0.31),
			ball(0.032, fur, side * 0.06, 0.39, 0.22),
			ball(0.02, accent, side * 0.06, 0.39, 0.235, 1, 1, 0.5)
		]),
		rot(ball(0.07, fur, 0, 0.21, -0.42, 1, 1, 2.6), 0.3, 0, 0)
	],
	// Long and slinky, sitting up on short legs, a white belly, and a black tip
	// on the end of its tail.
	stoat: ({ fur, accent }) => [
		rot(ball(0.075, fur, 0, 0.2, -0.02, 1, 2.3, 1), -0.25, 0, 0),
		rot(ball(0.055, accent, 0, 0.19, 0.03, 0.9, 2, 0.7), -0.25, 0, 0),
		onHead(ball(0.065, fur, 0, 0.39, 0.03)),
		ball(0.036, fur, 0, 0.375, 0.09, 1, 0.8, 1.2),
		ball(0.034, accent, 0, 0.35, 0.07),
		ball(0.013, COLORS.dark, 0, 0.375, 0.13),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.013, COLORS.dark, side * 0.03, 0.4, 0.08),
			ball(0.024, fur, side * 0.045, 0.445, 0.01),
			ball(0.02, accent, side * 0.035, 0.25, 0.08),
			box(0.045, 0.03, 0.08, fur, side * 0.05, 0.015, 0.02)
		]),
		part(
			curvedTube(
				[
					[0, 0.06],
					[0.12, 0.06],
					[0.2, 0.1],
					[0.24, 0.16]
				],
				0.028,
				Math.PI
			),
			fur,
			0,
			0,
			-0.08
		),
		ball(0.032, COLORS.dark, 0, 0.16, -0.32)
	],
	// No legs: a coil of body on the ground, its head raised, and a dark zigzag
	// along its back.
	adder: ({ fur, accent }) => [
		part(new THREE.TorusGeometry(0.13, 0.042, 8, 14).rotateX(Math.PI / 2), fur, 0, 0.042, 0),
		part(new THREE.TorusGeometry(0.085, 0.038, 8, 12).rotateX(Math.PI / 2), fur, 0, 0.115, -0.01),
		...zigzag(accent, 0.13, 0.084, 0, 14),
		...zigzag(accent, 0.085, 0.153, -0.01, 10),
		part(
			curvedTube(
				[
					[0, 0.07],
					[0.08, 0.14],
					[0.12, 0.22],
					[0.17, 0.27]
				],
				0.04,
				0
			),
			fur,
			0,
			0,
			0.08
		),
		onHead(ball(0.052, fur, 0, 0.275, 0.27, 1, 0.7, 1.35)),
		rot(box(0.02, 0.012, 0.09, accent, 0, 0.312, 0.255), 0, 0.3, 0),
		...([-1, 1] as const).map((side) => ball(0.012, COLORS.dark, side * 0.035, 0.29, 0.31))
	],
	// Grey on very long legs, an S-shaped neck, a dagger beak and a black crest stripe.
	'grey-heron': ({ fur, accent }) => [
		...([-1, 1] as const).flatMap((side) => [
			tube(0.012, 0.36, accent, side * 0.04, 0.18, 0),
			box(0.025, 0.01, 0.09, accent, side * 0.04, 0.005, 0.03)
		]),
		ball(0.11, fur, 0, 0.44, -0.03, 1, 0.85, 1.6),
		box(0.08, 0.02, 0.07, fur, 0, 0.42, -0.2),
		part(
			curvedTube(
				[
					[0, 0.47],
					[0.08, 0.58],
					[0.02, 0.69],
					[0.07, 0.8]
				],
				0.042,
				0
			),
			fur,
			0,
			0,
			0.1
		),
		onHead(ball(0.045, fur, 0, 0.81, 0.17)),
		rot(cone(0.018, 0.17, accent, 0, 0.8, 0.29), Math.PI / 2, 0, 0),
		box(0.022, 0.016, 0.1, COLORS.dark, 0, 0.845, 0.15),
		rot(box(0.012, 0.012, 0.1, COLORS.dark, 0, 0.835, 0.08), 0.35, 0, 0),
		...([-1, 1] as const).map((side) => ball(0.01, COLORS.dark, side * 0.032, 0.82, 0.19)),
		...wings(0.08, 0.49, (side) => [
			ball(0.08, fur, side * 0.09, 0.44, -0.06, 0.4, 0.8, 1.7),
			ball(0.04, COLORS.dark, side * 0.095, 0.42, -0.19, 0.35, 0.6, 1.2)
		])
	],
	// Round and upright, with no ear tufts: a round pale face disc and big black eyes.
	'tawny-owl': ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.24, 0, 1, 1.25, 1),
		onHead(ball(0.14, fur, 0, 0.5, 0.01)),
		ball(0.115, accent, 0, 0.5, 0.1, 1, 1, 0.35),
		rot(cone(0.016, 0.045, COLORS.dark, 0, 0.47, 0.145), Math.PI * 0.6, 0, 0),
		rot(box(0.1, 0.02, 0.1, fur, 0, 0.1, -0.15), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.04, COLORS.dark, side * 0.05, 0.52, 0.13),
			box(0.06, 0.04, 0.06, accent, side * 0.06, 0.02, 0.06)
		]),
		...wings(0.14, 0.34, (side) => [ball(0.1, fur, side * 0.15, 0.25, -0.01, 0.35, 1.1, 0.9)])
	],
	// A black bandit mask under white brows, and a ringed tail.
	raccoon: ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.28, -0.02, 1, 0.9, 1.35),
		...legs(0.06, 0.17, COLORS.dark, 0.09, 0.14),
		onHead(ball(0.11, fur, 0, 0.37, 0.25)),
		ball(0.05, COLORS.white, 0, 0.33, 0.35, 1, 0.8, 1.1),
		ball(0.018, COLORS.dark, 0, 0.34, 0.405),
		box(0.2, 0.055, 0.03, accent, 0, 0.385, 0.34),
		box(0.18, 0.025, 0.02, COLORS.white, 0, 0.42, 0.33),
		...([-1, 1] as const).map((side) =>
			rot(cone(0.035, 0.07, fur, side * 0.07, 0.47, 0.22), 0, 0, -side * 0.2)
		),
		...[0, 1, 2, 3, 4].map((i) =>
			ball(0.06, i % 2 ? accent : fur, 0, 0.26 + i * 0.025, -0.25 - i * 0.075, 1, 1, 0.75)
		)
	],
	// Round and heavy, a flat paddle of a tail, and orange front teeth.
	beaver: ({ fur, accent }) => {
		// A broad oval paddle, flat on the ground behind it (its underside on y = 0): the
		// otter's pointed tail, widened, read from behind as a dark arrowhead.
		const tail = ball(0.12, COLORS.dark, 0, 0.024, -0.42, 0.95, 0.2, 1.45);
		return [
			ball(0.2, fur, 0, 0.26, -0.03, 1, 0.9, 1.3),
			onHead(ball(0.12, fur, 0, 0.32, 0.23)),
			ball(0.06, fur, 0, 0.28, 0.32, 1, 0.8, 1),
			ball(0.02, COLORS.dark, 0, 0.31, 0.375),
			...([-1, 1] as const).flatMap((side) => [
				box(0.022, 0.05, 0.015, accent, side * 0.013, 0.235, 0.365),
				ball(0.014, COLORS.dark, side * 0.06, 0.36, 0.31),
				ball(0.026, fur, side * 0.08, 0.42, 0.2),
				box(0.08, 0.09, 0.1, fur, side * 0.12, 0.045, 0.12),
				box(0.1, 0.03, 0.14, COLORS.dark, side * 0.13, 0.015, -0.12),
				box(0.07, 0.08, 0.08, fur, side * 0.12, 0.04, -0.1)
			]),
			tail
		];
	},
	// The big animals of the Nordic countryside (#89 wave 2), each bigger than every
	// animal two tiers below it, and sized as in nature within its tier: the moose
	// is the tallest on land. The birds' wings hang from shoulder joints, as the
	// small birds' do.
	//
	// A dark wedge of a head on short legs, a bristly ridge along its back, and
	// curved white tusks either side of a flat snout disc.
	'wild-boar': ({ fur, accent }) => {
		// The head: a blunt cone from the shoulders down to the snout.
		const head = part(new THREE.CylinderGeometry(0.07, 0.17, 0.36, 6), fur, 0, 0.4, 0.46);
		const snout = part(
			new THREE.CylinderGeometry(0.075, 0.075, 0.03, 8),
			COLORS.dark,
			0,
			0.352,
			0.648
		);
		return [
			ball(0.25, fur, 0, 0.4, -0.08, 0.85, 0.85, 1.45),
			ball(0.22, fur, 0, 0.44, 0.14, 0.95, 1, 1),
			...legs(0.075, 0.24, fur, 0.1, 0.22),
			onHead(rot(head, Math.PI / 2 + 0.25, 0, 0)),
			rot(snout, Math.PI / 2 + 0.25, 0, 0),
			...[
				[-0.3, 0.57],
				[-0.2, 0.6],
				[-0.1, 0.61],
				[0, 0.61],
				[0.1, 0.65],
				[0.2, 0.65]
			].map(([z, y]) => rot(cone(0.035, 0.1, COLORS.dark, 0, y! + 0.03, z!), -0.3, 0, 0)),
			...([-1, 1] as const).flatMap((side) => [
				part(
					curvedTube(
						[
							[0, 0],
							[0.045, 0.05],
							[0.045, 0.11],
							[0, 0.16]
						],
						0.03,
						side * 0.5
					),
					accent,
					side * 0.075,
					0.3,
					0.6
				),
				ball(0.018, COLORS.white, side * 0.1, 0.49, 0.4),
				rot(cone(0.05, 0.12, fur, side * 0.1, 0.6, 0.3), 0.2, 0, -side * 0.4)
			]),
			rot(tube(0.014, 0.16, fur, 0, 0.44, -0.46), 0.25, 0, 0),
			ball(0.03, COLORS.dark, 0, 0.37, -0.48)
		];
	},
	// A big white body on short dark legs, a long neck curved like an S, and an
	// orange beak with a black knob at its base.
	'mute-swan': ({ fur, accent }) => [
		...([-1, 1] as const).flatMap((side) => [
			tube(0.02, 0.2, COLORS.dark, side * 0.07, 0.1, -0.02),
			box(0.08, 0.016, 0.1, COLORS.dark, side * 0.07, 0.008, 0.03),
			ball(0.014, COLORS.dark, side * 0.06, 0.925, 0.3)
		]),
		ball(0.22, fur, 0, 0.33, -0.04, 0.95, 0.68, 1.55),
		rot(cone(0.07, 0.14, fur, 0, 0.4, -0.42), -1.0, 0, 0),
		part(
			curvedTube(
				[
					[0, 0],
					[0.09, 0.14],
					[0.03, 0.29],
					[0, 0.42],
					[0.06, 0.54]
				],
				0.08,
				0,
				0.055
			),
			fur,
			0,
			0.36,
			0.2
		),
		onHead(ball(0.075, fur, 0, 0.91, 0.27, 0.9, 0.9, 1.3)),
		rot(cone(0.038, 0.14, accent, 0, 0.88, 0.41), Math.PI / 2 + 0.3, 0, 0),
		ball(0.03, COLORS.dark, 0, 0.918, 0.355),
		...wings(0.17, 0.4, (side) => [
			rot(ball(0.19, fur, side * 0.17, 0.4, -0.08, 0.32, 0.62, 1.35), 0.12, 0, 0)
		])
	],
	// Big, round and upright: two ear tufts standing up like horns, and huge
	// orange eyes.
	'eagle-owl': ({ fur, accent }) => [
		ball(0.21, fur, 0, 0.31, 0, 1, 1.25, 0.95),
		onHead(ball(0.18, fur, 0, 0.66, 0.01)),
		rot(cone(0.022, 0.07, COLORS.dark, 0, 0.62, 0.18), Math.PI * 0.6, 0, 0),
		rot(box(0.14, 0.025, 0.14, fur, 0, 0.12, -0.2), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.062, accent, side * 0.078, 0.68, 0.14),
			ball(0.026, COLORS.dark, side * 0.078, 0.68, 0.195),
			rot(cone(0.05, 0.17, fur, side * 0.1, 0.86, 0.02), -0.15, 0, -side * 0.3),
			box(0.08, 0.05, 0.08, fur, side * 0.08, 0.025, 0.07)
		]),
		...wings(0.19, 0.44, (side) => [ball(0.13, fur, side * 0.2, 0.31, -0.02, 0.35, 1.2, 0.95)])
	],
	// A big cat on long legs and big paws, a ruff on its cheeks, a short tail
	// with a black tip, and black tufts standing up from the tips of its ears.
	lynx: ({ fur, accent }) => [
		ball(0.19, fur, 0, 0.52, -0.04, 0.85, 0.8, 1.7),
		...legs(0.075, 0.42, fur, 0.09, 0.2),
		onHead(ball(0.15, fur, 0, 0.74, 0.3)),
		ball(0.075, COLORS.white, 0, 0.69, 0.42, 1.1, 0.8, 0.8),
		ball(0.022, COLORS.dark, 0, 0.72, 0.48),
		...([-1, 1] as const).flatMap((side) => [
			box(0.11, 0.05, 0.13, fur, side * 0.09, 0.025, 0.22),
			box(0.11, 0.05, 0.13, fur, side * 0.09, 0.025, -0.18),
			ball(0.022, COLORS.dark, side * 0.06, 0.78, 0.43),
			rot(cone(0.075, 0.2, fur, side * 0.15, 0.64, 0.3), 0, 0, -side * 2.5),
			rot(cone(0.055, 0.15, fur, side * 0.085, 0.93, 0.28), 0, 0, -side * 0.15),
			rot(cone(0.018, 0.13, accent, side * 0.106, 1.068, 0.28), 0, 0, -side * 0.15)
		]),
		rot(ball(0.05, fur, 0, 0.6, -0.42, 1, 1, 1.8), 0.6, 0, 0),
		ball(0.042, accent, 0, 0.65, -0.49)
	],
	// Low and bear-like on short dark legs, a bushy tail, and a pale golden band
	// along each side from its shoulder to its tail.
	wolverine: ({ fur, accent }) => [
		ball(0.24, fur, 0, 0.36, -0.03, 1, 0.8, 1.45),
		...legs(0.09, 0.2, COLORS.dark, 0.14, 0.22),
		onHead(ball(0.14, fur, 0, 0.44, 0.34, 1, 0.9, 1.1)),
		ball(0.07, COLORS.dark, 0, 0.4, 0.46, 1, 0.85, 1),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.016, COLORS.white, side * 0.06, 0.49, 0.45),
			ball(0.045, fur, side * 0.1, 0.56, 0.3, 1, 0.8, 0.6),
			rot(ball(0.15, accent, side * 0.21, 0.4, -0.06, 0.28, 0.35, 1.55), -0.12, 0, 0)
		]),
		rot(ball(0.09, fur, 0, 0.38, -0.46, 1, 1, 2), -0.35, 0, 0)
	],
	// Standing with its wings half open: a golden head and neck, and a hooked beak.
	'golden-eagle': ({ fur, accent }) =>
		eagle({
			size: 1,
			body: fur,
			head: accent,
			beak: COLORS.dark,
			bill: 1,
			feet: accent,
			tail: fur,
			wedge: false
		}),
	// Bigger than the golden eagle, with a pale head: a white wedge of a tail, and
	// a big yellow beak.
	'white-tailed-eagle': ({ fur, accent }) =>
		eagle({
			size: 1.12,
			body: fur,
			head: COLORS.white,
			beak: accent,
			bill: 1.45,
			feet: accent,
			tail: COLORS.white,
			wedge: true
		}),
	// A bird of prey smaller than the eagles, leaning forward on short legs: brown,
	// with a pale band across its chest and a small dark hooked beak, and broad
	// rounded wings folded at its sides, dark at their fingered tips, that spread
	// wide in the air (#91).
	buzzard: ({ fur, accent }) => [
		...([-1, 1] as const).flatMap((side) => [
			tube(0.018, 0.12, COLORS.dark, side * 0.05, 0.06, 0.02),
			box(0.05, 0.015, 0.07, COLORS.dark, side * 0.05, 0.0075, 0.05),
			ball(0.016, COLORS.dark, side * 0.045, 0.55, 0.135)
		]),
		rot(ball(0.16, fur, 0, 0.3, 0, 1, 1.2, 1.05), 0.2, 0, 0),
		rot(ball(0.13, accent, 0, 0.3, 0.1, 1.02, 0.42, 0.72), 0.2, 0, 0),
		onHead(ball(0.1, fur, 0, 0.52, 0.05, 1, 1.05, 1)),
		rot(cone(0.026, 0.07, COLORS.dark, 0, 0.51, 0.17), Math.PI / 2 + 0.25, 0, 0),
		rot(box(0.15, 0.025, 0.2, fur, 0, 0.17, -0.25), -0.55, 0, 0),
		...wings(0.14, 0.43, (side) => [
			rot(ball(0.15, fur, side * 0.16, 0.33, -0.04, 0.38, 1, 1.25), 0, 0, side * 0.12),
			ball(0.07, COLORS.dark, side * 0.16, 0.2, -0.12, 0.3, 0.6, 0.9)
		])
	],
	// The tallest on land: long legs, a hump at the shoulders, a long drooping
	// nose with a "bell" of skin under its chin, and huge flat antlers held out
	// like shovels.
	moose: ({ fur, accent }) => [
		...legs(0.09, 0.68, fur, 0.12, 0.3),
		ball(0.3, fur, 0, 0.88, -0.06, 0.95, 0.78, 1.5),
		ball(0.24, fur, 0, 1.08, 0.24, 0.9, 1.05, 1),
		rot(box(0.18, 0.22, 0.3, fur, 0, 1.02, 0.47), -0.45, 0, 0),
		onHead(rot(box(0.2, 0.22, 0.4, fur, 0, 1.07, 0.68), 0.3, 0, 0)),
		ball(0.12, fur, 0, 0.95, 0.88, 1, 0.95, 1.2),
		rot(cone(0.055, 0.2, fur, 0, 0.82, 0.66), Math.PI, 0, 0),
		ball(0.06, fur, 0, 0.93, -0.5),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.022, COLORS.dark, side * 0.055, 0.94, 1.0),
			ball(0.022, COLORS.dark, side * 0.1, 1.16, 0.64),
			ball(0.05, fur, side * 0.16, 1.2, 0.46, 1, 1.7, 0.6),
			...shovel(accent, side)
		])
	],
	// Massive, with a high shaggy hump over its shoulders, a head hung low with a
	// dark beard under its chin, and short dark horns curving up.
	'european-bison': ({ fur, accent }) => [
		...legs(0.1, 0.44, fur, 0.14, 0.3),
		ball(0.28, fur, 0, 0.64, -0.28, 0.95, 0.85, 1.1),
		ball(0.4, fur, 0, 0.8, 0.1, 0.9, 1.05, 1),
		...[
			[0, 1.2, -0.02],
			[0, 1.16, 0.14],
			[0, 1.06, 0.28],
			[0.14, 1.12, 0.05],
			[-0.14, 1.12, 0.05],
			[0.2, 1.02, 0.22],
			[-0.2, 1.02, 0.22]
		].map(([x, y, z]) => rot(cone(0.06, 0.13, fur, x!, y!, z!), -0.5, 0, -x! * 2)),
		onHead(ball(0.17, fur, 0, 0.6, 0.52, 1, 1.05, 1.05)),
		ball(0.1, fur, 0, 0.53, 0.66),
		ball(0.03, COLORS.dark, 0, 0.53, 0.76),
		rot(cone(0.1, 0.24, accent, 0, 0.36, 0.55), Math.PI, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.02, COLORS.white, side * 0.1, 0.66, 0.64),
			part(curvedTube(BISON_HORN, 0.035, (side * Math.PI) / 2), accent, side * 0.12, 0.72, 0.5),
			ball(0.05, fur, side * 0.17, 0.68, 0.46, 0.6, 1, 1)
		]),
		rot(tube(0.016, 0.3, fur, 0, 0.62, -0.6), 0.2, 0, 0),
		ball(0.04, accent, 0, 0.47, -0.63)
	],
	// The sea animals: in the world they swim low in the water, so each one's
	// tell is in its top half. Wide and flat on six thin legs, two big claws
	// held up in front, and eyes on stalks.
	crab: ({ fur, accent }) => [
		onHead(ball(0.15, fur, 0, 0.12, 0, 1.35, 0.55, 1)),
		ball(0.1, accent, 0, 0.09, 0.03, 1.3, 0.4, 1),
		...([-1, 1] as const).flatMap((side) => [
			tube(0.012, 0.09, fur, side * 0.06, 0.22, 0.09),
			ball(0.027, COLORS.white, side * 0.06, 0.27, 0.09),
			ball(0.014, COLORS.dark, side * 0.06, 0.275, 0.113),
			box(0.035, 0.035, 0.11, fur, side * 0.13, 0.14, 0.15),
			ball(0.065, fur, side * 0.16, 0.17, 0.25, 1, 0.8, 1.2),
			ball(0.04, accent, side * 0.17, 0.2, 0.31, 0.8, 0.5, 1),
			...[-0.08, 0, 0.08].flatMap((z) => [
				box(0.1, 0.025, 0.025, fur, side * 0.24, 0.07, z),
				box(0.025, 0.07, 0.025, fur, side * 0.3, 0.035, z)
			])
		])
	],
	// A five-armed star standing upright on one of its arms, a face in the
	// middle: at sea the other four and the face stay over the water, and
	// upright it is never edge-on to a camera above, whichever way it swims.
	starfish: ({ fur, accent }) => [
		...[-90, -18, 54, 126, 198].map((deg) =>
			starArm(0.1, STAR_ARM, fur, (deg * Math.PI) / 180, STAR_MIDDLE)
		),
		onHead(ball(0.12, fur, 0, STAR_MIDDLE, 0, 1, 1, 0.5)),
		ball(0.07, accent, 0, STAR_MIDDLE - 0.02, 0.045, 1, 0.8, 0.45),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.036, COLORS.white, side * 0.05, STAR_MIDDLE + 0.04, 0.055),
			ball(0.018, COLORS.dark, side * 0.05, STAR_MIDDLE + 0.04, 0.085)
		]),
		box(0.06, 0.015, 0.015, COLORS.dark, 0, STAR_MIDDLE - 0.035, 0.075)
	],
	// A domed shell over four wide flippers, and a round head poking out in front.
	turtle: ({ fur, accent }) => [
		ball(0.26, accent, 0, 0.2, 0, 1, 0.55, 1.2),
		ball(0.2, fur, 0, 0.12, 0.02, 1.05, 0.3, 1.15),
		onHead(ball(0.085, fur, 0, 0.2, 0.37, 1, 0.9, 1.2)),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.018, COLORS.dark, side * 0.05, 0.235, 0.44),
			rot(box(0.24, 0.03, 0.09, fur, side * 0.27, 0.015, 0.15), 0, side * 0.45, 0),
			rot(box(0.12, 0.03, 0.07, fur, side * 0.19, 0.015, -0.25), 0, -side * 0.5, 0)
		]),
		rot(cone(0.03, 0.09, fur, 0, 0.1, -0.36), -Math.PI / 2, 0, 0)
	],
	// Sleek and long, a pale belly, a beak of a nose and a fin standing up on
	// its back; it rests on its side fins and its tail.
	dolphin: ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.26, 0, 1, 1, 2.4),
		ball(0.13, accent, 0, 0.21, 0.08, 0.9, 0.8, 2),
		onHead(ball(0.13, fur, 0, 0.3, 0.38, 1, 0.95, 1.1)),
		rot(tube(0.045, 0.16, accent, 0, 0.25, 0.56), Math.PI / 2, 0, 0),
		rot(cone(0.07, 0.18, fur, 0, 0.47, -0.04), -0.45, 0, 0),
		ball(0.08, fur, 0, 0.13, -0.5, 1, 1, 2),
		box(0.34, 0.025, 0.13, fur, 0, 0.0125, -0.7),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.025, COLORS.dark, side * 0.1, 0.34, 0.45),
			rot(box(0.18, 0.025, 0.09, fur, side * 0.16, 0.0125, 0.16), 0, side * 0.5, 0)
		])
	],
	// A big round head with big eyes, and eight arms that stand on the ground
	// and curl up round it, so at sea, where only its top shows, the arms do too.
	// Resting, they flop down (the `arms` joint, see `liePose`).
	octopus: ({ fur }) => [
		onHead(ball(0.2, fur, 0, 0.42, -0.04, 1, 1.25, 1)),
		ball(0.17, fur, 0, 0.14, 0, 1, 0.45, 1),
		limb(
			'arms',
			0,
			0,
			Array.from({ length: 8 }, (_, i) => {
				const yaw = ((i + 0.5) * Math.PI) / 4;
				const front = Math.cos(yaw) > 0.9;
				return tentacle(front ? OCTOPUS_ARM_LOW : OCTOPUS_ARM, 0.07, fur, yaw);
			})
		),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.07, COLORS.white, side * 0.095, 0.42, 0.13),
			ball(0.035, COLORS.dark, side * 0.095, 0.42, 0.195)
		])
	],
	// Huge and long, a pale throat, a tail fluke flat on the water, and a
	// spout of water drops fountaining out of the blowhole on top.
	whale: ({ fur, accent }) => [
		onHead(ball(0.3, fur, 0, 0.36, 0, 1, 0.95, 2)),
		ball(0.25, accent, 0, 0.26, 0.2, 0.95, 0.65, 1.55),
		ball(0.14, fur, 0, 0.22, -0.72, 1, 0.8, 1.5),
		box(0.3, 0.035, 0.2, fur, -0.15, 0.0175, -0.98),
		box(0.3, 0.035, 0.2, fur, 0.15, 0.0175, -0.98),
		...spout(0, 0.62, 0.25),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.035, COLORS.white, side * 0.265, 0.38, 0.38),
			ball(0.018, COLORS.dark, side * 0.285, 0.38, 0.4),
			rot(box(0.3, 0.035, 0.12, fur, side * 0.32, 0.0175, 0.2), 0, side * 0.4, 0)
		])
	],
	// #89's third wave: the sea of the Nordic countryside. A pale dome of a
	// bell on a short frill of threads, and on top of it four violet rings.
	'moon-jellyfish': ({ fur, accent }) => [
		...jellyBell(0.2, 0.85, fur, 0.1),
		...threads(10, 0.16, 0.1, 0.022, fur),
		...[0, 1, 2, 3].map((i) => {
			const a = (i * Math.PI) / 2 + Math.PI / 4;
			const ring = part(
				new THREE.TorusGeometry(0.045, 0.013, 5, 12),
				accent,
				Math.sin(a) * 0.075,
				0.26,
				Math.cos(a) * 0.075
			);
			ring.rotation.set(-Math.PI / 2 + Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45);
			return ring;
		}),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.026, COLORS.white, side * 0.06, 0.17, 0.17),
			ball(0.013, COLORS.dark, side * 0.06, 0.17, 0.192)
		])
	],
	// A flatfish leaping up out of the water on its tail, its flat side to
	// the front: both eyes on that side, up by its head, and bright orange
	// spots all over it.
	plaice: ({ fur, accent }) => [
		onHead(ball(0.19, fur, 0, 0.31, 0, 0.95, 1.25, 0.26)),
		ball(0.21, fur, 0, 0.3, -0.006, 1.02, 1.28, 0.1),
		(() => {
			const tail = cone(0.11, 0.12, fur, 0, 0.06, 0);
			tail.scale.z = 0.25;
			return tail;
		})(),
		...[
			[-0.09, 0.4],
			[0.07, 0.34],
			[-0.03, 0.27],
			[0.1, 0.23],
			[-0.1, 0.2],
			[0.02, 0.15]
		].flatMap(([x, y]) => [
			ball(0.028, accent, x!, y!, 0.045, 1, 1, 0.4),
			ball(0.028, accent, x!, y!, -0.045, 1, 1, 0.4)
		]),
		ball(0.03, COLORS.white, 0.02, 0.51, 0.042),
		ball(0.015, COLORS.dark, 0.02, 0.51, 0.068),
		ball(0.03, COLORS.white, 0.085, 0.47, 0.042),
		ball(0.015, COLORS.dark, 0.085, 0.47, 0.068),
		rot(box(0.05, 0.012, 0.012, COLORS.dark, -0.05, 0.5, 0.045), 0, 0, 0.5)
	],
	// A bigger bell than the moon jellyfish's, and round its rim a shaggy
	// golden mane of frills, some flaring out and some hanging, over short
	// golden threads.
	'lions-mane-jellyfish': ({ fur, accent }) => [
		...jellyBell(0.25, 0.95, fur, 0.18),
		...threads(12, 0.19, 0.18, 0.024, accent),
		...Array.from({ length: 22 }, (_, i) => {
			const a = ((i + 0.5) / 22) * Math.PI * 2;
			// The same frill on both sides of the middle, so the mane is centred.
			const k = Math.min(i, 21 - i);
			const out = [1, 0.45, 0.75][k % 3]!;
			const long = 0.13 + 0.05 * ((k * 7) % 3);
			const r = 0.25 + 0.04 * out;
			const frill = cone(
				0.042,
				long,
				accent,
				Math.sin(a) * r,
				0.16 - 0.03 * (1 - out),
				Math.cos(a) * r
			);
			// Point away from the rim, out and down: `out` 1 flares widest, less hangs lower.
			frill.rotation.set(
				Math.cos(a) * (Math.PI / 2 + 0.35 + 0.6 * (1 - out)),
				0,
				-Math.sin(a) * (Math.PI / 2 + 0.35 + 0.6 * (1 - out)),
				'YXZ'
			);
			return frill;
		}),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.03, COLORS.white, side * 0.075, 0.29, 0.215),
			ball(0.015, COLORS.dark, side * 0.075, 0.29, 0.242)
		])
	],
	// Blue-black, as a live one is (red only once it is cooked), on four
	// pairs of thin legs: two big claws held up in front, the crusher bigger
	// than the other, and long feelers sweeping up and back.
	lobster: ({ fur, accent }) => [
		onHead(ball(0.11, fur, 0, 0.14, 0.04, 1, 0.8, 1.4)),
		ball(0.095, fur, 0, 0.12, -0.14, 1, 0.65, 0.7),
		ball(0.08, fur, 0, 0.11, -0.23, 1, 0.6, 0.65),
		ball(0.066, fur, 0, 0.095, -0.31, 1, 0.55, 0.65),
		(() => {
			// The tail fan, lying back on the ground: turned in its shape, so its bounds are its own.
			const fan = new THREE.ConeGeometry(0.09, 0.09, 5);
			fan.rotateX(-Math.PI / 2 - 0.25);
			fan.computeBoundingBox();
			fan.translate(0, -fan.boundingBox!.min.y, 0);
			return part(fan, fur, 0, 0, -0.38);
		})(),
		...([-1, 1] as const).flatMap((side) => {
			// The crusher, on the right, is the bigger claw: it stands a little further in, so
			// the two reach out as far each side.
			const size = side > 0 ? 1.3 : 1;
			const x = side * (0.16 + 0.03 * size - 0.012 * side);
			const [y, z] = [0.34 + 0.02 * size, 0.24];
			return [
				...[0.1, 0.02, -0.06, -0.14].flatMap((legZ) => [
					box(0.1, 0.02, 0.02, fur, side * 0.11, 0.075, legZ),
					box(0.02, 0.075, 0.02, fur, side * 0.16, 0.0375, legZ)
				]),
				tube(0.012, 0.08, fur, side * 0.045, 0.24, 0.17),
				ball(0.028, COLORS.white, side * 0.045, 0.3, 0.17),
				ball(0.014, COLORS.dark, side * 0.045, 0.305, 0.194),
				rot(tube(0.026, 0.2, fur, side * 0.12, 0.23, 0.16), -0.3, 0, -side * 0.55),
				// The hand held up, and its two fingers open in a V over it.
				rot(ball(0.07 * size, fur, x, y, z, 1.05, 1.5, 0.85), 0.25, 0, 0),
				rot(
					cone(0.036 * size, 0.13 * size, fur, x - 0.035 * size, y + 0.14 * size, z + 0.03),
					0.25,
					0,
					0.35
				),
				rot(
					cone(0.03 * size, 0.11 * size, fur, x + 0.035 * size, y + 0.13 * size, z + 0.03),
					0.25,
					0,
					-0.35
				),
				ball(0.022 * size, accent, x - 0.058 * size, y + 0.2 * size, z + 0.045),
				ball(0.019 * size, accent, x + 0.055 * size, y + 0.18 * size, z + 0.045),
				part(
					curvedTube(
						[
							[0, 0],
							[0.04, 0.1],
							[0.01, 0.2],
							[-0.08, 0.26],
							[-0.18, 0.27]
						],
						0.012,
						side * 0.3
					),
					fur,
					side * 0.03,
					0.19,
					0.2
				)
			];
		})
	],
	// A round head like a puppy's, with big dark eyes and whiskers, held up
	// in front of a plump body; dark spots all over it (spættet, spotted).
	'harbour-seal': ({ fur, accent }) => [
		ball(0.2, fur, 0, 0.18, -0.14, 1, 0.85, 1.9),
		ball(0.165, fur, 0, 0.25, 0.14, 1, 1, 1.05),
		onHead(ball(0.145, fur, 0, 0.4, 0.3, 1, 0.95, 1.05)),
		ball(0.07, fur, 0, 0.36, 0.44, 1.15, 0.78, 0.8),
		ball(0.026, COLORS.dark, 0, 0.38, 0.495),
		...whiskers(0.05, 0.35, 0.47),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.042, COLORS.dark, side * 0.068, 0.44, 0.41),
			ball(0.013, COLORS.white, side * 0.058, 0.455, 0.447),
			rot(ball(0.1, fur, side * 0.2, 0.03, 0.1, 0.35, 0.3, 1), 0, side * 0.5, 0),
			rot(ball(0.09, fur, side * 0.06, 0.0225, -0.6, 0.45, 0.25, 1.1), 0, side * 0.35, 0)
		]),
		...spots(15, 0.03, accent, [0.2, 0.17, 0.38], 0.18, -0.14),
		...spots(6, 0.026, accent, [0.165, 0.165, 0.17], 0.25, 0.14, 0.2),
		...spots(4, 0.022, accent, [0.145, 0.14, 0.15], 0.4, 0.26, 0.55)
	],
	// Small and blunt, with no beak (the dolphin has one), a pale belly and a
	// small triangle of a fin.
	'harbour-porpoise': ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.24, 0, 1, 1, 2),
		ball(0.13, accent, 0, 0.19, 0.06, 0.92, 0.75, 1.75),
		onHead(ball(0.14, fur, 0, 0.27, 0.27, 1, 0.95, 1.05)),
		backFin(0.16, 0.13, fur, 0.37, -0.04, 0.35),
		ball(0.07, fur, 0, 0.13, -0.42, 1, 1, 1.8),
		box(0.3, 0.025, 0.12, fur, 0, 0.0125, -0.58),
		box(0.06, 0.012, 0.012, COLORS.dark, 0, 0.23, 0.41),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.028, COLORS.white, side * 0.098, 0.3, 0.345),
			ball(0.018, COLORS.dark, side * 0.104, 0.3, 0.36),
			rot(box(0.16, 0.025, 0.08, fur, side * 0.15, 0.0125, 0.14), 0, side * 0.5, 0)
		])
	],
	// Bigger than the harbour seal, grey with pale blotches, and a long
	// straight "Roman" nose.
	'grey-seal': ({ fur, accent }) => [
		ball(0.26, fur, 0, 0.24, -0.18, 1, 0.88, 1.9),
		ball(0.21, fur, 0, 0.32, 0.18, 1, 1, 1.05),
		onHead(ball(0.16, fur, 0, 0.54, 0.34, 0.95, 0.9, 1.05)),
		// The long straight nose, sloping down from the brow to the tip.
		rot(
			part(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 7), fur, 0, 0.48, 0.52),
			Math.PI / 2 + 0.45,
			0,
			0
		),
		ball(0.036, COLORS.dark, 0, 0.405, 0.655),
		...whiskers(0.06, 0.41, 0.6),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.035, COLORS.dark, side * 0.085, 0.6, 0.44),
			ball(0.011, COLORS.white, side * 0.077, 0.612, 0.472),
			rot(ball(0.13, fur, side * 0.25, 0.039, 0.14, 0.35, 0.3, 1), 0, side * 0.5, 0),
			rot(ball(0.12, fur, side * 0.08, 0.03, -0.74, 0.45, 0.25, 1.1), 0, side * 0.35, 0)
		]),
		...spots(9, 0.05, accent, [0.26, 0.23, 0.49], 0.24, -0.18),
		...spots(3, 0.042, accent, [0.21, 0.21, 0.22], 0.32, 0.18, 0.3)
	],
	// Black and sleek, a white belly and a white patch behind each eye, and a
	// tall black fin standing straight up out of its back.
	orca: ({ fur, accent }) => [
		ball(0.25, fur, 0, 0.3, 0, 1, 1, 2.1),
		ball(0.2, accent, 0, 0.22, 0.14, 0.95, 0.72, 1.65),
		onHead(ball(0.19, fur, 0, 0.33, 0.38, 1, 0.95, 1.15)),
		backFin(0.26, 0.42, fur, 0.51, -0.06, 0.12),
		ball(0.11, fur, 0, 0.17, -0.58, 1, 1, 1.6),
		box(0.3, 0.035, 0.18, fur, -0.15, 0.0175, -0.8),
		box(0.3, 0.035, 0.18, fur, 0.15, 0.0175, -0.8),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.095, accent, side * 0.15, 0.45, 0.25, 0.4, 0.55, 1.4), 0, side * 0.2, 0),
			ball(0.025, COLORS.dark, side * 0.17, 0.35, 0.47),
			rot(ball(0.1, fur, side * 0.26, 0.02, 0.22, 1.4, 0.2, 0.8), 0, side * 0.5, 0)
		])
	]
};
