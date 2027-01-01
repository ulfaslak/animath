import * as THREE from 'three';
import { HAIR, skinParts } from './skins';

/**
 * A wild animal's hat ([[PRODUCT]] §4 "Skins"): the trainer's own hat
 * (`render/skins.ts`), put on an animal's head. Every species' builder marks
 * the part that is its head (`onHead`, in `animals.ts`), and the hat is sized
 * by that part's width and set on its top, so it follows a figure that is
 * changed. `FITS` puts right what a head alone does not say: eyes on stalks,
 * ears and antlers to sit between, a spout to stay clear of.
 *
 * The hat is one more part of the figure, merged into its one mesh
 * (`merge.ts`), so it costs no draw call and breathes, hops, swims, flies and
 * lies down with the animal.
 */

/** Marks `part` as the figure's head: what a hat sits on. The last one marked is it. */
export function onHead<T extends THREE.Object3D>(part: T): T {
	part.userData.head = true;
	return part;
}

/** How a species' hat differs from what its head alone gives, in head widths. */
interface Fit {
	/** Higher (or, below 0, lower) than the head's top. */
	up?: number;
	/** Further forward (or, below 0, back) than the head's middle. */
	forward?: number;
	/** Bigger or smaller than the head asks for. */
	size?: number;
	/** Radians the hat tips back (or, below 0, forward). */
	tilt?: number;
}

const FITS: Readonly<Record<string, Fit>> = {
	// Eyes on top of the head or on stalks: a smaller hat behind them.
	frog: { size: 0.55, forward: -0.33 },
	'common-toad': { size: 0.55, forward: -0.33 },
	crab: { size: 0.55, forward: -0.17 },
	'snow-crab': { size: 0.55, forward: -0.15 },
	lobster: { size: 1.1, forward: -0.6, up: 0.05 },
	// The whole animal is the head: a hat its size would hide it.
	hedgehog: { size: 0.65, forward: 0.15 },
	'moon-jellyfish': { size: 0.7, up: 0.03 },
	'lions-mane-jellyfish': { size: 0.7, up: 0.03 },
	// The tallest hat, the space helmet, would leave the top of the battle's picture.
	bear: { size: 0.78 },
	'desert-elephant': { size: 0.5 },
	'bowhead-whale': { size: 0.85 },
	lumpsucker: { size: 0.85 },
	'stag-beetle': { size: 0.85 },
	// A narrow head between antlers, or on a long neck: a bigger hat, to be seen.
	deer: { size: 1.35 },
	'roe-deer': { size: 1.3 },
	reindeer: { size: 1.35 },
	moose: { size: 1.5, forward: 0.3 },
	'grey-heron': { size: 1.25 },
	'mute-swan': { size: 1.3 },
	'barnacle-goose': { size: 1.2 },
	// The body is marked, as it has no head of its own: forward, down to over the eyes.
	'polar-cod': { size: 1.35, forward: 1.1, up: -0.1, tilt: -0.2 },
	'arctic-char': { size: 1.25, forward: 1.3, up: -0.12, tilt: -0.2 },
	icefish: { size: 1.05, forward: 1.35, up: 0.02, tilt: -0.1 },
	'minke-whale': { size: 0.7, forward: 0.9, up: -0.12, tilt: -0.15 },
	// Behind the spout.
	whale: { size: 0.6, forward: -0.12 }
};

/** The head width the skins' hats are made for: a little over the trainer's own (0.24). */
const MADE_FOR = 0.25;
/** Where the trainer's head ends and its hat begins. */
const TRAINER_TOP = 0.71;
/**
 * How far a hat is pulled down over the head, in head widths: a round head
 * goes up into it, a flat one holds it on top, a hair down so no light shows under it.
 */
const PULLED_DOWN = { round: 0.12, flat: 0.02 };
/**
 * The hats that close round the trainer's whole head sit on top of an
 * animal's instead, or they would hide its face: how much higher, on the
 * trainer's frame.
 */
const RAISED: Readonly<Record<string, number>> = {
	'knight-helmet': 0.17,
	'space-helmet': 0.2,
	'fox-hood': 0.06
};

/** Hat `hat` placed on the head of `rig`, a figure of `speciesId` part by part, in the rig's frame. */
export function hatFor(rig: THREE.Object3D, speciesId: string, hat: string): THREE.Group {
	let on: THREE.Object3D | null = null;
	rig.traverse((o) => {
		if (o.userData.head === true) on = o;
	});
	if (!on) throw new Error(`No head to put a hat on: ${speciesId}`);
	rig.updateWorldMatrix(true, true);
	// The part's own vertices, not its turned box: a tipped head's top is where its top is.
	const box = new THREE.Box3().setFromObject(on, true);
	const width = box.max.x - box.min.x;
	const round = !((on as THREE.Mesh).geometry instanceof THREE.BoxGeometry);
	const fit = FITS[speciesId] ?? {};
	const group = new THREE.Group();
	group.name = 'hat';
	for (const part of skinParts(hat)?.body ?? []) {
		if (part.name === HAIR) continue; // the trainer's own, where the hat leaves the head bare
		part.position.y -= TRAINER_TOP - (RAISED[hat] ?? 0);
		group.add(part);
	}
	group.scale.setScalar((width / MADE_FOR) * (fit.size ?? 1));
	group.rotation.x = -(fit.tilt ?? 0);
	group.position.set(
		(box.min.x + box.max.x) / 2,
		box.max.y + width * ((fit.up ?? 0) - PULLED_DOWN[round ? 'round' : 'flat']),
		(box.min.z + box.max.z) / 2 + width * (fit.forward ?? 0)
	);
	return group;
}
