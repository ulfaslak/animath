import {
	WorldEdits,
	chestsInBox,
	landSeed,
	nameKey,
	type ChestMessage,
	type LandId,
	type ServerMessage
} from '@mathgame/engine';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createAccount, deleteUser, findUser } from '../src/accounts.js';
import { pool } from '../src/db/index.js';
import { Chests, type ChestOptions } from '../src/presence/chests.js';
import { PresenceHub, type Peer } from '../src/presence/hub.js';
import { Terrain } from '../src/presence/terrain.js';
import { changesIn } from '../src/world-changes.js';

// Who opened a treasure chest first, on the server. Against the test database.

afterAll(() => pool.end());
beforeEach(() => pool.query('truncate world_changes'));

const PLACE = { land: 'nordland' as LandId, world: 42 };
const CHESTS = chestsInBox(landSeed(PLACE.land, PLACE.world), {
	x0: -233,
	y0: -233,
	x1: 232,
	y1: 232
});
const AT = CHESTS[0]!;

function server(options: ChestOptions = {}) {
	const hub = new PresenceHub({ pidFor: (key, n) => `${key}-${n}` });
	const chests = new Chests(hub, new Terrain(hub), options);
	const join = (key: string, name = key, world = PLACE.world) => {
		const got: ServerMessage[] = [];
		const peer: Peer = { send: (m) => got.push(m), close: () => {} };
		hub.join(peer, key, name);
		const at = { x: 0, y: 0, facing: 'down', lead: null, boat: false, busy: 'chest' } as const;
		hub.where(peer, { t: 'where', world, land: PLACE.land, ...at });
		return {
			peer,
			/** What it heard of chests, and nothing of who else is there. */
			heard: () => got.filter((m) => m.t === 'chest' || m.t === 'marked'),
			words: () => got.filter((m): m is ChestMessage => m.t === 'chest'),
			open: (pos = AT, address = 'home') =>
				chests.open(peer, address, { t: 'open', ...PLACE, ...pos })
		};
	};
	return { hub, join };
}
const rows = async () => (await pool.query('select * from world_changes')).rows;

describe('the race for a chest', () => {
	it('the first is told it is theirs, everyone else there who it was before the chest goes', async () => {
		const s = server();
		const [ada, bo, far] = [
			s.join('guest:a', 'Ada'),
			s.join('guest:b', 'Bo'),
			s.join('guest:c', 'Cy', 43)
		];
		await ada.open();
		expect(ada.heard()).toEqual([{ t: 'chest', ...PLACE, ...AT, word: 'yours' }]);
		expect(bo.heard()).toEqual([
			{ t: 'chest', ...PLACE, ...AT, word: 'taken', name: 'Ada' },
			{ t: 'marked', ...PLACE, marks: { opened: [...WorldEdits.none.with(AT).encode()] } }
		]);
		expect(far.heard()).toEqual([]);
	});

	it('eight right answers at once, on four copies of the server: one winner, seven told it is taken', async () => {
		const players = Array.from({ length: 4 }, server).flatMap((s, i) => [
			s.join(`guest:${i}a`),
			s.join(`guest:${i}b`)
		]);
		await Promise.all(players.map((p) => p.open()));
		// A player's own answer is the last word they got; the broadcast may come before it.
		const own = players.map((p) => p.words().at(-1)!.word);
		expect(own.filter((w) => w === 'yours')).toHaveLength(1);
		expect(own.filter((w) => w === 'taken')).toHaveLength(7);
		expect(await rows()).toHaveLength(1);
	});

	it('the winner asking again, on a server started anew, still hears it is theirs', async () => {
		await server().join('guest:a').open();
		const again = server().join('guest:a');
		await again.open();
		expect(again.words().map((w) => w.word)).toEqual(['yours']);
	});

	it('one who comes late hears an account’s name, and a guest’s as unknown', async () => {
		const old = await findUser(nameKey('Chest Ada'));
		if (old) await deleteUser(old.id);
		await createAccount({
			name: 'Chest Ada',
			nameKey: nameKey('Chest Ada'),
			passwordHash: 'x',
			save: null
		});
		const user = (await findUser(nameKey('Chest Ada')))!;
		await server().join(`account:${user.id}`, 'Ada').open();
		const late = server().join('guest:b');
		await late.open();
		expect(late.words()).toEqual([
			{ t: 'chest', ...PLACE, ...AT, word: 'taken', name: 'Chest Ada' }
		]);
		await deleteUser(user.id);
		const later = server().join('guest:c');
		await later.open();
		expect(later.words()).toEqual([{ t: 'chest', ...PLACE, ...AT, word: 'taken' }]);
	});
});

describe('what a page may ask', () => {
	it('nothing where no chest stands', async () => {
		const s = server();
		const ada = s.join('guest:a');
		await ada.open({ x: AT.x + 1, y: AT.y });
		await ada.open({ x: 0, y: 0 });
		expect(ada.heard()).toEqual([]);
		expect(await rows()).toEqual([]);
		expect((await changesIn(PLACE, { cx: -8, cy: -8, w: 16, h: 16 })).opened).toBeUndefined();
	});

	it('past the allowance it is told when to ask again, and then may', async () => {
		let now = 0;
		const s = server({ playerChests: 1, playerSeconds: 60, now: () => now });
		const ada = s.join('guest:a');
		await ada.open(CHESTS[0]);
		await ada.open(CHESTS[1]);
		expect(ada.words()[1]).toMatchObject({ word: 'wait', wait: 60_000 });
		expect(await rows()).toHaveLength(1);
		now = 60_000;
		await ada.open(CHESTS[1]);
		expect(ada.words()[2]).toMatchObject({ word: 'yours' });
	});
});
