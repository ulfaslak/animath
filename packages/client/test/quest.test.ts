import {
	ATTACK_LEVELS,
	SKIN_IDS,
	answerText,
	applyMatchIntent,
	getAnimal,
	getSkin,
	newGame,
	puzzleTopic,
	readSave,
	restoreGame,
	saveDocument,
	saveExtras,
	startMatch,
	type AnimalInstance,
	type GameEvent,
	type Puzzle,
	type Quest
} from '@mathgame/engine';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalAuthority, type LocalAuthorityOptions } from '../src/authority/local';
import { DoctorController } from '../src/doctor/controller';
import { PICK_QUIET_SECONDS } from '../src/input/pick-guard';
import { optionKey } from '../src/input/press';
import { doctor, tabRows } from '../src/state/doctor.svelte';
import { questBanner } from '../src/state/quest.svelte';
import { mint, testStarter } from './minted';
import { rulesOf } from './rules-of.js';

/**
 * The druid's quests through the authority and the screens: taken at his tent,
 * counted wherever a right answer is given, won once, and shown on the banner
 * together with the "Correct!" it belongs to. What is offered and what counts
 * is the engine's (its `quest.test.ts`).
 */

const full = (speciesId: string, i: number): AnimalInstance => ({
	id: `q${i}`,
	speciesId,
	hp: getAnimal(speciesId).maxHp
});
const quest = (over: Partial<Quest> = {}): Quest => ({
	day: '2026-03-01',
	topic: 'add',
	skin: 'crown',
	need: 15,
	got: 0,
	counted: 0,
	...over
});

function session(options: LocalAuthorityOptions & { today?: string } = {}) {
	const authority = new LocalAuthority({ party: ['fox', 'rabbit'].map(full), ...options });
	const controller = new DoctorController(authority);
	const events: GameEvent[] = [];
	const keep = rulesOf(events);
	authority.subscribe((e) => {
		keep(e);
		questBanner.apply(e);
		controller.handle(e);
	});
	authority.start();
	if (options.today) authority.dispatch({ type: 'day', day: options.today });
	const run = (seconds: number) => {
		for (let t = 0; t < seconds; t += 1 / 60) {
			controller.update(1 / 60);
			questBanner.update(
				1 / 60,
				doctor.active ? { correct: doctor.judged?.correct ?? null } : null
			);
		}
	};
	const press = (...keys: string[]) => {
		for (const key of keys) {
			controller.onKey({ key, repeat: false, preventDefault() {} } as unknown as KeyboardEvent);
			run(1 / 60);
		}
	};
	const talk = () => {
		for (let i = 0; i < 7; i++) authority.dispatch({ type: 'move', dir: 'right' });
		authority.dispatch({ type: 'move', dir: 'down' });
		authority.dispatch({ type: 'interact' });
		expect(doctor.active).toBe(true);
		run(PICK_QUIET_SECONDS + 0.1);
	};
	const of = <T extends GameEvent['type']>(type: T) =>
		events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
	return { authority, events, run, press, talk, of, saved: () => authority.snapshot() };
}

beforeEach(() => doctor.reset());

/** Heal at the druid's, answering right or wrong, until `stop` says so. The puzzles judged. */
function heal(s: ReturnType<typeof session>, right: boolean, stop: () => boolean): Puzzle[] {
	const judged: Puzzle[] = [];
	for (let i = 0; i < 400 && !stop(); i++) {
		const state =
			s.of('doctor-visit-updated').at(-1)?.state ?? s.of('doctor-visit-started').at(-1)!.state;
		const phase = state.phase;
		if (phase.kind === 'choose-patient') {
			s.authority.dispatch({ type: 'doctor', intent: { type: 'reveal' } });
			continue;
		}
		if (!('puzzle' in phase)) throw new Error(phase.kind);
		judged.push(phase.puzzle);
		const input = right ? answerText(phase.puzzle) : '99999';
		s.authority.dispatch({ type: 'doctor', intent: { type: 'answer', input } });
	}
	return judged;
}

describe("a quest at the druid's", () => {
	it('is the first row with nobody hurt, asks before it starts, and Not now changes nothing', () => {
		const s = session({ today: '2026-03-02' });
		s.talk();
		expect(doctor.line).toEqual({ say: 'helloAllFit', quest: true });
		expect(doctor.cursor).toBe(0);
		const offer = doctor.questOffer!;
		expect(offer).not.toBeNull();
		s.press('Enter');
		expect(doctor.screen).toBe('quest');
		// An Enter mashed right after says neither yes nor no.
		s.press('Enter');
		expect(doctor.screen).toBe('quest');
		s.press('Escape');
		expect(doctor.screen).toBe('list');
		expect(s.saved().quest).toBeNull();
		s.run(1);
		s.press('Enter');
		s.run(1);
		s.press(optionKey(0));
		expect([doctor.screen, s.saved().quest]).toEqual(['list', null]);
		s.run(1);
		s.press('Enter');
		s.run(1);
		s.press(optionKey(1));
		expect(s.saved().quest).toEqual({ ...offer, day: '2026-03-02', got: 0, counted: 0 });
		s.run(3);
		expect(doctor.line).toEqual({ say: 'questTaken' });
		expect([doctor.questOffer, doctor.quest?.skin]).toEqual([null, offer.skin]);
		expect(questBanner.shown?.skin).toBe(offer.skin);
	});

	it('comes after an animal who needs him, and is never lit once under way', () => {
		const hurt = [full('fox', 0), { ...full('rabbit', 1), hp: 3 }];
		const s = session({ party: hurt, today: '2026-03-02' });
		s.talk();
		expect(doctor.line).toEqual({ say: 'hello', quest: true });
		const rows = () => tabRows('heal', doctor.party, doctor.shop, doctor.lands, true);
		expect(rows()[0]).toEqual({ kind: 'quest' });
		expect(rows()[doctor.cursor]).toMatchObject({ kind: 'animal', partyIndex: 1 });
		doctor.reset();
		const on = session({ quest: quest(), today: '2026-03-02' });
		on.talk();
		expect(doctor.questOffer).toBeNull();
		expect(rows()[doctor.cursor]).toEqual({ kind: 'bye' });
		// Picking it says how many are left, and changes nothing.
		on.press('ArrowUp');
		expect(rows()[doctor.cursor]).toEqual({ kind: 'quest' });
		on.press('Enter');
		expect(doctor.line).toEqual({ say: 'questOn', left: 15 });
		expect(doctor.screen).toBe('list');
	});

	it('is not on the card when a later build made it', () => {
		const s = session({ quest: quest({ skin: 'later-hat' }), today: '2026-03-02' });
		s.talk();
		expect([doctor.questOffer, doctor.quest]).toEqual([null, null]);
	});

	it('is offered on no other tab, and not without a day on the calendar', () => {
		const s = session();
		s.talk();
		expect(doctor.questOffer).toBeNull();
		expect(tabRows('shop', doctor.party, [], [], true)).toEqual([{ kind: 'bye' }]);
	});
});

describe('counting for a quest', () => {
	it('counts every right answer of its kind and no other, and the last one wins the skin once', () => {
		const s = session({ quest: quest({ need: 4 }), today: '2026-03-02' });
		s.talk();
		const judged = heal(s, true, () => s.of('skin-won').length > 0);
		const adds = judged.filter((p) => puzzleTopic(p) === 'add');
		expect(adds).toHaveLength(4);
		expect(puzzleTopic(judged.at(-1)!)).toBe('add');
		expect(s.of('quest-changed').map((e) => [e.quest!.got, e.answered])).toEqual(
			[1, 2, 3, 4].map((got) => [got, true])
		);
		expect(s.of('skin-won')).toHaveLength(1);
		expect(s.of('skin-won')[0]).toMatchObject({ skin: 'crown', from: 'quest' });
		const saved = s.saved();
		expect(saved.skins).toEqual(['crown']);
		expect(saved.outfit[getSkin('crown')!.slot]).toBe('crown');
		expect(saved.quest).toMatchObject({ got: 4, need: 4 });
		// The next is offered at once in the same visit: this one was taken another day.
		expect(s.of('doctor-visit-updated').at(-1)!.state.offer).not.toBeNull();
	});

	it('puts the whole set on when its skin is a set’s last piece', () => {
		const s = session({
			quest: quest({ need: 1 }),
			skins: ['golden-armour', 'royal-cape', 'top-hat', 'tuxedo'],
			outfit: { hat: 'top-hat', shirt: 'tuxedo' },
			today: '2026-03-02'
		});
		s.talk();
		heal(s, true, () => s.of('skin-won').length > 0);
		const royal = { hat: 'crown', shirt: 'golden-armour', back: 'royal-cape' };
		expect(s.of('skin-won')).toHaveLength(1);
		expect(s.of('skin-won')[0]).toMatchObject({ skin: 'crown', from: 'quest', outfit: royal });
		expect(s.saved().outfit).toEqual(royal);
	});

	it('gives one quest a day in a visit left open past midnight', () => {
		const s = session({ quest: quest({ need: 1 }), today: '2026-03-02' });
		s.talk();
		s.authority.dispatch({ type: 'day', day: '2026-03-03' });
		heal(s, true, () => s.of('skin-won').length > 0);
		s.authority.dispatch({ type: 'doctor', intent: { type: 'take-quest' } });
		const taken = s.saved().quest!;
		expect(taken).toMatchObject({ day: '2026-03-02', got: 0 });
		for (let i = 0; i < 4; i++) heal(s, true, () => s.of('skin-won').length > 1);
		expect(s.saved().quest).toMatchObject({ day: '2026-03-02', got: taken.need });
		expect(s.of('doctor-visit-updated').at(-1)!.state.offer).toBeNull();
	});

	it('takes nothing for a wrong answer', () => {
		const s = session({ quest: quest({ got: 3 }), today: '2026-03-02' });
		s.talk();
		let n = 0;
		heal(s, false, () => n++ > 30);
		expect(s.of('quest-changed')).toEqual([]);
		expect(s.saved().quest!.got).toBe(3);
	});

	it('counts in a wild battle too', () => {
		let all = 0;
		for (const topic of ['add', 'sub', 'missing'] as const) {
			const s = session({ party: [full('squirrel', 0)], quest: quest({ topic }) });
			for (let i = 0; i < 200 && s.of('battle-started').length === 0; i++)
				s.authority.dispatch({ type: 'move', dir: i % 2 ? 'right' : 'left' });
			let right = 0;
			for (let i = 0; i < 40; i++) {
				const last = s.events.filter(
					(e) => e.type === 'battle-started' || e.type === 'battle-updated'
				);
				const state = (last.at(-1) as Extract<GameEvent, { type: 'battle-updated' }>).state;
				if (state.phase.kind === 'ended') break;
				if (state.phase.kind === 'solving') {
					const { puzzle } = state.phase;
					if (puzzleTopic(puzzle) === topic) right++;
					s.authority.dispatch({
						type: 'battle',
						intent: { type: 'answer', input: answerText(puzzle) }
					});
				} else
					s.authority.dispatch({
						type: 'battle',
						intent: { type: 'attack', attackIndex: 1, level: ATTACK_LEVELS[0]! }
					});
			}
			expect(s.of('battle-started').length).toBe(1);
			expect(s.saved().quest!.got).toBe(right);
			all += right;
		}
		expect(all).toBeGreaterThan(0);
	});

	it("counts the kid's own right answers in a friendly match, and not the friend's", () => {
		const party = [full('squirrel', 0)];
		const s = session({ party, quest: quest({ topic: 'sub' }) });
		let state = startMatch({ a: party, b: [full('squirrel', 1)] }, 7);
		const right = { a: 0, b: 0 };
		for (let i = 0; i < 60 && state.phase.kind !== 'ended'; i++) {
			const { phase } = state;
			if (phase.kind === 'choose-animal') break;
			const solving = phase.kind === 'solving';
			if (solving && puzzleTopic(phase.puzzle) === 'sub') right[phase.side]++;
			const step = applyMatchIntent(
				state,
				phase.side,
				solving
					? { type: 'answer', input: answerText(phase.puzzle) }
					: { type: 'attack', attackIndex: 1, level: 1 },
				7
			);
			state = step.state;
			s.authority.dispatch({
				type: 'match-answers',
				match: 'match-1',
				step: state.step,
				side: 'a',
				events: [...step.events]
			});
		}
		expect(right.a).toBeGreaterThan(0);
		expect(right.b).toBeGreaterThan(0);
		expect(s.saved().quest!.got).toBe(right.a);
	});

	it('has another skin to win once its own came from a calendar door, the answers kept', () => {
		// Only two skins left: the door gives one, and the quest must end on the other.
		const left = ['crown', 'wizard-hat'];
		const s = session({
			quest: quest({ got: 2 }),
			skins: SKIN_IDS.filter((id) => !left.includes(id)),
			today: '2026-12-24'
		});
		s.talk();
		for (let i = 0; i < 60 && !s.saved().skins.some((id) => left.includes(id)); i++) {
			const state =
				s.of('doctor-visit-updated').at(-1)?.state ?? s.of('doctor-visit-started').at(-1)!.state;
			const intent =
				'puzzle' in state.phase
					? ({ type: 'answer', input: answerText(state.phase.puzzle) } as const)
					: ({ type: 'open-door', door: 24 } as const);
			s.authority.dispatch({ type: 'doctor', intent });
		}
		const won = s.saved().skins.find((id) => left.includes(id))!;
		const { quest: now } = s.saved();
		expect(left.filter((id) => id !== won)).toEqual([now!.skin]);
		expect(now!.got).toBeGreaterThanOrEqual(2);
	});
});

const STAMP = { lineage: 'l1', seq: 1 };

describe('the quest in the save', () => {
	it('round-trips, is left out when there is none, and is refused when it is not one', () => {
		const fresh = newGame(1, testStarter());
		const doc = (q: unknown) => ({ ...saveDocument({ ...fresh, quest: null }, STAMP), quest: q });
		expect('quest' in saveDocument(fresh, STAMP)).toBe(false);
		const read = readSave(saveDocument({ ...fresh, quest: quest({ got: 2 }) }, STAMP));
		expect(read.ok && restoreGame(read.save, mint).quest).toEqual(quest({ got: 2 }));
		for (const bad of [
			[],
			'div',
			{ ...quest(), got: 16 },
			{ ...quest(), day: 'today' },
			{ ...quest(), need: 0 },
			{ ...quest(), counted: undefined }
		])
			expect(readSave(doc(bad)).ok, JSON.stringify(bad)).toBe(false);
		// A kind and a skin a later build added are kept.
		const later = readSave(doc(quest({ topic: 'integral', skin: 'later-hat' })));
		expect(later.ok && restoreGame(later.save, mint).quest?.topic).toBe('integral');
	});

	it('loses nothing to a page of a build without quests, which leaves the field alone', () => {
		// The save such a page reads, and writes again after play: the quest is a field it does not
		// name, kept as it was, while its record and its skins grow.
		const taken = quest({ got: 2, counted: 3 });
		const add = { tried: 9, right: 7, recent: '' };
		const { quest: field, ...rest } = saveDocument(
			{ ...newGame(1, testStarter()), quest: taken, puzzles: { add } },
			STAMP
		);
		const old = readSave(rest);
		if (!old.ok) throw new Error('unreadable');
		const played = { ...restoreGame(old.save, mint), skins: ['crown'] };
		const extras = { ...saveExtras(old.save), quest: field };
		const back = readSave(
			JSON.parse(JSON.stringify(saveDocument(played, { ...STAMP, seq: 2 }, extras)))
		);
		if (!back.ok) throw new Error('unreadable');
		const game = restoreGame(back.save, mint);
		expect(game.quest).toEqual(taken);
		// Played on by this build: the four right answers count, for another skin as rare.
		const authority = new LocalAuthority();
		authority.start({ game });
		authority.dispatch({ type: 'day', day: '2026-03-02' });
		const now = authority.snapshot().quest!;
		expect(now).toMatchObject({ day: taken.day, topic: 'add', need: 15, got: 6, counted: 7 });
		expect(now.skin).not.toBe('crown');
		expect(getSkin(now.skin)!.rarity).toBe('legendary');
	});
});

describe('the banner', () => {
	const welcome = (q: Quest | null) =>
		questBanner.apply({ type: 'welcome', quest: q } as Extract<GameEvent, { type: 'welcome' }>);
	const answered = (q: Quest) =>
		questBanner.apply({ type: 'quest-changed', quest: q, answered: true });

	it('counts and lights up with the Correct! on screen, not before', () => {
		welcome(quest({ got: 1 }));
		answered(quest({ got: 2 }));
		questBanner.update(0.1, { correct: null });
		expect([questBanner.shown!.got, questBanner.lit]).toEqual([1, false]);
		const { dance } = questBanner;
		questBanner.update(0.1, { correct: true });
		expect([questBanner.shown!.got, questBanner.lit, questBanner.dance]).toEqual([
			2,
			true,
			dance + 1
		]);
		questBanner.update(5, { correct: null });
		expect([questBanner.shown!.got, questBanner.lit]).toEqual([2, false]);
	});

	it('waits, answers and all, while the screen has no room for it', () => {
		welcome(quest({ got: 1 }));
		for (const got of [2, 3]) {
			answered(quest({ got }));
			questBanner.update(9, { correct: true, hidden: true });
		}
		expect([questBanner.shown!.got, questBanner.lit]).toEqual([1, false]);
		const { dance } = questBanner;
		questBanner.update(0.1, null);
		expect([questBanner.shown!.got, questBanner.lit, questBanner.dance]).toEqual([
			3,
			true,
			dance + 1
		]);
	});

	it('shows a new quest unlit when the last one was won out of sight', () => {
		welcome(quest({ got: 14 }));
		answered(quest({ got: 15 }));
		questBanner.update(0.1, { correct: true, hidden: true });
		const next = quest({ day: '2026-03-02', topic: 'sub' });
		questBanner.apply({ type: 'quest-changed', quest: next, answered: false });
		questBanner.update(0.1, null);
		expect([questBanner.shown, questBanner.lit]).toEqual([next, false]);
	});

	it('goes once a won quest has had its dance, and never shows a won or an unknown one', () => {
		welcome(quest({ got: 14 }));
		answered(quest({ got: 15 }));
		questBanner.update(0.1, null);
		expect([questBanner.shown!.got, questBanner.lit]).toEqual([15, true]);
		questBanner.update(5, null);
		expect(questBanner.shown).toBeNull();
		welcome(quest({ got: 15 }));
		expect(questBanner.shown).toBeNull();
		welcome(quest({ topic: 'integral' }));
		expect(questBanner.shown).toBeNull();
	});
});
