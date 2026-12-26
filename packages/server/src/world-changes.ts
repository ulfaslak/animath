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

/** Everything changed in an area of a land of a world. */
export async function changesIn(place: Place, area: ChunkArea): Promise<Marks> {
	const { rows } = await pool.query<Row>(
		`select kind, cx, cy, tile from world_changes
		  where land = $1 and world = $2 and cx between $3 and $4 and cy between $5 and $6`,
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

/** Those of `tiles` changed already. */
export async function alreadyMade(
	place: Place,
	kind: MarkKind,
	tiles: WorldEdits
): Promise<WorldEdits> {
	const { rows } = await pool.query<Row>(
		`select c.cx, c.cy, c.tile from world_changes c
		   join unnest($4::int[], $5::int[], $6::smallint[]) as t(cx, cy, tile)
		     on c.cx = t.cx and c.cy = t.cy and c.tile = t.tile
		  where c.land = $1 and c.world = $2 and c.kind = $3`,
		[place.land, place.world, kind, ...columns(tiles)]
	);
	return WorldEdits.decode(rows.map(entry));
}

/**
 * Make the changes, and answer the ones this call made: a tile two players
 * change at the same moment is in one answer only, on whichever copies of the
 * server.
 */
export async function makeChanges(
	place: Place,
	kind: MarkKind,
	tiles: WorldEdits
): Promise<WorldEdits> {
	if (tiles.size === 0) return tiles;
	const { rows } = await pool.query<Row>(
		`insert into world_changes (land, world, kind, cx, cy, tile)
		 select $1, $2, $3, t.cx, t.cy, t.tile
		   from unnest($4::int[], $5::int[], $6::smallint[]) as t(cx, cy, tile)
		  order by t.cx, t.cy, t.tile
		 on conflict do nothing
		 returning cx, cy, tile`,
		[place.land, place.world, kind, ...columns(tiles)]
	);
	return WorldEdits.decode(rows.map(entry));
}

/**
 * Who opened a chest: the hub's key for them (`account:<id>` or
 * `guest:<id>`), and their browser's guest id, which stays the same when a
 * guest makes an account.
 */
export interface Opener {
	key: string;
	guest: string;
}

/** The columns an opener is kept in. A guest's id opens their place in the game, so only its hash is kept. */
function openerColumns({ key, guest }: Opener): { accountId: string | null; guest: string } {
	return {
		accountId: key.startsWith('account:') ? key.slice('account:'.length) : null,
		guest: createHash('sha256').update(guest).digest('base64url').slice(0, 16)
	};
}

/**
 * Open the treasure chest at `pos` for `opener`: whether they are the first,
 * on whichever copy of the server. The one kind of change that keeps who made
 * it, written with the mark itself, so the winner and the name never part.
 */
export async function openChest(place: Place, pos: GridPos, opener: Opener): Promise<boolean> {
	const [[cx], [cy], [tile]] = columns(WorldEdits.none.with(pos));
	const { accountId, guest } = openerColumns(opener);
	const { rowCount } = await pool.query(
		`insert into world_changes (land, world, kind, cx, cy, tile, account_id, guest)
		 values ($1, $2, 'opened', $3, $4, $5, (select id from users where id = $6::uuid), $7)
		 on conflict do nothing`,
		[place.land, place.world, cx, cy, tile, accountId, guest]
	);
	return rowCount === 1;
}

/**
 * Who opened the chest at `pos`: whether it was `asker` themselves, and
 * otherwise the opener's name when an account opened it (a guest's is not kept).
 */
export async function chestOpener(
	place: Place,
	pos: GridPos,
	asker: Opener
): Promise<{ own: boolean; name: string | null }> {
	const [[cx], [cy], [tile]] = columns(WorldEdits.none.with(pos));
	const { rows } = await pool.query<{
		account_id: string | null;
		guest: string | null;
		name: string | null;
	}>(
		`select c.account_id, c.guest, u.name from world_changes c
		   left join users u on u.id = c.account_id
		  where c.land = $1 and c.world = $2 and c.kind = 'opened'
		    and c.cx = $3 and c.cy = $4 and c.tile = $5`,
		[place.land, place.world, cx, cy, tile]
	);
	const row = rows[0];
	if (!row) return { own: false, name: null };
	const { accountId, guest } = openerColumns(asker);
	// From the same browser too: a guest who made an account before they heard the word is still
	// the one who won.
	const own = (accountId !== null && row.account_id === accountId) || row.guest === guest;
	return { own, name: own ? null : row.name };
}
