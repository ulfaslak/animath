import {
	bigint,
	bigserial,
	boolean,
	index,
	jsonb,
	pgTable,
	primaryKey,
	smallint,
	integer,
	text,
	timestamp,
	uuid
} from 'drizzle-orm/pg-core';

/**
 * Accounts. `name` is the account's name as the player chose it (the engine's
 * `checkName`: trimmed, NFC), which is also their character's name; `name_key`
 * is the engine's `nameKey(name)`, unique, so two names that differ only in
 * case or in how a letter is written cannot both exist. `password_hash` is a
 * salted scrypt hash with its parameters (`passwords.ts`).
 */
export const users = pgTable(
	'users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		name: text('name').notNull(),
		nameKey: text('name_key').notNull().unique('users_name_key_unique'),
		passwordHash: text('password_hash').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		/**
		 * The account's own browser (`home.ts`): the SHA-256 of the random key in
		 * that browser's home cookie. There the name alone logs in and the password
		 * can be changed. Null until the account has one: an account made before
		 * homes takes the first browser it is logged in on.
		 */
		homeHash: text('home_hash')
	},
	(t) => [index('users_home_hash_idx').on(t.homeHash)]
);

/**
 * The names an account had before the kid picked a new one (`renameAccount`),
 * by `name_key`, with the name as it was. A former name stays its account's:
 * no account can be made or renamed with it but this one, which may take it
 * back, so a browser's copy of the game kept under the old name never meets
 * another kid's account; and a page still playing the account by its old name
 * is told the new one (`POST /api/account/name`).
 */
export const formerNames = pgTable(
	'former_names',
	{
		nameKey: text('name_key').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('former_names_user_id_idx').on(t.userId)]
);

/**
 * A logged-in browser. The cookie holds a random token; only its SHA-256 hash
 * is stored, so a database dump logs nobody in. `expires_at` is a year out,
 * and moves a year out again when `/me` sees it more than `SLIDE_AFTER_DAYS`
 * into its year (`sessions.ts`).
 */
export const sessions = pgTable(
	'sessions',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
	},
	(t) => [index('sessions_user_id_idx').on(t.userId)]
);

/**
 * The one save an account keeps: the same document as the browser's (`SaveV8`,
 * the engine's), written only with a higher `seq` (`writeAccountSave`). `seq`
 * is the document's own `seq`, kept beside it.
 */
export const accountSaves = pgTable('account_saves', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	data: jsonb('data').notNull(),
	seq: bigint('seq', { mode: 'number' }).notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

/**
 * One-time welcome links (`welcome.ts`): an account the admin made for a kid
 * whose game moved here (`admin import-save`) has no password until the kid
 * picks one through its link. The link's token is random; only its SHA-256
 * hash is stored, as a session's is. A link works once (`used_at`), until
 * `expires_at`, and only while its account has no password.
 */
export const welcomeTokens = pgTable(
	'welcome_tokens',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true })
	},
	(t) => [index('welcome_tokens_user_id_idx').on(t.userId)]
);

/**
 * An account's saves the server was about to lose, kept instead: one replaced
 * by a different game (a New game on the title), one this build could not
 * read, or one an older build wrote; and the guest game the password gate
 * logged in past, which the page hands over (`POST /api/account/keep`).
 * Nothing brings one back but the human, by hand; `keepAccountGame` reads only
 * the newest row, to keep no game twice.
 */
export const accountSaveBackups = pgTable(
	'account_save_backups',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		data: jsonb('data').notNull(),
		/** `replaced` (another game, or an older build's save of this one, took its place), `unreadable` (this build could not read it) or `guest` (the guest game the password gate passed over, `KeptReason`). */
		reason: text('reason').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('account_save_backups_user_id_idx').on(t.userId)]
);

/**
 * Error reports from the game's pages (`client-errors.ts`): an error nothing
 * on a page caught, what the page showed, the build, the browser and the
 * window's size, and nothing about whose browser it was. `test` marks one sent
 * by hand to check the route. Kept `KEEP_DAYS`, `KEEP_ROWS` at most; only the
 * admin reads them (`admin errors`). Nothing refers to another table.
 */
export const clientErrors = pgTable(
	'client_errors',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		message: text('message').notNull(),
		stack: text('stack').notNull(),
		build: text('build').notNull(),
		mode: text('mode').notNull(),
		browser: text('browser').notNull(),
		screen: text('screen').notNull(),
		test: boolean('test').notNull().default(false)
	},
	(t) => [index('client_errors_created_at_idx').on(t.createdAt)]
);

/**
 * Ideas the kids send from the game (`ideas.ts`): the text, one line, the
 * page's language and build, and the account that sent it, from the server's
 * own session (null for a guest; deleting the account deletes its ideas).
 * Nothing about the sender's browser or address. `KEEP_IDEAS` at most; only
 * the admin reads them (`admin ideas`, the roster), never another player.
 */
export const ideas = pgTable(
	'ideas',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		text: text('text').notNull(),
		lang: text('lang').notNull(),
		build: text('build').notNull(),
		accountId: uuid('account_id').references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [
		index('ideas_created_at_idx').on(t.createdAt),
		index('ideas_account_id_idx').on(t.accountId)
	]
);

/**
 * What the players of a land of a world changed in it (`world-changes.ts`):
 * one row a tile and kind (`MARK_KINDS`), at `tile` (`y * 16 + x`) of chunk
 * (`cx`, `cy`). The key says each is made once, whoever is first, on any copy
 * of the server. Who and when are for an operator alone, who can undo a
 * player's (`admin undo-changes`): `undone_at` keeps the row, so a save that
 * still holds the tile does not bring it back. `guest` is a hash, never the
 * id the browser holds. Deleting an account keeps the change, with nobody's name.
 */
export const worldChanges = pgTable(
	'world_changes',
	{
		land: text('land').notNull(),
		world: integer('world').notNull(),
		cx: integer('cx').notNull(),
		cy: integer('cy').notNull(),
		kind: text('kind').notNull(),
		tile: smallint('tile').notNull(),
		accountId: uuid('account_id').references(() => users.id, { onDelete: 'set null' }),
		guest: text('guest'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		undoneAt: timestamp('undone_at', { withTimezone: true })
	},
	(t) => [
		primaryKey({
			name: 'world_changes_pkey',
			columns: [t.land, t.world, t.cx, t.cy, t.kind, t.tile]
		}),
		index('world_changes_account_id_idx').on(t.accountId),
		index('world_changes_guest_idx').on(t.guest)
	]
);
