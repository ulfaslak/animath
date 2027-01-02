import {
	SKINS,
	WorldEdits,
	chestFate,
	chestPuzzle,
	chestsInBox,
	newGame,
	type ChestFate,
	type ChestMessage,
	type ChestRef,
	type ClientMessage,
	type DoctorIntent,
	type GameEvent,
	type SavedGame
} from '@mathgame/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sfx } from '../src/audio/sfx.svelte';
import { LocalAuthority, WORLD_SEED } from '../src/authority/local';
import { ChestController } from '../src/chest/controller';
import { PICK_QUIET_SECONDS } from '../src/input/pick-guard';
import { ChestClaims, WORD_SECONDS } from '../src/presence/chests';
import { chest as card } from '../src/state/chest.svelte';
import { testStarter } from './minted';

// A treasure chest from Enter to the word on who was first: the authority's
// rules, the card, and the page's side of the talk with the server.

vi.spyOn(sfx, 'play').mockImplementation(() => {});
afterEach(() => card.reset());

const AT = chestsInBox(WORLD_SEED, { x0: -233, y0: -233, x1: 232, y1: 232 })[0]!;
const REF: ChestRef = { land: 'nordland', world: 1, ...AT };

const beside = (more: Partial<SavedGame> = {}): SavedGame => ({
	...newGame(1, testStarter(), 'Ada'),
	pos: { x: AT.x, y: AT.y + 1 },
	facing: 'up',
	...more
});

function play(game: SavedGame = beside()) {
	const authority = new LocalAuthority();
	const controller = new ChestController(authority);
	const events: GameEvent[] = [];
	authority.subscribe((e) => {
		events.push(e);
		controller.handle(e);
	});
	authority.start({ game });
	const of = <T extends GameEvent['type']>(type: T) =>
		events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
	const saved = () => authority.snapshot()!;
	const fate = () => chestFate(saved().chests, REF);
	const enter = () => authority.dispatch({ type: 'interact' });
	const answer = () => {
		const f = of('chest-visit-started').at(-1)!.state.puzzle.answer;
		return f;
	};
	const say = (input: string) =>
		authority.dispatch({ type: 'chest', intent: { type: 'answer', input } });
	return {
		authority,
		controller,
		events,
		of,
		saved,
		fate,
		enter,
		right: () => say(String(answer())),
		wrong: () => say(String(answer() + 1)),
		leave: () => authority.dispatch({ type: 'chest', intent: { type: 'leave' } }),
		word: (word: 'yours' | 'taken' | 'none', by?: string) =>
			authority.dispatch({ type: 'chest-word', chest: REF, word, ...(by ? { by } : {}) }),
		others: (by?: string) =>
			authority.dispatch({
				type: 'share-chests',
				land: 'nordland',
				world: 1,
				opened: [...WorldEdits.none.with(AT).encode()],
				...(by ? { by } : {})
			})
	};
}

describe('a treasure chest in the game', () => {
	it('solved and first: a skin, the chest gone, and nothing before the word', () => {
		const s = play();
		s.enter();
		s.right();
		expect(s.of('chest-claim')).toEqual([{ type: 'chest-claim', chest: REF }]);
		expect(s.saved().skins).toEqual([]);
		expect(s.of('chests-changed')).toEqual([]);
		s.word('yours');
		expect(s.of('skin-won')).toHaveLength(1);
		expect(s.saved().skins).toHaveLength(1);
		expect(s.fate()).toEqual({ state: 'opened' });
		expect(s.of('chests-changed').at(-1)!.gone).toEqual([`${AT.x},${AT.y}`]);
		expect(s.of('chest-visit-ended').at(-1)).toMatchObject({ how: 'opened' });
		// Said twice, it is won once.
		s.word('yours');
		expect(s.saved().skins).toHaveLength(1);
	});

	it('tokens won in the middle of a visit to the druid outlast it, whether the sum of a purchase is up or not', () => {
		// Every skin owned, solved just before a reload: the word comes once the kid is at the tent.
		const s = play(beside({ skins: SKINS.map((k) => k.id), tokens: 1000 }));
		s.enter();
		s.right();
		for (const during of [false, true]) {
			const t = play({ ...s.saved(), pos: { x: 5, y: 6 }, facing: 'down' });
			const doctor = (intent: DoctorIntent) => t.authority.dispatch({ type: 'doctor', intent });
			t.enter();
			if (!during) t.word('yours');
			doctor({ type: 'buy', itemId: 'axe' });
			const { phase } = t.of('doctor-visit-updated').at(-1)!.state;
			if (phase.kind !== 'buying') throw new Error(phase.kind);
			if (during) t.word('yours');
			doctor({ type: 'answer', input: String(phase.puzzle.answer) });
			expect(t.saved().items).toContain('axe');
			expect(t.saved().tokens).toBe(1010 - phase.price);
		}
	});

	it('solved, but another was first: no skin, and who it was', () => {
		const s = play();
		s.enter();
		s.right();
		s.others('Bo');
		s.word('taken', 'Bo');
		expect(s.saved().skins).toEqual([]);
		expect(s.of('chest-visit-ended')).toMatchObject([{ how: 'taken', by: 'Bo' }]);
	});

	it('opened by another while the kid still works on it: out of the card, told who', () => {
		const s = play();
		s.enter();
		s.others('Bo');
		expect(s.of('chest-visit-ended')).toMatchObject([{ how: 'taken', by: 'Bo' }]);
		s.right();
		expect(s.of('chest-claim')).toEqual([]);
		s.enter();
		expect(s.of('chest-visit-started')).toHaveLength(1);
	});

	it('two kids at one chest, as far walked, get different puzzles', () => {
		const prompts = ['Ada', 'Bo', 'Cy', 'Di'].map((name) => {
			const s = play(beside({ name }));
			s.enter();
			return s.of('chest-visit-started')[0]!.state.drawn.seed;
		});
		expect(new Set(prompts).size).toBe(4);
	});

	it('tried, left, and opened by another meanwhile: the mark is settled', () => {
		const s = play();
		s.enter();
		s.leave();
		s.others('Bo');
		expect(s.fate()).toEqual({ state: 'opened' });
		expect(s.of('chests-changed').at(-1)!.gone).toEqual([`${AT.x},${AT.y}`]);
	});

	it('three wrong answers: gone for this kid, with nothing told to the server', () => {
		const s = play();
		s.enter();
		for (let i = 0; i < 3; i++) s.wrong();
		expect(s.of('chest-visit-ended')).toMatchObject([{ how: 'gone' }]);
		expect(s.fate()).toEqual({ state: 'gone' });
		expect(s.authority.owedChests).toEqual([]);
		s.enter();
		expect(s.of('chest-visit-started')).toHaveLength(1);
		const back = play(s.saved());
		expect(back.of('welcome')[0]!.chestsGone).toEqual([`${AT.x},${AT.y}`]);
	});

	it('leaving, or a reload mid-puzzle, gives no new chance and no new puzzle', () => {
		const s = play();
		s.enter();
		s.wrong();
		s.leave();
		s.enter();
		const [first, second] = s.of('chest-visit-started');
		expect(second!.state.puzzle).toEqual(first!.state.puzzle);
		expect(second!.state.left).toBe(2);
		const back = play(s.saved());
		back.enter();
		expect(back.of('chest-visit-started')[0]!.state).toEqual(second!.state);
	});

	it('reloaded while the word is on its way: asked again, the skin still won once', () => {
		const s = play();
		s.enter();
		s.right();
		const back = play(s.saved());
		expect(back.of('chest-claim')).toHaveLength(1);
		// Until the word it stands, and asks nothing more.
		back.enter();
		expect(back.of('chest-visit-started')).toEqual([]);
		back.word('yours');
		expect(back.saved().skins).toHaveLength(1);
		expect(play(back.saved()).of('chest-claim')).toEqual([]);
	});

	it('opened with no server: kept for good, also when another turns out to have been first', () => {
		const s = play();
		s.enter();
		s.right();
		s.word('none');
		const won = s.saved().skins;
		expect(won).toHaveLength(1);
		expect(s.authority.owedChests).toEqual([REF]);
		s.word('taken', 'Bo');
		expect(s.saved().skins).toEqual(won);
		expect(s.authority.owedChests).toEqual([]);
	});

	it('a kid with every skin gets money, and is told no skin', () => {
		const s = play(beside({ skins: SKINS.map((k) => k.id), tokens: 5 }));
		s.enter();
		s.right();
		s.word('yours');
		expect(s.of('skin-won')).toEqual([]);
		expect(s.of('chest-visit-ended')).toMatchObject([{ how: 'opened', tokens: 10 }]);
		expect(s.saved().tokens).toBe(15);
	});

	it('an old save standing where a chest is now starts beside it, on ground', () => {
		const s = play(beside({ pos: { ...AT } }));
		expect(s.of('welcome')[0]!.pos).toEqual({ x: AT.x, y: AT.y + 1 });
	});

	it('is solid: nobody walks onto it, and at the puzzle nobody walks at all', () => {
		const s = play();
		s.authority.dispatch({ type: 'move', dir: 'up' });
		expect(s.of('player-moved')).toEqual([]);
		s.enter();
		s.authority.dispatch({ type: 'move', dir: 'left' });
		expect(s.of('player-moved')).toEqual([]);
	});
});

describe('the chest’s card', () => {
	const press = (s: ReturnType<typeof play>, key: string) =>
		s.controller.onKey({ key, code: '', repeat: false, preventDefault() {} } as never);
	const type = (s: ReturnType<typeof play>, text: string) => {
		for (const key of [...text, 'Enter']) press(s, key);
	};
	const opened = (game?: SavedGame) => {
		const s = play(game);
		s.enter();
		s.controller.update(PICK_QUIET_SECONDS);
		return s;
	};

	it('a miss shows for a moment, then the same puzzle again with a chance less', () => {
		const s = opened();
		s.wrong();
		expect([card.screen, card.judged, card.left]).toEqual(['busy', { correct: false }, 2]);
		s.controller.update(2);
		expect([card.screen, card.judged, card.input]).toEqual(['puzzle', null, '']);
	});

	it('the last miss shows before the chest is gone, and OK closes it', () => {
		const s = opened();
		for (let i = 0; i < 3; i++) s.wrong();
		expect(card.screen).toBe('busy');
		s.controller.update(2);
		expect([card.screen, card.end]).toEqual(['end', { how: 'gone' }]);
		s.controller.update(PICK_QUIET_SECONDS);
		press(s, 'Enter');
		expect(card.active).toBe(false);
	});

	it('another was first: the last word at once, with their name, not closed by a key already on its way', () => {
		const s = opened();
		s.others('Bo');
		expect(card.end).toMatchObject({ how: 'taken', by: 'Bo' });
		press(s, 'Enter');
		expect(card.active).toBe(true);
	});

	it('right: it waits as long as the word takes, then closes for the prize card', () => {
		const s = opened();
		s.right();
		s.controller.update(3);
		expect([card.active, card.screen]).toEqual([true, 'busy']);
		s.word('yours');
		expect(card.active).toBe(false);
	});

	it('Escape puts the puzzle away', () => {
		const s = opened();
		type(s, '');
		press(s, 'Escape');
		expect(card.active).toBe(false);
		expect(s.fate()).toMatchObject({ state: 'trying', left: 3 });
		expect(chestPuzzle((s.fate() as Extract<ChestFate, { state: 'trying' }>).puzzle)).toEqual(
			s.of('chest-visit-started')[0]!.state.puzzle
		);
	});
});

describe('asking the server who was first', () => {
	function claims() {
		const sent: ClientMessage[] = [];
		const told: unknown[] = [];
		const state = { now: 0, online: true, coming: false, owed: [] as ChestRef[] };
		const c = new ChestClaims({
			online: () => state.online,
			coming: () => state.coming,
			send: (m) => (sent.push(m), true),
			tell: (w) => {
				told.push(w.by === undefined ? w.word : [w.word, w.by]);
				if (w.word !== 'none') state.owed = state.owed.slice(1);
			},
			owed: () => state.owed,
			now: () => state.now
		});
		const say = (word: ChestMessage['word'], more: Partial<ChestMessage> = {}) =>
			c.receive({ t: 'chest', ...REF, word, ...more });
		return { c, sent, told, state, say };
	}

	it('asks once, and hands on the word', () => {
		const s = claims();
		s.c.claim(REF);
		s.c.update();
		s.c.update();
		expect(s.sent).toEqual([{ t: 'open', ...REF }]);
		expect(s.say('taken', { name: 'Bo' })).toBe(true);
		s.state.now = WORD_SECONDS * 2;
		s.c.update();
		expect(s.told).toEqual([['taken', 'Bo']]);
	});

	it('with no server at once, and with a silent one after a few seconds, the kid opens it', () => {
		const off = claims();
		off.state.online = false;
		off.c.claim(REF);
		off.c.update();
		expect(off.told).toEqual(['none']);
		const silent = claims();
		silent.c.claim(REF);
		silent.c.update();
		silent.state.now = WORD_SECONDS + 0.1;
		silent.c.update();
		expect(silent.told).toEqual(['none']);
	});

	it('on its way back to the server, after a reload or a drop: the kid waits, and the word counts', () => {
		const s = claims();
		Object.assign(s.state, { online: false, coming: true });
		s.c.claim(REF);
		s.c.update();
		expect(s.told).toEqual([]);
		s.state.online = true;
		s.c.connected();
		s.c.update();
		s.say('taken', { name: 'Bo' });
		expect(s.told).toEqual([['taken', 'Bo']]);
		const never = claims();
		Object.assign(never.state, { online: false, coming: true });
		never.c.claim(REF);
		never.state.now = WORD_SECONDS + 0.1;
		never.c.update();
		expect(never.told).toEqual(['none']);
	});

	it('back online, tells what was opened meanwhile, one at a time', () => {
		const s = claims();
		s.state.owed = [REF, { ...REF, x: 9 }];
		s.c.update();
		s.c.update();
		expect(s.sent).toHaveLength(1);
		s.say('yours');
		s.c.update();
		expect(s.sent.map((m) => (m as { x: number }).x)).toEqual([REF.x, 9]);
	});

	it('somebody else’s chest is not an answer', () => {
		expect(claims().say('taken', { name: 'Bo' })).toBe(false);
	});
});
