import {
	ALL_PUZZLE_KINDS,
	ALL_PUZZLE_TOPICS,
	ANIMALS,
	BADGE_IDS,
	LADDER_VERSION,
	LAND_IDS,
	MAX_CHEST_MARKS,
	MAX_WORLDS_KEPT,
	SKINS,
	SKIN_IDS,
	SKIN_SLOTS,
	shopFor,
	CHARTS_BUDGET,
	Chart,
	EDITS_BUDGET,
	fitCharts,
	MAX_NICKNAME_LENGTH,
	MAX_SAVE_DEPTH,
	SAVE_VERSION,
	WORLD_ONE_SEED,
	WorldEdits,
	nameKey,
	normalizeNickname,
	type SaveWrite
} from '@mathgame/engine';
import { eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { holdNames } from '../src/accounts.js';
import { createApp } from '../src/app.js';
import { db, pool } from '../src/db/index.js';
import {
	accountSaveBackups,
	accountSaves,
	formerNames,
	sessions,
	users
} from '../src/db/schema.js';
import { HOME_COOKIE } from '../src/home.js';
import { hashPassword } from '../src/passwords.js';
import type { AccountLimits } from '../src/rate-limit.js';
import {
	ACCOUNT_BACKUP_BYTES,
	SAVE_FROM_NEWER_BUILD,
	SAVE_MAX_BYTES,
	STORED_FROM_NEWER_BUILD,
	keepAccountGame,
	writeAccountSave
} from '../src/save.js';
import {
	MAX_SESSIONS_PER_USER,
	SESSION_COOKIE,
	createSession,
	SESSION_DAYS,
	sessionUser,
	sessionUserFromCookieHeader
} from '../src/sessions.js';

// Integration tests for the account routes: the real app, the real driver,
// the test database. Each test makes its own accounts under names no other
// test (or test file) uses, so tests share no rows. The rate limits are
// tested with an app of their own; every other app here has limits too high
// to reach.

afterAll(() => pool.end());

// Every register and login hashes a password with scrypt at its real cost:
// about 150 ms a hash at a load average of 14 (2026-09-27), and 2–4 times
// that with other worktrees' browsers drawing. A test here hashes up to eight
// times (the rate limits: a wrong password is a hash too): up to 2.0 s alone
// at a load average of 12 to 30 (2026-09-28), and up to ten times its run
// alone at 150, so the file's tests get 90 s.
vi.setConfig({ testTimeout: 90_000 });

const ROOMY = { limit: 100_000, windowMs: 60_000, maxKeys: 100_000 };
const NO_LIMITS: AccountLimits = {
	loginPerIp: ROOMY,
	loginFailuresPerNameFromIp: ROOMY,
	loginFailuresPerName: ROOMY,
	registerPerIp: ROOMY,
	registerPerName: ROOMY,
	savesPerAccount: ROOMY,
	renamesPerAccount: ROOMY,
	welcomePerIp: ROOMY
};

const app = createApp({ limits: NO_LIMITS });

let counter = 0;
/** A name no other test uses: letters and digits, well inside 2–16 characters. */
function freshName(): string {
	counter++;
	return `Acc${process.pid % 1000}x${counter}`;
}

/** The session's `Set-Cookie` in an answer, if it has one. */
function sessionCookieSent(res: Response): string | undefined {
	return res.headers.getSetCookie().find((set) => set.startsWith(`${SESSION_COOKIE}=`));
}

/**
 * A browser: one cookie jar, which follows every Set-Cookie it is sent, and
 * the account its page plays (logged in or registered here), which it names
 * in `x-animath-account` on the save routes and on logout, as the game does.
 */
class Browser {
	cookie: string | null = null;
	/** The home cookie's key (`home.ts`): sent only to the account routes, as this jar's requests all are. */
	home: string | null = null;
	account: string | null = null;
	constructor(
		readonly target = app,
		readonly headers: Record<string, string> = {}
	) {}

	async request(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
		const headers: Record<string, string> = { ...this.headers, ...extra };
		if (body !== undefined && !('content-type' in headers)) {
			headers['content-type'] = 'application/json';
		}
		const jar = [
			...(this.cookie ? [`${SESSION_COOKIE}=${this.cookie}`] : []),
			...(this.home ? [`${HOME_COOKIE}=${this.home}`] : [])
		];
		if (jar.length > 0 && !('cookie' in headers)) headers.cookie = jar.join('; ');
		const res = await this.target.request(`/api/account${path}`, {
			method,
			headers,
			body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
		});
		for (const set of res.headers.getSetCookie()) {
			const value = /^[^=]*=([^;]*)/.exec(set)?.[1] ?? '';
			const kept = /Max-Age=0/i.test(set) || value === '' ? null : value;
			if (set.startsWith(`${SESSION_COOKIE}=`)) this.cookie = kept;
			else if (set.startsWith(`${HOME_COOKIE}=`)) this.home = kept;
		}
		return res;
	}

	/** The account's name as the server answered it, as a page keeps it (`logInHere(result.name)`). */
	private async answered(res: Response): Promise<string> {
		const body = (await res.clone().json()) as { user: { name: string } };
		return body.user.name;
	}

	/** The header naming the account the page plays, when it plays one. */
	named(extra: Record<string, string> = {}): Record<string, string> {
		if (this.account === null) return extra;
		return { 'x-animath-account': encodeURIComponent(this.account), ...extra };
	}

	async register(name: string, password = 'secret', save?: unknown) {
		const res = await this.request(
			'POST',
			'/register',
			save === undefined ? { name, password } : { name, password, save }
		);
		if (res.status === 201) this.account = await this.answered(res);
		return res;
	}
	async login(name: string, password = 'secret') {
		const res = await this.request('POST', '/login', { name, password });
		if (res.status === 200) this.account = await this.answered(res);
		return res;
	}
	async logout() {
		const res = await this.request('POST', '/logout', {}, this.named());
		if (res.status === 200) this.account = null;
		return res;
	}
	async me(extra: Record<string, string> = {}): Promise<unknown> {
		return (await this.request('GET', '/me', undefined, extra)).json();
	}
	/** A new name for the account the page plays; `password` away from its own browser. */
	async rename(name: string, password?: string) {
		const res = await this.request(
			'POST',
			'/name',
			password === undefined ? { name } : { name, password },
			this.named()
		);
		if (res.status === 200) this.account = await this.answered(res);
		return res;
	}
	/** A new password; `current`, the password now, away from the account's own browser. */
	newPassword(password: string, current?: string) {
		return this.request(
			'POST',
			'/password',
			current === undefined ? { password } : { password, current },
			this.named()
		);
	}
	getSave() {
		return this.request('GET', '/save', undefined, this.named());
	}
	putSave(doc: unknown, extra: Record<string, string> = {}) {
		return this.request('PUT', '/save', doc, this.named(extra));
	}
	/** The guest game the password gate passed over, for the account to keep. */
	keep(doc: unknown, extra: Record<string, string> = {}) {
		return this.request('POST', '/keep', doc, this.named(extra));
	}
}

/** A browser logged in to a new account. */
async function account(save?: unknown): Promise<{ browser: Browser; name: string }> {
	const browser = new Browser();
	const name = freshName();
	const res = await browser.register(name, 'secret', save);
	expect(res.status).toBe(201);
	return { browser, name };
}

function doc(seq: number, lineage = 'game-a', overrides: Record<string, unknown> = {}) {
	return {
		version: SAVE_VERSION,
		home: 7,
		world: 7,
		pos: { x: -7, y: 3 },
		facing: 'left',
		steps: 40 + seq,
		visits: 1,
		lineage,
		seq,
		party: [{ id: 'a1', speciesId: 'squirrel', hp: 11, nickname: 'Nutkin' }],
		...overrides
	};
}

function animal(i: number, overrides: Record<string, unknown> = {}) {
	return { id: `a${i}`, speciesId: 'squirrel', hp: 10 + i, ...overrides };
}

/** The same save as an older build wrote it, before numbered worlds: version 1, in World 1. */
function docV1(seq: number, lineage = 'game-a', overrides: Record<string, unknown> = {}) {
	const { home: _home, world: _world, ...rest } = doc(seq, lineage);
	return { ...rest, version: 1, seed: WORLD_ONE_SEED, ...overrides };
}

/** `levels` lists, each the only thing in the one around it: `[[[]]]` is 3. */
function lists(levels: number): unknown {
	let v: unknown = [];
	for (let i = 1; i < levels; i++) v = [v];
	return v;
}

/**
 * JSON text nested `levels` deep, as any client can send it: lists, which the
 * engine's check once went down one call a level until it threw, and objects
 * under the key "0", which V8's `JSON.stringify` throws on from a few
 * thousand deep (so the test sends text: it could not stringify one either).
 */
function nestedTexts(levels: number): string[] {
	return [
		'['.repeat(levels) + ']'.repeat(levels),
		'{"0":'.repeat(levels - 1) + '{}' + '}'.repeat(levels - 1)
	];
}

/** The text of `save` with a field `deep` whose value is the JSON text `deep`. */
function withDeep(save: Record<string, unknown>, deep: string): string {
	return `${JSON.stringify(save).slice(0, -1)},"deep":${deep}}`;
}

/** The account's save row, as stored, or null. */
async function storedSave(name: string): Promise<unknown> {
	const user = await userRow(name);
	const [row] = await db.select().from(accountSaves).where(eq(accountSaves.userId, user!.id));
	return row?.data ?? null;
}

/** Puts `data` in the account's save row directly, as another build of the server would have. */
async function storeDirectly(name: string, data: unknown): Promise<void> {
	const user = await userRow(name);
	await db
		.insert(accountSaves)
		.values({ userId: user!.id, data, seq: 0 })
		.onConflictDoUpdate({ target: accountSaves.userId, set: { data } });
}

/** What the account's set-asides hold, oldest first. */
async function keptAside(name: string) {
	const user = await userRow(name);
	return db
		.select({ data: accountSaveBackups.data, reason: accountSaveBackups.reason })
		.from(accountSaveBackups)
		.where(eq(accountSaveBackups.userId, user!.id))
		.orderBy(accountSaveBackups.id);
}

/**
 * Saves a newer build wrote, as this build sees them: a later version, a
 * species this build does not have, and a battle in a realm it does not have
 * (ids no catalog here has).
 */
const NEWER_DOCS = [
	doc(4, 'game-a', { version: SAVE_VERSION + 1 }),
	doc(4, 'game-a', { party: [{ id: 'a1', speciesId: 'later-species', hp: 11 }] }),
	doc(4, 'game-a', { battle: { realm: 'later-realm' } })
];

async function userRow(name: string) {
	const [row] = await db.select().from(users).where(eq(users.name, name));
	return row;
}

async function sessionRows(name: string) {
	const user = await userRow(name);
	return db.select().from(sessions).where(eq(sessions.userId, user!.id));
}

function sha256(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('register', () => {
	it('makes the account, logs the browser in and answers with the name', async () => {
		const browser = new Browser();
		const name = freshName();
		const res = await browser.register(name);
		expect(res.status).toBe(201);
		expect(await res.json()).toEqual({ user: { name } });
		expect(browser.cookie).toMatch(/^[A-Za-z0-9_-]{43}$/);
		// The browser it was made in is its own.
		expect(await browser.me()).toEqual({ user: { name, home: true } });
	});

	it('sets an HttpOnly, SameSite=Lax cookie for a year, not Secure in development', async () => {
		const res = await new Browser().register(freshName());
		const cookie = res.headers.get('set-cookie')!;
		expect(cookie).toMatch(/HttpOnly/);
		expect(cookie).toMatch(/SameSite=Lax/);
		expect(cookie).toMatch(/Path=\//);
		expect(cookie).toMatch(new RegExp(`Max-Age=${SESSION_DAYS * 86400}`));
		expect(cookie).not.toMatch(/Secure/);
	});

	it('stores a salted scrypt hash, never the password, and only a hash of the session token', async () => {
		const a = new Browser();
		const b = new Browser();
		const nameA = freshName();
		const nameB = freshName();
		await a.register(nameA, 'same password');
		await b.register(nameB, 'same password');
		const rowA = await userRow(nameA);
		const rowB = await userRow(nameB);
		expect(rowA!.passwordHash).toMatch(
			/^\$scrypt\$ln=\d+,r=\d+,p=\d+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/
		);
		expect(rowA!.passwordHash).not.toContain('same password');
		expect(rowA!.passwordHash).not.toBe(rowB!.passwordHash);
		const [session] = await sessionRows(nameA);
		expect(session!.tokenHash).toBe(sha256(a.cookie!));
		const stored = JSON.stringify(await db.select().from(sessions));
		expect(stored).not.toContain(a.cookie!);
	});

	it('keeps the guest game it carries as the account save, verbatim', async () => {
		const guest = doc(17, 'guest-game', { tokens: 3, items: ['axe'], extra: { kept: true } });
		const { browser, name } = await account(guest);
		const res = await browser.getSave();
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual(guest);
		const user = await userRow(name);
		const [row] = await db.select().from(accountSaves).where(eq(accountSaves.userId, user!.id));
		expect(row!.seq).toBe(17);
	});

	it('makes no account at all when the guest game it carries is not a valid save', async () => {
		const browser = new Browser();
		const name = freshName();
		const res = await browser.register(name, 'secret', { ...doc(1), seq: 0 });
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: 'bad save', detail: 'seq must be 1 or more' });
		expect(browser.cookie).toBeNull();
		expect(await userRow(name)).toBeUndefined();
		expect((await browser.register(name)).status).toBe(201);
	});

	it('refuses a guest game nested deeper than a save can be with a 400, never a 500, and makes nothing', async () => {
		for (const deep of nestedTexts(100_000)) {
			const browser = new Browser();
			const name = freshName();
			const save = withDeep(doc(1, 'guest-game'), deep);
			const res = await browser.request(
				'POST',
				'/register',
				`{"name":${JSON.stringify(name)},"password":"secret","save":${save}}`
			);
			expect(res.status).toBe(400);
			const answer = (await res.json()) as { error: string; detail: string };
			expect(answer.error).toBe('bad save');
			expect(answer.detail).toMatch(/^deep\S* is nested more than 64 levels deep$/);
			expect(browser.cookie).toBeNull();
			expect(await userRow(name)).toBeUndefined();
		}
		// At the limit a guest game is a save like any other, kept as sent; a level more is not.
		const atLimit = doc(1, 'guest-game', { deep: lists(MAX_SAVE_DEPTH - 1) });
		const { browser } = await account(atLimit);
		expect(await (await browser.getSave()).json()).toEqual(atLimit);
		const past = doc(1, 'guest-game', { deep: lists(MAX_SAVE_DEPTH) });
		expect((await new Browser().register(freshName(), 'secret', past)).status).toBe(400);
	});

	it('refuses a name that is taken, whatever its case, spacing or way of writing a letter', async () => {
		const owner = new Browser();
		expect((await owner.register('Åse Marie')).status).toBe(201);
		for (const taken of ['Åse Marie', 'åse marie', 'ÅSE MARIE', '  Åse Marie ', 'Åse Marie']) {
			const res = await new Browser().register(taken);
			expect(res.status, taken).toBe(409);
			expect(await res.json()).toEqual({ error: 'name taken' });
		}
		// The name is kept as the rules give it: trimmed, and NFC.
		const other = new Browser();
		expect((await other.register('  Bjørn Ole  ')).status).toBe(201);
		expect(await other.me()).toEqual({ user: { name: 'Bjørn Ole', home: true } });
	});

	it("refuses a name the engine's nameKey folds onto a taken one: ß and ss, full-width letters", async () => {
		expect((await new Browser().register('Straße')).status).toBe(201);
		for (const taken of ['STRASSE', 'strasse', 'Strasse']) {
			expect((await new Browser().register(taken)).status, taken).toBe(409);
		}
		expect((await new Browser().register('Ｖｉｇｇｏ')).status).toBe(201);
		expect((await new Browser().register('viggo')).status).toBe(409);
		expect((await new Browser().login('VIGGO')).status).toBe(200);
	});

	it('keys every account by what nameKey gives today, so a change to it needs a migration', () => {
		// users.name_key holds nameKey(name) as it was when each account was made.
		// If this fails, nameKey has changed: the stored keys no longer find their
		// accounts, and two names that now share a key can both exist. Write a
		// migration that recomputes name_key (and settles any collision) first.
		const today: [string, string][] = [
			['Nini', 'nini'],
			['ÅSE MARIE', 'åse marie'],
			['A\u030Ase', 'åse'],
			['  Anna   Sofie ', 'anna sofie'],
			['Straße', 'strasse'],
			['Ｎｉｎｉ', 'nini'],
			['Mohammad-Ali', 'mohammad-ali']
		];
		for (const [name, key] of today) expect(nameKey(name), name).toBe(key);
	});

	it('of registrations racing for one name, exactly one gets it', async () => {
		const name = freshName();
		const results = await Promise.all(
			Array.from({ length: 6 }, (_, i) => new Browser().register(i % 2 ? name.toLowerCase() : name))
		);
		expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409, 409]);
		expect(
			await db
				.select()
				.from(users)
				.where(sql`lower(${users.name}) = lower(${name})`)
		).toHaveLength(1);
	});

	it('says why a name is refused, with the rule the name broke', async () => {
		const cases: [string, string][] = [
			['', 'empty'],
			['   ', 'empty'],
			['A', 'short'],
			['Abcdefghijklmnopq', 'long'],
			['Pip!', 'chars'],
			// A name as long as a register body allows: refused without being read.
			['Ab'.repeat(400_000), 'long']
		];
		for (const [name, reason] of cases) {
			const res = await new Browser().register(name);
			expect(res.status, name).toBe(400);
			expect(await res.json(), name).toEqual({ error: 'bad name', reason });
		}
	});

	it('says why a password is refused', async () => {
		const short = await new Browser().register(freshName(), 'abc');
		expect(short.status).toBe(400);
		expect(await short.json()).toEqual({ error: 'bad password', reason: 'short' });
		const long = await new Browser().register(freshName(), 'x'.repeat(129));
		expect(long.status).toBe(400);
		expect(await long.json()).toEqual({ error: 'bad password', reason: 'long' });
		expect((await new Browser().register(freshName(), 'x'.repeat(128))).status).toBe(201);
	});

	it('ends the session the browser had before, whoever it belonged to', async () => {
		const { browser, name } = await account();
		const before = browser.cookie!;
		expect((await browser.register(freshName())).status).toBe(201);
		expect(browser.cookie).not.toBe(before);
		expect(await sessionRows(name)).toHaveLength(0);
	});
});

describe('login and logout', () => {
	it('logs a second browser in with the right password, and both stay logged in', async () => {
		const { browser: first, name } = await account();
		const second = new Browser();
		const res = await second.login(name);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ user: { name } });
		expect(second.cookie).not.toBe(first.cookie);
		expect(await first.me()).toEqual({ user: { name, home: true } });
		// Logging in elsewhere never moves the account's own browser.
		expect(await second.me()).toEqual({ user: { name, home: false } });
	});

	it('finds the account whatever the case or way of writing the name, and the password typed on a tablet', async () => {
		const owner = new Browser();
		expect((await owner.register('Søren Å', 'blåbær')).status).toBe(201);
		for (const typed of ['søren å', ' SØREN Å ', 'Søren Å']) {
			const res = await new Browser().login(typed, 'blåbær');
			expect(res.status, typed).toBe(200);
			expect(await res.json()).toEqual({ user: { name: 'Søren Å' } });
		}
	});

	it('answers a wrong password and an unknown name the same way', async () => {
		const { name } = await account();
		const wrong = await new Browser().login(name, 'not it');
		const unknown = await new Browser().login(freshName(), 'secret');
		const tooShort = await new Browser().login(name, 'no');
		const tooLong = await new Browser().login('x'.repeat(150), 'secret');
		for (const res of [wrong, unknown, tooShort, tooLong]) {
			expect(res.status).toBe(401);
			expect(await res.json()).toEqual({ error: 'wrong name or password' });
			expect(res.headers.get('set-cookie')).toBeNull();
		}
		// A body no login needs is refused before anything reads it.
		const huge = await new Browser().login(name, 'x'.repeat(5000));
		expect(huge.status).toBe(413);
	});

	it('logout deletes the session: the old cookie opens nothing any more', async () => {
		const { browser, name } = await account(doc(1));
		const token = browser.cookie!;
		const res = await browser.logout();
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
		// The game's logout names its account and sends no cookie: one sent could land after a
		// login another tab makes at the same moment, and clear that login's cookie.
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(await sessionRows(name)).toHaveLength(0);
		expect(await browser.me()).toEqual({ user: null });
		const replay = new Browser();
		replay.cookie = token;
		expect(await replay.me()).toEqual({ user: null });
		expect((await replay.getSave()).status).toBe(401);
	});

	it('logout without a session is fine', async () => {
		const res = await new Browser().logout();
		expect(res.status).toBe(200);
	});

	it('keeps an account to its most recently used sessions, however often it logs in', async () => {
		const { browser, name } = await account();
		const first = browser.cookie!;
		const user = await userRow(name);
		// What a login does after the password check, without a slow hash each time.
		for (let i = 0; i < MAX_SESSIONS_PER_USER - 1; i++) await createSession(db, user!.id);
		expect(await sessionRows(name)).toHaveLength(MAX_SESSIONS_PER_USER);
		expect(await browser.me()).toEqual({ user: { name, home: true } });
		const latest = new Browser();
		expect((await latest.login(name)).status).toBe(200);
		expect(await sessionRows(name)).toHaveLength(MAX_SESSIONS_PER_USER);
		const oldest = new Browser();
		oldest.cookie = first;
		expect(await oldest.me()).toEqual({ user: null });
		expect(await latest.me()).toEqual({ user: { name, home: false } });
	});
});

describe('sessions', () => {
	it('me says nobody without a cookie, or with one that names no session, and sends no cookie back', async () => {
		expect(await new Browser().me()).toEqual({ user: null });
		const forged = new Browser();
		forged.cookie = 'A'.repeat(43);
		const res = await forged.request('GET', '/me');
		expect(await res.json()).toEqual({ user: null });
		expect(res.headers.get('set-cookie')).toBeNull();
	});

	it('an expired session logs nobody in, and nothing clears its cookie but logout', async () => {
		// A cookie cleared in an answer that lands after another tab's login would
		// clear the new cookie; a dead one costs nothing where it is.
		const { browser, name } = await account(doc(1));
		const user = await userRow(name);
		await db
			.update(sessions)
			.set({ expiresAt: sql`now() - interval '1 second'` })
			.where(eq(sessions.userId, user!.id));
		for (const res of [
			await browser.getSave(),
			await browser.putSave(doc(2)),
			await browser.request('GET', '/me')
		]) {
			expect(res.headers.get('set-cookie')).toBeNull();
		}
		expect(await browser.me()).toEqual({ user: null });
		expect((await browser.getSave()).status).toBe(401);
		// The game's logout names its account, whose session is over: nothing to end, and no cookie.
		const named = await browser.logout();
		expect(named.status).toBe(200);
		expect(named.headers.get('set-cookie')).toBeNull();
		// A logout that names no account clears whatever cookie there is.
		expect((await browser.request('POST', '/logout', {})).headers.get('set-cookie')).toMatch(
			/Max-Age=0/
		);
		expect(browser.cookie).toBeNull();
	});

	it('a save route never sends the cookie, to slide a session or to clear one', async () => {
		// An autosave still on its way with the old cookie when the browser logs
		// in to another account must not put its cookie over the new one.
		const { browser, name } = await account(doc(1));
		const user = await userRow(name);
		await db
			.update(sessions)
			.set({ expiresAt: sql`now() + interval '300 days'` })
			.where(eq(sessions.userId, user!.id));
		const reads = [await browser.getSave(), await browser.putSave(doc(2))];
		for (const res of reads) {
			expect(res.status).toBe(200);
			expect(res.headers.get('set-cookie')).toBeNull();
		}
		const [row] = await sessionRows(name);
		expect((row!.expiresAt.getTime() - Date.now()) / 86_400_000).toBeLessThan(301);
		const old = browser.cookie!;
		expect((await browser.register(freshName())).status).toBe(201);
		const late = new Browser();
		late.cookie = old;
		for (const res of [await late.getSave(), await late.putSave(doc(3))]) {
			expect(res.status).toBe(401);
			expect(res.headers.get('set-cookie')).toBeNull();
		}
	});

	it('a session in use slides a year out, in the database and in the cookie, once a month', async () => {
		const { browser, name } = await account();
		const user = await userRow(name);
		// Fresh, and 25 days in: nothing to move, no session cookie sent again (the home
		// cookie, whose key never changes, goes every time).
		const fresh = await browser.request('GET', '/me');
		expect(sessionCookieSent(fresh)).toBeUndefined();
		await db
			.update(sessions)
			.set({ expiresAt: sql`now() + interval '340 days'` })
			.where(eq(sessions.userId, user!.id));
		const early = await browser.request('GET', '/me');
		expect(sessionCookieSent(early)).toBeUndefined();
		expect(await early.json()).toEqual({ user: { name, home: true } });
		await db
			.update(sessions)
			.set({ expiresAt: sql`now() + interval '300 days'` })
			.where(eq(sessions.userId, user!.id));
		const res = await browser.request('GET', '/me');
		expect(sessionCookieSent(res)).toMatch(new RegExp(`Max-Age=${SESSION_DAYS * 86400}`));
		const [row] = await db
			.select({ days: sql<number>`extract(epoch from (${sessions.expiresAt} - now())) / 86400` })
			.from(sessions)
			.where(eq(sessions.userId, user!.id));
		expect(Number(row!.days)).toBeGreaterThan(SESSION_DAYS - 0.01);
	});
});

describe('the account a request names', () => {
	it('the save routes need the account named, and a session that is another account’s is not logged in to it', async () => {
		const { browser: mine, name } = await account(doc(5));
		// Another tab of this browser logs in to another account: the cookie is that account's now.
		const other = await account(doc(1));
		const swapped = new Browser();
		swapped.cookie = other.browser.cookie;
		swapped.account = name;
		for (const res of [await swapped.getSave(), await swapped.putSave(doc(50))]) {
			expect(res.status).toBe(401);
			expect(await res.json()).toEqual({ error: 'not logged in' });
			expect(res.headers.get('set-cookie')).toBeNull();
		}
		// Neither account's save moved.
		expect(await (await other.browser.getSave()).json()).toEqual(doc(1));
		expect(await (await mine.getSave()).json()).toEqual(doc(5));
		// With no account named, or a header that is not a name key, nothing is looked at.
		const bare = new Browser();
		bare.cookie = mine.cookie;
		for (const res of [
			await bare.getSave(),
			await bare.putSave(doc(6)),
			await bare.request('GET', '/save', undefined, { 'x-animath-account': '%E0%A4%A' }),
			await bare.request('PUT', '/save', doc(6), { 'x-animath-account': '' }),
			await bare.request('GET', '/save', undefined, {
				'x-animath-account': encodeURIComponent('y'.repeat(101))
			})
		]) {
			expect(res.status).toBe(400);
			expect(await res.json()).toEqual({ error: 'name the account in x-animath-account' });
		}
		expect(await (await mine.getSave()).json()).toEqual(doc(5));
	});

	it('names the account by its name as the server keeps it, which the server keys itself; another spelling hears that name', async () => {
		const browser = new Browser();
		const name = `Øre ${freshName()}`;
		expect((await browser.register(name, 'secret', doc(3))).status).toBe(201);
		expect((await browser.getSave()).status).toBe(200);
		// The same key spelled otherwise is what a page sends after a new name in another case only.
		for (const typed of [name.toLowerCase(), ` ${name.toUpperCase()}  `, name.replace(' ', '  ')]) {
			browser.account = typed;
			const res = await browser.getSave();
			expect([res.status, await res.json()], typed).toEqual([
				401,
				{ error: 'account renamed', name }
			]);
		}
	});

	it('a logout that names another account leaves this browser’s session alone', async () => {
		const { name } = await account();
		const other = await account();
		const late = new Browser();
		late.cookie = other.browser.cookie;
		late.account = name;
		const res = await late.logout();
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(await other.browser.me()).toEqual({ user: { name: other.name, home: true } });
		expect(await sessionRows(other.name)).toHaveLength(1);
		// Its own account's logout ends it, and sends no cookie either.
		const own = await other.browser.logout();
		expect(own.headers.get('set-cookie')).toBeNull();
		expect(await sessionRows(other.name)).toHaveLength(0);
		for (const odd of ['%', '', encodeURIComponent('x'.repeat(101))]) {
			const res = await new Browser().request('POST', '/logout', {}, { 'x-animath-account': odd });
			expect(res.status, odd).toBe(400);
		}
	});
});

describe('the account save', () => {
	it('404 "no save yet" for an account that has none; 401 without a session', async () => {
		const { browser } = await account();
		const res = await browser.getSave();
		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ error: 'no save yet' });
		expect((await new Browser().getSave()).status).toBe(401);
		expect(await (await new Browser().getSave()).json()).toEqual({ error: 'not logged in' });
		expect((await new Browser().putSave(doc(1))).status).toBe(401);
	});

	it('PUT then GET gives the document back; a higher seq replaces it with no backup', async () => {
		const { browser, name } = await account();
		expect((await browser.putSave(doc(1))).status).toBe(200);
		const next = doc(2, 'game-a', { tokens: 9 });
		const res = await browser.putSave(next);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
		expect(await (await browser.getSave()).json()).toEqual(next);
		const user = await userRow(name);
		expect(
			await db.select().from(accountSaveBackups).where(eq(accountSaveBackups.userId, user!.id))
		).toEqual([]);
	});

	it('409 with the stored save for the same or a lower seq: another device moved ahead', async () => {
		const { browser, name } = await account(doc(5, 'game-a', { tokens: 50 }));
		const other = new Browser();
		await other.login(name);
		for (const seq of [5, 4]) {
			const res = await other.putSave(doc(seq, 'game-a', { tokens: 1 }));
			expect(res.status).toBe(409);
			expect(await res.json()).toEqual({
				error: 'a save with the same or a higher seq is already stored',
				save: doc(5, 'game-a', { tokens: 50 })
			});
		}
		expect(await (await browser.getSave()).json()).toEqual(doc(5, 'game-a', { tokens: 50 }));
	});

	it('another game replaces the save only with a higher seq, and the old game is kept aside', async () => {
		const { browser, name } = await account(doc(8, 'old-game'));
		expect((await browser.putSave(doc(3, 'new-game'))).status).toBe(409);
		expect((await browser.putSave(doc(9, 'new-game'))).status).toBe(200);
		const user = await userRow(name);
		const kept = await db
			.select({ data: accountSaveBackups.data, reason: accountSaveBackups.reason })
			.from(accountSaveBackups)
			.where(eq(accountSaveBackups.userId, user!.id));
		expect(kept).toEqual([{ data: doc(8, 'old-game'), reason: 'replaced' }]);
	});

	it('a stored save this build cannot read is kept aside when a save replaces it', async () => {
		const { browser, name } = await account(doc(1));
		const user = await userRow(name);
		// Broken for every build: no world, no party.
		const unreadable = { version: 2, whatever: true, seq: 4 };
		await db
			.update(accountSaves)
			.set({ data: unreadable })
			.where(eq(accountSaves.userId, user!.id));
		// Its seq still counts: the next save must be numbered past it.
		expect((await browser.putSave(doc(4))).status).toBe(409);
		expect((await browser.putSave(doc(5))).status).toBe(200);
		const kept = await db
			.select({ data: accountSaveBackups.data, reason: accountSaveBackups.reason })
			.from(accountSaveBackups)
			.where(eq(accountSaveBackups.userId, user!.id));
		expect(kept).toEqual([{ data: unreadable, reason: 'unreadable' }]);
	});

	it('a stored save a newer build wrote is never replaced, whatever the seq: 409 with it, nothing kept aside', async () => {
		for (const newer of NEWER_DOCS) {
			const { browser, name } = await account(doc(1));
			const user = await userRow(name);
			await db.update(accountSaves).set({ data: newer }).where(eq(accountSaves.userId, user!.id));
			for (const seq of [4, 5, 1_000_000]) {
				for (const lineage of ['game-a', 'game-b']) {
					const res = await browser.putSave(doc(seq, lineage));
					expect(res.status, `${JSON.stringify(newer)} ${seq} ${lineage}`).toBe(409);
					expect(await res.json()).toEqual({ error: STORED_FROM_NEWER_BUILD, save: newer });
				}
			}
			expect(await (await browser.getSave()).json()).toEqual(newer);
			const kept = await db
				.select()
				.from(accountSaveBackups)
				.where(eq(accountSaveBackups.userId, user!.id));
			expect(kept).toEqual([]);
		}
	});

	it('503 for a save a newer build wrote, at PUT and at register: this server is the older one', async () => {
		for (const newer of NEWER_DOCS) {
			const { browser } = await account();
			const res = await browser.putSave(newer);
			expect(res.status, JSON.stringify(newer)).toBe(503);
			expect(await res.json()).toEqual({ error: SAVE_FROM_NEWER_BUILD });
			expect((await browser.getSave()).status).toBe(404);
			const name = freshName();
			const registering = await new Browser().register(name, 'secret', newer);
			expect(registering.status).toBe(503);
			expect(await userRow(name)).toBeUndefined();
		}
	});

	it("keeps an account's set-aside games within their budget, newest first, however big they are", async () => {
		const { browser, name } = await account();
		const user = await userRow(name);
		// About 800 kB each that Postgres cannot compress: two fit the budget, three do not.
		const big = (seq: number, lineage: string) =>
			doc(seq, lineage, { notes: randomBytes(600_000).toString('base64') });
		for (const [seq, lineage] of [
			[1, 'A'],
			[2, 'B'],
			[3, 'C'],
			[4, 'D'],
			[5, 'E']
		] as const) {
			expect((await browser.putSave(big(seq, lineage))).status).toBe(200);
		}
		const kept = await db
			.select({
				lineage: sql<string>`${accountSaveBackups.data}->>'lineage'`,
				bytes: sql<number>`pg_column_size(${accountSaveBackups.data})`
			})
			.from(accountSaveBackups)
			.where(eq(accountSaveBackups.userId, user!.id))
			.orderBy(accountSaveBackups.id);
		expect(kept.map((k) => k.lineage)).toEqual(['C', 'D']);
		expect(kept.reduce((n, k) => n + Number(k.bytes), 0)).toBeLessThanOrEqual(ACCOUNT_BACKUP_BYTES);
	});

	it("keeps every one of a kid's small set-aside games", async () => {
		const { browser, name } = await account();
		for (let i = 1; i <= 30; i++) {
			expect((await browser.putSave(doc(i, `game-${i}`))).status).toBe(200);
		}
		const user = await userRow(name);
		const kept = await db
			.select()
			.from(accountSaveBackups)
			.where(eq(accountSaveBackups.userId, user!.id));
		expect(kept).toHaveLength(29);
	});

	it('of many writes racing with the same seq, exactly one lands', async () => {
		const { browser } = await account();
		const results = await Promise.all(
			Array.from({ length: 8 }, (_, i) => browser.putSave(doc(3, 'game-a', { tokens: i })))
		);
		const statuses = results.map((r) => r.status).sort();
		expect(statuses).toEqual([200, 409, 409, 409, 409, 409, 409, 409]);
	});

	it('400 for a body that is not JSON, or a document the engine refuses', async () => {
		const { browser } = await account();
		const notJson = await browser.putSave('{"version":1,');
		expect(notJson.status).toBe(400);
		expect(await notJson.json()).toEqual({ error: 'body is not valid JSON' });
		const refused = await browser.putSave({ ...doc(1), party: 'none' });
		expect(refused.status).toBe(400);
		expect(await refused.json()).toEqual({ error: 'bad save', detail: 'party must be a list' });
		const noSeq = await browser.putSave({ ...doc(1), seq: undefined });
		expect(noSeq.status).toBe(400);
		expect((await browser.getSave()).status).toBe(404);
	});

	it('400 for a save nested deeper than a save can be, however deep, never a 500', async () => {
		const { browser } = await account();
		for (const deep of nestedTexts(100_000)) {
			const res = await browser.putSave(withDeep(doc(1), deep));
			expect(res.status).toBe(400);
			const answer = (await res.json()) as { error: string; detail: string };
			expect(answer.error).toBe('bad save');
			expect(answer.detail).toMatch(/^deep\S* is nested more than 64 levels deep$/);
		}
		expect((await browser.getSave()).status).toBe(404);
		// At the limit it is stored and given back as sent; a level more is refused.
		const atLimit = doc(1, 'game-a', { deep: lists(MAX_SAVE_DEPTH - 1) });
		expect((await browser.putSave(atLimit)).status).toBe(200);
		expect(await (await browser.getSave()).json()).toEqual(atLimit);
		const past = await browser.putSave(doc(2, 'game-a', { deep: lists(MAX_SAVE_DEPTH) }));
		expect(past.status).toBe(400);
		expect(await (await browser.getSave()).json()).toEqual(atLimit);
	});

	it('413 for a save over the size cap, with and without Content-Length, and at register', async () => {
		const { browser } = await account();
		const body = JSON.stringify(doc(1, 'game-a', { notes: 'x'.repeat(SAVE_MAX_BYTES) }));
		const declared = await browser.putSave(body, { 'content-length': String(body.length) });
		expect(declared.status).toBe(413);
		expect((await browser.putSave(body)).status).toBe(413);
		expect((await browser.getSave()).status).toBe(404);
		const name = freshName();
		const huge = new Browser();
		const res = await huge.register(name, 'secret', JSON.parse(body));
		expect(res.status).toBe(413);
		expect(await userRow(name)).toBeUndefined();
	});

	it('gives back a field this build does not know, and a battle, as sent', async () => {
		const { browser } = await account();
		const sent = doc(1, 'game-a', {
			inventory: { leashes: 3 },
			party: [animal(1, { mood: 'happy' })],
			battle: { step: 2, phase: { kind: 'choose-action' } }
		});
		expect((await browser.putSave(sent)).status).toBe(200);
		expect(await (await browser.getSave()).json()).toEqual(sent);
	});

	it('stores the longest nickname the game can make, in the widest letters', async () => {
		// The engine counts a nickname in code points and the save checks UTF-16
		// units: a name of 4-byte letters is twice as long here. This fails if the
		// engine's cap ever outgrows what a save accepts.
		const nickname = normalizeNickname('\u{10400}'.repeat(MAX_NICKNAME_LENGTH + 5))!;
		expect(Array.from(nickname)).toHaveLength(MAX_NICKNAME_LENGTH);
		const { browser } = await account();
		const sent = doc(1, 'game-a', { party: [animal(1, { nickname })] });
		expect((await browser.putSave(sent)).status).toBe(200);
		expect(await (await browser.getSave()).json()).toEqual(sent);
	});

	it('stores the fullest save of six animals a land: the most cleared tiles, the fullest map, every world remembered, mid-battle, everything earned; half as walked, it still fits a closing page', async () => {
		// The worst case for the overlay's text: one tile in each of many far-flung chunks,
		// grown back to its budget as a clear would leave it.
		let edits = WorldEdits.none;
		for (let i = 0; i < 1700; i++) edits = edits.with({ x: 90_000 + i * 16, y: -90_000 - i * 16 });
		edits = edits.trimmedAround({ x: 0, y: 0 }).edits;
		expect(edits.textLength).toBeLessThanOrEqual(EDITS_BUDGET);
		expect(edits.textLength).toBeGreaterThan(EDITS_BUDGET - 40);
		// Six animals in each land, of the longest species id, named in the widest letters.
		const nickname = normalizeNickname('\u{10400}'.repeat(MAX_NICKNAME_LENGTH + 5))!;
		const longest = ANIMALS.map((a) => a.id).reduce((a, b) => (b.length > a.length ? b : a));
		const team = () =>
			Array.from({ length: 6 }, (_, i) =>
				animal(i, { id: randomUUID(), speciesId: longest, hp: 100, nickname })
			);
		const party = team();
		// And the map's charts at their fullest: long walks far apart, cut back to the budget,
		// beside the charts of other worlds in what is left.
		const walks = Array.from({ length: 120 }, (_, i) =>
			Array.from({ length: 600 }, (_, j) => ({ x: i * 2000 + j, y: i * 700 + (j % 7) }))
		).flat();
		const others = Array.from({ length: 40 }, (_, i) => ({
			land: i % 2 ? 'arctic' : 'nordland',
			world: 9_000 + i,
			cells: [...Chart.none.along([{ x: i * 100, y: 0 }]).encode()]
		}));
		const fitted = fitCharts(
			{ land: 'nordland', world: 7, chart: Chart.none.along(walks), near: { x: 0, y: 0 } },
			others
		);
		const charts = [
			{ land: 'nordland', world: 7, cells: [...fitted.chart.encode()] },
			...fitted.others
		];
		expect(JSON.stringify(charts).length).toBeGreaterThan(CHARTS_BUDGET * 0.95);
		// Every world a land remembers, each at the farthest place a save holds.
		const remembered = (skip: number) =>
			Array.from({ length: MAX_WORLDS_KEPT + 1 }, (_, i) => 9_000 + i)
				.filter((w) => w !== skip)
				.slice(0, MAX_WORLDS_KEPT)
				.map((world) => ({ world, pos: { x: -99_999, y: -99_999 }, facing: 'right' }));
		const species = ANIMALS.map((a) => a.id);
		const ten = Array.from({ length: 10 }, () => [99_999, 99_999]);
		const sent = doc(1, 'game-a', {
			name: 'W'.repeat(16),
			party,
			edits: [...edits.encode()],
			battle: { party },
			worlds: remembered(7),
			lands: LAND_IDS.filter((land) => land !== 'nordland').map((land) => ({
				land,
				party: team(),
				tokens: 99_999,
				items: shopFor(land),
				worlds: remembered(-1)
			})),
			unlocked: [...LAND_IDS],
			tokens: 99_999,
			items: shopFor('nordland'),
			solved: 99_999,
			charts,
			puzzles: Object.fromEntries(
				ALL_PUZZLE_TOPICS.map((t) => [t, { tried: 99_999, right: 99_999, recent: '1'.repeat(20) }])
			),
			byDifficulty: {
				ladder: LADDER_VERSION,
				topics: Object.fromEntries(
					ALL_PUZZLE_TOPICS.map((t) => [
						t,
						Object.fromEntries(
							ALL_PUZZLE_KINDS.filter((k) => t === k || t.startsWith(k))
								.slice(0, 2)
								.map((k) => [k, ten])
						)
					])
				)
			},
			badges: [...BADGE_IDS],
			tally: {
				catches: 99_999,
				wins: 99_999,
				matches: 99_999,
				cleared: 99_999,
				days: 99_999,
				lastDay: '2026-12-21'
			},
			// A whole year's: Christmas's 24 doors, and the holidays' in February, March and October.
			doors: [
				...Array.from({ length: 24 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`),
				...Array.from({ length: 7 }, (_, i) => `2027-02-0${i + 1}`),
				...Array.from({ length: 7 }, (_, i) => `2027-03-${i + 22}`),
				...Array.from({ length: 7 }, (_, i) => `2027-10-${i + 25}`)
			],
			// Every treasure chest a save remembers, a long way out and still being tried.
			chests: Array.from(
				{ length: MAX_CHEST_MARKS },
				(_, i) => `nordland:9999:-90${100 + i},-90${100 + i}:1.missing.10.4294967295`
			),
			skins: [...SKIN_IDS],
			outfit: Object.fromEntries(
				SKIN_SLOTS.map((slot) => [slot, SKINS.find((k) => k.slot === slot)!.id])
			),
			quest: {
				day: '2026-12-21',
				topic: ALL_PUZZLE_TOPICS.reduce((a, b) => (b.length > a.length ? b : a)),
				skin: SKIN_IDS.reduce((a, b) => (b.length > a.length ? b : a)),
				need: 12,
				got: 11,
				counted: 99_999
			},
			seen: species,
			caught: species,
			freed: species,
			told: species
		});
		const body = JSON.stringify(sent);
		// Past the 64 KiB a browser lets the save sent as the page closes carry, so it goes
		// without `keepalive` (`account/api.ts`). Yet far under what the server takes: a field
		// that grows a save past this has to say why ([[DEFERRED]]).
		expect(Buffer.byteLength(body)).toBeLessThan(88 * 1024);
		expect(88 * 1024).toBeLessThan(SAVE_MAX_BYTES);
		// A kid who has earned and met everything there is still has a closing save that
		// outlives its page, with the map and the clearings half full and two chests tried.
		const half = <T>(list: readonly T[]) => list.slice(0, Math.ceil(list.length / 2));
		const settled = {
			...sent,
			battle: undefined,
			edits: half([...edits.encode()]),
			charts: charts.map((c) => ({ ...c, cells: half(c.cells) })),
			chests: (sent as unknown as { chests: string[] }).chests.slice(0, 2)
		};
		const size = (part: unknown) => Buffer.byteLength(JSON.stringify(part));
		expect(size(settled)).toBeLessThan(63 * 1024);
		const { browser } = await account();
		expect((await browser.putSave(body)).status).toBe(200);
		expect(await (await browser.getSave()).json()).toEqual(sent);
	});

	it('stores a party of 2,000 animals mid-battle, each with the longest name, under the size cap', async () => {
		// A party has no cap. The body limit is what bounds a save: the battle holds a
		// second copy of the party, and a twelve-letter name of 4-byte letters is the
		// most bytes a rename can store.
		const nickname = normalizeNickname('\u{10400}'.repeat(MAX_NICKNAME_LENGTH + 5))!;
		const party = Array.from({ length: 2000 }, (_, i) =>
			animal(i, { id: randomUUID(), speciesId: 'squirrel', hp: 20, nickname })
		);
		const battle = {
			step: 7,
			turn: 3,
			party,
			active: 1999,
			opponent: { id: randomUUID(), speciesId: 'bear', hp: 60 },
			leashQuality: 1,
			phase: { kind: 'choose-action' }
		};
		const sent = doc(1, 'game-a', { party, battle });
		const body = JSON.stringify(sent);
		expect(Buffer.byteLength(body)).toBeLessThan(SAVE_MAX_BYTES);
		const { browser } = await account();
		expect((await browser.putSave(body)).status).toBe(200);
		expect(await (await browser.getSave()).json()).toEqual(sent);
	});

	it("a save from a page still open from before an update (an older build's document) is taken, and kept upgraded", async () => {
		const { browser, name } = await account();
		expect((await browser.putSave(docV1(5))).status).toBe(200);
		// Upgraded: World 1, its home, and everything else as it was sent.
		expect(await storedSave(name)).toEqual({ ...doc(5), home: 1, world: 1, land: 'nordland' });
		expect(await (await browser.getSave()).json()).toEqual({
			...doc(5),
			home: 1,
			world: 1,
			land: 'nordland'
		});
		// It numbers on with this build's saves, in either order, and keeps nothing aside.
		expect((await browser.putSave(doc(6, 'game-a', { home: 1, world: 1 }))).status).toBe(200);
		expect((await browser.putSave(docV1(6))).status).toBe(409);
		expect((await browser.putSave(docV1(7))).status).toBe(200);
		expect(await keptAside(name)).toEqual([]);
	});

	it("the first save after an update keeps the older build's save of the same game aside, as it was", async () => {
		const { browser, name } = await account();
		// Stored before the update, as the older build sent it.
		const old = docV1(5, 'game-a', { tokens: 9, items: ['axe', 'boat'], edits: ['0,0:11'] });
		await storeDirectly(name, old);
		expect((await browser.putSave(doc(5, 'game-a', { home: 1, world: 1 }))).status).toBe(409);
		const next = doc(6, 'game-a', { home: 1, world: 1, tokens: 9, items: ['axe', 'boat'] });
		expect((await browser.putSave(next)).status).toBe(200);
		expect(await storedSave(name)).toEqual(next);
		expect(await keptAside(name)).toEqual([{ data: old, reason: 'replaced' }]);
		// Once: the next save replaces this build's own document.
		expect((await browser.putSave(doc(7, 'game-a', { home: 1, world: 1 }))).status).toBe(200);
		expect(await keptAside(name)).toHaveLength(1);
	});

	it('a save from before seq and lineage existed is replaced by any valid save, and kept', async () => {
		const { browser, name } = await account();
		const legacy = { version: 1, seed: 3, pos: { x: 1, y: 1 }, party: [] };
		await storeDirectly(name, legacy);
		expect((await browser.putSave(doc(1))).status).toBe(200);
		expect(await keptAside(name)).toEqual([{ data: legacy, reason: 'replaced' }]);
	});

	it('of many other games racing to replace one, exactly one lands and the old one is kept once', async () => {
		const { browser, name } = await account(doc(4, 'game-a'));
		const results = await Promise.all(
			Array.from({ length: 6 }, (_, i) => browser.putSave(doc(5, `game-${i + 10}`)))
		);
		expect(results.filter((r) => r.status === 200)).toHaveLength(1);
		expect(await keptAside(name)).toEqual([{ data: doc(4, 'game-a'), reason: 'replaced' }]);
	});

	it('400 for a write without the fields every write carries, and nothing is stored', async () => {
		const { browser } = await account();
		const refused = async (body: unknown, detail: RegExp) => {
			const res = await browser.putSave(body);
			expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400);
			expect(((await res.json()) as { detail: string }).detail).toMatch(detail);
		};
		for (const key of ['seq', 'lineage', 'steps', 'visits', 'facing']) {
			const partial: Record<string, unknown> = doc(1);
			delete partial[key];
			await refused(partial, new RegExp(key));
		}
		await refused(doc(0), /seq/);
		await refused([1, 2, 3], /object/);
		await refused(docV1(1, 'game-a', { seed: 1.5 }), /world/);
		await refused(doc(1, 'game-a', { party: [animal(1, { speciesId: '' })] }), /species/);
		expect((await browser.getSave()).status).toBe(404);
	});

	it('400, not 500, for text jsonb cannot store, anywhere in the body', async () => {
		const { browser } = await account();
		// Raw bodies: JSON.stringify would re-escape a lone surrogate into a pair.
		const raw = JSON.stringify(doc(1)).slice(0, -1);
		for (const [body, detail] of [
			[`${raw},"note":"\\ud800"}`, /note/],
			[`${raw},"a\\u0000b":1}`, /key/],
			[`${raw},"big":1e400}`, /big/]
		] as const) {
			const res = await browser.putSave(body);
			expect(res.status, body.slice(-20)).toBe(400);
			expect(((await res.json()) as { detail: string }).detail).toMatch(detail);
		}
		expect((await browser.getSave()).status).toBe(404);
	});
});

describe('a guest game kept with the account (the password gate)', () => {
	it("keeps another game among the account's set-aside games, as `guest`, and leaves its save alone", async () => {
		const { browser, name } = await account(doc(5));
		const guest = doc(2, 'guest-game', { name: 'Pip', tokens: 3 });
		const res = await browser.keep(guest);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(await keptAside(name)).toEqual([{ data: guest, reason: 'guest' }]);
		expect(await storedSave(name)).toEqual(doc(5));
		// The account's own saves go on as before, the kept game never in their way.
		expect((await browser.putSave(doc(6))).status).toBe(200);
		expect(await storedSave(name)).toEqual(doc(6));
	});

	it('keeps it for an account with no save yet, and keeps an older version as this build reads it', async () => {
		const { browser, name } = await account();
		expect((await browser.keep(docV1(4, 'guest-game'))).status).toBe(200);
		const [kept] = await keptAside(name);
		expect(kept).toMatchObject({ reason: 'guest', data: { version: SAVE_VERSION, seq: 4 } });
		expect(await storedSave(name)).toBeNull();
	});

	it('the account’s save itself is held already; any other copy of its game is kept, behind, level or ahead', async () => {
		const { browser, name } = await account(doc(5, 'game-a'));
		const res = await browser.keep(doc(5, 'game-a'));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
		expect(await keptAside(name)).toEqual([]);
		// A fork of the account's game (a guest copy played on elsewhere) may hold play its save
		// lacks, whatever its seq: a caught animal at seq 3 is still a caught animal.
		const forks = [
			doc(3, 'game-a', { party: [animal(1), animal(2)] }),
			doc(5, 'game-a', { tokens: 50 }),
			doc(6, 'game-a', { tokens: 60 })
		];
		for (const fork of forks) expect((await browser.keep(fork)).status).toBe(200);
		expect(await keptAside(name)).toEqual(forks.map((data) => ({ data, reason: 'guest' })));
		expect(await storedSave(name)).toEqual(doc(5, 'game-a'));
	});

	it('the same game sent again (an answer the page never heard) is kept once; racing sends too', async () => {
		const { browser, name } = await account(doc(5));
		const guest = doc(2, 'guest-game');
		expect((await browser.keep(guest)).status).toBe(200);
		expect((await browser.keep({ ...guest })).status).toBe(200);
		expect(await keptAside(name)).toHaveLength(1);
		const other = doc(3, 'other-guest-game');
		const results = await Promise.all(Array.from({ length: 6 }, () => browser.keep(other)));
		expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
		expect((await keptAside(name)).map((k) => (k.data as { lineage: string }).lineage)).toEqual([
			'guest-game',
			'other-guest-game'
		]);
		// Only the newest kept game is compared, so the cost never grows with how many there are:
		// a game kept before another is kept again.
		expect((await browser.keep(guest)).status).toBe(200);
		expect(await keptAside(name)).toHaveLength(3);
	});

	it('keeps kept games within the set-aside budget with the replaced ones, newest first', async () => {
		const { browser, name } = await account(doc(1, 'A'));
		const big = (seq: number, lineage: string) =>
			doc(seq, lineage, { notes: randomBytes(600_000).toString('base64') });
		expect((await browser.putSave(big(2, 'B'))).status).toBe(200);
		expect((await browser.keep(big(1, 'guest-1'))).status).toBe(200);
		expect((await browser.keep(big(1, 'guest-2'))).status).toBe(200);
		expect((await browser.keep(big(1, 'guest-3'))).status).toBe(200);
		const user = await userRow(name);
		const kept = await db
			.select({
				lineage: sql<string>`${accountSaveBackups.data}->>'lineage'`,
				bytes: sql<number>`pg_column_size(${accountSaveBackups.data})`
			})
			.from(accountSaveBackups)
			.where(eq(accountSaveBackups.userId, user!.id))
			.orderBy(accountSaveBackups.id);
		expect(kept.map((k) => k.lineage)).toEqual(['guest-2', 'guest-3']);
		expect(kept.reduce((n, k) => n + Number(k.bytes), 0)).toBeLessThanOrEqual(ACCOUNT_BACKUP_BYTES);
	});

	it('401 without a session or with another account’s; 400 without the account named', async () => {
		const { browser: mine, name } = await account(doc(5));
		const other = await account(doc(1));
		const res = await new Browser().keep(doc(2, 'guest-game'));
		expect(res.status).toBe(401);
		expect(await res.json()).toEqual({ error: 'not logged in' });
		const swapped = new Browser();
		swapped.cookie = other.browser.cookie;
		swapped.account = name;
		expect((await swapped.keep(doc(2, 'guest-game'))).status).toBe(401);
		const bare = new Browser();
		bare.cookie = mine.cookie;
		expect((await bare.keep(doc(2, 'guest-game'))).status).toBe(400);
		expect(await keptAside(name)).toEqual([]);
		expect(await keptAside(other.name)).toEqual([]);
	});

	it('refuses what a save PUT refuses: not JSON, a bad save, one too deep, one too big, a newer build’s', async () => {
		const { browser, name } = await account(doc(5));
		const notJson = await browser.keep('{"version":1,');
		expect(notJson.status).toBe(400);
		expect(await notJson.json()).toEqual({ error: 'body is not valid JSON' });
		const refused = await browser.keep({ ...doc(1, 'guest-game'), party: 'none' });
		expect(refused.status).toBe(400);
		expect(await refused.json()).toEqual({ error: 'bad save', detail: 'party must be a list' });
		expect((await browser.keep({ ...doc(1, 'guest-game'), seq: undefined })).status).toBe(400);
		expect((await browser.keep({ ...doc(1, 'guest-game'), lineage: undefined })).status).toBe(400);
		for (const deep of nestedTexts(100_000)) {
			expect((await browser.keep(withDeep(doc(1, 'guest-game'), deep))).status).toBe(400);
		}
		expect((await browser.keep({ ...doc(1, 'guest-game'), name: 'Pip\u0000' })).status).toBe(400);
		const body = JSON.stringify(doc(1, 'guest-game', { notes: 'x'.repeat(SAVE_MAX_BYTES) }));
		expect((await browser.keep(body)).status).toBe(413);
		for (const newer of NEWER_DOCS) {
			const res = await browser.keep({ ...newer, lineage: 'guest-game' });
			expect(res.status, JSON.stringify(newer)).toBe(503);
			expect(await res.json()).toEqual({ error: SAVE_FROM_NEWER_BUILD });
		}
		const typed = await browser.keep(JSON.stringify(doc(1, 'guest-game')), {
			'content-type': 'text/plain'
		});
		expect(typed.status).toBe(415);
		const foreign = await browser.keep(doc(1, 'guest-game'), {
			host: 'animath.example',
			origin: 'https://evil.example'
		});
		expect(foreign.status).toBe(403);
		expect(await keptAside(name)).toEqual([]);
		expect(await storedSave(name)).toEqual(doc(5));
	});

	it('an account deleted meanwhile keeps nothing', async () => {
		expect(await keepAccountGame(randomUUID(), doc(1, 'guest-game') as SaveWrite)).toEqual({
			kind: 'gone'
		});
	});
});

describe('what a request must be', () => {
	it('415 for a POST or PUT that is not declared JSON', async () => {
		const { browser } = await account();
		for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
			const res = await new Browser().request(
				'POST',
				'/register',
				JSON.stringify({ name: freshName(), password: 'secret' }),
				{ 'content-type': type }
			);
			expect(res.status, type).toBe(415);
			expect(await res.json()).toEqual({ error: 'send JSON' });
		}
		const put = await browser.putSave(JSON.stringify(doc(1)), { 'content-type': 'text/plain' });
		expect(put.status).toBe(415);
		expect((await browser.getSave()).status).toBe(404);
		const charset = await new Browser().request(
			'POST',
			'/register',
			JSON.stringify({ name: freshName(), password: 'secret' }),
			{ 'content-type': 'application/json; charset=utf-8' }
		);
		expect(charset.status).toBe(201);
	});

	it('403 for a POST or PUT from a page of another site; same-site and origin-less requests pass', async () => {
		const site = { host: 'animath.example' };
		const foreign = new Browser(app, { ...site, origin: 'https://evil.example' });
		expect((await foreign.register(freshName())).status).toBe(403);
		const nullOrigin = new Browser(app, { ...site, origin: 'null' });
		expect((await nullOrigin.register(freshName())).status).toBe(403);
		const lookalike = new Browser(app, { ...site, origin: 'https://animath.example.evil.example' });
		expect((await lookalike.register(freshName())).status).toBe(403);
		const same = new Browser(app, { ...site, origin: 'https://animath.example' });
		expect((await same.register(freshName())).status).toBe(201);
		// Behind a proxy that rewrote Host but said where the browser went.
		const proxied = new Browser(app, {
			host: 'localhost:3000',
			'x-forwarded-host': 'localhost:5180',
			origin: 'http://localhost:5180'
		});
		expect((await proxied.register(freshName())).status).toBe(201);
		// Behind a proxy that passes the name without its port (nginx's $host),
		// the page on a port of its own is ours; a Host with a port must match it.
		const portless = new Browser(app, { ...site, origin: 'https://animath.example:8443' });
		expect((await portless.register(freshName())).status).toBe(201);
		const otherPort = new Browser(app, { host: 'localhost:3000', origin: 'http://localhost:5180' });
		expect((await otherPort.register(freshName())).status).toBe(403);
		expect((await new Browser(app, site).register(freshName())).status).toBe(201);
		// A logged-in browser's PUT from another site's page changes nothing.
		const { browser } = await account();
		const attack = await browser.putSave(doc(1), { ...site, origin: 'https://evil.example' });
		expect(attack.status).toBe(403);
		expect((await browser.getSave()).status).toBe(404);
	});

	it('400 for a body that is not a name and a password', async () => {
		const bodies: unknown[] = [
			'not json',
			'[]',
			'{}',
			{ name: 'Pip' },
			{ name: 5, password: 'secret' },
			{ name: 'Pip', password: null }
		];
		for (const body of bodies) {
			for (const path of ['/register', '/login']) {
				const res = await new Browser().request(
					'POST',
					path,
					typeof body === 'string' ? body : JSON.stringify(body)
				);
				expect(res.status, `${path} ${JSON.stringify(body)}`).toBe(400);
			}
		}
	});
});

describe('production', () => {
	it('makes session cookies Secure', async () => {
		const prod = createApp({ production: true, limits: NO_LIMITS });
		const res = await new Browser(prod).register(freshName());
		expect(res.status).toBe(201);
		expect(res.headers.get('set-cookie')).toMatch(/; Secure/);
	});

	it('names the home cookie with the __Secure- prefix, which only an HTTPS answer can set', async () => {
		const prod = createApp({ production: true, limits: NO_LIMITS });
		const res = await new Browser(prod).register(freshName());
		const home = res.headers.getSetCookie().find((set) => set.startsWith('__Secure-animath_home='));
		expect(home).toMatch(/; Secure/);
		expect(res.headers.getSetCookie().some((set) => set.startsWith(`${HOME_COOKIE}=`))).toBe(false);
	});
});

describe('sessionUser, for code outside these routes (the WebSocket upgrade)', () => {
	it('names the account of the session cookie, and nobody otherwise', async () => {
		const { browser, name } = await account();
		const token = browser.cookie!;
		const id = (await userRow(name))!.id;
		const probe = new Hono().get('/who', async (c) => c.json(await sessionUser(c)));
		const who = async (cookie?: string) =>
			(await probe.request('/who', { headers: cookie ? { cookie } : {} })).json();
		expect(await who(`other=1; ${SESSION_COOKIE}=${token}`)).toEqual({
			id,
			name,
			nameKey: nameKey(name)
		});
		expect(await who()).toBeNull();
		expect(await who(`${SESSION_COOKIE}=nope`)).toBeNull();
		expect(await sessionUserFromCookieHeader(`a=b; ${SESSION_COOKIE}=${token}`)).toEqual({
			id,
			name,
			nameKey: nameKey(name)
		});
		expect(await sessionUserFromCookieHeader(undefined)).toBeNull();
		await browser.logout();
		expect(await who(`${SESSION_COOKIE}=${token}`)).toBeNull();
		expect(await sessionUserFromCookieHeader(`${SESSION_COOKIE}=${token}`)).toBeNull();
	});
});

describe('rate limits', () => {
	const TIGHT: AccountLimits = {
		loginPerIp: { limit: 6, windowMs: 60_000, maxKeys: 100 },
		loginFailuresPerNameFromIp: { limit: 3, windowMs: 60_000, maxKeys: 100 },
		loginFailuresPerName: { limit: 5, windowMs: 60_000, maxKeys: 100 },
		registerPerIp: { limit: 4, windowMs: 60_000, maxKeys: 100 },
		registerPerName: { limit: 2, windowMs: 60_000, maxKeys: 100 },
		savesPerAccount: { limit: 3, windowMs: 60_000, maxKeys: 100 },
		renamesPerAccount: { limit: 2, windowMs: 60_000, maxKeys: 100 },
		welcomePerIp: { limit: 3, windowMs: 60_000, maxKeys: 100 }
	};
	let address = 0;
	/** A browser at an address no other browser in these tests has, or at `ip`. */
	function from(
		target: ReturnType<typeof createApp>,
		ip = `10.9.${address >> 8}.${address++ & 255}`
	) {
		return new Browser(target, { 'x-forwarded-for': ip });
	}

	async function expectTooMany(res: Response): Promise<void> {
		expect(res.status).toBe(429);
		const retryAfter = Number(res.headers.get('retry-after'));
		expect(retryAfter).toBeGreaterThanOrEqual(1);
		expect(retryAfter).toBeLessThanOrEqual(60);
		expect(await res.json()).toEqual({ error: 'too many tries', retryAfter });
	}

	it('stops a name after three wrong passwords from one address, even with the right one; the kid elsewhere still logs in', async () => {
		const limited = createApp({ limits: TIGHT });
		const { name } = await account();
		const guesser = '10.8.1.1';
		for (let i = 0; i < 3; i++) {
			expect((await from(limited, guesser).login(name, 'wrong')).status).toBe(401);
		}
		await expectTooMany(await from(limited, guesser).login(name, 'secret'));
		await expectTooMany(await from(limited, guesser).login(name.toUpperCase(), 'secret'));
		expect((await from(limited, '10.8.1.2').login(name, 'secret')).status).toBe(200);
		const other = await account();
		expect((await from(limited, guesser).login(other.name)).status).toBe(200);
	});

	it('stops a name for everyone after five wrong passwords from all addresses together', async () => {
		const limited = createApp({ limits: TIGHT });
		const { name } = await account();
		for (let i = 0; i < 5; i++) expect((await from(limited).login(name, 'wrong')).status).toBe(401);
		await expectTooMany(await from(limited).login(name, 'secret'));
		await expectTooMany(await from(limited).login(name.toLowerCase(), 'secret'));
		const other = await account();
		expect((await from(limited).login(other.name)).status).toBe(200);
	});

	it('counts no right password against its name', async () => {
		const limited = createApp({ limits: TIGHT });
		const { name } = await account();
		const home = '10.8.1.3';
		for (let i = 0; i < 5; i++) expect((await from(limited, home).login(name)).status).toBe(200);
		expect((await from(limited, home).login(name, 'wrong')).status).toBe(401);
	});

	it('of wrong passwords racing each other, from one address or from many, no more than the limit are tried', async () => {
		const limited = createApp({ limits: TIGHT });
		const one = await account();
		const fromOne = await Promise.all(
			Array.from({ length: 8 }, () => from(limited, '10.8.1.4').login(one.name, 'wrong'))
		);
		expect(fromOne.map((r) => r.status).sort()).toEqual([401, 401, 401, 429, 429, 429, 429, 429]);
		const many = await account();
		const fromMany = await Promise.all(
			Array.from({ length: 8 }, () => from(limited).login(many.name, 'wrong'))
		);
		expect(fromMany.map((r) => r.status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
	});

	it('blocks an address after six login tries, whatever the names; other addresses go on', async () => {
		const limited = createApp({ limits: TIGHT });
		const { name } = await account();
		const ip = '10.8.0.1';
		for (let i = 0; i < 6; i++) {
			expect((await from(limited, ip).login(freshName(), 'wrong')).status).toBe(401);
		}
		expect((await from(limited, ip).login(name)).status).toBe(429);
		expect((await from(limited).login(name)).status).toBe(200);
	});

	it('reads the address a proxy of ours saw: the last X-Forwarded-For entry', async () => {
		const limited = createApp({ limits: TIGHT });
		for (let i = 0; i < 6; i++) {
			const res = await from(limited, `spoof-${i}, 10.8.0.2`).login(freshName(), 'wrong');
			expect(res.status).toBe(401);
		}
		expect((await from(limited, 'another-spoof, 10.8.0.2').login(freshName())).status).toBe(429);
	});

	it('counts an IPv6 client by its /64, where every address is theirs to pick', async () => {
		const limited = createApp({ limits: TIGHT });
		for (let i = 0; i < 6; i++) {
			const res = await from(limited, `2001:db8:9:9::${i + 1}`).login(freshName(), 'wrong');
			expect(res.status).toBe(401);
		}
		expect((await from(limited, '2001:db8:9:9:ffff::77').login(freshName())).status).toBe(429);
		expect((await from(limited, '2001:db8:9:a::1').login(freshName())).status).toBe(401);
	});

	it("limits an account's save PUTs, before reading them; other accounts go on", async () => {
		const limited = createApp({ limits: TIGHT });
		const mine = await account();
		const theirs = await account();
		const as = (browser: Browser) => {
			const b = new Browser(limited);
			b.cookie = browser.cookie;
			b.account = browser.account;
			return b;
		};
		for (let seq = 1; seq <= 3; seq++)
			expect((await as(mine.browser).putSave(doc(seq))).status).toBe(200);
		await expectTooMany(await as(mine.browser).putSave(doc(4)));
		await expectTooMany(await as(mine.browser).putSave('not even JSON'));
		await expectTooMany(await as(mine.browser).keep(doc(1, 'guest-game')));
		expect((await as(theirs.browser).putSave(doc(1))).status).toBe(200);
		expect((await as(mine.browser).getSave()).status).toBe(200);
		expect(await keptAside(mine.name)).toEqual([]);
	});

	it('counts games kept with the account among its save PUTs', async () => {
		const limited = createApp({ limits: TIGHT });
		const { browser } = await account();
		const as = new Browser(limited);
		as.cookie = browser.cookie;
		as.account = browser.account;
		expect((await as.keep(doc(1, 'guest-1'))).status).toBe(200);
		expect((await as.keep(doc(1, 'guest-2'))).status).toBe(200);
		expect((await as.putSave(doc(1))).status).toBe(200);
		await expectTooMany(await as.keep(doc(1, 'guest-3')));
		await expectTooMany(await as.putSave(doc(2)));
	});

	it("limits an account's new names: two land, then it waits; a taken one or the same name counts none", async () => {
		const limited = createApp({ limits: TIGHT });
		const mine = await account();
		const theirs = await account();
		const as = new Browser(limited, { 'x-forwarded-for': '10.8.2.1' });
		as.cookie = mine.browser.cookie;
		as.home = mine.browser.home;
		as.account = mine.browser.account;
		expect((await as.rename(theirs.name)).status).toBe(409);
		expect((await as.rename(mine.name)).status).toBe(200);
		expect((await as.rename(freshName())).status).toBe(200);
		expect((await as.rename(freshName())).status).toBe(200);
		const stuck = as.account;
		await expectTooMany(await as.rename(freshName()));
		expect(as.account).toBe(stuck);
		const other = new Browser(limited, { 'x-forwarded-for': '10.8.2.2' });
		other.cookie = theirs.browser.cookie;
		other.home = theirs.browser.home;
		other.account = theirs.browser.account;
		expect((await other.rename(freshName())).status).toBe(200);
	});

	it('counts a wrong password away from home as a wrong login for the name: the guesser is stopped, the kid at home is not', async () => {
		const limited = createApp({ limits: TIGHT });
		const { browser: home, name } = await account();
		const guesser = from(limited, '10.8.3.1');
		expect((await guesser.login(name)).status).toBe(200);
		expect((await guesser.rename(freshName(), 'wrong')).status).toBe(403);
		expect((await guesser.newPassword('nyt kodeord', 'wrong')).status).toBe(403);
		expect((await guesser.rename(freshName(), 'wrong')).status).toBe(403);
		await expectTooMany(await guesser.rename(freshName(), 'secret'));
		await expectTooMany(await from(limited, '10.8.3.1').login(name, 'secret'));
		const atHome = new Browser(limited, { 'x-forwarded-for': '10.8.3.2' });
		atHome.cookie = home.cookie;
		atHome.home = home.home;
		atHome.account = home.account;
		expect((await atHome.rename(freshName())).status).toBe(200);
	});

	it('blocks an address after four registrations, and a name after two tries', async () => {
		const limited = createApp({ limits: TIGHT });
		const ip = '10.8.0.3';
		for (let i = 0; i < 4; i++)
			expect((await from(limited, ip).register(freshName())).status).toBe(201);
		expect((await from(limited, ip).register(freshName())).status).toBe(429);
		const name = freshName();
		expect((await from(limited).register(name)).status).toBe(201);
		expect((await from(limited).register(name.toLowerCase())).status).toBe(409);
		expect((await from(limited).register(name)).status).toBe(429);
	});
});

describe('the account’s own browser', () => {
	function homeCookieSent(res: Response): string | undefined {
		return res.headers.getSetCookie().find((set) => set.startsWith(`${HOME_COOKIE}=`));
	}
	async function homeNamesOf(browser: Browser): Promise<unknown> {
		return (await browser.request('GET', '/home')).json();
	}
	function loginAtHome(browser: Browser, name: string) {
		return browser.request('POST', '/login', { name, home: true });
	}
	/** An account made before homes: no home, logged in on `browser` with a session of its own. */
	async function homeless(): Promise<{ browser: Browser; name: string }> {
		const name = freshName();
		const [user] = await db
			.insert(users)
			.values({ name, nameKey: nameKey(name), passwordHash: await hashPassword('secret') })
			.returning({ id: users.id });
		const browser = new Browser();
		browser.cookie = await createSession(db, user!.id);
		browser.account = name;
		return { browser, name };
	}

	it('is the browser the account is made in: an HttpOnly key for the account routes alone, kept only as a hash', async () => {
		const browser = new Browser();
		const name = freshName();
		const res = await browser.register(name);
		const set = homeCookieSent(res)!;
		expect(set).toMatch(/HttpOnly/i);
		expect(set).toMatch(/SameSite=Lax/i);
		expect(set).toMatch(/Path=\/api\/account(;|$)/);
		expect(set).toMatch(new RegExp(`Max-Age=${400 * 86400}`));
		expect(browser.home).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect((await userRow(name))!.homeHash).toBe(sha256(browser.home!));
		expect(await homeNamesOf(browser)).toEqual({ names: [name] });
		expect(await homeNamesOf(new Browser())).toEqual({ names: [] });
	});

	it('logs in with the name alone there, whatever its case, and nowhere else', async () => {
		const { browser: home, name } = await account();
		expect((await home.logout()).status).toBe(200);
		expect(await home.me()).toEqual({ user: null });
		const res = await loginAtHome(home, name.toUpperCase());
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ user: { name } });
		expect(await home.me()).toEqual({ user: { name, home: true } });
		// Another browser, one with a made-up key, and a name with no account: no.
		const elsewhere = new Browser();
		const guessed = new Browser();
		guessed.home = 'A'.repeat(43);
		for (const [browser, typed] of [
			[elsewhere, name],
			[guessed, name],
			[home, freshName()],
			[home, 'x'.repeat(500)]
		] as const) {
			const no = await loginAtHome(browser, typed);
			expect(no.status).toBe(401);
			expect(await no.json()).toEqual({ error: 'not home' });
			expect(sessionCookieSent(no)).toBeUndefined();
		}
		expect(await elsewhere.me()).toEqual({ user: null });
	});

	it('is one key a browser: a tablet two kids share is home to both, and each logs in by name', async () => {
		const tablet = new Browser();
		const first = freshName();
		const second = freshName();
		expect((await tablet.register(first)).status).toBe(201);
		const key = tablet.home;
		expect((await tablet.register(second)).status).toBe(201);
		expect(tablet.home).toBe(key);
		expect(await homeNamesOf(tablet)).toEqual({ names: [first, second] });
		expect((await loginAtHome(tablet, first)).status).toBe(200);
		expect(await tablet.me()).toEqual({ user: { name: first, home: true } });
	});

	it('never moves when the account logs in somewhere else', async () => {
		const { browser: home, name } = await account();
		const before = (await userRow(name))!.homeHash;
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		expect(homeCookieSent(await other.request('GET', '/me'))).toBeUndefined();
		expect(other.home).toBeNull();
		expect((await userRow(name))!.homeHash).toBe(before);
		expect(await homeNamesOf(other)).toEqual({ names: [] });
		expect(await home.me()).toEqual({ user: { name, home: true } });
	});

	it('an account made before homes takes a browser only while it is logged in there alone', async () => {
		const { browser: only, name } = await homeless();
		expect(await only.me()).toEqual({ user: { name, home: true } });
		expect(only.home).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect((await userRow(name))!.homeHash).toBe(sha256(only.home!));
		// A second browser logged in later finds the home taken.
		const later = new Browser();
		expect((await later.login(name)).status).toBe(200);
		expect(await later.me()).toEqual({ user: { name, home: false } });
		expect(later.home).toBeNull();
	});

	it('an account logged in on two devices before homes lets neither take it: a stale school computer takes nothing', async () => {
		const { browser: laptop, name } = await homeless();
		const school = new Browser();
		school.cookie = await createSession(db, (await userRow(name))!.id);
		school.account = name;
		expect(await school.me()).toEqual({ user: { name, home: false } });
		expect(await laptop.me()).toEqual({ user: { name, home: false } });
		expect((await userRow(name))!.homeHash).toBeNull();
		// Nor does a password login beside them.
		const third = new Browser();
		expect((await third.login(name)).status).toBe(200);
		expect(await third.me()).toEqual({ user: { name, home: false } });
		// Neither can pick a new password.
		const tried = await school.request('POST', '/password', { password: 'stolen' }, school.named());
		expect(tried.status).toBe(403);
		// Once the laptop is the only one logged in, it takes it at its next start.
		expect((await school.logout()).status).toBe(200);
		expect((await third.logout()).status).toBe(200);
		expect(await laptop.me()).toEqual({ user: { name, home: true } });
	});

	it('binds only a key the server made: a key planted in the browser homes nobody', async () => {
		const planted = 'P'.repeat(43);
		const browser = new Browser();
		browser.home = planted;
		const name = freshName();
		expect((await browser.register(name)).status).toBe(201);
		expect(browser.home).not.toBe(planted);
		expect((await userRow(name))!.homeHash).toBe(sha256(browser.home!));
		const attacker = new Browser();
		attacker.home = planted;
		expect((await loginAtHome(attacker, name)).status).toBe(401);
		// A key some account already has is the browser's own: a sibling's account shares it.
		const key = browser.home;
		const sibling = freshName();
		expect((await browser.register(sibling)).status).toBe(201);
		expect(browser.home).toBe(key);
	});

	it('is where the password can be changed: others are logged out, this browser stays in', async () => {
		const { browser: home, name } = await account();
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		const changed = await home.request(
			'POST',
			'/password',
			{ password: 'nyt kodeord' },
			home.named()
		);
		expect(changed.status).toBe(200);
		expect(await changed.json()).toEqual({ ok: true });
		expect(sessionCookieSent(changed)).toBeUndefined();
		expect(await home.me()).toEqual({ user: { name, home: true } });
		expect(await other.me()).toEqual({ user: null });
		expect((await new Browser().login(name, 'secret')).status).toBe(401);
		expect((await new Browser().login(name, 'nyt kodeord')).status).toBe(200);
	});

	it('refuses a new password anywhere else without the password, without a session, for another account, or against the rules', async () => {
		const { browser: home, name } = await account();
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		// Away from home with no password, as a build before away changes sent it.
		const away = await other.request('POST', '/password', { password: 'stolen' }, other.named());
		expect(away.status).toBe(403);
		expect(await away.json()).toEqual({ error: 'not home' });
		const wrong = await other.request(
			'POST',
			'/password',
			{ password: 'stolen', current: 'not it' },
			other.named()
		);
		expect(wrong.status).toBe(403);
		expect(await wrong.json()).toEqual({ error: 'wrong password' });
		// The home key without the session: not logged in.
		const keyOnly = new Browser();
		keyOnly.home = home.home;
		keyOnly.account = name;
		expect(
			(await keyOnly.request('POST', '/password', { password: 'stolen' }, keyOnly.named())).status
		).toBe(401);
		// No account named, or another one named.
		expect((await home.request('POST', '/password', { password: 'stolen' })).status).toBe(400);
		const { name: someoneElse } = await account();
		expect(
			(
				await home.request(
					'POST',
					'/password',
					{ password: 'stolen' },
					{ 'x-animath-account': encodeURIComponent(someoneElse) }
				)
			).status
		).toBe(401);
		const short = await home.request('POST', '/password', { password: 'ab' }, home.named());
		expect(short.status).toBe(400);
		expect(await short.json()).toEqual({ error: 'bad password', reason: 'short' });
		expect((await home.request('POST', '/password', {}, home.named())).status).toBe(400);
		// Nothing changed: the old password still works, and the other browser is still in.
		expect((await new Browser().login(name, 'secret')).status).toBe(200);
		expect(await other.me()).toEqual({ user: { name, home: false } });
	});
});

describe('a new name', () => {
	/** The account's former names, as stored: `name_key` → `name`. */
	async function formerOf(name: string): Promise<Record<string, string>> {
		const user = await userRow(name);
		const rows = await db.select().from(formerNames).where(eq(formerNames.userId, user!.id));
		return Object.fromEntries(rows.map((row) => [row.nameKey, row.name]));
	}

	it('at home: the account and its save take it, every browser stays logged in, and it logs in by the new name only', async () => {
		const name = freshName();
		const home = new Browser();
		expect((await home.register(name, 'secret', doc(3, 'game-a', { name }))).status).toBe(201);
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		const next = freshName();
		const res = await home.rename(next);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ user: { name: next } });
		expect(sessionCookieSent(res)).toBeUndefined();
		const row = await userRow(next);
		expect(row?.nameKey).toBe(nameKey(next));
		expect(await userRow(name)).toBeUndefined();
		expect(await formerOf(next)).toEqual({ [nameKey(name)]: name });
		// The save takes the name, and nothing else in it changes.
		expect(await storedSave(next)).toEqual(doc(3, 'game-a', { name: next }));
		expect(await home.me()).toEqual({ user: { name: next, home: true } });
		expect(await other.me()).toEqual({ user: { name: next, home: false } });
		expect(await (await home.request('GET', '/home')).json()).toEqual({ names: [next] });
		expect((await new Browser().login(next)).status).toBe(200);
		expect((await new Browser().login(name)).status).toBe(401);
	});

	it('leaves a save with no name in it as it was', async () => {
		const { browser, name } = await account(doc(2));
		const next = freshName();
		expect((await browser.rename(next)).status).toBe(200);
		expect(await storedSave(next)).toEqual(doc(2));
		expect(name).not.toBe(next);
	});

	it('tells a page still playing the account by its old name the new one, and takes nothing from it', async () => {
		const name = freshName();
		const home = new Browser();
		expect((await home.register(name, 'secret', doc(3, 'game-a', { name }))).status).toBe(201);
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		const next = freshName();
		expect((await home.rename(next)).status).toBe(200);
		// `other` still names the account by its old name.
		const put = await other.putSave(doc(9, 'game-a', { name }));
		expect(put.status).toBe(401);
		expect(await put.json()).toEqual({ error: 'account renamed', name: next });
		const get = await other.getSave();
		expect(get.status).toBe(401);
		expect(await get.json()).toEqual({ error: 'account renamed', name: next });
		expect(await storedSave(next)).toEqual(doc(3, 'game-a', { name: next }));
		expect(await other.me(other.named())).toEqual({
			user: { name: next, home: false, renamed: true }
		});
		// Named by its name now, by none, or by a name it never had: nothing renamed.
		expect(await other.me({ 'x-animath-account': encodeURIComponent(next) })).toEqual({
			user: { name: next, home: false }
		});
		expect(await other.me()).toEqual({ user: { name: next, home: false } });
		const { name: stranger } = await account();
		expect(await other.me({ 'x-animath-account': encodeURIComponent(stranger) })).toEqual({
			user: { name: next, home: false }
		});
		// Its logout by the old name ends its session.
		expect((await other.logout()).status).toBe(200);
		expect(await other.me()).toEqual({ user: null });
		expect(await home.me()).toEqual({ user: { name: next, home: true } });
	});

	it("tells a page another account's old name means nothing to this session: not logged in", async () => {
		const { browser: renamer, name: old } = await account();
		expect((await renamer.rename(freshName())).status).toBe(200);
		const { browser } = await account();
		const res = await browser.request('GET', '/save', undefined, {
			'x-animath-account': encodeURIComponent(old)
		});
		expect(res.status).toBe(401);
		expect(await res.json()).toEqual({ error: 'not logged in' });
	});

	it('a save written as the old name, after the new one landed, is refused with the new name', async () => {
		const { browser, name } = await account(doc(1));
		const user = await userRow(name);
		const next = freshName();
		expect((await browser.rename(next)).status).toBe(200);
		const write = doc(5) as unknown as SaveWrite;
		expect(await writeAccountSave(user!.id, write, name)).toEqual({
			kind: 'renamed',
			name: next
		});
		expect(await storedSave(next)).toEqual(doc(1));
		expect(await writeAccountSave(user!.id, write, next)).toEqual({ kind: 'saved' });
	});

	it('a new name in another case only is a new name too: a page playing the old spelling hears it, and puts it back nowhere', async () => {
		const name = freshName().toLowerCase();
		const home = new Browser();
		expect((await home.register(name, 'secret', doc(3, 'game-a', { name }))).status).toBe(201);
		const other = new Browser();
		expect((await other.login(name)).status).toBe(200);
		const next = name.toUpperCase();
		const res = await home.rename(next);
		expect([res.status, await res.json()]).toEqual([200, { user: { name: next } }]);
		expect(await formerOf(next)).toEqual({});
		expect(await storedSave(next)).toEqual(doc(3, 'game-a', { name: next }));
		// `other` still spells it the old way.
		const put = await other.putSave(doc(9, 'game-a', { name }));
		expect([put.status, await put.json()]).toEqual([401, { error: 'account renamed', name: next }]);
		expect(await storedSave(next)).toEqual(doc(3, 'game-a', { name: next }));
		expect(await other.me(other.named())).toEqual({
			user: { name: next, home: false, renamed: true }
		});
		expect(await home.me(home.named())).toEqual({ user: { name: next, home: true } });
		// A save already past the session check when the new spelling landed is refused too.
		const user = await userRow(next);
		expect(await writeAccountSave(user!.id, doc(9) as unknown as SaveWrite, name)).toEqual({
			kind: 'renamed',
			name: next
		});
		// Logging in by any spelling gives the page the account's own.
		const again = new Browser();
		expect((await again.login(name)).status).toBe(200);
		expect(again.account).toBe(next);
		expect((await again.putSave(doc(10, 'game-a', { name: next }))).status).toBe(200);
	});

	it('keeps a former name its account’s: nobody registers it or takes it, in any case; the account takes it back', async () => {
		const { browser: a, name: first } = await account();
		const second = freshName();
		expect((await a.rename(second)).status).toBe(200);
		for (const typed of [first, first.toUpperCase(), ` ${first.toLowerCase()} `]) {
			const res = await new Browser().register(typed);
			expect(res.status).toBe(409);
			expect(await res.json()).toEqual({ error: 'name taken' });
		}
		// An old name logs nobody in, with the right password or the name alone on the account's own browser.
		const byOld = await new Browser().login(first);
		expect([byOld.status, await byOld.json()]).toEqual([401, { error: 'wrong name or password' }]);
		const atHome = await a.request('POST', '/login', { name: first, home: true });
		expect([atHome.status, await atHome.json()]).toEqual([401, { error: 'not home' }]);
		const { browser: b, name: bName } = await account();
		const taking = await b.rename(first.toLowerCase());
		expect(taking.status).toBe(409);
		expect(await taking.json()).toEqual({ error: 'name taken' });
		expect(await userRow(bName)).toBeDefined();
		// Its own former name the account takes back, and the name it leaves stays its own.
		expect((await a.rename(first)).status).toBe(200);
		expect(await formerOf(first)).toEqual({ [nameKey(second)]: second });
		expect((await new Browser().register(second)).status).toBe(409);
		expect((await b.rename(second)).status).toBe(409);
	});

	it('a change of case or spacing keeps the key, and keeps no former name', async () => {
		const name = `Pip ${freshName()}`;
		const browser = new Browser();
		expect((await browser.register(name)).status).toBe(201);
		const louder = name.toUpperCase();
		expect((await browser.rename(louder)).status).toBe(200);
		expect((await userRow(louder))?.nameKey).toBe(nameKey(name));
		expect(await formerOf(louder)).toEqual({});
		expect(await browser.me()).toEqual({ user: { name: louder, home: true } });
	});

	it('the name it has already changes nothing', async () => {
		const { browser, name } = await account();
		const res = await browser.rename(name);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ user: { name } });
		expect(await formerOf(name)).toEqual({});
	});

	it('away from home it needs the password: none or a wrong one changes nothing, the right one renames', async () => {
		const { browser: home, name } = await account();
		const away = new Browser();
		expect((await away.login(name)).status).toBe(200);
		const next = freshName();
		const none = await away.rename(next);
		expect(none.status).toBe(403);
		expect(await none.json()).toEqual({ error: 'not home' });
		const wrong = await away.rename(next, 'not it');
		expect(wrong.status).toBe(403);
		expect(await wrong.json()).toEqual({ error: 'wrong password' });
		expect((await away.rename(next, 'ab')).status).toBe(403);
		expect(await userRow(name)).toBeDefined();
		expect((await away.rename(next, 'secret')).status).toBe(200);
		expect(await away.me()).toEqual({ user: { name: next, home: false } });
		expect(await home.me()).toEqual({ user: { name: next, home: true } });
	});

	it('refuses a name the rules refuse, one too long to look at, a taken one, and a request that is no rename', async () => {
		const { browser, name } = await account();
		const rude = await browser.rename('x');
		expect(rude.status).toBe(400);
		expect(await rude.json()).toEqual({ error: 'bad name', reason: 'short' });
		const long = await browser.rename('A'.repeat(101));
		expect(long.status).toBe(400);
		expect(await long.json()).toEqual({ error: 'bad name', reason: 'long' });
		const { name: theirs } = await account();
		expect((await browser.rename(theirs.toUpperCase())).status).toBe(409);
		expect((await browser.request('POST', '/name', {}, browser.named())).status).toBe(400);
		expect((await browser.request('POST', '/name', { name: 'Fresh One' })).status).toBe(400);
		expect(
			(
				await browser.request(
					'POST',
					'/name',
					{ name: 'Fresh One' },
					{ 'x-animath-account': encodeURIComponent(theirs) }
				)
			).status
		).toBe(401);
		const loggedOut = new Browser();
		loggedOut.account = name;
		expect((await loggedOut.rename('Fresh One')).status).toBe(401);
		expect(await formerOf(name)).toEqual({});
	});

	it('a claim on a name waits for one that holds it, and sees the former name it left', async () => {
		const { name: holderName } = await account();
		const holder = await userRow(holderName);
		const { browser: renamer } = await account();
		const wanted = freshName();
		const key = nameKey(wanted);
		/** Claims waiting for the name's lock (`holdNames`), by its key. */
		const waiting = async () => {
			const rows = await db.execute<{ n: number }>(sql`
				select count(*)::int as n from pg_locks
				where locktype = 'advisory' and not granted and classid = 7231 and objid = hashtext(${key})::oid`);
			return rows.rows[0]?.n ?? 0;
		};
		let register: Promise<Response> | undefined;
		let rename: Promise<Response> | undefined;
		await db.transaction(async (tx) => {
			// As a rename away from `wanted` does: the name held, its former name written, not yet landed.
			await holdNames(tx, [key]);
			await tx.insert(formerNames).values({ nameKey: key, userId: holder!.id, name: wanted });
			register = new Browser().register(wanted);
			rename = renamer.rename(wanted);
			const until = Date.now() + 30_000;
			while ((await waiting()) < 2 && Date.now() < until)
				await new Promise((r) => setTimeout(r, 50));
		});
		expect((await register!).status).toBe(409);
		expect((await rename!).status).toBe(409);
	});
});

describe('a new password away from home', () => {
	it('needs the password now, and logs every other browser out, keeping this one', async () => {
		const { browser: home, name } = await account();
		const away = new Browser();
		expect((await away.login(name)).status).toBe(200);
		const third = new Browser();
		expect((await third.login(name)).status).toBe(200);
		const changed = await away.newPassword('nyt kodeord', 'secret');
		expect(changed.status).toBe(200);
		expect(await changed.json()).toEqual({ ok: true });
		expect(sessionCookieSent(changed)).toBeUndefined();
		expect(await away.me()).toEqual({ user: { name, home: false } });
		expect(await home.me()).toEqual({ user: null });
		expect(await third.me()).toEqual({ user: null });
		expect((await new Browser().login(name, 'secret')).status).toBe(401);
		expect((await new Browser().login(name, 'nyt kodeord')).status).toBe(200);
		// Home keeps its home: its name alone logs it in again.
		expect((await home.request('POST', '/login', { name, home: true })).status).toBe(200);
	});

	it('a rule-breaking new password is said before the password now is looked at', async () => {
		const { name } = await account();
		const away = new Browser();
		expect((await away.login(name)).status).toBe(200);
		const short = await away.newPassword('ab', 'not it');
		expect(short.status).toBe(400);
		expect(await short.json()).toEqual({ error: 'bad password', reason: 'short' });
	});
});
