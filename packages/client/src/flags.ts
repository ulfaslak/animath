import {
	ALL_PUZZLE_KINDS,
	ALL_PUZZLE_TOPICS,
	ANIMALS,
	FIRST_WORLD,
	ITEM_IDS,
	MAX_DIFFICULTY,
	MIN_DIFFICULTY,
	PICTURE_KINDS,
	QUEST_ANSWERS,
	RARITIES,
	SKINS,
	SKIN_IDS,
	getSkin,
	isHat,
	isItemId,
	isLandId,
	isSkinId,
	type AnimalInstance,
	type ItemId,
	type LandId,
	type PuzzleKind,
	type Quest
} from '@mathgame/engine';
import type { LocalAuthorityOptions } from './authority/local';

/**
 * The page's URL switches, read once at load. None is a setting a player
 * needs: each exists to look at something (CHEATSHEET § Hidden behaviour).
 */
interface Flags {
	/**
	 * `?zoo`: one of every species stands by the spawn tile, to check the
	 * figures; `?zoo=tired` lays every one of them down to rest, as a tired
	 * animal lies in a battle; `?zoo=hats` puts the library's hats on them in
	 * turn, `?zoo=crown` that hat on every one. A throwaway game. `null` without the switch.
	 */
	zoo: 'standing' | 'tired' | 'hats' | (string & {}) | null;
	/** `?debug`: the player's grid position and facing in the top-right corner. */
	debug: boolean;
	/**
	 * `?steps=20`: the "keep your animals safe" card comes after every this
	 * many steps (5 to 1000) instead of every 1,000, so it can be tried
	 * without a long walk. Not a throwaway switch: the card is only ever for
	 * a saved game. `null` without the switch, or with any other value.
	 */
	nudgeSteps: number | null;
	/**
	 * `?party=bear:10,fox:0,rabbit*30`: start with this party instead of the
	 * one squirrel, in a throwaway game, like `?new`.
	 */
	party: AnimalInstance[] | null;
	/** `?new`: a throwaway game that loads and saves nothing; the saved game is left alone. */
	fresh: boolean;
	/**
	 * `?tokens=40`: start with this many tokens, in a throwaway game, like
	 * `?new`, to look at the doctor's shop. A whole number up to 9999; any
	 * other value ignores the switch.
	 */
	tokens: number | null;
	/**
	 * `?shop`: the doctor's shop sells every item of the catalog, on sale or
	 * not, in a throwaway game, to look at buying before any item is on sale.
	 * `null` without the switch.
	 */
	shop: ItemId[] | null;
	/**
	 * `?items=harness,boat`: start owning these items, in a throwaway game,
	 * to look at what they do. Any id the catalog lacks ignores the switch.
	 */
	items: ItemId[] | null;
	/**
	 * `?lands`: every land open and unlocked, in a throwaway game, to fly to a
	 * land before it is built (#191): L on the druid's list flies to
	 * the next land. Lands not built yet look like Nordland and hold nothing.
	 */
	lands: boolean;
	/**
	 * `?land=arctic`: start in that land instead of Nordland, every land open
	 * and unlocked as with `?lands`, in a throwaway game: with `?party=`, the
	 * party is that land's, for looking at its animals at home (healing them
	 * at its druid, its page of the animal book). `null` without the
	 * switch, or with a land this build lacks.
	 */
	land: LandId | null;
	/**
	 * `?puzzle=clock&d=5`: the puzzle preview instead of the game (`preview/`),
	 * for looking at a kind of puzzle at a difficulty, the Arctic's above all. The kind is any the engine has
	 * (the first picture kind when unknown or left out), `d` 1 to 10 (1 when
	 * left out). The game never starts behind it: nothing is loaded or saved.
	 */
	puzzle: PuzzlePreview | null;
	/**
	 * `?day=2026-12-24`: the kid's calendar says this day instead of
	 * today, in a throwaway game, to look at the druid's Christmas calendar
	 * on any day of the year. `null` without the switch, or with anything
	 * but a date written `YYYY-MM-DD`.
	 */
	day: string | null;
	/**
	 * `?skins`: own every skin, in a throwaway game, to look at them on the
	 * Skins page; `?skins=crown,tuxedo`: own those and wear the first of
	 * each slot, to look at the trainer in them. Ids the library lacks are
	 * left out. `null` without the switch.
	 */
	skins: SkinsFlag | null;
	/**
	 * `?hat=wizard-hat`: every wild animal wears that hat until it is won, in
	 * a throwaway game, to look at one without waiting for the one in twenty.
	 * `null` without the switch, or with anything but a hat of the library.
	 */
	hat: string | null;
	/**
	 * `?quest=div:9:crown`: the druid's quest under way from the start, in a
	 * throwaway game: its kind of puzzle, then how many right answers are given
	 * (0 when left out) and the skin it wins (the wizard hat when left out).
	 * Anything the engine does not know ignores the switch.
	 */
	quest: Quest | null;
	/**
	 * `?prize`: win a skin of each rarity as the game starts, in a throwaway
	 * game, to look at the prize card over the world; `?prize=crown,tuxedo`:
	 * win those. Ids the library lacks are left out. `null` without the switch.
	 */
	prizes: string[] | null;
	/**
	 * `?new`, `?party=`, `?zoo`, `?tokens=`, `?shop`, `?items=`, `?lands`, `?land=`, `?day=`, `?skins`,
	 * `?hat=` or `?prize`: a throwaway game,
	 * `?new`, `?party=`, `?zoo`, `?tokens=`, `?shop`, `?items=`, `?lands`, `?land=`, `?day=`, `?skins`, `?quest=` or `?prize`: a throwaway game,
	 * straight into explore without the title. Nothing is loaded or saved, so
	 * a look at a screen never touches a kid's game.
	 */
	throwaway: boolean;
}

export function readFlags(search: string): Flags {
	const params = new URLSearchParams(search);
	const zoo = params.has('zoo') ? parseZoo(params.get('zoo')) : null;
	const party = parseParty(params.get('party'));
	const fresh = params.has('new');
	const tokens = parseTokens(params.get('tokens'));
	const shop = params.has('shop') ? [...ITEM_IDS] : null;
	const items = parseItems(params.get('items'));
	const land = parseLand(params.get('land'));
	const lands = params.has('lands') || land !== null;
	const day = parseDay(params.get('day'));
	const skins = params.has('skins') ? parseSkins(params.get('skins')) : null;
	const hat = isHat(params.get('hat')) ? params.get('hat') : null;
	const quest = parseQuest(params.get('quest'));
	const prizes = params.has('prize') ? parsePrizes(params.get('prize')) : null;
	return {
		zoo,
		puzzle: params.has('puzzle') ? parsePuzzlePreview(params.get('puzzle'), params.get('d')) : null,
		debug: params.has('debug'),
		nudgeSteps: parseNudgeSteps(params.get('steps')),
		party,
		fresh,
		tokens,
		shop,
		items,
		lands,
		land,
		day,
		skins,
		hat,
		quest,
		prizes,
		throwaway:
			fresh ||
			party !== null ||
			zoo !== null ||
			tokens !== null ||
			shop !== null ||
			items !== null ||
			lands ||
			day !== null ||
			skins !== null ||
			hat !== null ||
			quest !== null ||
			prizes !== null
	};
}

/**
 * What the page's authority starts with, from its switches: the party,
 * tokens, shop and items they ask for. A throwaway game is in World 1, the
 * one start every look at a screen shares, and so is every New game on its
 * page; a page that saves gets a home world picked at random.
 */
export function authorityOptions(flags: Flags): LocalAuthorityOptions {
	return {
		party: flags.party ?? undefined,
		tokens: flags.tokens ?? undefined,
		shop: flags.shop ?? undefined,
		items: flags.items ?? undefined,
		lands: flags.lands || undefined,
		land: flags.land ?? undefined,
		skins: flags.skins?.owned,
		outfit: flags.skins?.outfit,
		wildHat: flags.hat ?? undefined,
		quest: flags.quest ?? undefined,
		prizes: flags.prizes ?? undefined,
		homeWorld: flags.throwaway ? () => FIRST_WORLD : undefined
	};
}

/** `?zoo=`: `tired`, `hats` or a hat's id; anything else is the line-up standing. */
function parseZoo(text: string | null): string {
	return text === 'tired' || text === 'hats' || isHat(text) ? text : 'standing';
}

/** What `?skins` asks for: the skins owned, and what is worn. */
export interface SkinsFlag {
	owned: string[];
	outfit: Record<string, string>;
}

/**
 * `?skins`: every skin owned, none worn; `?skins=crown,tuxedo`: those owned,
 * the first of each slot worn, ids the library lacks left out.
 */
export function parseSkins(text: string | null): SkinsFlag {
	if (text === null || text.trim() === '') return { owned: [...SKIN_IDS], outfit: {} };
	const owned: string[] = [];
	const outfit: Record<string, string> = {};
	for (const id of text.split(',').map((s) => s.trim())) {
		const skin = getSkin(id);
		if (!skin || owned.includes(id)) continue;
		owned.push(id);
		outfit[skin.slot] ??= id;
	}
	return { owned, outfit };
}

/** `?quest=<kind>:<right answers>:<skin>`, or null for a kind or a skin this build lacks. */
export function parseQuest(text: string | null): Quest | null {
	const [topic, given = '0', skin = 'wizard-hat'] = (text ?? '').split(':');
	const prize = getSkin(skin);
	const got = Number(given);
	if (!ALL_PUZZLE_TOPICS.some((k) => k === topic) || !prize || !Number.isInteger(got)) return null;
	const need = QUEST_ANSWERS[prize.rarity];
	if (got < 0 || got >= need) return null;
	return { day: '2026-01-01', topic: topic!, skin, need, got, counted: 0 };
}

/** `?prize`: a skin of each rarity, the commonest first; `?prize=crown,tuxedo`: those, ids the library lacks left out. */
export function parsePrizes(text: string | null): string[] {
	if (text === null || text.trim() === '') {
		return RARITIES.flatMap((rarity) => SKINS.find((s) => s.rarity === rarity)?.id ?? []);
	}
	return [...new Set(text.split(',').map((s) => s.trim()))].filter(isSkinId);
}

/** `?day=`: a real date written `YYYY-MM-DD`, or null for anything else. */
export function parseDay(text: string | null): string | null {
	if (text === null || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
	const [year, month, date] = text.split('-').map(Number) as [number, number, number];
	const at = new Date(Date.UTC(year, month - 1, date));
	return at.getUTCMonth() === month - 1 && at.getUTCDate() === date ? text : null;
}

/** The land `?land=` names, or null for none or one this build lacks. */
export function parseLand(text: string | null): LandId | null {
	return isLandId(text) ? text : null;
}

/** The puzzle preview's kind and difficulty (`?puzzle=`, `?d=`). */
export interface PuzzlePreview {
	kind: PuzzleKind;
	difficulty: number;
}

export function parsePuzzlePreview(kind: string | null, d: string | null): PuzzlePreview {
	const known = ALL_PUZZLE_KINDS.find((k) => k === kind) ?? PICTURE_KINDS[0]!;
	const n = Number(d);
	return {
		kind: known,
		difficulty: Number.isInteger(n) ? Math.min(MAX_DIFFICULTY, Math.max(MIN_DIFFICULTY, n)) : 1
	};
}

/** `?items=`: comma-separated item ids, each once; null for none, or for an id the catalog lacks. */
export function parseItems(text: string | null): ItemId[] | null {
	if (text === null) return null;
	const ids = [...new Set(text.split(',').filter((e) => e !== ''))];
	return ids.length > 0 && ids.every(isItemId) ? ids : null;
}

/** The most animals `?party=` seeds: enough to look at any team a kid could catch. */
export const MAX_SEEDED_PARTY = 1000;

/** One `?party=` entry: a species id, an optional HP after `:`, an optional count after `*`. */
const PARTY_ENTRY = /^([^:*]+)(?::(-?\d+))?(?:\*(\d+))?$/;

/** `?steps=`: whole steps from 5 to 1000, or null for anything else. */
export function parseNudgeSteps(text: string | null): number | null {
	if (text === null || !/^\d{1,4}$/.test(text)) return null;
	const steps = Number(text);
	return steps >= 5 && steps <= 1000 ? steps : null;
}

/** `?tokens=`: a whole number of tokens from 0 to 9999, or null for anything else. */
export function parseTokens(text: string | null): number | null {
	if (text === null || !/^\d{1,4}$/.test(text)) return null;
	return Number(text);
}

/**
 * `species[:hp][*count]`, comma-separated (`bear:10,fox:0,rabbit*30`): the
 * species, its HP, and how many of it (`rabbit:0*5` is five tired rabbits).
 * HP defaults to full and is clamped to `0..maxHp`; the count defaults to
 * one. Anything else — an unknown species, an HP or a count that is not a
 * whole number, a count of 0, more than `MAX_SEEDED_PARTY` animals in all —
 * ignores the whole switch (`null`), so a typo starts an ordinary game. The
 * authority puts the party in species bundles (`bundled`), so
 * `rabbit,fox,rabbit` starts with the two rabbits together.
 */
export function parseParty(text: string | null): AnimalInstance[] | null {
	if (text === null) return null;
	const entries = text.split(',').filter((e) => e !== '');
	if (entries.length === 0) return null;
	const party: AnimalInstance[] = [];
	for (const entry of entries) {
		// Digits only (a minus allowed in the HP): `Number` would also take ' ', '1e1', '0x5' and '+3'.
		const match = PARTY_ENTRY.exec(entry);
		const spec = match && ANIMALS.find((a) => a.id === match[1]);
		if (!match || !spec) return null;
		const [, , hpText, countText] = match;
		const count = countText === undefined ? 1 : Number(countText);
		if (count < 1 || party.length + count > MAX_SEEDED_PARTY) return null;
		const hp = hpText === undefined ? spec.maxHp : Number(hpText);
		for (let k = 0; k < count; k++) {
			party.push({
				id: `party-${party.length + 1}`,
				speciesId: spec.id,
				hp: Math.max(0, Math.min(spec.maxHp, hp))
			});
		}
	}
	return party;
}

export const flags: Flags = readFlags(typeof location === 'undefined' ? '' : location.search);
