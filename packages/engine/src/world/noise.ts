import { hashInts } from '../rng.js';

/**
 * The hashed corners of the lattice cells read lately, four to a cell. Tiles
 * side by side share a cell (up to 40 × 40 of them) and hashing its corners is
 * nearly all a noise costs, so a chunk hashes each cell it touches about once.
 * A cache, not state: a slot holds exactly what `hashInts` gives for the seed
 * and cell it is marked with, and another cell falling on it replaces it.
 */
const SLOTS = 1 << 12;
const slotSeed = new Int32Array(SLOTS);
const slotX = new Float64Array(SLOTS).fill(NaN);
const slotY = new Float64Array(SLOTS);
const corners = new Float64Array(SLOTS * 4);

/** Where in `corners` the four of the cell at (x0, y0) are, hashed if they were not there. */
function cornersOf(seed: number, x0: number, y0: number): number {
	let h = Math.imul(seed, 0x9e3779b1) ^ Math.imul(x0, 0x85ebca6b) ^ Math.imul(y0, 0xc2b2ae35);
	h ^= h >>> 15;
	const slot = h & (SLOTS - 1);
	const at = slot * 4;
	if (slotX[slot] !== x0 || slotY[slot] !== y0 || slotSeed[slot] !== (seed | 0)) {
		slotSeed[slot] = seed;
		slotX[slot] = x0;
		slotY[slot] = y0;
		corners[at] = hashInts(seed, x0, y0) / 4294967296;
		corners[at + 1] = hashInts(seed, x0 + 1, y0) / 4294967296;
		corners[at + 2] = hashInts(seed, x0, y0 + 1) / 4294967296;
		corners[at + 3] = hashInts(seed, x0 + 1, y0 + 1) / 4294967296;
	}
	return at;
}

/**
 * Smooth value noise over the grid, from 0 to 1: a hashed value at every
 * `scale`-th lattice point, blended between them with a smoothstep. Keyed by
 * `(seed, x, y)` alone, never by call order, so every land's generator
 * (`generate.ts`, `arctic.ts`) stays a pure function of its coordinates.
 */
export function valueNoise(seed: number, x: number, y: number, scale: number): number {
	const fx = x / scale;
	const fy = y / scale;
	const x0 = Math.floor(fx);
	const y0 = Math.floor(fy);
	const tx = fx - x0;
	const ty = fy - y0;
	const at = cornersOf(seed, x0, y0);
	const sx = tx * tx * (3 - 2 * tx);
	const sy = ty * ty * (3 - 2 * ty);
	const top = corners[at]! * (1 - sx) + corners[at + 1]! * sx;
	const bottom = corners[at + 2]! * (1 - sx) + corners[at + 3]! * sx;
	return top * (1 - sy) + bottom * sy;
}
