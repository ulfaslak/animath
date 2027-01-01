import {
	editedTileAt,
	findAt,
	getAnimal,
	isWalkable,
	landSeed,
	nearestMirage,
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
import { Mirage } from '../src/render/mirage';
import {
	DOWNHILL_SECONDS,
	STEP_SECONDS,
	UPHILL_SECONDS,
	settle,
	walkSeconds
} from '../src/render/trainer';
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
/** The events' types but for the badges': they follow whatever counts for one. */
const types = (events: GameEvent[]) =>
	events.filter((e) => e.type !== 'badges-changed').map((e) => e.type);

describe('a cactus, walked into', () => {
	// With bare ground below it, and below that.
	const cactus = around('cactus').find(
		(p) => kindAt(step(p, 'down')) === 'bare' && kindAt(step(step(p, 'down'), 'down')) === 'bare'
	)!;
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
		// A step away and back: it pricks again.
		p.move('down');
		p.move('up');
		expect(p.authority.snapshot().pos).toEqual(pos);
		p.fresh();
		p.move('up');
		expect(types(p.fresh())).toContain('cactus-pricked');
	});

	it('pricks no second time for another cactus beside the same tile', () => {
		// A cactus below it and one on its right.
		const between = { x: 33, y: -60 };
		expect([kindAt(step(between, 'down')), kindAt(step(between, 'right'))]).toEqual([
			'cactus',
			'cactus'
		]);
		const p = play(desertGame({ pos: between }));
		p.move('down');
		expect(types(p.fresh())).toContain('cactus-pricked');
		p.move('right');
		expect(types(p.fresh())).toEqual(['player-blocked']);
	});

	it('comes before something buried underfoot: Enter is for what the kid faces', () => {
		const mound = { x: -93, y: -91 };
		const ahead = step(mound, 'left');
		expect([kindAt(mound), kindAt(ahead)]).toEqual(['buried', 'cactus']);
		const enter = (items: string[]) => {
			const p = play(desertGame({ pos: mound, facing: 'left', items }));
			p.fresh();
			p.authority.dispatch({ type: 'interact' });
			return { p, first: p.fresh() };
		};
		expect(enter(['shovel']).first).toEqual([
			expect.objectContaining({ type: 'tool-needed', kind: 'cactus', tool: 'gloves' })
		]);
		for (const items of [['gloves'], ['gloves', 'shovel']]) {
			const { p, first } = enter(items);
			expect(first).toContainEqual(
				expect.objectContaining({ type: 'tile-cleared', pos: ahead, was: 'cactus' })
			);
			// With nothing left in front, the one underfoot.
			p.authority.dispatch({ type: 'interact' });
			expect(types(p.fresh())).toContain(items.includes('shovel') ? 'dug-up' : 'tool-needed');
		}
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
		// No tree, no rock: the clearing badges do not count it.
		expect(p.authority.snapshot().tally.cleared).toBe(0);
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

	it('takes hold however a kid comes to stand on it: on foot, beside a friend, or back in another world', () => {
		const sank = expect.objectContaining({ type: 'sank', tugs: TUGS });
		const sand = around('quicksand').find((p) => kindAt(step(p, 'up')) === 'bare')!;
		const walked = play(desertGame({ pos: step(sand, 'up') }));
		expect(walked.fresh()).not.toContainEqual(sank);
		walked.move('down');
		expect(walked.fresh()).toContainEqual(sank);

		const friend = { x: -11, y: -101 };
		const beside = { x: -11, y: -100 };
		expect(kindAt(beside)).toBe('quicksand');
		const placed = play(desertGame({ pos: HOME }));
		placed.fresh();
		placed.authority.dispatch({ type: 'go-to', near: friend });
		expect(placed.authority.snapshot().pos).toEqual(beside);
		expect(placed.fresh()).toContainEqual(sank);

		const stay = { world: 1, pos: sand, facing: 'down', edits: [] } as const;
		const away = spawnPoint(landSeed('desert', 2));
		const travelled = play(desertGame({ world: 2, pos: away, worlds: [{ ...stay, edits: [] }] }));
		travelled.fresh();
		travelled.authority.dispatch({ type: 'travel', world: 1 });
		expect(travelled.authority.snapshot().pos).toEqual(sand);
		expect(travelled.fresh()).toContainEqual(sank);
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

	it('a friend who digs there first leaves a hole: nothing to dig for the other, and nothing lost by digging at once', () => {
		const dig = () => play(desertGame({ pos: opalSpot, items: ['shovel'] }));
		const [a, b, late] = [dig(), dig(), dig()];
		a.authority.dispatch({ type: 'interact' });
		b.authority.dispatch({ type: 'interact' });
		const opals = a.authority.snapshot().tokens;
		expect(opals).toBeGreaterThan(0);
		expect(b.authority.snapshot().tokens).toBe(opals);
		const cleared = [...WorldEdits.none.with(opalSpot).encode()];
		const told = {
			type: 'share-clearings',
			land: 'desert',
			world: 1,
			cleared,
			live: true
		} as const;
		// Told of the friend's hole after their own: no more, no less.
		b.authority.dispatch(told);
		expect(b.authority.snapshot().tokens).toBe(opals);
		late.authority.dispatch(told);
		late.fresh();
		late.authority.dispatch({ type: 'interact' });
		expect(types(late.fresh())).not.toContain('dug-up');
		expect(late.authority.snapshot().tokens).toBe(0);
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

	it('gives Digging claws for the first thing dug up, never for trying without the shovel', () => {
		const given = (items: string[]) => {
			const p = play(desertGame({ pos: opalSpot, items }));
			p.authority.dispatch({ type: 'interact' });
			return p.events.flatMap((e) => (e.type === 'badges-changed' ? e.fresh : []));
		};
		expect(given(['shovel'])).toContain('firsts.digging-claws');
		expect(given([])).not.toContain('firsts.digging-claws');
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

describe('the glider', () => {
	/** Fly `dir` from `pos`, `tiles` glides, then down; where they stand, and what came. */
	function fly(pos: GridPos, dir: Direction, tiles: number) {
		const p = play(desertGame({ pos, facing: dir, items: ['glider', 'gloves', 'shovel'] }));
		p.authority.dispatch({ type: 'take-off' });
		for (let i = 0; i < tiles; i++) p.authority.dispatch({ type: 'glide' });
		p.fresh();
		p.authority.dispatch({ type: 'land' });
		return { events: p.fresh(), at: p.authority.snapshot().pos };
	}

	it('never comes down on a cactus, sinks where it lands in quicksand, and digs nothing by landing', () => {
		for (const kind of ['cactus', 'quicksand', 'buried'] as const) {
			let landed = 0;
			for (const target of around(kind, 45)) {
				for (const dir of WAYS) {
					let pos = target;
					const back = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;
					for (let i = 0; i < 4; i++) pos = step(pos, back[dir]);
					if (kindAt(pos) !== 'bare') continue;
					const { events, at } = fly(pos, dir, 4);
					expect(kindAt(at)).not.toBe('cactus');
					expect(types(events)).not.toContain('tile-cleared');
					expect(types(events).includes('sank')).toBe(kindAt(at) === 'quicksand');
					if (at.x === target.x && at.y === target.y) landed++;
				}
			}
			if (kind === 'cactus') expect(landed).toBe(0);
			else expect(landed, kind).toBeGreaterThan(0);
		}
	});
});

describe('a mirage on screen', () => {
	it('is drawn fainter with every tile the kid comes nearer, and not at all from four', () => {
		const at = nearestMirage(SEED, WorldEdits.none, { x: 54, y: 21 }, 12)!;
		const mirage = new Mirage();
		mirage.setWorld(SEED, WorldEdits.none);
		const seen = [9, 7, 6, 5, 4].map((tiles) => {
			for (let i = 0; i < 120; i++) mirage.update(at.x, at.y + tiles, 0, i / 60, 1 / 60, true);
			return mirage.mesh.visible ? mirage.mesh.material.opacity : 0;
		});
		expect(seen[0]).toBeGreaterThan(0.5);
		expect(seen[4]).toBe(0);
		for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeLessThan(seen[i - 1]! - 0.1);
	});
});

describe('the buggy on quicksand', () => {
	it('settles once it stands still there, not as it drives over, and comes up off it', () => {
		const sand = around('quicksand')[0]!;
		const [west, bare] = [step(sand, 'left'), around('bare')[0]!];
		const after = (bog: number, from: GridPos, to: GridPos, progress: number) => {
			for (let i = 0; i < 60; i++) bog = settle(bog, 1 / 60, SEED, from, to, progress);
			return bog;
		};
		expect(after(0, sand, sand, 1)).toBe(1);
		expect(after(0, west, sand, 0.5)).toBe(0);
		expect(after(1, bare, bare, 1)).toBe(0);
	});
});

describe('the pace of a walk', () => {
	it('is slower up a dune and quicker down, at a walk uphill on a mount, and the same in the other lands', () => {
		const pace = { up: new Set<number>(), down: new Set<number>(), flat: new Set<number>() };
		const ridden = new Set<number>();
		for (const land of ['desert', 'nordland', 'arctic'] as const) {
			const seed = landSeed(land, 1);
			const at = (p: GridPos) => editedTileAt(seed, WorldEdits.none, p.x, p.y);
			const home = spawnPoint(seed);
			let slopes = 0;
			for (let x = home.x - 40; x < home.x + 40; x++) {
				for (let y = home.y - 40; y < home.y + 40; y++) {
					const [from, to] = [
						{ x, y },
						{ x: x + 1, y }
					];
					const rise = at(to).height - at(from).height;
					if (rise !== 0) slopes++;
					const seconds = walkSeconds(seed, from, to, false);
					if (land !== 'desert') expect(seconds).toBe(STEP_SECONDS);
					else pace[rise > 0 ? 'up' : rise < 0 ? 'down' : 'flat'].add(seconds);
					if (land === 'desert' && rise > 0) ridden.add(walkSeconds(seed, from, to, true));
				}
			}
			expect(slopes, land).toBeGreaterThan(0);
		}
		expect(pace).toEqual({
			up: new Set([UPHILL_SECONDS]),
			down: new Set([DOWNHILL_SECONDS]),
			flat: new Set([STEP_SECONDS])
		});
		expect(ridden).toEqual(new Set([STEP_SECONDS]));
	});
});
