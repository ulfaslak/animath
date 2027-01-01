import {
	WorldEdits,
	bundles,
	clearingTool,
	editedTileAt,
	flightTile,
	hasItem,
	isClearable,
	isWater,
	landingDistance,
	canPull,
	canRide,
	leadIndex,
	TOP,
	TUGS,
	step,
	tileAtWorld,
	type AnimalInstance,
	type Authority,
	type ClearableKind,
	type Direction,
	type Flight,
	type GameEvent,
	type GridPos,
	type PartyIntent,
	seekChests
} from '@mathgame/engine';
import { takeOffCues } from '../render/power-looks';
import type { CueName } from '../audio/cues';
import { sfx } from '../audio/sfx.svelte';
import type { Keyboard, TeamPick } from '../input/keyboard';
import { motion } from '../motion';
import { BOAT_SWING_SECONDS } from '../render/boat';
import { HOVER_AHEAD, HOVER_UP } from '../render/chaser';
import { FISH_BITE_DELAY } from '../render/fishing';
import { SWING_STRIKE } from '../render/clearing';
import type { Follower } from '../render/follower';
import type { AirPose, GameRenderer } from '../render/renderer';
import { airborne, legSeconds, legsOf, type Leg } from '../render/rides';
import { groundTop } from '../render/tiles';
import {
	DESCEND_SECONDS,
	GLIDE_SECONDS,
	RISE_SECONDS,
	SKI_SECONDS,
	SLIDE_SECONDS,
	STEP_SECONDS,
	walkSeconds,
	slidesBetween,
	worldOf
} from '../render/trainer';
import { doctor } from '../state/doctor.svelte';
import { game } from '../state/game.svelte';
import { hud } from '../state/hud.svelte';
import { plane } from '../state/plane.svelte';
import { team } from '../state/team.svelte';

/** Seconds of the little hop in place when a take-off is refused. */
const HOP_SECONDS = 0.3;
/** Seconds a tug in quicksand takes, held arrow or tapped: the next one waits for it. */
export const TUG_SECONDS = 0.3;
/** Seconds from a dig to what came up: a battle with it waits for it. */
const DIG_SECONDS = 0.75;
/** A unit step each way the trainer faces, in world x and z (grid y). */
const DELTA: Record<Direction, readonly [number, number]> = {
	up: [0, -1],
	down: [0, 1],
	left: [-1, 0],
	right: [1, 0]
};
/** How far the canopy has come out of its roll by the end of the wind-up (0 folded, 1 open): a jump is coming. */
const WIND_UP_OPEN = 0.45;

/** The most trees and rocks seen falling at once as others clear them; more just go. */
const MAX_FALLING = 12;

/** What clearing each thing sounds like: a woody chop, a rock's crack, the ice's glassy shatter. */
const CLEARING_SOUND: Readonly<Record<ClearableKind, CueName>> = {
	tree: 'chop',
	rock: 'crack',
	iceblock: 'shatter',
	cactus: 'pop',
	buried: 'dig'
};

type TileCleared = Extract<GameEvent, { type: 'tile-cleared' }>;

/**
 * A flight on screen, from `took-off` until the trainer touches down (a
 * little after the authority's `landed`, once the descent is drawn).
 */
interface FlightOnScreen {
	/** The flight as the authority has it: `took-off`'s, flown on by every `glided`. */
	flight: Flight;
	/** Rising over the take-off tile, gliding from tile to tile, or coming down. */
	phase: 'rise' | 'glide' | 'descend';
	/** Seconds into the rise or the descent. */
	t: number;
	/** The kid let go: glide on to the landing tile, and down. For good, whatever is pressed next. */
	letGo: boolean;
	/** Where the authority put them down (`landed`): glide on to it, then come down. */
	landed: GridPos | null;
	/** The tree or rock that landing cleared, chopped as they come down onto it. */
	cleared: TileCleared | null;
}

/**
 * Explore mode: turns held keys into `move` intents, one per tile, and
 * animates the player mesh between tiles as `player-moved` events arrive. On
 * the ice a move is a whole slide (`tiles`), slid over a tile at a time at
 * `SLIDE_SECONDS` each, feet together; the next move waits for its end, and
 * so does a battle that starts on the tile it ends on (`landing`).
 * Enter is sent as `interact` (after the keyboard's quiet moment); what came
 * of it is the authority's to say. When it cleared a tile (`tile-cleared`),
 * the world on screen takes the change and the chop plays: the trainer's
 * swing, the tree tipping, the rock cracking or the ice block shattering,
 * its sound as the tool lands.
 * The party column's picks become party
 * intents: a number key, or a click or tap on a card, `lead-species` for that
 * card's species (its first animal standing goes first); an animal on an
 * open card, `select-lead`; a card dropped at another place, `move-species`.
 * A tap on a card of several animals on a touch screen opens it (`team`),
 * and a step closes it.
 *
 * The lead walks behind the trainer (`render/follower.ts`): it steps onto
 * the tile each step leaves, is put beside the trainer whenever the trainer
 * is put somewhere without walking, and shows whoever leads the party the
 * screen shows (the doctor's card's while it is open, which heals on its
 * beat) where the trainer is: out on the water the first animal that swims,
 * swimming behind the boat, or with none standing, the lead on land riding in
 * the boat once the trainer is in it. Nothing it does goes to the authority.
 *
 * With the boat (`renderer.setBoat`), a step onto the water or back onto land
 * takes `BOAT_SWING_SECONDS` instead of a step's usual time, while the boat
 * swings under the trainer or back onto their back (the usual time with
 * reduced motion, when it snaps).
 *
 * With the glider, Space held (the touch controls' Fly) sends `take-off` once
 * the keyboard says the hold is long enough and the step under way is done;
 * the trainer crouches as it winds up. In the air the trainer rises, then
 * glides a tile per `glide`, sent each time the last tile is flown
 * (`GLIDE_SECONDS`, over the flight's `flightPace`: the skin powers'), for as
 * long as Space is held. Let go, it glides on to
 * where the engine says it comes down (`landingDistance`, where the landing
 * ring stands), sends `land` there, and comes down; the reach lands it by
 * itself. Nothing else is taken in the air: no step, no Talk, no pick, no
 * menu. A landing that clears a tree or a rock chops it as the trainer comes
 * down onto it. Up in the air the lead in the air, the first bird standing,
 * flies behind the trainer (with none, the lead shrinks away), and once they
 * are down the lead comes back beside them.
 *
 * A bird that notices the glider (`bird-follows`, #91) comes into view from
 * behind, a "!" over it and a squawk, and chases the trainer
 * (`render/chaser.ts`) until they are down; then it swoops in to hover in
 * front of them. Its battle in the air started as they landed, and waits
 * for that (`landing`) before its circle closes.
 */
/** How far round the player the treasure chests are looked for, in tiles: well past the chunks drawn. */
const AHEAD = 90;

export class ExploreController {
	private pos: GridPos = { x: 0, y: 0 };
	private from: GridPos = { x: 0, y: 0 };
	private progress = 1; // 0..1 along from → pos
	/** How long the step under way takes: longer onto the water or off it, while the boat swings. */
	private stepSeconds = STEP_SECONDS;
	/**
	 * The tiles of a slide on the ice still to slide over on screen, in order
	 * (`player-moved`'s `tiles`): the authority already stands at the end of
	 * it. Nothing else is taken until they are down to the last.
	 */
	private ahead: GridPos[] = [];
	/**
	 * On skis, the speed level of each tile in `ahead` (`player-moved`'s
	 * `speeds`): its pace (`SKI_SECONDS`), and whether the trainer glides over
	 * it; empty off skis.
	 */
	private speeds: number[] = [];
	/** The last move was a held ski step: letting go now coasts on (`coast`). */
	private coastable = false;
	/** How each tile in `ahead` is crossed on a slide, a jump or a throw (`rides.ts`), and the one under way. */
	private legs: (Leg | null)[] = [];
	private leg: Leg | null = null;
	/** In the dune buggy, having picked up speed, until they stand still. */
	private speeding = false;
	/** The speed level the motor was last heard at. */
	private revs = 0;
	private facing: Direction = 'down';
	private seed = 0;
	private playerId = '';
	/** The tiles cleared here, by anyone: `welcome`'s, then every `tile-cleared` and `others-cleared`. */
	private edits = WorldEdits.none;
	/** The flight on screen, while the trainer is up in the air (or coming down). */
	private flight: FlightOnScreen | null = null;
	/** How far through the hop of a take-off refused, 0 to 1; null when none. */
	private hop: number | null = null;
	/** The tug under way in quicksand, and how far free it leaves the kid; null when they pull at nothing. */
	private tug: { t: number; side: number } | null = null;
	/** How far the quicksand has let go, 0 to 1, on screen and as the authority has it. */
	private free = 0;
	private freeing = 0;
	/** Seconds until what the shovel dug up is out; 0 when nothing is being dug. */
	private digging = 0;
	/** A mirage was clear to see: coming apart now, it shimmers once. */
	private mirageWhole = false;
	/** The landing ring as last put up, so it is worked out again only when the flight moves on. */
	private ringKey = '';
	/**
	 * A battle in the air has started (a bird followed the glider down) and not
	 * ended: the one following stays the lead in the air, a bird, as its circle
	 * closes.
	 */
	private airBattle = false;
	/** The hat of the bird that followed the kid down (`BattleState.hat`), which it swoops in wearing. */
	private birdHat: string | undefined;

	constructor(
		private authority: Authority,
		private renderer: GameRenderer,
		private keyboard: Keyboard,
		private follower: Follower | null = null
	) {}

	handle(event: GameEvent): void {
		switch (event.type) {
			case 'welcome':
				// `welcome` carries the authority's facing (down in a new game, the
				// saved one in a restored game), so after any `welcome` both sides
				// agree about which way the player looks.
				this.playerId = event.playerId;
				this.seed = event.seed;
				this.edits = WorldEdits.decode(event.edits).withChests(new Set(event.chestsGone));
				this.pos = this.from = event.pos;
				this.progress = 1;
				this.facing = event.facing;
				this.grounded();
				this.renderer.setOutfit(event.outfit);
				this.renderer.setWorld(this.seed, this.edits);
				this.renderer.setBoat(hasItem(event, 'boat'));
				this.renderer.setGlider(hasItem(event, 'glider'));
				this.renderer.setSkis(hasItem(event, 'skis'));
				this.renderer.setBoard(hasItem(event, 'sandboard'));
				this.keyboard.setGlider(hasItem(event, 'glider'));
				this.renderer.setPlayer(event.pos, event.pos, 1, this.facing);
				this.follower?.place(this.seed, event.pos, this.facing, this.edits);
				break;
			case 'travelled':
				// Another world: drawn from its seed as the player left it, the player put
				// down where they stand there, without a tween, and the lead beside them.
				if (event.playerId !== this.playerId) break;
				team.close();
				this.seed = event.seed;
				this.edits = WorldEdits.decode(event.edits).withChests(new Set(event.chestsGone));
				this.pos = this.from = event.pos;
				this.progress = 1;
				this.facing = event.facing;
				this.grounded();
				this.renderer.setWorld(this.seed, this.edits);
				this.renderer.setPlayer(event.pos, event.pos, 1, this.facing);
				this.follower?.place(this.seed, event.pos, this.facing, this.edits);
				break;
			case 'line-cast':
				// The rod swung, the line out, the bobber in the hole: under it goes, or back it comes.
				if (event.playerId !== this.playerId) break;
				team.close();
				if (event.outcome === 'no-swimmer') break;
				this.renderer.fish(event.hole, event.outcome);
				sfx.play('cast');
				if (event.outcome === 'bite') sfx.play('splash', { delay: FISH_BITE_DELAY });
				break;
			case 'cactus-pricked':
				// A bounce where they stand; the lead's card shows what it lost.
				if (event.playerId !== this.playerId) break;
				this.hop = 0;
				sfx.play('prick');
				break;
			case 'sank':
				if (event.playerId !== this.playerId) break;
				this.free = this.freeing = 0;
				this.tug = null;
				sfx.play('gloop', { delay: this.progress < 1 ? this.stepSeconds : 0 });
				break;
			case 'sand-tugged':
				if (event.playerId !== this.playerId) break;
				this.facing = event.dir;
				this.follower?.face(event.dir);
				this.freeing = 1 - event.left / TUGS;
				this.tug = { t: 0, side: this.tug && this.tug.side > 0 ? -1 : 1 };
				sfx.play(event.left === 0 ? 'pop' : 'gloop');
				break;
			case 'dug-up':
				if (event.playerId !== this.playerId) break;
				this.digging = DIG_SECONDS;
				if (event.find.what === 'opals') sfx.play('coins', { delay: SWING_STRIKE + 0.2 });
				break;
			case 'tile-cleared':
				if (event.playerId !== this.playerId) break;
				// Landing on it from the glider: chopped as the trainer comes down onto it.
				if (this.flight?.landed) this.flight.cleared = event;
				else this.clearTile(event);
				break;
			case 'others-cleared': {
				// A friend's tree falls where they chop it; what was cleared before just is so.
				if (event.playerId !== this.playerId) break;
				const before = this.edits;
				this.edits = before.replaced(event.chunks, event.cleared);
				this.renderer.othersCleared(this.edits, event.chunks);
				this.follower?.setEdits(this.edits);
				if (event.live) {
					const fallen = this.edits.minus(before).tiles();
					if (fallen.length <= MAX_FALLING) for (const at of fallen) this.renderer.fall(at);
				}
				// The ring shows the tool only while something stands there to clear.
				this.ringKey = '';
				break;
			}
			case 'chests-changed': {
				if (event.playerId !== this.playerId) break;
				const before = this.edits;
				this.edits = before.withChests(new Set(event.gone));
				this.renderer.chestsChanged(this.edits, before.chestsDiffering(this.edits));
				this.follower?.setEdits(this.edits);
				break;
			}
			case 'skin-won':
			case 'wardrobe-changed':
				// A skin won, or put on or taken off in the wardrobe.
				this.renderer.setOutfit(event.outfit, true);
				break;
			case 'belongings-changed':
				// Bought at the doctor: it grows onto the trainer's back.
				this.renderer.setBoat(hasItem(event, 'boat'), true);
				this.renderer.setGlider(hasItem(event, 'glider'), true);
				this.renderer.setSkis(hasItem(event, 'skis'));
				this.renderer.setBoard(hasItem(event, 'sandboard'));
				this.keyboard.setGlider(hasItem(event, 'glider'));
				break;
			case 'took-off': {
				if (event.playerId !== this.playerId) break;
				team.close();
				const { from, dir, reach, traits } = event;
				this.flight = {
					flight: { from, dir, reach, flown: 0, traits },
					phase: 'rise',
					t: 0,
					letGo: false,
					landed: null,
					cleared: null
				};
				this.pos = this.from = from;
				this.progress = 1;
				this.facing = dir;
				this.hop = null;
				// Up into the air: a bird in the team flies behind the trainer (the lead in the
				// air); with none, the lead shrinks away (`update`).
				sfx.play('whoosh');
				for (const cue of takeOffCues(game)) sfx.play(cue);
				break;
			}
			case 'bird-follows':
				// A bird noticed the glider: it comes from behind, a "!" over it, and squawks.
				if (event.playerId !== this.playerId) break;
				this.renderer.chaser.notice(
					event.speciesId,
					this.renderer.trainerPoint(),
					this.flight?.flight.dir ?? this.facing
				);
				sfx.play('squawk');
				break;
			case 'battle-started':
				if (event.state.realm === 'air') this.airBattle = true;
				this.birdHat = event.state.hat;
				break;
			case 'battle-ended':
				// Its battle over, the bird that followed the glider down is gone.
				this.airBattle = false;
				this.birdHat = undefined;
				this.renderer.chaser.hide();
				break;
			case 'take-off-refused':
				// Nowhere to land that way: a little hop where they stand (the message line says why).
				if (event.playerId === this.playerId) this.hop = 0;
				break;
			case 'glided': {
				const f = this.flight;
				if (event.playerId !== this.playerId || !f) break;
				f.flight = { ...f.flight, flown: event.flown };
				this.from = this.pos;
				this.pos = event.pos;
				this.progress = 0;
				break;
			}
			case 'landed': {
				const f = this.flight;
				if (event.playerId !== this.playerId || !f) break;
				// Down, for good: glide on to the landing tile if the trainer is not over it yet.
				f.landed = event.pos;
				f.letGo = true;
				this.facing = event.dir;
				break;
			}
			case 'player-moved': {
				if (event.playerId !== this.playerId) break;
				// Walking on puts an open card away, and folds the column to the active animal.
				team.close();
				this.facing = event.dir;
				// A slide on the ice: every tile of it in a straight line, the last `pos`, slid
				// over one after another.
				const [dx, dy] = DELTA[event.dir];
				const tiles = event.tiles ?? 1;
				this.ahead = [];
				for (let k = 1; k < tiles; k++) {
					this.ahead.push({ x: event.pos.x - dx * (tiles - k), y: event.pos.y - dy * (tiles - k) });
				}
				this.ahead.push(event.pos);
				this.speeds = event.speeds ? [...event.speeds] : [];
				this.legs = legsOf(worldOf(this.seed, this.edits), this.pos, this.ahead, event);
				// A held step on skis: letting go of the arrow after it coasts on.
				this.coastable = event.speeds !== undefined && !event.coast;
				this.nextTile();
				break;
			}
			case 'player-blocked':
				if (event.playerId !== this.playerId) break;
				// Stopped dead: nothing to coast on.
				this.coastable = false;
				this.speeding = false;
				this.revs = 0;
				// Turned where they stand: in the boat, a rider turns with it.
				this.facing = event.dir;
				this.follower?.face(event.dir);
				break;
			case 'player-placed':
				// Gone to another player: put down beside them, not walked (it can be hundreds
				// of tiles), facing them, with a poof; the lead turns up beside the trainer.
				if (event.playerId !== this.playerId) break;
				team.close();
				this.pos = this.from = event.pos;
				this.progress = 1;
				this.facing = event.dir;
				this.grounded();
				this.renderer.setPlayer(event.pos, event.pos, 1, this.facing);
				this.renderer.poofAt(event.pos);
				this.follower?.place(this.seed, event.pos, this.facing, this.edits);
				break;
			case 'game-left':
				// Quit to the title, which gathers the team round the trainer itself.
				this.follower?.hide();
				this.grounded();
				break;
		}
	}

	/** Whether the trainer is up in the air (or coming down): the menu and the party column wait. */
	get flying(): boolean {
		return this.flight !== null;
	}

	/**
	 * The trainer stands still on a tile: no step, slide, run on skis, flight
	 * cast, tug or dig is under way, nor a coast to come. A card that takes the keys
	 * waits for it, so nothing moves on behind it.
	 */
	get resting(): boolean {
		return (
			this.progress >= 1 && this.ahead.length === 0 && !this.coastable && !this.tug && !this.landing
		);
	}

	/**
	 * Whether the world is still bringing the kid down from a flight: the
	 * glider on its way down, or a bird that followed it swooping in. A battle
	 * in the air waits for it before its circle closes, and one with what was
	 * dug up waits for the shovel.
	 */
	get landing(): boolean {
		return (
			this.flight !== null ||
			this.renderer.chaser.arriving ||
			this.sliding ||
			this.renderer.castPlaying ||
			this.digging > 0
		);
	}

	/**
	 * On to the next tile of the move under way (`ahead`): a step, or a tile of
	 * a slide. Into the boat or out of it, the boat takes its time to swing; on
	 * the ice the trainer glides at the slide's even pace.
	 */
	private nextTile(): void {
		const to = this.ahead.shift();
		if (!to) return;
		this.free = this.freeing = 0;
		const speed = this.speeds.shift();
		const leg = this.legs.shift() ?? null;
		this.from = this.pos;
		this.pos = to;
		this.progress = 0;
		this.startLeg(leg);
		if (speed !== undefined && game.items.includes('buggy')) {
			// The motor is heard as it picks up, higher at each speed.
			if (speed > this.revs) sfx.play('motor', { pitch: 1 + speed * 0.18 });
			this.revs = speed;
			// Until they stand still: uphill the buggy slows to a walk and is no less driven.
			if (speed > 0) this.speeding = true;
		}
		const pace = leg && legSeconds(leg);
		if (pace) {
			this.renderer.setSkiing(false, 0, null);
			this.stepSeconds = pace;
			if (leg.way !== 'throw') this.follower?.follow(this.from, this.pos);
			return;
		}
		const slide = slidesBetween(worldOf(this.seed, this.edits), this.from, this.pos);
		const wet = this.onWater(this.pos);
		// A step into the boat below top speed is a step into the boat, skis or not.
		if (speed !== undefined && !slide && (!wet || speed === TOP)) {
			// On skis: the speed's pace. Onto the water only at top speed, skimming it on skis; where
			// a skim ends on the water, the boat swings in under them on its last tile.
			const last = this.ahead.length === 0;
			const skim = wet ? (last && game.items.includes('boat') ? 'board' : 'over') : null;
			this.renderer.setSkiing(speed > 0 || skim !== null, speed / TOP, skim);
			this.stepSeconds = SKI_SECONDS[speed] ?? STEP_SECONDS;
		} else {
			this.renderer.setSkiing(false, 0, null);
			this.stepSeconds = slide
				? SLIDE_SECONDS
				: this.onWater(this.from) !== wet && !motion.reduced
					? BOAT_SWING_SECONDS
					: walkSeconds(
							worldOf(this.seed, this.edits),
							this.from,
							this.pos,
							this.follower?.mounted ?? false
						);
		}
		this.follower?.follow(this.from, this.pos);
	}

	/**
	 * The tile just begun is crossed as `leg` says (null: as any other). Each
	 * stretch is heard as it begins, and a geyser's water goes up with the kid.
	 */
	private startLeg(leg: Leg | null): void {
		this.leg = leg;
		this.renderer.setLeg(leg);
		this.follower?.setLeg(leg);
		if (!leg || leg.index > 0) return;
		if (leg.way === 'slide') sfx.play('slide');
		else if (leg.way === 'jump') sfx.play('whoosh');
		else if (leg.way === 'throw') {
			sfx.play('geyser');
			this.renderer.burst(leg.from);
		}
	}

	/** Over the last tile of a move: down with a puff of sand from a jump or a throw, the lead back beside them. */
	private endLeg(): void {
		const leg = this.leg;
		if (!leg || this.ahead.length > 0) return;
		this.startLeg(null);
		if (!airborne(leg)) return;
		sfx.play('land');
		this.renderer.poofAt(this.pos);
		if (leg.way === 'throw') this.follower?.place(this.seed, this.pos, this.facing, this.edits);
	}

	/** Whether a slide, a jump or a throw is still under way on screen: a battle at its end waits for it. */
	get sliding(): boolean {
		return (
			this.ahead.length > 0 ||
			(this.progress < 1 && this.leg !== null) ||
			(this.progress < 1 && slidesBetween(worldOf(this.seed, this.edits), this.from, this.pos))
		);
	}

	/** A tile cleared, on screen: the world takes the change, and the chop, the crack or the shatter plays. */
	private clearTile(event: TileCleared): void {
		this.edits = this.edits.with(event.pos).without(event.regrown);
		this.renderer.cleared(event.pos, event.tool, this.facing, this.edits, event.regrown);
		this.follower?.setEdits(this.edits);
		// As the tool lands.
		sfx.play(CLEARING_SOUND[event.was], { delay: event.was === 'buried' ? 0 : SWING_STRIKE });
	}

	/**
	 * Put down at once, without a flight (a new game, a trip, a poof, the
	 * tent): no glider open, no ring. None of them comes in the air, since the
	 * authority takes nothing else there; this only makes sure.
	 */
	private grounded(): void {
		this.flight = null;
		this.tug = null;
		this.free = this.freeing = 0;
		this.digging = 0;
		this.ahead = [];
		this.startLeg(null);
		this.legs = [];
		this.speeding = false;
		this.renderer.setDriving(false);
		this.hop = null;
		this.ringKey = '';
		this.renderer.setLandingSpot(null);
		this.renderer.chaser.hide();
	}

	update(dt: number): void {
		this.keyboard.tick(dt);
		if (this.hop !== null) {
			this.hop += dt / HOP_SECONDS;
			if (this.hop >= 1) this.hop = null;
		}
		this.digging = Math.max(0, this.digging - dt);
		if (this.flight) this.fly(this.flight, dt);
		else this.walk(dt);
		this.pull(dt);
		// On a mount's back: where it put the trainer's seat last frame, with this frame's hop.
		const seat = this.follower?.seat(this.progress);
		this.renderer.setDriving(this.driving());
		this.renderer.setPlayer(this.from, this.pos, this.progress, this.facing, this.airPose(), seat);
		// The chests a walk will bring near are looked for ahead, a little every frame, so a
		// chunk never waits for a whole search as it is built.
		const { x, y } = this.pos;
		const near = { x0: x - AHEAD, y0: y - AHEAD, x1: x + AHEAD, y1: y + AHEAD };
		seekChests(this.seed, near, 1);
		this.renderer.ensureChunksAround(this.pos);
		const trainer = this.renderer.trainerPoint();
		// A mirage clear to see, and then gone as the kid came near: a faint shimmer.
		const { clarity } = this.renderer.mirage;
		if (clarity > 0.9) this.mirageWhole = true;
		else if (clarity < 0.5 && this.mirageWhole) {
			this.mirageWhole = false;
			sfx.play('shimmer');
		}
		// A bird that noticed the glider: after it, or swooping in once the kid is down.
		this.renderer.chaser.update(dt, trainer, this.facing);
		if (this.follower) {
			// The party on screen: the doctor's card heals on its beat, after the authority has.
			const party = doctor.active ? doctor.party : game.party;
			// Up in the air, and as a battle in the air opens, the lead in the air follows: the
			// first bird standing, flying behind the trainer. With none, nobody follows a kid into
			// the air; the lead comes back once the trainer is down.
			if (this.flight || this.airBattle)
				this.follower.lead(party[leadIndex(party, 'air')]?.speciesId ?? null);
			// With the plane between lands, the lead gets on with the kid and off after them.
			// A geyser throws the kid alone: the lead is there when they land.
			else if (planeAboard() || this.leg?.way === 'throw') this.follower.lead(null);
			else this.leadFollower(this.follower, party);
			this.follower.fly(this.flight ? trainer : null, this.facing);
			this.follower.update(this.progress, dt);
			// The sled under the trainer while the lead pulls it.
			this.renderer.setSled(this.follower.pulling);
		}
	}

	/** In quicksand: lean into the tug, and stand a little higher in the sand after it. */
	private pull(dt: number): void {
		if (this.tug) {
			this.tug.t += dt;
			if (this.tug.t >= TUG_SECONDS) this.tug = null;
		}
		this.free += (this.freeing - this.free) * Math.min(1, dt * 12);
		const t = this.tug ? this.tug.t / TUG_SECONDS : 0;
		const lean = this.tug
			? Math.sin(t * Math.PI) * this.tug.side * (motion.reduced ? 0.06 : 0.2)
			: 0;
		this.renderer.setTug(this.free, lean);
	}

	/** On the ground: a pick, then a step, a take-off or a word, once the step under way is done. */
	private walk(dt: number): void {
		// A number key chooses who goes first, at once, even mid-step — and before
		// any step this frame sends: that step can start a battle, and the animal
		// chosen on the same frame must be the one that fights.
		for (let pick = this.keyboard.takeTeamPick(); pick; pick = this.keyboard.takeTeamPick()) {
			this.teamPick(pick);
		}
		if (this.progress < 1) {
			const progress = this.progress + dt / this.stepSeconds;
			this.progress = Math.min(1, progress);
			// Over a tile of a slide: the next one starts on this frame, with the time left
			// over, so a slide never stalls a frame a tile.
			if (progress >= 1 && this.ahead.length > 0) {
				const over = (progress - 1) * this.stepSeconds;
				this.nextTile();
				this.progress = Math.min(1, over / this.stepSeconds);
			}
			if (this.progress >= 1) this.endLeg();
			return;
		}
		// A slide's next tile, if one waits (the last frame ended exactly on a tile).
		if (this.ahead.length > 0) {
			this.nextTile();
			return;
		}
		// A tug in quicksand is pulled to its end before the next, or the step that gets away.
		if (this.tug) return;
		// Space held long enough, the glider owned: up, the way the trainer faces.
		if (this.keyboard.takeTakeOff()) this.authority.dispatch({ type: 'take-off' });
		if (this.flight) return;
		const dir = this.keyboard.takeTap() ?? this.keyboard.heldDirection();
		if (dir) this.authority.dispatch({ type: 'move', dir });
		else if (this.coastable) {
			// The arrow let go at speed on skis: the authority coasts the kid on, or says nothing.
			this.coastable = false;
			this.authority.dispatch({ type: 'coast' });
		} else if (this.speeds.length === 0) {
			this.renderer.setSkiing(false, 0, null);
			this.speeding = false;
			this.revs = 0;
		}
		if (this.keyboard.takeInteract()) {
			// Which key asked: a tap of Space with nothing in front says how to fly.
			hud.talked(this.keyboard.talkKey);
			this.authority.dispatch({ type: 'interact' });
		}
	}

	/**
	 * In the air: rise, glide a tile at a time for as long as Space is held,
	 * and once it is let go (however: Space up, the finger off Fly, a blur, a
	 * shortcut) on to the landing tile and down. Nothing else is taken: a
	 * press made now is dropped.
	 */
	private fly(f: FlightOnScreen, dt: number): void {
		if (!f.letGo && !this.keyboard.flyHeld()) f.letGo = true;
		this.keyboard.takeInteract();
		this.keyboard.takeTakeOff();
		while (this.keyboard.takeTeamPick());
		if (f.phase === 'rise') {
			f.t += dt;
			if (f.t < RISE_SECONDS) {
				this.showLanding(f);
				return;
			}
			f.phase = 'glide';
			f.t = 0;
		}
		if (f.phase === 'glide') {
			// Over the tile: the next one starts on this frame with what is left of it, so a fast
			// glide keeps its pace however few frames a second, several tiles a frame if need be.
			let on = this.progress + (dt / GLIDE_SECONDS) * f.flight.traits.flightPace;
			while (on >= 1) {
				this.progress = 1;
				this.overTile(f);
				if (f.phase !== 'glide' || this.progress >= 1) break;
				on -= 1;
			}
			if (f.phase === 'glide' && this.progress < 1) this.progress = on;
		} else {
			f.t += dt;
			if (f.t >= DESCEND_SECONDS) this.touchDown(f);
		}
		if (this.flight === f) this.showLanding(f);
	}

	/** Over a tile, in the air: glide on, go down to the landing tile, or come down here. */
	private overTile(f: FlightOnScreen): void {
		if (!f.landed) {
			if (f.letGo) {
				// Let go: on to where it comes down, then `land` there.
				const target = landingDistance(this.seed, this.edits, f.flight, { items: game.items });
				this.authority.dispatch({ type: f.flight.flown < target ? 'glide' : 'land' });
			} else {
				this.authority.dispatch({ type: 'glide' });
			}
			// A glide is under way now, or the answer was the landing, right here.
			if (this.progress < 1 || !f.landed) return;
		}
		const at = f.landed;
		if (this.pos.x === at.x && this.pos.y === at.y) {
			this.descend(f);
			return;
		}
		// The authority put the kid down further on (a `land` sent early): glide there.
		this.from = this.pos;
		this.pos = step(this.pos, f.flight.dir);
		this.progress = 0;
	}

	/** Come down onto the landing tile: a tree or a rock there is chopped as the trainer does. */
	private descend(f: FlightOnScreen): void {
		f.phase = 'descend';
		f.t = 0;
		this.renderer.setLandingSpot(null);
		const cleared = f.cleared;
		f.cleared = null;
		if (cleared) this.clearTile(cleared);
	}

	/**
	 * Down on the ground: the glider folded, the lead back beside the trainer,
	 * taps pressed in the air dropped; a bird that followed them down swoops in
	 * to hover in front of them.
	 */
	private touchDown(f: FlightOnScreen): void {
		if (f.cleared) this.clearTile(f.cleared);
		this.flight = null;
		this.ringKey = '';
		this.keyboard.dropTaps();
		sfx.play('land');
		this.follower?.place(this.seed, this.pos, this.facing, this.edits);
		if (this.renderer.chaser.species !== null)
			this.renderer.chaser.comeDown(this.hoverSpot(), this.facing, this.birdHat);
	}

	/**
	 * Where a bird that followed the glider down hovers: in front of the
	 * trainer, over the ground there, higher over a tree, a rock or a tent so
	 * it is never inside one.
	 */
	private hoverSpot(): { x: number; y: number; z: number } {
		const [dx, dz] = DELTA[this.facing];
		const x = this.pos.x + dx * HOVER_AHEAD;
		const z = this.pos.y + dz * HOVER_AHEAD;
		const under = { x: Math.round(x), y: Math.round(z) };
		const tile = tileAtWorld(this.seed, under.x, under.y);
		const { kind } = editedTileAt(this.seed, this.edits, under.x, under.y);
		const tall = (isClearable(kind) && kind !== 'buried') || kind === 'tent' ? 0.9 : 0;
		return { x, y: groundTop(tile) + HOVER_UP + tall, z };
	}

	/**
	 * The landing ring where the kid would come down if they let go now (the
	 * engine's `landingDistance`; the landing tile once it is known), with the
	 * tool that clears a tree or a rock there. Worked out again only when the
	 * flight moves on.
	 */
	private showLanding(f: FlightOnScreen): void {
		if (f.phase === 'descend') return;
		const key = `${f.flight.flown}:${f.letGo}:${f.landed?.x},${f.landed?.y}`;
		if (key === this.ringKey) return;
		this.ringKey = key;
		const at =
			f.landed ??
			flightTile(
				f.flight.from,
				f.flight.dir,
				landingDistance(this.seed, this.edits, f.flight, { items: game.items })
			);
		const { kind } = editedTileAt(this.seed, this.edits, at.x, at.y);
		const tool = kind === 'tree' || kind === 'rock' ? clearingTool(this.seed, kind) : null;
		this.renderer.setLandingSpot(at, tool);
	}

	/** The trainer's pose with the glider this frame: the wind-up, the rise, the glide, the descent. */
	private airPose(): AirPose {
		const f = this.flight;
		const hop = this.hop ?? 0;
		if (!f) {
			// Winding up: knees bending, and the canopy already coming out of its roll.
			const crouch = this.keyboard.windUp();
			return { lift: 0, open: crouch * WIND_UP_OPEN, crouch, hop };
		}
		switch (f.phase) {
			case 'rise': {
				const p = Math.min(1, f.t / RISE_SECONDS);
				return { lift: p, open: WIND_UP_OPEN + (1 - WIND_UP_OPEN) * p, crouch: 1 - p, hop: 0 };
			}
			case 'glide':
				return { lift: 1, open: 1, crouch: 0, hop: 0 };
			case 'descend': {
				const p = Math.min(1, f.t / DESCEND_SECONDS);
				return { lift: 1 - p, open: 1 - p, crouch: 0, hop: 0 };
			}
		}
	}

	/**
	 * Who follows where the trainer is: on land the lead, carrying the trainer
	 * on its back with the harness when it is big enough (`canRide`); out on
	 * the water the first animal standing that swims, or with none, the lead
	 * on land, riding in the boat once the trainer has stepped into it.
	 */
	private leadFollower(follower: Follower, party: readonly AnimalInstance[]): void {
		const onLand = party[leadIndex(party, 'land')]?.speciesId ?? null;
		if (!this.onWater(this.pos)) {
			// On a mount's back with the harness; on the dog sled, pulled, with the sled (a look only).
			const ride =
				onLand === null
					? 'follows'
					: canRide(game, onLand) && !this.driving()
						? 'mount'
						: canPull(game, onLand) && follower.roomToPull(this.pos, this.facing, onLand)
							? 'pull'
							: 'follows';
			follower.lead(onLand, ride);
			return;
		}
		const swimmer = party[leadIndex(party, 'water')];
		if (swimmer) {
			follower.lead(swimmer.speciesId);
			return;
		}
		const boarding = this.progress < 1 && !this.onWater(this.from);
		follower.lead(onLand, boarding ? 'follows' : 'boat');
	}

	/**
	 * Whether the kid is in the dune buggy: always, once it is theirs, but for
	 * one who rides their lead with the saddle too, who gets into it only as
	 * they pick up speed.
	 */
	private driving(): boolean {
		if (!game.items.includes('buggy') || planeAboard()) return false;
		const lead = game.party[leadIndex(game.party, 'land')]?.speciesId;
		return this.speeding || lead === undefined || !canRide(game, lead);
	}

	/** Water, shallow or deep, at a tile: where the trainer is in the boat. */
	private onWater(pos: GridPos): boolean {
		return isWater(editedTileAt(this.seed, this.edits, pos.x, pos.y).kind);
	}

	/** What the party column asked for, as the authority's party intent, an open card or the column unfolded. */
	private teamPick(pick: TeamPick): void {
		switch (pick.kind) {
			case 'all':
				// With one animal there is nothing behind it to show.
				if (game.party.length > 1) team.toggleAll();
				break;
			case 'place': {
				// The card in that place, as the column shows it (the party is in bundles).
				const bundle = bundles(game.party)[pick.index];
				if (bundle) this.party({ type: 'lead-species', speciesId: bundle.speciesId });
				break;
			}
			case 'bundle':
				this.party({ type: 'lead-species', speciesId: pick.speciesId });
				break;
			case 'animal':
				// Chosen from an open card: the card has done its job; the column stays unfolded.
				team.closeCard();
				this.party({ type: 'select-lead', animalId: pick.animalId });
				break;
			case 'open':
				team.toggle(pick.speciesId);
				break;
			case 'move':
				this.party({ type: 'move-species', speciesId: pick.speciesId, to: pick.to });
				break;
		}
	}

	private party(intent: PartyIntent): void {
		this.authority.dispatch({ type: 'party', intent });
	}
}

/** The kid is on the plane between lands, or getting on or off it: nobody follows them meanwhile. */
function planeAboard(): boolean {
	const phase = plane.show?.phase;
	return phase !== undefined && phase !== 'landing' && phase !== 'departing';
}
