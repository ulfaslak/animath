#!/usr/bin/env node
/**
 * The requests ledger keeps its form ([[REQUESTS]]'s header), so `pnpm roster`
 * reads every entry: one it could not read would let the roster suggest
 * again what is built. Run on every pull request by checks.yml, not by the
 * deploy: a slip in the ledger never holds the game back.
 *
 *   pnpm check:requests [file]   # AGENTS/REQUESTS.md when no file is given
 */
import { readFileSync } from 'node:fs';
import { parseRequests } from './lib/requests.mjs';

const file = process.argv[2] ?? new URL('../AGENTS/REQUESTS.md', import.meta.url);
const { requests, problems } = parseRequests(readFileSync(file, 'utf8'));
if (requests.length === 0) problems.push('REQUESTS.md: no entry (a `## ` heading each)');
const titles = new Set();
for (const r of requests) {
	if (titles.has(r.title)) problems.push(`REQUESTS.md:${r.line}: a second "${r.title}"`);
	titles.add(r.title);
}
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`check-requests: ${requests.length} requests, each in its form`);
