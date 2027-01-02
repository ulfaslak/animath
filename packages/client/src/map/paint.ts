import {
	biomeLand,
	CHART_CELL,
	CHUNK_SIZE,
	editedChunk,
	knownChestsInBox,
	seekChests,
	type Chart,
	type GridPos,
	type LandId,
	type Tile,
	type TileBox,
	type WorldEdits
} from '@mathgame/engine';
import { ARCTIC_COLORS, COLORS, DESERT_COLORS, PROP_COLORS } from '../render/palette';
import { CAMERA_YAW } from '../render/renderer';
import { isMassif } from '../render/desert-tiles';
import { PEAK_HEIGHT, groundColor } from '../render/tiles';
import { mapChestBox, mapShown } from './chests';

/**
 * The map's pictures ([[UI_SPEC]] § Explore mode, "The map"): the round map
 * in the explore corner and the whole map in the menu's place draw the same
 * way, with `drawMap`. Every land's world draws itself: a tile is coloured as
 * the 3D world colours its ground (`groundColor`, by its kind in its biome's
 * look), with what stands on it (a tree, a rock, an ice block, a tent) in its
 * own colour (`LAND_PROPS`, land by land).
 *
 * Both are turned as the camera is (`CAMERA_YAW`), so up on the map is up on
 * the screen, and the way a kid walks on the screen is the way they go on the
 * map. What the map has not charted (`Chart`) is fog.
 */

/** Cells of a chunk along a side. */
const CELLS = CHUNK_SIZE / CHART_CELL;

/** Each land's trees and rocks on the map, as its world draws them; a rock on a peak may be paler. */
const LAND_PROPS: Readonly<Record<LandId, { tree: number; rock: number; rockHigh: number }>> = {
	nordland: { tree: COLORS.canopy, rock: COLORS.rock, rockHigh: PROP_COLORS.rockHigh },
	arctic: {
		tree: ARCTIC_COLORS.spruce[1]!,
		rock: ARCTIC_COLORS.rock,
		rockHigh: ARCTIC_COLORS.rock
	},
	desert: { tree: DESERT_COLORS.palm[0]!, rock: DESERT_COLORS.rock, rockHigh: DESERT_COLORS.rock }
};

/** A tile's colour on the map: its ground's, or what stands on it; a little lighter the higher it is. */
export function mapColor(tile: Tile): number {
	const props = LAND_PROPS[biomeLand(tile.biome)];
	let color: number;
	switch (tile.kind) {
		case 'tree':
			color = props.tree;
			break;
		case 'rock':
			// A rock that is the Desert's own ground risen (a canyon's wall) shows its flat top.
			color = isMassif(tile)
				? massifTop(tile)
				: tile.height >= PEAK_HEIGHT
					? props.rockHigh
					: props.rock;
			break;
		case 'iceblock':
			color = ARCTIC_COLORS.block;
			break;
		case 'hole':
			color = ARCTIC_COLORS.hole;
			break;
		case 'bare':
			color = tile.trail
				? DESERT_COLORS.trail[tile.biome as keyof typeof DESERT_COLORS.trail]
				: groundColor(tile);
			break;
		case 'cactus':
			color = DESERT_COLORS.cactus;
			break;
		case 'tent':
			color = COLORS.tentCloth;
			break;
		default:
			color = groundColor(tile);
	}
	return lighter(color, Math.min(Math.max(tile.height, 0), 4) * 0.05);
}

/** What the map shows of a wall, a great rock or a volcano of the Desert's. */
function massifTop(tile: Tile): number {
	return tile.biome === 'lava-field' ? groundColor(tile) : DESERT_COLORS.wallTop[0]!;
}

/** `color` a fraction `by` of the way to white. */
function lighter(color: number, by: number): number {
	if (by <= 0) return color;
	const r = (color >> 16) & 0xff;
	const g = (color >> 8) & 0xff;
	const b = color & 0xff;
	const up = (c: number) => Math.round(c + (255 - c) * by);
	return (up(r) << 16) | (up(g) << 8) | up(b);
}

/** A chunk as the map draws it: a picture of its tiles, a pixel a tile, and where its tents stand. */
interface Picture {
	canvas: HTMLCanvasElement;
	tents: GridPos[];
	/** The overlay it was painted with, and what of it fell in the chunk, to tell when a clearing made it stale. */
	edits: WorldEdits;
	cleared: string;
}

/** Pictures kept, the least lately drawn forgotten first: a few megabytes at most. */
const KEPT = 6000;

/** How long a frame may spend painting what is on screen while the kid plays, in milliseconds. */
const PAINT_BUDGET_MS = 6;
/** The same while the whole map is open and part of what it shows is missing: filling it in comes first. */
const OPEN_BUDGET_MS = 24;
/** The same for the charted chunks nothing shows yet (`prefill`): too little to feel in a walk. */
const AHEAD_BUDGET_MS = 2;

/**
 * Pictures of chunks, painted a few a frame. The whole map may want
 * thousands, too many for one frame, so a chunk not painted yet is asked for
 * (`picture` gives null) and painted on a later frame, the ones asked for
 * first first; whoever subscribed then draws again. What is charted is also
 * painted ahead while the kid plays (`prefill`), so the whole map mostly
 * opens painted. A chunk a clearing changed is painted again at once.
 */
export class MapPictures {
	private cache = new Map<string, Picture>();
	private wanted = new Map<string, { seed: number; edits: WorldEdits; cx: number; cy: number }>();
	private listeners = new Set<() => void>();
	private frame = 0;
	/** Where chests are still looked for: the box drawn last. */
	private sought: { seed: number; box: TileBox } | null = null;
	/**
	 * The chart painted ahead (`prefill`), the one `left` walks (an earlier one
	 * while the kid charts more), and its chunks not looked at yet: null once all are.
	 */
	private ahead: {
		seed: number;
		edits: WorldEdits;
		chart: Chart;
		walked: Chart;
		left: Iterator<{ cx: number; cy: number }> | null;
	} | null = null;
	/** Whether the whole map is open, and the pictures it asks for may take most of a frame. */
	private open = false;

	/** The picture of chunk `(cx, cy)` of world `seed` as `edits` leave it, or null while it waits its turn. */
	picture(seed: number, edits: WorldEdits, cx: number, cy: number): Picture | null {
		const key = `${seed}:${cx},${cy}`;
		const hit = this.cache.get(key);
		if (hit) {
			if (hit.edits !== edits) {
				const cleared = edits.inChunk(cx, cy).join('.');
				if (cleared !== hit.cleared) {
					// Something was cleared there: one chunk, painted again now, so nothing flickers.
					const fresh = paintChunk(seed, edits, cx, cy);
					this.cache.delete(key);
					this.cache.set(key, fresh);
					return fresh;
				}
				hit.edits = edits;
			}
			// The least lately drawn go first.
			this.cache.delete(key);
			this.cache.set(key, hit);
			return hit;
		}
		this.wanted.set(key, { seed, edits, cx, cy });
		this.soon();
		return null;
	}

	/**
	 * Paint every charted chunk of world `seed` ahead of being shown, a little a
	 * frame, after everything asked for, those nearest `from` first. Called again
	 * as the chart grows: what it gained comes last, in the chart's order.
	 */
	prefill(seed: number, edits: WorldEdits, chart: Chart, from: GridPos): void {
		const { ahead } = this;
		if (ahead?.seed === seed) {
			ahead.edits = edits;
			if (ahead.chart === chart) return;
			ahead.chart = chart;
			// A walk under way goes on, and the grown chart is looked through after it.
			if (!ahead.left) {
				ahead.left = chart.charted();
				ahead.walked = chart;
			}
		} else {
			const x = from.x / CHUNK_SIZE - 0.5;
			const y = from.y / CHUNK_SIZE - 0.5;
			const far = (c: { cx: number; cy: number }): number => (c.cx - x) ** 2 + (c.cy - y) ** 2;
			const left = [...chart.charted()].sort((a, b) => far(a) - far(b)).values();
			this.ahead = { seed, edits, chart, walked: chart, left };
		}
		this.soon();
	}

	/** The whole map opened: paint faster, until the function returned is called as it closes. */
	hurry(): () => void {
		this.open = true;
		return () => {
			this.open = false;
			// Nothing on screen asks for the far chunks any more.
			this.forgetWanted();
		};
	}

	/** Look for the treasure chests in `box`, a little a frame, whoever subscribed told of the ones found. */
	seek(seed: number, box: TileBox): void {
		if (seekChests(seed, box, 0)) return;
		this.sought = { seed, box };
		this.soon();
	}

	/** `listener` hears whenever pictures were painted. The function returned stops it. */
	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Nothing asked for is painted any more: the whole map looks elsewhere, or closed. */
	forgetWanted(): void {
		this.wanted.clear();
		this.sought = null;
	}

	private soon(): void {
		if (this.frame === 0) this.frame = requestAnimationFrame(() => this.paint());
	}

	private paint(): void {
		this.frame = 0;
		const start = performance.now();
		const until = start + (this.open ? OPEN_BUDGET_MS : PAINT_BUDGET_MS);
		let painted = 0;
		for (const [key, want] of this.wanted) {
			this.wanted.delete(key);
			if (!this.cache.has(key)) {
				this.cache.set(key, paintChunk(want.seed, want.edits, want.cx, want.cy));
				painted++;
			}
			if (performance.now() > until) break;
		}
		if (this.sought) {
			const { seed, box } = this.sought;
			const before = knownChestsInBox(seed, box).length;
			do {
				if (seekChests(seed, box, 1)) this.sought = null;
			} while (this.sought && performance.now() < start + PAINT_BUDGET_MS);
			if (knownChestsInBox(seed, box).length > before) painted++;
		}
		if (this.wanted.size === 0) this.paintAhead(start + AHEAD_BUDGET_MS);
		for (const key of this.cache.keys()) {
			if (this.cache.size <= KEPT) break;
			this.cache.delete(key);
		}
		if (this.wanted.size > 0 || this.sought || this.ahead?.left) this.soon();
		if (painted > 0) for (const listener of this.listeners) listener();
	}

	/** Charted chunks nobody asked for yet, until `until`: nothing on screen shows them, so nobody is told. */
	private paintAhead(until: number): void {
		const { ahead } = this;
		if (!ahead?.left) return;
		while (performance.now() < until) {
			const next = ahead.left.next();
			if (next.done) {
				ahead.left = ahead.walked === ahead.chart ? null : ahead.chart.charted();
				ahead.walked = ahead.chart;
				if (!ahead.left) return;
				continue;
			}
			const { cx, cy } = next.value;
			const key = `${ahead.seed}:${cx},${cy}`;
			if (!this.cache.has(key)) this.cache.set(key, paintChunk(ahead.seed, ahead.edits, cx, cy));
		}
	}
}

/** One chunk's picture: a pixel a tile, as the map colours it. */
function paintChunk(seed: number, edits: WorldEdits, cx: number, cy: number): Picture {
	const chunk = editedChunk(seed, edits.groundOnly(), cx, cy);
	const canvas = document.createElement('canvas');
	canvas.width = CHUNK_SIZE;
	canvas.height = CHUNK_SIZE;
	const ctx = canvas.getContext('2d')!;
	const image = ctx.createImageData(CHUNK_SIZE, CHUNK_SIZE);
	const tents: GridPos[] = [];
	for (let i = 0; i < chunk.tiles.length; i++) {
		const tile = chunk.tiles[i]!;
		const color = mapColor(tile);
		image.data[i * 4] = (color >> 16) & 0xff;
		image.data[i * 4 + 1] = (color >> 8) & 0xff;
		image.data[i * 4 + 2] = color & 0xff;
		image.data[i * 4 + 3] = 255;
		if (tile.kind === 'tent') {
			tents.push({
				x: cx * CHUNK_SIZE + (i % CHUNK_SIZE),
				y: cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE)
			});
		}
	}
	ctx.putImageData(image, 0, 0);
	return { canvas, tents, edits, cleared: edits.inChunk(cx, cy).join('.') };
}

/** The map's colours that are not the world's. */
export const MAP_COLORS = {
	/** Fog: the paper of a map, where nothing is charted yet. */
	fog: '#efe6d3',
	/** The trainer's mark: their coral shirt, ringed in white. */
	player: '#f0715a',
	ring: '#ffffff',
	/** A tent's mark: the druid's tent cloth, edged with its door's darker orange. */
	tent: '#f2a65a',
	tentEdge: '#a85a17',
	/** A treasure chest's mark: its wood, edged dark, with its gold lock. */
	chest: '#b87839',
	chestEdge: '#5e3716',
	chestGold: '#ffd24d'
} as const;

/** What `drawMap` draws, in the canvas's own pixels. */
export interface MapView {
	seed: number;
	edits: WorldEdits;
	chart: Chart;
	/** The tile shown in the middle of the canvas, its middle there; it may be between tiles. */
	center: { x: number; y: number };
	/** Canvas pixels a tile. */
	scale: number;
	width: number;
	height: number;
	/** The tiles to draw (the rest is fog): what is round the player, or everything charted. */
	box: TileBox;
	/** Where the player stands, and the way they face, for their mark. */
	player: GridPos;
	facing: 'up' | 'down' | 'left' | 'right';
	/** How big the marks are, in canvas pixels: the trainer's disc's radius. */
	mark: number;
	/** The tents' and the chests' marks' radius, in canvas pixels; 0 draws none (`marksAt`). */
	tents: number;
	chests: number;
}

/** Canvases reused from one drawing to the next: the tiles, a pixel a tile, and the fog, a pixel a cell. */
const scratch: { atlas: HTMLCanvasElement | null; fog: HTMLCanvasElement | null } = {
	atlas: null,
	fog: null
};

/** Cells of fog the fog's picture has round the box, so its smooth edge fades into fog. */
const FOG_RIM = 2;

/** The largest picture of the tiles, a side, before it is drawn smaller than a pixel a tile. */
const MAX_ATLAS = 2048;

/** A canvas of the scratch, at least `w` × `h`, cleared. */
function canvasOf(which: 'atlas' | 'fog', w: number, h: number): HTMLCanvasElement {
	let canvas = scratch[which];
	if (!canvas) canvas = scratch[which] = document.createElement('canvas');
	if (canvas.width < w || canvas.height < h) {
		canvas.width = Math.max(canvas.width, w);
		canvas.height = Math.max(canvas.height, h);
	}
	canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
	return canvas;
}

/**
 * Draws the map: the charted tiles of `view.box` as the world is, turned as
 * the camera is, fog over everything not charted (soft at its edge), the
 * tents' marks, and the trainer's. Chunks whose picture is not painted yet
 * are fog until it is: the answer says whether any was missing, so the
 * caller draws again when `MapPictures` says more are painted.
 */
export function drawMap(
	ctx: CanvasRenderingContext2D,
	view: MapView,
	pictures: MapPictures
): { missing: boolean } {
	const { box, chart } = view;
	// The box in whole cells, and a cell of fog round it so the fog's edge is soft there too.
	const x0 = Math.floor(box.x0 / CHART_CELL) * CHART_CELL - CHART_CELL;
	const y0 = Math.floor(box.y0 / CHART_CELL) * CHART_CELL - CHART_CELL;
	const x1 = Math.floor(box.x1 / CHART_CELL) * CHART_CELL + 2 * CHART_CELL;
	const y1 = Math.floor(box.y1 / CHART_CELL) * CHART_CELL + 2 * CHART_CELL;
	const across = x1 - x0;
	const down = y1 - y0;
	const atlasScale = Math.min(1, MAX_ATLAS / Math.max(across, down));
	const atlas = canvasOf('atlas', Math.ceil(across * atlasScale), Math.ceil(down * atlasScale));
	const actx = atlas.getContext('2d')!;
	actx.imageSmoothingEnabled = atlasScale < 1;
	// The fog, a pixel a cell, with `FOG_RIM` cells more of it all round, and the whole canvas
	// fog: drawn smooth, its edge then fades into fog, never into a transparent rim that lets
	// the tiles under it show through.
	// No bigger than the atlas may be: a chart of two patches far apart (a go-to to a far
	// player) is a box of millions of cells, then several to a pixel.
	const fogAcross = across / CHART_CELL + 2 * FOG_RIM;
	const fogDown = down / CHART_CELL + 2 * FOG_RIM;
	const fogScale = Math.min(1, MAX_ATLAS / Math.max(fogAcross, fogDown));
	const fog = canvasOf('fog', Math.ceil(fogAcross * fogScale), Math.ceil(fogDown * fogScale));
	const fctx = fog.getContext('2d')!;
	fctx.fillStyle = MAP_COLORS.fog;
	fctx.fillRect(0, 0, fog.width, fog.height);

	// The charted chunks in the box, nearest the middle first: a picture asked for first is
	// painted first. Read the box chunk by chunk when it is small (the round map), else the
	// chart's chunks: a box can hold far more chunks than any chart does.
	const chunks: { cx: number; cy: number; mask: number; d: number }[] = [];
	const mid = { cx: view.center.x / CHUNK_SIZE, cy: view.center.y / CHUNK_SIZE };
	const cx0 = Math.floor(x0 / CHUNK_SIZE);
	const cy0 = Math.floor(y0 / CHUNK_SIZE);
	const cx1 = Math.ceil(x1 / CHUNK_SIZE) - 1;
	const cy1 = Math.ceil(y1 / CHUNK_SIZE) - 1;
	const take = (cx: number, cy: number, mask: number): void => {
		chunks.push({ cx, cy, mask, d: (cx + 0.5 - mid.cx) ** 2 + (cy + 0.5 - mid.cy) ** 2 });
	};
	if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) <= chart.chunks.size) {
		for (let cy = cy0; cy <= cy1; cy++) {
			for (let cx = cx0; cx <= cx1; cx++) {
				const mask = chart.maskOf(cx, cy);
				if (mask !== 0) take(cx, cy, mask);
			}
		}
	} else {
		for (const { cx, cy, mask } of chart.charted()) {
			if (cx >= cx0 && cx <= cx1 && cy >= cy0 && cy <= cy1) take(cx, cy, mask);
		}
	}
	chunks.sort((a, b) => a.d - b.d);
	let missing = false;
	const tents: GridPos[] = [];
	for (const { cx, cy, mask } of chunks) {
		const picture = pictures.picture(view.seed, view.edits, cx, cy);
		if (!picture) {
			missing = true;
			continue;
		}
		const ax = (cx * CHUNK_SIZE - x0) * atlasScale;
		const ay = (cy * CHUNK_SIZE - y0) * atlasScale;
		actx.drawImage(picture.canvas, ax, ay, CHUNK_SIZE * atlasScale, CHUNK_SIZE * atlasScale);
		// The cells charted are clear of fog.
		for (let bit = 0; bit < CELLS * CELLS; bit++) {
			if (((mask >>> bit) & 1) === 0) continue;
			const fx = (cx * CHUNK_SIZE - x0) / CHART_CELL + (bit % CELLS) + FOG_RIM;
			const fy = (cy * CHUNK_SIZE - y0) / CHART_CELL + Math.floor(bit / CELLS) + FOG_RIM;
			fctx.clearRect(fx * fogScale, fy * fogScale, fogScale, fogScale);
		}
		if (view.tents === 0) continue;
		for (const tent of picture.tents) if (chart.has(tent.x, tent.y)) tents.push(tent);
	}

	// The world, turned as the camera is: its middle on the canvas's middle.
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.fillStyle = MAP_COLORS.fog;
	ctx.fillRect(0, 0, view.width, view.height);
	const turn = (): void => {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.translate(view.width / 2, view.height / 2);
		ctx.rotate(CAMERA_YAW);
		ctx.scale(view.scale, view.scale);
		ctx.translate(-view.center.x, -view.center.y);
	};
	turn();
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(atlas, 0, 0, across * atlasScale, down * atlasScale, x0, y0, across, down);
	// The fog, a pixel a cell, drawn smooth: its edge fades over a cell.
	ctx.imageSmoothingEnabled = true;
	const rim = FOG_RIM * CHART_CELL;
	ctx.drawImage(
		fog,
		0,
		0,
		fogAcross * fogScale,
		fogDown * fogScale,
		x0 - rim,
		y0 - rim,
		across + 2 * rim,
		down + 2 * rim
	);

	// The marks stand upright, the same size however big the tiles are.
	const onCanvas = (x: number, y: number): { px: number; py: number } => {
		const dx = (x - view.center.x) * view.scale;
		const dy = (y - view.center.y) * view.scale;
		const c = Math.cos(CAMERA_YAW);
		const s = Math.sin(CAMERA_YAW);
		return { px: view.width / 2 + dx * c - dy * s, py: view.height / 2 + dx * s + dy * c };
	};
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	for (const tent of tents) {
		const { px, py } = onCanvas(tent.x + 0.5, tent.y + 0.5);
		drawTent(ctx, px, py, view.tents);
	}
	if (view.chests > 0) drawChests(ctx, view, pictures, onCanvas);
	else mapShown.box = null;
	const me = onCanvas(view.player.x + 0.5, view.player.y + 0.5);
	drawPlayer(ctx, me.px, me.py, view.mark, view.facing);
	return { missing };
}

/**
 * The treasure chests' marks, wherever one stands in what the map shows, over
 * fog too: that is what sends a kid there. Only the ones found so far:
 * `pictures` looks for the rest, and the map is drawn again.
 */
function drawChests(
	ctx: CanvasRenderingContext2D,
	view: MapView,
	pictures: MapPictures,
	onCanvas: (x: number, y: number) => { px: number; py: number }
): void {
	const half = (Math.hypot(view.width, view.height) / 2 + view.mark) / view.scale;
	const shown = mapChestBox({
		x0: Math.floor(view.center.x - half),
		y0: Math.floor(view.center.y - half),
		x1: Math.ceil(view.center.x + half),
		y1: Math.ceil(view.center.y + half)
	});
	mapShown.box = shown;
	pictures.seek(view.seed, shown);
	for (const chest of view.edits.chestsIn(view.seed, shown, true)) {
		const { px, py } = onCanvas(chest.x + 0.5, chest.y + 0.5);
		drawChest(ctx, px, py, view.chests);
	}
}

/** A tent's mark: a little orange tent, its door dark. */
function drawTent(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
	ctx.beginPath();
	ctx.moveTo(x, y - r);
	ctx.lineTo(x + r, y + r * 0.75);
	ctx.lineTo(x - r, y + r * 0.75);
	ctx.closePath();
	ctx.fillStyle = MAP_COLORS.tent;
	ctx.strokeStyle = MAP_COLORS.tentEdge;
	ctx.lineWidth = Math.max(1, r * 0.22);
	ctx.lineJoin = 'round';
	ctx.fill();
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(x, y - r * 0.1);
	ctx.lineTo(x + r * 0.32, y + r * 0.75);
	ctx.lineTo(x - r * 0.32, y + r * 0.75);
	ctx.closePath();
	ctx.fillStyle = MAP_COLORS.tentEdge;
	ctx.fill();
}

/** A treasure chest's mark: a little chest, its lid's edge and its lock in gold. */
function drawChest(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
	const line = Math.max(1, r * 0.22);
	ctx.lineWidth = line;
	ctx.lineJoin = 'round';
	ctx.strokeStyle = MAP_COLORS.chestEdge;
	ctx.fillStyle = MAP_COLORS.chest;
	ctx.beginPath();
	ctx.rect(x - r, y - r * 0.75, r * 2, r * 1.5);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = MAP_COLORS.chestGold;
	ctx.fillRect(x - r + line / 2, y - r * 0.2, r * 2 - line, r * 0.25);
	ctx.fillRect(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.6);
}

/** The angle on the canvas a grid direction points, turned as the camera is. */
const FACING: Record<'up' | 'down' | 'left' | 'right', number> = {
	right: 0,
	down: Math.PI / 2,
	left: Math.PI,
	up: -Math.PI / 2
};

/** The trainer's mark: a coral disc ringed in white, with a point the way they face. */
function drawPlayer(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	r: number,
	facing: 'up' | 'down' | 'left' | 'right'
): void {
	const a = FACING[facing] + CAMERA_YAW;
	ctx.beginPath();
	ctx.moveTo(x + Math.cos(a) * r * 1.9, y + Math.sin(a) * r * 1.9);
	ctx.arc(x, y, r * 1.05, a + Math.PI * 0.32, a - Math.PI * 0.32 + Math.PI * 2);
	ctx.closePath();
	ctx.fillStyle = MAP_COLORS.ring;
	ctx.shadowColor = 'rgba(45, 42, 50, 0.35)';
	ctx.shadowBlur = r * 0.6;
	ctx.fill();
	ctx.shadowBlur = 0;
	ctx.shadowColor = 'transparent';
	ctx.beginPath();
	ctx.moveTo(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45);
	ctx.arc(x, y, r * 0.7, a + Math.PI * 0.3, a - Math.PI * 0.3 + Math.PI * 2);
	ctx.closePath();
	ctx.fillStyle = MAP_COLORS.player;
	ctx.fill();
}

/** One painter for the whole page: the round map and the whole map share their pictures. */
export const mapPictures = new MapPictures();
