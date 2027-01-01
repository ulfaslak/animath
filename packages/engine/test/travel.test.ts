import { describe, expect, it } from 'vitest';
import { Rng } from '../src/rng.js';
import { DELTA, MAX_SLIDE, VENT_REACH, travel } from '../src/world/travel.js';
import { isWalkable, type Direction, type TileKind } from '../src/world/types.js';

/** A small world drawn in letters, rock all round it. */
const LETTERS: Readonly<Record<string, TileKind>> = {
	'.': 'bare',
	v: 'slip',
	o: 'vent',
	i: 'ice',
	w: 'water',
	'%': 'lava',
	'~': 'quicksand',
	'#': 'rock'
};
const drawn = (rows: readonly string[]) => (x: number, y: number) =>
	LETTERS[rows[y]?.[x] ?? '#'] ?? 'rock';
const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const BACK: Readonly<Record<Direction, Direction>> = {
	up: 'down',
	down: 'up',
	left: 'right',
	right: 'left'
};

describe('a move', () => {
	it('is a step onto ground, and no move onto anything solid', () => {
		const at = drawn(['.~#', '.w%']);
		expect(travel(at, 0, 0, 'right')).toBe(1);
		expect(travel(at, 1, 0, 'right')).toBe(0);
		expect(travel(at, 0, 1, 'right')).toBe(0);
		expect(travel(at, 0, 1, 'right', { boat: true })).toBe(1);
		expect(travel(at, 1, 0, 'up')).toBe(0);
	});

	it('slides down a steep side to its foot, and never up it or onto it from the side', () => {
		const at = drawn(['...', '.v.', '.v.', '.v.', '...']);
		expect(travel(at, 1, 0, 'down')).toBe(4);
		expect(travel(at, 1, 4, 'up')).toBe(0);
		for (const y of [1, 2, 3]) {
			expect(travel(at, 0, y, 'right')).toBe(0);
			expect(travel(at, 2, y, 'left')).toBe(0);
		}
		// Nothing to stand on at the foot, even in the boat: no slide.
		expect(travel(drawn(['.', 'v', '#']), 0, 0, 'down')).toBe(0);
		expect(travel(drawn(['.', 'v', 'w']), 0, 0, 'down', { boat: true })).toBe(0);
	});

	it('is thrown from a geyser to the ground behind the next in line, and back', () => {
		const at = drawn(['.o%%%o.']);
		expect(travel(at, 0, 0, 'right')).toBe(6);
		expect(travel(at, 6, 0, 'left')).toBe(6);
		const row = (between: number) => drawn([`.o${'%'.repeat(between)}o.`]);
		expect(travel(row(VENT_REACH - 1), 0, 0, 'right')).toBe(VENT_REACH + 2);
		expect(travel(row(VENT_REACH), 0, 0, 'right')).toBe(0);
		// A tile of ground beside each is theirs; more, or no lava, and the other geyser is another pair's.
		expect(travel(drawn(['.o.%%.o.']), 0, 0, 'right')).toBe(7);
		for (const other of ['.o..%%.o.', '.o.%%..o.', '.o...o.', '.oo.', '.o%.%o.']) {
			expect(travel(drawn([other]), 0, 0, 'right'), other).toBe(0);
		}
		// One geyser alone, or none to stand on behind the next: it can't be stepped onto.
		expect(travel(drawn(['.o...']), 0, 0, 'right')).toBe(0);
		expect(travel(drawn(['.o%o#']), 0, 0, 'right')).toBe(0);
	});

	it('over the ice goes on until something stops it, at most MAX_SLIDE tiles', () => {
		expect(travel(drawn(['.iii.']), 0, 0, 'right')).toBe(4);
		expect(travel(drawn(['.iii#']), 0, 0, 'right')).toBe(3);
		expect(travel(() => 'ice', 0, 0, 'right')).toBe(MAX_SLIDE);
	});

	it('ends on ground a kid can stand on, and but for a slide down is undone by the move back', () => {
		const bad: string[] = [];
		let thrown = 0;
		for (let n = 0; n < 400; n++) {
			const rng = new Rng(n);
			const size = 14;
			const rows = Array.from({ length: size }, () =>
				Array.from({ length: size }, () => rng.pick([...'.....~#%voo'])).join('')
			);
			const at = drawn(rows);
			for (let y = 0; y < size; y++) {
				for (let x = 0; x < size; x++) {
					if (!isWalkable(at(x, y))) continue;
					for (const dir of WAYS) {
						const tiles = travel(at, x, y, dir);
						if (tiles === 0) continue;
						const [ex, ey] = [x + DELTA[dir].x * tiles, y + DELTA[dir].y * tiles];
						if (!isWalkable(at(ex, ey))) bad.push(`${n}: ${x},${y} ${dir} ends on ${at(ex, ey)}`);
						if (at(x + DELTA[dir].x, y + DELTA[dir].y) === 'slip') continue;
						if (tiles > 1) thrown++;
						if (travel(at, ex, ey, BACK[dir]) !== tiles) bad.push(`${n}: ${x},${y} ${dir}`);
					}
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
		expect(thrown).toBeGreaterThan(500);
	});
});
