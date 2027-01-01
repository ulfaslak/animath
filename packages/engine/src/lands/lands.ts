import { LAND_ANIMALS } from '../animals/catalog.js';
import { ITEMS, type ItemId } from '../items/catalog.js';
import { STARTERS } from '../party/starters.js';
import { freshPuzzle } from '../puzzles/registry.js';
import type { Puzzle, PuzzleKind } from '../puzzles/types.js';
import type { Rng } from '../rng.js';
import { FIRST_LAND, LAND_IDS, isLandId, type LandId } from './ids.js';

/**
 * The lands ([[PRODUCT]] §4 "Lands", #191): each land is a content pack laid
 * over every world number, and this registry is what each pack holds. A new
 * land is a new `LandId` at the end of `LAND_IDS` and one entry here, its
 * species in a file of their own in the catalog (`LAND_ANIMALS`), its items in the item catalog, and its generator
 * (`generate.ts`, chosen by the seed: `landOfSeed`).
 *
 * The rules that read it are here too: which lands a kid has unlocked
 * (`unlockLands`), where they may fly from a druid's tent
 * (`flyRefusal`), and the puzzle a flight costs (`farePuzzle`).
 */

/** What a land pays in, by id: the words and the look are the client's (`currency.<id>.*`). */
export type CurrencyId = 'tokens' | 'ice-dollars' | 'opals';

/**
 * How the trainer looks in a land, by key, for the client's figure and for
 * other players (the warm hat of The Arctic, the sun hat of the Desert): `bare` is Nordland's trainer.
 */
export type TrainerLook = 'bare' | 'warm-hat' | 'sun-hat';

export interface LandSpec {
	id: LandId;
	/**
	 * Its place in the unlock chain, from 0: land N + 1 unlocks once enough
	 * species of land N are caught (`opensAt`, `unlockLands`). The same as its
	 * place in `LAND_IDS`.
	 */
	order: number;
	/**
	 * How many different species of the land before it a kid must have caught
	 * for this one to unlock: a number, or `'all'` of them. The one place the
	 * rule is set: what checks it and what tells a kid about it both read
	 * `unlockProgress`. The first land is always open, whatever it says.
	 */
	opensAt: number | 'all';
	/**
	 * Built and open to players. A land whose map, animals and shop are not
	 * built yet is in the registry, so saves, seeds and presence know it, but
	 * no flight goes there (`flyRefusal`: `land-unavailable`), except in a
	 * game the `?lands` switch opens, which is saved nowhere.
	 */
	available: boolean;
	/** Its species, by id: what the animal book's tab for the land lists, and what counts towards the next land (its `opensAt`). */
	species: readonly string[];
	/** The species a kid picks their first animal of the land from, by id: tier 1, fighting on land. */
	starters: readonly string[];
	/**
	 * What its druid's shop can sell, and the price of each in the
	 * land's money; only the items `available` are on sale (`shopFor`).
	 * Every land sells a map of itself (`map`), so a land added later has
	 * its map, its chart and the round map in the corner without more ado:
	 * it only names the price.
	 */
	shop: Readonly<Partial<Record<ItemId, number>> & { map: number }>;
	/**
	 * How much of its money a kid is given on their first arrival there, for good (`fly`): none in
	 * most lands, and in the Desert the price of its first toy and a little over.
	 */
	arrivalMoney: number;
	/** What it pays in. A land's money is its own, like its party and items. */
	currency: CurrencyId;
	/** The puzzle kinds a flight to it asks (`farePuzzle`): a taste of what waits there. */
	travelKinds: readonly PuzzleKind[];
	/** How the trainer looks there. */
	look: TrainerLook;
}

/** Land `id`'s species, by id, in the catalog's order. */
const speciesOf = (id: LandId): readonly string[] => LAND_ANIMALS[id].map((a) => a.id);

/** What each land holds. The Arctic opened with #191 step 7, its map, animals and shop built in steps 4 to 6. */
const SPECS: Readonly<Record<LandId, LandSpec>> = {
	nordland: {
		id: 'nordland',
		order: 0,
		opensAt: 0,
		available: true,
		species: speciesOf('nordland'),
		starters: STARTERS,
		// The prices run on as Fibonacci numbers: 8, 13, 21, 34, and the harness costs what the
		// paraglider does, the human's call. How long each takes to reach in ordinary play is
		// [[PRODUCT]] §4's model ("Tokens and the druid's shop").
		// The map costs what the pickaxe does: a second step of the ladder, in reach early.
		shop: { axe: 8, pickaxe: 13, map: 13, boat: 21, glider: 34, harness: 34 },
		arrivalMoney: 0,
		currency: 'tokens',
		travelKinds: ['add', 'sub'],
		look: 'bare'
	},
	arctic: {
		id: 'arctic',
		order: 1,
		opensAt: 'all',
		available: true,
		species: speciesOf('arctic'),
		// One of each ground, as Nordland's three are (#192): open, rocks and water.
		starters: ['arctic-fox', 'arctic-hare', 'puffin'],
		// In ice dollars, the same Fibonacci ladder from the start, since a kid arrives with none
		// and a starter of tier 1 (#191 step 6; [[PRODUCT]] §4 "The Arctic's shop").
		shop: {
			'arctic-axe': 8,
			'ice-pick': 13,
			// The map: as in Nordland, the ladder's second step.
			map: 13,
			'fishing-rod': 21,
			skis: 34,
			boat: 55,
			glider: 89,
			sled: 89
		},
		arrivalMoney: 0,
		currency: 'ice-dollars',
		// The Arctic's own kinds (#191 step 2): a taste of what waits there. Named one by one,
		// since a picture kind or a worded kind may be another land's.
		travelKinds: [
			'thermometer',
			'kroner',
			'fraction',
			'shape',
			'barchart',
			'clock',
			'balance',
			'units',
			'blocks'
		],
		look: 'warm-hat'
	},
	// Being built: its animals, tools and puzzles come in waves, and no flight goes there until
	// they are all in.
	desert: {
		id: 'desert',
		order: 2,
		// Half of The Arctic's 50: its last kinds are slow to find ([[DECISIONS]] § Lands).
		opensAt: 25,
		available: false,
		species: speciesOf('desert'),
		starters: ['fennec-fox', 'thorny-devil', 'budgie'],
		// In opals, the same Fibonacci ladder. The ones not built yet wait in the catalog (`available`).
		shop: { sandboard: 8, gloves: 8, shovel: 13, map: 13, buggy: 21, saddle: 34, glider: 55 },
		// The sandboard at once, and the sum 10 − 8 is the first one of the land.
		arrivalMoney: 10,
		currency: 'opals',
		// A taste of the land on a page a kid has never seen: signs to read, a way to find, a place
		// on a grid. Its other kinds wait there.
		travelKinds: ['glyphs', 'route', 'coords'],
		look: 'sun-hat'
	}
};

/** The registry, in unlock order. */
export const LANDS: readonly LandSpec[] = LAND_IDS.map((id) => SPECS[id]);

/** Land `id`'s pack. Throws for an id this build lacks: check with `isLandId` first. */
export function getLand(id: LandId): LandSpec {
	const land = LANDS.find((l) => l.id === id);
	if (!land) throw new Error(`Unknown land: ${String(id)}`);
	return land;
}

/** The lands a player may go to in this build: the `available` ones, in unlock order. */
export function availableLands(): LandId[] {
	return LANDS.filter((l) => l.available).map((l) => l.id);
}

/**
 * What land `id`'s druid sells: its shop's items that are on sale,
 * cheapest first (the catalog's order between two of a price).
 */
export function shopFor(id: LandId): ItemId[] {
	const shop = getLand(id).shop;
	return ITEMS.filter((i) => i.available && shop[i.id] !== undefined)
		.map((i) => i.id)
		.sort((a, b) => shop[a]! - shop[b]!);
}

/**
 * What item `item` costs at land `land`'s druid, in that land's money.
 * An item that land does not sell (only ever shown by the `?shop` switch, in a
 * game saved nowhere) costs what it does in the first land that sells it.
 */
export function priceIn(land: LandId, item: ItemId): number {
	const own = getLand(land).shop[item];
	if (own !== undefined) return own;
	for (const other of LANDS) {
		const price = other.shop[item];
		if (price !== undefined) return price;
	}
	throw new Error(`priceIn: no land sells ${String(item)}`);
}

/**
 * The lands unlocked, for a kid who has caught the species in `caught` and
 * had unlocked `unlocked` before: everything in `unlocked` (an unlocked land
 * stays unlocked, even when a land before it grows a species, and an id this
 * build lacks is kept as it is), the first land, and every land with as many
 * species of the land before it in `caught` as it asks (`opensAt`). In unlock order, then
 * the ids this build lacks as they were. The very same array when nothing is
 * new, so a caller can tell a land just unlocked by identity.
 *
 * A land before another with no species yet (one still being built) unlocks
 * nothing: it asks for at least one animal, never for none.
 */
export function unlockLands(
	unlocked: readonly string[],
	caught: Iterable<string>
): readonly string[] {
	const book = [...caught];
	const open = new Set<string>(unlocked);
	open.add(FIRST_LAND);
	for (let i = 1; i < LANDS.length; i++) {
		const { id } = LANDS[i]!;
		if (caughtOpen(id, book)) open.add(id);
	}
	// The very same list when nothing is new and it names each land once (a hand-edited save
	// can name one twice: it comes back named once).
	const once = new Set(unlocked).size === unlocked.length;
	if (once && open.size === unlocked.length && unlocked.includes(FIRST_LAND)) return unlocked;
	const known = LAND_IDS.filter((id) => open.has(id));
	const unknown = [...open].filter((id) => !isLandId(id));
	return [...known, ...unknown];
}

/**
 * How far a kid is on the way to unlocking land `to`: how many species of the
 * land before it (`from`) they have caught, of the ones it asks for (`of`,
 * from its `opensAt`; `all`: every one there is, which is told in other
 * words). The druid's travel option shows "37 / 50". Caught more than it asks
 * is as many as it asks. Null for the first land, which is always open, and
 * for an id this build lacks.
 */
export interface UnlockProgress {
	from: LandId;
	caught: number;
	of: number;
	all: boolean;
}

export function unlockProgress(to: unknown, caught: Iterable<string>): UnlockProgress | null {
	if (!isLandId(to)) return null;
	const at = LANDS.findIndex((l) => l.id === to);
	if (at <= 0) return null;
	const before = LANDS[at - 1]!;
	const { opensAt } = LANDS[at]!;
	const there = before.species.length;
	// Never more than there are, so a land is always within reach.
	const of = opensAt === 'all' ? there : Math.min(opensAt, there);
	const set = new Set(caught);
	const have = before.species.filter((id) => set.has(id)).length;
	return { from: before.id, caught: Math.min(have, of), of, all: of === there };
}

/** Whether the species in `caught` open land `to`: as many of the land before it as it asks for, and at least one. */
function caughtOpen(to: LandId, caught: Iterable<string>): boolean {
	const progress = unlockProgress(to, caught);
	return progress !== null && progress.of > 0 && progress.caught >= progress.of;
}

/**
 * Why a flight from land `here` to `to` is refused, or null when it may go:
 * `no-such-land` (not a land this build has), `already-here`,
 * `land-unavailable` (not built yet: not in `open`, the lands this build
 * flies to, `availableLands()` unless a switch opens more) and `land-locked`
 * (not in `unlocked`: `unlockLands`'), in that order. The one rule the druid's
 * reducer asks, and the card greys a destination with.
 */
export type FlyRefusal = 'no-such-land' | 'already-here' | 'land-unavailable' | 'land-locked';

export function flyRefusal(
	trip: { here: LandId; unlocked: readonly string[]; open: readonly LandId[] },
	to: unknown
): FlyRefusal | null {
	if (!isLandId(to)) return 'no-such-land';
	if (to === trip.here) return 'already-here';
	if (!trip.open.includes(to)) return 'land-unavailable';
	if (to !== FIRST_LAND && !trip.unlocked.includes(to)) return 'land-locked';
	return null;
}

/**
 * The trip the druid offers a kid as a surprise, or null: the first
 * land (`land`), in unlock order, a flight may go to (`flyRefusal`: built,
 * unlocked, not the land the tent is in) that the kid has never been to
 * (`visited`: the land they stand in and every land left behind), and whose
 * land before it (`from`) has as many of its species in `caught` as the land
 * asks (`opensAt`), wherever they stand now. The trip
 * is the reward for that catching, so it costs no fare; it is offered at
 * every visit until the kid has gone there. A land unlocked some other way (a
 * save from the rule before, a species added to the land before since) is
 * offered nothing: the Fly tab, and its fare, go there.
 */
export function surpriseLand(trip: {
	here: LandId;
	unlocked: readonly string[];
	open: readonly LandId[];
	visited: readonly string[];
	caught: readonly string[];
}): { land: LandId; from: LandId } | null {
	for (let i = 1; i < LANDS.length; i++) {
		const land = LANDS[i]!.id;
		const before = LANDS[i - 1]!;
		if (trip.visited.includes(land) || flyRefusal(trip, land) !== null) continue;
		if (!caughtOpen(land, trip.caught)) continue;
		return { land, from: before.id };
	}
	return null;
}

/**
 * How hard the puzzle a flight costs is (`farePuzzle`): a taste of the land,
 * not a test: a sum in the teens with Nordland's kinds, and the easy end of
 * The Arctic's. Every trip costs one, both ways.
 */
export const FARE_DIFFICULTY = 3;

/**
 * The puzzle a flight to `to` costs: one of its `travelKinds`, at
 * `FARE_DIFFICULTY`, and another than `avoid`, the one just missed
 * (`freshPuzzle`).
 */
export function farePuzzle(rng: Rng, to: LandId, avoid?: string): Puzzle {
	return freshPuzzle(rng, FARE_DIFFICULTY, getLand(to).travelKinds, avoid);
}

/**
 * Whether `land` asks a kid to pick a first animal: they stand there with no
 * animal of that land (their first arrival), and the land has starters to
 * pick from. Nordland's party is never empty (a game starts with a starter,
 * and the druid always leaves one), so only a later land asks.
 */
export function needsStarter(land: LandId, party: readonly unknown[]): boolean {
	return party.length === 0 && getLand(land).starters.length > 0;
}
