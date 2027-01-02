import { describe, expect, it } from 'vitest';
import { hashInts } from '../src/rng.js';
import { valueNoise } from '../src/world/noise.js';

/** The noise with nothing kept between calls: every corner hashed afresh. */
function plainNoise(seed: number, x: number, y: number, scale: number): number {
	const x0 = Math.floor(x / scale);
	const y0 = Math.floor(y / scale);
	const ease = (t: number): number => t * t * (3 - 2 * t);
	const sx = ease(x / scale - x0);
	const sy = ease(y / scale - y0);
	const corner = (ix: number, iy: number): number => hashInts(seed, ix, iy) / 4294967296;
	const top = corner(x0, y0) * (1 - sx) + corner(x0 + 1, y0) * sx;
	const bottom = corner(x0, y0 + 1) * (1 - sx) + corner(x0 + 1, y0 + 1) * sx;
	return top * (1 - sy) + bottom * sy;
}

describe('valueNoise', () => {
	it('gives what the corners hashed afresh give, whatever was asked before', () => {
		// Far more cells than the cache has slots, along a row, down a column and over the seeds,
		// so cells that differ in one of the three alone fall on each other's slots; twice, and by
		// turns, so each is asked with another's corners in its slot.
		const bad: string[] = [];
		const check = (seed: number, x: number, y: number): void => {
			if (valueNoise(seed, x, y, 3) !== plainNoise(seed, x, y, 3)) bad.push(`${seed}:${x},${y}`);
		};
		for (let round = 0; round < 2; round++) {
			for (const far of [0, -50_000, 2 ** 33]) {
				for (let i = 0; i < 12_000; i++) check(7, far + i * 3 + 1, 5);
				for (let i = 0; i < 12_000; i++) check(7, 4, far + i * 3 + 2);
				for (let i = 0; i < 12_000; i++) check(far + i, 4, 5);
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});
});
