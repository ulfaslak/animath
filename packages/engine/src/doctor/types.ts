import type { AnimalBook } from '../animals/book.js';
import type { AnimalInstance } from '../animals/types.js';
import type { ItemId } from '../items/catalog.js';
import type { LandId } from '../lands/ids.js';
import type { FlyRefusal } from '../lands/lands.js';
import type { Puzzle, PuzzleKind, PuzzleTopic } from '../puzzles/types.js';
import type { FestivalId } from './calendar.js';
import type { Quest, QuestOffer } from './quest.js';

/**
 * A visit to the doctor. `startDoctorVisit` builds a state, `applyDoctorIntent`
 * (reducer.ts) advances it: intents in, a new state plus a list of events out,
 * the same shape as a battle.
 *
 * Five things happen at the doctor, each behind a puzzle:
 * - **Healing.** The player picks a hurt animal and the doctor asks one
 *   puzzle. A right answer heals every hurt animal of that species to full
 *   HP; a wrong one changes nothing but the puzzle.
 * - **Helping animals home.** The player hands animals over; the doctor
 *   makes them better, lets them go back to the wild and gives tokens for
 *   each. The player always keeps one animal that isn't tired and can
 *   fight on land.
 * - **The shop.** The player buys an item with tokens.
 * - **Flying.** The player flies to another land they have unlocked
 *   ([[PRODUCT]] §4 "Lands"), once they solve the fare: one puzzle of the
 *   land's own kinds. A wrong answer asks another.
 * - **Asking about an animal.** The druid tells the kid about an animal of
 *   the land they have not caught yet (`revealChoices`), once they solve a
 *   puzzle at that animal's healing difficulty. A wrong answer asks another.
 * - **The Christmas calendar.** From 1 to 27 December the kid opens a door
 *   of the druid's calendar (`calendar.ts`) whose day has come, once they
 *   solve a puzzle at its animal's healing difficulty; he tells a fact about
 *   the animal, and the book has it seen. A wrong answer asks another.
 *   Fastelavn, Easter and Halloween have seven doors each, the same way
 *   (a knock on a barrel, an egg, a pumpkin); the visit's day says which
 *   festival is up (`festivalUp`).
 * And one thing asks no puzzle there: **a quest** (`quest.ts`), a skin to win
 * with right answers of one kind of puzzle, given anywhere. The kid takes it
 * (`take-quest`), and the authority counts the answers.
 * A hand-over and a purchase each complete only when the player works out
 * the tokens they will have afterwards; a wrong answer asks the same sum
 * again. Nothing is lost by backing out, picking something else or leaving.
 */
export type DoctorPhase =
	/** Nothing open: the player is choosing what to do. */
	| { kind: 'choose-patient' }
	/** A healing puzzle for the animal at `partyIndex`, and so for every hurt one of its species. */
	| { kind: 'solving'; partyIndex: number; puzzle: Puzzle }
	/** Helping the animals `ids` home, for `reward` tokens, once `puzzle` (tokens + reward) is solved. */
	| { kind: 'handing-over'; ids: readonly string[]; reward: number; puzzle: Puzzle }
	/** Buying `itemId` for `price` tokens, once `puzzle` (tokens − price) is solved. */
	| { kind: 'buying'; itemId: ItemId; price: number; puzzle: Puzzle }
	/** Flying to `land`, once `puzzle`, the fare (`farePuzzle`), is solved. */
	| { kind: 'paying-fare'; land: LandId; puzzle: Puzzle }
	/** Telling about `speciesId`, once `puzzle`, at its healing difficulty, is solved. */
	| { kind: 'revealing'; speciesId: string; puzzle: Puzzle }
	/** Opening calendar door `door`, once `puzzle`, at its animal's healing difficulty, is solved. */
	| { kind: 'opening-door'; door: number; puzzle: Puzzle }
	/**
	 * The druid offers a trip to `land`, a surprise with no fare, for
	 * catching as many kinds of `from` as it asks for (`surpriseLand`): `accept-offer`
	 * flies there, `back` says not now, `leave` says bye; nothing else is taken.
	 */
	| { kind: 'offering'; land: LandId; from: LandId }
	| { kind: 'ended' };

export interface DoctorState {
	/**
	 * Intents accepted so far. With the authority's seed (passed to
	 * `applyDoctorIntent`, never stored here where a client could read it)
	 * this keys the Rng for the next intent.
	 */
	step: number;
	/** The party at the doctor; HP here is the truth after the visit. */
	party: readonly AnimalInstance[];
	/** The player's tokens, as they stand now. */
	tokens: number;
	/** The ids of the items the player owns, in the order bought. */
	items: readonly string[];
	/** What the shop sells in this visit, cheapest first in the land's money (`shopFor`). */
	shop: readonly ItemId[];
	/** The land the tent is in, which a flight leaves. */
	land: LandId;
	/** The lands the player has unlocked (`unlockLands`): where they may fly. */
	unlocked: readonly string[];
	/** The lands this build flies to (`availableLands`, or more in a game a switch opens). */
	open: readonly LandId[];
	/**
	 * The kid's animal book, which the druid's tip picks from (`revealChoices`):
	 * the one the visit started with, with every species told about since.
	 */
	book: AnimalBook;
	/**
	 * The day on the kid's calendar as the visit opened, `YYYY-MM-DD`, or
	 * null when the host has not told it: which calendar doors are open
	 * (`doorsOpen`). The visit keeps it, so a door does not shut under a kid
	 * whose midnight passes at the druid's.
	 */
	today: string | null;
	/**
	 * The calendar doors the kid has opened, as their dates (`doorDate`),
	 * every year's, in the order opened: the visit's own with them.
	 */
	doors: readonly string[];
	/**
	 * The skins the kid owns, in the order won, ids a later build added
	 * among them as kept: a skin door never gives one of these (`drawSkin`).
	 */
	skins: readonly string[];
	/** The kid's quest, under way or the last one done (`quest.ts`), or null before the first. */
	quest: Quest | null;
	/** The quest the druid offers in this visit (`questOffer`), or null when he has none. */
	offer: QuestOffer | null;
	phase: DoctorPhase;
}

/**
 * What the player can choose. Never an outcome: the reducer judges, heals and
 * pays. A `pick-patient`, `hand-over` or `buy` is taken with a puzzle open
 * too: it puts its own puzzle in the open one's place.
 */
export type DoctorIntent =
	/** Ask the doctor to look at this animal (and so at every hurt one of its species). */
	| { type: 'pick-patient'; partyIndex: number }
	/** Hand these animals over to go home to the wild, by id. Asks the sum of the tokens they bring. */
	| { type: 'hand-over'; ids: readonly string[] }
	/** Buy this item. Asks the sum of the tokens left after it. */
	| { type: 'buy'; itemId: string }
	/** Fly to this land. Asks the fare, a puzzle of the land's own kinds. */
	| { type: 'fly'; land: string }
	/** Ask about an animal not caught yet. Asks a puzzle at that animal's healing difficulty. */
	| { type: 'reveal' }
	/** Open door `door` (from 1) of the festival up today. Asks a puzzle at its animal's healing difficulty. */
	| { type: 'open-door'; door: number }
	/** Answer the puzzle that is open: a healing puzzle, a token sum, the fare, the druid's puzzle about an animal, or a calendar door's. */
	| { type: 'answer'; input: string }
	/** Take the quest the druid offers (`offer`). */
	| { type: 'take-quest' }
	/** Say yes to the trip the druid offers (`offering`): off they fly, no fare asked. */
	| { type: 'accept-offer' }
	/** Close the open puzzle, or say not now to the trip offered, without answering it. Nothing changes. */
	| { type: 'back' }
	| { type: 'leave' };

/** Why an intent was refused: a code for developers, never words (as in battle). */
export type DoctorRejection =
	/** Not an object with a `type`, or a `type` the reducer does not know. */
	| 'not-an-intent'
	| 'visit-over'
	/** A party index or an id that names no animal of the party, or the same one twice, or none. */
	| 'no-such-animal'
	/** A pick of an animal at full HP. */
	| 'not-hurt'
	/** A hand-over that would leave the player without an animal that isn't tired and can fight on land. */
	| 'keep-one'
	/** An item this shop doesn't sell. */
	| 'not-for-sale'
	/** An item the player owns already: one of each is all anyone needs. */
	| 'already-owned'
	| 'not-enough-tokens'
	/** An answer, or `back`, with no puzzle open. */
	| 'no-puzzle'
	/** An `accept-offer` with no trip offered. */
	| 'no-offer'
	/** Anything but `accept-offer`, `back` or `leave` while the trip is offered. */
	| 'offer-open'
	/** A `reveal` with every animal of the land caught: there is nobody left to tell about. */
	| 'all-caught'
	/** An `open-door` for a door that is not one, or with no festival up (`festivalUp`). */
	| 'no-such-door'
	/** An `open-door` for a door whose day has not come yet. */
	| 'door-not-yet'
	/** An `open-door` for a door opened already this year: its fact is the client's to show again. */
	| 'door-already-open'
	/** A `take-quest` with no quest offered. */
	| 'no-quest'
	/** A `fly` the rules refuse (`flyRefusal`): not a land, the land the tent is in, not built yet, or locked. */
	| FlyRefusal;

/**
 * What happened, in order, as a result of one intent. `answer-judged` carries
 * the correct answer, as in battle. No event carries words: the client
 * chooses what the doctor says from them (`doctor/lines.ts`).
 */
export type DoctorEvent =
	| { type: 'puzzle-shown'; partyIndex: number; puzzle: Puzzle }
	/** The sum for a hand-over: the tokens now, plus `reward`. */
	| { type: 'hand-over-shown'; ids: readonly string[]; reward: number; puzzle: Puzzle }
	/** The sum for a purchase: the tokens now, less `price`. */
	| { type: 'purchase-shown'; itemId: ItemId; price: number; puzzle: Puzzle }
	| {
			type: 'answer-judged';
			input: string;
			correct: boolean;
			answer: number;
			/** The puzzle's topic (`puzzleTopic`), which the kid's record counts it under. */
			topic: PuzzleTopic;
			/** The puzzle's kind and difficulty: the step of whose ladder the record counts it at. */
			kind: PuzzleKind;
			/**
			 * Missing for a token sum (`tokenPuzzle`): its numbers are the kid's
			 * own tokens, not a step of a ladder, so it counts under its topic alone.
			 */
			difficulty?: number;
	  }
	/** `animal` as it is now, at full HP. */
	| { type: 'healed'; partyIndex: number; animal: AnimalInstance }
	/** These animals left the party for the wild, made better first (at full HP), in party order. */
	| { type: 'went-home'; animals: readonly AnimalInstance[] }
	/** The doctor gave `amount` tokens for them; `tokens` is the player's tokens now. */
	| { type: 'tokens-given'; amount: number; tokens: number }
	/** The player bought `itemId` for `price`; `tokens` is what they have left. */
	| { type: 'bought'; itemId: ItemId; price: number; tokens: number }
	/** The fare to fly to `land`: a puzzle of its kinds. */
	| { type: 'fare-shown'; land: LandId; puzzle: Puzzle }
	/**
	 * The fare was paid, or the trip offered taken: the player flies to
	 * `land`, and the visit ends (an `ended` follows). The authority moves them there (`lands/fly.ts`).
	 */
	| { type: 'flew'; land: LandId }
	/** The puzzle the druid asks before he tells about an animal; which one stays his secret. */
	| { type: 'reveal-shown'; puzzle: Puzzle }
	/** The druid tells about `speciesId`, a species of the land not caught yet. */
	| { type: 'revealed'; speciesId: string }
	/** The puzzle behind door `door` of the festival up; its animal stays behind the door until it is solved. */
	| { type: 'door-shown'; door: number; puzzle: Puzzle }
	/**
	 * Door `door` is open: `speciesId` is behind it, and the druid
	 * tells a fact about it. `observed`: the kid had not seen that kind, and
	 * now the book has it seen. `skin`: the skin won with it, behind a skin
	 * door (`isSkinDoor`) while one is left to win, else null.
	 */
	| {
			type: 'door-opened';
			/** The festival the door is of: Christmas, or the holiday whose skin `skin` is. */
			festival: FestivalId;
			door: number;
			speciesId: string;
			observed: boolean;
			skin: string | null;
	  }
	/** The kid took the quest offered: `quest`, with nothing counted yet. */
	| { type: 'quest-taken'; quest: Quest }
	/** The open puzzle was put away (`back`). */
	| { type: 'closed' }
	| { type: 'ended' }
	/** The intent was not valid in the current phase. The state is unchanged. */
	| { type: 'rejected'; reason: DoctorRejection };

export interface DoctorStep {
	state: DoctorState;
	events: readonly DoctorEvent[];
}
