import {
	CHUNK_SIZE,
	generateChunk,
	landSeed,
	spawnPoint,
	tileAtWorld,
	type Biome,
	type Tile
} from '@mathgame/engine';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { mapColor } from '../src/map/paint';
import { motion } from '../src/motion';
import { BattleScene } from '../src/render/battle-scene';
import { isMassif } from '../src/render/desert-tiles';
import { aimWorldCamera, frameWorldCamera } from '../src/render/renderer';
import {
	PROP_GEOMETRY,
	buildChunkGroup,
	groundColor,
	groundTop,
	type WorldTiles
} from '../src/render/tiles';
import { Tumbleweed } from '../src/render/tumbleweed';

/** The Desert's look ([[DESIGN]] § Palette, "The Desert"): what it may cost, and what may not pop. */

const seed = landSeed('desert', 1);
const tiles: WorldTiles = (x, y) => tileAtWorld(seed, x, y);

describe("the Desert's chunks", () => {
	it('draw one instanced mesh per kind of prop, the lava in one, and hold no light', () => {
		const problems: string[] = [];
		let lava = 0;
		for (let cy = -5; cy <= 5; cy++) {
			for (let cx = -5; cx <= 5; cx++) {
				const group = buildChunkGroup(generateChunk(seed, cx, cy), tiles);
				const shapes: THREE.BufferGeometry[] = [];
				group.traverse((o) => {
					if (o instanceof THREE.Light) problems.push(`a light in ${cx},${cy}`);
					if (o instanceof THREE.InstancedMesh) shapes.push(o.geometry as THREE.BufferGeometry);
				});
				const props = shapes.filter((g) =>
					(Object.values(PROP_GEOMETRY) as THREE.BufferGeometry[]).includes(g)
				);
				if (new Set(props).size !== props.length) problems.push(`a prop twice in ${cx},${cy}`);
				if (props.includes(PROP_GEOMETRY.lava)) lava++;
			}
		}
		expect(problems).toEqual([]);
		expect(lava, `chunks of ${CHUNK_SIZE} with lava`).toBeGreaterThan(3);
	}, 30_000);
});

describe("the Desert's risen rock", () => {
	it("is the Desert's alone: a mountain elsewhere keeps its own colours, in the world and on the map", () => {
		const rock = (biome: Biome, height: number): Tile => ({ kind: 'rock', biome, height });
		const sandstone = groundColor(rock('canyon', 4));
		for (const biome of ['mountain', 'forest', 'fell', 'bird-cliffs', 'ice-sheet'] as const) {
			for (const height of [0, 1, 2, 3, 4, 5]) {
				expect(isMassif(rock(biome, height)), `${biome} ${height}`).toBe(false);
				expect(groundColor(rock(biome, height)), `${biome} ${height}`).not.toBe(sandstone);
				expect(mapColor(rock(biome, height)), `${biome} ${height}`).not.toBe(
					mapColor(rock('canyon', 4))
				);
			}
		}
		expect(isMassif(rock('outback', 0))).toBe(false);
		expect(isMassif(rock('outback', 5))).toBe(true);
	});
});

describe("the Desert's battles", () => {
	it('add no light, whichever biome is behind them', () => {
		const biomes: Biome[] = ['dunes', 'outback', 'canyon', 'oasis', 'salt-pan', 'lava-field'];
		const scene = new BattleScene();
		const lights = () => {
			let n = 0;
			scene.scene.traverse((o) => void (n += o instanceof THREE.Light ? 1 : 0));
			return n;
		};
		const before = lights();
		for (const biome of biomes) {
			scene.begin(biome, 'fox', 'bear');
			expect(lights(), biome).toBe(before);
			scene.end();
		}
	});
});

describe('the tumbleweed', () => {
	afterEach(() => {
		motion.reduced = false;
	});

	/** Stand still for `seconds` at the spawn tile of `land`, and watch it come and go. */
	function watch(land: 'desert' | 'nordland', seconds: number, aspect = 1.6) {
		const world = landSeed(land, 1);
		const at: WorldTiles = (x, y) => tileAtWorld(world, x, y);
		const scene = new THREE.Group();
		const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
		frameWorldCamera(camera, aspect);
		const spawn = spawnPoint(world);
		aimWorldCamera(camera, new THREE.Vector3(spawn.x, 0, spawn.y));
		camera.updateMatrixWorld();
		const weed = new Tumbleweed(scene, camera);
		weed.setWorld(world);
		const inView = (p: THREE.Vector3) => {
			const ndc = p.clone().project(camera);
			return Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1;
		};
		const pops: string[] = [];
		const sunk: string[] = [];
		let [rolls, seen, last] = [0, 0, null as THREE.Vector3 | null];
		for (let t = 0; t < seconds; t += 1 / 30) {
			weed.update({ x: spawn.x, z: spawn.y }, 1 / 30, at);
			const now = scene.children[0]?.position.clone() ?? null;
			if (now && !last) rolls++;
			if (now && !last && inView(now)) pops.push(`in at ${t.toFixed(1)}`);
			if (last && !now && inView(last)) pops.push(`out at ${t.toFixed(1)}`);
			if (now && inView(now)) {
				seen++;
				const ground = groundTop(at(Math.round(now.x), Math.round(now.z))!);
				if (now.y < ground) sunk.push(`${now.x.toFixed(1)}, ${now.z.toFixed(1)}`);
			}
			last = now;
		}
		return { rolls, seen, pops, sunk };
	}

	it.each([0.46, 1.33, 1.6, 2.4])(
		'rolls in and out beyond the edge of the screen, over the ground (aspect %f)',
		(aspect) => {
			const { rolls, seen, pops, sunk } = watch('desert', 240, aspect);
			expect(pops).toEqual([]);
			expect(sunk).toEqual([]);
			expect(rolls).toBeGreaterThan(3);
			expect(seen).toBeGreaterThan(0);
		}
	);

	it('rolls in the Desert alone, and not with reduced motion', () => {
		expect(watch('nordland', 60).rolls).toBe(0);
		motion.reduced = true;
		expect(watch('desert', 60).rolls).toBe(0);
	});
});
