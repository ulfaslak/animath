import {
	FIRST_LAND,
	bundles,
	getFestival,
	kindGoingHome,
	needsHealing,
	type AnimalInstance,
	type FestivalId,
	type ItemId,
	type LandId,
	type Puzzle,
	type Quest,
	type QuestOffer
} from '@mathgame/engine';
import type { DoctorLine } from '../doctor/lines';
import type { DoctorTab } from '../doctor/tabs';

import { DOCTOR_TABS } from '../doctor/tabs';

export { DOCTOR_TABS, type DoctorTab } from '../doctor/tabs';

/**
 * What the doctor's card shows. Filled only by `DoctorController`, which
 * plays the authority's doctor events back a beat at a time (a judgement,
 * then a heal, animals going home, tokens changing hands) before showing the
 * latest state, as the battle screen does. Svelte components read it and
 * never write it.
 *
 * The card has five tabs ([[UI_SPEC]] § Doctor): **heal** (the hurt animals),
 * **home** (set animals free, home to the wild, for tokens), **shop** (buy an
 * item with tokens), **ask** (about an animal not caught yet, for a puzzle)
 * and **fly** (to another land, for a puzzle; only where there is another
 * land to list). While a festival is up (Christmas, or a holiday) its button over it opens
 * a sixth, **calendar**, as a card of its own: the calendar's doors, a
 * puzzle each, and Back to the tab it came from (`from`). `screen` says what the keyboard does: `list` moves the
 * cursor over the tab's rows (← → change the tab), `confirm` asks before a
 * hand-over, `offer` asks whether to take the surprise trip the druid
 * offers (`surpriseLand`), `quest` whether to take the quest he offers,
 * `puzzle` types an answer (a healing puzzle or a
 * token sum), `told` shows the animal the druid just told about, or the one
 * behind a calendar door, on the whole card, until Enter, a tap on OK or
 * Escape puts it away, and `busy` ignores
 * everything but Escape while a beat plays.
 */
export type DoctorScreen = 'list' | 'confirm' | 'offer' | 'quest' | 'puzzle' | 'told' | 'busy';

/** The token sum that is open: what it is for, and what changes hands. */
export type DoctorTrade =
	| { kind: 'home'; ids: readonly string[]; reward: number }
	| { kind: 'buy'; itemId: ItemId; price: number };

/**
 * A row of a tab's list. The animals come in their species' bundles (the
 * order each species first comes in the party, then party order within it),
 * since one healing puzzle helps a whole species; `groupStart` marks the
 * first row of a bundle after the first. On **home** a bundle of several
 * animals has a row of its own over them, `bundle` ("Fox ×40"), which picks
 * or unpicks the whole kind at once. `send` is Set free's button, and `bye`
 * ends every tab's list; `back` ends the calendar's, back to the tab it came from.
 */
export type DoctorRow =
	| { kind: 'bundle'; speciesId: string; groupStart: boolean }
	| { kind: 'animal'; partyIndex: number; groupStart: boolean }
	/** The druid's quest, over the heal tab's animals: the one he offers, or the one under way. */
	| { kind: 'quest' }
	| { kind: 'item'; itemId: ItemId }
	/** Another land, on the fly tab: a flight there, or (locked) why not yet. */
	| { kind: 'land'; land: LandId }
	/** The ask tab's one row: the druid's puzzle, and then an animal not caught yet. */
	| { kind: 'reveal' }
	/** A door of the festival up, from 1, on the calendar's card. */
	| { kind: 'door'; door: number }
	| { kind: 'send' }
	| { kind: 'bye' }
	| { kind: 'back' };

class DoctorView {
	/** True from `doctor-visit-started` until `doctor-visit-ended`. */
	active = $state(false);
	party = $state<AnimalInstance[]>([]);
	/** The player's tokens as the card shows them: they change on their beat. */
	tokens = $state(0);
	/** The ids of the items the player owns, as the card shows them. */
	items = $state<string[]>([]);
	/** What the shop sells in this visit. */
	shop = $state<ItemId[]>([]);
	/** The land the tent is in: what the shop's prices and the money are. */
	land = $state<LandId>(FIRST_LAND);
	/**
	 * The other lands the fly tab lists, in their order: every land this
	 * build flies to but this one, locked ones too (greyed: the card says how
	 * to unlock them). Empty: no fly tab.
	 */
	lands = $state<LandId[]>([]);
	/** The lands the kid has unlocked: where they may fly. */
	unlocked = $state<string[]>([]);
	/** The land whose fare is asked, while it is. */
	fare = $state<LandId | null>(null);
	/** The druid's puzzle for an animal not caught yet is asked. */
	revealing = $state(false);
	/**
	 * The festival whose doors the calendar's card has: the one up on the
	 * kid's day, and Christmas (nothing of which shows) while none is.
	 */
	festival = $state<FestivalId>('christmas');
	/** The kid's day as the visit opened, `YYYY-MM-DD`: when a door whose day has not come opens. */
	today = $state<string | null>(null);
	/**
	 * The doors that promise a skin as well as an animal: the festival's skin
	 * doors, while there is a skin of its left to win. A kid who owns them all
	 * is promised none.
	 */
	skinDoors = $state<number[]>([]);
	/**
	 * How many calendar doors are open on the kid's day (`doorsOpen`): 0 while
	 * no festival is up, and then there is no festive button and no calendar.
	 */
	doorsOpen = $state(0);
	/** The calendar doors opened this year, by number. */
	doorsOpened = $state<number[]>([]);
	/** Today's own door (`todaysDoor`), or null: Christmas Day and after, or the calendar is not up. */
	todaysDoor = $state<number | null>(null);
	/** The calendar door whose puzzle is asked, while it is. */
	door = $state<number | null>(null);
	/**
	 * The animal behind a calendar door, on the whole card from its beat (or
	 * a door opened before, picked again) until the kid puts it away:
	 * `observed` when this opening put it in the book as seen, `skin` the
	 * skin this opening won (a skin door, [[PRODUCT]] §4
	 * "Skins"), null on any other door and on a door picked again.
	 */
	unveiled = $state<{
		door: number;
		speciesId: string;
		observed: boolean;
		skin: string | null;
	} | null>(null);
	/**
	 * The skin an unveiled door won is on the card in its animal's place: the
	 * second step of a skin door's reveal, after Thank you! on the animal.
	 */
	prize = $state(false);
	/**
	 * The animal the druid just told about: the card shows it, its picture,
	 * what it is like and where to look, on the whole card, from its beat
	 * until the kid puts it away (the animal book keeps it).
	 */
	told = $state<string | null>(null);
	/** What the doctor is saying, worded by the card in the language on screen. */
	line = $state<DoctorLine | null>(null);
	tab = $state<DoctorTab>('heal');
	/** The tab the calendar's card was opened from, which Back (and Escape) goes back to. */
	from = $state<DoctorTab>('heal');
	/** Highlighted row: an index into the tab's rows (`tabRows`). */
	cursor = $state(0);
	/** The animals picked on the home tab to go home, by id. */
	marked = $state<string[]>([]);
	/** The quest the druid offers in this visit, or null. */
	questOffer = $state.raw<QuestOffer | null>(null);
	/** The quest under way, or null: done, or none taken. */
	quest = $state.raw<Quest | null>(null);
	/** The land of the surprise trip offered, while it is. */
	offer = $state<LandId | null>(null);
	/**
	 * The two choices of the confirm before a hand-over (0 lights "No, keep
	 * them", 1 "Yes, bye bye!"), of the surprise trip (0 "Not now", 1 "Yes, let's fly!")
	 * and of the quest (0 "Not now", 1 "Yes, I'll do it!").
	 */
	confirm = $state<0 | 1>(0);
	/** The animal whose healing puzzle is open. */
	patient = $state<number | null>(null);
	/** The token sum that is open, or null. */
	trade = $state<DoctorTrade | null>(null);
	/** The tokens the open token sum starts from. */
	balance = $state(0);
	puzzle = $state<Puzzle | null>(null);
	/** The answer typed so far. */
	input = $state('');
	/** How the last answer was judged. Never the right answer: the kid may meet it again. */
	judged = $state<{ correct: boolean } | null>(null);
	/** The open puzzle shows its hint: the kid asked for it (H, or the Hint button). */
	hinted = $state(false);
	screen = $state<DoctorScreen>('busy');
	/**
	 * The heal being cheered, from its beat until the list takes keys again:
	 * each healed animal's row (by party index) lights up and a "+N" pops over
	 * it; `n` restarts the pop.
	 */
	healed = $state<{ amounts: Record<number, number>; n: number } | null>(null);
	/** The animals going home, by id, while their goodbye plays. */
	leaving = $state<string[] | null>(null);
	/** Tokens just given or spent: the "+N" or "−N" over the tokens; `n` restarts it. */
	tokenPop = $state<{ amount: number; n: number } | null>(null);
	/** The item just bought, while its row cheers. */
	bought = $state<ItemId | null>(null);
	/** A row that can't be picked, shaking once; `n` restarts the shake. */
	shake = $state<{ row: number; n: number } | null>(null);

	reset(): void {
		this.active = false;
		this.party = [];
		this.tokens = 0;
		this.items = [];
		this.shop = [];
		this.land = FIRST_LAND;
		this.lands = [];
		this.unlocked = [];
		this.fare = null;
		this.revealing = false;
		this.festival = 'christmas';
		this.today = null;
		this.skinDoors = [];
		this.doorsOpen = 0;
		this.doorsOpened = [];
		this.todaysDoor = null;
		this.door = null;
		this.unveiled = null;
		this.prize = false;
		this.told = null;
		this.offer = null;
		this.questOffer = null;
		this.quest = null;
		this.line = null;
		this.tab = 'heal';
		this.from = 'heal';
		this.cursor = 0;
		this.marked = [];
		this.confirm = 0;
		this.patient = null;
		this.trade = null;
		this.balance = 0;
		this.puzzle = null;
		this.input = '';
		this.judged = null;
		this.hinted = false;
		this.screen = 'busy';
		this.healed = null;
		this.leaving = null;
		this.tokenPop = null;
		this.bought = null;
		this.shake = null;
	}
}

export const doctor = new DoctorView();

/** The party indexes the doctor can help, in party order. Healthy animals are shown but skipped. */
export function hurtIndexes(party: readonly AnimalInstance[]): number[] {
	const out: number[] = [];
	party.forEach((a, i) => {
		if (needsHealing(a)) out.push(i);
	});
	return out;
}

/**
 * Whether the festive button shows over the card: a festival is up (Christmas,
 * or a holiday), its card is not the one on screen, and no question waits for
 * an answer (the confirm, the druid's surprise).
 */
export function calendarButton(view: {
	doorsOpen: number;
	tab: DoctorTab;
	screen: DoctorScreen;
}): boolean {
	return (
		view.doorsOpen > 0 &&
		view.tab !== 'calendar' &&
		view.screen !== 'confirm' &&
		view.screen !== 'offer' &&
		view.screen !== 'quest'
	);
}

/** The tabs the card shows: heal, set free, shop and ask, and fly when there is another land to list. */
export function doctorTabs(lands: readonly LandId[]): DoctorTab[] {
	return DOCTOR_TABS.filter((tab) => tab !== 'fly' || lands.length > 0);
}

/**
 * The rows of a tab's list, top to bottom. Ask's has the druid's tip; the
 * calendar's every door of the festival up (24 at Christmas), the ones whose day has not come too, and Back.
 * With a `quest` offered or under way, heal's has its row first.
 */
export function tabRows(
	tab: DoctorTab,
	party: readonly AnimalInstance[],
	shop: readonly ItemId[],
	lands: readonly LandId[] = [],
	quest = false,
	festival: FestivalId = 'christmas'
): DoctorRow[] {
	if (tab === 'shop') {
		return [...shop.map((itemId) => ({ kind: 'item' as const, itemId })), { kind: 'bye' }];
	}
	if (tab === 'fly') {
		return [...lands.map((land) => ({ kind: 'land' as const, land })), { kind: 'bye' }];
	}
	if (tab === 'ask') return [{ kind: 'reveal' }, { kind: 'bye' }];
	if (tab === 'calendar') {
		const doors = getFestival(festival).animals.map((_, i) => ({
			kind: 'door' as const,
			door: i + 1
		}));
		return [...doors, { kind: 'back' }];
	}
	const animals = bundles(party).flatMap((bundle, b): DoctorRow[] => {
		const head = tab === 'home' && bundle.animals.length > 1;
		const rows = bundle.slots.map((partyIndex, k): DoctorRow => ({
			kind: 'animal',
			partyIndex,
			groupStart: b > 0 && k === 0 && !head
		}));
		return head
			? [{ kind: 'bundle', speciesId: bundle.speciesId, groupStart: b > 0 }, ...rows]
			: rows;
	});
	return tab === 'home'
		? [...animals, { kind: 'send' }, { kind: 'bye' }]
		: [...(quest ? [{ kind: 'quest' as const }] : []), ...animals, { kind: 'bye' }];
}

/**
 * The rows the cursor stops on: on **heal** the animals who need the doctor
 * (fit ones are shown, greyed, and skipped) and the druid's quest; on **home** every animal and
 * every bundle's row, and Set them free once one is picked; on **shop** every
 * item, the ones that can't be bought too (the card says why); on **ask** its
 * row, with every animal caught too (the druid says so); every door of the
 * calendar, the ones whose day has not come too (the druid says when); and
 * Bye on every tab, Back on the calendar.
 */
export function rowStops(rows: readonly DoctorRow[], view: StopsView): number[] {
	return rows.flatMap((row, k) => {
		switch (row.kind) {
			case 'animal':
				return view.tab !== 'heal' || needsHealing(view.party[row.partyIndex]!) ? [k] : [];
			case 'send':
				return view.marked.length > 0 ? [k] : [];
			case 'quest':
			case 'bundle':
			case 'item':
			case 'land':
			case 'reveal':
			case 'door':
			case 'bye':
			case 'back':
				return [k];
		}
	});
}

/** What `rowStops` reads. */
export interface StopsView {
	tab: DoctorTab;
	party: readonly AnimalInstance[];
	marked: readonly string[];
}

/** What `kindPicked` and `kindGoing` read. */
export interface PicksView {
	party: readonly AnimalInstance[];
	marked: readonly string[];
}

/**
 * The animals of a kind that go home once its row is picked: the ones
 * picked already and the ones a pick on the row adds (the engine's
 * `kindGoingHome`), in party order. All of the kind, but for the one who
 * stays when the kind is all that stands. Its row says what they bring, so
 * the number on the row is the number the sum adds.
 */
export function kindGoing(speciesId: string, view: PicksView): AnimalInstance[] {
	const going = new Set([...view.marked, ...kindGoingHome(view.party, view.marked, speciesId)]);
	return view.party.filter((a) => a.speciesId === speciesId && going.has(a.id));
}

/**
 * How much of a kind is picked to go home, for its bundle row's check box:
 * `none`; `all`, once every one of the kind that may go is picked (the one
 * who stays aside, when one must: the engine's `kindGoingHome` adds nobody
 * more); else `some`. A pick on the row adds the rest while it is `none` or
 * `some`, and takes the whole kind back while it is `all`.
 */
export function kindPicked(speciesId: string, view: PicksView): 'none' | 'some' | 'all' {
	const marked = new Set(view.marked);
	if (!view.party.some((a) => a.speciesId === speciesId && marked.has(a.id))) return 'none';
	return kindGoingHome(view.party, view.marked, speciesId).length === 0 ? 'all' : 'some';
}

/**
 * The stop `delta` rows away from `from` in `stops`, wrapping round. When
 * `from` is not a stop (the animal there was just healed), the search starts
 * from where it would be.
 */
export function stepCursor(stops: readonly number[], from: number, delta: 1 | -1): number {
	if (stops.length === 0) return from;
	const at = stops.indexOf(from);
	if (at >= 0) return stops[(at + delta + stops.length) % stops.length]!;
	const next = stops.findIndex((s) => s > from);
	const i = next === -1 ? 0 : next;
	return delta === 1 ? stops[i]! : stops[(i - 1 + stops.length) % stops.length]!;
}
