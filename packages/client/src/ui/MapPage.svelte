<script lang="ts">
	/**
	 * The whole map ([[UI_SPEC]] § Explore mode, "The map"), in the pause
	 * menu's place (its `map` screen): what this land's map has charted of the
	 * world the kid is in, fog round it, turned as the camera is. It opens
	 * round the kid (`openingLook`); a drag moves it, a wheel, a pinch and the
	 * buttons zoom it, and zoomed far out the tents' marks go, then the
	 * chests'. M, Escape or Back goes back to the game (`PauseController`'s
	 * keys, the zoom's and the arrows too).
	 */
	import type { Attachment } from 'svelte/attachments';
	import { t } from '../copy';
	import { unfocusable } from '../input/press';
	import { MARK, marksAt, seenBox } from '../map/look';
	import { drawMap, mapPictures } from '../map/paint';
	import { game } from '../state/game.svelte';
	import { mapLook } from '../state/map-look.svelte';

	/** How fast a wheel zooms, a CSS pixel of it; a trackpad's pinch (a wheel with Ctrl) says far smaller numbers. */
	const WHEEL = 0.0015;
	const WHEEL_PINCH = 0.01;
	/** A wheel that counts in lines (Firefox's), in pixels a line. */
	const LINE = 30;

	let canvas: HTMLCanvasElement | undefined = $state();
	let frameWidth = $state(0);
	let frameHeight = $state(0);
	let painted = $state(0);

	const marks = $derived(marksAt(game.seed, mapLook.look.scale));

	$effect(() => {
		mapLook.frame = { width: frameWidth, height: frameHeight };
	});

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
		const { frame, look, box } = mapLook;
		if (!canvas || frame.width < 1 || frame.height < 1) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const width = Math.round(frame.width * dpr);
		const height = Math.round(frame.height * dpr);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		// What an earlier look asked for and is out of sight now waits no more: `drawMap` asks
		// again for all that is missing in this one.
		mapPictures.forgetWanted();
		drawMap(
			ctx,
			{
				seed: game.seed,
				edits: game.edits,
				chart: game.chart,
				center: look.center,
				scale: look.scale * dpr,
				width,
				height,
				box: seenBox(look, box, frame),
				player: game.pos,
				facing: game.facing,
				mark: MARK * dpr,
				tents: marks.tents * dpr,
				chests: marks.chests * dpr
			},
			mapPictures
		);
	});

	/** One pointer drags the map; two pinch it, the spot between them staying between them. */
	const moves: Attachment<HTMLElement> = (node) => {
		const held = new Map<number, { x: number; y: number }>();
		const middle = (): { x: number; y: number; apart: number } => {
			const [a, b] = [...held.values()];
			if (!a) return { x: 0, y: 0, apart: 0 };
			if (!b) return { ...a, apart: 0 };
			return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
		};
		/** A spot on the page, from the frame's middle. */
		const fromMiddle = (x: number, y: number): { x: number; y: number } => {
			const r = node.getBoundingClientRect();
			return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
		};
		const down = (e: PointerEvent): void => {
			if (e.button !== 0 || held.size >= 2) return;
			node.setPointerCapture(e.pointerId);
			held.set(e.pointerId, { x: e.clientX, y: e.clientY });
		};
		const move = (e: PointerEvent): void => {
			if (!held.has(e.pointerId)) return;
			const was = middle();
			held.set(e.pointerId, { x: e.clientX, y: e.clientY });
			const now = middle();
			mapLook.pan(was.x - now.x, was.y - now.y);
			if (was.apart > 0 && now.apart > 0) {
				mapLook.zoom(now.apart / was.apart, fromMiddle(now.x, now.y));
			}
		};
		const up = (e: PointerEvent): void => void held.delete(e.pointerId);
		const wheel = (e: WheelEvent): void => {
			e.preventDefault();
			const px = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE);
			const by = Math.exp(-px * (e.ctrlKey ? WHEEL_PINCH : WHEEL));
			mapLook.zoom(Math.min(Math.max(by, 0.5), 2), fromMiddle(e.clientX, e.clientY));
		};
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', up);
		node.addEventListener('pointercancel', up);
		node.addEventListener('lostpointercapture', up);
		node.addEventListener('wheel', wheel, { passive: false });
		return () => {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', up);
			node.removeEventListener('lostpointercapture', up);
			node.removeEventListener('wheel', wheel);
		};
	};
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
			<canvas bind:this={canvas} {@attach moves}></canvas>
			<div class="zoom">
				<button
					type="button"
					data-press="+"
					aria-label={t('map.zoomIn')}
					aria-disabled={!mapLook.canZoomIn}
					{@attach unfocusable}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
				</button>
				<button
					type="button"
					data-press="-"
					aria-label={t('map.zoomOut')}
					aria-disabled={!mapLook.canZoomOut}
					{@attach unfocusable}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
				</button>
				<button type="button" data-press="0" aria-label={t('map.findMe')} {@attach unfocusable}>
					<span class="me"></span>
				</button>
			</div>
		</div>
		<div class="caption">
			{t(marks.tents ? 'map.caption' : marks.chests ? 'map.hiddenTents' : 'map.hiddenBoth')}
		</div>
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
		touch-action: none;
		cursor: grab;
	}
	.frame canvas:active {
		cursor: grabbing;
	}
	/* In the corner, clear of the map's middle. */
	.zoom {
		position: absolute;
		right: 10px;
		bottom: 10px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.zoom button {
		display: grid;
		place-items: center;
		width: var(--tap);
		height: var(--tap);
		padding: 0;
		border-radius: 50%;
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
	}
	.zoom button:active {
		transform: scale(0.94);
	}
	.zoom button[aria-disabled='true'] > * {
		opacity: 0.3;
	}
	.zoom svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 3.5;
		stroke-linecap: round;
	}
	/* The trainer's mark, as on the map. */
	.me {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: #f0715a;
		box-shadow: 0 0 0 3px #ffffff;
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
