import { RARITIES, SKINS, SKIN_IDS, SKIN_SLOTS, type Outfit } from '@mathgame/engine';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COPY, LANGUAGES } from '../src/copy/languages';
import { flatten } from '../src/copy/translate';
import { buildPlayerMesh, disposeFigure } from '../src/render/animals';
import { PLAYER_LOOK } from '../src/render/palette';
import { DRAWN_SKINS, HEAD_HEIGHT, outfitKey, tagHeight } from '../src/render/skins';
import { wardrobeOrder, wardrobeRows } from '../src/state/wardrobe.svelte';

/** The trainer wearing `outfit`, measured, then freed. */
function measured(outfit: Outfit): { box: THREE.Box3; parts: number } {
	const figure = buildPlayerMesh({ ...PLAYER_LOOK, outfit });
	figure.updateMatrixWorld(true);
	const box = new THREE.Box3().setFromObject(figure);
	let parts = 0;
	figure.traverse((o) => {
		if ((o as THREE.Mesh).isMesh) {
			const position = (o as THREE.Mesh).geometry.getAttribute('position');
			parts += position ? position.count : 0;
		}
	});
	disposeFigure(figure);
	return { box, parts };
}

describe('the skins on the trainer', () => {
	it('every skin of the library has a look here, and nothing else does', () => {
		expect([...DRAWN_SKINS]).toEqual([...SKIN_IDS]);
	});

	it('every skin, slot and rarity has its words in every language, and no skin that is not in the library does', () => {
		const missing: string[] = [];
		for (const lang of LANGUAGES) {
			const copy = flatten(COPY[lang]);
			const need = (key: string) => {
				if (!copy.has(key)) missing.push(`${lang}: ${key}`);
			};
			for (const id of SKIN_IDS) need(`skins.names.${id}`);
			for (const slot of SKIN_SLOTS) need(`skins.slots.${slot}`);
			for (const rarity of RARITIES) need(`skins.rarity.${rarity}`);
			for (const key of copy.keys()) {
				const id = /^skins\.names\.(.+)$/.exec(key)?.[1];
				if (id !== undefined && !SKIN_IDS.includes(id)) missing.push(`${lang}: ${key} has no skin`);
			}
		}
		expect(missing).toEqual([]);
	});

	it('every skin changes the trainer, and its name over a friend stands clear above it', () => {
		const plain = measured({});
		const unseen: string[] = [];
		const covered: string[] = [];
		for (const skin of SKINS) {
			const outfit = { [skin.slot]: skin.id };
			const { box, parts } = measured(outfit);
			// A skin adds parts, or for a shirt at least colours the trainer differently.
			const sameShape = parts === plain.parts && box.equals(plain.box);
			if (sameShape && skin.slot !== 'shirt') unseen.push(skin.id);
			if (tagHeight(outfit) < box.max.y + 0.1) covered.push(`${skin.id}: ${box.max.y.toFixed(2)}`);
		}
		expect(unseen).toEqual([]);
		expect(covered).toEqual([]);
		// The plain trainer's tag stays where it always stood.
		expect(tagHeight({})).toBe(HEAD_HEIGHT);
	});

	it('a figure per outfit: the same outfit shares its shape, another builds its own', () => {
		const a = buildPlayerMesh({ ...PLAYER_LOOK, outfit: { hat: 'crown', back: 'red-cape' } });
		const b = buildPlayerMesh({ ...PLAYER_LOOK, outfit: { back: 'red-cape', hat: 'crown' } });
		const c = buildPlayerMesh({ ...PLAYER_LOOK, outfit: { hat: 'crown' } });
		const geometry = (g: THREE.Group) => {
			let found: THREE.BufferGeometry | null = null;
			g.traverse((o) => {
				if (!found && (o as THREE.Mesh).isMesh) found = (o as THREE.Mesh).geometry;
			});
			return found;
		};
		expect(outfitKey({ hat: 'crown', back: 'red-cape' })).toBe(
			outfitKey({ back: 'red-cape', hat: 'crown' })
		);
		expect(geometry(a)).toBe(geometry(b));
		expect(geometry(a)).not.toBe(geometry(c));
		for (const g of [a, b, c]) disposeFigure(g);
	});
});

describe('the Skins page', () => {
	it('lays the skins won slot by slot in the library’s order, a later build’s left out, each slot starting a row', () => {
		const owned = [
			'red-cape',
			'crown',
			'future-hat',
			'sunglasses',
			'santa-hat',
			'top-hat',
			'tuxedo'
		];
		expect(wardrobeOrder(owned).map((s) => s.id)).toEqual([
			'santa-hat',
			'top-hat',
			'crown',
			'sunglasses',
			'tuxedo',
			'red-cape'
		]);
		expect(wardrobeRows(owned, 2)).toEqual([
			{ start: 0, length: 2 },
			{ start: 2, length: 1 },
			{ start: 3, length: 1 },
			{ start: 4, length: 1 },
			{ start: 5, length: 1 }
		]);
		expect(wardrobeRows([], 4)).toEqual([]);
	});
});
