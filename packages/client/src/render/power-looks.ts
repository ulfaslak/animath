import { activePowers, type Wearer } from '@mathgame/engine';
import type { CueName } from '../audio/cues';

/**
 * How the skin powers (the engine's `skins/powers.ts`) look and sound while
 * they work: by the power's id, an effect of `set-effects.ts` round the
 * trainer, and a cue as they take off. A power not listed here changes its
 * rule and shows nothing. The player's own trainer and the other players' ask
 * the same functions.
 */
interface PowerLook {
	/** The `SET_EFFECTS` id that shows up in the air, whatever else is worn. */
	readonly inTheAir?: string;
	/** Played as they take off, over the paraglider's own whoosh. */
	readonly takeOff?: CueName;
}

export const POWER_LOOKS: Readonly<Record<string, PowerLook>> = {
	// The astronaut set's flames under the jetpack, without the rest of the set.
	jet: { inTheAir: 'space', takeOff: 'jet' }
};

function looksOf(wearer: Wearer): PowerLook[] {
	return activePowers(wearer).flatMap((p) => POWER_LOOKS[p.id] ?? []);
}

/** The effect the powers of `wearer` show up in the air, or null. */
export function airEffect(wearer: Wearer): string | null {
	return looksOf(wearer).find((l) => l.inTheAir)?.inTheAir ?? null;
}

/** The cues the powers of `wearer` add to a take-off. */
export function takeOffCues(wearer: Wearer): CueName[] {
	return looksOf(wearer).flatMap((l) => l.takeOff ?? []);
}
