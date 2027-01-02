import {
	canFightIn,
	canTalkToDoctor,
	buriedNear,
	clearableAhead,
	holeAhead,
	shopFor,
	leadIndex,
	leadRealmOf,
	type AnimalInstance,
	type ClearableKind,
	type Find,
	type GameEvent,
	type InviteEnd,
	type ItemId,
	type LandId,
	type Line as MessageLine,
	type PartyEvent,
	type Realm,
	chestAhead,
	editedTileAt,
	step,
	type TileKind
} from '@mathgame/engine';
import { sfx } from '../audio/sfx.svelte';
import { FISH_BITE_DELAY } from '../render/fishing';
import { t, type ParamValue } from '../copy';
import { doctorWords, type DoctorLine } from '../doctor/lines';
import type { TalkKey } from '../input/keyboard';
import { touch } from '../input/touch.svelte';
import { messageWords } from '../lines';
import { moneyWords } from '../money';
import { animalWords } from '../names';
import type { SaveNotice } from '../save/notices';
import { account } from './account.svelte';
import { doctorWay, needsTent } from './doctor-way.svelte';
import { game } from './game.svelte';

/**
 * What the explore HUD's message line says (UI_SPEC § Explore mode): the
 * latest thing said, for a few seconds, and under it the prompt for what
 * Enter does in front of the player (talk to the doctor at a tent, open a treasure chest, chop a
 * tree, break a rock or an ice block, or fish at a hole, with the tool it
 * takes), else, while the team needs the doctor, that it is tired and where
 * to go, or the controls hint for the first few steps.
 *
 * Things said are the authority's `message` events, plus lines the client
 * words itself from events that carry no words: the doctor's goodbye
 * (`doctor-visit-ended`), how to find a doctor or how to fly
 * (`nothing-to-interact`), that the doctor sells the tool a tree, a rock, an
 * ice block or a fishing hole takes (`tool-needed`, and the first bump into
 * one without it, once a game), a cast that caught nothing (`line-cast`), a
 * take-off with nowhere to land (`take-off-refused`), the bird that follows
 * (`bird-follows`), who goes first after a party edit (`party-edited`, see
 * `leadNotice`), and lines the page hands it: what start-up found about the
 * save (`notice`), the account's (`accountNotice`), playing together's
 * (`presence`, `match`) and the druid's surprise (`surprise`). They are kept
 * as data and worded when shown, in the language on screen.
 *
 * Their seconds count only while the explore HUD is on screen (`tick`, from
 * the frame loop), so a line said while the battle screen or the doctor's
 * card is up — a battle's closing line — is still there to read when the
 * player is back in the world. A line already read there is over once a
 * battle or a friendly match takes the screen (`covered`): it never comes
 * back after it, as "Welcome back!" once did after a match.
 */

/** Seconds a message stays on the line while the explore HUD is on screen. */
export const MESSAGE_SECONDS = 5;
/** Steps walked after which the controls hint goes away. */
export const HINT_STEPS = 5;

/**
 * A line about who goes first, after a party edit: the new lead (`chosen`;
 * on land a sea animal, which goes first in the water, `chosenSwim`), or why
 * the one asked for can't be (`tired`, `already` or for that sea animal
 * `alreadySwim`, and out on the water `cantSwim`). The animal is named by id
 * and its name read when the line is shown, so a new name shows at once; a
 * card whose animals are all tired, or can't go first where the player is, is
 * named by its species (`speciesId`).
 */
export type PartyNotice =
	| {
			lead: 'chosen' | 'chosenSwim' | 'tired' | 'already' | 'alreadySwim' | 'cantSwim';
			animalId: string;
	  }
	| { lead: 'tired' | 'cantSwim'; speciesId: string };

/** What walking into the Desert's ground that lets nobody on says: a dune's steep side, lava, a geyser. */
type Bump = 'tooSteep' | 'hotLava' | 'otherWay';
const BUMPS: Partial<Record<TileKind, Bump>> = {
	slip: 'tooSteep',
	lava: 'hotLava',
	vent: 'otherWay'
};

/** What the message line says once the first animal of a land is picked: the first fun to be had there. */
const ARRIVAL_HOW: Readonly<Record<LandId, 'desertHow' | null>> = {
	nordland: null,
	arctic: null,
	desert: 'desertHow'
};

/** A line on the message line, as data. */
export type Said =
	/** The authority's `message`: a copy key and its values, as it sent them. */
	| { line: MessageLine }
	| { doctor: DoctorLine }
	/**
	 * `interact` found no tent in front of the player (`notAtTent`); with the
	 * glider, a tap of Space there says how to fly instead, and so does the
	 * doctor's goodbye when it was just bought (`holdToFly`); a take-off with
	 * nowhere to land that way (`tooFar`); the doctor's goodbye when the
	 * harness was just bought (`rideBig`); the druid has a surprise
	 * (`surprise`, `state/surprise.svelte.ts`); the goodbye when the map was
	 * just bought says how to see all of it (`mapHow`), and M without the map
	 * where to get one (`noMap`).
	 */
	| {
			explore:
				| 'notAtTent'
				| 'holdToFly'
				| 'tooFar'
				| 'rideBig'
				| 'skiHow'
				| 'desertHow'
				| 'boardHow'
				| 'buggyHow'
				| Bump
				| 'sledHow'
				| 'surprise'
				| 'mapHow'
				| 'noMap';
	  }
	/** A cactus pricked this animal; the lead pulled the kid out of quicksand. */
	| { pricked: string }
	| { pulledOut: string }
	/** What the shovel dug up, and whether it ran off. */
	| { dug: Find; ranOff: boolean }
	/** Up in the air, a wild bird of this species noticed the glider and follows it down. */
	| { follows: string }
	/**
	 * Something to clear is in the way without the tool it takes, or a fishing
	 * hole without the rod: the doctor sells one.
	 */
	| { needs: ToolTarget }
	/** A cast at a fishing hole: nothing bit this time, or nobody in the team can swim. */
	| { fished: 'nothing' | 'no-swimmer' }
	| { party: PartyNotice }
	/** What start-up found about the save: a copy key from `SAVE_NOTICES`. */
	| { save: SaveNotice }
	/**
	 * The page started again for the account (`account/restart.ts`): the game
	 * is saved in the new account, the player logged in, or another device's
	 * newer save came in. Worded with the account's name when the line shows.
	 */
	| { account: AccountLine }
	/** How going to another player went, and whom to (`presence/controller.ts`). */
	| { presence: PresenceLine; name: string }
	| { match: MatchLine; name: string };

/**
 * After "Go to <name>": next to them now, they left the world, the server
 * could not be reached or did not answer, or there was nowhere near them to
 * stand.
 */
export type PresenceLine = 'nextTo' | 'lost' | 'cantFind' | 'noRoom';

/**
 * After a friendly match's invite ended with no match (`InviteEnd`, said
 * about the other player, `name`), or the match itself: the server could not
 * be reached (`lost`), it is updating (`updating`), the player left the
 * match (`youLeft`), or a rematch was called off because the other player
 * had gone back to exploring (`went`).
 */
export type MatchLine = Exclude<InviteEnd, 'off'> | 'lost' | 'updating' | 'youLeft' | 'went';

export function saidWords(said: Said): string {
	if ('presence' in said) return t(`presence.${said.presence}`, { name: said.name });
	if ('match' in said) return t(`match.said.${said.match}`, { name: said.name });
	if ('line' in said) return messageWords(said.line);
	if ('doctor' in said) return doctorWords(said.doctor);
	if ('party' in said) return partyWords(said.party);
	if ('save' in said) return t(said.save);
	if ('account' in said) return accountWords(said.account);
	if ('needs' in said) return t(NEEDS[said.needs]);
	if ('fished' in said)
		return said.fished === 'nothing' ? t('explore.caughtNothing') : t('explore.noSwimmer');
	if ('pricked' in said) return t('explore.pricked', { animal: animalNamed(said.pricked) });
	if ('pulledOut' in said) return t('explore.pulledOut', { animal: animalNamed(said.pulledOut) });
	if ('dug' in said) {
		if (said.dug.what === 'opals')
			return t('explore.dugMoney', { count: said.dug.opals, money: moneyWords(game.land) });
		const animal = animalWords({ speciesId: said.dug.speciesId });
		return t(said.ranOff ? 'explore.dugRanOff' : 'explore.dugAnimal', { animal });
	}
	// Only a bird has the grumpy form: a species' forms are written out, never built.
	if ('follows' in said)
		return t('explore.birdFollows', {
			bird: { aGrumpy: t(`species.${said.follows}.aGrumpy`) }
		});
	if (said.explore === 'holdToFly') {
		return touch.on ? t('explore.holdToFlyTouch') : t('explore.holdToFly');
	}
	if (said.explore === 'tooFar') return t('explore.tooFar');
	if (said.explore === 'rideBig') return t('explore.rideBig');
	if (said.explore === 'skiHow') return t('explore.skiHow');
	if (said.explore === 'desertHow') return t('explore.desertHow');
	if (said.explore === 'boardHow') return t('explore.boardHow');
	if (said.explore === 'buggyHow') return t('explore.buggyHow');
	if (said.explore === 'tooSteep') return t('explore.tooSteep');
	if (said.explore === 'hotLava') return t('explore.hotLava');
	if (said.explore === 'otherWay') return t('explore.otherWay');
	if (said.explore === 'sledHow') return t('explore.sledHow');
	if (said.explore === 'surprise') return t('explore.surprise');
	if (said.explore === 'mapHow') return touch.on ? t('explore.mapHowTouch') : t('explore.mapHow');
	if (said.explore === 'noMap') return t('explore.noMap');
	return t('explore.notAtTent');
}

/** The animal of the team with this id, for a line that names it. */
function animalNamed(id: string): ParamValue {
	const animal = game.party.find((a) => a.id === id);
	return animal ? animalWords(animal) : '';
}

/**
 * The account's lines: after the page started again in the account's game
 * (`AccountNote`s but `loggedOut`), and a new password or a guest's new name
 * said where they were picked.
 */
export type AccountLine =
	'saved' | 'welcome' | 'movedAhead' | 'renamed' | 'newPassword' | 'newName';

function accountWords(note: AccountLine): string {
	const name = account.name ?? '';
	switch (note) {
		case 'saved':
			return t('account.notice.saved', { name });
		case 'welcome':
			return t('account.notice.welcome', { name });
		case 'movedAhead':
			return t('account.notice.movedAhead');
		case 'renamed':
			return t('account.notice.renamed', { name });
		case 'newPassword':
			return t('account.notice.newPassword');
		case 'newName':
			// A guest's: the game's own name, which `name-chosen` has set by now.
			return t('account.notice.newName', { name: game.name ?? '' });
	}
}

/** What a tool is for: a tile it clears, or a fishing hole the rod fishes. */
export type ToolTarget = ClearableKind | 'hole';

/** What Enter does in front of each, with its tool. */
const ACTIONS: Readonly<Record<ToolTarget, Exclude<ExploreAction, 'talk' | null>>> = {
	tree: 'chop',
	rock: 'break',
	iceblock: 'breakIce',
	cactus: 'pullUp',
	buried: 'dig',
	hole: 'fish'
};

/** The prompt under the message line for what Enter does: with keys, and with the touch controls on. */
export const PROMPTS: Readonly<Record<Exclude<ExploreAction, null>, readonly [string, string]>> = {
	talk: ['explore.talkPrompt', 'explore.talkPromptTouch'],
	open: ['explore.openPrompt', 'explore.openPromptTouch'],
	chop: ['explore.chopPrompt', 'explore.chopPromptTouch'],
	break: ['explore.breakPrompt', 'explore.breakPromptTouch'],
	breakIce: ['explore.breakIcePrompt', 'explore.breakIcePromptTouch'],
	pullUp: ['explore.pullUpPrompt', 'explore.pullUpPromptTouch'],
	dig: ['explore.digPrompt', 'explore.digPromptTouch'],
	fish: ['explore.fishPrompt', 'explore.fishPromptTouch']
};

export const NEEDS: Readonly<Record<ToolTarget, string>> = {
	tree: 'explore.needAxe',
	rock: 'explore.needPickaxe',
	iceblock: 'explore.needIcePick',
	cactus: 'explore.needGloves',
	buried: 'explore.needShovel',
	hole: 'explore.needRod'
};

/**
 * What Enter (the touch controls' Talk) does in front of the player: talk, open a chest,
 * chop a tree, break a rock or an ice block, pull up a cactus, dig, fish at a hole, or nothing.
 */
export type ExploreAction =
	'talk' | 'open' | 'chop' | 'break' | 'breakIce' | 'pullUp' | 'dig' | 'fish' | null;

function partyWords(notice: PartyNotice): string {
	if ('speciesId' in notice) {
		const kin = game.party.filter((a) => a.speciesId === notice.speciesId);
		// A card of animals that can't go first here: one is named, several by their kind.
		if (notice.lead === 'cantSwim') {
			const named = kin.length === 1 ? kin[0]! : { speciesId: notice.speciesId };
			return t('party.leadCantSwim', { animal: animalWords(named) });
		}
		// A card whose animals are all tired: one is named, several are "all".
		if (kin.length > 1) return t('party.leadAllTired');
		return kin[0] ? t('party.leadTired', { animal: animalWords(kin[0]) }) : '';
	}
	const animal = game.party.find((a) => a.id === notice.animalId);
	if (!animal) return '';
	const params = { animal: animalWords(animal) };
	switch (notice.lead) {
		case 'chosen':
			return t('party.leadChosen', params);
		case 'chosenSwim':
			return t('party.leadChosenSwim', params);
		case 'tired':
			return t('party.leadTired', params);
		case 'already':
			return t('party.leadAlready', params);
		case 'alreadySwim':
			return t('party.leadAlreadySwim', params);
		case 'cantSwim':
			return t('party.leadCantSwim', params);
	}
}

/**
 * The line a party edit puts on the message line, if any, from the party
 * before it and after it and what happened. A lead that can't be chosen is
 * told why (nothing else on screen would say), and so is a card put at the
 * top that can't go first out on the water (one that can't swim), since the
 * card at the top goes first everywhere else. Otherwise, whenever the edit
 * changed who goes first where the player stands (a number key, a card
 * dropped at the top, a move in the pause menu), the line names the new lead,
 * so an earlier "Fox is now your active animal!" never outlives the fox's
 * place at the front. On land the water's lead counts too, since a fishing
 * hole's battle is in the water (`leadRealmOf`): an edit that changes only
 * who goes first there says "on the water", as the card tagged "active" on
 * land stays where it was; and a sea animal's card put at the top that goes
 * first there already says so. Up in the air nothing is picked (a flight is
 * three seconds, and the engine refuses it), so there is no line.
 */
export function leadNotice(
	before: readonly AnimalInstance[],
	after: readonly AnimalInstance[],
	events: readonly PartyEvent[],
	realm: Realm = 'land'
): PartyNotice | null {
	const leadOf = (party: readonly AnimalInstance[], where: Realm) => party[leadIndex(party, where)];
	/** On land, an animal of the sea: it goes first in the water. */
	const swimsFirst = (speciesId: string | undefined) =>
		realm === 'land' && speciesId !== undefined && leadRealmOf(speciesId, realm) === 'water';
	const speciesOf = (id: string) => after.find((a) => a.id === id)?.speciesId;
	for (const e of events) {
		if (e.type !== 'rejected') continue;
		// Out on the water an animal that can't swim can't go first.
		if (e.reason === 'cannot-fight-here' && realm === 'water') {
			if (e.animalId !== undefined) return { lead: 'cantSwim', animalId: e.animalId };
			if (e.speciesId !== undefined) return { lead: 'cantSwim', speciesId: e.speciesId };
		}
		if (e.reason === 'tired' && e.animalId !== undefined) {
			return { lead: 'tired', animalId: e.animalId };
		}
		if (e.reason === 'tired' && e.speciesId !== undefined) {
			return { lead: 'tired', speciesId: e.speciesId };
		}
		if (e.reason === 'already-lead' && e.animalId !== undefined) {
			const lead = swimsFirst(speciesOf(e.animalId)) ? 'alreadySwim' : 'already';
			return { lead, animalId: e.animalId };
		}
	}
	// A new lead where the player stands; on land, else a new one in the water.
	const is = leadOf(after, realm);
	if (is && leadOf(before, realm)?.id !== is.id) return { lead: 'chosen', animalId: is.id };
	const swimmer = realm === 'land' ? leadOf(after, 'water') : undefined;
	if (swimmer && leadOf(before, 'water')?.id !== swimmer.id) {
		return { lead: 'chosenSwim', animalId: swimmer.id };
	}
	// On top, and still not first here: out on the water its animals can't swim, so the lead
	// stays where it was; on land a sea animal's card goes first in the water, if one stands.
	for (const e of events) {
		if (e.type !== 'species-moved' || e.to !== 0 || canFightIn(e.speciesId, realm)) continue;
		if (realm === 'water') return { lead: 'cantSwim', speciesId: e.speciesId };
		if (swimsFirst(e.speciesId)) {
			return swimmer?.speciesId === e.speciesId
				? { lead: 'alreadySwim', animalId: swimmer.id }
				: { lead: 'tired', speciesId: e.speciesId };
		}
	}
	return null;
}

class HudView {
	#said = $state<Said | null>(null);
	#fresh = $state(false);
	private age = MESSAGE_SECONDS;
	/** The line said last has been on the explore HUD: read, or there to be read. */
	private seen = false;
	/**
	 * The kinds whose "the doctor sells one" has been said since the game on
	 * screen started (`welcome`): a bump says it once, not every time.
	 */
	private toolHints = new Set<ToolTarget>();
	/** The land whose first animal the kid is picking; its party changes once they have. */
	private picking: LandId | null = null;
	/** The bumps into the Desert's ground said in this game. */
	private bumps = new Set<Bump>();
	/** The key of the talk on its way to the authority (`talked`): a tap of Space, or Enter. */
	private talkKey: TalkKey = 'enter';
	/**
	 * A line that waits for what it tells to happen on screen: that nothing bit
	 * once the line is reeled in (`FISH_BITE_DELAY`), not as it is cast. A line
	 * said meanwhile takes its place.
	 */
	private later: { said: Said; in: number } | null = null;
	/**
	 * The party as the last event left it, `game`'s after it: the party before
	 * the next event, for a party edit's line to see who led before it.
	 */
	private party: readonly AnimalInstance[] = [];
	/** The items owned as the doctor's visit began: what the kid buys there is what is new at its end. */
	private itemsBefore: readonly string[] = [];

	/** The player faces a doctor's tent: interacting now talks to the doctor. */
	facingTent = $derived(canTalkToDoctor(game.seed, game.pos, game.facing));
	/** The player faces a treasure chest: interacting now shows its puzzle. */
	facingChest = $derived(chestAhead(game.seed, game.edits, game.pos, game.facing) !== null);
	/**
	 * A tree, a rock or an ice block in front of the player and the tool it
	 * takes, or a fishing hole and the rod (owned or not); else null.
	 */
	ahead = $derived<{ kind: ToolTarget; tool: ItemId } | null>(
		holeAhead(game.seed, game.edits, game.pos, game.facing)
			? { kind: 'hole', tool: 'fishing-rod' }
			: buriedNear(game.seed, game.edits, game.pos, game.facing)
				? { kind: 'buried', tool: 'shovel' }
				: clearableAhead(game.seed, game.edits, game.pos, game.facing)
	);
	/**
	 * What Enter does now: talk to the doctor at a tent, chop the tree, break
	 * the rock or the ice block, or fish at the fishing hole in front with the
	 * tool it takes, when the player owns it; else
	 * null (Enter only says how to find a doctor, and does nothing at all up in
	 * the air). The prompt below says it, and the touch controls' Talk button
	 * is named and lit by it.
	 */
	action = $derived<ExploreAction>(
		game.flying
			? null
			: this.facingTent
				? 'talk'
				: this.facingChest
					? 'open'
					: this.ahead && game.items.includes(this.ahead.tool)
						? ACTIONS[this.ahead.kind]
						: null
	);
	/** An Enter pressed now would be taken (`Keyboard.talkReady`), as `main.ts` last told it. */
	enterReady = $state(false);
	/**
	 * Enter does something here, and would do it now: the prompt shows and the touch
	 * controls' button is lit only then, never for a press the quiet moment drops.
	 */
	offers = $derived(this.action !== null && this.enterReady);
	/**
	 * The latest thing said while it is fresh, worded now, else ''. "Walk up to
	 * a tent" is over once the player faces one: the prompt below says what next.
	 */
	message = $derived(
		this.#fresh &&
			this.#said &&
			!('explore' in this.#said && this.#said.explore === 'notAtTent' && this.facingTent)
			? saidWords(this.#said)
			: ''
	);
	/**
	 * The team needs the doctor where the player stands (the engine's
	 * `needsDoctor`, `needsTent`): nothing challenges it, and the line under the message
	 * says where to go, as the arrow at the screen's edge shows it. Never
	 * with no animal at all: a first arrival in a land waits for a starter
	 * there, and its team is not tired (`needsTent`).
	 */
	tired = $derived(needsTent(game.party, game.realm));
	/**
	 * The line under it: what Enter does here (talk, chop, break, fish), else that
	 * the team is tired and needs a doctor's tent (for as long as it does: walk,
	 * sail, or where no tent is a walk away and the kid has the paraglider, fly
	 * out; `doctorWay.noWay`), or the controls hint, or ''. With the touch
	 * controls on, each names the button on screen instead of a key.
	 */
	hint = $derived(
		game.flying
			? ''
			: this.action !== null
				? t(PROMPTS[this.action][touch.on ? 1 : 0])
				: game.sunk > 0
					? touch.on
						? t('explore.sunkTouch')
						: t('explore.sunk')
					: this.tired
						? game.realm === 'water'
							? t('explore.tiredSail')
							: doctorWay.noWay && game.items.includes('glider')
								? t('explore.tiredFly')
								: t('explore.tired')
						: game.steps < HINT_STEPS
							? touch.on
								? t('explore.controlsTouch')
								: t('explore.controls')
							: ''
	);

	/**
	 * Call after `game.apply(event)`, which knows who the player is and which
	 * way they face, with every event, so it knows the party before each one.
	 */
	apply(event: GameEvent): void {
		const before = this.party;
		this.party = game.party;
		switch (event.type) {
			case 'player-blocked': {
				// The first bump into a tree, a rock, an ice block or a fishing hole the kid has no
				// tool for says the doctor sells one, once a game: a key held against a tree bumps
				// every frame.
				if (event.playerId === game.playerId) {
					this.needed();
					this.bumped();
				}
				break;
			}
			case 'player-moved':
				// Nothing bumps into something buried: the first one reached says what it takes.
				if (event.playerId === game.playerId && this.ahead?.kind === 'buried') this.needed();
				break;
			case 'cactus-pricked':
				if (event.playerId === game.playerId) this.say({ pricked: event.animalId });
				break;
			case 'sand-tugged':
				if (event.playerId === game.playerId && event.carrier !== undefined)
					this.say({ pulledOut: event.carrier });
				break;
			case 'dug-up':
				if (event.playerId === game.playerId)
					this.say({ dug: event.find, ranOff: event.ranOff === true });
				break;
			case 'tool-needed':
				// Enter at a tree, a rock, an ice block or a fishing hole without its tool: always
				// said, since the kid asked
				// (and, were the tool not on sale, only how to find a doctor).
				if (event.playerId !== game.playerId) break;
				this.toolHints.add(event.kind);
				this.say(
					shopFor(game.land).includes(event.tool) ? { needs: event.kind } : { explore: 'notAtTent' }
				);
				break;
			case 'welcome':
				this.#said = null;
				this.age = MESSAGE_SECONDS;
				this.#fresh = false;
				this.toolHints.clear();
				this.bumps.clear();
				this.picking = null;
				break;
			case 'travelled':
				// Flown off without picking: no first animal there to say anything about. A first
				// arrival asks for its own after this.
				this.picking = null;
				break;
			case 'starter-wanted':
				this.picking = event.land;
				break;
			case 'message':
				this.say({ line: event.line });
				break;
			case 'doctor-visit-started':
				this.itemsBefore = event.state.items;
				break;
			case 'doctor-visit-ended':
				// Just bought a tool with something to learn (the glider, the harness, the skis, the
				// sled, the map): the goodbye gives way to how to use it.
				this.say(
					this.bought(event.state.items, 'glider')
						? { explore: 'holdToFly' }
						: this.bought(event.state.items, 'harness') || this.bought(event.state.items, 'saddle')
							? { explore: 'rideBig' }
							: this.bought(event.state.items, 'skis')
								? { explore: 'skiHow' }
								: this.bought(event.state.items, 'buggy')
									? { explore: 'buggyHow' }
									: this.bought(event.state.items, 'sandboard')
										? { explore: 'boardHow' }
										: this.bought(event.state.items, 'sled')
											? { explore: 'sledHow' }
											: this.bought(event.state.items, 'map')
												? { explore: 'mapHow' }
												: { doctor: { say: 'goodbye' } }
				);
				break;
			case 'line-cast':
				// Something bit: its battle says so. Nothing did, or nobody can swim: the line says why.
				if (event.playerId !== game.playerId || event.outcome === 'bite') break;
				// Nobody to swim: said at once (no line is cast). Nothing bit: once the bobber is back.
				if (event.outcome === 'no-swimmer') this.say({ fished: event.outcome });
				else this.later = { said: { fished: event.outcome }, in: FISH_BITE_DELAY };
				break;
			case 'nothing-to-interact':
				// A tap of Space with nothing in front, the glider owned: that is how to fly.
				if (event.playerId !== game.playerId) break;
				this.say(
					this.talkKey === 'space' && game.items.includes('glider')
						? { explore: 'holdToFly' }
						: { explore: 'notAtTent' }
				);
				break;
			case 'take-off-refused':
				if (event.playerId === game.playerId && event.reason === 'nowhere-to-land') {
					this.say({ explore: 'tooFar' });
				}
				break;
			case 'bird-follows':
				if (event.playerId === game.playerId) this.say({ follows: event.speciesId });
				break;
			case 'party-edited': {
				const notice = leadNotice(before, event.party, event.events, game.realm);
				if (notice) this.say({ party: notice });
				// A new animal in front (on land a sea animal, in the water): ding-ding, with its line.
				if (notice?.lead === 'chosen' || notice?.lead === 'chosenSwim') sfx.play('lead');
				break;
			}
			case 'party-changed':
				// The world changed the party (a battle's result, a healing): a line
				// about who goes first may no longer hold. The doctor's own events
				// replace it with their line above.
				if (this.#said && 'party' in this.#said) this.#said = null;
				// The first animal of a land picked: what to do first there.
				if (this.picking !== null && event.party.length > 0) {
					const how = ARRIVAL_HOW[this.picking];
					this.picking = null;
					// Bought before the pick, from the druid beside the starters: how to use it instead.
					const owned = how === 'desertHow' && game.items.includes('sandboard');
					if (how !== null) this.say({ explore: owned ? 'boardHow' : how });
				}
				break;
		}
	}

	/** What is ahead takes a tool the kid has not got and the doctor sells: say so, once a game for each kind. */
	private needed(): void {
		const ahead = this.ahead;
		if (!ahead || game.items.includes(ahead.tool) || this.toolHints.has(ahead.kind)) return;
		if (!shopFor(game.land).includes(ahead.tool)) return;
		this.toolHints.add(ahead.kind);
		this.say({ needs: ahead.kind });
	}

	/** The first bump into a steep side of a dune, lava or a geyser that throws nobody that way says why, once a game. */
	private bumped(): void {
		const at = step(game.pos, game.facing);
		const bump = BUMPS[editedTileAt(game.seed, game.edits, at.x, at.y).kind];
		if (!bump || this.bumps.has(bump)) return;
		this.bumps.add(bump);
		this.say({ explore: bump });
	}

	/** Say what start-up found about the save. Call after `welcome`, which clears the line. */
	notice(key: SaveNotice): void {
		this.say({ save: key });
	}

	/**
	 * What the page says after starting again for the account
	 * (`account/restart.ts`), and after a new password is saved.
	 */
	accountNotice(note: AccountLine): void {
		this.say({ account: note });
	}

	/** Say how going to another player went. */
	presence(line: PresenceLine, name: string): void {
		this.say({ presence: line, name });
	}

	/** Say how an invite to a friendly match ended, or why the match did. */
	match(line: MatchLine, name: string): void {
		this.say({ match: line, name });
	}

	/**
	 * Which key the talk explore is about to send came from (`input/keyboard.ts`):
	 * the authority's answer carries no key, and a tap of Space with nothing in
	 * front says how to fly where Enter says how to find a doctor.
	 */
	talked(key: TalkKey): void {
		this.talkKey = key;
	}

	/** Whether `id` is among `items` at the doctor's goodbye and was not as the visit began. */
	private bought(items: readonly string[], id: ItemId): boolean {
		return items.includes(id) && !this.itemsBefore.includes(id);
	}

	/** The druid's surprise party started (`surprise.tick`): where to find him. */
	surprise(): void {
		this.say({ explore: 'surprise' });
	}

	/** M without this land's map (`pause/controller.ts`): the druid sells one. */
	noMap(): void {
		this.say({ explore: 'noMap' });
	}

	/** Put a line on the message line; it stays for `MESSAGE_SECONDS` of the HUD on screen. */
	private say(said: Said): void {
		this.later = null;
		this.#said = said;
		this.age = 0;
		this.seen = false;
	}

	/** Advance the message clock by `dt` seconds of the explore HUD being on screen. */
	tick(dt: number): void {
		if (this.later) {
			this.later.in -= dt;
			if (this.later.in <= 0) {
				const { said } = this.later;
				this.later = null;
				this.say(said);
			}
		}
		const fresh = this.#said !== null && this.age < MESSAGE_SECONDS;
		if (fresh) this.seen = true;
		this.age += dt;
		if (this.#fresh !== fresh) this.#fresh = fresh;
	}

	/**
	 * A battle or a friendly match has the screen (each frame it does): the
	 * line the HUD has already shown is over, and does not come back after it.
	 * One said since, which the kid has not seen yet, waits for the HUD.
	 */
	covered(): void {
		if (!this.seen || this.age >= MESSAGE_SECONDS) return;
		this.age = MESSAGE_SECONDS;
		this.#fresh = false;
	}
}

export const hud = new HudView();
