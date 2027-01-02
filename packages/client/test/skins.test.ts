import {
	RARITIES,
	SKINS,
	SKIN_IDS,
	SKIN_POWERS,
	SKIN_SETS,
	SKIN_SLOTS,
	putOnSet,
	type Outfit
} from '@mathgame/engine';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COPY, LANGUAGES } from '../src/copy/languages';
import { flatten } from '../src/copy/translate';
import { buildPlayerMesh, disposeFigure } from '../src/render/animals';
import { PLAYER_LOOK } from '../src/render/palette';
import { POWER_LOOKS, airEffect, takeOffCues } from '../src/render/power-looks';
import { BURST_SECONDS, SET_EFFECTS, SetAura } from '../src/render/set-effects';
import { DRAWN_SKINS, HEAD_HEIGHT, outfitKey, tagHeight } from '../src/render/skins';
import {
	setPictureKey,
	wardrobeOrder,
	wardrobeRows,
	wardrobeTiles
} from '../src/state/wardrobe.svelte';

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
			for (const set of SKIN_SETS) need(`skins.sets.names.${set.id}`);
			for (const power of SKIN_POWERS) need(`skins.powers.${power.id}`);
			for (const key of copy.keys()) {
				const set = /^skins\.sets\.names\.(.+)$/.exec(key)?.[1];
				if (set !== undefined && !SKIN_SETS.some((s) => s.id === set))
					missing.push(`${lang}: ${key} has no set`);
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
			// The four sets these are pieces of (hero, Santa, royal, rock star), then the slots.
			{ start: 0, length: 2 },
			{ start: 2, length: 2 },
			{ start: 4, length: 2 },
			{ start: 6, length: 1 },
			{ start: 7, length: 1 },
			{ start: 8, length: 1 },
			{ start: 9, length: 1 }
		]);
		expect(wardrobeRows([], 4)).toEqual([]);
	});

	it('lays the sets with a piece won before the skins, in rows of their own, and says nothing of the others', () => {
		const tiles = wardrobeTiles(['crown', 'jetpack', 'space-suit', 'top-hat']);
		expect(tiles.map((x) => (x.kind === 'set' ? `${x.set.id}:${x.have}` : x.id))).toEqual([
			'space:space-suit,jetpack',
			'royal:crown',
			'top-hat',
			'crown',
			'space-suit',
			'jetpack'
		]);
		// Its picture is drawn again as a piece is won.
		expect(tiles[0]!.kind === 'set' && setPictureKey(tiles[0]!)).toBe(
			'set:space:space-suit+jetpack'
		);
	});
});

describe('the effect of a whole set', () => {
	const matrices = (figure: THREE.Group): number[] | null => {
		const mesh = figure.children.find((c) => c instanceof THREE.InstancedMesh);
		return mesh ? Array.from((mesh as THREE.InstancedMesh).instanceMatrix.array) : null;
	};
	const dressed = (id: string, fresh = false) => {
		const outfit = putOnSet(
			{},
			SKIN_SETS.find((s) => s.id === id)!
		);
		const figure = buildPlayerMesh({ ...PLAYER_LOOK, outfit });
		const aura = new SetAura(figure);
		aura.wear(outfit, fresh);
		return { figure, aura, outfit };
	};

	it('every set has one, and nothing else does', () => {
		expect(Object.keys(SET_EFFECTS).sort()).toEqual(SKIN_SETS.map((s) => s.id).sort());
	});

	it('stays round the trainer, clear of the name over it but for a stray flake, at every moment, walking or not, bursting or not', () => {
		const at = new THREE.Matrix4();
		const p = new THREE.Vector3();
		for (const { id } of SKIN_SETS) {
			const { figure, aura } = dressed(id, true);
			let [out, top, low, solid] = [0, -Infinity, Infinity, true];
			// The largest each copy gets, by its thinnest side: a mirrored wing must show as well.
			const largest = Array.from({ length: SET_EFFECTS[id]!.count }, () => 0);
			const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
			for (let k = 0; k < 400; k++) {
				aura.update(1e5 + k * 0.05, 0.05, k % 80 > 40, 1, false);
				const mesh = figure.children.at(-1) as THREE.InstancedMesh;
				solid &&= !mesh.castShadow && mesh.instanceMatrix.array.every(Number.isFinite);
				for (let i = 0; i < mesh.count; i++) {
					mesh.getMatrixAt(i, at);
					p.setFromMatrixPosition(at);
					at.extractBasis(x, y, z);
					largest[i] = Math.max(largest[i]!, Math.min(x.length(), y.length(), z.length()));
					out = Math.max(out, Math.hypot(p.x, p.z));
					top = Math.max(top, p.y);
					low = Math.min(low, p.y);
				}
			}
			expect(solid, id).toBe(true);
			expect(Math.min(...largest), id).toBeGreaterThan(0.01);
			expect(out, id).toBeLessThan(1.6);
			expect(top, id).toBeLessThan(1.6);
			expect(low, id).toBeGreaterThan(-0.35);
			aura.dispose();
			disposeFigure(figure);
		}
	});

	it('is there only while every piece is worn, one mesh at most, never the figure’s first child', () => {
		const { figure, aura, outfit } = dressed('space');
		const rig = figure.children[0];
		expect(aura.set).toBe('space');
		aura.wear({ ...outfit, face: 'sunglasses' }, true);
		expect([aura.set, figure.children.length]).toEqual(['space', 2]);
		aura.wear(putOnSet({}, SKIN_SETS[1]!), true);
		expect([aura.set, figure.children.length]).toEqual(['knight', 2]);
		aura.wear({ hat: 'space-helmet' }, true);
		expect([aura.set, matrices(figure), figure.children[0]]).toEqual([null, null, rig]);
		disposeFigure(figure);
	});

	it('gives way to the effect of a skin power at work, and comes back after it', () => {
		const { figure, aura } = dressed('knight');
		aura.show('space');
		expect([aura.set, figure.children.length]).toEqual(['space', 2]);
		aura.show(null);
		expect([aura.set, figure.children.length]).toEqual(['knight', 2]);
		// Taken off in the air: nothing is left once the power is over.
		aura.show('space');
		aura.wear({}, false);
		expect(aura.set).toBe('space');
		aura.show(null);
		expect([aura.set, figure.children.length]).toEqual([null, 1]);
		disposeFigure(figure);
	});

	it('a skin power shows an effect there is, only with its skin on and its tool owned', () => {
		for (const [id, look] of Object.entries(POWER_LOOKS)) {
			expect(
				SKIN_POWERS.some((p) => p.id === id),
				id
			).toBe(true);
			if (look.inTheAir) expect(SET_EFFECTS[look.inTheAir], id).toBeDefined();
		}
		const outfit = { back: 'jetpack' };
		expect(airEffect({ outfit, items: ['glider'] })).toBe('space');
		expect(takeOffCues({ outfit, items: ['glider'] })).toEqual(['jet']);
		expect(airEffect({ outfit, items: [] })).toBeNull();
		expect(airEffect({ outfit: { back: 'red-cape' }, items: ['glider'] })).toBeNull();
	});

	it('keeps its opening burst while something covers the world, then plays it, and a friend’s opens with none', () => {
		const wide = (figure: THREE.Group) => {
			const m = matrices(figure)!;
			return Math.max(...m.filter((_, i) => i % 16 === 12).map(Math.abs));
		};
		const [{ figure, aura }, still] = [dressed('royal', true), dressed('royal')];
		for (let k = 0; k < 100; k++) aura.update(5, 0.05, false, 1, false, true);
		still.aura.update(5, 0.05, false, 1, false);
		expect(wide(figure)).toBeCloseTo(wide(still.figure));
		aura.update(5, BURST_SECONDS / 4, false, 1, false);
		expect(wide(figure)).toBeGreaterThan(wide(still.figure) * 1.7);
		for (let k = 0; k < 20; k++) aura.update(5, 0.06, false, 1, false);
		expect(wide(figure)).toBeCloseTo(wide(still.figure));
		for (const d of [{ figure, aura }, still]) {
			d.aura.dispose();
			disposeFigure(d.figure);
		}
	});

	it('stands still with reduced motion, with no burst, and is gone with a trainer who has faded', () => {
		for (const { id } of SKIN_SETS) {
			const { figure, aura } = dressed(id, true);
			aura.update(10, 0.016, true, 1, true);
			const before = matrices(figure);
			aura.update(10 + BURST_SECONDS / 2, 0.016, true, 1, true);
			expect(matrices(figure), id).toEqual(before);
			aura.update(12, 0.016, false, 0, true);
			expect(figure.children.at(-1)!.visible, id).toBe(false);
			aura.dispose();
			disposeFigure(figure);
		}
	});
});
