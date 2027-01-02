import {
	BEARINGS,
	FIRST_LAND,
	bearingVector,
	isWireCoord,
	readOutfit,
	leadIndex,
	type AnimalInstance,
	type Authority,
	type Busy,
	type ClientMessage,
	type GameEvent,
	type PeerMessage,
	type ServerMessage,
	type WhereMessage,
	type LandId,
	WorldEdits,
	chunkOf,
	type ChestMessage,
	type ChestRef,
	type ChunkRef,
	type PlaceEdits,
	type GridPos
} from '@mathgame/engine';
import { clearBoxes } from '../keep-clear';
import { thoughtSum } from '../kinds';
import { SHORT_SCREEN } from '../short-screen';
import type { GameRenderer } from '../render/renderer';
import { safeArea } from '../safe-area';
import type { KeyValueStore } from '../save/storage';
import { account } from '../state/account.svelte';
import { battle } from '../state/battle.svelte';
import { chest } from '../state/chest.svelte';
import { doctor } from '../state/doctor.svelte';
import { mapShown } from '../map/chests';
import { game } from '../state/game.svelte';
import { hud } from '../state/hud.svelte';
import { pause } from '../state/pause.svelte';
import { plane } from '../state/plane.svelte';
import { prize } from '../state/prize.svelte';
import { title } from '../state/title.svelte';
import { travel } from '../state/travel.svelte';
import { presence, type Bar, type Label, type Pop } from '../state/presence.svelte';
import { PresenceConnection, type PresenceStatus } from './connection';
import {
	ARROW_CLEARANCE,
	ARROW_NEAREST,
	MAX_NAMES,
	SHORT_NAMES,
	edgeTrack,
	gatherWays,
	spotOnTrack,
	type Heading,
	type Spot
} from './edges';
import { guestId } from './identity';
import { ArrivalNotes } from './notes';
import { BattleReport } from './report';
import { ChestClaims } from './chests';
import { TerrainSync } from './terrain';

/**
 * Playing together, on the page ([[UI_SPEC]] § Explore mode, "Playing
 * together"; [[PRODUCT]] §4): the glue between the game, the presence
 * socket (`connection.ts`) and what the page shows of the others.
 *
 * - **When.** Present while a game is under way (`welcome` until
 *   `game-left`): never behind the title, never in a throwaway game (`?new`
 *   and friends: [[CHEATSHEET]]), never on a page that is behind the save,
 *   and only with a name to show.
 * - **Where.** Every frame it works out where the player is and what they
 *   are doing (`busy`: a battle, the doctor, the menu or an account card, a
 *   friendly match, gliding, the plane between lands, else exploring) and
 *   hands it to the socket, which sends it when it changed.
 * - **Who.** The server's `peer` and `gone` put the players near on screen
 *   and take them off (`render/others.ts`); its roster is the pause menu's
 *   list and the arrows at the edge of the screen; the notes at the top say
 *   who came and who went home (`notes.ts`).
 * - **Go to.** The menu's "Go to Ada" asks the server where Ada is exactly
 *   (`find`), learns what was cleared round her, then asks the authority to
 *   put the player beside her (`go-to`), which is where the player's
 *   position is decided.
 * - **The landscape.** What the kid cleared goes to the server, and what the
 *   others cleared comes from it (`terrain.ts`).
 * - **Out of date.** A server that speaks a newer protocol gets the page
 *   reloaded, once, at a calm moment: exploring, no card or menu open. The
 *   game is saved in the browser first.
 *
 * Nothing here is waited on: without the socket the game plays on, and the
 * list says the others are being looked for.
 */

/** Seconds to wait for the server's answer about where a player is. */
export const FIND_SECONDS = 4;
/**
 * Seconds the players on screen, and the list and arrows, stay after the
 * socket drops, in case it is back at once (a restart); then they go, since
 * where they are is no longer known.
 */
export const HOLD_SECONDS = 5;
/** Seconds after a socket comes back for the server to say again who is near; the rest fade out. */
export const CONFIRM_SECONDS = 3;
/** Seconds a go-to waits to hear what was cleared round the friend; then it goes all the same. */
export const LOOK_SECONDS = 1.5;
/** How far towards a player known only roughly to aim: well off screen, the way they are. */
const ROUGH_AIM = 40;
/** The session key that remembers which version a page reloaded for, so it never reloads in a loop. */
export const REFRESHED_KEY = 'animath.refreshedFor';

/**
 * The friendly matches (`match/controller.ts`), as presence talks to them:
 * the server's messages about matches (and `hi` and `bye`, which say whether
 * a match survived a drop), the socket's status, the players near and where
 * they stand, and whether the match screen is up (the page is busy with a
 * match, and nothing of presence shows over it).
 */
export interface MatchHooks {
	receive(message: ServerMessage): void;
	status(status: PresenceStatus): void;
	peer(message: PeerMessage): void;
	gone(pid: string): void;
	/** The others see this player in a match. */
	readonly busy: boolean;
	/** A match's screen or card is up: presence's notes and names keep off it. */
	readonly onScreen: boolean;
}

/** The server's messages about friendly matches, which go to `MatchHooks`. */
const MATCH_KINDS: ReadonlySet<ServerMessage['t']> = new Set([
	'hi',
	'bye',
	'invite',
	'asking',
	'uninvite',
	'match',
	'rejected',
	'nudge',
	'rematch-wish'
]);

/** What the controller needs of the renderer: the others and their battles, and where things are on the canvas. */
export type PresenceRenderer = Pick<
	GameRenderer,
	'others' | 'fights' | 'toScreen' | 'groundToScreen' | 'showingWorld' | 'screenSize'
>;

export interface PresenceOptions {
	authority: Authority;
	renderer: PresenceRenderer;
	/** localStorage: where the guest id is kept. */
	store: KeyValueStore | null;
	/** sessionStorage: which version this page last reloaded for. */
	session: KeyValueStore | null;
	/** A throwaway game (`?new` and friends): never seen by anyone. */
	throwaway: boolean;
	/** What the game under way cleared itself, in every world: the server is told, and shares it. */
	ownClearings?: () => readonly PlaceEdits[];
	/** The treasure chests opened that the server has not heard of. */
	owedChests?: () => readonly ChestRef[];
	/** The page is behind the save and takes no play: it is not present either. */
	behind: () => boolean;
	/** Save now, before a reload. */
	flush: () => void;
	reload: () => void;
	/** Seconds, for timers that count real time (the notes, waiting for an answer). */
	clock?: () => number;
	/** The friendly matches, which ride on the same socket. */
	match?: MatchHooks;
	/** A socket of the test's own. */
	connection?: (
		onMessage: (m: ServerMessage) => void,
		onStatus: (s: PresenceStatus) => void
	) => PresenceConnection;
}

export class PresenceController {
	private readonly connection: PresenceConnection;
	private readonly notes = new ArrivalNotes();
	/** The player's own battle with a wild animal, as the others near them see it (`report.ts`). */
	private readonly report = new BattleReport();
	private readonly clock: () => number;
	private readonly terrain: TerrainSync;
	private readonly chests: ChestClaims;
	/** A go-to that knows where the friend is, and waits to know what was cleared there. */
	private going: { near: GridPos; name: string; since: number } | null = null;
	private underWay = false;
	/** The player's name and world, as the game says them: `welcome`, then `name-chosen` and `travelled`. */
	private who: { name: string | null; world: number | null; land: LandId } = {
		name: null,
		world: null,
		land: FIRST_LAND
	};
	/** A go-to waiting for the server to say where they are. */
	private finding: { pid: string; name: string; since: number } | null = null;
	/** A go-to the authority is placing: whom it is to, for the line after it. */
	private placing: string | null = null;
	/**
	 * The authority has been told another player is in this game's world
	 * (`met-player`, a badge's first): once a game, from its `welcome` on.
	 */
	private met = false;
	/** Since when the socket has not been on (seconds), or null while it is. */
	private offSince: number | null = null;
	/** The players on screen the server has yet to confirm, after the socket came back, and until when. */
	private unconfirmed = new Set<string>();
	private confirmBy: number | null = null;
	/** The server's newer version, when the page is out of date. */
	private newerVersion: number | null = null;

	constructor(private readonly options: PresenceOptions) {
		this.clock = options.clock ?? (() => performance.now() / 1000);
		this.terrain = new TerrainSync({
			send: (m) => this.connection.send(m),
			apply: (place, { cleared, opened }, live) => {
				if (cleared)
					options.authority.dispatch({ type: 'share-clearings', ...place, cleared, live });
				if (opened) options.authority.dispatch({ type: 'share-chests', ...place, opened });
			},
			now: () => this.clock() * 1000
		});
		this.chests = new ChestClaims({
			online: () => this.connection.status === 'on',
			coming: () => this.connection.status === 'connecting' || this.connection.status === 'waiting',
			send: (m) => this.connection.send(m),
			tell: (word) => options.authority.dispatch(word),
			owed: () => options.owedChests?.() ?? [],
			now: this.clock
		});
		const make =
			options.connection ?? ((onMessage, onStatus) => new PresenceConnection(onMessage, onStatus));
		this.connection = make(
			(m) => this.receive(m),
			(s) => this.statusChanged(s)
		);
	}

	handle(event: GameEvent): void {
		this.report.handle(event);
		switch (event.type) {
			case 'welcome':
				// A game under way: nobody from before is on screen.
				this.underWay = true;
				this.chests.clear();
				this.met = false;
				this.who = { name: event.name, world: event.world, land: event.land };
				this.terrain.begin(
					{ land: event.land, world: event.world },
					this.options.ownClearings?.() ?? []
				);
				this.arrive();
				this.connect();
				break;
			case 'name-chosen':
				// A game saved before names has one now: the others can see the player.
				if (event.playerId !== game.playerId) break;
				this.who = { ...this.who, name: event.name };
				this.connect();
				break;
			case 'travelled':
				// Another world: the next `where` names it, and the server moves the socket there.
				if (event.playerId !== game.playerId) break;
				this.who = { ...this.who, world: event.world, land: event.land };
				this.terrain.moveTo({ land: event.land, world: event.world });
				this.arrive();
				break;
			case 'tile-cleared':
				if (event.playerId === game.playerId) this.terrain.cleared(event.pos, event.regrown);
				break;
			case 'chest-claim':
				this.chests.claim(event.chest);
				break;
			case 'game-left':
				this.underWay = false;
				this.chests.clear();
				this.finding = null;
				this.going = null;
				this.connection.stop();
				this.options.renderer.others.clear();
				this.options.renderer.fights.clear();
				presence.reset();
				break;
			case 'player-placed':
				if (event.playerId !== game.playerId) break;
				// The player is the one who went in a poof; the friend they came to was there already.
				this.options.renderer.others.hush();
				if (this.placing !== null) hud.presence('nextTo', this.placing);
				this.placing = null;
				break;
			case 'go-to-refused':
				if (this.placing !== null) hud.presence('noRoom', this.placing);
				this.placing = null;
				break;
		}
	}

	/**
	 * The player is somewhere new (a game begun, another world): nobody from
	 * the last place is on screen or on the list, and whoever is here was here
	 * first, so they fade in without a poof.
	 */
	private arrive(): void {
		this.notes.newWorld();
		this.finding = null;
		this.going = null;
		presence.roster = [];
		this.options.renderer.others.clear();
		this.options.renderer.fights.clear();
		this.options.renderer.others.hush();
	}

	/** Once a frame while the page runs. */
	update(): void {
		if (!this.options.behind()) this.chests.update();
		if (!this.underWay) return;
		const now = this.clock();
		if (this.options.behind()) {
			// Behind the save: this page takes no play until it reloads, and is nobody's friend meanwhile.
			if (this.connection.status !== 'off') this.connection.stop();
			return;
		}
		const where = this.whereNow();
		if (where) this.connection.where(where);
		// The player's own battle, to the others near them: after where they are, which says they are in it.
		const report = this.report.take(where?.busy ?? null, this.connection.status === 'on');
		if (report) this.connection.send(report);
		if (where && this.connection.status === 'on') {
			// After where they are, too: the server answers for the land and world that named.
			this.terrain.update(this.going ? [this.going.near, game.pos] : [game.pos], () =>
				pause.screen === 'map' && pause.open ? this.mapChunks() : []
			);
		}
		if (
			this.going &&
			(this.terrain.knows(this.going.near) || now - this.going.since > LOOK_SECONDS)
		)
			this.go(this.going);
		if (this.connection.status === 'outdated' && this.calm()) this.reloadOnce();
		if (this.finding && now - this.finding.since > FIND_SECONDS) {
			hud.presence('cantFind', this.finding.name);
			this.finding = null;
		}
		if (this.confirmBy !== null && now >= this.confirmBy) {
			for (const pid of this.unconfirmed) this.options.renderer.others.gone(pid);
			this.unconfirmed.clear();
			this.confirmBy = null;
		}
		if (this.offSince !== null && now - this.offSince > HOLD_SECONDS) {
			// Gone a while: where the others are is no longer known, on screen or off it.
			for (const pid of this.options.renderer.others.pids()) this.options.renderer.others.gone(pid);
			if (presence.roster.length) presence.roster = [];
		}
		const note = this.notes.tick(now, this.exploreOnScreen());
		if (note !== presence.note) presence.note = note;
	}

	/**
	 * After the world is drawn: the names over the players on screen, and
	 * arrows at the edge for the nearest off it.
	 */
	overlay(): void {
		const renderer = this.options.renderer;
		if (!this.underWay || !renderer.showingWorld) {
			if (presence.labels.length) presence.labels = [];
			if (presence.arrows.length) presence.arrows = [];
			if (presence.bars.length) presence.bars = [];
			if (presence.pops.length) presence.pops = [];
			return;
		}
		if (presence.compass.length === 0) presence.compass = compassOf(renderer);
		const marks = renderer.fights.marks();
		const labels: Label[] = [];
		for (const head of renderer.others.heads()) {
			const p = renderer.toScreen(head.at);
			if (!p.visible || head.opacity <= 0) continue;
			const thought = marks.thoughts.get(head.pid);
			labels.push({
				pid: head.pid,
				name: head.name,
				busy: head.busy,
				x: Math.round(p.x),
				y: Math.round(p.y),
				opacity: Math.round(head.opacity * 20) / 20,
				// The puzzle they are thinking about, written out here by the engine's own formatter (a
				// puzzle with a picture or in words as its kind's sign: `thoughtSum`); the
				// bubble leans away from their battle, off its animals' names.
				thought: thought
					? {
							sum: thought.puzzle ? thoughtSum(thought.puzzle) : null,
							mood: thought.mood,
							beat: thought.beat,
							lean: p.x >= renderer.toScreen(thought.scene).x ? 1 : -1
						}
					: null
			});
		}
		const bars: Bar[] = [];
		for (const bar of marks.bars) {
			const p = renderer.toScreen(bar.at);
			if (!p.visible) continue;
			// Where it stands still: the labels are laid out from there (`Others.svelte`).
			const rest = renderer.toScreen(bar.rest);
			bars.push({
				key: bar.key,
				species: bar.animal.species,
				hp: bar.animal.hp,
				maxHp: bar.maxHp,
				x: Math.round(p.x),
				y: Math.round(p.y),
				rx: Math.round(rest.x),
				ry: Math.round(rest.y),
				opacity: Math.round(bar.opacity * 20) / 20
			});
		}
		const pops: Pop[] = [];
		for (const pop of marks.pops) {
			const p = renderer.toScreen(pop.at);
			if (!p.visible) continue;
			pops.push({
				id: pop.id,
				key: pop.key,
				damage: pop.damage,
				level: pop.level,
				x: Math.round(p.x),
				y: Math.round(p.y)
			});
		}
		if (!sameList(bars, presence.bars)) presence.bars = bars;
		if (!sameList(pops, presence.pops)) presence.pops = pops;
		if (!sameList(labels, presence.labels)) presence.labels = labels;
		this.arrows(new Set(labels.map((l) => l.pid)));
	}

	/**
	 * The arrows at the edge of the screen for everyone in the world who is
	 * not on it, nearest first, gathered into ways (`gatherWays`): each on the
	 * track round the HUD's pieces (`edgeTrack`), so none is ever under one.
	 * The pieces are measured only while someone is out of sight.
	 */
	private arrows(onScreen: ReadonlySet<string>): void {
		const renderer = this.options.renderer;
		const away = presence.roster.filter((entry) => !onScreen.has(entry.pid));
		if (away.length === 0) {
			if (presence.arrows.length) presence.arrows = [];
			return;
		}
		const pieces = clearBoxes();
		const { w, h } = renderer.screenSize();
		const track = edgeTrack(w, h, safeArea(), pieces, ARROW_CLEARANCE);
		const me = renderer.groundToScreen(game.pos.x, game.pos.y);
		const headings: Heading[] = [];
		for (const entry of away) {
			// Where they are exactly, when they are drawn (near, but off this screen); else roughly.
			const tile = renderer.others.tileOf(entry.pid);
			const v = bearingVector(entry.bearing);
			const aim = tile ?? { x: game.pos.x + v.x * ROUGH_AIM, y: game.pos.y + v.y * ROUGH_AIM };
			const spot = spotOnTrack(me, renderer.groundToScreen(aim.x, aim.y), track, ARROW_NEAREST);
			if (spot) headings.push({ pid: entry.pid, name: entry.name, spot });
		}
		// Two rows of names at most on a phone held sideways: four would take a third of its height.
		const arrows = gatherWays(headings, h <= SHORT_SCREEN ? SHORT_NAMES : MAX_NAMES);
		if (!sameList(pieces, presence.pieces)) presence.pieces = pieces;
		if (!sameList(arrows, presence.arrows)) presence.arrows = arrows;
	}

	/** The pause menu's "Go to <name>": ask the server where they are, then go. */
	goTo(pid: string): void {
		const name = presence.roster.find((e) => e.pid === pid)?.name ?? '';
		if (!this.connection.find(pid)) {
			hud.presence('cantFind', name);
			return;
		}
		this.finding = { pid, name, since: this.clock() };
	}

	/** A message about a friendly match, sent now (where the page is first). False with no socket on. */
	send(message: ClientMessage): boolean {
		return this.underWay && !this.options.behind() && this.connection.send(message);
	}

	/** The window is looked at or the network is back: a socket that waits tries again now. */
	wake(): void {
		if (this.underWay && !this.options.behind()) this.connection.wake();
	}

	/** The socket's status, for tests. */
	get status(): PresenceStatus {
		return this.connection.status;
	}

	// --- the socket ---------------------------------------------------------------

	private connect(): void {
		const { name, world } = this.who;
		if (this.options.throwaway || name === null || world === null || this.options.behind()) {
			this.connection.stop();
			return;
		}
		this.connection.start(guestId(this.options.store), name);
	}

	/** Another player is in the world with this one: the authority hears it once a game (`met`). */
	private meet(): void {
		if (this.met || !this.underWay) return;
		this.met = true;
		this.options.authority.dispatch({ type: 'met-player' });
	}

	/** The chunks the whole map shows: every charted one, and those of the treasure chests on it. */
	private mapChunks(): ChunkRef[] {
		const { box } = mapShown;
		const chests = box ? game.edits.chestsIn(game.seed, box, true) : [];
		return [...game.chart.chunkRefs(), ...chests.map(chunkOf)];
	}

	/** Somebody just opened a chest (`chest`), or it is the answer to this page's own kid. */
	private hearChest(m: ChestMessage): void {
		if (this.chests.receive(m) || m.word !== 'taken') return;
		this.options.authority.dispatch({
			type: 'share-chests',
			land: m.land,
			world: m.world,
			opened: [...WorldEdits.none.with({ x: m.x, y: m.y }).encode()],
			...(m.name === undefined ? {} : { by: m.name })
		});
	}

	private receive(m: ServerMessage): void {
		const others = this.options.renderer.others;
		const now = this.clock();
		this.terrain.receive(m);
		if (MATCH_KINDS.has(m.t)) this.options.match?.receive(m);
		switch (m.t) {
			case 'hi':
				// Back after a drop, or here for the first time: whoever is still on screen
				// must be said again, and the next roster is who is here, not who came.
				this.notes.reconnected(now);
				others.hush();
				this.unconfirmed = new Set(others.pids());
				this.confirmBy = this.unconfirmed.size > 0 ? now + CONFIRM_SECONDS : null;
				// A battle going on is told to this server anew: it knows nothing of it.
				this.report.again();
				this.terrain.connected();
				this.chests.connected();
				break;
			case 'chest':
				this.hearChest(m);
				break;
			case 'fight':
				// Someone near is in a battle: it is drawn beside them. Never the player's own.
				if (m.pid === this.connection.pid || m.vs === this.connection.pid) break;
				this.options.renderer.fights.show(m);
				break;
			case 'peer':
				// Never the player themselves: nobody is drawn twice, whatever a server says.
				if (m.pid === this.connection.pid) break;
				this.unconfirmed.delete(m.pid);
				others.seen(m);
				this.notes.seen(m.name, m.busy === 'plane');
				this.meet();
				this.options.match?.peer(m);
				break;
			case 'gone':
				others.gone(m.pid);
				this.options.match?.gone(m.pid);
				break;
			case 'roster': {
				if (m.world !== this.who.world || m.land !== this.who.land) break;
				const players = m.players.filter((p) => p.pid !== this.connection.pid);
				presence.roster = players;
				if (players.length > 0) this.meet();
				this.notes.roster(
					players.map((p) => p.name),
					now,
					players.filter((p) => p.busy === 'plane').map((p) => p.name),
					players.map((p) => p.pid)
				);
				break;
			}
			case 'found': {
				if (this.finding?.pid !== m.pid) break;
				const going = { near: { x: m.x, y: m.y }, name: this.finding.name, since: now };
				this.finding = null;
				// The way to them may be one others cleared, which this page has yet to hear of.
				if (this.terrain.knows(going.near)) this.go(going);
				else this.going = going;
				break;
			}
			case 'lost':
				if (this.finding?.pid !== m.pid) break;
				hud.presence('lost', this.finding.name);
				this.finding = null;
				break;
			case 'refresh':
				this.newerVersion = m.v;
				break;
			case 'bye':
				if (m.reason === 'replaced') this.notes.elsewhere(now);
				break;
		}
	}

	/** Beside the friend who stands at `near`, now that what was cleared there is known. */
	private go({ near, name }: { near: GridPos; name: string }): void {
		this.going = null;
		// Only while exploring, as the menu that asked was: a battle that started
		// meanwhile keeps the player where they are, and so does a take-off.
		// Nor with the plane between lands: the land on screen may not be the game's any more.
		if (!this.exploreOnScreen() || game.flying || plane.active) return;
		// The authority answers at once (`player-placed` or `go-to-refused`, in `handle`).
		this.placing = name;
		this.options.authority.dispatch({ type: 'go-to', near });
		this.placing = null;
	}

	private statusChanged(status: PresenceStatus): void {
		presence.status = status;
		this.options.match?.status(status);
		if (status === 'on') {
			this.offSince = null;
			return;
		}
		this.offSince ??= this.clock();
		if (status === 'elsewhere' || status === 'off') {
			// Nobody is known here any more: another window has them, or the game left.
			for (const pid of this.options.renderer.others.pids()) this.options.renderer.others.gone(pid);
			presence.roster = [];
		}
	}

	// --- the page -------------------------------------------------------------------

	/** Where the player is and what they are doing, for the server; null when that can't be said. */
	private whereNow(): WhereMessage | null {
		const world = this.who.world;
		if (world === null || (game.mode !== 'explore' && game.mode !== 'battle')) return null;
		if (!isWireCoord(game.pos.x) || !isWireCoord(game.pos.y)) return null;
		return {
			t: 'where',
			world,
			land: this.who.land,
			x: game.pos.x,
			y: game.pos.y,
			facing: game.facing,
			lead: following(game.party, game.realm === 'water'),
			boat: game.items.includes('boat'),
			// The Desert's saddle is the harness by another name.
			...(game.items.includes('harness') || game.items.includes('saddle')
				? { harness: true as const }
				: {}),
			...(game.items.includes('skis') ? { skis: true as const } : {}),
			...(game.items.includes('sandboard') ? { board: true as const } : {}),
			...(game.items.includes('buggy') ? { buggy: true as const } : {}),
			...(game.jumpedTo?.x === game.pos.x && game.jumpedTo.y === game.pos.y
				? { jump: true as const }
				: {}),
			...(game.items.includes('sled') ? { sled: true as const } : {}),
			// What the trainer wears, so the others see it on them: only what this build draws.
			...(Object.keys(readOutfit(game.outfit)).length > 0 ? { look: readOutfit(game.outfit) } : {}),
			busy: this.busyNow()
		};
	}

	/**
	 * What the player is busy with, as the others see it: a friendly match's
	 * screen or result is a match; its other cards (asking, the update card
	 * over the battle's screen) are exploring, since the player can still be
	 * asked, and ask, from them; else the page's own screens (`busyNow`).
	 */
	private busyNow(): Busy {
		const match = this.options.match;
		if (match?.busy) return 'match';
		if (match?.onScreen) return 'explore';
		return busyNow();
	}

	/**
	 * Exploring with nothing over it: the explore screen is up. Not under a
	 * land's starters, an account card, the save card or a skin's prize card, nor while a trip's
	 * cover is up, as the page's keys go (`keyScreen` in `main.ts`).
	 */
	private exploreOnScreen(): boolean {
		return (
			game.mode === 'explore' &&
			!title.open &&
			account.card === null &&
			!account.prompt &&
			prize.shown === null &&
			!travel.active &&
			!battle.active &&
			!doctor.active &&
			!chest.active &&
			!pause.open &&
			!this.options.match?.onScreen
		);
	}

	/** A calm moment to reload: exploring, nothing open, feet on the ground, no plane on screen. */
	private calm(): boolean {
		return this.exploreOnScreen() && !game.flying && !plane.active;
	}

	/** Reload for the newer version, once per version: a page that comes back still old stays as it is. */
	private reloadOnce(): void {
		const version = String(this.newerVersion ?? 'newer');
		const session = this.options.session;
		// Without a place to remember it, a reload could come back to reload again, and again:
		// such a page stays as it is, alone, until the kid opens it anew.
		if (!session || session.get(REFRESHED_KEY) === version) return;
		if (!session.set(REFRESHED_KEY, version)) return;
		this.options.flush();
		this.underWay = false;
		this.options.reload();
	}
}

/**
 * What the player is busy with, as the others see it. Up in the air it is
 * the glider (`flight`): the tiles sent meanwhile are flown over, so the
 * others draw them gliding rather than walking on the water or through trees.
 */
function busyNow(): Busy {
	// With the plane between lands, from its landing beside them until it has gone.
	if (plane.active) return 'plane';
	// A land's starters, on a first arrival there: a break, like the menu.
	if (title.open) return 'menu';
	if (battle.active) return 'battle';
	if (doctor.active) return 'doctor';
	if (chest.active) return 'chest';
	// An account card (logging in, the save card) or a prize's card is a break too: nobody asks for a match meanwhile.
	if (pause.open || account.card !== null || account.prompt || prize.shown !== null) return 'menu';
	if (game.flying) return 'flight';
	return 'explore';
}

/**
 * The species following the player, as their screen shows it
 * (`explore/controller.ts`): on land the lead; out on the water the first
 * that swims, or with none the lead on land, riding in the boat.
 */
export function following(party: readonly AnimalInstance[], onWater: boolean): string | null {
	const onLand = party[leadIndex(party, 'land')]?.speciesId ?? null;
	if (!onWater) return onLand;
	return party[leadIndex(party, 'water')]?.speciesId ?? onLand;
}

/**
 * Where a mark at the edge of a `w` × `h` screen for something at `there`
 * goes: on the line from the player (`me`) to it, where that line first
 * leaves the track inside the safe area and round the explore HUD's pieces
 * on screen now (`presence/edges.ts`), and the way it points (radians
 * clockwise from up). `clearance` is how far the mark's middle keeps from a
 * piece, and `nearest` the least it comes to the player: a friend's arrow's
 * by default; a bigger mark passes its own. Null when it is on the player's
 * own spot.
 */
export function edgeSpot(
	me: { x: number; y: number },
	there: { x: number; y: number },
	w: number,
	h: number,
	clearance: number = ARROW_CLEARANCE,
	nearest: number = ARROW_NEAREST
): Spot | null {
	return spotOnTrack(me, there, edgeTrack(w, h, safeArea(), clearBoxes(), clearance), nearest);
}

/**
 * Which way each roster bearing points on the screen, radians clockwise
 * from up: the ground a few tiles that way from the origin, as the camera
 * draws it. The camera never turns, so this never changes.
 */
function compassOf(renderer: PresenceRenderer): number[] {
	const origin = renderer.groundToScreen(0, 0);
	return Array.from({ length: BEARINGS }, (_, bearing) => {
		const v = bearingVector(bearing);
		const p = renderer.groundToScreen(v.x * 10, v.y * 10);
		return Math.round(Math.atan2(p.x - origin.x, -(p.y - origin.y)) * 100) / 100;
	});
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
	return a.length === b.length && JSON.stringify(a) === JSON.stringify(b);
}
