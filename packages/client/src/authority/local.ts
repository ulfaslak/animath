import {
	Chart,
	EMPTY_BOOK,
	EMPTY_TALLY,
	FIRST_LAND,
	FIRST_WORLD,
	LAND_IDS,
	LAST_WORLD,
	CHEST_TOKENS,
	MATCH_SIDES,
	MAX_MATCH_EVENTS,
	Rng,
	WORLD_ONE_SEED,
	WorldEdits,
	addToTally,
	applyChestIntent,
	chestAhead,
	chestFate,
	chestKey,
	chestsAwaiting,
	chestsOwed,
	chestsSpent,
	chunkOf,
	drawSkin,
	markChest,
	sameChest,
	startChestVisit,
	type ChestIntent,
	type ChestRef,
	type ChestState,
	applyBattleIntent,
	applyDoctorIntent,
	fitCharts,
	fitShared,
	isEditsText,
	sharedAt,
	type ChunkRef,
	type PlaceEdits,
	type Stand,
	isChartText,
	swapCharts,
	applyPartyIntent,
	arrivalSpot,
	badgeCounts,
	battleMoment,
	bookOf,
	buriedNear,
	bundled,
	canTalkToDoctor,
	careFor,
	castLine,
	catchMoments,
	checkName,
	chooseStarter,
	clearTile,
	boardOn,
	buggyCoast,
	buggyMove,
	coast,
	countQuest,
	countSolved,
	keepPrize,
	beginQuest,
	questActive,
	questOffer,
	questWay,
	recordAnswers,
	topicBonus,
	type PuzzleRecord,
	defaultStarter,
	earnBadges,
	editedTileAt,
	fitStays,
	flightPos,
	flightTile,
	gearOf,
	getAnimal,
	glideOn,
	hasItem,
	hashInts,
	findAt,
	holeAhead,
	prickAhead,
	sinkInto,
	tug,
	hashString,
	isEncounterTile,
	isMatchId,
	availableLands,
	fly,
	landSeed,
	moveMoments,
	needsStarter,
	getLand,
	shopFor,
	skiLevel,
	skiMove,
	wentDownSlip,
	soughtOf,
	unlockLands,
	isWireCoord,
	joinParty,
	knockOut,
	landFlight,
	leadIndex,
	moveFrom,
	newGame,
	normalizeNickname,
	recordBattle,
	recordParty,
	recordObserved,
	isDoorDate,
	getSkin,
	getSkinSet,
	ownsSet,
	putOnSet,
	takeOffSet,
	wornSet,
	giveSkin,
	isSkinSlot,
	recordTold,
	recordWentHome,
	rideMoment,
	rollEncounterFor,
	rollWildHat,
	rollSkyEncounter,
	spawnPoint,
	startBattle,
	startDoctorVisit,
	step,
	surroundings,
	takeOff,
	isTallyDay,
	tallyDay,
	tileAtWorld,
	tileRealm,
	travel,
	tripMoment,
	type AnimalBook,
	type BadgeCounts,
	type BadgeMoment,
	type BadgeProgress,
	type ChartStay,
	type LandId,
	type LandStay,
	type Quest,
	type QuestOffer,
	type AnimalInstance,
	type Authority,
	type BattleEvent,
	type BattleIntent,
	type BattleState,
	type Direction,
	type DoctorIntent,
	type DoctorState,
	type Flight,
	type SpeciesRef,
	type GameEvent,
	type GridPos,
	type Intent,
	type ItemId,
	type KnockOutOptions,
	type Landing,
	type Line,
	type LineKey,
	type MatchSide,
	type PartyIntent,
	type PlayerActivity,
	type Realm,
	type SavedGame,
	type SkinSource,
	type Ski,
	type SkiMoved,
	type BuggyMoved,
	type Tally,
	type Tile,
	type WorldStay
} from '@mathgame/engine';

/**
 * World 1's seed: the world every game was played in before worlds had
 * numbers, where a throwaway game (`?new`, `?party=`, …) is played, and the
 * title's backdrop with no saved game.
 */
export const WORLD_SEED = WORLD_ONE_SEED;

/**
 * Salts keep the per-step encounter roll, the bird's roll over each tile
 * flown, a cast's roll at a fishing hole, the wild animal's hat, the battle seed and the doctor's
 * seed apart from each other and from
 * world generation, which also hashes the world seed. The sky has a salt of
 * its own, so a flight's tiles never draw from a walk's stream.
 */
const ENCOUNTER_SALT = hashString('encounter');
const SKY_SALT = hashString('sky');
const BATTLE_SALT = hashString('battle');
const DOCTOR_SALT = hashString('doctor');
const CHEST_SALT = hashString('chest-puzzle');
const QUEST_SALT = hashString('quest');
const FISHING_SALT = hashString('fishing');
const HAT_SALT = hashString('wild-hat');

/** The closing line of a battle won, and of one run from, by where it was fought. */
const CLOSING_WON = {
	land: 'battle.closing.won',
	water: 'battle.closing.wonSea',
	air: 'battle.closing.wonAir'
} as const satisfies Record<Realm, LineKey>;
const CLOSING_FLED = {
	land: 'battle.closing.fled',
	water: 'battle.closing.fledSea',
	air: 'battle.closing.fledAir'
} as const satisfies Record<Realm, LineKey>;

export interface LocalAuthorityOptions {
	/**
	 * Start with this party instead of the land's first starter: the `?party=` URL
	 * switch, for looking at screens that need a bigger or hurt party. Every
	 * animal must be valid (a catalog species, HP in `0..maxHp`, unique ids),
	 * as many as it likes. The game starts with it in species bundles
	 * (`bundled`), and nicknames are cleaned on the way in, like a rename.
	 */
	party?: readonly AnimalInstance[];
	/**
	 * Start with this many tokens instead of none: the `?tokens=` URL switch,
	 * for looking at the doctor's shop. A whole number.
	 */
	tokens?: number;
	/**
	 * What the doctor's shop sells, instead of the catalog's items on sale:
	 * the `?shop` URL switch (every item), for looking at the shop before an
	 * item is on sale. Only in a game that is saved nowhere.
	 */
	shop?: readonly ItemId[];
	/**
	 * Start owning these items: the `?items=` URL switch, for looking at what
	 * an item does without buying it. Only in a game that is saved nowhere.
	 */
	items?: readonly ItemId[];
	/**
	 * Every land open and unlocked: the `?lands` URL switch, for flying to a
	 * land not built yet (#191's steps), in a game that is saved nowhere.
	 */
	lands?: boolean;
	/**
	 * Start in this land instead of Nordland: the `?land=arctic` URL switch,
	 * which opens every land as `lands` does, for looking at a land's animals
	 * at home there (`?party=` is then that land's party), in a game that is
	 * saved nowhere. Nordland, never visited, has no party of the kid's.
	 */
	land?: LandId;
	/**
	 * The world a new game from the title starts in, its home: by default one
	 * picked at random from 2 to 9999, so strangers don't all start in one
	 * world ([[PRODUCT]] §4 "Starting out"). Tests pin it.
	 */
	homeWorld?: () => number;
	/**
	 * Start owning these skins: the `?skins` URL switch, for looking at the
	 * wardrobe and the trainer in them. Only in a game that is saved nowhere.
	 */
	skins?: readonly string[];
	/** Start wearing these, a skin id by slot (`?skins=crown,tuxedo`). Only in a game that is saved nowhere. */
	outfit?: Readonly<Record<string, string>>;
	/** Start with this quest under way (`?quest=`). Only in a game that is saved nowhere. */
	quest?: Quest | null;
	/**
	 * Every wild animal wears this hat, until the kid owns it: the `?hat=` URL
	 * switch, to look at one without walking for it. Only in a game that is saved nowhere.
	 */
	wildHat?: string;
	/**
	 * Win these skins, one after the other, as a new game starts: the `?prize`
	 * URL switch, for looking at the prize card over the world. Only in a game
	 * that is saved nowhere.
	 */
	prizes?: readonly string[];
	/**
	 * The day it is at the start, `YYYY-MM-DD`, as a `day` intent would tell
	 * it: what the badges count the days played by (`tallyDay`). The host
	 * tells it with `day` intents (`badges/day.ts`); tests pin it here.
	 */
	today?: string;
}

/** How a session begins: a saved game to pick up, or a new game when absent. */
export interface StartOptions {
	game?: SavedGame;
}

/**
 * The single-player authority: applies the rules in-process and emits events.
 *
 * Every single-player rule runs here, in the browser, for every player,
 * guests and account holders alike: walking, encounters, wild battles,
 * catching, the doctor, the shop, tools, the boat, travelling between worlds
 * ([[DECISIONS]] § Multiplayer). The server decides only what two players
 * share (who is where, friendly matches), never through this class. So: keep
 * game rules in the engine, keep this class thin, and never let the renderer
 * or UI reach past it.
 *
 * Everything random here is seeded from the world seed and the number of
 * completed steps, so a session replays from `(seed, intents)`. The
 * exceptions are the id an animal gets when it is caught, which must be
 * unique across sessions and is therefore minted, not derived, the home
 * world a new game is given, picked at random so strangers spread out, and
 * the day a puzzle is solved on, which counts the days played for a badge.
 *
 * The whole game fits in a `SavedGame`: `snapshot()` takes one at any moment,
 * a battle included, and `start({ game })` picks it up again, so a save
 * continues the same step count, and a battle the same intents, as if the
 * page had never reloaded.
 *
 * Until a game is under way (the title), it takes one intent, `new-game`,
 * and ignores the rest; `leave-game` goes back there. So nothing walks,
 * rolls an encounter or changes behind the title.
 */
export class LocalAuthority implements Authority {
	private listeners = new Set<(e: GameEvent) => void>();
	private readonly playerId = 'local';
	/** The player's name (`checkName`'s), or null until they have chosen one. Saved with the game. */
	private name: string | null = null;
	/** The world the game began in. Saved with the game. */
	private home = FIRST_WORLD;
	/** The world the player is in; `seed` is its generator seed, and `pos`, `facing` and `edits` are its. */
	private world = FIRST_WORLD;
	/**
	 * The land the player is in ([[PRODUCT]] §4 "Lands"): the seed is
	 * `landSeed(land, world)`, and the party, tokens, items, position, facing,
	 * cleared tiles and worlds left behind are this land's. Saved with the game.
	 */
	private land: LandId = FIRST_LAND;
	/** The lands left behind, as they were left (`fly`). Saved with the game. */
	private lands: readonly LandStay[] = [];
	/** The lands unlocked (`unlockLands`). Saved with the game. */
	private unlocked: readonly string[] = [FIRST_LAND];
	private seed = WORLD_SEED;
	private spawn: GridPos = { x: 0, y: 0 };
	private pos: GridPos = { x: 0, y: 0 };
	/**
	 * The way the player faces, as the client shows it: `down` in a new game
	 * (the saved facing in a restored one), then the direction of every
	 * move, walked or blocked, and of every place the player is put.
	 * `interact` talks to a doctor only when this faces a tent.
	 */
	private facing: Direction = 'down';
	private party: AnimalInstance[] = [];
	/** The tokens the doctor gave, less what the shop took. Saved with the game. */
	private tokens = 0;
	/** The ids of the items the player owns (`hasItem`). Saved with the game. */
	private items: string[] = [];
	/**
	 * Puzzles the player has solved: one more for every right answer, in a
	 * battle, at the doctor or in a friendly match (`countSolved`). Saved with
	 * the game, and it goes along to every world.
	 */
	private solved = 0;
	/**
	 * The puzzle record: every answer judged, right or wrong, under its topic,
	 * in a battle, at the doctor or in a friendly match (`recordAnswers`), a
	 * wild battle's in its latest answers too. Saved with the game; a wild
	 * battle's hits read it as it starts (`topicBonus`).
	 */
	private puzzles: PuzzleRecord = {};
	/**
	 * The animal book: every species seen, caught and set free in this game,
	 * in every world (`animals/book.ts`). Grows at the event that shows an
	 * animal: a wild battle's start, a leash throw that lands, and a
	 * hand-over at the druid's answered right. Saved with the game.
	 */
	private book: AnimalBook = EMPTY_BOOK;
	/**
	 * The tiles cleared in this world, by the player (`mine`) and by the others
	 * (`shared`): the world is the seed's, as they all left it
	 * (`editedTileAt`). Every rule reads this one; `joinEdits` keeps it.
	 */
	private edits = WorldEdits.none;
	/** The treasure chests the kid touched, in every world (`chests/marks.ts`). Saved with the game. */
	private chests: readonly string[] = [];
	/** The chests of this world somebody opened, as the server said (`share-chests`). */
	private chestsOpened: ReadonlySet<string> = new Set();
	/** The visit to a treasure chest under way, or null. */
	private chest: { visit: number; state: ChestState } | null = null;
	/** Visits to chests this page has seen begin: what numbers them. */
	private chestVisits = 0;
	/** The prompt the last chest visited asked, which the next one tried first does not ask again. */
	private chestAsked: string | undefined;
	/** What the player cleared with a tool in this world. Saved with the game. */
	private mine = WorldEdits.none;
	/** What others cleared here, as the server said (`share-clearings`), without the player's own. */
	private shared = WorldEdits.none;
	/** What others cleared in the worlds left lately (`fitShared`). Saved with the game. */
	private sharedElsewhere: readonly PlaceEdits[] = [];
	/** `savedShared`'s last answer, and what it was made from. */
	private fittedShared: { from: readonly unknown[]; places: PlaceEdits[] } | null = null;
	/**
	 * The worlds the player has been to and left, the one left most recently
	 * first: where they stood and what they cleared in each (`travel`). Saved
	 * with the game.
	 */
	private worlds: readonly WorldStay[] = [];
	/**
	 * What this land's map has charted of this world (`Chart`): it grows round
	 * the player wherever they go while they own the map (`chartAlong`).
	 * Saved with the game.
	 */
	private chart = Chart.none;
	/**
	 * Every other world's chart, in every land, the one left most recently
	 * first (`ChartStay`), within the save's budget (`fitCharts`). Saved with
	 * the game.
	 */
	private charts: readonly ChartStay[] = [];
	/**
	 * Completed steps in this game, in every world, saved with it. Keys the
	 * encounter roll and the battle and doctor seeds, with the world's seed.
	 */
	private steps = 0;
	/** The completed steps of this game, in every world: what the account card counts. */
	get stepsTaken(): number {
		return this.steps;
	}
	/** Doctor visits opened in this game, saved with it, so a later visit at the same step asks new puzzles. */
	private visits = 0;
	/**
	 * The battle in progress, with the seed every intent of it is applied
	 * with; `fished` when it began with a bite at a fishing hole (catching
	 * that animal is a badge). Not saved: a battle picked up from a save was
	 * fished when it is fought in the water while the kid stands on a tile
	 * that is not, which only a bite through the ice allows (`readBattle`).
	 */
	private battle: { state: BattleState; seed: number; fished?: boolean } | null = null;
	/**
	 * The flight in progress (the glider), from `take-off` to landing. While it
	 * lasts, `pos` is the tile the glider is over, and nothing but `glide` and
	 * `land` is taken. Never saved: `snapshot` lands it (`landFlight`), which is
	 * where a reload finds the kid.
	 */
	private flight: Flight | null = null;
	/**
	 * The kid's speed on skis (`skiMove`): the way they hold and how long they
	 * have held it. Never saved: a reload, like anything but a held arrow,
	 * stands them still.
	 */
	private ski: Ski | null = null;
	/** How many more tugs the quicksand under the kid takes (`world/quicksand.ts`), 0 when they are free. Never saved. */
	private sunk = 0;
	/** The step count when a cactus last pricked the lead: none pricks again until it has moved on. Never saved. */
	private prickedAt: number | null = null;
	/**
	 * The wild bird following the flight down (`bird-follows`), whose battle in
	 * the air starts as the kid lands; at most one a flight. Never saved as
	 * such: `snapshot` lands the flight and starts its battle.
	 */
	private chaser: AnimalInstance | null = null;
	/**
	 * The id minted for a bird noticing the glider on a step: a save made in
	 * the air, which lands the flight ahead of time, and the landing itself
	 * meet the same bird on the same step, and give it the same id. Kept for
	 * one game only: a game started again counts its steps again, and a bird
	 * it meets is another animal.
	 */
	private minted: { steps: number; id: string } | null = null;
	/**
	 * A game is under way: from `start` or an accepted `new-game` until
	 * `leave-game`. Without one there is nothing to act on but `new-game`.
	 */
	private started = false;
	/**
	 * The doctor visit in progress: its number (every event of it carries
	 * that) and its seed, which like the battle's never leaves here. Not
	 * saved: a reload closes the visit, and what it healed is in the party.
	 */
	private doctor: { visit: number; state: DoctorState; seed: number } | null = null;
	/**
	 * The last step of each friendly match counted (`match-answers`), by the
	 * match's id, so no step counts twice. Not saved: after a reload the
	 * server sends a match picked up without the steps already sent.
	 */
	private readonly matchSteps = new Map<string, number>();
	/**
	 * The badges earned (`earnBadges`), by id, in the order earned, ids this
	 * build lacks kept as they are. Saved with the game; it only grows.
	 */
	private badges: readonly string[] = [];
	/** What the game counts for the badges alone (`badges/tally.ts`). Saved with the game. */
	private tally: Tally = EMPTY_TALLY;
	/**
	 * The druid's Christmas calendar doors opened, as their dates
	 * (`doorDate`), every year's. Saved with the game; it only grows.
	 */
	private doors: readonly string[] = [];
	/**
	 * The skins the kid owns, by id, in the order won, ids a later build
	 * added among them as kept. Saved with the game; it only grows.
	 */
	private skins: readonly string[] = [];
	/** What the trainer wears, a skin id by slot, a later build's slots kept as they are. Saved with the game. */
	private outfit: Readonly<Record<string, string>> = {};
	/** The druid's quest (`doctor/quest.ts`), under way or the last one done. Saved with the game. */
	private quest: Quest | null = null;
	/**
	 * The firsts that happened during the intent being applied
	 * (`badges/moments.ts`), handed to `earnBadges` at its end (`award`).
	 */
	private moments: BadgeMoment[] = [];
	/** The ladders' numbers as last told (`welcome`, `badges-changed`), so a change is told once. */
	private counts: BadgeCounts = {};
	/**
	 * The day it is on the kid's calendar, as the host last told it (`day`),
	 * or null before it has: a puzzle solved then counts no day.
	 */
	private today: string | null;

	constructor(private readonly options: LocalAuthorityOptions = {}) {
		this.today = isTallyDay(options.today) ? options.today : null;
	}

	/**
	 * Begin a game: a new one, or `options.game` from a save. Emits `welcome`,
	 * then `battle-started` if the save was taken mid-battle.
	 */
	start(options: StartOptions = {}): void {
		this.run(options.game ?? this.newGame(), options.game === undefined);
	}

	/** Run `game` from where it stands; `isNew` when it begins here rather than from a save. */
	private run(game: SavedGame, isNew: boolean): void {
		this.name = game.name;
		this.home = game.home;
		this.world = game.world;
		this.land = game.land;
		this.lands = game.lands.map(copyLand);
		this.seed = landSeed(game.land, game.world);
		this.spawn = spawnPoint(this.seed);
		this.pos = { x: game.pos.x, y: game.pos.y };
		this.facing = game.facing;
		this.steps = game.steps;
		this.visits = game.visits;
		// A party from outside (`?party=`, a save) enters through the engine's
		// name cleaning, like a rename: the party only ever holds cleaned
		// nicknames, so every screen can show one as stored.
		this.party = game.party.map(withCleanNickname);
		this.tokens = game.tokens;
		this.items = [...game.items];
		this.solved = game.solved;
		this.puzzles = game.puzzles;
		// Every animal the kid has was caught (a starter counts), and a battle in progress was
		// met: whatever the game handed in says (a `restoreGame`'s says so already).
		this.book = recordParty(bookOf(game.seen, game.caught, game.freed, game.told), this.party);
		if (game.battle) this.book = recordBattle(this.book, game.battle);
		this.mine = WorldEdits.decode(game.edits);
		this.shared = sharedAt(game.shared, game.land, game.world).minus(this.mine);
		this.sharedElsewhere = game.shared;
		this.chests = [...game.chests];
		this.chestsOpened = new Set();
		this.chest = null;
		this.joinEdits();
		this.stepOffChest();
		this.worlds = game.worlds.map(copyStay);
		const charted = game.charts.find((c) => c.land === game.land && c.world === game.world);
		this.chart = charted ? Chart.decode(charted.cells) : Chart.none;
		this.charts = game.charts.filter((c) => c !== charted).map(copyChart);
		// Within the budget from the start, whatever the save held (a hand-edited one may hold more).
		const fitted = fitCharts(
			{ land: this.land, world: this.world, chart: this.chart, near: this.pos },
			this.charts
		);
		this.chart = fitted.chart;
		this.charts = fitted.others;
		// A game picked up with the map charts round where it stands: the welcome brings it.
		this.chartAlong([this.pos], false);
		this.unlocked = unlockLands(game.unlocked, this.book.caught);
		this.battle = null;
		this.doctor = null;
		this.flight = null;
		this.ski = null;
		this.chaser = null;
		this.minted = null;
		this.started = true;
		this.tally = game.tally;
		this.doors = [...game.doors];
		this.skins = [...game.skins];
		this.outfit = { ...game.outfit };
		// Its skin may have been won on an older build, which knows no quests.
		this.quest = keepPrize(game.quest, this.skins, this.luck());
		this.moments = [];
		// A game picked up is given every badge it already holds, quietly, and a battle it is in
		// was begun: a new game's come after its welcome, celebrated (`award`).
		const quiet = isNew
			? { earned: game.badges, fresh: [] }
			: earnBadges(game.badges, this.progress(), this.battleMoments(game.battle));
		this.badges = [...quiet.earned];
		this.counts = badgeCounts(this.progress());
		this.emit({
			type: 'welcome',
			playerId: this.playerId,
			name: this.name,
			world: this.world,
			land: this.land,
			unlocked: [...this.unlocked],
			home: this.home,
			seed: this.seed,
			pos: { ...this.pos },
			facing: this.facing,
			party: this.partyCopy(),
			tokens: this.tokens,
			items: [...this.items],
			solved: this.solved,
			puzzles: this.puzzles,
			seen: [...this.book.seen],
			caught: [...this.book.caught],
			freed: [...this.book.freed],
			told: [...this.book.told],
			newGame: isNew,
			edits: [...this.edits.encode()],
			chestsGone: [...this.chestsGone()],
			badges: [...this.badges],
			counts: this.counts,
			found: quiet.fresh.length,
			skins: [...this.skins],
			outfit: { ...this.outfit },
			quest: this.quest,
			chart: [...this.chart.encode()]
		});
		// On quicksand it holds as deep as ever: a reload is no way out of it, nor a trap.
		this.prickedAt = null;
		this.sinkHere();
		if (game.battle) {
			// The battle's seed is the one it started with: the steps have not moved since
			// (or `catchUp` moved it with them).
			const here = editedTileAt(this.seed, this.edits, this.pos.x, this.pos.y);
			const fished = game.battle.realm === 'water' && tileRealm(here.kind) !== 'water';
			this.battle = { state: game.battle, seed: this.battleSeed(), fished };
			this.emit({ type: 'battle-started', state: game.battle });
		}
		// Chests solved with no word yet on who was first: asked again.
		for (const chest of chestsAwaiting(this.chests)) this.emit({ type: 'chest-claim', chest });
		this.askStarter();
		if (isNew) {
			this.award();
			for (const skin of this.options.prizes ?? []) this.winSkin(skin, 'chest');
		}
	}

	/**
	 * The game as it stands, for a save. Mid-battle the party is the battle's,
	 * HP as it is now, and the battle comes too (its state, never its seed).
	 * A doctor visit is not saved; what it healed already is in the party.
	 *
	 * In the air it is the game as it will be once the kid comes down if they
	 * let go now (`landFlight`: on the landing tile, every tile to it a step,
	 * a tree or a rock there cleared), exactly what `land` would leave: with a
	 * bird following, or one noticing the glider on the way down, its battle
	 * in the air under way. So a save never holds a flight: a reload lands the
	 * kid by the landing rule (and a reload is no escape from a bird). A page
	 * on an older build, which knows no flying, finds them on ground they can
	 * stand on; with a bird's battle in the save it knows no battle in the air
	 * either, so it reads the save as a newer build's and leaves it be.
	 */
	snapshot(): SavedGame {
		const flight = this.flight;
		const down = flight ? this.comingDown(flight) : null;
		const landing = down?.landing ?? null;
		// A bird following the flight down: its battle starts as the kid lands.
		const bird = down?.bird ?? null;
		const air = bird
			? startBattle(this.party, bird, {
					realm: 'air',
					bonus: topicBonus(this.puzzles),
					// The hat it will wear once the kid lands: the roll of the step they land on.
					hat: this.wildHat(
						landing && flight ? this.steps + landing.flown - flight.flown : this.steps
					)
				})
			: null;
		const battle = this.battle ? this.battle.state : air;
		const party = battle ? battle.party : this.party;
		const book = air ? recordBattle(this.book, air) : this.book;
		const edits = landing?.cleared
			? this.mine.with(landing.cleared.pos).trimmedAround(landing.pos).edits
			: this.mine;
		const fitted = landing?.cleared
			? this.fitted(edits)
			: { worlds: this.worlds, lands: this.lands };
		return {
			name: this.name,
			home: this.home,
			world: this.world,
			pos: landing ? { ...landing.pos } : { ...this.pos },
			facing: this.facing,
			steps: landing && flight ? this.steps + landing.flown - flight.flown : this.steps,
			visits: this.visits,
			party: party.map((a) => ({ ...a })),
			tokens: this.tokens,
			items: [...this.items],
			solved: this.solved,
			puzzles: this.puzzles,
			seen: [...book.seen],
			caught: [...book.caught],
			freed: [...book.freed],
			told: [...book.told],
			battle,
			edits: [...edits.encode()],
			worlds: fitted.worlds.map(copyStay),
			land: this.land,
			lands: fitted.lands.map(copyLand),
			unlocked: [...this.unlocked],
			badges: [...this.badges],
			tally: this.tally,
			doors: [...this.doors],
			skins: [...this.skins],
			outfit: { ...this.outfit },
			quest: this.quest,
			// Coming down from a flight, the map has charted round the landing tile too.
			charts: this.savedCharts(landing ? this.charted([landing.pos]) : this.chart),
			chests: [...this.chests],
			shared: this.savedShared(landing?.pos ?? this.pos)
		};
	}

	/** The charts as a save holds them: this world's `chart` first (once it holds anything), then the others. */
	private savedCharts(chart: Chart): ChartStay[] {
		const here: ChartStay[] = chart.empty
			? []
			: [{ land: this.land, world: this.world, cells: [...chart.encode()] }];
		return [...here, ...this.charts.map(copyChart)];
	}

	/** This world's chart with every place in `places` charted round, when this land's map is owned. */
	private charted(places: readonly GridPos[]): Chart {
		return hasItem({ items: this.items }, 'map') ? this.chart.along(places) : this.chart;
	}

	/**
	 * The map charts round every place in `places` (where a move went, tile by
	 * tile; where the player was put or came down; where they stand when the
	 * map is bought), while this land's map is owned. What grew is told
	 * (`charted`) unless `tell` is false (the `welcome` or `travelled` about
	 * to be sent carries the whole chart), and every chart stays within the
	 * save's budget (`fitCharts`). When that budget cuts this world's chart
	 * back, the whole chart is told (`whole`), so the page forgets what the
	 * save forgot.
	 */
	private chartAlong(places: readonly GridPos[], tell = true): void {
		const grown = this.charted(places);
		if (grown === this.chart) return;
		this.keepCharts(grown, this.charts, tell);
	}

	/**
	 * This world's chart is `grown` now, and the others' `others`: within the
	 * save's budget (`fitCharts`), and what changed told (`charted`) unless
	 * `tell` is false: what grew, or all of it when the budget cut it back.
	 */
	private keepCharts(grown: Chart, others: readonly ChartStay[], tell: boolean): void {
		const before = this.chart;
		const fitted = fitCharts(
			{ land: this.land, world: this.world, chart: grown, near: this.pos },
			others
		);
		this.chart = fitted.chart;
		this.charts = fitted.others;
		if (!tell || this.chart === before) return;
		if (fitted.chart !== grown) {
			const cells = [...fitted.chart.encode()];
			this.emit({ type: 'charted', playerId: this.playerId, cells, whole: true });
			return;
		}
		const cells = this.chart.since(before);
		if (cells.length > 0) this.emit({ type: 'charted', playerId: this.playerId, cells });
	}

	/**
	 * Another tab of this game walked further, and the save this page carries
	 * on from has its counts: raise this page's to them, so its next
	 * encounters and doctor puzzles follow on instead of repeating, and the
	 * next save keeps them. Never lowers a count. The badges the other tab
	 * earned join this page's (a walk earns some), so none is lost.
	 *
	 * A doctor visit in progress keeps its number and seed, fixed when it
	 * opened. A battle in progress is keyed on the step count from here on,
	 * as a reload would key it from the save. (In practice a battle only gets
	 * here in the save right after it started, before its seed was used: only
	 * then can another tab's save hold the same progress with more steps.)
	 */
	catchUp(counts: {
		steps: number;
		visits: number;
		badges?: readonly string[];
		charts?: readonly ChartStay[];
	}): void {
		// Badges only grow: the other page's join this one's, after them, and are told
		// with the next telling, as a badge another page earned is no news here.
		const more = (counts.badges ?? []).filter((id) => !this.badges.includes(id));
		if (more.length > 0) {
			this.badges = [...this.badges, ...new Set(more)];
			this.counts = {};
		}
		if (counts.charts && counts.charts.length > 0) this.joinCharts(counts.charts);
		this.visits = Math.max(this.visits, counts.visits);
		if (counts.steps <= this.steps) return;
		this.steps = counts.steps;
		if (this.battle) this.battle.seed = this.battleSeed();
	}

	/**
	 * Another page's charts join this one's (a chart only grows): each world's
	 * cells together, a world only it charted after this page's own. What
	 * grew of this world's is told, as the map shows it.
	 */
	private joinCharts(stays: readonly ChartStay[]): void {
		let grown = this.chart;
		const others = [...this.charts];
		for (const stay of stays) {
			if (!isChartText(stay.cells)) continue;
			if (stay.land === this.land && stay.world === this.world) {
				grown = grown.with(stay.cells);
				continue;
			}
			const i = others.findIndex((o) => o.land === stay.land && o.world === stay.world);
			if (i < 0) {
				others.push(copyChart(stay));
				continue;
			}
			const joined = Chart.decode(others[i]!.cells).with(stay.cells);
			others[i] = { land: stay.land, world: stay.world, cells: [...joined.encode()] };
		}
		this.keepCharts(grown, others, true);
	}

	/**
	 * A throwaway game in World 1, with the `?party=` party, in bundles, when
	 * there is one, the `?tokens=` tokens and the `?items=` items. Its animal
	 * book holds its party.
	 */
	private newGame(): SavedGame {
		const land = this.options.land ?? FIRST_LAND;
		const started = newGame(FIRST_WORLD, { ...defaultStarter(land), id: mintId() });
		const game = {
			...started,
			// A throwaway game in another land (`?land=`) starts at that land's spawn.
			land,
			pos: land === FIRST_LAND ? started.pos : spawnPoint(landSeed(land, FIRST_WORLD)),
			tokens: this.options.tokens ?? getLand(land).arrivalMoney,
			items: [...(this.options.items ?? [])],
			skins: [...(this.options.skins ?? [])],
			outfit: { ...this.options.outfit },
			quest: this.options.quest ?? null,
			unlocked: this.options.lands || land !== FIRST_LAND ? [...LAND_IDS] : [FIRST_LAND]
		};
		// A `?party=` brings only the animals of the land the game starts in, as every land's
		// party is its own; with none of them (or an empty one), the land's starter, as without.
		const own = new Set(getLand(land).species);
		const animals = (this.options.party ?? []).filter((a) => own.has(a.speciesId));
		if (!animals.length) return game;
		const party = bundled(animals).map((a) => ({ ...a }));
		const book = recordParty(EMPTY_BOOK, party);
		return {
			...game,
			party,
			seen: [...book.seen],
			caught: [...book.caught],
			freed: [...book.freed],
			told: [...book.told]
		};
	}

	dispatch(intent: Intent): void {
		this.moments = [];
		this.apply(intent);
		if (!this.started) return;
		this.keepQuest();
		this.award();
	}

	/** `intent`, applied by the rules. */
	private apply(intent: Intent): void {
		if (intent.type === 'new-game') {
			this.startNewGame(intent);
			return;
		}
		if (intent.type === 'day') {
			// Before a game and in any mode: the calendar is the host's to tell, never the clock's here.
			if (isTallyDay(intent.day)) this.today = intent.day;
			return;
		}
		if (!this.started) return;
		if (intent.type === 'leave-game') {
			// Only while exploring, as the pause menu is: a battle, a doctor visit or a
			// flight is finished first, so no way out of one opens through the title.
			if (!this.battle && !this.doctor && !this.chest && !this.flight) this.leave();
			return;
		}
		if (intent.type === 'party') {
			// In any mode: the engine is told what the player is doing and refuses
			// an edit outside explore itself.
			this.editParty(intent.intent);
			return;
		}
		if (intent.type === 'choose-name') {
			// In any mode: a game saved mid-battle asks for the name before it goes on.
			this.chooseName(intent.name);
			return;
		}
		if (intent.type === 'wear') {
			// In any mode: a look only, which changes nothing a battle or a visit decides.
			this.wear(intent.slot, intent.skin);
			return;
		}
		if (intent.type === 'wear-set') {
			// In any mode, as `wear`.
			this.wearSet(intent.set, intent.on);
			return;
		}
		if (intent.type === 'match-answers') {
			// In any mode: a right answer in a match is the kid's to keep, whatever else is up.
			this.countMatch(intent);
			return;
		}
		if (intent.type === 'met-player') {
			// In any mode: whoever the kid met, they met.
			this.moments.push('firsts.social-animal');
			return;
		}
		if (intent.type === 'share-clearings') {
			// In any mode: the world goes on round whatever the kid is doing.
			this.shareClearings(intent);
			return;
		}
		if (intent.type === 'share-chests') {
			this.shareChests(intent);
			return;
		}
		if (intent.type === 'chest-word') {
			this.hearChestWord(intent);
			return;
		}
		if (this.battle) {
			// Mid-battle there is no walking and no talking; only battle intents count.
			if (intent.type === 'battle') this.applyBattle(intent.intent);
			return;
		}
		if (this.doctor) {
			// At the doctor, walking waits until the visit ends; only doctor intents count.
			if (intent.type === 'doctor') this.applyDoctor(intent.intent);
			return;
		}
		if (this.chest) {
			// At a treasure chest too.
			if (intent.type === 'chest') this.applyChest(intent.intent);
			return;
		}
		if (this.flight) {
			// In the air only the flight goes on: no walking, talking, clearing, travelling
			// or going to anyone until the kid is down.
			if (intent.type === 'glide') this.glide(this.flight);
			else if (intent.type === 'land') this.comeDown(this.flight);
			return;
		}
		if (intent.type === 'pick-starter') {
			this.pickStarter(intent);
			return;
		}
		if (this.waiting()) {
			// Just flown in, with no animal of this land yet: the kid stays by the druid
			// they came down at until they pick one, and the druid still talks.
			if (intent.type === 'interact' && canTalkToDoctor(this.seed, this.pos, this.facing)) {
				this.visitDoctor();
			}
			return;
		}
		// Speed on skis is what a held arrow gives: anything else the kid does stands them still.
		if (intent.type !== 'move' && intent.type !== 'coast' && this.ski) {
			this.ski = null;
			// On quicksand they were speeding over, it takes hold.
			if (this.inBuggy()) this.sinkHere();
		}
		switch (intent.type) {
			case 'move':
				this.move(intent.dir);
				break;
			case 'coast':
				this.coastOn();
				break;
			case 'interact':
				this.interact();
				break;
			case 'go-to':
				this.goTo(intent.near);
				break;
			case 'travel':
				this.travel(intent.world);
				break;
			case 'take-off':
				this.takeOff();
				break;
			case 'battle':
			case 'doctor':
			case 'chest':
			case 'glide':
			case 'land':
				// Nothing to act in; the client is showing a result card, or a landing, or is stale.
				break;
		}
	}

	subscribe(listener: (e: GameEvent) => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	// --- the title -----------------------------------------------------------

	/**
	 * `new-game`: the title's choice. Only from the title, only a starter (the
	 * engine's `chooseStarter`, which also cleans its name), and a player's
	 * name that `checkName` takes, when there is one. The new game starts in
	 * its home world, picked for it (`homeWorld`), and its starter gets a
	 * fresh id like a caught animal.
	 */
	private startNewGame(choice: Intent & { type: 'new-game' }): void {
		if (this.started) {
			this.emit({ type: 'new-game-refused', reason: 'game-in-progress' });
			return;
		}
		const pick = chooseStarter(choice);
		if (!pick.ok) {
			this.emit({ type: 'new-game-refused', reason: pick.reason });
			return;
		}
		const named = choice.name === undefined ? null : checkName(choice.name);
		if (named && !named.ok) {
			this.emit({ type: 'new-game-refused', reason: 'not-a-name' });
			return;
		}
		const home = this.options.homeWorld?.() ?? randomHome();
		const starter = { ...pick.starter, id: mintId() };
		this.run(newGame(home, starter, named ? named.name : null), true);
	}

	/**
	 * `choose-name`: the player's name, as typed, for a game that asks for one
	 * (a save from before names). `checkName` keeps it tidy or says why not.
	 */
	private chooseName(raw: unknown): void {
		const named = checkName(raw);
		if (!named.ok) {
			this.emit({ type: 'name-refused', reason: named.reason });
			return;
		}
		this.name = named.name;
		this.emit({ type: 'name-chosen', playerId: this.playerId, name: named.name });
	}

	/**
	 * `leave-game`, while exploring: back to the title. The game stays as it
	 * stood, so `snapshot()` still holds it and `start` can pick it up again.
	 * Nothing is accepted after this but `new-game`.
	 */
	private leave(): void {
		this.started = false;
		this.emit({ type: 'game-left' });
	}

	// --- explore -----------------------------------------------------------

	private move(dir: Direction): void {
		// Walked, slid or blocked, the player turns to face the way they tried to go.
		this.facing = dir;
		if (this.sunk > 0) {
			this.tugFree(dir);
			return;
		}
		if (this.onSkis()) {
			const moved = skiMove(this.seed, this.edits, this.pos, dir, this.ski, this.gear());
			if (!moved) {
				// Anything in the way stops a kid on skis dead.
				this.ski = null;
				this.emit({ type: 'player-blocked', playerId: this.playerId, dir });
				this.pricked(dir);
				return;
			}
			this.skied(moved, dir, false);
			return;
		}
		if (this.inBuggy()) {
			const moved = buggyMove(
				this.seed,
				this.edits,
				this.pos,
				dir,
				this.ski,
				this.owns('sandboard')
			);
			if (!moved) {
				const fast = skiLevel(this.ski) > 0;
				this.ski = null;
				this.emit({ type: 'player-blocked', playerId: this.playerId, dir });
				this.pricked(dir);
				// Stopped dead on quicksand they were speeding over: it takes hold.
				if (fast) this.sinkHere();
				return;
			}
			this.skied(moved, dir, false);
			return;
		}
		this.ski = null;
		// The world as the player left it: a tree they chopped down is ground to walk
		// on; and with the boat the water is theirs too. On the ice the step slides on
		// until something stops it (`moveFrom`): one move, every tile of it a step, so
		// no save is ever taken halfway through a slide.
		const stepped = moveFrom(this.seed, this.edits, this.pos, dir, gearOf({ items: this.items }));
		if (!stepped) {
			this.emit({ type: 'player-blocked', playerId: this.playerId, dir });
			this.pricked(dir);
			return;
		}
		// Down a dune's steep side with the sandboard, it runs on past the foot.
		const boarding = this.owns('sandboard') && wentDownSlip(this.seed, this.edits, stepped);
		const moved = boarding ? boardOn(this.seed, this.edits, this.pos, dir, stepped) : stepped;
		const { path, tile } = moved;
		const next = path[path.length - 1]!;
		this.pos = next;
		this.steps += path.length;
		if (tileRealm(tile.kind) === 'land') {
			const ride = rideMoment({ items: this.items }, this.party);
			if (ride) this.moments.push(ride);
		}
		this.movedOver(path);
		const tiles = path.length > 1 ? { tiles: path.length } : {};
		const board = path.length > stepped.path.length ? { board: true as const } : {};
		this.emit({
			type: 'player-moved',
			playerId: this.playerId,
			pos: next,
			dir,
			...tiles,
			...board
		});
		this.chartAlong(path);
		this.sinkHere();

		// Only an encounter tile can start a battle, and the engine draws nothing
		// on any other: the ground around one is read only there. A slide is
		// rolled once, on the tile it ends on (the ice it crosses starts nothing).
		if (!isEncounterTile(tile.kind)) return;
		this.rollAt(tile, next);
	}

	/** The badges a move along `path` is a first of: a dune's steep side, a geyser's throw. */
	private movedOver(path: readonly GridPos[], jumped = false): void {
		const kinds = path.map(({ x, y }) => editedTileAt(this.seed, this.edits, x, y).kind);
		this.moments.push(...moveMoments(kinds, jumped));
	}

	/** The kid has come to stand where they are, however they got there: quicksand there takes hold of them. */
	private sinkHere(): void {
		const { kind } = editedTileAt(this.seed, this.edits, this.pos.x, this.pos.y);
		this.sunk = sinkInto(kind);
		if (this.sunk > 0) this.emit({ type: 'sank', playerId: this.playerId, tugs: this.sunk });
	}

	/** A move in quicksand: a tug, and no step. At none left the next move goes. */
	private tugFree(dir: Direction): void {
		const { left, carrier } = tug(this.sunk, this.party);
		this.sunk = left;
		const by = carrier === undefined ? {} : { carrier };
		this.emit({ type: 'sand-tugged', playerId: this.playerId, dir, left, ...by });
	}

	/**
	 * Walked into something, `dir`: a cactus pricks the lead (the engine's
	 * `prickAhead`), once until the kid takes another step.
	 */
	private pricked(dir: Direction): void {
		if (this.prickedAt === this.steps) return;
		const prick = prickAhead(
			this.seed,
			this.edits,
			this.pos,
			dir,
			{ items: this.items },
			this.party
		);
		if (!prick) return;
		this.prickedAt = this.steps;
		this.party = prick.party;
		const { animalId, lost, hp } = prick;
		this.emit({ type: 'cactus-pricked', playerId: this.playerId, animalId, lost, hp });
		this.emit({ type: 'party-changed', party: this.partyCopy() });
	}

	/** One encounter roll for a step that ended on `tile` at `pos`. */
	private rollAt(tile: Tile, next: GridPos): void {
		if (!isEncounterTile(tile.kind)) return;
		// One roll per completed step, keyed by the step count so a replayed walk
		// meets the same animals. The engine sizes it to the lead where the player
		// now stands (`leadIndex`: the first animal standing that can fight there,
		// out on the water one that swims), the one `startBattle` sends out first,
		// so choosing a lead changes what the grass holds; and with nobody standing
		// who can fight here nothing challenges the player (`rollEncounterFor`): a
		// team that needs the doctor walks to one in peace, and a boat with no
		// swimmer standing sails in peace.
		const rng = new Rng(hashInts(this.seed, ENCOUNTER_SALT, this.steps));
		const site = {
			land: this.land,
			tile,
			pos: next,
			spawn: this.spawn,
			around: surroundings(this.seed, next)
		};
		const wild = rollEncounterFor(rng, site, this.party, this.book.caught, soughtOf(this.book));
		if (wild) this.beginBattle({ ...wild, id: mintId() }, tileRealm(tile.kind));
	}

	/** Whether the kid is on skis: they own them, and stand on land (in the boat they sail). */
	private onSkis(): boolean {
		if (!hasItem({ items: this.items }, 'skis')) return false;
		return tileRealm(editedTileAt(this.seed, this.edits, this.pos.x, this.pos.y).kind) === 'land';
	}

	/** Whether the kid drives the dune buggy: they own it, and stand on the ground. */
	private inBuggy(): boolean {
		return this.owns('buggy');
	}

	private owns(item: ItemId): boolean {
		return hasItem({ items: this.items }, item);
	}

	private gear(): ReturnType<typeof gearOf> {
		return gearOf({ items: this.items });
	}

	/**
	 * `coast`: the arrow let go at speed on skis. The kid glides on, a tile for
	 * each speed level (the engine's `coast`), and stands still after it. Not
	 * moving fast enough: nothing happens, and nothing is said.
	 */
	private coastOn(): void {
		const ski = this.ski;
		this.ski = null;
		if (ski && this.inBuggy()) {
			const moved = buggyCoast(this.seed, this.edits, this.pos, ski, this.owns('sandboard'));
			if (moved) this.skied(moved, ski.dir, true);
			else if (skiLevel(ski) > 0) this.sinkHere();
			return;
		}
		if (!ski || !this.onSkis()) return;
		const moved = coast(this.seed, this.edits, this.pos, ski, this.gear());
		if (moved) this.skied(moved, ski.dir, true);
	}

	/**
	 * A ski move made: the kid stands at its end, every tile a step, and only
	 * its last tile rolls an encounter, and only when it says so (deep snow
	 * flown over at top speed rolls none).
	 */
	private skied(moved: SkiMoved | BuggyMoved, dir: Direction, coasting: boolean): void {
		const { path, tile } = moved;
		const next = path[path.length - 1]!;
		this.pos = next;
		this.steps += path.length;
		this.ski = moved.ski;
		this.movedOver(path, 'jump' in moved);
		this.emit({
			type: 'player-moved',
			playerId: this.playerId,
			pos: next,
			dir,
			...(path.length > 1 ? { tiles: path.length } : {}),
			speeds: [...moved.speeds],
			...(coasting ? { coast: true as const } : {}),
			...('board' in moved ? { board: true as const } : {}),
			...('jump' in moved ? { jump: true as const } : {})
		});
		this.chartAlong(path);
		// Quicksand holds a kid who comes to it slowly; at top speed the buggy is over it and on.
		if (!('skimmed' in moved)) this.sinkHere();
		if (this.sunk > 0) this.ski = null;
		if (!moved.roll) return;
		this.rollAt(tile, next);
	}

	/**
	 * `go-to`, while exploring: beside another player, who the presence server
	 * says stands at `near`, on the engine's `arrivalSpot` in this world as the
	 * player left it, facing them. Not a step: the step count stays, so no
	 * encounter is rolled and the walk after it meets what it would have met.
	 * A spot that is no whole tile on the wire is no spot.
	 */
	private goTo(near: GridPos): void {
		const arrival =
			near && isWireCoord(near.x) && isWireCoord(near.y)
				? arrivalSpot(this.seed, near, this.edits, gearOf({ items: this.items }))
				: null;
		if (!arrival) {
			this.emit({ type: 'go-to-refused', reason: 'no-room' });
			return;
		}
		this.pos = { ...arrival.pos };
		this.facing = arrival.facing;
		this.emit({
			type: 'player-placed',
			playerId: this.playerId,
			pos: { ...arrival.pos },
			dir: arrival.facing
		});
		this.chartAlong([this.pos]);
		this.sinkHere();
		this.careForTeam();
	}

	/**
	 * The player was put somewhere without walking or flying there (beside a
	 * friend, in another world): a team that needs the doctor with no tent
	 * within reach of it, and no glider to fly out on, gets one, as after a
	 * battle lost there (the engine's `careFor`), and the client says so from
	 * `doctor.came`. Every other team stays as it is. A walk never leaves the
	 * ground a tent is reached over, and a glide can always be flown back, so
	 * only these ask, and never of a kid with the glider: a spot no tent is
	 * walked to from is reached by gliding in, and a doctor there would make
	 * a trip out and back a free heal (the adversarial review of #116). A
	 * loaded save never asks (`restoreGame`), so a reload is never a heal.
	 */
	private careForTeam(): void {
		const care = careFor(this.seed, this.pos, this.party, this.edits, this.rescue(this.realm()));
		if (!care.doctorCame) return;
		this.party = care.party;
		this.emit({ type: 'party-changed', party: this.partyCopy() });
		this.emit({ type: 'message', line: { key: 'doctor.came', params: {} } });
	}

	/**
	 * `travel`, while exploring: to world `to` (the engine's `travel`). The
	 * world left is remembered as the player leaves it; the world reached is
	 * picked up where they left it, or at its spawn on a first visit. The
	 * party, tokens, items, name and counts go along unchanged, and so does
	 * the land: lands and world numbers are two ways of going.
	 */
	private travel(to: unknown): void {
		const trip = travel(
			{
				world: this.world,
				pos: this.pos,
				facing: this.facing,
				edits: this.mine,
				worlds: this.worlds
			},
			to,
			{
				home: this.home,
				items: this.items,
				land: this.land,
				shared: sharedAt(this.sharedElsewhere, this.land, Number(to))
			}
		);
		if (!trip.ok) {
			this.emit({ type: 'travel-refused', reason: trip.reason });
			return;
		}
		const here = trip.whereabouts;
		const moment = tripMoment(this.world, here.world, this.home);
		if (moment) this.moments.push(moment);
		const left = { land: this.land, world: this.world, pos: this.pos };
		this.world = here.world;
		this.seed = landSeed(this.land, here.world);
		this.spawn = spawnPoint(this.seed);
		this.pos = { x: here.pos.x, y: here.pos.y };
		this.facing = here.facing;
		this.worlds = here.worlds.map(copyStay);
		this.swapEdits(left, here.edits);
		this.stepOffChest();
		this.swapChart(left);
		this.emit({
			type: 'travelled',
			playerId: this.playerId,
			world: this.world,
			land: this.land,
			seed: this.seed,
			pos: { ...this.pos },
			facing: this.facing,
			edits: [...this.edits.encode()],
			chestsGone: [...this.chestsGone()],
			firstVisit: trip.firstVisit,
			chart: [...this.chart.encode()]
		});
		this.sinkHere();
		this.careForTeam();
	}

	/** Where the player is: up in the air with the glider, out on the water in the boat, or on land. */
	private realm(): Realm {
		if (this.flight) return 'air';
		return tileRealm(editedTileAt(this.seed, this.edits, this.pos.x, this.pos.y).kind);
	}

	/**
	 * What the knock-out rule needs to know of the kid, `realm` where the battle
	 * was or where they stand: the boat for the way to a tent, and the glider,
	 * which flies them out of anywhere, so no doctor comes to them.
	 */
	private rescue(realm: Realm): KnockOutOptions {
		const owner = { items: this.items };
		return { gear: gearOf(owner), realm, glider: hasItem(owner, 'glider') };
	}

	// --- the glider ----------------------------------------------------------

	/**
	 * `take-off`, while exploring: up in the air the way the player faces, with
	 * the engine's `takeOff` (the glider owned, and somewhere to land in the
	 * `GLIDE_TILES` ahead). From land or from the boat. Not a step.
	 */
	private takeOff(): void {
		const player = { pos: this.pos, facing: this.facing, items: this.items, outfit: this.outfit };
		const result = takeOff(this.seed, this.edits, player);
		if (!result.ok) {
			this.emit({ type: 'take-off-refused', playerId: this.playerId, reason: result.reason });
			return;
		}
		this.flight = result.flight;
		this.chaser = null;
		this.moments.push('firsts.thermal');
		const { from, dir, reach, traits } = result.flight;
		this.emit({ type: 'took-off', playerId: this.playerId, from: { ...from }, dir, reach, traits });
	}

	/**
	 * `glide`: one tile on, a step like any (the step count keys what comes
	 * after a flight, as after a walk). Nothing on the ground notices a kid up
	 * in the air, but a bird may notice the glider over the tile it enters
	 * (`skyRoll`) and follow it down. At the reach it goes no further: a glide
	 * past it is a landing there. The glide onto the reach does not land by
	 * itself, so the tile is flown over (and said to be, to the others) before
	 * it is landed on.
	 */
	private glide(flight: Flight): void {
		const next = glideOn(flight);
		if (next === flight) {
			this.comeDown(flight);
			return;
		}
		this.flight = next;
		this.pos = flightPos(next);
		this.steps += 1;
		this.emit({ type: 'glided', playerId: this.playerId, pos: { ...this.pos }, flown: next.flown });
		this.chartAlong([this.pos]);
		if (this.chaser) return;
		const bird = this.skyRoll(next, this.pos, this.steps);
		if (bird) this.follows(bird, this.pos, next.flown);
	}

	/**
	 * `land`, or the reach: down on the first tile from the one the glider is
	 * over that the player can stand on (`landFlight`), every tile flown on to
	 * it a step, and a tile a bird may notice the glider over, as a glide's
	 * (`comingDown`). A tree or a rock there is cleared with its tool as they
	 * touch down, and every world's cleared tiles share one budget, as after a
	 * chop. Then, with a bird following, its battle in the air: the landing
	 * always comes first.
	 */
	private comeDown(flight: Flight): void {
		const { landing, bird, noticed } = this.comingDown(flight);
		this.flight = null;
		this.steps += landing.flown - flight.flown;
		this.pos = { ...landing.pos };
		this.facing = flight.dir;
		const cleared = landing.cleared;
		const regrown = cleared ? this.clearOwn(cleared.pos) : [];
		// Noticed on the way down to the landing tile (a `land` sent early carries the flight on).
		if (bird && noticed) this.follows(bird, noticed.pos, noticed.flown);
		this.chaser = null;
		this.emit({
			type: 'landed',
			playerId: this.playerId,
			pos: { ...landing.pos },
			dir: flight.dir,
			flown: landing.flown
		});
		this.chartAlong([this.pos]);
		if (cleared) {
			const { pos, was, tool } = cleared;
			this.emit({ type: 'tile-cleared', playerId: this.playerId, pos, was, tool, regrown });
		}
		this.sinkHere();
		if (bird) this.beginBattle(bird, 'air');
	}

	/** Where `flight` comes down if the kid lets go now, in this world as they left it. */
	private landing(flight: Flight): Landing {
		return landFlight(this.seed, this.edits, flight, { items: this.items });
	}

	/**
	 * Letting go now: where `flight` comes down (`landing`), and the bird that
	 * follows it down, the one already following or one that notices the
	 * glider over a tile the flight enters on its way to the landing tile (each
	 * a step, each rolled as a glide's tile is, until one comes out), with
	 * where it noticed it. What `land` does and what a save in the air holds.
	 */
	private comingDown(flight: Flight): {
		landing: Landing;
		bird: AnimalInstance | null;
		noticed: { pos: GridPos; flown: number } | null;
	} {
		const landing = this.landing(flight);
		let bird = this.chaser;
		let noticed: { pos: GridPos; flown: number } | null = null;
		for (let flown = flight.flown + 1; bird === null && flown <= landing.flown; flown++) {
			const pos = flightTile(flight.from, flight.dir, flown);
			bird = this.skyRoll(flight, pos, this.steps + flown - flight.flown);
			if (bird) noticed = { pos, flown };
		}
		return { landing, bird, noticed };
	}

	/**
	 * The bird that notices the glider over `pos`, entered on step `steps`, or
	 * null: only while a bird stands in the team (the lead in the air: the
	 * engine's `leadIndex` in the air realm), from the table of the sky over
	 * that tile (`rollSkyEncounter`: one in twenty, whatever the lead and the
	 * ground, times what the flight's skin powers make of it: none with the
	 * jetpack), on the step's own stream, so a flight replays from its steps.
	 */
	private skyRoll(flight: Flight, pos: GridPos, steps: number): AnimalInstance | null {
		// Never worked out where the answer is always no: a save in the air asks for every tile left.
		if (flight.traits.birdNotice === 0) return null;
		const lead = this.party[leadIndex(this.party, 'air')];
		if (!lead) return null;
		const rng = new Rng(hashInts(this.seed, SKY_SALT, steps));
		const tile = tileAtWorld(this.seed, pos.x, pos.y);
		const site = {
			land: this.land,
			tile,
			pos,
			spawn: this.spawn,
			around: surroundings(this.seed, pos)
		};
		const bird = rollSkyEncounter(
			rng,
			site,
			getAnimal(lead.speciesId).tier,
			this.book.caught,
			soughtOf(this.book),
			flight.traits.birdNotice
		);
		if (!bird) return null;
		// One id per step a bird notices on, however often a save lands the flight ahead of time.
		if (this.minted?.steps !== steps) this.minted = { steps, id: mintId() };
		return { ...bird, id: this.minted.id };
	}

	/** A bird follows the glider down, from over `pos`, `flown` tiles out: say so. */
	private follows(bird: AnimalInstance, pos: GridPos, flown: number): void {
		this.chaser = bird;
		this.emit({
			type: 'bird-follows',
			playerId: this.playerId,
			speciesId: bird.speciesId,
			pos: { ...pos },
			flown
		});
	}

	// --- battle ------------------------------------------------------------

	private beginBattle(wild: AnimalInstance, realm: Realm, fished = false): void {
		this.ski = null;
		// The hits land by the record as the battle starts, and stay so to its end.
		const state = startBattle(this.party, wild, {
			realm,
			bonus: topicBonus(this.puzzles),
			hat: this.wildHat(this.steps)
		});
		this.battle = { state, seed: this.battleSeed(), fished };
		this.moments.push(...this.battleMoments(state));
		this.emit({ type: 'battle-started', state });
		// Met, from the moment the battle starts, however it ends.
		this.note(recordBattle(this.book, state));
	}

	/**
	 * The hat the wild animal of a battle that starts on step `steps` wears, or
	 * null (`rollWildHat`): on a stream of its own, so no other roll moves, and
	 * keyed by the step, so walking there again after a reload meets the same.
	 */
	private wildHat(steps: number): string | null {
		// Never the hat a quest under way promises: its last answer can come in this very
		// battle, and the catch would then win nothing.
		const taken = questActive(this.quest) ? [...this.skins, this.quest!.skin] : this.skins;
		const always = this.options.wildHat;
		if (always !== undefined) return taken.includes(always) ? null : always;
		return rollWildHat(new Rng(hashInts(this.seed, HAT_SALT, steps)), taken);
	}

	/** The seed of a battle that starts on the current step. */
	private battleSeed(): number {
		return hashInts(this.seed, BATTLE_SALT, this.steps);
	}

	private applyBattle(intent: BattleIntent): void {
		const battle = this.battle!;
		const { state, events } = applyBattleIntent(battle.state, intent, battle.seed);
		battle.state = state;
		this.emit({ type: 'battle-updated', state, events });
		this.count(countSolved(this.solved, events));
		this.recordPuzzles(recordAnswers(this.puzzles, events, { where: 'battle' }));
		// Caught, at the leash throw that lands.
		this.note(recordBattle(this.book, state, events));
		if (state.phase.kind !== 'ended') return;
		this.battle = null;
		this.endBattle(state, events, battle.fished === true);
	}

	/**
	 * Write the battle's result back into the world: HP lost stays lost, a
	 * caught animal joins the party (the engine's `joinParty`: at the end of
	 * its species' bundle, and there is no cap), and a lost battle leaves the
	 * player where they stood with the team as tired as it is, to walk to a
	 * doctor (the engine's knock-out rule, `knockOut`: only with no tent
	 * within reach does a doctor come and look after everyone here). The
	 * closing line is a copy key, with the wild animal, never words.
	 */
	private endBattle(state: BattleState, events: readonly BattleEvent[], fished: boolean): void {
		if (state.phase.kind !== 'ended') return;
		this.party = state.party.map((a) => ({ ...a }));
		const animal: SpeciesRef = { speciesId: state.opponent.speciesId };
		let line: Line;
		// Out on the water the wild animal swims home, or stays in the water, not the grass; up
		// in the air the bird flies home, or stays up in the sky.
		switch (state.phase.outcome) {
			case 'won':
				line = { key: CLOSING_WON[state.realm], params: { animal } };
				this.tally = addToTally(this.tally, 'wins');
				break;
			case 'fled':
				line = { key: CLOSING_FLED[state.realm], params: { animal } };
				break;
			case 'caught': {
				// The reducer always reports the caught animal on `ended`.
				const ended = events.find((e) => e.type === 'ended');
				const caught = ended?.type === 'ended' ? ended.caught : undefined;
				if (caught) {
					this.party = joinParty(this.party, caught);
					this.tally = addToTally(this.tally, 'catches');
					this.moments.push(...catchMoments(state.party[state.active], caught, fished));
				}
				line = { key: 'battle.closing.joined', params: { animal } };
				break;
			}
			case 'lost': {
				// Every animal that could fight here is tired, and stays so: the kid walks
				// to a doctor, by the paths they cleared, and over the water too with the
				// boat. With no tent within reach, and no glider to fly out on, a doctor comes
				// here instead. A battle in the air is lost where the glider came down, and
				// looked at from there.
				const out = knockOut(this.seed, this.pos, this.party, this.edits, this.rescue(state.realm));
				this.party = out.party;
				line = out.doctorCame
					? { key: 'doctor.came', params: {} }
					: { key: 'battle.closing.lost', params: {} };
				break;
			}
		}
		this.emit({ type: 'battle-ended', state });
		this.emit({ type: 'party-changed', party: this.partyCopy() });
		// The hat the caught animal wore is the kid's now; the animal joined without it.
		if (state.phase.outcome === 'caught' && state.hat !== undefined) {
			this.winSkin(state.hat, 'animal');
		}
		this.emit({ type: 'message', line });
	}

	// --- interact: a tent, a tree, a rock, an ice block, a fishing hole ----

	/**
	 * Enter/Space: whatever the player faces. A tent: talk to the doctor. A
	 * fishing hole: fish (`fish`). A tree, a rock or an ice block: clear it
	 * with its tool (the engine's `clearTile` checks the whole action), or,
	 * without the tool, say which one it takes. Anywhere
	 * else there is nothing to talk to, and the event says so without words:
	 * the client says how to find a doctor, in the player's language.
	 */
	private interact(): void {
		if (canTalkToDoctor(this.seed, this.pos, this.facing)) {
			this.visitDoctor();
			return;
		}
		const chest = chestAhead(this.seed, this.edits, this.pos, this.facing);
		if (chest) {
			this.visitChest({ land: this.land, world: this.world, ...chest });
			return;
		}
		const hole = holeAhead(this.seed, this.edits, this.pos, this.facing);
		if (hole) {
			this.fish(hole);
			return;
		}
		const mound = buriedNear(this.seed, this.edits, this.pos, this.facing);
		if (mound) {
			this.dig(mound);
			return;
		}
		const player = { pos: this.pos, facing: this.facing, items: this.items };
		const result = clearTile(this.seed, this.edits, player, step(this.pos, this.facing));
		if (result.ok) {
			const { pos, was, tool } = result.cleared;
			const regrown = this.clearOwn(pos);
			// The clearing badges are for trees, rocks and ice: a cactus pulled up is none of them.
			if (was !== 'cactus') this.tally = addToTally(this.tally, 'cleared');
			this.emit({ type: 'tile-cleared', playerId: this.playerId, pos, was, tool, regrown });
		} else if (result.reason === 'needs-tool' && result.kind && result.tool) {
			const { kind, tool } = result;
			this.emit({ type: 'tool-needed', playerId: this.playerId, kind, tool });
		} else {
			this.emit({ type: 'nothing-to-interact', playerId: this.playerId });
		}
	}

	/**
	 * The player cleared `pos`: one more of their own tiles, which share one
	 * budget over every world, this one's first. Answers the chunks that grew
	 * back for it. What others cleared in those goes too, so the page and the
	 * authority hold the same world; the server says it again on the way there.
	 */
	private clearOwn(pos: GridPos): ChunkRef[] {
		const { edits, regrown } = this.mine.with(pos).trimmedAround(this.pos);
		this.mine = edits;
		this.shared = this.shared.minus(edits).without(regrown);
		this.joinEdits();
		this.fitAround(this.mine);
		return regrown;
	}

	private joinEdits(): void {
		this.edits = this.mine.union(this.shared).withChests(this.chestsGone());
	}

	/** Where the player stood in every world they left. */
	private stands(): Stand[] {
		const of = (land: LandId, worlds: readonly WorldStay[]) =>
			worlds.map((w) => ({ land, world: w.world, pos: w.pos }));
		return [...of(this.land, this.worlds), ...this.lands.flatMap((l) => of(l.land, l.worlds))];
	}

	/**
	 * What others cleared, as a save holds it with the player at `near`. Every
	 * step saves, and in a busy world cutting the copy to its budget takes many
	 * milliseconds, so it is done again only when something it reads changed.
	 */
	private savedShared(near: GridPos): PlaceEdits[] {
		const { cx, cy } = chunkOf(near);
		const from = [this.shared, this.sharedElsewhere, this.worlds, this.lands, cx, cy];
		if (!this.fittedShared || from.some((v, i) => v !== this.fittedShared!.from[i])) {
			const here = { land: this.land, world: this.world, edits: this.shared, near };
			this.fittedShared = { from, places: fitShared(here, this.sharedElsewhere, this.stands()) };
		}
		return this.fittedShared.places.map((p) => ({ ...p, edits: [...p.edits] }));
	}

	/** From the world `left` to the one the player is in now, where they cleared `mine` themselves. */
	private swapEdits(left: { land: LandId; world: number; pos: GridPos }, mine: WorldEdits): void {
		// Read before the copies are cut to their budget, as `travel` read it to stand them there.
		const there = sharedAt(this.sharedElsewhere, this.land, this.world);
		this.sharedElsewhere = fitShared(
			{ ...left, edits: this.shared, near: left.pos },
			this.sharedElsewhere,
			this.stands()
		);
		this.mine = mine;
		this.shared = there.minus(mine);
		this.chestsOpened = new Set();
		this.joinEdits();
	}

	/**
	 * `share-clearings`: what others cleared here, as the server says, joined
	 * with what was known. It only opens the way, so it can come at any moment:
	 * nobody stands on a tree, and a glide's reach stays a place to land.
	 */
	private shareClearings(told: Intent & { type: 'share-clearings' }): void {
		if (told.land !== this.land || told.world !== this.world) return;
		if (!isEditsText(told.cleared)) return;
		const before = this.edits;
		this.shared = this.shared.union(WorldEdits.decode(told.cleared)).minus(this.mine);
		this.joinEdits();
		const seen = new Map(
			[...before.chunkRefs(), ...this.edits.chunkRefs()].map((c) => [`${c.cx},${c.cy}`, c])
		);
		const chunks = [...seen.values()].filter((c) => !before.sameChunk(this.edits, c.cx, c.cy));
		if (chunks.length === 0) return;
		const changed = new Set(chunks.map((c) => `${c.cx},${c.cy}`));
		this.emit({
			type: 'others-cleared',
			playerId: this.playerId,
			chunks,
			cleared: [...this.edits.filter((cx, cy) => changed.has(`${cx},${cy}`)).encode()],
			live: told.live
		});
	}

	/**
	 * Everything the player cleared themselves, in every world of every land:
	 * what the page tells the server, which shares it (`presence/terrain.ts`).
	 */
	get ownClearings(): PlaceEdits[] {
		const stays = (land: LandId, worlds: readonly WorldStay[]) =>
			worlds.map((w) => ({ land, world: w.world, edits: w.edits }));
		return [
			{ land: this.land, world: this.world, edits: this.mine.encode() },
			...stays(this.land, this.worlds),
			...this.lands.flatMap((l) => stays(l.land, l.worlds))
		].filter((place) => place.edits.length > 0);
	}

	// --- treasure chests ---------------------------------------------------

	/** The chests of this world that no longer stand for this kid: opened by anyone, or lost. */
	private chestsGone(): ReadonlySet<string> {
		const own = chestsSpent(this.chests, this.land, this.world).map((c) => chestKey(c.x, c.y));
		return new Set([...this.chestsOpened, ...own]);
	}

	/**
	 * A chest stands on the kid's own tile: a save from before there were
	 * chests, or a world left before then. They start on the tile below, which
	 * is always ground (`world/chests.ts`).
	 */
	private stepOffChest(): void {
		if (this.edits.hasChest(this.seed, this.pos.x, this.pos.y)) this.pos = step(this.pos, 'down');
	}

	/** The marks are `chests` now, or others opened some: say which chests are gone, when that changed. */
	private chestsNow(chests: readonly string[], opened = this.chestsOpened): void {
		const before = this.chestsGone();
		this.chests = chests;
		this.chestsOpened = opened;
		const gone = this.chestsGone();
		if (gone.size === before.size && [...gone].every((key) => before.has(key))) return;
		this.joinEdits();
		this.emit({ type: 'chests-changed', playerId: this.playerId, gone: [...gone] });
	}

	/**
	 * Enter facing a treasure chest: its puzzle, the one it asked before when
	 * the kid has tried it. The puzzle is kept from the moment it is seen, so
	 * looking and leaving draws no other.
	 */
	private visitChest(chest: ChestRef): void {
		const fate = chestFate(this.chests, chest);
		// Solved just before a reload: the word on who was first is a moment away.
		if (fate?.state === 'solved') return;
		// The name too, so two kids who walked as far to the same chest get puzzles of their own.
		const kid = hashString(this.name ?? '');
		const seed = hashInts(this.seed, CHEST_SALT, chest.x, chest.y, this.steps, kid);
		const state = startChestVisit(chest, fate, seed, this.puzzles, this.chestAsked);
		this.chestAsked = state.puzzle.prompt;
		this.chestVisits += 1;
		this.chest = { visit: this.chestVisits, state };
		this.chests = markChest(this.chests, chest, {
			state: 'trying',
			left: state.left,
			puzzle: state.drawn
		});
		this.emit({ type: 'chest-visit-started', visit: this.chestVisits, state });
	}

	/**
	 * An answer at the chest, or leaving it. A right one is solved, not yet
	 * won: `chest-claim` asks the host who was first, and `chest-word` says.
	 */
	private applyChest(intent: ChestIntent): void {
		const { visit, state: before } = this.chest!;
		const { state, events } = applyChestIntent(before, intent);
		if (state === before) return;
		this.chest = { visit, state };
		const { chest, drawn, left } = state;
		if (state.phase === 'solved') {
			this.chests = markChest(this.chests, chest, { state: 'solved', seed: drawn.seed });
		} else if (events.length > 0 && left > 0) {
			this.chests = markChest(this.chests, chest, { state: 'trying', left, puzzle: drawn });
		}
		if (events.length > 0) this.emit({ type: 'chest-visit-updated', visit, events, state });
		this.count(countSolved(this.solved, events));
		this.recordPuzzles(recordAnswers(this.puzzles, events, { where: 'chest' }));
		if (state.phase === 'solved') this.emit({ type: 'chest-claim', chest });
		if (state.phase !== 'ended') return;
		this.chest = null;
		if (left === 0) this.chestsNow(markChest(this.chests, chest, { state: 'gone' }));
		this.emit({ type: 'chest-visit-ended', visit, how: left === 0 ? 'gone' : 'left' });
	}

	/** The host's word on who opened a chest first (`chest-word`). Only a chest waiting for one listens. */
	private hearChestWord({ chest, word, by }: Intent & { type: 'chest-word' }): void {
		const fate = chestFate(this.chests, chest);
		if (fate?.state === 'owed') {
			// Opened with nobody to ask: the kid keeps what they won, whoever was first.
			if (word !== 'none') this.chests = markChest(this.chests, chest, { state: 'opened' });
			return;
		}
		if (fate?.state !== 'solved') return;
		const visit = this.chest && sameChest(this.chest.state.chest, chest) ? this.chest.visit : null;
		if (visit !== null) this.chest = null;
		const opened = markChest(this.chests, chest, { state: word === 'none' ? 'owed' : 'opened' });
		this.chestsNow(opened);
		if (word === 'taken') {
			if (visit !== null) this.endTaken(visit, by);
			return;
		}
		const seed = hashInts(landSeed(chest.land, chest.world), CHEST_SALT, fate.seed);
		const skin = drawSkin(new Rng(seed), this.skins);
		if (skin !== null) this.winSkin(skin, 'chest');
		else {
			this.tokens += CHEST_TOKENS;
			// A visit under way counts from its own purse, and hands it back.
			if (this.doctor) this.doctor.state = { ...this.doctor.state, tokens: this.tokens };
			this.emit({ type: 'belongings-changed', tokens: this.tokens, items: [...this.items] });
		}
		if (visit === null) return;
		const tokens = skin === null ? { tokens: CHEST_TOKENS } : {};
		this.emit({ type: 'chest-visit-ended', visit, how: 'opened', ...tokens });
	}

	/**
	 * `share-chests`: chests somebody opened here, as the server says. A kid
	 * still solving one of them has lost it; one who has solved it waits for
	 * the word on their own claim.
	 */
	private shareChests(told: Intent & { type: 'share-chests' }): void {
		if (told.land !== this.land || told.world !== this.world || !isEditsText(told.opened)) return;
		const opened = WorldEdits.decode(told.opened);
		const keys = new Set(this.chestsOpened);
		for (const p of opened.tiles()) keys.add(chestKey(p.x, p.y));
		// One the kid had tried is lost to them, whether they are at it or not.
		const at = this.chest;
		let marks = this.chests;
		for (const { x, y } of opened.tiles()) {
			const chest = { land: this.land, world: this.world, x, y };
			const tried = chestFate(marks, chest)?.state === 'trying';
			if (tried) marks = markChest(marks, chest, { state: 'opened' });
		}
		this.chestsNow(marks, keys);
		if (!at || at.state.phase !== 'solving') return;
		const { chest } = at.state;
		if (!opened.has(chest.x, chest.y)) return;
		this.chest = null;
		this.endTaken(at.visit, told.by);
	}

	private endTaken(visit: number, by: string | undefined): void {
		const name = by === undefined ? {} : { by };
		this.emit({ type: 'chest-visit-ended', visit, how: 'taken', ...name });
	}

	/** The chests opened with no server to ask: the page tells it when there is one. */
	get owedChests(): ChestRef[] {
		return chestsOwed(this.chests);
	}

	/**
	 * Enter at something buried: without the shovel, say it takes one; with it,
	 * up it comes (the engine's `findAt`, the same for whoever digs there and
	 * after any reload). A dig is a step of the count, as a cast is. Opals are
	 * the kid's at once, and an animal's battle starts at once; with nobody in
	 * the team to fight it, it only runs off.
	 */
	private dig(pos: GridPos): void {
		if (!hasItem({ items: this.items }, 'shovel')) {
			this.emit({ type: 'tool-needed', playerId: this.playerId, kind: 'buried', tool: 'shovel' });
			return;
		}
		this.steps += 1;
		this.moments.push('firsts.digging-claws');
		const find = findAt(this.seed, pos, this.spawn);
		const regrown = this.clearOwn(pos);
		this.emit({
			type: 'tile-cleared',
			playerId: this.playerId,
			pos,
			was: 'buried',
			tool: 'shovel',
			regrown
		});
		const ranOff = find.what === 'animal' && leadIndex(this.party, 'land') < 0;
		this.emit({
			type: 'dug-up',
			playerId: this.playerId,
			pos,
			find,
			...(ranOff ? { ranOff: true as const } : {})
		});
		if (find.what === 'opals') {
			this.tokens += find.opals;
			this.emit({ type: 'belongings-changed', tokens: this.tokens, items: [...this.items] });
			return;
		}
		if (ranOff) return;
		const { speciesId } = find;
		this.beginBattle({ speciesId, hp: getAnimal(speciesId).maxHp, id: mintId() }, 'land');
	}

	/**
	 * Enter facing a fishing hole: without the fishing rod, say it takes one;
	 * with it, cast a line (the engine's `castLine`). A cast is a step of the
	 * count, so every cast rolls on a stream of its own, keyed like an
	 * encounter, and a reload casts on as it would have. Something bit: its
	 * battle starts at once, in the water, fought by the swimmers.
	 */
	private fish(hole: GridPos): void {
		const owner = { items: this.items };
		if (!hasItem(owner, 'fishing-rod')) {
			this.emit({
				type: 'tool-needed',
				playerId: this.playerId,
				kind: 'hole',
				tool: 'fishing-rod'
			});
			return;
		}
		this.steps += 1;
		const rng = new Rng(hashInts(this.seed, FISHING_SALT, this.steps));
		const site = { hole, spawn: this.spawn };
		const cast = castLine(
			rng,
			this.seed,
			this.edits,
			site,
			owner,
			this.party,
			this.book.caught,
			soughtOf(this.book)
		);
		const speciesId = cast.outcome === 'bite' ? { speciesId: cast.wild.speciesId } : {};
		this.emit({
			type: 'line-cast',
			playerId: this.playerId,
			hole: { ...hole },
			outcome: cast.outcome,
			...speciesId
		});
		if (cast.outcome === 'bite') this.beginBattle({ ...cast.wild, id: mintId() }, 'water', true);
	}

	// --- doctor ------------------------------------------------------------

	/** Open a doctor visit: the player faces a tent. */
	private visitDoctor(): void {
		this.visits += 1;
		const state = startDoctorVisit(this.party, {
			tokens: this.tokens,
			items: this.items,
			shop: this.options.shop ?? shopFor(this.land),
			land: this.land,
			unlocked: this.unlocked,
			open: this.options.lands ? LAND_IDS : availableLands(),
			// The surprise trip rewards catching one of each animal: a game a switch opened every
			// land in earned none, so it is offered nothing.
			visited: this.options.lands ? LAND_IDS : [this.land, ...this.lands.map((l) => l.land)],
			book: this.book,
			// The calendar's doors are the kid's own day's: the visit keeps the day it opened on.
			// Only this build's doors go in: a save may hold days a newer build's calendar kept
			// (`SaveV9.doors`), which the visit would refuse, and they stay in the save as they are.
			today: this.today,
			doors: this.doors.filter(isDoorDate),
			skins: this.skins,
			quest: this.quest,
			offer: this.offer()
		});
		// A fresh seed per visit, keyed like everything else here so a session
		// replays; the visit count keeps a second visit from asking the same
		// puzzles, and tells the visits apart in their events.
		this.doctor = {
			visit: this.visits,
			state,
			seed: hashInts(this.seed, DOCTOR_SALT, this.steps, this.visits)
		};
		this.emit({ type: 'doctor-visit-started', visit: this.visits, state });
	}

	/**
	 * Put on skin `skin` in slot `slot`, or with null take off what the slot
	 * wears (`wear`): only a slot of this build, and a skin the kid owns of
	 * that slot. Refused, or already so, it says nothing.
	 */
	private wear(slot: unknown, skin: unknown): void {
		if (!isSkinSlot(slot)) return;
		if (skin === null) {
			if (!Object.prototype.hasOwnProperty.call(this.outfit, slot)) return;
			const { [slot]: _off, ...rest } = this.outfit;
			this.outfit = rest;
		} else {
			if (typeof skin !== 'string' || getSkin(skin)?.slot !== slot) return;
			if (!this.skins.includes(skin) || this.outfit[slot] === skin) return;
			this.outfit = { ...this.outfit, [slot]: skin };
		}
		this.emit({ type: 'wardrobe-changed', skins: [...this.skins], outfit: { ...this.outfit } });
	}

	/**
	 * Put every piece of a skin set on at once, or take the whole set off
	 * (`wear-set`): only a set of this build, all of it owned to put it on,
	 * all of it worn to take it off. Refused, or already so, it says nothing.
	 */
	private wearSet(id: unknown, on: unknown): void {
		const set = getSkinSet(id);
		if (!set || typeof on !== 'boolean') return;
		if ((wornSet(this.outfit) === set) === on) return;
		if (on && !ownsSet(set, this.skins)) return;
		this.outfit = on ? putOnSet(this.outfit, set) : takeOffSet(this.outfit, set);
		this.emit({ type: 'wardrobe-changed', skins: [...this.skins], outfit: { ...this.outfit } });
	}

	/**
	 * The kid won skin `skin` from `from`: owned and worn at once (`giveSkin`),
	 * and told (`skin-won`). One owned already gives nothing and says nothing.
	 * Every source of skins gives them here.
	 */
	private winSkin(skin: string, from: SkinSource): void {
		const won = giveSkin({ skins: this.skins, outfit: this.outfit }, skin);
		if (won === null) return;
		this.skins = won.skins;
		this.outfit = won.outfit;
		// A visit under way knows it too, so a calendar door never draws a skin won since it began.
		if (this.doctor) this.doctor.state = { ...this.doctor.state, skins: [...won.skins] };
		this.emit({
			type: 'skin-won',
			skin,
			from,
			skins: [...won.skins],
			outfit: { ...won.outfit }
		});
	}

	/**
	 * Apply one doctor intent. What it did is written back at once — a heal,
	 * animals gone home, tokens given, an item bought, a puzzle solved: the
	 * kid earned it, whatever happens to the visit after. Leaving ends the
	 * visit, and the client says the doctor's goodbye.
	 */
	private applyDoctor(intent: DoctorIntent): void {
		const doctor = this.doctor!;
		const { visit } = doctor;
		const { state, events } = applyDoctorIntent(doctor.state, intent, doctor.seed);
		doctor.state = state;
		this.emit({ type: 'doctor-visit-updated', visit, state, events });
		this.count(countSolved(this.solved, events));
		this.recordPuzzles(recordAnswers(this.puzzles, events, { where: 'doctor' }));
		if (events.some((e) => e.type === 'healed' || e.type === 'went-home')) {
			this.party = state.party.map((a) => ({ ...a }));
			this.emit({ type: 'party-changed', party: this.partyCopy() });
		}
		// The kinds that went home are set free in the book, for good, the kind the druid told
		// about is told, and the animal behind a calendar door opened is seen.
		this.note(recordObserved(recordTold(recordWentHome(this.book, events), events), events));
		// A door opened joins the doors kept, beside any day this build's visit was not given.
		if (events.some((e) => e.type === 'door-opened')) {
			const kept = new Set(this.doors);
			this.doors = [...this.doors, ...state.doors.filter((day) => !kept.has(day))];
		}
		for (const e of events) {
			if (e.type === 'door-opened' && e.skin !== null) {
				this.winSkin(e.skin, e.festival === 'christmas' ? 'calendar' : 'holiday');
			}
		}
		for (const e of events) {
			if (e.type !== 'quest-taken') continue;
			this.quest = beginQuest(e.quest, this.puzzles);
			this.emit({ type: 'quest-changed', quest: this.quest, answered: false });
		}
		if (events.some((e) => e.type === 'tokens-given' || e.type === 'bought')) {
			this.tokens = state.tokens;
			this.items = [...state.items];
			this.emit({ type: 'belongings-changed', tokens: this.tokens, items: [...this.items] });
			// The map just bought charts round the tent at once.
			this.chartAlong([this.pos]);
		}
		if (state.phase.kind !== 'ended') return;
		this.doctor = null;
		this.emit({ type: 'doctor-visit-ended', visit, state });
		const flew = events.find((e) => e.type === 'flew');
		if (flew?.type === 'flew') this.fly(flew.land);
	}

	// --- lands ---------------------------------------------------------------

	/**
	 * The fare was paid at the druid's (`flew`): off to land `to`, in
	 * this world number (the engine's `fly`). This land is remembered as it is
	 * left, its party, tokens and items with it, and the land reached comes
	 * back as it was left, or with nothing on a first visit; the player comes
	 * down beside the tent the mapping gives (`tentArrival`; on an arrival
	 * that asks for a starter, from the spawn), facing it. The
	 * name, the book, the puzzles solved, the counts and home go along. Not a
	 * step: nothing is rolled. With no animal of the land yet, the kid picks a
	 * starter there (`starter-wanted`).
	 */
	private fly(to: LandId): void {
		const trip = fly(
			{
				land: this.land,
				world: this.world,
				pos: this.pos,
				facing: this.facing,
				edits: this.mine,
				worlds: this.worlds,
				party: this.party,
				tokens: this.tokens,
				items: this.items,
				lands: this.lands
			},
			step(this.pos, this.facing),
			to,
			this.home
		);
		if (!trip.ok) return;
		const here = trip.place;
		const left = { land: this.land, world: this.world, pos: this.pos };
		this.land = here.land;
		this.seed = landSeed(here.land, here.world);
		this.spawn = spawnPoint(this.seed);
		this.pos = { ...here.pos };
		this.facing = here.facing;
		this.worlds = here.worlds.map(copyStay);
		this.party = here.party.map((a) => ({ ...a }));
		this.tokens = here.tokens;
		this.items = [...here.items];
		this.lands = here.lands.map(copyLand);
		this.swapEdits(left, here.edits);
		this.stepOffChest();
		this.swapChart(left);
		this.emit({
			type: 'travelled',
			playerId: this.playerId,
			world: this.world,
			land: this.land,
			seed: this.seed,
			pos: { ...this.pos },
			facing: this.facing,
			edits: [...this.edits.encode()],
			chestsGone: [...this.chestsGone()],
			firstVisit: trip.firstVisit,
			chart: [...this.chart.encode()]
		});
		// Beside a tent, where the ground is always firm: nothing to sink in.
		this.emit({ type: 'party-changed', party: this.partyCopy() });
		this.emit({ type: 'belongings-changed', tokens: this.tokens, items: [...this.items] });
		this.askStarter();
	}

	/**
	 * Gone from world `left` to the world the player is in now (another
	 * number, or another land): the chart left behind joins the others, and
	 * this world's comes out of them and charts round where the player
	 * stands, with this land's map. The `travelled` about to be sent tells it.
	 */
	private swapChart(left: { land: LandId; world: number }): void {
		const swapped = swapCharts(
			{ ...left, chart: this.chart },
			{ land: this.land, world: this.world },
			this.charts
		);
		this.chart = swapped.chart;
		this.charts = swapped.others;
		this.chartAlong([this.pos], false);
	}

	/**
	 * The worlds left behind, in this land and every other, with their
	 * cleared tiles cut to what fits beside `edits` (this world's) within the
	 * one budget (`fitStays`): this land's first, then the lands left.
	 */
	private fitted(edits: WorldEdits): { worlds: readonly WorldStay[]; lands: readonly LandStay[] } {
		const [worlds, ...lands] = fitStays(
			edits,
			[this.worlds, ...this.lands.map((l) => l.worlds)],
			this.home
		);
		return {
			worlds: worlds!,
			lands: this.lands.map((l, i) =>
				lands[i] === l.worlds ? l : { ...l, worlds: [...lands[i]!] }
			)
		};
	}

	/** Every world's cleared tiles, in every land, back within the budget after `edits` grew. */
	private fitAround(edits: WorldEdits): void {
		const { worlds, lands } = this.fitted(edits);
		this.worlds = worlds;
		this.lands = lands;
	}

	/** Waiting for the kid to pick the first animal of this land (`needsStarter`). */
	private waiting(): boolean {
		return needsStarter(this.land, this.party);
	}

	/** Ask for a starter, when the kid has no animal in this land yet. */
	private askStarter(): void {
		if (!this.waiting()) return;
		const starters = [...getLand(this.land).starters];
		this.emit({ type: 'starter-wanted', land: this.land, starters });
	}

	/**
	 * `pick-starter`: the first animal of this land, while one is waited for,
	 * one of the land's starters (the engine's `chooseStarter`, which cleans
	 * its name), with a fresh id like a caught animal. It is caught, in the book.
	 */
	private pickStarter(choice: Intent & { type: 'pick-starter' }): void {
		if (this.battle || this.doctor || !this.waiting()) {
			this.emit({ type: 'starter-refused', reason: 'not-wanted' });
			return;
		}
		const pick = chooseStarter(choice, getLand(this.land).starters);
		if (!pick.ok) {
			const reason = pick.reason === 'not-text' ? 'not-text' : 'not-a-starter';
			this.emit({ type: 'starter-refused', reason });
			return;
		}
		this.party = [{ ...pick.starter, id: mintId() }];
		this.emit({ type: 'party-changed', party: this.partyCopy() });
		this.note(recordParty(this.book, this.party));
	}

	/** The lands unlocked, grown by what the book now says is caught: say so when they grew. */
	private unlock(): void {
		const unlocked = unlockLands(this.unlocked, this.book.caught);
		if (unlocked === this.unlocked) return;
		this.unlocked = unlocked;
		// A visit under way learns it too (none can unlock a land today: only a catch does, never
		// at a tent), so its rule never reads a list older than the game's.
		if (this.doctor) this.doctor.state = { ...this.doctor.state, unlocked: [...unlocked] };
		this.emit({ type: 'unlocked-changed', unlocked: [...unlocked] });
	}

	// --- party ---------------------------------------------------------------

	/**
	 * Apply a party intent and say what happened: the facts only. The client
	 * words them (the message line's notice about the lead), in the language
	 * on screen.
	 */
	private editParty(intent: PartyIntent): void {
		const { party, events } = applyPartyIntent(this.party, intent, this.activity(), this.realm());
		this.party = party.map((a) => ({ ...a }));
		this.emit({ type: 'party-edited', party: this.partyCopy(), events });
	}

	// --- friendly matches ----------------------------------------------------

	/**
	 * `match-answers`: one step of a friendly match, as the server sent it.
	 * This player's right answers in it count (`countSolved` with their
	 * side), and nothing else changes, the animal book included. A step is
	 * counted once: the server numbers each match's steps (its view's `step`,
	 * one more for every intent it accepted), so a step at or below one
	 * already counted for that match is a batch passed twice, and adds
	 * nothing. A batch that is not one adds nothing either.
	 */
	private countMatch(intent: Intent & { type: 'match-answers' }): void {
		if (!isMatchBatch(intent)) return;
		const { match, step, side, events } = intent;
		if (step <= (this.matchSteps.get(match) ?? 0)) return;
		this.matchSteps.set(match, step);
		// A match played to its end, however it ended, is one more played.
		if (events.some((e) => e.type === 'ended')) this.tally = addToTally(this.tally, 'matches');
		this.count(countSolved(this.solved, events, side));
		this.recordPuzzles(recordAnswers(this.puzzles, events, { where: 'match', side }));
	}

	/** What the player is doing, for the engine's rules that depend on it. */
	private activity(): PlayerActivity {
		if (this.battle) return 'battle';
		if (this.doctor || this.chest) return 'doctor';
		return this.flight ? 'flight' : 'explore';
	}

	// --- helpers -----------------------------------------------------------

	/** The puzzles solved are `solved` now (`countSolved`'s): say so, when that is more than before. */
	private count(solved: number): void {
		if (solved === this.solved) return;
		this.solved = solved;
		if (this.today !== null) this.tally = tallyDay(this.tally, this.today);
		this.emit({ type: 'solved-changed', solved });
	}

	/** The puzzle record is `puzzles` now (`recordAnswers`'s, the very same one when nothing was judged): say so, when it changed. */
	private recordPuzzles(puzzles: PuzzleRecord): void {
		if (puzzles === this.puzzles) return;
		this.puzzles = puzzles;
		this.emit({ type: 'puzzles-changed', puzzles });
	}

	/**
	 * The animal book is `book` now (`animals/book.ts`, whose rules hand back
	 * the very same book when nothing is new): say so, when it grew, and the
	 * last kind a land asked for caught unlocks the next.
	 */
	private note(book: AnimalBook): void {
		if (book === this.book) return;
		this.book = book;
		this.emit({
			type: 'book-changed',
			seen: [...book.seen],
			caught: [...book.caught],
			freed: [...book.freed],
			told: [...book.told]
		});
		this.unlock();
	}

	/** The quests' own dice (`questOffer`): this game's, the same for good. */
	private luck(): number {
		return hashInts(this.home, QUEST_SALT);
	}

	/**
	 * The quest the druid offers as the game stands (`questOffer`). A visit keeps the day it opened
	 * on, the day a quest taken in it gets, so a card left open past midnight offers no second one.
	 */
	private offer(): QuestOffer | null {
		return questOffer({
			party: this.party,
			record: this.puzzles,
			skins: this.skins,
			quest: this.quest,
			today: this.doctor ? this.doctor.state.today : this.today,
			luck: this.luck()
		});
	}

	/**
	 * The end of an intent, whatever it was: the quest's skin is one still to
	 * win (`keepPrize`; a calendar door may have given it with this very
	 * answer), the right answers the intent gave count for it (`countQuest`),
	 * and, done, the skin is the kid's and on.
	 */
	private keepQuest(): void {
		const kept = keepPrize(this.quest, this.skins, this.luck());
		const quest = countQuest(kept, this.puzzles);
		if (quest !== this.quest) {
			this.quest = quest;
			this.emit({ type: 'quest-changed', quest, answered: quest !== kept });
			if (quest && quest !== kept && !questActive(quest)) this.winSkin(quest.skin, 'quest');
		}
		this.tellVisit();
	}

	/**
	 * A visit under way reads the quest as it is now, and offers a new one when the one offered cannot stand: its skin won, its
	 * kind asked by nobody left in the team, or the quest before it just done.
	 * Otherwise what the druid offers stays the same for the visit.
	 */
	private tellVisit(): void {
		if (!this.doctor) return;
		const { state } = this.doctor;
		const offered = state.offer;
		const gone =
			offered !== null &&
			(this.skins.includes(offered.skin) || !questWay(this.party, this.land, offered.topic)?.mine);
		if (state.quest === this.quest && !gone) return;
		this.doctor.state = {
			...state,
			quest: this.quest,
			offer: this.offer()
		};
		this.emit({
			type: 'doctor-visit-updated',
			visit: this.doctor.visit,
			state: this.doctor.state,
			events: []
		});
	}

	/** The game as the badges read it (`badgesHeld`). */
	private progress(): BadgeProgress {
		return {
			solved: this.solved,
			puzzles: this.puzzles,
			book: this.book,
			party: this.party,
			steps: this.steps,
			visits: this.visits,
			land: this.land,
			world: this.world,
			worlds: this.worlds,
			items: this.items,
			lands: this.lands,
			unlocked: this.unlocked,
			tally: this.tally
		};
	}

	/** The firsts a battle in its realm earns (`battleMoment`): none for one on land, or no battle. */
	private battleMoments(battle: BattleState | null): BadgeMoment[] {
		const moment = battle ? battleMoment(battle.realm) : null;
		return moment ? [moment] : [];
	}

	/**
	 * The end of an intent: the badges it earned, with the moments it had
	 * (`earnBadges`), told with every ladder's number, when it earned one or
	 * changed a number. Steps alone tell nothing: they change on every step,
	 * so they ride along with the next telling, and a walk is not told twice.
	 */
	private award(): void {
		const progress = this.progress();
		const { earned, fresh } = earnBadges(this.badges, progress, this.moments);
		this.moments = [];
		const counts = badgeCounts(progress);
		if (fresh.length === 0 && sameCounts(counts, this.counts)) return;
		this.badges = earned;
		this.counts = counts;
		this.emit({ type: 'badges-changed', badges: [...earned], fresh: [...fresh], counts });
	}

	private partyCopy(): AnimalInstance[] {
		return this.party.map((a) => ({ ...a }));
	}

	private emit(event: GameEvent): void {
		for (const l of this.listeners) l(event);
	}
}

/**
 * A `match-answers` that is one step of a match, whatever its type says: a
 * match id, a step that is a whole number, a side, and the events of one
 * intent: a list of at most `MAX_MATCH_EVENTS` (as the wire takes), each an
 * object with a `type`, and at most one `answer-judged`, with a side and
 * `correct` true or false (the match reducer judges one answer per intent).
 * So one step adds at most one puzzle solved. A step below 1 passes here,
 * but never counts: it is never above the last step counted, which starts
 * at 0.
 */
function isMatchBatch(intent: Intent & { type: 'match-answers' }): boolean {
	const { match, step, side, events } = intent as { [K in keyof typeof intent]: unknown };
	if (!isMatchId(match) || !Number.isSafeInteger(step)) return false;
	if (!MATCH_SIDES.includes(side as MatchSide)) return false;
	if (!Array.isArray(events) || events.length > MAX_MATCH_EVENTS) return false;
	let judged = 0;
	// An index loop, not `every`: a hole in the list is looked at too, and refused.
	for (let i = 0; i < events.length; i++) {
		const e: unknown = events[i];
		if (typeof e !== 'object' || e === null) return false;
		const { type, side: by, correct } = e as { type?: unknown; side?: unknown; correct?: unknown };
		if (typeof type !== 'string') return false;
		if (type !== 'answer-judged') continue;
		judged += 1;
		if (judged > 1 || !MATCH_SIDES.includes(by as MatchSide) || typeof correct !== 'boolean') {
			return false;
		}
	}
	return true;
}

/** Whether two tellings of the ladders' numbers say the same, but for the steps walked (`award`). */
function sameCounts(a: BadgeCounts, b: BadgeCounts): boolean {
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	return [...keys].every((k) => k === 'steps' || a[k] === b[k]);
}

/** A copy of a land left behind, so the authority's own never leaves it. */
function copyLand(stay: LandStay): LandStay {
	return {
		land: stay.land,
		party: stay.party.map((a) => ({ ...a })),
		tokens: stay.tokens,
		items: [...stay.items],
		worlds: stay.worlds.map(copyStay)
	};
}

/** A copy of a world left behind, so the authority's own never leaves it. */
function copyChart(stay: ChartStay): ChartStay {
	return { land: stay.land, world: stay.world, cells: [...stay.cells] };
}

function copyStay(stay: WorldStay): WorldStay {
	return {
		world: stay.world,
		pos: { x: stay.pos.x, y: stay.pos.y },
		facing: stay.facing,
		edits: [...stay.edits]
	};
}

/**
 * A new game's home world: a random one from 2 to `LAST_WORLD`, so strangers
 * don't all start in one world (World 1 is where the games from before
 * numbered worlds are).
 */
export function randomHome(): number {
	const [n] = globalThis.crypto.getRandomValues(new Uint32Array(1));
	return FIRST_WORLD + 1 + (n! % (LAST_WORLD - FIRST_WORLD));
}

/** A copy of the animal with its nickname cleaned, and no `nickname` key when none is left. */
function withCleanNickname(animal: AnimalInstance): AnimalInstance {
	const { nickname, ...rest } = animal;
	const clean = normalizeNickname(nickname);
	return clean === undefined ? rest : { ...rest, nickname: clean };
}

/**
 * A fresh instance id. `crypto.randomUUID` needs a secure context, which a
 * LAN address over plain http is not, so fall back to random bytes there.
 */
export function mintId(): string {
	const c = globalThis.crypto;
	if (typeof c.randomUUID === 'function') return c.randomUUID();
	const bytes = c.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
