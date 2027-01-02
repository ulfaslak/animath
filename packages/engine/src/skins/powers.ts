import type { ItemId } from '../items/catalog.js';
import { readOutfit, type Outfit } from './catalog.js';

/**
 * Skin powers ([[PRODUCT]] §4 "Skins", "Powers"): the few skins that change
 * how the game plays while they are worn. Every other skin is for looks only.
 *
 * To give a skin a power, add a row to `SKIN_POWERS`. To let powers change
 * something new, add a trait to `Traits` and `NO_POWERS`, and have the one rule
 * it changes read it from `traitsOf`. No rule ever asks for a skin by name, so
 * two powers over one trait work together by themselves (their factors multiply). The words are the copy files'
 * (`skins.powers.<id>`), what shows and sounds is the client's
 * (`render/power-looks.ts`).
 */

/** What powers can change: each a factor on the plain rule, 1 for no change. */
export interface Traits {
	/** How fast the paraglider flies: 3 is three times as many tiles a second. */
	readonly flightPace: number;
	/** How likely a bird is to notice the paraglider over a tile: 0 is never. */
	readonly birdNotice: number;
}

/** The traits of a kid with no power on. */
export const NO_POWERS: Traits = Object.freeze({ flightPace: 1, birdNotice: 1 });

export interface SkinPower {
	readonly id: string;
	/** The skin that gives it while worn. */
	readonly skin: string;
	/** The tool it works with: without it, the skin is for looks only. */
	readonly needs?: ItemId;
	readonly traits: Partial<Traits>;
}

export const SKIN_POWERS: readonly SkinPower[] = [
	// The human's ask: super fast with the paraglider, and no bird keeps up.
	{ id: 'jet', skin: 'jetpack', needs: 'glider', traits: { flightPace: 3, birdNotice: 0 } }
];

/** What powers go by: what the trainer wears, and the tools the kid owns. */
export interface Wearer {
	readonly outfit?: Outfit;
	readonly items: readonly string[];
}

/** The powers skin `id` gives, whether or not it is worn. */
export function powersOfSkin(id: string): SkinPower[] {
	return SKIN_POWERS.filter((p) => p.skin === id);
}

/** The powers at work now: their skin worn, and the tool they need owned. */
export function activePowers(wearer: Wearer): SkinPower[] {
	const worn = new Set<string>(Object.values(readOutfit(wearer.outfit)));
	return SKIN_POWERS.filter(
		(p) => worn.has(p.skin) && (p.needs === undefined || wearer.items.includes(p.needs))
	);
}

/** The traits `powers` give together: the factors on one trait multiplied. */
export function combineTraits(powers: readonly Pick<SkinPower, 'traits'>[]): Traits {
	const out: { -readonly [K in keyof Traits]: Traits[K] } = { ...NO_POWERS };
	for (const { traits } of powers) {
		for (const key of Object.keys(out) as (keyof Traits)[]) out[key] *= traits[key] ?? 1;
	}
	return out;
}

/** What the powers at work now change. The one question every rule asks. */
export function traitsOf(wearer: Wearer): Traits {
	return combineTraits(activePowers(wearer));
}
