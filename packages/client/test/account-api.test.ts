import type { SaveWrite } from '@mathgame/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	SessionCheck,
	acceptWelcome,
	accountSaveServer,
	accountsReady,
	changePassword,
	getAccountSave,
	homeAccounts,
	keepGame,
	login,
	loginAtHome,
	logout,
	lookAtWelcome,
	register,
	renameAccount,
	whoAmI,
	type SessionAnswer
} from '../src/account/api';

/**
 * The account client decides only from the API's own answers (#60): a status
 * with the API's JSON error, never a status alone. And the
 * account's save goes to the server only once the session is known to be this
 * page's account: the cookie names whichever account every save request reaches.
 */

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

type Answer = { status: number; json?: unknown; html?: string } | 'network error';
const page = '<html><body>You are about to visit…</body></html>';

function reply(a: Answer): Response {
	if (a === 'network error') throw new TypeError('Failed to fetch');
	if (a.html !== undefined) {
		return new Response(a.html, { status: a.status, headers: { 'content-type': 'text/html' } });
	}
	return new Response(JSON.stringify(a.json ?? null), {
		status: a.status,
		headers: { 'content-type': 'application/json' }
	});
}

/** Answer every request with `a`, and keep the requests. */
function answer(a: Answer): { url: string; init: RequestInit | undefined }[] {
	const seen: { url: string; init: RequestInit | undefined }[] = [];
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		seen.push({ url, init });
		return reply(a);
	});
	return seen;
}

/** Answer by path: `/api/account/me` and the rest each their own. */
function route(answers: Record<string, Answer>): string[] {
	const seen: string[] = [];
	vi.stubGlobal('fetch', async (url: string) => {
		seen.push(url);
		const a = answers[url];
		if (!a) throw new Error(`unexpected request to ${url}`);
		return reply(a);
	});
	return seen;
}

/** What `promise` has come to so far: `undefined` while it still waits. */
function sofar<T>(promise: Promise<T>): () => T | undefined {
	let value: T | undefined;
	void promise.then((v) => (value = v));
	return () => value;
}

const doc = { version: 2, home: 7, world: 7, lineage: 'l', seq: 2 } as unknown as SaveWrite;

describe('register', () => {
	const cases: [string, Answer, unknown][] = [
		[
			'201 and the name',
			{ status: 201, json: { user: { name: 'Ida' } } },
			{ kind: 'registered', name: 'Ida' }
		],
		["201 and a tunnel's page", { status: 201, html: page }, { kind: 'offline' }],
		[
			'400 bad name',
			{ status: 400, json: { error: 'bad name', reason: 'rude' } },
			{ kind: 'bad-name', reason: 'rude' }
		],
		[
			'400 bad password',
			{ status: 400, json: { error: 'bad password', reason: 'short' } },
			{ kind: 'bad-password', reason: 'short' }
		],
		['409 name taken', { status: 409, json: { error: 'name taken' } }, { kind: 'taken' }],
		[
			'429 and how long',
			{ status: 429, json: { error: 'too many tries', retryAfter: 120 } },
			{ kind: 'too-many', retryAfter: 120 }
		],
		[
			'400 bad save',
			{ status: 400, json: { error: 'bad save', detail: 'x' } },
			{ kind: 'refused' }
		],
		['403 wrong origin', { status: 403, json: { error: 'wrong origin' } }, { kind: 'refused' }],
		["429 and a proxy's page", { status: 429, html: page }, { kind: 'offline' }],
		['502', { status: 502, html: page }, { kind: 'offline' }],
		['no answer', 'network error', { kind: 'offline' }]
	];
	for (const [what, a, outcome] of cases) {
		it(`${what} → ${JSON.stringify(outcome)}`, async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {});
			const seen = answer(a);
			expect(await register('Ida', 'blåbær', doc)).toEqual(outcome);
			expect(seen[0]?.url).toBe('/api/account/register');
			expect(seen[0]?.init?.method).toBe('POST');
			expect(new Headers(seen[0]?.init?.headers).get('content-type')).toBe('application/json');
			expect(JSON.parse(String(seen[0]?.init?.body))).toEqual({
				name: 'Ida',
				password: 'blåbær',
				save: doc
			});
		});
	}
});

describe('login and logout', () => {
	const cases: [string, Answer, unknown][] = [
		[
			'200 and the name',
			{ status: 200, json: { user: { name: 'Ida' } } },
			{ kind: 'logged-in', name: 'Ida' }
		],
		[
			'401 wrong name or password',
			{ status: 401, json: { error: 'wrong name or password' } },
			{ kind: 'wrong' }
		],
		["401 and a proxy's page", { status: 401, html: page }, { kind: 'offline' }],
		[
			'429 without a wait',
			{ status: 429, json: { error: 'too many tries' } },
			{ kind: 'too-many', retryAfter: 60 }
		],
		['no answer', 'network error', { kind: 'offline' }]
	];
	for (const [what, a, outcome] of cases) {
		it(`login: ${what} → ${JSON.stringify(outcome)}`, async () => {
			answer(a);
			expect(await login('ida', 'blåbær')).toEqual(outcome);
		});
	}

	it('logout is done only on the API’s own { ok: true }', async () => {
		answer({ status: 200, json: { ok: true } });
		expect(await logout('Ida')).toBe('done');
		answer({ status: 200, html: page });
		expect(await logout('Ida')).toBe('offline');
		answer('network error');
		expect(await logout('Ida')).toBe('offline');
	});
});

describe('a guest game kept with the account', () => {
	it('is sent as it is, naming its account, and is kept only on the API’s own { ok: true }', async () => {
		const seen = answer({ status: 200, json: { ok: true } });
		const guest = { version: 6, lineage: 'guest', seq: 3, name: 'Pip' };
		expect(await keepGame('Søren', guest)).toBe(true);
		expect(seen).toHaveLength(1);
		expect(seen[0]!.url).toBe('/api/account/keep');
		expect(seen[0]!.init?.method).toBe('POST');
		const headers = new Headers(seen[0]!.init?.headers);
		expect(headers.get('x-animath-account')).toBe('S%C3%B8ren');
		expect(headers.get('content-type')).toBe('application/json');
		expect(JSON.parse(String(seen[0]!.init?.body))).toEqual(guest);
	});

	it.each<[string, Answer]>([
		["200 and a proxy's page", { status: 200, html: page }],
		['200 without ok', { status: 200, json: {} }],
		['401 not logged in', { status: 401, json: { error: 'not logged in' } }],
		['401 account renamed', { status: 401, json: { error: 'account renamed', name: 'Bo' } }],
		['429 too many tries', { status: 429, json: { error: 'too many tries', retryAfter: 9 } }],
		['503 a newer build’s', { status: 503, json: { error: 'this save is newer' } }],
		['no answer', 'network error']
	])('%s is not kept', async (_, a) => {
		answer(a);
		expect(await keepGame('Ida', doc)).toBe(false);
	});

	it('a refusal (400, 413) is not kept, and is said to developers once', async () => {
		const said = vi.spyOn(console, 'error').mockImplementation(() => {});
		answer({ status: 400, json: { error: 'bad save', detail: 'party must be a list' } });
		expect(await keepGame('Ida', doc)).toBe(false);
		answer({ status: 413, json: { error: 'body is bigger than 1048576 bytes' } });
		expect(await keepGame('Ida', doc)).toBe(false);
		expect(said).toHaveBeenCalledTimes(2);
	});
});

describe('a welcome link', () => {
	it('is looked at with its token in a header, never in the path, and names its account only on the API’s own answer', async () => {
		const seen = answer({ status: 200, json: { name: 'Aslak' } });
		expect(await lookAtWelcome('ab_c-d')).toEqual({ kind: 'live', name: 'Aslak' });
		expect(seen[0]?.url).toBe('/api/account/welcome');
		expect(new Headers(seen[0]?.init?.headers).get('x-animath-welcome')).toBe('ab_c-d');
		// Too many looks from here: said so, with the wait, never as a server out of reach.
		answer({ status: 429, json: { error: 'too many tries', retryAfter: 300 } });
		expect(await lookAtWelcome('token')).toEqual({ kind: 'too-many', retryAfter: 300 });
		const cases: [Answer, unknown][] = [
			[
				{ status: 410, json: { error: 'link used' } },
				{ kind: 'gone', why: 'used' }
			],
			[
				{ status: 410, json: { error: 'link expired' } },
				{ kind: 'gone', why: 'expired' }
			],
			[
				{ status: 404, json: { error: 'no such link' } },
				{ kind: 'gone', why: 'unknown' }
			],
			// The API's own 404 for a path it has not got (an older server) is no answer.
			[{ status: 404, json: { error: 'not found' } }, { kind: 'offline' }],
			[{ status: 410, html: page }, { kind: 'offline' }],
			[{ status: 200, json: { name: '' } }, { kind: 'offline' }],
			[{ status: 429, html: page }, { kind: 'offline' }],
			['network error', { kind: 'offline' }]
		];
		for (const [a, outcome] of cases) {
			answer(a);
			expect(await lookAtWelcome('token'), JSON.stringify(a)).toEqual(outcome);
		}
	});

	it('is used with the password picked, and brings the account’s save back', async () => {
		const save = { version: 2, seq: 24614 };
		const seen = answer({ status: 200, json: { user: { name: 'Aslak' }, save } });
		expect(await acceptWelcome('token', 'blåbær')).toEqual({
			kind: 'welcomed',
			name: 'Aslak',
			save
		});
		expect(seen[0]?.url).toBe('/api/account/welcome');
		expect(seen[0]?.init?.method).toBe('POST');
		expect(JSON.parse(String(seen[0]?.init?.body))).toEqual({
			token: 'token',
			password: 'blåbær'
		});
		const cases: [Answer, unknown][] = [
			[
				{ status: 200, json: { user: { name: 'Aslak' }, save: null } },
				{ kind: 'welcomed', name: 'Aslak', save: null }
			],
			[{ status: 200, json: { user: { name: 'Aslak' } } }, { kind: 'offline' }],
			[
				{ status: 410, json: { error: 'link used' } },
				{ kind: 'gone', why: 'used' }
			],
			[
				{ status: 410, json: { error: 'link expired' } },
				{ kind: 'gone', why: 'expired' }
			],
			[
				{ status: 404, json: { error: 'no such link' } },
				{ kind: 'gone', why: 'unknown' }
			],
			[
				{ status: 400, json: { error: 'bad password', reason: 'short' } },
				{ kind: 'bad-password', reason: 'short' }
			],
			[
				{ status: 429, json: { error: 'too many tries', retryAfter: 90 } },
				{ kind: 'too-many', retryAfter: 90 }
			],
			[{ status: 200, html: page }, { kind: 'offline' }],
			['network error', { kind: 'offline' }]
		];
		for (const [a, outcome] of cases) {
			answer(a);
			expect(await acceptWelcome('token', 'blåbær'), JSON.stringify(a)).toEqual(outcome);
		}
		vi.spyOn(console, 'error').mockImplementation(() => {});
		answer({ status: 403, json: { error: 'wrong origin' } });
		expect(await acceptWelcome('token', 'blåbær')).toEqual({ kind: 'refused' });
	});
});

describe('whoAmI', () => {
	it('names the account, or nobody, and anything else is no answer', async () => {
		answer({ status: 200, json: { user: { name: 'Ida', home: true } } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: 'Ida', home: true, renamed: false });
		// Only `true` is the account's own browser: an older server says nothing of it.
		answer({ status: 200, json: { user: { name: 'Ida' } } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: 'Ida', home: false, renamed: false });
		answer({ status: 200, json: { user: { name: 'Ida', home: 'yes' } } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: 'Ida', home: false, renamed: false });
		// The name the page plays was this account's before: it is called this now.
		answer({ status: 200, json: { user: { name: 'Ida', home: false, renamed: true } } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: 'Ida', home: false, renamed: true });
		answer({ status: 200, json: { user: { name: 'Ida', renamed: 'yes' } } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: 'Ida', home: false, renamed: false });
		answer({ status: 200, json: { user: null } });
		expect(await whoAmI()).toEqual({ kind: 'user', name: null, home: false, renamed: false });
		answer({ status: 200, html: page });
		expect(await whoAmI()).toEqual({ kind: 'offline' });
		answer({ status: 500, json: { error: 'x' } });
		expect(await whoAmI()).toEqual({ kind: 'offline' });
	});
});

describe('accountsReady', () => {
	it("is yes only on the API's own { ready: true }: no answer is a no", async () => {
		const seen = answer({ status: 200, json: { ready: true } });
		expect(await accountsReady()).toBe(true);
		expect(seen.map((r) => r.url)).toEqual(['/api/account/ready']);
		for (const a of [
			{ status: 200, json: { ready: false } },
			{ status: 200, json: { ready: 'true' } },
			{ status: 200, json: null },
			{ status: 200, html: page },
			{ status: 502, html: page },
			{ status: 503, json: { ready: true } },
			'network error'
		] as const) {
			answer(a);
			expect(await accountsReady(), JSON.stringify(a)).toBe(false);
		}
	});
});

describe('SessionCheck', () => {
	it("is live only when the cookie names this page's account, however its name is typed", async () => {
		for (const [said, expected] of [
			[{ user: { name: 'IDA' } }, 'live'],
			[{ user: { name: 'Bo' } }, 'ended'],
			[{ user: null }, 'ended']
		] as const) {
			answer({ status: 200, json: said });
			expect(await new SessionCheck('Ida').check()).toBe(expected);
		}
	});

	it('asks once, and again only after no answer', async () => {
		const heard: SessionAnswer[] = [];
		const check = new SessionCheck('Ida', (a) => heard.push(a));
		const seen = answer('network error');
		expect(await check.check()).toBe('offline');
		answer({ status: 200, json: { user: { name: 'Ida' } } });
		expect(await check.check()).toBe('live');
		const later = answer({ status: 200, json: { user: null } });
		expect(await check.check()).toBe('live');
		expect(later).toHaveLength(0);
		expect(seen).toHaveLength(1);
		expect(heard).toEqual(['offline', 'live']);
	});

	it('hears that the page plays the account by a name it had before: over, and the new name handed on once', async () => {
		const renamed: string[] = [];
		const seen = answer({ status: 200, json: { user: { name: 'Ella', renamed: true } } });
		const check = new SessionCheck('Ida', undefined, undefined, (name) => renamed.push(name));
		expect(await check.check()).toBe('ended');
		expect(new Headers(seen[0]!.init?.headers).get('x-animath-account')).toBe('Ida');
		check.renamed('Ella');
		expect(renamed).toEqual(['Ella']);
		// Another account entirely is a session over, not a rename.
		answer({ status: 200, json: { user: { name: 'Bo' } } });
		const other = new SessionCheck('Ida', undefined, undefined, (name) => renamed.push(name));
		expect(await other.check()).toBe('ended');
		expect(renamed).toEqual(['Ella']);
	});

	it('tells whether this browser is the account’s own, only for this page’s account', async () => {
		for (const [said, home] of [
			[{ user: { name: 'IDA', home: true } }, true],
			[{ user: { name: 'Ida', home: false } }, false],
			[{ user: { name: 'Ida' } }, false],
			// Another account's own browser is not this one's.
			[{ user: { name: 'Bo', home: true } }, false]
		] as const) {
			const heard: boolean[] = [];
			answer({ status: 200, json: said });
			await new SessionCheck('Ida', (_a, h) => heard.push(h)).check();
			expect(heard, JSON.stringify(said)).toEqual([home]);
		}
	});
});

describe("the account's save, as the autosave's server", () => {
	const me = '/api/account/me';
	const save = '/api/account/save';

	it('sends nothing to the save routes while the session is not this account’s', async () => {
		const seen = route({ [me]: { status: 200, json: { user: { name: 'Bo' } } } });
		const server = accountSaveServer(new SessionCheck('Ida'));
		expect(await server.getSave()).toEqual({ kind: 'logged-out' });
		expect(await server.putSave(doc)).toEqual({ kind: 'logged-out' });
		expect(seen).toEqual([me]);
	});

	it('a save route that says the account has a new name: logged out here, the new name handed on once', async () => {
		const renamed: string[] = [];
		const seen = route({
			[me]: { status: 200, json: { user: { name: 'Ida' } } },
			[save]: { status: 401, json: { error: 'account renamed', name: 'Ella' } }
		});
		const check = new SessionCheck('Ida', undefined, undefined, (name) => renamed.push(name));
		const server = accountSaveServer(check);
		expect(await server.getSave()).toEqual({ kind: 'logged-out' });
		expect(renamed).toEqual(['Ella']);
		// The session is over for this page: nothing more is sent, nor handed on again.
		expect(await server.putSave(doc)).toEqual({ kind: 'logged-out' });
		expect(renamed).toEqual(['Ella']);
		expect(seen).toEqual([me, save]);
		// A PUT that hears it first does the same.
		const later: string[] = [];
		route({
			[me]: { status: 200, json: { user: { name: 'Ida' } } },
			[save]: { status: 401, json: { error: 'account renamed', name: 'Ella' } }
		});
		const put = accountSaveServer(
			new SessionCheck('Ida', undefined, undefined, (name) => later.push(name))
		);
		expect(await put.putSave(doc)).toEqual({ kind: 'logged-out' });
		expect(later).toEqual(['Ella']);
	});

	it('waits out a server it cannot reach, and asks who it is again next time', async () => {
		const seen = route({ [me]: 'network error' });
		const server = accountSaveServer(new SessionCheck('Ida'));
		expect(await server.putSave(doc)).toEqual({ kind: 'offline' });
		expect(await server.getSave()).toEqual({ kind: 'offline' });
		expect(seen).toEqual([me, me]);
	});

	it('keeps only the tile underfoot of what others cleared in a save too big for a closing page, and only then', async () => {
		const bodies: string[] = [];
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			if (url === me) return reply({ status: 200, json: { user: { name: 'Ida' } } });
			bodies.push(String(init?.body));
			return reply({ status: 200, json: { ok: true } });
		});
		const server = accountSaveServer(new SessionCheck('Ida'));
		// The kid stands on tile 1 of the first chunk, someone else's clearing.
		const edits = Array.from({ length: 1000 }, (_, i) => `${i},0:0102`);
		const small = {
			...doc,
			pos: { x: 1, y: 0 },
			shared: [{ land: 'nordland', world: 7, edits }]
		} as unknown as SaveWrite;
		// Letters of two bytes: it is the bytes a browser counts.
		const big = { ...small, notes: 'ø'.repeat(27_000) } as unknown as SaveWrite;
		await server.putSave(small, true);
		await server.putSave(big, true);
		await server.putSave(big);
		const least = { ...big, shared: [{ land: 'nordland', world: 7, edits: ['0,0:01'] }] };
		expect(bodies.map((b) => JSON.parse(b) as unknown)).toEqual([small, least, big]);
	});

	it('sends a save too big for a closing page even so whole and without keepalive, counted in bytes', async () => {
		const sent: { keepalive: boolean | undefined; body: unknown }[] = [];
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			if (url === me) return reply({ status: 200, json: { user: { name: 'Ida' } } });
			sent.push({ keepalive: init?.keepalive, body: JSON.parse(String(init?.body)) });
			return reply({ status: 200, json: { ok: true } });
		});
		const server = accountSaveServer(new SessionCheck('Ida'));
		const edits = ['0,0:0102', '1,0:0102'];
		const of = (notes: string) =>
			({
				...doc,
				pos: { x: 1, y: 0 },
				shared: [{ land: 'nordland', world: 7, edits }],
				notes
			}) as unknown as SaveWrite;
		// As many characters: one byte each, then two.
		const fits = of('o'.repeat(40_000));
		const over = of('ø'.repeat(40_000));
		await server.putSave(fits, true);
		await server.putSave(over, true);
		expect(sent).toEqual([
			{ keepalive: true, body: fits },
			{ keepalive: false, body: over }
		]);
	});

	it('names its account in each request to the save routes and in the logout', async () => {
		const heard: [string, string | null][] = [];
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			heard.push([url, new Headers(init?.headers).get('x-animath-account')]);
			if (url === me) return reply({ status: 200, json: { user: { name: 'Søren' } } });
			return reply({ status: 200, json: init?.method === undefined ? doc : { ok: true } });
		});
		const server = accountSaveServer(new SessionCheck('SØREN'));
		expect(await server.getSave()).toEqual({ kind: 'found', doc });
		expect(await server.putSave(doc)).toEqual({ kind: 'saved' });
		expect(await getAccountSave('søren ')).toEqual({ kind: 'found', doc });
		expect(await logout('Søren')).toBe('done');
		// The name as the page has it: the server keys it by its own Unicode tables. The check
		// names it too, so the server can say it is the account's old name.
		expect(heard).toEqual([
			[me, 'S%C3%98REN'],
			[save, 'S%C3%98REN'],
			[save, 'S%C3%98REN'],
			[save, 's%C3%B8ren%20'],
			['/api/account/logout', 'S%C3%B8ren']
		]);
	});

	// The start-up waits run on vitest's fake clock, stepped to a millisecond either side of
	// the deadline. A bound on the real clock measured the machine too: at a load of 60 a
	// 120 ms wait took 197 ms against a bound of 180 (#108).
	it('start-up waits no longer than it asked, for the check and the save together', async () => {
		vi.useFakeTimers();
		const seen: string[] = [];
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			seen.push(url);
			if (url === me) {
				await new Promise((resolve) => setTimeout(resolve, 100));
				return reply({ status: 200, json: { user: { name: 'Ida' } } });
			}
			// The save never answers: only the abort ends the wait, as with a real fetch.
			return new Promise<Response>((_, reject) =>
				init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))
			);
		});
		const server = accountSaveServer(new SessionCheck('Ida'));
		const got = sofar(server.getSave(120));
		// The check answers at 100 ms, and the save is asked straight after.
		await vi.advanceTimersByTimeAsync(100);
		expect(seen).toEqual([me, save]);
		// 120 ms in all: not 100 for the check and then 120 more for the save.
		await vi.advanceTimersByTimeAsync(19);
		expect(got()).toBeUndefined();
		await vi.advanceTimersByTimeAsync(1);
		expect(got()).toEqual({ kind: 'offline' });
	});

	it('start-up waits no longer than it asked, the session check included', async () => {
		vi.useFakeTimers();
		const seen: string[] = [];
		// Nothing answers, and no request hears its abort: only start-up's own wait ends.
		vi.stubGlobal('fetch', (url: string) => {
			seen.push(url);
			return new Promise<Response>(() => {});
		});
		const server = accountSaveServer(new SessionCheck('Ida'));
		const got = sofar(server.getSave(50));
		await vi.advanceTimersByTimeAsync(49);
		expect(got()).toBeUndefined();
		await vi.advanceTimersByTimeAsync(1);
		expect(got()).toEqual({ kind: 'offline' });
		// With no word on the session, the save is never asked.
		expect(seen).toEqual([me]);
	});
});

describe('the account’s own browser', () => {
	it('logs in by name alone with `home: true` and no password, and tells "not home" apart', async () => {
		const seen = answer({ status: 200, json: { user: { name: 'Ida' } } });
		expect(await loginAtHome('ida')).toEqual({ kind: 'logged-in', name: 'Ida' });
		expect(seen[0]!.url).toBe('/api/account/login');
		expect(JSON.parse(String(seen[0]!.init?.body))).toEqual({ name: 'ida', home: true });
		answer({ status: 401, json: { error: 'not home' } });
		expect(await loginAtHome('ida')).toEqual({ kind: 'not-home' });
		answer({ status: 401, html: page });
		expect(await loginAtHome('ida')).toEqual({ kind: 'offline' });
	});

	it('asks whose own browser this is: names only from the API’s own answer', async () => {
		const seen = answer({ status: 200, json: { names: ['Ida', 'Bo'] } });
		expect(await homeAccounts()).toEqual(['Ida', 'Bo']);
		expect(seen[0]!.url).toBe('/api/account/home');
		for (const a of [
			{ status: 200, json: { names: 'Ida' } },
			{ status: 200, json: { names: ['Ida', 3] } },
			{ status: 200, html: page },
			{ status: 500, json: { names: [] } },
			'network error'
		] as const) {
			answer(a);
			expect(await homeAccounts(), JSON.stringify(a)).toBeNull();
		}
	});

	it('a new password names its account, and each answer is told apart', async () => {
		const seen = answer({ status: 200, json: { ok: true } });
		expect(await changePassword('Ida', 'nyt kodeord')).toEqual({ kind: 'changed' });
		expect(seen[0]!.url).toBe('/api/account/password');
		expect(new Headers(seen[0]!.init?.headers).get('x-animath-account')).toBe('Ida');
		expect(JSON.parse(String(seen[0]!.init?.body))).toEqual({ password: 'nyt kodeord' });
		const cases: [Answer, unknown][] = [
			[
				{ status: 400, json: { error: 'bad password', reason: 'short' } },
				{ kind: 'bad-password', reason: 'short' }
			],
			[{ status: 403, json: { error: 'not home' } }, { kind: 'not-home' }],
			[{ status: 403, json: { error: 'wrong password' } }, { kind: 'wrong' }],
			[{ status: 401, json: { error: 'not logged in' } }, { kind: 'logged-out' }],
			[
				{ status: 401, json: { error: 'account renamed', name: 'Ella' } },
				{ kind: 'renamed', name: 'Ella' }
			],
			// A rename that names no account it is now: an answer the page cannot act on.
			[{ status: 401, json: { error: 'account renamed' } }, { kind: 'refused' }],
			[
				{ status: 429, json: { error: 'too many tries', retryAfter: 30 } },
				{ kind: 'too-many', retryAfter: 30 }
			],
			[{ status: 200, html: page }, { kind: 'offline' }],
			['network error', { kind: 'offline' }]
		];
		for (const [a, outcome] of cases) {
			answer(a);
			expect(await changePassword('Ida', 'nyt kodeord'), JSON.stringify(a)).toEqual(outcome);
		}
		// Away from home, the password now goes along.
		const away = answer({ status: 200, json: { ok: true } });
		await changePassword('Ida', 'nyt kodeord', 'gammel kode');
		expect(JSON.parse(String(away[0]!.init?.body))).toEqual({
			password: 'nyt kodeord',
			current: 'gammel kode'
		});
	});

	it('a new name names its account, sends the password only when given, and each answer is told apart', async () => {
		const seen = answer({ status: 200, json: { user: { name: 'Ella' } } });
		expect(await renameAccount('Ida', 'ella')).toEqual({ kind: 'renamed', name: 'Ella' });
		expect(seen[0]!.url).toBe('/api/account/name');
		expect(new Headers(seen[0]!.init?.headers).get('x-animath-account')).toBe('Ida');
		expect(JSON.parse(String(seen[0]!.init?.body))).toEqual({ name: 'ella' });
		const away = answer({ status: 200, json: { user: { name: 'Ella' } } });
		await renameAccount('Ida', 'Ella', 'gammel kode');
		expect(JSON.parse(String(away[0]!.init?.body))).toEqual({
			name: 'Ella',
			password: 'gammel kode'
		});
		const cases: [Answer, unknown][] = [
			[
				{ status: 400, json: { error: 'bad name', reason: 'short' } },
				{ kind: 'bad-name', reason: 'short' }
			],
			[{ status: 400, json: { error: 'bad name', reason: 'odd' } }, { kind: 'refused' }],
			[{ status: 409, json: { error: 'name taken' } }, { kind: 'taken' }],
			[{ status: 403, json: { error: 'not home' } }, { kind: 'not-home' }],
			[{ status: 403, json: { error: 'wrong password' } }, { kind: 'wrong' }],
			[{ status: 401, json: { error: 'not logged in' } }, { kind: 'logged-out' }],
			[
				{ status: 401, json: { error: 'account renamed', name: 'Bo' } },
				{ kind: 'renamed-before', name: 'Bo' }
			],
			[
				{ status: 429, json: { error: 'too many tries', retryAfter: 600 } },
				{ kind: 'too-many', retryAfter: 600 }
			],
			// A 200 that names no account is no answer.
			[{ status: 200, json: { user: null } }, { kind: 'offline' }],
			[{ status: 200, html: page }, { kind: 'offline' }],
			[{ status: 409, html: page }, { kind: 'offline' }],
			['network error', { kind: 'offline' }]
		];
		for (const [a, outcome] of cases) {
			answer(a);
			expect(await renameAccount('Ida', 'Ella'), JSON.stringify(a)).toEqual(outcome);
		}
	});
});
