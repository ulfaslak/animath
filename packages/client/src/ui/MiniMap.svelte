<script lang="ts">
	/**
	 * The round map in the explore HUD's top right corner ([[UI_SPEC]] § Explore
	 * mode, "The map"), while the kid owns this land's map: the world round
	 * them, turned as the camera is, the trainer's mark in the middle and the
	 * tents' marks. It follows them tile by tile. A tap or a click opens the
	 * whole map (`MAP_KEY`), as M does.
	 */
	import { untrack } from 'svelte';
	import { t } from '../copy';
	import { flags } from '../flags';
	import { MAP_KEY, unfocusable } from '../input/press';
	import { ROUND_SHOWN as SHOWN, SPOT_MARK } from '../map/look';
	import { drawMap, mapPictures } from '../map/paint';
	import { game } from '../state/game.svelte';

	/** Its size on the page, in CSS pixels. */
	const SIZE = 132;

	let canvas: HTMLCanvasElement | undefined = $state();
	/** Bumped when more chunks' pictures are painted, to draw again. */
	let painted = $state(0);

	$effect(() => mapPictures.subscribe(() => painted++));

	// The whole map's pictures, painted while the kid plays, so it opens filled in.
	$effect(() => {
		const { seed, edits, chart } = game;
		untrack(() => mapPictures.prefill(seed, edits, chart, game.pos));
	});

	$effect(() => {
		void painted;
		if (!canvas) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const px = Math.round(SIZE * dpr);
		if (canvas.width !== px) {
			canvas.width = px;
			canvas.height = px;
		}
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const pos = game.pos;
		drawMap(
			ctx,
			{
				seed: game.seed,
				edits: game.edits,
				chart: game.chart,
				center: { x: pos.x + 0.5, y: pos.y + 0.5 },
				scale: px / (2 * SHOWN + 1),
				width: px,
				height: px,
				box: {
					x0: pos.x - SHOWN - 1,
					y0: pos.y - SHOWN - 1,
					x1: pos.x + SHOWN + 1,
					y1: pos.y + SHOWN + 1
				},
				player: pos,
				facing: game.facing,
				mark: 5 * dpr,
				tents: 5 * SPOT_MARK * dpr,
				chests: 5 * SPOT_MARK * dpr
			},
			mapPictures
		);
	});
</script>

<button
	type="button"
	class="minimap"
	class:below-debug={flags.debug}
	data-press={MAP_KEY}
	data-keep-clear
	aria-label={t('map.open')}
	{@attach unfocusable}
>
	<canvas bind:this={canvas} style:width="{SIZE}px" style:height="{SIZE}px"></canvas>
</button>

<style>
	/*
	 * The top right corner, over the tokens, puzzles, badges and tools, which
	 * stand under it (`Hud`). A cream rim, as the HUD's pills have. On a
	 * phone held sideways there is no room for it: the map's chip opens the
	 * whole map there.
	 */
	.minimap {
		position: absolute;
		top: calc(16px + var(--safe-top));
		right: calc(16px + var(--safe-right));
		width: 132px;
		height: 132px;
		padding: 0;
		border: 4px solid var(--panel-bg);
		box-sizing: content-box;
		border-radius: 50%;
		overflow: hidden;
		background: #efe6d3;
		box-shadow: var(--hud-shadow);
		pointer-events: auto;
		cursor: pointer;
	}
	/* With `?debug` the position and the cues have the corner, as for the column under it. */
	.minimap.below-debug {
		top: calc(100px + var(--safe-top));
	}
	.minimap canvas {
		display: block;
	}
	.minimap:active {
		transform: scale(0.97);
	}
	@media (max-height: 560px) {
		.minimap {
			display: none;
		}
	}
</style>
