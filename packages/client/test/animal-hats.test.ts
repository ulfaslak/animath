import { ANIMALS, SKINS } from '@mathgame/engine';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COPY, LANGUAGES } from '../src/copy/languages';
import { flatten } from '../src/copy/translate';
import {
	animateIdle,
	buildAnimalMesh,
	buildAnimalParts,
	disposeFigure,
	figureHeights
} from '../src/render/animals';
import { shapesInUse } from '../src/render/merge';

/**
 * Wild animals in hats (`render/animal-hats.ts`). Whether a hat looks right is
 * checked by eye (`?zoo=hats`); this pins what holds for every species: it
 * has a head, the hat sits on it, and the figure stays the animal's in one mesh.
 */
const HATS = SKINS.filter((s) => s.slot === 'hat').map((s) => s.id);

function meshes(figure: THREE.Object3D): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	figure.traverse((o) => {
		if (o instanceof THREE.Mesh) found.push(o);
	});
	return found;
}

describe('a hat on every animal', () => {
	it('sits on the head of every species: touching it, over its middle, and showing above it', () => {
		const bad: string[] = [];
		for (const { id } of ANIMALS) {
			const figure = buildAnimalParts(id, 'top-hat');
			figure.updateMatrixWorld(true);
			let head: THREE.Object3D | null = null;
			figure.traverse((o) => {
				if (o.userData.head === true) head = o;
			});
			const hat = new THREE.Box3().setFromObject(figure.getObjectByName('hat')!, true);
			const on = new THREE.Box3().setFromObject(head!, true);
			const middle = hat.getCenter(new THREE.Vector3());
			const gap = hat.min.y - on.max.y;
			if (gap > 0) bad.push(`${id}: ${gap.toFixed(3)} over the head`);
			if (hat.max.y <= on.max.y) bad.push(`${id}: sunk in the head`);
			if (Math.abs(middle.x) > 0.01) bad.push(`${id}: aside`);
			if (middle.z < on.min.z || middle.z > on.max.z) bad.push(`${id}: in front or behind`);
		}
		expect(bad).toEqual([]);
	});

	it('costs no draw call, and leaves the animal its size, its feet and the way it lies down', () => {
		const bad: string[] = [];
		ANIMALS.forEach(({ id }, i) => {
			const hat = HATS[i % HATS.length]!;
			const [bare, worn] = [buildAnimalMesh(id), buildAnimalMesh(id, hat)];
			if (meshes(worn).length !== 1) bad.push(`${id}: ${meshes(worn).length} meshes`);
			if (figureHeights(worn).height !== figureHeights(bare).height) bad.push(`${id}: height`);
			if (figureHeights(worn).top < figureHeights(worn).height) bad.push(`${id}: top`);
			for (const figure of [bare, worn]) {
				figure.userData.rest = 1;
				animateIdle(figure, 0.4);
			}
			const [a, b] = [bare.children[0]!, worn.children[0]!];
			if (!a.position.equals(b.position) || !a.scale.equals(b.scale)) bad.push(`${id}: rest`);
			for (const figure of [bare, worn]) disposeFigure(figure);
		});
		expect(bad).toEqual([]);
	});

	it('takes every hat of the library, and draws a bare animal for anything else', () => {
		const count = (hat?: string) => {
			const figure = buildAnimalMesh('fox', hat);
			const n = meshes(figure)[0]!.geometry.getAttribute('position').count;
			disposeFigure(figure);
			return n;
		};
		const bare = count();
		for (const hat of HATS) expect(count(hat), hat).toBeGreaterThan(bare);
		expect(count('later-hat')).toBe(bare);
		expect(count('tuxedo')).toBe(bare);
	});

	it('shares no shape between a hat and none, and frees each with its last figure', () => {
		const [bare, worn] = [buildAnimalMesh('otter'), buildAnimalMesh('otter', 'crown')];
		expect(shapesInUse().get('animal:otter')).toBe(1);
		expect(shapesInUse().get('animal:otter:crown')).toBe(1);
		disposeFigure(worn);
		expect(shapesInUse().has('animal:otter:crown')).toBe(false);
		disposeFigure(bare);
	});
});

describe('the words for a hat', () => {
	it.each(['hat', 'hatLabel'])(
		'every hat has its battle.%s in every language, and nothing else does',
		(block) => {
			for (const lang of LANGUAGES) {
				const keys = [...flatten(COPY[lang]).keys()].filter((k) =>
					k.startsWith(`battle.${block}.`)
				);
				expect(keys.map((k) => k.slice(`battle.${block}.`.length)).sort(), lang).toEqual(
					[...HATS].sort()
				);
			}
		}
	);
});
