import {
	answerForm,
	bundles,
	canSwitchTo,
	getAnimal,
	isHat,
	tileAtWorld,
	type AnimalInstance,
	type AttackLevel,
	type Authority,
	type BattleEvent,
	type BattleIntent,
	type BattleSide,
	type BattleState,
	type GameEvent,
	type GridPos,
	type Line as MessageLine
} from '@mathgame/engine';
import { levelPitch } from '../audio/cues';
import { sfx } from '../audio/sfx.svelte';
import { bringsHint } from '../hint';
import { answerKey } from '../input/answer';
import { isShortcut, keyName } from '../input/keyboard';
import { isMashKey, PickGuard } from '../input/pick-guard';
import { line, type Line } from '../lines';
import { motion } from '../motion';
import { BattleScene, LEASH_FLIGHT_SECONDS, battleBackdrop } from '../render/battle-scene';
import type { GameRenderer } from '../render/renderer';
import { battle } from '../state/battle.svelte';
import {
	actionCount,
	attackRows,
	firstPickable,
	listKey,
	menuKey,
	pickedMenu,
	rowOf,
	WILD_MOVES
} from './menu';

/**
 * Battle mode: owns the battle screen from `battle-started` until the player
 * leaves the result card. It turns keys into battle intents, and plays the
 * authority's events back one *beat* at a time — a line of narration, an HP
 * change, a lunge or a shake — with a hold after each, so a turn reads like a
 * Game Boy battle instead of resolving in one frame. Only when every beat has
 * played does the view show the authority's latest state (the menu, the
 * party list, the puzzle or the result card) and take input again. What a
 * key means on the menu and the list is `menu.ts`'s to say.
 *
 * The authority answers every intent synchronously; the beats are purely
 * presentation and nothing here decides an outcome. Lines are kept as data
 * (`lines.ts`) and worded by the panel when drawn. The sounds are presentation
 * too: each cue plays with the beat or the key that shows its moment on screen.
 */

/** One beat: change something and maybe say a line, then hold for `hold` seconds. */
interface Beat {
	run: () => Line | undefined;
	hold: number;
}

/**
 * Seconds the iris takes to close on the player after `battle-started`. It
 * starts slowly, so the step into the grass lands in plain view (a step takes
 * 0.18 s).
 */
export const IRIS_CLOSE_SECONDS = 0.4;
/** Seconds the screen stays closed before the battle scene opens. */
const IRIS_HOLD_SECONDS = 0.1;
/** Seconds the world stays on screen after `battle-started`: the iris closing, then the hold. */
export const ENTER_SECONDS = IRIS_CLOSE_SECONDS + IRIS_HOLD_SECONDS;
/** Seconds the iris takes to open on the wild animal, while the first line is read. */
export const IRIS_OPEN_SECONDS = 0.45;
/**
 * The longest the iris waits for a landing on screen to finish before a
 * battle in the air: the glide on to the landing tile, the descent and the
 * bird's swoop take under two seconds; this only makes sure it never waits
 * for ever.
 */
export const LANDING_WAIT_SECONDS = 4;

export class BattleController {
	/** Built on the first battle and reused for every one after it. */
	private scene: BattleScene | null = null;
	/** The authority's latest state; shown once the beats have played. */
	private latest: BattleState | null = null;
	private beats: Beat[] = [];
	private wait = 0;
	/** The authority's closing `message`, kept for the result card. */
	private closing: MessageLine | null = null;
	/**
	 * The quiet moment every choice here waits for before it takes a pick —
	 * the menu, both switch lists, the result card (`input/pick-guard.ts`) —
	 * so a key mashed through the battle text never picks for the kid.
	 */
	private guard = new PickGuard();
	/** Seconds left before the battle screen replaces the world. */
	private enterIn = 0;
	/** Where the player stands, to pick the battle's backdrop. */
	private playerId = '';
	private seed = 0;
	private pos: GridPos = { x: 0, y: 0 };
	private hits = 0;
	/**
	 * Seconds the iris may still wait for the world to finish a landing (a
	 * bird followed the glider down), at most `LANDING_WAIT_SECONDS`; 0 once
	 * it closes.
	 */
	private landingFor = 0;

	/**
	 * `landing`: whether the world on screen is still bringing the kid down
	 * from a flight (the glider coming down, a bird swooping in), which the
	 * battle waits for before its iris closes.
	 */
	constructor(
		private authority: Authority,
		private renderer: GameRenderer,
		private landing: () => boolean = () => false
	) {}

	handle(event: GameEvent): void {
		switch (event.type) {
			case 'welcome':
				this.playerId = event.playerId;
				this.seed = event.seed;
				this.pos = event.pos;
				break;
			case 'travelled':
				// Another world: its battles are fought on its ground.
				if (event.playerId !== this.playerId) break;
				this.seed = event.seed;
				this.pos = event.pos;
				break;
			case 'player-moved':
			case 'player-placed':
			case 'landed':
				// Where the next battle is fought, for its backdrop.
				if (event.playerId === this.playerId) this.pos = event.pos;
				break;
			case 'battle-started':
				this.begin(event.state);
				break;
			case 'battle-updated': {
				// Only the battle on screen: the wild animal's id is minted per encounter,
				// so an update for an earlier battle (late, or replayed) never matches.
				if (!battle.active || event.state.opponent.id !== this.latest?.opponent.id) return;
				// A switch out of `choose-animal` replaces a tired animal: nobody is called back.
				const replacing = this.latest.phase.kind === 'choose-animal';
				this.latest = event.state;
				battle.screen = 'busy';
				for (const e of event.events) this.beats.push(...this.narrate(e, replacing));
				break;
			}
			case 'message':
				if (!battle.active || this.latest?.phase.kind !== 'ended') return;
				this.closing = event.line;
				if (battle.screen === 'result') battle.closing = event.line;
				break;
		}
	}

	/**
	 * The iris closes on the player, where they stand on screen now, with the
	 * encounter's jingle; with reduced motion the screen dims instead.
	 */
	private closeIris(): void {
		battle.transition = {
			kind: motion.reduced ? 'fade' : 'iris',
			closing: true,
			p: 0,
			...this.renderer.playerScreenPoint()
		};
		sfx.play('encounter');
	}

	/** Play beats as their holds expire; `dt` is seconds. */
	update(dt: number): void {
		if (!battle.active) return;
		if (battle.entering && this.landingFor > 0) {
			// The world keeps drawing the landing until the kid is down, then the iris closes.
			this.landingFor -= dt;
			if (this.landingFor > 0 && this.landing()) return;
			this.landingFor = 0;
			this.closeIris();
		}
		const transition = battle.transition;
		if (battle.entering) {
			this.enterIn -= dt;
			if (transition) {
				transition.p = Math.min(1, (ENTER_SECONDS - this.enterIn) / IRIS_CLOSE_SECONDS);
			}
			if (this.enterIn > 0) return;
			battle.entering = false;
			this.renderer.setBattle(this.scene);
			// Open on the wild animal: "A wild … appears!" is the line that goes with it.
			const at = this.scene!.screenPoint('opponent');
			battle.transition = { kind: transition?.kind ?? 'iris', closing: false, p: 0, ...at };
		} else if (transition) {
			transition.p += dt / IRIS_OPEN_SECONDS;
			if (transition.p >= 1) battle.transition = null;
		}
		this.guard.tick(dt);
		this.wait -= dt;
		while (this.wait <= 0 && this.beats.length > 0) {
			const beat = this.beats.shift()!;
			const line = beat.run();
			if (line !== undefined) battle.line = line;
			this.wait = beat.hold;
		}
		if (this.wait <= 0 && this.beats.length === 0 && battle.screen === 'busy') this.settle();
		this.showReady();
	}

	/** Keyboard input while the battle screen is up. */
	onKey(e: KeyboardEvent): void {
		if (!battle.active) return;
		// Leave browser shortcuts alone, and never act on auto-repeat: a key held
		// down when the battle began (a walking arrow) must not scroll the menu.
		if (isShortcut(e)) return;
		if (e.repeat) {
			e.preventDefault();
			return;
		}
		const key = keyName(e);
		// Whether a pick may go now: after a quiet moment on the choice on screen.
		// A key a kid mashes starts the moment again, on every screen (the mash
		// usually starts while the turn plays), whether it picks or not.
		const fresh = isMashKey(key) ? this.guard.press() : this.guard.ready;
		let handled: boolean;
		switch (battle.screen) {
			case 'busy':
			case 'waiting': // a match's, never a wild battle's
				handled = true; // swallow mashing while events play
				break;
			case 'actions':
				handled = this.menuKey(key, fresh);
				break;
			case 'party':
				handled = this.partyKey(key, fresh);
				break;
			case 'puzzle':
				handled = this.puzzleKey(key);
				break;
			case 'result':
				handled = key === 'Enter' || key === ' ';
				if (handled && fresh) {
					sfx.play('confirm');
					this.leave();
				}
				break;
		}
		if (handled) e.preventDefault();
		this.showReady();
	}

	/** Go! (and the result card's button) light up once a pick would count. */
	private showReady(): void {
		const ready = battle.active && this.guard.ready;
		if (battle.ready !== ready) battle.ready = ready;
	}

	// --- screens -------------------------------------------------------------

	private begin(state: BattleState): void {
		battle.reset();
		battle.active = true;
		battle.entering = true;
		this.enterIn = ENTER_SECONDS;
		// A bird that followed the glider down: the landing on screen comes first (and the
		// bird's swoop in), then the iris closes on the kid, down on the ground.
		this.landingFor = this.landing() ? LANDING_WAIT_SECONDS : 0;
		battle.transition = null;
		if (this.landingFor === 0) this.closeIris();
		battle.party = state.party.map((a) => ({ ...a }));
		battle.front = state.active;
		battle.opponent = { ...state.opponent };
		battle.hat = isHat(state.hat) ? state.hat : null;
		battle.leashQuality = state.leashQuality;
		battle.realm = state.realm;
		battle.bonus = state.bonus;
		// Known from the start, so the Switch row doesn't show greyed through the opening lines.
		battle.pickable = state.party.map((_, i) => canSwitchTo(state, i));
		// A battle picked up from a save mid-puzzle: the menu lights the attack and the level
		// of the puzzle coming back from the first frame, not the first attack on easy (#155).
		if (state.phase.kind === 'solving') this.lightPicked(state.phase);
		if (state.phase.kind === 'escaping') this.lightRun();
		this.latest = state;
		this.closing = null;
		this.beats = [];
		this.wait = 0;

		// In the sky, at sea (a fish hooked through the ice too) or on the tile's ground.
		const backdrop = battleBackdrop(
			state.realm,
			tileAtWorld(this.seed, this.pos.x, this.pos.y).biome
		);
		this.scene ??= new BattleScene();
		this.scene.begin(backdrop, this.front().speciesId, state.opponent.speciesId, state.hat);

		const wild = state.opponent;
		const mine = this.front();
		const appears = state.realm === 'air' ? 'battle.appearsAir' : 'battle.appears';
		this.beats.push({ run: () => line(appears, { animal: wild }), hold: 1.4 });
		// What it wears; the label beside it says how to win it (`battle.hat`).
		if (isHat(state.hat)) {
			const hat = state.hat;
			this.beats.push({ run: () => line(`battle.hat.${hat}`), hold: 1.8 });
		}
		// A battle picked up where the animal in front is already tired (a
		// restored one, waiting for the player to pick) shows it lying down.
		if (mine.hp > 0) {
			this.beats.push({ run: () => line('battle.go', { animal: mine }), hold: 1.0 });
		} else {
			this.scene.faint('player');
		}
	}

	/** Every beat has played: show the authority's latest state and take input. */
	private settle(): void {
		const state = this.latest;
		if (!state) return;
		battle.party = state.party.map((a) => ({ ...a }));
		battle.front = state.active;
		battle.opponent = { ...state.opponent };
		battle.pickable = state.party.map((_, i) => canSwitchTo(state, i));
		battle.hit = null;
		battle.escaping = state.phase.kind === 'escaping';
		// A choice or a puzzle is up: the player's turn, until the battle is over.
		battle.turn = state.phase.kind === 'ended' ? null : 'player';
		const front = this.front();
		switch (state.phase.kind) {
			case 'choose-action': {
				const rows = actionCount(getAnimal(front.speciesId).attacks.length, WILD_MOVES);
				battle.cursor = Math.min(battle.cursor, rows - 1);
				battle.puzzle = null;
				battle.judged = null;
				battle.input = '';
				battle.hinted = false;
				battle.line = line('battle.whatNow', { animal: front });
				this.guard.show();
				battle.screen = 'actions';
				break;
			}
			case 'choose-animal':
				// The animal in front is tired: the party list, with no way back.
				battle.puzzle = null;
				battle.judged = null;
				battle.input = '';
				battle.hinted = false;
				this.openParty(true);
				battle.line = line('battle.switch.whoIsNext', { animal: front });
				break;
			case 'solving': {
				// The menu beside the puzzle shows the attack it belongs to, at its
				// level, also when the puzzle came back with a saved battle.
				const { attackIndex } = state.phase;
				this.lightPicked(state.phase);
				battle.puzzle = state.phase.puzzle;
				battle.input = '';
				battle.judged = null;
				battle.hinted = false;
				battle.line = line('battle.tries', {
					animal: front,
					attack: { speciesId: front.speciesId, attackIndex }
				});
				battle.screen = 'puzzle';
				break;
			}
			case 'escaping':
				// The Run row stays lit beside the puzzle that decides whether the kid gets away.
				this.lightRun();
				battle.puzzle = state.phase.puzzle;
				battle.input = '';
				battle.judged = null;
				battle.hinted = false;
				battle.line = line('battle.run.tries', { animal: front });
				battle.screen = 'puzzle';
				break;
			case 'ended':
				if (state.phase.outcome === 'won') {
					// A little celebration for a win: a hop and a few stars, with the fanfare.
					this.scene?.winCheer('player');
					sfx.play('won');
				}
				battle.outcome = state.phase.outcome;
				battle.closing = this.closing;
				battle.line = null;
				this.guard.show();
				battle.screen = 'result';
				break;
		}
	}

	/**
	 * The menu as it stands while the puzzle of `phase` is up: its attack
	 * highlighted, at its level. A page that reloaded mid-puzzle forgot both.
	 */
	private lightPicked(phase: { attackIndex: number; level: AttackLevel }): void {
		const menu = { cursor: battle.cursor, levels: battle.levels };
		const picked = pickedMenu(
			menu,
			getAnimal(this.front().speciesId),
			phase.attackIndex,
			phase.level
		);
		battle.cursor = picked.cursor;
		if (picked.levels !== battle.levels) battle.levels = picked.levels;
	}

	/** The menu as it stands while the escape puzzle is up: the Run row highlighted. */
	private lightRun(): void {
		battle.cursor = rowOf('run', getAnimal(this.front().speciesId).attacks.length, WILD_MOVES);
	}

	private leave(): void {
		this.renderer.setBattle(null);
		// Off screen now: the figures' geometries are freed until the next battle.
		this.scene?.end();
		this.latest = null;
		this.beats = [];
		this.wait = 0;
		battle.reset();
	}

	private send(intent: BattleIntent): void {
		battle.screen = 'busy';
		this.authority.dispatch({ type: 'battle', intent });
	}

	// --- keys ----------------------------------------------------------------

	private menuKey(key: string, fresh: boolean): boolean {
		const spec = getAnimal(this.front().speciesId);
		const { menu, handled, choice } = menuKey(
			{ cursor: battle.cursor, levels: battle.levels },
			key,
			spec,
			WILD_MOVES
		);
		// The menu takes a pick only after a quiet moment, so never from a mash;
		// a pick it ignores changes nothing, not even a level, and makes no sound.
		if (choice && !fresh) return handled;
		const moved = menu.cursor !== battle.cursor;
		const leveled = menu.levels !== battle.levels;
		battle.cursor = menu.cursor;
		if (leveled) battle.levels = menu.levels;
		switch (choice?.kind) {
			case 'attack':
				sfx.play('confirm', { pitch: levelPitch(choice.level) });
				this.send({ type: 'attack', attackIndex: choice.attackIndex, level: choice.level });
				break;
			case 'leash':
				sfx.play('confirm');
				this.send({ type: 'throw-leash' });
				break;
			case 'switch':
				// With nobody to send in, the row stays put; its text says why.
				if (battle.pickable.some(Boolean)) {
					sfx.play('confirm');
					this.openParty(false);
				}
				break;
			case 'run':
				sfx.play('confirm');
				this.send({ type: 'flee' });
				break;
			default:
				if (moved) sfx.play('move');
				else if (leveled) {
					// The blip climbs with the level: easy, medium, hard.
					const row = attackRows(spec, menu.levels)[menu.cursor];
					if (row) sfx.play('move', { pitch: levelPitch(row.level) });
				}
		}
		return handled;
	}

	/**
	 * Show the party list: after a knock-out (`mustPick`, no way back) or from
	 * the Switch row. Either way a new choice, which waits a quiet moment.
	 */
	private openParty(mustPick: boolean): void {
		battle.mustPick = mustPick;
		battle.partyCursor = firstPickable(battle.pickable);
		battle.refused = 0;
		this.guard.show();
		battle.screen = 'party';
	}

	private partyKey(key: string, fresh: boolean): boolean {
		// The party is in bundles: each species' animals start a group left and right jump between.
		const groups = bundles(battle.party).map((b) => b.slots[0]!);
		const { cursor, handled, choice } = listKey(
			battle.partyCursor,
			key,
			battle.party.length,
			groups
		);
		if (cursor !== battle.partyCursor) {
			battle.refused = 0;
			sfx.play('move');
		}
		battle.partyCursor = cursor;
		// The list takes a pick only after a quiet moment, so never from a mash,
		// nor from a second Enter on the heels of the one on Switch.
		if (choice === 'pick' && !fresh) return handled;
		if (choice === 'pick') {
			// The engine would refuse a tired or current animal; say no here instead.
			// The row's shake says it; no sound scolds a pick.
			if (battle.pickable[cursor]) {
				sfx.play('confirm');
				this.send({ type: 'switch', partyIndex: cursor });
			} else battle.refused += 1;
		} else if (choice === 'back' && !battle.mustPick) {
			sfx.play('move');
			battle.cursor = rowOf('switch', getAnimal(this.front().speciesId).attacks.length, WILD_MOVES);
			battle.screen = 'actions';
		}
		return handled;
	}

	private puzzleKey(key: string): boolean {
		const typed = answerKey(
			battle.input,
			key,
			battle.puzzle ? answerForm(battle.puzzle.kind) : 'number'
		);
		battle.input = typed.input;
		if (bringsHint(typed, battle.puzzle, battle.hinted)) {
			battle.hinted = true;
			sfx.play('hint');
		}
		if (typed.submit) this.send({ type: 'answer', input: typed.input });
		return typed.handled;
	}

	// --- narration -----------------------------------------------------------

	/**
	 * Turn one battle event into beats. Names are resolved when the beat runs,
	 * against the view as it stands then, so a switch earlier in the same
	 * turn is reflected. `replacing` says the intent picked who replaces a
	 * tired animal, so a switch calls nobody back.
	 */
	private narrate(e: BattleEvent, replacing: boolean): Beat[] {
		const scene = this.scene!;
		switch (e.type) {
			case 'puzzle-shown':
			case 'escape-shown':
				return []; // `settle` shows the puzzle once the beats have played
			case 'answer-judged':
				// The right answer is never shown (UI_SPEC): the kid meets the puzzle again.
				return [
					{
						run: () => {
							battle.judged = { correct: e.correct };
							sfx.play(e.correct ? 'correct' : 'wrong');
							return line(e.correct ? 'puzzle.correct' : 'puzzle.notQuite');
						},
						hold: 1.0
					}
				];
			case 'hit': {
				const target: BattleSide = e.attacker === 'player' ? 'opponent' : 'player';
				const wild = e.attacker === 'opponent';
				// Who attacked is read when the beat runs: a switch earlier in the turn counts.
				let who: AnimalInstance;
				return [
					{
						run: () => {
							// The wild animal's reply is its turn: the cue moves to its status box.
							battle.turn = e.attacker;
							scene.lunge(e.attacker);
							who = this.animalOn(e.attacker);
							const attack = { speciesId: who.speciesId, attackIndex: e.attackIndex };
							return line(wild ? 'battle.wildUsed' : 'battle.used', { animal: who, attack });
						},
						hold: 0.35
					},
					{
						run: () => {
							scene.shake(target);
							sfx.play('hit');
							if (target === 'opponent') {
								battle.opponent = { ...battle.opponent!, hp: e.targetHp };
							} else {
								battle.party = battle.party.map((a, i) =>
									i === battle.front ? { ...a, hp: e.targetHp } : a
								);
							}
							battle.hit = { side: target, damage: e.damage, level: e.level, n: ++this.hits };
							const attack = { speciesId: who.speciesId, attackIndex: e.attackIndex };
							return line(wild ? 'battle.wildUsedDamage' : 'battle.usedDamage', {
								animal: who,
								attack,
								damage: e.damage,
								target: this.animalOn(target)
							});
						},
						hold: 1.2
					}
				];
			}
			case 'missed':
				if (e.attacker === 'player') {
					return [
						{
							run: () => {
								scene.lunge('player');
								scene.puff('opponent');
								return line('battle.youMissed', { animal: battle.opponent! });
							},
							hold: 1.3
						}
					];
				}
				{
					// A wild animal facing one its own size or bigger sometimes misses.
					const wild = battle.opponent!;
					const attack = { speciesId: wild.speciesId, attackIndex: e.attackIndex };
					return [
						{
							run: () => {
								battle.turn = 'opponent';
								scene.lunge('opponent');
								return line('battle.wildUsed', { animal: wild, attack });
							},
							hold: 0.35
						},
						{
							run: () => {
								scene.puff('player');
								return line('battle.wildMissed', { animal: wild, attack });
							},
							hold: 1.2
						}
					];
				}
			case 'fainted':
				return [
					{
						run: () => {
							scene.faint(e.side);
							sfx.play('faint');
							return line(e.side === 'opponent' ? 'battle.wildTired' : 'battle.tired', {
								animal: e.animal
							});
						},
						hold: 1.2
					}
				];
			case 'switched': {
				const enter: Beat = {
					run: () => {
						battle.front = e.partyIndex;
						battle.cursor = 0; // a new animal's menu starts at its first attack
						scene.setFigure('player', e.animal.speciesId);
						scene.appear('player');
						return line('battle.go', { animal: e.animal });
					},
					hold: 1.0
				};
				if (replacing) return [enter];
				const leave: Beat = {
					run: () => {
						scene.recall('player');
						return line('battle.switch.comeBack', { animal: this.front() });
					},
					hold: 0.9
				};
				return [leave, enter];
			}
			case 'leash-thrown':
				return [
					{
						run: () => {
							scene.throwLeash();
							sfx.play('throw');
							// Tick, tock while the loop wobbles on the animal.
							sfx.play('wobble', { delay: LEASH_FLIGHT_SECONDS });
							return line('battle.leash.throw');
						},
						hold: 1.8
					},
					{
						run: () => {
							scene.leashResult(e.success);
							if (e.success) battle.hat = null; // won: nothing left to catch it for
							sfx.play(e.success ? 'caught' : 'boing');
							return line(e.success ? 'battle.leash.caught' : 'battle.leash.brokeFree');
						},
						hold: 1.2
					}
				];
			case 'fled':
				return [{ run: () => line('battle.gotAway'), hold: 0.8 }];
			case 'escape-failed':
				// A wrong answer to the escape puzzle is a missed turn: the wild animal's reply follows.
				return [{ run: () => line('battle.run.blocked', { animal: battle.opponent! }), hold: 1.3 }];
			case 'ended':
				return []; // `settle` shows the result card
			case 'rejected':
				console.warn(`battle intent rejected: ${e.reason}`);
				return [];
		}
	}

	private front(): AnimalInstance {
		return battle.party[battle.front] ?? battle.party[0]!;
	}

	private animalOn(side: BattleSide): AnimalInstance {
		return side === 'player' ? this.front() : battle.opponent!;
	}
}
