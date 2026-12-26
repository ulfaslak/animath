import {
	MAX_SERVER_MESSAGE_BYTES,
	WorldEdits,
	canEverClear,
	chunksOf,
	inArea,
	landSeed,
	type ClearMessage,
	type LandId,
	type ServerMessage
} from '@mathgame/engine';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/index.js';
import { PresenceHub, type Peer } from '../src/presence/hub.js';
import { Terrain, split } from '../src/presence/terrain.js';
import { changesIn, makeChanges } from '../src/world-changes.js';

// The landscape the players of a world share, on the server: what it takes
// from a page, who hears of it, and what is kept. Against the test database.

afterAll(() => pool.end());
// Only its own kind: the other kind's test file runs at the same time, on the same table.
beforeEach(() => pool.query("delete from world_changes where kind = 'cleared'"));

const PLACE = { land: 'nordland' as LandId, world: 42 };
const AREA = { cx: -4, cy: -4, w: 8, h: 8 };
const seed = landSeed(PLACE.land, PLACE.world);
const range = [...Array(128).keys()].map((i) => i - 64);
const all = range.flatMap((y) => range.map((x) => ({ x, y })));
const trees = all.filter((p) => canEverClear(seed, p));
const plain = all.find((p) => !canEverClear(seed, p))!;
const text = (tiles: readonly { x: number; y: number }[]) => [
	...tiles.reduce((e, p) => e.with(p), WorldEdits.none).encode()
];
const cleared = async () => (await changesIn(PLACE, AREA)).cleared ?? [];

function server() {
	const hub = new PresenceHub({ pidFor: (key, n) => `${key}-${n}` });
	const terrain = new Terrain(hub);
	const join = (key: string, world = PLACE.world, land = PLACE.land) => {
		const got: ServerMessage[] = [];
		const peer: Peer = { send: (m) => got.push(m), close: () => {} };
		hub.join(peer, key, key);
		const at = { x: 0, y: 0, facing: 'down', lead: null, boat: false, busy: 'explore' } as const;
		hub.where(peer, { t: 'where', world, land, ...at });
		const of = <T extends ServerMessage['t']>(t: T) =>
			got.filter((m): m is Extract<ServerMessage, { t: T }> => m.t === t);
		return {
			peer,
			of,
			look: () => terrain.look(peer, { t: 'look', ...PLACE, area: AREA }),
			clear: (cells: string[], over: Partial<ClearMessage> = {}) =>
				terrain.clear(peer, { t: 'clear', n: 1, ...PLACE, cells, ...over })
		};
	};
	return { hub, terrain, join };
}

describe('clearing', () => {
	it('everyone in that land and world hears it at once, the one who did it only that it is kept', async () => {
		const s = server();
		const [ada, bo] = [s.join('guest:ada'), s.join('guest:bo')];
		const elsewhere = [s.join('guest:cy', 43), s.join('guest:di', 42, 'arctic')];
		await ada.clear(text([trees[0]!]));
		expect(bo.of('marked')).toEqual([
			{ t: 'marked', ...PLACE, marks: { cleared: text([trees[0]!]) } }
		]);
		expect(ada.of('marked')).toEqual([]);
		expect(ada.of('kept')).toEqual([{ t: 'kept', n: 1 }]);
		for (const other of elsewhere) expect(other.of('marked')).toEqual([]);
	});

	it('one who comes later sees it, after the one who did it has left and the server started anew', async () => {
		const before = server();
		const ada = before.join('guest:ada');
		await ada.clear(text(trees.slice(0, 300)));
		before.hub.leave(ada.peer);
		const cy = server().join('guest:cy');
		await cy.look();
		const seen = cy.of('marks').flatMap((m) => m.marks.cleared ?? []);
		expect([...WorldEdits.decode(seen).encode()]).toEqual(text(trees.slice(0, 300)));
	});

	it('takes a whole grove from one player, and says who cleared it to nobody', async () => {
		const ada = server().join('guest:ada');
		for (let i = 0; i < trees.length; i += 500) await ada.clear(text(trees.slice(i, i + 500)));
		expect(await cleared()).toEqual(text(trees));
		const { rows } = await pool.query(
			"select account_id, guest from world_changes where kind = 'cleared' group by 1, 2"
		);
		expect(rows).toEqual([{ account_id: null, guest: null }]);
	});

	it('takes only tiles that can be cleared there, and the rest of what was told', async () => {
		const ada = server().join('guest:ada');
		await ada.clear(text([plain, trees[0]!]));
		expect(await cleared()).toEqual(text([trees[0]!]));
		expect(ada.of('kept')).toHaveLength(1);
	});

	it('two players clear one tile at the same moment, on two copies of the server: one row, both told kept', async () => {
		const [a, b] = [server().join('guest:ada'), server().join('guest:bo')];
		await Promise.all([a.clear(text([trees[0]!])), b.clear(text([trees[0]!]))]);
		expect(await cleared()).toEqual(text([trees[0]!]));
		expect([a.of('kept'), b.of('kept')].map((k) => k.length)).toEqual([1, 1]);
	});

	it('only one of many making the same change at once is told it was theirs', async () => {
		const tile = WorldEdits.decode(text([trees[0]!]));
		const made = await Promise.all(
			Array.from({ length: 8 }, () => makeChanges(PLACE, 'cleared', tile))
		);
		expect(made.filter((m) => m.size === 1)).toHaveLength(1);
	});

	it('a change made while an area is being read is in the answer', async () => {
		const s = server();
		const ada = s.join('guest:ada');
		const reading = ada.look();
		s.terrain.tell(PLACE, 'cleared', WorldEdits.decode(text([trees[5]!])));
		await reading;
		expect(ada.of('marks').flatMap((m) => m.marks.cleared ?? [])).toEqual(text([trees[5]!]));
	});

	it('answers no look for a world the page is not in', async () => {
		const ada = server().join('guest:ada', 43);
		await ada.look();
		expect(ada.of('marks')).toEqual([]);
	});
});

describe('a very busy world', () => {
	it('an area is read in time that grows with its tiles, not with their square', async () => {
		await pool.query(
			`insert into world_changes (land, world, kind, cx, cy, tile)
			 select 'nordland', 42, 'cleared', cx, cy, tile
			   from generate_series(0, 15) cx, generate_series(0, 15) cy, generate_series(0, 255) tile`
		);
		// The time on this thread alone: 65,536 rows took 0.4 s
		// at a load average of 200; copying the list for each took 1 s for 6,000, by its square.
		const before = process.cpuUsage();
		const marks = await changesIn(PLACE, { cx: 0, cy: 0, w: 16, h: 16 });
		const { user, system } = process.cpuUsage(before);
		expect(WorldEdits.decode(marks.cleared!).size).toBe(65_536);
		expect((user + system) / 1000).toBeLessThan(10_000);
	}, 60_000);

	it('is answered in messages a page reads, which cover the area once', () => {
		const area = { cx: 0, cy: 0, w: 16, h: 16 };
		const full = chunksOf(area).map(
			(c) =>
				`${c.cx},${c.cy}:${[...Array(256).keys()].map((i) => i.toString(16).padStart(2, '0')).join('')}`
		);
		const parts = split(area, { cleared: full });
		for (const p of parts) {
			expect(JSON.stringify({ t: 'marks', ...PLACE, ...p }).length).toBeLessThan(
				MAX_SERVER_MESSAGE_BYTES
			);
		}
		for (const c of chunksOf(area)) {
			expect(parts.filter((p) => inArea(p.area, c.cx, c.cy))).toHaveLength(1);
		}
		expect(WorldEdits.decode(parts.flatMap((p) => p.marks.cleared!)).size).toBe(256 * 256);
	});
});
