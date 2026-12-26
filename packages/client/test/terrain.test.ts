import {
	WorldEdits,
	canEverClear,
	chunkOf,
	chunksOf,
	landSeed,
	opensOutFrom,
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
import { ANSWER_MS, STALE_MS, TerrainSync } from '../src/presence/terrain';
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
		share: (cleared: string[], area?: { cx: number; cy: number; w: number; h: number }) =>
			authority.dispatch({ type: 'share-clearings', ...PLACE, cleared, ...(area ? { area } : {}) })
	};
}

const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;
const spot = besideTree();
const around = (p: GridPos) => ({ ...chunkOf(p), w: 1, h: 1 });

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

	it('the server’s word on an area never brings back what the kid cleared', () => {
		const s = from({ pos: spot.stand, facing: spot.facing, items: ['axe'] });
		s.authority.dispatch({ type: 'interact' });
		expect(
			s.events.at(-1)?.type === 'tile-cleared' || s.events.some((e) => e.type === 'tile-cleared')
		).toBe(true);
		s.share([], around(spot.tree));
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		expect(s.at()).toEqual(spot.tree);
		expect(s.authority.snapshot().tally.cleared).toBe(1);
		expect(s.authority.ownClearings).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
	});

	it('puts back what an operator undid, but never under the kid’s feet', () => {
		const s = from({ pos: spot.stand });
		s.share(one(spot.tree));
		s.share([], around(spot.tree));
		expect(s.events.at(-1)).toMatchObject({ type: 'others-cleared', cleared: [], live: false });
		const { cx, cy } = chunkOf(spot.tree);
		const other = WorldEdits.decode([
			`${cx},${cy}:${[...Array(256).keys()].map((i) => i.toString(16).padStart(2, '0')).join('')}`
		])
			.tiles()
			.find((p) => canEverClear(seed, p) && (p.x !== spot.tree.x || p.y !== spot.tree.y))!;
		s.share(one(spot.tree, other));
		s.authority.dispatch({ type: 'move', dir: spot.facing });
		expect(s.at()).toEqual(spot.tree);
		s.share([], around(spot.tree));
		expect(s.authority.snapshot().shared).toEqual([{ ...PLACE, edits: one(spot.tree) }]);
		expect(from(s.authority.snapshot()).at()).toEqual(spot.tree);
	});

	it('another world’s changes are nothing here, and a trip there and back keeps the copy', () => {
		const s = from({ pos: spot.stand });
		s.authority.dispatch({
			type: 'share-clearings',
			land: 'nordland',
			world: 8,
			cleared: one(spot.tree)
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
			cleared: chunksOf({ cx: 0, cy: 0, w: 6, h: 6 }).map((c) => `${c.cx},${c.cy}${full}`)
		});
		s.authority.dispatch({ type: 'travel', world: WORLD });
		expect(s.at()).toEqual(spot.tree);
		s.authority.dispatch({ type: 'move', dir: BACK[spot.facing] });
		expect(s.at()).toEqual(spot.stand);
	});

	it('trees an operator puts back never shut the kid in: they wait until the kid has gone on', () => {
		// Deep in the woods, a room of 3 by 3 and a way out that someone else cut.
		const woods = [...Array(4000).keys()]
			.map((i) => ({ x: spawn.x + (i % 80) - 40, y: spawn.y + Math.floor(i / 80) - 25 }))
			.filter((p) => canEverClear(seed, p))
			.find((p) => !opensOutFrom(seed, p, WorldEdits.none.with(p), { boat: false }));
		expect(woods).toBeDefined();
		let path = WorldEdits.none.with(woods!);
		for (let x = woods!.x - 80; x <= woods!.x + 80; x++)
			if (canEverClear(seed, { x, y: woods!.y })) path = path.with({ x, y: woods!.y });
		for (let y = woods!.y - 80; y <= woods!.y + 80; y++)
			if (canEverClear(seed, { x: woods!.x, y })) path = path.with({ x: woods!.x, y });
		expect(opensOutFrom(seed, woods!, path, { boat: false })).toBe(true);
		const s = from({ pos: woods!, shared: [{ ...PLACE, edits: [...path.encode()] }] });
		expect(s.at()).toEqual(woods);
		const { cx, cy } = chunkOf(woods!);
		const area = { cx: cx - 7, cy: cy - 7, w: 15, h: 15 };
		s.share([], area);
		expect(s.authority.snapshot().shared[0]!.edits).toEqual([...path.encode()]);
		// Out in the open the same answer puts them back.
		const out = from({ pos: spawn, shared: [{ ...PLACE, edits: [...path.encode()] }] });
		out.share([], area);
		expect(out.authority.snapshot().shared).toEqual([]);
	});

	it('a glide taken off with a reach lands within it, whatever is cleared or put back on the way', () => {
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
			for (const p of ahead) s.share([], around(p));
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
	const applied: { cleared: readonly string[]; area?: unknown }[] = [];
	const terrain = new TerrainSync({
		send: (m) => {
			if (!open) return false;
			// What goes on the wire is a message the server reads.
			expect(parseClientMessage(JSON.parse(JSON.stringify(m)))).toEqual(m);
			expect(JSON.stringify(m).length).toBeLessThan(4096);
			sent.push(m);
			return true;
		},
		apply: (_, { cleared = [] }, area) => applied.push({ cleared, area }),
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
		keep: (wait?: number) =>
			terrain.receive({ t: 'kept', n: of('clear').at(-1)!.n, ...(wait ? { wait } : {}) }),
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
			s.tick(16);
			s.tick(16);
			expect(s.of('clear').length).toBeLessThanOrEqual(i + 1);
			if (s.of('clear').length <= i) break;
			got = got.union(WorldEdits.decode(s.of('clear').at(-1)!.cells));
			s.keep();
		}
		expect([...got.encode()]).toEqual([...e.encode()]);
	});

	it('a clearing just made goes first, marked fresh, before an old save’s', () => {
		const s = sync(one({ x: 500, y: 500 }));
		s.terrain.cleared({ x: 1, y: 1 }, []);
		s.tick();
		expect(s.of('clear')[0]).toMatchObject({ cells: one({ x: 1, y: 1 }), fresh: true });
		s.keep();
		s.tick();
		expect(s.of('clear')[1]).toMatchObject({ cells: one({ x: 500, y: 500 }) });
		expect(s.of('clear')[1]).not.toHaveProperty('fresh');
	});

	it('what was not confirmed is told again: after a drop, a silence, or when the server says', () => {
		const s = sync(one({ x: 5, y: 5 }));
		s.setOpen(false);
		s.tick();
		s.setOpen(true);
		s.tick();
		expect(s.of('clear')).toHaveLength(1);
		s.terrain.connected();
		s.tick();
		expect(s.of('clear')).toHaveLength(2);
		s.tick(ANSWER_MS + 1);
		expect(s.of('clear')).toHaveLength(3);
		s.keep(5_000);
		s.tick(4_000);
		expect(s.of('clear')).toHaveLength(3);
		s.tick(1_001);
		expect(s.of('clear')).toHaveLength(4);
		s.keep();
		s.tick(60_000);
		expect(s.of('clear')).toHaveLength(4);
	});

	it('a chop is told at once while a big old save waits its turn, and as fresh however late', () => {
		const s = sync(one({ x: 500, y: 500 }));
		s.tick();
		s.keep(3_600_000);
		s.setOpen(false);
		s.terrain.cleared({ x: 1, y: 1 }, []);
		s.tick(60_000);
		s.setOpen(true);
		s.tick();
		expect(s.of('clear').at(-1)).toMatchObject({ cells: one({ x: 1, y: 1 }), fresh: true });
		s.keep();
		s.tick(60_000);
		expect(s.of('clear')).toHaveLength(2);
		s.tick(3_600_000);
		expect(s.of('clear').at(-1)).toMatchObject({ cells: one({ x: 500, y: 500 }) });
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
