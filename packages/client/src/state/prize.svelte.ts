/**
 * The prize card over the explore screen ([[UI_SPEC]] § Explore mode, "A skin
 * won"), as it is drawn: `PrizeCard` (`explore/prize-card.ts`) fills it.
 */
class PrizeView {
	/** The skin on the card; null while no card is up. */
	shown = $state<string | null>(null);
	/** Counts the cards shown, so a tap that began on one never answers the next. */
	serial = $state(0);
}

export const prize = new PrizeView();
