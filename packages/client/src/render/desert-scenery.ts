import { Rng, type Biome, type Tile } from '@mathgame/engine';
import * as THREE from 'three';
import { DESERT_COLORS } from './palette';
import { PROP_GEOMETRY, buildTileProps } from './tiles';

/**
 * What stands behind a battle in each of the Desert's biomes, so a kid sees
 * which one they are in: the world's own palms, acacias, mounds and boulders
 * (`buildTileProps`, the very ones a chunk draws), and shapes too big for a
 * tile along the back. All of it well behind the two animals, and nothing
 * tall between them and the camera.
 */
type Scenery = (group: THREE.Group, rng: Rng) => void;

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

/** The world's own prop of a tile of `kind`, `scale` times as big, at (x, z) on the battle's ground. */
function stand(
	group: THREE.Group,
	kind: Tile['kind'],
	biome: Biome,
	places: readonly (readonly [x: number, z: number, scale: number])[]
): void {
	places.forEach(([x, z, scale], i) => {
		// Each from a tile of its own, so no two come out alike; a prop stands at its tile.
		const [tx, tz] = [i * 3 + 1, i * 5 + 2];
		const props = buildTileProps({ kind, biome, height: 0 }, tx, tz);
		for (const child of props.children) child.position.set(-tx, -0.5, -tz);
		props.scale.setScalar(scale);
		props.position.set(x, 0, z);
		group.add(props);
	});
}

function mesh(
	group: THREE.Group,
	geometry: THREE.BufferGeometry,
	material: THREE.Material,
	at: readonly [number, number, number],
	scale: readonly [number, number, number],
	turn = 0
): void {
	const m = new THREE.Mesh(geometry, material);
	m.position.set(...at);
	m.scale.set(...scale);
	m.rotation.y = turn;
	m.receiveShadow = true;
	group.add(m);
}

/** Great dunes one behind the other, the further the paler. */
const dunes: Scenery = (group) => {
	const round = new THREE.IcosahedronGeometry(1, 2);
	const back = lambert(0xf0d7a8);
	const front = lambert(DESERT_COLORS.trail.dunes);
	const steep = lambert(DESERT_COLORS.slide);
	mesh(group, round, back, [-6.5, -0.4, -10.5], [6.5, 2.1, 2.4]);
	mesh(group, round, back, [6, -0.4, -11], [7, 2.6, 2.4]);
	mesh(group, round, front, [1, -0.3, -8.5], [5, 1.3, 1.8]);
	mesh(group, round, steep, [1.8, -0.45, -8.1], [4, 1.25, 1.8]);
	stand(group, 'cactus', 'dunes', [
		[-4.6, -3.6, 1.1],
		[5, -3.2, 1]
	]);
};

const outback: Scenery = (group) => {
	const rock = lambert(DESERT_COLORS.wall);
	// The great red rock, far off.
	const mesa = new THREE.CylinderGeometry(0.82, 1, 1, 9);
	mesh(group, mesa, rock, [3.2, 0.5, -11.5], [4.6, 1.4, 1.6], 0.3);
	mesh(group, mesa, rock, [-1.9, 0.3, -11.3], [2.2, 0.9, 1.4], 0.9);
	stand(group, 'tree', 'outback', [
		[-3.9, -4, 1.2],
		[4.9, -4.8, 1.3],
		[-5.6, -6.5, 1.35]
	]);
	stand(group, 'rock', 'outback', [
		[-2.4, -6.4, 1.3],
		[3.6, -3.4, 0.9]
	]);
};

/** Banded walls either side, and the gorge between them open to the sky. */
const canyon: Scenery = (group) => {
	const box = PROP_GEOMETRY.slab;
	const [wall, dark, pale, cap] = [
		DESERT_COLORS.wall,
		DESERT_COLORS.bandDark,
		DESERT_COLORS.bandPale,
		DESERT_COLORS.wallTop[0]!
	].map(lambert) as [
		THREE.MeshLambertMaterial,
		THREE.MeshLambertMaterial,
		THREE.MeshLambertMaterial,
		THREE.MeshLambertMaterial
	];
	for (const [x, z, w, h] of [
		[-6.2, -6.5, 4.4, 2.5],
		[-4.2, -9.5, 5, 3.2],
		[6.4, -6.2, 4.2, 2.2],
		[5, -9.5, 5.4, 3]
	] as const) {
		mesh(group, box, wall, [x, h / 2, z], [w, h, 2.6]);
		for (const [at, thick, band] of [
			[0.18, 0.1, dark],
			[0.4, 0.14, pale],
			[0.62, 0.08, dark],
			[0.8, 0.12, pale]
		] as const) {
			mesh(group, box, band, [x, h * at, z], [w + 0.05, thick * 1.6, 2.65]);
		}
		mesh(group, box, cap, [x, h, z], [w + 0.12, 0.12, 2.72]);
	}
	stand(group, 'cactus', 'canyon', [[3.9, -3.2, 1.1]]);
};

const oasis: Scenery = (group) => {
	mesh(group, PROP_GEOMETRY.slab, lambert(DESERT_COLORS.water), [0, -0.08, -8], [40, 0.2, 5]);
	stand(group, 'tree', 'oasis', [
		[-3.7, -3.4, 0.92],
		[-5.2, -5.1, 1],
		[4.2, -4.4, 0.95],
		[5.1, -3.3, 0.85],
		[2.4, -11, 1.05],
		[1.2, -11.6, 0.9],
		[-2.6, -11.2, 1]
	]);
};

/** Nothing for miles but a low blue line of far hills over the white. */
const saltPan: Scenery = (group, rng) => {
	const round = new THREE.IcosahedronGeometry(1, 1);
	const hills = lambert(0xb9c4d6);
	mesh(group, round, hills, [-5, -0.2, -12], [4.5, 1, 1]);
	mesh(group, round, hills, [1, -0.2, -12.5], [5, 0.7, 1]);
	mesh(group, round, hills, [7, -0.2, -12], [4, 1.2, 1]);
	const crack = lambert(DESERT_COLORS.crack);
	for (let i = 0; i < 26; i++) {
		const [x, z] = [(rng.next() - 0.5) * 13, -7 + rng.next() * 8];
		const turn = rng.next() * Math.PI;
		for (const way of [0, 2.1, 4.2]) {
			const length = 0.35 + rng.next() * 0.4;
			mesh(
				group,
				PROP_GEOMETRY.slab,
				crack,
				[x + (Math.cos(turn + way) * length) / 2, 0.003, z - (Math.sin(turn + way) * length) / 2],
				[length, 0.008, 0.03],
				turn + way
			);
		}
	}
};

/** The volcano, lava in its top and down its side, and boulders of basalt. */
const lavaField: Scenery = (group) => {
	const cone = new THREE.CylinderGeometry(0.28, 1, 1, 9);
	const glow = new THREE.MeshBasicMaterial({ color: DESERT_COLORS.lava });
	mesh(group, cone, lambert(DESERT_COLORS.volcano), [3.1, 0.55, -11], [4, 1.5, 2.6]);
	mesh(group, PROP_GEOMETRY.disc, glow, [3.1, 1.29, -11], [1.07, 0.06, 0.69]);
	const stream = new THREE.Mesh(PROP_GEOMETRY.slab, glow);
	stream.position.set(2.85, 0.58, -9.3);
	stream.scale.set(0.36, 2.35, 0.1);
	stream.rotation.set(-0.9, 0, -0.06);
	group.add(stream);
	mesh(group, PROP_GEOMETRY.slab, glow, [0, 0.01, -7.4], [30, 0.04, 0.9], 0.05);
	stand(group, 'rock', 'lava-field', [
		[-4.2, -3.4, 1.5],
		[-6.4, -5.6, 2],
		[4.8, -3.4, 1.3],
		[-1.6, -6, 1.2]
	]);
};

export const DESERT_SCENERY = {
	dunes,
	outback,
	canyon,
	oasis,
	'salt-pan': saltPan,
	'lava-field': lavaField
} as const;
