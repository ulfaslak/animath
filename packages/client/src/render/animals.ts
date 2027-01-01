import { isHat, type LandId, type TrainerLook as LandLook } from '@mathgame/engine';
import * as THREE from 'three';
import { motion } from '../motion';
import { hatFor } from './animal-hats';
import { ARCTIC_BUILDERS } from './figures/arctic';
import { DESERT_BUILDERS } from './figures/desert';
import { NORDLAND_BUILDERS } from './figures/nordland';
import { box, type Builder, limb, mat, part } from './figures/parts';
import { instantiate, release, takeShape } from './merge';
import { outfitKey, outfitParts } from './skins';
import { ANIMAL_COLORS, COLORS, HAT_STRAW, PLAYER_LOOK, type TrainerLook } from './palette';

/**
 * Crude but recognisable figures built from primitives: one per species in
 * the engine catalog, plus the trainer. The bar is recognisability at the
 * game's real on-screen size (a bear is about 40 px tall), not beauty, so
 * every species leans on one exaggerated tell — the squirrel's curled tail,
 * the rabbit's ears, the deer's antlers.
 *
 * Every figure shares one convention so battle and world placement need no
 * per-species fixes:
 *   - units are tiles (1 = one grid cell);
 *   - the feet stand on y = 0, the figure is centred on x = 0;
 *   - the face points toward +z, which is grid "down" and the side the
 *     explore camera sees. Rotate about y to face elsewhere.
 * The returned group's single child is the "rig" that holds the parts;
 * `animateIdle` scales the rig, so callers may scale or move the outer group
 * freely.
 *
 * A figure is drawn as one mesh (#152): its parts, as the builders below make
 * them (`buildAnimalParts`, `buildPlayerParts`), are merged into one shape
 * with their colours on its vertices, shared by every figure of the kind
 * (`merge.ts`), and the parts that move on their own hang from joints (`limb`:
 * a trainer's arms and legs, a bird's wings, the wolf's tail) that are bones
 * of that mesh, named as the joints were, so the animations below move them
 * by name as they always did. One draw call, and one more in the sun's
 * shadow, where a hedgehog took thirty-three.
 *
 * Two measures read the parts, and both are rough on purpose. A figure's
 * bounds (its feet on y = 0, its size) are three.js's `Box3.setFromObject`,
 * which turns each part's own bounding box, not its vertices: a part that
 * touches the ground and is turned must be turned in its geometry (see
 * `starArm`, `tentacle`), or its box dips under the ground though no vertex
 * does. The merged figure keeps the box its parts made, as it was built. And
 * resting reads which parts stand on the ground by their bottoms being within
 * 0.005 of it (`ON_GROUND`): a part meant to stand on it sits exactly on 0,
 * and one meant to be raised clears it well (the octopus's suckers once sat
 * on the edge). Both are measured from the parts, before they are merged.
 *
 * The sea animals are met only at sea, where they swim with the lower 40% of
 * their height under the water (`SWIM_DEPTH`), so each one's tell stands in
 * its top 60%, and reads from the explore camera whichever way it swims: the
 * octopus's arms curl up round its head, the starfish stands upright.
 */

/** Each land's figures, a file per land (`figures/`). */
const BUILDERS: Readonly<Record<LandId, Readonly<Record<string, Builder>>>> = {
	nordland: NORDLAND_BUILDERS,
	arctic: ARCTIC_BUILDERS,
	desert: DESERT_BUILDERS
};

/** Every species' builder, by id. */
const BUILDER_OF: Readonly<Record<string, Builder>> = Object.assign({}, ...Object.values(BUILDERS));

function wrap(parts: THREE.Object3D[]): THREE.Group {
	const group = new THREE.Group();
	const rig = new THREE.Group();
	rig.name = 'rig';
	rig.add(...parts);
	group.add(rig);
	return group;
}

/**
 * The figure for a species in the engine catalog, drawn as one mesh, its
 * shape shared with every other figure of the species until the last of them
 * goes (`disposeFigure`). Throws for an unknown id. In `hat`, a wild animal's
 * (`animal-hats.ts`), a shape of its own, still one mesh; an id that is no
 * hat of this build's draws none.
 */
export function buildAnimalMesh(speciesId: string, hat?: string): THREE.Group {
	const worn = isHat(hat) ? hat : undefined;
	return merged(`animal:${speciesId}${worn ? `:${worn}` : ''}`, () =>
		buildAnimalParts(speciesId, worn)
	);
}

/**
 * The same figure part by part, as its builder makes it: a mesh per part in
 * the part's colour, the moving ones on joint groups. What `buildAnimalMesh`
 * merges, and what the tests measure the builders by.
 */
export function buildAnimalParts(speciesId: string, hat?: string): THREE.Group {
	const build = BUILDER_OF[speciesId];
	const colors = ANIMAL_COLORS[speciesId];
	if (!build || !colors) throw new Error(`No mesh for species: ${speciesId}`);
	const group = wrap(build(colors));
	group.name = speciesId;
	// Measured bare: a hat changes nothing about how the animal stands, swims or lies down.
	const rig = group.children[0]!;
	const shape = restShape(rig);
	if (isHat(hat)) {
		rig.add(hatFor(rig, speciesId, hat));
		shape.top = Math.max(shape.height, new THREE.Box3().setFromObject(rig, true).max.y);
	}
	group.userData.restShape = shape;
	// How its wings lie, measured from their parts while there are parts to measure.
	for (const [name, side] of [
		['wingL', -1],
		['wingR', 1]
	] as const) {
		const wing = group.getObjectByName(name);
		if (wing) wing.userData.rest = wingRest(wing, side);
	}
	return group;
}

/**
 * A figure drawn as one mesh (`merge.ts`): the kind `key`'s shape, merged
 * from `parts` the first time, with what was measured of the parts (how it
 * lies down) on the figure, as the parts had it.
 */
function merged(key: string, parts: () => THREE.Group): THREE.Group {
	const shape = takeShape(key, 'skinned', () => {
		const figure = parts();
		return {
			root: figure.children[0]!,
			measures: { name: figure.name, restShape: figure.userData.restShape }
		};
	});
	const group = new THREE.Group();
	group.name = shape.measures.name as string;
	if (shape.measures.restShape) group.userData.restShape = shape.measures.restShape;
	group.add(instantiate(shape));
	return group;
}

/**
 * What lying down needs to know about a figure, measured once as it is
 * built and before any hat: `belly`, the height of its lowest part that does not stand on the
 * ground (the body over the legs), so lowering the figure by it puts the body
 * on the ground and sinks the legs out of sight; `height`, its full height;
 * `front`, how far forward it reaches (its nose), where the z's rise.
 */
interface RestShape {
	belly: number;
	height: number;
	front: number;
	/** How high it reaches with its hat on: `height` without one. */
	top: number;
}

/** A part whose bottom is this close to the ground stands on it: a leg, a foot. */
const ON_GROUND = 0.005;

/** How tall figure `figure` stands without its hat, and how high it reaches with it, as built. */
export function figureHeights(figure: THREE.Object3D): { height: number; top: number } {
	const { height, top } = figure.userData.restShape as RestShape;
	return { height, top };
}

function restShape(rig: THREE.Object3D): RestShape {
	rig.updateMatrixWorld(true);
	const box = new THREE.Box3();
	let belly = Infinity;
	let height = 0;
	let front = 0;
	for (const part of rig.children) {
		box.setFromObject(part);
		height = Math.max(height, box.max.y);
		front = Math.max(front, box.max.z);
		if (box.min.y > ON_GROUND) belly = Math.min(belly, box.min.y);
	}
	return { belly: Number.isFinite(belly) ? belly : 0, height, front, top: height };
}

/** Where the trainer's legs and arms turn when it walks. */
const HIP_Y = 0.2;
const SHOULDER_Y = 0.46;

/**
 * The trainer: a kid in a coral shirt and a blue cap, eyes on the +z face;
 * another player's trainer wears their own `look` (`TRAINER_LOOKS`).
 * Its legs and arms hang from joints (`legL`, `legR`, `armL`, `armR`) that
 * `animateWalk` swings. Drawn as one mesh, shared by every trainer in the
 * same look, as an animal's is.
 */
export function buildPlayerMesh(look: TrainerLook = PLAYER_LOOK): THREE.Group {
	const hat = look.wears ?? 'bare';
	const skins = outfitKey(look.outfit);
	return merged(`trainer:${look.shirt}:${look.cap}:${hat}:${skins}`, () => buildPlayerParts(look));
}

/** The trainer part by part, as `buildAnimalParts` is an animal: what `buildPlayerMesh` merges. */
export function buildPlayerParts(look: TrainerLook = PLAYER_LOOK): THREE.Group {
	const { playerSkin: skin, playerShorts: shorts } = COLORS;
	// The skins worn: a shirt's colours in the shirt's place, a hat in the cap's (`render/skins.ts`).
	const worn = outfitParts(look.outfit);
	const shirt = worn.shirt?.body ?? look.shirt;
	const sleeves = worn.shirt?.sleeves ?? look.shirt;
	const hat = worn.hat ? [] : LAND_HATS[look.wears ?? 'bare'](look.cap);
	const group = wrap([
		limb('legL', -0.065, HIP_Y, [box(0.1, 0.2, 0.11, shorts, -0.065, 0.1, 0)]),
		limb('legR', 0.065, HIP_Y, [box(0.1, 0.2, 0.11, shorts, 0.065, 0.1, 0)]),
		box(0.28, 0.28, 0.17, shirt, 0, 0.34, 0),
		limb('armL', -0.185, SHOULDER_Y, [
			box(0.07, 0.24, 0.08, sleeves, -0.185, 0.36, 0),
			box(0.06, 0.06, 0.07, skin, -0.185, 0.21, 0),
			...worn.arm(-1)
		]),
		limb('armR', 0.185, SHOULDER_Y, [
			box(0.07, 0.24, 0.08, sleeves, 0.185, 0.36, 0),
			box(0.06, 0.06, 0.07, skin, 0.185, 0.21, 0),
			...worn.arm(1)
		]),
		box(0.24, 0.22, 0.22, skin, 0, 0.6, 0),
		box(0.035, 0.05, 0.02, COLORS.dark, -0.055, 0.61, 0.11),
		box(0.035, 0.05, 0.02, COLORS.dark, 0.055, 0.61, 0.11),
		...hat,
		...worn.body
	]);
	group.name = 'player';
	return group;
}

/** The trainer's own cap, of `colour`: a dome and a peak. */
function cap(colour: number): THREE.Object3D[] {
	const dome = new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
	return [part(dome, colour, 0, 0.68, 0), box(0.22, 0.03, 0.14, colour, 0, 0.7, 0.16)];
}

/** What a trainer wears on their head in a land of each look, in the colour of their own cap. */
const LAND_HATS: Readonly<Record<LandLook, (colour: number) => THREE.Object3D[]>> = {
	bare: cap,
	'warm-hat': warmHat,
	'sun-hat': sunHat
};

/**
 * The Desert's sun hat (`sun-hat`): a wide straw brim and a straw crown, a
 * band round it and a cloth over the neck in the cap's colour, so it reads as
 * shade at a glance, and still as the trainer's own colour.
 */
function sunHat(colour: number): THREE.Object3D[] {
	const { straw, strawDark } = HAT_STRAW;
	const crown = new THREE.CylinderGeometry(0.115, 0.15, 0.13, 8);
	const band = new THREE.CylinderGeometry(0.154, 0.158, 0.045, 8);
	const brim = new THREE.CylinderGeometry(0.24, 0.27, 0.03, 12);
	return [
		part(brim, strawDark, 0, 0.715, 0),
		part(crown, straw, 0, 0.79, 0),
		part(band, colour, 0, 0.75, 0),
		box(0.26, 0.17, 0.03, colour, 0, 0.62, -0.135)
	];
}

/**
 * The Arctic's warm hat (#191: the land's `warm-hat` look): a knitted hat of
 * the cap's colour pulled down over the ears, a thick white cuff round it,
 * flaps over the ears and a white bobble on top, so it reads as warm at a
 * glance, and still as the trainer's own colour.
 */
function warmHat(colour: number): THREE.Object3D[] {
	const crown = new THREE.SphereGeometry(0.155, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
	const bobble = new THREE.IcosahedronGeometry(0.055, 0);
	const white = COLORS.white;
	return [
		part(crown, colour, 0, 0.7, 0),
		box(0.28, 0.07, 0.26, white, 0, 0.69, 0),
		box(0.04, 0.1, 0.09, colour, -0.13, 0.6, 0),
		box(0.04, 0.1, 0.09, colour, 0.13, 0.6, 0),
		part(bobble, white, 0, 0.865, 0)
	];
}

const IDLE_RATE = 2.4; // radians per second: one breath every ~2.6 s
/** How much taller a figure stands at the top of a breath, as a share of its height. */
export const IDLE_DEPTH = 0.03;

/**
 * A breathing scale on the figure's rig, about the feet so they stay on the
 * ground. `t` is seconds; `figure.userData.idlePhase` offsets a crowd so they
 * don't breathe in unison.
 *
 * A tired animal rests ([[UI_SPEC]] § Battle mode): `figure.userData.rest`,
 * from 0 (standing) to 1 (down), lowers it onto its belly with its legs
 * tucked under — sunk out of sight into the ground — its head a little low
 * and its breath slow and deep, and once it is down little z's drift up over
 * its head, turned to face `camera` (no camera, no z's).
 */
export function animateIdle(figure: THREE.Group, t: number, camera?: THREE.Camera): void {
	const rig = figure.children[0];
	if (!rig) return;
	const phase = (figure.userData.idlePhase as number | undefined) ?? 0;
	const rest = Math.min(1, Math.max(0, (figure.userData.rest as number | undefined) ?? 0));
	rig.scale.y = 1 + IDLE_DEPTH * (1 + rest) * Math.sin(t * IDLE_RATE + phase);
	const shape = figure.userData.restShape as RestShape | undefined;
	if (shape) liePose(rig, shape, rest);
	snooze(figure, rig, shape, rest === 1 ? t : null, camera);
}

/** Radians a resting animal's front tips down about its middle: its head goes low. */
const REST_PITCH = 0.12;
/** How far below its belly a resting animal settles, as a share of its height: nestled in the grass. */
const REST_SINK = 0.04;
/** How much flatter a resting animal is: slumped, not standing to attention. */
const REST_SQUASH = 0.07;
/** Radians a tail held up (a `tail` joint: the wolf's) swings back to lie behind a resting animal. */
const REST_TAIL = 1.2;
/** How much lower arms held up (an `arms` joint: the octopus's) flop as it rests. */
const REST_ARMS = 0.6;

/**
 * Lie the rig down by `rest` (0..1): flatter, lowered until its belly is on
 * the ground (and a little into it, so no gap shows under the tipped back),
 * turned about the middle of its belly so the head goes down, a tail held up
 * laid down behind, and arms held up flopped down round it. Runs after the
 * breathing scale, so the belly stays put and only the back rises and falls.
 */
function liePose(rig: THREE.Object3D, shape: RestShape, rest: number): void {
	rig.scale.y *= 1 - REST_SQUASH * rest;
	const angle = REST_PITCH * rest;
	// The belly's middle (0, y, 0), scaled as the rig is, stays where it is as the rig turns.
	const y = shape.belly * rig.scale.y;
	const drop = (shape.belly + REST_SINK * shape.height) * rest;
	rig.rotation.x = angle;
	rig.position.set(0, y - y * Math.cos(angle) - drop, -y * Math.sin(angle));
	const tail = rig.getObjectByName('tail');
	if (tail) tail.rotation.x = -REST_TAIL * rest;
	const arms = rig.getObjectByName('arms');
	if (arms) arms.scale.y = 1 - REST_ARMS * rest;
}

/** Seconds from one z leaving the head to the next; each lasts until the third one after it leaves. */
const Z_EVERY = 0.9;
const Z_LIFE = Z_EVERY * 3;

/**
 * The z's of a resting animal: three at a time, each rising from above its
 * head, drifting a little aside, growing in and shrinking away, turned to the
 * camera so they always read as z's. `since` is the time now, once the animal
 * is all the way down (null while it is not): the first z leaves as it
 * settles. Built the first time they are needed, as part of the figure, so
 * `disposeFigure` frees them with it.
 */
function snooze(
	figure: THREE.Group,
	rig: THREE.Object3D,
	shape: RestShape | undefined,
	now: number | null,
	camera: THREE.Camera | undefined
): void {
	let zs = figure.getObjectByName('zs') as THREE.Group | undefined;
	if (now === null || !camera || !shape) {
		if (zs) zs.visible = false;
		figure.userData.restSince = undefined;
		return;
	}
	if (!zs) {
		zs = buildZs();
		figure.add(zs);
	}
	zs.visible = true;
	if (typeof figure.userData.restSince !== 'number') figure.userData.restSince = now;
	const elapsed = now - (figure.userData.restSince as number);
	// Over the head: the top of the figure, a little in from its nose, as it lies.
	rig.updateMatrix();
	const head = new THREE.Vector3(0, shape.top, shape.front * 0.6).applyMatrix4(rig.matrix);
	const size = shape.height;
	// The camera's up and right, in the figure's own frame: the z's rise up the
	// screen and drift to its right whichever way the animal faces, clear of it.
	const turn = figure
		.getWorldQuaternion(new THREE.Quaternion())
		.invert()
		.multiply(camera.quaternion);
	const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
	const right = new THREE.Vector3(1, 0, 0).applyQuaternion(turn);
	const drift = motion.reduced ? 0.25 : 1;
	zs.children.forEach((z, i) => {
		// Each z is on its own loop, a third of a loop behind the one before.
		const age = elapsed - i * Z_EVERY;
		const p = age < 0 ? -1 : (age % Z_LIFE) / Z_LIFE;
		z.visible = p >= 0 && p < 1;
		if (!z.visible) return;
		const grow = Math.min(1, p / 0.2) * Math.min(1, (1 - p) / 0.25);
		z.scale.setScalar(Math.max(0.001, size * 0.14 * (0.7 + 0.5 * p) * grow));
		z.position
			.copy(head)
			.addScaledVector(up, size * (0.2 + 0.4 * p * drift))
			.addScaledVector(right, size * (0.12 + 0.2 * p * drift));
		z.quaternion.copy(turn);
	});
}

/**
 * A bold "Z" one unit tall, in the x-y plane, facing +z: a top bar, a slash
 * and a bottom bar, each a quad, counter-clockwise. Built by hand: a `Shape`
 * would bring its triangulator into the bundle for three quads.
 */
const Z_QUADS = [
	[-0.5, 0.24, 0.5, 0.24, 0.5, 0.5, -0.5, 0.5],
	[-0.5, -0.24, -0.1, -0.24, 0.5, 0.24, 0.1, 0.24],
	[-0.5, -0.5, 0.5, -0.5, 0.5, -0.24, -0.5, -0.24]
] as const;

function zGeometry(): THREE.BufferGeometry {
	const positions: number[] = [];
	for (const [ax, ay, bx, by, cx, cy, dx, dy] of Z_QUADS) {
		positions.push(ax, ay, 0, bx, by, 0, cx, cy, 0, ax, ay, 0, cx, cy, 0, dx, dy, 0);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	return geometry;
}

/**
 * A resting animal's z's on their own, never shown: the battle keeps a set
 * hidden in its scene, since nothing else draws with their shader program
 * (a Lambert on a shape without normals), so it is compiled with the
 * battle's first frame and not as the first animal lies down (#159).
 */
export function restingZs(): THREE.Group {
	return buildZs();
}

function buildZs(): THREE.Group {
	const zs = new THREE.Group();
	zs.name = 'zs';
	const geometry = zGeometry();
	for (let i = 0; i < 3; i++) {
		const z = new THREE.Mesh(geometry, mat(COLORS.dark));
		z.visible = false;
		zs.add(z);
	}
	return zs;
}

/** Radians an arm swings forward at the middle of a step; the legs swing a little less. */
const ARM_SWING = 0.6;
const LEG_SWING = 0.45;
/** Radians the body rocks towards the foot it lands on: a little waddle. */
const WADDLE = 0.09;
/** How much taller the body gets in the air (squash and stretch). */
const STRETCH = 0.06;
/** With reduced motion, how far the limbs swing and the body stretches, of the full step. */
const CALM_STEP = 0.4;

/**
 * A walking step on a figure with limbs (the trainer), after `animateIdle`:
 * one arm forward and the other back, the legs the other way, the body rocking
 * onto the landing foot and stretching a little in the air. `progress` runs
 * 0..1 through one step and everything is at rest at both ends, so steps chain
 * smoothly; `stride` (1 or -1) says which foot leads, and alternates from step
 * to step. `amount` scales it all (0 is standing still). The limbs swing
 * about their joints, so the feet stay put while the figure hops. With
 * reduced motion the limbs swing less and the body never rocks.
 */
export function animateWalk(
	figure: THREE.Group,
	progress: number,
	stride: 1 | -1,
	amount = 1
): void {
	const rig = figure.children[0];
	if (!rig) return;
	const calm = motion.reduced;
	const s =
		Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * amount * (calm ? CALM_STEP : 1);
	const swing = (joint: string, radians: number) => {
		const limb = rig.getObjectByName(joint);
		if (limb) limb.rotation.x = radians;
	};
	swing('armL', stride * ARM_SWING * s);
	swing('armR', -stride * ARM_SWING * s);
	swing('legL', -stride * LEG_SWING * s);
	swing('legR', stride * LEG_SWING * s);
	rig.rotation.z = calm ? 0 : stride * WADDLE * s;
	rig.scale.y *= 1 + STRETCH * s;
}

/** Radians a spread wing stands up from level at the middle of its beat: a shallow V. */
const WING_LIFT = 0.18;
/** Radians a wing beats either way of that, and how fast: radians of the beat a second. */
const WING_BEAT = 0.6;
const FLAP_RATE = 10;
/** How much longer a wing folded down a bird's side grows as it spreads: to a span. */
export const WING_STRETCH = 1.8;
/** How much longer a wing laid back along a bird's side grows as it spreads, already long. */
export const WING_REACH = 1.4;

/**
 * How a bird's wing lies at rest, measured once from its parts in its
 * joint's own frame. `lie`: `out`, built spread (an eagle's half-open wing,
 * wider than it is tall); `down`, folded down the bird's side, reaching
 * further below the shoulder than behind it (an owl's, the buzzard's), which
 * spreads by turning out; or `back`, laid back along the bird's side,
 * reaching further behind the shoulder than below it (the robin's, the
 * heron's, the swan's), which spreads by swinging out and lying flat about
 * its front edge, `front` (z in the joint's frame), so the long way along the
 * body becomes the span and nothing of it swings in across the back.
 * `angle`: the way its middle points from the shoulder once spread, up from
 * level and out (an eagle's reaches out and a little up).
 */
interface WingRest {
	lie: 'out' | 'down' | 'back';
	angle: number;
	front: number;
}

function wingRest(wing: THREE.Object3D, side: -1 | 1): WingRest {
	const box = new THREE.Box3();
	const part = new THREE.Box3();
	for (const child of wing.children) {
		if (!(child instanceof THREE.Mesh)) continue;
		child.geometry.computeBoundingBox();
		child.updateMatrix();
		box.union(part.copy(child.geometry.boundingBox!).applyMatrix4(child.matrix));
	}
	const size = box.getSize(new THREE.Vector3());
	const middle = box.getCenter(new THREE.Vector3());
	const front = box.max.z;
	if (size.y <= size.x)
		return { lie: 'out', angle: Math.atan2(middle.y, Math.abs(middle.x)), front };
	if (-box.min.y >= -box.min.z) return { lie: 'down', angle: -Math.PI / 2, front };
	// Swung out about its front edge and laid flat, the middle is as far out as it was behind
	// that edge, stretched, and as high as it was out from the side (that side faces down).
	return {
		lie: 'back',
		angle: Math.atan2(-side * middle.x, (front - middle.z) * WING_REACH),
		front
	};
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const swing = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const edge = new THREE.Vector3();

/**
 * A bird in the air ([[UI_SPEC]] § Explore mode, § Battle mode): its wings,
 * hanging from `wingL` and `wingR`, spread out from its sides, `spread` of the
 * way (0 as it stands, wings folded; 1 wide open), and beating at `t` seconds
 * (`figure.userData.idlePhase` puts a pair out of step); with reduced motion
 * (`calm`) held out still, gliding. A folded wing grows longer as it spreads,
 * to a bird's span (`WingRest`: turned out if it folds down the side, swung
 * out and laid flat if it lies back along it). A figure without wings is left
 * as it is. Runs after `animateIdle`, which touches no wing.
 */
export function animateFlight(
	figure: THREE.Object3D,
	t: number,
	spread = 1,
	calm = motion.reduced
): void {
	const rig = figure.children[0];
	if (!rig) return;
	const open = Math.min(1, Math.max(0, spread));
	const phase = (figure.userData.idlePhase as number | undefined) ?? 0;
	const beat = calm ? 0 : Math.sin(t * FLAP_RATE + phase * 2.3) * WING_BEAT;
	for (const [name, side] of [
		['wingL', -1],
		['wingR', 1]
	] as const) {
		const wing = rig.getObjectByName(name);
		if (!wing) continue;
		const rest = (wing.userData.rest ??= wingRest(wing, side)) as WingRest;
		const lift = side * open * (WING_LIFT + beat - rest.angle);
		if (rest.lie === 'back') {
			const stretch = 1 + open * (WING_REACH - 1);
			// Turned a quarter about the body's length, so it lies flat; swung a quarter about
			// the upright, so what reached back reaches out; then lifted as any wing is. All of
			// it about the wing's front edge on the shoulder's line, which stays where it was.
			wing.quaternion
				.setFromAxisAngle(Z_AXIS, lift)
				.multiply(swing.setFromAxisAngle(Y_AXIS, (-side * open * Math.PI) / 2))
				.multiply(turn.setFromAxisAngle(Z_AXIS, (-side * open * Math.PI) / 2));
			wing.scale.set(1, 1, stretch);
			const home = (wing.userData.home ??= wing.position.clone()) as THREE.Vector3;
			wing.position.copy(home);
			if (open > 0)
				wing.position
					.add(edge.set(0, 0, rest.front))
					.sub(edge.set(0, 0, rest.front * stretch).applyQuaternion(wing.quaternion));
		} else {
			const stretch = 1 + open * (rest.lie === 'out' ? 0 : WING_STRETCH - 1);
			wing.rotation.set(0, 0, lift);
			wing.scale.set(1, stretch, 1);
		}
	}
}

/**
 * Free a figure that leaves the screen for good: its shape once no other
 * figure of its kind is drawn with it, its bones, and its z's. The materials
 * are shared by every figure and stay. A figure part by part
 * (`buildAnimalParts`) frees each part's geometry.
 */
export function disposeFigure(figure: THREE.Object3D): void {
	release(figure);
}
