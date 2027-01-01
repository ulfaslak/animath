import * as THREE from 'three';
import { onHead } from '../animal-hats';
import { markJoint } from '../merge';
import { COLORS, TILE_COLORS } from '../palette';
import type { SpeciesColors } from './colors';

/**
 * What the figures are made of (the conventions every figure keeps are in
 * `animals.ts`): the primitives, the limbs and bodies species share (a bird's
 * wings, a seal, a fish), and a part that moves on its own (`limb`). Each
 * land's species are built from them in a file of their own (`nordland.ts`,
 * `arctic.ts`).
 */

/** Makes a species' parts, in its colours. */
export type Builder = (c: SpeciesColors) => THREE.Object3D[];

const materials = new Map<number, THREE.MeshLambertMaterial>();
export function mat(hex: number): THREE.MeshLambertMaterial {
	let m = materials.get(hex);
	if (!m) {
		m = new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
		materials.set(hex, m);
	}
	return m;
}

export function part(
	geo: THREE.BufferGeometry,
	hex: number,
	x: number,
	y: number,
	z: number
): THREE.Mesh {
	const mesh = new THREE.Mesh(geo, mat(hex));
	mesh.position.set(x, y, z);
	mesh.castShadow = true;
	return mesh;
}
export const box = (
	w: number,
	h: number,
	d: number,
	hex: number,
	x: number,
	y: number,
	z: number
) => part(new THREE.BoxGeometry(w, h, d), hex, x, y, z);
export const cone = (r: number, h: number, hex: number, x: number, y: number, z: number) =>
	part(new THREE.ConeGeometry(r, h, 5), hex, x, y, z);
export const tube = (r: number, h: number, hex: number, x: number, y: number, z: number) =>
	part(new THREE.CylinderGeometry(r, r * 1.1, h, 6), hex, x, y, z);
/** A low-poly sphere, optionally stretched into an egg or a paddle. */
export function ball(
	r: number,
	hex: number,
	x: number,
	y: number,
	z: number,
	sx = 1,
	sy = 1,
	sz = 1
): THREE.Mesh {
	const m = part(new THREE.SphereGeometry(r, 8, 5), hex, x, y, z);
	m.scale.set(sx, sy, sz);
	return m;
}
export function rot<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number): T {
	obj.rotation.set(x, y, z);
	return obj;
}
/** Four legs of height `h` at (±dx, ±dz). */
export function legs(w: number, h: number, hex: number, dx: number, dz: number): THREE.Mesh[] {
	const out: THREE.Mesh[] = [];
	for (const sx of [-1, 1])
		for (const sz of [-1, 1]) out.push(box(w, h, w, hex, sx * dx, h / 2, sz * dz));
	return out;
}
/** A tail that rises from the rump, curls over the back and ends above it. */
export function curledTail(
	radius: number,
	thick: number,
	hex: number,
	x: number,
	y: number,
	z: number
) {
	const geo = new THREE.TorusGeometry(radius, thick, 6, 10, Math.PI * 1.5);
	geo.rotateZ(-Math.PI / 2); // start the arc at the bottom of the ring
	geo.rotateY(Math.PI / 2); // stand the ring in the x = 0 plane, arc going back then up
	return part(geo, hex, x, y, z);
}
/** A flat tail pointing back (-z): a cone laid down and squashed to a paddle. */
export function paddleTail(hex: number, x: number, y: number, z: number): THREE.Mesh {
	const tail = rot(cone(0.12, 0.34, hex, x, y, z), -Math.PI / 2, 0, 0);
	tail.scale.z = 0.4; // local z is world y after the rotation
	return tail;
}
/** One antler: a stem leaning outward with a prong forward and one back. */
export function antler(hex: number, side: -1 | 1): THREE.Mesh[] {
	return [
		rot(tube(0.025, 0.36, hex, side * 0.07, 1.28, 0.44), 0, 0, -side * 0.35),
		rot(tube(0.018, 0.18, hex, side * 0.1, 1.3, 0.5), 0.9, 0, 0),
		rot(tube(0.018, 0.18, hex, side * 0.14, 1.42, 0.4), -0.8, 0, 0)
	];
}

/** One coordinate of a Catmull-Rom curve through b and c, `t` of the way from b to c. */
function catmull(a: number, b: number, c: number, d: number, t: number): number {
	return (
		0.5 *
		(2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
	);
}

/** A curve in an upright plane: points `[out, up]`, out from where it starts and up. */
type Path = readonly (readonly [number, number])[];

/**
 * A tube tapering from `root` thick to a point (or to `tip` thick), along a
 * smooth curve through `path`, turned about y by `yaw` (0 is out along +z).
 * Built by hand, as the z's are: three.js's `TubeGeometry` would bring its
 * curve classes into the bundle.
 */
export function curvedTube(path: Path, root: number, yaw: number, tip = 0): THREE.BufferGeometry {
	const SIDES = 5;
	const PER_SPAN = 3;
	const at = (i: number) => path[Math.min(path.length - 1, Math.max(0, i))]!;
	const curve: [number, number][] = [];
	for (let i = 0; i < path.length - 1; i++) {
		const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		for (let s = 0; s < PER_SPAN; s++) {
			const t = s / PER_SPAN;
			curve.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
		}
	}
	curve.push([...at(path.length - 1)]);
	// How far along the arm each point is, for the taper.
	const along = [0];
	for (let i = 1; i < curve.length; i++) {
		const [o0, u0] = curve[i - 1]!;
		const [o1, u1] = curve[i]!;
		along.push(along[i - 1]! + Math.hypot(o1 - o0, u1 - u0));
	}
	const length = along[along.length - 1]!;
	const positions: number[] = [];
	curve.forEach(([out, up], i) => {
		// Along the arm (up and out), and the arm's own plane's normal across it: a ring round it.
		const [o0, u0] = curve[Math.max(0, i - 1)]!;
		const [o1, u1] = curve[Math.min(curve.length - 1, i + 1)]!;
		const d = Math.hypot(o1 - o0, u1 - u0) || 1;
		const r = tip + (root - tip) * (1 - along[i]! / length) ** 0.75;
		for (let k = 0; k < SIDES; k++) {
			const angle = (k / SIDES) * Math.PI * 2;
			const across = Math.cos(angle) * r;
			const inPlane = Math.sin(angle) * r;
			// The plane's normal in it, square to the arm: (up, -out) of the step along it.
			positions.push(across, up + ((o1 - o0) / d) * inPlane, out - ((u1 - u0) / d) * inPlane);
		}
	});
	const index: number[] = [];
	for (let i = 0; i < curve.length - 1; i++) {
		for (let k = 0; k < SIDES; k++) {
			const a = i * SIDES + k;
			const b = i * SIDES + ((k + 1) % SIDES);
			const c = b + SIDES;
			const d = a + SIDES;
			index.push(a, b, c, a, c, d);
		}
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setIndex(index);
	geo.rotateY(yaw);
	geo.computeVertexNormals();
	return geo;
}
/**
 * An octopus's arm along `path` from the middle, `yaw` the way it reaches:
 * its lowest point stands exactly on the ground.
 */
export function tentacle(path: Path, root: number, hex: number, yaw: number): THREE.Mesh {
	const geo = curvedTube(path, root, yaw);
	geo.computeBoundingBox();
	geo.translate(0, -geo.boundingBox!.min.y, 0);
	return part(geo, hex, 0, 0, 0);
}
/** One stream of a whale's spout, from the blowhole: up, arcing out, and falling. */
const SPOUT_STREAM = [
	[0, 0],
	[0.015, 0.12],
	[0.05, 0.2],
	[0.11, 0.22],
	[0.16, 0.18],
	[0.19, 0.11]
] as const;
/**
 * A whale's spout from the blowhole at (x, y, z): four streams of the
 * shallows' blue rising together and arcing out and down, a white drop
 * falling from each: a fountain from every side, never a cap on a stalk (a
 * mushroom).
 */
export function spout(x: number, y: number, z: number): THREE.Mesh[] {
	const [end] = SPOUT_STREAM.slice(-1);
	return Array.from({ length: 4 }, (_, i) => {
		const yaw = ((i + 0.5) * Math.PI) / 2;
		const out = end![0] + 0.02;
		return [
			part(curvedTube(SPOUT_STREAM, 0.045, yaw), TILE_COLORS.water, x, y, z),
			ball(
				0.036,
				COLORS.white,
				x + Math.sin(yaw) * out,
				y + end![1] - 0.045,
				z + Math.cos(yaw) * out
			)
		];
	}).flat();
}
/**
 * A hedgehog's spines: small cones standing out of a dome of radius `r`
 * centred at (0, `y`, `z`), each along the dome's surface, over its top and
 * sides and never across its face (+z), in rows staggered so they bristle.
 */
export function spines(hex: number, r: number, y: number, z: number): THREE.Mesh[] {
	const up = new THREE.Vector3(0, 1, 0);
	const out: THREE.Mesh[] = [];
	// Rows down from the top (`phi` from straight up), each spread over one side and
	// mirrored onto the other, so the dome is the same on both sides.
	for (const [phi, count, shift] of [
		[0.35, 2, 0.5],
		[0.8, 4, 0],
		[1.2, 5, 0.5],
		[1.5, 5, 0]
	] as const) {
		for (let i = 0; i < count; i++) {
			const theta = (Math.PI * (i + 0.25 + shift * 0.5)) / count;
			const n = new THREE.Vector3(
				Math.sin(phi) * Math.sin(theta),
				Math.cos(phi),
				Math.sin(phi) * Math.cos(theta)
			);
			if (n.z > 0.7) continue; // the face
			for (const side of [-1, 1]) {
				const dir = new THREE.Vector3(side * n.x, n.y, n.z);
				const at = r + 0.01;
				const spine = cone(0.022, 0.08, hex, dir.x * at, y + dir.y * at, z + dir.z * at);
				spine.quaternion.setFromUnitVectors(up, dir);
				out.push(spine);
			}
		}
	}
	return out;
}

/**
 * A bird's wings, hanging from shoulder joints at (±`x`, `y`, 0), named
 * `wingL` and `wingR` (`limb`), each holding what `parts` builds for its side
 * (-1 is left), placed as if the joint were not there. Turning a joint about
 * z lifts its wing out from the body; about x, it sweeps forward or back.
 */
export function wings(x: number, y: number, parts: (side: -1 | 1) => THREE.Mesh[]): THREE.Group[] {
	return ([-1, 1] as const).map((side) =>
		limb(side < 0 ? 'wingL' : 'wingR', side * x, y, parts(side))
	);
}

/**
 * A stag beetle's two jaws: the deer's antlers (`antler`), in `hex`, laid
 * forward from the front of its head and shrunk to a beetle's size.
 */
export function jaws(hex: number): THREE.Group {
	const pair = limb('jaws', 0, 1.28, [...antler(hex, -1), ...antler(hex, 1)], 0.44);
	pair.position.set(0, 0.1, 0.17);
	pair.rotation.x = 1.2;
	pair.scale.setScalar(0.6);
	return pair;
}

/**
 * An adder's zigzag: `count` short dark bars along the top of a coil of
 * radius `r` round (0, `z`), at the height `y` of its back, each turned a
 * little off the coil's line, the other way from the one before, so together
 * they zigzag round it.
 */
export function zigzag(hex: number, r: number, y: number, z: number, count: number): THREE.Mesh[] {
	const length = ((2 * Math.PI * r) / count) * 1.25;
	return Array.from({ length: count }, (_, i) => {
		const a = (i / count) * Math.PI * 2;
		const bar = box(0.014, 0.012, length, hex, Math.sin(a) * r, y, z + Math.cos(a) * r);
		bar.rotation.y = a + Math.PI / 2 + (i % 2 ? 0.55 : -0.55);
		return bar;
	});
}

/** What sets one eagle apart from the other (`eagle`). */
interface EagleLook {
	/** How much bigger than the golden eagle: every length times this. */
	size: number;
	body: number;
	/** The head and the neck. */
	head: number;
	/** The hooked beak, and how much bigger than the golden eagle's it is. */
	beak: number;
	bill: number;
	feet: number;
	/** The tail, spread square behind it, or narrowing to a point: a wedge. */
	tail: number;
	wedge: boolean;
}

/**
 * An eagle, standing with its wings half open: from shoulder joints (`wings`)
 * they reach out from its sides and a little up, to dark tips. Its body leans
 * forward over short legs, and a hooked beak juts from its head.
 */
export function eagle(look: EagleLook): THREE.Object3D[] {
	const { size: s, body, head, beak, bill, feet, tail } = look;
	const tailPart = look.wedge
		? rot(cone(0.11 * s, 0.3 * s, tail, 0, 0.2 * s, -0.3 * s), -2.2, 0, 0)
		: rot(box(0.17 * s, 0.025 * s, 0.26 * s, tail, 0, 0.19 * s, -0.3 * s), -0.6, 0, 0);
	// A wedge is a cone laid back and down, flattened into a fan.
	if (look.wedge) tailPart.scale.z = 0.25;
	return [
		...([-1, 1] as const).flatMap((side) => [
			tube(0.035 * s, 0.14 * s, body, side * 0.07 * s, 0.07 * s, 0.02 * s),
			box(0.07 * s, 0.02 * s, 0.1 * s, feet, side * 0.07 * s, 0.01 * s, 0.06 * s),
			ball(0.018 * s, COLORS.dark, side * 0.065 * s, 0.71 * s, 0.24 * s)
		]),
		rot(ball(0.19 * s, body, 0, 0.36 * s, -0.02 * s, 1, 1.2, 1.1), 0.35, 0, 0),
		tailPart,
		ball(0.12 * s, head, 0, 0.58 * s, 0.09 * s, 1, 1.1, 1),
		onHead(ball(0.115 * s, head, 0, 0.68 * s, 0.15 * s)),
		rot(
			cone(0.035 * s * bill, 0.1 * s * bill, beak, 0, 0.665 * s, (0.25 + 0.05 * bill) * s),
			Math.PI / 2,
			0,
			0
		),
		rot(
			cone(
				0.02 * s * bill,
				0.05 * s * bill,
				beak,
				0,
				(0.665 - 0.025 * bill) * s,
				(0.25 + 0.095 * bill) * s
			),
			Math.PI,
			0,
			0
		),
		...wings(0.15 * s, 0.52 * s, (side) => [
			rot(
				ball(0.18 * s, body, side * 0.24 * s, 0.54 * s, -0.05 * s, 1, 0.2, 0.8),
				0,
				0,
				side * 0.25
			),
			rot(
				ball(0.12 * s, body, side * 0.39 * s, 0.62 * s, -0.08 * s, 1, 0.2, 0.7),
				0,
				0,
				side * 0.55
			),
			rot(
				ball(0.065 * s, COLORS.dark, side * 0.47 * s, 0.7 * s, -0.1 * s, 1, 0.25, 0.8),
				0,
				0,
				side * 0.7
			)
		])
	];
}

/**
 * A moose's antler, on `side`: a short beam out and up from the back of its
 * head to a broad flat palm, a shovel tipped up at its outer edge and forward,
 * with points all round its rim.
 */
export function shovel(hex: number, side: -1 | 1): THREE.Object3D[] {
	const up = new THREE.Vector3(0, 1, 0);
	const plate = part(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 7), hex, 0, 0, 0);
	plate.scale.set(1.25, 1, 0.8);
	const palm = new THREE.Group();
	palm.add(
		plate,
		...[-1, -0.5, 0, 0.5, 1].map((a) => {
			const out = new THREE.Vector3(side * Math.cos(a), 0, Math.sin(a));
			const tine = cone(0.028, 0.12, hex, side * 0.31 * Math.cos(a), 0, 0.22 * Math.sin(a));
			tine.quaternion.setFromUnitVectors(up, out);
			return tine;
		})
	);
	palm.position.set(side * 0.37, 1.34, 0.5);
	palm.rotation.set(0.5, 0, side * 0.28);
	return [rot(tube(0.03, 0.2, hex, side * 0.11, 1.23, 0.5), -0.5, 0, -side * 0.9), palm];
}

/**
 * A jellyfish's bell: a dome `r` wide round and `r · squash` tall over a flat
 * underside, its rim at height `y`.
 */
export function jellyBell(r: number, squash: number, hex: number, y: number): THREE.Mesh[] {
	const dome = part(
		new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2),
		hex,
		0,
		y,
		0
	);
	dome.scale.y = squash;
	return [
		onHead(dome),
		part(new THREE.CylinderGeometry(r, r * 0.92, 0.03, 12), hex, 0, y - 0.015, 0)
	];
}

/**
 * `count` threads hanging from a jellyfish's rim `r` round, down to the
 * ground from `y`: thin cones, point down, a little inside the rim.
 */
export function threads(
	count: number,
	r: number,
	y: number,
	width: number,
	hex: number
): THREE.Mesh[] {
	return Array.from({ length: count }, (_, i) => {
		const a = ((i + 0.5) / count) * Math.PI * 2;
		return rot(cone(width, y, hex, Math.sin(a) * r, y / 2, Math.cos(a) * r), Math.PI, 0, 0);
	});
}

/**
 * A fin standing up out of a back: a flat triangle `h` tall over a foot `w`
 * long, its middle at (0, `y`, `z`) and its point leaning `lean` back.
 */
export function backFin(
	w: number,
	h: number,
	hex: number,
	y: number,
	z: number,
	lean: number
): THREE.Mesh {
	const geo = new THREE.ConeGeometry(w / 1.5, h, 3);
	geo.scale(0.22, 1, 1);
	geo.rotateX(-lean);
	return part(geo, hex, 0, y + (h / 2) * Math.cos(lean), z - (h / 2) * Math.sin(lean));
}

/**
 * A seal's whiskers: three pale bristles fanning out on each side of a muzzle
 * whose sides are `x` out at (`y`, `z`).
 */
export function whiskers(x: number, y: number, z: number): THREE.Mesh[] {
	return ([-1, 1] as const).flatMap((side) =>
		[-0.25, 0, 0.25].map((tilt) =>
			rot(box(0.13, 0.006, 0.006, COLORS.white, side * (x + 0.06), y, z), 0, -side * 0.35, tilt)
		)
	);
}

/**
 * Spots on a round back: `count` flat dots in `hex` over the upper part of an
 * egg of radii (rx, ry, rz) round (0, y, z), spread by the golden angle so
 * they never line up, each `size` wide.
 */
export function spots(
	count: number,
	size: number,
	hex: number,
	[rx, ry, rz]: readonly [number, number, number],
	y: number,
	z: number,
	lowest = 0.15
): THREE.Mesh[] {
	const golden = Math.PI * (3 - Math.sqrt(5));
	return Array.from({ length: count }, (_, i) => {
		// From near the top of the egg down to `lowest` of its height above the middle.
		const up = 1 - (i + 0.5) / count;
		const h = lowest + (1 - lowest) * up;
		const ring = Math.sqrt(1 - h * h);
		const a = i * golden;
		const dot = ball(
			size,
			hex,
			Math.sin(a) * ring * rx,
			y + h * ry,
			z + Math.cos(a) * ring * rz,
			1,
			0.35,
			1
		);
		// Lying on the surface: its flat side along the egg's normal there.
		dot.lookAt(
			new THREE.Vector3((Math.sin(a) * ring) / rx, h / ry, (Math.cos(a) * ring) / rz).add(
				dot.position
			)
		);
		dot.rotateX(Math.PI / 2);
		return dot;
	});
}

/**
 * A penguin's body, `s` times the Adélie's: upright, black down the back, a white belly, two
 * flippers held out a little from its sides (never wings: it does not fly), a short tail and
 * feet of `feet`. Its head is the species' own (`adelie-penguin`, `gentoo-penguin`,
 * `chinstrap`).
 */
export function penguin(s: number, fur: number, feet: number): THREE.Object3D[] {
	return [
		ball(0.15 * s, fur, 0, 0.27 * s, -0.01 * s, 1, 1.45, 0.95),
		ball(0.135 * s, COLORS.white, 0, 0.26 * s, 0.055 * s, 0.92, 1.35, 0.85),
		rot(box(0.07 * s, 0.02 * s, 0.07 * s, fur, 0, 0.05 * s, -0.15 * s), -0.6, 0, 0),
		...([-1, 1] as const).flatMap((side) => [
			rot(ball(0.05 * s, fur, side * 0.15 * s, 0.27 * s, 0, 0.3, 1.5, 0.75), 0, 0, side * 0.3),
			box(0.06 * s, 0.02 * s, 0.09 * s, feet, side * 0.06 * s, 0.01 * s, 0.06 * s)
		])
	];
}

/**
 * A seal's body, `s` times the harbour seal's, `slim` as wide and `long` as long: a long body
 * lying low and its chest raised, the front flippers flat on the ground at its sides and the
 * hind ones trailing behind. Its head is the species' own (`sealHead`, or its own parts) at
 * (0, 0.4·s, 0.3·s).
 */
export function sealBody(s: number, fur: number, slim = 1, long = 1): THREE.Mesh[] {
	return [
		ball(0.2 * s, fur, 0, 0.18 * s, -0.14 * s * long, slim, 0.85, 1.9 * long),
		ball(0.165 * s, fur, 0, 0.25 * s, 0.14 * s, slim, 1, 1.05),
		...([-1, 1] as const).flatMap((side) => [
			rot(
				ball(0.1 * s, fur, side * 0.2 * s * slim, 0.03 * s, 0.1 * s, 0.35, 0.3, 1),
				0,
				side * 0.5,
				0
			),
			rot(
				ball(0.09 * s, fur, side * 0.06 * s, 0.0225 * s, -0.6 * s * long, 0.45, 0.25, 1.1),
				0,
				side * 0.35,
				0
			)
		])
	];
}

/**
 * A seal's head on `sealBody(s)`: round, `size` times the harbour seal's, in `hex`, with a
 * muzzle `snout` times as long, a dark nose, whiskers, and big dark eyes that shine.
 */
export function sealHead(s: number, size: number, hex: number, snout = 1): THREE.Mesh[] {
	const r = 0.145 * s * size;
	const front = 0.3 * s + r * 0.95;
	return [
		onHead(ball(r, hex, 0, 0.4 * s, 0.3 * s, 1, 0.95, 1.05)),
		ball(0.07 * s * size, hex, 0, 0.36 * s, front, 1.15, 0.78, 0.8 * snout),
		ball(0.026 * s * size, COLORS.dark, 0, 0.38 * s, front + 0.055 * s * size * snout),
		...whiskers(0.05 * s * size, 0.35 * s, front + 0.03 * s * size * snout),
		...([-1, 1] as const).flatMap((side) => [
			ball(0.042 * s * size, COLORS.dark, side * r * 0.47, 0.44 * s, 0.3 * s + r * 0.76),
			ball(0.013 * s * size, COLORS.white, side * r * 0.4, 0.455 * s, 0.3 * s + r * 1.02)
		])
	];
}

/**
 * A fish `len` long, upright as it swims: its body an egg `deep` tall and `wide` across, its
 * middle `lift` over the ground, a belly of `belly` under it, a tail fin standing up behind it
 * and a fin flat on the ground on each side, which it rests on; its fins in `fin`.
 */
export function fish(
	len: number,
	deep: number,
	wide: number,
	lift: number,
	fur: number,
	belly: number,
	fin: number
): THREE.Mesh[] {
	const tail = rot(cone(deep * 0.55, len * 0.32, fin, 0, lift, -len * 0.62), Math.PI / 2, 0, 0);
	tail.scale.x = 0.2;
	return [
		onHead(ball(0.5, fur, 0, lift, 0, wide, deep, len)),
		ball(0.5, belly, 0, lift - deep * 0.14, len * 0.04, wide * 0.92, deep * 0.78, len * 0.88),
		tail,
		...([-1, 1] as const).map((side) =>
			rot(
				box(len * 0.22, 0.02, len * 0.12, fin, side * (wide * 0.5 + len * 0.08), 0.01, len * 0.08),
				0,
				side * 0.5,
				0
			)
		)
	];
}

/**
 * `parts` raised `dy` off the ground: a long animal's body, kept clear of its fins on the
 * ground, so it lies down low enough when it rests (`liePose` tips it head down).
 */
export function raised<T extends THREE.Object3D>(dy: number, parts: T[]): T[] {
	for (const p of parts) p.position.y += dy;
	return parts;
}

/** A fish's eyes, `r` wide, on each side of a head whose sides are `x` out at (`y`, `z`). */
export function fishEyes(r: number, x: number, y: number, z: number): THREE.Mesh[] {
	return ([-1, 1] as const).flatMap((side) => [
		ball(r, COLORS.white, side * x, y, z),
		ball(r * 0.55, COLORS.dark, side * (x + r * 0.45), y, z + r * 0.35)
	]);
}

/**
 * A limb hung from a joint at `(x, y, z)`: a group named `name` at the joint,
 * holding `parts` placed as if the group were not there. Turning the group
 * about x swings the limb from the joint. Merged, the joint is a bone of the
 * figure's mesh, named and placed as the group was (`merge.ts`).
 */
export function limb(name: string, x: number, y: number, parts: THREE.Mesh[], z = 0): THREE.Group {
	const joint = markJoint(new THREE.Group());
	joint.name = name;
	joint.position.set(x, y, z);
	for (const p of parts) {
		p.position.x -= x;
		p.position.y -= y;
		p.position.z -= z;
		joint.add(p);
	}
	return joint;
}

/** What `make` builds for the left side (-1) and for the right (1). */
export function both<T>(make: (side: -1 | 1) => T[]): T[] {
	return ([-1, 1] as const).flatMap(make);
}

/** `mesh` stretched along its own axes. */
export function stretched<T extends THREE.Object3D>(mesh: T, x: number, y: number, z: number): T {
	mesh.scale.set(x, y, z);
	return mesh;
}

/** `parts` moved sideways together until their middle is on x = 0: an animal that winds about. */
export function centred<T extends THREE.Object3D>(parts: T[]): T[] {
	const bounds = new THREE.Box3();
	for (const p of parts) bounds.expandByObject(p);
	const middle = (bounds.min.x + bounds.max.x) / 2;
	for (const p of parts) p.position.x -= middle;
	return parts;
}

/** A way through space, `[x, y, z]` each, `y` the height of the underside of what lies along it. */
type Way = readonly (readonly [number, number, number])[];

/** How far a five-sided ring of radius 1 reaches below its middle, as `winding` turns it. */
const RING_FOOT = Math.sin((2 * Math.PI * 4) / 5) * -1;

/**
 * A tube `r` thick along a smooth curve through `way`, a snake's body or a
 * long tail: full thickness from its start, then over the last `taper` of its
 * length down to a point. Where the way's `y` is 0 it lies exactly on the
 * ground, however thin it is there. Given several colours it is cut into
 * `bands` rings of them in turn.
 */
export function winding(
	way: Way,
	r: number,
	colors: number | readonly number[],
	{ taper = 0.45, bands = 1 }: { taper?: number; bands?: number } = {}
): THREE.Mesh[] {
	const SIDES = 5;
	const PER_SPAN = 4;
	const hexes = typeof colors === 'number' ? [colors] : colors;
	const at = (i: number) => way[Math.min(way.length - 1, Math.max(0, i))]!;
	const point = (i: number, t: number) => {
		const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		const [x, y, z] = [0, 1, 2].map((k) => catmull(a[k]!, b[k]!, c[k]!, d[k]!, t));
		// A curve rounds past its points: never down through the ground.
		return new THREE.Vector3(x!, Math.max(0, y!), z!);
	};
	const curve: THREE.Vector3[] = [];
	for (let i = 0; i < way.length - 1; i++)
		for (let s = 0; s < PER_SPAN; s++) curve.push(point(i, s / PER_SPAN));
	curve.push(new THREE.Vector3(...at(way.length - 1)));
	const along = [0];
	for (let i = 1; i < curve.length; i++)
		along.push(along[i - 1]! + curve[i]!.distanceTo(curve[i - 1]!));
	const length = along[along.length - 1]!;
	const rings = curve.map((p, i) => {
		const left = 1 - along[i]! / length;
		const radius = r * (taper > 0 ? Math.min(1, left / taper) : 1);
		const ahead = curve[Math.min(curve.length - 1, i + 1)]!.clone()
			.sub(curve[Math.max(0, i - 1)]!)
			.normalize();
		// Square to the way and level, then square to both: straight up where the way is level.
		const side = new THREE.Vector3(0, 1, 0).cross(ahead);
		if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
		side.normalize();
		const up = ahead.clone().cross(side);
		return Array.from({ length: SIDES }, (_, k) => {
			const a = (k / SIDES) * Math.PI * 2;
			return p
				.clone()
				.addScaledVector(side, Math.cos(a) * radius)
				.addScaledVector(up, Math.sin(a) * radius)
				.add(new THREE.Vector3(0, radius * RING_FOOT, 0));
		});
	});
	const last = curve.length - 1;
	return Array.from({ length: bands }, (_, band) => {
		const from = Math.round((band / bands) * last);
		const to = Math.round(((band + 1) / bands) * last);
		const positions = rings.slice(from, to + 1).flatMap((ring) => ring.flatMap((v) => v.toArray()));
		const index: number[] = [];
		for (let i = 0; i < to - from; i++)
			for (let k = 0; k < SIDES; k++) {
				const a = i * SIDES + k;
				const b = i * SIDES + ((k + 1) % SIDES);
				index.push(a, b, b + SIDES, a, b + SIDES, a + SIDES);
			}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
		geo.setIndex(index);
		geo.computeVertexNormals();
		return part(geo, hexes[band % hexes.length]!, 0, 0, 0);
	});
}

/** Two dark eyes `r` wide at (±`x`, `y`, `z`), each with a white glint above. */
export function eyes(r: number, x: number, y: number, z: number): THREE.Mesh[] {
	return both((side) => [
		ball(r, COLORS.dark, side * x, y, z),
		ball(r * 0.38, COLORS.white, side * x * 0.92, y + r * 0.5, z + r * 0.75)
	]);
}

/** A flat ear, a cone `r` wide and `h` tall with its middle at (`x`, `y`, `z`), its inside in `inner`, leaning out by `lean`. */
export function ears(
	r: number,
	h: number,
	hex: number,
	inner: number,
	x: number,
	y: number,
	z: number,
	lean: number
): THREE.Mesh[] {
	return both((side) => [
		stretched(rot(cone(r, h, hex, side * x, y, z), 0, 0, -side * lean), 1, 1, 0.45),
		stretched(
			rot(
				cone(r * 0.62, h * 0.72, inner, side * x, y - h * 0.06, z + r * 0.34),
				0,
				0,
				-side * lean
			),
			1,
			1,
			0.3
		)
	]);
}

/**
 * A lizard's body, `s` times a tile long without its tail: low, its legs out
 * to the sides and bent, a pale belly, and a tail along `tail` from its rump.
 * Its head is the species' own, at about (0, 0.2·s, 0.42·s).
 */
export function lizard(
	s: number,
	fur: number,
	belly: number,
	tail: Way,
	{ wide = 1, tall = 1, thick = 0.07 }: { wide?: number; tall?: number; thick?: number } = {}
): THREE.Mesh[] {
	return [
		ball(0.15 * s, fur, 0, 0.17 * s, 0.03 * s, wide, 0.72 * tall, 2),
		ball(0.14 * s, belly, 0, 0.145 * s, 0.05 * s, wide, 0.6 * tall, 1.9),
		...both((side) =>
			([0.2, -0.16] as const).flatMap((z) => [
				rot(
					box(0.16 * s, 0.06 * s, 0.075 * s, fur, side * (0.1 * wide + 0.09) * s, 0.15 * s, z * s),
					0,
					0,
					side * 0.35
				),
				box(0.055 * s, 0.15 * s, 0.065 * s, fur, side * (0.1 * wide + 0.15) * s, 0.075 * s, z * s),
				box(
					0.1 * s,
					0.03 * s,
					0.13 * s,
					fur,
					side * (0.1 * wide + 0.165) * s,
					0.015 * s,
					(z + 0.03) * s
				)
			])
		),
		...winding(tail, thick * s, fur, { taper: 0.9 })
	];
}

/**
 * A kangaroo's body, `s` times the red kangaroo's: leaning up over two great
 * thighs and long flat feet, small arms held in front. Its head is the
 * species' own, at about (0, 1.1·s, 0.2·s), and so is its tail.
 */
export function hopper(s: number, fur: number, belly: number, feet = fur): THREE.Mesh[] {
	return [
		rot(ball(0.24 * s, fur, 0, 0.5 * s, -0.08 * s, 0.95, 1.3, 1), 0.45, 0, 0),
		rot(ball(0.16 * s, fur, 0, 0.8 * s, 0.08 * s, 0.95, 1.35, 0.9), 0.25, 0, 0),
		rot(ball(0.19 * s, belly, 0, 0.53 * s, 0.03 * s, 0.85, 1.35, 0.85), 0.35, 0, 0),
		...both((side) => [
			rot(ball(0.17 * s, fur, side * 0.19 * s, 0.34 * s, -0.06 * s, 0.6, 1.15, 1.25), 0.5, 0, 0),
			rot(box(0.07 * s, 0.26 * s, 0.08 * s, feet, side * 0.2 * s, 0.17 * s, -0.12 * s), -0.5, 0, 0),
			box(0.1 * s, 0.05 * s, 0.42 * s, feet, side * 0.2 * s, 0.025 * s, 0.1 * s),
			rot(box(0.06 * s, 0.22 * s, 0.06 * s, fur, side * 0.15 * s, 0.76 * s, 0.2 * s), -0.7, 0, 0),
			ball(0.04 * s, feet, side * 0.15 * s, 0.67 * s, 0.29 * s)
		])
	];
}

/**
 * A cat's body, `s` times a lion's: a long low barrel on four legs `leg` tall
 * with big paws. Its head (`catHead`) and its tail are the species' own.
 */
export function catBody(s: number, fur: number, belly: number, leg = 0.42, slim = 1): THREE.Mesh[] {
	const y = (leg + 0.14) * s;
	return [
		ball(0.22 * s, fur, 0, y, -0.04 * s, 0.85 * slim, 0.85 * slim, 1.85),
		ball(0.19 * s, belly, 0, y - 0.045 * s, 0, 0.82 * slim, 0.8 * slim, 1.8),
		ball(0.17 * s, fur, 0, y + 0.05 * s, 0.24 * s, 0.95 * slim, 1, 1),
		...both((side) =>
			([0.24, -0.3] as const).flatMap((z) => [
				box(0.09 * s, leg * s, 0.1 * s, fur, side * 0.11 * s, (leg / 2) * s, z * s),
				box(0.12 * s, 0.06 * s, 0.15 * s, belly, side * 0.11 * s, 0.03 * s, (z + 0.03) * s)
			])
		)
	];
}

/** A cat's head `r` round at (0, `y`, `z`), `wide` across: a pale muzzle, a pink nose and eyes. Its ears are its own. */
export function catHead(
	r: number,
	fur: number,
	muzzle: number,
	y: number,
	z: number,
	wide = 1
): THREE.Mesh[] {
	return [
		onHead(ball(r, fur, 0, y, z, wide, 0.95, 0.95)),
		ball(r * 0.52, muzzle, 0, y - r * 0.32, z + r * 0.74, 1.15, 0.78, 0.8),
		ball(r * 0.17, COLORS.dark, 0, y - r * 0.12, z + r * 1.14, 1.2, 0.8, 0.7),
		...eyes(r * 0.17, r * 0.42 * wide, y + r * 0.2, z + r * 0.82)
	];
}

/**
 * A hoofed animal's body: a barrel `w` wide, `h` deep and `len` long on four
 * thin legs `leg` tall, each on a dark hoof. Its neck, head and tail are its own.
 */
export function hoofed(
	w: number,
	h: number,
	len: number,
	leg: number,
	fur: number,
	belly: number,
	legHex = fur
): THREE.Mesh[] {
	const t = Math.max(0.045, w * 0.27);
	return [
		ball(0.5, fur, 0, leg + h * 0.42, 0, w, h, len),
		ball(0.5, belly, 0, leg + h * 0.34, 0.01, w * 0.94, h * 0.9, len * 0.93),
		...both((side) =>
			([1, -1] as const).flatMap((end) => [
				box(t, leg + h * 0.2, t, legHex, side * w * 0.3, (leg + h * 0.2) / 2, end * len * 0.31),
				box(t * 1.2, 0.045, t * 1.3, COLORS.dark, side * w * 0.3, 0.0225, end * len * 0.31 + 0.005)
			])
		)
	];
}

/**
 * A great running bird, its back `h` high: a shaggy body of `plumage` on two
 * long bare legs of `skin`, big feet. Its neck, head and tail are its own.
 */
export function runningBird(h: number, r: number, plumage: number, skin: number): THREE.Mesh[] {
	const belly = h - r * 1.7;
	return [
		ball(r, plumage, 0, h - r * 0.85, -0.04, 0.95, 0.85, 1.25),
		...both((side) => [
			ball(r * 0.42, plumage, side * r * 0.45, belly + r * 0.1, -0.02, 0.8, 1.1, 0.9),
			tube(0.032, belly, skin, side * r * 0.45, belly / 2, 0),
			box(0.1, 0.03, 0.2, skin, side * r * 0.45, 0.015, 0.06)
		])
	];
}

/** `parts` made `s` times as big about the ground under their middle, joints left out (they have no size). */
export function sized<T extends THREE.Object3D>(s: number, parts: T[]): T[] {
	for (const p of parts) {
		p.position.multiplyScalar(s);
		p.scale.multiplyScalar(s);
	}
	return parts;
}
