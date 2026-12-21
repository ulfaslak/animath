#!/usr/bin/env node
/**
 * The requests ledger keeps its form ([[REQUESTS]]'s header), so `pnpm roster`
 * reads every entry: one it could not read would let the roster suggest
 * again what is built. Run by `pnpm lint`.
 *
 *   node scripts/check-requests.mjs
 */
import { readFileSync } from 'node:fs';
import { REQUESTS_FILE, parseRequests } from './lib/requests.mjs';

const { requests, problems } = parseRequests(readFileSync(REQUESTS_FILE, 'utf8'));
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
