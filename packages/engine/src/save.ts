import type { AnimalInstance, Realm } from './animals/types.js';
import { ATTACK_LEVELS, REALMS } from './animals/types.js';
import { bookOf, recordParty, seeSpecies, type AnimalBook } from './animals/book.js';
import { EMPTY_TALLY, isTallyDay, type Tally } from './badges/tally.js';
import { isChristmasSkinDate } from './doctor/calendar.js';
import { isQuest, type Quest } from './doctor/quest.js';
import { ANIMALS, canFightIn, getAnimal } from './animals/catalog.js';
import type { BattleState } from './battle/types.js';
import { gearOf } from './items/catalog.js';
import { FIRST_LAND, LAND_IDS, isLandId, landSeed, type LandId } from './lands/ids.js';
import type { LandStay } from './lands/fly.js';
import { getLand, unlockLands } from './lands/lands.js';
import { checkName } from './names.js';
import { bundled, joinParty } from './party/bundles.js';
import { normalizeNickname } from './party/names.js';
import { SKIN_IDS } from './skins/catalog.js';
import { isHat } from './skins/wild-hat.js';
import type { Starter } from './party/starters.js';
import {
	byDifficultyOwner,
	readRecord,
	readTopicBonus,
	recordError,
	savedByDifficulty,
	type PuzzleRecord,
	type SavedByDifficulty,
	type TopicRecord
} from './puzzles/record.js';
import { MAX_PROMPT_LENGTH } from './puzzles/face.js';
import { ALL_PUZZLE_KINDS, MAX_DIFFICULTY, MIN_DIFFICULTY } from './puzzles/types.js';
import { fitChests, isChestsText } from './chests/marks.js';
import {
	MAX_SHARED_LISTED,
	sharedAt,
	underfoot,
	type PlaceEdits,
	type Stand
} from './world/shared.js';
import { MAX_CHARTS, isChartText, type ChartStay } from './world/chart.js';
import { WorldEdits, editedTileAt, isEditsText } from './world/edits.js';
import { spawnPoint } from './world/spawn.js';
import type { Direction, GridPos } from './world/types.js';
import { isPassable, step, tileRealm } from './world/types.js';
import {
	FIRST_WORLD,
	LAST_WORLD,
	WORLD_ONE_SEED,
	fitStays,
	isWorldNumber,
	keepWorlds,
	type WorldStay
} from './world/worlds.js';

/**
 * The save: one document per game. The client writes it to the browser's
 * storage (the primary copy) and, for an account, to the server, and both sides
 * check it with this module, so there is one definition of what a save is.
 * Error strings here are for developers and API clients, never for players.
 */

/** The newest save format this build reads and writes. */
export const SAVE_VERSION = 9;

/** The longest animal id, or lineage id, a save may hold. */
export const MAX_SAVE_ID_LENGTH = 64;
/**
 * The longest nickname a save accepts, in UTF-16 units. Renames are cut much
 * shorter (`MAX_NICKNAME_LENGTH`, in code points, `party/names.ts`); this is
 * the storage limit, with room for a name of 4-byte letters twice over.
 */
export const MAX_SAVED_NICKNAME_LENGTH = 40;
/**
 * The longest player name a save accepts, in UTF-16 units: a name is at most
 * `MAX_NAME_LENGTH` code points (`names.ts`), so this holds one of 4-byte
 * letters with room to spare. Whether it is a name is `checkName`'s to say,
 * on load: a stored name it refuses is no name, and the player is asked again.
 */
export const MAX_SAVED_NAME_LENGTH = 40;

/**
 * How deep a save may nest: the document is 1 deep, an object or a list in
 * it 2, and so on, counted as this build reads it (a v1 document after its
 * upgrade, which moves some fields a level down, under `V1_KEPT`). A game's
 * save is 6 deep at most (the position of a world left behind in a land
 * left behind; 4 before lands: `save.test.ts` pins it). A document nested deeper is
 * invalid: a body within the server's limit can nest hundreds of thousands
 * deep, and the walks that go down one level at a time (the check here, V8's
 * `JSON.stringify` for some shapes, Postgres' jsonb) run out of stack
 * thousands deep, and would throw where the document is to be refused. The
 * limit is part of the format: a build reads a document deeper than its own
 * limit as broken, never as a newer build's, so a build that saves deeper,
 * or raises the limit, bumps `SAVE_VERSION` too.
 */
export const MAX_SAVE_DEPTH = 64;

/**
 * The starter of a game nobody chose one for: a throwaway game (`?new`), and
 * a saved party that came back empty. A player picks theirs from `STARTERS`
 * ([[PRODUCT]] §4 "Starting out").
 */
export const STARTER_SPECIES = 'squirrel';

/** What a save remembers about the game: everything an authority needs to carry on from it. */
export interface SavedGame {
	/** The player's name (`checkName`'s), or null until they have chosen one. */
	name: string | null;
	/** The world the game began in, a world number: a new game's is picked for it; a game from before numbered worlds began in World 1. */
	home: number;
	/** The world the player is in, a world number: with `land`, the world is a pure function of `landSeed(land, world)`. */
	world: number;
	/**
	 * The land the player is in ([[PRODUCT]] §4 "Lands"): `pos`, `facing`,
	 * `edits` and `worlds`, and the party, tokens, items and a battle, are
	 * that land's.
	 */
	land: LandId;
	/** Where the player stands in `world`, in world tile coordinates. */
	pos: GridPos;
	/** Which way the player faces. */
	facing: Direction;
	/**
	 * Completed steps, in every world together. Keys every encounter roll and
	 * battle seed with the world's seed, so a reload carries on the sequence,
	 * and no world ever meets a step's animals twice.
	 */
	steps: number;
	/** Doctor visits opened, in every world together. With `steps`, keys each visit's puzzles, so a reload carries those on too. */
	visits: number;
	/**
	 * The party, in slot order and in species bundles (`party/bundles.ts`), as
	 * many animals as the player caught. During a battle, HP as it stands in the battle.
	 */
	party: AnimalInstance[];
	/** The tokens the doctor has given, less what the shop took. A whole number. */
	tokens: number;
	/** The ids of the items the player owns, each once, in the order bought (`hasItem`). */
	items: string[];
	/**
	 * Puzzles the player has solved, in every world together: every right
	 * answer adds one (`countSolved`), and nothing takes one away. A whole number.
	 */
	solved: number;
	/**
	 * The puzzle record (`puzzles/record.ts`): every puzzle judged, right or
	 * wrong, under its topic, in every world and land together, and by kind
	 * and difficulty under this build's ladders. A topic a newer build has is
	 * kept as it is.
	 */
	puzzles: PuzzleRecord;
	/**
	 * The animal book's species seen (`animals/book.ts`), each once, in the
	 * order first seen, every caught one among them. The player's, in every
	 * world: it only grows.
	 */
	seen: string[];
	/**
	 * The animal book's species caught, each once, in the order first caught:
	 * every species in the party, and every one caught and helped home since.
	 */
	caught: string[];
	/**
	 * The animal book's species set free at the druid's, each once, in
	 * the order first set free, every one seen too. It only grows.
	 */
	freed: string[];
	/**
	 * The animal book's species the druid told about, each once, in the
	 * order last told (`recordTold`): the last is the one the grass favours
	 * most while it is not caught (`soughtOf`). It only grows.
	 */
	told: string[];
	/**
	 * The battle in progress, or null: always in `world`, since nobody leaves
	 * a world mid-battle. Its seed is not saved: the authority derives it from `steps`.
	 */
	battle: BattleState | null;
	/**
	 * The tiles the player has cleared with a tool in `world`: `WorldEdits`'
	 * text form (`encode`), canonical, so two games with the same edits hold
	 * the same text. Empty in a new game.
	 */
	edits: string[];
	/**
	 * The worlds the player has been to and left, the one left most recently
	 * first, never `world`: where they stood and what they cleared in each
	 * (`world/worlds.ts`). At most `MAX_WORLDS_KEPT`, the home world always
	 * among them once left; their cleared tiles share `EDITS_BUDGET` with
	 * `edits` (`fitWorlds`).
	 */
	worlds: WorldStay[];
	/**
	 * The lands the player has been to and left, the one left most recently
	 * first, never `land`: each one's party, money, items and worlds as they
	 * left them (`lands/fly.ts`). Their worlds' cleared tiles share
	 * `EDITS_BUDGET` with the rest (`fitStays`).
	 */
	lands: LandStay[];
	/**
	 * The lands the player has unlocked, the first land always among them
	 * (`unlockLands`): an unlocked land stays so. An id this build lacks is
	 * kept as it is.
	 */
	unlocked: string[];
	/**
	 * The badges earned (`earnBadges`), by id, in the order earned. Only
	 * grows: a badge is never taken back. An id this build lacks is kept as it is.
	 */
	badges: string[];
	/** What the game counts for the badges alone (`badges/tally.ts`). Only grows. */
	tally: Tally;
	/**
	 * The doors of the druid's Christmas calendar and of the holidays opened, as their dates
	 * (`doorDate`, `YYYY-MM-DD`), every year's, each once, in the order
	 * opened. Only grows.
	 */
	doors: string[];
	/**
	 * The skins the kid owns (`skins/catalog.ts`), by id, each once, in the
	 * order won. Only grows. An id this build lacks is kept as it is.
	 */
	skins: string[];
	/**
	 * What the trainer wears, a skin id by slot (`Outfit`). A slot or a skin
	 * this build lacks is kept as it is and draws nothing (`readOutfit`).
	 */
	outfit: Record<string, string>;
	/** The druid's quest (`doctor/quest.ts`), under way or the last one done, or null before the first. */
	quest: Quest | null;
	/**
	 * The map's charts (`world/chart.ts`): what the player has seen of each
	 * world with that land's map, one chart per land and world, the world
	 * the player is in (`land`, `world`) among them, then the one left most
	 * recently first. Within `MAX_CHARTS` and `CHARTS_BUDGET`.
	 */
	charts: ChartStay[];
	/** The treasure chests the kid touched (`chests/marks.ts`), as text, the latest last. */
	chests: string[];
	/**
	 * What others cleared in the worlds the player was in lately, `world`
	 * first (`world/shared.ts`, `fitShared`): a copy of what the server said.
	 */
	shared: PlaceEdits[];
}

/**
 * Version 1 of the save document, from before numbered worlds: every game
 * was played in the one world of `seed`. Read through `SAVE_UPGRADES[1]`,
 * which puts it in World 1.
 */
export interface SaveV1 {
	version: 1;
	seed: number;
	pos: GridPos;
	party: AnimalInstance[];
	facing?: Direction;
	steps?: number;
	visits?: number;
	lineage?: string;
	seq?: number;
	tokens?: number;
	items?: string[];
	battle?: unknown;
	edits?: string[];
}

/** A world the player left, as a save holds it: `edits` only once something was cleared there. */
export interface SavedWorldStay {
	world: number;
	pos: GridPos;
	facing: Direction;
	edits?: string[];
}

/**
 * A land the player left, as a save holds it (`LandStay`): its party, money
 * and items, and its worlds, `tokens` and `items` only once there are some,
 * `worlds` once there is one.
 */
export interface SavedLandStay {
	land: string;
	party: AnimalInstance[];
	tokens?: number;
	items?: string[];
	worlds?: SavedWorldStay[];
}

/**
 * Version 9 of the save document, since a battle can hold the hat its wild
 * animal wears (`BattleState.hat`): the version this build writes. Version 8,
 * since skins (`skins`, and `outfit`, what the trainer wears), was the same
 * document without it, read through `SAVE_UPGRADES[8]`. Version 7, since the
 * badges (`badges`, and `tally`, what only they count), was the same document
 * without them, read through `SAVE_UPGRADES[7]`. Version 6, since a
 * battle can be saved in the middle of its escape puzzle (`escaping`), was the
 * same document without them, read through `SAVE_UPGRADES[6]`. Version 5,
 * since the puzzle record (`puzzles`), was version 6, read through
 * `SAVE_UPGRADES[5]`. Version 4, since lands (#191), was version 5 without the
 * record, read through `SAVE_UPGRADES[4]`. `land` is the land
 * the player is in, whose are the position, the
 * facing, the cleared tiles, the worlds left behind, the party, the tokens,
 * the items and a battle; `lands` are the lands left behind, and `unlocked`
 * the lands unlocked. Version 3 (since the animal book keeps the kinds set
 * free, `freed`) was the same document without them, every game in
 * Nordland, read through `SAVE_UPGRADES[3]`; version 2, since numbered
 * worlds and names, was version 3 without `freed`.
 *
 * `version`, `home`, `world`, `pos` and `party` are required; the others are
 * checked when present, and every write must carry `facing`, `steps`,
 * `visits`, `lineage` and `seq` (`validateSaveWrite`). Any field this type
 * does not name, at the top level or on an animal, is kept as sent, so a
 * newer client can add data without a server change. Bump `version` only
 * when an old document becomes unreadable, and add the upgrade that reads it
 * (`SAVE_UPGRADES`).
 */
export interface SaveV9 {
	version: 9;
	/** The world the game began in. */
	home: number;
	/** The world the player is in; `pos`, `facing` and `edits` are that world's. */
	world: number;
	/**
	 * The land the player is in, by id. Written in every save; a document
	 * without it is in the first land, Nordland. A land this build does not
	 * have makes the save a newer build's.
	 */
	land?: string;
	pos: GridPos;
	party: AnimalInstance[];
	/** The player's name, once chosen. A stored name `checkName` refuses loads as no name. */
	name?: string;
	facing?: Direction;
	steps?: number;
	visits?: number;
	/**
	 * The game this document belongs to: a random id minted when the game
	 * started, the same in every save of it. Two lineages are two different
	 * games, never an older and a newer copy of one.
	 */
	lineage?: string;
	/** This document's number within its game: every save is numbered one above the last. */
	seq?: number;
	/** The player's tokens. Optional in a write too: a save without them has none. */
	tokens?: number;
	/**
	 * The ids of the items the player owns. An id this build doesn't know is
	 * kept as it is and does nothing, so a save never becomes unreadable, or
	 * a newer build's, over an item.
	 */
	items?: string[];
	/**
	 * The puzzles the player has solved. Optional in a write too: a save
	 * without it, from before the count, has solved none yet.
	 */
	solved?: number;
	/**
	 * The puzzle record, by topic (`recordError` says what it may hold).
	 * Written only once a puzzle has been judged: a save without it has
	 * judged none yet (a version 4 save has none from its upgrade). A topic
	 * this build does not have is kept as it is. Every topic holds `tried`,
	 * `right` and `recent` alone, as in every build since the record, so an
	 * older build reads it as it is.
	 */
	puzzles?: Record<string, TopicRecord>;
	/**
	 * The record's counts by difficulty, a field of its own so an older build
	 * carrying on with the save keeps it as it was, as any field it does not
	 * know. Written only once an answer has been counted at its difficulty.
	 * Never makes a save unreadable: counts that are not this build's start
	 * over, or are kept as they are when a newer build's (`byDifficultyOwner`).
	 */
	byDifficulty?: SavedByDifficulty;
	/**
	 * The animal book: the species seen and caught, by id, each list in the
	 * order first met. Optional in a write too: a save without them, from
	 * before the book (or played on by a build from then, which keeps them as
	 * they were), gets them back from what it proves itself (`restoreGame`).
	 * A species this build does not have in either makes the save a newer
	 * build's, as one in the party does.
	 */
	seen?: string[];
	caught?: string[];
	/**
	 * The animal book's species set free at the druid's, by id, in the
	 * order first set free. Optional in a write too: a save without it has set
	 * none free (a version 2 save gets it from its upgrade). A species this
	 * build does not have makes the save a newer build's, as in `seen`.
	 */
	freed?: string[];
	/**
	 * The animal book's species the druid told about, by id, in the order
	 * last told. Written only once he has told about one: a save without it
	 * has been told about none. No version for it: a build from before it
	 * tells about none, so carrying on with it unread loses nothing (it keeps
	 * it as an extra). A species this build does not have makes the save a
	 * newer build's, as in `seen`.
	 */
	told?: string[];
	/** The battle in progress when it was saved. Checked on load (`readBattle`), dropped if unusable. */
	battle?: unknown;
	/**
	 * The tiles the player has cleared with a tool in `world`: `WorldEdits`'
	 * text form. Written only once something is cleared: a save without it has
	 * cleared nothing there.
	 */
	edits?: string[];
	/** The worlds the player has been to and left, the one left most recently first. Written only once there is one. */
	worlds?: SavedWorldStay[];
	/**
	 * The lands the player has been to and left, the one left most recently
	 * first, each once and never `land`. Written only once there is one. A
	 * land, or a species in its party, this build does not have makes the
	 * save a newer build's.
	 */
	lands?: SavedLandStay[];
	/**
	 * The lands unlocked, by id. Written only once a land past the first is
	 * among them; a save without it has unlocked what its kinds caught
	 * unlock (`unlockLands`). An id this build does not have is kept as it is.
	 */
	unlocked?: string[];
	/**
	 * The badges earned, by id (`badges/catalog.ts`), in the order earned.
	 * Written only once there is one: a save without it has earned none, and
	 * gets every badge its game already holds when it is next played, quietly
	 * (`LocalAuthority`). No version for it: an older build earns no badges,
	 * so carrying on with it unread leaves nothing out. An id this build does
	 * not have is kept as it is and does nothing.
	 */
	badges?: string[];
	/**
	 * The tally (`badges/tally.ts`): leash throws that caught, wild battles
	 * won, friendly matches played, tiles cleared and days played, counted for
	 * the badges alone. Written only once something is counted; a save
	 * without it, or without one of its numbers, has counted none. No version
	 * for it, as `byDifficulty`: an older build carrying on leaves what it
	 * played uncounted, so the numbers stay true, only short. A number a newer
	 * build adds goes in a field of its own: this build keeps only its own.
	 */
	tally?: SavedTally;
	/**
	 * The doors of the druid's Christmas calendar opened, and since the
	 * holidays theirs too (`doctor/calendar.ts`), as their dates, `YYYY-MM-DD`:
	 * no two festivals share a day, so a date says whose door it is. Written only once one is open: a save
	 * without it has opened none. No version for it: an older build has no
	 * calendar, so carrying on with it unread loses nothing (it keeps it as
	 * an extra). Any day `YYYY-MM-DD` is kept as it is, so a newer build's
	 * calendar with more doors reads; this build opens only its own.
	 */
	doors?: string[];
	/**
	 * The skins the kid owns, by id, in the order won. Written only once one
	 * is won: a save without it owns none. An id shaped as every catalog id is
	 * and this build lacks is kept as it is and does nothing, as an item is.
	 */
	skins?: string[];
	/**
	 * What the trainer wears: a skin id by slot (`hat`, `face`, `shirt`,
	 * `back`). Written only while something is worn. A slot or a skin this
	 * build lacks is kept as it is and draws nothing.
	 */
	outfit?: Record<string, string>;
	/**
	 * The druid's quest, under way or the last one done. Written only once one
	 * is taken. No version for it: an older build has no quests, so carrying
	 * on with it unread loses nothing (it keeps it as an extra, and the right
	 * answers and the skins won there, which it does write down, are read here
	 * later: `Quest.counted`, `keepPrize`). A topic or a skin this build lacks
	 * is kept as it is.
	 */
	quest?: Quest;
	/**
	 * The map's charts, one per land and world (`ChartStay`): the cells of
	 * each world the player has seen with that land's map. Written only once
	 * something is charted. No version for it: an older build has no map, so
	 * carrying on with it unread loses nothing (it keeps it as an extra). A
	 * land this build lacks is kept as it is.
	 */
	charts?: ChartStay[];
	/**
	 * The treasure chests the kid touched, one entry a chest
	 * (`chests/marks.ts`), the latest last. Written only once there is one. No
	 * version for it: a build from before chests keeps it untouched among the
	 * fields it does not know (`saveExtras`).
	 */
	chests?: string[];
	/**
	 * What others cleared, one entry per land and world (`PlaceEdits`), so a
	 * page with no server yet stands the player where they were. Written only
	 * while there is any. No version for it: it is the server's to say again,
	 * and an older build carrying on without it loses nothing.
	 */
	shared?: PlaceEdits[];
}

/** The tally as a save holds it: a number left out is 0, and `lastDay` is absent before the first day counted. */
export interface SavedTally {
	catches?: number;
	wins?: number;
	matches?: number;
	cleared?: number;
	days?: number;
	lastDay?: string;
	/** A count a newer build keeps here: written back as it was (`Tally.more`). */
	[more: string]: unknown;
}

/** A document ready to be written: every field a write must carry is present. */
export type SaveWrite = SaveV9 &
	Required<Pick<SaveV9, 'facing' | 'steps' | 'visits' | 'lineage' | 'seq'>>;

/** The fields `SaveV9` names. Everything else in a document is an extra and is kept as sent. */
const SAVE_KEYS: ReadonlySet<string> = new Set([
	'version',
	'name',
	'home',
	'world',
	'pos',
	'party',
	'facing',
	'steps',
	'visits',
	'lineage',
	'seq',
	'tokens',
	'items',
	'solved',
	'puzzles',
	'byDifficulty',
	'seen',
	'caught',
	'freed',
	'told',
	'battle',
	'edits',
	'worlds',
	'land',
	'lands',
	'unlocked',
	'badges',
	'tally',
	'doors',
	'skins',
	'outfit',
	'quest',
	'charts',
	'chests',
	'shared'
]);

/**
 * Fields that say where the player is in the world they are in, or which
 * write a document is — not what they have. Travelling to another world is
 * progress, not whereabouts: `world`, `home` and `worlds` are compared.
 */
const WHEREABOUTS: ReadonlySet<string> = new Set([
	'pos',
	'facing',
	'steps',
	'visits',
	'lineage',
	'seq'
]);

/**
 * Fields two pages of one game take together rather than compare
 * (`sameProgress`): the badges earned, which only grow, so the page carrying
 * on adds the other page's to its own (`LocalAuthority.catchUp`). A walk earns
 * badges (steps, a first take-off, a ride), and a game picked up is given its
 * badges before it writes, so comparing them would put a page behind another
 * that only walked. The map's charts, which only grow too, and with every
 * walk: the page carrying on joins the other page's to its own. And what
 * others cleared (`shared`), which is no progress of this game's.
 */
const TAKEN_TOGETHER: ReadonlySet<string> = new Set(['badges', 'charts', 'shared']);

/** The animal book's lists of species ids. */
const BOOK_KEYS = ['seen', 'caught', 'freed', 'told'] as const;

const DIRECTIONS: ReadonlySet<string> = new Set(['up', 'down', 'left', 'right']);
const SPECIES_IDS: ReadonlySet<string> = new Set(ANIMALS.map((a) => a.id));
const SKINS_KNOWN: ReadonlySet<string> = new Set(SKIN_IDS);
const REALMS_KNOWN: ReadonlySet<string> = new Set(REALMS);
const PUZZLE_KINDS: ReadonlySet<string> = new Set(ALL_PUZZLE_KINDS);
const LANDS_KNOWN: ReadonlySet<string> = new Set(LAND_IDS);

export type SaveCheck<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Why a document is not one this build can use: `newer` when a later build
 * wrote it (a later `version`, or content this build cannot carry on with:
 * a species, or a battle's realm or puzzle kind), `invalid` when it makes no
 * sense to any build.
 */
export type SaveProblem = 'newer' | 'invalid';

/**
 * A stored document, read: `newer` when a later build wrote it, `invalid`
 * when this build cannot make sense of it. Either way the caller leaves the
 * document alone, and a newer one is never written over or set aside — see
 * [[INVARIANTS]] § Saves.
 */
export type SaveRead =
	{ ok: true; save: SaveV9 } | { ok: false; reason: SaveProblem; error: string };

/** A document someone wants to write, checked (`validateSaveWrite`). */
export type SaveWriteCheck =
	{ ok: true; value: SaveWrite } | { ok: false; reason: SaveProblem; error: string };

type Doc = Record<string, unknown>;

/**
 * Where the v1 → v2 upgrade keeps what a v2 document has no place for, as it
 * was: a v1 extra under a key v2 has taken (`name`, `home`, `world`,
 * `worlds`, `solved`, `seen`, `caught`, or this key itself), and a seed other
 * than World 1's (no game this client wrote had one). An extra from then on,
 * kept as sent.
 */
export const V1_KEPT = 'v1';

/**
 * The keys a v1 document could hold only as extras and a v2 document names:
 * every key a v2 document has that `SaveV1` has not, the ones v2 grew later too
 * (`solved`, the book's `seen` and `caught`), so a v1 extra never becomes one
 * of them.
 */
const NAMED_SINCE_V2 = ['name', 'home', 'world', 'worlds', 'solved', 'seen', 'caught'] as const;

/**
 * Where the v2 → v3 upgrade keeps what a v3 document names and a v2 document
 * held only as an extra (`freed`, or this key itself), as it was. No build
 * wrote either; kept so the upgrade loses nothing.
 */
export const V2_KEPT = 'v2';

/** The keys a v3 document names that a v2 document could hold only as extras. */
const NAMED_SINCE_V3 = ['freed'] as const;

/**
 * Where the v3 → v4 upgrade keeps what a v4 document names and a v3 document
 * held only as an extra (`land`, `lands`, `unlocked`, or this key itself), as
 * it was. No build wrote any; kept so the upgrade loses nothing.
 */
export const V3_KEPT = 'v3';

/** The keys a v4 document names that a v3 document could hold only as extras. */
const NAMED_SINCE_V4 = ['land', 'lands', 'unlocked'] as const;

/**
 * Where the v4 → v5 upgrade keeps what a v5 document names and a v4 document
 * held only as an extra (`puzzles`, or this key itself), as it was. No build
 * wrote either; kept so the upgrade loses nothing.
 */
export const V4_KEPT = 'v4';

/** The keys a v5 document names that a v4 document could hold only as extras. */
const NAMED_SINCE_V5 = ['puzzles'] as const;

/**
 * Where the v6 → v7 upgrade keeps what a v7 document names and a v6 document
 * held only as an extra (`badges`, `tally`, or this key itself), as it was.
 * No build wrote any; kept so the upgrade loses nothing.
 */
export const V6_KEPT = 'v6';

/** The keys a v7 document names that a v6 document could hold only as extras. */
const NAMED_SINCE_V7 = ['badges', 'tally'] as const;

/**
 * Where the v7 → v8 upgrade keeps what a v8 document names and a v7 document
 * held only as an extra (`skins`, `outfit`, or this key itself), as it was
 * (no build wrote any), and the v7 document's `doors` as they were when the
 * upgrade closed a skin door it held: kept so the upgrade loses nothing.
 */
export const V7_KEPT = 'v7';

/** The keys a v8 document names that a v7 document could hold only as extras. */
const NAMED_SINCE_V8 = ['skins', 'outfit'] as const;

/**
 * Upgrades, indexed by the version they read: `SAVE_UPGRADES[1]` turns a v1
 * document into a v2 one. Version N + 1 ships with `SAVE_UPGRADES[N]`, and
 * `readSave` chains them, so a save from any earlier version still loads.
 *
 * v1 → v2: every v1 game was played in the world of its seed, which for
 * every game the client wrote is World 1's, so the game is in World 1, and
 * World 1 is its home. Everything else stays exactly as it was: the
 * position, facing and cleared tiles become World 1's, and the party,
 * tokens, items, counts, battle, lineage, `seq` and extras are untouched. A
 * v1 document without a whole-number seed was unreadable and stays so: it
 * gets no world.
 *
 * v2 → v3: the animal book keeps the kinds set free (`freed`). A v2 save
 * counts every kind in its book that is not in its party as set free
 * (`freedBefore`, the human's rule), and keeps everything else exactly as it
 * was; a v2 extra under a key v3 has taken goes under `V2_KEPT`. A bump, not
 * an optional field: an older build would carry on with the save unread and
 * set animals free without writing them down ([[DECISIONS]] § Saves).
 *
 * v3 → v4: lands (#191). Every v3 game was played in Nordland, the only land
 * there was, so the game is in Nordland (`land`), and everything else stays
 * exactly as it was: the position, facing, cleared tiles and worlds left
 * behind are Nordland's, and so are the party, tokens, items and battle. It
 * has left no land and unlocked what its kinds caught unlock, which
 * `restoreGame` reads from `caught`. A v3 extra under a key v4 has taken goes
 * under `V3_KEPT`. A bump, not an optional field: an older build would play a
 * game in The Arctic as a game in Nordland, its Arctic party on Nordland's
 * ground ([[DECISIONS]] § Saves).
 *
 * v4 → v5: the puzzle record (`puzzles`). A v4 save has judged no puzzle
 * by topic yet, so it has no record, and everything else stays exactly as
 * it was; a v4 extra under a key v5 has taken goes under `V4_KEPT`. A bump,
 * not an optional field: an older build would carry on judging puzzles
 * without writing them down ([[DECISIONS]] § Saves).
 *
 * v5 → v6: a battle can be saved in the middle of its escape puzzle, a phase
 * (`escaping`) a v5 build does not know. The document is the same, so the
 * upgrade changes nothing but the number. A bump all the same: a v5 build
 * would drop such a battle as if the kid had run away and write over it; now
 * it calls the save `newer` and leaves it be ([[DEFERRED]]'s trigger for a new
 * battle phase).
 *
 * v6 → v7: the badges (`badges`) and what only they count (`tally`). A v6
 * save has earned none and counted nothing yet: the first load gives it the
 * badges its game holds (`earnBadges`), and everything else stays exactly as
 * it was; a v6 extra under a key v7 has taken goes under `V6_KEPT`. A bump,
 * not an optional field: an older build would carry on catching, winning and
 * clearing without counting it, and earn firsts without writing them down
 * ([[DECISIONS]] § Saves).
 *
 * v7 → v8: skins (`skins`) and what the trainer wears (`outfit`). A v7 save
 * has won none and wears none, and everything else stays exactly as it was
 * but one thing; a v7 extra under a key v8 has taken goes under `V7_KEPT`. A
 * bump, not an optional field: an older build would carry on opening the
 * calendar's skin doors (`isChristmasSkinDate`) without giving their skins
 * ([[DECISIONS]] § Saves). The bump stops that only once the older page meets
 * a v8 save, and a page left open since before the update may open one
 * first: so the skin doors a v7 save opened, which gave no skin, are closed
 * again, to open once more and give one. The doors as the v7 save had them
 * go under `V7_KEPT` too, so the upgrade can still be turned back exactly.
 *
 * v8 → v9: a battle can be saved with the hat its wild animal wears
 * (`BattleState.hat`). The document is the same, so the upgrade changes
 * nothing but the number. A bump all the same: a v8 build would read the
 * battle without the hat, and a kid who caught the animal there would not
 * win it ([[DECISIONS]] § Saves).
 */
export const SAVE_UPGRADES: Readonly<Record<number, (doc: Doc) => Doc>> = {
	1: (doc) => {
		const { seed, ...rest } = doc;
		const out: Doc = { ...rest, version: 2 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V2, V1_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		if (seed !== undefined && seed !== WORLD_ONE_SEED) kept.seed = seed;
		if (Object.keys(kept).length > 0) out[V1_KEPT] = kept;
		if (Number.isSafeInteger(seed)) {
			out.world = FIRST_WORLD;
			out.home = FIRST_WORLD;
		}
		return out;
	},
	2: (doc) => {
		const out: Doc = { ...doc, version: 3 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V3, V2_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		if (Object.keys(kept).length > 0) out[V2_KEPT] = kept;
		const freed = freedBefore(doc);
		if (freed) out.freed = freed;
		return out;
	},
	3: (doc) => {
		const out: Doc = { ...doc, version: 4 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V4, V3_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		if (Object.keys(kept).length > 0) out[V3_KEPT] = kept;
		out.land = FIRST_LAND;
		return out;
	},
	4: (doc) => {
		const out: Doc = { ...doc, version: 5 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V5, V4_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		if (Object.keys(kept).length > 0) out[V4_KEPT] = kept;
		return out;
	},
	5: (doc) => ({ ...doc, version: 6 }),
	6: (doc) => {
		const out: Doc = { ...doc, version: 7 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V7, V6_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		if (Object.keys(kept).length > 0) out[V6_KEPT] = kept;
		return out;
	},
	7: (doc) => {
		const out: Doc = { ...doc, version: 8 };
		const kept: Doc = {};
		for (const key of [...NAMED_SINCE_V8, V7_KEPT]) {
			if (!Object.prototype.hasOwnProperty.call(out, key)) continue;
			kept[key] = out[key];
			delete out[key];
		}
		const doors = out.doors;
		if (Array.isArray(doors)) {
			const open = doors.filter((date) => !isChristmasSkinDate(date));
			if (open.length < doors.length) {
				kept.doors = doors;
				out.doors = open;
			}
		}
		if (Object.keys(kept).length > 0) out[V7_KEPT] = kept;
		return out;
	},
	8: (doc) => ({ ...doc, version: 9 })
};

/**
 * The kinds a version 2 save counts as set free, the human's rule for saves
 * from before the book kept them, meant to be generous: every species in the
 * book (seen, and so caught too) that no animal in the party is, in the order
 * the book lists them. Null when the document has no book to read (a save
 * from before the book, or one whose lists or party are not lists: the check
 * after the upgrade refuses those anyway).
 */
function freedBefore(doc: Doc): string[] | null {
	const { party, seen, caught } = doc;
	if (!Array.isArray(party)) return null;
	const lists = [seen, caught].filter((list) => list !== undefined);
	if (lists.length === 0 || !lists.every(Array.isArray)) return null;
	const held = new Set(party.map((a) => (isRecord(a) ? a.speciesId : undefined)));
	const freed = new Set<string>();
	for (const list of lists as unknown[][]) {
		for (const id of list) if (isContentId(id) && !held.has(id)) freed.add(id);
	}
	return [...freed];
}

function isRecord(v: unknown): v is Doc {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isWhole(v: unknown): v is number {
	return Number.isSafeInteger(v) && (v as number) >= 0;
}

function isId(v: unknown): v is string {
	return typeof v === 'string' && v.length > 0 && v.length <= MAX_SAVE_ID_LENGTH;
}

function isPos(v: unknown): v is GridPos {
	return isRecord(v) && Number.isSafeInteger(v.x) && Number.isSafeInteger(v.y);
}

/** Postgres jsonb refuses NUL and unpaired surrogates (error 22P05). */
const UNSTORABLE_TEXT = /\0|\p{Surrogate}/u;

/**
 * Walks the whole document — extras included — for values that would either
 * make the server's insert throw (NUL, lone surrogate, nesting deeper than
 * `MAX_SAVE_DEPTH`) or come back changed (a number `JSON.parse` turned into
 * ±Infinity is written as `null`). Returns the first offending path, or null.
 * `depth` is how many objects and lists hold `v`: the walk never goes past
 * `MAX_SAVE_DEPTH`, so however deep a document nests, it answers and never
 * runs out of stack.
 */
function findUnstorable(v: unknown, path: string, depth = 0): string | null {
	if (typeof v === 'string') {
		return UNSTORABLE_TEXT.test(v) ? `${path} contains characters that cannot be saved` : null;
	}
	if (typeof v === 'number') return Number.isFinite(v) ? null : `${path} must be a finite number`;
	if (typeof v !== 'object' || v === null) return null;
	if (depth >= MAX_SAVE_DEPTH) return `${path} is nested more than ${MAX_SAVE_DEPTH} levels deep`;
	if (Array.isArray(v)) {
		for (let i = 0; i < v.length; i++) {
			const error = findUnstorable(v[i], `${path}[${i}]`, depth + 1);
			if (error) return error;
		}
		return null;
	}
	for (const [key, value] of Object.entries(v)) {
		if (UNSTORABLE_TEXT.test(key)) return `${path} has a key that cannot be saved`;
		const error = findUnstorable(value, path ? `${path}.${key}` : key, depth + 1);
		if (error) return error;
	}
	return null;
}

/**
 * An animal's shape. Whether this build knows its species is a separate
 * question (`findUnknownContent`): a species it does not know makes the save
 * a newer build's, not a broken one.
 */
function validateAnimal(v: unknown, label: string): string | null {
	if (!isRecord(v)) return `${label} must be an object`;
	if (!isId(v.id)) return `${label}.id must be a string of 1–${MAX_SAVE_ID_LENGTH} characters`;
	if (!isContentId(v.speciesId)) return `${label}.speciesId must be a species id`;
	if (
		v.nickname !== undefined &&
		(typeof v.nickname !== 'string' ||
			v.nickname.length === 0 ||
			v.nickname.length > MAX_SAVED_NICKNAME_LENGTH)
	) {
		return `${label}.nickname must be a string of 1–${MAX_SAVED_NICKNAME_LENGTH} characters`;
	}
	if (!isWhole(v.hp)) return `${label}.hp must be a whole number of 0 or more`;
	return null;
}

function validateStay(v: unknown, label: string): string | null {
	if (!isRecord(v)) return `${label} must be an object`;
	if (!isWorldNumber(v.world)) return `${label}.world must be a world number`;
	if (!isPos(v.pos)) return `${label}.pos must be an object with whole-number x and y`;
	if (!DIRECTIONS.has(v.facing as string)) return `${label}.facing must be up, down, left or right`;
	if (v.edits !== undefined && !isEditsText(v.edits)) {
		return `${label}.edits must be a list of "cx,cy:" entries with tile indices in hex`;
	}
	return null;
}

/** A party's animals (`validateAnimal`), each id once: the error, or null. */
function validateParty(party: unknown, label: string): string | null {
	// Any number of animals: a party has no cap. What bounds a document is the server's body limit.
	if (!Array.isArray(party)) return `${label} must be a list`;
	const ids = new Set<string>();
	for (let i = 0; i < party.length; i++) {
		const error = validateAnimal(party[i], `${label}[${i}]`);
		if (error) return error;
		const id = (party[i] as AnimalInstance).id;
		if (ids.has(id)) return `${label}[${i}].id repeats an earlier id`;
		ids.add(id);
	}
	return null;
}

/** A list of worlds left behind (`validateStay`), each world once: the error, or null. */
function validateWorlds(worlds: unknown, label: string): string | null {
	if (!Array.isArray(worlds)) return `${label} must be a list`;
	const seen = new Set<number>();
	for (let i = 0; i < worlds.length; i++) {
		const error = validateStay(worlds[i], `${label}[${i}]`);
		if (error) return error;
		const world = (worlds[i] as SavedWorldStay).world;
		if (seen.has(world)) return `${label}[${i}].world repeats an earlier world`;
		seen.add(world);
	}
	return null;
}

/** A land left behind (`SavedLandStay`): the error, or null. Whether this build has the land is `findUnknownContent`'s. */
function validateLandStay(v: unknown, label: string): string | null {
	if (!isRecord(v)) return `${label} must be an object`;
	if (!isContentId(v.land)) return `${label}.land must be a land id`;
	const party = validateParty(v.party, `${label}.party`);
	if (party) return party;
	if (v.tokens !== undefined && !isWhole(v.tokens)) {
		return `${label}.tokens must be a whole number of 0 or more`;
	}
	if (v.items !== undefined && (!Array.isArray(v.items) || !v.items.every(isId))) {
		return `${label}.items must be a list of ids of 1–${MAX_SAVE_ID_LENGTH} characters`;
	}
	return v.worlds === undefined ? null : validateWorlds(v.worlds, `${label}.worlds`);
}

/**
 * Checks an untrusted value against the v7 document. `version`, `home`,
 * `world`, `pos` and `party` are required; the other fields are checked when
 * present, except `battle`, which only has to be storable (a load checks it
 * with `readBattle`). A document of the right shape that names something
 * this build does not have (`findUnknownContent`) is refused too. On success
 * the value is the input object itself.
 */
export function validateSave(input: unknown): SaveCheck<SaveV9> {
	const checked = checkSave(input);
	return checked.ok ? { ok: true, value: checked.save } : { ok: false, error: checked.error };
}

/**
 * The v7 check, saying why a document fails: its shape makes it `invalid`;
 * a document of the right shape that names content this build does not have
 * was written by a newer build, and is `newer`.
 */
function checkSave(input: unknown): SaveRead {
	if (!isRecord(input))
		return { ok: false, reason: 'invalid', error: 'save must be a JSON object' };
	const error = findSaveError(input);
	if (error) return { ok: false, reason: 'invalid', error };
	const unknown = findUnknownContent(input);
	if (unknown) return { ok: false, reason: 'newer', error: unknown };
	return { ok: true, save: input as unknown as SaveV9 };
}

/**
 * The first id in a well-formed document that this build cannot carry on
 * with, as an error, or null: one none of its catalogs has, which only a
 * later build writes (a species that has shipped never leaves the catalog:
 * [[INVARIANTS]] § Saves). That is a species in the party or in the animal
 * book (`seen`, `caught`, `freed`, `told`), or in a saved battle its realm, an animal's
 * species or the puzzle's kind, and a land (the one the player is in, or one
 * left behind) or a species in a land left behind's party: a game with such an animal cannot be played
 * here, a book with it would lose it at this build's next write, and such a
 * battle could only be dropped. An item this build does not have is not one
 * of them: it is kept as it is and does nothing, so the save plays on and
 * loses nothing.
 *
 * Only ids are seen. A battle that a later build's other growth made (a new
 * attack for an existing species, a realm it newly goes to, a new phase) is
 * still dropped on load here as if the kid had run away ([[DEFERRED]]).
 */
function findUnknownContent(doc: Doc): string | null {
	const parties: [unknown, string][] = [[doc.party, 'party']];
	const land = unknownId(doc.land, LANDS_KNOWN, 'land');
	if (land) return land;
	const lands = Array.isArray(doc.lands) ? (doc.lands as SavedLandStay[]) : [];
	for (let i = 0; i < lands.length; i++) {
		const unknown = unknownId(lands[i]!.land, LANDS_KNOWN, `lands[${i}].land`);
		if (unknown) return unknown;
		parties.push([lands[i]!.party, `lands[${i}].party`]);
	}
	for (const [list, label] of parties) {
		const party = list as { speciesId: string }[];
		for (let i = 0; i < party.length; i++) {
			const unknown = unknownId(party[i]!.speciesId, SPECIES_IDS, `${label}[${i}].speciesId`);
			if (unknown) return unknown;
		}
	}
	for (const key of BOOK_KEYS) {
		const list = doc[key];
		if (!Array.isArray(list)) continue;
		for (let i = 0; i < list.length; i++) {
			const unknown = unknownId(list[i], SPECIES_IDS, `${key}[${i}]`);
			if (unknown) return unknown;
		}
	}
	const battle = doc.battle;
	if (!isRecord(battle)) return null;
	const realm = unknownId(battle.realm, REALMS_KNOWN, 'battle.realm');
	if (realm) return realm;
	const fighters: [unknown, string][] = [[battle.opponent, 'battle.opponent']];
	if (Array.isArray(battle.party)) {
		battle.party.forEach((a, i) => fighters.push([a, `battle.party[${i}]`]));
	}
	for (const [animal, label] of fighters) {
		if (!isRecord(animal)) continue;
		const unknown = unknownId(animal.speciesId, SPECIES_IDS, `${label}.speciesId`);
		if (unknown) return unknown;
	}
	// A hat to win that this build would not give: the build that has it gives it.
	const hat = unknownId(battle.hat, SKINS_KNOWN, 'battle.hat');
	if (hat) return hat;
	const phase = battle.phase;
	if (isRecord(phase) && isRecord(phase.puzzle)) {
		return unknownId(phase.puzzle.kind, PUZZLE_KINDS, 'battle.phase.puzzle.kind');
	}
	return null;
}

/**
 * An error when `value` is shaped as a catalog id (`isContentId`) and
 * `known` lacks it; null for anything else, a known id or something no
 * catalog would name.
 */
function unknownId(value: unknown, known: ReadonlySet<string>, label: string): string | null {
	if (!isContentId(value) || known.has(value)) return null;
	return `${label} is ${JSON.stringify(value)}, which a newer build has and this one does not`;
}

/**
 * The shape of every id in the engine's catalogs (species, attacks, items,
 * realms, puzzle kinds): lower-case letters and digits in words joined by
 * single hyphens, as `save.test.ts` checks. An id of another shape was never
 * written by any build, so it is broken, not newer.
 */
const CONTENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isContentId(v: unknown): v is string {
	return isId(v) && CONTENT_ID.test(v);
}

/** The map's charts (`ChartStay`): the error, or null. Each land and world once, within `MAX_CHARTS`. */
function validateCharts(charts: unknown): string | null {
	if (!Array.isArray(charts)) return 'charts must be a list';
	if (charts.length > MAX_CHARTS) return `charts must hold at most ${MAX_CHARTS} worlds`;
	const seen = new Set<string>();
	for (let i = 0; i < charts.length; i++) {
		const c: unknown = charts[i];
		if (!isRecord(c)) return `charts[${i}] must be an object`;
		if (!isContentId(c.land)) return `charts[${i}].land must be a land id`;
		if (!isWorldNumber(c.world)) {
			return `charts[${i}].world must be a whole number from ${FIRST_WORLD} to ${LAST_WORLD}`;
		}
		if (!isChartText(c.cells)) {
			return `charts[${i}].cells must be a list of "cx,cy:" entries with a mask in hex`;
		}
		const key = `${c.land} ${c.world}`;
		if (seen.has(key)) return `charts[${i}] repeats a land and world`;
		seen.add(key);
	}
	return null;
}

/** What others cleared (`PlaceEdits`): the error, or null. Each land and world once. */
function validateShared(shared: unknown): string | null {
	if (!Array.isArray(shared)) return 'shared must be a list';
	if (shared.length > MAX_SHARED_LISTED) {
		return `shared must hold at most ${MAX_SHARED_LISTED} worlds`;
	}
	const seen = new Set<string>();
	for (let i = 0; i < shared.length; i++) {
		const p: unknown = shared[i];
		if (!isRecord(p)) return `shared[${i}] must be an object`;
		if (!isContentId(p.land)) return `shared[${i}].land must be a land id`;
		if (!isWorldNumber(p.world)) {
			return `shared[${i}].world must be a whole number from ${FIRST_WORLD} to ${LAST_WORLD}`;
		}
		if (!isEditsText(p.edits)) {
			return `shared[${i}].edits must be a list of "cx,cy:" entries with tile indices in hex`;
		}
		const key = `${p.land} ${p.world}`;
		if (seen.has(key)) return `shared[${i}] repeats a land and world`;
		seen.add(key);
	}
	return null;
}

function findSaveError(input: Doc): string | null {
	const unstorable = findUnstorable(input, '');
	if (unstorable) return unstorable;
	if (input.version !== SAVE_VERSION) return `version must be ${SAVE_VERSION}`;
	for (const key of ['home', 'world'] as const) {
		if (!isWorldNumber(input[key])) {
			return `${key} must be a world number from ${FIRST_WORLD} to ${LAST_WORLD}`;
		}
	}
	const name = input.name;
	if (
		name !== undefined &&
		(typeof name !== 'string' || name.length === 0 || name.length > MAX_SAVED_NAME_LENGTH)
	) {
		return `name must be a string of 1–${MAX_SAVED_NAME_LENGTH} characters`;
	}
	if (!isPos(input.pos)) return 'pos must be an object with whole-number x and y';
	const party = validateParty(input.party, 'party');
	if (party) return party;
	if (input.facing !== undefined && !DIRECTIONS.has(input.facing as string)) {
		return 'facing must be up, down, left or right';
	}
	for (const key of ['steps', 'visits', 'seq', 'tokens', 'solved'] as const) {
		if (input[key] !== undefined && !isWhole(input[key])) {
			return `${key} must be a whole number of 0 or more`;
		}
	}
	if (input.puzzles !== undefined) {
		const puzzles = recordError(input.puzzles);
		if (puzzles) return puzzles;
	}
	const items = input.items;
	if (items !== undefined && (!Array.isArray(items) || !items.every(isId))) {
		return `items must be a list of ids of 1–${MAX_SAVE_ID_LENGTH} characters`;
	}
	// The animal book: species ids, whether this build has them or not (one it lacks makes the
	// save a newer build's: `findUnknownContent`). A species listed twice is listed once.
	for (const key of BOOK_KEYS) {
		const list = input[key];
		if (list !== undefined && (!Array.isArray(list) || !list.every(isContentId))) {
			return `${key} must be a list of species ids`;
		}
	}
	if (input.lineage !== undefined && !isId(input.lineage)) {
		return `lineage must be a string of 1–${MAX_SAVE_ID_LENGTH} characters`;
	}
	if (input.edits !== undefined && !isEditsText(input.edits)) {
		return 'edits must be a list of "cx,cy:" entries with tile indices in hex, each of a chunk a save can hold';
	}
	if (input.worlds !== undefined) {
		const worlds = validateWorlds(input.worlds, 'worlds');
		if (worlds) return worlds;
	}
	const land = input.land ?? FIRST_LAND;
	if (!isContentId(land)) return 'land must be a land id';
	const lands = input.lands;
	if (lands !== undefined) {
		if (!Array.isArray(lands)) return 'lands must be a list';
		const seen = new Set<unknown>([land]);
		for (let i = 0; i < lands.length; i++) {
			const error = validateLandStay(lands[i], `lands[${i}]`);
			if (error) return error;
			const id = (lands[i] as SavedLandStay).land;
			if (seen.has(id))
				return `lands[${i}].land repeats the land the player is in, or an earlier one`;
			seen.add(id);
		}
	}
	const unlocked = input.unlocked;
	if (unlocked !== undefined && (!Array.isArray(unlocked) || !unlocked.every(isContentId))) {
		return 'unlocked must be a list of land ids';
	}
	const badges = input.badges;
	if (badges !== undefined && (!Array.isArray(badges) || !badges.every(isBadgeShaped))) {
		return 'badges must be a list of badge ids, each a family and a name joined by a dot';
	}
	const doors = input.doors;
	if (doors !== undefined && (!Array.isArray(doors) || !doors.every(isTallyDay))) {
		return 'doors must be a list of days written YYYY-MM-DD';
	}
	if (input.chests !== undefined && !isChestsText(input.chests)) {
		return 'chests must be a list of short texts';
	}
	if (input.shared !== undefined) {
		const error = validateShared(input.shared);
		if (error) return error;
	}
	if (input.charts !== undefined) {
		const error = validateCharts(input.charts);
		if (error) return error;
	}
	const skins = input.skins;
	if (skins !== undefined && (!Array.isArray(skins) || !skins.every(isContentId))) {
		return 'skins must be a list of skin ids';
	}
	const outfit = input.outfit;
	if (outfit !== undefined) {
		if (!isRecord(outfit)) return 'outfit must be an object';
		for (const [slot, id] of Object.entries(outfit)) {
			if (!isContentId(slot) || !isContentId(id)) {
				return 'outfit must name a skin id for each slot it names';
			}
		}
	}
	if (input.quest !== undefined && !isQuest(input.quest, isContentId)) {
		return 'quest must name a day, a topic and a skin, and count no more answers than it needs';
	}
	if (input.tally !== undefined) {
		const tally = input.tally;
		if (!isRecord(tally)) return 'tally must be an object';
		for (const key of TALLY_COUNTS) {
			if (tally[key] !== undefined && !isWhole(tally[key])) {
				return `tally.${key} must be a whole number of 0 or more`;
			}
		}
		if (tally.lastDay !== undefined && !isTallyDay(tally.lastDay)) {
			return 'tally.lastDay must be a day written YYYY-MM-DD';
		}
	}
	return null;
}

/** The tally's numbers, each a whole number in a save. */
const TALLY_COUNTS = ['catches', 'wins', 'matches', 'cleared', 'days'] as const;

/**
 * The shape of every badge id (`badges/catalog.ts`): a family and a name,
 * each a catalog id, joined by a dot. An id of this shape the build does not
 * have is a newer build's badge, kept and doing nothing, never a newer save.
 */
const BADGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isBadgeShaped(v: unknown): v is string {
	return isId(v) && BADGE_ID.test(v);
}

/** A save's tally as the game counts it: what is left out is 0. */
function readTally(saved: SavedTally | undefined): Tally {
	if (saved === undefined) return EMPTY_TALLY;
	const tally: { -readonly [K in keyof Tally]: Tally[K] } = {
		catches: saved.catches ?? 0,
		wins: saved.wins ?? 0,
		matches: saved.matches ?? 0,
		cleared: saved.cleared ?? 0,
		days: saved.days ?? 0
	};
	if (saved.lastDay !== undefined) tally.lastDay = saved.lastDay;
	const more = {};
	for (const [key, value] of Object.entries(saved)) {
		if (!TALLY_KEYS.has(key)) setOwn(more, key, value);
	}
	if (Object.keys(more).length > 0) tally.more = more;
	return tally;
}

/** The keys of the tally this build reads; any other is a newer build's (`Tally.more`). */
const TALLY_KEYS: ReadonlySet<string> = new Set([...TALLY_COUNTS, 'lastDay']);

/** `target[key] = value` as an own field, whatever the key, `__proto__` included. */
function setOwn(target: object, key: string, value: unknown): void {
	Object.defineProperty(target, key, {
		value,
		enumerable: true,
		writable: true,
		configurable: true
	});
}

/** The tally as a save writes it: only the numbers counted, and nothing at all before the first. */
function savedTally(tally: Tally): SavedTally | undefined {
	const out: SavedTally = {};
	for (const [key, value] of Object.entries(tally.more ?? {})) setOwn(out, key, value);
	for (const key of TALLY_COUNTS) if (tally[key] > 0) out[key] = tally[key];
	if (tally.lastDay !== undefined) out.lastDay = tally.lastDay;
	return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Checks a document someone wants to write: one this build can read (an
 * older version is upgraded first, as `readSave` reads it) that also carries
 * `facing`, `steps`, `visits`, `lineage` and a `seq` of at least 1. The value
 * is the document as this build reads it: a save an older build sends (a page
 * still open from before an update) is kept upgraded, so the server holds
 * this version's document from then on. A refusal says why, as `readSave`
 * does: a newer build's document (`newer`) is not a broken one.
 */
export function validateSaveWrite(input: unknown): SaveWriteCheck {
	const read = readSave(input);
	if (!read.ok) return read;
	const doc = read.save;
	for (const key of ['facing', 'steps', 'visits', 'lineage', 'seq'] as const) {
		if (doc[key] === undefined) {
			return { ok: false, reason: 'invalid', error: `a save being written needs ${key}` };
		}
	}
	if (doc.seq! < 1) return { ok: false, reason: 'invalid', error: 'seq must be 1 or more' };
	return { ok: true, value: doc as SaveWrite };
}

/**
 * Brings a document of any version up to `target` through `upgrades`.
 * `readSave` uses the real table; tests pass their own.
 */
export function upgradeSave(
	input: unknown,
	upgrades: Readonly<Record<number, (doc: Doc) => Doc>>,
	target: number
): { ok: true; doc: Doc } | { ok: false; reason: SaveProblem; error: string } {
	if (!isRecord(input))
		return { ok: false, reason: 'invalid', error: 'save must be a JSON object' };
	const version = input.version;
	if (!Number.isSafeInteger(version) || (version as number) < 1) {
		return { ok: false, reason: 'invalid', error: 'version must be a whole number from 1' };
	}
	if ((version as number) > target) {
		return { ok: false, reason: 'newer', error: `version ${version} is newer than ${target}` };
	}
	let doc = input;
	for (let from = version as number; from < target; from++) {
		const upgrade = upgrades[from];
		if (!upgrade) return { ok: false, reason: 'invalid', error: `no upgrade from version ${from}` };
		doc = upgrade(doc);
	}
	return { ok: true, doc };
}

/**
 * Reads a stored document: upgrades it from an older version, then checks
 * it. A document this build cannot read comes back `ok: false`; the caller
 * must leave it where it is or set it aside, never throw it away. One a
 * newer build wrote (`newer`: a later version, or content this build does
 * not have) is never set aside or written over either: it waits, untouched,
 * for a build that can read it.
 */
export function readSave(input: unknown): SaveRead {
	const upgraded = upgradeSave(input, SAVE_UPGRADES, SAVE_VERSION);
	return upgraded.ok ? checkSave(upgraded.doc) : upgraded;
}

/** Whether a stored document, whatever shape it is in, was written by a newer build (`readSave`'s `newer`). */
export function isNewerSave(doc: unknown): boolean {
	const read = readSave(doc);
	return !read.ok && read.reason === 'newer';
}

/**
 * The default starter at full HP, without an id (the engine mints none,
 * [[DECISIONS]] § Engine): a throwaway game's, with an id the authority gives
 * it, and the one `restoreGame` adds to a party that has none that can fight on land.
 */
export function defaultStarter(land: LandId = FIRST_LAND): Starter {
	const speciesId = getLand(land).starters[0] ?? STARTER_SPECIES;
	return { speciesId, hp: getAnimal(speciesId).maxHp };
}

/**
 * How many ids `restoreGame` asks its `mintId` for before it gives up: an id
 * already in the party is never given to the starter it adds.
 */
const MINT_TRIES = 8;

/** An id from `mintId` that no animal in `party` has. Throws when `mintId` keeps giving taken ones. */
function freshId(party: readonly AnimalInstance[], mintId: () => string): string {
	for (let i = 0; i < MINT_TRIES; i++) {
		const id = mintId();
		if (!party.some((a) => a.id === id)) return id;
	}
	throw new Error(`restoreGame: mintId gave ${MINT_TRIES} ids already in the party`);
}

/**
 * A new game in world `world`, which is its home: that world's spawn tile,
 * facing down, nothing walked, no tokens, no items, no puzzle solved, nothing
 * cleared and no other world visited, the player called `name` (checked by the caller with
 * `checkName`; null for none yet), and one animal, `starter`, with the id the
 * authority minted for it (`chooseStarter`'s pick, or `defaultStarter` for a
 * throwaway game). The animal book holds the starter alone, caught: a
 * starter counts as caught.
 */
export function newGame(
	world: number,
	starter: AnimalInstance,
	name: string | null = null
): SavedGame {
	const party = [{ ...starter }];
	const book = recordParty(bookOf([], []), party);
	return {
		name,
		home: world,
		world,
		land: FIRST_LAND,
		pos: spawnPoint(landSeed(FIRST_LAND, world)),
		facing: 'down',
		steps: 0,
		visits: 0,
		party,
		tokens: 0,
		items: [],
		solved: 0,
		puzzles: {},
		seen: [...book.seen],
		caught: [...book.caught],
		freed: [...book.freed],
		told: [...book.told],
		battle: null,
		edits: [],
		worlds: [],
		lands: [],
		unlocked: [...unlockLands([], book.caught)],
		badges: [],
		tally: EMPTY_TALLY,
		doors: [],
		skins: [],
		outfit: {},
		quest: null,
		charts: [],
		chests: [],
		shared: []
	};
}

/** An animal from a save as a rename would leave it: its nickname cleaned, and none when nothing is left. */
function cleanAnimal(animal: AnimalInstance): AnimalInstance {
	const { nickname, ...rest } = animal;
	const clean = normalizeNickname(nickname);
	return clean === undefined ? rest : { ...rest, nickname: clean };
}

/**
 * The game a readable save describes, made playable. Nicknames go through
 * the same cleaning as a rename (`normalizeNickname`), in the party and in a
 * saved battle's party alike, and the player's name through `checkName`: a
 * name it refuses (a rule that has grown since, a hand-edited save) is no
 * name, and the player is asked for one again. Fields a document lacks get
 * their defaults (facing down, no steps or visits, no tokens or items, no
 * puzzle solved, nothing cleared, no other world visited; an item listed twice is owned
 * once; the edits in their canonical text, within `EDITS_BUDGET`, trimmed
 * round the player as a clear trims them when a save holds more), and
 * nothing in it can leave the player stuck: a position the player can't be
 * on, in the world as they left it, with what they own (the world generator
 * changed under it, or water without a boat) becomes the spawn tile, an HP
 * above the species' maximum is cut to it, an empty party in the first land
 * gets the default starter (`defaultStarter`), a party with no animal that can
 * fight on land (only sea animals: no save a kid's game writes holds one) gets
 * the land's too, behind the others, so the grass is never out of reach. An
 * empty party in a later land stays empty: the kid has just flown in and picks
 * a starter of that land (`needsStarter`), standing beside the druid
 * they came down at. The starter it adds takes its
 * id from `mintId`, the authority's (the engine mints none, [[DECISIONS]] §
 * Engine), never one an animal in the party already has; `mintId` is called
 * only when a starter joins, so the same save and the same minted id give the
 * same game. A team that needs the doctor (`needsDoctor`) comes
 * back exactly as tired as it was: a reload is never a heal. The live game
 * left it with a way to a doctor (`careFor`, asked after a lost battle, a
 * go-to and a trip), and asking again here, where the player now stands,
 * would heal a team a glide took somewhere the live game kept it tired.
 * The battle comes back only if
 * `readBattle` accepts it where the player stands, and never when the
 * position had to move, nor when the starter joined (it was not in the
 * battle). See [[INVARIANTS]] § "A loaded save never strands the player".
 *
 * The game is in the land it was saved in (Nordland when it names none), its
 * world `landSeed(land, world)`. The lands left behind come back as
 * `landStayOf` makes them, and the lands unlocked are the save's with what
 * its kinds caught unlock (`unlockLands`).
 *
 * The worlds left behind come back in the order they were left, each world
 * once and never the current one, at most `MAX_WORLDS_KEPT` (`keepWorlds`),
 * their cleared tiles in canonical text and within what `EDITS_BUDGET` leaves
 * beside the current world's, the lands left behind's worlds after them (`fitStays`).
 *
 * The party comes back in species bundles (`bundled`), a saved battle's
 * party in the same order with the same animal in front. A save this build
 * wrote is in bundles already and comes back as it was; one from before
 * bundles is put in them, each species behind its first animal.
 *
 * The animal book comes back as saved, made whole with what the save proves
 * itself (`savedBook`): a save from before the book gets one back.
 */
export function restoreGame(save: SaveV9, mintId: () => string): SavedGame {
	// Known to this build: a land it lacks makes the save a newer build's (`readSave`).
	const land = (save.land ?? FIRST_LAND) as LandId;
	const seed = landSeed(land, save.world);
	const items = [...new Set(save.items ?? [])];
	// Kept within the budget as a clear keeps it, whatever wrote the save (a hand-edited
	// one can hold more): the chunks round the player are the last to go, and never go.
	const edits = (save.edits ? WorldEdits.decode(save.edits) : WorldEdits.none).trimmedAround(
		save.pos
	).edits;
	// The world as the others left it too: a kid on a path a friend chopped stays there.
	const all = edits.union(sharedAt(save.shared ?? [], land, save.world));
	const here = editedTileAt(seed, all, save.pos.x, save.pos.y).kind;
	// Out on the water only with the boat; without it (a save from a game that
	// somehow lost it) the player is back on the spawn tile, never stranded.
	const standable = isPassable(here, gearOf({ items }));
	let party = save.party.map((a) =>
		cleanAnimal({ ...a, hp: Math.min(a.hp, getAnimal(a.speciesId).maxHp) })
	);
	// In a land past the first, an empty party is a kid who has just arrived and has not
	// picked a starter yet (`needsStarter`): they pick one, and none is added for them. And a
	// land's party only ever holds a starter of its own: a land with none (not built yet) adds
	// nothing, never another land's.
	const own = land === FIRST_LAND || getLand(land).starters.length > 0;
	const waiting = party.length === 0 && land !== FIRST_LAND;
	if (own && !waiting && !party.some((a) => canFightIn(a.speciesId, 'land'))) {
		party = joinParty(party, { ...defaultStarter(land), id: freshId(party, mintId) });
	}
	const pos = standable ? { x: save.pos.x, y: save.pos.y } : spawnPoint(seed);
	// A fish hooked through a fishing hole is fought in the water from the ice's edge, facing it.
	const facing = save.facing ?? 'down';
	const ahead = step(save.pos, facing);
	const fishing = editedTileAt(seed, all, ahead.x, ahead.y).kind === 'hole';
	const battle = standable ? readBattle(save.battle, party, tileRealm(here), fishing) : null;
	const named = save.name === undefined ? null : checkName(save.name);
	const left = (save.lands ?? []).filter((stay) => stay.land !== land).map(landStayOf(save.home));
	const [worlds, ...landWorlds] = fitStays(
		edits,
		[keepWorlds(staysOf(save.worlds, save.world), save.home), ...left.map((l) => l.worlds)],
		save.home
	);
	const book = savedBook(save, party);
	return {
		name: named?.ok ? named.name : null,
		home: save.home,
		world: save.world,
		land,
		pos,
		facing,
		steps: save.steps ?? 0,
		visits: save.visits ?? 0,
		party: bundled(party),
		tokens: save.tokens ?? 0,
		items,
		solved: save.solved ?? 0,
		puzzles: readRecord(save.puzzles, save.byDifficulty),
		seen: [...book.seen],
		caught: [...book.caught],
		freed: [...book.freed],
		told: [...book.told],
		battle: battle && bundledBattle(battle),
		edits: [...edits.encode()],
		worlds: [...worlds!],
		lands: left.map((stay, i) => ({ ...stay, worlds: [...landWorlds[i]!] })),
		unlocked: [...unlockLands(save.unlocked ?? [], book.caught)],
		badges: [...new Set(save.badges ?? [])],
		tally: readTally(save.tally),
		doors: [...new Set(save.doors ?? [])],
		skins: [...new Set(save.skins ?? [])],
		outfit: { ...(save.outfit ?? {}) },
		quest: save.quest ? { ...save.quest } : null,
		charts: (save.charts ?? []).map((c) => ({ land: c.land, world: c.world, cells: [...c.cells] })),
		chests: fitChests([...new Set(save.chests ?? [])]),
		shared: (save.shared ?? []).map((p) => ({ land: p.land, world: p.world, edits: [...p.edits] }))
	};
}

/**
 * The save with the least of what others cleared that still stands the player
 * where they are, and where they left each world: for a save too big to go
 * whole. The rest is the server's to say again.
 */
export function withLeastShared(save: SaveWrite): SaveWrite {
	const land = save.land ?? FIRST_LAND;
	const stands: Stand[] = [
		{ land, world: save.world, pos: save.pos },
		...(save.worlds ?? []).map((w) => ({ land, world: w.world, pos: w.pos })),
		...(save.lands ?? []).flatMap((l) =>
			(l.worlds ?? []).map((w) => ({ land: l.land, world: w.world, pos: w.pos }))
		)
	];
	return { ...save, shared: underfoot(save.shared ?? [], stands) };
}

/**
 * A land left behind as a save holds it, made whole as `restoreGame` makes
 * the land the player is in: nicknames cleaned, every HP within its
 * species' maximum, the party in species bundles; no money or items when
 * none are written (an item listed twice owned once); its worlds each once,
 * at most `MAX_WORLDS_KEPT`, home kept, their cleared tiles in canonical
 * text. Its party is never given a starter: nobody plays it until the kid
 * flies back, and the land then is as it was left.
 */
function landStayOf(home: number): (saved: SavedLandStay) => LandStay {
	return (saved) => ({
		land: saved.land as LandId,
		party: bundled(
			saved.party.map((a) =>
				cleanAnimal({ ...a, hp: Math.min(a.hp, getAnimal(a.speciesId).maxHp) })
			)
		),
		tokens: saved.tokens ?? 0,
		items: [...new Set(saved.items ?? [])],
		worlds: keepWorlds(staysOf(saved.worlds, null), home)
	});
}

/**
 * The animal book a save holds, made whole ([[PRODUCT]] §4 "The animal
 * book"): its lists as saved, each species once and every caught one seen
 * too, and then what the save proves by itself, for a save from before the
 * book, or one a build from then played on (keeping the lists as they were,
 * never adding to them): every species in `party` was caught (the starter
 * counts as caught), and a saved battle's wild animal was seen, whether or
 * not the battle can be picked up. Nothing else in a save names a species:
 * `lineage` is a random id, the tokens and items say animals went home but
 * not which. `party` is the party the game goes on with (`restoreGame`'s,
 * which a starter may have joined); by default the save's own.
 */
function savedBook(save: SaveV9, party: readonly AnimalInstance[] = save.party): AnimalBook {
	let book = recordParty(
		bookOf(save.seen ?? [], save.caught ?? [], save.freed ?? [], save.told ?? []),
		party
	);
	const battle = save.battle;
	if (isRecord(battle) && isRecord(battle.opponent)) {
		const wild = battle.opponent.speciesId;
		if (typeof wild === 'string') book = seeSpecies(book, wild);
	}
	return book;
}

/** The worlds left behind in a save, but `current` (none: all of them), their cleared tiles in canonical text. */
function staysOf(
	saved: readonly SavedWorldStay[] | undefined,
	current: number | null
): WorldStay[] {
	return (saved ?? [])
		.filter((stay) => stay.world !== current)
		.map((stay) => ({
			world: stay.world,
			pos: { x: stay.pos.x, y: stay.pos.y },
			facing: stay.facing,
			edits: stay.edits ? [...WorldEdits.decode(stay.edits).encode()] : []
		}));
}

/** The battle with its party in bundles and the same animal in front. */
function bundledBattle(state: BattleState): BattleState {
	const front = state.party[state.active]!.id;
	const party = bundled(state.party);
	return { ...state, party, active: party.findIndex((a) => a.id === front) };
}

/**
 * A saved battle, if it can be picked up again with `party` (the party
 * restored beside it) where the player stands, in `where`: fought there (a
 * battle saved before battles had a realm was fought on land), or up in the
 * air, which a bird that followed the glider down starts on whatever tile the
 * player landed on, ground or water, or in the water from the ice's edge
 * (`fishing`: the player faces a fishing hole, where a hooked animal is
 * fought); the same animals with the same HP, a
 * standing animal that can fight in the battle's realm in front (or, waiting
 * for a replacement after a knock-out, a tired one with someone standing
 * behind it who can), a wild animal that is still standing and can fight
 * there, and a phase the reducer can take the next intent in. Anything else
 * is null, and the player is back in explore as if they had run away, with
 * the HP they had. A `log` of English lines, from a build before the engine
 * held no words, is ignored.
 */
export function readBattle(
	value: unknown,
	party: readonly AnimalInstance[],
	where: Realm = 'land',
	fishing = false
): BattleState | null {
	// Only what a save's battle can be (`findUnstorable`, a level into the document): the
	// comparison and the copy below go down one level at a time.
	if (!isRecord(value) || findUnstorable(value, 'battle', 1) !== null) return null;
	const { step, turn, active, opponent, leashQuality, phase } = value;
	const fought = value.realm ?? 'land';
	if (fought !== where && fought !== 'air' && !(fishing && fought === 'water')) return null;
	const realm = fought as Realm;
	const fights = (a: AnimalInstance) => a.hp > 0 && canFightIn(a.speciesId, realm);
	if (!isWhole(step) || !Number.isSafeInteger(turn) || (turn as number) < 1) return null;
	if (!Array.isArray(value.party)) return null;
	// Cleaned as the restored party was, so the two compare as the game would see them.
	const members = value.party.map((a) =>
		isRecord(a) ? cleanAnimal(a as unknown as AnimalInstance) : a
	);
	if (canonical(members) !== canonical(party)) return null;
	if (!Number.isSafeInteger(active)) return null;
	const front = party[active as number];
	if (!front) return null;
	// After a knock-out (`choose-animal`) the tired animal is still in front, waiting to
	// be replaced by one that is standing; in every other phase the front one stands.
	if (isRecord(phase) && phase.kind === 'choose-animal') {
		if (front.hp !== 0 || !party.some(fights)) return null;
	} else if (!fights(front)) {
		return null;
	}
	if (validateAnimal(opponent, 'opponent') !== null) return null;
	const wild = opponent as unknown as AnimalInstance;
	if (!SPECIES_IDS.has(wild.speciesId)) return null;
	if (wild.hp === 0 || wild.hp > getAnimal(wild.speciesId).maxHp) return null;
	if (!canFightIn(wild.speciesId, realm)) return null;
	if (party.some((a) => a.id === wild.id)) return null;
	if (typeof leashQuality !== 'number' || !Number.isFinite(leashQuality) || leashQuality <= 0) {
		return null;
	}
	if (!isRecord(phase)) return null;
	if (phase.kind === 'solving') {
		const attacks = getAnimal(front.speciesId).attacks.length;
		const { attackIndex, level, puzzle } = phase;
		if (!Number.isSafeInteger(attackIndex) || (attackIndex as number) < 1) return null;
		if ((attackIndex as number) > attacks) return null;
		if (!(ATTACK_LEVELS as readonly unknown[]).includes(level)) return null;
		if (!isSavedPuzzle(puzzle)) return null;
	} else if (phase.kind === 'escaping') {
		if (!isSavedPuzzle(phase.puzzle)) return null;
	} else if (phase.kind !== 'choose-action' && phase.kind !== 'choose-animal') {
		return null;
	}
	// A bonus no battle could hold lands every hit as it is, rather than lose the battle.
	const bonus = value.bonus === undefined ? null : readTopicBonus(value.bonus);
	return {
		step: step as number,
		turn: turn as number,
		party: party.map((a) => ({ ...a })),
		active: active as number,
		opponent: { ...wild },
		// The hat it wears; anything that is no hat is none, rather than lose the battle.
		...(isHat(value.hat) ? { hat: value.hat } : {}),
		leashQuality,
		realm,
		...(bonus && Object.keys(bonus).length > 0 ? { bonus } : {}),
		...(value.escapeFailed === true ? { escapeFailed: true as const } : {}),
		// What was asked last only keeps it from being asked again: anything else is as good as none.
		...(typeof value.asked === 'string' && value.asked.length <= MAX_PROMPT_LENGTH
			? { asked: value.asked }
			: {}),
		phase: JSON.parse(JSON.stringify(phase)) as BattleState['phase']
	};
}

/** A saved battle's open puzzle (an attack's or the escape's): a kind, a prompt, a whole answer, a difficulty in range. */
function isSavedPuzzle(puzzle: unknown): boolean {
	if (!isRecord(puzzle) || !PUZZLE_KINDS.has(puzzle.kind as string)) return false;
	if (typeof puzzle.prompt !== 'string' || !Number.isSafeInteger(puzzle.answer)) return false;
	if (!Number.isSafeInteger(puzzle.difficulty)) return false;
	const difficulty = puzzle.difficulty as number;
	return difficulty >= MIN_DIFFICULTY && difficulty <= MAX_DIFFICULTY;
}

/**
 * The top-level fields of a document that `SaveV9` does not name, and a
 * newer build's counts by difficulty (`byDifficultyOwner`): fields this
 * build writes back as they were.
 */
export function saveExtras(doc: SaveV9): Doc {
	const extras: Doc = {};
	for (const [key, value] of Object.entries(doc)) {
		const newer = key === 'byDifficulty' && byDifficultyOwner(value) === 'newer';
		if (!SAVE_KEYS.has(key) || newer) extras[key] = value;
	}
	return extras;
}

/**
 * The document that saves `game` as number `seq` of `lineage`. `extras` are
 * fields a newer build left in the save this one was loaded from; they are
 * written back unchanged rather than dropped.
 */
export function saveDocument(
	game: SavedGame,
	stamp: { lineage: string; seq: number },
	extras: Doc = {}
): SaveWrite {
	const doc: SaveWrite = {
		...extras,
		version: SAVE_VERSION,
		home: game.home,
		world: game.world,
		land: game.land,
		pos: { x: game.pos.x, y: game.pos.y },
		facing: game.facing,
		steps: game.steps,
		visits: game.visits,
		party: game.party.map((a) => ({ ...a })),
		tokens: game.tokens,
		items: [...game.items],
		solved: game.solved,
		seen: [...game.seen],
		caught: [...game.caught],
		freed: [...game.freed],
		lineage: stamp.lineage,
		seq: stamp.seq
	};
	if (game.name !== null) doc.name = game.name;
	// Only once the druid has told about an animal.
	if (game.told.length > 0) doc.told = [...game.told];
	// Only once a puzzle has been judged.
	if (Object.keys(game.puzzles).length > 0)
		doc.puzzles = readRecord(game.puzzles) as Record<string, TopicRecord>;
	// Only once an answer was counted at its difficulty, and never over a
	// newer build's counts (`saveExtras`): this build saves none of its own while it holds them.
	const byDifficulty = savedByDifficulty(game.puzzles);
	if (byDifficulty && extras.byDifficulty === undefined) doc.byDifficulty = byDifficulty;
	if (game.battle) doc.battle = JSON.parse(JSON.stringify(game.battle));
	// Only once something is cleared: a game that never used a tool saves as it did before tools.
	if (game.edits.length > 0) doc.edits = [...game.edits];
	// Only once another world was visited.
	if (game.worlds.length > 0) doc.worlds = game.worlds.map(savedStay);
	// Only once another land was flown to, and once a land past the first is unlocked.
	if (game.lands.length > 0) doc.lands = game.lands.map(savedLandStay);
	if (game.unlocked.some((id) => id !== FIRST_LAND)) doc.unlocked = [...game.unlocked];
	// Only once a badge is earned, and once something is counted for one.
	if (game.badges.length > 0) doc.badges = [...game.badges];
	const tally = savedTally(game.tally);
	if (tally) doc.tally = tally;
	// Only once a calendar door is open.
	if (game.doors.length > 0) doc.doors = [...game.doors];
	// Only once a skin is won, and while something is worn.
	if (game.skins.length > 0) doc.skins = [...game.skins];
	if (Object.keys(game.outfit).length > 0) doc.outfit = { ...game.outfit };
	// Only once a quest is taken.
	if (game.quest) doc.quest = { ...game.quest };
	// Only once something is charted.
	const charts = game.charts.filter((c) => c.cells.length > 0);
	if (charts.length > 0) {
		doc.charts = charts.map((c) => ({ land: c.land, world: c.world, cells: [...c.cells] }));
	}
	// Only once a chest is touched.
	if (game.chests.length > 0) doc.chests = [...game.chests];
	// Only while others are known to have cleared something.
	if (game.shared.length > 0) {
		doc.shared = game.shared.map((p) => ({ land: p.land, world: p.world, edits: [...p.edits] }));
	}
	return doc;
}

function savedLandStay(stay: LandStay): SavedLandStay {
	const saved: SavedLandStay = { land: stay.land, party: stay.party.map((a) => ({ ...a })) };
	if (stay.tokens > 0) saved.tokens = stay.tokens;
	if (stay.items.length > 0) saved.items = [...stay.items];
	if (stay.worlds.length > 0) saved.worlds = stay.worlds.map(savedStay);
	return saved;
}

function savedStay(stay: WorldStay): SavedWorldStay {
	const saved: SavedWorldStay = {
		world: stay.world,
		pos: { x: stay.pos.x, y: stay.pos.y },
		facing: stay.facing
	};
	if (stay.edits.length > 0) saved.edits = [...stay.edits];
	return saved;
}

/** The `version` of a stored document, whatever shape it is in: 0 when it has none. */
export function saveVersion(doc: unknown): number {
	return isRecord(doc) && isWhole(doc.version) ? doc.version : 0;
}

/** The `seq` of a stored document, whatever shape it is in: 0 when it has none. */
export function saveSeq(doc: unknown): number {
	return isRecord(doc) && isWhole(doc.seq) ? doc.seq : 0;
}

/** The `lineage` of a stored document, whatever shape it is in: '' when it has none. */
export function saveLineage(doc: unknown): string {
	return isRecord(doc) && isId(doc.lineage) ? doc.lineage : '';
}

/**
 * The server's stale-write guard: may `incoming` replace `stored` (null when
 * nothing is stored)? Only with a higher `seq`. Within one game that puts
 * writes in order however the network delivers them; the browser's own
 * storage already keeps a game's saves in one line (see the client's
 * autosave). Between two different games — a lineage started while an older
 * one was out of reach — the one saved more often wins, and the server keeps
 * the loser (`replacesAnotherGame`). A save a newer build wrote is never
 * replaced, whatever the `seq`: this build cannot read it, and it waits for
 * one that can.
 */
export function canReplace(stored: unknown, incoming: Pick<SaveWrite, 'seq'>): boolean {
	return stored === null || (incoming.seq > saveSeq(stored) && !isNewerSave(stored));
}

/**
 * Whether writing `incoming` over `stored` would lose a different game, a
 * document this build cannot read (an invalid one: a newer build's is never
 * replaced at all, `canReplace`), or a document an older build wrote (the
 * first save after an update, which is this version's) — the cases where
 * the server copies `stored` aside, as it was, before replacing it.
 */
export function replacesAnotherGame(
	stored: unknown,
	incoming: Pick<SaveWrite, 'lineage'>
): boolean {
	if (stored === null) return false;
	return (
		!readSave(stored).ok ||
		saveLineage(stored) !== incoming.lineage ||
		saveVersion(stored) < SAVE_VERSION
	);
}

/**
 * Whether two saves hold the same progress: they may differ in where the
 * player is in the world they are in (position, facing, steps, doctor
 * visits), in which write they are, and in the badges earned and the map's
 * charts, which the page carrying on takes together with its own
 * (`TAKEN_TOGETHER`), and in nothing
 * else — not the party,
 * not a battle, not the puzzles solved, not the animal book, not the world
 * they are in or the worlds they left, not the land they are in, the lands
 * they left or the lands unlocked, not the name, not any extra field. A
 * page whose save was replaced by another page
 * that only walked around can take the save back without losing anything a
 * kid would miss.
 */
export function sameProgress(a: SaveV9, b: SaveV9): boolean {
	const left = withProgressDefaults(a);
	const right = withProgressDefaults(b);
	const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
	for (const key of keys) {
		if (WHEREABOUTS.has(key) || TAKEN_TOGETHER.has(key)) continue;
		if (canonical(left[key]) !== canonical(right[key])) return false;
	}
	return true;
}

/**
 * A document with what an older save leaves unsaid said: no tokens, no
 * items, no puzzle solved, nothing cleared, no other world visited, and the
 * animal book it proves (`savedBook`). A save from before the shop, the count
 * of puzzles, the tools, travel or the book holds the same progress as one
 * that writes it out. The book's lists compare as sets: the order a species
 * was first met in is no progress.
 */
function withProgressDefaults(doc: SaveV9): Doc {
	const out: Doc = { ...(doc as unknown as Doc) };
	if (out.tokens === undefined) out.tokens = 0;
	if (out.items === undefined) out.items = [];
	if (out.solved === undefined) out.solved = 0;
	if (out.puzzles === undefined) out.puzzles = {};
	if (out.edits === undefined) out.edits = [];
	if (out.worlds === undefined) out.worlds = [];
	if (out.land === undefined) out.land = FIRST_LAND;
	if (out.lands === undefined) out.lands = [];
	// A tally left out counted nothing.
	out.tally = savedTally(readTally(doc.tally)) ?? {};
	const book = savedBook(doc);
	out.seen = [...book.seen].sort();
	out.caught = [...book.caught].sort();
	out.freed = [...book.freed].sort();
	out.told = [...book.told].sort();
	// The doors opened compare as a set, like the book: the order opened is no progress.
	out.doors = [...new Set(doc.doors ?? [])].sort();
	// The skins owned compare as a set too; nothing worn is an empty outfit.
	out.skins = [...new Set(doc.skins ?? [])].sort();
	if (out.outfit === undefined) out.outfit = {};
	out.chests = [...new Set(doc.chests ?? [])].sort();
	// A quest never taken is none.
	out.quest = doc.quest ?? null;
	out.unlocked = [...unlockLands(doc.unlocked ?? [], book.caught)].sort();
	return out;
}

/**
 * JSON text with object keys sorted and `undefined` fields dropped, for
 * comparing values. It recurses once a level, so it is only given what a
 * save's check has walked: at most `MAX_SAVE_DEPTH` deep.
 */
function canonical(v: unknown): string {
	if (v === undefined) return 'undefined';
	if (Array.isArray(v)) {
		return `[${v.map((x) => (x === undefined ? 'null' : canonical(x))).join(',')}]`;
	}
	if (isRecord(v)) {
		const keys = Object.keys(v)
			.filter((k) => v[k] !== undefined)
			.sort();
		return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
	}
	return JSON.stringify(v);
}
