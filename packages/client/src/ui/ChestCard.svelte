<script lang="ts">
	import { CHEST_CHANCES } from '@mathgame/engine';
	import { t } from '../copy';
	import { optionKey, unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { moneyWords } from '../money';
	import { chest } from '../state/chest.svelte';
	import ChestIcon from './ChestIcon.svelte';
	import PuzzlePanel from './PuzzlePanel.svelte';

	/**
	 * A treasure chest ([[UI_SPEC]] § Explore mode, "Treasure chests"): over the
	 * world at the bottom of the screen, where the druid's card is, the chest
	 * with the chances left beside its one puzzle; then, unless a skin came out
	 * of it, how it ended, until OK. Its keys are `chest/controller.ts`'s.
	 */
	const lines = $derived.by((): [title: string, body: string] => {
		const end = chest.end;
		switch (end?.how) {
			case 'tokens':
				return [
					t('chest.tokens', { count: end.amount, money: moneyWords() }),
					t('chest.tokensBody')
				];
			case 'taken':
				return [
					end.by === undefined ? t('chest.takenSomeone') : t('chest.taken', { name: end.by }),
					t('chest.another')
				];
			default:
				return [t('chest.gone'), t('chest.another')];
		}
	});
</script>

<div class="chest" role="dialog" aria-label={t('chest.title')}>
	{#if chest.screen === 'end'}
		<div class="card end">
			<ChestIcon state={chest.end?.how === 'tokens' ? 'open' : 'shut'} />
			<div class="said">
				<div class="title">{lines[0]}</div>
				<div class="body">{lines[1]}</div>
			</div>
			<button type="button" class="ok" data-press={optionKey(0)} {@attach unfocusable}>
				{t('chest.ok')}
			</button>
		</div>
	{:else if chest.puzzle}
		<div class="card side" class:shake={chest.judged?.correct === false}>
			<div class="picture"><ChestIcon state={chest.judged?.correct ? 'open' : 'shut'} /></div>
			<div class="title">{t('chest.title')}</div>
			<div class="chances" aria-hidden="true">
				{#each { length: CHEST_CHANCES }, i (i)}
					<span class="chance" class:used={i >= chest.left}></span>
				{/each}
			</div>
			<div class="left">{t('chest.chances', { count: chest.left })}</div>
		</div>
		<div class="card puzzle">
			<PuzzlePanel
				puzzle={chest.puzzle}
				input={chest.input}
				judged={chest.judged}
				typing={chest.screen === 'puzzle'}
				hinted={chest.hinted}
				back={t('chest.later')}
			/>
		</div>
	{/if}
</div>

<style>
	.chest {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: var(--doctor-panel);
		display: flex;
		justify-content: center;
		align-items: stretch;
		gap: 12px;
		padding: 0 calc(16px + var(--safe-right)) calc(16px + var(--safe-bottom))
			calc(16px + var(--safe-left));
		box-sizing: border-box;
	}
	:global(.touch) .chest {
		padding-top: calc(8px + var(--safe-top));
	}
	.card {
		box-sizing: border-box;
		min-height: 0;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
		pointer-events: auto;
	}
	.side {
		flex: none;
		width: 220px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 12px;
		text-align: center;
	}
	.puzzle {
		flex: 0 1 760px;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 12px 18px;
		text-align: center;
	}
	.title {
		font-weight: 800;
		font-size: 20px;
		text-wrap: balance;
	}
	.left,
	.body {
		font-weight: 600;
		font-size: 16px;
		text-wrap: balance;
	}
	.chances {
		display: flex;
		gap: 8px;
	}
	.chance {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--warn);
		box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.12);
	}
	.chance.used {
		background: transparent;
	}
	.end {
		align-self: end;
		display: flex;
		align-items: center;
		gap: 20px;
		max-width: 100%;
		padding: 18px 26px;
	}
	.said {
		display: grid;
		gap: 4px;
	}
	.ok {
		flex: none;
		min-height: var(--tap);
		padding: 0 26px;
		border-radius: 24px;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 18px;
	}
	.ok:active {
		transform: scale(0.97);
	}
	.shake .picture {
		animation: rattle 0.4s ease-out;
	}
	@keyframes rattle {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-6deg);
		}
		75% {
			transform: rotate(6deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shake .picture {
			animation: none;
		}
	}
	/* A phone held sideways: the puzzle needs the width, the chest is small. */
	@media (max-height: 560px) {
		.side {
			width: 132px;
			gap: 4px;
			padding: 8px;
		}
		.side .title {
			font-size: 16px;
		}
		.side :global(svg) {
			width: 60px;
			height: 50px;
		}
		.puzzle {
			padding: 8px 12px;
		}
	}
</style>
