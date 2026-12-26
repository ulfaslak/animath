-- Who opened a treasure chest (`world-changes.ts`, `openChest`): only on a
-- row of kind "opened", so a kid who comes late hears the winner's name, and
-- the winner asking again hears the chest is theirs. An account by its id,
-- gone with the account, and the browser by a hash of its guest id, which
-- stays theirs when a guest makes an account. Both stay empty on every
-- other kind, and the build before this one never reads them.
ALTER TABLE "world_changes" ADD COLUMN IF NOT EXISTS "account_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "world_changes" ADD COLUMN IF NOT EXISTS "guest" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "world_changes_account_id_idx" ON "world_changes" ("account_id") WHERE "account_id" IS NOT NULL;
