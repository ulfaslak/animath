import type { Biome } from '../animals/types.js';
import { Rng, hashInts } from '../rng.js';
import { TENT_LATTICE, mod } from './lattice.js';
import { valueNoise } from './noise.js';
import { CHUNK_SIZE, type Chunk, type GridPos, type Tile, type TileKind } from './types.js';

/**
 * The Desert's world: a pure function of `(seed, x, y)`, its randomness keyed
 * by coordinates alone, as every land's is.
 *
 * - **Biomes** from slow noise: rugged ground is the `canyon`, smooth ground
 *   the `salt-pan`, pale ground between them the `dunes` and red ground the
 *   `outback`; a third noise lays the `lava-field` over them; and round every
 *   pool is an `oasis`.
 * - **Features** (`featureAt`): dunes, pools, volcanoes, geysers, red rocks
 *   and the places of mirages. Each stands on a stamp of ground of its own
 *   with a **ring** of ground a kid can stand on all round it. Candidates lie
 *   scattered, one in each `SITE` cell; one that would stand in a tent's
 *   clearing is made smaller or dropped, and of two that would touch each other the one of
 *   lower rank is. So no two stamps ever meet.
 * - **Dunes** have real height. A kid walks up from behind and from the sides,
 *   a level a tile; the steep side (`slip`) always faces down the screen, and
 *   is a slide (`travel`). Ground a kid can stand on never differs by more
 *   than a level from the ground beside it.
 * - **Tents** on every spot of the tents' lattice, each in a clearing, and a
 *   winding **trail** of plain ground from tent to tent, across everything
 *   but the stamps, whose rings take it round them.
 *
 * Nobody is ever stranded ([[INVARIANTS]] § World): a step is undone by the
 * step back, a geyser's throw by the throw back, and a slide by walking round
 * the dune: its foot and the way down behind its crest both meet its ring.
 */

/** Where The Desert's spawn is looked for from: in front of the tent at (5, 7), the first dune just below. */
export const DESERT_ORIGIN: GridPos = { x: 5, y: 9 };

/** How far round each tent the ground is cleared (the square round it). */
const CLEARING = 2;

/** A cell of the features' sites: each holds one candidate. */
const SITE = { w: 9, h: 8 } as const;
/** Two stamps that meet have their middles at most this many sites apart, across or down. */
const MEETING = 3;
/** No feature reaches further than this from the middle of its stamp, its ring included. */
const REACH = { x: 11, y: 9 } as const;
/** An oasis reaches this many times as far as its pool. */
const OASIS = 2.1;
/** Above this level a dune's crest drops to a steep side; a crest this low is a step down. */
const LOW_CREST = 1;
/** How many levels a tile of a dune's steep side drops at most, about. */
const SLIP_DROP = 3;

/** A rectangle of tiles, its edges included. */
interface Box {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/** A tile of a feature's stamp: what it is there, and how high. */
interface Stamped {
	kind: TileKind;
	height: number;
}

type FeatureKind = 'dune' | 'pool' | 'volcano' | 'geysers' | 'red-rock' | 'mirage';

interface Feature {
	kind: FeatureKind;
	/** The middle of its stamp. */
	x: number;
	y: number;
	/** The stamp, its ring included. */
	box: Box;
	biome: Biome;
	/** Its tile at (x, y) of the world, or null where it has none (in its ring, and outside it). */
	tile: (x: number, y: number) => Stamped | null;
	/** A pool's half width and height. */
	pool?: { rx: number; ry: number };
}

const GROUND: Stamped = { kind: 'bare', height: 0 };

const within = (b: Box, x: number, y: number) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const meet = (a: Box, b: Box) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
/** The box round (x, y) that reaches `rx` tiles across and `ry` down, and a ring of one more. */
const ringed = (x: number, y: number, rx: number, ry: number): Box => ({
	x0: x - rx - 1,
	y0: y - ry - 1,
	x1: x + rx + 1,
	y1: y + ry + 1
});

// --- the ground ------------------------------------------------------------

/** How near the spawn (x, y) is: 1 on it, 0 from `NEAR_TILES` away on. */
const NEAR_TILES = 34;
function nearness(x: number, y: number): number {
	const far = Math.hypot(x - DESERT_ORIGIN.x, y - DESERT_ORIGIN.y);
	return Math.max(0, 1 - far / NEAR_TILES);
}

/**
 * The biome of the ground at (x, y), before any pool makes an oasis of it.
 * Near the spawn it is dunes to the left and outback to the right, whatever
 * the noise says.
 */
function groundBiome(seed: number, x: number, y: number): Biome {
	const near = nearness(x, y);
	const hold = Math.min(1, 2 * near);
	const fire =
		0.75 * valueNoise(seed ^ 0x1a7a, x, y, 30) + 0.25 * valueNoise(seed ^ 0x3f1, x, y, 8);
	if (fire - 0.5 * near > 0.66) return 'lava-field';
	const wild = 0.7 * valueNoise(seed ^ 0x4a11, x, y, 30) + 0.3 * valueNoise(seed ^ 0x91b, x, y, 9);
	const rugged = wild + (0.48 - wild) * hold;
	if (rugged > 0.62) return 'canyon';
	if (rugged < 0.34) return 'salt-pan';
	const hue = 0.7 * valueNoise(seed ^ 0x77c3, x, y, 34) + 0.3 * valueNoise(seed ^ 0x1d5, x, y, 10);
	// The line between them, near the spawn, wavers with the noise.
	const line = DESERT_ORIGIN.x + 2 + 14 * valueNoise(seed ^ 0x11e, x, y, 7);
	const red = hue + ((x < line ? 0.3 : 0.7) - hue) * hold;
	return red < 0.5 ? 'dunes' : 'outback';
}

// --- the features ----------------------------------------------------------

/** One column of a dune: how high its crest is, and how many tiles below the dune's middle line. */
interface Column {
	height: number;
	crest: number;
}

/** The tiles of steep side under a crest `height` levels up. */
const slipTiles = (height: number) => (height <= LOW_CREST ? 0 : Math.ceil(height / SLIP_DROP));

/**
 * A dune's columns from its middle out, one side of it: each column is either
 * a level lower than the last, or as high with the crest a tile further down
 * or up the screen, or the same. Never both at once, so the ground behind the
 * crest never steps more than a level from one column to the next.
 */
function duneSide(rng: Rng, peak: number): Column[] {
	const columns: Column[] = [];
	let at: Column = { height: peak, crest: 0 };
	const most = REACH.x - 2;
	while (at.height > 0) {
		const mustFall = columns.length + at.height >= most;
		if (columns.length > 0) {
			if (mustFall || rng.chance(0.55)) at = { ...at, height: at.height - 1 };
			else if (rng.chance(0.55)) {
				const bend = rng.chance(0.75) ? 1 : -1;
				at = { ...at, crest: Math.max(-1, Math.min(2, at.crest + bend)) };
			}
		}
		if (at.height > 0) columns.push(at);
	}
	return columns;
}

function dune(rng: Rng, x: number, y: number, peak: number): Feature {
	const right = duneSide(rng, peak);
	const left = duneSide(rng, peak);
	const columns = [...left.slice(1).reverse(), ...right];
	const top = Math.min(...columns.map((c) => c.crest - c.height + 1));
	const foot = Math.max(...columns.map((c) => c.crest + slipTiles(c.height)));
	const middle = left.length - 1;
	// The stamp's middle is (x, y), so a dune reaches as far up the screen as down.
	const line = y - Math.floor((top + foot) / 2);
	const x0 = x - middle;
	return {
		kind: 'dune',
		x,
		y,
		biome: 'dunes',
		box: {
			x0: x0 - 1,
			y0: line + top - 1,
			x1: x0 + columns.length,
			y1: line + foot + 1
		},
		tile: (tx, ty) => {
			const column = columns[tx - x0];
			if (!column) return null;
			const below = ty - line - column.crest;
			if (below <= 0) {
				const height = column.height + below;
				return height > 0 ? { kind: 'bare', height } : null;
			}
			const tiles = slipTiles(column.height);
			if (below > tiles) return null;
			const height = column.height - Math.round((column.height * below) / (tiles + 1));
			return { kind: 'slip', height };
		}
	};
}

/** A pool: an ellipse of ground with the water in it, its edge wavering by `seed`. */
function pool(seed: number, x: number, y: number, rx: number, ry: number): Feature {
	return {
		kind: 'pool',
		x,
		y,
		biome: 'oasis',
		box: ringed(x, y, rx, ry),
		pool: { rx, ry },
		tile: (tx, ty) => {
			const d = Math.hypot((tx - x) / (rx + 0.4), (ty - y) / (ry + 0.4));
			if (d > 1) return null;
			const waver = 0.35 * valueNoise(seed ^ 0xb0b, tx, ty, 3);
			return d + waver * d < 1 ? { kind: 'water', height: 0 } : GROUND;
		}
	};
}

/** A cone of rock with lava in its top: a level lower each tile out, so it hides nobody behind it. */
function volcano(x: number, y: number, r: number): Feature {
	return {
		kind: 'volcano',
		x,
		y,
		biome: 'lava-field',
		box: ringed(x, y, r, r),
		tile: (tx, ty) => {
			const d = Math.hypot(tx - x, ty - y);
			if (d > r + 0.3) return null;
			if (d < 1.6) return { kind: 'lava', height: r };
			return { kind: 'rock', height: Math.max(1, Math.round(r + 2 - d)) };
		}
	};
}

/** One great red rock on the plain, rising a level a tile from its edge. */
function redRock(x: number, y: number, rx: number, ry: number): Feature {
	return {
		kind: 'red-rock',
		x,
		y,
		biome: 'outback',
		box: ringed(x, y, rx, ry),
		tile: (tx, ty) => {
			const d = Math.hypot((tx - x) / (rx + 0.4), (ty - y) / (ry + 0.4));
			if (d > 1) return null;
			return {
				kind: 'rock',
				height: Math.min(7, 3 + Math.floor((1 - d) * Math.min(rx, ry) * 1.5))
			};
		}
	};
}

/** Two geysers `2 × half` tiles apart with a lake of lava between, across the screen or up it. */
function geysers(
	rng: Rng,
	x: number,
	y: number,
	half: number,
	wide: number,
	across: boolean
): Feature {
	const corners = [0, 1, 2, 3].map(() => rng.chance(0.6));
	return {
		kind: 'geysers',
		x,
		y,
		biome: 'lava-field',
		box: across ? ringed(x, y, half + 1, wide + 1) : ringed(x, y, wide + 1, half + 1),
		tile: (tx, ty) => {
			const [along, off] = across ? [tx - x, ty - y] : [ty - y, tx - x];
			if (Math.abs(along) > half + 1 || Math.abs(off) > wide + 1) return null;
			if (Math.abs(along) === half && off === 0) return { kind: 'vent', height: 0 };
			if (Math.abs(along) > half - 2 || Math.abs(off) > wide) return GROUND;
			const corner = Math.abs(along) === half - 2 && Math.abs(off) === wide;
			if (corner && corners[(along > 0 ? 1 : 0) + (off > 0 ? 2 : 0)]) return GROUND;
			return { kind: 'lava', height: 0 };
		}
	};
}

/** Where a mirage shows an oasis that is not there: open salt with something buried in its middle. */
function mirage(x: number, y: number): Feature {
	return {
		kind: 'mirage',
		x,
		y,
		biome: 'salt-pan',
		box: ringed(x, y, 2, 2),
		tile: (tx, ty) => {
			if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) > 2) return null;
			return tx === x && ty === y ? { kind: 'buried', height: 0 } : GROUND;
		}
	};
}

/**
 * The feature a site's candidate would be, of the biome its middle is in, or
 * null for none: `less` sizes smaller than it would like to be.
 */
function candidateAt(seed: number, x: number, y: number, rng: Rng, less: number): Feature | null {
	if (rng.chance(0.07)) {
		const rx = Math.max(3, rng.int(3, 7) - less);
		return pool(seed, x, y, rx, Math.max(2, rng.int(2, 4) - less));
	}
	switch (groundBiome(seed, x, y)) {
		case 'dunes': {
			// Great dunes lie together, and little ones together.
			const size = 2 + 7 * valueNoise(seed ^ 0xd41e, x, y, 45) + rng.int(-1, 1);
			return dune(rng, x, y, Math.max(3, Math.min(8, Math.round(size)) - less));
		}
		case 'lava-field':
			if (rng.chance(0.2)) return volcano(x, y, rng.int(4, 6));
			if (!rng.chance(0.3)) return null;
			return geysers(rng, x, y, rng.int(3, 5), rng.int(1, 2), rng.chance(0.5));
		case 'outback':
			return rng.chance(0.17) ? redRock(x, y, rng.int(3, 7), rng.int(2, 4)) : null;
		case 'salt-pan':
			return rng.chance(0.25) ? mirage(x, y) : null;
		default:
			return null;
	}
}

// --- the first tent --------------------------------------------------------

/** Round the first tent, every world has the same things: this is kept clear of every other feature. */
const START: Box = { x0: -8, y0: 2, x1: 17, y1: 22 };

/** The first tent's own features: a pool to its left and a big dune below it. */
function startFeatures(seed: number): Feature[] {
	const rng = new Rng(hashInts(seed, 0x57a7));
	const d = dune(rng, DESERT_ORIGIN.x, 0, 5);
	const y = DESERT_ORIGIN.y + 1 - d.box.y0;
	return [pool(seed, -2, 6, 3, 1), dune(new Rng(hashInts(seed, 0x57a7)), DESERT_ORIGIN.x, y, 5)];
}

/** Whether `pos` is the buried thing beside the first tent, which every world has in the same place. */
export function isFirstBuried(pos: GridPos): boolean {
	return pos.x === 9 && pos.y === 8;
}

/** To the first tent's right: scrub, one cactus and one thing buried, each in sight of the spawn. */
function startTile(x: number, y: number): TileKind | null {
	if (y < 5 || y > 8 || x < 8 || x > 15) return null;
	if (x === 11 && y === 6) return 'cactus';
	if (isFirstBuried({ x, y })) return 'buried';
	return x >= 12 ? 'scrub' : 'bare';
}

// --- where the features are --------------------------------------------------

/**
 * Whether what stands on a stamp would stand in the clearing of any tent. Its
 * ring may lie in one: both are flat ground a kid can stand on.
 */
function touchesTent(box: Box): boolean {
	const { everyX, atX, everyY, atY } = TENT_LATTICE;
	const near = CLEARING - 1;
	const spot = (from: number, every: number, at: number) => from + mod(at - from, every);
	return (
		spot(box.x0 - near, everyX, atX) <= box.x1 + near &&
		spot(box.y0 - near, everyY, atY) <= box.y1 + near
	);
}

interface Candidate {
	feature: Feature;
	rank: number;
}

/**
 * What a seed's sites hold, worked out once: a cache, not state. It forgets
 * everything when another seed is asked about, or past `SITES_KEPT` sites.
 */
const SITES_KEPT = 1 << 13;
let sitesSeed: number | null = null;
const candidates = new Map<string, Candidate | null>();
const stands = new Map<string, Feature | null>();
const nearSites = new Map<string, readonly Feature[]>();

/** The candidate of site (i, j), or null: none there, or one too near a tent or the start. */
function candidate(seed: number, i: number, j: number): Candidate | null {
	const key = `${i},${j}`;
	const known = candidates.get(key);
	if (known !== undefined) return known;
	const rng = new Rng(hashInts(seed, i, j, 0xfea7));
	const x = i * SITE.w + rng.int(0, SITE.w - 1);
	const y = j * SITE.h + rng.int(0, SITE.h - 1);
	// Too near a tent, it is tried smaller, and dropped when it is too near still.
	let found: Candidate | null = null;
	for (let less = 0; less <= 4 && !found; less++) {
		const feature = candidateAt(seed, x, y, new Rng(hashInts(seed, i, j, 0x51e)), less);
		if (!feature) break;
		if (touchesTent(feature.box) || meet(feature.box, START)) continue;
		found = { feature, rank: hashInts(seed, i, j, 0x2a4b) };
	}
	candidates.set(key, found);
	return found;
}

const SIDE = 2 * MEETING + 1;

/**
 * The feature that stands at site (i, j): its candidate, unless it meets one
 * of a higher rank that stands. Each answer asks only after higher ranks, so
 * it always comes to an end, and it is the same whichever site is asked first.
 */
function standing(seed: number, i: number, j: number): Feature | null {
	const key = `${i},${j}`;
	const known = stands.get(key);
	if (known !== undefined) return known;
	const own = candidate(seed, i, j);
	let found = own?.feature ?? null;
	for (let n = 0; own && found && n < SIDE * SIDE; n++) {
		const di = (n % SIDE) - MEETING;
		const dj = Math.floor(n / SIDE) - MEETING;
		if (di === 0 && dj === 0) continue;
		const other = candidate(seed, i + di, j + dj);
		if (!other || !meet(own.feature.box, other.feature.box)) continue;
		const higher = other.rank > own.rank || (other.rank === own.rank && (dj || di) > 0);
		if (higher && standing(seed, i + di, j + dj)) found = null;
	}
	stands.set(key, found);
	return found;
}

/** The features whose stamp, or whose oasis, can reach into site cell (i, j). */
function featuresNear(seed: number, i: number, j: number): readonly Feature[] {
	forgetOthers(seed);
	const key = `${i},${j}`;
	const known = nearSites.get(key);
	if (known) return known;
	const out = featuresWithin(seed, i, j);
	nearSites.set(key, out);
	return out;
}

function forgetOthers(seed: number): void {
	if (sitesSeed === seed && candidates.size <= SITES_KEPT) return;
	candidates.clear();
	stands.clear();
	nearSites.clear();
	sitesSeed = seed;
}

/** How many sites away a feature can stand and still reach into a site's cell: an oasis reaches 15 tiles across and 9 down. */
const SCAN = 2;

/** `featuresNear`, worked out afresh from the sites up to `scan` away: a wider look finds no more (a test's question). */
export function featuresWithin(
	seed: number,
	i: number,
	j: number,
	scan = SCAN
): readonly Feature[] {
	forgetOthers(seed);
	const cell: Box = {
		x0: i * SITE.w,
		y0: j * SITE.h,
		x1: i * SITE.w + SITE.w - 1,
		y1: j * SITE.h + SITE.h - 1
	};
	const out = startFeatures(seed).filter((f) => meet(reachOf(f), cell));
	for (let dj = -scan; dj <= scan; dj++) {
		for (let di = -scan; di <= scan; di++) {
			const f = standing(seed, i + di, j + dj);
			if (f && meet(reachOf(f), cell)) out.push(f);
		}
	}
	return out;
}

/** Every tile a feature has a say in: its stamp, and a pool's oasis round it. */
function reachOf(f: Feature): Box {
	if (!f.pool) return f.box;
	const rx = Math.ceil(f.pool.rx * OASIS);
	const ry = Math.ceil(f.pool.ry * OASIS);
	return { x0: f.x - rx, y0: f.y - ry, x1: f.x + rx, y1: f.y + ry };
}

/** The features that can have a say in tile (x, y). */
function featuresAt(seed: number, x: number, y: number): readonly Feature[] {
	return featuresNear(seed, Math.floor(x / SITE.w), Math.floor(y / SITE.h));
}

/** Whether (x, y) is in the ring of `f`: beside a tile of its stamp, diagonals too. */
function inRing(f: Feature, x: number, y: number): boolean {
	if (!within(f.box, x, y)) return false;
	for (let dy = -1; dy <= 1; dy++) {
		for (let dx = -1; dx <= 1; dx++) if (f.tile(x + dx, y + dy)) return true;
	}
	return false;
}

/** The middles of the mirages in the box: where each shows, and where its thing is buried. */
export function miragesInBox(seed: number, box: Box): GridPos[] {
	const out: GridPos[] = [];
	for (let j = Math.floor(box.y0 / SITE.h); j <= Math.floor(box.y1 / SITE.h); j++) {
		for (let i = Math.floor(box.x0 / SITE.w); i <= Math.floor(box.x1 / SITE.w); i++) {
			// The cell's middle is in it, so a mirage is found in its own cell and no other.
			for (const f of featuresNear(seed, i, j)) {
				const own = Math.floor(f.x / SITE.w) === i && Math.floor(f.y / SITE.h) === j;
				if (f.kind === 'mirage' && own && within(box, f.x, f.y)) out.push({ x: f.x, y: f.y });
			}
		}
	}
	return out;
}

// --- the trail ---------------------------------------------------------------

/** How far the trail strays from the straight way between two tents. */
const STRAY = { across: 5, down: 6 } as const;

/**
 * How far off the straight way a trail is at each tile along it, on a way
 * `length` long: 0 at both ends. Kept for the trails asked about lately.
 */
function strays(key: number, length: number, most: number): readonly number[] {
	const known = trails.get(key);
	if (known) return known;
	if (trails.size >= TRAILS_KEPT) trails.clear();
	const out = Array.from({ length: length + 2 }, (_, at) => {
		const ends = Math.max(0, Math.min(1, (3 * Math.min(at, length - at)) / length));
		return Math.round(ends * most * (2 * valueNoise(key, at, 0, 5) - 1));
	});
	trails.set(key, out);
	return out;
}
const TRAILS_KEPT = 1 << 12;
const trails = new Map<number, readonly number[]>();

/**
 * Whether the trail crosses (x, y). One winds from the front of every tent to
 * the front of the next tent along, and from every second tent to the back of
 * the one below it; where it strays a tile or more to the side between two
 * tiles of its way, it holds every tile between, so it never breaks.
 */
function onTrail(seed: number, x: number, y: number): boolean {
	const { everyX, atX, everyY, atY } = TENT_LATTICE;
	const between = (v: number, a: number, b: number) => v >= Math.min(a, b) && v <= Math.max(a, b);
	// Across: from tent column i, the trail's row at each column from CLEARING right of it.
	const i = Math.floor((x - atX) / everyX);
	const along = x - atX - i * everyX - CLEARING;
	const wide = everyX - 2 * CLEARING;
	const j0 = Math.floor((y - atY - CLEARING + STRAY.across) / everyY);
	for (let j = j0 - 1; j <= j0 + 1; j++) {
		const key = hashInts(seed, i, j, 0x7a11);
		const row = y - (atY + j * everyY + CLEARING);
		const way = strays(key, wide, STRAY.across);
		if (between(row, way[along] ?? 0, way[along + 1] ?? 0)) return true;
	}
	// Down: from every second tent of row j to the one below.
	const j = Math.floor((y - atY) / everyY);
	const down = y - atY - j * everyY - CLEARING;
	const long = everyY - 2 * CLEARING;
	if (down < 0 || down > long) return false;
	const k0 = Math.round((x - atX) / everyX);
	for (let k = k0 - 1; k <= k0 + 1; k++) {
		if (mod(k + hashInts(seed, j, 0xd0e), 2) !== 0) continue;
		const key = hashInts(seed, k, j, 0xd014);
		const column = x - (atX + k * everyX);
		const way = strays(key, long, STRAY.down);
		if (between(column, way[down]!, way[down + 1]!)) return true;
	}
	return false;
}

// --- a tile --------------------------------------------------------------------

/** From this many tiles from the spawn there is quicksand. */
const QUICKSAND_FROM = 16;

/** The tile at (x, y) of The Desert's world of `seed`. */
export function desertTileAt(seed: number, x: number, y: number): Tile {
	return walled(x, y, (tx, ty) => tileOf(seed, tx, ty));
}

/**
 * The tile at (x, y) of `tiles`, a canyon's wall made low where open ground
 * lies behind it, so it never hides a kid there.
 */
function walled(x: number, y: number, tiles: (x: number, y: number) => Tile): Tile {
	const tile = tiles(x, y);
	if (tile.kind !== 'rock' || tile.biome !== 'canyon') return tile;
	const open = BEHIND.some(([dx, dy]) => tiles(x + dx, y + dy).kind !== 'rock');
	return open ? { ...tile, height: WALL_LOW } : tile;
}

/** What lies behind a tile as the camera sees it: up the screen, left, and between the two. */
const BEHIND: readonly (readonly [number, number])[] = [
	[0, -1],
	[-1, 0],
	[-1, -1]
];
const WALL_LOW = 3;
const WALL_HIGH = 6;

function tileOf(seed: number, x: number, y: number): Tile {
	const { everyX, atX, everyY, atY } = TENT_LATTICE;
	const lx = mod(x - atX + 11, everyX) - 11;
	const ly = mod(y - atY + 9, everyY) - 9;
	const features = featuresAt(seed, x, y);
	let biome = groundBiome(seed, x, y);
	for (const f of features) {
		if (!f.pool) continue;
		const d = Math.hypot((x - f.x) / f.pool.rx, (y - f.y) / f.pool.ry);
		if (d < OASIS - 0.5 * valueNoise(seed ^ 0x0a5, x, y, 4)) biome = 'oasis';
	}
	if (lx === 0 && ly === 0) return { kind: 'tent', biome, height: 0 };
	if (Math.abs(lx) <= CLEARING && Math.abs(ly) <= CLEARING)
		return { kind: 'bare', biome, height: 0 };
	const start = startTile(x, y);
	if (start) return { kind: start, biome, height: 0 };

	const local = new Rng(hashInts(seed, x, y, 7));
	for (const f of features) {
		const on = f.tile(x, y);
		if (on) {
			// A little scrub on a dune's back.
			const kind =
				f.kind === 'dune' && on.kind === 'bare' && local.chance(0.12) ? 'scrub' : on.kind;
			return { kind, biome: f.biome, height: on.height };
		}
		if (inRing(f, x, y)) {
			return { kind: local.chance(0.1) ? 'scrub' : 'bare', biome: f.biome, height: 0 };
		}
	}
	return openGround(seed, x, y, biome, local);
}

/** The ground at (x, y) where nothing is stamped: what grows and lies there, or the trail over it. */
function openGround(seed: number, x: number, y: number, biome: Biome, local: Rng): Tile {
	const flat = biome === 'canyon' || biome === 'lava-field' || biome === 'oasis';
	const height = !flat && valueNoise(seed ^ 0x6e1, x, y, 7) > 0.6 ? 1 : 0;
	const tile = (kind: TileKind, up = 0): Tile => ({ kind, biome, height: height + up });
	if (onTrail(seed, x, y)) return { ...tile('bare'), trail: true };
	// Scrub grows thick in patches and thin between them.
	const patch = valueNoise(seed ^ 0x5c2b, x, y, 5) > 0.58;
	const ground = (thick: number, thin: number) =>
		tile(local.chance(patch ? thick : thin) ? 'scrub' : 'bare');
	if (biome === 'oasis') return local.chance(0.2) ? tile('tree') : ground(0.7, 0.25);
	if (biome === 'lava-field') {
		if (Math.abs(valueNoise(seed ^ 0xfee, x, y, 11) - 0.5) < 0.04) return tile('lava');
		return local.chance(0.08) ? tile('rock') : ground(0.6, 0.06);
	}
	const far = Math.hypot(x - DESERT_ORIGIN.x, y - DESERT_ORIGIN.y);
	if (biome === 'canyon') {
		const wall =
			0.65 * valueNoise(seed ^ 0xca9, x, y, 9) + 0.35 * valueNoise(seed ^ 0xca8, x, y, 4);
		if (wall > 0.55) return tile('rock', WALL_HIGH);
	} else if (far > QUICKSAND_FROM && valueNoise(seed ^ 0x9a1d, x, y, 5) > 0.84) {
		return tile('quicksand');
	}
	if (local.chance(0.0008)) return tile('buried');
	switch (biome) {
		case 'canyon':
			return local.chance(0.02) ? tile('cactus') : ground(0.6, 0.08);
		case 'salt-pan':
			return ground(0.35, 0.01);
		case 'outback':
			if (local.chance(0.03)) return tile('rock');
			if (local.chance(0.035)) return tile('tree');
			return local.chance(0.03) ? tile('cactus') : ground(0.75, 0.08);
		default:
			return local.chance(0.015) ? tile('cactus') : ground(0.5, 0.04);
	}
}

/** Chunk (cx, cy) of The Desert's world of `seed`: `desertTileAt` for every tile of it. */
export function generateDesertChunk(seed: number, cx: number, cy: number): Chunk {
	const tiles: Tile[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
	const x0 = cx * CHUNK_SIZE;
	const y0 = cy * CHUNK_SIZE;
	// A wall asks after the tiles behind it: each tile is made once, a row and a column more.
	const span = CHUNK_SIZE + 1;
	const made: (Tile | undefined)[] = new Array(span * span);
	const at = (x: number, y: number) =>
		(made[(y - y0 + 1) * span + (x - x0 + 1)] ??= tileOf(seed, x, y));
	for (let y = 0; y < CHUNK_SIZE; y++) {
		for (let x = 0; x < CHUNK_SIZE; x++) {
			tiles[y * CHUNK_SIZE + x] = walled(x0 + x, y0 + y, at);
		}
	}
	return { cx, cy, tiles };
}
