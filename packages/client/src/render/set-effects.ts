import * as THREE from 'three';
import { wornSet, type Outfit } from '@mathgame/engine';

/**
 * What a whole skin set shows round the trainer wearing it ([[PRODUCT]] §4
 * "Skins", [[DESIGN]] § Aesthetic direction): flames under the jetpack, a
 * cloud under an angel's feet, music notes over a guitar. The player's own
 * trainer (`renderer.ts`) and every other player's (`others.ts`) show it
 * alike, from the outfit alone.
 *
 * Cheap, since a school tablet may show many at once: an effect is one
 * instanced mesh, a handful of copies of one small shape, so one draw call a
 * wearer, solid (nothing blends) and casting no shadow. The shapes and the
 * two materials are made once, shared and never freed. Where each copy is
 * follows from the clock alone (`place`), so nothing is kept between frames
 * but how fast the trainer is moving. Copies come and go by growing and
 * shrinking, never by fading, which would need a material each.
 */

/** Where one copy is, about the trainer's feet; `place` fills it in. */
interface Spot {
	x: number;
	y: number;
	z: number;
	/** Turns about x, y and z, applied y first (`YXZ`): a heading, then a tilt, then a spin. */
	rx: number;
	ry: number;
	rz: number;
	sx: number;
	sy: number;
	sz: number;
}

/** What `place` may go by, beside the clock. */
interface Air {
	/** How much the trainer is moving: 0 standing, 1 on their way. */
	readonly go: number;
	/** The way behind them, as the effect lies: a unit step, scaled by `go`. */
	readonly bx: number;
	readonly bz: number;
}

export interface SetEffect {
	readonly shape: () => THREE.BufferGeometry;
	readonly count: number;
	/** The copies' colours, in turn. */
	readonly colours: readonly number[];
	/** Shines by itself, whatever the sun does: flames, stars, jewels. */
	readonly glow?: boolean;
	/** Turns with the trainer (what is fixed to their back). The rest lies still in the world. */
	readonly turns?: boolean;
	/** Copy `i` at `t` seconds. */
	readonly place: (i: number, t: number, air: Air, out: Spot) => void;
}

const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);
/** A steady number in 0..1 for `n`: the same on every screen and every frame. */
const dice = (n: number) => frac(Math.sin(n * 127.1 + 11.7) * 43758.5453);
/** Grows in and shrinks away over a life `p`, 0 to 1. */
const swell = (p: number) => Math.sin(Math.PI * p);

/** Turned to the world's fixed camera (`renderer.ts`: 50° down, 35° round), for flat shapes. */
const FACE_X = -THREE.MathUtils.degToRad(50);
const FACE_Y = THREE.MathUtils.degToRad(35);

function put(out: Spot, x: number, y: number, z: number, size: number): void {
	out.x = x;
	out.y = y;
	out.z = z;
	out.sx = out.sy = out.sz = size;
}
function turn(out: Spot, rx: number, ry: number, rz: number): void {
	out.rx = rx;
	out.ry = ry;
	out.rz = rz;
}
const faceCamera = (out: Spot, spin: number) => turn(out, FACE_X, FACE_Y, spin);

/** A flat star of `points` points, `inner` of the way in between them. */
function star(points: number, inner: number): THREE.BufferGeometry {
	const shape = new THREE.Shape();
	for (let k = 0; k < points * 2; k++) {
		const r = k % 2 === 0 ? 1 : inner;
		const a = (k / (points * 2)) * TAU + Math.PI / 2;
		if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
		else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
	}
	return new THREE.ShapeGeometry(shape);
}

/** A flat outline through `points`. */
function flat(points: readonly (readonly [number, number])[]): THREE.BufferGeometry {
	return new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
}

/** A quaver: its head, stem and flag in one outline. */
const quaver = () =>
	flat([
		[-0.75, -0.75],
		[-0.45, -1],
		[-0.05, -0.95],
		[0.15, -0.65],
		[0.15, 0.45],
		[0.75, 0.05],
		[0.7, 0.55],
		[0.15, 1],
		[-0.08, 1],
		[-0.08, -0.35],
		[-0.5, -0.38]
	]);

/** One wing of a butterfly, its root at the origin, lying flat and reaching along +x. */
const wing = () =>
	flat([
		[0, -0.25],
		[0.5, -0.8],
		[0.8, -0.45],
		[0.6, 0],
		[1, 0.55],
		[0.7, 0.95],
		[0, 0.25]
	]).rotateX(-Math.PI / 2);

/** A cat's paw print, flat on the ground, its toes towards -z. */
const paw = () => {
	const blob = (x: number, y: number, rx: number, ry: number) =>
		new THREE.Shape().absellipse(x, y, rx, ry, 0, TAU, false, 0) as THREE.Shape;
	return new THREE.ShapeGeometry(
		[
			blob(0, -0.35, 0.62, 0.5),
			blob(-0.75, 0.25, 0.23, 0.32),
			blob(-0.28, 0.65, 0.24, 0.34),
			blob(0.28, 0.65, 0.24, 0.34),
			blob(0.75, 0.25, 0.23, 0.32)
		],
		3
	).rotateX(-Math.PI / 2);
};

/**
 * Half a bat, lying flat: its body and ear at the origin, and a wing reaching along +x, three
 * points behind.
 */
const halfBat = () =>
	flat([
		[0, -0.5],
		[0.1, -0.55],
		[0.2, -0.8],
		[0.26, -0.35],
		[0.7, -0.55],
		[1.35, -0.25],
		[1.2, 0.4],
		[0.9, 0.1],
		[0.7, 0.5],
		[0.45, 0.15],
		[0.2, 0.55],
		[0, 0.5]
	]).rotateX(-Math.PI / 2);

/** Each set's effect, by the set's id (`SKIN_SETS`). */
export const SET_EFFECTS: Readonly<Record<string, SetEffect>> = {
	// Two flames under the jetpack, streaming back as they go, sparks falling off
	// them, and smoke rolling out over the ground, which shows from the front too.
	space: {
		shape: () => new THREE.IcosahedronGeometry(1, 0),
		count: 16,
		colours: [
			...[0xff7a2e, 0xff7a2e, 0xffe27a, 0xffe27a],
			...[0xffb13d, 0xff7a2e, 0xffb13d, 0xff7a2e],
			...[0xfff4e6, 0xe9e2da, 0xfff4e6, 0xe9e2da, 0xfff4e6, 0xe9e2da, 0xfff4e6, 0xe9e2da]
		],
		glow: true,
		turns: true,
		place(i, t, { go }, out) {
			const side = i % 2 === 0 ? -0.065 : 0.065;
			const lean = 0.35 + go * 0.75;
			if (i < 4) {
				const inner = i >= 2;
				const flicker = 1 + 0.22 * Math.sin(t * 23 + i * 2.1) + 0.12 * Math.sin(t * 37 + i);
				const long = (inner ? 0.11 : 0.19) * flicker * (1 + go * 0.7);
				const wide = inner ? 0.045 : 0.07;
				// The flame hangs from the nozzle: its middle is half its length down it.
				put(out, side, 0.2 - Math.cos(lean) * long, -0.17 - Math.sin(lean) * long, 1);
				turn(out, lean, 0, 0);
				out.sx = out.sz = wide;
				out.sy = long;
				return;
			}
			if (i >= 8) {
				const p = frac(t * 0.9 + i / 8);
				const a = i * 2.4;
				const r = 0.16 + p * 0.34;
				put(
					out,
					Math.cos(a) * r,
					0.05 + p * 0.1,
					Math.sin(a) * r * (1 - go * 0.6) - go * (0.2 + p * 0.5),
					0.1 * swell(p)
				);
				turn(out, 0, i, 0);
				return;
			}
			const p = frac(t * 1.5 + i / 4);
			const far = 0.2 + p * (0.22 + go * 0.4);
			put(
				out,
				side + (dice(i) - 0.5) * 0.16 * p,
				Math.max(0.02, 0.2 - Math.cos(lean) * far),
				-0.17 - Math.sin(lean) * far - p * 0.06,
				0.05 * (1 - p)
			);
			turn(out, t * 4, i, 0);
		}
	},
	// A glint of light on the armour, here and there.
	knight: {
		shape: () => star(4, 0.2),
		count: 5,
		colours: [0xffffff, 0xfff3c4],
		glow: true,
		place(i, t, _air, out) {
			const life = t * 0.75 + i / 5;
			const p = frac(life);
			const n = i + Math.floor(life) * 7;
			const a = dice(n) * TAU;
			// Held out towards the camera, so the body never hides it.
			put(
				out,
				Math.cos(a) * 0.17 + 0.13,
				0.3 + dice(n + 3) * 0.55,
				Math.sin(a) * 0.17 + 0.18,
				0.2 * Math.max(0, swell(Math.min(1, p * 1.8)))
			);
			faceCamera(out, p * 1.2);
		}
	},
	// Power rising round a hero who stands, and streaks of speed behind one who runs.
	hero: {
		shape: () => new THREE.BoxGeometry(1, 1, 1),
		count: 10,
		colours: [0xffd75e, 0xff6b4a, 0xffd75e, 0x5fb4ff],
		glow: true,
		place(i, t, { go, bx, bz }, out) {
			const p = frac(t * 1.3 + dice(i));
			const a = (i / 10) * TAU;
			const s = swell(p);
			const across = ((i % 5) - 2) * 0.09;
			// Standing: a bar of light going up. Running: the same bar laid down behind.
			const x = Math.cos(a) * 0.38 * (1 - go) + (-bz * across + bx * (0.2 + p * 0.65));
			const z = Math.sin(a) * 0.38 * (1 - go) + (bx * across + bz * (0.2 + p * 0.65));
			put(out, x, (0.08 + p * 0.75) * (1 - go) + (0.14 + dice(i + 5) * 0.55) * go, z, 1);
			turn(out, (Math.PI / 2) * go, Math.atan2(bx, bz), 0);
			out.sx = out.sz = 0.05 * s;
			out.sy = (0.26 + go * 0.2) * s;
		}
	},
	// A snowfall of their own, with a golden flake or a red one in it.
	santa: {
		shape: () => new THREE.IcosahedronGeometry(1, 0),
		count: 14,
		colours: [0xffffff, 0xcfe6f8, 0xffffff, 0xf5c84a, 0xffffff, 0xcfe6f8, 0xd63a3a],
		place(i, t, { bx, bz }, out) {
			const p = frac(t * 0.32 + i / 14);
			const a = i * 2.4 + Math.sin(t * 0.9 + i) * 0.4;
			const r = 0.2 + dice(i) * 0.32;
			put(
				out,
				Math.cos(a) * r + bx * p * 0.35,
				1.15 * (1 - p),
				Math.sin(a) * r + bz * p * 0.35,
				(0.042 + dice(i + 9) * 0.022) * Math.min(1, swell(p) * 3)
			);
			turn(out, t + i, i, 0);
		}
	},
	// Autumn leaves whirling round the feet, and after them.
	fox: {
		shape: () =>
			flat([
				[0, -1],
				[0.5, -0.2],
				[0.4, 0.4],
				[0, 1],
				[-0.4, 0.4],
				[-0.5, -0.2]
			]),
		count: 10,
		colours: [0xf08a3c, 0xe0453f, 0xffd75e, 0xc9652f, 0xffae55],
		glow: true,
		place(i, t, { bx, bz }, out) {
			const p = frac(t * 0.4 + i / 10);
			const a = t * 2.6 + i * 2.4;
			const r = 0.32 + p * 0.2;
			put(
				out,
				Math.cos(a) * r + bx * p * 0.5,
				0.06 + p * 0.5 + Math.sin(t * 3 + i) * 0.03,
				Math.sin(a) * r + bz * p * 0.5,
				0.13 * Math.min(1, swell(p) * 1.8)
			);
			turn(out, -1.1 + Math.sin(t * 5 + i) * 0.7, -a, t * 2 + i);
		}
	},
	// Gold coins leaping out of a pirate's pockets, spinning.
	pirate: {
		shape: () => new THREE.CylinderGeometry(1, 1, 0.3, 8),
		count: 7,
		colours: [0xf5c84a, 0xffdf7a, 0xe8b33c],
		place(i, t, { bx, bz }, out) {
			const life = t * 0.8 + i / 7;
			const p = frac(life);
			const a = dice(i + Math.floor(life) * 5) * TAU;
			const r = 0.16 + p * 0.36;
			put(
				out,
				Math.cos(a) * r + bx * p * 0.45,
				0.3 + 1.75 * p - 2.05 * p * p,
				Math.sin(a) * r + bz * p * 0.45,
				0.095 * Math.min(1, swell(p) * 2.5)
			);
			turn(out, t * 7 + i, a, 0);
		}
	},
	// The crown jewels, going slowly round the king or queen.
	royal: {
		shape: () => new THREE.OctahedronGeometry(1, 0),
		count: 6,
		colours: [0xe0453f, 0xffd75e, 0x4f8cf5, 0xffd75e, 0x4fcf74, 0xffd75e],
		place(i, t, { bx, bz }, out) {
			const a = (i / 6) * TAU + t * 0.9;
			const big = i % 2 === 0;
			put(
				out,
				Math.cos(a) * 0.44 + bx * 0.1,
				0.36 + Math.sin(t * 1.8 + i * 1.05) * 0.05,
				Math.sin(a) * 0.44 + bz * 0.1,
				big ? 0.1 : 0.06
			);
			out.sy *= 1.35;
			turn(out, 0, t * 1.6 + i, 0);
		}
	},
	// A little cloud to stand on, leaving wisps behind.
	angel: {
		shape: () => new THREE.IcosahedronGeometry(1, 0),
		count: 12,
		colours: [0xffffff, 0xe6f1fb, 0xffffff],
		place(i, t, { go, bx, bz }, out) {
			if (i < 8) {
				const a = (i / 8) * TAU;
				const r = 0.2 + (i % 2) * 0.05;
				const size = 0.105 + (i % 3) * 0.018 + Math.sin(t * 1.5 + i * 1.7) * 0.012;
				put(out, Math.cos(a) * r, 0.05, Math.sin(a) * r, size);
				out.sy *= 0.75;
				turn(out, 0, i, 0);
				return;
			}
			const p = frac(t * 0.8 + i / 4);
			const a = i * 1.57 + 0.6;
			const out2 = (1 - go) * (0.24 + p * 0.16);
			put(
				out,
				Math.cos(a) * out2 + bx * (0.2 + p * 0.6),
				0.06 + p * 0.12,
				Math.sin(a) * out2 + bz * (0.2 + p * 0.6),
				0.08 * swell(p)
			);
			turn(out, 0, i, 0);
		}
	},
	// Two strands of stars winding up round the wizard.
	wizard: {
		shape: () => star(5, 0.45),
		count: 12,
		colours: [0xffd75e, 0xa77bf0, 0xffd75e, 0x6cc3f0],
		glow: true,
		place(i, t, { bx, bz }, out) {
			const p = frac(t * 0.28 + Math.floor(i / 2) / 6);
			const a = p * TAU * 1.4 + t * 0.6 + (i % 2) * Math.PI;
			const r = 0.42 - p * 0.16;
			const late = (1 - p) * 0.3;
			put(
				out,
				Math.cos(a) * r + bx * late,
				0.05 + p * 0.95,
				Math.sin(a) * r + bz * late,
				0.1 * Math.min(1, swell(p) * 1.8)
			);
			faceCamera(out, t * 1.5 + i);
		}
	},
	// Confetti: a pop, then it flutters down.
	party: {
		shape: () => new THREE.BoxGeometry(1, 0.2, 0.6),
		count: 18,
		colours: [0xff8fc0, 0xffd75e, 0x4fd6cd, 0x5a93ff, 0xff6b55, 0x9be36b],
		glow: true,
		place(i, t, { bx, bz }, out) {
			// Two handfuls, thrown in turn.
			const life = t * 0.5 + (i % 2) * 0.5 + dice(i) * 0.06;
			const p = frac(life);
			const a = dice(i * 3 + Math.floor(life)) * TAU;
			const up = Math.min(1, p / 0.18);
			const fall = Math.max(0, (p - 0.18) / 0.82);
			const r = (0.12 + dice(i + 4) * 0.36) * (1 - (1 - up) * (1 - up)) + fall * 0.08;
			put(
				out,
				Math.cos(a) * r + Math.sin(t * 4 + i) * 0.04 * fall + bx * p * 0.5,
				0.5 + 0.65 * (1 - (1 - up) * (1 - up)) - 1.12 * fall,
				Math.sin(a) * r + bz * p * 0.5,
				0.085 * Math.min(1, swell(p) * 4)
			);
			turn(out, t * 5 + i, i * 2, t * 3 + i);
		}
	},
	// Butterflies who took the flowers for real ones.
	garden: {
		shape: wing,
		count: 8,
		colours: [0xf07fb0, 0xf07fb0, 0xf5c84a, 0xf5c84a, 0x6cc3f0, 0x6cc3f0, 0xffffff, 0xffffff],
		place(i, t, { bx, bz }, out) {
			const who = Math.floor(i / 2);
			const way = who % 2 === 0 ? 1 : -1;
			const a = way * t * (0.8 + who * 0.13) + who * 1.7;
			const r = 0.44 + Math.sin(t * 1.1 + who * 2) * 0.08;
			const flap = 0.25 + 0.85 * Math.abs(Math.sin(t * 9 + who));
			put(
				out,
				Math.cos(a) * r + bx * 0.2,
				0.35 + who * 0.16 + Math.sin(t * 2.3 + who * 1.9) * 0.08,
				Math.sin(a) * r + bz * 0.2,
				0.15
			);
			// The other wing is the same one turned about, both beating up.
			turn(out, 0, -a + (way > 0 ? 0 : Math.PI) + (i % 2) * Math.PI, flap);
		}
	},
	// Music in the air.
	rock: {
		shape: quaver,
		count: 6,
		colours: [0xf07fb0, 0x3d7be8, 0xf5c84a, 0x9b6bd6, 0x3cb8b0],
		glow: true,
		place(i, t, { bx, bz }, out) {
			const p = frac(t * 0.42 + i / 6);
			const a = i * 2.2 + 0.4;
			const r = 0.34 + p * 0.16;
			put(
				out,
				Math.cos(a) * r + Math.sin(t * 2.4 + i) * 0.05 + bx * p * 0.35,
				0.25 + p * 0.85,
				Math.sin(a) * r + bz * p * 0.35,
				0.15 * Math.min(1, swell(p) * 1.8)
			);
			faceCamera(out, Math.sin(t * 3.2 + i) * 0.3);
		}
	},
	// Paw prints on the ground: an unseen cat going round them, or padding after them.
	cat: {
		shape: paw,
		count: 8,
		colours: [0xff9ec4, 0xfff0f6],
		glow: true,
		place(i, t, { go, bx, bz }, out) {
			const p = frac(t * 0.45 + i / 8);
			const side = i % 2 === 0 ? 0.07 : -0.07;
			// Laid one by one, a step apart: where the cat was when it made this one.
			const a = -(Math.round(t * 0.45 - p + i / 8) * 8 - i) * 0.35;
			const r = 0.42 + side;
			const late = 0.22 + p * 0.95;
			put(
				out,
				Math.cos(a) * r * (1 - go) + bx * late - bz * side * 1.4,
				0.03,
				Math.sin(a) * r * (1 - go) + bz * late + bx * side * 1.4,
				0.105 * Math.min(1, swell(p) * 2.5)
			);
			// Toes first: along the ring, or towards the trainer.
			turn(out, 0, go > 0.5 ? Math.atan2(bx, bz) : -a, 0);
		}
	},
	// Balls juggled from hand to hand, up over the hat.
	jester: {
		shape: () => new THREE.IcosahedronGeometry(1, 1),
		count: 5,
		colours: [0xe0453f, 0xffd75e, 0x3cb8b0, 0x9b6bd6, 0xff8fc0],
		turns: true,
		place(i, t, _air, out) {
			const throws = t * 0.95 + i * 0.4;
			const p = frac(throws);
			const way = Math.floor(throws) % 2 === 0 ? 1 : -1;
			put(out, way * (p - 0.5) * 0.62, 0.34 + 3.1 * p * (1 - p), 0.24, 0.068);
			turn(out, t * 3, i, 0);
		}
	},
	// Down shaken out of the wings, rocking to the ground.
	chick: {
		shape: () =>
			flat([
				[0, -1.1],
				[0.3, -0.45],
				[0.4, 0.2],
				[0.22, 0.8],
				[0, 1],
				[-0.22, 0.8],
				[-0.4, 0.2],
				[-0.3, -0.45]
			]),
		count: 10,
		colours: [0xffe27a, 0xffffff, 0xffd043, 0xfff6cf],
		glow: true,
		place(i, t, { bx, bz }, out) {
			const life = t * 0.34 + i / 10;
			const p = frac(life);
			const a = dice(i + Math.floor(life) * 3) * TAU;
			const rock = Math.sin(t * 2.6 + i * 1.9);
			const r = 0.26 + p * 0.22;
			put(
				out,
				Math.cos(a) * r + rock * 0.07 + bx * p * 0.55,
				0.85 * (1 - p) + 0.05 + Math.abs(rock) * 0.04,
				Math.sin(a) * r + bz * p * 0.55,
				0.105 * Math.min(1, swell(p) * 2.5)
			);
			faceCamera(out, 1.2 + rock * 0.7 + i);
		}
	},
	// Painted eggs hopping about, and in a row after them: an egg, then its painted band.
	'egg-hunter': {
		shape: () => new THREE.SphereGeometry(1, 8, 6),
		count: 10,
		colours: [
			...[0x6cc3f0, 0xffffff, 0xff8fc0, 0xffe27a, 0xffd75e, 0xe0453f],
			...[0x9be36b, 0xffffff, 0xb48cf2, 0xffe27a]
		],
		place(i, t, { go, bx, bz }, out) {
			const who = Math.floor(i / 2);
			const hop = Math.abs(Math.sin(t * 5.2 - who * 0.9));
			const a = (who / 5) * TAU + t * 0.35;
			const late = 0.34 + who * 0.2;
			const side = (who % 2 === 0 ? 1 : -1) * 0.06 * go;
			// Squashed as it lands.
			const tall = 0.8 + 0.2 * Math.min(1, hop * 3);
			const x = Math.cos(a) * 0.44 * (1 - go) + bx * late - bz * side;
			const z = Math.sin(a) * 0.44 * (1 - go) + bz * late + bx * side;
			put(out, x, 0.14 * tall + hop * 0.17, z, 0.082);
			if (i % 2 === 0) out.sy = 0.145 * tall;
			else {
				out.sx = out.sz = 0.087;
				out.sy = 0.036;
			}
			turn(out, 0, who, 0);
		}
	},
	// Little pumpkins bobbing about them, three slices and a stalk each, and small
	// friendly wisps of ghost floating up.
	pumpkin: {
		shape: () => new THREE.SphereGeometry(1, 6, 5),
		count: 17,
		colours: [
			...Array.from({ length: 3 }, () => [0xf08a2c, 0xffa53d, 0xf08a2c, 0x4f8a3c]).flat(),
			...Array.from({ length: 5 }, () => 0xf4f0ff)
		],
		place(i, t, { bx, bz }, out) {
			if (i < 12) {
				const who = Math.floor(i / 4);
				const part = i % 4;
				const a = (who / 3) * TAU + t * 0.7;
				const y = 0.24 + who * 0.1 + Math.sin(t * 2 + who * 2.1) * 0.06;
				const x = Math.cos(a) * 0.46 + bx * 0.12;
				const z = Math.sin(a) * 0.46 + bz * 0.12;
				if (part === 3) {
					put(out, x, y + 0.085, z, 0.02);
					out.sy = 0.045;
				} else {
					// The slices side by side as the camera sees them.
					const off = (part - 1) * 0.05;
					put(out, x + Math.cos(FACE_Y) * off, y, z - Math.sin(FACE_Y) * off, 0.066);
					out.sy = part === 1 ? 0.082 : 0.074;
				}
				turn(out, 0, FACE_Y, 0);
				return;
			}
			const p = frac(t * 0.36 + i / 5);
			const a = i * 2.5;
			const r = 0.3 + Math.sin(t * 2.2 + i) * 0.05;
			put(
				out,
				Math.cos(a) * r + bx * p * 0.5,
				0.15 + p * 0.85,
				Math.sin(a) * r + bz * p * 0.5,
				0.06 * Math.min(1, swell(p) * 1.8)
			);
			out.sy *= 1.6;
			turn(out, 0, 0, Math.sin(t * 3 + i) * 0.35);
		}
	},
	// Bats fluttering round the hat: two wings each, as the butterflies'.
	night: {
		shape: halfBat,
		count: 10,
		colours: [0x5b3a8c, 0x5b3a8c, 0x35304a, 0x35304a, 0x7a4fb5, 0x7a4fb5],
		glow: true,
		place(i, t, { bx, bz }, out) {
			const who = Math.floor(i / 2);
			const way = who % 2 === 0 ? 1 : -1;
			const a = way * t * (1.5 + who * 0.17) + who * 1.3;
			const r = 0.42 + Math.sin(t * 1.7 + who * 2.3) * 0.1;
			const flap = -0.15 + 0.75 * Math.sin(t * 13 + who * 1.7);
			put(
				out,
				Math.cos(a) * r + bx * 0.25,
				0.42 + who * 0.13 + Math.sin(t * 3.1 + who * 1.9) * 0.07,
				Math.sin(a) * r + bz * 0.25,
				0.15
			);
			// The other wing is the same one mirrored, so both have their points behind.
			const mirror = i % 2 === 0 ? 1 : -1;
			out.sx *= mirror;
			turn(out, 0, -a + (way > 0 ? 0 : Math.PI), flap * mirror);
		}
	}
};

const SUNLIT = new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide });
const GLOWING = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const shapes = new Map<string, THREE.BufferGeometry>();

/** A scale never flat to nothing, as a copy of no size has no way up; below nought it is mirrored, and stays so. */
const thick = (s: number) => (s < 0 ? Math.min(-1e-4, s) : Math.max(1e-4, s));

/** Everything an effect draws stays inside this, however it bursts: what culls it. */
const REACH = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.4);

/** A mesh of set `id`'s effect, or null for a set with none in this build. */
function meshOf(id: string): THREE.InstancedMesh | null {
	const effect = Object.prototype.hasOwnProperty.call(SET_EFFECTS, id) ? SET_EFFECTS[id] : null;
	if (!effect) return null;
	let shape = shapes.get(id);
	if (!shape) {
		shape = effect.shape();
		shapes.set(id, shape);
	}
	const mesh = new THREE.InstancedMesh(shape, effect.glow ? GLOWING : SUNLIT, effect.count);
	const colour = new THREE.Color();
	for (let i = 0; i < effect.count; i++) {
		mesh.setColorAt(i, colour.setHex(effect.colours[i % effect.colours.length]!));
	}
	mesh.boundingSphere = REACH.clone();
	mesh.name = `set:${id}`;
	return mesh;
}

/**
 * One of each kind of effect, never seen: put in the scene as the page
 * starts, its programs are compiled then (`renderer.ts`, `warmUp`) and not on
 * the frame a friend in a whole set walks into view.
 */
export function effectSamples(): THREE.Object3D {
	const group = new THREE.Group();
	for (const id of ['space', 'santa']) {
		const mesh = meshOf(id);
		if (mesh) group.add(mesh);
	}
	group.visible = false;
	return group;
}

/** Seconds the opening burst takes, as a set goes on. */
export const BURST_SECONDS = 1.1;
/** How fast the air catches up with a trainer who starts or stops, a second. */
const GO_RATE = 7;
/** With reduced motion the effect stands still, as it is at this moment of its clock. */
const STILL = 4.4;

const spot: Spot = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 };
const node = new THREE.Object3D();
node.rotation.order = 'YXZ';

/**
 * The effect on one trainer: a child of their figure (never its first, which
 * is the rig), so it goes where they go, into the boat, onto a mount and up
 * in the air.
 */
export class SetAura {
	/** The set worn whole, and the effect of a skin power at work (`show`), which goes before it. */
	private worn: string | null = null;
	private power: string | null = null;
	/** The one of the two on screen. */
	private id: string | null = null;
	private mesh: THREE.InstancedMesh | null = null;
	private go = 0;
	/** Seconds into the opening burst, or null once it is over. */
	private burst: number | null = null;

	constructor(private readonly figure: THREE.Group) {}

	/** The set shown, or null: for tests. */
	get set(): string | null {
		return this.id;
	}

	/** They wear `outfit` now. `fresh`: they just put it on, so a set it completes opens with a burst. */
	wear(outfit: Outfit | undefined, fresh: boolean): void {
		const id = wornSet(outfit)?.id ?? null;
		if (id === this.worn) return;
		this.worn = id;
		if (this.draw() && fresh) this.burst = 0;
	}

	/** The effect a skin power shows now (`airEffect`), in the set's place, or null for none. */
	show(power: string | null): void {
		if (power === this.power) return;
		this.power = power;
		this.draw();
	}

	/** Put on screen what shows now: whether it is another effect than before. */
	private draw(): boolean {
		const id = this.power ?? this.worn;
		if (id === this.id) return false;
		this.clear();
		this.id = id;
		this.mesh = id === null ? null : meshOf(id);
		if (!this.mesh) return false;
		this.figure.add(this.mesh);
		return true;
	}

	/**
	 * This frame: `t` the clock and `dt` the frame's seconds, whether they are
	 * `moving`, how much of them is `there` (0 to 1, fading in or out). A burst
	 * waits while something covers the world (`covered`: the menu the set was
	 * put on in, the card it was won on), so the kid sees it.
	 */
	update(
		t: number,
		dt: number,
		moving: boolean,
		there: number,
		calm: boolean,
		covered = false
	): void {
		const { mesh, figure } = this;
		if (!mesh || this.id === null) return;
		const effect = SET_EFFECTS[this.id]!;
		mesh.visible = there > 0.01;
		// The figure's shadow is set for everything on it at once; an effect has none.
		mesh.castShadow = false;
		this.go += ((moving && !calm ? 1 : 0) - this.go) * Math.min(1, dt * GO_RATE);
		let b = 0;
		if (this.burst !== null && !covered) {
			this.burst += dt;
			const p = this.burst / BURST_SECONDS;
			if (p >= 1 || calm) this.burst = null;
			else b = Math.sin(Math.PI * Math.sqrt(p));
		}
		// About the trainer, who stands back towards the stern in the boat.
		mesh.position.z = figure.children[0]?.position.z ?? 0;
		const heading = figure.rotation.y;
		mesh.rotation.y = effect.turns ? 0 : -heading;
		const back = effect.turns ? 0 : heading;
		const air: Air = {
			go: this.go,
			bx: -Math.sin(back) * this.go,
			bz: -Math.cos(back) * this.go
		};
		const now = calm ? STILL : t;
		const size = Math.min(1, there) * (1 + 0.8 * b);
		for (let i = 0; i < effect.count; i++) {
			effect.place(i, now, air, spot);
			node.position.set(spot.x * (1 + 0.9 * b), spot.y * (1 + 0.25 * b), spot.z * (1 + 0.9 * b));
			node.rotation.set(spot.rx, spot.ry, spot.rz);
			node.scale.set(thick(spot.sx * size), thick(spot.sy * size), thick(spot.sz * size));
			node.updateMatrix();
			mesh.setMatrixAt(i, node.matrix);
		}
		mesh.instanceMatrix.needsUpdate = true;
	}

	/** Off the trainer; its shape and material stay for the next one. */
	dispose(): void {
		this.worn = null;
		this.power = null;
		this.clear();
	}

	private clear(): void {
		this.mesh?.removeFromParent();
		this.mesh?.dispose();
		this.mesh = null;
		this.id = null;
		this.burst = null;
	}
}
