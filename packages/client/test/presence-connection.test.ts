import {
	BEARINGS,
	BEAT_MS,
	MAX_MESSAGE_BYTES,
	MAX_ROSTER,
	MAX_WIRE_NAME,
	PROTOCOL_VERSION,
	byeCloseCode,
	type ServerMessage,
	type WhereMessage
} from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import {
	BACKOFF_MS,
	FULL_RETRY_MS,
	MIN_GAP_MS,
	PresenceConnection,
	RESTART_RETRY_MS,
	SETTLE_MS,
	SILENT_MS,
	presenceUrl,
	silentAfter,
	type ConnectionDeps,
	type PresenceStatus,
	type SocketLike
} from '../src/presence/connection';

// The presence socket from the page's side, with a clock, timers and sockets
// of the test's own: what it says, when it tries again, and that nothing it
// meets makes it throw.

class FakeSocket implements SocketLike {
	readyState = 0;
	sent: unknown[] = [];
	closed = false;
	onopen: ((event: unknown) => void) | null = null;
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onclose: ((event: unknown) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	send(text: string): void {
		if (this.readyState !== 1) throw new Error('not open');
		this.sent.push(JSON.parse(text));
	}
	close(): void {
		this.closed = true;
		this.readyState = 3;
	}
	open(): void {
		this.readyState = 1;
		this.onopen?.({});
	}
	say(message: ServerMessage | string): void {
		this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) });
	}
	/** Closed from the other end, with a close code when given. */
	drop(code?: number): void {
		this.readyState = 3;
		this.onclose?.(code === undefined ? {} : { code });
	}
}

function setup(options: { failToOpen?: boolean } = {}) {
	let now = 0;
	const timers: { at: number; run: () => void; id: number }[] = [];
	let ids = 0;
	const sockets: FakeSocket[] = [];
	const got: ServerMessage[] = [];
	const statuses: PresenceStatus[] = [];
	const deps: ConnectionDeps = {
		open: () => {
			if (options.failToOpen) throw new Error('no WebSocket here');
			const socket = new FakeSocket();
			sockets.push(socket);
			return socket;
		},
		url: () => 'ws://example.test/api/ws',
		setTimer: (run, ms) => {
			const timer = { at: now + ms, run, id: ++ids };
			timers.push(timer);
			return timer.id;
		},
		clearTimer: (id) => {
			const i = timers.findIndex((t) => t.id === id);
			if (i >= 0) timers.splice(i, 1);
		},
		now: () => now,
		// The wall clock: `now`, plus whatever the computer slept through.
		date: () => 1_700_000_000_000 + now + slept,
		random: () => 0.5
	};
	let slept = 0;
	const connection = new PresenceConnection(
		(m) => got.push(m),
		(s) => statuses.push(s),
		deps
	);
	/** Let `ms` pass, running every timer due, in order. */
	const pass = (ms: number) => {
		const until = now + ms;
		for (;;) {
			timers.sort((a, b) => a.at - b.at);
			const next = timers[0];
			if (!next || next.at > until) break;
			timers.shift();
			// A timer held back (`freeze`) runs late, at the time it is now.
			now = Math.max(now, next.at);
			next.run();
		}
		now = until;
	};
	/** The page is held back for `ms` (a frozen or hidden tab): its timers run late, at the next `pass`. */
	const freeze = (ms: number) => {
		now += ms;
	};
	/** The computer sleeps for `ms`: only the wall clock goes on, and no timer comes nearer. */
	const sleep = (ms: number) => {
		slept += ms;
	};
	const last = () => sockets.at(-1)!;
	return { connection, sockets, got, statuses, pass, freeze, sleep, last, timers };
}

function where(x: number, patch: Partial<WhereMessage> = {}): WhereMessage {
	return {
		t: 'where',
		world: 1,
		land: 'nordland',
		x,
		y: 0,
		facing: 'down',
		lead: 'rabbit',
		boat: false,
		busy: 'explore',
		...patch
	};
}

const hi = {
	t: 'hi',
	v: PROTOCOL_VERSION,
	pid: 'abcdef123',
	name: 'Ada',
	match: null,
	beat: BEAT_MS
} as const;
/** A hi from a server from before the beat, which sends none. */
const { beat: _, ...beatless } = hi;

describe('the presence connection', () => {
	it('says hello on opening, is on after hi, and then says where it is', () => {
		const { connection, last, statuses } = setup();
		connection.start('g'.repeat(22), 'Ada');
		expect(connection.status).toBe('connecting');
		connection.where(where(1));
		last().open();
		expect(last().sent).toEqual([
			{ t: 'hello', v: PROTOCOL_VERSION, guest: 'g'.repeat(22), name: 'Ada' }
		]);
		last().say(hi);
		expect(connection.status).toBe('on');
		expect(connection.pid).toBe('abcdef123');
		// Where it was before the socket was on goes at once.
		expect(last().sent.at(-1)).toEqual(where(1));
		expect(statuses).toEqual(['connecting', 'on']);
	});

	it('sends only what changed, at most every MIN_GAP_MS, the latest winning', () => {
		const { connection, last, pass } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		connection.where(where(1));
		const after = last().sent.length;
		connection.where(where(1));
		expect(last().sent.length).toBe(after);
		pass(MIN_GAP_MS);
		for (let x = 2; x <= 9; x++) connection.where(where(x));
		expect(last().sent.length).toBe(after + 1);
		pass(MIN_GAP_MS);
		expect(last().sent.length).toBe(after + 2);
		expect(last().sent.at(-1)).toEqual(where(9));
	});

	it('tries again after half a second, then longer each time up to 30 seconds, and from the first after a hi', () => {
		const { connection, sockets, last, pass } = setup();
		connection.start('g'.repeat(22), 'Ada');
		const tries: number[] = [];
		let t = 0;
		for (let i = 0; i < BACKOFF_MS.length + 2; i++) {
			last().drop();
			expect(connection.status).toBe('waiting');
			const before = sockets.length;
			let waited = 0;
			while (sockets.length === before) {
				pass(100);
				waited += 100;
			}
			tries.push(waited);
			t += waited;
		}
		expect(tries).toEqual([...BACKOFF_MS, 30_000, 30_000].map((ms) => Math.ceil(ms / 100) * 100));
		// A server that restarts in five seconds finds everyone back within a few seconds of it.
		expect(BACKOFF_MS.slice(0, 4).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(7_000);
		// A hi resets it.
		last().open();
		last().say(hi);
		last().drop();
		const before = sockets.length;
		pass(BACKOFF_MS[0]);
		expect(sockets.length).toBe(before + 1);
		expect(t).toBeGreaterThan(0);
	});

	it('stops for good when another window takes its place, until this window is used again', () => {
		const { connection, sockets, last, pass, got } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		last().say({ t: 'bye', reason: 'replaced' });
		last().drop();
		expect(connection.status).toBe('elsewhere');
		expect(got.at(-1)).toEqual({ t: 'bye', reason: 'replaced' });
		const before = sockets.length;
		pass(10 * 60_000);
		expect(sockets.length).toBe(before);
		connection.wake();
		expect(sockets.length).toBe(before + 1);
		expect(connection.status).toBe('connecting');
	});

	it('takes a socket that brings nothing for SILENT_MS for dead, and tries again as after a close', () => {
		// A connection that died without a word (a router that forgot it): the server ended
		// the match after its 30 seconds, and the page waited on it for ever (2026-12-01).
		const { connection, sockets, last, pass, statuses } = setup();
		connection.start('g'.repeat(22), 'Ada');
		const first = last();
		first.open();
		first.say(hi);
		pass(SILENT_MS - 1);
		expect(connection.status).toBe('on');
		expect(first.closed).toBe(false);
		pass(1);
		expect(first.closed).toBe(true);
		expect(connection.status).toBe('waiting');
		expect(connection.pid).toBeNull();
		// From the first try, as after any close once a hi came.
		pass(BACKOFF_MS[0] - 1);
		expect(sockets.length).toBe(1);
		pass(1);
		expect(sockets.length).toBe(2);
		// The dead socket's late close changes nothing.
		first.drop();
		expect(connection.status).toBe('connecting');
		last().open();
		last().say(hi);
		expect(statuses).toEqual(['connecting', 'on', 'waiting', 'connecting', 'on']);
	});

	it('is kept by the beat, or anything else the server sends, however long; the beat is not passed on', () => {
		const { connection, sockets, last, pass, got } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		for (let i = 0; i < 30; i++) {
			pass(BEAT_MS);
			last().say({ t: 'beat' });
		}
		// What isn't a message at all says the socket works too.
		pass(SILENT_MS - 1);
		last().say('nope');
		pass(SILENT_MS - 1);
		expect(connection.status).toBe('on');
		expect(sockets.length).toBe(1);
		expect(got).toEqual([hi]);
		pass(1);
		expect(connection.status).toBe('waiting');
	});

	it('gives up on a socket that says no hi within SILENT_MS', () => {
		const { connection, sockets, last, pass } = setup();
		connection.start('g'.repeat(22), 'Ada');
		pass(SILENT_MS - 1);
		expect(connection.status).toBe('connecting');
		pass(1);
		expect(last().closed).toBe(true);
		expect(connection.status).toBe('waiting');
		pass(BACKOFF_MS[0]);
		expect(sockets.length).toBe(2);
	});

	it('tries at once after a wake, when the socket asleep was still trying to get through', () => {
		const { connection, sockets, last, pass, sleep } = setup();
		connection.start('g'.repeat(22), 'Ada');
		// The server unreachable for a while: the tries come further and further apart.
		for (let i = 0; i < 6; i++) {
			last().drop();
			const before = sockets.length;
			while (sockets.length === before) pass(100);
		}
		expect(connection.status).toBe('connecting');
		// The lid shuts while a try is under way, and opens with the server back.
		sleep(5 * 60_000);
		connection.wake();
		pass(SETTLE_MS);
		expect(connection.status).toBe('waiting');
		const before = sockets.length;
		pass(BACKOFF_MS[0]!);
		expect(sockets.length).toBe(before + 1);
	});

	it('goes by a bye that came before the silence', () => {
		const { connection, sockets, last, pass } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		last().say({ t: 'bye', reason: 'replaced' });
		pass(SILENT_MS);
		expect(connection.status).toBe('elsewhere');
		pass(10 * 60_000);
		expect(sockets.length).toBe(1);
	});

	it('goes by the beat its hi says, and never judges a server whose hi says none by its silence', () => {
		const slow = setup();
		slow.connection.start('g'.repeat(22), 'Ada');
		slow.last().open();
		slow.last().say({ ...hi, beat: 30_000 });
		expect(silentAfter(30_000)).toBeGreaterThan(SILENT_MS);
		slow.pass(silentAfter(30_000) - 1);
		expect(slow.connection.status).toBe('on');
		slow.pass(1);
		expect(slow.connection.status).toBe('waiting');
		// A server from before the beat (a rollback) is quiet for minutes when nothing happens:
		// its sockets are not dropped for it, which would restart a match's turn clock each time.
		const old = setup();
		old.connection.start('g'.repeat(22), 'Ada');
		old.last().open();
		old.last().say(beatless);
		old.pass(10 * 60_000);
		old.sleep(10 * 60_000);
		old.connection.wake();
		old.pass(10 * 60_000);
		expect(old.connection.status).toBe('on');
		expect(old.sockets.length).toBe(1);
	});

	it('gives a check that ran late a moment, for what came meanwhile to be read first', () => {
		const { connection, sockets, last, pass, freeze } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		// A tab held back for a minute: its check runs late, before the beat that waited is read.
		freeze(60_000);
		pass(0);
		expect(connection.status).toBe('on');
		last().say({ t: 'beat' });
		pass(SETTLE_MS);
		expect(connection.status).toBe('on');
		// Held back again, and nothing came: dead, a moment late.
		freeze(60_000);
		pass(SETTLE_MS - 1);
		expect(connection.status).toBe('on');
		pass(1);
		expect(connection.status).toBe('waiting');
		expect(sockets[0]!.closed).toBe(true);
	});

	it('gives that moment once: a page held back again at once is judged when it runs', () => {
		const { connection, last, pass, freeze } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		freeze(60_000);
		pass(0);
		expect(connection.status).toBe('on');
		freeze(60_000);
		pass(0);
		expect(connection.status).toBe('waiting');
	});

	it('judges a socket a moment after the page wakes, when the computer slept longer than it may be silent', () => {
		// The timers' clock may stop while the computer sleeps: without the wall clock, a page
		// whose socket died in its sleep would wait out SILENT_MS more once the lid is open.
		const { connection, last, pass, sleep } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		pass(5_000);
		sleep(5 * 60_000);
		connection.wake();
		pass(SETTLE_MS - 1);
		expect(connection.status).toBe('on');
		pass(1);
		expect(connection.status).toBe('waiting');
		// A socket that lived through it says so in that moment, and stays.
		const awake = setup();
		awake.connection.start('g'.repeat(22), 'Ada');
		awake.last().open();
		awake.last().say(hi);
		awake.sleep(5 * 60_000);
		awake.connection.wake();
		awake.pass(SETTLE_MS / 2);
		awake.last().say({ t: 'beat' });
		awake.pass(SILENT_MS - 1);
		expect(awake.connection.status).toBe('on');
		expect(awake.sockets.length).toBe(1);
		// A sleep shorter than the socket may be silent changes nothing.
		awake.last().say({ t: 'beat' });
		awake.sleep(SILENT_MS / 2);
		awake.connection.wake();
		awake.pass(SETTLE_MS);
		expect(awake.connection.status).toBe('on');
	});

	it('comes straight back from a server stopping for a deploy, however it says so, and not as a failure', () => {
		const { connection, sockets, last, pass, got } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		// Said with a bye, then with the close code alone (a bye lost on the way).
		for (const withBye of [true, false]) {
			const heard = got.length;
			if (withBye) last().say({ t: 'bye', reason: 'restart' });
			last().drop(withBye ? undefined : byeCloseCode('restart'));
			// Either way the page hears one bye: a match on it must know the server stopped.
			expect(got.slice(heard)).toEqual([{ t: 'bye', reason: 'restart' }]);
			expect(connection.status).toBe('waiting');
			const before = sockets.length;
			pass(RESTART_RETRY_MS * 0.75 - 1);
			expect(sockets.length).toBe(before);
			pass(RESTART_RETRY_MS * 0.5 + 1);
			expect(sockets.length).toBe(before + 1);
			// The next copy is not up yet: the tries go on from the first.
			last().drop();
			pass(BACKOFF_MS[0] * 0.75 - 1);
			expect(sockets.length).toBe(before + 1);
			pass(BACKOFF_MS[0] * 0.5 + 1);
			expect(sockets.length).toBe(before + 2);
			last().open();
			last().say(hi);
			expect(connection.status).toBe('on');
		}
		// Any bye's close code counts without its message: another window took this one's place.
		last().drop(byeCloseCode('replaced'));
		expect(connection.status).toBe('elsewhere');
	});

	it('waits for another name after a refused one, and a minute for a full world', () => {
		const { connection, sockets, last, pass } = setup();
		connection.start('g'.repeat(22), 'X');
		last().open();
		last().say({ t: 'bye', reason: 'name' });
		last().drop();
		expect(connection.status).toBe('refused');
		const before = sockets.length;
		pass(60_000);
		expect(sockets.length).toBe(before);
		connection.start('g'.repeat(22), 'Xavier');
		expect(sockets.length).toBe(before + 1);
		last().open();
		last().say({ t: 'bye', reason: 'full' });
		last().drop();
		expect(connection.status).toBe('waiting');
		const now = sockets.length;
		pass(FULL_RETRY_MS * 0.9);
		expect(sockets.length).toBe(now);
		pass(FULL_RETRY_MS * 0.2);
		expect(sockets.length).toBe(now + 1);
	});

	it('is out of date when the server speaks a newer version, and waits out an older one', () => {
		const newer = setup();
		newer.connection.start('g'.repeat(22), 'Ada');
		newer.last().open();
		newer.last().say({ t: 'refresh', v: PROTOCOL_VERSION + 1 });
		newer.last().drop();
		expect(newer.connection.status).toBe('outdated');
		const older = setup();
		older.connection.start('g'.repeat(22), 'Ada');
		older.last().open();
		older.last().say({ t: 'refresh', v: PROTOCOL_VERSION - 1 });
		older.last().drop();
		expect(older.connection.status).toBe('waiting');
	});

	it('reads a whole roster of fifty of the longest names, longer than any message it sends', () => {
		const { connection, last, got } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		last().say(hi);
		const roster: ServerMessage = {
			t: 'roster',
			world: 1,
			land: 'nordland',
			players: Array.from({ length: MAX_ROSTER }, (_, i) => ({
				pid: `pid${String(i).padStart(9, '0')}`,
				name: '𝐀'.repeat(MAX_WIRE_NAME / 2),
				bearing: i % BEARINGS,
				steps: 400_000,
				busy: 'explore' as const
			}))
		};
		expect(JSON.stringify(roster).length).toBeGreaterThan(MAX_MESSAGE_BYTES);
		last().say(roster);
		expect(got.at(-1)).toEqual(roster);
	});

	it('never throws: no WebSocket at all, junk from the server, a send on a closed socket', () => {
		const broken = setup({ failToOpen: true });
		expect(() => broken.connection.start('g'.repeat(22), 'Ada')).not.toThrow();
		expect(broken.connection.status).toBe('waiting');
		expect(() => broken.pass(120_000)).not.toThrow();
		const { connection, last, got } = setup();
		connection.start('g'.repeat(22), 'Ada');
		last().open();
		for (const junk of ['nope', '{"t":"peer"}', '[]', 'null', JSON.stringify({ t: 'hi', v: 1 })]) {
			expect(() => last().say(junk)).not.toThrow();
		}
		expect(got).toEqual([]);
		last().say(hi);
		last().readyState = 3;
		expect(() => connection.where(where(5))).not.toThrow();
		expect(connection.find('abcdef123')).toBe(true);
	});

	it('closes and forgets on stop, and a late close of the old socket changes nothing', () => {
		const { connection, sockets, last, pass } = setup();
		connection.start('g'.repeat(22), 'Ada');
		const first = last();
		first.open();
		first.say(hi);
		connection.stop();
		expect(first.closed).toBe(true);
		expect(connection.status).toBe('off');
		first.drop();
		pass(120_000);
		expect(sockets.length).toBe(1);
		expect(connection.find('abcdef123')).toBe(false);
	});

	it("finds the socket at /api/ws on the page's own host, wss on https", () => {
		expect(presenceUrl('http://localhost:5191/?debug')).toBe('ws://localhost:5191/api/ws');
		expect(presenceUrl('https://animath.example/')).toBe('wss://animath.example/api/ws');
	});
});
