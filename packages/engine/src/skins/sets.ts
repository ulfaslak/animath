import { getSkin, readOutfit, type Outfit } from './catalog.js';

/**
 * Skin sets ([[PRODUCT]] §4 "Skins"): skins that belong together. A trainer
 * wearing every piece of one shows its effect, a look only, as a skin is.
 *
 * A set has three or four pieces, each in a slot of its own, and a skin is in
 * one set at most, so an outfit never completes two sets at once
 * (`skins.test.ts`). A set's name is the copy files' (`skins.sets.names.<id>`)
 * and its effect the client's (`render/set-effects.ts`).
 */
export interface SkinSet {
	readonly id: string;
	/** The skins it is made of, in the slots' order. */
	readonly pieces: readonly string[];
}

const set = (id: string, ...pieces: string[]): SkinSet => ({ id, pieces });

/** The sets, in the order the Skins page lists them. New ones join the end. */
export const SKIN_SETS: readonly SkinSet[] = [
	set('space', 'space-helmet', 'space-suit', 'jetpack'),
	set('knight', 'knight-helmet', 'knight-armour', 'knight-shield'),
	set('hero', 'hero-mask', 'hero-suit', 'red-cape'),
	set('santa', 'santa-hat', 'santa-beard', 'christmas-jumper'),
	set('fox', 'fox-hood', 'fox-jumper', 'fox-tail'),
	set('pirate', 'pirate-hat', 'eye-patch', 'sailor-shirt', 'parrot'),
	set('royal', 'crown', 'golden-armour', 'royal-cape'),
	set('angel', 'halo', 'cloud-jumper', 'angel-wings'),
	set('wizard', 'wizard-hat', 'wizard-beard', 'wizard-robe'),
	set('party', 'party-hat', 'party-glasses', 'balloon'),
	set('garden', 'flower-crown', 'flower-shirt', 'butterfly-wings'),
	set('rock', 'sunglasses', 'rock-jacket', 'guitar'),
	// The holidays', two each: Fastelavn's, Easter's and Halloween's.
	set('cat', 'cat-king-crown', 'cat-whiskers', 'cat-suit', 'cat-tail'),
	set('jester', 'jester-hat', 'carnival-mask', 'harlequin-suit', 'carnival-twigs'),
	set('chick', 'eggshell-hat', 'chick-beak', 'chick-suit', 'chick-wings'),
	set('egg-hunter', 'easter-bonnet', 'bunny-nose', 'painted-egg-shirt', 'egg-basket'),
	set('pumpkin', 'pumpkin-hat', 'pumpkin-nose', 'pumpkin-suit', 'ghost-buddy'),
	set('night', 'witch-hat', 'bat-glasses', 'skeleton-shirt', 'bat-wings')
];

const BY_ID: ReadonlyMap<string, SkinSet> = new Map(SKIN_SETS.map((s) => [s.id, s]));
const BY_PIECE: ReadonlyMap<string, SkinSet> = new Map(
	SKIN_SETS.flatMap((s) => s.pieces.map((p) => [p, s] as const))
);

/** The set `id` names, or undefined for one this build does not have. */
export function getSkinSet(id: unknown): SkinSet | undefined {
	return typeof id === 'string' ? BY_ID.get(id) : undefined;
}

/** The set skin `id` is a piece of, or undefined for a skin of none. */
export function setOfSkin(id: string): SkinSet | undefined {
	return BY_PIECE.get(id);
}

/** Whether the kid owns every piece of `s`. */
export function ownsSet(s: SkinSet, owned: readonly string[]): boolean {
	return s.pieces.every((p) => owned.includes(p));
}

/**
 * The set skin `id` made whole when it was won, `skins` being the skins owned
 * in the order won, or undefined when it did not: a piece was still missing
 * then, or it is of no set.
 */
export function setCompletedBy(id: string, skins: readonly string[]): SkinSet | undefined {
	const set = setOfSkin(id);
	return set && ownsSet(set, skins.slice(0, skins.indexOf(id) + 1)) ? set : undefined;
}

/** The set `outfit` wears whole, or null: the one whose effect shows. */
export function wornSet(outfit: Outfit | undefined): SkinSet | null {
	const worn = new Set(Object.values(readOutfit(outfit)));
	return SKIN_SETS.find((s) => s.pieces.every((p) => worn.has(p))) ?? null;
}

/** `outfit` with every piece of `s` on, each in its slot; the slots it leaves alone stay as they are. */
export function putOnSet(outfit: Outfit, s: SkinSet): Record<string, string> {
	const out: Record<string, string> = { ...outfit };
	for (const piece of s.pieces) out[getSkin(piece)!.slot] = piece;
	return out;
}

/** `outfit` with the pieces of `s` that are worn taken off. */
export function takeOffSet(outfit: Outfit, s: SkinSet): Outfit {
	return Object.fromEntries(Object.entries(outfit).filter(([, id]) => !s.pieces.includes(id)));
}
