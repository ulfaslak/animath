import { Chart, landSeed } from '@mathgame/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalAuthority } from '../src/authority/local';
import {
	MAX_TILE,
	PAN_STEP,
	clampLook,
	fitScale,
	mapBox,
	marksAt,
	openingLook,
	panLook,
	seenBox,
	zoomLook,
	type Look
} from '../src/map/look';
import { PauseController } from '../src/pause/controller';
import { CAMERA_YAW } from '../src/render/renderer';
import { game } from '../src/state/game.svelte';
import { mapLook } from '../src/state/map-look.svelte';
import { pause } from '../src/state/pause.svelte';

const FRAME = { width: 950, height: 540 };
const BIG = { x0: -2000, y0: -900, x1: 1500, y1: 1700 };
const SMALL = { x0: -24, y0: -24, x1: 23, y1: 23 };

/** Where a spot of the world is drawn, from the frame's middle: the turn `drawMap` makes. */
function drawn(look: Look, p: { x: number; y: number }): { x: number; y: number } {
	const dx = (p.x - look.center.x) * look.scale;
	const dy = (p.y - look.center.y) * look.scale;
	const c = Math.cos(CAMERA_YAW);
	const s = Math.sin(CAMERA_YAW);
	return { x: dx * c - dy * s, y: dx * s + dy * c };
}

describe("the whole map's look", () => {
	it('opens on everything while that is small, and on ten round maps across round the kid once it is not', () => {
		const small = openingLook(SMALL, FRAME, { x: 10, y: 3 });
		expect(small.scale).toBe(fitScale(SMALL, FRAME));
		expect(small.center.x).toBeCloseTo(0, 9);
		expect(small.center.y).toBeCloseTo(0, 9);
		const big = openingLook(BIG, FRAME, { x: 100, y: 200 });
		expect(FRAME.width / big.scale).toBeCloseTo(410, 9);
		expect(big.center.x).toBeCloseTo(100.5, 9);
		expect(big.center.y).toBeCloseTo(200.5, 9);
	});

	it('always opens with the kid in the frame, wherever they stand on the map', () => {
		for (const box of [SMALL, BIG, { x0: 0, y0: 0, x1: 5000, y1: 40 }]) {
			for (const x of [box.x0, 0, box.x1]) {
				for (const y of [box.y0, 0, box.y1]) {
					const at = drawn(openingLook(box, FRAME, { x, y }), { x: x + 0.5, y: y + 0.5 });
					expect(Math.abs(at.x)).toBeLessThan(FRAME.width / 2);
					expect(Math.abs(at.y)).toBeLessThan(FRAME.height / 2);
				}
			}
		}
	});

	it('zooms about the pointer: the spot under it stays there', () => {
		const look = openingLook(BIG, FRAME, { x: 0, y: 0 });
		const spot = { x: 60, y: -35 };
		const at = drawn(look, spot);
		const closer = zoomLook(look, 2, at, BIG, FRAME);
		expect(closer.scale).toBeCloseTo(look.scale * 2, 9);
		expect(drawn(closer, spot).x).toBeCloseTo(at.x, 6);
		expect(drawn(closer, spot).y).toBeCloseTo(at.y, 6);
	});

	it('never zooms past its ends, nor leaves the map', () => {
		const look = openingLook(BIG, FRAME, { x: 0, y: 0 });
		expect(zoomLook(look, 1e6, { x: 0, y: 0 }, BIG, FRAME).scale).toBe(MAX_TILE);
		const out = zoomLook(look, 1e-6, { x: 300, y: 200 }, BIG, FRAME);
		expect(out.scale).toBe(fitScale(BIG, FRAME));
		expect(out.center.x).toBeCloseTo(-249.5, 6);
		expect(out.center.y).toBeCloseTo(400.5, 6);
		const far = panLook(look, { x: 1e9, y: 0 }, BIG, FRAME);
		expect(clampLook(far, BIG, FRAME).center.x).toBeCloseTo(far.center.x, 6);
		expect(Math.hypot(far.center.x, far.center.y)).toBeLessThan(5000);
	});

	it('moves the way it is pushed on the screen, turned though the world is', () => {
		const look = openingLook(BIG, FRAME, { x: 0, y: 0 });
		const right = panLook(look, { x: 100, y: 0 }, BIG, FRAME);
		const was = drawn(right, look.center);
		expect(was.x).toBeCloseTo(-100, 6);
		expect(was.y).toBeCloseTo(0, 6);
	});

	it('draws every tile of the map that is in the frame, and a box in order even off the chart', () => {
		for (const center of [
			{ x: 0, y: 0 },
			{ x: 1400, y: 1600 },
			{ x: 4000, y: -4000 }
		]) {
			for (const scale of [0.3, 2, 10]) {
				const look = { scale, center };
				const seen = seenBox(look, BIG, FRAME);
				expect(seen.x0).toBeLessThanOrEqual(seen.x1);
				expect(seen.y0).toBeLessThanOrEqual(seen.y1);
				for (let x = BIG.x0; x <= BIG.x1; x += 37) {
					for (let y = BIG.y0; y <= BIG.y1; y += 41) {
						const at = drawn(look, { x: x + 0.5, y: y + 0.5 });
						if (Math.abs(at.x) > FRAME.width / 2 || Math.abs(at.y) > FRAME.height / 2) continue;
						const inside = x >= seen.x0 && x <= seen.x1 && y >= seen.y0 && y <= seen.y1;
						expect(inside, `${x},${y}`).toBe(true);
					}
				}
			}
		}
	});

	it('hides the tents first, then the chests, in every land, and neither as the map opens', () => {
		for (const land of ['nordland', 'arctic'] as const) {
			const seed = landSeed(land, 1);
			const stages: string[] = [];
			for (let scale = MAX_TILE; scale > 0.01; scale /= 1.1) {
				const { tents, chests } = marksAt(seed, scale);
				const stage = `${tents ? 'tents' : ''} ${chests ? 'chests' : ''}`.trim();
				if (stages.at(-1) !== stage) stages.push(stage);
			}
			expect(stages, land).toEqual(['tents chests', 'chests', '']);
			// The narrowest frame is a phone's, held sideways.
			for (const width of [610, 800, 956]) {
				const look = openingLook(BIG, { width, height: 300 }, { x: 0, y: 0 });
				expect(marksAt(seed, look.scale).chests, `${land} ${width}`).toBe(true);
				if (width > 720) expect(marksAt(seed, look.scale).tents, `${land} ${width}`).toBe(true);
			}
		}
	});

	it('holds the kid in its box when nothing is charted', () => {
		expect(mapBox(null, { x: 5, y: 6 })).toEqual({ x0: 3, y0: 4, x1: 7, y1: 8 });
	});
});

describe("the whole map's keys", () => {
	afterEach(() => pause.reset());

	function setup() {
		const controller = new PauseController(new LocalAuthority());
		const places = Array.from({ length: 60 }, (_, i) => ({ x: i * 40, y: 0 }));
		game.items = ['map'];
		game.pos = { x: 1200, y: 0 };
		game.chart = Chart.none.along(places);
		const press = (key: string, repeat = false) =>
			controller.onKey({
				key,
				code: '',
				repeat,
				ctrlKey: false,
				metaKey: false,
				altKey: false,
				preventDefault: () => {}
			} as KeyboardEvent);
		press('m');
		mapLook.frame = FRAME;
		return press;
	}

	it('zoom with + and −, move with the arrows, and 0 and opening it again put it back', () => {
		const press = setup();
		const opened = mapLook.look;
		press('+');
		expect(mapLook.look.scale).toBeCloseTo(opened.scale * 1.5, 9);
		press('-');
		expect(mapLook.look.scale).toBeCloseTo(opened.scale, 9);
		press('=');
		press('ArrowRight');
		expect(drawn(mapLook.look, opened.center).x).toBeCloseTo(-PAN_STEP, 6);
		press('0');
		expect(mapLook.look).toEqual(opened);
		press('+');
		press('m');
		expect(pause.open).toBe(false);
		press('m');
		expect(mapLook.look).toEqual(opened);
	});

	it('go on while held, but not for a key held since before the map, nor M', () => {
		const press = setup();
		const opened = mapLook.look;
		press('ArrowRight', true);
		expect(mapLook.look).toEqual(opened);
		press('ArrowRight');
		press('ArrowRight', true);
		expect(drawn(mapLook.look, opened.center).x).toBeCloseTo(-2 * PAN_STEP, 6);
		press('m', true);
		expect(pause.open).toBe(true);
	});
});
