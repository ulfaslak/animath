-- What the players of a land of a world changed in it, shared by everyone
-- there (`world-changes.ts`): one row a tile and kind ("cleared": a tree
-- chopped, a rock or an ice block broken), at "tile" (y * 16 + x) of chunk
-- ("cx", "cy"). The primary key makes each change once, whoever is first, on
-- any copy of the server, and reads an area of a world by its first columns.
-- Who and when are for an operator alone, to undo a player's changes: an
-- undone row stays, with "undone_at", so a save that still holds the tile
-- does not bring it back. "guest" is a hash of the guest id, never the id.
-- Deleting an account keeps the change and forgets whose it was. Only a new
-- table: nothing else changes.
CREATE TABLE IF NOT EXISTS "world_changes" (
	"land" text NOT NULL,
	"world" integer NOT NULL,
	"cx" integer NOT NULL,
	"cy" integer NOT NULL,
	"kind" text NOT NULL,
	"tile" smallint NOT NULL,
	"account_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
	"guest" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone,
	CONSTRAINT "world_changes_pkey" PRIMARY KEY ("land", "world", "cx", "cy", "kind", "tile")
);

CREATE INDEX IF NOT EXISTS "world_changes_account_id_idx" ON "world_changes" ("account_id");
CREATE INDEX IF NOT EXISTS "world_changes_guest_idx" ON "world_changes" ("guest");
