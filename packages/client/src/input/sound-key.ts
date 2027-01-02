import { battle } from '../state/battle.svelte';
import { chest } from '../state/chest.svelte';
import { doctor } from '../state/doctor.svelte';
import { pause } from '../state/pause.svelte';
import { isShortcut, keyName } from './keyboard';

/**
 * The N key: sound off and on, over any screen (UI_SPEC § Sound and juice).
 * M is the map's (`pause/controller.ts`). `main.ts` asks these two before it
 * hands a key to a screen.
 */

/** N, with Caps Lock or Shift or neither, and never with Ctrl, Cmd or Alt (those are the browser's). */
export function isSoundKey(
	e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>
): boolean {
	return keyName(e) === 'n' && !isShortcut(e);
}

/**
 * Whether a key pressed now is typing: an answer in a battle or at the
 * doctor, a name in the pause menu's name box, an idea in the idea card's
 * box, or anything in a text box.
 * There N is a letter (or nothing), never the sound key.
 */
export function typingNow(target: EventTarget | null): boolean {
	return (
		(typeof HTMLInputElement !== 'undefined' && target instanceof HTMLInputElement) ||
		(battle.active && battle.screen === 'puzzle') ||
		(doctor.active && doctor.screen === 'puzzle') ||
		(chest.active && chest.screen !== 'end') ||
		(pause.open && (pause.screen === 'naming' || pause.screen === 'idea'))
	);
}
