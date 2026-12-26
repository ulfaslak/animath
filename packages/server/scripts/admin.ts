import {
	AdminError,
	clearAccountHome,
	deleteAccount,
	importSave,
	listAll,
	listChanges,
	listErrors,
	listIdeas,
	resetPassword,
	undoChanges
} from '../src/admin.js';
import { pool } from '../src/db/index.js';
import { SAVE_MAX_BYTES } from '../src/save.js';

// The accounts admin, against DATABASE_URL (see AGENTS/DNA/DEVELOPMENT.md § Accounts):
//
//   admin list
//   admin reset-password <name> [<new password> | --stdin]   (a made-up one when none is given;
//                                                    --stdin reads it, and never says it back)
//   admin delete-account <name> [--yes]            (says what it would delete without --yes)
//   admin clear-home <name>                        (logs it out everywhere; the next browser it logs in on, alone, is its own)
//   admin import-save [--name <name>] [--origin <address>] < save.json
//   admin errors [--since 7d|24h|90m|<date>|<time>] [--new] [--json]
//   admin ideas [--days 14]
//   admin changes [--land <land>] [--world <n>]     (who cleared how much of the landscape, where)
//   admin undo-changes <name | guest:<hash>> [--land <land>] [--world <n>] [--since 24h] [--yes]
//                                                    (puts a player's back; says how many without --yes)
//
// A name is matched as the game matches it: case and how a letter is typed do not matter.
// Moving a kid's game to production, import-save: DEVELOPMENT.md § Moving a kid's game to
// production. errors: the reports the game's pages sent,
// grouped by message and build (DEVELOPMENT.md § Errors and health); --new keeps only the
// groups first heard from since --since, --json prints them as one line for the health watch.
// ideas: what the kids sent from the game's light bulb, newest first (DEVELOPMENT.md § Ideas).

const USAGE = [
	'usage:',
	'  admin list',
	'  admin reset-password <name> [<new password> | --stdin]',
	'  admin delete-account <name> [--yes]',
	'  admin clear-home <name>',
	'  admin import-save [--name <name>] [--origin <address>] < save.json',
	'  admin errors [--since 7d|24h|90m|<date>|<time>] [--new] [--json]',
	'  admin ideas [--days 14]',
	'  admin changes [--land <land>] [--world <n>]',
	'  admin undo-changes <name | guest:<hash>> [--land <land>] [--world <n>] [--since 24h] [--yes]'
].join('\n');

/** The flags each command takes: `true` for a switch, `false` for one followed by its value. */
const FLAGS: Record<string, Record<string, boolean>> = {
	list: {},
	'reset-password': { '--stdin': true },
	'delete-account': { '--yes': true },
	'clear-home': {},
	'import-save': { '--name': false, '--origin': false },
	errors: { '--since': false, '--new': true, '--json': true },
	ideas: { '--days': false },
	changes: { '--land': false, '--world': false },
	'undo-changes': { '--land': false, '--world': false, '--since': false, '--yes': true }
};

interface Parsed {
	command: string;
	words: string[];
	flags: Map<string, string | true>;
}

function parse(args: string[]): Parsed {
	const [command = '', ...rest] = args;
	const known = FLAGS[command];
	if (!known) throw new AdminError(USAGE);
	const words: string[] = [];
	const flags = new Map<string, string | true>();
	for (let i = 0; i < rest.length; i++) {
		const arg = rest[i]!;
		if (!arg.startsWith('--')) {
			words.push(arg);
			continue;
		}
		const isSwitch = known[arg];
		if (isSwitch === undefined || flags.has(arg)) throw new AdminError(USAGE);
		if (isSwitch) {
			flags.set(arg, true);
			continue;
		}
		const value = rest[++i];
		if (value === undefined || value.startsWith('--')) throw new AdminError(USAGE);
		flags.set(arg, value);
	}
	return { command, words, flags };
}

/**
 * What is piped in: a save (`import-save < save.json`, or over ssh into the
 * app's container), or a password (`reset-password <name> --stdin`), which
 * then never stands in a command line (the process list, the host's
 * `docker events`). At most `maxBytes`.
 */
async function readStdin(hint: string, maxBytes: number): Promise<string> {
	if (process.stdin.isTTY) throw new AdminError(hint);
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
		size += chunk.length;
		if (size > maxBytes) throw new AdminError('That is far bigger than it can be.');
		chunks.push(chunk);
	}
	return Buffer.concat(chunks).toString('utf8');
}

async function run(args: string[]): Promise<string[]> {
	const { command, words, flags } = parse(args);
	const value = (flag: string) => {
		const v = flags.get(flag);
		return typeof v === 'string' ? v : undefined;
	};
	switch (command) {
		case 'list':
			if (words.length !== 0) break;
			return listAll();
		case 'clear-home':
			if (words.length !== 1) break;
			return clearAccountHome(words[0]!);
		case 'reset-password': {
			if (!flags.has('--stdin')) {
				if (words.length < 1 || words.length > 2) break;
				return resetPassword(words[0]!, words[1]);
			}
			if (words.length !== 1) break;
			// One line, as `printf '%s'` or `echo` gives it: its line break is not part of it.
			const piped = await readStdin('Pipe the password in: … reset-password <name> --stdin', 4096);
			const password = piped.replace(/\r?\n$/, '');
			if (password === '') throw new AdminError('No password came in on stdin.');
			return resetPassword(words[0]!, password, { secret: true });
		}
		case 'delete-account':
			if (words.length !== 1) break;
			return deleteAccount(words[0]!, flags.has('--yes'));
		case 'import-save':
			if (words.length !== 0) break;
			// Room for the tabs and line breaks a pretty-printed copy puts around the largest save.
			return importSave(
				await readStdin('Pipe the save in: admin import-save < save.json', 4 * SAVE_MAX_BYTES),
				{
					name: value('--name'),
					origin: value('--origin'),
					domain: process.env.MATHGAME_DOMAIN
				}
			);
		case 'errors':
			if (words.length !== 0) break;
			return listErrors({
				since: value('--since'),
				onlyNew: flags.has('--new'),
				json: flags.has('--json')
			});
		case 'ideas':
			if (words.length !== 0) break;
			return listIdeas(value('--days'));
		case 'changes':
			if (words.length !== 0) break;
			return listChanges(value('--land'), value('--world'));
		case 'undo-changes':
			if (words.length !== 1) break;
			return undoChanges(
				words[0]!,
				{ land: value('--land'), world: value('--world'), since: value('--since') },
				flags.has('--yes')
			);
	}
	throw new AdminError(USAGE);
}

try {
	for (const line of await run(process.argv.slice(2))) console.log(line);
} catch (error) {
	if (!(error instanceof AdminError)) throw error;
	console.error(error.message);
	process.exitCode = 1;
} finally {
	await pool.end();
}
