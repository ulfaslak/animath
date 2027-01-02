import { CHUNK_SIZE, type GridPos } from './types.js';

/**
 * The map's chart: the part of a world the player has seen with the map in
 * their pocket ([[PRODUCT]] §4 "The map"). The map shows the world as it is
 * wherever it is charted, and fog everywhere else.
 *
 * The chart is kept in **cells** of `CHART_CELL` × `CHART_CELL` tiles, 16 to
 * a chunk, so a chunk's chart is a 16-bit mask. Wherever the player stands,
 * every cell whose middle is within `CHART_RADIUS` tiles of them is charted
 * (`around`). Nothing is ever taken off a chart but by `trimmedAround`, which
 * keeps it within a budget.
 *
 * It is authority state, saved with the game (`SavedGame.charts`, one chart
 * per land and world) in a compact text form, a row of chunks to an entry:
 * `"cx,cy:"`, then the mask of chunk `(cx, cy)` as four hex digits, and of
 * `(cx + 1, cy)` after it, and so on along the row. A run of up to `GAP`
 * chunks with nothing charted inside a row is written as `0000`s, since
 * that costs less than a new entry; a longer one starts a new entry. Entries
 * are sorted by `cy`, then `cx`, and never start or end with an empty chunk.
 * The same cells always give the same text.
 *
 * Immutable: every change returns a new chart and leaves this one as it was,
 * and a change that charts nothing new returns the same chart.
 */

/** Tiles along a side of a cell: a chunk is `CHUNK_SIZE / CHART_CELL` cells a side. */
export const CHART_CELL = 4;

/**
 * How far round the player the map charts, in tiles. The round map in the
 * corner shows `CHART_RADIUS - CHART_CELL` tiles round them, a little more
 * than the screen does, and all of that is always charted (a cell is charted
 * when its middle is near enough, and a cell's middle is never further than
 * `CHART_CELL` from any of its tiles): it never shows fog round where the
 * player stands.
 */
export const CHART_RADIUS = 24;

/** Cells along a side of a chunk. */
const CELLS = CHUNK_SIZE / CHART_CELL;

/** An entry of the text form: its first chunk's coordinates, then a mask in hex for each chunk of its run. */
const ENTRY = /^(-?\d{1,15}),(-?\d{1,15}):((?:[0-9a-f]{4})+)$/;

/**
 * The most empty chunks in a row an entry spans with `0000`s rather than end
 * there: two cost 8 characters, a new entry's head (`"-12,-34:",`) about 11.
 */
const GAP = 2;

/** The largest chunk coordinate a chart holds: every tile of the chunk a safe integer. */
const MAX_CHUNK = Math.floor(Number.MAX_SAFE_INTEGER / CHUNK_SIZE) - 1;

const keyOf = (cx: number, cy: number): string => `${cx},${cy}`;

function isChunkCoordinate(c: number): boolean {
	return Number.isSafeInteger(c) && Math.abs(c) <= MAX_CHUNK;
}

/** A chunk's mask as the text form writes it: four hex digits. */
const hexOf = (mask: number): string => mask.toString(16).padStart(4, '0');

/**
 * The chunks a text form holds, each with its mask, or null when it is not
 * one: an array of entries (`ENTRY`), none starting or ending with an empty
 * chunk, every chunk of a run within reach (`MAX_CHUNK`), and no chunk
 * charted by two entries. Entries in any order.
 */
function readText(value: unknown): Map<string, number> | null {
	if (!Array.isArray(value)) return null;
	const chunks = new Map<string, number>();
	for (const entry of value as unknown[]) {
		const match = typeof entry === 'string' ? ENTRY.exec(entry) : null;
		if (!match) return null;
		// `+ 0` turns a "-0" into 0, so every chunk has one key.
		const cx = Number(match[1]) + 0;
		const cy = Number(match[2]) + 0;
		const hex = match[3]!;
		const run = hex.length / 4;
		if (!isChunkCoordinate(cx) || !isChunkCoordinate(cy) || !isChunkCoordinate(cx + run - 1)) {
			return null;
		}
		if (hex.startsWith('0000') || hex.endsWith('0000')) return null;
		for (let i = 0; i < run; i++) {
			const mask = parseInt(hex.slice(4 * i, 4 * i + 4), 16);
			if (mask === 0) continue;
			const key = keyOf(cx + i, cy);
			if (chunks.has(key)) return null;
			chunks.set(key, mask);
		}
	}
	return chunks;
}

/** Whether `value` is a chart's text form (`Chart.encode`): any order, but each chunk once. */
export function isChartText(value: unknown): value is string[] {
	return readText(value) !== null;
}

/**
 * The characters a row's entries take in the text form as JSON, each with
 * its quotes and the comma after it: `cxs` the row's chunks, sorted. The
 * whole text is one more than the rows' together (its brackets, less the
 * last comma), or 2 with nothing charted.
 */
function rowCost(cy: number, cxs: readonly number[]): number {
	// An entry's head past its `cx` (`,cy:`), its two quotes and its comma.
	const tail = String(cy).length + 2 + 2 + 1;
	let cost = 0;
	let start = 0;
	for (let i = 1; i <= cxs.length; i++) {
		if (i < cxs.length && cxs[i]! - cxs[i - 1]! - 1 <= GAP) continue;
		const first = cxs[start]!;
		cost += String(first).length + tail + 4 * (cxs[i - 1]! - first + 1);
		start = i;
	}
	return cost;
}

/** Where `value` goes in the sorted `list`: the first place whose number is not smaller. */
function placeOf(list: readonly number[], value: number): number {
	let lo = 0;
	let hi = list.length;
	while (lo < hi) {
		const mid = (lo + hi) >>> 1;
		if (list[mid]! < value) lo = mid + 1;
		else hi = mid;
	}
	return lo;
}

/** The text form of `chunks` (`Chart.encode`): runs along each row, rows from the top. */
function encodeChunks(chunks: ReadonlyMap<string, number>): string[] {
	const sorted = [...chunks.entries()]
		.map(([key, mask]) => {
			const [cx, cy] = key.split(',').map(Number) as [number, number];
			return { cx, cy, mask };
		})
		.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
	const out: string[] = [];
	let run: { cx: number; cy: number; last: number; hex: string } | null = null;
	for (const c of sorted) {
		if (run && c.cy === run.cy && c.cx - run.last - 1 <= GAP) {
			run.hex += '0000'.repeat(c.cx - run.last - 1) + hexOf(c.mask);
			run.last = c.cx;
			continue;
		}
		if (run) out.push(`${run.cx},${run.cy}:${run.hex}`);
		run = { cx: c.cx, cy: c.cy, last: c.cx, hex: hexOf(c.mask) };
	}
	if (run) out.push(`${run.cx},${run.cy}:${run.hex}`);
	return out;
}

/** A box of tiles, both ends included. */
export interface TileBox {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

export class Chart {
	/** Nothing charted. */
	static readonly none = new Chart(new Map());

	#text: readonly string[] | null = null;
	/**
	 * What the text form's length is worked out from, once asked for
	 * (`textLength`): each row's chunks, sorted (`cy` → its `cx`s), each
	 * row's cost (`rowCost`) and their sum. A chart grown from one that has
	 * them works out only the rows that grew (`along`): a step costs what
	 * its rows do, not what the whole chart does. Rows are shared between
	 * charts, never changed once made.
	 */
	#rows: Map<number, readonly number[]> | null = null;
	#costs: Map<number, number> | null = null;
	#sum = 0;

	private constructor(
		/** Each chunk with something charted, by `"cx,cy"`: its 16-bit mask, cell `cy * 4 + cx` its bit. */
		readonly chunks: ReadonlyMap<string, number>
	) {}

	/** The chart a text form holds (`isChartText`); throws for anything else. */
	static decode(text: readonly string[]): Chart {
		const chunks = readText(text);
		if (!chunks) throw new Error('Chart.decode: that is not a chart as text');
		return chunks.size === 0 ? Chart.none : new Chart(chunks);
	}

	/** Whether nothing is charted. */
	get empty(): boolean {
		return this.chunks.size === 0;
	}

	/** Whether the tile at `(x, y)` is charted: its cell is. */
	has(x: number, y: number): boolean {
		if (this.chunks.size === 0) return false;
		const cx = Math.floor(x / CHUNK_SIZE);
		const cy = Math.floor(y / CHUNK_SIZE);
		const mask = this.chunks.get(keyOf(cx, cy));
		if (mask === undefined) return false;
		const i = Math.floor((x - cx * CHUNK_SIZE) / CHART_CELL);
		const j = Math.floor((y - cy * CHUNK_SIZE) / CHART_CELL);
		return ((mask >>> (j * CELLS + i)) & 1) === 1;
	}

	/** Every chunk with something charted, its coordinates and mask, in no particular order. */
	*charted(): Generator<{ cx: number; cy: number; mask: number }> {
		for (const [key, mask] of this.chunks) {
			const [cx, cy] = key.split(',').map(Number) as [number, number];
			yield { cx, cy, mask };
		}
	}

	/** The mask of chunk `(cx, cy)`: 0 when nothing of it is charted. */
	maskOf(cx: number, cy: number): number {
		return this.chunks.get(keyOf(cx, cy)) ?? 0;
	}

	/**
	 * The chart with every cell charted whose middle is within `CHART_RADIUS`
	 * tiles of `pos` (a circle, measured from the middle of `pos`'s tile).
	 * The same chart when that charts nothing new, and when `pos` is so far
	 * out that no save could hold it.
	 */
	around(pos: GridPos): Chart {
		return this.along([pos]);
	}

	/** `around` every place in `places`, in one go: one new chart, or this one. */
	along(places: readonly GridPos[]): Chart {
		let grown: Map<string, number> | null = null;
		const added: { cx: number; cy: number }[] = [];
		const r2 = CHART_RADIUS * CHART_RADIUS;
		for (const pos of places) {
			if (!Number.isSafeInteger(pos.x) || !Number.isSafeInteger(pos.y)) continue;
			// The cells whose middle could be in reach: their rows and columns of cells.
			const i0 = Math.floor((pos.x - CHART_RADIUS) / CHART_CELL);
			const i1 = Math.floor((pos.x + CHART_RADIUS) / CHART_CELL);
			const j0 = Math.floor((pos.y - CHART_RADIUS) / CHART_CELL);
			const j1 = Math.floor((pos.y + CHART_RADIUS) / CHART_CELL);
			for (let j = j0; j <= j1; j++) {
				const dy = j * CHART_CELL + (CHART_CELL - 1) / 2 - pos.y;
				for (let i = i0; i <= i1; i++) {
					const dx = i * CHART_CELL + (CHART_CELL - 1) / 2 - pos.x;
					if (dx * dx + dy * dy > r2) continue;
					const cx = Math.floor(i / CELLS);
					const cy = Math.floor(j / CELLS);
					if (!isChunkCoordinate(cx) || !isChunkCoordinate(cy)) continue;
					const bit = 1 << ((j - cy * CELLS) * CELLS + (i - cx * CELLS));
					const key = keyOf(cx, cy);
					const mask = (grown ?? this.chunks).get(key) ?? 0;
					if (mask & bit) continue;
					grown ??= new Map(this.chunks);
					grown.set(key, (mask | bit) & 0xffff);
					if (mask === 0) added.push({ cx, cy });
				}
			}
		}
		if (!grown) return this;
		const next = new Chart(grown);
		next.#grownFrom(this, added);
		return next;
	}

	/** This chart's rows and their costs, from `before`'s with the chunks `added` (none of them in it). */
	#grownFrom(before: Chart, added: readonly { cx: number; cy: number }[]): void {
		if (!before.#rows || !before.#costs) return;
		const rows = new Map(before.#rows);
		const costs = new Map(before.#costs);
		const copied = new Set<number>();
		for (const { cx, cy } of added) {
			let row = rows.get(cy);
			if (!copied.has(cy)) {
				row = row ? [...row] : [];
				rows.set(cy, row);
				copied.add(cy);
			}
			const list = row as number[];
			list.splice(placeOf(list, cx), 0, cx);
		}
		let sum = before.#sum;
		for (const cy of copied) {
			const cost = rowCost(cy, rows.get(cy)!);
			sum += cost - (costs.get(cy) ?? 0);
			costs.set(cy, cost);
		}
		this.#rows = rows;
		this.#costs = costs;
		this.#sum = sum;
	}

	/**
	 * The entries of this chart (`encode`'s) for every chunk whose mask is not
	 * what it is in `before`: what grew since, each chunk with its whole mask.
	 * `before.with(this.since(before))` is this chart again when this chart
	 * only grew from `before`.
	 */
	since(before: Chart): string[] {
		const changed = new Map<string, number>();
		for (const [key, mask] of this.chunks) {
			if (before.chunks.get(key) !== mask) changed.set(key, mask);
		}
		return encodeChunks(changed);
	}

	/**
	 * This chart with the cells of `entries` charted too (a chart's text form,
	 * as `since` gives it): both together. The same chart when they add nothing.
	 */
	with(entries: readonly string[]): Chart {
		const more = Chart.decode(entries);
		let grown: Map<string, number> | null = null;
		for (const [key, mask] of more.chunks) {
			const old = this.chunks.get(key) ?? 0;
			if ((old | mask) === old) continue;
			grown ??= new Map(this.chunks);
			grown.set(key, old | mask);
		}
		return grown ? new Chart(grown) : this;
	}

	/** The chunks with anything charted. */
	chunkRefs(): { cx: number; cy: number }[] {
		return [...this.chunks.keys()].map((key) => {
			const [cx, cy] = key.split(',').map(Number) as [number, number];
			return { cx, cy };
		});
	}

	/**
	 * The tiles of every chunk with anything charted, as one box: what the
	 * whole map shows. Null when nothing is charted.
	 */
	bounds(): TileBox | null {
		if (this.chunks.size === 0) return null;
		let x0 = Infinity;
		let y0 = Infinity;
		let x1 = -Infinity;
		let y1 = -Infinity;
		for (const [key, mask] of this.chunks) {
			const [cx, cy] = key.split(',').map(Number) as [number, number];
			for (let bit = 0; bit < CELLS * CELLS; bit++) {
				if (((mask >>> bit) & 1) === 0) continue;
				const x = cx * CHUNK_SIZE + (bit % CELLS) * CHART_CELL;
				const y = cy * CHUNK_SIZE + Math.floor(bit / CELLS) * CHART_CELL;
				x0 = Math.min(x0, x);
				y0 = Math.min(y0, y);
				x1 = Math.max(x1, x + CHART_CELL - 1);
				y1 = Math.max(y1, y + CHART_CELL - 1);
			}
		}
		return { x0, y0, x1, y1 };
	}

	/**
	 * The chart within `budget` characters of text (as JSON): past it, the
	 * chunks farthest from `near` are forgotten, farthest first, until it is
	 * within `target` (the budget unless smaller), so what is round the
	 * player stays. The same chart when it fits.
	 */
	trimmedAround(near: GridPos, budget: number, target = budget): Chart {
		if (this.textLength <= budget) return this;
		const goal = Math.min(budget, target);
		const hx = Math.floor(near.x / CHUNK_SIZE);
		const hy = Math.floor(near.y / CHUNK_SIZE);
		const far = [...this.charted()]
			.map(({ cx, cy }) => ({ cx, cy, distance: (cx - hx) ** 2 + (cy - hy) ** 2 }))
			.sort((a, b) => b.distance - a.distance || b.cy - a.cy || b.cx - a.cx);
		// Each row's chunks along it, each with its place in `far`: the length without the
		// `n` farthest is worked out from these alone, never a chart made to measure it.
		const rows = new Map<number, { cx: number; rank: number }[]>();
		far.forEach(({ cx, cy }, rank) => {
			const row = rows.get(cy);
			if (row) row.push({ cx, rank });
			else rows.set(cy, [{ cx, rank }]);
		});
		for (const row of rows.values()) row.sort((a, b) => a.cx - b.cx);
		const lengthWithout = (n: number): number => {
			let sum = 0;
			for (const [cy, row] of rows) {
				const cxs: number[] = [];
				for (const c of row) if (c.rank >= n) cxs.push(c.cx);
				if (cxs.length > 0) sum += rowCost(cy, cxs);
			}
			return n >= far.length ? 2 : 1 + sum;
		};
		// The fewest of the farthest to forget, found by halving: forgetting none is too long,
		// forgetting all fits. (A chunk inside a run frees nothing, its place kept by `0000`, so
		// the length is not quite monotone; what is returned fits all the same.)
		let long = 0;
		let fits = far.length;
		while (fits - long > 1) {
			const n = (long + fits) >>> 1;
			if (lengthWithout(n) <= goal) fits = n;
			else long = n;
		}
		if (fits >= far.length) return Chart.none;
		const chunks = new Map(this.chunks);
		for (let i = 0; i < fits; i++) chunks.delete(keyOf(far[i]!.cx, far[i]!.cy));
		return new Chart(chunks);
	}

	/** The text form: a `"cx,cy:masks"` entry for each run of chunks along a row, sorted by `cy`, then `cx`. */
	encode(): readonly string[] {
		this.#text ??= Object.freeze(encodeChunks(this.chunks));
		return this.#text;
	}

	/** The characters the text form takes as JSON: what a save spends on it. */
	get textLength(): number {
		if (!this.#rows) {
			const rows = new Map<number, number[]>();
			for (const { cx, cy } of this.charted()) {
				const row = rows.get(cy);
				if (row) row.push(cx);
				else rows.set(cy, [cx]);
			}
			const costs = new Map<number, number>();
			let sum = 0;
			for (const [cy, row] of rows) {
				row.sort((a, b) => a - b);
				const cost = rowCost(cy, row);
				costs.set(cy, cost);
				sum += cost;
			}
			this.#rows = rows;
			this.#costs = costs;
			this.#sum = sum;
		}
		return this.chunks.size === 0 ? 2 : 1 + this.#sum;
	}
}

/**
 * A world's chart as a save holds it: the land and the world number it
 * belongs to, and its cells in `Chart`'s text form. `land` is any land's id,
 * one this build lacks too, so a newer build's chart is written back as it
 * came. Only these three fields are kept: a build that adds one, or writes
 * the cells another way, bumps the save's version.
 */
export interface ChartStay {
	land: string;
	world: number;
	cells: readonly string[];
}

/** How many worlds' charts a game keeps, the one the player is in among them. */
export const MAX_CHARTS = 100;

/**
 * The most characters all the charts of a game may take in a save together,
 * as JSON: 1,300 to 2,000 chunks of a land walked round (4 to 6 characters a
 * chunk), 340,000 to 510,000 tiles seen: 26 minutes of walking straight into new
 * ground, 36 of covering it row by row, and a kid wandering about hardly
 * ever. Past it the charts of the worlds left longest ago are forgotten
 * first, then the far edges of the world the player is in.
 *
 * It is what is left of the 64 KiB a browser lets the save sent as a page
 * closes carry ([[INVARIANTS]] § Saving) once everything else is at its
 * fullest with six animals a land, named in the widest letters: `EDITS_BUDGET`'s
 * 24,000 characters, the worlds each land remembers (about 6,200 each),
 * the land left behind's party, every badge (about 5,300), the book's four
 * lists of every species (about 4,900), a battle and its party, the puzzle
 * record by difficulty (about 3,000) and the rest come to about 55,000
 * bytes, so with these 8,000 such a save stays about 2,000 under it
 * (`account.test.ts`). A party has no cap ([[DEFERRED]]).
 */
export const CHARTS_BUDGET = 8_000;

/**
 * What the world the player is in is cut back to once it alone passes the
 * budget: a tenth less, so a kid walking on at the edge of it is not cut
 * back at every step.
 */
const TRIMMED_TO = Math.floor(CHARTS_BUDGET * 0.9);

/** The characters a chart's cells take in a save, its land and number too, and a comma. */
function stayLength(land: string, world: number, cellsLength: number): number {
	return JSON.stringify({ land, world, cells: [] }).length - 2 + cellsLength + 1;
}

/** `stayLength` of a chart kept for another world, worked out once (a stay is never changed). */
const STAY_LENGTHS = new WeakMap<ChartStay, number>();
function keptLength(stay: ChartStay): number {
	let length = STAY_LENGTHS.get(stay);
	if (length === undefined) {
		length = stayLength(stay.land, stay.world, JSON.stringify(stay.cells).length);
		STAY_LENGTHS.set(stay, length);
	}
	return length;
}

/**
 * The charts to keep: `chart`, the chart of the world the player is in
 * (`land`, `world`), cut back round `near` to a tenth under the budget
 * when it alone passes it, then `others` (the other worlds' charts, the one left most
 * recently first) in order up to the first that does not fit beside them,
 * at most `MAX_CHARTS` in all: the worlds left longest ago are the ones
 * forgotten. `others` never holds the world the player is in: one that does
 * is left out. The same `others` array when everything fits.
 */
export function fitCharts(
	place: { land: string; world: number; chart: Chart; near: GridPos },
	others: readonly ChartStay[]
): { chart: Chart; others: readonly ChartStay[] } {
	const chart = place.chart.trimmedAround(place.near, CHARTS_BUDGET - 64, TRIMMED_TO);
	let room =
		CHARTS_BUDGET - (chart.empty ? 0 : stayLength(place.land, place.world, chart.textLength));
	const kept: ChartStay[] = [];
	for (const stay of others) {
		if (stay.land === place.land && stay.world === place.world) continue;
		if (stay.cells.length === 0) continue;
		if (kept.length >= MAX_CHARTS - 1) break;
		const length = keptLength(stay);
		// The first that does not fit, and every older one with it: the latest left are kept.
		if (length > room) break;
		room -= length;
		kept.push(stay);
	}
	const same = kept.length === others.length;
	return { chart, others: same ? others : kept };
}

/**
 * Going from one world to another (another number, or another land): the
 * chart left behind joins the others, most recent first, and the chart of
 * the world reached comes out of them (nothing charted on a first visit).
 */
export function swapCharts(
	from: { land: string; world: number; chart: Chart },
	to: { land: string; world: number },
	others: readonly ChartStay[]
): { chart: Chart; others: ChartStay[] } {
	const there = others.find((s) => s.land === to.land && s.world === to.world);
	const rest = others.filter(
		(s) =>
			!(s.land === to.land && s.world === to.world) &&
			!(s.land === from.land && s.world === from.world)
	);
	const left: ChartStay[] = from.chart.empty
		? []
		: [{ land: from.land, world: from.world, cells: [...from.chart.encode()] }];
	return {
		chart: there && isChartText(there.cells) ? Chart.decode(there.cells) : Chart.none,
		others: [...left, ...rest]
	};
}
