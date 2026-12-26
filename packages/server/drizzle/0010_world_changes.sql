-- What the players of a land of a world changed in it, shared by everyone
-- there (`world-changes.ts`): one row a tile and kind ("cleared": a tree
-- chopped, a rock or an ice block broken), at "tile" (y * 16 + x) of chunk
-- ("cx", "cy"). The primary key makes each change once, whoever is first, on
-- any copy of the server, and reads an area of a world by its first columns.
-- Nothing says who changed it or when. Only a new table: nothing else changes.
CREATE TABLE IF NOT EXISTS "world_changes" (
	"land" text NOT NULL,
	"world" integer NOT NULL,
	"cx" integer NOT NULL,
	"cy" integer NOT NULL,
	"kind" text NOT NULL,
	"tile" smallint NOT NULL,
	CONSTRAINT "world_changes_pkey" PRIMARY KEY ("land", "world", "cx", "cy", "kind", "tile")
);
