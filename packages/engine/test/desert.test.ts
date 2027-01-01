import { describe, expect, it, vi } from 'vitest';
import type { Biome } from '../src/animals/types.js';
import { landSeed } from '../src/lands/ids.js';
import { Rng } from '../src/rng.js';
import { arrivalSpot } from '../src/world/arrival.js';
import { chestsInBox } from '../src/world/chests.js';
import { DESERT_ORIGIN, desertTileAt, featuresWithin, miragesInBox } from '../src/world/desert.js';
import { generateChunk, onTentLattice, tileAtWorld, travelKindAt } from '../src/world/generate.js';
import { WorldEdits } from '../src/world/edits.js';
import { landingDistance, takeOff } from '../src/world/flight.js';
import { spawnPoint } from '../src/world/spawn.js';
import { nearestTent } from '../src/world/tents.js';
import { DELTA, MAX_SLIP, VENT_REACH, travel } from '../src/world/travel.js';
import {
	CHUNK_SIZE,
	isWalkable,
	type Direction,
	type GridPos,
	type Tile,
	type TileKind
} from '../src/world/types.js';

/**
 * The Desert's worlds. Each sweep reads a square window of a world round its
 * middle, `HALF` tiles each way, once (`windowOf`), and judges the part at
 * least `EDGE` tiles in: a way round something at the edge may lie outside.
 */
const HALF = 64;
const EDGE = 20;
const SIDE = 2 * HALF + 1;
const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const WORLDS = Array.from({ length: 50 }, (_, i) => i + 1);
/**
 * Five worlds a test, so no test holds its worker long, and every sweep of five together, so a
 * window is read once for all of them.
 */
const FIVES = Array.from({ length: 10 }, (_, i) => WORLDS.slice(i * 5, i * 5 + 5));

interface Window {
	seed: number;
	/** The tile at (x, y); past the window's edge, a rock. */
	tile: (x: number, y: number) => Tile;
	kind: (x: number, y: number) => TileKind;
}
const OUTSIDE: Tile = { kind: 'rock', biome: 'canyon', height: 0 };

const windows = new Map<number, Window>();
function windowOf(world: number): Window {
	const known = windows.get(world);
	if (known) return known;
	const seed = landSeed('desert', world);
	const chunks = new Map<string, Tile[]>();
	const tile = (x: number, y: number): Tile => {
		if (Math.abs(x) > HALF || Math.abs(y) > HALF) return OUTSIDE;
		const cx = Math.floor(x / CHUNK_SIZE);
		const cy = Math.floor(y / CHUNK_SIZE);
		const key = `${cx},${cy}`;
		let tiles = chunks.get(key);
		if (!tiles) chunks.set(key, (tiles = generateChunk(seed, cx, cy).tiles));
		return tiles[(y - cy * CHUNK_SIZE) * CHUNK_SIZE + (x - cx * CHUNK_SIZE)]!;
	};
	// Read whole, into one array: the sweeps read every tile many times.
	const all = Array.from({ length: SIDE * SIDE }, (_, i) =>
		tile((i % SIDE) - HALF, Math.floor(i / SIDE) - HALF)
	);
	const at = (x: number, y: number) =>
		Math.abs(x) > HALF || Math.abs(y) > HALF ? OUTSIDE : all[(y + HALF) * SIDE + x + HALF]!;
	const made = { seed, tile: at, kind: (x: number, y: number) => at(x, y).kind };
	if (windows.size >= 5) windows.clear();
	windows.set(world, made);
	return made;
}

/** Every tile of a window to judge. */
function* inner(): Generator<GridPos> {
	for (let y = EDGE - HALF; y <= HALF - EDGE; y++) {
		for (let x = EDGE - HALF; x <= HALF - EDGE; x++) yield { x, y };
	}
}
const isInner = (p: GridPos) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= HALF - EDGE;
const placeOf = (x: number, y: number) => (y + HALF) * SIDE + x + HALF;

/**
 * The places a kid reaches from `from` over `kind`, a move at a time, and of
 * those the ones they get back from: a flood fill out, and one back over the
 * same moves turned round.
 */
function outAndBack(kind: (x: number, y: number) => TileKind, from: GridPos) {
	const into = new Map<number, number[]>();
	const out = new Set([placeOf(from.x, from.y)]);
	for (const p of out) {
		const x = (p % SIDE) - HALF;
		const y = Math.floor(p / SIDE) - HALF;
		for (const dir of WAYS) {
			const tiles = travel(kind, x, y, dir);
			if (tiles === 0) continue;
			const to = placeOf(x + DELTA[dir].x * tiles, y + DELTA[dir].y * tiles);
			const ways = into.get(to);
			if (ways) ways.push(p);
			else into.set(to, [p]);
			out.add(to);
		}
	}
	const back = new Set([placeOf(from.x, from.y)]);
	for (const p of back) for (const q of into.get(p) ?? []) back.add(q);
	return { out, back };
}

/** The inner places reached and not got back from, as text, and how many were reached. */
function stranded(kind: (x: number, y: number) => TileKind): { lost: string[]; reached: number } {
	const { out, back } = outAndBack(kind, DESERT_ORIGIN);
	const lost: string[] = [];
	for (const p of inner()) {
		const place = placeOf(p.x, p.y);
		if (out.has(place) && !back.has(place)) lost.push(`${p.x},${p.y}`);
	}
	return { lost: lost.slice(0, 10), reached: out.size };
}

describe.each(FIVES.map((five) => ({ five, from: five[0] })))(
	'every world of five from $from on',
	({ five }) => {
		it('show a new kid a pool, scrub, a cactus, something buried and a slide, and no quicksand', () => {
			for (const world of five) {
				const { kind } = windowOf(world);
				const near = new Map<TileKind, number>();
				const steps = new Map([[placeOf(DESERT_ORIGIN.x, DESERT_ORIGIN.y), 0]]);
				for (const [p, n] of steps) {
					// What is seen from here is one step further.
					if (n >= 16) break;
					const x = (p % SIDE) - HALF;
					const y = Math.floor(p / SIDE) - HALF;
					for (const { x: dx, y: dy } of Object.values(DELTA)) {
						const k = kind(x + dx, y + dy);
						if (!near.has(k)) near.set(k, n);
						const to = placeOf(x + dx, y + dy);
						if (isWalkable(k) && !steps.has(to)) steps.set(to, n + 1);
					}
				}
				for (const k of ['water', 'scrub', 'cactus', 'buried', 'slip'] as const) {
					expect(near.get(k), `world ${world}: ${k}`).toBeLessThanOrEqual(10);
				}
				expect(near.get('quicksand'), `world ${world}`).toBeUndefined();
				// Straight down from the spawn is up the dune and down its steep side.
				let y = DESERT_ORIGIN.y;
				while (travel(kind, DESERT_ORIGIN.x, y, 'down') === 1) y++;
				expect(kind(DESERT_ORIGIN.x, y + 1), `world ${world}`).toBe('slip');
			}
		});
		it('a kid who glides down into a closed pocket can fly out of it', () => {
			const items = ['glider'];
			let pockets = 0;
			for (const world of five) {
				const { seed, kind } = windowOf(world);
				const { back } = outAndBack(kind, DESERT_ORIGIN);
				for (const from of inner()) {
					if (!isWalkable(kind(from.x, from.y)) || back.has(placeOf(from.x, from.y))) continue;
					pockets++;
					// Everywhere one flight from the very tile they came down on ends, letting go at any time.
					const out = WAYS.some((facing) => {
						const up = takeOff(seed, WorldEdits.none, { items, pos: from, facing });
						if (!up.ok) return false;
						for (let flown = 0; flown <= up.flight.reach; flown++) {
							const n = landingDistance(seed, WorldEdits.none, { ...up.flight, flown }, { items });
							if (back.has(placeOf(from.x + DELTA[facing].x * n, from.y + DELTA[facing].y * n)))
								return true;
						}
						return false;
					});
					expect(out, `world ${world}: ${from.x},${from.y}`).toBe(true);
				}
			}
			// So the sweep does meet pockets: these five worlds hold most of them.
			if (five[0] === 26) expect(pockets).toBeGreaterThan(5);
		});
		it('have a tent on every spot of the lattice, and begin beside the first', () => {
			const bad: string[] = [];
			for (const world of five) {
				const { seed, tile } = windowOf(world);
				expect(spawnPoint(seed)).toEqual(DESERT_ORIGIN);
				for (const { x, y } of inner()) {
					const spot = onTentLattice(x, y);
					if ((tile(x, y).kind === 'tent') !== spot) bad.push(`${world}: ${x},${y}`);
					if (!spot) continue;
					for (let dy = -2; dy <= 2; dy++) {
						for (let dx = -2; dx <= 2; dx++) {
							const near = tile(x + dx, y + dy);
							if ((dx || dy) && (near.kind !== 'bare' || near.height !== 0))
								bad.push(`${world}: ${x},${y}`);
						}
					}
				}
			}
			expect(bad.slice(0, 20)).toEqual([]);
		});

		it('from every place reached there is a way back to the spawn', () => {
			for (const world of five) {
				const { kind } = windowOf(world);
				const { lost, reached } = stranded(kind);
				expect(lost, `world ${world}`).toEqual([]);
				expect(reached, `world ${world}`).toBeGreaterThan(0.6 * SIDE * SIDE);
			}
		});

		it('nor with what can be cleared gone, all of it or some of it', () => {
			for (const world of five) {
				const { kind } = windowOf(world);
				// Trees and rocks too: no tool of the Desert's takes them today, and one may come.
				const clearable = new Set<TileKind>(['cactus', 'buried', 'tree', 'rock']);
				for (const share of [0.5, 1]) {
					const rng = new Rng(world);
					const gone = Array.from({ length: SIDE * SIDE }, () => rng.chance(share));
					const cleared = (x: number, y: number) => {
						const k = kind(x, y);
						const in_ = Math.max(Math.abs(x), Math.abs(y)) <= HALF;
						return in_ && clearable.has(k) && gone[placeOf(x, y)] ? 'bare' : k;
					};
					expect(stranded(cleared).lost, `world ${world}, ${share}`).toEqual([]);
				}
			}
		});

		it('every tent is a walk from the next one along, over the trail', () => {
			const bad: string[] = [];
			for (const world of five) {
				const { kind } = windowOf(world);
				for (const p of inner()) {
					if (!onTentLattice(p.x, p.y)) continue;
					// A step is undone by the step back, so a way of steps alone is a way both ways.
					const goal = placeOf(p.x + 23, p.y + 2);
					const steps = new Map([[placeOf(p.x, p.y + 2), 0]]);
					for (const [q, n] of steps) {
						if (q === goal || n >= 70) break;
						const x = (q % SIDE) - HALF;
						const y = Math.floor(q / SIDE) - HALF;
						for (const { x: dx, y: dy } of Object.values(DELTA)) {
							const to = placeOf(x + dx, y + dy);
							if (isWalkable(kind(x + dx, y + dy)) && !steps.has(to)) steps.set(to, n + 1);
						}
					}
					if (!steps.has(goal)) bad.push(`${world}: ${p.x},${p.y}`);
				}
			}
			expect(bad).toEqual([]);
		});

		it('never steps more than a level between two tiles a kid can stand on', () => {
			const bad: string[] = [];
			for (const world of five) {
				const { tile } = windowOf(world);
				for (const { x, y } of inner()) {
					const t = tile(x, y);
					if (!Number.isInteger(t.height) || t.height < 0)
						bad.push(`${world}: ${x},${y} ${t.height}`);
					if (!isWalkable(t.kind)) continue;
					for (const next of [tile(x + 1, y), tile(x, y + 1)]) {
						if (isWalkable(next.kind) && Math.abs(next.height - t.height) > 1)
							bad.push(`${world}: ${x},${y}`);
					}
				}
			}
			expect(bad.slice(0, 20)).toEqual([]);
		});

		it('every steep side is a slide from a crest down to its foot, and the way back up is short', () => {
			const bad: string[] = [];
			let slides = 0;
			for (const world of five) {
				const { tile, kind } = windowOf(world);
				for (const { x, y } of inner()) {
					if (kind(x, y) !== 'slip' || kind(x, y - 1) === 'slip') continue;
					const top = { x, y: y - 1 };
					const tiles = travel(kind, x, y - 1, 'down');
					let down = tile(x, y - 1).height >= 2 && tiles >= 2 && tiles <= MAX_SLIP + 1;
					for (let n = 0; n < tiles; n++)
						down &&= tile(x, y + n).height < tile(x, y + n - 1).height;
					if (!down || !isWalkable(kind(top.x, top.y))) bad.push(`${world}: ${x},${y}`);
					if (++slides % 6 !== 0) continue;
					// Walked, with no slide and no throw: steps alone, which are undone by the step back.
					const steps = new Map([[placeOf(x, top.y + tiles), 0]]);
					for (const [q, n] of steps) {
						if (q === placeOf(top.x, top.y) || n >= 40) break;
						const [qx, qy] = [(q % SIDE) - HALF, Math.floor(q / SIDE) - HALF];
						for (const { x: dx, y: dy } of Object.values(DELTA)) {
							const to = placeOf(qx + dx, qy + dy);
							if (isWalkable(kind(qx + dx, qy + dy)) && !steps.has(to)) steps.set(to, n + 1);
						}
					}
					if (!steps.has(placeOf(top.x, top.y)))
						bad.push(`${world}: no way back up to ${x},${y - 1}`);
				}
			}
			expect(bad.slice(0, 20)).toEqual([]);
			expect(slides).toBeGreaterThan(100);
		});

		it('hides no place a kid can stand on behind a dune or a rock', () => {
			// The camera looks down at 50 degrees, turned 35 (`renderer.ts`), and a level is drawn a
			// quarter of a tile high (`groundTop`): a kid's middle, half a tile up, is in plain view.
			const [pitch, yaw] = [(50 * Math.PI) / 180, (35 * Math.PI) / 180];
			const bad: string[] = [];
			for (const world of five) {
				const { tile } = windowOf(world);
				for (const { x, y } of inner()) {
					const t = tile(x, y);
					if (!isWalkable(t.kind)) continue;
					for (let far = 0.05; far < 3; far += 0.05) {
						const over = tile(
							Math.round(x + far * Math.sin(yaw)),
							Math.round(y + far * Math.cos(yaw))
						);
						if (over === t) continue;
						if (0.25 * over.height > 0.25 * t.height + 0.5 + far * Math.tan(pitch)) {
							bad.push(`${world}: ${x},${y}`);
							break;
						}
					}
				}
			}
			expect(bad.slice(0, 20)).toEqual([]);
		});
	}
);

describe("the Desert's worlds", () => {
	it('are a pure function of the seed and the tile, whatever was asked before', () => {
		const [a, b] = [landSeed('desert', 3), landSeed('desert', 4)];
		const bad: string[] = [];
		for (const [cx, cy] of [
			[0, 0],
			[-1, -1],
			[2, -3],
			[-400, 731]
		] as const) {
			const chunk = generateChunk(a, cx, cy);
			generateChunk(b, cx, cy);
			expect(generateChunk(a, cx, cy)).toEqual(chunk);
			chunk.tiles.forEach((tile, i) => {
				const x = cx * CHUNK_SIZE + (i % CHUNK_SIZE);
				const y = cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE);
				if (JSON.stringify(tileAtWorld(a, x, y)) !== JSON.stringify(tile)) bad.push(`${x},${y}`);
				if (travelKindAt(a, x, y) !== tile.kind) bad.push(`${x},${y}`);
			});
		}
		expect(bad).toEqual([]);
		// In another order, from far away back to the middle.
		const tiles = (order: readonly number[]) =>
			order.map((n) => desertTileAt(a, n * 7 - 300, n * 5));
		const ahead = Array.from({ length: 90 }, (_, n) => n);
		const first = tiles(ahead);
		generateChunk(b, 0, 0);
		expect(tiles([...ahead].reverse()).reverse()).toEqual(first);
	});

	it('are the same after another world was asked about as they are to a game just started', async () => {
		const [a, b] = [landSeed('desert', 3), landSeed('desert', 4)];
		generateChunk(a, 0, 0);
		generateChunk(a, 2, 2);
		const after = [generateChunk(b, 0, 0), generateChunk(b, 2, 2)];
		vi.resetModules();
		const fresh = await import('../src/world/desert.js');
		expect(after).toEqual([fresh.generateDesertChunk(b, 0, 0), fresh.generateDesertChunk(b, 2, 2)]);
	});

	it('hold every biome, and scrub for animals to hide in within each', () => {
		const ground: Partial<Record<Biome, number>> = {};
		const scrub: Partial<Record<Biome, number>> = {};
		for (const world of WORLDS.slice(0, 10)) {
			const { tile } = windowOf(world);
			for (const { x, y } of inner()) {
				const t = tile(x, y);
				ground[t.biome] = (ground[t.biome] ?? 0) + 1;
				if (t.kind === 'scrub') scrub[t.biome] = (scrub[t.biome] ?? 0) + 1;
			}
		}
		const all = Object.values(ground).reduce((sum, n) => sum + n, 0);
		const biomes: Biome[] = ['dunes', 'outback', 'canyon', 'oasis', 'salt-pan', 'lava-field'];
		expect(Object.keys(ground).sort()).toEqual([...biomes].sort());
		for (const biome of biomes) {
			expect(ground[biome]! / all, biome).toBeGreaterThan(0.03);
			expect(scrub[biome]! / ground[biome]!, biome).toBeGreaterThan(0.05);
		}
	});
});

describe('nobody is ever stranded', () => {
	it.each([1, 5, 9])(
		'a treasure chest shuts no way, and stands clear of steep sides, geysers and quicksand (four worlds from %i on)',
		(first) => {
			let chests = 0;
			for (const world of WORLDS.slice(first - 1, first + 3)) {
				const { seed, kind } = windowOf(world);
				const found = chestsInBox(seed, { x0: -HALF, y0: -HALF, x1: HALF, y1: HALF });
				const spots = new Set(found.map((c) => placeOf(c.x, c.y)));
				for (const c of found.filter(isInner)) {
					chests++;
					expect(kind(c.x, c.y)).toBe('bare');
					for (let dy = -1; dy <= 1; dy++) {
						for (let dx = -1; dx <= 1; dx++) {
							const k = kind(c.x + dx, c.y + dy);
							expect(isWalkable(k) && k !== 'quicksand', `world ${world}: ${k} by a chest`).toBe(
								true
							);
						}
					}
				}
				const solid = (x: number, y: number) =>
					Math.max(Math.abs(x), Math.abs(y)) <= HALF && spots.has(placeOf(x, y))
						? 'chest'
						: kind(x, y);
				expect(stranded(solid).lost, `world ${world}`).toEqual([]);
			}
			expect(chests).toBeGreaterThan(2);
		}
	);
});

/** What a throw goes over: a geyser, its tile of ground, lava, the other's tile of ground, and the other. */
const PAIR = /^vent \w+( lava)+ (?!lava)\w+ vent$/;

describe('the lie of the land', () => {
	it('never throws from one pair of geysers to another over plain ground', () => {
		for (const [world, x, y] of [
			[120, -97, -84],
			[103, 88, -96]
		] as const) {
			const seed = landSeed('desert', world);
			const kind = (tx: number, ty: number) => travelKindAt(seed, tx, ty);
			// Two geysers of two pairs, in line and near enough.
			expect(kind(x, y + 1)).toBe('vent');
			const line = Array.from({ length: VENT_REACH }, (_, n) => kind(x, y + 2 + n));
			expect(line).toContain('vent');
			expect(line.slice(0, line.indexOf('vent'))).not.toContain('lava');
			expect(travel(kind, x, y, 'down')).toBe(0);
		}
	});

	it('draws every feature whole, over the edges of the sites too', () => {
		let features = 0;
		for (const world of WORLDS.slice(0, 20)) {
			const seed = landSeed('desert', world);
			for (let j = -8; j <= 8; j++) {
				for (let i = -8; i <= 8; i++) {
					const named = (scan?: number) =>
						featuresWithin(seed, i, j, scan)
							.map((f) => `${f.kind} ${f.x},${f.y}`)
							.sort();
					const near = named();
					features += near.length;
					expect(named(4), `world ${world}, site ${i},${j}`).toEqual(near);
				}
			}
		}
		expect(features).toBeGreaterThan(5000);
	});

	it('throws a kid from some geyser in most worlds, over lava, and back', () => {
		let worlds = 0;
		for (const world of [...WORLDS.slice(0, 8), 101, 102]) {
			const { kind } = windowOf(world);
			let throws = 0;
			for (let place = 0; place < SIDE * SIDE; place++) {
				const [x, y] = [(place % SIDE) - HALF, Math.floor(place / SIDE) - HALF];
				if (!isWalkable(kind(x, y))) continue;
				for (const dir of ['right', 'down'] as const) {
					const d = DELTA[dir];
					if (kind(x + d.x, y + d.y) !== 'vent') continue;
					const tiles = travel(kind, x, y, dir);
					if (tiles === 0) continue;
					throws++;
					const line = Array.from({ length: tiles }, (_, n) => kind(x + d.x * n, y + d.y * n));
					expect(line.slice(1).join(' '), `world ${world}: ${x},${y}`).toMatch(PAIR);
					expect(
						travel(kind, x + d.x * tiles, y + d.y * tiles, dir === 'right' ? 'left' : 'up')
					).toBe(tiles);
				}
			}
			if (throws > 0) worlds++;
		}
		expect(worlds).toBeGreaterThanOrEqual(6);
	});

	it('has something buried in the middle of every mirage, on open salt', () => {
		const box = { x0: -HALF, y0: -HALF, x1: HALF, y1: HALF };
		let mirages = 0;
		for (const world of WORLDS.slice(0, 15)) {
			const { seed, tile } = windowOf(world);
			for (const m of miragesInBox(seed, box)) {
				mirages++;
				expect(tile(m.x, m.y)).toMatchObject({ kind: 'buried', biome: 'salt-pan' });
				// The same mirages, however the box is cut.
				expect(miragesInBox(seed, { x0: m.x, y0: m.y, x1: m.x, y1: m.y })).toEqual([m]);
			}
		}
		expect(mirages).toBeGreaterThan(20);
	});
});

describe('the searches in the Desert', () => {
	/** The fewest tiles from `from` to a tile beside a tent, by brute force over `travel`. */
	function tentSteps(kind: (x: number, y: number) => TileKind, from: GridPos): number {
		const best = new Map([[placeOf(from.x, from.y), 0]]);
		let nearest = Infinity;
		for (let changed = [...best.keys()]; changed.length > 0;) {
			const next = new Set<number>();
			for (const p of changed) {
				const n = best.get(p)!;
				const [x, y] = [(p % SIDE) - HALF, Math.floor(p / SIDE) - HALF];
				for (const dir of WAYS) {
					if (kind(x + DELTA[dir].x, y + DELTA[dir].y) === 'tent') nearest = Math.min(nearest, n);
					const tiles = travel(kind, x, y, dir);
					const to = placeOf(x + DELTA[dir].x * tiles, y + DELTA[dir].y * tiles);
					if (tiles === 0 || n + tiles >= Math.min(nearest, best.get(to) ?? Infinity)) continue;
					best.set(to, n + tiles);
					next.add(to);
				}
			}
			changed = [...next];
		}
		return nearest;
	}

	it('the way to a tent goes the way a kid moves, by dunes and geysers too', () => {
		let special = 0;
		for (const world of WORLDS.slice(0, 5)) {
			const { seed, kind } = windowOf(world);
			const rng = new Rng(world);
			const starts = [...inner()].filter(({ x, y }) => {
				if (!isWalkable(kind(x, y))) return false;
				const by = WAYS.some((dir) =>
					['slip', 'vent'].includes(kind(x + DELTA[dir].x, y + DELTA[dir].y))
				);
				return rng.chance(by ? 0.06 : 0.002);
			});
			for (const from of starts) {
				special++;
				const spot = nearestTent(seed, from);
				expect(spot?.steps, `world ${world}: ${from.x},${from.y}`).toBe(tentSteps(kind, from));
			}
		}
		expect(special).toBeGreaterThan(90);
	});

	it('going to a friend beside a closed pocket never puts a kid in it', () => {
		// One tile of ground with rock on every side.
		const seed = landSeed('desert', 101);
		const pocket = { x: -21, y: -40 };
		const at = (p: GridPos) => travelKindAt(seed, p.x, p.y);
		expect(isWalkable(at(pocket))).toBe(true);
		for (const dir of WAYS) {
			const friend = { x: pocket.x + DELTA[dir].x, y: pocket.y + DELTA[dir].y };
			expect(travel((x, y) => at({ x, y }), pocket.x, pocket.y, dir)).toBe(0);
			expect(arrivalSpot(seed, friend)?.pos).not.toEqual(pocket);
		}
	});

	it('going to a friend puts a kid on ground they can walk away from', () => {
		for (const world of WORLDS.slice(0, 5)) {
			const { seed, kind } = windowOf(world);
			const { back } = outAndBack(kind, DESERT_ORIGIN);
			const rng = new Rng(world);
			for (let n = 0; n < 40; n++) {
				const friend = { x: rng.int(-50, 50), y: rng.int(-50, 50) };
				if (!isWalkable(kind(friend.x, friend.y))) continue;
				const spot = arrivalSpot(seed, friend);
				if (!spot) continue;
				expect(back.has(placeOf(spot.pos.x, spot.pos.y)), `world ${world}`).toBe(true);
			}
		}
	});
});
