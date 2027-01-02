import { describe, expect, it } from 'vitest';
import { applyBattleIntent, startBattle } from '../src/battle/reducer.js';
import type { BattleIntent, BattleState } from '../src/battle/types.js';
import { applyMatchIntent, startMatch } from '../src/match/reducer.js';
import type { MatchState } from '../src/match/types.js';
import { freshPuzzle, generatePuzzle } from '../src/puzzles/registry.js';
import { Rng } from '../src/rng.js';
import { makeParty, makeWild } from './battle-sim.js';

const SEEDS = Array.from({ length: 300 }, (_, i) => i);

/** The open puzzle's prompt, an attack's or an escape's. */
function open(state: BattleState | MatchState): string {
	if (state.phase.kind !== 'solving' && state.phase.kind !== 'escaping')
		throw new Error('no puzzle');
	return state.phase.puzzle.prompt;
}

describe('no kid is asked the same puzzle twice in a row', () => {
	it('freshPuzzle draws as generatePuzzle does, and again only when the prompt comes up again', () => {
		for (const seed of SEEDS) {
			const first = generatePuzzle(new Rng(seed), 1, ['glyphs']);
			expect(freshPuzzle(new Rng(seed), 1, ['glyphs'])).toEqual(first);
			expect(freshPuzzle(new Rng(seed), 1, ['glyphs'], 'another')).toEqual(first);
			expect(freshPuzzle(new Rng(seed), 1, ['glyphs'], first.prompt).prompt).not.toBe(first.prompt);
		}
	});

	it('in a battle: an attack or an escape, after an attack or an escape answered', () => {
		const start = startBattle(makeParty(['squirrel']), makeWild('squirrel'));
		const asks: BattleIntent[] = [{ type: 'attack', attackIndex: 1, level: 1 }, { type: 'flee' }];
		for (const before of asks)
			for (const seed of SEEDS) {
				const shown = applyBattleIntent(start, before, seed).state;
				const missed = applyBattleIntent(shown, { type: 'answer', input: 'x' }, seed).state;
				expect(missed.asked).toBe(open(shown));
				if (missed.phase.kind !== 'choose-action') continue;
				for (const next of asks) {
					// The very seed and step that drew the first one: without the guard it is drawn again.
					const again = applyBattleIntent({ ...start, asked: open(shown) }, next, seed).state;
					expect(open(again)).not.toBe(open(shown));
				}
			}
	});

	it('in a match: each side by what it was asked itself', () => {
		const team = makeParty(['squirrel']);
		for (const seed of SEEDS) {
			const start = startMatch({ a: team, b: team }, seed);
			if (start.phase.kind !== 'choose-action') throw new Error('not a turn');
			const { side } = start.phase;
			const other = side === 'a' ? 'b' : 'a';
			const attack = { type: 'attack', attackIndex: 1, level: 1 } as const;
			const shown = applyMatchIntent(start, side, attack, seed).state;
			expect(shown.asked).toEqual({ [side]: open(shown) });
			const asked = (by: 'a' | 'b') =>
				open(
					applyMatchIntent({ ...start, asked: { [by]: open(shown) } }, side, attack, seed).state
				);
			expect(asked(side)).not.toBe(open(shown));
			expect(asked(other)).toBe(open(shown));
		}
	});
});
