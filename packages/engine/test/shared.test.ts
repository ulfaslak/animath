import { describe, expect, it } from 'vitest';
import { landSeed } from '../src/lands/ids.js';
import {
	MAX_AREA_SIDE,
	MAX_CLEAR_TILES,
	MAX_WIRE_CHUNK,
	parseClientMessage,
	parseServerMessage
} from '../src/net/protocol.js';
import { Rng } from '../src/rng.js';
import {
	newGame,
	readSave,
	restoreGame,
	sameProgress,
	saveDocument,
	savedEdits,
	type SaveV8
} from '../src/save.js';
import { WorldEdits, editedTileAt } from '../src/world/edits.js';
import { tileAtWorld } from '../src/world/generate.js';
import { SHARED_BUDGET, canEverClear, chunksOf, fitShared, inArea } from '../src/world/shared.js';
import { spawnPoint } from '../src/world/spawn.js';
import { isPassable, type GridPos, type TileKind } from '../src/world/types.js';
import { travel } from '../src/world/worlds.js';
import { mint, testStarter } from './minted.js';

// The landscape the players of a world share: joining what each of them
// cleared, what the server may share, the copy a save keeps of it, and its
// messages on the wire.

const SEED = landSeed('nordland', 7);

function nearest(kind: TileKind, seed = SEED): GridPos {
	const at = spawnPoint(seed);
	for (let r = 1; r < 400; r++) {
		for (let i = -r; i <= r; i++) {
			for (const p of [
				{ x: at.x + i, y: at.y - r },
				{ x: at.x + i, y: at.y + r },
				{ x: at.x - r, y: at.y + i },
				{ x: at.x + r, y: at.y + i }
			]) {
				if (tileAtWorld(seed, p.x, p.y).kind === kind) return p;
			}
		}
	}
	throw new Error(`no ${kind} near the spawn`);
}

describe('joining what players cleared', () => {
	const random = (rng: Rng): WorldEdits => {
		let e = WorldEdits.none;
		for (let i = rng.int(0, 40); i > 0; i--)
			e = e.with({ x: rng.int(-40, 40), y: rng.int(-40, 40) });
		return e;
	};
	const texts = (e: WorldEdits) => [...e.encode()];

	it('is a union and a difference of sets, whoever comes first, and changes neither overlay', () => {
		const rng = new Rng(5);
		for (let i = 0; i < 200; i++) {
			const [a, b, c] = [random(rng), random(rng), random(rng)];
			const before = [texts(a), texts(b)];
			const set = (e: WorldEdits) => new Set(e.tiles().map((p) => `${p.x},${p.y}`));
			expect(set(a.union(b))).toEqual(new Set([...set(a), ...set(b)]));
			expect(texts(a.union(b))).toEqual(texts(b.union(a)));
			expect(texts(a.union(b).union(c))).toEqual(texts(a.union(b.union(c))));
			expect(set(a.minus(b))).toEqual(new Set([...set(a)].filter((t) => !set(b).has(t))));
			for (const e of [a.union(b), a.minus(b)]) expect(e.size).toBe(set(e).size);
			expect([texts(a), texts(b)]).toEqual(before);
			expect(a.union(a)).toBe(a);
		}
	});

	it('replaces whole chunks with exactly what it is given, and leaves the rest', () => {
		const e = WorldEdits.decode(['0,0:0102', '3,3:07']);
		expect(texts(e.replaced([{ cx: 0, cy: 0 }], ['0,0:05']))).toEqual(['0,0:05', '3,3:07']);
		expect(texts(e.replaced([{ cx: 0, cy: 0 }], []))).toEqual(['3,3:07']);
	});

	it('only ever opens the way: no tile a player could stand on is lost by clearing any other', () => {
		const lost: string[] = [];
		for (const seed of [SEED, landSeed('arctic', 7)]) {
			const { x: sx, y: sy } = spawnPoint(seed);
			for (let y = sy - 60; y < sy + 60; y++) {
				for (let x = sx - 60; x < sx + 60; x++) {
					const was = tileAtWorld(seed, x, y).kind;
					const is = editedTileAt(seed, WorldEdits.none.with({ x, y }), x, y).kind;
					const gear = { boat: false };
					if (isPassable(was, gear) && !isPassable(is, gear)) lost.push(`${x},${y} ${was}`);
				}
			}
		}
		expect(lost).toEqual([]);
	});
});

describe('what may be shared', () => {
	it('trees, rocks and ice blocks whose tool the land sells, as the seed made them, and nothing else', () => {
		for (const kind of ['tree', 'rock'] as const) {
			expect(canEverClear(SEED, nearest(kind)), kind).toBe(true);
		}
		for (const kind of ['grass', 'tallgrass', 'water', 'tent'] as const) {
			expect(canEverClear(SEED, nearest(kind)), kind).toBe(false);
		}
		const arctic = landSeed('arctic', 7);
		expect(canEverClear(arctic, nearest('tree', arctic))).toBe(true);
		expect(canEverClear(arctic, nearest('iceblock', arctic))).toBe(true);
		// No druid in The Arctic sells a pickaxe: its rocks stand for good.
		expect(canEverClear(arctic, nearest('rock', arctic))).toBe(false);
	});
});

describe('the copy a save keeps', () => {
	const tree = nearest('tree');
	const others = [...WorldEdits.none.with(tree).encode()];
	const doc = (over: Partial<SaveV8>): SaveV8 => ({
		...(saveDocument(newGame(7, testStarter()), { lineage: 'a', seq: 1 }) as SaveV8),
		...over
	});

	it('stands a kid where they were, on a tile someone else cleared; without the copy, at the spawn', () => {
		const shared = [{ land: 'nordland' as const, world: 7, edits: others }];
		const read = readSave(JSON.parse(JSON.stringify(doc({ pos: tree, shared }))));
		if (!read.ok) throw new Error(read.error);
		const game = restoreGame(read.save, mint);
		expect(game.pos).toEqual(tree);
		// Others' clearings never become the kid's own, which they would tell the server as theirs.
		expect(game.edits).toEqual([]);
		expect(savedEdits(read.save).has(tree.x, tree.y)).toBe(true);
		expect(restoreGame(doc({ pos: tree }), mint).pos).toEqual(spawnPoint(SEED));
	});

	it('is no progress: a page is never behind another for what others cleared', () => {
		const shared = [{ land: 'nordland' as const, world: 7, edits: others }];
		expect(sameProgress(doc({ shared }), doc({}))).toBe(true);
		expect(sameProgress(doc({ edits: others }), doc({}))).toBe(false);
	});

	it('back in a world, a kid stands where they stood on a path others cleared', () => {
		const from = {
			world: 8,
			pos: { x: 0, y: 0 },
			facing: 'down' as const,
			edits: WorldEdits.none,
			worlds: [{ world: 7, pos: tree, facing: 'up' as const, edits: [] }]
		};
		const shared = WorldEdits.decode(others);
		const back = travel(from, 7, { home: 7, items: [], shared });
		const without = travel(from, 7, { home: 7, items: [] });
		expect(back.ok && back.whereabouts.pos).toEqual(tree);
		expect(back.ok && back.whereabouts.edits.size).toBe(0);
		expect(without.ok && without.whereabouts.pos).toEqual(spawnPoint(SEED));
	});

	it('stays within its budget, the chunks round the player and the worlds left last kept', () => {
		let huge = WorldEdits.none;
		for (let cx = -40; cx < 40; cx++)
			for (let cy = -40; cy < 40; cy++) huge = huge.with({ x: cx * 16, y: cy * 16 });
		const here = { land: 'nordland' as const, world: 7, near: { x: 0, y: 0 } };
		const big = fitShared({ ...here, edits: huge }, [
			{ land: 'nordland', world: 9, edits: others }
		]);
		expect(JSON.stringify(big.map((p) => p.edits)).length).toBeLessThan(SHARED_BUDGET + 100);
		expect(WorldEdits.decode(big[0]!.edits).has(0, 0)).toBe(true);
		const places = Array.from({ length: 50 }, (_, i) => ({
			land: 'nordland' as const,
			world: i + 1,
			edits: others
		}));
		const kept = fitShared({ ...here, edits: WorldEdits.decode(others) }, places);
		expect(kept.map((p) => p.world).slice(0, 3)).toEqual([7, 1, 2]);
		expect(new Set(kept.map((p) => p.world)).size).toBe(kept.length);
		expect(readSave(JSON.parse(JSON.stringify(doc({ shared: kept })))).ok).toBe(true);
	});

	it('refuses a copy that is not one', () => {
		for (const shared of [
			{},
			[{ land: 'nordland', world: 0, edits: [] }],
			[{ land: 'nordland', world: 7, edits: ['nope'] }],
			[
				{ land: 'nordland', world: 7, edits: [] },
				{ land: 'nordland', world: 7, edits: [] }
			]
		]) {
			expect(readSave({ ...doc({}), shared }).ok, JSON.stringify(shared)).toBe(false);
		}
	});
});

describe('the landscape on the wire', () => {
	const place = { world: 7, land: 'nordland' };
	const area = { cx: -3, cy: MAX_WIRE_CHUNK - 1, w: 2, h: 2 };
	const cells = ['-6249,0:00ff', '0,0:0102'];

	it('reads back each message, through JSON, unchanged', () => {
		for (const m of [
			{ t: 'look', ...place, area },
			{ t: 'clear', n: 3, ...place, cells },
			{ t: 'clear', n: 3, ...place, cells, fresh: true }
		])
			expect(parseClientMessage(JSON.parse(JSON.stringify(m)))).toEqual(m);
		for (const m of [
			{ t: 'marks', ...place, area, marks: { cleared: cells } },
			{ t: 'marks', ...place, area, marks: {} },
			{ t: 'marked', ...place, marks: { cleared: cells } },
			{ t: 'kept', n: 3 },
			{ t: 'kept', n: 3, wait: 500 }
		])
			expect(parseServerMessage(JSON.parse(JSON.stringify(m)))).toEqual(m);
	});

	it('leaves out a kind of mark it does not know, and keeps the rest', () => {
		const m = { t: 'marked', ...place, marks: { cleared: cells, painted: ['x'] } };
		expect(parseServerMessage(m)).toEqual({ ...m, marks: { cleared: cells } });
	});

	it('refuses an area or tiles past the wire’s bounds', () => {
		const look = (a: unknown) => parseClientMessage({ t: 'look', ...place, area: a });
		expect(look({ ...area, w: MAX_AREA_SIDE + 1 })).toBeNull();
		expect(look({ ...area, h: 3 })).toBeNull();
		expect(look({ ...area, w: 0 })).toBeNull();
		expect(look({ ...area, cx: 0.5 })).toBeNull();
		const clear = (c: unknown) => parseClientMessage({ t: 'clear', n: 1, ...place, cells: c });
		expect(clear([`${MAX_WIRE_CHUNK + 1},0:00`])).toBeNull();
		expect(clear(['0,0:0'])).toBeNull();
		const full = `:${'00'.repeat(256)}`;
		const many = Math.floor(MAX_CLEAR_TILES / 256);
		const chunks = chunksOf({ cx: 0, cy: 0, w: many + 1, h: 1 }).map((c) => `${c.cx},0${full}`);
		expect(clear(chunks)).toBeNull();
		expect(clear(chunks.slice(0, many))).not.toBeNull();
		expect(inArea(area, -2, MAX_WIRE_CHUNK)).toBe(true);
		expect(inArea(area, -1, MAX_WIRE_CHUNK)).toBe(false);
	});
});
