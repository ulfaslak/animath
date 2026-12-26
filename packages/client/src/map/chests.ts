import type { TileBox } from '@mathgame/engine';

/**
 * The tiles the map drawn last shows, fog and all: the page asks the server
 * which of the chests in it are opened (`presence/controller.ts`), so a kid is
 * never sent to one that is gone.
 */
export const mapShown: { box: TileBox | null } = { box: null };

/**
 * The most tiles from its middle a map looks for treasure chests. A map
 * wider than this (two patches charted very far apart) shows a tile as a
 * speck, and holds more chests than anyone could tell apart.
 */
const FAR = 1500;

/** The part of a map's box its treasure chests are looked for in: all of it, but for a giant one. */
export function mapChestBox(box: TileBox): TileBox {
	const x = Math.round((box.x0 + box.x1) / 2);
	const y = Math.round((box.y0 + box.y1) / 2);
	return {
		x0: Math.max(box.x0, x - FAR),
		y0: Math.max(box.y0, y - FAR),
		x1: Math.min(box.x1, x + FAR),
		y1: Math.min(box.y1, y + FAR)
	};
}
