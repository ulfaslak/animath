import * as THREE from 'three';
import { onHead } from '../animal-hats';
import { COLORS } from '../palette';
import { ARCTIC_DETAILS } from './arctic-colors';
import {
	antler,
	backFin,
	ball,
	box,
	type Builder,
	cone,
	curvedTube,
	eagle,
	fish,
	fishEyes,
	legs,
	limb,
	part,
	penguin,
	raised,
	rot,
	sealBody,
	sealHead,
	spots,
	spout,
	tube,
	whiskers,
	wings
} from './parts';

/** The white of a reindeer's neck and rump: a winter coat, against its grey-brown back. */
const NECK_WHITE = ARCTIC_DETAILS.reindeer.neck;

/** The Arctic's species, by id: how each one's figure is made. */
export const ARCTIC_BUILDERS: Readonly<Record<string, Builder>> = {
	// The Arctic's small land animals (#192 wave 1), each sized as in nature within its tier:
	// the lemming and the snow bunting the smallest, the penguins the tallest. Its birds' wings
	// hang from joints as Nordland's do; a penguin's flippers are no wings: it never flies.
	//
	// Small and white, a short pointed muzzle, small rounded ears, and a bushy tail as long as
	// its body: the fox Nordland has is red, bigger and square.
	'arctic-fox': ({ fur, accent }) => [
		ball(0.12, fur, 0, 0.23, -0.03, 1, 0.85, 1.6),
		ball(0.085, accent, 0, 0.19, 0.08, 0.9, 0.55, 1),
		...legs(0.04, 0.15, fur, 0.065, 0.12),
		...([-1, 1] as const).flatMap((side) => [
			box(0.05, 0.02, 0.06, accent, side * 0.065, 0.01, 0.13),
			box(0.05, 0.02, 0.06, accent, side * 0.065, 0.01, -0.11),
			ball(0.016, COLORS.dark, side * 0.042, 0.37, 0.3),
			rot(cone(0.038, 0.07, fur, side * 0.062, 0.45, 0.2), 0, 0, -side * 0.2),
			rot(cone(0.022, 0.04, accent, side * 0.062, 0.445, 0.215), 0, 0, -side * 0.2)
		]),
		onHead(ball(0.09, fur, 0, 0.35, 0.22, 1.05, 0.95, 1)),
		rot(cone(0.05, 0.12, fur, 0, 0.33, 0.33), Math.PI / 2, 0, 0),
		ball(0.02, COLORS.dark, 0, 0.33, 0.395),
		rot(ball(0.1, fur, 0, 0.28, -0.32, 1, 1, 1.9), -0.45, 0, 0),
		ball(0.075, fur, 0, 0.35, -0.48)
	],
	// Snow white, sitting up on its haunches, big back feet, and ears tipped with black.
	'arctic-hare': ({ fur, accent }) => [
		ball(0.17, fur, 0, 0.21, -0.03, 1, 1.1, 1.15),
		onHead(ball(0.12, fur, 0, 0.41, 0.09)),
		ball(0.05, fur, 0, 0.37, 0.18, 1.2, 0.8, 0.8),
		ball(0.017, accent, 0, 0.39, 0.215),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.017, COLORS.dark, side * 0.055, 0.45, 0.18),
			rot(ball(0.04, fur, side * 0.055, 0.6, 0.06, 1, 2.8, 0.55), 0, 0, -side * 0.18),
			rot(ball(0.03, COLORS.dark, side * 0.08, 0.7, 0.06, 0.9, 1, 0.5), 0, 0, -side * 0.18),
			box(0.1, 0.05, 0.24, fur, side * 0.11, 0.025, 0.03),
			box(0.05, 0.12, 0.05, fur, side * 0.06, 0.06, 0.15)
		]),
		ball(0.05, fur, 0, 0.18, -0.21)
	],
	// Upright in black and white, a white face, orange feet and a big striped orange beak.
	puffin: ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.2, -0.01, 1, 1.25, 1),
		ball(0.085, COLORS.white, 0, 0.19, 0.04, 0.95, 1.15, 0.85),
		onHead(ball(0.075, fur, 0, 0.35, 0.02)),
		ball(0.065, COLORS.white, 0, 0.345, 0.05, 1.05, 0.85, 0.8),
		ball(0.014, COLORS.dark, -0.04, 0.36, 0.1),
		ball(0.014, COLORS.dark, 0.04, 0.36, 0.1),
		rot(cone(0.045, 0.1, accent, 0, 0.335, 0.15), Math.PI / 2, 0, 0),
		box(0.03, 0.08, 0.012, ARCTIC_DETAILS.puffin.beakStripe, 0, 0.335, 0.115),
		box(0.012, 0.06, 0.014, ARCTIC_DETAILS.puffin.beakBand, 0, 0.335, 0.165),
		rot(box(0.07, 0.015, 0.08, fur, 0, 0.11, -0.12), -0.6, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			box(0.04, 0.03, 0.03, accent, side * 0.04, 0.05, 0.0),
			box(0.05, 0.012, 0.07, accent, side * 0.04, 0.006, 0.03)
		]),
		...wings(0.09, 0.24, (side) => [ball(0.06, fur, side * 0.1, 0.2, -0.02, 0.35, 1, 1.3)])
	],
	// A round ball of a rodent, no ears to see, a rusty collar and a dark stripe down its back.
	'arctic-lemming': ({ fur, accent }) => [
		ball(0.105, fur, 0, 0.12, -0.01, 1.1, 0.9, 1.25),
		onHead(ball(0.08, fur, 0, 0.125, 0.1, 1.05, 0.9, 1)),
		ball(0.072, accent, 0, 0.115, 0.06, 1.2, 0.9, 0.5),
		box(0.025, 0.012, 0.2, COLORS.dark, 0, 0.212, -0.01),
		ball(0.015, COLORS.dark, 0, 0.125, 0.18),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.012, COLORS.dark, side * 0.04, 0.155, 0.16),
			box(0.035, 0.035, 0.04, accent, side * 0.06, 0.0175, 0.08),
			box(0.035, 0.035, 0.04, accent, side * 0.06, 0.0175, -0.08)
		])
	],
	// A tiny white songbird with black-and-white wings and a black tail.
	'snow-bunting': ({ fur, accent }) => [
		ball(0.085, fur, 0, 0.17, -0.02, 1, 0.95, 1.2),
		onHead(ball(0.06, fur, 0, 0.26, 0.05)),
		rot(cone(0.016, 0.04, ARCTIC_DETAILS['snow-bunting'].beak, 0, 0.255, 0.115), Math.PI / 2, 0, 0),
		rot(box(0.06, 0.016, 0.12, accent, 0, 0.17, -0.14), -0.4, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.011, COLORS.dark, side * 0.035, 0.275, 0.09),
			tube(0.007, 0.09, COLORS.dark, side * 0.03, 0.045, 0),
			box(0.025, 0.008, 0.04, COLORS.dark, side * 0.03, 0.004, 0.02)
		]),
		...wings(0.08, 0.2, (side) => [
			ball(0.055, accent, side * 0.09, 0.17, -0.04, 0.35, 0.85, 1.4),
			ball(0.03, fur, side * 0.095, 0.19, 0.0, 0.3, 0.7, 1)
		])
	],
	// Plump and white as snow, a red eyebrow over a black eye stripe, a black tail and feet
	// feathered like snowshoes.
	'rock-ptarmigan': ({ fur, accent }) => [
		ball(0.14, fur, 0, 0.17, -0.02, 1, 0.9, 1.2),
		onHead(ball(0.075, fur, 0, 0.3, 0.1)),
		rot(cone(0.018, 0.04, COLORS.dark, 0, 0.29, 0.18), Math.PI / 2, 0, 0),
		rot(box(0.12, 0.02, 0.09, COLORS.dark, 0, 0.16, -0.18), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			box(0.012, 0.016, 0.07, COLORS.dark, side * 0.055, 0.3, 0.13),
			ball(0.013, COLORS.dark, side * 0.058, 0.31, 0.14),
			ball(0.017, accent, side * 0.042, 0.35, 0.125, 1.5, 0.45, 0.9),
			ball(0.045, fur, side * 0.05, 0.036, 0.03, 1, 0.8, 1.2)
		]),
		...wings(0.12, 0.2, (side) => [ball(0.08, fur, side * 0.12, 0.18, -0.03, 0.35, 0.8, 1.3)])
	],
	// A pinkish-brown bird with a crest swept back, a black mask, a yellow tip on its tail
	// and drops of red wax on its wings.
	waxwing: ({ fur, accent }) => [
		ball(0.09, fur, 0, 0.18, -0.02, 1, 1, 1.25),
		onHead(ball(0.065, fur, 0, 0.28, 0.05)),
		rot(cone(0.035, 0.12, fur, 0, 0.35, -0.01), -0.9, 0, 0),
		box(0.11, 0.022, 0.03, COLORS.dark, 0, 0.29, 0.09),
		box(0.035, 0.03, 0.02, COLORS.dark, 0, 0.24, 0.1),
		rot(cone(0.015, 0.04, COLORS.dark, 0, 0.275, 0.125), Math.PI / 2, 0, 0),
		rot(box(0.06, 0.016, 0.12, ARCTIC_DETAILS.waxwing.tail, 0, 0.17, -0.14), -0.45, 0, 0),
		rot(box(0.062, 0.018, 0.035, accent, 0, 0.135, -0.205), -0.45, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			tube(0.007, 0.09, COLORS.dark, side * 0.03, 0.045, 0),
			box(0.025, 0.008, 0.04, COLORS.dark, side * 0.03, 0.004, 0.02)
		]),
		...wings(0.08, 0.21, (side) => [
			ball(0.06, ARCTIC_DETAILS.waxwing.wing, side * 0.09, 0.18, -0.04, 0.35, 0.85, 1.4),
			ball(0.012, ARCTIC_DETAILS.waxwing.wax, side * 0.11, 0.18, 0.01),
			ball(0.012, ARCTIC_DETAILS.waxwing.wax, side * 0.11, 0.165, -0.03)
		])
	],
	// Upright in black and white, an all-black head, a white ring round each eye, a stubby beak.
	'adelie-penguin': ({ fur, accent }) => [
		...penguin(0.9, fur, accent),
		onHead(ball(0.09, fur, 0, 0.5, 0.02)),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.024, COLORS.white, side * 0.045, 0.52, 0.085),
			ball(0.012, COLORS.dark, side * 0.047, 0.522, 0.1)
		]),
		rot(cone(0.022, 0.06, COLORS.dark, 0, 0.49, 0.12), Math.PI / 2 + 0.1, 0, 0)
	],
	// All white, a pigeon of the south with long white wings, a black eye and a black bill.
	'snow-petrel': ({ fur, accent }) => [
		ball(0.1, fur, 0, 0.17, -0.02, 1, 0.9, 1.4),
		onHead(ball(0.068, fur, 0, 0.27, 0.1)),
		rot(cone(0.016, 0.06, accent, 0, 0.265, 0.18), Math.PI / 2, 0, 0),
		rot(box(0.08, 0.016, 0.1, fur, 0, 0.17, -0.18), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.019, accent, side * 0.043, 0.285, 0.14),
			tube(0.008, 0.08, ARCTIC_DETAILS['snow-petrel'].legs, side * 0.035, 0.04, 0.01),
			box(0.03, 0.008, 0.05, ARCTIC_DETAILS['snow-petrel'].legs, side * 0.035, 0.004, 0.03)
		]),
		...wings(0.09, 0.21, (side) => [ball(0.075, fur, side * 0.12, 0.2, -0.04, 0.3, 0.6, 1.8)])
	],
	// Slim and pale grey, a black cap, a blood-red bill and short red legs, a deeply forked
	// tail and long narrow wings: built for the longest trip of any animal.
	'arctic-tern': ({ fur, accent }) => [
		ball(0.09, fur, 0, 0.17, -0.03, 1, 0.85, 1.6),
		ball(0.075, COLORS.white, 0, 0.15, 0.04, 0.85, 0.7, 1.2),
		ball(0.06, COLORS.white, 0, 0.26, 0.11),
		onHead(ball(0.062, COLORS.dark, 0, 0.275, 0.1, 1, 0.7, 1.05)),
		rot(cone(0.016, 0.11, accent, 0, 0.255, 0.21), Math.PI / 2, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.012, COLORS.dark, side * 0.04, 0.265, 0.15),
			tube(0.008, 0.07, accent, side * 0.035, 0.035, 0.0),
			box(0.03, 0.008, 0.045, accent, side * 0.035, 0.004, 0.02),
			rot(cone(0.018, 0.22, fur, side * 0.05, 0.16, -0.28), -Math.PI / 2 - 0.25, side * 0.25, 0)
		]),
		...wings(0.08, 0.21, (side) => [
			ball(0.08, fur, side * 0.11, 0.21, -0.06, 0.25, 0.5, 2.2),
			ball(0.03, COLORS.dark, side * 0.115, 0.205, -0.22, 0.25, 0.45, 1.2)
		])
	],
	// A sea duck: a black body, a pale pink breast, a pale blue head with green cheeks, and on
	// its red bill a big orange shield, its crown.
	'king-eider': ({ fur, accent }) => [
		ball(0.17, fur, 0, 0.2, -0.04, 1, 0.82, 1.45),
		ball(0.13, ARCTIC_DETAILS['king-eider'].breast, 0, 0.21, 0.12, 0.95, 0.85, 0.75),
		onHead(ball(0.1, ARCTIC_DETAILS['king-eider'].head, 0, 0.36, 0.17)),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.04, ARCTIC_DETAILS['king-eider'].cheek, side * 0.055, 0.34, 0.19, 0.5, 0.9, 1.2),
			ball(0.014, COLORS.dark, side * 0.06, 0.375, 0.23),
			box(0.04, 0.05, 0.03, COLORS.dark, side * 0.07, 0.025, 0.03),
			box(0.07, 0.01, 0.09, accent, side * 0.07, 0.005, 0.06)
		]),
		ball(0.05, accent, 0, 0.38, 0.25, 1, 1, 0.8),
		rot(
			cone(0.03, 0.08, ARCTIC_DETAILS['king-eider'].bill, 0, 0.33, 0.28),
			Math.PI / 2 + 0.2,
			0,
			0
		),
		rot(cone(0.06, 0.12, fur, 0, 0.24, -0.27), -Math.PI / 2 + 0.6, 0, 0),
		...wings(0.15, 0.27, (side) => [
			ball(0.1, fur, side * 0.15, 0.25, -0.05, 0.3, 0.6, 1.4),
			ball(0.035, COLORS.white, side * 0.16, 0.27, 0.04, 0.3, 0.6, 1)
		])
	],
	// A big black bird all over, a heavy beak, a shaggy throat and a tail cut like a wedge.
	raven: ({ fur, accent }) => {
		const tail = rot(cone(0.08, 0.2, fur, 0, 0.2, -0.27), -2.2, 0, 0);
		tail.scale.z = 0.3;
		return [
			ball(0.15, fur, 0, 0.3, -0.03, 1, 0.95, 1.4),
			ball(0.08, accent, 0, 0.36, 0.1, 0.9, 0.9, 0.8),
			onHead(ball(0.095, fur, 0, 0.47, 0.13)),
			rot(cone(0.035, 0.15, fur, 0, 0.45, 0.27), Math.PI / 2 + 0.1, 0, 0),
			tail,
			...([-1, 1] as const).flatMap((side) => [
				ball(0.016, ARCTIC_DETAILS.raven.eye, side * 0.055, 0.49, 0.19),
				tube(0.014, 0.16, fur, side * 0.06, 0.08, 0.0),
				box(0.05, 0.012, 0.08, fur, side * 0.06, 0.006, 0.03)
			]),
			...wings(0.13, 0.36, (side) => [ball(0.11, fur, side * 0.14, 0.32, -0.06, 0.3, 0.75, 1.5)])
		];
	},
	// A grey goose with a black neck and breast, a white face and a white belly.
	'barnacle-goose': ({ fur, accent }) => [
		ball(0.16, fur, 0, 0.25, -0.05, 1, 0.82, 1.45),
		ball(0.13, COLORS.white, 0, 0.2, 0.0, 0.9, 0.6, 1.2),
		ball(0.09, accent, 0, 0.3, 0.13, 0.95, 0.95, 0.85),
		part(
			curvedTube(
				[
					[0, 0],
					[0.06, 0.1],
					[0.03, 0.2],
					[0, 0.28]
				],
				0.045,
				0,
				0.04
			),
			accent,
			0,
			0.33,
			0.16
		),
		onHead(ball(0.065, accent, 0, 0.64, 0.2, 0.95, 0.95, 1.2)),
		ball(0.055, COLORS.white, 0, 0.635, 0.24, 1.08, 0.85, 0.9),
		rot(cone(0.022, 0.06, COLORS.dark, 0, 0.62, 0.3), Math.PI / 2 + 0.2, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.013, COLORS.dark, side * 0.045, 0.655, 0.26),
			tube(0.015, 0.12, COLORS.dark, side * 0.06, 0.06, 0.02),
			box(0.06, 0.012, 0.08, COLORS.dark, side * 0.06, 0.006, 0.05)
		]),
		rot(cone(0.05, 0.1, COLORS.dark, 0, 0.28, -0.28), -Math.PI / 2 + 0.5, 0, 0),
		...wings(0.14, 0.32, (side) => [
			ball(0.1, fur, side * 0.15, 0.3, -0.06, 0.3, 0.6, 1.5),
			ball(0.04, COLORS.dark, side * 0.155, 0.3, -0.2, 0.3, 0.5, 1)
		])
	],
	// The biggest of its three penguins here: a long orange beak, orange feet, and a white
	// band over its head from eye to eye.
	'gentoo-penguin': ({ fur, accent }) => [
		...penguin(1.1, fur, accent),
		onHead(ball(0.1, fur, 0, 0.61, 0.02)),
		ball(0.04, COLORS.white, 0, 0.69, 0.02, 2.5, 0.45, 0.9),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.03, COLORS.white, side * 0.07, 0.65, 0.05, 0.6, 0.8, 1),
			ball(0.013, COLORS.dark, side * 0.055, 0.63, 0.09)
		]),
		rot(cone(0.026, 0.1, accent, 0, 0.59, 0.14), Math.PI / 2 + 0.1, 0, 0)
	],
	// A white face under a black cap, and a thin black strap under its chin, ear to ear.
	chinstrap: ({ fur, accent }) => {
		// A thin ring round the head, low at the front under the chin and high at the back.
		const strap = part(new THREE.TorusGeometry(0.093, 0.01, 4, 16), COLORS.dark, 0, 0.6, 0.02);
		strap.rotation.set(Math.PI / 2 + 0.55, 0, 0);
		return [
			...penguin(1.05, fur, accent),
			ball(0.095, COLORS.white, 0, 0.6, 0.03),
			onHead(ball(0.096, fur, 0, 0.645, 0.0, 1, 0.65, 0.95)),
			strap,
			...([-1, 1] as const).map((side) => ball(0.013, COLORS.dark, side * 0.045, 0.62, 0.11)),
			rot(cone(0.02, 0.06, COLORS.dark, 0, 0.6, 0.135), Math.PI / 2 + 0.1, 0, 0)
		];
	},
	// The Arctic's big land animals and birds (#192 wave 2), each sized as in nature within its
	// tier, and none the colour of its Nordland cousin: the book shows both lands.
	//
	// Stockier than the red deer, grey-brown with a white neck and rump, wide dark hooves, and
	// antlers bigger and more branched than the deer's, a flat brow tine over its face.
	reindeer: ({ fur, accent }) => [
		box(0.3, 0.3, 0.6, fur, 0, 0.58, 0),
		ball(0.09, NECK_WHITE, 0, 0.6, -0.3, 1, 1, 0.5),
		...legs(0.075, 0.44, fur, 0.1, 0.21),
		...legs(0.1, 0.04, COLORS.dark, 0.1, 0.21),
		rot(box(0.17, 0.17, 0.34, NECK_WHITE, 0, 0.8, 0.3), -0.8, 0, 0),
		onHead(box(0.14, 0.14, 0.26, fur, 0, 0.98, 0.48)),
		ball(0.075, NECK_WHITE, 0, 0.94, 0.58, 1, 0.85, 1),
		ball(0.03, COLORS.dark, 0, 0.96, 0.64),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.018, COLORS.dark, side * 0.072, 1.0, 0.52),
			ball(0.03, fur, side * 0.1, 1.06, 0.4, 1, 1.5, 0.6),
			// The red deer's antler, set lower on its lower head, and over it a second, wider
			// beam curving back with a tine of its own, and a flat brow tine over the face.
			...antler(accent, side).map((m) => {
				m.position.y -= 0.08;
				return m;
			}),
			rot(tube(0.02, 0.24, accent, side * 0.22, 1.36, 0.32), -0.5, 0, -side * 0.75),
			rot(tube(0.015, 0.12, accent, side * 0.29, 1.43, 0.3), 0.6, 0, -side * 0.3),
			rot(box(0.04, 0.012, 0.1, accent, side * 0.03, 1.1, 0.58), -0.6, 0, 0)
		])
	],
	// Big and white with black flecks, a round head with no ear tufts, and yellow eyes.
	'snowy-owl': ({ fur, accent }) => [
		ball(0.2, fur, 0, 0.3, 0, 1, 1.2, 1),
		...spots(20, 0.017, COLORS.dark, [0.2, 0.24, 0.2], 0.3, 0, 0.05),
		onHead(ball(0.16, fur, 0, 0.6, 0.02)),
		rot(cone(0.018, 0.05, COLORS.dark, 0, 0.57, 0.18), Math.PI * 0.6, 0, 0),
		rot(box(0.13, 0.024, 0.13, fur, 0, 0.12, -0.19), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.036, accent, side * 0.062, 0.63, 0.14),
			ball(0.017, COLORS.dark, side * 0.062, 0.632, 0.172),
			box(0.08, 0.05, 0.08, fur, side * 0.07, 0.025, 0.07)
		]),
		...wings(0.18, 0.4, (side) => [
			ball(0.13, fur, side * 0.19, 0.3, -0.01, 0.35, 1.1, 0.95),
			ball(0.022, COLORS.dark, side * 0.24, 0.32, 0.03),
			ball(0.022, COLORS.dark, side * 0.24, 0.24, -0.04)
		])
	],
	// Grey, a huge face of rings round small yellow eyes, and a white "bow tie" under its chin.
	'great-grey-owl': ({ fur, accent }) => [
		ball(0.19, fur, 0, 0.3, 0, 1, 1.3, 0.95),
		onHead(ball(0.17, fur, 0, 0.64, 0.01)),
		ball(0.16, accent, 0, 0.64, 0.09, 1, 1, 0.38),
		ball(0.115, ARCTIC_DETAILS['great-grey-owl'].ring, 0, 0.64, 0.115, 1, 1, 0.34),
		ball(0.08, accent, 0, 0.645, 0.135, 1, 1, 0.32),
		rot(
			cone(0.018, 0.05, ARCTIC_DETAILS['great-grey-owl'].beak, 0, 0.6, 0.17),
			Math.PI * 0.6,
			0,
			0
		),
		rot(box(0.14, 0.025, 0.16, fur, 0, 0.12, -0.2), -0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.022, ARCTIC_DETAILS['great-grey-owl'].eye, side * 0.04, 0.66, 0.16),
			ball(0.011, COLORS.dark, side * 0.04, 0.66, 0.178),
			ball(0.03, COLORS.white, side * 0.035, 0.5, 0.16, 1.4, 0.6, 0.5),
			box(0.08, 0.05, 0.08, fur, side * 0.07, 0.025, 0.07)
		]),
		ball(0.014, COLORS.dark, 0, 0.5, 0.18),
		...wings(0.17, 0.4, (side) => [ball(0.13, fur, side * 0.18, 0.3, -0.01, 0.35, 1.15, 0.95)])
	],
	// A big white gull, pale grey on its back and wings, which end in white, never black; a
	// yellow bill with a red spot, and pink legs.
	'glaucous-gull': ({ fur, accent }) => [
		ball(0.15, fur, 0, 0.27, -0.03, 1, 0.85, 1.55),
		ball(0.12, accent, 0, 0.33, -0.08, 0.95, 0.45, 1.3),
		onHead(ball(0.095, fur, 0, 0.43, 0.15)),
		rot(
			cone(0.026, 0.13, ARCTIC_DETAILS['glaucous-gull'].bill, 0, 0.42, 0.29),
			Math.PI / 2 + 0.08,
			0,
			0
		),
		ball(0.014, ARCTIC_DETAILS['glaucous-gull'].billSpot, 0, 0.405, 0.3),
		rot(cone(0.06, 0.14, fur, 0, 0.27, -0.3), -Math.PI / 2 + 0.3, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.014, COLORS.dark, side * 0.055, 0.45, 0.2),
			tube(0.012, 0.14, ARCTIC_DETAILS['glaucous-gull'].legs, side * 0.05, 0.07, 0.0),
			box(0.05, 0.01, 0.07, ARCTIC_DETAILS['glaucous-gull'].legs, side * 0.05, 0.005, 0.03)
		]),
		...wings(0.13, 0.31, (side) => [
			ball(0.12, accent, side * 0.14, 0.3, -0.07, 0.28, 0.55, 1.7),
			ball(0.04, fur, side * 0.14, 0.29, -0.28, 0.28, 0.5, 1.1)
		])
	],
	// Hunched and dusky brown with a paler face, and a huge pale bill with a tube on top.
	'giant-petrel': ({ fur, accent }) => [
		ball(0.17, fur, 0, 0.27, -0.02, 1, 0.85, 1.45),
		onHead(ball(0.105, ARCTIC_DETAILS['giant-petrel'].head, 0, 0.42, 0.16)),
		rot(cone(0.04, 0.16, accent, 0, 0.4, 0.31), Math.PI / 2 + 0.1, 0, 0),
		rot(tube(0.018, 0.08, accent, 0, 0.445, 0.25), Math.PI / 2 + 0.1, 0, 0),
		ball(0.022, ARCTIC_DETAILS['giant-petrel'].billTip, 0, 0.38, 0.385),
		rot(cone(0.06, 0.12, fur, 0, 0.25, -0.29), -Math.PI / 2 + 0.4, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.015, COLORS.dark, side * 0.06, 0.45, 0.22),
			tube(0.014, 0.12, ARCTIC_DETAILS['giant-petrel'].legs, side * 0.06, 0.06, 0.0),
			box(0.06, 0.012, 0.08, ARCTIC_DETAILS['giant-petrel'].legs, side * 0.06, 0.006, 0.03)
		]),
		...wings(0.15, 0.31, (side) => [ball(0.13, fur, side * 0.16, 0.3, -0.08, 0.28, 0.55, 1.7)])
	],
	// Taller than the gentoo and slim, a long thin bill, and on each side of its black head a
	// bright orange "comma" that runs down into an orange breast.
	'king-penguin': ({ fur, accent }) => [
		...penguin(1.35, fur, ARCTIC_DETAILS['king-penguin'].feet),
		onHead(ball(0.11, fur, 0, 0.75, 0.02)),
		ball(0.095, accent, 0, 0.62, 0.11, 1.05, 0.9, 0.55),
		ball(0.08, ARCTIC_DETAILS['king-penguin'].breast, 0, 0.55, 0.15, 1.1, 0.8, 0.5),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.042, accent, side * 0.088, 0.72, 0.05, 0.55, 1.6, 0.95), 0, 0, side * 0.2),
			ball(0.013, COLORS.dark, side * 0.05, 0.77, 0.1)
		]),
		rot(cone(0.02, 0.16, fur, 0, 0.73, 0.19), Math.PI / 2 + 0.15, 0, 0),
		rot(box(0.014, 0.008, 0.09, accent, 0, 0.712, 0.16), 0.15, 0, 0)
	],
	// Nordland's wolf in the High Arctic's coat: cream white, rounder ears and a shorter muzzle.
	'arctic-wolf': ({ fur, accent }) => [
		box(0.3, 0.28, 0.6, fur, 0, 0.44, 0),
		box(0.26, 0.12, 0.14, accent, 0, 0.38, 0.28),
		...legs(0.09, 0.3, fur, 0.1, 0.22),
		onHead(box(0.25, 0.22, 0.25, fur, 0, 0.62, 0.37)),
		box(0.12, 0.09, 0.12, accent, 0, 0.57, 0.53),
		ball(0.033, COLORS.dark, 0, 0.6, 0.6),
		ball(0.018, ARCTIC_DETAILS['arctic-wolf'].eye, -0.06, 0.67, 0.5),
		ball(0.018, ARCTIC_DETAILS['arctic-wolf'].eye, 0.06, 0.67, 0.5),
		cone(0.06, 0.12, fur, -0.085, 0.78, 0.33),
		cone(0.06, 0.12, fur, 0.085, 0.78, 0.33),
		limb(
			'tail',
			0,
			0.42,
			[
				rot(ball(0.085, fur, 0, 0.65, -0.36, 1, 2.8, 1), -0.35, 0, 0),
				ball(0.075, accent, 0, 0.86, -0.44)
			],
			-0.27
		)
	],
	// The biggest falcon, in the white of Greenland's: dark tips to its wings, a hooked grey beak
	// and yellow feet.
	gyrfalcon: ({ fur, accent }) => [
		...eagle({
			size: 0.82,
			body: fur,
			head: COLORS.white,
			beak: ARCTIC_DETAILS.gyrfalcon.beak,
			bill: 0.9,
			feet: accent,
			tail: fur,
			wedge: false
		})
	],
	// The biggest penguin, a head taller than the king: its ears and neck washed pale yellow, not
	// orange, and a shorter bill with a pink stripe.
	'emperor-penguin': ({ fur, accent }) => [
		...penguin(1.7, fur, ARCTIC_DETAILS['emperor-penguin'].feet),
		onHead(ball(0.14, fur, 0, 0.94, 0.03)),
		ball(0.11, accent, 0, 0.79, 0.13, 1.05, 0.9, 0.5),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.04, accent, side * 0.105, 0.9, 0.05, 0.55, 1.4, 0.9), 0, 0, side * 0.2),
			ball(0.016, COLORS.dark, side * 0.065, 0.97, 0.13)
		]),
		rot(cone(0.025, 0.13, fur, 0, 0.92, 0.22), Math.PI / 2 + 0.2, 0, 0),
		rot(
			box(0.016, 0.009, 0.07, ARCTIC_DETAILS['emperor-penguin'].billStripe, 0, 0.9, 0.2),
			0.2,
			0,
			0
		)
	],
	// White with very long, narrow wings, black at their ends, folded along its back, and a big
	// pink bill.
	albatross: ({ fur, accent }) => {
		// Every length times this: as big as the eagles, the biggest of the seabirds.
		const s = 1.2;
		return [
			ball(0.18 * s, fur, 0, 0.3 * s, -0.04 * s, 1, 0.85, 1.5),
			onHead(ball(0.105 * s, fur, 0, 0.48 * s, 0.17 * s)),
			rot(cone(0.032 * s, 0.17 * s, accent, 0, 0.465 * s, 0.34 * s), Math.PI / 2 + 0.1, 0, 0),
			ball(0.016 * s, accent, 0, 0.445 * s, 0.425 * s),
			rot(cone(0.06 * s, 0.12 * s, fur, 0, 0.27 * s, -0.33 * s), -Math.PI / 2 + 0.3, 0, 0),
			...([-1, 1] as const).flatMap((side) => [
				ball(0.016 * s, COLORS.dark, side * 0.06 * s, 0.5 * s, 0.23 * s),
				tube(
					0.018 * s,
					0.14 * s,
					ARCTIC_DETAILS.albatross.legs,
					side * 0.07 * s,
					0.07 * s,
					0.02 * s
				),
				box(
					0.07 * s,
					0.014 * s,
					0.09 * s,
					ARCTIC_DETAILS.albatross.legs,
					side * 0.07 * s,
					0.007 * s,
					0.05 * s
				)
			]),
			...wings(0.15 * s, 0.36 * s, (side) => [
				ball(0.1 * s, fur, side * 0.17 * s, 0.35 * s, -0.14 * s, 0.22, 0.45, 2.7),
				ball(0.06 * s, COLORS.dark, side * 0.175 * s, 0.35 * s, -0.45 * s, 0.2, 0.4, 1.6)
			])
		];
	},
	// Bigger than the bear and yellowish white, a long neck, a small head with small ears, a
	// black nose and big paws.
	'polar-bear': ({ fur, accent }) => [
		ball(0.4, fur, 0, 0.52, -0.06, 1, 0.92, 1.35),
		...([-1, 1] as const).flatMap((side) => [
			tube(0.1, 0.32, fur, side * 0.2, 0.16, -0.32),
			tube(0.1, 0.32, fur, side * 0.2, 0.16, 0.28),
			box(0.16, 0.05, 0.2, fur, side * 0.2, 0.025, 0.32),
			ball(0.022, accent, side * 0.07, 0.82, 0.72),
			ball(0.05, fur, side * 0.11, 0.9, 0.56)
		]),
		ball(0.22, fur, 0, 0.7, 0.4, 0.9, 0.9, 1.1),
		onHead(ball(0.17, fur, 0, 0.76, 0.6, 0.95, 0.9, 1.15)),
		ball(0.1, fur, 0, 0.72, 0.76, 0.9, 0.8, 1.1),
		ball(0.04, accent, 0, 0.75, 0.86)
	],
	// Dark brown under a long shaggy skirt that hangs almost to the ground, a paler saddle,
	// pale socks, and horns that meet in a boss on its brow and hook down past its eyes.
	'musk-ox': ({ fur, accent }) => [
		...legs(0.09, 0.32, accent, 0.15, 0.28),
		ball(0.38, fur, 0, 0.62, -0.05, 1, 0.85, 1.25),
		ball(0.27, fur, 0, 0.8, 0.14),
		ball(0.18, ARCTIC_DETAILS['musk-ox'].saddle, 0, 0.88, -0.12, 1.1, 0.42, 1.2),
		...Array.from({ length: 14 }, (_, i) => {
			const a = (i / 14) * Math.PI * 2;
			return rot(
				cone(0.08, 0.3, fur, Math.sin(a) * 0.33, 0.3, Math.cos(a) * 0.42 - 0.04),
				Math.PI,
				0,
				0
			);
		}),
		onHead(ball(0.16, fur, 0, 0.6, 0.5, 0.9, 1, 1.1)),
		ball(0.08, ARCTIC_DETAILS['musk-ox'].muzzle, 0, 0.52, 0.64),
		ball(0.025, COLORS.dark, 0, 0.53, 0.71),
		box(0.26, 0.06, 0.1, accent, 0, 0.74, 0.47),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.02, COLORS.dark, side * 0.08, 0.62, 0.62),
			rot(cone(0.045, 0.24, accent, side * 0.17, 0.62, 0.49), 0, 0, Math.PI - side * 0.35),
			rot(cone(0.025, 0.1, accent, side * 0.24, 0.5, 0.5), 0, 0, -side * 0.6)
		])
	],
	// The Arctic's sea and fishing-hole animals (#192 wave 3), each sized as in nature within
	// its tier (the sea angel and the krill the tiniest, the blue whale the biggest of all).
	// Like Nordland's sea animals they swim with their lower 40% under the water, so each one's
	// tell is in its top 60%. The seals share a body (`sealBody`) and differ in their coats and
	// heads; the fish share one too (`fish`).
	//
	// A see-through snail with no shell, its orange-red insides showing, flapping two little
	// wings out of its sides, as an angel would.
	'sea-angel': ({ fur, accent }) => [
		ball(0.06, fur, 0, 0.13, 0, 1, 1.9, 1),
		rot(cone(0.035, 0.06, fur, 0, 0.03, 0), Math.PI, 0, 0),
		onHead(ball(0.046, fur, 0, 0.27, 0)),
		ball(0.03, accent, 0, 0.15, 0.035, 1, 1.5, 1),
		ball(0.022, accent, 0, 0.3, 0.012),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.05, fur, side * 0.095, 0.21, 0, 1.3, 0.9, 0.3), 0, 0, side * 0.5),
			ball(0.009, COLORS.dark, side * 0.018, 0.28, 0.04)
		])
	],
	// A tiny pink shrimp: big black eyes on its head, two long feelers, a bent back of
	// segments ending in a tail fan, and a row of little legs under it.
	'antarctic-krill': ({ fur, accent }) => [
		onHead(ball(0.06, fur, 0, 0.12, 0.08, 0.95, 0.9, 1.6)),
		...(
			[
				[0.0, 0.125, 0.052],
				[-0.06, 0.13, 0.046],
				[-0.11, 0.125, 0.04],
				[-0.155, 0.115, 0.033]
			] as const
		).map(([z, y, r]) => ball(r, fur, 0, y, z, 1, 0.9, 0.9)),
		rot(box(0.09, 0.012, 0.06, accent, 0, 0.11, -0.2), -0.3, 0, 0),
		...[0.1, 0.05, 0, -0.05].map((z) => ball(0.012, accent, 0, 0.075, z)),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.032, COLORS.dark, side * 0.045, 0.15, 0.16),
			ball(0.009, COLORS.white, side * 0.06, 0.162, 0.185),
			rot(box(0.006, 0.006, 0.22, fur, side * 0.025, 0.2, 0.26), -0.55, side * 0.25, 0),
			...[0.1, 0.05, 0, -0.05].map((z) => tube(0.006, 0.075, fur, side * 0.03, 0.0375, z))
		])
	],
	// A small slim fish, brown above and silver below, three little fins along its back and a
	// whisker (a barbel) hanging from its chin, as every cod has.
	'polar-cod': ({ fur, accent }) => [
		...fish(0.42, 0.14, 0.1, 0.1, fur, accent, fur),
		backFin(0.07, 0.05, fur, 0.16, 0.08, 0.4),
		backFin(0.07, 0.05, fur, 0.16, -0.01, 0.4),
		backFin(0.06, 0.045, fur, 0.15, -0.1, 0.4),
		tube(0.006, 0.05, accent, 0, 0.04, 0.17),
		...fishEyes(0.022, 0.035, 0.12, 0.15)
	],
	// A trout-like fish, olive above with pale spots, its belly red-orange and its low fins red
	// with white front edges.
	'arctic-char': ({ fur, accent }) => [
		...fish(0.62, 0.2, 0.13, 0.13, fur, accent, accent),
		...spots(10, 0.02, ARCTIC_DETAILS['arctic-char'].spots, [0.065, 0.1, 0.31], 0.13, 0, 0.1),
		backFin(0.1, 0.08, fur, 0.21, 0.04, 0.4),
		...([-1, 1] as const).map((side) =>
			rot(box(0.03, 0.022, 0.08, COLORS.white, side * 0.2, 0.011, 0.07), 0, side * 0.5, 0)
		),
		...fishEyes(0.026, 0.05, 0.16, 0.22)
	],
	// Round and lumpy, rows of knobbly bumps along its sides and back, a crest on top and a
	// sucker on its belly it holds on to the rocks with.
	lumpsucker: ({ fur, accent }) => [
		onHead(ball(0.17, fur, 0, 0.21, 0, 1, 0.95, 1.2)),
		ball(0.13, accent, 0, 0.15, 0.04, 0.95, 0.6, 1.05),
		part(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 9), accent, 0, 0.015, 0.03),
		rot(box(0.03, 0.1, 0.22, fur, 0, 0.37, -0.02), 0, 0, 0),
		(() => {
			const tail = rot(cone(0.09, 0.1, fur, 0, 0.22, -0.24), Math.PI / 2, 0, 0);
			tail.scale.x = 0.25;
			return tail;
		})(),
		...[-0.12, 0, 0.12].flatMap((z) =>
			([-1, 1] as const).flatMap((side) => [
				ball(0.022, fur, side * 0.16, 0.27, z),
				ball(0.022, fur, side * 0.1, 0.34, z)
			])
		),
		...([-1, 1] as const).map((side) =>
			rot(box(0.12, 0.02, 0.08, fur, side * 0.18, 0.01, 0.05), 0, side * 0.5, 0)
		),
		...fishEyes(0.03, 0.09, 0.26, 0.16),
		box(0.05, 0.01, 0.01, COLORS.dark, 0, 0.19, 0.2)
	],
	// The smallest seal, grey and covered in pale rings, with a small round cat's face and
	// big dark eyes.
	'ringed-seal': ({ fur, accent }) => [
		...sealBody(0.8, fur),
		...sealHead(0.8, 0.95, fur),
		...spots(9, 0.058, accent, [0.16, 0.136, 0.304], 0.144, -0.112),
		...spots(9, 0.034, fur, [0.178, 0.153, 0.322], 0.144, -0.112),
		...spots(3, 0.048, accent, [0.132, 0.132, 0.138], 0.2, 0.112, 0.3),
		...spots(3, 0.027, fur, [0.149, 0.149, 0.155], 0.2, 0.112, 0.3)
	],
	// A ghost of a fish, white and see-through (its blood has no red in it), with a long flat
	// crocodile's snout, big eyes on top and big fan fins.
	icefish: ({ fur, accent }) => [
		...fish(0.6, 0.16, 0.13, 0.11, fur, fur, accent),
		ball(0.06, fur, 0, 0.12, 0.37, 1.15, 0.45, 2.1),
		box(0.08, 0.008, 0.18, accent, 0, 0.107, 0.4),
		backFin(0.12, 0.1, accent, 0.18, 0.08, 0.3),
		backFin(0.18, 0.06, fur, 0.18, -0.1, 0.5),
		...([-1, 1] as const).map((side) =>
			rot(ball(0.08, accent, side * 0.1, 0.09, 0.06, 1, 0.2, 0.7), 0, 0, side * 0.6)
		),
		...fishEyes(0.03, 0.045, 0.17, 0.22)
	],
	// Silver, a black face, and a black horseshoe (the "harp") on its back.
	'harp-seal': ({ fur, accent }) => {
		const harp = part(
			new THREE.TorusGeometry(0.16, 0.05, 4, 12, Math.PI).rotateX(Math.PI / 2),
			accent,
			0,
			0.32,
			-0.12
		);
		harp.scale.set(1, 1, 1.7);
		return [...sealBody(1.1, fur), harp, ...sealHead(1.1, 1, accent)];
	},
	// A long blue-grey fish with dark stripes down its sides, a grumpy frowning face and big
	// front teeth sticking out of its jaws; its fin runs the whole length of its back.
	wolffish: ({ fur, accent }) => [
		...fish(1.0, 0.26, 0.22, 0.17, fur, fur, fur),
		onHead(ball(0.15, fur, 0, 0.21, 0.42, 1, 0.95, 1)),
		box(0.03, 0.07, 0.6, fur, 0, 0.31, 0.02),
		...[0.18, 0.04, -0.1, -0.24].map((z) => ball(0.5, accent, 0, 0.17, z, 0.23, 0.27, 0.05)),
		...([-1, 1] as const).flatMap((side) => [
			rot(box(0.06, 0.012, 0.012, COLORS.dark, side * 0.05, 0.31, 0.55), 0, 0, side * 0.45),
			rot(box(0.1, 0.012, 0.012, COLORS.dark, side * 0.05, 0.15, 0.56), 0, 0, -side * 0.35),
			rot(cone(0.022, 0.07, COLORS.white, side * 0.03, 0.15, 0.58), Math.PI, 0, 0),
			rot(ball(0.14, fur, side * 0.15, 0.15, 0.2, 1, 0.2, 0.7), 0, 0, side * 0.5)
		]),
		...fishEyes(0.035, 0.11, 0.28, 0.48)
	],
	// An orange crab with a round shell, eyes on stalks, small claws and very long thin legs
	// with their knees up high.
	'snow-crab': ({ fur, accent }) => [
		onHead(ball(0.18, fur, 0, 0.22, 0, 1.15, 0.5, 1)),
		ball(0.15, accent, 0, 0.19, 0.01, 1.1, 0.4, 0.95),
		...([-1, 1] as const).flatMap((side) => [
			tube(0.012, 0.1, fur, side * 0.05, 0.3, 0.13),
			ball(0.024, COLORS.white, side * 0.05, 0.35, 0.13),
			ball(0.013, COLORS.dark, side * 0.05, 0.355, 0.152),
			rot(box(0.03, 0.03, 0.14, fur, side * 0.1, 0.2, 0.22), 0, side * 0.4, 0),
			ball(0.04, fur, side * 0.14, 0.2, 0.3, 0.9, 0.8, 1.3),
			...[-0.15, -0.05, 0.05, 0.15].flatMap((z) => [
				rot(box(0.29, 0.024, 0.024, fur, side * 0.31, 0.27, z), 0, 0, side * 0.42),
				box(0.024, 0.34, 0.024, fur, side * 0.45, 0.17, z)
			])
		])
	],
	// A plump dark seal with pale spots and streaks, a small round head and a short snout
	// that looks as if it smiles.
	'weddell-seal': ({ fur, accent }) => {
		const s = 1.18;
		const smile = part(
			new THREE.TorusGeometry(0.04, 0.008, 3, 8, Math.PI).rotateZ(Math.PI),
			COLORS.dark,
			0,
			0.385 * s,
			0.47 * s
		);
		return [
			...sealBody(s, fur, 1.12),
			...sealHead(s, 0.85, fur),
			smile,
			// Silver flanks and a speckle of small pale spots, where the ringed seal has rings.
			ball(0.19 * s, accent, 0, 0.15 * s, -0.12 * s, 1.2, 0.6, 1.85),
			...spots(30, 0.022, accent, [0.2 * s * 1.12, 0.17 * s, 0.38 * s], 0.18 * s, -0.14 * s),
			...spots(8, 0.02, accent, [0.165 * s * 1.12, 0.165 * s, 0.17 * s], 0.25 * s, 0.14 * s, 0.3)
		];
	},
	// All white, with a big round bulge of a forehead (its melon), a short beak and a
	// smile, and no fin on its back.
	beluga: ({ fur }) => [
		ball(0.27, fur, 0, 0.28, -0.12, 1, 0.92, 2.2),
		onHead(ball(0.2, fur, 0, 0.42, 0.42, 1, 0.95, 1)),
		ball(0.09, fur, 0, 0.3, 0.6, 1.1, 0.7, 1),
		box(0.1, 0.012, 0.012, COLORS.dark, 0, 0.27, 0.66),
		ball(0.1, fur, 0, 0.18, -0.78, 1, 1, 1.6),
		box(0.26, 0.03, 0.16, fur, -0.13, 0.015, -1.0),
		box(0.26, 0.03, 0.16, fur, 0.13, 0.015, -1.0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.026, COLORS.dark, side * 0.17, 0.4, 0.55),
			rot(box(0.24, 0.03, 0.12, fur, side * 0.3, 0.015, 0.25), 0, side * 0.4, 0)
		])
	],
	// Grey with dark blotches, a black hood on its head and a red balloon blown out of its nose.
	'hooded-seal': ({ fur, accent }) => {
		const s = 1.35;
		return [
			...sealBody(s, fur),
			...sealHead(s, 1, fur),
			ball(0.11 * s, accent, 0, 0.5 * s, 0.33 * s, 0.85, 0.75, 1.15),
			ball(0.065 * s, ARCTIC_DETAILS['hooded-seal'].balloon, 0, 0.37 * s, 0.53 * s, 1, 1, 1.15),
			...spots(12, 0.06, accent, [0.2 * s, 0.17 * s, 0.38 * s], 0.18 * s, -0.14 * s),
			...spots(4, 0.05, accent, [0.165 * s, 0.165 * s, 0.17 * s], 0.25 * s, 0.14 * s, 0.3)
		];
	},
	// A small sleek whale, dark grey with a white belly, a pointed head, a small curved fin
	// far back, and a white band across each flipper.
	'minke-whale': ({ fur, accent }) => [
		onHead(ball(0.24, fur, 0, 0.28, -0.05, 1, 0.9, 2.6)),
		ball(0.2, accent, 0, 0.2, 0.05, 0.95, 0.6, 2.3),
		(() => {
			const head = rot(cone(0.17, 0.42, fur, 0, 0.28, 0.72), Math.PI / 2, 0, 0);
			head.scale.z = 0.75;
			return head;
		})(),
		backFin(0.16, 0.15, fur, 0.44, -0.4, 0.6),
		ball(0.09, fur, 0, 0.19, -0.75, 1, 1, 2),
		box(0.26, 0.03, 0.16, fur, -0.13, 0.015, -1.0),
		box(0.26, 0.03, 0.16, fur, 0.13, 0.015, -1.0),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.024, COLORS.dark, side * 0.2, 0.32, 0.45),
			rot(box(0.3, 0.03, 0.1, fur, side * 0.3, 0.015, 0.25), 0, side * 0.4, 0),
			rot(box(0.08, 0.034, 0.104, accent, side * 0.31, 0.017, 0.245), 0, side * 0.4, 0)
		])
	],
	// A big dark fish with a big head, a pale throat and an open mouth of sharp white teeth.
	toothfish: ({ fur, accent }) => [
		...fish(1.05, 0.32, 0.26, 0.2, fur, accent, fur),
		onHead(ball(0.19, fur, 0, 0.24, 0.42, 1, 0.95, 1)),
		ball(0.12, accent, 0, 0.13, 0.5, 1.1, 0.5, 1),
		box(0.14, 0.02, 0.1, ARCTIC_DETAILS.toothfish.mouth, 0, 0.19, 0.6),
		backFin(0.2, 0.12, fur, 0.35, 0.12, 0.5),
		backFin(0.36, 0.1, fur, 0.33, -0.22, 0.4),
		...([-1, 1] as const).flatMap((side) => [
			...[0.04, 0.09].map((x) =>
				rot(cone(0.016, 0.05, COLORS.white, side * x, 0.21, 0.6), Math.PI, 0, 0)
			),
			rot(box(0.26, 0.02, 0.14, fur, side * 0.28, 0.01, 0.2), 0, side * 0.5, 0)
		]),
		...fishEyes(0.045, 0.14, 0.32, 0.5)
	],
	// Slim and plain pale tan, no spots at all, with a long slender snout.
	'crabeater-seal': ({ fur, accent }) => {
		const s = 1.3;
		return [
			...sealBody(s, fur, 0.82),
			...sealHead(s, 0.85, fur, 1.6),
			ball(0.15 * s, accent, 0, 0.17 * s, -0.4 * s, 0.7, 0.4, 0.9)
		];
	},
	// The biggest seal of the north: a pinkish-brown giant with a wide whiskery muzzle and
	// two long white tusks hanging down from it.
	walrus: ({ fur, accent }) => {
		const s = 1.5;
		return [
			...sealBody(s, fur, 1.15),
			onHead(ball(0.15 * s, fur, 0, 0.42 * s, 0.32 * s, 1.15, 0.95, 1)),
			ball(0.1 * s, fur, 0, 0.36 * s, 0.45 * s, 1.45, 0.85, 0.85),
			...whiskers(0.13 * s, 0.36 * s, 0.53 * s),
			...([-1, 1] as const).flatMap((side) => [
				ball(0.022 * s, COLORS.dark, side * 0.09 * s, 0.49 * s, 0.43 * s),
				rot(
					cone(0.025 * s, 0.24 * s, accent, side * 0.05 * s, 0.22 * s, 0.53 * s),
					Math.PI - 0.15,
					0,
					0
				)
			])
		];
	},
	// A huge black whale with no fin on its back, a big bowed head and a white chin.
	'bowhead-whale': ({ fur, accent }) => [
		ball(0.34, fur, 0, 0.36, -0.2, 1, 0.95, 2.1),
		onHead(ball(0.32, fur, 0, 0.42, 0.45, 1, 1.05, 1.1)),
		ball(0.24, accent, 0, 0.22, 0.66, 0.95, 0.55, 0.9),
		ball(0.06, fur, 0, 0.75, 0.42, 1.4, 0.6, 1),
		ball(0.13, fur, 0, 0.22, -0.95, 1, 1, 1.6),
		box(0.34, 0.035, 0.22, fur, -0.17, 0.0175, -1.25),
		box(0.34, 0.035, 0.22, fur, 0.17, 0.0175, -1.25),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.03, COLORS.dark, side * 0.3, 0.3, 0.55),
			ball(0.012, COLORS.white, side * 0.31, 0.31, 0.57),
			rot(box(0.34, 0.035, 0.16, fur, side * 0.38, 0.0175, 0.2), 0, side * 0.4, 0)
		])
	],
	// A big slow grey-brown shark with small fins, a rounded snout, gill slits, and tiny eyes,
	// a pale worm (a parasite) hanging from each.
	'greenland-shark': ({ fur, accent }) => [
		...raised(0.08, [
			ball(0.26, fur, 0, 0.3, -0.1, 1, 0.92, 3),
			ball(0.22, accent, 0, 0.22, 0.05, 0.95, 0.55, 2.5),
			onHead(ball(0.2, fur, 0, 0.29, 0.6, 1, 0.8, 1.15)),
			backFin(0.22, 0.12, fur, 0.5, -0.3, 0.45),
			backFin(0.18, 0.1, fur, 0.44, -0.6, 0.45),
			(() => {
				const top = rot(cone(0.08, 0.36, fur, 0, 0.38, -0.98), -0.9, 0, 0);
				top.scale.x = 0.3;
				return top;
			})(),
			(() => {
				const low = rot(cone(0.06, 0.22, fur, 0, 0.2, -0.95), -2.3, 0, 0);
				low.scale.x = 0.3;
				return low;
			})(),
			box(0.04, 0.012, 0.012, COLORS.dark, 0, 0.2, 0.8),
			...([-1, 1] as const).flatMap((side) => [
				ball(0.018, COLORS.dark, side * 0.17, 0.36, 0.66),
				tube(0.008, 0.06, ARCTIC_DETAILS['greenland-shark'].parasite, side * 0.18, 0.32, 0.67),
				...[0.36, 0.31, 0.26, 0.21].map((z) =>
					box(0.01, 0.1, 0.012, COLORS.dark, side * 0.252, 0.31, z)
				)
			])
		]),
		...([-1, 1] as const).flatMap((side) => [
			rot(box(0.3, 0.03, 0.16, fur, side * 0.3, 0.015, 0.25), 0, side * 0.45, 0),
			rot(box(0.16, 0.03, 0.1, fur, side * 0.17, 0.015, -0.45), 0, side * 0.4, 0)
		])
	],
	// A grey whale covered in dark spots, with a long spiral tusk (a tooth) out of its lip.
	narwhal: ({ fur, accent }) => {
		const up = 0.12;
		const tusk = (d: number) => [0, 0.34 + d * Math.sin(up), 0.72 + d * Math.cos(up)] as const;
		const [tx, ty, tz] = tusk(0.45);
		return [
			...raised(0.06, [
				ball(0.25, fur, 0, 0.27, -0.12, 1, 0.92, 2.4),
				ball(0.21, COLORS.white, 0, 0.2, -0.02, 0.95, 0.6, 2.1),
				onHead(ball(0.2, fur, 0, 0.32, 0.5, 1, 0.95, 1.05)),
				...spots(18, 0.035, accent, [0.25, 0.23, 0.6], 0.27, -0.12),
				...spots(5, 0.03, accent, [0.2, 0.19, 0.21], 0.32, 0.5, 0.3),
				rot(cone(0.028, 0.9, COLORS.white, tx, ty, tz), Math.PI / 2 - up, 0, 0),
				...[0.1, 0.25, 0.4, 0.55, 0.7].map((d, i) => {
					const [x, y, z] = tusk(d);
					const ring = part(
						new THREE.TorusGeometry(0.028 * (1 - d / 0.9) + 0.004, 0.005, 3, 8),
						ARCTIC_DETAILS.narwhal.tuskRing,
						x,
						y,
						z
					);
					ring.rotation.set(-up + (i % 2 ? 0.35 : -0.35), 0, 0);
					return ring;
				}),
				ball(0.1, fur, 0, 0.18, -0.8, 1, 1, 1.6),
				...([-1, 1] as const).map((side) => ball(0.024, COLORS.dark, side * 0.18, 0.34, 0.6))
			]),
			box(0.26, 0.03, 0.16, fur, -0.13, 0.015, -1.0),
			box(0.26, 0.03, 0.16, fur, 0.13, 0.015, -1.0),
			...([-1, 1] as const).map((side) =>
				rot(box(0.22, 0.03, 0.1, fur, side * 0.28, 0.015, 0.25), 0, side * 0.4, 0)
			)
		];
	},
	// The biggest seal of all, brown, with a big floppy trunk of a nose hanging over its mouth.
	'elephant-seal': ({ fur, accent }) => {
		const s = 1.6;
		return [
			...sealBody(s, fur, 1.1),
			...sealHead(s, 1, fur),
			ball(0.05 * s, accent, 0, 0.4 * s, 0.47 * s, 1.1, 0.9, 1.2),
			rot(tube(0.04 * s, 0.12 * s, accent, 0, 0.33 * s, 0.53 * s), 0.35, 0, 0),
			...spots(6, 0.05 * s, accent, [0.165 * s * 1.1, 0.165 * s, 0.17 * s], 0.25 * s, 0.14 * s)
		];
	},
	// The longest animal there is: mottled blue-grey, a broad flat head, a tiny fin far back,
	// and a tall spout.
	'blue-whale': ({ fur, accent }) => [
		ball(0.3, fur, 0, 0.3, -0.25, 1, 0.9, 3.2),
		ball(0.26, accent, 0, 0.21, -0.1, 0.95, 0.55, 2.9),
		onHead(ball(0.27, fur, 0, 0.3, 0.72, 1.05, 0.65, 1.45)),
		...spots(16, 0.05, accent, [0.3, 0.27, 0.96], 0.3, -0.25),
		backFin(0.1, 0.08, fur, 0.4, -0.95, 0.7),
		ball(0.11, fur, 0, 0.18, -1.3, 1, 1, 2),
		box(0.34, 0.035, 0.2, fur, -0.17, 0.0175, -1.6),
		box(0.34, 0.035, 0.2, fur, 0.17, 0.0175, -1.6),
		...spout(0, 0.56, 0.45),
		...spout(0, 0.68, 0.45),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.028, COLORS.dark, side * 0.27, 0.3, 0.65),
			rot(box(0.32, 0.03, 0.1, fur, side * 0.36, 0.015, 0.35), 0, side * 0.4, 0)
		])
	],
	// Long and slender, grey with dark spots, and a huge reptile's head with wide-open jaws.
	'leopard-seal': ({ fur, accent }) => {
		const s = 1.5;
		return [
			...sealBody(s, fur, 0.82, 1.25),
			onHead(ball(0.17 * s, fur, 0, 0.42 * s, 0.33 * s, 1.05, 0.75, 1.35)),
			ball(0.11 * s, fur, 0, 0.44 * s, 0.53 * s, 1, 0.55, 1.4),
			rot(ball(0.1 * s, fur, 0, 0.31 * s, 0.52 * s, 0.95, 0.35, 1.4), 0.25, 0, 0),
			ball(0.08 * s, ARCTIC_DETAILS['leopard-seal'].mouth, 0, 0.37 * s, 0.54 * s, 0.9, 0.45, 1.2),
			...([-1, 1] as const).flatMap((side) => [
				ball(0.028 * s, COLORS.dark, side * 0.12 * s, 0.5 * s, 0.45 * s),
				...[0.5, 0.58, 0.66].map((z) =>
					rot(
						cone(0.01 * s, 0.035 * s, COLORS.white, side * 0.07 * s, 0.39 * s, z * s),
						Math.PI,
						0,
						0
					)
				)
			]),
			...spots(16, 0.05, accent, [0.2 * s * 0.82, 0.17 * s, 0.38 * s * 1.25], 0.18 * s, -0.14 * s),
			...spots(4, 0.045, accent, [0.165 * s * 0.82, 0.165 * s, 0.17 * s], 0.25 * s, 0.14 * s, 0.3)
		];
	}
};
