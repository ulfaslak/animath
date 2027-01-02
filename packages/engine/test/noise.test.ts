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
		// More cells than the cache has slots, of several seeds, near and far, each asked twice:
		// cells fall on each other's slots, and a slot that answered for another would differ.
		const bad: string[] = [];
		const places: [number, number][] = [
			[0, 0],
			[-5000, 7000],
			[2 ** 33, -(2 ** 40)]
		];
		for (let round = 0; round < 2; round++) {
			for (const [ox, oy] of places) {
				for (let dy = -40; dy < 40; dy++) {
					for (let dx = -40; dx < 40; dx++) {
						for (const seed of [1, 2, -7, 0x1a2b3c]) {
							const [x, y] = [ox + dx * 3 + 1, oy + dy * 3 + 2];
							if (valueNoise(seed, x, y, 3) !== plainNoise(seed, x, y, 3))
								bad.push(`${seed}:${x},${y}`);
						}
					}
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});
});
