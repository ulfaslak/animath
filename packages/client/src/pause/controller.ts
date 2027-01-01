import {
	ALL_PUZZLE_TOPICS,
	BADGE_FAMILIES,
	BADGE_IDS,
	bookOrder,
	bundles,
	parseWorldNumber,
	type Authority,
	type GameEvent,
	type LandId,
	type PartyIntent,
	wornSet
} from '@mathgame/engine';
import { sfx } from '../audio/sfx.svelte';
import { isLanguage, language, nextLanguage } from '../copy';
import { isShortcut, keyName } from '../input/keyboard';
import { PickGuard } from '../input/pick-guard';
import {
	BADGES_KEY,
	IDEAS_KEY,
	MAP_KEY,
	tappedLand,
	tappedLanguage,
	tappedOption,
	tappedRow
} from '../input/press';
import { clipIdea, sendIdea } from '../ideas';
import { book, bookLands } from '../state/book.svelte';
import { game } from '../state/game.svelte';
import { PAN_STEP, ZOOM_STEP } from '../map/look';
import { mapLook } from '../state/map-look.svelte';
import { hud } from '../state/hud.svelte';
import { wardrobeRows, wardrobeTiles } from '../state/wardrobe.svelte';
import { presence } from '../state/presence.svelte';
import {
	MENU_ITEMS,
	lineOf,
	WORLD_DIGITS,
	cardRows,
	partyOptions,
	pause,
	settingsRows,
	worldRows,
	type BundleOption,
	type MenuItem,
	type PartyOption,
	type Setting,
	type WorldOption
} from '../state/pause.svelte';

/** What the menu's rows hand to the rest of the page (`main.ts`). */
export interface PauseHooks {
	/** Takes a trip to another world; without it, the `travel` intent goes at once. */
	travel?: (world: number) => void;
	/** Goes to another player, by public id (the presence controller's). */
	goTo?: (pid: string) => void;
	/** "Make an account": the account card, with the game on screen (`AccountController`'s). */
	makeAccount?: () => void;
	/** "Log in": the account card, to log in. */
	logIn?: () => void;
	/** "New password": the account card, for a new one. */
	newPassword?: () => void;
	/** "New name": the account card, for a new name for the player, guest or account. */
	newName?: () => void;
	/** "Log out": saved, and the page starts again as a guest. */
	logOut?: () => void;
}

/**
 * The pause menu, opened with Escape in explore: the team's cards in battle
 * order (one per species), where a card can move up or down (which picks who
 * goes first) and its animals can go first, move within the card or get a
 * name; then Worlds and Who's here, and "Keep playing" and "Start screen",
 * each two side by side; and on the title line "My puzzles", the animal
 * book, "My badges" and Settings. A card of one animal is that animal: picking it opens the
 * animal's options, and its moves move the card. A card of several opens
 * its own screen on the right: its options, then its animals, each of which
 * opens its options.
 *
 * Keys become menu moves and `party` intents; the menu then shows whatever
 * the authority's `party-edited` says, so a refused edit simply changes
 * nothing. `main.ts` sends keys here only in explore and switches explore
 * input off while the menu is open, so walking waits and W A S D typed into
 * the name box are letters, not steps.
 *
 * The Worlds row opens the Worlds screen in the menu's place: digits (the
 * number pad's too) type a world's number, Backspace takes one back, and Go,
 * Go home or Back. Going closes the menu and hands the trip to `travel`
 * (`main.ts`: the travel transition, which sends the `travel` intent under
 * its cover); without it, the intent goes at once.
 *
 * "Who's here" lists the other players in this world on the right
 * (`presence.roster`); picking one closes the menu and goes to them
 * (`goTo`, the presence controller's: it asks the server where they are,
 * then the authority to put the player there).
 *
 * Settings opens in the menu's place: Language and Sound, which Enter and
 * left and right change there and then, the account's rows
 * (`settingsRows`), and Back. "New name", "Make an account", "Log in" and
 * "New password" open the account card over the menu, which has the keys
 * again once the card goes; "Log out" asks first, on the right ("No, stay
 * logged in" lit first), after a quiet moment, since a kid who has
 * forgotten their password can't come back.
 *
 * "My puzzles", beside the book on the title line, opens in the menu's
 * place: a row per topic, one lit, the record shown and nothing done.
 * "My badges", beside the book, likewise: a medal for every badge, one lit.
 * A tap on the explore HUD's count of badges (`BADGES_KEY`) opens the menu
 * straight on it, and Back from there goes back to the game.
 *
 * A tap on the explore HUD's light bulb (`IDEAS_KEY`) opens the idea card in
 * the menu's place (`idea`): a box a kid writes an idea in, sent to the game's
 * server with Enter or Send (`ideas.ts`), the thank-you's OK or Escape back to
 * the game. Escape, or Not now, goes back to the game too, and what was typed
 * stays for next time; only an idea the server kept empties the box. One idea
 * is on its way at a time, whether the card is open or not.
 *
 * The animal book, the row on the menu's title line, opens in the menu's
 * place: a card for every species, lit one at a time. The arrows walk the
 * cards as they are laid out (`book.columns` to a row), a tap lights one,
 * Enter or a tap on the lit one makes its animal hop, and Escape or Back
 * goes back to the list, on the book's row. It changes nothing in the game:
 * what it shows is the authority's, from `welcome` and `book-changed`.
 */
export class PauseController {
	/** Log out's question takes a pick only after a quiet moment, as every choice does. */
	private guard = new PickGuard();
	/** An idea is on its way to the server: Send waits for its answer, even on a card opened again. */
	private ideaOnItsWay = false;
	/** The key last pressed on the open map: held, it goes on moving the map. */
	private mapHeld: string | null = null;

	constructor(
		private authority: Authority,
		private readonly options: PauseHooks = {}
	) {}

	/** A trip to another world: the transition's, which sends `travel` under its cover, or at once. */
	private travel(world: number): void {
		if (this.options.travel) this.options.travel(world);
		else this.authority.dispatch({ type: 'travel', world });
	}

	handle(event: GameEvent): void {
		switch (event.type) {
			case 'welcome':
			case 'game-left':
			case 'battle-started':
			case 'doctor-visit-started':
			case 'chest-visit-started':
				// Something else has the screen now; the menu never stays open under it.
				this.close();
				break;
			case 'travelled':
				// This player went to another world: the kid should see where they are. Another
				// player's trip is none of this menu's business.
				if (event.playerId === game.playerId) this.close();
				break;
			case 'party-edited':
				// The menu greys what the engine would refuse, so a refusal while it is open
				// is a bug worth a word to developers. With it closed the edit came from
				// explore (a number key, a card), where a refusal is an answer the HUD words
				// ("Rabbit is tired"), not a bug (#59).
				if (pause.open) {
					for (const e of event.events) {
						if (e.type === 'rejected') console.warn(`party intent rejected: ${e.reason}`);
					}
				}
				this.settle();
				break;
			case 'party-changed':
				this.settle();
				break;
		}
	}

	onKey(e: KeyboardEvent): void {
		// An input method is still building a character; its Enter and Escape are its own.
		// Safari ends the composition before the Enter that commits it arrives, so
		// that keydown says `isComposing: false`; its keyCode is still 229.
		if (e.isComposing || e.keyCode === 229) return;
		if (!pause.open) {
			if (e.key === 'Escape' && !e.repeat && !isShortcut(e)) {
				this.open();
				e.preventDefault();
			} else if (e.key === BADGES_KEY) {
				// The HUD's count of badges: the menu opens straight on My badges, its first
				// medal lit, and Back goes back to the game.
				this.open();
				pause.screen = 'badges';
				pause.fromPlay = true;
				e.preventDefault();
			} else if (e.key === MAP_KEY || (keyName(e) === 'm' && !isShortcut(e))) {
				// M, or a tap on the round map or the map's chip: the whole map, and Back or M
				// goes back to the game. Without this land's map, where to get one.
				e.preventDefault();
				if (e.repeat) return;
				if (game.hasMap) {
					this.open();
					pause.screen = 'map';
					pause.fromPlay = true;
					mapLook.reset();
					this.mapHeld = null;
				} else hud.noMap();
			} else if (e.key === IDEAS_KEY) {
				// The HUD's light bulb: the idea card, and Back goes back to the game.
				this.open();
				pause.screen = 'idea';
				pause.fromPlay = true;
				pause.ideaPhase = this.ideaOnItsWay ? 'sending' : 'writing';
				e.preventDefault();
			}
			return;
		}
		// The idea box takes letters as typed, Enter included, so it reads the key itself.
		if (pause.screen === 'idea') {
			this.ideaKey(e);
			return;
		}
		// The name box takes letters as typed, so it reads the key itself.
		if (pause.screen === 'naming') {
			this.namingKey(e);
			return;
		}
		if (isShortcut(e)) return; // leave browser shortcuts alone
		// Never act on auto-repeat: an arrow still held from walking must not scroll the menu.
		// Only the open map goes on moving, for a key that was pressed on it.
		if (e.repeat) {
			e.preventDefault();
			const held = keyName(e);
			if (pause.screen === 'map' && held === this.mapHeld) this.moveMap(held);
			return;
		}
		const key = keyName(e);
		const handled =
			pause.screen === 'map'
				? this.mapKey(key)
				: pause.screen === 'list'
					? this.listKey(key)
					: pause.screen === 'bundle'
						? this.cardKey(key)
						: pause.screen === 'worlds'
							? this.worldsKey(key)
							: pause.screen === 'players'
								? this.playersKey(key)
								: pause.screen === 'book'
									? this.bookKey(key)
									: pause.screen === 'puzzles'
										? this.puzzlesKey(key)
										: pause.screen === 'badges'
											? this.badgesKey(key)
											: pause.screen === 'skins'
												? this.skinsKey(key)
												: pause.screen === 'settings'
													? this.settingsKey(key)
													: pause.screen === 'logOut'
														? this.logOutKey(key)
														: this.optionsKey(key);
		if (handled) e.preventDefault();
	}

	/**
	 * The whole map, in the menu's place, from the game (M, or a tap on the
	 * round map or the map's chip): Escape, Back or M again goes back to the
	 * game. The arrows and W A S D move the map, + and − zoom it, 0 puts it
	 * back as it opened.
	 */
	private mapKey(key: string): boolean {
		this.mapHeld = key;
		if (this.moveMap(key)) return true;
		if (key !== 'Escape' && key !== 'm' && key !== MAP_KEY) return false;
		this.close();
		return true;
	}

	private moveMap(key: string): boolean {
		switch (key) {
			case 'ArrowUp':
			case 'w':
				mapLook.pan(0, -PAN_STEP);
				return true;
			case 'ArrowDown':
			case 's':
				mapLook.pan(0, PAN_STEP);
				return true;
			case 'ArrowLeft':
			case 'a':
				mapLook.pan(-PAN_STEP, 0);
				return true;
			case 'ArrowRight':
			case 'd':
				mapLook.pan(PAN_STEP, 0);
				return true;
			case '+':
			case '=': // + without Shift, on a US keyboard
				mapLook.zoom(ZOOM_STEP);
				return true;
			case '-':
				mapLook.zoom(1 / ZOOM_STEP);
				return true;
			case '0':
				mapLook.reset();
				return true;
			default:
				return false;
		}
	}

	private open(): void {
		pause.reset();
		pause.open = true;
		sfx.play('confirm');
	}

	close(): void {
		pause.reset();
	}

	// --- screens -------------------------------------------------------------

	private listKey(key: string): boolean {
		const cards = bundles(game.party);
		const items = MENU_ITEMS;
		const rows = cards.length + items.length;
		// A tap on a row does it at once, as the arrows and Enter would: nothing
		// here spends anything, and every move can be moved back.
		const row = tappedRow(key);
		if (row !== undefined) {
			if (row >= rows) return true;
			pause.cursor = row;
			return this.listKey('Enter');
		}
		const item = items[pause.cursor - cards.length];
		switch (key) {
			case 'ArrowUp':
			case 'w':
				pause.cursor = (pause.cursor + rows - 1) % rows;
				sfx.play('move');
				return true;
			case 'ArrowDown':
			case 's':
				pause.cursor = (pause.cursor + 1) % rows;
				sfx.play('move');
				return true;
			case 'Enter':
			case ' ': {
				const card = cards[pause.cursor];
				if (card) {
					sfx.play('confirm');
					// A card of one animal is that animal; a card of several opens its own screen.
					if (card.animals.length === 1) this.pick(card.animals[0]!.id, null);
					else this.openCard(card.speciesId);
				} else if (item) this.chooseItem(item);
				return true;
			}
			case 'ArrowLeft':
			case 'a':
			case 'ArrowRight':
			case 'd': {
				const right = key === 'ArrowRight' || key === 'd';
				if (item === undefined) return false;
				// Rows side by side (Worlds and Who's here, Keep playing and Start screen, My
				// puzzles, the book, My badges, Skins and Settings): left and right step between them. On a card
				// they do nothing.
				const line = lineOf(item);
				if (line.length < 2) return false;
				const at = line.indexOf(item);
				const to = line[Math.min(line.length - 1, Math.max(0, at + (right ? 1 : -1)))]!;
				if (to !== item) {
					pause.cursor = cards.length + items.indexOf(to);
					sfx.play('move');
				}
				return true;
			}
			case 'Escape':
				this.close();
				return true;
		}
		return false;
	}

	private chooseItem(item: MenuItem): void {
		switch (item) {
			case 'worlds':
				sfx.play('confirm');
				this.openWorlds();
				break;
			case 'players':
				sfx.play('confirm');
				pause.screen = 'players';
				pause.option = 0;
				break;
			case 'resume':
				this.close();
				break;
			case 'quit':
				// Back to the title: the authority stops the game, the autosave saves it as it
				// stands, and the title opens with it as Continue (`game-left`, in main.ts).
				sfx.play('confirm');
				this.close();
				this.authority.dispatch({ type: 'leave-game' });
				break;
			case 'puzzles':
				sfx.play('confirm');
				pause.screen = 'puzzles';
				pause.option = 0;
				break;
			case 'book':
				sfx.play('confirm');
				pause.screen = 'book';
				pause.option = 0;
				// The page of the land the kid is in, its first card lit.
				book.land = game.land;
				book.tabs = false;
				break;
			case 'badges':
				// "My badges" in the menu's place, its first medal lit.
				sfx.play('confirm');
				pause.screen = 'badges';
				pause.option = 0;
				break;
			case 'skins':
				// The Skins page in the menu's place, the first skin lit.
				sfx.play('confirm');
				pause.screen = 'skins';
				pause.option = 0;
				break;
			case 'settings':
				// Settings in the menu's place, Language lit.
				sfx.play('confirm');
				pause.screen = 'settings';
				pause.option = 0;
				break;
		}
	}

	/**
	 * The Settings screen, in the menu's place: Language, Sound, the account's
	 * rows (`settingsRows`), and Back on the title line, one cursor over them,
	 * wrapping. Enter or Space, or a tap, do the row; left and right change
	 * Language and Sound and mean nothing on the other rows; a tap on a
	 * language is that language. Escape and Back go back to the team, on the
	 * Settings row.
	 */
	private settingsKey(key: string): boolean {
		const rows = settingsRows();
		const tapped = tappedRow(key);
		if (tapped !== undefined) {
			if (tapped >= rows.length) return true;
			pause.option = tapped;
			return this.settingsKey('Enter');
		}
		// A tap on a language on the Language row: that language, whichever is on now.
		const code = tappedLanguage(key);
		if (code !== undefined) {
			pause.option = rows.indexOf('language');
			if (isLanguage(code) && code !== language.current) {
				sfx.play('confirm');
				language.set(code);
			}
			return true;
		}
		const row = rows[pause.option];
		switch (key) {
			case 'ArrowUp':
			case 'w':
				pause.option = (pause.option + rows.length - 1) % rows.length;
				sfx.play('move');
				return true;
			case 'ArrowDown':
			case 's':
				pause.option = (pause.option + 1) % rows.length;
				sfx.play('move');
				return true;
			case 'Enter':
			case ' ':
				if (row) this.chooseSetting(row);
				return true;
			case 'ArrowLeft':
			case 'a':
			case 'ArrowRight':
			case 'd':
				return row === undefined
					? false
					: this.settingKey(row, key === 'ArrowRight' || key === 'd');
			case 'Escape':
				this.backFromSettings();
				return true;
		}
		return false;
	}

	private chooseSetting(row: Setting): void {
		switch (row) {
			case 'language':
				sfx.play('confirm');
				nextLanguage(1);
				break;
			case 'sound':
				this.setSound(!sfx.on);
				break;
			case 'makeAccount':
				// The menu stays open under the card, and has the keys again when it goes.
				this.options.makeAccount?.();
				break;
			case 'logIn':
				this.options.logIn?.();
				break;
			case 'newPassword':
				// The menu stays open under the card, as for "Make an account".
				this.options.newPassword?.();
				break;
			case 'newName':
				this.options.newName?.();
				break;
			case 'logOut':
				// Not at once: a kid who has forgotten their password can't come back.
				sfx.play('confirm');
				pause.screen = 'logOut';
				pause.option = 0;
				this.guard.show();
				break;
			case 'back':
				sfx.play('confirm');
				this.backFromSettings();
				break;
		}
	}

	/**
	 * Left or right on a setting's row: the next or previous language; sound
	 * off (left) or on (right). False on any other row, where they mean nothing.
	 */
	private settingKey(row: Setting, right: boolean): boolean {
		switch (row) {
			case 'language':
				sfx.play('confirm');
				nextLanguage(right ? 1 : -1);
				return true;
			case 'sound':
				if (sfx.on !== right) this.setSound(right);
				return true;
			case 'newName':
			case 'makeAccount':
			case 'logIn':
			case 'newPassword':
			case 'logOut':
			case 'back':
				return false;
		}
	}

	/** From the Settings screen (or Log out's question on it) back to the team, on the Settings row. */
	private backFromSettings(): void {
		pause.screen = 'list';
		pause.option = 0;
		pause.cursor = bundles(game.party).length + MENU_ITEMS.indexOf('settings');
	}

	/**
	 * The animal book, in the menu's place: one card lit, walked by the
	 * arrows as the cards are laid out, `book.columns` to a row. Left and
	 * right go card by card, on into the next row and back; up and down a
	 * row, and down onto the last card from above a short last row. At an
	 * edge they stay put, silently, but for up from the top row with more
	 * than one land's page, which lights the land tabs over the cards
	 * (`book.tabs`): there left and right open the land beside, at once, and
	 * down, Enter or Space go back to its first card. A tap on a tab opens
	 * its page, the tab lit. A tap on a card lights it; on the lit one, and
	 * Enter or Space, its animal hops (a card never met has no animal to
	 * hop). Nothing here changes the game.
	 */
	private bookKey(key: string): boolean {
		const lands = bookLands(game.land, game.unlocked);
		const page = bookOrder(book.land);
		const count = page.length;
		const at = Math.min(pause.option, count - 1);
		const light = (to: number): boolean => {
			if (to !== at || book.tabs) {
				pause.option = to;
				book.tabs = false;
				sfx.play('move');
			}
			return true;
		};
		const open = (land: LandId | undefined): boolean => {
			if (land && land !== book.land) {
				book.land = land;
				pause.option = 0;
				sfx.play('move');
			}
			book.tabs = true;
			return true;
		};
		if (key === 'Escape') {
			this.backToList();
			return true;
		}
		const tappedTab = tappedLand(key);
		if (tappedTab !== undefined) return lands.includes(tappedTab) ? open(tappedTab) : true;
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (tapped >= count) return true;
			return tapped === at && !book.tabs ? this.bookKey('Enter') : light(tapped);
		}
		if (book.tabs) {
			const i = lands.indexOf(book.land);
			switch (key) {
				case 'ArrowLeft':
				case 'a':
					return open(lands[Math.max(0, i - 1)]);
				case 'ArrowRight':
				case 'd':
					return open(lands[Math.min(lands.length - 1, i + 1)]);
				case 'ArrowDown':
				case 's':
				case 'Enter':
				case ' ':
					return light(0);
				case 'ArrowUp':
				case 'w':
					return true;
			}
			return false;
		}
		const columns = Math.max(1, book.columns);
		switch (key) {
			case 'ArrowLeft':
			case 'a':
				return light(Math.max(0, at - 1));
			case 'ArrowRight':
			case 'd':
				return light(Math.min(count - 1, at + 1));
			case 'ArrowUp':
			case 'w':
				if (at - columns >= 0) return light(at - columns);
				// Up from the top row: the land tabs, where there is more than one land's page.
				if (lands.length > 1) {
					book.tabs = true;
					sfx.play('move');
				}
				return true;
			case 'ArrowDown':
			case 's': {
				if (at + columns < count) return light(at + columns);
				// Above a short last row, down still goes down: to its last card.
				const lastRow = Math.floor((count - 1) / columns);
				return light(Math.floor(at / columns) < lastRow ? count - 1 : at);
			}
			case 'Enter':
			case ' ': {
				const speciesId = page[at]!.id;
				if (game.seen.includes(speciesId)) {
					book.hopping = speciesId;
					book.hops += 1;
					sfx.play('confirm');
				}
				return true;
			}
		}
		return false;
	}

	/**
	 * "My puzzles", in the menu's place: a row per topic, one lit. Up and
	 * down walk the rows and keep the lit one in view, stopping at the ends; a
	 * tap lights one. Escape or Back goes back to the list, on its row.
	 * Nothing here does anything else: it only shows the record.
	 */
	private puzzlesKey(key: string): boolean {
		const count = ALL_PUZZLE_TOPICS.length;
		const at = Math.min(pause.option, count - 1);
		const light = (to: number): boolean => {
			if (to !== at) {
				pause.option = to;
				sfx.play('move');
			}
			return true;
		};
		const tapped = tappedOption(key);
		if (tapped !== undefined) return tapped < count ? light(tapped) : true;
		switch (key) {
			case 'Escape':
				this.backToList();
				return true;
			case 'ArrowUp':
			case 'w':
				return light(Math.max(0, at - 1));
			case 'ArrowDown':
			case 's':
				return light(Math.min(count - 1, at + 1));
		}
		return false;
	}

	/**
	 * "My badges", in the menu's place: a medal for every badge, family by
	 * family, each family's medals starting a row of their own under its
	 * heading, `pause.badgeColumns` to a row; one lit. Left and right go medal
	 * by medal, on into the next row and the next family and back; up and
	 * down a row, family to family, to the medal in the same column or the
	 * row's last when it is shorter. At an edge they stay put, silently. A tap
	 * lights a medal. Escape or Back goes back to the list, on its row.
	 * Nothing here does anything else: it only shows the badges.
	 */
	private badgesKey(key: string): boolean {
		const count = BADGE_IDS.length;
		const at = Math.min(pause.option, count - 1);
		const light = (to: number): boolean => {
			if (to !== at) {
				pause.option = to;
				sfx.play('move');
			}
			return true;
		};
		const tapped = tappedOption(key);
		if (tapped !== undefined) return tapped < count ? light(tapped) : true;
		const rows = medalRows(pause.badgeColumns);
		const row = rows.findIndex((r) => at < r.start + r.length);
		/** The medal in the same column of the row `by` away, or the row's last; none past the ends. */
		const across = (by: 1 | -1): number => {
			const to = rows[row + by];
			return to ? to.start + Math.min(at - rows[row]!.start, to.length - 1) : at;
		};
		switch (key) {
			case 'Escape':
				// Opened from the game by the HUD's count: back to the game.
				if (pause.fromPlay) this.close();
				else this.backToList();
				return true;
			case 'ArrowLeft':
			case 'a':
				return light(Math.max(0, at - 1));
			case 'ArrowRight':
			case 'd':
				return light(Math.min(count - 1, at + 1));
			case 'ArrowUp':
			case 'w':
				return light(across(-1));
			case 'ArrowDown':
			case 's':
				return light(across(1));
		}
		return false;
	}

	/**
	 * The Skins page, in the menu's place: the skins won, slot by slot
	 * (`wardrobeTiles`), in a grid whose rows are `pause.skinColumns` wide.
	 * The arrows walk it as "My badges"' (left and right one skin, up and down
	 * a row, slot to slot, staying put at an edge). Enter, Space, the card's
	 * button or a tap on the lit skin puts it on, or takes it off when it is
	 * worn (`wear`); on a set, which stand before the skins, it puts every
	 * piece on or takes them off (`wear-set`), once all are won. A tap on
	 * another lights it. Escape or Back goes back to
	 * the list, on its row.
	 */
	private skinsKey(key: string): boolean {
		const order = wardrobeTiles(game.skins);
		const count = order.length;
		const at = Math.min(pause.option, Math.max(0, count - 1));
		const light = (to: number): boolean => {
			if (to !== at) {
				pause.option = to;
				sfx.play('move');
			}
			return true;
		};
		const toggle = (): boolean => {
			const lit = order[at];
			if (!lit) return true;
			if (lit.kind === 'set') {
				const { set, have } = lit;
				if (have.length < set.pieces.length) {
					sfx.play('wrong');
					return true;
				}
				const on = wornSet(game.outfit) !== set;
				sfx.play(on ? 'lead' : 'confirm');
				this.authority.dispatch({ type: 'wear-set', set: set.id, on });
				return true;
			}
			const worn = game.outfit[lit.slot] === lit.id;
			sfx.play(worn ? 'confirm' : 'lead');
			this.authority.dispatch({ type: 'wear', slot: lit.slot, skin: worn ? null : lit.id });
			return true;
		};
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (tapped >= count) return true;
			return tapped === at ? toggle() : light(tapped);
		}
		const rows = wardrobeRows(game.skins, pause.skinColumns);
		const row = rows.findIndex((r) => at < r.start + r.length);
		const across = (by: 1 | -1): number => {
			const to = rows[row + by];
			return to ? to.start + Math.min(at - rows[row]!.start, to.length - 1) : at;
		};
		switch (key) {
			case 'Escape':
				this.backToList();
				return true;
			case 'Enter':
			case ' ':
				return toggle();
			case 'ArrowLeft':
			case 'a':
				return count > 0 ? light(Math.max(0, at - 1)) : true;
			case 'ArrowRight':
			case 'd':
				return count > 0 ? light(Math.min(count - 1, at + 1)) : true;
			case 'ArrowUp':
			case 'w':
				return count > 0 ? light(across(-1)) : true;
			case 'ArrowDown':
			case 's':
				return count > 0 ? light(across(1)) : true;
		}
		return false;
	}

	/**
	 * Who's here, on the right: one row per other player in this world, the
	 * nearest first. Enter (or a tap on a row) goes to them: the menu closes
	 * and the presence controller takes it from there. The list changes as
	 * players come and go; the cursor stays on the list.
	 */
	private playersKey(key: string): boolean {
		// The team and the rows stay on screen beside the list, and a tap on one of
		// them does that row, as on the list.
		if (tappedRow(key) !== undefined) {
			this.backToList();
			return this.listKey(key);
		}
		const rows = presence.roster;
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (tapped >= rows.length) return true;
			pause.option = tapped;
			return this.playersKey('Enter');
		}
		switch (key) {
			case 'ArrowUp':
			case 'w':
				if (rows.length > 1) {
					pause.option = (pause.option + rows.length - 1) % rows.length;
					sfx.play('move');
				}
				return true;
			case 'ArrowDown':
			case 's':
				if (rows.length > 1) {
					pause.option = (pause.option + 1) % rows.length;
					sfx.play('move');
				}
				return true;
			case 'Enter':
			case ' ': {
				const player = rows[Math.min(pause.option, rows.length - 1)];
				if (!player) return true;
				sfx.play('confirm');
				this.close();
				this.options.goTo?.(player.pid);
				return true;
			}
			case 'Escape':
				this.backToList();
				pause.cursor = bundles(game.party).length + MENU_ITEMS.indexOf('players');
				return true;
		}
		return false;
	}

	/**
	 * Log out's question on the right: "No, stay logged in" (lit first) or
	 * "Yes, log out". Left, right, up and down move between them without
	 * wrapping; Enter, Space or a tap pick, after the quiet moment; Escape is
	 * No. Either way the cursor is back on Log out, which reads "Just a
	 * moment…" while the logout goes.
	 */
	private logOutKey(key: string): boolean {
		const back = (): void => {
			pause.screen = 'settings';
			pause.option = settingsRows().indexOf('logOut');
		};
		// Logged out meanwhile (another tab): nothing left to ask, and the cursor on Back.
		if (!settingsRows().includes('logOut')) {
			pause.screen = 'settings';
			pause.option = settingsRows().indexOf('back');
			return true;
		}
		// The settings stay on screen beside the question, and a tap on one of them does that
		// row, as on the Settings screen: not logging out.
		if (tappedRow(key) !== undefined || tappedLanguage(key) !== undefined) {
			back();
			return this.settingsKey(key);
		}
		const pick = (choice: number): boolean => {
			if (!this.guard.press()) return true;
			sfx.play('confirm');
			back();
			if (choice === 1) this.options.logOut?.();
			return true;
		};
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (tapped > 1) return true;
			pause.option = tapped;
			return pick(tapped);
		}
		switch (key) {
			case 'ArrowUp':
			case 'w':
			case 'ArrowLeft':
			case 'a':
			case 'ArrowDown':
			case 's':
			case 'ArrowRight':
			case 'd': {
				const to = key === 'ArrowUp' || key === 'w' || key === 'ArrowLeft' || key === 'a' ? 0 : 1;
				if (to !== pause.option) {
					pause.option = to;
					sfx.play('move');
				}
				return true;
			}
			case 'Enter':
			case ' ':
				return pick(pause.option);
			case 'Escape':
				sfx.play('move');
				back();
				return true;
		}
		return false;
	}

	/** Frame time: Log out's question waits a quiet moment before it takes a pick. */
	update(dt: number): void {
		this.guard.tick(dt);
	}

	/** Turned on, the sound says so itself; turned off, only the switch does. */
	private setSound(on: boolean): void {
		sfx.set(on);
		if (on) sfx.play('confirm');
	}

	/** A card of several animals: its options, then its animals, one cursor over them all. */
	private cardKey(key: string): boolean {
		// The team and the settings stay on screen beside the card, and a tap on one of
		// them does that row, as on the list (as the options do).
		if (tappedRow(key) !== undefined) {
			this.backToList();
			return this.listKey(key);
		}
		const speciesId = pause.species;
		const rows = speciesId === null ? [] : cardRows(game.party, speciesId, game.realm);
		if (speciesId === null || rows.filter((r) => r.kind === 'animal').length < 2) {
			this.backToList();
			return true;
		}
		// A tap on a row does it, as the arrows and Enter would; a greyed one does nothing.
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (!rows[tapped]?.enabled) return true;
			pause.option = tapped;
			return this.cardKey('Enter');
		}
		switch (key) {
			case 'ArrowUp':
			case 'w':
				pause.option = nextEnabled(rows, pause.option, -1);
				sfx.play('move');
				return true;
			case 'ArrowDown':
			case 's':
				pause.option = nextEnabled(rows, pause.option, 1);
				sfx.play('move');
				return true;
			case 'Enter':
			case ' ': {
				// An option that has just become impossible (the card reached the top)
				// keeps the cursor and does nothing: mashing Enter can't overshoot.
				const row = rows[pause.option];
				if (!row?.enabled) return true;
				if (row.kind === 'animal') {
					sfx.play('confirm');
					this.pick(row.animal.id, speciesId);
				} else {
					// "Make active" is heard as the lead's own ding (`hud`), once it is true.
					if (row.id !== 'first') sfx.play('confirm');
					this.chooseCard(row.id, speciesId);
				}
				return true;
			}
			case 'Escape':
				this.backToList();
				return true;
		}
		return false;
	}

	private optionsKey(key: string): boolean {
		// The team and the settings stay on screen beside the options, and a tap on
		// one of them does that row, as on the list: the options close (as Escape
		// closes them), then the row is done. Never an option of the picked animal (#45).
		if (tappedRow(key) !== undefined) {
			this.backToList();
			return this.listKey(key);
		}
		const index = this.pickedIndex();
		if (index < 0) {
			this.backToList();
			return true;
		}
		const options = partyOptions(game.party, index, game.realm);
		// A tap on an option does it, as the arrows and Enter would; a greyed one does nothing.
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (!options[tapped]?.enabled) return true;
			pause.option = tapped;
			return this.optionsKey('Enter');
		}
		switch (key) {
			case 'ArrowUp':
			case 'w':
				pause.option = nextEnabled(options, pause.option, -1);
				sfx.play('move');
				return true;
			case 'ArrowDown':
			case 's':
				pause.option = nextEnabled(options, pause.option, 1);
				sfx.play('move');
				return true;
			case 'Enter':
			case ' ': {
				// An option that has just become impossible (the animal reached the
				// top) keeps the cursor and does nothing: mashing Enter can't overshoot.
				const option = options[pause.option];
				if (option?.enabled) {
					// "Make active" is heard as the lead's own ding (`hud`), once it is true.
					if (option.id !== 'first') sfx.play('confirm');
					this.choose(option.id, index);
				}
				return true;
			}
			case 'Escape':
				this.back();
				return true;
		}
		return false;
	}

	/**
	 * The Worlds screen, in the menu's place: the number typed, then Go, Go
	 * home and Back, one cursor over them. The pad's Go taps the Go row.
	 */
	private worldsKey(key: string): boolean {
		const rows = worldRows(pause.worldDraft, game.world, game.home);
		// A tap on a row does it, as the arrows and Enter would; a greyed one does nothing.
		const tapped = tappedOption(key);
		if (tapped !== undefined) {
			if (!rows[tapped]?.enabled) return true;
			pause.option = tapped;
			return this.worldsKey('Enter');
		}
		if (/^[0-9]$/.test(key)) {
			// A digit, from the keyboard or the pad: the number grows, to four digits; a fifth
			// does nothing, and leaves the cursor where it is. Typing is silent, as an answer's is.
			if (pause.worldDraft.length < WORLD_DIGITS) {
				pause.worldDraft += key;
				this.onGo();
			}
			return true;
		}
		switch (key) {
			case 'Backspace':
				// With nothing typed there is nothing to take back, and the cursor stays.
				if (pause.worldDraft !== '') {
					pause.worldDraft = pause.worldDraft.slice(0, -1);
					this.onGo();
				}
				return true;
			case 'ArrowUp':
			case 'w':
				pause.option = nextEnabled(rows, pause.option, -1);
				sfx.play('move');
				return true;
			case 'ArrowDown':
			case 's':
				pause.option = nextEnabled(rows, pause.option, 1);
				sfx.play('move');
				return true;
			case 'Enter':
			case ' ': {
				// Go with nothing to go to keeps the cursor and does nothing: mashing Enter
				// before the number is typed goes nowhere.
				const row = rows[pause.option];
				if (row?.enabled) this.chooseWorld(row.id);
				return true;
			}
			case 'Escape':
				this.backToList();
				return true;
		}
		return false;
	}

	/** The Worlds screen, nothing typed, the cursor on the first row that can be done. */
	private openWorlds(): void {
		pause.screen = 'worlds';
		pause.worldDraft = '';
		const rows = worldRows('', game.world, game.home);
		pause.option = Math.max(
			0,
			rows.findIndex((r) => r.enabled)
		);
	}

	/**
	 * After a digit or a Backspace: the cursor on Go, greyed until the number
	 * is a world to go to, so the Enter after a number goes there or does
	 * nothing, never Go home or Back.
	 */
	private onGo(): void {
		pause.option = 0;
	}

	private chooseWorld(option: WorldOption): void {
		switch (option) {
			case 'go': {
				const to = parseWorldNumber(pause.worldDraft);
				if (to === null) return;
				this.close();
				this.travel(to);
				break;
			}
			case 'home':
				this.close();
				this.travel(game.home);
				break;
			case 'back':
				sfx.play('confirm');
				this.backToList();
				break;
		}
	}

	/**
	 * A key on the idea card. Escape goes back to the game; Enter sends what is
	 * typed, or on the thank-you, after a quiet moment so the Enter mashed to
	 * send doesn't also shut it, goes back to the game. Anything else is typing.
	 */
	private ideaKey(e: KeyboardEvent): void {
		// Paste, select all, undo: the box's and the browser's own.
		if (isShortcut(e)) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			if (!e.repeat) this.close();
		} else if (e.key === 'Enter') {
			// No line breaks: Enter is Send, as a tablet's keyboard labels it.
			e.preventDefault();
			if (e.repeat) return;
			if (pause.ideaPhase === 'sent') {
				if (this.guard.press()) this.close();
			} else if (pause.ideaPhase === 'writing') {
				this.sendIdea();
			}
		} else if (e.key === 'Tab') {
			e.preventDefault(); // the focus stays in the box
		}
	}

	/** Sends the idea typed, unless there is none; what came of it shows only on a card still open. */
	private sendIdea(): void {
		// The box's `maxlength` may count an emoji as one where the server counts two (Safari).
		const text = clipIdea(pause.ideaDraft.trim());
		if (text === '') {
			pause.ideaNote = 'empty';
			sfx.play('boing');
			return;
		}
		pause.ideaPhase = 'sending';
		pause.ideaNote = null;
		this.ideaOnItsWay = true;
		void sendIdea(text, language.current).then((result) => {
			this.ideaOnItsWay = false;
			// Kept: the box empties, whether or not the card is still open to say thank you.
			if (result === 'sent') pause.ideaDraft = '';
			if (!pause.open || pause.screen !== 'idea') return;
			if (result === 'sent') {
				pause.ideaPhase = 'sent';
				this.guard.show();
				sfx.play('confirm');
			} else {
				pause.ideaPhase = 'writing';
				pause.ideaNote = result === 'too-many' ? 'tooMany' : 'failed';
				sfx.play('boing');
			}
		});
	}

	private namingKey(e: KeyboardEvent): void {
		// Paste, select all, Alt+Enter: the name box's and the browser's own.
		if (isShortcut(e)) return;
		if (e.key === 'Enter') {
			e.preventDefault();
			// A held Enter that opened the box must not save it straight away.
			if (e.repeat) return;
			const animalId = pause.picked;
			if (animalId !== null && this.pickedIndex() >= 0) {
				this.send({ type: 'rename', animalId, nickname: pause.draft });
			}
			sfx.play('confirm');
			this.back();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			if (!e.repeat) pause.screen = 'options';
		} else if (e.key === 'Tab') {
			e.preventDefault(); // the focus stays in the name box
		}
		// Anything else is typing, and the name box takes it.
	}

	/** An animal's options, opened from the team (`species` null) or from its card's screen. */
	private pick(animalId: string, species: string | null): void {
		pause.picked = animalId;
		pause.species = species;
		pause.screen = 'options';
		const options = partyOptions(game.party, this.pickedIndex(), game.realm);
		pause.option = Math.max(
			0,
			options.findIndex((o) => o.enabled)
		);
	}

	/** The screen of a card of several animals, the cursor on `animalId`'s row when given. */
	private openCard(speciesId: string, animalId?: string): void {
		pause.screen = 'bundle';
		pause.species = speciesId;
		pause.picked = null;
		const rows = cardRows(game.party, speciesId, game.realm);
		const on = rows.findIndex((r) => r.kind === 'animal' && r.animal.id === animalId);
		pause.option =
			on >= 0
				? on
				: Math.max(
						0,
						rows.findIndex((r) => r.enabled)
					);
	}

	private chooseCard(option: BundleOption, speciesId: string): void {
		const place = bundles(game.party).findIndex((b) => b.speciesId === speciesId);
		switch (option) {
			case 'first':
				this.send({ type: 'lead-species', speciesId });
				this.backToList();
				break;
			case 'up':
				this.send({ type: 'move-species', speciesId, to: place - 1 });
				break;
			case 'down':
				this.send({ type: 'move-species', speciesId, to: place + 1 });
				break;
			case 'back':
				this.backToList();
				break;
		}
	}

	private choose(option: PartyOption, index: number): void {
		const animal = game.party[index]!;
		const list = bundles(game.party);
		const place = list.findIndex((b) => b.speciesId === animal.speciesId);
		// Alone on its card, an animal moves with its card; beside others of its kind, within it.
		const alone = list[place]!.animals.length === 1;
		switch (option) {
			case 'first':
				this.send({ type: 'select-lead', animalId: animal.id });
				this.backToList();
				break;
			case 'up':
			case 'down': {
				const by = option === 'up' ? -1 : 1;
				this.send(
					alone
						? { type: 'move-species', speciesId: animal.speciesId, to: place + by }
						: { type: 'reorder', animalId: animal.id, to: index + by }
				);
				break;
			}
			case 'name':
				pause.draft = animal.nickname ?? '';
				pause.screen = 'naming';
				break;
			case 'back':
				this.back();
				break;
		}
	}

	/** Back from an animal: to its card's screen when it came from one, else to the team. */
	private back(): void {
		const species = pause.species;
		const animalId = pause.picked ?? undefined;
		const kin = game.party.filter((a) => a.speciesId === species).length;
		if (species !== null && kin > 1) {
			this.openCard(species, animalId);
			this.settle();
		} else this.backToList();
	}

	/**
	 * Back to the team, with the cursor on the card that was open, wherever it
	 * is now; from the Worlds screen, on the Worlds row; from the animal book,
	 * "My puzzles" or "My badges", on its row.
	 */
	private backToList(): void {
		const from = pause.screen;
		const species = pause.species ?? game.party[this.pickedIndex()]?.speciesId;
		pause.screen = 'list';
		pause.picked = null;
		pause.species = null;
		pause.worldDraft = '';
		const cards = bundles(game.party).length;
		const place = bundles(game.party).findIndex((b) => b.speciesId === species);
		if (from === 'worlds') pause.cursor = cards + MENU_ITEMS.indexOf('worlds');
		else if (from === 'book') pause.cursor = cards + MENU_ITEMS.indexOf('book');
		else if (from === 'puzzles') pause.cursor = cards + MENU_ITEMS.indexOf('puzzles');
		else if (from === 'badges') pause.cursor = cards + MENU_ITEMS.indexOf('badges');
		else if (place >= 0) pause.cursor = place;
		this.settle();
	}

	/** After the party changes under the menu: nothing may point past its end. */
	private settle(): void {
		if (!pause.open) return;
		if (pause.picked !== null && this.pickedIndex() < 0) {
			pause.picked = null;
			pause.species = null;
			pause.screen = 'list';
		}
		if (pause.screen === 'bundle') {
			const rows = pause.species === null ? [] : cardRows(game.party, pause.species, game.realm);
			if (rows.filter((r) => r.kind === 'animal').length < 2) {
				pause.species = null;
				pause.screen = 'list';
			} else pause.option = Math.min(pause.option, rows.length - 1);
		}
		pause.cursor = Math.min(pause.cursor, bundles(game.party).length + MENU_ITEMS.length - 1);
	}

	private pickedIndex(): number {
		return pause.picked === null ? -1 : game.party.findIndex((a) => a.id === pause.picked);
	}

	private send(intent: PartyIntent): void {
		this.authority.dispatch({ type: 'party', intent });
	}
}

/**
 * The rows of medals "My badges" lays out, `columns` to a row, each family's
 * starting a row of its own: where each row starts in `BADGE_IDS` and how
 * many medals it holds.
 */
function medalRows(columns: number): { start: number; length: number }[] {
	const per = Math.max(1, columns);
	const rows: { start: number; length: number }[] = [];
	let start = 0;
	for (const family of BADGE_FAMILIES) {
		const end = start + family.badges.length;
		for (let at = start; at < end; at += per)
			rows.push({ start: at, length: Math.min(per, end - at) });
		start = end;
	}
	return rows;
}

/** The next row in `dir` that can be chosen, wrapping round; `from` when there is no other. */
function nextEnabled(rows: readonly { enabled: boolean }[], from: number, dir: 1 | -1): number {
	for (let i = 1; i <= rows.length; i++) {
		const at = (from + dir * i + rows.length * i) % rows.length;
		if (rows[at]!.enabled) return at;
	}
	return from;
}
