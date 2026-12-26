import type { GameEvent } from '@mathgame/engine';
import { sfx } from '../audio/sfx.svelte';
import { isShortcut, keyName } from '../input/keyboard';
import { PickGuard, isMashKey } from '../input/pick-guard';
import { tappedOption } from '../input/press';
import { prize } from '../state/prize.svelte';

/**
 * The prize card over the explore screen ([[UI_SPEC]] § Explore mode, "A skin
 * won"): every skin won (`skin-won`) away from the druid's calendar, whose
 * own card shows its skins, is celebrated here. A skin won in a battle, at the
 * druid's or on a trip waits until the world is calm, and several wait in a
 * queue, one card after the other. The skin is the kid's and worn before its
 * card comes, so a game left or a reload drops the queue and loses nothing.
 */
export class PrizeCard {
	/** The skins won that no card has shown yet, the next first. */
	private due: string[] = [];
	private readonly guard = new PickGuard();

	/** A skin won waits for its card: no badge's note starts before it. */
	get waiting(): boolean {
		return this.due.length > 0;
	}

	handle(event: GameEvent): void {
		switch (event.type) {
			case 'skin-won':
				if (event.from !== 'calendar') this.due.push(event.skin);
				break;
			case 'welcome':
			case 'game-left':
				this.due = [];
				prize.shown = null;
				break;
		}
	}

	/**
	 * Every frame: `calm` is whether the world is on screen with nothing else
	 * over it. The next skin's card comes up in a calm world; when something
	 * else takes the screen from a card, the card waits and comes back after.
	 */
	update(dt: number, calm: boolean): void {
		if (prize.shown !== null) {
			this.guard.tick(dt);
			if (calm) return;
			this.due.unshift(prize.shown);
			prize.shown = null;
			return;
		}
		const next = calm ? this.due.shift() : undefined;
		if (next === undefined) return;
		prize.shown = next;
		prize.serial++;
		this.guard.show();
		sfx.play('badge');
	}

	/**
	 * A key while the card is up: Enter, Space, Escape or a tap on Thank you!
	 * puts it away, after the quiet moment, since it comes up in the middle of
	 * a walk. It takes every other key too, so nothing acts behind it.
	 */
	onKey(e: KeyboardEvent): void {
		if (isShortcut(e)) return;
		const key = keyName(e);
		const closes = isMashKey(key) || key === 'Escape' || tappedOption(key) !== undefined;
		if (closes) e.preventDefault();
		if (e.repeat) return;
		const ready = isMashKey(key) ? this.guard.press() : this.guard.ready;
		if (!ready || !closes || /^[0-9]$/.test(key)) return;
		prize.shown = null;
		sfx.play('confirm');
	}
}
