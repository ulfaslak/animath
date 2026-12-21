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
 * per land and world) in a compact text form: one entry per chunk,
 * `"cx,cy:"` and the mask as four hex digits, the entries sorted by `cy`,
 * then `cx`, and never a chunk with nothing charted. The same cells always
 * give the same text.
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

/** An entry of the text form: the chunk's coordinates and its mask in hex. */
const ENTRY = /^(-?\d{1,15}),(-?\d{1,15}):([0-9a-f]{4})$/;

/** The largest chunk coordinate a chart holds: every tile of the chunk a safe integer. */
const MAX_CHUNK = Math.floor(Number.MAX_SAFE_INTEGER / CHUNK_SIZE) - 1;

const keyOf = (cx: number, cy: number): string => `${cx},${cy}`;

function isChunkCoordinate(c: number): boolean {
	return Number.isSafeInteger(c) && Math.abs(c) <= MAX_CHUNK;
}

/** A chunk and the cells of it charted, as the text form holds it. */
function entryOf(cx: number, cy: number, mask: number): string {
	return `${cx},${cy}:${mask.toString(16).padStart(4, '0')}`;
}

/** Whether `value` is a chart's text form (`Chart.encode`): any order, but each chunk once and none empty. */
export function isChartText(value: unknown): value is string[] {
	if (!Array.isArray(value)) return false;
	const seen = new Set<string>();
	for (const entry of value as unknown[]) {
		const match = typeof entry === 'string' ? ENTRY.exec(entry) : null;
		if (!match) return false;
		const cx = Number(match[1]) + 0;
		const cy = Number(match[2]) + 0;
		if (!isChunkCoordinate(cx) || !isChunkCoordinate(cy)) return false;
		if (parseInt(match[3]!, 16) === 0) return false;
		const key = keyOf(cx, cy);
		if (seen.has(key)) return false;
		seen.add(key);
	}
	return true;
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
	#textLength = -1;

	private constructor(
		/** Each chunk with something charted, by `"cx,cy"`: its 16-bit mask, cell `cy * 4 + cx` its bit. */
		readonly chunks: ReadonlyMap<string, number>
	) {}

	/** The chart a text form holds (`isChartText`); throws for anything else. */
	static decode(text: readonly string[]): Chart {
		if (!isChartText(text)) throw new Error('Chart.decode: that is not a chart as text');
		if (text.length === 0) return Chart.none;
		const chunks = new Map<string, number>();
		for (const entry of text) {
			const [, x, y, hex] = ENTRY.exec(entry)!;
			// `+ 0` turns a "-0" into 0, so every chunk has one key.
			chunks.set(keyOf(Number(x) + 0, Number(y) + 0), parseInt(hex!, 16));
		}
		return new Chart(chunks);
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
				}
			}
		}
		return grown ? new Chart(grown) : this;
	}

	/**
	 * The entries of this chart (`encode`'s) for every chunk whose mask is not
	 * what it is in `before`: what grew since, each chunk with its whole mask.
	 * `before.with(this.since(before))` is this chart again when this chart
	 * only grew from `before`.
	 */
	since(before: Chart): string[] {
		const out: { cx: number; cy: number; mask: number }[] = [];
		for (const [key, mask] of this.chunks) {
			if (before.chunks.get(key) === mask) continue;
			const [cx, cy] = key.split(',').map(Number) as [number, number];
			out.push({ cx, cy, mask });
		}
		return out.sort((a, b) => a.cy - b.cy || a.cx - b.cx).map((c) => entryOf(c.cx, c.cy, c.mask));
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
	 * chunks farthest from `near` are forgotten, farthest first, so what is
	 * round the player stays. The same chart when it fits.
	 */
	trimmedAround(near: GridPos, budget: number): Chart {
		if (this.textLength <= budget) return this;
		const hx = Math.floor(near.x / CHUNK_SIZE);
		const hy = Math.floor(near.y / CHUNK_SIZE);
		const far = [...this.chunks.entries()]
			.map(([key, mask]) => {
				const [cx, cy] = key.split(',').map(Number) as [number, number];
				const distance = (cx - hx) ** 2 + (cy - hy) ** 2;
				return { key, distance, length: entryOf(cx, cy, mask).length + 3, cx, cy };
			})
			.sort((a, b) => b.distance - a.distance || b.cy - a.cy || b.cx - a.cx);
		const chunks = new Map(this.chunks);
		let length = this.textLength;
		for (const chunk of far) {
			if (length <= budget) break;
			chunks.delete(chunk.key);
			length -= chunk.length;
		}
		return chunks.size === 0 ? Chart.none : new Chart(chunks);
	}

	/** The text form: one `"cx,cy:mask"` entry per chunk, sorted by `cy`, then `cx`. */
	encode(): readonly string[] {
		if (this.#text) return this.#text;
		const entries = [...this.chunks.entries()]
			.map(([key, mask]) => {
				const [cx, cy] = key.split(',').map(Number) as [number, number];
				return { cx, cy, mask };
			})
			.sort((a, b) => a.cy - b.cy || a.cx - b.cx)
			.map((c) => entryOf(c.cx, c.cy, c.mask));
		this.#text = Object.freeze(entries);
		return this.#text;
	}

	/** The characters the text form takes as JSON: what a save spends on it. */
	get textLength(): number {
		if (this.#textLength < 0) this.#textLength = JSON.stringify(this.encode()).length;
		return this.#textLength;
	}
}

/**
 * A world's chart as a save holds it: the land and the world number it
 * belongs to, and its cells in `Chart`'s text form. `land` is any land's id,
 * one this build lacks too, so a newer build's chart is written back as it
 * came.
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
 * as JSON: about 4,000 chunks, a million tiles seen. Past it the charts of
 * the worlds left longest ago are forgotten first, then the far edges of the
 * world the player is in.
 */
export const CHARTS_BUDGET = 60_000;

/** The characters a chart's cells take in a save, its land and number too. */
function stayLength(stay: ChartStay): number {
	return JSON.stringify(stay).length + 1;
}

/**
 * The charts to keep: `chart`, the chart of the world the player is in
 * (`land`, `world`), cut back round `near` to the budget when it alone
 * passes it, then `others` (the other worlds' charts, the one left most
 * recently first) in order while they fit beside it, at most `MAX_CHARTS`
 * in all. `others` never holds the world the player is in: one that does is
 * left out. The same `others` array when everything fits.
 */
export function fitCharts(
	place: { land: string; world: number; chart: Chart; near: GridPos },
	others: readonly ChartStay[]
): { chart: Chart; others: readonly ChartStay[] } {
	const chart = place.chart.trimmedAround(place.near, CHARTS_BUDGET - 64);
	let room =
		CHARTS_BUDGET -
		(chart.empty ? 0 : stayLength({ land: place.land, world: place.world, cells: chart.encode() }));
	const kept: ChartStay[] = [];
	for (const stay of others) {
		if (stay.land === place.land && stay.world === place.world) continue;
		if (stay.cells.length === 0 || kept.length >= MAX_CHARTS - 1) continue;
		const length = stayLength(stay);
		if (length > room) continue;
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
