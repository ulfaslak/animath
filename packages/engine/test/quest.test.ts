import { describe, expect, it } from 'vitest';
import {
	ALL_PUZZLE_TOPICS,
	ANIMALS,
	LAND_IDS,
	QUEST_ANSWERS,
	Rng,
	SKINS,
	SKIN_IDS,
	beginQuest,
	countQuest,
	applyDoctorIntent,
	startDoctorVisit,
	drawSkin,
	generatePuzzle,
	getAnimal,
	getLand,
	getSkin,
	keepPrize,
	managedLevel,
	puzzleDifficulty,
	questActive,
	questOffer,
	questTopic,
	questWay,
	puzzleTopic,
	type AnimalInstance,
	type PuzzleRecord,
	type PuzzleTopic,
	type Quest
} from '../src/index';

/**
 * The druid's quests ([[PRODUCT]] §4 "The druid's quests"): what he offers can
 * always be done by the kid he offers it to, and what is done always counts.
 */

const animal = (speciesId: string, i = 0): AnimalInstance => ({
	id: `a${i}`,
	speciesId,
	hp: getAnimal(speciesId).maxHp
});
const team = (...ids: string[]) => ids.map(animal);

/** A record with these topics tried and right, at difficulty `d` of their first kind. */
function record(
	topics: Partial<Record<PuzzleTopic, [tried: number, right: number, d?: number]>>
): PuzzleRecord {
	const out: Record<string, unknown> = {};
	for (const [topic, [tried, right, d = 1]] of Object.entries(topics) as [
		PuzzleTopic,
		[number, number, number?]
	][]) {
		const steps = Array.from({ length: d }, (_, i) => (i === d - 1 ? [tried, right] : [0, 0]));
		out[topic] = { tried, right, recent: '', byDifficulty: { [topic]: steps } };
	}
	return out as PuzzleRecord;
}

const quest = (over: Partial<Quest> = {}): Quest => ({
	day: '2026-03-01',
	topic: 'div',
	skin: 'crown',
	need: 10,
	got: 0,
	counted: 0,
	...over
});

/** Teams and records of every sort, by the dice. */
function* kids(n: number) {
	const rng = new Rng(4711);
	const fighters = ANIMALS.filter((a) => !a.id.includes(' '));
	for (let i = 0; i < n; i++) {
		const party = Array.from({ length: rng.int(1, 6) }, (_, k) => animal(rng.pick(fighters).id, k));
		const topics: Partial<Record<PuzzleTopic, [number, number, number]>> = {};
		for (const t of ALL_PUZZLE_TOPICS) {
			if (rng.next() < 0.5) continue;
			const tried = rng.int(1, 60);
			topics[t] = [tried, rng.int(0, tried), rng.int(1, 8)];
		}
		yield { party, puzzles: record(topics), luck: rng.int(0, 1e9) };
	}
}

describe('the kind a quest asks for', () => {
	it('is one an animal of the team asks in a battle on land, at the level it names', () => {
		for (const { party, puzzles, luck } of kids(120)) {
			const offer = questOffer({
				party,
				record: puzzles,
				skins: [],
				quest: null,
				today: '2026-03-02',
				luck
			});
			const way = offer && questWay(party, 'nordland', offer.topic);
			if (!offer || !way) {
				// Only a team that asks nothing on land is offered nothing.
				for (const t of ALL_PUZZLE_TOPICS)
					expect(questWay(party, 'nordland', t)?.mine).not.toBe(true);
				continue;
			}
			expect(way.mine).toBe(true);
			expect(party.map((a) => a.speciesId)).toContain(way.speciesId);
			const spec = getAnimal(way.speciesId);
			const index = spec.attacks.findIndex((a) => a.id === way.attackId) + 1;
			const difficulty = puzzleDifficulty(spec.tier, index, way.level);
			expect(way.difficulty).toBe(difficulty);
			// Asked for real, in the puzzles the attack draws.
			const rng = new Rng(luck);
			const met = Array.from({ length: 400 }, () => {
				return puzzleTopic(generatePuzzle(rng, difficulty, spec.attacks[index - 1]!.kinds));
			});
			expect(met).toContain(offer.topic);
		}
	});

	it('is the one tried least of those within reach, never one step too hard while another fits', () => {
		for (const { party, puzzles } of kids(120)) {
			const topic = questTopic(party, puzzles, null, new Rng(1));
			if (topic === null) continue;
			const level = managedLevel(puzzles);
			const near = ALL_PUZZLE_TOPICS.filter((t) => {
				const way = questWay(party, 'nordland', t);
				const { tried, right } = puzzles[t] ?? { tried: 0, right: 0 };
				return way?.mine && way.difficulty <= level + 1 && !(tried >= 10 && right < 0.4 * tried);
			});
			const often = near.filter((t) => questWay(party, 'nordland', t)!.share >= 0.3);
			const fits = often.length > 0 ? often : near;
			if (fits.length === 0) continue;
			expect(fits).toContain(topic);
			const tried = (t: PuzzleTopic) => puzzles[t]?.tried ?? 0;
			expect(tried(topic)).toBe(Math.min(...fits.map(tried)));
		}
	});

	it('leaves alone a kind tried a lot and mostly missed', () => {
		const party = team('fox', 'deer', 'rabbit');
		const asked = ALL_PUZZLE_TOPICS.filter((t) => {
			const way = questWay(party, 'nordland', t);
			return way?.mine && way.share >= 0.3;
		});
		const all = Object.fromEntries(asked.map((t) => [t, [40, 36, 5]]));
		for (const hard of asked) {
			const puzzles = record({ ...all, [hard]: [12, 2, 1] });
			expect(questTopic(party, puzzles, null, new Rng(3))).not.toBe(hard);
			// Tried as little and got right: that one is the nudge.
			const shy = record({ ...all, [hard]: [2, 2, 1] });
			expect(questTopic(party, shy, null, new Rng(3))).toBe(hard);
			// And not twice in a row.
			expect(questTopic(party, shy, hard, new Rng(3))).not.toBe(hard);
		}
	});

	it('is easy for a kid who has answered nothing yet, with any starter', () => {
		for (const land of LAND_IDS) {
			for (const id of getLand(land).starters) {
				// The same whatever the luck, so worked out once.
				const easiest = Math.min(
					...ALL_PUZZLE_TOPICS.flatMap((t) => {
						const w = questWay(team(id), land, t);
						return w?.mine ? [w.difficulty] : [];
					})
				);
				for (let luck = 0; luck < 40; luck++) {
					const offer = questOffer({
						party: team(id),
						record: {},
						skins: [],
						quest: null,
						today: '2026-03-02',
						luck
					})!;
					const way = questWay(team(id), land, offer.topic)!;
					expect(way.difficulty).toBeLessThanOrEqual(Math.max(3, easiest));
				}
			}
		}
	});
});

describe('the offer', () => {
	const ask = {
		party: team('fox', 'deer'),
		record: {},
		skins: [] as string[],
		quest: null as Quest | null,
		today: '2026-03-02' as string | null,
		luck: 99
	};

	it('asks more for a rarer skin, and its skin stays the same all day', () => {
		const seen = new Set<string>();
		for (let luck = 0; luck < 200; luck++) {
			const offer = questOffer({ ...ask, luck })!;
			const rarity = getSkin(offer.skin)!.rarity;
			seen.add(rarity);
			expect(offer.need).toBe(QUEST_ANSWERS[rarity]);
			expect(questOffer({ ...ask, luck })).toEqual(offer);
			// Another skin won meanwhile does not reroll it.
			const other = SKIN_IDS.find((id) => id !== offer.skin)!;
			expect(questOffer({ ...ask, luck, skins: [other] })!.skin).toBe(offer.skin);
		}
		expect([...seen].sort()).toEqual(['common', 'epic', 'legendary', 'rare']);
		const { common, rare, epic, legendary } = QUEST_ANSWERS;
		expect([...[legendary, common, epic, rare]].sort((a, b) => a - b)).toEqual([
			common,
			rare,
			epic,
			legendary
		]);
	});

	it('is one quest at a time, one a day, and none with nothing left to win', () => {
		expect(questOffer({ ...ask, quest: quest({ got: 9 }) })).toBeNull();
		expect(questOffer({ ...ask, quest: quest({ got: 10 }) })).not.toBeNull();
		expect(questOffer({ ...ask, quest: quest({ got: 10, day: '2026-03-02' }) })).toBeNull();
		expect(questOffer({ ...ask, today: null })).toBeNull();
		expect(questOffer({ ...ask, party: [] })).toBeNull();
		expect(questOffer({ ...ask, skins: SKIN_IDS })).toBeNull();
	});

	it('never promises a skin already won, or one of a holiday', () => {
		const rng = new Rng(8);
		for (let i = 0; i < 300; i++) {
			const skins = SKIN_IDS.filter(() => rng.next() < 0.9);
			const offer = questOffer({ ...ask, skins, luck: i });
			if (offer === null) {
				expect(drawSkin(new Rng(1), skins)).toBeNull();
				continue;
			}
			expect(skins).not.toContain(offer.skin);
			expect(SKINS.find((s) => s.id === offer.skin)!.holiday).toBeUndefined();
		}
	});
});

describe('the rules giving way', () => {
	it('keeps to what the kid can reach, and off the last kind, when every kind in reach is hard', () => {
		const hard = record({
			add: [12, 2],
			sub: [20, 2],
			missing: [30, 2],
			sequence: [40, 2],
			numberline: [52, 2]
		});
		for (let seed = 0; seed < 20; seed++) {
			expect(questTopic(team('rabbit'), hard, 'add', new Rng(seed))).toBe('sub');
		}
	});

	it('names the easiest way that asks a kind often, so a stronger animal takes no kind away', () => {
		const fox = questWay(team('fox'), 'nordland', 'mul')!;
		expect(fox.share).toBeGreaterThanOrEqual(0.3);
		const both = questWay(team('fox', 'deer'), 'nordland', 'mul')!;
		expect(both).toEqual(fox);
	});
});

describe('counting', () => {
	it('counts right answers of its kind alone, and stops at the last', () => {
		const q = quest();
		expect(countQuest(q, record({ div: [1, 0] }))).toBe(q);
		expect(countQuest(q, record({ mul: [1, 1] }))).toBe(q);
		expect(countQuest({ ...q, counted: 2 }, record({ div: [4, 3] }))).toMatchObject({
			got: 1,
			counted: 3
		});
		const done = countQuest(quest({ got: 9 }), record({ div: [5, 5] }))!;
		expect(done.got).toBe(10);
		expect(questActive(done)).toBe(false);
		expect(countQuest(done, record({ div: [1, 1] }))).toBe(done);
		// One a later build made waits for it.
		const later = quest({ topic: 'integral' });
		expect(countQuest(later, record({ div: [1, 1] }))).toBe(later);
		const newer = quest({ skin: 'a-later-hat' });
		expect(countQuest(newer, record({ div: [1, 1] }))).toBe(newer);
	});

	it('counts only what comes after it is taken, and all of that however late it is read', () => {
		const q = beginQuest(quest(), record({ div: [20, 12] }));
		expect(countQuest(q, record({ div: [21, 12] }))).toBe(q);
		// Five given on a page of a build without quests, which wrote the quest back as it was.
		expect(countQuest(q, record({ div: [27, 17] }))!.got).toBe(5);
	});

	it('changes to another skin as rare when its own is won elsewhere, the answers kept', () => {
		const q = quest({ got: 4 });
		expect(keepPrize(q, ['tuxedo'], 5)).toBe(q);
		const swapped = keepPrize(q, ['crown'], 5)!;
		expect(swapped).toEqual({ ...q, skin: swapped.skin });
		expect(swapped.skin).not.toBe('crown');
		expect(getSkin(swapped.skin)!.rarity).toBe(getSkin('crown')!.rarity);
		// None as rare left: any other.
		const rarity = getSkin('crown')!.rarity;
		const rich = SKINS.filter((s) => s.rarity === rarity).map((s) => s.id);
		expect(rich).not.toContain(keepPrize(q, rich, 5)!.skin);
		expect(keepPrize(q, SKIN_IDS, 5)).toBeNull();
		// A done one is left as it is: its skin is owned because it gave it.
		const done = quest({ got: 10 });
		expect(keepPrize(done, ['crown'], 5)).toBe(done);
	});
});

describe("saying yes at the druid's", () => {
	const visit = startDoctorVisit(team('fox'), {
		today: '2026-03-02',
		offer: { topic: 'add', skin: 'crown', need: 15 }
	});

	it('takes the quest offered, once', () => {
		const taken = applyDoctorIntent(visit, { type: 'take-quest' }, 1);
		const q = { day: '2026-03-02', topic: 'add', skin: 'crown', need: 15, got: 0, counted: 0 };
		expect(taken.events).toEqual([{ type: 'quest-taken', quest: q }]);
		expect(taken.state).toMatchObject({ quest: q, offer: null });
		const again = applyDoctorIntent(taken.state, { type: 'take-quest' }, 1);
		expect(again.events).toEqual([{ type: 'rejected', reason: 'no-quest' }]);
	});
});
