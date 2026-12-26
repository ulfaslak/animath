import { describe, expect, it } from 'vitest';
import { Rng, hashInts } from '../src/rng.js';
import { isContentId } from '../src/save.js';
import { MAX_LOOK_ID, MAX_LOOK_SLOTS } from '../src/net/protocol.js';
import {
	RARITIES,
	RARITY_WEIGHTS,
	SKINS,
	SKIN_IDS,
	SKIN_SLOTS,
	drawSkin,
	getSkin,
	isSkinId,
	isSkinSlot,
	readOutfit
} from '../src/skins/catalog.js';
import {
	SKIN_SETS,
	getSkinSet,
	ownsSet,
	putOnSet,
	setOfSkin,
	takeOffSet,
	wornSet
} from '../src/skins/sets.js';

/**
 * Every skin id that has ever shipped. A save keeps the ids it has won, so an
 * id never leaves the library and is never renamed: add new ones here, never
 * take one out.
 */
const SHIPPED = [
	'santa-hat',
	'elf-hat',
	'reindeer-antlers',
	'bobble-hat',
	'backwards-cap',
	'top-hat',
	'cowboy-hat',
	'pirate-hat',
	'viking-helmet',
	'wizard-hat',
	'crown',
	'party-hat',
	'chef-hat',
	'bunny-ears',
	'knight-helmet',
	'halo',
	'space-helmet',
	'fox-hood',
	'flower-crown',
	'propeller-cap',
	'round-glasses',
	'sunglasses',
	'party-glasses',
	'ski-goggles',
	'moustache',
	'clown-nose',
	'eye-patch',
	'hero-mask',
	'santa-beard',
	'monocle',
	'christmas-jumper',
	'sailor-shirt',
	'football-shirt',
	'tuxedo',
	'hero-suit',
	'knight-armour',
	'rainbow-shirt',
	'lumberjack-shirt',
	'hoodie',
	'space-suit',
	'golden-armour',
	'penguin-suit',
	'tiger-stripes',
	'overalls',
	'red-cape',
	'royal-cape',
	'butterfly-wings',
	'angel-wings',
	'dragon-wings',
	'backpack',
	'jetpack',
	'turtle-shell',
	'fox-tail',
	'scarf',
	'guitar',
	'balloon',
	'wizard-beard',
	'fox-jumper',
	'cloud-jumper',
	'wizard-robe',
	'flower-shirt',
	'rock-jacket',
	'knight-shield',
	'parrot'
];

describe('the skin library', () => {
	it('keeps every id that has shipped, each once, shaped as a catalog id', () => {
		for (const id of SHIPPED) expect(isSkinId(id), id).toBe(true);
		expect(new Set(SKIN_IDS).size).toBe(SKIN_IDS.length);
		for (const id of SKIN_IDS) {
			expect(isContentId(id), id).toBe(true);
			expect(SHIPPED, `add ${id} to SHIPPED`).toContain(id);
		}
	});

	it('fits every slot and skin on the wire, where a longer id would refuse the whole message', () => {
		// A kid wearing a skin whose id is too long would vanish from every other screen.
		expect(SKIN_SLOTS.length).toBeLessThanOrEqual(MAX_LOOK_SLOTS);
		for (const slot of SKIN_SLOTS) expect(slot.length, slot).toBeLessThanOrEqual(MAX_LOOK_ID);
		for (const id of SKIN_IDS) expect(id.length, id).toBeLessThanOrEqual(MAX_LOOK_ID);
	});

	it('has skins in every slot and of every rarity, and a skin knows its own', () => {
		for (const slot of SKIN_SLOTS)
			expect(
				SKINS.some((s) => s.slot === slot),
				slot
			).toBe(true);
		for (const rarity of RARITIES) {
			expect(
				SKINS.some((s) => s.rarity === rarity),
				rarity
			).toBe(true);
		}
		for (const s of SKINS) expect(getSkin(s.id)).toBe(s);
		expect(getSkin('later-skin')).toBeUndefined();
		expect(isSkinSlot('hat')).toBe(true);
		expect(isSkinSlot('tail')).toBe(false);
	});

	it('weighs the rarities in percent, rarer always less likely', () => {
		expect(RARITIES.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0)).toBe(100);
		for (let i = 1; i < RARITIES.length; i++) {
			expect(RARITY_WEIGHTS[RARITIES[i]!]).toBeLessThan(RARITY_WEIGHTS[RARITIES[i - 1]!]);
		}
	});
});

describe('drawSkin', () => {
	it('never gives a skin the kid owns, and gives none once every one is owned', () => {
		const rng = new Rng(7);
		for (let i = 0; i < 500; i++) {
			const owned = SKIN_IDS.filter(() => rng.chance(0.7));
			const won = drawSkin(rng, owned);
			if (owned.length === SKIN_IDS.length) expect(won).toBeNull();
			else {
				expect(isSkinId(won)).toBe(true);
				expect(owned).not.toContain(won);
			}
		}
		expect(drawSkin(new Rng(1), [...SKIN_IDS, 'later-skin'])).toBeNull();
	});

	it('draws each rarity as often as its weight says, and each skin of a rarity alike', () => {
		const N = 40_000;
		const byRarity = new Map<string, number>();
		const bySkin = new Map<string, number>();
		for (let i = 0; i < N; i++) {
			const id = drawSkin(new Rng(hashInts(11, i)), [])!;
			const rarity = getSkin(id)!.rarity;
			byRarity.set(rarity, (byRarity.get(rarity) ?? 0) + 1);
			bySkin.set(id, (bySkin.get(id) ?? 0) + 1);
		}
		for (const rarity of RARITIES) {
			const share = (byRarity.get(rarity) ?? 0) / N;
			// Five standard deviations of a share over N draws.
			const p = RARITY_WEIGHTS[rarity] / 100;
			expect(Math.abs(share - p), rarity).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / N));
			const ids = SKINS.filter((s) => s.rarity === rarity).map((s) => s.id);
			const each = (p * N) / ids.length;
			for (const id of ids) {
				expect(Math.abs((bySkin.get(id) ?? 0) - each), id).toBeLessThan(5 * Math.sqrt(each));
			}
		}
	});

	it('weighs only the rarities with a skin left: with every common owned, none is ever drawn', () => {
		const commons = SKINS.filter((s) => s.rarity === 'common').map((s) => s.id);
		let legendary = 0;
		const N = 10_000;
		for (let i = 0; i < N; i++) {
			const id = drawSkin(new Rng(hashInts(3, i)), commons)!;
			expect(getSkin(id)!.rarity).not.toBe('common');
			if (getSkin(id)!.rarity === 'legendary') legendary++;
		}
		// Legendary's share among rare, epic and legendary: 8 / 55.
		const p = RARITY_WEIGHTS.legendary / (100 - RARITY_WEIGHTS.common);
		expect(Math.abs(legendary / N - p)).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / N));
	});
});

describe('readOutfit', () => {
	it('keeps a skin of this build in its own slot, and leaves out the rest', () => {
		expect(readOutfit({ hat: 'crown', face: 'sunglasses' })).toEqual({
			hat: 'crown',
			face: 'sunglasses'
		});
		// A skin in another slot's place, a slot or a skin a later build added: nothing worn there.
		expect(readOutfit({ hat: 'sunglasses', tail: 'fox-tail', back: 'later-skin' })).toEqual({});
		expect(readOutfit(undefined)).toEqual({});
		expect(
			readOutfit({ __proto__: { hat: 'crown' } } as unknown as Record<string, string>)
		).toEqual({});
	});
});

describe('the skin sets', () => {
	it('each has three or four skins of this build, a slot each in the slots’ order, and no skin is in two', () => {
		const ids = SKIN_SETS.map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
		const pieces = SKIN_SETS.flatMap((s) => s.pieces);
		expect(new Set(pieces).size).toBe(pieces.length);
		for (const s of SKIN_SETS) {
			const slots = s.pieces.map((p) => SKIN_SLOTS.indexOf(getSkin(p)!.slot));
			// Three of the four slots at least, so an outfit never wears two sets whole.
			expect(s.pieces.length, s.id).toBeGreaterThan(SKIN_SLOTS.length / 2);
			expect(slots, s.id).toEqual([...new Set(slots)].sort((a, b) => a - b));
			for (const p of s.pieces) expect(setOfSkin(p)).toBe(s);
			expect(getSkinSet(s.id)).toBe(s);
		}
		expect(getSkinSet('later-set')).toBeUndefined();
		expect(getSkinSet(7)).toBeUndefined();
		expect(setOfSkin('top-hat')).toBeUndefined();
	});

	it('is worn only with every piece on, whatever else is, and goes on and off leaving the other slots', () => {
		for (const s of SKIN_SETS) {
			const other = { face: 'monocle', tail: 'later-tail' };
			const on = putOnSet(other, s);
			expect(wornSet(on)).toBe(s);
			expect(on.tail).toBe('later-tail');
			expect(ownsSet(s, [...s.pieces, 'later-skin'])).toBe(true);
			for (const p of s.pieces) {
				const { [getSkin(p)!.slot]: _off, ...rest } = on;
				expect(wornSet(rest), p).toBeNull();
				expect(
					ownsSet(
						s,
						s.pieces.filter((q) => q !== p)
					)
				).toBe(false);
			}
			const off = takeOffSet(on, s);
			expect(Object.values(off).some((id) => s.pieces.includes(id))).toBe(false);
			expect(off.tail).toBe('later-tail');
			expect(other).toEqual({ face: 'monocle', tail: 'later-tail' });
		}
		expect(wornSet({})).toBeNull();
		expect(wornSet(undefined)).toBeNull();
	});
});
