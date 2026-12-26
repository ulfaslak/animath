import { EMPTY_BOOK, hasSeen, seeSpecies, tellSpecies, type AnimalBook } from '../animals/book.js';
import { getAnimal } from '../animals/catalog.js';
import type { AnimalInstance } from '../animals/types.js';
import { ITEM_IDS, isItemId, type ItemId } from '../items/catalog.js';
import { FIRST_LAND, type LandId } from '../lands/ids.js';
import {
	availableLands,
	farePuzzle,
	flyRefusal,
	priceIn,
	shopFor,
	surpriseLand
} from '../lands/lands.js';
import { healingDifficulty } from '../puzzles/difficulty.js';
import { puzzleTopic } from '../puzzles/record.js';
import { checkAnswer, generatePuzzle } from '../puzzles/registry.js';
import type { Puzzle, PuzzleKind } from '../puzzles/types.js';
import { Rng, hashInts } from '../rng.js';
import {
	doorAnimal,
	doorDate,
	doorsOpen,
	doorsOpened,
	festivalUp,
	isDoorDate,
	isSkinDoor
} from './calendar.js';
import { drawSkin } from '../skins/catalog.js';
import { canGoHome, needsHealing, validateParty } from './party.js';
import type { Quest, QuestOffer } from './quest.js';
import { revealChoices } from './reveal.js';
import { homeTokens, tokenPuzzle } from './tokens.js';
import type {
	DoctorEvent,
	DoctorIntent,
	DoctorPhase,
	DoctorRejection,
	DoctorState,
	DoctorStep
} from './types.js';

/**
 * The doctor reducer: pure rules for one visit to a doctor's tent.
 *
 *   startDoctorVisit(party, options?)            → DoctorState
 *   applyDoctorIntent(state, intent, seed)       → { state, events }
 *
 * Built like the battle reducer. The input state is never mutated; every
 * accepted intent returns a fresh state and the events that explain it, and a
 * rejected one returns the same state with a single `rejected` event.
 * Randomness for the n-th accepted intent comes from `hashInts(seed, n)`. The
 * seed is the authority's, passed with every call and never stored in the
 * state, and it should be fresh for every visit: the same seed asks the same
 * puzzles again.
 *
 * The rules ([[PRODUCT]] §4 "Knock-out and healing", "Tokens and the
 * druid's shop"):
 * - Pick an animal below full HP; the doctor asks one puzzle at
 *   `healingDifficulty(tier)`, of a kind the animal's own attacks ask. A right
 *   answer heals every hurt animal of that species to full. A wrong answer
 *   costs nothing: the HP stays as it was and a different puzzle takes its
 *   place, as many times as it takes.
 * - Hand animals over (any of them, tired ones too, but never so many that
 *   no animal that isn't tired and can fight on land stays): the doctor asks the tokens you will have, `tokens + reward`.
 *   Right, and they go home to the wild, made better, and the tokens are
 *   yours. Wrong, and the same sum is asked again.
 * - Buy an item the shop sells, not owned yet, with enough tokens (its price in
 * the land's money, `priceIn`): the doctor
 *   asks the tokens you will have left, `tokens − price`. Right, and it is
 *   yours. Wrong, and the same sum is asked again.
 * - Ask about an animal (`revealChoices`: one of the land not caught yet,
 *   never met if any is left): the doctor picks it and asks one puzzle at its
 *   `healingDifficulty(tier)`, of a kind its own attacks ask, so a bigger
 *   animal costs a harder puzzle. Right, and he tells which it is (the book
 *   keeps it, `recordTold`). Wrong, and a different puzzle asks for the same
 *   animal.
 * - Open a door of the Christmas calendar, or of the holiday up (`calendar.ts`), whose day has come
 *   and that is not open yet: the doctor asks one puzzle at its animal's
 *   `healingDifficulty(tier)`, of a kind its own attacks ask. Right, and the
 *   door is open: he tells about the animal, and a kind the kid had not seen
 *   is seen (the book keeps it, `recordObserved`). Wrong, and a different
 *   puzzle asks for the same door.
 * - Take the quest offered (`quest.ts`): it is the kid's from then on, with
 *   nothing counted yet. No puzzle is asked; one that is open is put away.
 * - Backing out of any puzzle, picking something else, or leaving is always
 *   allowed, and nothing happens that was not answered.
 *
 * The doctor says nothing here: the client chooses the doctor's words from
 * the events, in the player's language.
 */

/** How often a wrong answer's replacement is redrawn to avoid repeating the prompt just missed. */
const REDRAWS = 8;

export interface DoctorVisitOptions {
	/** The player's tokens as the visit starts: a whole number. Default 0. */
	tokens?: number;
	/** The ids of the items the player owns. Default none. */
	items?: readonly string[];
	/**
	 * What the shop sells in this visit. Default: what the land's druid
	 * has on sale (`shopFor`). An authority passes more only for a look at
	 * the shop in a game that is saved nowhere (the client's `?shop`).
	 */
	shop?: readonly ItemId[];
	/** The land the tent is in. Default: the first land, Nordland. */
	land?: LandId;
	/** The lands the player has unlocked (`unlockLands`). Default: none but the first. */
	unlocked?: readonly string[];
	/**
	 * The lands this build flies to. Default: the `available` ones
	 * (`availableLands`). An authority passes more only in a game that is
	 * saved nowhere (the client's `?lands`).
	 */
	open?: readonly LandId[];
	/**
	 * The lands the player has been to: the one the tent is in and every one
	 * left behind. A land unlocked that is in none of them is offered as a
	 * surprise trip as the visit opens (`surpriseLand`). Default: only the
	 * land the tent is in.
	 */
	visited?: readonly string[];
	/**
	 * The player's animal book: the surprise asks what is caught, and the
	 * druid's tip picks from it (`revealChoices`). Default: an empty one.
	 */
	book?: AnimalBook;
	/**
	 * The day on the kid's calendar, `YYYY-MM-DD` (the `day` intent): which
	 * calendar doors are open (`doorsOpen`). Default null: none.
	 */
	today?: string | null;
	/** The calendar doors opened, as their dates (`doorDate`). Default none. */
	doors?: readonly string[];
	/** The skins the kid owns, by id: a skin door gives one not among them. Default none. */
	skins?: readonly string[];
	/** The kid's quest, under way or the last one done. Default none. */
	quest?: Quest | null;
	/** The quest the druid offers in this visit (`questOffer`). Default none. */
	offer?: QuestOffer | null;
}

/**
 * A visit, open on the list (`choose-patient`), or on the trip the druid
 * offers when there is one (`offering`, `surpriseLand`).
 */
export function startDoctorVisit(
	party: readonly AnimalInstance[],
	options: DoctorVisitOptions = {}
): DoctorState {
	validateParty(party, 'startDoctorVisit');
	const tokens = options.tokens ?? 0;
	if (!Number.isSafeInteger(tokens) || tokens < 0) {
		throw new Error(`startDoctorVisit: tokens must be a whole number, got ${tokens}`);
	}
	const items = options.items ?? [];
	if (!Array.isArray(items) || items.some((i) => typeof i !== 'string')) {
		throw new Error('startDoctorVisit: items must be a list of ids');
	}
	const land = options.land ?? FIRST_LAND;
	const shop = options.shop ?? shopFor(land);
	if (!Array.isArray(shop) || !shop.every(isItemId)) {
		throw new Error('startDoctorVisit: the shop must list items of the catalog');
	}
	const unlocked = [...(options.unlocked ?? [FIRST_LAND])];
	const open = [...(options.open ?? availableLands())];
	const book = options.book ?? EMPTY_BOOK;
	const doors = options.doors ?? [];
	if (!Array.isArray(doors) || !doors.every(isDoorDate)) {
		throw new Error('startDoctorVisit: doors must be a list of door dates');
	}
	const skins = options.skins ?? [];
	if (!Array.isArray(skins) || !skins.every((id) => typeof id === 'string')) {
		throw new Error('startDoctorVisit: skins must be a list of ids');
	}
	const offer = surpriseLand({
		here: land,
		unlocked,
		open,
		visited: options.visited ?? [land],
		caught: book.caught
	});
	return {
		step: 0,
		party: party.map((a) => ({ ...a })),
		tokens,
		items: [...items],
		// Cheapest first in the land's money, as its druid lists them (`shopFor`).
		shop: ITEM_IDS.filter((id) => shop.includes(id)).sort(
			(a, b) => priceIn(land, a) - priceIn(land, b)
		),
		land,
		unlocked,
		open,
		book,
		today: options.today ?? null,
		doors: [...doors],
		skins: [...skins],
		quest: options.quest ?? null,
		offer: options.offer ?? null,
		phase: offer ? { kind: 'offering', ...offer } : { kind: 'choose-patient' }
	};
}

/**
 * Apply one intent. `seed` is the visit's seed, held by the authority; the same
 * seed must be passed for every intent of one visit.
 */
export function applyDoctorIntent(
	state: DoctorState,
	intent: DoctorIntent,
	seed: number
): DoctorStep {
	if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
		throw new Error(`applyDoctorIntent: seed must be a 32-bit unsigned integer, got ${seed}`);
	}
	if (!intent || typeof intent !== 'object') return reject(state, 'not-an-intent');
	if (state.phase.kind === 'ended') return reject(state, 'visit-over');
	// The trip offered is answered first: yes, not now, or bye.
	if (
		state.phase.kind === 'offering' &&
		intent.type !== 'accept-offer' &&
		intent.type !== 'back' &&
		intent.type !== 'leave'
	) {
		return reject(state, 'offer-open');
	}
	switch (intent.type) {
		case 'pick-patient':
			return pickPatient(state, seed, intent.partyIndex);
		case 'hand-over':
			return handOver(state, intent.ids);
		case 'buy':
			return buy(state, intent.itemId);
		case 'fly':
			return flyTo(state, seed, intent.land);
		case 'reveal':
			return reveal(state, seed);
		case 'open-door':
			return openDoor(state, seed, intent.door);
		case 'answer':
			return answer(state, seed, intent.input);
		case 'take-quest':
			return takeQuest(state);
		case 'accept-offer':
			if (state.phase.kind !== 'offering') return reject(state, 'no-offer');
			return accept(state, { kind: 'ended' }, [
				{ type: 'flew', land: state.phase.land },
				{ type: 'ended' }
			]);
		case 'back':
			if (state.phase.kind === 'choose-patient') return reject(state, 'no-puzzle');
			return accept(state, { kind: 'choose-patient' }, [{ type: 'closed' }]);
		case 'leave':
			return accept(state, { kind: 'ended' }, [{ type: 'ended' }]);
		default:
			return reject(state, 'not-an-intent');
	}
}

// --- intents ---------------------------------------------------------------

function pickPatient(state: DoctorState, seed: number, partyIndex: number): DoctorStep {
	const animal = Number.isInteger(partyIndex) ? state.party[partyIndex] : undefined;
	if (!animal) return reject(state, 'no-such-animal');
	if (!needsHealing(animal)) return reject(state, 'not-hurt');

	const puzzle = healingPuzzle(rngFor(seed, state), animal.speciesId);
	return accept(state, { kind: 'solving', partyIndex, puzzle }, [
		{ type: 'puzzle-shown', partyIndex, puzzle }
	]);
}

/**
 * Animals by id, each once, all in the party, and never so many that nobody
 * standing stays: the kid keeps at least one animal that isn't tired and can
 * fight on land, where every tent stands, so the team can still battle when
 * it walks away (a sea animal alone could not), and never has to walk to a
 * doctor from the doctor's own tent. Tired animals may go too: the doctor
 * makes them better before they leave.
 */
function handOver(state: DoctorState, ids: readonly string[]): DoctorStep {
	if (!Array.isArray(ids) || ids.length === 0) return reject(state, 'no-such-animal');
	const picked = new Set<string>();
	for (const id of ids) {
		if (typeof id !== 'string' || picked.has(id)) return reject(state, 'no-such-animal');
		if (!state.party.some((a) => a.id === id)) return reject(state, 'no-such-animal');
		picked.add(id);
	}
	if (!canGoHome(state.party, picked)) return reject(state, 'keep-one');

	const leaving = state.party.filter((a) => picked.has(a.id));
	const reward = homeTokens(leaving);
	const puzzle = tokenPuzzle(state.tokens, reward);
	const inOrder = leaving.map((a) => a.id);
	return accept(state, { kind: 'handing-over', ids: inOrder, reward, puzzle }, [
		{ type: 'hand-over-shown', ids: inOrder, reward, puzzle }
	]);
}

/** Why `buy` would be refused, in the order it is checked. */
export type BuyRefusal = Extract<
	DoctorRejection,
	'not-for-sale' | 'already-owned' | 'not-enough-tokens'
>;

/**
 * Why `itemId` can't be bought from this `shop` by someone with these
 * `tokens` and `items`, or null when it can: the shop doesn't sell it, they
 * own one already, or they can't pay for it. The one rule `buy` asks, and
 * the druid's card asks too, so a row is greyed exactly when the
 * purchase would be refused.
 */
export function buyRefusal(
	owner: { tokens: number; items: readonly string[]; shop: readonly string[]; land?: LandId },
	itemId: unknown
): BuyRefusal | null {
	if (!isItemId(itemId) || !owner.shop.includes(itemId)) return 'not-for-sale';
	if (owner.items.includes(itemId)) return 'already-owned';
	if (owner.tokens < priceIn(owner.land ?? FIRST_LAND, itemId)) return 'not-enough-tokens';
	return null;
}

function buy(state: DoctorState, itemId: string): DoctorStep {
	const refusal = buyRefusal(state, itemId);
	if (refusal) return reject(state, refusal);
	// Not refused: the shop sells it, so it is an item.
	const item = itemId as ItemId;
	const price = priceIn(state.land, item);

	const puzzle = tokenPuzzle(state.tokens, -price);
	return accept(state, { kind: 'buying', itemId: item, price, puzzle }, [
		{ type: 'purchase-shown', itemId: item, price, puzzle }
	]);
}

function answer(state: DoctorState, seed: number, input: string): DoctorStep {
	const phase = state.phase;
	if (
		phase.kind !== 'solving' &&
		phase.kind !== 'handing-over' &&
		phase.kind !== 'buying' &&
		phase.kind !== 'paying-fare' &&
		phase.kind !== 'revealing' &&
		phase.kind !== 'opening-door'
	) {
		return reject(state, 'no-puzzle');
	}
	const correct = checkAnswer(phase.puzzle, input);
	// A token sum's numbers are the kid's own tokens, not a step of a ladder: no difficulty.
	const tokenSum = phase.kind === 'handing-over' || phase.kind === 'buying';
	const judged: DoctorEvent = {
		type: 'answer-judged',
		input,
		correct,
		answer: phase.puzzle.answer,
		topic: puzzleTopic(phase.puzzle),
		kind: phase.puzzle.kind,
		...(tokenSum ? {} : { difficulty: phase.puzzle.difficulty })
	};
	switch (phase.kind) {
		case 'solving':
			return correct
				? heal(state, phase.partyIndex, judged)
				: retryHealing(state, seed, phase, judged);
		case 'handing-over':
			return correct
				? goHome(state, phase.ids, phase.reward, judged)
				: accept(state, phase, [judged]);
		case 'buying':
			return correct
				? sell(state, phase.itemId, phase.price, judged)
				: accept(state, phase, [judged]);
		case 'paying-fare':
			return correct ? depart(state, phase.land, judged) : retryFare(state, seed, phase, judged);
		case 'revealing':
			return correct
				? tell(state, phase.speciesId, judged)
				: retryReveal(state, seed, phase, judged);
		case 'opening-door':
			return correct
				? unveil(state, seed, phase.door, judged)
				: retryDoor(state, seed, phase, judged);
	}
}

/**
 * The druid's tip: he picks an animal of the land the kid has not caught
 * (`revealChoices`) and asks a puzzle at its healing difficulty.
 */
function reveal(state: DoctorState, seed: number): DoctorStep {
	const choices = revealChoices(state.land, state.book);
	if (choices.length === 0) return reject(state, 'all-caught');
	const rng = rngFor(seed, state);
	const speciesId = rng.pick(choices);
	const puzzle = healingPuzzle(rng, speciesId);
	return accept(state, { kind: 'revealing', speciesId, puzzle }, [
		{ type: 'reveal-shown', puzzle }
	]);
}

/**
 * A door of the festival up today (`festivalUp`): one whose day has come (`doorsOpen`) and
 * not opened yet this year, and the puzzle its animal asks, at its healing
 * difficulty.
 */
function openDoor(state: DoctorState, seed: number, door: number): DoctorStep {
	const festival = festivalUp(state.today);
	if (!festival || !Number.isInteger(door) || door < 1 || door > festival.animals.length) {
		return reject(state, 'no-such-door');
	}
	if (door > doorsOpen(state.today)) return reject(state, 'door-not-yet');
	if (doorsOpened(state.doors, state.today).includes(door)) {
		return reject(state, 'door-already-open');
	}
	const puzzle = healingPuzzle(rngFor(seed, state), doorAnimal(festival.id, door));
	return accept(state, { kind: 'opening-door', door, puzzle }, [
		{ type: 'door-shown', door, puzzle }
	]);
}

/**
 * The quest the druid offers becomes the kid's. Only with the day known, as
 * an offer always is (`questOffer`): the quest keeps the day it was taken.
 * What the puzzle record holds of its kind already is the host's to note (`beginQuest`).
 */
function takeQuest(state: DoctorState): DoctorStep {
	const { offer, today } = state;
	if (offer === null || today === null) return reject(state, 'no-quest');
	const quest: Quest = { day: today, ...offer, got: 0, counted: 0 };
	return accept(state, { kind: 'choose-patient' }, [{ type: 'quest-taken', quest }], {
		quest,
		offer: null
	});
}

/**
 * A flight to `to` ([[PRODUCT]] §4 "Lands"): the rules allow it
 * (`flyRefusal`: a land of this build, not this one, built, unlocked), and
 * the fare is asked, a puzzle of the land's own kinds (`farePuzzle`).
 */
function flyTo(state: DoctorState, seed: number, to: string): DoctorStep {
	const refusal = flyRefusal({ here: state.land, unlocked: state.unlocked, open: state.open }, to);
	if (refusal) return reject(state, refusal);
	const land = to as LandId;
	const puzzle = farePuzzle(rngFor(seed, state), land);
	return accept(state, { kind: 'paying-fare', land, puzzle }, [
		{ type: 'fare-shown', land, puzzle }
	]);
}

// --- outcomes ------------------------------------------------------------------

/** A wrong healing answer: nothing changes but the puzzle, which is a different one. */
function retryHealing(
	state: DoctorState,
	seed: number,
	phase: Extract<DoctorPhase, { kind: 'solving' }>,
	judged: DoctorEvent
): DoctorStep {
	const { partyIndex } = phase;
	const next = healingPuzzle(
		rngFor(seed, state),
		state.party[partyIndex]!.speciesId,
		phase.puzzle.prompt
	);
	return accept(state, { kind: 'solving', partyIndex, puzzle: next }, [
		judged,
		{ type: 'puzzle-shown', partyIndex, puzzle: next }
	]);
}

/** Every hurt animal of the patient's species, back to full HP, in party order. */
function heal(state: DoctorState, partyIndex: number, judged: DoctorEvent): DoctorStep {
	const species = state.party[partyIndex]!.speciesId;
	const events: DoctorEvent[] = [judged];
	const party = state.party.map((animal, i) => {
		if (animal.speciesId !== species || !needsHealing(animal)) return animal;
		const healed = { ...animal, hp: getAnimal(species).maxHp };
		events.push({ type: 'healed', partyIndex: i, animal: healed });
		return healed;
	});
	return accept(state, { kind: 'choose-patient' }, events, { party });
}

/** The animals leave for the wild, better, and the doctor gives their tokens. */
function goHome(
	state: DoctorState,
	ids: readonly string[],
	reward: number,
	judged: DoctorEvent
): DoctorStep {
	const leaving = state.party
		.filter((a) => ids.includes(a.id))
		.map((a) => ({ ...a, hp: getAnimal(a.speciesId).maxHp }));
	const party = state.party.filter((a) => !ids.includes(a.id));
	const tokens = state.tokens + reward;
	return accept(
		state,
		{ kind: 'choose-patient' },
		[
			judged,
			{ type: 'went-home', animals: leaving },
			{ type: 'tokens-given', amount: reward, tokens }
		],
		{ party, tokens }
	);
}

/** The item is the player's, and its price comes off their tokens. */
function sell(state: DoctorState, itemId: ItemId, price: number, judged: DoctorEvent): DoctorStep {
	const tokens = state.tokens - price;
	return accept(
		state,
		{ kind: 'choose-patient' },
		[judged, { type: 'bought', itemId, price, tokens }],
		{ tokens, items: [...state.items, itemId] }
	);
}

/** A wrong fare: nothing changes but the puzzle, which is a different one. */
function retryFare(
	state: DoctorState,
	seed: number,
	phase: Extract<DoctorPhase, { kind: 'paying-fare' }>,
	judged: DoctorEvent
): DoctorStep {
	const puzzle = farePuzzle(rngFor(seed, state), phase.land, phase.puzzle.prompt);
	return accept(state, { kind: 'paying-fare', land: phase.land, puzzle }, [
		judged,
		{ type: 'fare-shown', land: phase.land, puzzle }
	]);
}

/** A wrong answer to the tip's puzzle: the same animal, a different puzzle. */
function retryReveal(
	state: DoctorState,
	seed: number,
	phase: Extract<DoctorPhase, { kind: 'revealing' }>,
	judged: DoctorEvent
): DoctorStep {
	const { speciesId } = phase;
	const puzzle = healingPuzzle(rngFor(seed, state), speciesId, phase.puzzle.prompt);
	return accept(state, { kind: 'revealing', speciesId, puzzle }, [
		judged,
		{ type: 'reveal-shown', puzzle }
	]);
}

/** The tip's puzzle is solved: the druid tells which animal it is, and the book keeps it. */
function tell(state: DoctorState, speciesId: string, judged: DoctorEvent): DoctorStep {
	return accept(state, { kind: 'choose-patient' }, [judged, { type: 'revealed', speciesId }], {
		book: tellSpecies(state.book, speciesId)
	});
}

/** A wrong answer behind a festival's door: the same door, a different puzzle. */
function retryDoor(
	state: DoctorState,
	seed: number,
	phase: Extract<DoctorPhase, { kind: 'opening-door' }>,
	judged: DoctorEvent
): DoctorStep {
	const { door } = phase;
	// A door is open only while its festival is up, and the visit keeps its day.
	const { id } = festivalUp(state.today)!;
	const puzzle = healingPuzzle(rngFor(seed, state), doorAnimal(id, door), phase.puzzle.prompt);
	return accept(state, { kind: 'opening-door', door, puzzle }, [
		judged,
		{ type: 'door-shown', door, puzzle }
	]);
}

/**
 * A festival door's puzzle is solved: the door is open for good this year,
 * the druid tells about its animal, and a kind not seen before is seen.
 * Behind a skin door (`isSkinDoor`) the kid also wins a random skin they do
 * not have yet (`drawSkin`), one of the holiday's own at a holiday, drawn
 * from this step's stream.
 */
function unveil(state: DoctorState, seed: number, door: number, judged: DoctorEvent): DoctorStep {
	const { id: festival, pool } = festivalUp(state.today)!;
	const speciesId = doorAnimal(festival, door);
	const observed = !hasSeen(state.book, speciesId);
	const skin = isSkinDoor(festival, door) ? drawSkin(rngFor(seed, state), state.skins, pool) : null;
	return accept(
		state,
		{ kind: 'choose-patient' },
		[judged, { type: 'door-opened', festival, door, speciesId, observed, skin }],
		{
			doors: [...state.doors, doorDate(state.today!, door)],
			book: seeSpecies(state.book, speciesId),
			skins: skin === null ? state.skins : [...state.skins, skin]
		}
	);
}

/** The fare is paid: off they fly, and the visit is over. */
function depart(state: DoctorState, land: LandId, judged: DoctorEvent): DoctorStep {
	return accept(state, { kind: 'ended' }, [judged, { type: 'flew', land }, { type: 'ended' }]);
}

// --- helpers ---------------------------------------------------------------

/**
 * A puzzle at a species' healing difficulty, of a kind its own attacks ask,
 * so a kid meets the kind of sum they already know from battle. When `avoid`
 * is given (the prompt just missed), a few redraws keep the next one different.
 */
function healingPuzzle(rng: Rng, speciesId: string, avoid?: string): Puzzle {
	const spec = getAnimal(speciesId);
	const kinds = [...new Set<PuzzleKind>(spec.attacks.flatMap((a) => a.kinds))];
	const difficulty = healingDifficulty(spec.tier);
	let puzzle = generatePuzzle(rng, difficulty, kinds);
	for (let i = 0; i < REDRAWS && puzzle.prompt === avoid; i++) {
		puzzle = generatePuzzle(rng, difficulty, kinds);
	}
	return puzzle;
}

function rngFor(seed: number, state: DoctorState): Rng {
	return new Rng(hashInts(seed, state.step));
}

function accept(
	state: DoctorState,
	phase: DoctorPhase,
	events: DoctorEvent[],
	changes: Partial<
		Pick<DoctorState, 'party' | 'tokens' | 'items' | 'book' | 'doors' | 'skins' | 'quest' | 'offer'>
	> = {}
): DoctorStep {
	return { state: { ...state, ...changes, step: state.step + 1, phase }, events };
}

function reject(state: DoctorState, reason: DoctorRejection): DoctorStep {
	return { state, events: [{ type: 'rejected', reason }] };
}
