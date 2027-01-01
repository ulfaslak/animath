import { landOfSeed, type LandId } from '../lands/ids.js';
import { Rng, hashInts, hashString } from '../rng.js';
import { travelKindAt } from './generate.js';
import { TENT_LATTICE, mod } from './lattice.js';
import type { TileBox } from './chart.js';
import { SEARCH_RADIUS, seekSpawn } from './spawn.js';
import { travel } from './travel.js';
import { isIce, isPlainGround, isWalkable, step, type Direction, type GridPos } from './types.js';

/**
 * Where the treasure chests stand ([[PRODUCT]] §4 "Treasure chests"): a pure
 * function of the world's seed, like the ground, but laid over it, never in
 * it. `generateChunk` and `tileAtWorld` know no chest, so no tile of any world
 * changed when chests came; the world as a player sees it holds them through
 * its overlay (`WorldEdits.withChests`), where a chest is a solid tile
 * (`chest`) until it is gone.
 *
 * The world is cut in square cells, `CHEST_CELL` tiles a side, and each cell
 * holds at most one chest: the first of `CHEST_TRIES` spots drawn from the
 * cell's own stream that suits one (`standsClear`, `hasWay`). The cells are sized so a land's
 * chests are 20 times as rare as its druids' tents (`chests.test.ts` counts
 * both). A spot never moves once a build has shipped it: an opened chest is
 * remembered by where it stood.
 */

const CHEST_SALT = hashString('chest');

/** The side of a cell, in tiles, by land: 20 of the land's tents' share of the ground each. */
export const CHEST_CELL: Readonly<Record<LandId, number>> = {
	nordland: 233,
	arctic: 93,
	desert: 93
};

/** Spots tried in a cell before it holds no chest (all sea, or all peaks). */
const CHEST_TRIES = 60;

/** A chest keeps this many tiles, diagonals included, from any tent: the druid's place stays his. */
const TENT_CLEAR = 3;

/** A chest keeps this many tiles, diagonals included, from the world's spawn. */
const SPAWN_CLEAR = 12;

/** A druid's tent stands at most this many tiles from a chest, across and down, and a kid can walk there. */
export const DRUID_NEAR = 60;

/** Tiles a kid can walk to from a chest, on foot: as many as round a spawn, so none stands in a pocket. */
export const CHEST_ROOM = 1000;

/** How far a walk to the druid may stray from the chest, across and down, and how many tiles it may look at. */
const WALK_BOX = 100;
const WALK_LIMIT = 4000;

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];

/** A search for a cell's chest, a stretch at a time: it stops after every `STRETCH` tiles or so of a walk. */
type Search = Generator<undefined, GridPos | null, undefined>;
const STRETCH = 100;

/**
 * Cells looked at lately and searches begun, in any world (a server is asked
 * about many at once). A cache, not state: a cell's chest is always the same.
 */
const CELLS_KEPT = 4096;
const SEARCHES_KEPT = 256;
const cells = new Map<string, GridPos | null>();
const searches = new Map<string, Search>();
const keyOf = (seed: number, i: number, j: number): string => `${seed}:${i},${j}`;

function learn(key: string, chest: GridPos | null): void {
	if (cells.size >= CELLS_KEPT) cells.clear();
	cells.set(key, chest);
	searches.delete(key);
}

/** The chest of cell `(i, j)` of the world of `seed`, or null when it holds none. */
export function chestInCell(seed: number, i: number, j: number): GridPos | null {
	const key = keyOf(seed, i, j);
	const known = cells.get(key);
	if (known !== undefined) return known;
	const search = searches.get(key) ?? findChest(seed, i, j);
	let next = search.next();
	while (!next.done) next = search.next();
	learn(key, next.value);
	return next.value;
}

/**
 * Search ahead for the chests of the box, `stretches` stretches at most, so
 * that no frame of a game has to stop for a whole search: true once every
 * cell the box touches is known, and `chestsInBox` only looks them up.
 */
export function seekChests(seed: number, box: TileBox, stretches: number): boolean {
	let left = stretches;
	for (const [i, j] of cellsOf(seed, box)) {
		const key = keyOf(seed, i, j);
		while (cells.get(key) === undefined) {
			if (left-- <= 0) return false;
			let search = searches.get(key);
			if (!search) {
				if (searches.size >= SEARCHES_KEPT) searches.clear();
				searches.set(key, (search = findChest(seed, i, j)));
			}
			const next = search.next();
			if (next.done) learn(key, next.value);
		}
	}
	return true;
}

/** The cells the box touches, row by row. */
function cellsOf(seed: number, box: TileBox): [number, number][] {
	const side = chestCell(seed);
	const out: [number, number][] = [];
	for (let j = Math.floor(box.y0 / side); j <= Math.floor(box.y1 / side); j++) {
		for (let i = Math.floor(box.x0 / side); i <= Math.floor(box.x1 / side); i++) out.push([i, j]);
	}
	return out;
}

/** The side of a cell in the world of `seed`. */
export function chestCell(seed: number): number {
	return CHEST_CELL[landOfSeed(seed)];
}

/** Whether a chest stands on tile (x, y) of the world of `seed`, before anyone opened it. */
export function isChestSpot(seed: number, x: number, y: number): boolean {
	const side = chestCell(seed);
	const chest = chestInCell(seed, Math.floor(x / side), Math.floor(y / side));
	return chest !== null && chest.x === x && chest.y === y;
}

/** Every chest of the world of `seed` in the box, its edges included, before anyone opened one. */
export function chestsInBox(seed: number, box: TileBox): GridPos[] {
	const out: GridPos[] = [];
	for (const [i, j] of cellsOf(seed, box)) {
		const c = chestInCell(seed, i, j);
		if (c && c.x >= box.x0 && c.x <= box.x1 && c.y >= box.y0 && c.y <= box.y1) {
			out.push({ x: c.x, y: c.y });
		}
	}
	return out;
}

/**
 * The chests of the box found so far (`seekChests`), for a map that must not
 * wait for a search: the rest join as they are found.
 */
export function knownChestsInBox(seed: number, box: TileBox): GridPos[] {
	const out: GridPos[] = [];
	for (const [i, j] of cellsOf(seed, box)) {
		const c = cells.get(keyOf(seed, i, j));
		if (c && c.x >= box.x0 && c.x <= box.x1 && c.y >= box.y0 && c.y <= box.y1) {
			out.push({ x: c.x, y: c.y });
		}
	}
	return out;
}

function* findChest(seed: number, i: number, j: number): Search {
	const side = chestCell(seed);
	const rng = new Rng(hashInts(seed, CHEST_SALT, i, j));
	for (let n = 0; n < CHEST_TRIES; n++) {
		const at = { x: i * side + rng.int(0, side - 1), y: j * side + rng.int(0, side - 1) };
		if (standsClear(seed, at) && (yield* clearOfSpawn(seed, at)) && (yield* hasWay(seed, at))) {
			return at;
		}
		yield;
	}
	return null;
}

/**
 * Whether a chest can stand at `at`: plain ground with walkable ground on
 * all eight sides, none of it ice, so it can be reached from any side, never
 * shuts a way and never ends a slide; none of it quicksand; and clear of tents.
 */
function standsClear(seed: number, at: GridPos): boolean {
	if (!isPlainGround(landOfSeed(seed), travelKindAt(seed, at.x, at.y))) return false;
	for (let dy = -1; dy <= 1; dy++) {
		for (let dx = -1; dx <= 1; dx++) {
			const kind = travelKindAt(seed, at.x + dx, at.y + dy);
			if (!isWalkable(kind) || isIce(kind) || kind === 'quicksand') return false;
		}
	}
	for (let dy = -TENT_CLEAR; dy <= TENT_CLEAR; dy++) {
		for (let dx = -TENT_CLEAR; dx <= TENT_CLEAR; dx++) {
			if (travelKindAt(seed, at.x + dx, at.y + dy) === 'tent') return false;
		}
	}
	return true;
}

/** No spawn is further from (0, 0) than this, its clearing included (each land looks from within a few tiles of it). */
const SPAWN_REACH = SEARCH_RADIUS + 40 + SPAWN_CLEAR;

/** Whether `at` keeps its distance from the spawn. Far out no spawn is near, and none is looked for. */
function* clearOfSpawn(seed: number, at: GridPos): Generator<undefined, boolean, undefined> {
	if (Math.max(Math.abs(at.x), Math.abs(at.y)) > SPAWN_REACH) return true;
	const spawn = yield* seekSpawn(seed);
	return Math.max(Math.abs(at.x - spawn.x), Math.abs(at.y - spawn.y)) >= SPAWN_CLEAR;
}

/**
 * Whether a kid walks from `at`, never over ice, to a druid's tent and round
 * `CHEST_ROOM` tiles. The walk spreads out evenly until it has the room, then
 * heads for the tents: from the tiles reached, always the one nearest a tent
 * first, so an open way is found in a few hundred tiles more. It gives up
 * after `WALK_LIMIT` tiles: a way so roundabout is no way for a kid.
 */
function* hasWay(seed: number, at: GridPos): Generator<undefined, boolean, undefined> {
	const tents = tentsNear(seed, at);
	if (tents.length === 0) return false;
	const span = 2 * WALK_BOX + 1;
	const index = (p: GridPos) => (p.y - at.y + WALK_BOX) * span + (p.x - at.x + WALK_BOX);
	const seen = new Uint8Array(span * span);
	seen[index(at)] = 1;
	let reached = 1;
	let druid = false;
	const kindAt = (x: number, y: number) => travelKindAt(seed, x, y);
	/** The tiles beside `p` not seen before that a kid can stand on. */
	const spread = (p: GridPos): GridPos[] => {
		const out: GridPos[] = [];
		for (const dir of DIRECTIONS) {
			const n = step(p, dir);
			if (Math.max(Math.abs(n.x - at.x), Math.abs(n.y - at.y)) > WALK_BOX) continue;
			const k = index(n);
			if (seen[k] === 1) continue;
			seen[k] = 1;
			const kind = travelKindAt(seed, n.x, n.y);
			if (kind === 'tent') druid = true;
			// A step and nothing more: a way to a chest never takes a slide, nor stops on the ice.
			if (isIce(kind) || travel(kindAt, p.x, p.y, dir) !== 1) continue;
			reached++;
			out.push(n);
		}
		return out;
	};
	const queue: GridPos[] = [at];
	let head = 0;
	while (head < queue.length && reached < CHEST_ROOM) {
		queue.push(...spread(queue[head++]!));
		if (head % STRETCH === 0) yield;
	}
	if (reached < CHEST_ROOM) return false;
	const byDistance: GridPos[][] = [];
	const file = (p: GridPos) => {
		const d = Math.min(...tents.map((t) => Math.abs(t.x - p.x) + Math.abs(t.y - p.y)));
		(byDistance[d] ??= []).push(p);
		return d;
	};
	let nearest = 0;
	for (; head < queue.length; head++) file(queue[head]!);
	for (let n = 1; !druid && reached < WALK_LIMIT && nearest < byDistance.length; n++) {
		if (n % STRETCH === 0) yield;
		const p = byDistance[nearest]?.pop();
		if (!p) {
			nearest++;
			continue;
		}
		for (const n of spread(p)) nearest = Math.min(nearest, file(n));
	}
	return druid;
}

/** The tents within `DRUID_NEAR` tiles of `at`, across and down. */
function tentsNear(seed: number, at: GridPos): GridPos[] {
	const { everyX, atX, everyY, atY } = TENT_LATTICE;
	const out: GridPos[] = [];
	for (
		let x = at.x - DRUID_NEAR + mod(atX - at.x + DRUID_NEAR, everyX);
		x <= at.x + DRUID_NEAR;
		x += everyX
	) {
		for (
			let y = at.y - DRUID_NEAR + mod(atY - at.y + DRUID_NEAR, everyY);
			y <= at.y + DRUID_NEAR;
			y += everyY
		) {
			if (travelKindAt(seed, x, y) === 'tent') out.push({ x, y });
		}
	}
	return out;
}
