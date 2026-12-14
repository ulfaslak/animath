-- Ideas the kids send from the game (`POST /api/ideas`, `ideas.ts`): a wish,
-- a bug they saw, anything, in one line of at most 500 characters, with the
-- page's language and build, and the account that sent it when the kid was
-- logged in (from the server's own session; null for a guest). No address, no
-- user agent, nothing else. Only the admin reads them (`admin ideas`, the
-- roster), never another player. Deleting an account deletes its ideas, as it
-- deletes everything else of the account's. The server keeps the newest
-- 10,000 at most. Only a new table: nothing else changes.
CREATE TABLE IF NOT EXISTS "ideas" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"text" text NOT NULL,
	"lang" text NOT NULL,
	"build" text NOT NULL,
	"account_id" uuid REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "ideas_created_at_idx" ON "ideas" ("created_at");
CREATE INDEX IF NOT EXISTS "ideas_account_id_idx" ON "ideas" ("account_id");
