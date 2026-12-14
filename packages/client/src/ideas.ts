import { IDEA_MAX_LENGTH } from '@mathgame/engine';
import { send } from './save/api';
import { account } from './state/account.svelte';

/**
 * A kid's idea, sent to the game's own server (`POST /api/ideas`; the server's
 * `ideas.ts`), which keeps it for the human to read. Nobody else ever sees it.
 *
 * A page playing an account names it (`x-animath-account`, as the save routes
 * are named) and the session cookie goes along (`credentials: 'same-origin'`):
 * the server keeps the idea as that account's only when this browser's
 * session is that account's, since another tab may have logged in to
 * another; a guest's page names none. The server keeps the text as one line:
 * a line break is a space.
 */

/** The server takes 1 to this many characters (UTF-16 units) once trimmed: the engine's, one number for both sides. */
export { IDEA_MAX_LENGTH };

/**
 * `text` cut to `IDEA_MAX_LENGTH` UTF-16 units, never through the middle of
 * an emoji's pair: a box's `maxlength` may count an emoji as one character
 * where the server counts two (Safari counts what it draws as one), and an
 * idea over the length would be refused however often it was sent.
 */
export function clipIdea(text: string): string {
	if (text.length <= IDEA_MAX_LENGTH) return text;
	const cut = text.slice(0, IDEA_MAX_LENGTH);
	const last = cut.charCodeAt(cut.length - 1);
	return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut;
}

/** How long a kid waits for the server before the idea counts as not sent. */
export const IDEA_TIMEOUT_MS = 10_000;

/**
 * `sent`: the server kept it (204). `too-many`: this address sent many ideas
 * lately, the server's limit or nginx's guard on POSTs (429); later works.
 * `failed`: anything else: no answer, no answer in time, the server down or
 * unable to keep it, or text it refuses (empty once cleaned, too long).
 */
export type IdeaResult = 'sent' | 'too-many' | 'failed';

const BUILD = String(import.meta.env.VITE_BUILD_SHA || 'dev');

/** How long a `429` with no wait of the API's (nginx's guard) keeps the page from sending, and the most any does. */
export const QUIET_DEFAULT_MS = 60_000;
export const QUIET_MAX_MS = 10 * 60_000;

/**
 * Until when this page sends no idea, after a `429`: a kid pressing Send
 * again and again then sends nothing, so a class mashing behind one school
 * address never uses up nginx's guard on POSTs, which logging in shares.
 */
let quietUntil = 0;

/** The wait a `429` asks for, in ms: the API's `retryAfter`, else `QUIET_DEFAULT_MS`, at most `QUIET_MAX_MS`. */
function quietFor(body: unknown): number {
	const seconds =
		typeof body === 'object' && body !== null
			? (body as Record<string, unknown>).retryAfter
			: undefined;
	const ms =
		typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
			? seconds * 1000
			: QUIET_DEFAULT_MS;
	return Math.min(ms, QUIET_MAX_MS);
}

/**
 * Sends `text`, written in the game's language `lang`, and says how it went.
 * Never throws. After a `429`, every call is `too-many` without a request
 * until the wait it asked for is over.
 */
export async function sendIdea(text: string, lang: string): Promise<IdeaResult> {
	if (Date.now() < quietUntil) return 'too-many';
	const res = await send(
		'/api/ideas',
		{
			method: 'POST',
			credentials: 'same-origin',
			headers: {
				'content-type': 'application/json',
				...(account.name === null ? {} : { 'x-animath-account': encodeURIComponent(account.name) })
			},
			body: JSON.stringify({ text, lang, build: BUILD })
		},
		IDEA_TIMEOUT_MS
	);
	if (res === null) return 'failed';
	if (res.status === 204) return 'sent';
	if (res.status === 429) {
		quietUntil = Date.now() + quietFor(res.body);
		return 'too-many';
	}
	if (res.status === 400 || res.status === 413) {
		// This build sent something the server won't take: say it to developers, never the kid's words.
		console.error(`Animath: the server refused an idea: ${res.status}`);
	}
	return 'failed';
}
