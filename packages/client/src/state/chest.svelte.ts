import type { Puzzle } from '@mathgame/engine';

/** How a visit to a chest ended, for the card's last word; one with a skin has none (its prize card says it). */
export type ChestEnd =
	{ how: 'gone' } | { how: 'taken'; by?: string } | { how: 'tokens'; amount: number };

/**
 * The treasure chest's card ([[UI_SPEC]] § Explore mode, "Treasure chests"),
 * as it is drawn: `ChestController` (`chest/controller.ts`) fills it.
 */
class ChestView {
	/** From `chest-visit-started` until the kid is back in the world. */
	active = $state(false);
	/**
	 * `puzzle`: keys type an answer. `busy`: an answer was judged and shows, or
	 * the word on who was first is on its way. `end`: the last word, until OK.
	 */
	screen = $state<'puzzle' | 'busy' | 'end'>('puzzle');
	puzzle = $state.raw<Puzzle | null>(null);
	input = $state('');
	judged = $state<{ correct: boolean } | null>(null);
	hinted = $state(false);
	/** Chances left. */
	left = $state(0);
	end = $state.raw<ChestEnd | null>(null);

	reset(): void {
		this.active = false;
		this.screen = 'puzzle';
		this.puzzle = null;
		this.input = '';
		this.judged = null;
		this.hinted = false;
		this.left = 0;
		this.end = null;
	}
}

export const chest = new ChestView();
