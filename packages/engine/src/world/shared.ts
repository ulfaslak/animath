import { hasItem } from '../items/catalog.js';
import { landOfSeed, type LandId } from '../lands/ids.js';
import { shopFor } from '../lands/lands.js';
import { clearingTool, isClearable } from './clearing.js';
import { WorldEdits, type ChunkRef } from './edits.js';
import { tileAtWorld } from './generate.js';
import { CHUNK_SIZE, type GridPos } from './types.js';

/**
 * What the players of one land of one world change in it together
 * ([[DECISIONS]] § Multiplayer): the server remembers it, and every page
 * lays it over the seeded world with what its own kid cleared.
 *
 * Each change is a **mark**: a tile and a kind. A mark holds nothing else,
 * so two pages' marks always join as a union, whoever was first. A new kind
 * `cleared` is a tree, a rock or an ice block gone; `opened` a treasure chest
 * somebody opened (`world/chests.ts`). A new kind
 * is a name in `MARK_KINDS`; it travels and is kept as `cleared` is, in
 * `WorldEdits`' text form. Whether a mark may be made is each kind's own rule.
 */
export const MARK_KINDS = ['cleared', 'opened'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

/** Marked tiles by kind, each in `WorldEdits`' text form; a kind with none is left out. */
export type Marks = Partial<Record<MarkKind, string[]>>;

/** A rectangle of chunks: `w` across from `cx`, `h` down from `cy`. */
export interface ChunkArea {
	cx: number;
	cy: number;
	w: number;
	h: number;
}

export function inArea(area: ChunkArea, cx: number, cy: number): boolean {
	return cx >= area.cx && cx < area.cx + area.w && cy >= area.cy && cy < area.cy + area.h;
}

/** The chunks of an area, row by row. */
export function chunksOf(area: ChunkArea): ChunkRef[] {
	return Array.from({ length: area.w * area.h }, (_, i) => ({
		cx: area.cx + (i % area.w),
		cy: area.cy + Math.floor(i / area.w)
	}));
}

/** The chunk a tile is in. */
export function chunkOf(pos: GridPos): ChunkRef {
	return { cx: Math.floor(pos.x / CHUNK_SIZE), cy: Math.floor(pos.y / CHUNK_SIZE) };
}

/**
 * Whether anyone could ever clear the tile at `pos` in the world of `seed`:
 * a tree, a rock or an ice block as the seed made it, whose tool that land's
 * druid sells (so never a rock in The Arctic). What the server checks before
 * it shares a clearing: it never sees what the player owns or where they
 * stood ([[DECISIONS]] § Multiplayer).
 */
export function canEverClear(seed: number, pos: GridPos): boolean {
	const { kind } = tileAtWorld(seed, pos.x, pos.y);
	if (!isClearable(kind)) return false;
	return hasItem({ items: shopFor(landOfSeed(seed)) }, clearingTool(seed, kind));
}

/** What a game cleared itself in one land of one world. */
export interface PlaceEdits {
	land: LandId;
	world: number;
	edits: readonly string[];
}

/**
 * What others cleared in the worlds the player was in lately, as the server
 * last said, kept in the save so that a page with no server yet stands the
 * player in the world they left: on a path a friend chopped, not among its
 * trees. The world the player is in comes first, then the one left most
 * recently. Only a copy: the server's answer takes its place.
 */
export const SHARED_BUDGET = 12_000;
/** The most worlds that copy covers whole. */
export const MAX_SHARED_PLACES = 20;
/** The most it lists, those of a single tile (`underfoot`) among them: more than every world a game remembers. */
export const MAX_SHARED_LISTED = 500;

/** Where the player stands, or stood when they left, in one land of one world. */
export interface Stand {
	land: string;
	world: number;
	pos: GridPos;
}

/**
 * Of `places`, only the tile the player stands on in each (`stands`): what no
 * cut may take, since without it the spot they left reads as a tree and they
 * come back at the spawn.
 */
export function underfoot(places: readonly PlaceEdits[], stands: readonly Stand[]): PlaceEdits[] {
	return places.flatMap((place) => {
		const pos = stands.find((s) => s.land === place.land && s.world === place.world)?.pos;
		if (!pos || !WorldEdits.decode(place.edits).has(pos.x, pos.y)) return [];
		const edits = [...WorldEdits.none.with(pos).encode()];
		return [{ land: place.land, world: place.world, edits }];
	});
}

/**
 * `here` (the player's own world, at `near`) and then `others`, within
 * `SHARED_BUDGET`: the first is cut back round the player, and the others
 * follow for as long as they fit whole; of the rest only the tile under the
 * player's feet is kept, past the budget (`stands`: the worlds they left).
 */
export function fitShared(
	here: { land: LandId; world: number; edits: WorldEdits; near: GridPos },
	others: readonly PlaceEdits[],
	stands: readonly Stand[]
): PlaceEdits[] {
	const kept = here.edits.trimmedAround(here.near, SHARED_BUDGET).edits;
	const out: PlaceEdits[] =
		kept.size > 0 ? [{ land: here.land, world: here.world, edits: [...kept.encode()] }] : [];
	const rest = others.filter(
		(p) => p.edits.length > 0 && !(p.land === here.land && p.world === here.world)
	);
	let room = SHARED_BUDGET - (kept.size > 0 ? kept.textLength : 0);
	let whole = 0;
	for (const place of rest) {
		room -= JSON.stringify(place.edits).length;
		if (room < 0 || out.length >= MAX_SHARED_PLACES) break;
		out.push({ land: place.land, world: place.world, edits: [...place.edits] });
		whole++;
	}
	return [...out, ...underfoot(rest.slice(whole), stands)].slice(0, MAX_SHARED_LISTED);
}

/** The overlay `places` hold for one land of one world; none when they have none for it. */
export function sharedAt(places: readonly PlaceEdits[], land: string, world: number): WorldEdits {
	const place = places.find((p) => p.land === land && p.world === world);
	return place ? WorldEdits.decode(place.edits) : WorldEdits.none;
}
