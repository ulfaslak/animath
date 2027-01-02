import { canFightIn, getAnimal } from '../animals/catalog.js';
import { ATTACK_LEVELS, type AnimalInstance, type AttackLevel } from '../animals/types.js';
import { isTallyDay } from '../badges/tally.js';
import { getLand } from '../lands/lands.js';
import { LAND_IDS, type LandId } from '../lands/ids.js';
import { puzzleDifficulty } from '../puzzles/difficulty.js';
import type { PuzzleRecord } from '../puzzles/record.js';
import { topicShare } from '../puzzles/registry.js';
import {
	ALL_PUZZLE_KINDS,
	ALL_PUZZLE_TOPICS,
	type PuzzleKind,
	type PuzzleTopic
} from '../puzzles/types.js';
import { Rng, hashInts } from '../rng.js';
import { drawSkin, getSkin, isSkinId, type Rarity } from '../skins/catalog.js';

/**
 * The druid's quests ([[PRODUCT]] §4 "The druid's quests"): he shows the kid
 * one skin and what wins it, so many right answers of one kind of puzzle, a
 * kind they have tried little. The kid says yes at his tent; from then on
 * every right answer of that kind counts, wherever it is given, as the puzzle
 * record counts it, and a wrong one costs nothing. One quest at a time, and
 * at most one new one a day by the kid's own calendar.
 */

/** A quest taken. It is done once `got` reaches `need`, and stays, done, until the next is taken. */
export interface Quest {
	/** The day on the kid's calendar it was taken, `YYYY-MM-DD`: no other is offered that day. */
	day: string;
	/** The kind of puzzle it asks for. A topic a later build added is kept, and counts nothing here. */
	topic: string;
	/** The skin it wins, by id. */
	skin: string;
	/** How many right answers win it, and how many the kid has given. */
	need: number;
	got: number;
	/**
	 * How many right answers of the kind the puzzle record held when the quest last counted it
	 * (`countQuest`), so ones given on a page of a build without quests count here later. The host
	 * sets it as the quest is taken (`beginQuest`).
	 */
	counted: number;
}

/** What the druid offers: a quest not taken yet. */
export interface QuestOffer {
	topic: PuzzleTopic;
	skin: string;
	need: number;
}

/** How many right answers win a skin: a rarer one takes more. */
export const QUEST_ANSWERS: Readonly<Record<Rarity, number>> = {
	common: 6,
	rare: 8,
	epic: 10,
	legendary: 15
};

/** A step of a ladder the kid manages: answered at least this often, and this much of it right. */
const MANAGED_TRIED = 5;
const MANAGED_RIGHT = 0.6;
/** The step a kid with no such answers yet is taken to manage: the starters' own easy attacks. */
const FIRST_LEVEL = 2;
/** A kind asked this often with less than this right is one the kid finds hard, not one they avoid. */
const HARD_TRIED = 10;
const HARD_RIGHT = 0.4;
/** A kind that comes up less often than this in the best attack for it makes a quest of waiting. */
const OFTEN = 0.3;

/** An attack that asks a kind of puzzle, and how easily. */
export interface QuestWay {
	speciesId: string;
	attackId: string;
	/** The easiest level of it that asks the kind. */
	level: AttackLevel;
	/** The difficulty it asks at that level. */
	difficulty: number;
	/** How many of its puzzles there are of the kind, 0 to 1. */
	share: number;
}

/** Whether `quest` is under way: taken, and not done. */
export function questActive(quest: Quest | null): boolean {
	return quest !== null && quest.got < quest.need;
}

/** Every way `speciesId` asks `topic` in a battle on land: each attack at the easiest level that asks it. */
function waysOf(speciesId: string, topic: PuzzleTopic): QuestWay[] {
	if (!canFightIn(speciesId, 'land')) return [];
	const spec = getAnimal(speciesId);
	return spec.attacks.flatMap((attack, i) => {
		for (const level of ATTACK_LEVELS) {
			const difficulty = puzzleDifficulty(spec.tier, i + 1, level);
			const share = topicShare(attack.kinds, difficulty, topic);
			if (share > 0) return [{ speciesId, attackId: attack.id, level, difficulty, share }];
		}
		return [];
	});
}

/**
 * The way to meet `topic` to tell a kid about: of the ways at most one
 * difficulty over the easiest, the easiest that asks it often enough
 * (`OFTEN`), else the one that asks it most often; then the first in the
 * team. Null when none of `species` asks it.
 */
function bestWay(species: readonly string[], topic: PuzzleTopic): QuestWay | null {
	const ways = [...new Set(species)].flatMap((id) => waysOf(id, topic));
	const easiest = Math.min(...ways.map((w) => w.difficulty));
	const near = ways.filter((w) => w.difficulty <= easiest + 1);
	const often = near.filter((w) => w.share >= OFTEN);
	if (often.length > 0) {
		return often.sort((a, b) => a.difficulty - b.difficulty || b.share - a.share)[0]!;
	}
	return near.sort((a, b) => b.share - a.share || a.difficulty - b.difficulty)[0] ?? null;
}

/**
 * Where a kid finds puzzles of `topic`: an attack of an animal in their
 * `party` (`mine`), else of the one in `land` that asks it most easily, for
 * them to catch, else in another land. Null for a topic no animal that
 * fights on land asks.
 */
export function questWay(
	party: readonly AnimalInstance[],
	land: LandId,
	topic: PuzzleTopic
): (QuestWay & { mine: boolean; land: LandId }) | null {
	const mine = bestWay(
		party.map((a) => a.speciesId),
		topic
	);
	if (mine) return { ...mine, mine: true, land };
	for (const id of [land, ...LAND_IDS.filter((l) => l !== land)]) {
		const wild = bestWay(getLand(id).species, topic);
		if (wild) return { ...wild, mine: false, land: id };
	}
	return null;
}

/**
 * The hardest step the kid manages, over every kind (the ladders share one
 * scale of difficulty): answered `MANAGED_TRIED` times or more there, and
 * `MANAGED_RIGHT` of them right.
 */
export function managedLevel(record: PuzzleRecord): number {
	let level = FIRST_LEVEL;
	for (const topic of ALL_PUZZLE_TOPICS) {
		const steps = record[topic]?.byDifficulty ?? {};
		for (const kind of ALL_PUZZLE_KINDS as readonly PuzzleKind[]) {
			(steps[kind] ?? []).forEach(([tried, right], i) => {
				if (tried >= MANAGED_TRIED && right >= MANAGED_RIGHT * tried)
					level = Math.max(level, i + 1);
			});
		}
	}
	return level;
}

/**
 * The kind of puzzle to nudge a kid towards: of the kinds an animal of their
 * team asks on land, at most one step harder than they manage
 * (`managedLevel`), the one they have tried least, right or wrong. A kind
 * tried a lot and mostly missed is hard, not avoided, and is left alone, and
 * the last quest's kind waits a turn. One its best attack asks only now and
 * then (`OFTEN`) is passed over while another fits. Kinds tried as little are
 * drawn from `rng`. When every kind that easy is a hard one, they are all in
 * again; when nothing is that easy, the easiest the team asks. Null when the
 * team asks nothing on land.
 */
export function questTopic(
	party: readonly AnimalInstance[],
	record: PuzzleRecord,
	last: string | null,
	rng: Rng
): PuzzleTopic | null {
	const species = party.map((a) => a.speciesId);
	// Drawn first and in one order, so the draws never hang on what the team asks.
	const met = rng.shuffle(ALL_PUZZLE_TOPICS).flatMap((topic) => {
		const way = bestWay(species, topic);
		const { tried, right } = record[topic] ?? { tried: 0, right: 0 };
		const hard = tried >= HARD_TRIED && right < HARD_RIGHT * tried;
		return way ? [{ topic, tried, hard, difficulty: way.difficulty, share: way.share }] : [];
	});
	if (met.length === 0) return null;
	const level = managedLevel(record);
	const reach = met.filter((m) => m.difficulty <= level + 1);
	const soft = reach.filter((m) => !m.hard);
	const near = soft.length > 0 ? soft : reach;
	const often = near.filter((m) => m.share >= OFTEN);
	const fits = often.length > 0 ? often : near;
	if (fits.length === 0) {
		return met.reduce((a, b) => (b.difficulty < a.difficulty ? b : a)).topic;
	}
	const fresh = fits.filter((m) => m.topic !== last);
	return (fresh.length > 0 ? fresh : fits).reduce((a, b) => (b.tried < a.tried ? b : a)).topic;
}

/** Enough redraws that one of the wanted skins comes up; past them, any is taken. */
const DRAWS = 400;

/**
 * A skin not in `owned`, drawn by the ordinary odds (`drawSkin`), of `rarity`
 * when one is asked for and left. Drawn as if nothing were owned, again and
 * again until one fits, so winning another skin meanwhile never changes which
 * one comes. Null once every skin is won.
 */
function questSkin(rng: Rng, owned: readonly string[], rarity?: Rarity): string | null {
	const have = new Set(owned);
	for (let i = 0; i < DRAWS; i++) {
		const id = drawSkin(rng, []);
		if (id !== null && !have.has(id) && (!rarity || getSkin(id)?.rarity === rarity)) return id;
	}
	return drawSkin(rng, owned);
}

/** The dice of `day`'s quest in the game `luck` stands for: the same all day, so no visit rerolls it. */
function dayRng(luck: number, day: string, salt: number): Rng {
	return new Rng(hashInts(luck, Number(day.replaceAll('-', '')), salt));
}

/** What an offer is made from. */
export interface QuestAsk {
	party: readonly AnimalInstance[];
	record: PuzzleRecord;
	/** The skins the kid owns. */
	skins: readonly string[];
	/** Their quest, or the last one done, or null before the first. */
	quest: Quest | null;
	/** The day on the kid's calendar, or null when the host has not told it. */
	today: string | null;
	/** A number of the game's own that never changes, so two games are not offered the same. */
	luck: number;
}

/**
 * The quest the druid offers now, or null: one is under way, one was taken
 * today, the day is not known, every skin is won, or the team asks no
 * puzzles on land. The skin is the day's own; what wins it goes by how rare
 * it is (`QUEST_ANSWERS`).
 */
export function questOffer(ask: QuestAsk): QuestOffer | null {
	const { quest, today } = ask;
	if (questActive(quest) || !isTallyDay(today) || quest?.day === today) return null;
	const skin = questSkin(dayRng(ask.luck, today, 0), ask.skins);
	const topic = questTopic(ask.party, ask.record, quest?.topic ?? null, dayRng(ask.luck, today, 1));
	if (skin === null || topic === null) return null;
	return { topic, skin, need: QUEST_ANSWERS[getSkin(skin)!.rarity] };
}

/** How many right answers of `topic` the record holds. */
function rightOf(record: PuzzleRecord, topic: string): number {
	return record[topic as PuzzleTopic]?.right ?? 0;
}

/** `quest` as it is taken: only what `record` gains from here on counts. */
export function beginQuest(quest: Quest, record: PuzzleRecord): Quest {
	return { ...quest, counted: rightOf(record, quest.topic) };
}

/**
 * `quest` with the puzzle record as it is now: every right answer of its kind
 * the record gained since the quest last counted it counts, and a wrong one
 * nothing. The very same quest when none was.
 */
export function countQuest(quest: Quest | null, record: PuzzleRecord): Quest | null {
	if (quest === null || !questActive(quest)) return quest;
	const topic = quest.topic as PuzzleTopic;
	// One a later build made waits for that build: this one could not give its skin.
	if (!ALL_PUZZLE_TOPICS.includes(topic) || !isSkinId(quest.skin)) return quest;
	const counted = rightOf(record, topic);
	const more = counted - quest.counted;
	if (more <= 0) return quest;
	return { ...quest, got: Math.min(quest.need, quest.got + more), counted };
}

/**
 * `quest` with a skin still to win: the same quest while its skin is not in
 * `owned`; when the kid won that very skin somewhere else, another one as
 * rare (any, when none is left), with the answers given kept. Null when
 * every skin is won: there is nothing left to win with it.
 */
export function keepPrize(
	quest: Quest | null,
	owned: readonly string[],
	luck: number
): Quest | null {
	if (quest === null || !questActive(quest) || !owned.includes(quest.skin)) return quest;
	const skin = questSkin(dayRng(luck, quest.day, 2), owned, getSkin(quest.skin)?.rarity);
	return skin === null ? null : { ...quest, skin };
}

/** Whether `value` is a quest a save can hold; `isId` says how a topic and a skin are named. */
export function isQuest(value: unknown, isId: (v: unknown) => boolean): value is Quest {
	if (typeof value !== 'object' || value === null) return false;
	const { day, topic, skin, need, got, counted } = value as Record<string, unknown>;
	return (
		isTallyDay(day) &&
		isId(topic) &&
		isId(skin) &&
		Number.isSafeInteger(need) &&
		(need as number) > 0 &&
		Number.isSafeInteger(got) &&
		(got as number) >= 0 &&
		(got as number) <= (need as number) &&
		Number.isSafeInteger(counted) &&
		(counted as number) >= 0
	);
}
