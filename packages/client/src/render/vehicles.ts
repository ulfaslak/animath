import * as THREE from 'three';
import { BUGGY_COLORS } from './palette';
import { BOX_GEOMETRY } from './tiles';

/**
 * The Desert's sandboard and dune buggy ([[UI_SPEC]] § Explore mode, "The
 * Desert's rides"), built in the trainer's own frame (figures face +z): the
 * board under their feet while they slide, the buggy round them as they
 * drive. The player's own and every other player's alike.
 *
 * Shared shapes and a handful of materials made once: nothing to free.
 */
const C = BUGGY_COLORS;

const materials = new Map<number, THREE.MeshLambertMaterial>();
function material(hex: number): THREE.MeshLambertMaterial {
	let m = materials.get(hex);
	if (!m) {
		m = new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
		materials.set(hex, m);
	}
	return m;
}

type Vec = [number, number, number];

function part(geometry: THREE.BufferGeometry, hex: number, size: Vec, at: Vec): THREE.Mesh {
	const mesh = new THREE.Mesh(geometry, material(hex));
	mesh.scale.set(...size);
	mesh.position.set(...at);
	mesh.castShadow = true;
	return mesh;
}
const box = (hex: number, size: Vec, at: Vec) => part(BOX_GEOMETRY, hex, size, at);

/** A wheel lying on its side: its axle along x. */
const WHEEL_GEOMETRY = new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2);
const DUST_GEOMETRY = new THREE.IcosahedronGeometry(0.06, 0);
const PUFFS = 6;

/** Sand thrown up behind, a puff after another: the board's and the buggy's. */
class Dust {
	private readonly puffs: THREE.Mesh[] = [];

	constructor(
		group: THREE.Group,
		private readonly back: number
	) {
		for (let i = 0; i < PUFFS; i++) {
			const puff = new THREE.Mesh(DUST_GEOMETRY, material(C.dust));
			puff.visible = false;
			this.puffs.push(puff);
			group.add(puff);
		}
	}

	/** `speed` 0 (none) to 1, `t` the clock in seconds. */
	update(speed: number, t: number): void {
		for (let i = 0; i < PUFFS; i++) {
			const puff = this.puffs[i]!;
			puff.visible = speed > 0;
			if (speed <= 0) continue;
			const p = (t * 2.6 + i / PUFFS) % 1;
			const side = i % 2 === 0 ? -0.17 : 0.17;
			puff.position.set(
				side * (1 + p * 0.6),
				0.05 + Math.sin(p * Math.PI) * 0.22 * speed,
				this.back - p * 0.5
			);
			puff.scale.setScalar(Math.max(0.01, (1 - p) * (0.7 + speed)));
		}
	}
}

/** How far over the sand a trainer stands on the board. */
export const BOARD_STAND = 0.045;

export class Sandboard {
	readonly group = new THREE.Group();
	private readonly dust: Dust;

	constructor() {
		this.group.name = 'sandboard';
		this.group.add(box(C.board, [0.27, 0.03, 0.72], [0, -0.02, 0.04]));
		this.group.add(box(C.stripe, [0.07, 0.032, 0.6], [0, -0.018, 0.04]));
		for (const [z, turn] of [
			[0.44, -0.55],
			[-0.36, 0.45]
		] as const) {
			const tip = box(C.board, [0.27, 0.03, 0.15], [0, 0.015, z]);
			tip.rotation.x = turn;
			this.group.add(tip);
		}
		this.dust = new Dust(this.group, -0.35);
		this.group.visible = false;
	}

	/** This frame: under their feet or not; `t` is the clock in seconds. */
	update(shown: boolean, t: number, calm: boolean): void {
		this.group.visible = shown;
		this.dust.update(shown && !calm ? 0.7 : 0, t);
	}
}

/** How high a trainer's feet are lifted in the buggy: they sit on its seat, their legs inside. */
export const BUGGY_SEAT = 0.1;
const WHEEL = 0.15;

export class Buggy {
	readonly group = new THREE.Group();
	private readonly wheels: THREE.Mesh[] = [];
	private readonly dust: Dust;
	/** Everything but the wheels: it shakes a little on them at speed. */
	private readonly body = new THREE.Group();
	private rolled = 0;
	private lastT = 0;

	constructor() {
		this.group.name = 'buggy';
		const add = (mesh: THREE.Mesh) => this.body.add(mesh);
		add(box(C.body, [0.44, 0.12, 0.82], [0, 0.17, 0.03]));
		// The nose, lower to the front, with two round lamps.
		const nose = box(C.body, [0.4, 0.1, 0.3], [0, 0.26, 0.3]);
		nose.rotation.x = 0.22;
		add(nose);
		for (const x of [-0.12, 0.12]) add(box(C.lamp, [0.09, 0.09, 0.05], [x, 0.24, 0.46]));
		for (const x of [-0.21, 0.21]) add(box(C.body, [0.05, 0.14, 0.34], [x, 0.28, -0.06]));
		add(box(C.seat, [0.34, 0.24, 0.07], [0, 0.34, -0.25]));
		add(box(C.engine, [0.3, 0.16, 0.14], [0, 0.28, -0.37]));
		// The bar over the seat, behind the trainer's head.
		for (const x of [-0.2, 0.2]) add(box(C.bar, [0.035, 0.46, 0.035], [x, 0.44, -0.3]));
		add(box(C.bar, [0.435, 0.035, 0.035], [0, 0.66, -0.3]));
		// A little flag on a whip at the back: a friend sees the buggy over a crest.
		add(box(C.bar, [0.015, 0.5, 0.015], [0.16, 0.6, -0.42]));
		add(box(C.flag, [0.01, 0.1, 0.16], [0.16, 0.8, -0.5]));
		const wheel = box(C.bar, [0.16, 0.03, 0.03], [0, 0.37, 0.17]);
		add(wheel);
		for (const [x, z] of [
			[-0.27, 0.3],
			[0.27, 0.3],
			[-0.28, -0.28],
			[0.28, -0.28]
		] as const) {
			const tyre = part(WHEEL_GEOMETRY, C.tyre, [0.13, WHEEL, WHEEL], [x, WHEEL, z]);
			// A hub and a bolt off its middle: the wheel is seen to turn.
			const hub = part(WHEEL_GEOMETRY, C.hub, [1.06, 0.5, 0.5], [0, 0, 0]);
			const bolt = box(C.tyre, [1.1, 0.2, 0.2], [0, 0.3, 0]);
			tyre.add(hub, bolt);
			this.wheels.push(tyre);
			this.group.add(tyre);
		}
		this.group.add(this.body);
		this.dust = new Dust(this.group, -0.45);
		this.group.visible = false;
	}

	/**
	 * This frame: round the trainer or not, `speed` from 0 (still) to 1 (the
	 * top), `going` whether it moves at all, `air` whether it is off the
	 * ground (no dust, its wheels still turning).
	 */
	update(
		shown: boolean,
		speed: number,
		going: boolean,
		air: boolean,
		t: number,
		calm: boolean
	): void {
		this.group.visible = shown;
		const dt = Math.min(0.1, Math.max(0, t - this.lastT));
		this.lastT = t;
		if (!shown) return;
		if (going) this.rolled += dt * (6 + speed * 22);
		for (const wheel of this.wheels) wheel.rotation.x = this.rolled;
		const shake = going && !air && !calm ? Math.sin(t * 46) * 0.006 * (0.5 + speed) : 0;
		this.body.position.y = shake;
		this.dust.update(going && !air && !calm ? speed : 0, t);
	}
}

/** The jet of a geyser's throw: how long it stands, and how high it goes. */
const JET_SECONDS = 0.9;
const JET_HIGH = 1.9;
const JET_GEOMETRY = new THREE.CylinderGeometry(0.2, 0.26, 1, 9).translate(0, 0.5, 0);

/** One jet of water, moved to whichever geyser throws someone: the world's only one. */
export class Jet {
	readonly group = new THREE.Group();
	private start: number | null = null;
	private readonly column: THREE.Mesh;
	private readonly drops: THREE.Mesh[] = [];

	constructor() {
		this.group.name = 'jet';
		this.column = new THREE.Mesh(JET_GEOMETRY, material(C.jet));
		this.group.add(this.column);
		for (let i = 0; i < 9; i++) {
			const drop = new THREE.Mesh(DUST_GEOMETRY, material(i % 3 ? C.jetPale : C.jet));
			this.drops.push(drop);
			this.group.add(drop);
		}
		this.group.visible = false;
	}

	/** Up it goes, from the ground at (x, y, z). */
	burst(x: number, y: number, z: number): void {
		this.group.position.set(x, y, z);
		this.start = null;
		this.group.visible = true;
	}

	/** `t`: the clock in seconds. With reduced motion, a low spring that only rises and sinks. */
	update(t: number, calm: boolean): void {
		if (!this.group.visible) return;
		this.start ??= t;
		const p = (t - this.start) / JET_SECONDS;
		if (p >= 1) {
			this.group.visible = false;
			return;
		}
		const up = Math.min(1, p / 0.16) * (p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45));
		const high = (calm ? 0.35 : JET_HIGH) * up;
		this.column.scale.set(0.7 + 0.3 * up, Math.max(0.01, high), 0.7 + 0.3 * up);
		for (const [i, drop] of this.drops.entries()) {
			drop.visible = !calm;
			const a = (i / this.drops.length) * Math.PI * 2;
			const q = (p * 1.6 + (i % 3) / 3) % 1;
			const out = 0.1 + q * 0.5;
			drop.position.set(
				Math.cos(a) * out,
				high * (1 + 0.15 * Math.sin(q * Math.PI)) - q * q * high * 0.8,
				Math.sin(a) * out
			);
			drop.scale.setScalar(Math.max(0.01, (1.9 - q) * up));
		}
	}
}
