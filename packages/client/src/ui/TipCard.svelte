<script lang="ts">
	/**
	 * The tip card ([[UI_SPEC]] § Explore mode, "Tips"): at the top of the
	 * bottom column, over the message line, "Did you know?" and the tip the
	 * "?" button or key showed (`tip.shown`, a copy key, worded here so a change
	 * of language re-words it). "Another tip" is the `?` key again, the close
	 * button Escape; keys are `explore/tip-card.ts`'s. The game goes on under it.
	 */
	import { scale } from 'svelte/transition';
	import { t } from '../copy';
	import { tipParams } from '../tips';
	import { TIP_KEY } from '../explore/tip-card';
	import { unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { motion } from '../motion';
	import { tip } from '../state/tip.svelte';
</script>

{#if tip.shown !== null}
	{#key tip.serial}
		<div class="tip" role="status" in:scale={{ duration: motion.reduced ? 0 : 180, start: 0.92 }}>
			<span class="mark" aria-hidden="true">?</span>
			<div class="words">
				<div class="title">{t('tips.title')}</div>
				<div class="text">{t(tip.shown, tipParams(tip.shown))}</div>
				<button type="button" class="more" data-press={TIP_KEY} {@attach unfocusable}>
					{#if !touch.on}<kbd>?</kbd>{/if}{t('tips.more')}
				</button>
			</div>
			<button
				type="button"
				class="close"
				data-press="Escape"
				aria-label={t('tips.close')}
				{@attach unfocusable}
			>
				<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2 10 10M10 2 2 10" /></svg>
			</button>
		</div>
	{/key}
{/if}

<style>
	.tip {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 12px;
		box-sizing: border-box;
		width: min(440px, 100%);
		padding: 12px 40px 10px 14px;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
		text-align: left;
	}
	.mark {
		flex: none;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 22px;
		line-height: 1;
	}
	.words {
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
	}
	.title {
		font-weight: 800;
		font-size: 16px;
		color: var(--accent-edge);
	}
	.text {
		font-weight: 700;
		font-size: 18px;
		line-height: 1.3;
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 6px;
		padding: 4px 12px;
		border-radius: 999px;
		background: rgba(0, 0, 0, 0.06);
		font-weight: 800;
		font-size: 16px;
		color: var(--panel-ink);
	}
	.more:active {
		transform: scale(0.97);
	}
	:global(.touch) .more {
		min-height: 40px;
		padding: 0 16px;
	}
	kbd {
		display: inline-block;
		min-width: 12px;
		font-family: inherit;
		font-size: 16px;
		line-height: 1.3;
		text-align: center;
		padding: 0 6px;
		border-radius: 7px;
		background: rgba(0, 0, 0, 0.1);
		box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.12);
	}
	.close {
		position: absolute;
		top: 4px;
		right: 4px;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: none;
	}
	:global(.touch) .close {
		width: 44px;
		height: 44px;
		top: 0;
		right: 0;
	}
	.close svg {
		width: 12px;
		height: 12px;
		stroke: var(--panel-ink);
		stroke-width: 2.2;
		stroke-linecap: round;
		opacity: 0.55;
	}
	/*
	 * A phone held sideways: the column between the D-pad and the thumbs'
	 * buttons is narrow (203 px at 667×375) and the room over it short, so the
	 * disc goes and the words are a little smaller, leaving the tip the width.
	 * And the card stands over the bottom of the column instead of on top of
	 * it: stacked on a message of two lines and two badges' notes it ran off
	 * the top of the screen. It covers what is under it (the message line, the
	 * Challenge button, a note) until it is put away, and its height is the
	 * tip's alone. As wide as the column may be (`.bottom`'s `max-width`).
	 */
	@media (max-height: 560px) {
		.tip {
			position: absolute;
			bottom: 0;
			left: 50%;
			translate: -50% 0;
			z-index: 1;
			/* Solid: what it covers must not show through. */
			background: var(--panel-cream);
			width: min(
				440px,
				calc(100vw - 2 * (16px + 160px + 12px + max(var(--safe-left), var(--safe-right))))
			);
			padding: 6px 36px 8px 12px;
		}
		:global(.touch) .tip {
			width: min(
				440px,
				calc(100vw - 2 * (20px + var(--tap) * 4 + 20px + max(var(--safe-left), var(--safe-right))))
			);
		}
		.mark {
			display: none;
		}
		.text {
			font-size: 16px;
			line-height: 1.25;
		}
		.more {
			margin-top: 4px;
		}
		:global(.touch) .more {
			min-height: 36px;
		}
		:global(.touch) .close {
			width: 36px;
			height: 36px;
		}
	}
</style>
