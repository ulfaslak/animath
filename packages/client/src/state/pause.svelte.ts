import {
	bundles,
	leadRealmOf,
	leadRefusal,
	parseWorldNumber,
	speciesLeadRefusal,
	type AnimalInstance,
	type LeadRefusal,
	type Realm
} from '@mathgame/engine';
import { flags } from '../flags';
import { account } from './account.svelte';

/**
 * What the pause menu shows and which screen the keys drive. Written only by
 * `PauseController`, except `draft` and `ideaDraft`, which the name box and
 * the idea box bind as the player types. The team itself is `game.party`, which only authority events change.
 *
 * `screen`: `list` walks the team's cards (one per species, in battle order)
 * and then the menu items; `bundle` is what can be done with a card of
 * several animals, and its animals; `options` is what can be done with the
 * picked animal; `naming` is the name box; `worlds` is the Worlds screen:
 * the world the player is in and their home, a number pad for a world's
 * number, Go, Go home and Back; `players` is who else is in this world,
 * each one a "Go to" (`presence.roster`); `book` is the animal book, a page
 * per land (`book.land`) with a card for every species of the land in the
 * book's order (`bookOrder`), the lit one `option`; `puzzles` is "My
 * puzzles", a row per topic (`statRows`), the lit one `option`; `badges`
 * is "My badges", a medal for every badge there is, family by family
 * (`BADGE_IDS`' order), the lit one `option`; `settings`
 * is the Settings screen, in the menu's place: Language, Sound and the
 * account's rows (`settingsRows`), the lit one `option`; `logOut` asks on
 * the Settings screen's right whether the kid remembers their password,
 * before Log out does it: `option` 0 stays, 1 logs out. `idea` is the idea
 * card, drawn in the menu's place (`IdeaCard`, never `PauseMenu`), opened only
 * from the explore HUD's light bulb (`IDEAS_KEY`), and Back goes back to the
 * game: a menu open on it is the menu to every gate that asks, so walking,
 * challenges and the druid's way wait while a kid writes.
 */
export type PauseScreen =
	| 'list'
	| 'bundle'
	| 'options'
	| 'naming'
	| 'worlds'
	| 'players'
	| 'book'
	| 'puzzles'
	| 'badges'
	| 'skins'
	| 'settings'
	| 'logOut'
	| 'idea'
	| 'map';

/**
 * The idea card's state ([[UI_SPEC]] § Explore mode, "Ideas"): `writing`, with
 * a note under the box when there is one to say; `sending` while the idea is
 * on its way (`ideas.ts`); `sent`, the thank-you with its one button.
 */
export type IdeaPhase = 'writing' | 'sending' | 'sent';

/** What the idea card says under the box: nothing typed, it did not go, or too many too fast. */
export type IdeaNote = 'empty' | 'failed' | 'tooMany';

/**
 * The rows under the team, in order: Worlds and Who's here, side by side,
 * then "Keep playing" and Quit to title, side by side; and last "My
 * puzzles", the animal book, "My badges", Skins and Settings, side by side at the
 * top, on the menu's title line, so up from the first card reaches Settings and down
 * from the last row comes round to "My puzzles". A new row is a new id
 * here, its place on a line of `MENU_LINES` (which `PauseMenu.svelte`
 * draws, the title line by hand), its label there, and its case in
 * `PauseController.chooseItem` — the cursor and keys already count every
 * row, and a test fails while a row has no line. Rows side by side take left and right to step between each
 * other. `worlds` opens the Worlds screen, with the world the player is in
 * beside it; `players` opens the list of the other players in this world
 * on the right, where picking one goes to them; `quit` (Start screen) saves
 * the game as it stands and goes back to the title, where Continue picks it
 * up; `puzzles` opens "My puzzles" in the menu's place, `book` the animal
 * book, `badges` "My badges", `skins` the Skins page (the skins won, to put
 * on and take off), and `settings` the Settings screen (`SETTINGS`).
 */
export const MENU_ITEMS = [
	'worlds',
	'players',
	'resume',
	'quit',
	'puzzles',
	'book',
	'badges',
	'skins',
	'settings'
] as const;
export type MenuItem = (typeof MENU_ITEMS)[number];

/**
 * Rows drawn side by side on one line, so the menu keeps its height (eight
 * cards fit 1024×768): Worlds beside Who's here, Keep playing beside Start
 * screen, and on the title line "My puzzles", the book, "My badges", Skins
 * and Settings. Each line is neighbours in `MENU_ITEMS`. Up and down walk them
 * in order as any rows; left and right step between them.
 */
export const MENU_LINES: readonly (readonly MenuItem[])[] = [
	['worlds', 'players'],
	['resume', 'quit'],
	['puzzles', 'book', 'badges', 'skins', 'settings']
];

/** The rows drawn on the line `item` is on. */
export function lineOf(item: MenuItem): readonly MenuItem[] {
	return MENU_LINES.find((l) => l.includes(item)) ?? [item];
}

/**
 * The Settings screen's rows, in order: Language, Sound, the account's rows
 * (as `settingsRows` shows them), and last Back, drawn on the screen's title
 * line, so up from Language reaches it and down from the last row comes
 * round to it. `language` switches every word on screen to the next
 * language at once and remembers it on this device; `sound` turns the
 * sound off and on (`sfx`); both also take left and right
 * (`PauseController.settingKey`). The account's rows open the account
 * card, or ask on the right and then log out (`PauseHooks`); `back` goes
 * back to the team, on the Settings row.
 */
export const SETTINGS = [
	'language',
	'sound',
	'newName',
	'makeAccount',
	'logIn',
	'newPassword',
	'logOut',
	'back'
] as const;
export type Setting = (typeof SETTINGS)[number];

/** The account's rows of the Settings screen: those `settingsRows` shows or hides. */
export const ACCOUNT_ROWS: readonly Setting[] = [
	'newName',
	'makeAccount',
	'logIn',
	'newPassword',
	'logOut'
];

/**
 * The Settings screen's rows now. The account rows ([[UI_SPEC]] § Accounts)
 * follow who is playing: a guest has "New name", "Make an account" and "Log
 * in"; a player logged in has "New name" and "New password" while the
 * session is live, then "Log out", and "Log in" again once the server has
 * said the session is over. A guest's new name is the game's alone, so it
 * needs no server; every other row but "Log out" shows only while the
 * server says it can keep an account (`account.ready`), and an account's
 * new name only then too. A throwaway game (`?new` and the like) has none:
 * it saves nothing, so it has no game to keep safe, nor a name to change.
 */
export function settingsRows(): Setting[] {
	return SETTINGS.filter((row) => {
		if (!ACCOUNT_ROWS.includes(row)) return true;
		if (flags.throwaway) return false;
		if (row === 'logOut') return account.name !== null;
		if (row === 'newName' && account.name === null) return true;
		if (!account.ready) return false;
		if (row === 'newName' || row === 'newPassword') {
			return account.name !== null && account.session === 'live';
		}
		return account.name === null || (row === 'logIn' && account.session === 'ended');
	});
}

class PauseView {
	/** True from Escape in explore until the menu is closed. Walking waits meanwhile. */
	open = $state(false);
	screen = $state<PauseScreen>('list');
	/** Highlighted row of the list: the team's cards in order, then `MENU_ITEMS`. */
	cursor = $state(0);
	/**
	 * The card of several animals open on the right (`bundle`), by species;
	 * it stays set while one of its animals is picked, so Back returns to it.
	 */
	species = $state<string | null>(null);
	/** The animal the options and the name box are for, by id, so it stays picked as it moves. */
	picked = $state<string | null>(null);
	/**
	 * Highlighted row on the right: an option, or on a card's screen an option
	 * or an animal; on the Worlds screen a row; in the animal book the lit
	 * card, by its place on the open page (`bookOrder(book.land)`); in "My
	 * puzzles" the lit row; in "My badges" the lit medal, by its place in
	 * `BADGE_IDS`; on the Settings screen the lit row of `settingsRows()`.
	 */
	option = $state(0);
	/**
	 * How many medals "My badges" lays to a row, told by its grid as the
	 * screen's width changes it, so up and down go a row. The page's layout,
	 * not the menu's state: `reset` leaves it.
	 */
	badgeColumns = $state(1);
	/** How many skins the Skins page lays to a row, told by its grid as `badgeColumns` is. */
	skinColumns = $state(1);
	/** The name typed so far. */
	draft = $state('');
	/** The world's number typed on the Worlds screen so far: up to `WORLD_DIGITS` digits. */
	worldDraft = $state('');
	/**
	 * The idea typed so far. It outlives the card, `reset` leaves it, so Not now
	 * or a battle never loses what a kid wrote; only an idea sent empties it.
	 */
	ideaDraft = $state('');
	ideaPhase = $state<IdeaPhase>('writing');
	ideaNote = $state<IdeaNote | null>(null);
	/**
	 * The menu was opened straight on "My badges" by the HUD's count of
	 * badges, so Back goes back to the game, not to the list.
	 */
	fromPlay = $state(false);

	reset(): void {
		this.open = false;
		this.screen = 'list';
		this.cursor = 0;
		this.species = null;
		this.picked = null;
		this.option = 0;
		this.draft = '';
		this.worldDraft = '';
		this.fromPlay = false;
		this.ideaPhase = 'writing';
		this.ideaNote = null;
	}
}

export const pause = new PauseView();

export type PartyOption = 'first' | 'up' | 'down' | 'name' | 'back';
export type BundleOption = 'first' | 'up' | 'down' | 'back';

export interface OptionRow<T extends string> {
	id: T;
	/** An option that can't be done now is shown greyed and skipped by the cursor. */
	enabled: boolean;
}

/**
 * Why "Make active" is greyed, said under the options so a kid knows: the
 * animal can't go first where the player stands (out on the water it can't
 * swim, `cantSwim`), it is tired, or it goes first already (on land a sea
 * animal, which goes first in the water, `alreadySwim`). The engine's own
 * refusal (`leadRefusal`, `speciesLeadRefusal`), so the panel says what the
 * number key's line says.
 */
export type NotFirst = 'cantSwim' | 'tired' | 'already' | 'alreadySwim';

/** Why the animal in slot `index` can't go first where the player stands in `realm`; null if it can. */
export function whyNotFirst(
	party: readonly AnimalInstance[],
	index: number,
	realm: Realm = 'land'
): NotFirst | null {
	const animal = party[index];
	return animal
		? notFirst(leadRefusal(party, animal.id, realm), leadRealmOf(animal.speciesId, realm) !== realm)
		: null;
}

/** Why the card of `speciesId` can't go first where the player stands in `realm`; null if it can. */
export function whyCardNotFirst(
	party: readonly AnimalInstance[],
	speciesId: string,
	realm: Realm = 'land'
): NotFirst | null {
	return notFirst(
		speciesLeadRefusal(party, speciesId, realm),
		leadRealmOf(speciesId, realm) !== realm
	);
}

/**
 * The engine's refusal, said as the panel says it; `elsewhere` when the
 * animal would go first somewhere else than where the player stands (on
 * land, a sea animal in the water).
 */
function notFirst(refusal: LeadRefusal | null, elsewhere: boolean): NotFirst | null {
	switch (refusal) {
		case 'cannot-fight-here':
			return 'cantSwim';
		case 'tired':
			return 'tired';
		case 'already-lead':
			return elsewhere ? 'alreadySwim' : 'already';
		case null:
			return null;
	}
}

/**
 * What can be done with the animal in slot `index`, where the player stands
 * in `realm`. "Make active" is the engine's `select-lead`, so it is offered only
 * where that would be accepted (`whyNotFirst`): the animal can go first
 * from there (out on the water, it swims; on land a sea animal goes first in
 * the water, `leadRealmOf`), is not tired and does not lead already
 * everywhere it would. Moving is
 * within its card when the card holds others of its kind (the engine's
 * `reorder`), and the card itself when the animal is alone on it
 * (`move-species`), so it is greyed at the end it can't go past.
 */
export function partyOptions(
	party: readonly AnimalInstance[],
	index: number,
	realm: Realm = 'land'
): OptionRow<PartyOption>[] {
	const animal = party[index];
	const list = bundles(party);
	const place = list.findIndex((b) => b.speciesId === animal?.speciesId);
	const bundle = list[place];
	const alone = bundle?.animals.length === 1;
	const at = bundle ? bundle.slots.indexOf(index) : -1;
	return [
		{ id: 'first', enabled: !!animal && whyNotFirst(party, index, realm) === null },
		{ id: 'up', enabled: alone ? place > 0 : at > 0 },
		{
			id: 'down',
			enabled: alone ? place < list.length - 1 : !!bundle && at >= 0 && at < bundle.slots.length - 1
		},
		{ id: 'name', enabled: true },
		{ id: 'back', enabled: true }
	];
}

/** A row of a card's screen: one of the card's options, or one of its animals. */
export type CardRow =
	| ({ kind: 'option' } & OptionRow<BundleOption>)
	| { kind: 'animal'; animal: AnimalInstance; enabled: true };

/**
 * The rows of the card of `speciesId` on the right of the menu, in order: its
 * options (`bundleOptions`), then its animals in party order, each of which
 * opens its own options. One cursor walks them all, and a tap on row `i` is
 * `option:<i>`.
 */
export function cardRows(
	party: readonly AnimalInstance[],
	speciesId: string,
	realm: Realm = 'land'
): CardRow[] {
	const bundle = bundles(party).find((b) => b.speciesId === speciesId);
	return [
		...bundleOptions(party, speciesId, realm).map((o) => ({ kind: 'option' as const, ...o })),
		...(bundle?.animals ?? []).map((animal) => ({
			kind: 'animal' as const,
			animal,
			enabled: true as const
		}))
	];
}

/**
 * What can be done with the card of `speciesId`, where the player stands in
 * `realm`: go first (the engine's `lead-species`, offered while the species
 * can go first from there, one of its animals stands and none of them leads
 * already everywhere it would: `whyCardNotFirst`), move up or down among the cards
 * (`move-species`), back.
 */
export function bundleOptions(
	party: readonly AnimalInstance[],
	speciesId: string,
	realm: Realm = 'land'
): OptionRow<BundleOption>[] {
	const list = bundles(party);
	const place = list.findIndex((b) => b.speciesId === speciesId);
	const bundle = list[place];
	return [
		{ id: 'first', enabled: !!bundle && whyCardNotFirst(party, speciesId, realm) === null },
		{ id: 'up', enabled: place > 0 },
		{ id: 'down', enabled: place >= 0 && place < list.length - 1 },
		{ id: 'back', enabled: true }
	];
}

/** The most digits a world's number has (9999). */
export const WORLD_DIGITS = 4;

export type WorldOption = 'go' | 'home' | 'back';

/**
 * Why Go is greyed on the Worlds screen, said under it: nothing typed yet
 * (`type`), a number that is no world (`notAWorld`: 0), or the world the
 * player is in (`here`).
 */
export type NoGo = 'type' | 'notAWorld' | 'here';

/** Why the Worlds screen's Go can't go to what is typed; null when it can. */
export function whyNoGo(draft: string, world: number): NoGo | null {
	if (draft === '') return 'type';
	const to = parseWorldNumber(draft);
	if (to === null) return 'notAWorld';
	return to === world ? 'here' : null;
}

/**
 * The Worlds screen's rows, in order: Go (to the world typed, while it is
 * one and not the world the player is in: `whyNoGo`), Go home (while the
 * player is away from home), Back. The number pad is not a row: its keys are
 * keys, a digit, Backspace and Enter.
 */
export function worldRows(draft: string, world: number, home: number): OptionRow<WorldOption>[] {
	return [
		{ id: 'go', enabled: whyNoGo(draft, world) === null },
		{ id: 'home', enabled: world !== home },
		{ id: 'back', enabled: true }
	];
}
