import { createHash } from 'node:crypto';
import {
	WorldEdits,
	type ChunkArea,
	type GridPos,
	type LandId,
	type MarkKind,
	type Marks
} from '@mathgame/engine';
import { pool } from './db/index.js';

/**
 * The store of what players changed in the worlds (`world_changes`):
 * [[ARCHITECTURE]] § The shared landscape. Marks in, marks out, by land,
 * world and kind; whether a mark may be made is its kind's rule, decided
 * before it comes here (`presence/terrain.ts` for `cleared`).
 */
export interface Place {
	land: LandId;
	world: number;
}

/** Who makes a change: the hub's key for a player, `account:<id>` or `guest:<id>`. */
export type Maker = string;

/** The columns a maker is kept in. A guest's id opens their place in the game, so only its hash is kept. */
export function makerColumns(maker: Maker): { accountId: string | null; guest: string | null } {
	const id = maker.slice(maker.indexOf(':') + 1);
	return maker.startsWith('account:')
		? { accountId: id, guest: null }
		: { accountId: null, guest: createHash('sha256').update(id).digest('base64url').slice(0, 16) };
}

interface Row {
	kind: MarkKind;
	cx: number;
	cy: number;
	tile: number;
}

const entry = (r: Row): string => `${r.cx},${r.cy}:${r.tile.toString(16).padStart(2, '0')}`;

/** The three columns that say which tiles, for `unnest`. */
function columns(tiles: WorldEdits): [number[], number[], number[]] {
	const out: [number[], number[], number[]] = [[], [], []];
	for (const { cx, cy } of tiles.chunkRefs()) {
		for (const tile of tiles.inChunk(cx, cy)) {
			out[0].push(cx);
			out[1].push(cy);
			out[2].push(tile);
		}
	}
	return out;
}

/** Everything changed in an area of a land of a world, and not undone. */
export async function changesIn(place: Place, area: ChunkArea): Promise<Marks> {
	const { rows } = await pool.query<Row>(
		`select kind, cx, cy, tile from world_changes
		  where land = $1 and world = $2 and cx between $3 and $4 and cy between $5 and $6
		    and undone_at is null`,
		[place.land, place.world, area.cx, area.cx + area.w - 1, area.cy, area.cy + area.h - 1]
	);
	// One list per kind, added to in place: a busy area has thousands of rows, and this runs on
	// the thread that serves everyone.
	const byKind = new Map<MarkKind, string[]>();
	for (const row of rows) {
		const cells = byKind.get(row.kind);
		if (cells) cells.push(entry(row));
		else byKind.set(row.kind, [entry(row)]);
	}
	return Object.fromEntries(
		[...byKind].map(([kind, cells]) => [kind, [...WorldEdits.decode(cells).encode()]])
	);
}

/**
 * Those of `tiles` that `makeChanges`, called alike, would leave as they are:
 * the ones standing changed, and `maker`'s own undone ones unless `anew`.
 */
export async function alreadyMade(
	place: Place,
	kind: MarkKind,
	tiles: WorldEdits,
	maker: Maker,
	anew: boolean
): Promise<WorldEdits> {
	const { accountId, guest } = makerColumns(maker);
	const { rows } = await pool.query<Row>(
		`select c.cx, c.cy, c.tile from world_changes c
		   join unnest($4::int[], $5::int[], $6::smallint[]) as t(cx, cy, tile)
		     on c.cx = t.cx and c.cy = t.cy and c.tile = t.tile
		  where c.land = $1 and c.world = $2 and c.kind = $3
		    and (c.undone_at is null or (not $7 and c.account_id is not distinct from $8::uuid
		         and c.guest is not distinct from $9::text))`,
		[place.land, place.world, kind, ...columns(tiles), anew, accountId, guest]
	);
	return WorldEdits.decode(rows.map(entry));
}

/**
 * Make the changes, and answer the ones this call made: a tile two players
 * change at the same moment is in one answer only, on whichever copies of the
 * server. An undone tile stays undone when the one it was undone for tells an
 * old save again. `anew` (they did it again), or anyone else, who changed it
 * too and was only not the first to say so, changes it back.
 */
export async function makeChanges(
	place: Place,
	kind: MarkKind,
	tiles: WorldEdits,
	maker: Maker,
	anew: boolean
): Promise<WorldEdits> {
	if (tiles.size === 0) return tiles;
	const { accountId, guest } = makerColumns(maker);
	const { rows } = await pool.query<Row>(
		`insert into world_changes as c (land, world, kind, account_id, guest, cx, cy, tile)
		 select $1, $2, $3, (select id from users where id = $4::uuid), $5, t.cx, t.cy, t.tile
		   from unnest($6::int[], $7::int[], $8::smallint[]) as t(cx, cy, tile)
		  order by t.cx, t.cy, t.tile
		 on conflict on constraint world_changes_pkey do update
		   set undone_at = null, created_at = now(),
		       account_id = excluded.account_id, guest = excluded.guest
		   where c.undone_at is not null and ($9 or c.account_id is distinct from excluded.account_id
		         or c.guest is distinct from excluded.guest)
		 returning cx, cy, tile`,
		[place.land, place.world, kind, accountId, guest, ...columns(tiles), anew]
	);
	return WorldEdits.decode(rows.map(entry));
}

/**
 * Who made the mark at `pos`: whether it is `maker`'s own, and otherwise the
 * maker's name when an account made it (a guest's is not kept).
 */
export async function madeBy(
	place: Place,
	kind: MarkKind,
	pos: GridPos,
	maker: Maker
): Promise<{ own: boolean; name: string | null }> {
	const [[cx], [cy], [tile]] = columns(WorldEdits.none.with(pos));
	const { rows } = await pool.query<{
		account_id: string | null;
		guest: string | null;
		name: string | null;
	}>(
		`select c.account_id, c.guest, u.name from world_changes c
		   left join users u on u.id = c.account_id
		  where c.land = $1 and c.world = $2 and c.kind = $3
		    and c.cx = $4 and c.cy = $5 and c.tile = $6`,
		[place.land, place.world, kind, cx, cy, tile]
	);
	const row = rows[0];
	if (!row) return { own: false, name: null };
	const { accountId, guest } = makerColumns(maker);
	const own = accountId !== null ? row.account_id === accountId : row.guest === guest;
	return { own, name: own ? null : row.name };
}

/**
 * Which changes an operator means: one maker's (as `makerColumns` keeps them;
 * neither: the accounts deleted since), in one place or all, since a time.
 */
export interface ChangesBy {
	accountId: string | null;
	guest: string | null;
	land?: string;
	world?: number;
	since?: Date;
}

const BY = `(account_id = $1::uuid or guest = $2
	  or (num_nonnulls($1::uuid, $2::text) = 0 and num_nonnulls(account_id, guest) = 0))
	and undone_at is null
	and ($3::text is null or land = $3) and ($4::int is null or world = $4)
	and ($5::timestamptz is null or created_at >= $5)`;

const valuesOf = (by: ChangesBy) => [
	by.accountId,
	by.guest,
	by.land ?? null,
	by.world ?? null,
	by.since ?? null
];

/** How many standing changes `by` names. */
export async function countChanges(by: ChangesBy): Promise<number> {
	const { rows } = await pool.query<{ n: number }>(
		`select count(*)::int as n from world_changes where ${BY}`,
		valuesOf(by)
	);
	return rows[0]!.n;
}

/** Undo them: the rows stay, marked. Answers how many. */
export async function undoneChanges(by: ChangesBy): Promise<number> {
	const { rowCount } = await pool.query(
		`update world_changes set undone_at = now() where ${BY}`,
		valuesOf(by)
	);
	return rowCount ?? 0;
}

export interface MakerSummary {
	land: string;
	world: number;
	/** The account's name now; null for a guest, or an account deleted since. */
	name: string | null;
	guest: string | null;
	made: number;
	undone: number;
	first: Date;
	last: Date;
}

/** Who changed how much where, the most first, in one land or world when named. */
export async function changesByMaker(land?: string, world?: number): Promise<MakerSummary[]> {
	const { rows } = await pool.query<MakerSummary>(
		`select c.land, c.world, u.name, c.guest,
		        (count(*) filter (where c.undone_at is null))::int as made,
		        (count(*) filter (where c.undone_at is not null))::int as undone,
		        min(c.created_at) as first, max(c.created_at) as last
		   from world_changes c left join users u on u.id = c.account_id
		  where ($1::text is null or c.land = $1) and ($2::int is null or c.world = $2)
		  group by c.land, c.world, c.account_id, u.name, c.guest
		  order by made desc, last desc limit 100`,
		[land ?? null, world ?? null]
	);
	return rows;
}
