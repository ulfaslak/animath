import type { Rng } from '../rng.js';
import { drawSkin, getSkin } from './catalog.js';

/**
 * A wild animal in a hat ([[PRODUCT]] §4 "Skins"): now and then the animal of
 * a wild battle wears a hat the kid does not own yet, and catching it wins
 * the hat. Rolled once, as the battle starts, and kept in the battle
 * (`BattleState.hat`), so a reload finds the same hat, or none.
 *
 * The roll takes an `Rng` of its own, never the encounter's or the battle's:
 * which animal comes out, and what it and the leash do, are what they would
 * have been without hats.
 */

/** How often a wild animal wears a hat, while the kid has a hat left to win: one battle in twenty. */
export const WILD_HAT_CHANCE = 0.05;

/**
 * The hat the wild animal of a battle about to start wears, or null for none:
 * a hat of the everyday pool the kid does not own (`owned`), as `drawSkin`
 * draws it. A kid who owns every one meets no animal in a hat.
 */
export function rollWildHat(rng: Rng, owned: readonly string[]): string | null {
	if (!rng.chance(WILD_HAT_CHANCE)) return null;
	return drawSkin(rng, owned, { slot: 'hat' });
}

/** Whether `id` is a hat of this build a wild animal can wear: a holiday's is won only at that holiday. */
export function isHat(id: unknown): id is string {
	if (typeof id !== 'string') return false;
	const skin = getSkin(id);
	return skin?.slot === 'hat' && skin.holiday === undefined;
}
