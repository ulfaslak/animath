import { describe, expect, it } from 'vitest';
import { HOLD_TO_FLY, isKeyless, Keyboard, keyName } from '../src/input/keyboard';
import { PICK_QUIET_SECONDS } from '../src/input/pick-guard';
import { animalKey, bundleKey, moveKey, openKey } from '../src/input/press';
import { everyMash } from './mash';

/**
 * Explore's keyboard against key events as browsers send them: W A S D walk
 * whatever Caps Lock, Shift or the keyboard's alphabet say, letting go of a
 * key always stops what it started, and a shortcut (Ctrl, Cmd, Alt) is left
 * to the browser. The window is a stand-in that records the listeners.
 */
interface Press {
	key: string;
	code?: string;
	repeat?: boolean;
	shiftKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	altKey?: boolean;
}

/**
 * A keyboard as explore has it: on (explore has the screen) and past Talk's
 * quiet moment, unless told otherwise. Presses come the way `main.ts`
 * hands them over (`keydown`); releases, blur and a hidden page through the
 * window's listeners.
 */
function setup({ on = true, settled = true } = {}) {
	const listeners = new Map<string, (e: unknown) => void>();
	const target = {
		addEventListener: (type: string, listener: (e: unknown) => void) =>
			listeners.set(type, listener)
	} as unknown as Window;
	const keyboard = new Keyboard(target);
	if (on) keyboard.setEnabled(true);
	if (settled) keyboard.tick(PICK_QUIET_SECONDS);
	/** Send one key event; whether the page kept the key from the browser. */
	const send = (type: 'keydown' | 'keyup', press: Press): boolean => {
		let prevented = false;
		const event = {
			repeat: false,
			shiftKey: false,
			ctrlKey: false,
			metaKey: false,
			altKey: false,
			code: '',
			...press,
			preventDefault() {
				prevented = true;
			}
		};
		if (type === 'keydown') keyboard.keydown(event as unknown as KeyboardEvent);
		else listeners.get(type)!(event);
		return prevented;
	};
	const down = (press: Press) => send('keydown', press);
	const up = (press: Press) => send('keyup', press);
	/** Everything the keyboard has for explore this frame, taken as explore takes it. */
	const take = () => ({
		tap: keyboard.takeTap(),
		held: keyboard.heldDirection(),
		interact: keyboard.takeInteract(),
		pick: keyboard.takeTeamPick()
	});
	const fire = (type: string) => listeners.get(type)!({});
	return { keyboard, listeners, down, up, take, fire };
}

const nothing = { tap: undefined, held: undefined, interact: false, pick: undefined };

describe('keyName', () => {
	it('reads a letter the same whatever Caps Lock and Shift say, and W A S D by place on other alphabets', () => {
		const cases: [Pick<KeyboardEvent, 'key' | 'code'>, string][] = [
			[{ key: 'd', code: 'KeyD' }, 'd'],
			[{ key: 'D', code: 'KeyD' }, 'd'], // Caps Lock, or Shift
			[{ key: 'W', code: 'KeyW' }, 'w'],
			[{ key: 'ц', code: 'KeyW' }, 'w'], // a Russian keyboard
			[{ key: 'ς', code: 'KeyW' }, 'w'], // a Greek one
			[{ key: 'в', code: 'KeyD' }, 'd'],
			[{ key: 'Ф', code: 'KeyA' }, 'a'],
			[{ key: 'z', code: 'KeyW' }, 'z'], // a French keyboard: the letter on the key
			[{ key: 'w', code: 'KeyZ' }, 'w'],
			[{ key: 'ø', code: 'Quote' }, 'ø'],
			[{ key: 'Enter', code: 'Enter' }, 'Enter'],
			[{ key: ' ', code: 'Space' }, ' '],
			[{ key: '3', code: 'Digit3' }, '3'],
			[{ key: '7', code: 'Numpad7' }, '7'],
			[{ key: 'ArrowUp', code: 'ArrowUp' }, 'ArrowUp'],
			[{ key: 'Escape', code: 'Escape' }, 'Escape'],
			[{ key: 'S', code: '' }, 's'], // no code at all (a synthetic event)
			[{ key: 'Process', code: 'KeyW' }, 'Process'], // an input method at work: not a W
			[{ key: 'Unidentified', code: 'KeyA' }, 'Unidentified'],
			[{ key: 'Dead', code: 'KeyD' }, 'Dead']
		];
		expect(cases.map(([e]) => keyName(e))).toEqual(cases.map(([, name]) => name));
	});
});

describe('a key event with no key (Chrome autofill picking a saved password)', () => {
	it('is keyless, and every key a kid presses is not', () => {
		expect(isKeyless({} as KeyboardEvent)).toBe(true);
		expect(isKeyless({ key: undefined } as unknown as KeyboardEvent)).toBe(true);
		for (const key of ['d', 'Enter', ' ', 'Unidentified', 'Process', ''])
			expect(isKeyless({ key })).toBe(false);
	});

	it('lets go of nothing on release, and throws nothing', () => {
		const t = setup();
		t.down({ key: 'ArrowRight', code: 'ArrowRight' });
		expect(() => t.up({ key: undefined } as unknown as Press)).not.toThrow();
		expect(t.keyboard.heldDirection()).toBe('right');
	});
});

describe('explore keyboard', () => {
	it('walks with W A S D in capitals, as Caps Lock sends them', () => {
		const t = setup();
		expect(t.down({ key: 'D', code: 'KeyD' })).toBe(true);
		expect(t.take()).toMatchObject({ tap: 'right', held: 'right' });
		t.up({ key: 'D', code: 'KeyD' });
		expect(t.keyboard.heldDirection()).toBeUndefined();
		for (const [key, dir] of [
			['W', 'up'],
			['A', 'left'],
			['S', 'down']
		] as const) {
			t.down({ key, code: `Key${key}` });
			expect(t.take().tap).toBe(dir);
			t.up({ key, code: `Key${key}` });
		}
	});

	it('stops when a key is let go with Shift down, though the release names the key in capitals', () => {
		const t = setup();
		t.down({ key: 'd', code: 'KeyD' });
		t.down({ key: 'Shift', code: 'ShiftLeft', shiftKey: true });
		expect(t.keyboard.heldDirection()).toBe('right');
		t.up({ key: 'D', code: 'KeyD', shiftKey: true });
		expect(t.keyboard.heldDirection()).toBeUndefined();
		t.up({ key: 'Shift', code: 'ShiftLeft' });
		expect(t.keyboard.heldDirection()).toBeUndefined();
	});

	it('walks with Shift held, like Caps Lock', () => {
		const t = setup();
		t.down({ key: 'Shift', code: 'ShiftLeft', shiftKey: true });
		t.down({ key: 'A', code: 'KeyA', shiftKey: true });
		expect(t.take()).toMatchObject({ tap: 'left', held: 'left' });
	});

	it('walks with the W A S D keys of a keyboard that types another alphabet', () => {
		const t = setup();
		t.down({ key: 'ц', code: 'KeyW' });
		expect(t.take()).toMatchObject({ tap: 'up', held: 'up' });
		t.up({ key: 'ц', code: 'KeyW' });
		expect(t.keyboard.heldDirection()).toBeUndefined();
	});

	it('holds what is still down when one of two keys for the same way is let go', () => {
		const t = setup();
		t.down({ key: 'ArrowRight', code: 'ArrowRight' });
		t.down({ key: 'd', code: 'KeyD' });
		t.up({ key: 'ArrowRight', code: 'ArrowRight' });
		expect(t.keyboard.heldDirection()).toBe('right');
		t.up({ key: 'd', code: 'KeyD' });
		expect(t.keyboard.heldDirection()).toBeUndefined();
	});

	it('leaves Ctrl, Cmd and Alt shortcuts to the browser: no step, no talk, no pick', () => {
		const t = setup();
		const shortcuts: Press[] = [
			{ key: 'd', code: 'KeyD', metaKey: true }, // bookmark
			{ key: 's', code: 'KeyS', ctrlKey: true }, // save the page
			{ key: 's', code: 'KeyS', metaKey: true },
			{ key: 'a', code: 'KeyA', metaKey: true }, // select all
			{ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }, // back
			{ key: 'ArrowRight', code: 'ArrowRight', metaKey: true }, // forward
			{ key: 'Enter', code: 'Enter', ctrlKey: true },
			{ key: ' ', code: 'Space', altKey: true },
			{ key: '2', code: 'Digit2', metaKey: true }, // the second tab
			{ key: 'w', code: 'KeyW', ctrlKey: true, altKey: true } // AltGr on Windows
		];
		const prevented = shortcuts.map((press) => t.down(press));
		expect(prevented).toEqual(shortcuts.map(() => false));
		expect(t.take()).toEqual(nothing);
	});

	it('stops walking when Cmd goes down, since macOS sends no keyup for a key let go under it', () => {
		const t = setup();
		t.down({ key: 'a', code: 'KeyA' });
		expect(t.take()).toMatchObject({ tap: 'left', held: 'left' });
		t.down({ key: 'Meta', code: 'MetaLeft', metaKey: true });
		// The A is let go with Cmd still down: macOS sends nothing. Then Cmd comes up.
		t.up({ key: 'Meta', code: 'MetaLeft' });
		expect(t.take()).toEqual(nothing);
		// Cmd+A pressed and let go in the other order, A last and never reported.
		t.down({ key: 'Meta', code: 'MetaLeft', metaKey: true });
		t.down({ key: 'a', code: 'KeyA', metaKey: true });
		t.up({ key: 'Meta', code: 'MetaLeft' });
		expect(t.take()).toEqual(nothing);
	});

	it('lets go of everything when the window loses focus or the page is hidden', () => {
		for (const type of ['blur', 'visibilitychange']) {
			const t = setup();
			t.down({ key: 'ArrowUp', code: 'ArrowUp' });
			t.fire(type);
			expect(t.take()).toEqual(nothing);
		}
	});
});

describe('the party column', () => {
	it('a number key picks the card in that place, 1 the top card and 9 the ninth; 0 picks nothing', () => {
		const t = setup();
		for (let n = 1; n <= 9; n++) {
			expect(t.down({ key: String(n), code: `Digit${n}` })).toBe(true);
			expect(t.keyboard.takeTeamPick()).toEqual({ kind: 'place', index: n - 1 });
		}
		expect(t.down({ key: '0', code: 'Digit0' })).toBe(false);
		expect(t.take()).toEqual(nothing);
	});

	it("takes the column's pointer keys: a card, an animal, a card to open, a card dropped", () => {
		const t = setup();
		t.down({ key: bundleKey('rabbit') });
		t.down({ key: animalKey('party-7') });
		t.down({ key: openKey('fox') });
		t.down({ key: moveKey('bear', 3) });
		expect([1, 2, 3, 4, 5].map(() => t.keyboard.takeTeamPick())).toEqual([
			{ kind: 'bundle', speciesId: 'rabbit' },
			{ kind: 'animal', animalId: 'party-7' },
			{ kind: 'open', speciesId: 'fox' },
			{ kind: 'move', speciesId: 'bear', to: 3 },
			undefined
		]);
	});

	it('Tab unfolds or folds the column, once a press: held, it repeats nothing; the browser never moves the focus', () => {
		const t = setup();
		expect(t.down({ key: 'Tab', code: 'Tab' })).toBe(true);
		expect(t.down({ key: 'Tab', code: 'Tab', repeat: true })).toBe(false);
		expect([1, 2].map(() => t.keyboard.takeTeamPick())).toEqual([{ kind: 'all' }, undefined]);
	});

	it('keeps at most four picks for the next frame, and drops them all when explore loses the screen', () => {
		const t = setup();
		for (const n of [1, 2, 3, 4, 5, 6]) t.down({ key: String(n), code: `Digit${n}` });
		const kept = [1, 2, 3, 4, 5].map(() => t.keyboard.takeTeamPick());
		expect(kept).toEqual([...[0, 1, 2, 3].map((index) => ({ kind: 'place', index })), undefined]);
		t.down({ key: '2', code: 'Digit2' });
		t.down({ key: openKey('fox') });
		t.keyboard.setEnabled(false); // a battle
		t.keyboard.setEnabled(true);
		expect(t.take()).toEqual(nothing);
	});
});

/**
 * One press, one screen (#38): the keyboard hears a key press only when
 * `main.ts` hands it over, which it does only while explore has the screen,
 * so the Enter on the title's Continue is never also a word with the doctor.
 */
describe('explore keyboard between screens', () => {
	const enter = { key: 'Enter', code: 'Enter' };

	it('listens for no key press itself, and takes none before explore has the screen', () => {
		const t = setup({ on: false, settled: false });
		expect([...t.listeners.keys()].sort()).toEqual(['blur', 'keyup', 'visibilitychange']);
		// Keys pressed while the page loads or the title is up, before the first frame.
		t.down(enter);
		t.down({ key: 'ArrowUp', code: 'ArrowUp' });
		t.down({ key: '2', code: 'Digit2' });
		t.keyboard.setEnabled(true);
		t.keyboard.tick(PICK_QUIET_SECONDS);
		expect(t.take()).toEqual(nothing);
	});

	it('talks only after a quiet moment: explore just back, or an Enter mashed at any pace, says nothing', () => {
		for (const { name, gaps } of everyMash(3)) {
			// Explore has just taken the screen back (Continue, a result card, Bye),
			// and the Enter that did it goes on, mashed.
			const t = setup({ settled: false });
			const talked = gaps.filter((gap) => {
				t.down(enter);
				t.keyboard.tick(gap);
				return t.take().interact;
			});
			expect(talked, name).toEqual([]);
			// A quiet moment, then one Enter talks; a held one repeats nothing.
			t.keyboard.tick(PICK_QUIET_SECONDS);
			t.down(enter);
			t.down({ ...enter, repeat: true });
			expect(t.take().interact, name).toBe(true);
			t.keyboard.tick(PICK_QUIET_SECONDS);
			t.down({ ...enter, repeat: true });
			expect(t.take().interact, name).toBe(false);
		}
	});

	it('walks at once while Talk waits, and a walk is no mash', () => {
		const t = setup({ settled: false });
		t.down({ key: 'ArrowLeft', code: 'ArrowLeft' });
		expect(t.take()).toMatchObject({ tap: 'left', held: 'left', interact: false });
		t.up({ key: 'ArrowLeft', code: 'ArrowLeft' });
		t.keyboard.tick(PICK_QUIET_SECONDS);
		t.down({ key: 'ArrowLeft', code: 'ArrowLeft' });
		t.down(enter);
		expect(t.take()).toMatchObject({ tap: 'left', interact: true });
	});

	it('says whether an Enter would talk now, and is right at every moment of a wait and of a mash', () => {
		for (const gap of [0.1, 0.3, 0.5, 0.7, 0.9, 1.5]) {
			const { keyboard, down, take } = setup({ settled: false });
			for (let i = 0; i < 6; i++) {
				keyboard.tick(gap);
				const said = keyboard.talkReady;
				down({ key: 'Enter' });
				expect(take().interact, `${gap} s apart, press ${i}`).toBe(said);
				expect(keyboard.talkReady).toBe(false);
			}
		}
		// Another screen has the keys: never.
		const { keyboard } = setup();
		expect(keyboard.talkReady).toBe(true);
		keyboard.setEnabled(false);
		expect(keyboard.talkReady).toBe(false);
	});

	it('starts the quiet moment again each time explore takes the screen back', () => {
		const t = setup();
		t.keyboard.setEnabled(false); // the doctor's card, say
		t.keyboard.tick(5);
		t.keyboard.setEnabled(true); // Bye
		t.down(enter);
		expect(t.take().interact).toBe(false);
	});
});

/**
 * The glider ([[UI_SPEC]] § Explore mode): Space held takes off, a tap of it
 * talks, and letting go of it however it happens lands.
 */
describe('Space with the glider', () => {
	const space = { key: ' ', code: 'Space' };
	const enter = { key: 'Enter', code: 'Enter' };
	function glider(options?: { on?: boolean; settled?: boolean }) {
		const t = setup(options);
		t.keyboard.setGlider(true);
		return t;
	}

	it('without it, Space talks as it goes down, as Enter does, and never flies', () => {
		const t = setup();
		t.down(space);
		expect(t.take().interact).toBe(true);
		t.keyboard.tick(1);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		expect(t.keyboard.flyHeld()).toBe(false);
	});

	it('a tap talks as it is let go, with Space as the key that asked', () => {
		const t = glider();
		t.down(space);
		expect(t.take().interact).toBe(false);
		t.keyboard.tick(HOLD_TO_FLY * 0.8);
		expect(t.keyboard.windUp()).toBeCloseTo(0.8);
		t.up(space);
		expect(t.take().interact).toBe(true);
		expect(t.keyboard.talkKey).toBe('space');
		expect(t.keyboard.takeTakeOff()).toBe(false);
		expect(t.keyboard.windUp()).toBe(0);
	});

	it('a hold takes off once, stays up while held, lands when let go, and talks to nobody', () => {
		const t = glider();
		t.down(space);
		t.keyboard.tick(HOLD_TO_FLY / 2);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		t.keyboard.tick(HOLD_TO_FLY / 2);
		expect(t.keyboard.takeTakeOff()).toBe(true);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		expect(t.keyboard.flyHeld()).toBe(true);
		t.keyboard.tick(3);
		expect(t.keyboard.flyHeld()).toBe(true);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		t.up(space);
		expect(t.keyboard.flyHeld()).toBe(false);
		expect(t.take().interact).toBe(false);
	});

	it('Enter never flies: it talks as it goes down, however long it is held', () => {
		const t = glider();
		t.down(enter);
		expect(t.take().interact).toBe(true);
		expect(t.keyboard.talkKey).toBe('enter');
		t.keyboard.tick(2);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		expect(t.keyboard.flyHeld()).toBe(false);
	});

	it('letting go always lands: Space up, a shortcut, the window losing the focus, the page hidden', () => {
		const letGo: ((t: ReturnType<typeof glider>) => void)[] = [
			(t) => t.up(space),
			(t) => t.down({ key: 'Control', code: 'ControlLeft', ctrlKey: true }),
			(t) => t.down({ key: 'Meta', code: 'MetaLeft', metaKey: true }),
			(t) => t.down({ key: 'Alt', code: 'AltLeft', altKey: true }),
			(t) => t.fire('blur'),
			(t) => t.fire('visibilitychange'),
			(t) => t.keyboard.setEnabled(false)
		];
		for (const [i, go] of letGo.entries()) {
			const t = glider();
			t.down(space);
			t.keyboard.tick(HOLD_TO_FLY);
			expect(t.keyboard.takeTakeOff(), `${i}`).toBe(true);
			go(t);
			expect(t.keyboard.flyHeld(), `${i}`).toBe(false);
			// Space coming up afterwards is no tap: nothing is said.
			t.up(space);
			expect(t.take().interact, `${i}`).toBe(false);
		}
	});

	it('a hold let go before its take-off was taken takes nobody up', () => {
		const t = glider();
		t.down(space);
		t.keyboard.tick(HOLD_TO_FLY);
		// The step under way ends only after Space is up: too late.
		t.up(space);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		expect(t.take().interact).toBe(false);
	});

	it('a mash of Space at any pace never flies nor talks: only a press after a quiet moment does', () => {
		for (const { name, gaps } of everyMash(3)) {
			// Explore has just taken the screen back, and Space goes on, mashed, each press held
			// for half its gap: at two a second, longer than a hold needs.
			const t = glider({ settled: false });
			let flew = 0;
			let talked = 0;
			for (const gap of gaps) {
				t.down(space);
				t.keyboard.tick(gap / 2);
				if (t.keyboard.takeTakeOff()) flew++;
				t.up(space);
				if (t.take().interact) talked++;
				t.keyboard.tick(gap / 2);
			}
			expect([flew, talked], name).toEqual([0, 0]);
			// A quiet moment, then a hold flies.
			t.keyboard.tick(PICK_QUIET_SECONDS);
			t.down(space);
			t.keyboard.tick(HOLD_TO_FLY);
			expect(t.keyboard.takeTakeOff(), name).toBe(true);
		}
	});

	it('a Space still held when explore takes the screen back does nothing until it is pressed again', () => {
		const t = glider();
		t.keyboard.setEnabled(false); // a battle: its result card closed with Space, still down
		t.keyboard.setEnabled(true);
		t.down({ ...space, repeat: true }); // the held key's auto-repeat
		t.keyboard.tick(2);
		expect(t.keyboard.takeTakeOff()).toBe(false);
		t.up(space);
		expect(t.take().interact).toBe(false);
		// Pressed again after a quiet moment: it flies.
		t.down(space);
		t.keyboard.tick(HOLD_TO_FLY);
		expect(t.keyboard.takeTakeOff()).toBe(true);
	});
});
