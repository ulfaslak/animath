import {
	FIRST_LAND,
	LAND_IDS,
	availableLands,
	canFightIn,
	festivalUp,
	getLand,
	traitsOf,
	unlockProgress,
	type FestivalId,
	type LandId,
	type Outfit
} from '@mathgame/engine';
import { localDay } from './badges/day';
import { flags } from './flags';
import { touch } from './input/touch.svelte';
import { browserStore, parseJson, type KeyValueStore } from './save/storage';
import { account } from './state/account.svelte';
import { game } from './state/game.svelte';
import { presence } from './state/presence.svelte';

/**
 * The tips of the explore screen's "Did you know?" card: which there are,
 * when each one applies, and which one to show next. Their words are the
 * copy files' `tips.list.<id>`, or `tips.list.<id>.keys` and `.touch` for a
 * tip that names a key, worded for the keyboard and for the touch controls.
 *
 * Which tips were shown is kept per device (`TIPS_KEY`), never in the save:
 * it is the screen's memory, not the game's.
 */

/** What the tips' conditions read: the kid's game as it stands, and their world. */
export interface TipContext {
	/** The land the kid is in. */
	land: LandId;
	/** The tools owned in this land (`game.items`). */
	items: readonly string[];
	/** The skins won, and the ones worn. */
	skins: readonly string[];
	outfit: Outfit;
	/** The team in this land, a species id per animal. */
	party: readonly string[];
	/** The animal book's kinds caught and told about by the druid, in every land. */
	caught: readonly string[];
	told: readonly string[];
	/** The lands unlocked. */
	unlocked: readonly string[];
	/** The lands the game flies to (`availableLands`): one still being built is not among them. */
	open: readonly LandId[];
	/** The world the kid is in, and the one their game began in. */
	world: number;
	home: number;
	/** Other players in this world and land now. */
	others: number;
	/** A guest's game while the server can keep an account: the game offers one. */
	canMakeAccount: boolean;
	/** The druid's festival up today: his Christmas calendar, or a holiday. */
	festival: FestivalId | null;
}

export interface Tip {
	/** Its words' key under `tips.list`. */
	id: string;
	/** It names a key: worded twice, `keys` for the keyboard and `touch` for the touch controls. */
	keys?: true;
	/** When it applies to the kid; a tip without one always does. */
	when?: (c: TipContext) => boolean;
}

const owns = (c: TipContext, item: string) => c.items.includes(item);
const kinds = (c: TipContext) => new Set(c.party).size;
/** Some kind of the land the kid is in is not caught yet. */
const missing = (c: TipContext) => getLand(c.land).species.some((id) => !c.caught.includes(id));

/** The tips that are each land's own. */
interface LandTips {
	/** Where its wild animals hide. */
	wild: string;
	/** What its money is for. */
	money: string;
}

/** What to do first in a land with something new to do: right after where its animals hide. */
const FIRST_FUN: readonly Tip[] = [
	{ id: 'dunes', when: (c) => c.land === 'desert' },
	{ id: 'sandboard', when: (c) => c.land === 'desert' && !owns(c, 'sandboard') },
	{ id: 'shovel', when: (c) => c.land === 'desert' && !owns(c, 'shovel') }
];

/** The land no other comes after. */
type LastLand = typeof LAND_IDS extends readonly [...LandId[], infer L] ? L : never;

/**
 * Each land's tips, with `next`: that another land comes after it, told once
 * the game flies there and until it is unlocked. Only the last land has none,
 * so the type check asks for one as soon as a land is added after it.
 */
const LAND_TIPS: {
	readonly [L in LandId]: LandTips & { next: L extends LastLand ? null : string };
} = {
	nordland: { wild: 'grass', money: 'tokens', next: 'arctic' },
	arctic: { wild: 'deepSnow', money: 'iceDollars', next: 'desert' },
	desert: { wild: 'scrub', money: 'opals', next: null }
};

/**
 * Every tip, the most useful to a new player first: a tip not shown yet
 * comes in this order. Each is true in today's build ([[CHEATSHEET]]).
 */
export const TIPS: readonly Tip[] = [
	...LAND_IDS.map((land): Tip => ({ id: LAND_TIPS[land].wild, when: (c) => c.land === land })),
	...FIRST_FUN,
	{ id: 'druid' },
	{ id: 'christmas', when: (c) => c.festival === 'christmas' },
	{ id: 'fastelavn', when: (c) => c.festival === 'fastelavn' },
	{ id: 'easter', when: (c) => c.festival === 'easter' },
	{ id: 'halloween', when: (c) => c.festival === 'halloween' },
	{ id: 'catch' },
	{ id: 'hint', keys: true },
	{ id: 'levels', keys: true },
	{ id: 'run' },
	{ id: 'heal' },
	{ id: 'tryAgain' },
	{ id: 'active', keys: true, when: (c) => kinds(c) >= 2 },
	{ id: 'switch', when: (c) => c.party.length >= 2 },
	{ id: 'lead', when: (c) => kinds(c) >= 2 },
	...LAND_IDS.map((land): Tip => ({ id: LAND_TIPS[land].money, when: (c) => c.land === land })),
	{ id: 'shop', when: (c) => c.items.length === 0 },
	{ id: 'book', keys: true },
	{ id: 'ask', when: missing },
	{ id: 'told', when: (c) => c.told.some((id) => !c.caught.includes(id)) },
	{ id: 'notCaught', when: missing },
	{ id: 'nickname', keys: true },
	{ id: 'account', when: (c) => c.canMakeAccount },
	{ id: 'boat', when: (c) => !owns(c, 'boat') },
	{ id: 'sea', when: (c) => owns(c, 'boat') },
	{ id: 'glider', keys: true, when: (c) => owns(c, 'glider') },
	{ id: 'gliderChop', when: (c) => owns(c, 'glider') && owns(c, 'axe') },
	{
		id: 'birds',
		when: (c) =>
			owns(c, 'glider') &&
			c.party.some((id) => canFightIn(id, 'air')) &&
			// Not while a skin power keeps the birds away.
			traitsOf(c).birdNotice > 0
	},
	{
		id: 'jet',
		when: (c) => owns(c, 'glider') && c.skins.includes('jetpack')
	},
	{ id: 'harness', when: (c) => owns(c, 'harness') },
	{ id: 'geyser', when: (c) => c.land === 'desert' },
	{ id: 'buggy', when: (c) => owns(c, 'buggy') },
	{ id: 'cactus', when: (c) => c.land === 'desert' && !owns(c, 'gloves') },
	{ id: 'quicksand', when: (c) => c.land === 'desert' },
	{ id: 'mirage', when: (c) => c.land === 'desert' },
	{ id: 'saddle', when: (c) => owns(c, 'saddle') },
	{ id: 'slide', when: (c) => c.land === 'arctic' },
	{ id: 'fishing', when: (c) => c.land === 'arctic' && owns(c, 'ice-pick') },
	{ id: 'skis', when: (c) => c.land === 'arctic' && owns(c, 'skis') },
	{ id: 'worlds', keys: true },
	{ id: 'friend' },
	{ id: 'where' },
	{ id: 'home', when: (c) => c.world !== c.home },
	{ id: 'whosHere', keys: true, when: (c) => c.others > 0 },
	{ id: 'challenge', keys: true },
	{ id: 'badges', keys: true },
	...LAND_IDS.flatMap((land, i): Tip[] => {
		const { next } = LAND_TIPS[land];
		const to = LAND_IDS[i + 1];
		if (next === null || to === undefined) return [];
		return [
			{ id: next, when: (c) => c.land === land && c.open.includes(to) && !c.unlocked.includes(to) }
		];
	}),
	{ id: 'lands', when: (c) => LAND_IDS.some((l) => l !== FIRST_LAND && c.unlocked.includes(l)) }
];

/** Whether tip `tip` applies to the kid in `context`. */
export function applies(tip: Tip, context: TipContext): boolean {
	return tip.when?.(context) ?? true;
}

/**
 * The tip to show now, by id, given the ids `shown` before, the one shown
 * longest ago first and the last one last (`remember`): the first tip of
 * `TIPS` that applies and was never shown; once every one that applies was,
 * the one of them shown longest ago, so the same tip never comes twice in a
 * row while two apply. Were none to apply, the first tip.
 */
export function pickTip(context: TipContext, shown: readonly string[]): string {
	const fitting = TIPS.filter((tip) => applies(tip, context));
	const pool = fitting.length > 0 ? fitting : TIPS.slice(0, 1);
	const fresh = pool.find((tip) => !shown.includes(tip.id));
	if (fresh) return fresh.id;
	let oldest = pool[0]!;
	for (const tip of pool) {
		if (shown.indexOf(tip.id) < shown.indexOf(oldest.id)) oldest = tip;
	}
	return oldest.id;
}

/** `shown` with `id` moved to its end: the last one shown. */
export function remember(shown: readonly string[], id: string): string[] {
	return [...shown.filter((other) => other !== id), id];
}

/** The copy key of tip `id`'s words, with the touch controls on (`touch`) or not. */
export function tipKey(id: string, touch: boolean): string {
	const tip = TIPS.find((t) => t.id === id);
	if (!tip?.keys) return `tips.list.${id}`;
	return `tips.list.${id}.${touch ? 'touch' : 'keys'}`;
}

/**
 * What the words under a tip's copy `key` read: `of`, for a tip towards the next land, how
 * many different animals that land asks for (the engine's `opensAt`).
 */
export function tipParams(key: string): { of?: number } {
	const at = LAND_IDS.findIndex((land) => `tips.list.${LAND_TIPS[land].next}` === key);
	const progress = at < 0 ? null : unlockProgress(LAND_IDS[at + 1], []);
	return progress ? { of: progress.of } : {};
}

/** The `localStorage` key the tips shown are kept under, on this device. */
export const TIPS_KEY = 'animath.tips';

/** The ids kept in `text`, in their order: tips this build has, each once; anything else is none. */
export function readShown(text: string | null): string[] {
	const parsed = parseJson(text ?? '');
	if (!Array.isArray(parsed)) return [];
	const known = new Set(TIPS.map((tip) => tip.id));
	return parsed.filter(
		(id, i): id is string => typeof id === 'string' && known.has(id) && parsed.indexOf(id) === i
	);
}

/**
 * The tips shown on this device: read from `store` at the first tip, then
 * kept here and written back after each, so a store that cannot keep them
 * (blocked, full) still never repeats a tip within a visit.
 */
export class TipMemory {
	private shown: string[] | null = null;

	constructor(private readonly store: KeyValueStore | null) {}

	/** The copy key of the tip to show now, remembered as shown. */
	next(context: TipContext, onTouch: boolean): string {
		this.shown ??= readShown(this.store?.get(TIPS_KEY) ?? null);
		const id = pickTip(context, this.shown);
		this.shown = remember(this.shown, id);
		this.store?.set(TIPS_KEY, JSON.stringify(this.shown));
		return tipKey(id, onTouch);
	}
}

/** The kid's game and world now, as the tips read them. */
export function tipContext(): TipContext {
	return {
		land: game.land,
		items: game.items,
		skins: game.skins,
		outfit: game.outfit,
		party: game.party.map((animal) => animal.speciesId),
		caught: game.caught,
		told: game.told,
		unlocked: game.unlocked,
		open: availableLands(),
		world: game.world,
		home: game.home,
		others: presence.roster.length,
		canMakeAccount: account.name === null && account.ready,
		// The day the druid's hat and festival follow: `?day=` in a throwaway game.
		festival: festivalUp(flags.day ?? localDay())?.id ?? null
	};
}

let memory: TipMemory | null = null;

/** Picks the tip to show now, remembers on this device that it was shown, and returns its copy key. */
export function nextTip(): string {
	memory ??= new TipMemory(browserStore());
	return memory.next(tipContext(), touch.on);
}
