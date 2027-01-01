import {
	editedTileAt,
	findAt,
	getAnimal,
	isWalkable,
	landSeed,
	newGame,
	spawnPoint,
	step,
	TUGS,
	WorldEdits,
	type AnimalInstance,
	type Direction,
	type GameEvent,
	type GridPos,
	type SavedGame,
	type TileKind
} from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import { LocalAuthority } from '../src/authority/local';
import { testStarter } from './minted';

/** The Desert's cacti, quicksand and buried things, as the authority decides them. */
const SEED = landSeed('desert', 1);
const HOME = spawnPoint(SEED);
const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const kindAt = (p: GridPos) => editedTileAt(SEED, WorldEdits.none, p.x, p.y).kind;

/** Every tile of `kind` within `reach` of the spawn. */
function around(kind: TileKind, reach = 70): GridPos[] {
	const out: GridPos[] = [];
	for (let y = HOME.y - reach; y <= HOME.y + reach; y++) {
		for (let x = HOME.x - reach; x <= HOME.x + reach; x++) {
			if (kindAt({ x, y }) === kind) out.push({ x, y });
		}
	}
	return out;
}

const fox = (hp = getAnimal('fennec-fox').maxHp): AnimalInstance => ({
	id: 'fox',
	speciesId: 'fennec-fox',
	hp
});

function desertGame(over: Partial<SavedGame>): SavedGame {
	return { ...newGame(1, testStarter()), land: 'desert', party: [fox()], items: [], ...over };
}

function play(game: SavedGame) {
	const events: GameEvent[] = [];
	const authority = new LocalAuthority({ lands: true });
	authority.subscribe((e) => events.push(e));
	authority.start({ game });
	return {
		authority,
		events,
		move: (dir: Direction) => authority.dispatch({ type: 'move', dir }),
		/** What came since the last call. */
		fresh: () => events.splice(0, events.length)
	};
}
const types = (events: GameEvent[]) => events.map((e) => e.type);

describe('a cactus, walked into', () => {
	const cactus = around('cactus').find((p) => isWalkable(kindAt(step(p, 'down'))))!;
	const pos = step(cactus, 'down');

	it('pricks the lead once, however long the arrow is held, and again only after a step', () => {
		const p = play(desertGame({ pos, facing: 'left' }));
		p.fresh();
		const full = fox().hp;
		for (let i = 0; i < 30; i++) p.move('up');
		const first = p.fresh();
		expect(types(first).filter((t) => t === 'cactus-pricked')).toHaveLength(1);
		const prick = first.find((e) => e.type === 'cactus-pricked');
		if (prick?.type !== 'cactus-pricked') throw new Error('no prick');
		expect(prick).toMatchObject({ animalId: 'fox', hp: full - prick.lost });
		expect(p.authority.snapshot().party[0]!.hp).toBe(full - prick.lost);
		expect(p.authority.snapshot().pos).toEqual(pos);
	});

	it('leaves a lead at 1 HP at 1 HP, and says nothing of a prick', () => {
		const p = play(desertGame({ pos, party: [fox(1)] }));
		p.fresh();
		for (let i = 0; i < 30; i++) p.move('up');
		expect(new Set(types(p.fresh()))).toEqual(new Set(['player-blocked']));
		expect(p.authority.snapshot().party[0]!.hp).toBe(1);
	});

	it('pricks nobody with the gloves on, and Enter pulls it up: ground to walk on, after a reload too', () => {
		const p = play(desertGame({ pos, facing: 'up', items: ['gloves'] }));
		p.move('up');
		expect(types(p.fresh())).not.toContain('cactus-pricked');
		p.authority.dispatch({ type: 'interact' });
		expect(p.fresh()).toContainEqual(
			expect.objectContaining({ type: 'tile-cleared', pos: cactus, was: 'cactus', tool: 'gloves' })
		);
		const again = play(p.authority.snapshot());
		again.move('up');
		expect(again.authority.snapshot().pos).toEqual(cactus);
	});
});

describe('quicksand', () => {
	it('from every tile of it, four moves any open way are a tile further, and so they are after a reload', () => {
		const sand = around('quicksand');
		expect(sand.length).toBeGreaterThan(10);
		for (const pos of sand) {
			for (const dir of WAYS) {
				const to = step(pos, dir);
				if (!isWalkable(kindAt(to))) continue;
				const p = play(desertGame({ pos }));
				expect(p.fresh()).toContainEqual(expect.objectContaining({ type: 'sank', tugs: TUGS }));
				p.move(dir);
				p.move(dir);
				expect(p.authority.snapshot().pos).toEqual(pos);
				// Picked up again there, it holds as at first.
				const again = play(p.authority.snapshot());
				for (let i = 0; i < TUGS; i++) again.move(dir);
				expect(again.authority.snapshot().pos).toEqual(pos);
				expect(again.authority.snapshot().steps).toBe(0);
				again.move(dir);
				expect(again.authority.snapshot().pos).toEqual(to);
			}
		}
	});

	it('a lead that carries pulls out at once, chosen while stuck too', () => {
		const pos = around('quicksand')[0]!;
		const dir = WAYS.find((d) => isWalkable(kindAt(step(pos, d))))!;
		const camel = { id: 'camel', speciesId: 'dromedary', hp: 40 };
		const p = play(desertGame({ pos, party: [fox(), camel] }));
		p.move(dir);
		p.authority.dispatch({
			type: 'party',
			intent: { type: 'select-lead', animalId: 'camel' }
		});
		p.fresh();
		p.move(dir);
		expect(p.fresh()).toContainEqual(
			expect.objectContaining({ type: 'sand-tugged', left: 0, carrier: 'camel' })
		);
	});
});

describe('digging', () => {
	const buried = around('buried');
	const opalSpot = buried.find((p) => findAt(SEED, p, HOME).what === 'opals')!;
	const animalSpot = buried.find((p) => findAt(SEED, p, HOME).what === 'animal')!;

	it('two kids who dig the same spot, one after a reload, find the same, and it is there once each', () => {
		const find = findAt(SEED, opalSpot, HOME);
		if (find.what !== 'opals') throw new Error('no opals');
		const game = desertGame({ pos: opalSpot, items: ['shovel'], tokens: 4 });
		for (const start of [game, play(game).authority.snapshot()]) {
			const p = play(start);
			p.fresh();
			p.authority.dispatch({ type: 'interact' });
			const events = p.fresh();
			expect(types(events)).toEqual(['tile-cleared', 'dug-up', 'belongings-changed']);
			expect(events[1]).toMatchObject({ find, pos: opalSpot });
			expect(p.authority.snapshot().tokens).toBe(4 + find.opals);
			// Once: not again, nor after a reload.
			p.authority.dispatch({ type: 'interact' });
			const again = play(p.authority.snapshot());
			again.authority.dispatch({ type: 'interact' });
			expect(types(p.fresh())).not.toContain('dug-up');
			expect(types(again.events)).not.toContain('dug-up');
			expect(again.authority.snapshot().tokens).toBe(4 + find.opals);
		}
	});

	it('an animal dug up battles the lead; with everyone tired it runs off and nothing is paid', () => {
		const find = findAt(SEED, animalSpot, HOME);
		if (find.what !== 'animal') throw new Error('no animal');
		const p = play(desertGame({ pos: animalSpot, items: ['shovel'] }));
		p.authority.dispatch({ type: 'interact' });
		const started = p.fresh().find((e) => e.type === 'battle-started');
		if (started?.type !== 'battle-started') throw new Error('no battle');
		expect(started.state.opponent.speciesId).toBe(find.speciesId);
		const tired = play(desertGame({ pos: animalSpot, items: ['shovel'], party: [fox(0)] }));
		tired.fresh();
		tired.authority.dispatch({ type: 'interact' });
		const events = tired.fresh();
		expect(types(events)).toEqual(['tile-cleared', 'dug-up']);
		expect(events[1]).toMatchObject({ ranOff: true });
		expect(tired.authority.snapshot().tokens).toBe(0);
	});

	it('takes the shovel: Enter says so, and it stays buried', () => {
		const p = play(desertGame({ pos: opalSpot }));
		p.fresh();
		p.authority.dispatch({ type: 'interact' });
		expect(p.fresh()).toEqual([
			expect.objectContaining({ type: 'tool-needed', kind: 'buried', tool: 'shovel' })
		]);
	});
});
