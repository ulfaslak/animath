import { Rng, landOfSeed, type LandId, type TileKind } from '@mathgame/engine';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { motion } from '../motion';
import { DESERT_COLORS } from './palette';
import { groundTop, type WorldTiles } from './tiles';

/**
 * Now and then a tumbleweed rolls through the Desert, the way the butterflies
 * flutter in Nordland ([[UI_SPEC]] § Explore mode): decoration only, never on
 * a tile, never in the way, and nothing hears of it. The wind blows down the
 * screen, the way the dunes' steep sides face, so it comes in over the top
 * edge and leaves below, hopping over whatever stands in its way. One at a
 * time, and none with reduced motion.
 */

/** The lands one rolls through. */
const ROLLS_IN: Readonly<Record<LandId, boolean>> = {
	nordland: false,
	arctic: false,
	desert: true
};

/** Seconds with none between two, at least and at most. */
const CALM = { least: 7, most: 18 } as const;
/** Tiles a second. */
const SPEED = 2.6;
const RADIUS = 0.3;
/** How high it bounces, and how long a bounce is in tiles. */
const BOUNCE = 0.32;
const BOUNCE_LENGTH = 1.7;
/** It clears a thing standing on a tile by this much. */
const OVER: Partial<Record<TileKind, number>> = {
	tree: 1.25,
	rock: 0.9,
	cactus: 0.95,
	tent: 1,
	chest: 0.6
};
/** Tiles to either side of the middle of the screen it comes in. */
const ASIDE = 6;
/** Tiles beyond the edge of the view it starts and ends. */
const OUT = 1;
/** Further than this from the middle it is lost: the view jumped. */
const LOST = 40;

/** A loose ball of dry twigs: thin hoops, each turned its own way. */
function twigs(): THREE.BufferGeometry {
	const rng = new Rng(5);
	const hoops = Array.from({ length: 7 }, () => {
		const hoop = new THREE.TorusGeometry(RADIUS * (0.8 + rng.next() * 0.25), 0.026, 3, 9);
		hoop.rotateX(rng.next() * Math.PI).rotateY(rng.next() * Math.PI);
		return hoop.translate(
			...([0, 0, 0].map(() => (rng.next() - 0.5) * 0.07) as [number, number, number])
		);
	});
	const ball = mergeGeometries(hoops);
	for (const hoop of hoops) hoop.dispose();
	return ball;
}

export class Tumbleweed {
	private mesh: THREE.Mesh | null = null;
	private rng = new Rng(20270101);
	private rolls = false;
	private rolling = false;
	private wait: number = CALM.least;
	private gone = 0;
	private height = 0;
	private point = new THREE.Vector3();
	private turn = new THREE.Quaternion();

	/** `camera` is the view it comes into and leaves; it is aimed before each `update`. */
	constructor(
		private scene: THREE.Object3D,
		private camera: THREE.OrthographicCamera
	) {}

	setWorld(seed: number): void {
		this.rolls = ROLLS_IN[landOfSeed(seed)];
		this.stop();
		this.wait = CALM.least;
	}

	/** Advance it by `dt` seconds, `centre` being where the camera looks and `world` the tiles it rolls over. */
	update(centre: { x: number; z: number }, dt: number, world: WorldTiles): void {
		if (!this.rolls || motion.reduced) {
			this.stop();
			return;
		}
		if (!this.rolling) {
			this.wait -= dt;
			if (this.wait <= 0) this.start(centre, world);
			return;
		}
		const mesh = this.mesh!;
		const p = mesh.position;
		const step = SPEED * dt;
		const aside = Math.sin(this.gone * 0.35) * 0.3;
		p.z += step;
		p.x += aside * step;
		this.gone += step;
		// Up in time for what is ahead, and down again once past it.
		const floor = Math.max(this.clear(p.x, p.z, world), this.clear(p.x, p.z + 0.9, world));
		this.height += (floor - this.height) * Math.min(1, dt * 7);
		p.y = this.height + RADIUS + Math.abs(Math.sin((this.gone / BOUNCE_LENGTH) * Math.PI)) * BOUNCE;
		mesh.quaternion.premultiply(this.turn.setFromAxisAngle(ACROSS, step / RADIUS));
		const past = p.z > centre.z && this.beyond(p) > OUT;
		if (past || Math.hypot(p.x - centre.x, p.z - centre.z) > LOST) this.stop();
	}

	private start(centre: { x: number; z: number }, world: WorldTiles): void {
		this.mesh ??= this.build();
		const p = this.mesh.position;
		p.set(centre.x + (this.rng.next() * 2 - 1) * ASIDE, 0.5, centre.z);
		// Back up the wind until it is out of sight.
		for (let n = 0; n < LOST - ASIDE - 2 && this.beyond(p) <= OUT; n++) p.z -= 1;
		this.height = this.clear(p.x, p.z, world);
		p.y = this.height + RADIUS;
		this.gone = 0;
		this.rolling = true;
		this.scene.add(this.mesh);
	}

	private stop(): void {
		if (!this.rolling) return;
		this.rolling = false;
		this.wait = CALM.least + this.rng.next() * (CALM.most - CALM.least);
		if (this.mesh) this.scene.remove(this.mesh);
	}

	private build(): THREE.Mesh {
		const mesh = new THREE.Mesh(
			twigs(),
			new THREE.MeshLambertMaterial({ color: DESERT_COLORS.twig, flatShading: true })
		);
		mesh.castShadow = true;
		mesh.name = 'tumbleweed';
		return mesh;
	}

	/** How high it must be over (x, z) to clear the ground and what stands there. */
	private clear(x: number, z: number, world: WorldTiles): number {
		const tile = world(Math.round(x), Math.round(z));
		return tile ? groundTop(tile) + (OVER[tile.kind] ?? 0) : this.height;
	}

	/** How far outside the camera's view a point is, in tiles; 0 or less is in view. */
	private beyond(p: THREE.Vector3): number {
		const c = this.camera;
		const v = this.point.copy(p).applyMatrix4(c.matrixWorldInverse);
		const halfW = (c.right - c.left) / (2 * c.zoom);
		const halfH = (c.top - c.bottom) / (2 * c.zoom);
		return Math.max(
			Math.abs(v.x - (c.right + c.left) / 2) - halfW,
			Math.abs(v.y - (c.top + c.bottom) / 2) - halfH
		);
	}
}
const ACROSS = new THREE.Vector3(1, 0, 0);
