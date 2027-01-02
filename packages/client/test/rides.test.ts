import {
	LEVEL_RUNS,
	getAnimal,
	isWalkable,
	landSeed,
	newGame,
	parseServerMessage,
	tileAtWorld,
	type Direction,
	type GameEvent,
	type GridPos,
	type PeerMessage,
	type SavedGame
} from '@mathgame/engine';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalAuthority } from '../src/authority/local';
import { forgetShapes } from '../src/render/merge';
import { OtherPlayers } from '../src/render/others';
import { Poofs } from '../src/render/poof';
import { legHeight, legSeconds, legsOf, rampTop } from '../src/render/rides';
import { groundTop } from '../src/render/tiles';
import { testStarter } from './minted';

/**
 * The Desert's rides on the client: the sandboard and the buggy through the
 * authority, and how a slide, a jump and a geyser's throw are drawn for the
 * kid and for a friend (`render/rides.ts`, `others.ts`). Where a ride ends is
 * the engine's own test (`engine/test/rides.test.ts`).
 */
const SEED = landSeed('desert', 1);
const at = (p: GridPos) => tileAtWorld(SEED, p.x, p.y);
const top = (p: GridPos) => groundTop(at(p));
const down = (p: GridPos, n: number): GridPos => ({ x: p.x, y: p.y + n });

/** A crest with `n` tiles of bare ground to drive up to it by, and open ground past its foot. */
function crest(n: number): { crest: GridPos; foot: GridPos } {
	for (let y = -60; y < 60; y++) {
		for (let x = -60; x < 60; x++) {
			const pos = { x, y };
			if (at(down(pos, 1)).kind !== 'slip' || at(pos).height < 4) continue;
			let foot = 1;
			while (at(down(pos, foot)).kind === 'slip') foot++;
			const up = Array.from({ length: n + 1 }, (_, k) => at(down(pos, -k)).kind);
			const on = Array.from({ length: 6 }, (_, k) => at(down(pos, foot + k)).kind);
			if (up.every((k) => k === 'bare') && on.every((k) => k === 'bare')) {
				return { crest: pos, foot: down(pos, foot) };
			}
		}
	}
	throw new Error('no crest');
}

/** A pair of geysers, one over the lava from the other: the tile before the first, and the one behind the second. */
function geysers(): { from: GridPos; to: GridPos; dir: Direction; tiles: number } {
	for (let y = -120; y < 120; y++) {
		for (let x = -120; x < 120; x++) {
			if (at({ x, y }).kind !== 'vent' || !isWalkable(at({ x, y: y - 1 }).kind)) continue;
			for (let k = 2; k <= 12; k++) {
				if (at({ x, y: y + k }).kind !== 'vent') continue;
				return { from: { x, y: y - 1 }, to: { x, y: y + k + 1 }, dir: 'down', tiles: k + 2 };
			}
		}
	}
	throw new Error('no geysers');
}

function play(items: string[], pos: GridPos) {
	const game: SavedGame = {
		...newGame(1, { ...testStarter(), id: 'n1' }),
		land: 'desert',
		pos,
		facing: 'down',
		items,
		party: [{ id: 'f', speciesId: 'fennec-fox', hp: getAnimal('fennec-fox').maxHp }],
		lands: [
			{
				land: 'nordland',
				party: [{ ...testStarter(), id: 'n1' }],
				tokens: 0,
				items: [],
				worlds: []
			}
		],
		unlocked: ['nordland', 'arctic', 'desert']
	};
	const authority = new LocalAuthority();
	const events: GameEvent[] = [];
	authority.subscribe((e) => events.push(e));
	authority.start({ game });
	const moved = () => events.filter((e) => e.type === 'player-moved');
	const go = (dir: Direction, n = 1) => {
		for (let k = 0; k < n; k++) authority.dispatch({ type: 'move', dir });
	};
	return { authority, events, moved, go };
}

describe('the Desert’s rides through the authority', () => {
	it('gives Sandfish for the first slide, on foot or on the board, and Flea for a geyser’s throw: a jump in the buggy is no slide', () => {
		const { crest: top } = crest(LEVEL_RUNS[3]!);
		const start = down(top, -LEVEL_RUNS[3]!);
		const given = (p: ReturnType<typeof play>) =>
			p.events.flatMap((e) => (e.type === 'badges-changed' ? e.fresh : []));
		for (const items of [[], ['sandboard']]) {
			const s = play(items, start);
			s.go('down', LEVEL_RUNS[3]!);
			expect(given(s)).not.toContain('firsts.sandfish');
			s.go('down');
			expect(given(s)).toContain('firsts.sandfish');
			expect(given(s)).not.toContain('firsts.flea');
		}
		const jumped = play(['buggy'], start);
		jumped.go('down', LEVEL_RUNS[3]! + 1);
		expect(jumped.moved().at(-1)).toMatchObject({ jump: true });
		expect(given(jumped)).not.toContain('firsts.sandfish');
		const { from, dir } = geysers();
		const thrown = play([], from);
		thrown.go(dir);
		expect(given(thrown)).toContain('firsts.flea');
	});

	it('slides to the foot on foot, and with the sandboard on past it, saying so', () => {
		const { crest: from, foot } = crest(7);
		const walked = play([], from);
		walked.go('down');
		expect(walked.moved()).toEqual([
			{
				type: 'player-moved',
				playerId: expect.any(String),
				pos: foot,
				dir: 'down',
				tiles: foot.y - from.y
			}
		]);
		const boarded = play(['sandboard'], from);
		boarded.go('down');
		const [ride] = boarded.moved();
		expect(ride).toMatchObject({ board: true });
		expect(boarded.authority.snapshot().pos.y).toBeGreaterThan(foot.y + 2);
	});

	it('jumps off the crest in the buggy, lands at speed and coasts on letting go', () => {
		const { crest: from, foot } = crest(LEVEL_RUNS[3]!);
		const s = play(['buggy'], down(from, -LEVEL_RUNS[3]!));
		s.go('down', LEVEL_RUNS[3]!);
		expect(s.authority.snapshot().pos).toEqual(from);
		s.go('down');
		const leap = s.moved().slice(-1)[0]!;
		expect(leap).toMatchObject({ jump: true, dir: 'down' });
		expect(s.authority.snapshot().pos.y).toBeGreaterThanOrEqual(foot.y + 3);
		const landed = s.authority.snapshot().pos.y;
		s.authority.dispatch({ type: 'coast' });
		expect(s.moved().slice(-1)[0]).toMatchObject({ coast: true });
		expect(s.authority.snapshot().pos.y).toBeGreaterThan(landed);
	});

	it('is thrown over the lava by a geyser, and back by the one it lands behind', () => {
		const { from, to, tiles } = geysers();
		const s = play(['buggy'], from);
		s.go('down');
		expect(s.moved()[0]).toMatchObject({ pos: to, tiles });
		s.go('up');
		expect(s.moved()[1]).toMatchObject({ pos: from, tiles });
	});

	it('sinks in quicksand when it comes slowly, and not when it speeds over it', () => {
		let pos: GridPos | null = null;
		for (let y = -90; y < 90 && !pos; y++) {
			for (let x = -90; x < 90 && !pos; x++) {
				const before = Array.from({ length: 8 }, (_, k) => at({ x: x - 1 - k, y }));
				if (at({ x, y }).kind !== 'quicksand' || !isWalkable(at({ x: x + 1, y }).kind)) continue;
				if (before.every((t) => t.kind === 'bare' && t.height === before[0]!.height))
					pos = { x, y };
			}
		}
		const slow = play(['buggy'], { x: pos!.x - 1, y: pos!.y });
		slow.go('right');
		expect(slow.events.some((e) => e.type === 'sank')).toBe(true);
		slow.go('right');
		expect(slow.moved()).toHaveLength(1);
		const fast = play(['buggy'], { x: pos!.x - 8, y: pos!.y });
		fast.go('right', 8);
		expect(fast.authority.snapshot().pos).toEqual(pos);
		expect(fast.events.some((e) => e.type === 'sank')).toBe(false);
		fast.go('right');
		expect(fast.authority.snapshot().pos.x).toBe(pos!.x + 1);
	});

	it('sinks in quicksand as soon as it stops there, whatever stopped it at top speed', () => {
		// Left from (-12, 23): bare ground, two tiles of quicksand, and a tree.
		const start = { x: -12, y: 23 };
		const sand = [-20, -21].map((x) => ({ x, y: 23 }));
		expect([...sand, { x: -22, y: 23 }].map((p) => at(p).kind)).toEqual([
			'quicksand',
			'quicksand',
			'tree'
		]);
		const stop = (moves: number, intent: Parameters<LocalAuthority['dispatch']>[0]) => {
			const s = play(['buggy'], start);
			s.go('left', moves);
			expect(s.authority.snapshot().pos).toEqual(sand[moves - 8]);
			expect(s.events.some((e) => e.type === 'sank')).toBe(false);
			s.authority.dispatch(intent);
			expect(s.authority.snapshot().pos).toEqual(sand[1]);
			return s.events.filter((e) => e.type === 'sank').length;
		};
		// Let go a tile before the end, or at it; and driven into the tree.
		expect(stop(8, { type: 'coast' })).toBe(1);
		expect(stop(9, { type: 'coast' })).toBe(1);
		expect(stop(9, { type: 'move', dir: 'left' })).toBe(1);
		// Anything else a kid does stands them still.
		expect(stop(9, { type: 'interact' })).toBe(1);
		expect(stop(9, { type: 'take-off' })).toBe(1);
	});
});

describe('how a ride is drawn', () => {
	const walk = (from: GridPos, n: number) => Array.from({ length: n }, (_, k) => down(from, k + 1));

	it('starts and ends on the ground, in one piece, a throw and a jump high over it', () => {
		const { crest: from, foot } = crest(7);
		const slope = foot.y - from.y;
		const { from: before, tiles } = geysers();
		const rides = [
			{
				from,
				legs: legsOf(SEED, from, walk(from, slope + 3), { board: true }),
				ways: 'slide board'
			},
			{ from, legs: legsOf(SEED, from, walk(from, slope + 3), { jump: true }), ways: 'jump' },
			{ from: before, legs: legsOf(SEED, before, walk(before, tiles)), ways: 'throw' }
		];
		for (const { from, legs, ways } of rides) {
			expect([...new Set(legs.flatMap((l) => l?.way ?? []))].join(' ')).toBe(ways);
			let height: number | null = null;
			let most = 0;
			legs.forEach((leg, k) => {
				// A geyser's throw begins with a step onto it.
				if (!leg) return expect(k).toBe(0);
				height ??= top(leg.from);
				expect(legHeight(SEED, leg, 0, false)).toBeCloseTo(height, 5);
				for (const p of [0.25, 0.5, 0.75]) {
					const flat =
						top(leg.from) + (top(leg.to) - top(leg.from)) * ((leg.index + p) / leg.tiles);
					most = Math.max(most, legHeight(SEED, leg, p, false) - flat);
				}
				height = legHeight(SEED, leg, 1, false);
				// Down the ramp itself, never through it or over it.
				const on = down(leg.from, leg.index + 1);
				if (leg.way === 'slide' && at(on).kind === 'slip')
					expect(height).toBeCloseTo(rampTop(SEED, on), 5);
				if (leg.way !== 'jump') expect(legSeconds(leg)).toBeGreaterThan(0.05);
			});
			expect(height).toBeCloseTo(top(down(from, legs.length)), 5);
			if (ways === 'throw') expect(most).toBeGreaterThan(2);
			if (ways === 'jump') expect(most).toBeGreaterThan(0.6);
			// Reduced motion: a low hop over the same tiles.
			const calm = legs.find((l) => l && l.index === Math.floor(l.tiles / 2))!;
			if (ways !== 'slide board') {
				const flat =
					top(calm.from) + ((top(calm.to) - top(calm.from)) * (calm.index + 0.5)) / calm.tiles;
				expect(legHeight(SEED, calm, 0.5, true) - flat).toBeLessThan(0.31);
			}
		}
	});
});

describe('a friend’s rides', () => {
	beforeEach(() => forgetShapes());

	function watch(centre: GridPos) {
		const scene = new THREE.Scene();
		const host = {
			addFigure: (f: THREE.Group) => scene.add(f),
			removeFigure: (f: THREE.Group) => scene.remove(f)
		};
		const poofs = new Poofs(scene);
		const burst: GridPos[] = [];
		const others = new OtherPlayers(scene, host, poofs, (p) => burst.push(p));
		others.setWorld(SEED);
		others.setCentre(centre);
		let now = 0;
		const frames = (seconds: number, each?: () => void) => {
			for (let t = 0; t < seconds; t += 1 / 60) {
				now += 1 / 60;
				others.update(now, 1 / 60);
				poofs.update(now);
				each?.();
			}
		};
		const seen = (p: GridPos, patch: Partial<PeerMessage> = {}) =>
			others.seen({
				t: 'peer',
				pid: 'p1',
				name: 'Ada',
				x: p.x,
				y: p.y,
				facing: 'down',
				lead: 'fennec-fox',
				boat: false,
				busy: 'explore',
				...patch
			});
		const figure = () => scene.getObjectByName('other:p1') as THREE.Group;
		return { scene, others, poofs, frames, seen, figure, burst };
	}

	it('slide, board and jump as they did, a tile at a time and with no poof', () => {
		const { crest: from, foot } = crest(7);
		const both = { board: true, buggy: true } as const;
		for (const [patch, to, jump] of [
			[{}, foot, false],
			[{ board: true }, down(foot, 4), false],
			[{ buggy: true }, down(foot, 3), true],
			// Too slow to jump: a slide like any other, in the buggy, on with the board too.
			[{ buggy: true }, foot, false],
			[both, down(foot, 4), false]
		] as const) {
			const w = watch(from);
			w.seen(from, patch);
			w.frames(2);
			w.seen(to, jump ? { ...patch, jump } : patch);
			const path: number[] = [];
			let high = -9;
			let boarded = false;
			w.frames(2.5, () => {
				path.push(w.figure().position.z);
				const u = (w.figure().position.z - from.y) / (to.y - from.y);
				high = Math.max(high, w.figure().position.y - (top(from) + (top(to) - top(from)) * u));
				boarded ||= w.figure().getObjectByName('sandboard')?.visible === true;
				expect(w.poofs.playing).toBe(0);
			});
			for (let k = 1; k < path.length; k++) {
				expect(path[k]! - path[k - 1]!).toBeGreaterThanOrEqual(-1e-6);
				expect(path[k]! - path[k - 1]!).toBeLessThan(0.3);
			}
			expect(path[path.length - 1]).toBeCloseTo(to.y, 5);
			expect(boarded).toBe('board' in patch && !('buggy' in patch));
			expect(w.figure().getObjectByName('buggy')?.visible ?? false).toBe('buggy' in patch);
			if (jump) expect(high).toBeGreaterThan(0.6);
			else expect(high).toBeLessThan(0.6);
		}
	});

	it('are thrown over the lava, water and all, their lead there again when they land', () => {
		const { from, to } = geysers();
		const w = watch(from);
		w.seen(from);
		w.frames(2);
		w.seen(to);
		let high = 0;
		w.frames(3, () => (high = Math.max(high, w.figure().position.y - top(from))));
		expect(high).toBeGreaterThan(2);
		expect(w.burst).toEqual([down(from, 1)]);
		expect(w.poofs.playing).toBe(0);
		expect(w.figure().position.z).toBeCloseTo(to.y, 5);
	});

	it('poof when they went no way a kid goes: up a steep side, or over lava with no geyser', () => {
		const { crest: from, foot } = crest(7);
		const w = watch(from);
		w.seen(foot);
		w.frames(2);
		w.seen(from);
		w.frames(0.1);
		expect(w.poofs.playing).toBeGreaterThan(0);
	});

	it('leave no board or buggy behind, and free none that another friend drives', () => {
		const { crest: from, foot } = crest(7);
		const w = watch(from);
		w.seen(from, { buggy: true, board: true });
		w.frames(1);
		const wheel = w.figure().getObjectByName('buggy')!.children[0] as THREE.Mesh;
		let freed = 0;
		wheel.geometry.addEventListener('dispose', () => freed++);
		(wheel.material as THREE.Material).addEventListener('dispose', () => freed++);
		w.seen(foot, { buggy: true, board: true });
		w.frames(0.5);
		w.others.gone('p1');
		w.frames(3);
		expect(w.scene.getObjectByName('buggy')).toBeUndefined();
		expect(freed).toBe(0);
	});

	it('say the board and the buggy over the wire only when owned, and only as true', () => {
		const said = {
			t: 'peer',
			pid: 'peer-001',
			name: 'Ada',
			x: 1,
			y: 2,
			facing: 'down',
			lead: null,
			boat: false,
			busy: 'explore'
		};
		expect(parseServerMessage({ ...said, board: true, buggy: true })).toMatchObject({
			board: true,
			buggy: true
		});
		expect(parseServerMessage(said)).not.toHaveProperty('buggy');
		expect(parseServerMessage({ ...said, buggy: 1 })).toBeNull();
		expect(parseServerMessage({ ...said, board: 'yes' })).toBeNull();
	});
});
