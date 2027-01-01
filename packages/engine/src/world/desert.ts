import type { Biome } from '../animals/types.js';
import { hashInts } from '../rng.js';
import { onTentLattice } from './lattice.js';
import { valueNoise } from './noise.js';
import { CHUNK_SIZE, type Chunk, type GridPos, type Tile } from './types.js';

/**
 * The Desert's map. A STAND-IN until its generator is built: flat ground in
 * six wide patches, one a biome, scrub here and there, and a tent on every
 * spot of the tents' lattice. The land is closed (`available: false`), so no
 * kid's save stands on it, and the generator may replace all of it.
 */

/** Where every Desert world starts: on the trail two tiles below the first tent. */
export const DESERT_ORIGIN: GridPos = { x: 5, y: 9 };

const PATCHES: readonly Biome[] = ['dunes', 'outback', 'canyon', 'oasis', 'salt-pan', 'lava-field'];

/** The tile at (x, y) of the Desert's world of `seed`. It has no deep water, so `depth` changes nothing. */
export function desertTileAt(seed: number, x: number, y: number): Tile {
	const patch = hashInts(seed, Math.floor(x / 24), Math.floor(y / 24), 0xde5) % PATCHES.length;
	const biome = PATCHES[patch]!;
	if (onTentLattice(x, y)) return { kind: 'tent', biome, height: 0 };
	// The trail past every tent is always clear.
	const scrub = !onTentLattice(x, y - 2) && valueNoise(seed ^ 0x5c2b, x, y, 5) > 0.62;
	return { kind: scrub ? 'scrub' : 'bare', biome, height: 0 };
}

/** Chunk (cx, cy) of the Desert's world of `seed`: its tiles are `desertTileAt`'s. */
export function generateDesertChunk(seed: number, cx: number, cy: number): Chunk {
	const tiles: Tile[] = [];
	for (let y = 0; y < CHUNK_SIZE; y++) {
		for (let x = 0; x < CHUNK_SIZE; x++) {
			tiles.push(desertTileAt(seed, cx * CHUNK_SIZE + x, cy * CHUNK_SIZE + y));
		}
	}
	return { cx, cy, tiles };
}
