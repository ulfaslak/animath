import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../src/copy/languages';
import {
	IDEA_MAX_LENGTH,
	IDEA_TIMEOUT_MS,
	QUIET_DEFAULT_MS,
	QUIET_MAX_MS,
	clipIdea
} from '../src/ideas';

/**
 * A kid's idea goes to the game's own server with the session cookie, and the
 * card hears one of three outcomes, decided only from the answer's status.
 * After a `429` the page sends nothing until the wait is over.
 */

/** The module afresh for each test: a `429` in one test keeps that module quiet. */
let sendIdea: typeof import('../src/ideas').sendIdea;
/** Who the page plays, the module `ideas.ts` reads it from (the fresh one). */
let account: typeof import('../src/state/account.svelte').account;
beforeEach(async () => {
	vi.resetModules();
	({ account } = await import('../src/state/account.svelte'));
	({ sendIdea } = await import('../src/ideas'));
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

type Answer = { status: number; json?: unknown; html?: string } | 'network error';

/** Answer every request with `a`, and keep the requests. */
function answer(a: Answer): { url: string; init: RequestInit | undefined }[] {
	const seen: { url: string; init: RequestInit | undefined }[] = [];
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		seen.push({ url, init });
		if (a === 'network error') throw new TypeError('Failed to fetch');
		if (a.status === 204) return new Response(null, { status: 204 });
		if (a.html !== undefined) {
			return new Response(a.html, { status: a.status, headers: { 'content-type': 'text/html' } });
		}
		return new Response(JSON.stringify(a.json ?? null), {
			status: a.status,
			headers: { 'content-type': 'application/json' }
		});
	});
	return seen;
}

describe('sendIdea', () => {
	it('posts the text, the language and the build as JSON, with the session cookie, and is sent on 204', async () => {
		const seen = answer({ status: 204 });
		expect(await sendIdea('More dragons, please!\nAnd snow.', 'da')).toBe('sent');
		expect(seen).toHaveLength(1);
		const { url, init } = seen[0]!;
		expect(url).toBe('/api/ideas');
		expect(init?.method).toBe('POST');
		expect(init?.credentials).toBe('same-origin');
		expect(new Headers(init?.headers).get('content-type')).toBe('application/json');
		expect(JSON.parse(String(init?.body))).toStrictEqual({
			text: 'More dragons, please!\nAnd snow.',
			lang: 'da',
			build: 'dev'
		});
	});

	it('names the account the page plays, URI-encoded, and none for a guest', async () => {
		const seen = answer({ status: 204 });
		await sendIdea('hi', 'en');
		account.name = 'Anna Sofie';
		await sendIdea('hi', 'en');
		const named = seen.map((r) => new Headers(r.init?.headers).get('x-animath-account'));
		expect(named).toEqual([null, 'Anna%20Sofie']);
		expect(seen.every((r) => r.init?.credentials === 'same-origin')).toBe(true);
	});

	it("is too-many on a 429, the API's own or nginx's", async () => {
		answer({ status: 429, json: { error: 'too many ideas', retryAfter: 120 } });
		expect(await sendIdea('hi', 'en')).toBe('too-many');
		vi.resetModules();
		({ sendIdea } = await import('../src/ideas'));
		answer({ status: 429, html: '<html>429 Too Many Requests</html>' });
		expect(await sendIdea('hi', 'en')).toBe('too-many');
	});

	it('after a 429, sends nothing until the wait it asked for is over', async () => {
		vi.useFakeTimers();
		const cases: [Answer, number][] = [
			[{ status: 429, json: { error: 'too many ideas', retryAfter: 120 } }, 120_000],
			[{ status: 429, html: '<html>429 Too Many Requests</html>' }, QUIET_DEFAULT_MS],
			[{ status: 429, json: { error: 'too many ideas', retryAfter: 86_400 } }, QUIET_MAX_MS]
		];
		for (const [refusal, wait] of cases) {
			vi.resetModules();
			({ sendIdea } = await import('../src/ideas'));
			answer(refusal);
			expect(await sendIdea('hi', 'en')).toBe('too-many');
			const seen = answer({ status: 204 });
			for (let press = 0; press < 5; press++) expect(await sendIdea('hi', 'en')).toBe('too-many');
			await vi.advanceTimersByTimeAsync(wait - 1);
			expect(await sendIdea('hi', 'en')).toBe('too-many');
			expect(seen, JSON.stringify(refusal)).toHaveLength(0);
			await vi.advanceTimersByTimeAsync(1);
			expect(await sendIdea('hi', 'en')).toBe('sent');
			expect(seen).toHaveLength(1);
		}
	});

	it('fails on every other answer and on none, and never throws', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const answers: Answer[] = [
			{ status: 400, json: { error: 'bad idea', detail: 'text' } },
			{ status: 413, json: { error: 'body is bigger than 4096 bytes' } },
			{ status: 403, json: { error: 'wrong origin' } },
			{ status: 503, json: { error: 'not kept' } },
			{ status: 502, html: '<html>The game is waking up</html>' },
			{ status: 500 },
			{ status: 200, json: { ok: true } },
			'network error'
		];
		for (const a of answers) {
			answer(a);
			expect(await sendIdea('a secret idea', 'en'), JSON.stringify(a)).toBe('failed');
		}
		// A refusal is a bug in this build, told to developers without the kid's words.
		expect(error).toHaveBeenCalledTimes(2);
		expect(error.mock.calls.flat().join(' ')).not.toContain('secret');
	});

	it(`gives up after ${IDEA_TIMEOUT_MS} ms with no answer`, async () => {
		vi.useFakeTimers();
		let aborted = false;
		vi.stubGlobal(
			'fetch',
			(_url: string, init?: RequestInit) =>
				new Promise<Response>((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () => {
						aborted = true;
						reject(new DOMException('aborted', 'AbortError'));
					});
				})
		);
		let result: string | undefined;
		void sendIdea('hi', 'en').then((r) => (result = r));
		await vi.advanceTimersByTimeAsync(IDEA_TIMEOUT_MS - 1);
		expect(result).toBeUndefined();
		expect(aborted).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		expect(aborted).toBe(true);
		expect(result).toBe('failed');
	});

	it("names every language as the server's check takes it: two lower-case letters", () => {
		// The server (`LANG` in packages/server/src/ideas.ts) takes any code of
		// this shape; a language added in another shape would have every idea
		// from it refused.
		for (const lang of LANGUAGES) expect(lang).toMatch(/^[a-z]{2}$/);
	});
});

describe('clipIdea', () => {
	it('leaves an idea the server takes as it is', () => {
		expect(clipIdea('a dragon')).toBe('a dragon');
		const full = 'x'.repeat(IDEA_MAX_LENGTH);
		expect(clipIdea(full)).toBe(full);
	});

	it('cuts one too long to the length the server takes, never through an emoji', () => {
		// 251 emoji are 502 UTF-16 units: a box counting what it draws lets them all in.
		const emoji = '🦊'.repeat(251);
		const cut = clipIdea(emoji);
		expect(cut.length).toBeLessThanOrEqual(IDEA_MAX_LENGTH);
		expect(cut).toBe('🦊'.repeat(250));
		// One letter first puts the cut through the 250th fox's pair: the half goes.
		const odd = clipIdea('a' + emoji);
		expect(odd).toBe('a' + '🦊'.repeat(249));
		expect(odd.length).toBe(IDEA_MAX_LENGTH - 1);
		expect(() => encodeURIComponent(odd)).not.toThrow();
	});
});
