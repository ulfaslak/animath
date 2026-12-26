import {
	WorldEdits,
	canEverClear,
	chunkOf,
	chunksOf,
	landSeed,
	newGame,
	parseClientMessage,
	spawnPoint,
	step,
	type ClientMessage,
	type Direction,
	type GameEvent,
	type GridPos,
	type SavedGame
} from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import { LocalAuthority } from '../src/authority/local';
import { ANSWER_MS, STALE_MS, TELL_GAP_MS, TerrainSync } from '../src/presence/terrain';
import { testStarter } from './minted';

// The shared landscape on the page: what the authority does with what others
// cleared, and what the page tells the server and asks it for.

const WORLD = 7;
const PLACE = { land: 'nordland' as const, world: WORLD };
const seed = landSeed('nordland', WORLD);
const spawn = spawnPoint(seed);
const one = (...tiles: GridPos[]) => [
	...tiles.reduce((e, p) => e.with(p), WorldEdits.none).encode()
];

/** A tree with ground beside it: where to stand, and the way to face it. */
function besideTree(): { stand: GridPos; facing: Direction; tree: GridPos } {
	for (let r = 1; r < 200; r++) {
		for (let i = -r; i <= r; i++) {
			const tree = { x: spawn.x + i, y: spawn.y + r };
			if (!canEverClear(seed, tree)) continue;
			for (const facing of ['up', 'down', 'left', 'right'] as const) {
				const back = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;
				const stand = step(tree, back[facing]);
				const s = from({ pos: stand });
				if (s.at().x === stand.x && s.at().y === stand.y && !canEverClear(seed, stand))
					return { stand, facing, tree };
			}
		}
	}
	throw new Error('no tree');
}

function from(over: Partial<SavedGame>) {
	const authority = new LocalAuthority();
	const events: GameEvent[] = [];
	authority.subscribe((e) => events.push(e));
	authority.start({ game: { ...newGame(WORLD, testStarter(), 'Ada'), ...over } });
	return {
		authority,
		events,
		at: () => authority.snapshot().pos,
		share: (cleared: string[], live = true) =>
			authority.dispatch({ type: 'share-clearings', ...PLACE, cleared, live })
	};
}

const spot = besideTree();

describe('what others cleared, in the authority', () => {
	it('a friend’s chop opens the way at once, for a kid with no axe, and is never the kid’s own', () => {
		const s = from({ pos: spot.stand });
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		expect(s.at()).toEqual(spot.stand);
		s.share(one(spot.tree));
		expect(s.events.at(-1)).toMatchObject({
			type: 'others-cleared',
			chunks: [chunkOf(spot.tree)],
			cleared: one(spot.tree),
			live: true
		});
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		const saved = s.authority.snapshot();
		expect(saved.pos).toEqual(spot.tree);
		expect(saved.edits).toEqual([]);
		expect(saved.tally.cleared).toBe(0);
		expect(saved.shared).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
		expect(s.authority.ownClearings).toEqual([]);
		// The same news again changes nothing, and says nothing.
		const before = s.events.length;
		s.share(one(spot.tree));
		expect(s.events.length).toBe(before);
	});

	it('an answer that knows nothing never brings back what the kid cleared', () => {
		const s = from({ pos: spot.stand, facing: spot.facing, items: ['axe'] });
		s.authority.dispatch({ type: 'interact' });
		expect(
			s.events.at(-1)?.type === 'tile-cleared' || s.events.some((e) => e.type === 'tile-cleared')
		).toBe(true);
		s.share([], false);
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		expect(s.at()).toEqual(spot.tree);
		expect(s.authority.snapshot().tally.cleared).toBe(1);
		expect(s.authority.ownClearings).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
	});

	it('another world’s changes are nothing here, and a trip there and back keeps the copy', () => {
		const s = from({ pos: spot.stand });
		s.authority.dispatch({
			type: 'share-clearings',
			land: 'nordland',
			world: 8,
			cleared: one(spot.tree),
			live: true
		});
		expect(s.events.at(-1)?.type).not.toBe('others-cleared');
		s.share(one(spot.tree));
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		s.authority.dispatch({ type: 'travel', world: 8 });
		const away = s.events.filter((e) => e.type === 'travelled').at(-1);
		expect(away).toMatchObject({ type: 'travelled', world: 8, edits: [] });
		s.authority.dispatch({ type: 'travel', world: WORLD });
		expect(s.at()).toEqual(spot.tree);
	});

	it('back from a world that fills the copy’s budget, the kid still stands on ground', () => {
		const full = `:${[...Array(256).keys()].map((i) => i.toString(16).padStart(2, '0')).join('')}`;
		const s = from({ pos: spot.stand });
		// More than what is left of the budget once the other world has all the chunks it holds.
		s.share([...one(spot.tree), `90,90${full}`]);
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		s.authority.dispatch({ type: 'travel', world: 1 });
		s.authority.dispatch({
			type: 'share-clearings',
			land: 'nordland',
			world: 1,
			cleared: chunksOf({ cx: 0, cy: 0, w: 6, h: 6 }).map((c) => `${c.cx},${c.cy}${full}`),
			live: false
		});
		s.authority.dispatch({ type: 'travel', world: WORLD });
		expect(s.at()).toEqual(spot.tree);
		const here = s.authority.snapshot().shared[0]!;
		expect(here).toMatchObject(PLACE);
		expect(WorldEdits.decode(here.edits).has(spot.tree.x, spot.tree.y)).toBe(true);
	});

	it('back in a world whose copy was cut from the save, the kid stands where they stood', () => {
		const full = `:${[...Array(256).keys()].map((i) => i.toString(16).padStart(2, '0')).join('')}`;
		const start = from({ pos: spot.stand });
		start.share([...one(spot.tree), `90,90${full}`]);
		start.authority.dispatch({ type: 'move', dir: spot.facing });
		start.authority.dispatch({ type: 'travel', world: 1 });
		start.authority.dispatch({
			type: 'share-clearings',
			land: 'nordland',
			world: 1,
			cleared: chunksOf({ cx: 0, cy: 0, w: 6, h: 6 }).map((c) => `${c.cx},${c.cy}${full}`),
			live: false
		});
		const saved = start.authority.snapshot();
		expect(saved.shared.at(-1)).toEqual({ ...PLACE, edits: one(spot.tree) });
		// After a reload, and by way of a third world.
		const again = from(saved);
		again.authority.dispatch({ type: 'travel', world: WORLD });
		expect(again.at()).toEqual(spot.tree);
		start.authority.dispatch({ type: 'travel', world: 2 });
		start.authority.dispatch({ type: 'travel', world: WORLD });
		expect(start.at()).toEqual(spot.tree);
	});

	it('the copy in a save follows every change, though it is cut anew only then', () => {
		const s = from({ pos: spot.stand });
		s.share(one(spot.tree));
		const first = s.authority.snapshot().shared;
		expect(first).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
		(first[0]!.edits as string[]).length = 0;
		expect(s.authority.snapshot().shared).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
		s.share(one({ x: 500, y: 500 }));
		expect(s.authority.snapshot().shared[0]!.edits).toHaveLength(2);
	});

	it('a glide taken off with a reach lands within it, whatever is cleared on the way', () => {
		for (const dir of ['up', 'down', 'left', 'right'] as const) {
			const s = from({ pos: spawn, facing: dir, items: ['glider', 'axe'] });
			s.authority.dispatch({ type: 'take-off' });
			const off = s.events.find((e) => e.type === 'took-off');
			if (off?.type !== 'took-off') continue;
			const ahead = Array.from({ length: off.reach }, (_, i) => {
				let p: GridPos = off.from;
				for (let n = 0; n <= i; n++) p = step(p, dir);
				return p;
			});
			s.authority.dispatch({ type: 'glide' });
			s.share(one(...ahead.filter((p) => canEverClear(seed, p))));
			s.authority.dispatch({ type: 'glide' });
			for (let i = 0; i < 40; i++) s.authority.dispatch({ type: 'glide' });
			const landed = s.events.find((e) => e.type === 'landed');
			expect(landed?.type === 'landed' && landed.flown).toBeLessThanOrEqual(off.reach);
			expect(ahead).toContainEqual(landed?.type === 'landed' ? landed.pos : null);
		}
	});
});

function sync(own: string[] = []) {
	let now = 1_000_000;
	let open = true;
	const sent: ClientMessage[] = [];
	const applied: { cleared: readonly string[]; live: boolean }[] = [];
	const terrain = new TerrainSync({
		send: (m) => {
			if (!open) return false;
			// What goes on the wire is a message the server reads.
			expect(parseClientMessage(JSON.parse(JSON.stringify(m)))).toEqual(m);
			expect(JSON.stringify(m).length).toBeLessThan(4096);
			sent.push(m);
			return true;
		},
		apply: (_, { cleared = [] }, live) => applied.push({ cleared, live }),
		now: () => now
	});
	terrain.begin(PLACE, own.length ? [{ ...PLACE, edits: own }] : []);
	const of = <T extends ClientMessage['t']>(t: T) =>
		sent.filter((m): m is Extract<ClientMessage, { t: T }> => m.t === t);
	return {
		terrain,
		of,
		applied,
		tick: (ms = 0, map: { cx: number; cy: number }[] = []) => {
			now += ms;
			terrain.update([{ x: 0, y: 0 }], () => map);
		},
		answer: () => {
			const look = of('look').at(-1)!;
			terrain.receive({ t: 'marks', ...PLACE, area: look.area, marks: {} });
		},
		keep: () => terrain.receive({ t: 'kept', n: of('clear').at(-1)!.n }),
		setOpen: (v: boolean) => (open = v)
	};
}

describe('what the page tells the server', () => {
	it('an old save of thousands of tiles goes in messages one at a time, and all of it arrives', () => {
		let e = WorldEdits.none;
		for (let i = 0; i < 6000; i++) e = e.with({ x: (i * 7) % 900, y: Math.floor(i / 50) });
		const s = sync([...e.encode()]);
		let got = WorldEdits.none;
		for (let i = 0; i < 100; i++) {
			s.tick(TELL_GAP_MS);
			expect(s.of('clear').length).toBeLessThanOrEqual(i + 1);
			if (s.of('clear').length <= i) break;
			got = got.union(WorldEdits.decode(s.of('clear').at(-1)!.cells));
			s.keep();
		}
		expect([...got.encode()]).toEqual([...e.encode()]);
	});

	it('what was not confirmed is told again: after a drop, or a silence', () => {
		const s = sync(one({ x: 5, y: 5 }));
		s.setOpen(false);
		s.tick();
		s.setOpen(true);
		s.tick();
		expect(s.of('clear')).toHaveLength(1);
		s.terrain.connected();
		s.tick(TELL_GAP_MS - 1);
		expect(s.of('clear')).toHaveLength(1);
		s.tick(1);
		expect(s.of('clear')).toHaveLength(2);
		s.tick(ANSWER_MS + 1);
		expect(s.of('clear')).toHaveLength(3);
		s.keep();
		s.tick(60_000);
		expect(s.of('clear')).toHaveLength(3);
	});

	it('a tile past what the wire carries is never sent: it would close the socket as junk', () => {
		const s = sync(one({ x: 5_000_000, y: 5 }));
		s.tick();
		expect(s.of('clear')).toEqual([]);
	});
});

describe('what the page asks for', () => {
	it('the chunks round the kid once, again when they are old, and everything on a new socket', () => {
		const s = sync();
		s.tick();
		expect(s.of('look')).toMatchObject([{ area: { cx: -3, cy: -3, w: 7, h: 7 } }]);
		s.tick(100);
		expect(s.of('look')).toHaveLength(1);
		s.answer();
		s.tick(1000);
		expect(s.of('look')).toHaveLength(1);
		s.terrain.update([{ x: 16, y: 0 }], () => []);
		expect(s.of('look')[1]?.area).toEqual({ cx: 4, cy: -3, w: 1, h: 7 });
		s.answer();
		s.tick(STALE_MS + 1);
		expect(s.of('look')).toHaveLength(3);
		s.terrain.connected();
		s.tick();
		expect(s.of('look')).toHaveLength(4);
	});

	it('an answer in parts is whole only when all of it came', () => {
		const s = sync();
		s.tick();
		s.terrain.receive({
			t: 'marks',
			...PLACE,
			area: { cx: -3, cy: -3, w: 4, h: 7 },
			marks: { cleared: ['0,0:01'] }
		});
		expect(s.terrain.knows({ x: 0, y: 0 })).toBe(true);
		expect(s.terrain.knows({ x: 40, y: 0 })).toBe(false);
		s.tick(10);
		expect(s.of('look')).toHaveLength(1);
		expect(s.applied).toHaveLength(1);
	});

	it('the whole map, a block at a time, until all of it is known', () => {
		const s = sync();
		const map = chunksOf({ cx: -20, cy: -2, w: 45, h: 3 });
		for (let i = 0; i < 20; i++) {
			s.tick(1, map);
			if (s.of('look').length === i + 1) s.answer();
		}
		expect(map.every((c) => s.terrain.knows({ x: c.cx * 16, y: c.cy * 16 }))).toBe(true);
		expect(s.of('look').length).toBeLessThan(12);
	});

	it('nothing from a world left behind is taken', () => {
		const s = sync();
		s.tick();
		s.terrain.moveTo({ land: 'nordland', world: 9 });
		s.terrain.receive({ t: 'marked', ...PLACE, marks: { cleared: ['0,0:01'] } });
		s.answer();
		expect(s.applied).toEqual([]);
	});
});
