import {
	WorldEdits,
	type ChunkArea,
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
