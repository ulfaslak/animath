import { describe, expect, it } from 'vitest';
import {
	CHARTS_BUDGET,
	CHART_CELL,
	CHART_RADIUS,
	CHUNK_SIZE,
	Chart,
	MAX_CHARTS,
	Rng,
	fitCharts,
	isChartText,
	swapCharts,
	type ChartStay,
	type GridPos
} from '../src/index.js';

/** A walk of `n` steps from `from`, each one tile up, down, left or right, drawn from `seed`. */
function walk(seed: number, n: number, from: GridPos = { x: 0, y: 0 }): GridPos[] {
	const rng = new Rng(seed);
	const out: GridPos[] = [];
	let { x, y } = from;
	for (let i = 0; i < n; i++) {
		const d = rng.int(0, 3);
		if (d === 0) x++;
		else if (d === 1) x--;
		else if (d === 2) y++;
		else y--;
		out.push({ x, y });
	}
	return out;
}

/** The middle of the cell tile `(x, y)` is in. */
function cellMiddle(x: number, y: number): GridPos {
	const at = (v: number) => Math.floor(v / CHART_CELL) * CHART_CELL + (CHART_CELL - 1) / 2;
	return { x: at(x), y: at(y) };
}

describe('the chart', () => {
	it('charts exactly the cells whose middle is within reach of where the player stood, at every place of 25 walks', () => {
		const bad: string[] = [];
		for (let seed = 1; seed <= 25; seed++) {
			const places = walk(seed, 60, { x: seed * 37 - 400, y: 200 - seed * 23 });
			const chart = places.reduce((c, p) => c.around(p), Chart.none);
			const box = chart.bounds()!;
			for (let y = box.y0 - CHART_CELL; y <= box.y1 + CHART_CELL; y++) {
				for (let x = box.x0 - CHART_CELL; x <= box.x1 + CHART_CELL; x++) {
					const m = cellMiddle(x, y);
					const want = places.some(
						(p) => (m.x - p.x) ** 2 + (m.y - p.y) ** 2 <= CHART_RADIUS * CHART_RADIUS
					);
					if (chart.has(x, y) !== want) bad.push(`seed ${seed} at ${x},${y}`);
				}
			}
		}
		expect(bad.slice(0, 20)).toEqual([]);
	});

	it('only grows: a place charted stays charted, and charting a place again changes nothing', () => {
		for (let seed = 1; seed <= 10; seed++) {
			let chart = Chart.none;
			for (const p of walk(seed, 80)) {
				const next = chart.around(p);
				for (const [key, mask] of chart.chunks) {
					expect((next.chunks.get(key)! & mask) === mask, key).toBe(true);
				}
				expect(next.around(p)).toBe(next);
				chart = next;
			}
		}
	});

	it('charts every tile within the round map of where the player stands, so the corner never shows fog', () => {
		const chart = Chart.none.around({ x: 5, y: -7 });
		// The round map shows a disc of CHART_RADIUS tiles less the width of a cell's half-diagonal.
		const sure = CHART_RADIUS - CHART_CELL;
		for (let dy = -sure; dy <= sure; dy++) {
			for (let dx = -sure; dx <= sure; dx++) {
				if (dx * dx + dy * dy > sure * sure) continue;
				expect(chart.has(5 + dx, -7 + dy), `${dx},${dy}`).toBe(true);
			}
		}
		expect(chart.has(5 + CHART_RADIUS + CHART_CELL, -7)).toBe(false);
	});

	it('reads back from its text exactly, which is the same for the same cells however they were charted', () => {
		for (let seed = 1; seed <= 25; seed++) {
			const places = walk(seed, 50, { x: -seed * 100, y: seed * 50 });
			const one = places.reduce((c, p) => c.around(p), Chart.none);
			const all = Chart.none.along([...places].reverse());
			expect(all.encode()).toEqual(one.encode());
			expect(isChartText(one.encode())).toBe(true);
			const back = Chart.decode(one.encode());
			expect(back.encode()).toEqual(one.encode());
			expect([...back.chunks]).toEqual(expect.arrayContaining([...one.chunks]));
		}
	});

	it('tells what grew, so a page that hears it has the same chart', () => {
		for (let seed = 1; seed <= 10; seed++) {
			let chart = Chart.none;
			let heard = Chart.none;
			for (const p of walk(seed, 100)) {
				const next = chart.around(p);
				heard = heard.with(next.since(chart));
				chart = next;
				expect(heard.encode()).toEqual(chart.encode());
			}
		}
	});

	it('takes only well-formed text: a chunk once, masks of four hex digits, runs that start and end charted', () => {
		expect(isChartText([])).toBe(true);
		expect(isChartText(['0,0:ffff', '-3,12:0001'])).toBe(true);
		// A run along the row, empty chunks inside it, but none at its ends.
		expect(isChartText(['-1,5:ffff00000001'])).toBe(true);
		expect(isChartText(['0,0:0000ffff'])).toBe(false);
		expect(isChartText(['0,0:ffff0000'])).toBe(false);
		expect(isChartText(['0,0:ffffff'])).toBe(false);
		// Two runs over one chunk, though one of them has nothing there.
		expect(isChartText(['0,0:ffff0001', '1,0:0002'])).toBe(false);
		expect(isChartText(['0,0:ffff00000001', '1,0:0002'])).toBe(true);
		// A run that ends past the farthest chunk a save holds.
		const edge = Math.floor(Number.MAX_SAFE_INTEGER / CHUNK_SIZE) - 1;
		expect(isChartText([`${edge},0:0001`])).toBe(true);
		expect(isChartText([`${edge},0:00010001`])).toBe(false);
		expect(isChartText(['0,0:0000'])).toBe(false);
		expect(isChartText(['0,0:fff'])).toBe(false);
		expect(isChartText(['0,0:FFFF'])).toBe(false);
		expect(isChartText(['0,0:0001', '0,0:0002'])).toBe(false);
		expect(isChartText(['0,-0:0001', '0,0:0002'])).toBe(false);
		expect(isChartText(['1e3,0:0001'])).toBe(false);
		expect(isChartText(['999999999999999,0:0001'])).toBe(false);
		expect(isChartText('0,0:0001')).toBe(false);
		expect(() => Chart.decode(['nope'])).toThrow();
		// A place too far out for a save charts nothing there.
		const far = Number.MAX_SAFE_INTEGER - 3;
		expect(
			Chart.none
				.around({ x: far, y: 0 })
				.encode()
				.every((e) => isChartText([e]))
		).toBe(true);
	});

	it('writes each row as runs, empty chunks inside a run as 0000 up to two, and reads any order back the same', () => {
		const chunks = [
			'0,3:0001',
			'1,3:0002',
			'3,3:0004',
			'6,3:0008',
			'10,3:0010',
			'-2,-1:ffff',
			'-1,-1:00f0'
		];
		const chart = Chart.decode(chunks);
		expect(chart.encode()).toEqual([
			'-2,-1:ffff00f0',
			'0,3:0001000200000004000000000008',
			// Three empty chunks before it: an entry of its own.
			'10,3:0010'
		]);
		expect(Chart.decode([...chart.encode()].reverse()).encode()).toEqual(chart.encode());
		expect(Chart.decode(['0,3:0001' + '0000'.repeat(8) + '0010']).encode()).toEqual([
			'0,3:0001',
			'9,3:0010'
		]);
		expect([...chart.charted()]).toHaveLength(chunks.length);
	});

	it('costs a save about 4 to 6 characters a chunk of a walk, in a straight line, a diagonal or round about', () => {
		const failures: string[] = [];
		const ways: [string, (i: number, p: GridPos) => GridPos][] = [
			['east', (_, p) => ({ x: p.x + 1, y: p.y })],
			['south', (_, p) => ({ x: p.x, y: p.y + 1 })],
			['diagonal', (i, p) => (i % 2 ? { x: p.x + 1, y: p.y } : { x: p.x, y: p.y - 1 })]
		];
		for (const [name, next] of ways) {
			let p: GridPos = { x: 0, y: 0 };
			const places: GridPos[] = [];
			for (let i = 0; i < 3000; i++) places.push((p = next(i, p)));
			const chart = Chart.none.along(places);
			const each = chart.textLength / chart.chunks.size;
			if (each > 8) failures.push(`${name}: ${each.toFixed(2)} a chunk`);
		}
		const round = Chart.none.along(walk(5, 20000));
		if (round.textLength / round.chunks.size > 6.5) failures.push('round about');
		expect(failures).toEqual([]);
	});

	it('knows the length of its text without writing it, step by step as it grows, wherever it is', () => {
		const failures: string[] = [];
		const starts: GridPos[] = [
			{ x: 0, y: 0 },
			{ x: -1000, y: -90 },
			{ x: 123_456, y: -9_876_543 }
		];
		for (const [n, from] of starts.entries()) {
			let chart = Chart.none;
			// Asked once at the start, then worked out only for the rows each step grew.
			expect(chart.textLength).toBe(2);
			for (const p of walk(n + 1, 400, from)) {
				chart = chart.around(p);
				const real = JSON.stringify(chart.encode()).length;
				if (chart.textLength !== real) failures.push(`${n}: ${chart.textLength} ≠ ${real}`);
			}
			// Read from its text, and cut back, it works it out afresh: the same.
			const back = Chart.decode(chart.encode());
			if (back.textLength !== JSON.stringify(back.encode()).length) failures.push(`${n}: decoded`);
			const cut = chart.trimmedAround(from, chart.textLength - 50);
			if (cut.textLength !== JSON.stringify(cut.encode()).length) failures.push(`${n}: trimmed`);
		}
		// Scattered places on a few rows: runs with gaps of none to several chunks between them.
		let chart = Chart.none;
		expect(chart.textLength).toBe(2);
		let seed = 7;
		const next = (n: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % n;
		for (let k = 0; k < 300; k++) {
			const x = (next(40) - 20) * 16 * (1 + next(3)) + next(16);
			const y = (next(6) - 3) * 64 + next(16);
			chart = chart.along([
				{ x, y },
				{ x: -x, y: y + 3 }
			]);
			const real = JSON.stringify(chart.encode()).length;
			if (chart.textLength !== real) failures.push(`scattered ${k}: ${chart.textLength} ≠ ${real}`);
		}
		expect(failures).toEqual([]);
	});

	it('knows the box of what it holds, in whole cells', () => {
		expect(Chart.none.bounds()).toBeNull();
		const chart = Chart.none.around({ x: 0, y: 0 });
		const box = chart.bounds()!;
		const mod = (v: number) => ((v % CHART_CELL) + CHART_CELL) % CHART_CELL;
		for (const v of [box.x0, box.y0]) expect(mod(v)).toBe(0);
		for (const v of [box.x1, box.y1]) expect(mod(v + 1)).toBe(0);
		expect(box.x0).toBeLessThanOrEqual(-CHART_RADIUS + CHART_CELL);
		expect(box.x1).toBeGreaterThanOrEqual(CHART_RADIUS - CHART_CELL);
		expect(box.x1 - box.x0).toBeLessThanOrEqual(2 * CHART_RADIUS + CHART_CELL);
	});
});

describe('the charts of every world', () => {
	/** A chart of `chunks` whole chunks in a row from `cx`, read from its text (the cheap way). */
	const wide = (chunks: number, cx = 0): Chart =>
		Chart.decode(Array.from({ length: chunks }, (_, i) => `${cx + i},0:ffff`));
	const stay = (land: string, world: number, chart: Chart): ChartStay => ({
		land,
		world,
		cells: [...chart.encode()]
	});

	it('keeps them all within the budget, the world the player is in whole first, then the latest left', () => {
		const others = Array.from({ length: 30 }, (_, i) => stay('nordland', i + 2, wide(200)));
		const here = wide(300);
		const fitted = fitCharts(
			{ land: 'nordland', world: 1, chart: here, near: { x: 0, y: 0 } },
			others
		);
		expect(fitted.chart).toBe(here);
		const length = JSON.stringify([stay('nordland', 1, here), ...fitted.others]).length;
		expect(length).toBeLessThanOrEqual(CHARTS_BUDGET);
		// The worlds kept are the ones left most recently, in order.
		expect(fitted.others).toEqual(others.slice(0, fitted.others.length));
		expect(fitted.others.length).toBeGreaterThan(5);
	});

	it('forgets the worlds left longest ago first: a world left lately that does not fit goes with every older one', () => {
		const here = wide(100);
		const others = [
			stay('nordland', 2, wide(10)),
			stay('nordland', 3, wide(4000, 50)),
			stay('nordland', 4, wide(1))
		];
		const fitted = fitCharts(
			{ land: 'nordland', world: 1, chart: here, near: { x: 0, y: 0 } },
			others
		);
		expect(fitted.others).toEqual([others[0]]);
	});

	it('cuts a far-flung world back round the player to a tenth under the budget, keeping the round map whole', () => {
		const failures: string[] = [];
		for (let seed = 1; seed <= 3; seed++) {
			// Sixty long walks from starts far apart, east or down by turns, wandering a little:
			// patches everywhere, more than a save holds.
			const rng = new Rng(seed);
			const places = Array.from({ length: 60 }, (_, i) => {
				let p: GridPos = { x: (i % 8) * 1000 - 4000, y: Math.floor(i / 8) * 600 - 2000 };
				return Array.from({ length: 400 }, () => {
					const r = rng.int(0, 9);
					p =
						r < 7
							? i % 2
								? { x: p.x + 1, y: p.y }
								: { x: p.x, y: p.y + 1 }
							: r < 8
								? { x: p.x, y: p.y - 1 }
								: { x: p.x - 1, y: p.y };
					return p;
				});
			}).flat();
			const big = Chart.none.along(places);
			const near = places[places.length - 1]!;
			const fitted = fitCharts({ land: 'nordland', world: 1, chart: big, near }, []);
			const length = fitted.chart.textLength;
			if (big.textLength <= CHARTS_BUDGET) failures.push(`${seed}: not over the budget`);
			if (length > CHARTS_BUDGET * 0.9 || length < CHARTS_BUDGET * 0.88)
				failures.push(`${seed}: ${length}`);
			const sure = CHART_RADIUS - CHART_CELL;
			for (let dy = -sure; dy <= sure; dy += 4)
				for (let dx = -sure; dx <= sure; dx += 4)
					if (dx * dx + dy * dy <= sure * sure && !fitted.chart.has(near.x + dx, near.y + dy))
						failures.push(`${seed}: fog at ${dx},${dy}`);
		}
		expect(failures).toEqual([]);
	});

	it('cuts the world the player is in back round them when it alone outgrows the budget', () => {
		const huge = wide(6000, -3000);
		const fitted = fitCharts({ land: 'arctic', world: 9, chart: huge, near: { x: 0, y: 0 } }, [
			stay('arctic', 2, wide(2))
		]);
		expect(fitted.chart.textLength).toBeLessThanOrEqual(CHARTS_BUDGET);
		expect(fitted.chart.has(0, 0)).toBe(true);
		expect(fitted.chart.has(-3000 * CHUNK_SIZE, 0)).toBe(false);
		// A tenth of the budget is left beside it: room for a small world left lately.
		expect(fitted.others).toEqual([stay('arctic', 2, wide(2))]);
	});

	it('keeps at most MAX_CHARTS worlds, and the same list when everything fits', () => {
		const others = Array.from({ length: MAX_CHARTS + 20 }, (_, i) =>
			stay('nordland', i + 2, wide(1))
		);
		const fitted = fitCharts(
			{ land: 'nordland', world: 1, chart: wide(1), near: { x: 0, y: 0 } },
			others
		);
		expect(fitted.others).toHaveLength(MAX_CHARTS - 1);
		const few = others.slice(0, 3);
		expect(
			fitCharts({ land: 'nordland', world: 1, chart: Chart.none, near: { x: 0, y: 0 } }, few).others
		).toBe(few);
	});

	it('swaps the chart left for the chart of the world reached, by land and world, and never loses either', () => {
		const nordland1 = wide(2);
		const arctic1 = wide(3, 10);
		const nordland7 = wide(1, -5);
		const others = [stay('arctic', 1, arctic1), stay('nordland', 7, nordland7)];
		const there = swapCharts(
			{ land: 'nordland', world: 1, chart: nordland1 },
			{ land: 'arctic', world: 1 },
			others
		);
		expect(there.chart.encode()).toEqual(arctic1.encode());
		expect(there.others).toEqual([stay('nordland', 1, nordland1), stay('nordland', 7, nordland7)]);
		const back = swapCharts(
			{ land: 'arctic', world: 1, chart: there.chart },
			{ land: 'nordland', world: 1 },
			there.others
		);
		expect(back.chart.encode()).toEqual(nordland1.encode());
		expect(back.others).toEqual([stay('arctic', 1, arctic1), stay('nordland', 7, nordland7)]);
		// A first visit charts nothing yet, and an empty chart left behind is not kept.
		const fresh = swapCharts(
			{ land: 'nordland', world: 1, chart: Chart.none },
			{ land: 'nordland', world: 42 },
			[]
		);
		expect(fresh.chart.empty).toBe(true);
		expect(fresh.others).toEqual([]);
	});
});
