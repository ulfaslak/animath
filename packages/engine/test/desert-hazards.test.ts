import { describe, expect, it } from 'vitest';
import { ANIMALS, canRide, getAnimal } from '../src/animals/catalog.js';
import { landSeed } from '../src/lands/ids.js';
import { prickAhead, prickLoss } from '../src/world/cactus.js';
import { buriedNear, findAt, MIRAGE_OPALS, FOUND_OPALS } from '../src/world/digging.js';
import { clearableAhead, clearTile } from '../src/world/clearing.js';
import { WorldEdits } from '../src/world/edits.js';
import { generateChunk, tileAtWorld } from '../src/world/generate.js';
import { isMirage, mirageShows, nearestMirage } from '../src/world/mirage.js';
import { sinkInto, tug, TUGS } from '../src/world/quicksand.js';
import { canEverClear } from '../src/world/shared.js';
import { spawnPoint } from '../src/world/spawn.js';
import {
	CHUNK_SIZE,
	step,
	type Direction,
	type GridPos,
	type TileKind
} from '../src/world/types.js';

/**
 * The Desert's cacti, quicksand, buried things and mirages (`cactus.ts`,
 * `quicksand.ts`, `digging.ts`, `mirage.ts`), and the saddle.
 */
const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];

/** Every tile of `kind` within six chunks of the middle of Desert world `world`. */
function tilesOf(world: number, kind: TileKind): { seed: number; at: GridPos[] } {
	const seed = landSeed('desert', world);
	const at: GridPos[] = [];
	for (let cy = -6; cy < 6; cy++) {
		for (let cx = -6; cx < 6; cx++) {
			generateChunk(seed, cx, cy).tiles.forEach((tile, i) => {
				if (tile.kind !== kind) return;
				at.push({
					x: cx * CHUNK_SIZE + (i % CHUNK_SIZE),
					y: cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE)
				});
			});
		}
	}
	return { seed, at };
}

const carries = (id: string) => getAnimal(id).carries === true;
const one = (speciesId: string, hp: number) => [{ id: 'a', speciesId, hp }];

describe('the cactus', () => {
	it("takes a twentieth of the lead's full HP, at least 1, and never its last, for every species at every HP", () => {
		for (const { id, maxHp } of ANIMALS) {
			for (let hp = 1; hp <= maxHp; hp++) {
				const lost = prickLoss(maxHp, hp);
				const full = Math.max(1, Math.round(maxHp / 20));
				// All of it, or whatever leaves 1.
				if (hp - lost < 1 || lost !== Math.min(full, hp - 1))
					expect.fail(`${id} at ${hp}: ${lost}`);
			}
		}
	});

	it('pricks the first animal standing and no other, and nobody with the gloves on', () => {
		const { seed, at } = tilesOf(1, 'cactus');
		expect(at.length).toBeGreaterThan(20);
		const party = [
			{ id: 'tired', speciesId: 'fennec-fox', hp: 0 },
			{ id: 'lead', speciesId: 'dromedary', hp: 30 },
			{ id: 'other', speciesId: 'fennec-fox', hp: 10 }
		];
		for (const cactus of at.slice(0, 40)) {
			const pos = step(cactus, 'down');
			const prick = prickAhead(seed, WorldEdits.none, pos, 'up', { items: [] }, party);
			expect(prick?.animalId).toBe('lead');
			expect(prick!.party.map((a) => a.hp)).toEqual([0, 30 - prick!.lost, 10]);
			expect(prickAhead(seed, WorldEdits.none, pos, 'up', { items: ['gloves'] }, party)).toBeNull();
			expect(
				prickAhead(seed, WorldEdits.none, pos, 'up', { items: [] }, one('fennec-fox', 1))
			).toBeNull();
			// The gloves pull it up, and then it is ground.
			const clearer = { pos, facing: 'up' as const, items: ['gloves'] };
			const cleared = clearTile(seed, WorldEdits.none, clearer, cactus);
			if (!cleared.ok) throw new Error(cleared.reason);
			expect(clearableAhead(seed, cleared.edits, pos, 'up')).toBeNull();
			expect(prickAhead(seed, cleared.edits, pos, 'up', { items: [] }, party)).toBeNull();
		}
	});
});

describe('quicksand', () => {
	it('lets go at the third tug, whoever leads; a lead that carries a kid ends it with one', () => {
		expect(sinkInto('bare')).toBe(0);
		for (const { id, maxHp } of ANIMALS) {
			let sunk = sinkInto('quicksand');
			let tugs = 0;
			while (sunk > 0) {
				const { left, carrier } = tug(sunk, one(id, maxHp));
				expect(carrier, id).toBe(carries(id) ? 'a' : undefined);
				sunk = left;
				tugs++;
			}
			expect(tugs, id).toBe(carries(id) ? 1 : TUGS);
		}
		expect(tug(TUGS, one('dromedary', 0))).toEqual({ left: TUGS - 1 });
	});
});

describe('what is buried', () => {
	it('is the same every time it is asked, beside whoever asks: an opal, or a small land animal', () => {
		const seen = { opals: 0, animal: 0 };
		for (let world = 1; world <= 8; world++) {
			const { seed, at } = tilesOf(world, 'buried');
			const spawn = spawnPoint(seed);
			const first = at.map((pos) => findAt(seed, pos, spawn));
			expect(
				[...at]
					.reverse()
					.map((pos) => findAt(seed, pos, spawn))
					.reverse()
			).toEqual(first);
			first.forEach((find, i) => {
				const mirage = isMirage(seed, at[i]!);
				if (mirage) expect(find).toEqual({ what: 'opals', opals: MIRAGE_OPALS });
				if (mirage) return;
				seen[find.what]++;
				if (find.what === 'opals') expect(find.opals).toBe(FOUND_OPALS);
				else expect(ANIMALS.find((a) => a.id === find.speciesId)!.realms).toContain('land');
			});
			// Beside the first tent, an animal in every world.
			expect(findAt(seed, { x: 9, y: 8 }, spawn).what).toBe('animal');
			expect(at).toContainEqual({ x: 9, y: 8 });
		}
		expect(seen.opals).toBeGreaterThan(5);
		expect(seen.animal).toBeGreaterThan(20);
	});

	it('pays what the digging was simulated with: a raise needs a new simulation ([[PRODUCT]] §4)', () => {
		expect({ MIRAGE_OPALS, FOUND_OPALS }).toEqual({ MIRAGE_OPALS: 2, FOUND_OPALS: 1 });
	});

	it('is dug up from any side and from on top of it, and then it is gone', () => {
		const { seed, at } = tilesOf(2, 'buried');
		let faced = 0;
		for (const pos of at) {
			for (const dir of WAYS) {
				// On top of it, facing a cactus, a tree or a rock, Enter is for that.
				const ahead = step(pos, dir);
				const { kind } = tileAtWorld(seed, ahead.x, ahead.y);
				const taken = kind === 'cactus' || kind === 'tree' || kind === 'rock';
				if (taken) faced++;
				const want = taken ? null : kind === 'buried' ? ahead : pos;
				expect(buriedNear(seed, WorldEdits.none, pos, dir)).toEqual(want);
				const back = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;
				expect(buriedNear(seed, WorldEdits.none, step(pos, back[dir]), dir)).toEqual(pos);
			}
			expect(buriedNear(seed, WorldEdits.none.with(pos), pos, 'up')).toBeNull();
		}
		expect(faced).toBeGreaterThan(0);
	});
});

describe('what the server shares', () => {
	it('takes a cactus pulled up and a hole dug as clearings a kid can make, and quicksand as none', () => {
		for (const [kind, ok] of [
			['cactus', true],
			['buried', true],
			['quicksand', false]
		] as const) {
			const { seed, at } = tilesOf(3, kind);
			expect(at.length, kind).toBeGreaterThan(5);
			for (const pos of at) expect(canEverClear(seed, pos), kind).toBe(ok);
		}
	});
});

describe('a mirage', () => {
	it('shows whole from afar and not at all up close, and is gone once its spot is dug', () => {
		expect([0, 4, 6, 8, 20].map(mirageShows)).toEqual([0, 0, 0.5, 1, 1]);
		let found = 0;
		for (let world = 1; world <= 8; world++) {
			const { seed, at } = tilesOf(world, 'buried');
			for (const pos of at.filter((p) => isMirage(seed, p))) {
				found++;
				expect(nearestMirage(seed, WorldEdits.none, { x: pos.x + 3, y: pos.y }, 12)).toEqual(pos);
				expect(nearestMirage(seed, WorldEdits.none.with(pos), pos, 12)).not.toEqual(pos);
			}
		}
		expect(found).toBeGreaterThan(5);
		expect(nearestMirage(1, WorldEdits.none, { x: 0, y: 0 }, 30)).toBeNull();
	});
});

describe('the saddle', () => {
	it('carries a kid on exactly the leads the harness does, and on none without it', () => {
		for (const { id } of ANIMALS) {
			expect(canRide({ items: ['saddle'] }, id), id).toBe(carries(id));
			expect(canRide({ items: [] }, id), id).toBe(false);
		}
		expect(ANIMALS.filter((a) => a.carries && a.realms.includes('land')).length).toBeGreaterThan(8);
	});
});
