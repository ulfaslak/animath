import { sfx } from '../audio/sfx.svelte';
import { isShortcut } from '../input/keyboard';
import { match } from '../state/match.svelte';
import { tip } from '../state/tip.svelte';
import { nextTip } from '../tips';

/** The key, and the HUD's "?" button, that shows a tip: the button's own face. */
export const TIP_KEY = '?';

/**
 * A key on the explore screen for the tip card ([[UI_SPEC]] § Explore mode,
 * "Tips"): `?` shows a tip, the next one if a tip is up already (`tips.ts`
 * picks it); Escape puts the tip away, and opens the pause menu only when no
 * tip is up. True when the key was the tip card's, so nothing else acts on it.
 * The tip goes by itself when the explore screen does, and while a friend's
 * invite is up (`watchTip`).
 */
export function tipCardKey(e: KeyboardEvent): boolean {
	if (isShortcut(e)) return false;
	if (e.key === TIP_KEY) {
		e.preventDefault();
		if (!e.repeat) {
			tip.shown = nextTip();
			tip.serial++;
			sfx.play('hint');
		}
		return true;
	}
	if (e.key === 'Escape' && tip.shown !== null) {
		e.preventDefault();
		if (!e.repeat) tip.shown = null;
		return true;
	}
	return false;
}

/**
 * Each frame, with the screen that takes keys (`keyScreen` in `main.ts`): the
 * tip stays only while explore has them and no friend's invite is up. A
 * battle, the druid's card or the menu took the screen, or an invite's card
 * came: the tip goes, and does not come back after. The invite's No and the
 * tip's cross are both Escape, so they are never on screen together; and `?`
 * waits for the kid's answer (`MatchController.exploreKey`).
 */
export function watchTip(screen: string | null): void {
	if (tip.shown !== null && (screen !== 'explore' || match.stage === 'invited')) tip.shown = null;
}
