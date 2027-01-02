import {
	PROTOCOL_VERSION,
	arrivalSpot,
	byeCloseCode,
	newGame,
	wildFight,
	type GameEvent,
	type LookMessage,
	type ServerMessage,
	type WhereMessage
} from '@mathgame/engine';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalAuthority, WORLD_SEED } from '../src/authority/local';
import { t } from '../src/copy';
import {
	PresenceConnection,
	RESTART_RETRY_MS,
	type ConnectionDeps,
	type SocketLike
} from '../src/presence/connection';
import {
	FIND_SECONDS,
	HOLD_SECONDS,
	LOOK_SECONDS,
	PresenceController,
	REFRESHED_KEY,
	following,
	type MatchHooks,
	type PresenceRenderer
} from '../src/presence/controller';
import { GUEST_KEY } from '../src/presence/identity';
import { WatchedFights } from '../src/render/fights';
import { OtherPlayers } from '../src/render/others';
import { Poofs } from '../src/render/poof';
import type { KeyValueStore } from '../src/save/storage';
import { account } from '../src/state/account.svelte';
import { battle } from '../src/state/battle.svelte';
import { game } from '../src/state/game.svelte';
import { hud } from '../src/state/hud.svelte';
import { pause } from '../src/state/pause.svelte';
import { plane } from '../src/state/plane.svelte';
import { prize } from '../src/state/prize.svelte';
import { title } from '../src/state/title.svelte';
import { presence } from '../src/state/presence.svelte';
import { travel } from '../src/state/travel.svelte';
import { testStarter } from './minted';
import { runAway } from './run-away';
import { rulesOf } from './rules-of.js';

// The glue between the game, the socket and the screen: when the page is
// present and when not, what it says about itself, and "Go to", end to end
// with the real authority and a socket of the test's own.

class FakeSocket implements SocketLike {
	readyState = 0;
	sent: Record<string, unknown>[] = [];
	onopen: ((event: unknown) => void) | null = null;
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onclose: ((event: unknown) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	send(text: string): void {
		this.sent.push(JSON.parse(text) as Record<string, unknown>);
	}
	close(): void {
		this.readyState = 3;
	}
	say(message: ServerMessage): void {
		this.onmessage?.({ data: JSON.stringify(message) });
	}
}

function memoryStore(
	entries: Record<string, string> = {}
): KeyValueStore & { map: Map<string, string> } {
	const map = new Map(Object.entries(entries));
	return {
		map,
		get: (k) => map.get(k) ?? null,
		set: (k, v) => (map.set(k, v), true),
		remove: (k) => void map.delete(k)
	};
}

let cleanups: (() => void)[] = [];
afterEach(() => {
	for (const c of cleanups.splice(0)) c();
	battle.active = false;
	pause.reset();
	presence.reset();
});

function setup(
	options: { name?: string | null; throwaway?: boolean; session?: null; match?: MatchHooks } = {}
) {
	let now = 100;
	const sockets: FakeSocket[] = [];
	const timers: { at: number; run: () => void }[] = [];
	const deps: ConnectionDeps = {
		open: () => {
			const s = new FakeSocket();
			sockets.push(s);
			return s;
		},
		url: () => 'ws://test/api/ws',
		setTimer: (run, ms) => timers.push({ at: now * 1000 + ms, run }),
		clearTimer: () => {},
		now: () => now * 1000,
		date: () => now * 1000,
		random: () => 0.5
	};
	const scene = new THREE.Scene();
	const poofs = new Poofs(scene);
	const host = {
		addFigure: (f: THREE.Group) => scene.add(f),
		removeFigure: (f: THREE.Group) => scene.remove(f)
	};
	const others = new OtherPlayers(scene, host, poofs);
	const fights = new WatchedFights(scene, host, poofs, others);
	const renderer: PresenceRenderer = {
		others,
		fights,
		showingWorld: true,
		toScreen: (p) => ({ x: p.x * 10, y: p.z * 10, visible: true }),
		groundToScreen: (x, y) => ({ x: x * 10, y: y * 10 }),
		screenSize: () => ({ w: 1024, h: 768 })
	} as PresenceRenderer;
	const store = memoryStore();
	const session = options.session === null ? null : memoryStore();
	const authority = new LocalAuthority();
	let behind = false;
	let reloads = 0;
	let flushes = 0;
	const controller = new PresenceController({
		authority,
		renderer,
		store,
		session,
		throwaway: options.throwaway ?? false,
		behind: () => behind,
		flush: () => flushes++,
		reload: () => reloads++,
		clock: () => now,
		connection: (onMessage, onStatus) => new PresenceConnection(onMessage, onStatus, deps),
		match: options.match
	});
	const events: GameEvent[] = [];
	const keep = rulesOf(events);
	authority.subscribe((e) => {
		keep(e);
		game.apply(e);
		hud.apply(e);
		controller.handle(e);
	});
	const socket = () => sockets.at(-1)!;
	/** The socket opens and the server says hi. */
	const connect = () => {
		socket().readyState = 1;
		socket().onopen?.({});
		socket().say({ t: 'hi', v: PROTOCOL_VERSION, pid: 'mine000001', name: 'Ada', match: null });
	};
	/** A frame, as main.ts runs one: timers due, the others drawn, then presence. */
	const frame = (seconds = 0.1) => {
		now += seconds;
		for (const timer of timers.splice(0)) {
			if (timer.at <= now * 1000) timer.run();
			else timers.push(timer);
		}
		others.update(now, seconds);
		fights.update(now, seconds);
		poofs.update(now);
		controller.update();
		controller.overlay();
	};
	const sentOf = (t: string) => socket().sent.filter((m) => m.t === t);
	/** A game under way in World 1, as Continue picks one up, named as `options` says (Ada). */
	const start = () =>
		authority.start({
			game: newGame(1, testStarter(), options.name === undefined ? 'Ada' : options.name)
		});
	cleanups.push(() => authority.dispatch({ type: 'leave-game' }));
	return {
		start,
		authority,
		controller,
		events,
		sockets,
		socket,
		connect,
		frame,
		sentOf,
		store,
		session,
		others,
		fights,
		poofs,
		setBehind: (b: boolean) => (behind = b),
		reloads: () => reloads,
		flushes: () => flushes
	};
}

describe('presence on the page', () => {
	it('is never there behind the title, in a throwaway game, or without a name', () => {
		const title = setup();
		expect(title.sockets).toHaveLength(0);
		title.frame();
		expect(title.sockets).toHaveLength(0);
		const throwaway = setup({ throwaway: true });
		throwaway.start();
		throwaway.frame();
		expect(throwaway.sockets).toHaveLength(0);
		const nameless = setup({ name: null });
		nameless.start();
		nameless.frame();
		expect(nameless.sockets).toHaveLength(0);
		expect(presence.status).toBe('off');
		// A game saved before names: once the player has one, the others can see them.
		nameless.authority.dispatch({ type: 'choose-name', name: 'Ada' });
		expect(nameless.sockets).toHaveLength(1);
	});

	it('says hello with its guest id and name once a game is under way, then where it is and what it does', () => {
		const s = setup();
		s.start();
		expect(s.sockets).toHaveLength(1);
		s.connect();
		const hello = s.sentOf('hello')[0]!;
		expect(hello).toMatchObject({ name: 'Ada', guest: s.store.get(GUEST_KEY) });
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({
			world: 1,
			x: game.pos.x,
			y: game.pos.y,
			lead: 'squirrel',
			busy: 'explore'
		});
		// Each change goes within a frame or two (at most one message every tenth of a second).
		pause.open = true;
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'menu' });
		pause.open = false;
		battle.active = true;
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'battle' });
	});

	it('tells the server about its own battle while it is in one: as it stands, each step, again on a new socket, never after its end', () => {
		const s = setup();
		// The eleventh step from the start, onto the reed, meets a wild animal.
		s.authority.start({ game: { ...newGame(1, testStarter(), 'Ada'), steps: 10 } });
		s.connect();
		s.frame();
		s.authority.dispatch({ type: 'move', dir: 'left' });
		const started = s.events.find((e) => e.type === 'battle-started');
		expect(started).toBeDefined();
		// Not a word before the page says it is in the battle.
		s.frame();
		expect(s.sentOf('battle')).toEqual([]);
		battle.active = true;
		s.frame();
		const sent = s.socket().sent;
		const first = sent.findIndex((m) => m.t === 'battle');
		expect(first).toBeGreaterThan(-1);
		// Where it is (in a battle) goes first: the server takes a battle only from a page in one.
		const whereBefore = sent
			.slice(0, first)
			.filter((m) => m.t === 'where')
			.at(-1);
		expect(whereBefore).toMatchObject({ busy: 'battle' });
		const state = started?.type === 'battle-started' ? started.state : null;
		expect(sent[first]).toEqual({ t: 'battle', view: wildFight(state!), events: [] });
		// A step: its events, as the others see them, and never an answer or a prompt.
		s.authority.dispatch({ type: 'battle', intent: { type: 'attack', attackIndex: 1, level: 1 } });
		s.frame();
		const step = s.sentOf('battle').at(-1)!;
		expect(step.events).toEqual([expect.objectContaining({ type: 'puzzle', side: 'a' })]);
		const text = JSON.stringify(s.sentOf('battle'));
		expect(text).not.toMatch(/answer|prompt|input/);
		// A socket that comes back hears the battle again, as it stands, with nothing to play back.
		s.socket().onclose?.({ code: 1006 });
		s.frame(1);
		s.connect();
		s.frame();
		expect(s.sentOf('battle').at(-1)).toEqual({ t: 'battle', view: step.view, events: [] });
		// Its end goes out, and then nothing more, however the socket comes and goes.
		s.authority.dispatch({ type: 'battle', intent: { type: 'answer', input: 'no' } });
		runAway(s.authority);
		s.frame();
		expect(s.sentOf('battle').at(-1)?.events).toContainEqual({
			type: 'ended',
			winner: null,
			how: 'fled'
		});
		s.socket().onclose?.({ code: 1006 });
		s.frame(1);
		s.connect();
		s.frame();
		battle.active = false;
		s.frame();
		// The new socket hears nothing of a battle that is over.
		expect(s.sentOf('battle')).toEqual([]);
	});

	it("draws a battle the server shows beside the player it is, never the player's own", () => {
		const s = setup();
		s.start();
		s.connect();
		s.frame();
		const friend = {
			t: 'peer',
			pid: 'friend0001',
			name: 'Bo',
			x: -1,
			y: 7,
			facing: 'left',
			lead: 'rabbit',
			boat: false,
			busy: 'battle'
		} as const;
		s.socket().say(friend);
		const view = {
			realm: 'land',
			a: { species: 'rabbit', hp: 22 },
			b: { species: 'fox', hp: 35 },
			turn: 'a',
			puzzle: { kind: 'add', numbers: [3, 4] }
		} as const;
		s.socket().say({ t: 'fight', pid: 'mine000001', vs: null, view, events: [] });
		s.socket().say({ t: 'fight', pid: 'friend0001', vs: 'mine000001', view, events: [] });
		expect(s.fights.count).toBe(0);
		s.socket().say({ t: 'fight', pid: 'friend0001', vs: null, view, events: [] });
		expect(s.fights.count).toBe(1);
		s.frame();
		s.frame();
		// Bo's thought bubble, written out by the engine's own formatter, leaning away from his battle.
		expect(presence.labels.find((l) => l.pid === 'friend0001')?.thought).toEqual({
			sum: '3 + 4 = ?',
			mood: null,
			beat: 0,
			lean: 1
		});
		expect(presence.bars.map((b) => [b.species, b.hp])).toEqual([
			['rabbit', 22],
			['fox', 35]
		]);
		// Quit to the title: gone with everyone.
		s.authority.dispatch({ type: 'leave-game' });
		expect(s.fights.count).toBe(0);
	});

	it('says the harness only when it is owned', () => {
		for (const items of [['harness', 'boat'], ['boat']]) {
			const s = setup();
			s.authority.start({ game: { ...newGame(1, testStarter(), 'Ada'), items } });
			s.connect();
			s.frame();
			const where = s.sentOf('where').at(-1) as unknown as WhereMessage;
			expect(where.boat).toBe(true);
			if (items.includes('harness')) expect(where.harness).toBe(true);
			else expect('harness' in where).toBe(false);
		}
	});

	it('says a jump in the buggy where it came down, and there only', () => {
		const s = setup();
		// Above the dune below the spawn, which every world of the Desert has.
		const pos = { x: 5, y: 9 };
		const game = { ...newGame(1, testStarter(), 'Ada'), land: 'desert', pos } as const;
		s.authority.start({ game: { ...game, items: ['buggy'], unlocked: ['nordland', 'desert'] } });
		s.connect();
		const said = () => {
			s.frame(1);
			return s.sentOf('where').at(-1) as unknown as WhereMessage;
		};
		let jumps = 0;
		for (let n = 0; n < 14; n++) {
			s.authority.dispatch({ type: 'move', dir: 'down' });
			const moved = s.events.filter((e) => e.type === 'player-moved').at(-1);
			const jumped = moved?.type === 'player-moved' && moved.jump === true;
			if (jumped) jumps++;
			const where = said();
			expect({ x: where.x, y: where.y }).toEqual(s.authority.snapshot().pos);
			expect(where.jump).toBe(jumped ? true : undefined);
		}
		expect(jumps).toBeGreaterThan(0);
	});

	it('up in the air says so: each tile flown goes as a flight, and the landing tile as walking again', () => {
		const s = setup();
		s.authority.start({
			game: { ...newGame(1, testStarter(), 'Ada'), items: ['glider'], facing: 'up' }
		});
		s.connect();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ x: -2, y: 6, busy: 'explore' });
		s.authority.dispatch({ type: 'take-off' });
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ x: -2, y: 6, busy: 'flight' });
		s.authority.dispatch({ type: 'glide' });
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ x: -2, y: 5, busy: 'flight' });
		// Let go over the lake: down on its far shore, walking again.
		s.authority.dispatch({ type: 'land' });
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ x: -2, y: -8, busy: 'explore' });
		// No moment of the flight was sent as a walk over the water.
		const overWater = s
			.sentOf('where')
			.map((m) => m as unknown as WhereMessage)
			.filter((m) => m.y < 6 && m.y > -8 && m.busy !== 'flight');
		expect(overWater).toEqual([]);
	});

	it('held to its reach, the flight sends the landing tile as flown before it sends it as walked', () => {
		const s = setup();
		// Three tiles of ground, then water past the 20th: the reach is the third tile.
		s.authority.start({
			game: {
				...newGame(1, testStarter(), 'Ada'),
				items: ['glider'],
				pos: { x: 110, y: -154 },
				facing: 'right'
			}
		});
		s.connect();
		s.frame();
		s.authority.dispatch({ type: 'take-off' });
		s.frame();
		s.frame();
		// Held on: a glide a tile, as the screen sends them, until it comes down by itself.
		for (let i = 0; i < 4 && !s.events.some((e) => e.type === 'landed'); i++) {
			s.authority.dispatch({ type: 'glide' });
			s.frame();
			s.frame();
		}
		const sent = s
			.sentOf('where')
			.map((m) => m as unknown as WhereMessage)
			.filter((m) => m.x === 113);
		expect(sent.map((m) => m.busy)).toEqual(['flight', 'explore']);
	});

	it("says the plane between lands while the kid is with it, and the land's starters as a break", () => {
		const s = setup();
		s.start();
		s.connect();
		s.frame();
		plane.show = { phase: 'landing', p: 0, calm: false };
		for (let i = 0; i < 10; i++) s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'plane' });
		// Until it has gone: a kid waiting for a land's starter is never asked for a match meanwhile.
		plane.show = { phase: 'departing', p: 0, calm: false };
		for (let i = 0; i < 10; i++) s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'plane' });
		plane.reset();
		for (let i = 0; i < 10; i++) s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'explore' });
		title.open = true;
		for (let i = 0; i < 10; i++) s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'menu' });
		title.open = false;
	});

	it("says a friendly match's screen as a match, and its asking and update cards as exploring", () => {
		// The match draws on the battle's screen, but it is no wild battle: the others see a
		// match, and while its cards are up (asking, the update card) the player can still be
		// asked and asked back, which the server allows only to a player exploring.
		const hooks = {
			busy: false,
			onScreen: false,
			receive() {},
			status() {},
			peer() {},
			gone() {}
		};
		const s = setup({ match: hooks });
		s.start();
		s.connect();
		battle.active = true;
		hooks.busy = true;
		hooks.onScreen = true;
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'match' });
		// The server stopped mid-match: the update card is over the battle's screen.
		hooks.busy = false;
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ busy: 'explore' });
		battle.active = false;
	});

	it('never draws or lists the player themselves, whatever the server says', () => {
		const s = setup();
		s.start();
		s.connect();
		const me = 'mine000001';
		s.socket().say({
			t: 'peer',
			pid: me,
			name: 'Ada',
			x: game.pos.x,
			y: game.pos.y,
			facing: 'down',
			lead: null,
			boat: false,
			busy: 'explore'
		});
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: me, name: 'Ada', bearing: 0, steps: 0, busy: 'explore' }]
		});
		s.frame();
		expect(s.others.pids()).toEqual([]);
		expect(presence.roster).toEqual([]);
	});

	it('moves to another world with the player: the next where names it, and nobody from the last is shown', () => {
		const s = setup();
		s.start();
		s.connect();
		s.socket().say({
			t: 'peer',
			pid: 'friend0001',
			name: 'Bo',
			x: game.pos.x + 1,
			y: game.pos.y,
			facing: 'left',
			lead: 'fox',
			boat: false,
			busy: 'explore'
		});
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 1, busy: 'explore' }]
		});
		s.frame();
		expect(s.others.pids()).toEqual(['friend0001']);
		s.authority.dispatch({ type: 'travel', world: 7 });
		expect(s.events.at(-1)).toMatchObject({ type: 'travelled', world: 7 });
		expect(s.others.pids()).toEqual([]);
		expect(presence.roster).toEqual([]);
		s.frame();
		s.frame();
		expect(s.sentOf('where').at(-1)).toMatchObject({ world: 7, x: game.pos.x, y: game.pos.y });
		// A roster of the world left, late, is not this world's.
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 1, busy: 'explore' }]
		});
		expect(presence.roster).toEqual([]);
	});

	it('goes to a player: asks the server, then the authority, and says so', () => {
		const s = setup();
		s.start();
		s.connect();
		s.frame();
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 150, busy: 'explore' }]
		});
		s.controller.goTo('friend0001');
		expect(s.sentOf('find')).toEqual([{ t: 'find', pid: 'friend0001' }]);
		const friend = { x: 140, y: -40 };
		s.socket().say({ t: 'found', pid: 'friend0001', ...friend });
		// First it learns what was cleared round there: the friend may stand in a gap they cut.
		expect(s.events.some((e) => e.type === 'player-placed')).toBe(false);
		s.frame();
		const { world, land, area } = s.sentOf('look').at(-1) as unknown as LookMessage;
		s.socket().say({ t: 'marks', world, land, area, marks: {} });
		s.frame();
		s.frame();
		const look = s.sentOf('look').at(-1) as unknown as LookMessage;
		s.socket().say({ t: 'marks', world, land, area: look.area, marks: {} });
		s.frame();
		const want = arrivalSpot(WORLD_SEED, friend)!;
		expect(s.events.filter((e) => e.type === 'player-placed').at(-1)).toEqual({
			type: 'player-placed',
			playerId: 'local',
			pos: want.pos,
			dir: want.facing
		});
		hud.tick(0);
		expect(hud.message).toBe(t('presence.nextTo', { name: 'Bo' }));
		// And where it is now goes to the server.
		s.frame(1);
		expect(s.sentOf('where').at(-1)).toMatchObject({ x: want.pos.x, y: want.pos.y });
	});

	it('goes to a player all the same when the server says nothing of the ground there', () => {
		const s = setup();
		s.start();
		s.connect();
		s.frame();
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 150, busy: 'explore' }]
		});
		s.controller.goTo('friend0001');
		s.socket().say({ t: 'found', pid: 'friend0001', x: 140, y: -40 });
		s.frame();
		expect(s.events.some((e) => e.type === 'player-placed')).toBe(false);
		s.frame(LOOK_SECONDS + 0.1);
		expect(s.events.some((e) => e.type === 'player-placed')).toBe(true);
	});

	it('never goes where no page could honestly be, however far the server says a player stands', () => {
		const s = setup();
		s.start();
		s.connect();
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 150, busy: 'explore' }]
		});
		const at = { ...game.pos };
		s.controller.goTo('friend0001');
		// A page that lies about where it stands: a million tiles out, where the world can't be drawn true.
		s.socket().say({ t: 'found', pid: 'friend0001', x: 1_000_000, y: 6 });
		s.frame(FIND_SECONDS + 0.5);
		expect(game.pos).toEqual(at);
		expect(s.events.some((e) => e.type === 'player-placed')).toBe(false);
		hud.tick(0);
		expect(hud.message).toBe(t('presence.cantFind', { name: 'Bo' }));
	});

	it('says so kindly when the player left, or no answer came', () => {
		const s = setup();
		s.start();
		s.connect();
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 150, busy: 'explore' }]
		});
		s.controller.goTo('friend0001');
		s.socket().say({ t: 'lost', pid: 'friend0001' });
		hud.tick(0);
		expect(hud.message).toBe(t('presence.lost', { name: 'Bo' }));
		s.controller.goTo('friend0001');
		s.frame(FIND_SECONDS + 0.5);
		hud.tick(0);
		expect(hud.message).toBe(t('presence.cantFind', { name: 'Bo' }));
		// A late answer does nothing.
		const at = game.pos;
		s.socket().say({ t: 'found', pid: 'friend0001', x: 500, y: 500 });
		expect(game.pos).toEqual(at);
	});

	it('does not go when a battle started while the server answered', () => {
		const s = setup();
		s.start();
		s.connect();
		s.controller.goTo('friend0001');
		battle.active = true;
		const at = game.pos;
		s.socket().say({ t: 'found', pid: 'friend0001', x: 140, y: -40 });
		expect(game.pos).toEqual(at);
	});

	it('does not go when the player took off while the server answered, and sends no go-to into the flight', () => {
		const s = setup();
		s.authority.start({
			game: { ...newGame(1, testStarter(), 'Ada'), items: ['glider'], facing: 'up' }
		});
		s.connect();
		s.controller.goTo('friend0001');
		s.authority.dispatch({ type: 'take-off' });
		const asked: string[] = [];
		const dispatch = s.authority.dispatch.bind(s.authority);
		s.authority.dispatch = (intent) => {
			asked.push(intent.type);
			dispatch(intent);
		};
		const sentBefore = s.events.length;
		s.socket().say({ t: 'found', pid: 'friend0001', x: 140, y: -40 });
		expect(asked).toEqual([]);
		expect(s.events.slice(sentBefore)).toEqual([]);
		// Down again, the flight lands where it would have, not beside the friend.
		s.authority.dispatch({ type: 'land' });
		expect(game.pos).toEqual({ x: -2, y: -8 });
	});

	it('draws who the server says is near, and fades them all when the socket is gone a while', () => {
		const s = setup();
		s.start();
		s.connect();
		s.socket().say({
			t: 'peer',
			pid: 'friend0001',
			name: 'Bo',
			x: game.pos.x + 1,
			y: game.pos.y,
			facing: 'left',
			lead: 'fox',
			boat: false,
			busy: 'doctor'
		});
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 1, busy: 'doctor' }]
		});
		s.frame();
		expect(s.others.pids()).toEqual(['friend0001']);
		expect(presence.labels).toMatchObject([{ pid: 'friend0001', name: 'Bo', busy: 'doctor' }]);
		s.socket().readyState = 3;
		s.socket().onclose?.({});
		expect(presence.status).toBe('waiting');
		// A restart: everyone stays a moment, in case the socket is back at once.
		s.frame(HOLD_SECONDS / 2);
		expect(s.others.pids()).toEqual(['friend0001']);
		expect(presence.roster).toHaveLength(1);
		// Gone a while: nobody is known where they were, on screen, in the list or by an arrow.
		s.frame(HOLD_SECONDS);
		expect(s.others.pids()).toEqual([]);
		expect(presence.roster).toEqual([]);
	});

	it('hops to the next copy of the server on a deploy without a flicker: nobody drawn twice, no note, no poof', () => {
		const s = setup();
		s.start();
		s.connect();
		const bo: ServerMessage = {
			t: 'peer',
			pid: 'friend0001',
			name: 'Bo',
			x: game.pos.x + 1,
			y: game.pos.y,
			facing: 'left',
			lead: 'fox',
			boat: false,
			busy: 'explore'
		};
		const roster: ServerMessage = {
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [{ pid: 'friend0001', name: 'Bo', bearing: 4, steps: 1, busy: 'explore' }]
		};
		s.socket().say(bo);
		s.socket().say(roster);
		// A while later: Bo is known, anything about him coming is long over.
		for (let i = 0; i < 300; i++) s.frame();
		expect(s.others.pids()).toEqual(['friend0001']);
		expect(presence.note).toBeNull();
		// The server stops for a deploy, said with a bye and a close code; nobody is told who left.
		const before = s.sockets.length;
		s.socket().say({ t: 'bye', reason: 'restart' });
		s.socket().readyState = 3;
		s.socket().onclose?.({ code: byeCloseCode('restart') });
		const unchanged = () => {
			expect(s.others.pids()).toEqual(['friend0001']);
			expect(presence.roster.map((p) => p.name)).toEqual(['Bo']);
			expect(presence.note).toBeNull();
			expect(s.poofs.playing).toBe(0);
		};
		s.frame(RESTART_RETRY_MS / 2000);
		unchanged();
		// Straight back, to the copy taking over, which knows Bo by the same id.
		s.frame(RESTART_RETRY_MS / 1000);
		expect(s.sockets.length).toBe(before + 1);
		s.connect();
		s.socket().say(bo);
		s.socket().say(roster);
		// Through the confirm and every note's grace: Bo stays put, once, and nothing is said.
		for (let i = 0; i < 300; i++) {
			s.frame();
			unchanged();
		}
	});

	it('reloads for a newer version once, at a calm moment, after saving', () => {
		const s = setup();
		s.start();
		s.connect();
		pause.open = true;
		s.socket().say({ t: 'refresh', v: PROTOCOL_VERSION + 1 });
		s.socket().readyState = 3;
		s.socket().onclose?.({});
		s.frame();
		expect(s.reloads()).toBe(0);
		pause.open = false;
		// Nor with the plane between lands on screen: it waits until it has gone.
		plane.show = { phase: 'departing', p: 0.5, calm: false };
		s.frame();
		expect(s.reloads()).toBe(0);
		plane.reset();
		s.frame();
		expect([s.flushes(), s.reloads()]).toEqual([1, 1]);
		expect(s.session!.get(REFRESHED_KEY)).toBe(String(PROTOCOL_VERSION + 1));
		// The page came back still out of date (a cached build): it does not reload again.
		const again = setup();
		again.session!.set(REFRESHED_KEY, String(PROTOCOL_VERSION + 1));
		again.start();
		again.connect();
		again.socket().say({ t: 'refresh', v: PROTOCOL_VERSION + 1 });
		again.socket().readyState = 3;
		again.socket().onclose?.({});
		again.frame();
		expect(again.reloads()).toBe(0);
		// A page that can't remember it reloaded never reloads on its own: it could loop.
		const forgetful = setup({ session: null });
		forgetful.start();
		forgetful.connect();
		forgetful.socket().say({ t: 'refresh', v: PROTOCOL_VERSION + 1 });
		forgetful.socket().readyState = 3;
		forgetful.socket().onclose?.({});
		forgetful.frame();
		expect(forgetful.reloads()).toBe(0);
	});

	it('never reloads for a newer version under the save card, a prize, an account card or a trip’s cover', () => {
		const s = setup();
		s.start();
		s.connect();
		s.socket().say({ t: 'refresh', v: PROTOCOL_VERSION + 1 });
		s.socket().readyState = 3;
		s.socket().onclose?.({});
		const covers: [string, () => void][] = [
			['the save card', () => (account.prompt = true)],
			['a skin’s prize card', () => (prize.shown = 'crown')],
			// A password half typed on the card the save card opened.
			['an account card', () => (account.card = 'register')],
			['a trip', () => (travel.cover = { closing: true, p: 0.5, x: 0, y: 0, calm: false })]
		];
		for (const [what, cover] of covers) {
			cover();
			s.frame();
			expect([what, s.reloads()]).toEqual([what, 0]);
			account.prompt = false;
			prize.shown = null;
			account.card = null;
			travel.reset();
		}
		s.frame();
		expect(s.reloads()).toBe(1);
	});

	it('keeps a note waiting under a land’s starters, and shows it once they are gone', () => {
		const s = setup();
		s.start();
		s.connect();
		const roster = (names: string[]): ServerMessage => ({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: names.map((name, i) => ({
				pid: `friend000${i}`,
				name,
				bearing: 4,
				steps: 1,
				busy: 'explore'
			}))
		});
		s.socket().say(roster([]));
		s.frame();
		title.open = true;
		s.socket().say(roster(['Bo']));
		for (let i = 0; i < 20; i++) s.frame();
		expect(presence.note).toBeNull();
		title.open = false;
		s.frame();
		expect(presence.note).toMatchObject({ kind: 'arrived', names: ['Bo'] });
	});

	it('gives friends far off the same way one arrow with every name, nearest first (#140)', () => {
		const s = setup();
		s.start();
		s.connect();
		// Bo and Cy stand two tiles apart, 190 steps off: one bearing, so one rough spot. Di is off another way.
		s.socket().say({
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: [
				{ pid: 'friend0001', name: 'Bo', bearing: 12, steps: 190, busy: 'explore' },
				{ pid: 'friend0002', name: 'Cy', bearing: 12, steps: 190, busy: 'explore' },
				{ pid: 'friend0003', name: 'Di', bearing: 4, steps: 300, busy: 'explore' }
			]
		});
		s.frame();
		expect(presence.arrows.map((a) => [a.key, a.names, a.more])).toEqual([
			['friend0001', ['Bo', 'Cy'], 0],
			['friend0003', ['Di'], 0]
		]);
	});

	it('leaves when the page falls behind the save, and when the game goes back to the title', () => {
		const s = setup();
		s.start();
		s.connect();
		s.setBehind(true);
		s.frame();
		expect(presence.status).toBe('off');
		const t2 = setup();
		t2.start();
		t2.connect();
		t2.authority.dispatch({ type: 'leave-game' });
		expect(presence.status).toBe('off');
		expect(t2.socket().readyState).toBe(3);
	});
});

describe('what presence works out', () => {
	it('follows the lead on land, and out on the water the first that swims, else the land lead riding', () => {
		const party = [
			{ id: 'a', speciesId: 'squirrel', hp: 20 },
			{ id: 'b', speciesId: 'otter', hp: 0 },
			{ id: 'c', speciesId: 'frog', hp: 12 }
		];
		expect(following(party, false)).toBe('squirrel');
		expect(following(party, true)).toBe('frog');
		expect(following(party.slice(0, 2), true)).toBe('squirrel');
		expect(following([], false)).toBeNull();
	});
});
