import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { codeOf } from '../db/index.js';
import { IDEA_MAX_BYTES, keepIdea, readIdea } from '../ideas.js';
import { RateLimiter, type LimitSpec, type Verdict } from '../rate-limit.js';
import { clientIp, rateKey, readJson, sameOriginJson } from '../request.js';
import { sessionUser } from '../sessions.js';
import { claimedAccount } from './account.js';

/**
 * Ideas from the kids (`ideas.ts`):
 *
 *   POST /api/ideas  { text, lang, build } → 204
 *
 * JSON from a page of this site (`sameOriginJson`: 415, 403), `IDEA_MAX_BYTES`
 * at most (413), an idea `readIdea` takes (400 with the field it did not), and
 * within the limit per address, counted before the body is read and taken
 * back unless the idea was kept (429 with `Retry-After`). 503 when the
 * database does not take it.
 *
 * The idea is an account's only when the page names the account it plays
 * (`x-animath-account`, `claimedAccount`, as the save routes do) and this browser's session is that
 * account's (`sessionUser`, which reads and sends no cookie); else a guest's.
 * The cookie names whichever account the browser logged in to last, in any
 * tab, so a kid's idea in one tab never goes in the name of the sibling who
 * logged in in another; and nothing in the body names an account. The route
 * never answers with a cookie, never logs an idea's text, and only counts the
 * address, in this process's memory.
 *
 * As for the error reports, no limit is shared by every address: a stranger
 * with a few addresses could use it up and shut every kid out. A flood can
 * only push the oldest ideas out of the table (`KEEP_IDEAS`).
 */

export interface IdeaLimits {
	/** Ideas from one address (`rateKey`). */
	perAddress: LimitSpec;
}

const MINUTE = 60_000;

/**
 * A kid takes a minute or more to write an idea, so 10 in 10 minutes is a kid
 * writing without a stop, or a few kids behind one school address at once.
 * One address alone adds 1,440 a day at most, so it takes a week to push a
 * full table (`KEEP_IDEAS`, 10,000) out. Only an idea kept counts: a refusal
 * or the database's failure is taken back, so a class pressing Send again
 * through an outage, or a classmate sending junk, uses up nobody's window
 * (nginx's guard on POSTs bounds a flood of those). The count is this
 * process's: a restart or a deploy starts it again.
 */
export const IDEA_LIMITS: IdeaLimits = {
	perAddress: { limit: 10, windowMs: 10 * MINUTE, maxKeys: 10_000 }
};

function tooMany(c: Context, verdict: Extract<Verdict, { ok: false }>) {
	c.header('Retry-After', String(verdict.retryAfterSeconds));
	return c.json({ error: 'too many ideas', retryAfter: verdict.retryAfterSeconds }, 429);
}

export function ideasRoute(limits: IdeaLimits) {
	const perAddress = new RateLimiter(limits.perAddress);

	const limited: MiddlewareHandler = async (c, next) => {
		const key = rateKey(clientIp(c));
		// Counted before the body is read, so ideas racing each other cannot all slip under.
		const verdict = perAddress.hit(key);
		if (!verdict.ok) return tooMany(c, verdict);
		await next();
		if (c.res.status !== 204) perAddress.refund(key);
	};

	return new Hono().post(
		'/',
		sameOriginJson,
		limited,
		bodyLimit({
			maxSize: IDEA_MAX_BYTES,
			onError: (c) => c.json({ error: `body is bigger than ${IDEA_MAX_BYTES} bytes` }, 413)
		}),
		async (c) => {
			const body = await readJson(c);
			if (body === undefined) return c.json({ error: 'body is not valid JSON' }, 400);
			const read = readIdea(body);
			if (!read.ok) return c.json({ error: 'bad idea', detail: read.detail }, 400);
			try {
				const named = claimedAccount(c);
				const user = typeof named === 'string' ? await sessionUser(c) : null;
				await keepIdea(read.idea, user !== null && user.nameKey === named ? user.id : null);
			} catch (error) {
				// Never the idea itself: a kid's words have no place in the log.
				console.error(`idea not kept (${codeOf(error)})`);
				return c.json({ error: 'not kept' }, 503);
			}
			return c.body(null, 204);
		}
	);
}
