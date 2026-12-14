/**
 * The explore HUD's party column: whether it shows every card or the active
 * animal alone, and which card shows its animals on a touch screen.
 *
 * Folded (the column as it starts), the column is the active animal alone,
 * with the rest of the party behind it; Tab, a tap on that card or on "See
 * all your animals" unfolds it (`Tab`, which the explore controller turns
 * into `toggleAll`), and Tab or "Hide the others" folds it again. A step
 * folds it too, and so does leaving explore.
 *
 * A tap on a card of several animals opens it (`open:<speciesId>`, which the
 * explore controller turns into `toggle`); a tap on it again, a step, or
 * choosing who goes first from it closes it. With a mouse, pointing at a
 * card shows its animals instead, which is the HUD's own business.
 *
 * The HUD puts both away whenever it leaves the screen.
 */
class TeamView {
	/** Every card shows; else the active animal alone. */
	all = $state(false);
	/** The species whose card is open, or null. */
	open = $state<string | null>(null);

	/** Every card, or the active animal alone again: either way no card is open. */
	toggleAll(): void {
		this.all = !this.all;
		this.open = null;
	}

	toggle(speciesId: string): void {
		this.open = this.open === speciesId ? null : speciesId;
	}

	/** The open card closes; the column stays as it is. */
	closeCard(): void {
		this.open = null;
	}

	/** Everything put away: no card open, and the active animal alone. */
	close(): void {
		this.open = null;
		this.all = false;
	}
}

export const team = new TeamView();
