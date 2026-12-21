/**
 * The kids' requests and what answered each, as `AGENTS/REQUESTS.md` keeps
 * them (its header gives the form). Read by `pnpm roster`, checked by
 * `scripts/check-requests.mjs` in `pnpm lint`.
 */

export const REQUESTS_FILE = new URL('../../AGENTS/REQUESTS.md', import.meta.url);

/**
 * @typedef {{ pr: number, mergedAt: Date }} Built
 * @typedef {{
 *   title: string,
 *   line: number,
 *   built: Built[],
 *   notPlanned: string | null,
 *   ideas: number[]
 * }} Request
 */

/** `gh pr view N --json mergedAt`'s form: `2026-12-21T10:42:04Z`. */
const MERGED_AT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const BUILT_ITEM = /^ +- #(\d+) (\S+): \S/;
const NOT_PLANNED = /^(\d{4}-\d\d-\d\d): \S/;

/**
 * Every entry, a `## ` heading each, and what is wrong with the form, as
 * `REQUESTS.md:<line>: <what>`. An entry with a problem is still returned
 * with what could be read of it.
 *
 * @param {string} text
 * @returns {{ requests: Request[], problems: string[] }}
 */
export function parseRequests(text) {
	/** @type {Request[]} */
	const requests = [];
	/** @type {string[]} */
	const problems = [];
	/** @type {Request | null} */
	let entry = null;
	let inBuilt = false;
	let seenBuilt = false;
	const lines = text.split('\n');
	const close = () => {
		if (!entry) return;
		if (!seenBuilt && entry.notPlanned === null) {
			problems.push(
				`REQUESTS.md:${entry.line}: "${entry.title}" has neither Built nor Not planned`
			);
		} else if (seenBuilt && entry.built.length === 0) {
			problems.push(`REQUESTS.md:${entry.line}: "${entry.title}" is Built by no PR`);
		}
	};
	lines.forEach((raw, i) => {
		const n = i + 1;
		const line = raw.trimEnd();
		if (line.startsWith('## ')) {
			close();
			entry = { title: line.slice(3).trim(), line: n, built: [], notPlanned: null, ideas: [] };
			inBuilt = false;
			seenBuilt = false;
			requests.push(entry);
			return;
		}
		if (!entry) return;
		const field = /^- \*\*(.+?):\*\*(.*)$/.exec(line);
		if (field) {
			const [, name, rest = ''] = field;
			const value = rest.trim();
			inBuilt = false;
			if (name === 'Built') {
				if (seenBuilt || entry.notPlanned !== null) {
					problems.push(`REQUESTS.md:${n}: a second Built or Not planned in "${entry.title}"`);
				}
				seenBuilt = true;
				inBuilt = true;
				if (value) problems.push(`REQUESTS.md:${n}: Built takes its PRs on the lines below it`);
			} else if (name === 'Not planned') {
				if (seenBuilt || entry.notPlanned !== null) {
					problems.push(`REQUESTS.md:${n}: a second Built or Not planned in "${entry.title}"`);
				}
				if (NOT_PLANNED.test(value)) entry.notPlanned = value.slice(0, 10);
				else problems.push(`REQUESTS.md:${n}: Not planned reads "<YYYY-MM-DD>: why"`);
			} else if (name === 'Ideas') {
				for (const id of value.split(',').map((s) => s.trim())) {
					if (!/^[1-9]\d*$/.test(id)) {
						problems.push(`REQUESTS.md:${n}: "${id}" is not an idea's number`);
					} else if (entry.ideas.includes(Number(id))) {
						problems.push(`REQUESTS.md:${n}: idea ${id} twice`);
					} else entry.ideas.push(Number(id));
				}
			} else problems.push(`REQUESTS.md:${n}: no field "${name}" (Built, Not planned, Ideas)`);
			return;
		}
		// A loose list keeps its blank lines: only prose ends Built.
		if (line === '') return;
		if (inBuilt && /^ +- /.test(line)) {
			const item = BUILT_ITEM.exec(line);
			const at = item?.[2] ?? '';
			if (!item || !MERGED_AT.test(at) || Number.isNaN(Date.parse(at))) {
				problems.push(`REQUESTS.md:${n}: a PR under Built reads "- #N <mergedAt>: what it gave"`);
			} else entry.built.push({ pr: Number(item[1]), mergedAt: new Date(at) });
			return;
		}
		inBuilt = false;
	});
	close();
	for (const r of requests) r.built.sort((a, b) => a.mergedAt.getTime() - b.mergedAt.getTime());
	// An entry's own problems are found at its end: put them back in the file's order.
	const at = (/** @type {string} */ p) => Number(/^REQUESTS\.md:(\d+):/.exec(p)?.[1] ?? 0);
	problems.sort((a, b) => at(a) - at(b));
	return { requests, problems };
}
