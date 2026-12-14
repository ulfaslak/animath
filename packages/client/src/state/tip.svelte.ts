/**
 * The tip on the explore screen ([[UI_SPEC]] § Explore mode, "Tips"): the
 * copy key of the tip the "?" button or key showed last (`tips.ts` picks it),
 * or null while none shows. Written only by `explore/tip-card.ts`; `TipCard`
 * reads it and picks the words when it draws them, so a change of language
 * re-words the tip on screen.
 */
class TipView {
	shown = $state<string | null>(null);
	/** Counts every tip shown, so the card pops in again even when the same tip comes round. */
	serial = $state(0);
}

export const tip = new TipView();
