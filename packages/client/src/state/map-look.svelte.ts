import {
	MAX_TILE,
	clampLook,
	fitScale,
	mapBox,
	openingLook,
	panLook,
	zoomLook,
	type Frame,
	type Look,
	type Point
} from '../map/look';
import { game } from './game.svelte';

/**
 * Where the open whole map is looking. The keys (`PauseController`) and the
 * pointer (`MapPage`) both move it here; `MapPage` says how big its frame is.
 */
class MapLook {
	frame = $state.raw<Frame>({ width: 0, height: 0 });
	/** Where the kid moved it to; null as it opened. */
	private moved = $state.raw<Look | null>(null);

	readonly box = $derived(mapBox(game.chart.bounds(), game.pos));
	readonly look = $derived(
		this.moved
			? clampLook(this.moved, this.box, this.frame)
			: openingLook(this.box, this.frame, game.pos)
	);
	readonly canZoomIn = $derived(this.look.scale < MAX_TILE * 0.999);
	readonly canZoomOut = $derived(this.look.scale > fitScale(this.box, this.frame) * 1.001);

	/** The frame is on the page: before that there is nothing to move. */
	private get ready(): boolean {
		return this.frame.width >= 1 && this.frame.height >= 1;
	}

	zoom(factor: number, at: Point = { x: 0, y: 0 }): void {
		if (this.ready) this.moved = zoomLook(this.look, factor, at, this.box, this.frame);
	}

	pan(x: number, y: number): void {
		if (this.ready) this.moved = panLook(this.look, { x, y }, this.box, this.frame);
	}

	/** As the map opens: the kid in view, at the usual size. */
	reset(): void {
		this.moved = null;
	}
}

export const mapLook = new MapLook();
