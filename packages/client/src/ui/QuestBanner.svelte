<script lang="ts">
	import { getSkin, type PuzzleTopic } from '@mathgame/engine';
	import { badgeGoalOf } from '../badges/words';
	import { t } from '../copy';
	import { questBanner } from '../state/quest.svelte';
	import { skinPictures } from '../state/wardrobe.svelte';
	import TopicChips from './TopicChips.svelte';

	/**
	 * The quest under way ([[UI_SPEC]] § Explore mode, "The quest banner"):
	 * the skin it wins, its kind of puzzle and how many right answers so far.
	 * A right answer that counts lights it up and makes it dance
	 * (`state/quest.svelte.ts`); with reduced motion it only lights up. It
	 * takes no tap.
	 *
	 * Where (`where`): `explore`, at the top middle between the corners, over
	 * the druid's card too, the notes that share the place moving down
	 * (`--quest-room`); `battle`, in the top right corner, which a battle
	 * leaves free, and on a short screen (a phone held sideways), where the
	 * narration has that corner, under the other animal's box.
	 */
	let { where }: { where: 'explore' | 'battle' } = $props();
	const quest = $derived(questBanner.shown);
	const picture = $derived(quest ? skinPictures.pictures[quest.skin] : undefined);

	$effect(() => {
		if (!quest || where !== 'explore') return;
		const root = document.documentElement;
		root.classList.add('questing');
		return () => root.classList.remove('questing');
	});
</script>

{#if quest}
	<div
		class="banner {where}"
		class:lit={questBanner.lit}
		role="img"
		aria-label={t('doctor.quest.banner', {
			task: badgeGoalOf(quest.topic, quest.need),
			got: quest.got,
			need: quest.need
		})}
		data-keep-clear
	>
		{#key questBanner.dance}
			<div class="body" class:dance={questBanner.lit}>
				<span class="disc {getSkin(quest.skin)?.rarity}">
					{#if picture}<img src={picture} alt="" draggable="false" />{/if}
				</span>
				<TopicChips topics={[quest.topic as PuzzleTopic]} />
				<span class="count">{t('doctor.quest.progress', { got: quest.got, need: quest.need })}</span
				>
				<span class="bar"><i style="width: {(100 * quest.got) / quest.need}%"></i></span>
			</div>
		{/key}
	</div>
{/if}

<style>
	.banner {
		position: absolute;
		pointer-events: none;
	}
	.explore {
		top: calc(12px + var(--safe-top));
		left: 50%;
		transform: translateX(-50%);
	}
	.battle {
		top: calc(16px + var(--safe-top));
		right: calc(16px + var(--safe-right));
	}
	.body {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 5px 18px 5px 6px;
		border-radius: 999px;
		background: var(--panel-cream);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
	}
	.disc {
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--rarity) 30%, white);
		box-shadow: inset 0 0 0 3px var(--rarity);
	}
	.common {
		--rarity: #56c271;
	}
	.rare {
		--rarity: #3d7be8;
	}
	.epic {
		--rarity: #9b6bd6;
	}
	.legendary {
		--rarity: #f5b83d;
	}
	.disc img {
		width: 38px;
		height: 38px;
		object-fit: contain;
	}
	.count {
		font-size: 20px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bar {
		width: 96px;
		height: 12px;
		border-radius: 6px;
		overflow: hidden;
		background: rgba(45, 42, 50, 0.14);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 6px;
		background: var(--accent);
		transition: width 0.5s ease-out;
	}
	.lit .body {
		background: #ffe9a8;
		box-shadow:
			0 0 0 4px #ffc93c,
			0 0 26px 8px rgba(255, 201, 60, 0.75),
			var(--hud-shadow);
	}
	.dance {
		animation: dance 0.9s ease-in-out;
	}
	@keyframes dance {
		0%,
		100% {
			transform: none;
		}
		15% {
			transform: translateY(6px) rotate(-5deg) scale(1.08);
		}
		35% {
			transform: rotate(5deg) scale(1.12);
		}
		55% {
			transform: translateY(6px) rotate(-4deg) scale(1.1);
		}
		75% {
			transform: rotate(3deg) scale(1.05);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dance {
			animation: none;
		}
		.bar i {
			transition: none;
		}
	}
	/* A phone held sideways: smaller, no bar, in the gap between the corners. */
	@media (max-height: 560px) {
		.explore {
			top: calc(14px + var(--safe-top));
		}
		.battle {
			top: calc(76px + var(--safe-top));
			right: auto;
			left: calc(16px + var(--safe-left));
		}
		.body {
			gap: 6px;
			padding: 3px 12px 3px 4px;
		}
		.disc {
			width: 32px;
			height: 32px;
		}
		.disc img {
			width: 28px;
			height: 28px;
		}
		.count {
			font-size: 17px;
		}
		.bar {
			display: none;
		}
	}
</style>
