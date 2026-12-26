import { BADGE_IDS, type GameEvent } from '@mathgame/engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sfx } from '../src/audio/sfx.svelte';
import { PrizeCard } from '../src/explore/prize-card';
import { PICK_QUIET_SECONDS } from '../src/input/pick-guard';
import { optionKey } from '../src/input/press';
import { BADGE_NOTE_SECONDS, badges } from '../src/state/badges.svelte';
import { prize } from '../src/state/prize.svelte';

const won = (skin: string, from: 'calendar' | 'chest' | 'holiday' = 'chest') =>
	({ type: 'skin-won', skin, from, skins: [skin], outfit: {} }) satisfies GameEvent;

/** The card, with `play`'s cues and a key press as `main.ts` hands it on. */
function setup() {
	const card = new PrizeCard();
	const cues: string[] = [];
	vi.spyOn(sfx, 'play').mockImplementation((cue) => void cues.push(cue));
	const press = (key: string, more: Partial<KeyboardEvent> = {}) => {
		const e = { key, code: '', repeat: false, preventDefault: vi.fn(), ...more };
		card.onKey(e as unknown as KeyboardEvent);
		return e;
	};
	return { card, cues, press };
}

describe('the prize card over the world', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
		prize.shown = null;
	});

	it('comes before a long queue of badges, over the note on screen, and the badges follow it', () => {
		const { card, press } = setup();
		const fresh = BADGE_IDS.slice(0, 6);
		badges.apply({ type: 'badges-changed', badges: fresh, counts: {} as never, fresh });
		/** A frame, as `main.ts` runs one. */
		const frame = (dt: number) => {
			card.update(dt, true);
			badges.tick(dt, prize.shown === null);
		};
		frame(0.1);
		expect(badges.note).toEqual({ kind: 'new', id: fresh[0] });
		card.handle(won('crown'));
		frame(0.1);
		expect(prize.shown).toBe('crown');
		// However long the kid looks at it, no badge goes by behind it.
		frame(BADGE_NOTE_SECONDS * 9);
		expect(badges.note).toEqual({ kind: 'new', id: fresh[0] });
		press('Enter');
		const seen = new Set<string>();
		for (let i = 0; i < 60 * BADGE_NOTE_SECONDS; i++) {
			if (badges.note?.kind === 'new') seen.add(badges.note.id);
			frame(0.15);
		}
		expect([...seen]).toEqual(fresh);
		badges.apply({ type: 'game-left' });
	});

	it('waits for a calm world, then shows the skins won one after the other, a fanfare each', () => {
		const { card, cues, press } = setup();
		card.handle(won('crown'));
		card.handle(won('tuxedo'));
		card.update(1, false);
		expect([prize.shown, cues]).toEqual([null, []]);
		card.update(0.01, true);
		expect([prize.shown, cues]).toEqual(['crown', ['badge']]);
		const first = prize.serial;
		card.update(PICK_QUIET_SECONDS, true);
		press('Enter');
		expect(prize.shown).toBeNull();
		card.update(0.01, true);
		expect(prize.shown).toBe('tuxedo');
		// A screen of its own, so a finger down on the first card does not answer the second.
		expect(prize.serial).not.toBe(first);
		expect(cues).toEqual(['badge', 'confirm', 'badge']);
	});

	it('leaves the calendar’s skins to the druid’s card', () => {
		const { card } = setup();
		card.handle(won('crown', 'calendar'));
		card.handle(won('jester-hat', 'holiday'));
		card.update(1, true);
		expect(prize.shown).toBeNull();
	});

	it.each(['Enter', ' ', 'Escape', optionKey(0)])(
		'%s puts it away, after a quiet moment',
		(key) => {
			const { card, press } = setup();
			card.handle(won('crown'));
			card.update(0, true);
			press(key);
			expect(prize.shown).toBe('crown');
			card.update(PICK_QUIET_SECONDS, true);
			press(key, { repeat: true });
			expect(prize.shown).toBe('crown');
			press(key);
			expect(prize.shown).toBeNull();
		}
	);

	it('stays under any other key, and leaves the browser its shortcuts', () => {
		const { card, press } = setup();
		card.handle(won('crown'));
		card.update(0, true);
		card.update(PICK_QUIET_SECONDS, true);
		for (const key of ['ArrowUp', 'w', '7', '?', 'm']) press(key);
		expect(press('Enter', { ctrlKey: true }).preventDefault).not.toHaveBeenCalled();
		expect(prize.shown).toBe('crown');
	});

	it('comes back after what took the screen from it, before the ones still waiting', () => {
		const { card, press } = setup();
		card.handle(won('crown'));
		card.handle(won('tuxedo'));
		card.update(0, true);
		card.update(1, false);
		expect(prize.shown).toBeNull();
		card.update(0, true);
		expect(prize.shown).toBe('crown');
		// A new card: the quiet moment starts again.
		press('Enter');
		expect(prize.shown).toBe('crown');
	});

	it('goes with the game: Quit to title and a game picked up drop it and the queue', () => {
		for (const type of ['game-left', 'welcome'] as const) {
			const { card } = setup();
			card.handle(won('crown'));
			card.handle(won('tuxedo'));
			card.update(0, true);
			card.handle({ type } as GameEvent);
			expect(prize.shown).toBeNull();
			card.update(0, true);
			expect(prize.shown).toBeNull();
		}
	});
});
