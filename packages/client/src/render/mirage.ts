import {
	landOfSeed,
	mirageShows,
	nearestMirage,
	type GridPos,
	type WorldEdits
} from '@mathgame/engine';
import * as THREE from 'three';
import { DESERT_COLORS, TILE_COLORS } from './palette';
import { PROP_GEOMETRY } from './tiles';

/**
 * The mirage nearest the kid ([[UI_SPEC]] § Explore mode): a small oasis, see
 * through and floating a little, over the salt where something is buried. It
 * fades as they come near and returns as they walk off (the engine's
 * `mirageShows`), until somebody digs there. One is drawn at a time, one draw
 * call of a shape made once.
 *
 * With reduced motion it neither shimmers nor floats up and down.
 */

/** How far round the kid one is looked for, in tiles: past the edge of any screen. */
const LOOK = 18;
/** How much of it can be seen at its clearest. */
const CLEAREST = 0.78;
/** How high over the ground it floats. */
const FLOAT = 0.14;

/** One part of the oasis: a shape, where, how big, which way, and its colour. */
type Part = [THREE.BufferGeometry, number[], number[], number[], number];

/** The whole oasis as one shape, each part in its own colour. */
function oasis(): THREE.BufferGeometry {
	const { ball, trunk, disc } = PROP_GEOMETRY;
	const parts: Part[] = [
		[disc, [0, 0, 0], [1.9, 0.03, 1.25], [0, 0.3, 0], DESERT_COLORS.palm[1]!],
		[disc, [0.1, 0.03, 0.1], [1.35, 0.03, 0.8], [0, 0.3, 0], TILE_COLORS.water]
	];
	for (const [x, z, high] of [
		[-1.05, -0.45, 1.45],
		[0.95, -0.65, 1.2]
	] as const) {
		parts.push([
			trunk,
			[x, high / 2, z],
			[0.62, high * 2, 0.62],
			[0, 0, 0],
			DESERT_COLORS.palmTrunk
		]);
		for (let k = 0; k < 7; k++) {
			const a = (k / 7) * Math.PI * 2 + x;
			const out = [x + Math.cos(a) * 0.34, high, z + Math.sin(a) * 0.34];
			const green = DESERT_COLORS.palm[k % DESERT_COLORS.palm.length]!;
			parts.push([ball, out, [0.44, 0.06, 0.16], [0, -a, -0.35], green]);
		}
	}
	const at: number[] = [];
	const colours: number[] = [];
	const normals: number[] = [];
	const colour = new THREE.Color();
	for (const [shape, place, size, turn, hex] of parts) {
		const flat = shape.index ? shape.toNonIndexed() : shape.clone();
		flat.applyMatrix4(
			new THREE.Matrix4().compose(
				new THREE.Vector3(place[0], place[1], place[2]),
				new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])),
				new THREE.Vector3(size[0], size[1], size[2])
			)
		);
		colour.setHex(hex);
		const p = flat.getAttribute('position');
		const n = flat.getAttribute('normal');
		for (let i = 0; i < p.count; i++) {
			at.push(p.getX(i), p.getY(i), p.getZ(i));
			normals.push(n.getX(i), n.getY(i), n.getZ(i));
			colours.push(colour.r, colour.g, colour.b);
		}
		flat.dispose();
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
	geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	return geometry;
}

export class Mirage {
	readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
	private seed = 0;
	private edits: WorldEdits | null = null;
	/** The kid's tile the nearest was last looked for from, and what was found. */
	private from: GridPos | null = null;
	private spot: GridPos | null = null;
	/** How much of it shows, easing to what the distance says. */
	private shown = 0;

	constructor() {
		this.mesh = new THREE.Mesh(
			oasis(),
			// Its depth is written, so its own far side never shows through its near one.
			new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true })
		);
		this.mesh.name = 'mirage';
		this.mesh.visible = false;
	}

	/** The world it is looked for in, as `edits` leave it. */
	setWorld(seed: number, edits: WorldEdits): void {
		if (seed !== this.seed) this.shown = 0;
		this.seed = seed;
		this.edits = edits;
		this.from = null;
	}

	/** How much of it can be seen now, 0 to 1. */
	get clarity(): number {
		return this.shown;
	}

	/** This frame, the trainer drawn at (x, z), `ground` the height of the salt: `t` and `dt` in seconds. */
	update(x: number, z: number, ground: number, t: number, dt: number, calm: boolean): void {
		if (!this.edits || landOfSeed(this.seed) !== 'desert') {
			this.mesh.visible = false;
			return;
		}
		const here = { x: Math.round(x), y: Math.round(z) };
		if (!this.from || this.from.x !== here.x || this.from.y !== here.y) {
			this.from = here;
			const near = nearestMirage(this.seed, this.edits, here, LOOK);
			// Another one: it starts from nothing where it is, never flying over from the last.
			if (near && (near.x !== this.spot?.x || near.y !== this.spot?.y)) this.shown = 0;
			this.spot = near;
		}
		const want = this.spot ? mirageShows(Math.hypot(this.spot.x - x, this.spot.y - z)) : 0;
		this.shown += (want - this.shown) * Math.min(1, dt * 5);
		this.mesh.visible = this.spot !== null && this.shown > 0.01;
		if (!this.mesh.visible || !this.spot) return;
		const wave = calm ? 0 : Math.sin(t * 1.3) * 0.05;
		const shimmer = calm ? 0 : Math.sin(t * 7) * 0.02;
		this.mesh.position.set(this.spot.x + shimmer, ground + FLOAT + wave, this.spot.y);
		this.mesh.scale.set(1 + shimmer, 1 + wave * 0.8, 1);
		this.mesh.material.opacity = this.shown * CLEAREST * (calm ? 1 : 0.94 + Math.sin(t * 5) * 0.06);
	}
}
