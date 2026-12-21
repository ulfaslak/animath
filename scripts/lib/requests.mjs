/**
 * The kids' requests and what answered each, as `AGENTS/REQUESTS.md` keeps
 * them (its header gives the form). Read by `pnpm roster`, checked on every
 * pull request by `scripts/check-requests.mjs`.
 */

/**
 * @typedef {{
 *   title: string,
 *   line: number,
 *   prs: number[],
 *   notPlanned: string | null,
 *   ideas: number[]
 * }} Request
 */

const FIELD = /^- \*\*(.+?):\*\*(.*)$/;
const BUILT_ITEM = /^ {2}- #([1-9]\d*): \S/;
const NOT_PLANNED = /^(\d{4}-\d\d-\d\d): \S/;

/** A real day, `2026-12-21`: not `2026-02-30`, which a Date would roll over. */
function isDay(/** @type {string} */ day) {
	const date = new Date(`${day}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/**
 * Every entry, a `## ` heading each, and what is wrong with the form, as
 * `REQUESTS.md:<line>: <what>`, in the file's order. An entry's fields are the
 * lines right under its heading, up to the first blank line; any other line
 * there is a problem, so nothing under Built is ever dropped unseen. An entry
 * with a problem is still returned with what could be read of it.
 *
 * @param {string} text
 * @returns {{ requests: Request[], problems: string[] }}
 */
export function parseRequests(text) {
	/** @type {Request[]} */
	const requests = [];
	/** @type {{ line: number, what: string }[]} */
	const problems = [];
	/** @type {Request | null} */
	let entry = null;
	/** Where in an entry: before its fields, in them, or in the prose after. */
	let part = /** @type {'before' | 'fields' | 'prose'} */ ('before');
	let inBuilt = false;
	let seenBuilt = false;
	const close = () => {
		if (!entry) return;
		if (!seenBuilt && entry.notPlanned === null) {
			problems.push({
				line: entry.line,
				what: `"${entry.title}" has neither Built nor Not planned`
			});
		} else if (seenBuilt && entry.prs.length === 0) {
			problems.push({ line: entry.line, what: `"${entry.title}" is Built by no PR` });
		}
	};
	text.split('\n').forEach((raw, i) => {
		const n = i + 1;
		const problem = (/** @type {string} */ what) => problems.push({ line: n, what });
		const line = raw.trimEnd();
		if (line.startsWith('## ')) {
			close();
			entry = { title: line.slice(3).trim(), line: n, prs: [], notPlanned: null, ideas: [] };
			requests.push(entry);
			part = 'before';
			inBuilt = false;
			seenBuilt = false;
			return;
		}
		if (!entry) return;
		if (line === '') {
			if (part === 'fields') part = 'prose';
			return;
		}
		if (part === 'prose') {
			if (/^\s*- (\*\*(Built|Not planned|Ideas):\*\*|#\d)/.test(line)) {
				problem('a field or a PR below the prose: the fields come first, with no blank line');
			}
			return;
		}
		part = 'fields';
		const field = FIELD.exec(line);
		if (!field) {
			if (inBuilt && BUILT_ITEM.test(line)) {
				const pr = Number(BUILT_ITEM.exec(line)?.[1]);
				if (entry.prs.includes(pr)) problem(`#${pr} twice`);
				else entry.prs.push(pr);
			} else if (inBuilt) {
				problem('a PR under Built reads "  - #N: what it gave", two spaces in');
			} else {
				problem('not a field: the fields come right under the heading, then a blank line');
			}
			return;
		}
		const [, name, rest = ''] = field;
		const value = rest.trim();
		inBuilt = false;
		if (name === 'Built' || name === 'Not planned') {
			if (seenBuilt || entry.notPlanned !== null) {
				problem(`a second Built or Not planned in "${entry.title}"`);
			}
		}
		if (name === 'Built') {
			seenBuilt = true;
			inBuilt = true;
			if (value) problem('Built takes its PRs on the lines below it');
		} else if (name === 'Not planned') {
			const day = NOT_PLANNED.exec(value)?.[1];
			if (day && isDay(day)) entry.notPlanned = day;
			else problem('Not planned reads "<YYYY-MM-DD>: why", a real day');
		} else if (name === 'Ideas') {
			for (const id of value.split(',').map((s) => s.trim())) {
				if (!/^[1-9]\d*$/.test(id)) problem(`"${id}" is not an idea's number`);
				else if (entry.ideas.includes(Number(id))) problem(`idea ${id} twice`);
				else entry.ideas.push(Number(id));
			}
		} else problem(`no field "${name}" (Built, Not planned, Ideas)`);
	});
	close();
	problems.sort((a, b) => a.line - b.line);
	return { requests, problems: problems.map((p) => `REQUESTS.md:${p.line}: ${p.what}`) };
}
