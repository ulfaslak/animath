import { describe, expect, it } from 'vitest';
import { applyBattleIntent, startBattle } from '../src/battle/reducer.js';
import { readFightView, wildFight } from '../src/net/fight.js';
import { Rng, hashInts } from '../src/rng.js';
import { SAVE_VERSION, readBattle, readSave } from '../src/save.js';
import { RARITIES, RARITY_WEIGHTS, SKINS, getSkin } from '../src/skins/catalog.js';
import { WILD_HAT_CHANCE, isHat, rollWildHat } from '../src/skins/wild-hat.js';

const party = [{ id: 'a1', speciesId: 'squirrel', hp: 20 }];
const wild = { id: 'w1', speciesId: 'fox', hp: 1 };
const everyday = SKINS.filter((s) => s.slot === 'hat' && s.holiday === undefined);
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('rollWildHat', () => {
	it('puts a hat on one wild animal in twenty, drawn by the rarity weights', () => {
		const N = 100_000;
		const byRarity = new Map<string, number>();
		let worn = 0;
		for (let i = 0; i < N; i++) {
			const hat = rollWildHat(new Rng(hashInts(5, i)), []);
			if (hat === null) continue;
			worn++;
			const { rarity } = getSkin(hat)!;
			byRarity.set(rarity, (byRarity.get(rarity) ?? 0) + 1);
		}
		expect(WILD_HAT_CHANCE).toBe(0.05);
		const near = (count: number, of: number, p: number) =>
			Math.abs(count / of - p) < 5 * Math.sqrt((p * (1 - p)) / of);
		expect(near(worn, N, 0.05)).toBe(true);
		for (const r of RARITIES) {
			expect(near(byRarity.get(r) ?? 0, worn, RARITY_WEIGHTS[r] / 100), r).toBe(true);
		}
	});

	it('is always an everyday hat the kid lacks, and never one once they own them all', () => {
		const bad: string[] = [];
		for (let i = 0; i < 20_000; i++) {
			const rng = new Rng(hashInts(9, i));
			const owned = everyday.filter(() => rng.chance(0.8)).map((s) => s.id);
			const hat = rollWildHat(rng, owned);
			if (hat === null) continue;
			if (!everyday.some((s) => s.id === hat) || owned.includes(hat)) bad.push(hat);
		}
		expect(bad).toEqual([]);
		const all = everyday.map((s) => s.id);
		for (let i = 0; i < 1000; i++) expect(rollWildHat(new Rng(i), all)).toBeNull();
	});
});

describe('a battle with an animal in a hat', () => {
	it('keeps the hat to its end, and the caught animal comes without it', () => {
		let state = startBattle(party, wild, { hat: 'wizard-hat' });
		expect(state.hat).toBe('wizard-hat');
		for (let seed = 1; state.phase.kind !== 'ended' && seed < 200; seed++) {
			const step = applyBattleIntent({ ...state, party }, { type: 'throw-leash' }, seed);
			state = step.state;
			expect(state.hat).toBe('wizard-hat');
			const ended = step.events.find((e) => e.type === 'ended');
			if (ended?.type === 'ended' && ended.caught) {
				expect(ended.caught).toEqual({ id: 'w1', speciesId: 'fox', hp: 1 });
			}
		}
		expect(state.phase).toEqual({ kind: 'ended', outcome: 'caught' });
	});

	it('plays exactly as one without: the hat moves no roll', () => {
		for (let seed = 0; seed < 50; seed++) {
			const [bare, worn] = [startBattle(party, wild), startBattle(party, wild, { hat: 'crown' })];
			const a = applyBattleIntent(bare, { type: 'throw-leash' }, seed);
			const b = applyBattleIntent(worn, { type: 'throw-leash' }, seed);
			expect(b.events).toEqual(a.events);
			expect(b.state).toEqual({ ...a.state, hat: 'crown' });
		}
	});

	it('refuses what is no hat, and has no hat field without one', () => {
		expect(() => startBattle(party, wild, { hat: 'tuxedo' })).toThrow(/hat/);
		expect('hat' in startBattle(party, wild, { hat: null })).toBe(false);
		expect(isHat('tuxedo')).toBe(false);
		// A holiday's hats are won only at that holiday.
		const festive = SKINS.filter((s) => s.slot === 'hat' && s.holiday !== undefined);
		expect(festive.length).toBeGreaterThan(0);
		expect(festive.filter((s) => isHat(s.id))).toEqual([]);
	});

	it('comes back from a save with its hat; what is no hat is dropped, never the battle', () => {
		const state = startBattle(party, wild, { hat: 'crown' });
		expect(readBattle(json(state), party)).toEqual(state);
		for (const junk of [7, null, 'tuxedo', '', { hat: 1 }]) {
			const read = readBattle(json({ ...state, hat: junk }), party);
			expect(read).not.toBeNull();
			expect('hat' in read!).toBe(false);
		}
	});

	it("leaves a save whose hat only a later build has to that build, and reads a v8 save's battle", () => {
		const { hat: _hat, ...bare } = startBattle(party, wild, { hat: 'crown' });
		const doc = { version: SAVE_VERSION, home: 1, world: 1, pos: { x: 0, y: 0 }, party };
		expect(readSave(json({ ...doc, battle: { ...bare, hat: 'crown' } })).ok).toBe(true);
		const later = readSave(json({ ...doc, battle: { ...bare, hat: 'later-hat' } }));
		expect(later).toMatchObject({ ok: false, reason: 'newer' });
		const v8 = readSave(json({ ...doc, version: 8, battle: bare }));
		expect(v8).toEqual({ ok: true, save: { ...doc, battle: bare } });
	});
});

describe('a battle with a hat, seen by the players near it', () => {
	it('shows the hat on the wild animal, and only there', () => {
		const view = wildFight(startBattle(party, wild, { hat: 'halo' }));
		expect(view.b).toEqual({ species: 'fox', hp: 1, hat: 'halo' });
		expect(readFightView(json(view))).toEqual(view);
		const forged = json({ ...view, a: { ...view.a, hat: 'crown' } });
		expect(readFightView(forged)).toEqual(view);
	});

	it('still shows a fight whose hat this page does not have, bare', () => {
		const view = wildFight(startBattle(party, wild));
		for (const hat of [
			'later-hat',
			'tuxedo',
			SKINS.find((s) => s.holiday && s.slot === 'hat')!.id,
			5,
			'x'.repeat(5000)
		]) {
			expect(readFightView(json({ ...view, b: { ...view.b, hat } }))).toEqual(view);
		}
	});
});
