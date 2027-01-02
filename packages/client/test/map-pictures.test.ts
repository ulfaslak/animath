import { CHUNK_SIZE, Chart, WorldEdits } from '@mathgame/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WORLD_SEED } from '../src/authority/local';
import { MapPictures } from '../src/map/paint';

/** The frames asked for, run by hand: `frames()` runs until none is asked for. */
let asked: FrameRequestCallback[] = [];
function frames(): number {
	let n = 0;
	for (; asked.length > 0 && n < 10_000; n++) for (const f of asked.splice(0)) f(0);
	return n;
}

beforeEach(() => {
	asked = [];
	vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => asked.push(f));
	const ctx = {
		createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
		putImageData: () => {}
	};
	vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
});
afterEach(() => vi.unstubAllGlobals());

const row = (from: number, to: number): { x: number; y: number }[] =>
	Array.from({ length: to - from + 1 }, (_, i) => ({ x: (from + i) * CHUNK_SIZE, y: 0 }));
const none = WorldEdits.none;

/** The charted chunks `pictures` has no picture of. */
function unpainted(pictures: MapPictures, chart: Chart): string[] {
	const out: string[] = [];
	for (const { cx, cy } of chart.charted())
		if (!pictures.picture(WORLD_SEED, none, cx, cy)) out.push(`${cx},${cy}`);
	return out;
}

describe('the map painted ahead', () => {
	it('paints all that is charted before the whole map asks, telling nobody', () => {
		const pictures = new MapPictures();
		const told = vi.fn();
		pictures.subscribe(told);
		const chart = Chart.none.along(row(0, 12));
		pictures.prefill(WORLD_SEED, none, chart, { x: 0, y: 0 });
		frames();
		expect(told).not.toHaveBeenCalled();
		expect(unpainted(pictures, chart)).toEqual([]);
	});

	it('paints what is charted while it is under way, and after it, and a closed map stops neither', () => {
		const pictures = new MapPictures();
		const first = Chart.none.along(row(0, 6));
		const second = first.along(row(7, 12));
		const third = second.along(row(13, 18));
		pictures.prefill(WORLD_SEED, none, first, { x: 0, y: 0 });
		pictures.prefill(WORLD_SEED, none, second, { x: 0, y: 0 });
		pictures.hurry()();
		frames();
		expect(unpainted(pictures, second)).toEqual([]);
		pictures.prefill(WORLD_SEED, none, third, { x: 0, y: 0 });
		frames();
		expect(unpainted(pictures, third)).toEqual([]);
	});

	it('takes no more of a frame for what nobody sees with the whole map open', () => {
		const pictures = new MapPictures();
		const chart = Chart.none.along(row(0, 20));
		pictures.hurry();
		pictures.prefill(WORLD_SEED, none, chart, { x: 0, y: 0 });
		let now = 0;
		const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 0.7));
		for (const f of asked.splice(0)) f(0);
		clock.mockRestore();
		expect(now).toBeLessThan(4);
		expect(unpainted(pictures, chart).length).toBeLessThan(chart.chunks.size);
	});

	it('paints what is asked for before anything ahead, and the nearest ahead first', () => {
		const pictures = new MapPictures();
		const chart = Chart.none.along(row(-10, 10));
		pictures.prefill(WORLD_SEED, none, chart, { x: 10 * CHUNK_SIZE + 8, y: 8 });
		pictures.picture(WORLD_SEED, none, 500, 500);
		// A clock that lets each frame paint one chunk asked for, then one ahead.
		let now = 0;
		const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 0.7));
		for (const f of asked.splice(0)) f(0);
		clock.mockRestore();
		expect(pictures.picture(WORLD_SEED, none, 500, 500)).not.toBeNull();
		expect(pictures.picture(WORLD_SEED, none, 10, 0)).not.toBeNull();
		expect(unpainted(pictures, chart)).toHaveLength(chart.chunks.size - 1);
	});
});
