<script lang="ts">
	/**
	 * The whole map ([[UI_SPEC]] § Explore mode, "The map"), in the pause
	 * menu's place (its `map` screen): everything this land's map has charted
	 * of the world the kid is in, fog round it, turned as the camera is, and
	 * as big as the card lets it be. The trainer's mark and the tents'. M,
	 * Escape or Back goes back to the game (`PauseController`'s keys).
	 */
	import { CAMERA_YAW } from '../render/renderer';
	import { t } from '../copy';
	import { unfocusable } from '../input/press';
	import { drawMap, mapPictures } from '../map/paint';
	import { game } from '../state/game.svelte';

	/** The biggest a tile is drawn, in CSS pixels: a map just bought is not a blown-up blur. */
	const MAX_TILE = 10;
	/** Room left round what is charted, a share of the frame. */
	const MARGIN = 0.06;

	let canvas: HTMLCanvasElement | undefined = $state();
	let frameWidth = $state(0);
	let frameHeight = $state(0);
	let painted = $state(0);

	$effect(() => {
		const stop = mapPictures.subscribe(() => painted++);
		return () => {
			stop();
			// Nothing on screen asks for the far chunks any more.
			mapPictures.forgetWanted();
		};
	});

	$effect(() => {
		void painted;
		if (!canvas || frameWidth < 1 || frameHeight < 1) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const width = Math.round(frameWidth * dpr);
		const height = Math.round(frameHeight * dpr);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const pos = game.pos;
		// Everything charted, and where the kid stands whatever it holds.
		const charted = game.chart.bounds();
		const box = {
			x0: Math.min(charted?.x0 ?? pos.x, pos.x - 2),
			y0: Math.min(charted?.y0 ?? pos.y, pos.y - 2),
			x1: Math.max(charted?.x1 ?? pos.x, pos.x + 2),
			y1: Math.max(charted?.y1 ?? pos.y, pos.y + 2)
		};
		// The box turned as the camera is: how wide and tall it stands on the screen, in tiles.
		const across = box.x1 - box.x0 + 1;
		const down = box.y1 - box.y0 + 1;
		const c = Math.abs(Math.cos(CAMERA_YAW));
		const s = Math.abs(Math.sin(CAMERA_YAW));
		const wide = across * c + down * s;
		const tall = across * s + down * c;
		const fit = Math.min(width / wide, height / tall) * (1 - 2 * MARGIN);
		drawMap(
			ctx,
			{
				seed: game.seed,
				edits: game.edits,
				chart: game.chart,
				center: { x: (box.x0 + box.x1 + 1) / 2, y: (box.y0 + box.y1 + 1) / 2 },
				scale: Math.min(fit, MAX_TILE * dpr),
				width,
				height,
				box,
				player: pos,
				facing: game.facing,
				mark: 7 * dpr
			},
			mapPictures
		);
	});
</script>

<div class="shade">
	<div class="card" role="dialog" aria-labelledby="map-heading">
		<div class="title-line">
			<div class="title" id="map-heading">{t('map.title')}</div>
			<span class="where">
				{t('map.where', { land: t(`lands.${game.land}.name`), world: game.world })}
			</span>
			<button type="button" class="pill back" data-press="Escape" {@attach unfocusable}>
				{t('pause.back')}
			</button>
		</div>
		<div class="frame" bind:clientWidth={frameWidth} bind:clientHeight={frameHeight}>
			<canvas bind:this={canvas}></canvas>
		</div>
		<div class="caption">{t('map.caption')}</div>
	</div>
</div>

<style>
	.shade {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		padding: calc(16px + var(--safe-top)) calc(16px + var(--safe-right))
			calc(16px + var(--safe-bottom)) calc(16px + var(--safe-left));
		background: rgba(45, 42, 50, 0.3);
		pointer-events: auto;
	}
	/* As big as the pause menu: the map takes all of it the title and the caption leave. */
	.card {
		width: min(1000px, 100%);
		height: 100%;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		padding: 18px 22px 16px;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
	}
	.title-line {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 10px;
	}
	.title {
		font-weight: 800;
		font-size: 34px;
		line-height: 1.1;
		opacity: 0.7;
	}
	.where {
		flex: 1;
		min-width: 0;
		font-weight: 800;
		font-size: 18px;
		text-align: right;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		padding: 0 22px;
		border-radius: 24px;
		background: rgba(0, 0, 0, 0.08);
		font-weight: 800;
		font-size: 18px;
	}
	.pill:active {
		transform: scale(0.97);
	}
	.frame {
		flex: 1;
		min-height: 0;
		position: relative;
		border-radius: 14px;
		overflow: hidden;
		background: #efe6d3;
	}
	.frame canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.caption {
		margin-top: 8px;
		font-weight: 700;
		font-size: 16px;
		text-align: center;
		opacity: 0.75;
	}
	/* A phone held sideways: less round the map, so it keeps most of the screen. */
	@media (max-height: 560px) {
		.shade {
			padding: calc(8px + var(--safe-top)) calc(8px + var(--safe-right))
				calc(8px + var(--safe-bottom)) calc(8px + var(--safe-left));
		}
		.card {
			padding: 10px 14px;
		}
		.title {
			font-size: 26px;
		}
		.title-line {
			margin-bottom: 6px;
		}
		.caption {
			display: none;
		}
	}
</style>
