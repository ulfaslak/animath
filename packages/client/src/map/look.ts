import { CHART_CELL, CHART_RADIUS, chestCell, type GridPos, type TileBox } from '@mathgame/engine';
import { CAMERA_YAW } from '../render/renderer';

/**
 * How the whole map is looked at ([[UI_SPEC]] § Explore mode, "The map"):
 * how big a tile is drawn and which tile is in the middle, as pure rules
 * over CSS pixels. `ui/MapPage.svelte` draws it, `state/map-look.svelte.ts`
 * holds it while the map is open.
 */

/** Tiles from the round map's middle to its rim: all of it charted wherever the kid stands. */
export const ROUND_SHOWN = CHART_RADIUS - CHART_CELL;
/** The whole map opens showing at most this many round maps across. */
const OPEN_ROUND_MAPS = 10;
/** The biggest a tile is drawn, in CSS pixels: a map just bought is not a blown-up blur. */
export const MAX_TILE = 10;
/** Room left round what is charted, a share of the frame. */
const MARGIN = 0.06;
/** One press of + or −. */
export const ZOOM_STEP = 1.5;
/** One press of an arrow, in CSS pixels. */
export const PAN_STEP = 60;
/** The trainer's mark's radius on the whole map, in CSS pixels. */
export const MARK = 7;
/** A tent's or a chest's mark's radius where there is room for it, as many times the trainer's. */
export const SPOT_MARK = 1.6;
/** A tent's is never more than this share of the way to the next tent, on average. */
const TENT_SHARE = 0.16;
/** Tents standing closer together than this on average, in CSS pixels, would hide the map: none is drawn. */
const TENTS_APART = 30;
/**
 * The same for the chests, which are drawn over fog too: they go before the
 * frame is wider than the part of the world they are looked for in
 * (`mapChestBox`), so the map never shows them in a patch of it.
 */
const CHESTS_APART = 72;
/** A land's chests are this many times as rare as its tents ([[PRODUCT]] §4 "Treasure chests"). */
const TENTS_A_CHEST = 20;

const COS = Math.cos(CAMERA_YAW);
const SIN = Math.sin(CAMERA_YAW);

/** The map's frame on the page, in CSS pixels. */
export interface Frame {
	width: number;
	height: number;
}

export interface Point {
	x: number;
	y: number;
}

/** CSS pixels a tile, and the spot of the world in the middle of the frame. */
export interface Look {
	scale: number;
	center: Point;
}

/** Everything charted, and where the kid stands whatever the chart holds. */
export function mapBox(charted: TileBox | null, pos: GridPos): TileBox {
	return {
		x0: Math.min(charted?.x0 ?? pos.x, pos.x - 2),
		y0: Math.min(charted?.y0 ?? pos.y, pos.y - 2),
		x1: Math.max(charted?.x1 ?? pos.x, pos.x + 2),
		y1: Math.max(charted?.y1 ?? pos.y, pos.y + 2)
	};
}

/** A step on the screen as a step in the world, which is drawn turned as the camera is. */
function toWorld(p: Point): Point {
	return { x: p.x * COS + p.y * SIN, y: -p.x * SIN + p.y * COS };
}

/** A step in the world as a step on the screen. */
function toScreen(p: Point): Point {
	return { x: p.x * COS - p.y * SIN, y: p.x * SIN + p.y * COS };
}

/** How wide and tall the box stands on the screen, in tiles, the room round it included. */
function extent(box: TileBox): Frame {
	const across = box.x1 - box.x0 + 1;
	const down = box.y1 - box.y0 + 1;
	const c = Math.abs(COS);
	const s = Math.abs(SIN);
	const room = 1 - 2 * MARGIN;
	return { width: (across * c + down * s) / room, height: (across * s + down * c) / room };
}

/** The furthest out the map zooms: everything charted in the frame. */
export function fitScale(box: TileBox, frame: Frame): number {
	const { width, height } = extent(box);
	return Math.min(frame.width / width, frame.height / height, MAX_TILE);
}

/** `look` within its limits: no further out than everything, no closer than `MAX_TILE`, never off the map. */
export function clampLook(look: Look, box: TileBox, frame: Frame): Look {
	const scale = Math.min(Math.max(look.scale, fitScale(box, frame)), MAX_TILE);
	const { width, height } = extent(box);
	const mid = { x: (box.x0 + box.x1 + 1) / 2, y: (box.y0 + box.y1 + 1) / 2 };
	const off = toScreen({ x: look.center.x - mid.x, y: look.center.y - mid.y });
	const spareX = Math.max(0, (width - frame.width / scale) / 2);
	const spareY = Math.max(0, (height - frame.height / scale) / 2);
	const back = toWorld({
		x: Math.min(Math.max(off.x, -spareX), spareX),
		y: Math.min(Math.max(off.y, -spareY), spareY)
	});
	return { scale, center: { x: mid.x + back.x, y: mid.y + back.y } };
}

/** As the map opens: everything charted while that is no more than ten round maps across, else that much round the kid. */
export function openingLook(box: TileBox, frame: Frame, pos: GridPos): Look {
	const scale = frame.width / (OPEN_ROUND_MAPS * (2 * ROUND_SHOWN + 1));
	return clampLook({ scale, center: { x: pos.x + 0.5, y: pos.y + 0.5 } }, box, frame);
}

/** `factor` times as close, the spot under `at` (CSS pixels from the frame's middle) staying there. */
export function zoomLook(look: Look, factor: number, at: Point, box: TileBox, frame: Frame): Look {
	const scale = Math.min(Math.max(look.scale * factor, fitScale(box, frame)), MAX_TILE);
	const by = 1 / look.scale - 1 / scale;
	const step = toWorld({ x: at.x * by, y: at.y * by });
	return clampLook(
		{ scale, center: { x: look.center.x + step.x, y: look.center.y + step.y } },
		box,
		frame
	);
}

/** The frame moved over the map by `by` CSS pixels. */
export function panLook(look: Look, by: Point, box: TileBox, frame: Frame): Look {
	const step = toWorld({ x: by.x / look.scale, y: by.y / look.scale });
	return clampLook(
		{ scale: look.scale, center: { x: look.center.x + step.x, y: look.center.y + step.y } },
		box,
		frame
	);
}

/** The part of `box` in the frame: what is drawn, so a closer look paints less. */
export function seenBox(look: Look, box: TileBox, frame: Frame): TileBox {
	const c = Math.abs(COS);
	const s = Math.abs(SIN);
	const halfX = (frame.width * c + frame.height * s) / 2 / look.scale;
	const halfY = (frame.width * s + frame.height * c) / 2 / look.scale;
	const inX = (x: number) => Math.min(Math.max(Math.floor(x), box.x0), box.x1);
	const inY = (y: number) => Math.min(Math.max(Math.floor(y), box.y0), box.y1);
	return {
		x0: inX(look.center.x - halfX),
		y0: inY(look.center.y - halfY),
		x1: inX(look.center.x + halfX),
		y1: inY(look.center.y + halfY)
	};
}

/**
 * How big the tents' and the chests' marks are drawn with tiles `scale` CSS
 * pixels big: their radius in CSS pixels, 0 for not at all. The tents get
 * smaller as they crowd together, and go before they hide the map; the
 * chests, rarer, go later. By how many the land has, so
 * each land has its own thresholds.
 */
export function marksAt(seed: number, scale: number): { tents: number; chests: number } {
	const full = MARK * SPOT_MARK;
	const chestsApart = chestCell(seed) * scale;
	const tentsApart = chestsApart / Math.sqrt(TENTS_A_CHEST);
	return {
		tents: tentsApart < TENTS_APART ? 0 : Math.min(full, tentsApart * TENT_SHARE),
		chests: chestsApart < CHESTS_APART ? 0 : full
	};
}
