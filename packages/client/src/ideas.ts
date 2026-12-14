import { send } from './save/api';

/**
 * A kid's idea, sent to the game's own server (`POST /api/ideas`; the server's
 * `ideas.ts`), which keeps it for the human to read. Nobody else ever sees it.
 *
 * The session cookie goes along (`credentials: 'same-origin'`), so the server
 * knows which account sent it when the kid is logged in; the page never names
 * one. The server keeps the text as one line: a line break is a space.
 */

/** The server takes 1 to this many characters (UTF-16 units, as a text box's `maxlength` counts them) once trimmed. */
export const IDEA_MAX_LENGTH = 500;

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

/** Sends `text`, written in the game's language `lang`, and says how it went. Never throws. */
export async function sendIdea(text: string, lang: string): Promise<IdeaResult> {
	const res = await send(
		'/api/ideas',
		{
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ text, lang, build: BUILD })
		},
		IDEA_TIMEOUT_MS
	);
	if (res === null) return 'failed';
	if (res.status === 204) return 'sent';
	if (res.status === 429) return 'too-many';
	if (res.status === 400 || res.status === 413) {
		// This build sent something the server won't take: say it to developers, never the kid's words.
		console.error(`Animath: the server refused an idea: ${res.status}`);
	}
	return 'failed';
}
