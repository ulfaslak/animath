import type { Rng } from '../rng.js';

/**
 * Skins ([[PRODUCT]] §4 "Skins"): things a kid's trainer wears, a hat, a face
 * (glasses, a nose, a beard), a shirt or something on the back, each won as a
 * prize and kept for good. A skin is a look only: it changes nothing in the
 * game. Other players see what a kid wears.
 *
 * The engine knows each skin's id, the slot it is worn in and how rare it is;
 * its name is the copy files' (`skins.<id>`) and its look the client's
 * (`render/skins.ts`). An id is never renamed or taken out once a build has
 * shipped it: a save keeps the ids it has won, and a build keeps an id it does
 * not have as it is, and draws nothing for it.
 */

/** Where a skin is worn. One skin a slot at a time. */
export type SkinSlot = 'hat' | 'face' | 'shirt' | 'back';

/** The slots, in the order the wardrobe lists them. */
export const SKIN_SLOTS: readonly SkinSlot[] = ['hat', 'face', 'shirt', 'back'];

/** How rare a skin is: a rarer one is less likely to be won (`RARITY_WEIGHTS`). */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** The rarities, commonest first. */
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary'];

/** A holiday with skins of its own, won only from its own pool (`SkinPool`). The engine reads no clock: what draws from it says when it is on. */
export type Holiday = 'fastelavn' | 'easter' | 'halloween';

export interface Skin {
	readonly id: string;
	readonly slot: SkinSlot;
	readonly rarity: Rarity;
	/** The holiday the skin belongs to: only a draw from that holiday's pool gives it. */
	readonly holiday?: Holiday;
}

const skin = (id: string, slot: SkinSlot, rarity: Rarity, holiday?: Holiday): Skin =>
	holiday === undefined ? { id, slot, rarity } : { id, slot, rarity, holiday };

/**
 * The skin library, slot by slot. New skins join the end of their slot's
 * list; none ever leaves.
 */
export const SKINS: readonly Skin[] = [
	// Hats: each takes the cap's place (and in The Arctic the warm hat's).
	skin('santa-hat', 'hat', 'rare'),
	skin('elf-hat', 'hat', 'common'),
	skin('reindeer-antlers', 'hat', 'rare'),
	skin('bobble-hat', 'hat', 'common'),
	skin('backwards-cap', 'hat', 'common'),
	skin('top-hat', 'hat', 'rare'),
	skin('cowboy-hat', 'hat', 'rare'),
	skin('pirate-hat', 'hat', 'epic'),
	skin('viking-helmet', 'hat', 'epic'),
	skin('wizard-hat', 'hat', 'epic'),
	skin('crown', 'hat', 'legendary'),
	skin('party-hat', 'hat', 'common'),
	skin('chef-hat', 'hat', 'common'),
	skin('bunny-ears', 'hat', 'common'),
	skin('knight-helmet', 'hat', 'epic'),
	skin('halo', 'hat', 'legendary'),
	skin('space-helmet', 'hat', 'legendary'),
	skin('fox-hood', 'hat', 'rare'),
	skin('flower-crown', 'hat', 'common'),
	skin('propeller-cap', 'hat', 'rare'),
	skin('cat-king-crown', 'hat', 'legendary', 'fastelavn'),
	skin('jester-hat', 'hat', 'rare', 'fastelavn'),
	skin('eggshell-hat', 'hat', 'common', 'easter'),
	skin('easter-bonnet', 'hat', 'rare', 'easter'),
	skin('pumpkin-hat', 'hat', 'epic', 'halloween'),
	skin('witch-hat', 'hat', 'rare', 'halloween'),
	// The face.
	skin('round-glasses', 'face', 'common'),
	skin('sunglasses', 'face', 'common'),
	skin('party-glasses', 'face', 'rare'),
	skin('ski-goggles', 'face', 'rare'),
	skin('moustache', 'face', 'common'),
	skin('clown-nose', 'face', 'common'),
	skin('eye-patch', 'face', 'rare'),
	skin('hero-mask', 'face', 'epic'),
	skin('santa-beard', 'face', 'rare'),
	skin('monocle', 'face', 'rare'),
	skin('cat-whiskers', 'face', 'common', 'fastelavn'),
	skin('carnival-mask', 'face', 'rare', 'fastelavn'),
	skin('chick-beak', 'face', 'common', 'easter'),
	skin('bunny-nose', 'face', 'rare', 'easter'),
	skin('pumpkin-nose', 'face', 'common', 'halloween'),
	skin('bat-glasses', 'face', 'common', 'halloween'),
	// Shirts: each takes the shirt's place, sleeves and all.
	skin('christmas-jumper', 'shirt', 'rare'),
	skin('sailor-shirt', 'shirt', 'common'),
	skin('football-shirt', 'shirt', 'common'),
	skin('tuxedo', 'shirt', 'epic'),
	skin('hero-suit', 'shirt', 'epic'),
	skin('knight-armour', 'shirt', 'epic'),
	skin('rainbow-shirt', 'shirt', 'legendary'),
	skin('lumberjack-shirt', 'shirt', 'common'),
	skin('hoodie', 'shirt', 'common'),
	skin('space-suit', 'shirt', 'legendary'),
	skin('golden-armour', 'shirt', 'legendary'),
	skin('penguin-suit', 'shirt', 'rare'),
	skin('tiger-stripes', 'shirt', 'rare'),
	skin('overalls', 'shirt', 'common'),
	skin('cat-suit', 'shirt', 'common', 'fastelavn'),
	skin('harlequin-suit', 'shirt', 'epic', 'fastelavn'),
	skin('chick-suit', 'shirt', 'common', 'easter'),
	skin('painted-egg-shirt', 'shirt', 'epic', 'easter'),
	skin('pumpkin-suit', 'shirt', 'rare', 'halloween'),
	skin('skeleton-shirt', 'shirt', 'epic', 'halloween'),
	// On the back.
	skin('red-cape', 'back', 'rare'),
	skin('royal-cape', 'back', 'legendary'),
	skin('butterfly-wings', 'back', 'epic'),
	skin('angel-wings', 'back', 'legendary'),
	skin('dragon-wings', 'back', 'legendary'),
	skin('backpack', 'back', 'common'),
	skin('jetpack', 'back', 'epic'),
	skin('turtle-shell', 'back', 'rare'),
	skin('fox-tail', 'back', 'common'),
	skin('scarf', 'back', 'common'),
	skin('guitar', 'back', 'rare'),
	skin('balloon', 'back', 'epic'),
	skin('cat-tail', 'back', 'common', 'fastelavn'),
	skin('carnival-twigs', 'back', 'epic', 'fastelavn'),
	skin('chick-wings', 'back', 'rare', 'easter'),
	skin('egg-basket', 'back', 'legendary', 'easter'),
	skin('bat-wings', 'back', 'rare', 'halloween'),
	skin('ghost-buddy', 'back', 'legendary', 'halloween')
];

const BY_ID: ReadonlyMap<string, Skin> = new Map(SKINS.map((s) => [s.id, s]));

/** Every skin id, in the library's order. */
export const SKIN_IDS: readonly string[] = SKINS.map((s) => s.id);

/** The skin `id` names, or undefined for an id this build does not have. */
export function getSkin(id: string): Skin | undefined {
	return BY_ID.get(id);
}

/** Whether `id` is a skin of this build. */
export function isSkinId(id: unknown): id is string {
	return typeof id === 'string' && BY_ID.has(id);
}

/** Whether `slot` is a slot of this build. */
export function isSkinSlot(slot: unknown): slot is SkinSlot {
	return typeof slot === 'string' && (SKIN_SLOTS as readonly string[]).includes(slot);
}

/**
 * What a trainer wears, by slot: a skin id each, a slot left out wearing the
 * trainer's own (the cap, the shirt) or nothing (the face, the back). A save
 * keeps a slot or a skin this build does not have as it is
 * (`readOutfit` draws only the ones it has).
 */
export type Outfit = Readonly<Record<string, string>>;

/**
 * The part of `outfit` this build can draw: each slot it has, worn with a
 * skin it has of that slot. Anything else is left out, never refused.
 */
export function readOutfit(outfit: Outfit | undefined): Partial<Record<SkinSlot, string>> {
	const out: Partial<Record<SkinSlot, string>> = {};
	if (outfit === undefined || outfit === null || typeof outfit !== 'object') return out;
	for (const slot of SKIN_SLOTS) {
		const id = Object.prototype.hasOwnProperty.call(outfit, slot) ? outfit[slot] : undefined;
		if (typeof id === 'string' && getSkin(id)?.slot === slot) out[slot] = id;
	}
	return out;
}

/**
 * How likely each rarity is to be won, in percent (they add up to 100). A
 * prize picks a rarity first, then a skin of it the kid does not have yet,
 * each as likely as the next ([[PRODUCT]] §4 "Skins").
 */
export const RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
	common: 45,
	rare: 30,
	epic: 17,
	legendary: 8
};

/** Which skins a prize is drawn from: every one that belongs to no holiday, unless it says otherwise. */
export interface SkinPool {
	/** This holiday's skins alone. */
	readonly holiday?: Holiday;
	/** The skins of this slot alone. */
	readonly slot?: SkinSlot;
}

/**
 * The skins of `pool` a kid who owns `owned` can still win, in the library's
 * order. Empty when `drawSkin` would give none: a source asks before it
 * promises a skin.
 */
export function skinsLeft(owned: readonly string[], pool: SkinPool = {}): Skin[] {
	const have = new Set(owned);
	return SKINS.filter(
		(s) =>
			!have.has(s.id) &&
			s.holiday === pool.holiday &&
			(pool.slot === undefined || s.slot === pool.slot)
	);
}

/**
 * A prize: a random skin of `pool` the kid does not own yet (`owned`), its
 * rarity drawn by `RARITY_WEIGHTS` among the rarities with a skin left to
 * win, then a skin of that rarity, each as likely. Null when the kid owns
 * every skin of the pool. Draws from `rng` only, so the same stream gives the
 * same prize.
 */
export function drawSkin(rng: Rng, owned: readonly string[], pool: SkinPool = {}): string | null {
	const left = new Map<Rarity, string[]>();
	for (const s of skinsLeft(owned, pool)) {
		const list = left.get(s.rarity) ?? [];
		list.push(s.id);
		left.set(s.rarity, list);
	}
	const rarities = RARITIES.filter((r) => left.has(r));
	if (rarities.length === 0) return null;
	const total = rarities.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0);
	let roll = rng.next() * total;
	let rarity = rarities[rarities.length - 1]!;
	for (const r of rarities) {
		roll -= RARITY_WEIGHTS[r];
		if (roll < 0) {
			rarity = r;
			break;
		}
	}
	return rng.pick(left.get(rarity)!);
}

/** Where a skin was won: behind a door of the Christmas calendar or a holiday's, or from a source away from the druid's card. */
export type SkinSource = 'calendar' | 'chest' | 'quest' | 'animal' | 'holiday';

/** What a kid owns (`skins`, in the order won) and what the trainer wears (`outfit`, by slot). */
export interface Wardrobe {
	readonly skins: readonly string[];
	readonly outfit: Outfit;
}

/**
 * Give skin `id`: the kid owns it from now on, last in the order won, and the
 * trainer puts it on at once, in its slot. The one way a skin is given,
 * whatever gave it. Null, and nothing changes, when the kid owns it already
 * or this build has no such skin. `wardrobe` is never changed.
 */
export function giveSkin(
	wardrobe: Wardrobe,
	id: string
): { skins: string[]; outfit: Record<string, string> } | null {
	const won = getSkin(id);
	if (won === undefined || wardrobe.skins.includes(id)) return null;
	return { skins: [...wardrobe.skins, id], outfit: { ...wardrobe.outfit, [won.slot]: id } };
}
