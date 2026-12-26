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
	readOutfit,
	skinsLeft,
	type Skin
} from '../src/skins/catalog.js';
import { giveSkin } from '../src/skins/give.js';
import {
	SKIN_SETS,
	getSkinSet,
	ownsSet,
	putOnSet,
	setCompletedBy,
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
	'parrot',
	// The holidays'.
	'cat-king-crown',
	'jester-hat',
	'eggshell-hat',
	'easter-bonnet',
	'pumpkin-hat',
	'witch-hat',
	'cat-whiskers',
	'carnival-mask',
	'chick-beak',
	'bunny-nose',
	'pumpkin-nose',
	'bat-glasses',
	'cat-suit',
	'harlequin-suit',
	'chick-suit',
	'painted-egg-shirt',
	'pumpkin-suit',
	'skeleton-shirt',
	'cat-tail',
	'carnival-twigs',
	'chick-wings',
	'egg-basket',
	'bat-wings',
	'ghost-buddy'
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
	/** The skins of no holiday: all a draw gives unless a holiday asks for its own. */
	const OWN = SKINS.filter((s) => s.holiday === undefined).map((s) => s.id);

	it('never gives a skin the kid owns, and gives none once every one is owned', () => {
		const rng = new Rng(7);
		for (let i = 0; i < 500; i++) {
			const owned = SKIN_IDS.filter(() => rng.chance(0.7));
			const won = drawSkin(rng, owned);
			if (OWN.every((id) => owned.includes(id))) expect(won).toBeNull();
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
			const ids = OWN.filter((id) => getSkin(id)!.rarity === rarity);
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

describe("a holiday's skins", () => {
	const HOLIDAYS = ['fastelavn', 'easter', 'halloween'] as const;

	it('are eight each, two a slot, more than one year gives', () => {
		for (const holiday of HOLIDAYS) {
			const pool = SKINS.filter((s) => s.holiday === holiday);
			for (const slot of SKIN_SLOTS) {
				expect(pool.filter((s) => s.slot === slot).length, `${holiday} ${slot}`).toBe(2);
			}
		}
		expect(SKINS.filter((s) => s.holiday !== undefined).length).toBe(24);
	});

	it('are drawn only for their own holiday, each of them, and nothing else is', () => {
		for (const holiday of [...HOLIDAYS, undefined]) {
			const pool = SKINS.filter((s) => s.holiday === holiday).map((s) => s.id);
			const won = new Set<string>();
			for (let i = 0; i < 4000; i++)
				won.add(drawSkin(new Rng(hashInts(5, i)), [], holiday ? { holiday } : {})!);
			expect([...won].sort(), String(holiday)).toEqual([...pool].sort());
			expect(drawSkin(new Rng(1), pool, holiday ? { holiday } : {})).toBeNull();
		}
	});
});

describe('the pools of drawSkin', () => {
	const egg: Skin = { id: 'test-egg', slot: 'hat', rarity: 'legendary', holiday: 'easter' };
	const wig: Skin = { id: 'test-wig', slot: 'hat', rarity: 'common', holiday: 'halloween' };
	const tail: Skin = { id: 'test-tail', slot: 'back', rarity: 'common', holiday: 'easter' };
	/** The library with a few holiday skins in it. */
	function withHolidays(run: () => void): void {
		const library = SKINS as Skin[];
		const size = library.length;
		library.push(egg, wig, tail);
		try {
			run();
		} finally {
			library.length = size;
		}
	}
	const drawn = (pool?: Parameters<typeof drawSkin>[2], owned: string[] = []) =>
		new Set(Array.from({ length: 3000 }, (_, i) => drawSkin(new Rng(hashInts(5, i)), owned, pool)));

	it('gives a holiday’s skins only from that holiday’s pool, and that pool gives no other', () => {
		withHolidays(() => {
			const plain = SKINS.filter((s) => s.holiday === undefined).map((s) => s.id);
			expect(drawn()).toEqual(new Set(plain));
			const easter = SKINS.filter((s) => s.holiday === 'easter').map((s) => s.id);
			expect(drawn({ holiday: 'easter' })).toEqual(new Set(easter));
			// Nothing left of it: nothing, never a skin of another pool.
			expect(drawn({ holiday: 'easter' }, easter)).toEqual(new Set([null]));
			// Every plain skin won: nothing, though a holiday's are left.
			expect(drawn({}, plain)).toEqual(new Set([null]));
		});
	});

	it('keeps to the slot asked for, a holiday’s too', () => {
		withHolidays(() => {
			for (const slot of SKIN_SLOTS) {
				const ids = SKINS.filter((s) => s.slot === slot && s.holiday === undefined);
				expect(drawn({ slot }), slot).toEqual(new Set(ids.map((s) => s.id)));
			}
			const backs = [...drawn({ slot: 'back', holiday: 'easter' })];
			expect(backs).toContain('test-tail');
			expect(backs).not.toContain('test-egg');
		});
	});

	it('skinsLeft is empty exactly when a draw gives none', () => {
		const hats = SKINS.filter((s) => s.slot === 'hat').map((s) => s.id);
		expect(skinsLeft(hats, { slot: 'hat' })).toEqual([]);
		expect(drawSkin(new Rng(1), hats, { slot: 'hat' })).toBeNull();
		expect(skinsLeft(hats.slice(1), { slot: 'hat' }).map((s) => s.id)).toEqual([hats[0]]);
		expect(drawSkin(new Rng(1), hats.slice(1), { slot: 'hat' })).toBe(hats[0]);
	});

	it('draws for a calendar door the same skins whatever pools there are', () => {
		// Pinned with the 64 skins the sets brought. A holiday's skin never changes these; a new skin of no holiday may.
		const won: string[] = [];
		for (let i = 0; i < 12; i++) won.push(drawSkin(new Rng(hashInts(2026, i)), won)!);
		expect(won).toEqual([
			'bobble-hat',
			'red-cape',
			'top-hat',
			'cloud-jumper',
			'rock-jacket',
			'ski-goggles',
			'tiger-stripes',
			'lumberjack-shirt',
			'cowboy-hat',
			'fox-jumper',
			'sailor-shirt',
			'fox-hood'
		]);
	});
});

describe('giveSkin', () => {
	it('adds each skin last and wears it in its own slot, whatever the slot wore', () => {
		for (const s of SKINS) {
			const before = {
				skins: ['later-skin'],
				outfit: { hat: 'later-skin', face: 'later-skin', shirt: 'later-skin', tail: 'later-skin' }
			};
			const kept = structuredClone(before);
			expect(giveSkin(before, s.id)).toEqual({
				skins: ['later-skin', s.id],
				outfit: { ...kept.outfit, [s.slot]: s.id }
			});
			expect(before).toEqual(kept);
		}
	});

	it('puts the whole set on with the piece that completes it, whatever the order won, and with no other', () => {
		for (const set of SKIN_SETS) {
			const last = set.pieces.length - 1;
			for (let first = 0; first <= last; first++) {
				let wardrobe = { skins: [] as string[], outfit: {} as Record<string, string> };
				set.pieces.forEach((_, k) => {
					const piece = set.pieces[(first + k) % set.pieces.length]!;
					// Everything taken off in between: only the set's own rule puts it back on.
					wardrobe = giveSkin({ skins: wardrobe.skins, outfit: { tail: 'later' } }, piece)!;
					expect(wornSet(wardrobe.outfit), piece).toBe(k === last ? set : null);
					expect(Object.keys(wardrobe.outfit)).toHaveLength(k === last ? last + 2 : 2);
					expect(wardrobe.outfit.tail).toBe('later');
				});
				// Later wins never make an earlier piece the one that completed it.
				const { skins } = giveSkin(wardrobe, 'top-hat')!;
				expect(set.pieces.filter((p) => setCompletedBy(p, skins))).toEqual([skins[last]]);
			}
		}
		expect(setCompletedBy('top-hat', ['top-hat'])).toBeUndefined();
		expect(setCompletedBy('crown', [])).toBeUndefined();
	});

	it('gives nothing for a skin owned already, worn or not, or one this build lacks', () => {
		expect(giveSkin({ skins: ['crown'], outfit: {} }, 'crown')).toBeNull();
		expect(giveSkin({ skins: [], outfit: {} }, 'later-skin')).toBeNull();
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
