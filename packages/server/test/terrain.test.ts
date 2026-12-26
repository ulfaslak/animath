import {
	MAX_SERVER_MESSAGE_BYTES,
	WorldEdits,
	canEverClear,
	chunksOf,
	inArea,
	landSeed,
	nameKey,
	type ClearMessage,
	type LandId,
	type ServerMessage
} from '@mathgame/engine';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createAccount, deleteUser, findUser } from '../src/accounts.js';
import { listChanges, undoChanges } from '../src/admin.js';
import { pool } from '../src/db/index.js';
import { PresenceHub, type Peer } from '../src/presence/hub.js';
import { Terrain, split, type TerrainOptions } from '../src/presence/terrain.js';
import { changesIn, makeChanges } from '../src/world-changes.js';

// The landscape the players of a world share, on the server: what it takes
// from a page, who hears of it, and what is kept. Against the test database.

afterAll(() => pool.end());
beforeEach(() => pool.query('truncate world_changes'));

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

function server(options: TerrainOptions = {}) {
	const hub = new PresenceHub({ pidFor: (key, n) => `${key}-${n}` });
	const terrain = new Terrain(hub, options);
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
			clear: (cells: string[], over: Partial<ClearMessage> = {}, address = 'home') =>
				terrain.clear(peer, address, { t: 'clear', n: 1, ...PLACE, cells, ...over })
		};
	};
	return { hub, terrain, join };
}

describe('clearing', () => {
	it('everyone in that land and world hears it at once, the one who did it only that it is kept', async () => {
		const s = server();
		const [ada, bo] = [s.join('guest:ada'), s.join('guest:bo')];
		const elsewhere = [s.join('guest:cy', 43), s.join('guest:di', 42, 'arctic')];
		await ada.clear(text([trees[0]!]), { fresh: true });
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
			Array.from({ length: 8 }, (_, i) => makeChanges(PLACE, 'cleared', tile, `guest:${i}`, true))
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

describe('how much one player may clear', () => {
	it('past the allowance nothing is taken, the page is told when to try again, and then it is', async () => {
		let now = 0;
		const s = server({ playerTiles: 10, playerPerSecond: 1, now: () => now });
		const ada = s.join('guest:ada');
		await ada.clear(text(trees.slice(0, 8)), { fresh: true });
		await ada.clear(text(trees.slice(8, 13)), { n: 2, fresh: true });
		expect(ada.of('kept')).toEqual([
			{ t: 'kept', n: 1 },
			{ t: 'kept', n: 2, wait: 3000 }
		]);
		expect(WorldEdits.decode(await cleared()).size).toBe(8);
		now = 3000;
		await ada.clear(text(trees.slice(8, 13)), { n: 3, fresh: true });
		expect(ada.of('kept').at(-1)).toEqual({ t: 'kept', n: 3 });
		// What is shared already costs nothing: every page tells its whole save as it starts.
		await ada.clear(text(trees.slice(0, 13)), { n: 4 });
		expect(ada.of('kept').at(-1)).toEqual({ t: 'kept', n: 4 });
	});

	it('an old save leaves room for what its kid clears now', async () => {
		const s = server({ playerTiles: 12, playerPerSecond: 1, now: () => 0 });
		const ada = s.join('guest:ada');
		await ada.clear(text(trees.slice(0, 9)));
		await ada.clear(text(trees.slice(9, 10)), { n: 2 });
		expect(ada.of('kept').at(-1)).toEqual({ t: 'kept', n: 2, wait: 1000 });
		await ada.clear(text(trees.slice(10, 13)), { n: 3, fresh: true });
		expect(ada.of('kept').at(-1)).toEqual({ t: 'kept', n: 3 });
	});

	it('made-up guests at one address share its allowance', async () => {
		const s = server({ addressTiles: 10, addressPerSecond: 1, now: () => 0 });
		await s.join('guest:a').clear(text(trees.slice(0, 7)));
		const b = s.join('guest:b');
		await b.clear(text(trees.slice(8, 15)));
		expect(b.of('kept')[0]?.wait).toBeGreaterThan(0);
		const c = s.join('guest:c');
		await c.clear(text(trees.slice(8, 15)), {}, 'school');
		expect(c.of('kept')).toEqual([{ t: 'kept', n: 1 }]);
	});
});

describe('an operator undoing a player', () => {
	it('puts only theirs back, for good against their save, until someone clears it again', async () => {
		const s = server();
		await createAccount({
			name: 'Terrain Ada',
			nameKey: nameKey('Terrain Ada'),
			passwordHash: 'x',
			save: null
		});
		const account = await findUser(nameKey('Terrain Ada'));
		const ada = s.join(`account:${account!.id}`);
		const bo = s.join('guest:bo');
		await ada.clear(text(trees.slice(0, 5)));
		await bo.clear(text(trees.slice(5, 8)));
		const listed = (await listChanges('nordland', '42')).join('\n');
		expect(listed).toContain('Terrain Ada');
		expect((await undoChanges('Terrain Ada', {}, false)).join(' ')).toContain('5');
		expect(WorldEdits.decode(await cleared()).size).toBe(8);
		await undoChanges('Terrain Ada', {}, true);
		expect(await cleared()).toEqual(text(trees.slice(5, 8)));
		// Her page tells its save again as it starts: they stay standing.
		await ada.clear(text(trees.slice(0, 5)));
		expect(await cleared()).toEqual(text(trees.slice(5, 8)));
		await bo.clear(text([trees[0]!]), { fresh: true });
		expect(WorldEdits.decode(await cleared()).has(trees[0]!.x, trees[0]!.y)).toBe(true);
		// A guest is named by the hash the list prints, never by the id.
		const guest = /guest:\S+/.exec(listed)![0];
		expect(listed).not.toContain('guest:bo ');
		await undoChanges(guest, { land: 'nordland', world: '42' }, true);
		expect(await cleared()).toEqual([]);
	});

	it('leaves what another player cleared too, once their page tells it', async () => {
		const s = server();
		const [ada, bo] = [s.join('guest:ada'), s.join('guest:bo')];
		await ada.clear(text(trees.slice(0, 5)));
		await bo.clear(text(trees.slice(3, 8)));
		const listed = await listChanges();
		const guest = /guest:\S+/.exec(listed.find((l) => l.includes('5 tiles'))!)![0];
		await undoChanges(guest, {}, true);
		expect(await cleared()).toEqual(text(trees.slice(5, 8)));
		await bo.clear(text(trees.slice(3, 8)));
		await ada.clear(text(trees.slice(0, 5)));
		expect(await cleared()).toEqual(text(trees.slice(3, 8)));
	});

	it('reaches the changes of an account deleted since', async () => {
		await createAccount({
			name: 'Terrain Bo',
			nameKey: nameKey('Terrain Bo'),
			passwordHash: 'x',
			save: null
		});
		const account = await findUser(nameKey('Terrain Bo'));
		const s = server();
		await s.join(`account:${account!.id}`).clear(text(trees.slice(0, 5)));
		await s.join('guest:bo').clear(text(trees.slice(5, 8)));
		await deleteUser(account!.id);
		expect(WorldEdits.decode(await cleared()).size).toBe(8);
		expect((await listChanges()).join()).toContain('account:deleted');
		await undoChanges('account:deleted', {}, true);
		expect(await cleared()).toEqual(text(trees.slice(5, 8)));
	});
});

describe('a very busy world', () => {
	it('an area is read in time that grows with its tiles, not with their square', async () => {
		await pool.query(
			`insert into world_changes (land, world, kind, guest, cx, cy, tile)
			 select 'nordland', 42, 'cleared', 'x', cx, cy, tile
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
