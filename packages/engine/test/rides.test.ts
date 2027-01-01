import { describe, expect, it } from 'vitest';
import { landSeed } from '../src/lands/ids.js';
import { Rng, hashInts } from '../src/rng.js';
import { BOARD_MOST, boardOn, wentDownSlip } from '../src/world/board.js';
import {
	HIGH_CREST,
	JUMP_LEVEL,
	ROUGH_CARRY,
	buggyCoast,
	buggyMove,
	type BuggyMoved
} from '../src/world/buggy.js';
import { WorldEdits } from '../src/world/edits.js';
import { generateChunk } from '../src/world/generate.js';
import { LEVEL_RUNS, TOP, skiLevel, type Ski } from '../src/world/skis.js';
import { moveFrom } from '../src/world/slide.js';
import { spawnPoint } from '../src/world/spawn.js';
import { DELTA } from '../src/world/travel.js';
import {
	CHUNK_SIZE,
	isWalkable,
	step,
	type Direction,
	type GridPos,
	type Tile
} from '../src/world/types.js';

/**
 * The Desert's rides: the sandboard's run past the foot of a dune and the
 * dune buggy, over the worlds themselves. That no ride strands a kid rests on
 * three things held here: a ride ends on ground a kid stands on, every tile
 * after the foot is a step from the last, and the slide or the throw in it is
 * the one a kid on foot takes (`desert.test.ts` walks back from those).
 */
const NONE = WorldEdits.none;
const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const WORLDS = [1, 2, 3, 7, 42, 777].map((n) => landSeed('desert', n));
const key = (p: GridPos) => `${p.x},${p.y}`;

/** The worlds' tiles, each chunk made once for all the tests here: they read the same ground many times. */
const chunks = new Map<string, readonly Tile[]>();
function at(seed: number, { x, y }: GridPos): Tile {
	const cx = Math.floor(x / CHUNK_SIZE);
	const cy = Math.floor(y / CHUNK_SIZE);
	const id = `${seed},${cx},${cy}`;
	let tiles = chunks.get(id);
	if (!tiles) chunks.set(id, (tiles = generateChunk(seed, cx, cy).tiles));
	return tiles[(y - cy * CHUNK_SIZE) * CHUNK_SIZE + (x - cx * CHUNK_SIZE)]!;
}
const end = (m: { path: GridPos[] }) => m.path[m.path.length - 1]!;
const ride = (dir: Direction, level: number): Ski => ({ dir, run: LEVEL_RUNS[level]!, deep: 0 });

/** The crests within `r` of the spawn: a tile to stand on with a steep side below. */
function crests(seed: number, r = 60): GridPos[] {
	const out: GridPos[] = [];
	for (let y = -r; y <= r; y++) {
		for (let x = -r; x <= r; x++) {
			if (at(seed, { x, y: y + 1 }).kind !== 'slip') continue;
			if (isWalkable(at(seed, { x, y }).kind)) out.push({ x, y });
		}
	}
	return out;
}

/** What is wrong with a ride from `from`, or null. */
function wrong(seed: number, from: GridPos, dir: Direction, path: GridPos[]): string | null {
	const d = DELTA[dir];
	let last = from;
	let onFoot = true;
	for (const p of path) {
		if (p.x !== last.x + d.x || p.y !== last.y + d.y) return `skips from ${key(last)} to ${key(p)}`;
		const tile = at(seed, p);
		const before = at(seed, last);
		if (isWalkable(tile.kind) && isWalkable(before.kind)) {
			if (Math.abs(tile.height - before.height) > 1) return `a cliff at ${key(p)}`;
		} else if (isWalkable(before.kind)) {
			// Off the ground: only the way a kid on foot goes, and down where they come down.
			const foot = moveFrom(seed, NONE, last, dir);
			if (!foot || foot.path.length < 2) return `no way for a walker at ${key(last)}`;
			if (!path.some((q) => key(q) === key(end(foot))))
				return `misses the foot at ${key(end(foot))}`;
			onFoot = false;
		}
		last = p;
	}
	if (!isWalkable(at(seed, last).kind)) return `ends on ${at(seed, last).kind}`;
	return onFoot || path.length > 1 ? null : 'a leap of one tile';
}

describe('the sandboard', () => {
	it('runs on past the foot, a tile a level dropped at most, over ground a kid walks', () => {
		const bad: string[] = [];
		const ran = new Map<number, number>();
		for (const seed of WORLDS) {
			for (const from of crests(seed)) {
				const slid = moveFrom(seed, NONE, from, 'down')!;
				expect(wentDownSlip(seed, NONE, slid)).toBe(true);
				const moved = boardOn(seed, NONE, from, 'down', slid);
				const on = moved.path.length - slid.path.length;
				const drop = at(seed, from).height - slid.tile.height;
				const why = wrong(seed, from, 'down', moved.path);
				if (why) bad.push(`${key(from)}: ${why}`);
				if (on > Math.min(BOARD_MOST, drop)) bad.push(`${key(from)}: ran ${on} from ${drop}`);
				// Stopped short: something is in front, or the way up took the rest of it.
				const last = at(seed, end(moved));
				const ahead = at(seed, step(end(moved), 'down'));
				const climbed = moved.path.slice(slid.path.length - 1).reduce((sum, p, i, all) => {
					const up = i > 0 ? at(seed, p).height - at(seed, all[i - 1]!).height : 0;
					return sum + Math.max(0, up);
				}, 0);
				const left = Math.min(BOARD_MOST, drop) - on - climbed;
				const open =
					['bare', 'scrub'].includes(ahead.kind) && ['bare', 'scrub'].includes(last.kind);
				if (open && left >= 1 + Math.max(0, ahead.height - last.height)) {
					bad.push(`${key(from)}: stops with ${left} left`);
				}
				for (const p of moved.path.slice(slid.path.length)) {
					if (!['bare', 'scrub'].includes(at(seed, p).kind))
						bad.push(`${key(p)}: over ${at(seed, p).kind}`);
				}
				ran.set(on, (ran.get(on) ?? 0) + 1);
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
		// Short runs and long ones both, and most slides run on.
		expect(Math.max(...ran.keys())).toBeGreaterThanOrEqual(6);
		const all = [...ran.values()].reduce((a, b) => a + b, 0);
		expect((ran.get(0) ?? 0) / all).toBeLessThan(0.25);
	});
});

describe('the dune buggy', () => {
	it('builds its speed as the skis do, a tap one tile, and rolls out a tile a level', () => {
		const seed = WORLDS[0]!;
		// A straight, flat run of bare ground.
		let from: GridPos | null = null;
		for (let y = -60; y < 60 && !from; y++) {
			for (let x = -60; x < 40 && !from; x++) {
				const line = Array.from({ length: 16 }, (_, i) => at(seed, { x: x + i, y }));
				if (line.every((t) => t.kind === 'bare' && t.height === line[0]!.height)) from = { x, y };
			}
		}
		let pos = from!;
		let going: Ski | null = null;
		const speeds: number[] = [];
		for (let n = 0; n < 10; n++) {
			const moved: BuggyMoved = buggyMove(seed, NONE, pos, 'right', going)!;
			expect(moved.path).toHaveLength(1);
			speeds.push(...moved.speeds);
			pos = end(moved);
			going = moved.ski;
		}
		expect(speeds).toEqual([0, 0, 1, 1, 2, 2, 2, 3, 3, 3]);
		expect(buggyCoast(seed, NONE, pos, going)).toMatchObject({ speeds: [3, 2, 1], ski: null });
		expect(buggyCoast(seed, NONE, from!, ride('right', 0))).toBeNull();
		// A quarter turn is a level slower, and right round is a standstill.
		const turned = buggyMove(seed, NONE, pos, 'left', going);
		expect(turned?.speeds).toEqual([0]);
	});

	it('goes a level slower uphill, and still gathers speed', () => {
		let climbs = 0;
		for (const seed of WORLDS) {
			for (const crest of crests(seed, 40)) {
				const from = step(crest, 'up');
				if (at(seed, from).height !== at(seed, crest).height - 1 || at(seed, crest).kind !== 'bare')
					continue;
				climbs++;
				const moved = buggyMove(seed, NONE, from, 'down', ride('down', 2))!;
				expect(moved.speeds).toEqual([1]);
				expect(moved.ski!.run).toBe(LEVEL_RUNS[2]! + 1);
			}
		}
		expect(climbs).toBeGreaterThan(50);
	});

	it('jumps further off a crest the faster it goes, and slides down it when slow', () => {
		const seen = new Set<string>();
		const bad: string[] = [];
		for (const seed of WORLDS) {
			for (const from of crests(seed)) {
				const slid = moveFrom(seed, NONE, from, 'down')!;
				const high = at(seed, from).height >= HIGH_CREST ? 1 : 0;
				let before = 0;
				for (let level = 0; level <= TOP; level++) {
					const moved = buggyMove(seed, NONE, from, 'down', ride('down', level))!;
					const why = wrong(seed, from, 'down', moved.path);
					if (why) bad.push(`${key(from)} at ${level}: ${why}`);
					const on = moved.path.length - slid.path.length;
					if (level < JUMP_LEVEL) {
						// As on foot, and at a standstill after.
						if (on !== 0 || moved.jump || moved.ski) bad.push(`${key(from)} at ${level}: no slide`);
						const boarded = buggyMove(seed, NONE, from, 'down', ride('down', level), true)!;
						expect(boarded.path).toEqual(boardOn(seed, NONE, from, 'down', slid).path);
						continue;
					}
					expect(moved.jump).toBe(true);
					if (on > level + high || on < before) bad.push(`${key(from)} at ${level}: ${on} on`);
					before = on;
					const next = at(seed, step(end(moved), 'down'));
					if (on < level + high && isWalkable(next.kind))
						bad.push(`${key(from)}: short of ${next.kind}`);
					// On bare ground it comes down as fast as it left.
					if (moved.tile.kind === 'bare') expect(skiLevel(moved.ski)).toBe(level);
					seen.add(`${level}:${on}`);
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
		// Every length there is, met: 2 and 3 at level 2, 3 and 4 at the top.
		for (const what of ['2:2', '2:3', '3:3', '3:4']) expect(seen).toContain(what);
	});

	it('crosses two tiles of scrub or quicksand at top speed, and the third slows it', () => {
		let rows = 0;
		let skimmed = 0;
		for (const seed of WORLDS) {
			for (let y = -60; y < 60; y++) {
				for (let x = -60; x < 60; x++) {
					const line = [0, 1, 2, 3].map((n) => at(seed, { x: x + n, y }));
					const rough = line.slice(1).every((t) => t.kind === 'scrub' || t.kind === 'quicksand');
					if (line[0]!.kind !== 'bare' || !rough) continue;
					rows++;
					let pos = { x, y };
					let going: Ski | null = ride('right', TOP);
					for (let n = 1; n <= ROUGH_CARRY + 1; n++) {
						const moved: BuggyMoved = buggyMove(seed, NONE, pos, 'right', going)!;
						const over = n <= ROUGH_CARRY;
						expect(skiLevel(moved.ski)).toBe(over ? TOP : 0);
						expect(moved.roll).toBe(!over && moved.tile.kind === 'scrub');
						expect(moved.skimmed === true).toBe(over && moved.tile.kind === 'quicksand');
						if (moved.skimmed) skimmed++;
						pos = end(moved);
						going = moved.ski;
					}
					// Below top speed the very first is as on foot.
					const slow = buggyMove(seed, NONE, { x, y }, 'right', ride('right', 2))!;
					expect(slow.roll).toBe(slow.tile.kind === 'scrub');
					expect(slow.skimmed).toBeUndefined();
					expect(skiLevel(slow.ski)).toBe(0);
				}
			}
		}
		expect(rows).toBeGreaterThan(50);
		expect(skimmed).toBeGreaterThan(10);
	});

	it('let go over quicksand, rolls on over it or ends in it, and never ends there as if still crossing', () => {
		const bad: string[] = [];
		const ended = { rolled: 0, jumped: 0 };
		const roll = (seed: number, from: GridPos, dir: Direction, level: number) => {
			const moved = buggyCoast(seed, NONE, from, ride(dir, level));
			if (!moved) return;
			const say = `${key(from)} ${dir} at ${level}`;
			if (moved.skimmed || moved.ski) bad.push(`${say}: still crossing`);
			// At top speed one tile a roll-out crosses; any it comes to slower holds it there.
			const held = moved.path.findIndex(
				(p, k) => k > 0 && k < moved.path.length - 1 && at(seed, p).kind === 'quicksand'
			);
			if (!moved.jump && held >= 0) bad.push(`${say}: through the quicksand at ${held}`);
			if (moved.tile.kind === 'quicksand') ended[moved.jump ? 'jumped' : 'rolled']++;
		};
		for (const seed of WORLDS) {
			for (let y = -60; y <= 60; y++) {
				for (let x = -60; x <= 60; x++) {
					if (at(seed, { x, y }).kind !== 'quicksand') continue;
					for (const dir of WAYS) {
						for (let n = 1; n <= TOP; n++) {
							const from = { x: x - DELTA[dir].x * n, y: y - DELTA[dir].y * n };
							if (!isWalkable(at(seed, from).kind)) continue;
							for (let level = 1; level <= TOP; level++) roll(seed, from, dir, level);
						}
					}
				}
			}
			for (const from of crests(seed, 110)) roll(seed, from, 'down', TOP);
		}
		expect(bad.slice(0, 10)).toEqual([]);
		expect(ended.rolled).toBeGreaterThan(20);
		expect(ended.jumped).toBeGreaterThan(0);
	});

	it('over thousands of random moves ends where a walker could be, and never leaves the ground else', () => {
		const bad: string[] = [];
		const did = { jump: 0, slide: 0, thrown: 0, coast: 0, blocked: 0 };
		for (const seed of WORLDS) {
			const starts = crests(seed, 50);
			for (let run = 0; run < 12; run++) {
				const rng = new Rng(hashInts(seed, run, 0xb09));
				// Some from the spawn, and some above a dune, where a ride finds its crest.
				let pos = run < 2 ? spawnPoint(seed) : step(rng.pick(starts), 'up');
				if (!isWalkable(at(seed, pos).kind)) continue;
				let going: Ski | null = null;
				let dir: Direction = 'down';
				const board = rng.chance(0.5);
				for (let n = 0; n < 110; n++) {
					// Down the screen more often than not: that is where the steep sides are.
					if (rng.chance(0.12)) dir = rng.chance(0.5) ? 'down' : rng.pick(WAYS);
					const coasting: boolean = rng.chance(0.08);
					const way: Direction = coasting ? (going?.dir ?? dir) : dir;
					const moved: BuggyMoved | null = coasting
						? buggyCoast(seed, NONE, pos, going, board)
						: buggyMove(seed, NONE, pos, dir, going, board);
					if (!moved) {
						going = coasting ? null : going;
						if (!coasting) {
							did.blocked++;
							going = null;
							dir = rng.pick(WAYS);
						}
						continue;
					}
					const why = wrong(seed, pos, way, moved.path);
					if (why) bad.push(`${key(pos)} ${way}: ${why}`);
					if (moved.speeds.length !== moved.path.length) bad.push(`${key(pos)}: speeds`);
					if (coasting) did.coast++;
					if (moved.jump) did.jump++;
					else if (moved.path.some((p) => at(seed, p).kind === 'vent')) did.thrown++;
					else if (moved.path.some((p) => at(seed, p).kind === 'slip')) did.slide++;
					pos = end(moved);
					going = moved.ski;
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
		expect(did.jump).toBeGreaterThan(20);
		expect(did.slide).toBeGreaterThan(5);
		expect(did.coast).toBeGreaterThan(50);
	});

	it('is thrown by a geyser as a kid on foot is, and has no speed left', () => {
		let throws = 0;
		for (const seed of WORLDS) {
			for (let y = -90; y < 90; y++) {
				for (let x = -90; x < 90; x++) {
					if (at(seed, { x, y }).kind !== 'vent') continue;
					for (const dir of WAYS) {
						const from = step(
							{ x, y },
							({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[dir]
						);
						const foot = isWalkable(at(seed, from).kind) ? moveFrom(seed, NONE, from, dir) : null;
						if (!foot) continue;
						throws++;
						const moved = buggyMove(seed, NONE, from, dir, ride(dir, TOP), true)!;
						expect(moved.path).toEqual(foot.path);
						expect(moved).toMatchObject({ ski: null });
						expect(moved.jump).toBeUndefined();
					}
				}
			}
		}
		expect(throws).toBeGreaterThan(10);
	});
});
