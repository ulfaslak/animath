import { describe, expect, it } from 'vitest';
import {
	CHEST_CHANCES,
	MAX_CHEST_MARKS,
	chestEntry,
	chestFate,
	chestsAwaiting,
	chestsOwed,
	chestsSpent,
	markChest,
	readChestMark,
	type ChestFate,
	type ChestRef
} from '../src/chests/marks.js';
import { chestPuzzle } from '../src/chests/puzzle.js';
import { applyChestIntent, chestAhead, startChestVisit } from '../src/chests/visit.js';
import { landSeed, type LandId } from '../src/lands/ids.js';
import {
	chestCell,
	chestsInBox,
	isChestSpot,
	seekChests,
	knownChestsInBox
} from '../src/world/chests.js';
import { WorldEdits, chestKey, editedChunk, editedTileAt } from '../src/world/edits.js';
import { isLandable } from '../src/world/flight.js';
import { tileAtWorld } from '../src/world/generate.js';
import { TENT_LATTICE } from '../src/world/lattice.js';
import { moveFrom } from '../src/world/slide.js';
import { seekSpawn, spawnPoint } from '../src/world/spawn.js';
import { nearestTent } from '../src/world/tents.js';
import { CHUNK_SIZE, isIce, isWalkable, type GridPos } from '../src/world/types.js';

const LANDS: LandId[] = ['nordland', 'arctic'];
/** The chests of `cells` × `cells` cells round the origin, and that ground's tiles. */
function sample(seed: number, cells: number): { chests: GridPos[]; tiles: number } {
	const half = (chestCell(seed) * cells) / 2;
	const box = { x0: -half, y0: -half, x1: half - 1, y1: half - 1 };
	return { chests: chestsInBox(seed, box), tiles: (2 * half) ** 2 };
}

describe('where treasure chests stand', () => {
	it('about 20 times as rare as tents, in both lands', { timeout: 120_000 }, () => {
		for (const land of LANDS) {
			let tents = 0;
			let ground = 0;
			let chests = 0;
			let searched = 0;
			for (const world of [1, 42, 977]) {
				const seed = landSeed(land, world);
				const { everyX, atX, everyY, atY } = TENT_LATTICE;
				for (let i = -30; i < 30; i++) {
					for (let j = -30; j < 30; j++) {
						if (tileAtWorld(seed, atX + i * everyX, atY + j * everyY).kind === 'tent') tents++;
						ground += everyX * everyY;
					}
				}
				const found = sample(seed, 2);
				chests += found.chests.length;
				searched += found.tiles;
			}
			const rarer = searched / chests / (ground / tents);
			expect(rarer).toBeGreaterThan(18);
			expect(rarer).toBeLessThan(22);
		}
	});

	it('stay where a build has put them: an opened chest is remembered by its tile', () => {
		expect(LANDS.map((land) => sample(landSeed(land, 42), 2).chests)).toMatchInlineSnapshot(`
			[
			  [
			    {
			      "x": -100,
			      "y": -227,
			    },
			    {
			      "x": 130,
			      "y": -89,
			    },
			    {
			      "x": -110,
			      "y": 33,
			    },
			    {
			      "x": 85,
			      "y": 100,
			    },
			  ],
			  [
			    {
			      "x": -39,
			      "y": -78,
			    },
			    {
			      "x": 61,
			      "y": -31,
			    },
			    {
			      "x": -64,
			      "y": 88,
			    },
			    {
			      "x": 40,
			      "y": 90,
			    },
			  ],
			]
		`);
	});

	it(
		'on plain ground with walkable ground all round, a druid a walk away',
		{ timeout: 120_000 },
		() => {
			for (const land of LANDS) {
				const seed = landSeed(land, 7);
				for (const { x, y } of sample(seed, 2).chests) {
					expect(isChestSpot(seed, x, y)).toBe(true);
					expect(['grass', 'snow']).toContain(tileAtWorld(seed, x, y).kind);
					for (let dy = -1; dy <= 1; dy++) {
						for (let dx = -1; dx <= 1; dx++) {
							const { kind } = tileAtWorld(seed, x + dx, y + dy);
							expect(isWalkable(kind) && !isIce(kind)).toBe(true);
						}
					}
					expect(nearestTent(seed, { x: x + 1, y }, 400)).not.toBeNull();
				}
			}
		}
	);

	it('the search spread over many frames finds what the search in one go finds', () => {
		const seed = landSeed('arctic', 5);
		const box = { x0: 0, y0: 0, x1: 180, y1: 90 };
		let looks = 0;
		while (!seekChests(seed, box, 1)) looks++;
		expect(looks).toBeGreaterThan(2);
		expect(knownChestsInBox(seed, box)).toEqual(chestsInBox(seed, box));
	});

	it('the search for the spawn a chest keeps clear of stops as often, and finds the same spawn', () => {
		// A server runs it for a world nobody was in yet, with others to answer meanwhile (#288's
		// second review: a fifth of a second in one go).
		for (const land of LANDS) {
			const seed = landSeed(land, 7331);
			const search = seekSpawn(seed);
			let stops = 0;
			let next = search.next();
			for (; !next.done; next = search.next()) stops++;
			expect(stops).toBeGreaterThan(5);
			expect(next.value).toEqual(spawnPoint(seed));
		}
	});
});

describe('the world with its chests', () => {
	const seed = landSeed('nordland', 42);
	const at = sample(seed, 2).chests[0]!;
	const edits = WorldEdits.none.withChests(new Set());
	const kind = (e: WorldEdits) => editedTileAt(seed, e, at.x, at.y).kind;

	it('a chest is a solid tile of the overlay, and the seeded world never knew', () => {
		expect(kind(edits)).toBe('chest');
		expect(kind(WorldEdits.none)).toBe('grass');
		expect(tileAtWorld(seed, at.x, at.y).kind).toBe('grass');
		const [cx, cy] = [Math.floor(at.x / CHUNK_SIZE), Math.floor(at.y / CHUNK_SIZE)];
		const kinds = editedChunk(seed, edits, cx, cy).tiles.filter((t) => t.kind === 'chest');
		expect(kinds).toHaveLength(1);
		expect(moveFrom(seed, edits, { x: at.x - 1, y: at.y }, 'right')).toBeNull();
		expect(isLandable(seed, 'chest', { items: ['axe', 'pickaxe', 'boat'] })).toBe(false);
		expect(chestAhead(seed, edits, { x: at.x, y: at.y + 1 }, 'up')).toEqual(at);
		expect(chestAhead(seed, edits, { x: at.x, y: at.y + 1 }, 'down')).toBeNull();
	});

	it('a gone chest is ground, and the chests stay through every change of what is cleared', () => {
		expect(kind(edits.withChests(new Set([chestKey(at.x, at.y)])))).toBe('grass');
		const far = { x: at.x + 40, y: at.y };
		const chunk = [{ cx: Math.floor(far.x / CHUNK_SIZE), cy: Math.floor(far.y / CHUNK_SIZE) }];
		const cleared = edits.with(far);
		for (const e of [
			cleared,
			cleared.without(chunk),
			cleared.minus(WorldEdits.none.with(far)),
			edits.union(WorldEdits.none.with(far)),
			edits.replaced(chunk, WorldEdits.none.with(far).encode()),
			cleared.trimmedAround(at, 10).edits
		]) {
			expect(kind(e)).toBe('chest');
		}
		expect(cleared.encode()).toEqual(WorldEdits.none.with(far).encode());
	});
});

describe('what a save remembers of the chests', () => {
	const ref: ChestRef = { land: 'arctic', world: 42, x: -120, y: 7 };
	const fates: ChestFate[] = [
		{ state: 'trying', left: 2, puzzle: { kind: 'mul', difficulty: 6, seed: 4294967295 } },
		{ state: 'solved', seed: 12 },
		{ state: 'owed' },
		{ state: 'opened' },
		{ state: 'gone' }
	];

	it('reads back every mark it writes', () => {
		for (const fate of fates) {
			expect(readChestMark(chestEntry({ ref, fate }))).toEqual({ ref, fate });
			expect(chestFate(markChest([], ref, fate), ref)).toEqual(fate);
		}
	});

	it('reads junk and a later build’s entry as nothing, and keeps it', () => {
		for (const entry of [
			'',
			'arctic:42:1,2',
			'arctic:0:1,2:gone',
			'jungle:42:1,2:gone',
			'arctic:42:1,2:9.mul.6.1',
			'arctic:42:1,2:2.mul.11.1',
			'arctic:42:1,2:2.chess.3.1',
			'arctic:42:1,2:buried'
		]) {
			expect(readChestMark(entry)).toBeNull();
			expect(markChest([entry], ref, { state: 'gone' })).toHaveLength(2);
		}
	});

	it('one mark a chest, the spent ones of this land and world told apart', () => {
		let marks: string[] = [];
		for (const fate of fates) marks = markChest(marks, ref, fate);
		expect(marks).toHaveLength(1);
		const other = { ...ref, x: 5 };
		marks = markChest(marks, other, fates[0]!);
		marks = markChest(marks, { ...ref, world: 43 }, { state: 'owed' });
		marks = markChest(marks, { ...ref, world: 44 }, { state: 'solved', seed: 1 });
		expect(chestsSpent(marks, 'arctic', 42)).toEqual([ref]);
		expect(chestsOwed(marks)).toEqual([{ ...ref, world: 43 }]);
		expect(chestsAwaiting(marks)).toEqual([{ ...ref, world: 44 }]);
	});

	it('past the most marks, forgets opened ones first', () => {
		let marks = markChest([], ref, fates[0]!);
		marks = markChest(marks, { ...ref, x: 1 }, { state: 'gone' });
		marks = markChest(marks, { ...ref, x: 2 }, { state: 'owed' });
		for (let i = 0; i < MAX_CHEST_MARKS + 10; i++) {
			marks = markChest(marks, { ...ref, x: 100 + i }, { state: 'opened' });
		}
		expect(marks).toHaveLength(MAX_CHEST_MARKS);
		expect(chestFate(marks, ref)).toEqual(fates[0]);
		expect(chestFate(marks, { ...ref, x: 1 })).toEqual({ state: 'gone' });
		expect(chestFate(marks, { ...ref, x: 2 })).toEqual({ state: 'owed' });
	});
});

describe('a save full of marks', () => {
	const at = (x: number): ChestRef => ({ land: 'nordland', world: 1, x, y: 0 });
	const trying: ChestFate = {
		state: 'trying',
		left: 1,
		puzzle: { kind: 'mul', difficulty: 3, seed: 1 }
	};

	it('never forgets the newest, nor one the server is still to hear of', () => {
		let marks = markChest([], at(-1), { state: 'owed' });
		for (let i = 0; i < MAX_CHEST_MARKS + 5; i++) marks = markChest(marks, at(i), trying);
		marks = markChest(marks, at(999), { state: 'gone' });
		expect(marks).toHaveLength(MAX_CHEST_MARKS);
		expect(chestFate(marks, at(999))).toEqual({ state: 'gone' });
		expect(chestFate(marks, at(-1))).toEqual({ state: 'owed' });
		expect(chestFate(marks, at(0))).toBeNull();
	});
});

describe('a visit to a chest', () => {
	const chest: ChestRef = { land: 'nordland', world: 1, x: 3, y: 4 };
	const wrong = (answer: number) => ({ type: 'answer' as const, input: String(answer + 1) });

	it('asks one puzzle, with three chances, and is over after the third miss', () => {
		let state = startChestVisit(chest, null, 99, {});
		const { puzzle } = state;
		for (let left = CHEST_CHANCES - 1; left >= 0; left--) {
			const step = applyChestIntent(state, wrong(puzzle.answer));
			expect(step.events).toMatchObject([{ correct: false, left }]);
			state = step.state;
			expect(state.puzzle).toBe(puzzle);
			expect(state.phase).toBe(left > 0 ? 'solving' : 'ended');
		}
		expect(applyChestIntent(state, wrong(0)).state).toBe(state);
	});

	it('a right answer solves it, and nothing after it counts', () => {
		const state = startChestVisit(chest, null, 5, {});
		const solved = applyChestIntent(state, {
			type: 'answer',
			input: String(state.puzzle.answer)
		}).state;
		expect(solved.phase).toBe('solved');
		expect(applyChestIntent(solved, { type: 'leave' }).state).toBe(solved);
	});

	it('back at a chest tried before: the same puzzle and the chances left, whatever the kid learned', () => {
		const first = startChestVisit(chest, null, 5, {});
		const again = startChestVisit(chest, { state: 'trying', left: 1, puzzle: first.drawn }, 6, {
			mul: { tried: 9, right: 9, recent: '' }
		});
		expect(again.puzzle).toEqual(first.puzzle);
		expect(again.puzzle).toEqual(chestPuzzle(first.drawn));
		expect(again.left).toBe(1);
	});

	it("a first visit asks another puzzle than the last chest's; a chest tried before asks its own all the same", () => {
		for (let seed = 0; seed < 300; seed++) {
			const first = startChestVisit(chest, null, seed, {});
			const last = first.puzzle.prompt;
			expect(startChestVisit(chest, null, seed, {}, 'another')).toEqual(first);
			expect(startChestVisit(chest, null, seed, {}, last).puzzle.prompt).not.toBe(last);
			const fate = { state: 'trying', left: 2, puzzle: first.drawn } as const;
			expect(startChestVisit(chest, fate, seed, {}, last).puzzle).toEqual(first.puzzle);
		}
	});

	it('junk changes nothing', () => {
		const state = startChestVisit(chest, null, 5, {});
		for (const junk of [null, undefined, {}, { type: 'answer' }, { type: 'answer', input: 4 }]) {
			expect(applyChestIntent(state, junk as never)).toEqual({ state, events: [] });
		}
	});
});
