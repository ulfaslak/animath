import type { Biome } from '../animals/types.js';
import { Rng, hashInts } from '../rng.js';
import { landOfSeed, type LandId } from '../lands/ids.js';
import { arcticTileAt, generateArcticChunk } from './arctic.js';
import { desertTileAt, generateDesertChunk } from './desert.js';
import { TENT_LATTICE, onTentLattice } from './lattice.js';
import { valueNoise } from './noise.js';
import { CHUNK_SIZE, DEEP_WATER_MARGIN, type Chunk, type Tile, type TileKind } from './types.js';

export { DEEP_WATER_MARGIN, TENT_LATTICE, onTentLattice };

/**
 * Procedural world — placeholder version.
 *
 * Contract (the part that must hold as this grows): `generateChunk(seed, cx, cy)`
 * is a pure function. Any client or server with the same seed produces the
 * identical chunk, in any order, without talking to anyone. Only *dynamic*
 * state — players, spawned animals, catches — ever needs to travel over the
 * network. Keep every random draw here keyed on (seed, coordinates) via
 * `hashInts`, never on call order.
 *
 * What it does today: value noise for elevation → water / sand / grass / rock,
 * a second noise for moisture → tall grass and tree density, a coarse biome
 * label per tile. River banks are sand with patches of reeds (tall grass) so
 * the river biome has encounter tiles. Water with water all round it,
 * `DEEP_WATER_MARGIN` tiles out, is deep water, the sea biome: the middle of
 * a lake, never next to a shore. Doctor tents are placed on a sparse lattice
 * near water or trees. Rivers, paths, points of interest and proper biome
 * shaping are the real work, tracked as issues.
 *
 * That is Nordland's world. A land's generator is chosen by the seed
 * (`landOfSeed`) from `GENERATORS`: a seed of The Arctic's is made by
 * `arctic.ts`, so every function here keeps its signature, and every Nordland
 * seed gives exactly the world it gave before lands.
 */

/** Below this elevation a tile is water. */
const WATER_LEVEL = 0.36;

function elevation(seed: number, x: number, y: number): number {
	return (
		0.6 * valueNoise(seed ^ 0x1a2b3c, x, y, 24) +
		0.3 * valueNoise(seed ^ 0x4d5e6f, x, y, 9) +
		0.1 * valueNoise(seed ^ 0x708192, x, y, 3)
	);
}

function moisture(seed: number, x: number, y: number): number {
	return 0.7 * valueNoise(seed ^ 0xabcdef, x, y, 18) + 0.3 * valueNoise(seed ^ 0x123456, x, y, 5);
}

function biomeFor(elev: number, moist: number): Biome {
	if (elev < 0.4) return 'river';
	if (elev > 0.72) return 'mountain';
	return moist > 0.55 ? 'forest' : 'meadow';
}

/** The elevation at a world tile: `elevation`, or a cache of it that a whole chunk shares. */
type ElevationAt = (x: number, y: number) => number;

/**
 * Elevations read lately, in the world last asked about: the deep-water check
 * reads the 24 tiles round a water tile, and its neighbour's check most of
 * them again, so a sweep over nearby tiles (a way to a tent, the ground round
 * a tall-grass tile, the tiles under the figures) reads each one once. A
 * cache, not state: it holds exactly what `elevation` gives, forgets it all
 * past `MEMO_LIMIT` tiles or when another seed is asked about, and leaves out
 * coordinates too far out to pack into one key. The sweeps are local, so a
 * small cache does it: 16,384 tiles (about 1 MB) are as quick as 262,144.
 */
const MEMO_LIMIT = 1 << 14;
const MEMO_SPAN = 2 ** 26;
const memo = new Map<number, number>();
let memoSeed: number | null = null;

function memoElevation(seed: number, x: number, y: number): number {
	const half = MEMO_SPAN / 2;
	if (!(Math.abs(x) < half && Math.abs(y) < half)) return elevation(seed, x, y);
	if (memoSeed !== seed) {
		memo.clear();
		memoSeed = seed;
	}
	const key = (x + half) * MEMO_SPAN + (y + half);
	let e = memo.get(key);
	if (e === undefined) {
		if (memo.size >= MEMO_LIMIT) memo.clear();
		e = elevation(seed, x, y);
		memo.set(key, e);
	}
	return e;
}

/** Whether the water tile at (x, y) is deep: water all round it, `DEEP_WATER_MARGIN` tiles out. */
function isDeep(elev: ElevationAt, x: number, y: number): boolean {
	// The nearest tiles first: along a shore the first land is found at once.
	for (let r = 1; r <= DEEP_WATER_MARGIN; r++) {
		for (let dy = -r; dy <= r; dy++) {
			for (let dx = -r; dx <= r; dx++) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
				if (elev(x + dx, y + dy) >= WATER_LEVEL) return false;
			}
		}
	}
	return true;
}

function tileAt(
	seed: number,
	x: number,
	y: number,
	elevAt: ElevationAt = (ex, ey) => memoElevation(seed, ex, ey),
	depth = true
): Tile {
	const elev = elevAt(x, y);
	const moist = moisture(seed, x, y);
	const deep = depth && elev < WATER_LEVEL && isDeep(elevAt, x, y);
	const biome = deep ? 'sea' : biomeFor(elev, moist);
	const local = new Rng(hashInts(seed, x, y, 7));

	let kind: TileKind;
	if (elev < WATER_LEVEL) kind = deep ? 'deepwater' : 'water';
	// The bank: sand with patches of reeds, so river animals have tall grass to hide in.
	else if (elev < 0.4) kind = local.chance(0.3) ? 'tallgrass' : 'sand';
	else if (elev > 0.8) kind = 'rock';
	else if (biome === 'forest' && local.chance(0.35)) kind = 'tree';
	else if (biome === 'mountain' && local.chance(0.15)) kind = 'rock';
	else if (local.chance(biome === 'forest' ? 0.35 : 0.18)) kind = 'tallgrass';
	else kind = 'grass';

	// Doctor tents: sparse lattice, only on ground, only near water or forest.
	if (
		kind === 'grass' &&
		onTentLattice(x, y) &&
		(biome === 'forest' || hasWaterNearby(seed, x, y))
	) {
		kind = 'tent';
	}

	const height = elev < WATER_LEVEL ? 0 : Math.max(0, Math.round((elev - WATER_LEVEL) * 6));
	return { kind, biome, height };
}

function hasWaterNearby(seed: number, x: number, y: number): boolean {
	for (let dy = -3; dy <= 3; dy++) {
		for (let dx = -3; dx <= 3; dx++) {
			if (elevation(seed, x + dx, y + dy) < WATER_LEVEL) return true;
		}
	}
	return false;
}

function generateNordlandChunk(seed: number, cx: number, cy: number): Chunk {
	const tiles: Tile[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
	const x0 = cx * CHUNK_SIZE;
	const y0 = cy * CHUNK_SIZE;
	// Every deep-water check reads the elevation up to DEEP_WATER_MARGIN tiles
	// round a tile: read the chunk's window of it once. The same numbers as
	// `elevation`, so a chunk's tiles are `tileAtWorld`'s.
	const m = DEEP_WATER_MARGIN;
	const span = CHUNK_SIZE + 2 * m;
	const grid = new Float64Array(span * span);
	for (let gy = 0; gy < span; gy++) {
		for (let gx = 0; gx < span; gx++) {
			grid[gy * span + gx] = elevation(seed, x0 - m + gx, y0 - m + gy);
		}
	}
	const elevAt: ElevationAt = (x, y) => grid[(y - y0 + m) * span + (x - x0 + m)]!;

	for (let y = 0; y < CHUNK_SIZE; y++) {
		for (let x = 0; x < CHUNK_SIZE; x++) {
			tiles[y * CHUNK_SIZE + x] = tileAt(seed, x0 + x, y0 + y, elevAt);
		}
	}
	return { cx, cy, tiles };
}

/** How a land's worlds are made, each a pure function of the seed and the place. */
interface LandGenerator {
	chunk(seed: number, cx: number, cy: number): Chunk;
	/**
	 * One tile, the same as its chunk's. Without `depth` deep water may read as
	 * `water` (`travelKindAt`), where telling them apart costs more.
	 */
	tile(seed: number, x: number, y: number, depth: boolean): Tile;
}

/** Each land's generator. Once a land has opened, what its generator gives never changes: kids' saves stand on it. */
const GENERATORS: Readonly<Record<LandId, LandGenerator>> = {
	nordland: {
		chunk: generateNordlandChunk,
		tile: (seed, x, y, depth) => tileAt(seed, x, y, undefined, depth)
	},
	arctic: { chunk: generateArcticChunk, tile: arcticTileAt },
	desert: { chunk: generateDesertChunk, tile: desertTileAt }
};

/** Chunk (cx, cy) of the world of `seed`, by its land's generator. */
export function generateChunk(seed: number, cx: number, cy: number): Chunk {
	return GENERATORS[landOfSeed(seed)].chunk(seed, cx, cy);
}

/** Convenience for callers that think in world coordinates. */
export function tileAtWorld(seed: number, x: number, y: number): Tile {
	return GENERATORS[landOfSeed(seed)].tile(seed, x, y, true);
}

/**
 * The tile's kind as far as getting about goes: `tileAtWorld`'s, except that
 * deep water is `water` too. Where a player can go and stand treats both
 * alike, and telling them apart reads 24 more tiles of elevation, so a search
 * over many tiles (`nearestTent`) reads this instead.
 */
export function travelKindAt(seed: number, x: number, y: number): TileKind {
	return GENERATORS[landOfSeed(seed)].tile(seed, x, y, false).kind;
}
