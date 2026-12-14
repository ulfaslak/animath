import { IDEA_MAX_LENGTH } from '@mathgame/engine';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { BUILD, cleanLine } from './client-errors.js';
import { codeOf, db } from './db/index.js';
import { ideas, users } from './db/schema.js';

/**
 * Ideas the kids send from the game ([[DECISIONS]] § Deployment): a wish, a
 * bug they saw, anything, so the human can read what the players want and
 * react over time. Only the admin reads them (`admin ideas`, the roster),
 * never another player: the game has no chat.
 *
 * An idea says which account sent it when the kid was logged in, and the
 * route takes that from the server's own session, never from the body. It
 * keeps nothing about the browser or the address; the route counts the
 * address for its limit, in memory. Anyone can send one, so each is read as a
 * stranger's: every field checked, its text one line cleaned as an error
 * report's is (`cleanLine`), and the table kept to `KEEP_IDEAS`.
 */

/** The largest body the route reads. A text box's 500 characters, every one escaped (`\u0001`), are under 3.1 KiB with the rest. */
export const IDEA_MAX_BYTES = 4 * 1024;
/** An idea's text, cleaned: 1 to this many UTF-16 units (the engine's, which the client's box keeps too). */
export { IDEA_MAX_LENGTH };
/** Every idea but the newest this many goes as one comes in. No age limit: ideas are kept to be read. */
export const KEEP_IDEAS = 10_000;
/** `admin ideas`' window when `--days` names none: two weeks, the roster's when it has nothing to compare with. */
export const IDEAS_DAYS = 14;

/** A language code as the game's are (`LANGUAGES` in the client's `copy/languages.ts`): a label for the reader, never a list to fall behind. */
const LANG = /^[a-z]{2}$/;

/** An idea as it is kept, but for who sent it. */
export interface Idea {
	/** What the kid wrote, one line, cleaned. */
	text: string;
	/** The game's language on the page: `en`, `da`. */
	lang: string;
	/** The commit the page was built from, or `dev`. */
	build: string;
}

export type ReadIdea = { ok: true; idea: Idea } | { ok: false; detail: string };

/**
 * An idea from a request's body, checked and cleaned, or the field that is
 * wrong. The text is one line: a line break is a space, as every control and
 * format character is, so an idea prints on a line of its own and can never
 * pass for another's. A field it does not know is dropped, never kept.
 */
export function readIdea(body: unknown): ReadIdea {
	if (typeof body !== 'object' || body === null || Array.isArray(body)) return wrong('idea');
	const { text, lang, build } = body as Record<string, unknown>;
	if (typeof text !== 'string') return wrong('text');
	const line = cleanLine(text);
	if (line === '' || line.length > IDEA_MAX_LENGTH) return wrong('text');
	if (typeof lang !== 'string' || !LANG.test(lang)) return wrong('lang');
	if (typeof build !== 'string' || !BUILD.test(build)) return wrong('build');
	return { ok: true, idea: { text: line, lang, build } };
}

function wrong(detail: string): ReadIdea {
	return { ok: false, detail };
}

/**
 * Keeps an idea, from the account `accountId` or from a guest (null), then
 * lets go of all but the newest `KEEP_IDEAS`: a flood pushes out the oldest
 * ideas, never fills the disk. Kept once the insert is in: a trim that fails
 * leaves a log line and waits for the next idea's, so the kid is never told
 * an idea that was kept did not send, and never sends it twice.
 */
export async function keepIdea(idea: Idea, accountId: string | null): Promise<void> {
	await db.insert(ideas).values({ ...idea, accountId });
	try {
		await db.execute(
			sql`delete from ideas where id <= (select id from ideas order by id desc offset ${KEEP_IDEAS} limit 1)`
		);
	} catch (error) {
		console.error(`ideas not trimmed (${codeOf(error)})`);
	}
}

/** An idea as the admin reads it. */
export interface KeptIdea {
	at: Date;
	/** The name the account that sent it has now; null for a guest. */
	name: string | null;
	lang: string;
	text: string;
}

/** The ideas kept from `since` on, newest first. */
export async function ideasSince(since: Date): Promise<KeptIdea[]> {
	return db
		.select({ at: ideas.createdAt, name: users.name, lang: ideas.lang, text: ideas.text })
		.from(ideas)
		.leftJoin(users, eq(users.id, ideas.accountId))
		.where(gte(ideas.createdAt, since))
		.orderBy(desc(ideas.createdAt), desc(ideas.id));
}
