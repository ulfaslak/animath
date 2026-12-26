import * as THREE from 'three';
import { SKIN_IDS, getSkin, readOutfit, type Outfit, type SkinSlot } from '@mathgame/engine';

/**
 * How each skin looks on the trainer ([[PRODUCT]] §4 "Skins", [[DESIGN]]
 * § Aesthetic direction): a few primitives each, placed on the trainer's own
 * frame (`buildPlayerParts`: the face looks down +z, the head spans y 0.49 to
 * 0.71 and x ±0.12, the torso y 0.2 to 0.48, x ±0.14 and z ±0.085, the arms
 * hang from the shoulders at x ±0.185), merged into the trainer's one mesh
 * with the rest of it. Every skin of the engine's library has a look here
 * (`skins.test.ts`).
 *
 * A hat takes the cap's place (and the warm hat's, in The Arctic), with hair
 * under it, since the cap was all that covered the head. A shirt takes the
 * shirt's colours, body and sleeves, and may lay bands and patches over
 * them, a little proud of the cloth, and cuffs on the sleeves, which swing
 * with the arms. The face and the back add parts and take nothing away.
 */

/** A skin's parts, on the trainer's frame. */
export interface SkinParts {
	/** On the body: they move with the trainer, not with an arm. */
	body: THREE.Mesh[];
	/** On the arm at `side` (−1 left, 1 right), placed as on the body: they swing with that arm. */
	arm?: (side: -1 | 1) => THREE.Mesh[];
	/** A shirt's colours: the torso's and the sleeves'. */
	shirt?: { body: number; sleeves: number };
}

/** The skins' colours: soft and saturated, the game's own where it has one. */
const C = {
	white: 0xfbfaf6,
	fur: 0xfff4e6,
	dark: 0x2f2a28,
	black: 0x26262c,
	red: 0xd63a3a,
	coral: 0xe0553f,
	orange: 0xff9f43,
	fox: 0xe8762b,
	gold: 0xf5c84a,
	brass: 0xe8b33c,
	brassDark: 0xb8862a,
	green: 0x3aa65a,
	leaf: 0x56c271,
	pine: 0x2c7a43,
	teal: 0x3cb8b0,
	sky: 0x6cc3f0,
	blue: 0x3d7be8,
	navy: 0x2b4f9e,
	denim: 0x3d6b9a,
	purple: 0x9b6bd6,
	plum: 0x6b3fa0,
	lilac: 0xb58ad6,
	pink: 0xf07fb0,
	steel: 0xb8c0c8,
	iron: 0x8e979f,
	slate: 0x627d95,
	visor: 0x2b3a55,
	tan: 0xc9a46a,
	wood: 0xc48a52,
	brown: 0x8b5a3c,
	bark: 0x6b3f22,
	hair: 0x6b4226,
	shell: 0x3f7f4c,
	moss: 0x8cc47e
} as const;

const materials = new Map<number, THREE.MeshLambertMaterial>();

function mat(hex: number): THREE.MeshLambertMaterial {
	let m = materials.get(hex);
	if (!m) {
		m = new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
		materials.set(hex, m);
	}
	return m;
}

type Vec = readonly [number, number, number];

/** A part at `(x, y, z)`, turned by `turn` (radians about x, y, z) and stretched by `size`. */
function at(
	geometry: THREE.BufferGeometry,
	hex: number,
	[x, y, z]: Vec,
	turn: Vec = [0, 0, 0],
	size: Vec = [1, 1, 1]
): THREE.Mesh {
	const mesh = new THREE.Mesh(geometry, mat(hex));
	mesh.position.set(x, y, z);
	mesh.rotation.set(...turn);
	mesh.scale.set(...size);
	mesh.castShadow = true;
	return mesh;
}

const box = (w: number, h: number, d: number, hex: number, p: Vec, turn?: Vec) =>
	at(new THREE.BoxGeometry(w, h, d), hex, p, turn);
const ball = (r: number, hex: number, p: Vec, size?: Vec, turn?: Vec) =>
	at(new THREE.SphereGeometry(r, 8, 6), hex, p, turn, size);
const dome = (r: number, hex: number, p: Vec, size?: Vec, turn?: Vec) =>
	at(new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), hex, p, turn, size);
const cyl = (top: number, bottom: number, h: number, hex: number, p: Vec, sides = 8, turn?: Vec) =>
	at(new THREE.CylinderGeometry(top, bottom, h, sides), hex, p, turn);
const ring = (r: number, tube: number, hex: number, p: Vec, turn?: Vec) =>
	at(new THREE.TorusGeometry(r, tube, 4, 12), hex, p, turn);
const gem = (r: number, hex: number, p: Vec) => at(new THREE.OctahedronGeometry(r, 0), hex, p);

const UP = new THREE.Vector3(0, 1, 0);

/**
 * A part standing on `from` and reaching `length` along `dir`: a cone's
 * tip, a horn, a beam. The geometry's own axis is y, centred.
 */
function reach(
	geometry: THREE.BufferGeometry,
	hex: number,
	from: Vec,
	dir: Vec,
	length: number
): THREE.Mesh {
	const d = new THREE.Vector3(...dir).normalize();
	const mesh = new THREE.Mesh(geometry, mat(hex));
	mesh.quaternion.setFromUnitVectors(UP, d);
	mesh.position.set(...from).addScaledVector(d, length / 2);
	mesh.castShadow = true;
	return mesh;
}
const horn = (r: number, hex: number, from: Vec, dir: Vec, length: number, sides = 6) =>
	reach(new THREE.ConeGeometry(r, length, sides), hex, from, dir, length);
const beam = (r: number, hex: number, from: Vec, dir: Vec, length: number) =>
	reach(new THREE.CylinderGeometry(r, r, length, 5), hex, from, dir, length);

/** Where a band round the torso or a patch on it stands: a hair proud of the cloth. */
const TORSO = { w: 0.284, d: 0.174, front: 0.088, back: -0.088 };
/** A band round the torso at height `y`, `h` tall. */
const band = (h: number, hex: number, y: number) => box(TORSO.w, h, TORSO.d, hex, [0, y, 0]);
/** A band round the sleeve on `side` at height `y`. */
const cuff = (side: -1 | 1, h: number, hex: number, y: number) =>
	box(0.074, h, 0.084, hex, [side * 0.185, y, 0]);
/** A flat patch on the front (`z` > 0) or the back of the torso. */
const patch = (w: number, h: number, hex: number, x: number, y: number, z: number, turn = 0) =>
	box(w, h, 0.006, hex, [x, y, z], [0, 0, turn]);

/** The name of a hat's hair parts. */
export const HAIR = 'hair';

/** Hair, where a hat leaves the head bare: the cap was all that covered it. */
function hair(): THREE.Mesh[] {
	const parts = [
		box(0.25, 0.04, 0.23, C.hair, [0, 0.71, 0]),
		box(0.25, 0.1, 0.03, C.hair, [0, 0.65, -0.105])
	];
	// An animal in the hat has a coat of its own (`animal-hats.ts` leaves these out).
	for (const part of parts) part.name = HAIR;
	return parts;
}

const both = (f: (side: -1 | 1) => THREE.Mesh[]): THREE.Mesh[] => [...f(-1), ...f(1)];

/** Each skin's look, by id. */
const LOOKS: Readonly<Record<string, () => SkinParts>> = {
	// --- hats ----------------------------------------------------------------
	'santa-hat': () => ({
		body: [
			cyl(0.15, 0.15, 0.06, C.fur, [0, 0.73, 0], 10),
			cyl(0.07, 0.135, 0.15, C.red, [0, 0.835, 0], 8),
			horn(0.07, C.red, [0, 0.905, 0], [1, -0.2, -0.15], 0.15, 8),
			ball(0.045, C.fur, [0.15, 0.875, -0.022])
		]
	}),
	'elf-hat': () => ({
		body: [
			cyl(0.145, 0.15, 0.05, C.red, [0, 0.725, 0], 10),
			horn(0.135, C.green, [0, 0.745, 0], [0, 1, -0.55], 0.24, 8),
			ball(0.032, C.gold, [0, 0.955, -0.115])
		]
	}),
	'reindeer-antlers': () => ({
		body: [
			...hair(),
			box(0.27, 0.03, 0.05, C.brown, [0, 0.74, 0]),
			...both((s) => [
				beam(0.018, C.tan, [s * 0.09, 0.74, 0], [s * 0.4, 1, -0.1], 0.17),
				beam(0.014, C.tan, [s * 0.12, 0.81, -0.01], [s * 1, 0.5, 0], 0.08),
				beam(0.014, C.tan, [s * 0.14, 0.86, -0.02], [s * 0.2, 1, 0.3], 0.07),
				ball(0.03, C.brown, [s * 0.13, 0.66, 0], [1, 1.4, 0.6])
			])
		]
	}),
	'bobble-hat': () => ({
		body: [
			dome(0.155, C.pink, [0, 0.7, 0]),
			box(0.27, 0.06, 0.25, 0xd9609a, [0, 0.7, 0]),
			at(new THREE.IcosahedronGeometry(0.06, 0), C.white, [0, 0.87, 0])
		]
	}),
	'backwards-cap': () => ({
		body: [dome(0.15, C.coral, [0, 0.68, 0]), box(0.22, 0.03, 0.14, C.coral, [0, 0.7, -0.16])]
	}),
	'top-hat': () => ({
		body: [
			...hair(),
			cyl(0.17, 0.17, 0.025, C.black, [0, 0.725, 0], 12),
			cyl(0.11, 0.11, 0.2, C.black, [0, 0.83, 0], 10),
			cyl(0.113, 0.113, 0.04, C.red, [0, 0.76, 0], 10)
		]
	}),
	'cowboy-hat': () => ({
		body: [
			...hair(),
			cyl(0.2, 0.2, 0.025, C.wood, [0, 0.725, 0], 12),
			...both((s) => [box(0.08, 0.02, 0.3, C.wood, [s * 0.215, 0.75, 0], [0, 0, s * 0.6])]),
			cyl(0.085, 0.115, 0.13, C.wood, [0, 0.8, 0], 8),
			cyl(0.117, 0.117, 0.03, C.bark, [0, 0.755, 0], 8)
		]
	}),
	'pirate-hat': () => ({
		body: [
			dome(0.15, C.black, [0, 0.69, 0]),
			ball(0.2, C.black, [0, 0.8, 0], [1.25, 0.42, 0.55]),
			ball(0.21, C.gold, [0, 0.79, 0], [1.24, 0.3, 0.56]),
			ball(0.032, C.white, [0, 0.82, 0.105]),
			box(0.09, 0.016, 0.01, C.white, [0, 0.78, 0.112], [0, 0, 0.6]),
			box(0.09, 0.016, 0.01, C.white, [0, 0.78, 0.112], [0, 0, -0.6])
		]
	}),
	'viking-helmet': () => ({
		body: [
			dome(0.158, C.iron, [0, 0.68, 0]),
			cyl(0.16, 0.16, 0.035, C.brass, [0, 0.695, 0], 10),
			box(0.03, 0.09, 0.02, C.iron, [0, 0.645, 0.125]),
			...both((s) => [
				horn(0.035, C.fur, [s * 0.13, 0.75, 0], [s * 1, 0.6, 0], 0.11),
				horn(0.02, C.fur, [s * 0.215, 0.8, 0], [s * 0.3, 1, 0], 0.07)
			])
		]
	}),
	'wizard-hat': () => ({
		body: [
			cyl(0.2, 0.2, 0.02, C.navy, [0, 0.72, 0], 12),
			cyl(0.135, 0.135, 0.035, C.gold, [0, 0.745, 0], 10),
			horn(0.13, C.navy, [0, 0.76, 0], [0, 1, -0.25], 0.26, 8),
			gem(0.026, C.gold, [0.06, 0.82, 0.08]),
			gem(0.02, C.gold, [-0.05, 0.89, 0.02]),
			gem(0.018, C.gold, [0.03, 0.95, -0.02])
		]
	}),
	crown: () => ({
		body: [
			...hair(),
			cyl(0.135, 0.125, 0.08, C.gold, [0, 0.755, 0], 10),
			...[0, 1, 2, 3, 4].map((i) => {
				const a = (i / 5) * Math.PI * 2;
				return horn(
					0.03,
					C.gold,
					[Math.sin(a) * 0.12, 0.79, Math.cos(a) * 0.12],
					[0, 1, 0],
					0.07,
					4
				);
			}),
			gem(0.026, C.red, [0, 0.755, 0.135]),
			gem(0.02, C.blue, [0.11, 0.755, 0.08]),
			gem(0.02, C.leaf, [-0.11, 0.755, 0.08])
		]
	}),
	'party-hat': () => ({
		body: [
			...hair(),
			cyl(0.07, 0.1, 0.08, C.pink, [0, 0.77, 0], 8),
			cyl(0.04, 0.07, 0.07, C.gold, [0, 0.845, 0], 8),
			horn(0.04, C.pink, [0, 0.88, 0], [0, 1, 0], 0.08, 8),
			ball(0.035, C.teal, [0, 0.965, 0])
		]
	}),
	'chef-hat': () => ({
		body: [
			cyl(0.13, 0.13, 0.08, C.white, [0, 0.75, 0], 10),
			ball(0.16, C.white, [0, 0.86, 0], [1, 0.7, 1]),
			ball(0.09, C.white, [0.08, 0.9, 0.03]),
			ball(0.09, C.white, [-0.07, 0.91, -0.02])
		]
	}),
	'bunny-ears': () => ({
		body: [
			...hair(),
			box(0.26, 0.03, 0.05, C.pink, [0, 0.74, 0]),
			ball(0.05, C.white, [-0.06, 0.86, 0], [0.8, 2.4, 0.4], [0, 0, 0.12]),
			ball(0.03, C.pink, [-0.06, 0.86, 0.012], [0.8, 2.4, 0.4], [0, 0, 0.12]),
			ball(0.05, C.white, [0.09, 0.83, 0], [0.8, 2.4, 0.4], [0, 0, -0.6]),
			ball(0.03, C.pink, [0.09, 0.83, 0.012], [0.8, 2.4, 0.4], [0, 0, -0.6])
		]
	}),
	'knight-helmet': () => ({
		body: [
			box(0.27, 0.25, 0.25, C.steel, [0, 0.61, 0]),
			box(0.2, 0.025, 0.02, C.dark, [0, 0.62, 0.126]),
			box(0.03, 0.09, 0.02, C.iron, [0, 0.56, 0.127]),
			ball(0.06, C.red, [0, 0.79, -0.05], [0.6, 1, 2])
		]
	}),
	halo: () => ({
		body: [...hair(), ring(0.11, 0.02, C.gold, [0, 0.87, 0], [Math.PI / 2, 0, 0])]
	}),
	'space-helmet': () => ({
		body: [
			ball(0.19, C.white, [0, 0.61, 0]),
			ball(0.15, C.visor, [0, 0.625, 0.08], [1, 0.72, 0.8]),
			box(0.02, 0.06, 0.02, C.iron, [0.11, 0.8, 0]),
			ball(0.022, C.coral, [0.11, 0.84, 0])
		]
	}),
	'fox-hood': () => ({
		body: [
			dome(0.16, C.fox, [0, 0.66, -0.02]),
			box(0.27, 0.2, 0.06, C.fox, [0, 0.6, -0.11]),
			...both((s) => [
				horn(0.05, C.fox, [s * 0.08, 0.8, -0.02], [s * 0.2, 1, 0], 0.1, 4),
				horn(0.028, C.fur, [s * 0.08, 0.8, 0.008], [s * 0.2, 1, 0], 0.07, 4)
			])
		]
	}),
	'flower-crown': () => ({
		body: [
			...hair(),
			...[C.pink, C.gold, C.fur, C.lilac, C.pink, C.gold, C.fur].map((hex, i) => {
				const a = (i / 7) * Math.PI * 2;
				return ball(0.034, hex, [Math.sin(a) * 0.13, 0.74, Math.cos(a) * 0.12]);
			}),
			...[0.5, 2.3, 4.1].map((a) =>
				box(0.04, 0.012, 0.02, C.leaf, [Math.sin(a) * 0.135, 0.735, Math.cos(a) * 0.125])
			)
		]
	}),
	'propeller-cap': () => ({
		body: [
			at(
				new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI / 2, 0, Math.PI / 2),
				C.coral,
				[0, 0.68, 0]
			),
			at(
				new THREE.SphereGeometry(0.15, 8, 4, Math.PI / 2, Math.PI / 2, 0, Math.PI / 2),
				C.gold,
				[0, 0.68, 0]
			),
			at(
				new THREE.SphereGeometry(0.15, 8, 4, Math.PI, Math.PI / 2, 0, Math.PI / 2),
				C.blue,
				[0, 0.68, 0]
			),
			at(
				new THREE.SphereGeometry(0.15, 8, 4, Math.PI * 1.5, Math.PI / 2, 0, Math.PI / 2),
				C.leaf,
				[0, 0.68, 0]
			),
			box(0.2, 0.03, 0.12, C.blue, [0, 0.7, 0.16]),
			cyl(0.01, 0.01, 0.06, C.iron, [0, 0.855, 0], 5),
			box(0.24, 0.012, 0.045, C.coral, [0, 0.89, 0], [0, 0.5, 0.08]),
			ball(0.018, C.gold, [0, 0.89, 0])
		]
	}),

	// --- the face ------------------------------------------------------------
	'round-glasses': () => ({
		body: [
			ring(0.04, 0.009, C.dark, [-0.055, 0.612, 0.125]),
			ring(0.04, 0.009, C.dark, [0.055, 0.612, 0.125]),
			box(0.03, 0.01, 0.01, C.dark, [0, 0.62, 0.125]),
			...both((s) => [box(0.01, 0.01, 0.12, C.dark, [s * 0.123, 0.62, 0.065])])
		]
	}),
	sunglasses: () => ({
		body: [
			box(0.085, 0.05, 0.015, C.black, [-0.055, 0.608, 0.125]),
			box(0.085, 0.05, 0.015, C.black, [0.055, 0.608, 0.125]),
			box(0.245, 0.016, 0.016, C.black, [0, 0.634, 0.125]),
			...both((s) => [box(0.01, 0.012, 0.12, C.black, [s * 0.123, 0.63, 0.065])])
		]
	}),
	'party-glasses': () => ({
		body: [
			...both((s) => [
				cyl(0.058, 0.058, 0.012, C.gold, [s * 0.058, 0.615, 0.124], 5, [Math.PI / 2, 0, 0]),
				cyl(0.045, 0.045, 0.014, C.pink, [s * 0.058, 0.615, 0.127], 5, [Math.PI / 2, 0, 0]),
				box(0.01, 0.01, 0.12, C.gold, [s * 0.123, 0.625, 0.065])
			])
		]
	}),
	'ski-goggles': () => ({
		body: [
			box(0.25, 0.04, 0.232, C.teal, [0, 0.625, 0]),
			box(0.215, 0.08, 0.016, C.white, [0, 0.615, 0.12]),
			box(0.19, 0.06, 0.016, C.orange, [0, 0.615, 0.126])
		]
	}),
	moustache: () => ({
		body: [
			ball(0.035, C.bark, [-0.035, 0.56, 0.118], [1.35, 0.55, 0.6], [0, 0, 0.35]),
			ball(0.035, C.bark, [0.035, 0.56, 0.118], [1.35, 0.55, 0.6], [0, 0, -0.35])
		]
	}),
	'clown-nose': () => ({ body: [ball(0.036, C.coral, [0, 0.57, 0.125])] }),
	'eye-patch': () => ({
		body: [
			box(0.245, 0.014, 0.226, C.black, [0, 0.632, 0], [0, 0, -0.3]),
			box(0.06, 0.065, 0.014, C.black, [0.055, 0.61, 0.122])
		]
	}),
	'hero-mask': () => ({
		body: [
			box(0.246, 0.05, 0.226, C.coral, [0, 0.612, 0]),
			box(0.03, 0.08, 0.012, C.coral, [-0.03, 0.57, -0.12], [0, 0, 0.3]),
			box(0.03, 0.08, 0.012, C.coral, [0.03, 0.57, -0.12], [0, 0, -0.3])
		]
	}),
	'santa-beard': () => ({
		body: [
			ball(0.1, C.fur, [0, 0.51, 0.09], [1.18, 0.95, 0.5]),
			ball(0.036, C.fur, [-0.035, 0.567, 0.12], [1.3, 0.6, 0.6], [0, 0, 0.3]),
			ball(0.036, C.fur, [0.035, 0.567, 0.12], [1.3, 0.6, 0.6], [0, 0, -0.3])
		]
	}),
	monocle: () => ({
		body: [
			ring(0.04, 0.008, C.gold, [0.055, 0.612, 0.126]),
			beam(0.005, C.gold, [0.09, 0.59, 0.122], [0.15, -1, 0.1], 0.13)
		]
	}),
	'wizard-beard': () => ({
		body: [
			ball(0.09, C.steel, [0, 0.52, 0.09], [1.2, 0.8, 0.5]),
			horn(0.085, C.steel, [0, 0.5, 0.095], [0, -1, 0.12], 0.26, 6),
			ball(0.034, C.white, [-0.035, 0.567, 0.12], [1.4, 0.55, 0.6], [0, 0, 0.35]),
			ball(0.034, C.white, [0.035, 0.567, 0.12], [1.4, 0.55, 0.6], [0, 0, -0.35])
		]
	}),

	// --- shirts --------------------------------------------------------------
	'christmas-jumper': () => ({
		shirt: { body: C.red, sleeves: C.red },
		body: [
			band(0.05, C.fur, 0.42),
			band(0.025, C.fur, 0.23),
			at(
				new THREE.ConeGeometry(0.045, 0.085, 3),
				C.pine,
				[0, 0.31, TORSO.front + 0.004],
				[0, 0, 0],
				[1, 1, 0.3]
			),
			gem(0.014, C.gold, [0, 0.357, TORSO.front + 0.006])
		],
		arm: (s) => [cuff(s, 0.03, C.fur, 0.255)]
	}),
	'sailor-shirt': () => ({
		shirt: { body: C.white, sleeves: C.white },
		body: [
			band(0.022, C.navy, 0.25),
			band(0.022, C.navy, 0.31),
			band(0.022, C.navy, 0.37),
			box(0.22, 0.05, 0.03, C.navy, [0, 0.46, -0.085]),
			at(
				new THREE.ConeGeometry(0.03, 0.06, 3),
				C.coral,
				[0, 0.43, TORSO.front + 0.004],
				[Math.PI, 0, 0],
				[1, 1, 0.3]
			)
		],
		arm: (s) => [cuff(s, 0.02, C.navy, 0.3), cuff(s, 0.02, C.navy, 0.36)]
	}),
	'football-shirt': () => ({
		shirt: { body: C.green, sleeves: C.green },
		body: [
			patch(0.022, 0.1, C.white, -0.04, 0.33, TORSO.back),
			ring(0.032, 0.011, C.white, [0.03, 0.33, TORSO.back - 0.002]),
			box(0.12, 0.02, TORSO.d, C.white, [0, 0.47, 0])
		],
		arm: (s) => [cuff(s, 0.03, C.white, 0.255)]
	}),
	tuxedo: () => ({
		shirt: { body: C.black, sleeves: C.black },
		body: [
			patch(0.08, 0.27, C.white, 0, 0.34, TORSO.front),
			box(0.04, 0.035, 0.02, C.red, [-0.024, 0.455, 0.095], [0, 0, 0.3]),
			box(0.04, 0.035, 0.02, C.red, [0.024, 0.455, 0.095], [0, 0, -0.3]),
			ball(0.013, C.red, [0, 0.455, 0.1]),
			ball(0.009, C.dark, [0, 0.37, 0.092]),
			ball(0.009, C.dark, [0, 0.31, 0.092])
		],
		arm: (s) => [cuff(s, 0.025, C.white, 0.25)]
	}),
	'hero-suit': () => ({
		shirt: { body: C.blue, sleeves: C.blue },
		body: [
			box(0.1, 0.1, 0.006, C.coral, [0, 0.37, TORSO.front], [0, 0, Math.PI / 4]),
			box(0.055, 0.055, 0.006, C.gold, [0, 0.37, TORSO.front + 0.003], [0, 0, Math.PI / 4]),
			band(0.03, C.gold, 0.225)
		],
		arm: (s) => [cuff(s, 0.05, C.coral, 0.265)]
	}),
	'knight-armour': () => ({
		shirt: { body: C.steel, sleeves: C.steel },
		body: [
			patch(0.035, 0.16, C.red, 0, 0.35, TORSO.front),
			patch(0.12, 0.035, C.red, 0, 0.38, TORSO.front + 0.001),
			band(0.03, C.bark, 0.225),
			...both((s) => [dome(0.065, C.iron, [s * 0.17, 0.465, 0])])
		]
	}),
	'rainbow-shirt': () => {
		const colours = [C.purple, C.blue, C.leaf, C.gold, C.orange, C.coral];
		const h = 0.28 / colours.length;
		const y = (i: number) => 0.2 + h * (i + 0.5);
		return {
			shirt: { body: C.coral, sleeves: C.coral },
			body: colours.map((hex, i) => band(h + 0.001, hex, y(i))),
			arm: (s) =>
				colours.flatMap((hex, i) => (y(i) - h / 2 >= 0.235 ? [cuff(s, h + 0.001, hex, y(i))] : []))
		};
	},
	'lumberjack-shirt': () => ({
		shirt: { body: C.red, sleeves: C.red },
		body: [
			band(0.022, C.dark, 0.27),
			band(0.022, C.dark, 0.38),
			...both((s) => [box(0.022, 0.28, TORSO.d, C.dark, [s * 0.065, 0.34, 0])])
		],
		arm: (s) => [cuff(s, 0.022, C.dark, 0.33)]
	}),
	hoodie: () => ({
		shirt: { body: C.purple, sleeves: C.purple },
		body: [
			ball(0.11, 0x7a4fc0, [0, 0.47, -0.1], [1.25, 0.75, 0.55]),
			patch(0.16, 0.07, 0x7a4fc0, 0, 0.27, TORSO.front),
			...both((s) => [box(0.01, 0.06, 0.006, C.white, [s * 0.03, 0.42, TORSO.front + 0.002])])
		]
	}),
	'space-suit': () => ({
		shirt: { body: C.white, sleeves: C.white },
		body: [
			band(0.03, C.orange, 0.235),
			patch(0.11, 0.075, C.slate, 0, 0.38, TORSO.front),
			box(0.018, 0.018, 0.008, C.coral, [-0.03, 0.385, TORSO.front + 0.004]),
			box(0.018, 0.018, 0.008, C.leaf, [0, 0.385, TORSO.front + 0.004]),
			box(0.018, 0.018, 0.008, C.gold, [0.03, 0.385, TORSO.front + 0.004])
		],
		arm: (s) => [cuff(s, 0.03, C.orange, 0.26)]
	}),
	'golden-armour': () => ({
		shirt: { body: C.brass, sleeves: C.brass },
		body: [
			patch(0.2, 0.16, C.gold, 0, 0.37, TORSO.front),
			patch(0.2, 0.16, C.gold, 0, 0.37, TORSO.back),
			band(0.035, C.brassDark, 0.225),
			...both((s) => [dome(0.068, C.gold, [s * 0.17, 0.465, 0])]),
			gem(0.02, C.red, [0, 0.39, TORSO.front + 0.008])
		],
		arm: (s) => [cuff(s, 0.04, C.gold, 0.26)]
	}),
	'penguin-suit': () => ({
		shirt: { body: C.black, sleeves: C.black },
		body: [
			ball(0.1, C.white, [0, 0.32, 0.07], [1.15, 1.3, 0.3]),
			box(0.04, 0.025, 0.02, C.orange, [-0.022, 0.455, 0.095], [0, 0, 0.3]),
			box(0.04, 0.025, 0.02, C.orange, [0.022, 0.455, 0.095], [0, 0, -0.3])
		]
	}),
	'tiger-stripes': () => ({
		shirt: { body: 0xf28c1c, sleeves: 0xf28c1c },
		body: [
			...[TORSO.front, TORSO.back].flatMap((z) =>
				both((s) => [
					patch(0.022, 0.1, C.dark, s * 0.09, 0.4, z, s * 0.5),
					patch(0.022, 0.1, C.dark, s * 0.1, 0.28, z, s * 0.5)
				])
			),
			patch(0.02, 0.07, C.dark, 0, 0.34, TORSO.front)
		],
		arm: (s) => [cuff(s, 0.022, C.dark, 0.4), cuff(s, 0.022, C.dark, 0.3)]
	}),
	overalls: () => ({
		shirt: { body: C.gold, sleeves: C.gold },
		body: [
			band(0.09, C.denim, 0.245),
			patch(0.17, 0.13, C.denim, 0, 0.35, TORSO.front),
			...both((s) => [
				patch(0.03, 0.1, C.denim, s * 0.07, 0.43, TORSO.front + 0.001),
				patch(0.03, 0.24, C.denim, s * 0.07, 0.36, TORSO.back),
				ball(0.012, C.gold, [s * 0.07, 0.4, TORSO.front + 0.006])
			])
		]
	}),
	'fox-jumper': () => ({
		shirt: { body: C.fox, sleeves: C.fox },
		body: [ball(0.09, C.fur, [0, 0.34, 0.065], [1.05, 1.4, 0.35]), band(0.03, C.bark, 0.215)],
		arm: (s) => [cuff(s, 0.05, C.bark, 0.262)]
	}),
	'cloud-jumper': () => ({
		shirt: { body: C.sky, sleeves: C.sky },
		body: [
			...[TORSO.front, TORSO.back].flatMap((z) => [
				ball(0.04, C.white, [-0.035, 0.34, z], [1.1, 0.8, 0.3]),
				ball(0.05, C.white, [0.01, 0.355, z], [1.1, 0.9, 0.3]),
				ball(0.035, C.white, [0.055, 0.335, z], [1.1, 0.8, 0.3])
			]),
			band(0.03, C.white, 0.215)
		],
		arm: (s) => [cuff(s, 0.035, C.white, 0.255)]
	}),
	'wizard-robe': () => ({
		shirt: { body: C.navy, sleeves: C.navy },
		body: [
			// A skirt over the legs, short enough to walk in.
			cyl(0.165, 0.2, 0.13, C.navy, [0, 0.165, 0], 8),
			cyl(0.203, 0.205, 0.022, C.gold, [0, 0.105, 0], 8),
			band(0.03, C.gold, 0.235),
			gem(0.022, C.gold, [-0.06, 0.4, TORSO.front]),
			gem(0.016, C.gold, [0.065, 0.33, TORSO.front]),
			gem(0.022, C.gold, [0.05, 0.4, TORSO.back]),
			gem(0.016, C.gold, [-0.05, 0.32, TORSO.back])
		],
		arm: (s) => [cuff(s, 0.035, C.gold, 0.255)]
	}),
	'flower-shirt': () => ({
		shirt: { body: C.leaf, sleeves: C.leaf },
		body: [TORSO.front, TORSO.back].flatMap((z) =>
			(
				[
					[-0.075, 0.41, C.pink],
					[0.07, 0.37, C.white],
					[-0.03, 0.3, C.gold],
					[0.085, 0.265, C.pink]
				] as const
			).flatMap(([x, y, hex]) => [
				cyl(0.034, 0.034, 0.008, hex, [x, y, z], 5, [Math.PI / 2, 0, 0]),
				ball(0.012, hex === C.gold ? C.coral : C.gold, [x, y, z * 1.06])
			])
		),
		arm: (s) => [cuff(s, 0.03, C.pink, 0.255)]
	}),
	'rock-jacket': () => ({
		shirt: { body: C.black, sleeves: C.black },
		body: [
			patch(0.09, 0.26, C.white, 0, 0.345, TORSO.front),
			...both((s) => [
				patch(0.035, 0.12, C.iron, s * 0.055, 0.42, TORSO.front + 0.004, s * -0.35),
				box(0.09, 0.02, 0.1, C.steel, [s * 0.14, 0.488, 0])
			]),
			// A lightning bolt on the back.
			patch(0.04, 0.1, C.gold, 0.015, 0.39, TORSO.back, -0.4),
			patch(0.04, 0.1, C.gold, -0.015, 0.31, TORSO.back, -0.4),
			band(0.03, C.iron, 0.215)
		],
		arm: (s) => [cuff(s, 0.03, C.steel, 0.255)]
	}),

	// --- on the back ---------------------------------------------------------
	'red-cape': () => ({
		body: [
			box(0.3, 0.42, 0.02, C.red, [0, 0.27, -0.115], [0.14, 0, 0]),
			box(0.3, 0.04, 0.06, C.red, [0, 0.47, -0.075]),
			ball(0.022, C.gold, [0, 0.465, 0.095])
		]
	}),
	'royal-cape': () => ({
		body: [
			box(0.34, 0.45, 0.02, C.plum, [0, 0.255, -0.12], [0.16, 0, 0]),
			box(0.34, 0.035, 0.026, C.fur, [0, 0.04, -0.155], [0.16, 0, 0]),
			box(0.34, 0.06, 0.08, C.fur, [0, 0.475, -0.07]),
			...[-0.12, -0.04, 0.04, 0.12].map((x) => box(0.012, 0.02, 0.01, C.dark, [x, 0.475, -0.112])),
			ball(0.024, C.gold, [0, 0.47, 0.095])
		]
	}),
	'butterfly-wings': () => ({
		body: [
			...both((s) => [
				ball(0.12, C.pink, [s * 0.14, 0.42, -0.13], [1, 1.2, 0.1], [0, s * 0.35, s * -0.5]),
				ball(0.035, C.gold, [s * 0.17, 0.44, -0.15], [1, 1, 0.3], [0, s * 0.35, 0]),
				ball(0.08, C.lilac, [s * 0.11, 0.25, -0.12], [1, 1.2, 0.1], [0, s * 0.35, s * 0.4])
			])
		]
	}),
	'angel-wings': () => ({
		body: [
			...both((s) =>
				[0.44, 0.37, 0.3].map((y, i) =>
					ball(
						0.1,
						C.white,
						[s * (0.17 - i * 0.02), y, -0.13 - i * 0.005],
						[2 - i * 0.3, 0.6, 0.15],
						[0, s * 0.3, s * 0.4]
					)
				)
			)
		]
	}),
	'dragon-wings': () => ({
		body: [
			...both((s) => [
				beam(0.014, C.pine, [s * 0.06, 0.44, -0.1], [s * 1, 0.6, -0.4], 0.28),
				ball(0.13, C.leaf, [s * 0.18, 0.41, -0.15], [1.5, 0.85, 0.1], [0, s * 0.35, s * 0.4]),
				horn(0.016, C.pine, [s * 0.12, 0.33, -0.15], [0, -1, 0], 0.05, 4),
				horn(0.016, C.pine, [s * 0.21, 0.32, -0.18], [0, -1, 0], 0.05, 4),
				horn(0.016, C.pine, [s * 0.29, 0.36, -0.2], [s * 0.3, -1, 0], 0.05, 4)
			])
		]
	}),
	backpack: () => ({
		body: [
			box(0.22, 0.24, 0.1, C.orange, [0, 0.34, -0.135]),
			box(0.224, 0.08, 0.104, 0xd47c2a, [0, 0.43, -0.135]),
			box(0.14, 0.08, 0.03, 0xd47c2a, [0, 0.28, -0.19]),
			...both((s) => [patch(0.03, 0.26, 0xd47c2a, s * 0.07, 0.35, TORSO.front)])
		]
	}),
	jetpack: () => ({
		body: [
			box(0.16, 0.18, 0.04, C.iron, [0, 0.35, -0.105]),
			...both((s) => [
				cyl(0.055, 0.055, 0.24, C.steel, [s * 0.065, 0.35, -0.15], 8),
				horn(0.055, C.coral, [s * 0.065, 0.47, -0.15], [0, 1, 0], 0.07, 8),
				cyl(0.035, 0.045, 0.04, C.dark, [s * 0.065, 0.21, -0.15], 8),
				horn(0.035, C.orange, [s * 0.065, 0.19, -0.15], [0, -1, 0], 0.09, 6)
			])
		]
	}),
	'turtle-shell': () => ({
		body: [
			dome(0.17, C.shell, [0, 0.34, -0.085], [1, 1.1, 0.6], [-Math.PI / 2, 0, 0]),
			...(
				[
					[0, 0.35, -0.188],
					[-0.08, 0.42, -0.16],
					[0.08, 0.42, -0.16],
					[-0.08, 0.27, -0.16],
					[0.08, 0.27, -0.16]
				] as const
			).map((p) => cyl(0.038, 0.038, 0.012, C.moss, p, 6, [Math.PI / 2, 0, 0]))
		]
	}),
	'fox-tail': () => ({
		body: [
			ball(0.07, C.fox, [0, 0.24, -0.2], [1, 1, 2.1], [-0.6, 0, 0]),
			ball(0.052, C.fur, [0, 0.33, -0.315])
		]
	}),
	scarf: () => ({
		body: [
			box(0.26, 0.05, 0.19, C.coral, [0, 0.49, 0]),
			box(0.065, 0.2, 0.02, C.coral, [0.05, 0.38, -0.1], [0, 0, 0.1]),
			box(0.067, 0.02, 0.022, C.white, [0.045, 0.32, -0.1], [0, 0, 0.1]),
			box(0.067, 0.02, 0.022, C.white, [0.052, 0.38, -0.1], [0, 0, 0.1]),
			box(0.06, 0.12, 0.02, C.coral, [-0.06, 0.42, 0.098], [0, 0, -0.08]),
			box(0.062, 0.02, 0.022, C.white, [-0.06, 0.4, 0.098], [0, 0, -0.08])
		]
	}),
	guitar: () => ({
		body: [
			ball(0.085, C.wood, [0.05, 0.27, -0.13], [1, 1, 0.35]),
			ball(0.068, C.wood, [0.02, 0.37, -0.13], [1, 1, 0.35]),
			cyl(0.025, 0.025, 0.01, C.dark, [0.035, 0.32, -0.16], 8, [Math.PI / 2, 0, 0]),
			beam(0.016, C.bark, [0.0, 0.42, -0.13], [-0.3, 1, 0], 0.22),
			box(0.04, 0.05, 0.02, C.bark, [-0.075, 0.66, -0.13], [0, 0, 0.29]),
			patch(0.025, 0.34, C.dark, 0, 0.34, TORSO.front, 0.55)
		]
	}),
	balloon: () => ({
		body: [
			beam(0.004, C.white, [0.17, 0.45, -0.07], [0.02, 1, 0], 0.5),
			horn(0.02, C.coral, [0.18, 0.95, -0.07], [0, 1, 0], 0.03, 5),
			ball(0.11, C.coral, [0.18, 1.08, -0.07], [1, 1.2, 1])
		]
	}),
	'knight-shield': () => ({
		body: [
			cyl(0.17, 0.17, 0.03, C.steel, [0, 0.35, -0.115], 8, [Math.PI / 2, 0, 0]),
			cyl(0.145, 0.145, 0.034, C.red, [0, 0.35, -0.118], 8, [Math.PI / 2, 0, 0]),
			box(0.045, 0.26, 0.014, C.white, [0, 0.35, -0.136]),
			box(0.26, 0.045, 0.014, C.white, [0, 0.36, -0.136]),
			dome(0.04, C.brass, [0, 0.36, -0.14], [1, 0.8, 1], [-Math.PI / 2, 0, 0])
		]
	}),
	parrot: () => ({
		// Sitting on the shoulder, looking the way the kid looks.
		body: [
			ball(0.055, C.red, [-0.2, 0.555, -0.02], [0.9, 1.3, 0.95], [-0.2, 0, 0]),
			ball(0.044, C.red, [-0.2, 0.645, 0.005]),
			horn(0.02, C.gold, [-0.2, 0.645, 0.04], [0, -0.55, 1], 0.05, 5),
			ball(0.009, C.white, [-0.236, 0.655, 0.025]),
			ball(0.009, C.white, [-0.164, 0.655, 0.025]),
			ball(0.04, C.blue, [-0.25, 0.555, -0.03], [0.4, 1.2, 0.9], [-0.2, 0, 0]),
			ball(0.04, C.leaf, [-0.15, 0.555, -0.03], [0.4, 1.2, 0.9], [-0.2, 0, 0]),
			box(0.04, 0.15, 0.015, C.blue, [-0.2, 0.46, -0.09], [0.45, 0, 0])
		]
	})
};

/** Whether `id` is a skin this build draws. */
export function hasLook(id: string): boolean {
	return Object.prototype.hasOwnProperty.call(LOOKS, id);
}

/** The parts skin `id` adds to the trainer, or null for one this build does not have. */
export function skinParts(id: string): SkinParts | null {
	const look = hasLook(id) ? LOOKS[id] : undefined;
	return look ? look() : null;
}

/**
 * What an outfit adds to the trainer, every slot's parts together, and the
 * hat and the shirt it wears in the cap's and the shirt's place. Slots and
 * skins this build lacks draw nothing (`readOutfit`).
 */
export function outfitParts(outfit: Outfit | undefined): {
	body: THREE.Mesh[];
	arm: (side: -1 | 1) => THREE.Mesh[];
	shirt: { body: number; sleeves: number } | null;
	hat: boolean;
} {
	const worn = readOutfit(outfit);
	const looks = (Object.entries(worn) as [SkinSlot, string][])
		.map(([slot, id]) => ({ slot, parts: skinParts(id) }))
		.filter((l): l is { slot: SkinSlot; parts: SkinParts } => l.parts !== null);
	return {
		body: looks.flatMap((l) => l.parts.body),
		arm: (side) => looks.flatMap((l) => l.parts.arm?.(side) ?? []),
		shirt: looks.find((l) => l.parts.shirt)?.parts.shirt ?? null,
		hat: looks.some((l) => l.slot === 'hat')
	};
}

/**
 * The outfit's key in a figure's shape name: every slot worn with a skin of
 * this build, in the slots' order, so two trainers in the same skins share
 * one shape and any other two never do.
 */
export function outfitKey(outfit: Outfit | undefined): string {
	const worn = readOutfit(outfit);
	return Object.values(worn).join('+');
}

/** How high over a trainer's feet their name sits in the cap: just over it. */
export const HEAD_HEIGHT = 0.95;
/** Room between the top of a hat and the name over it. */
const TAG_ROOM = 0.12;
const tops = new Map<string, number>();

/**
 * How high over a trainer's feet their name sits in `outfit`: over the cap
 * (`HEAD_HEIGHT`), or over a taller hat or a balloon, so the name never
 * hides what they wear.
 */
export function tagHeight(outfit: Outfit | undefined): number {
	const key = outfitKey(outfit);
	let top = tops.get(key);
	if (top === undefined) {
		const box = new THREE.Box3();
		for (const part of outfitParts(outfit).body) {
			part.updateMatrixWorld(true);
			box.expandByObject(part);
			part.geometry.dispose();
		}
		top = box.isEmpty() ? 0 : box.max.y;
		tops.set(key, top);
	}
	return Math.max(HEAD_HEIGHT, top + TAG_ROOM);
}

/** Every skin's id this build draws, for tests: the engine's library. */
export const DRAWN_SKINS: readonly string[] = SKIN_IDS.filter(hasLook);

/** The slot `id` is worn in, or null for a skin this build does not have. */
export function slotOf(id: string): SkinSlot | null {
	return getSkin(id)?.slot ?? null;
}
