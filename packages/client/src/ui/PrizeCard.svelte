<script lang="ts">
	import { t } from '../copy';
	import { optionKey, unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import SkinPrize from './SkinPrize.svelte';

	/**
	 * A skin won away from the druid's calendar ([[UI_SPEC]] § Explore mode, "A
	 * skin won"), on a card in the middle of the world until Thank you!. When it
	 * comes and goes, and its keys, are `explore/prize-card.ts`'s; a tap on
	 * Thank you! is the key `option:0`, as on the druid's.
	 */
	let { skin }: { skin: string } = $props();
</script>

<div class="shade">
	<div class="card" role="dialog" aria-label={t('skins.won')}>
		<SkinPrize {skin} />
		<button type="button" class="thanks" data-press={optionKey(0)} {@attach unfocusable}>
			{t('doctor.ask.ok')}
		</button>
		{#if !touch.on}<div class="keys">{t('doctor.ask.toldKeys')}</div>{/if}
	</div>
</div>

<style>
	.shade {
		position: absolute;
		inset: 0;
		/* Over the HUD's open card (3), under a trip's cover (4). */
		z-index: 3;
		display: grid;
		place-items: center;
		background: rgba(45, 42, 50, 0.3);
		padding: calc(16px + var(--safe-top)) calc(16px + var(--safe-right))
			calc(16px + var(--safe-bottom)) calc(16px + var(--safe-left));
		pointer-events: auto;
	}
	.card {
		display: grid;
		justify-items: center;
		gap: 16px;
		max-width: min(520px, 100%);
		box-sizing: border-box;
		padding: 22px 26px 16px;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
	}
	.thanks {
		min-height: var(--tap);
		padding: 0 26px;
		border-radius: 24px;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 18px;
	}
	.thanks:active {
		transform: scale(0.97);
	}
	.keys {
		font-weight: 600;
		font-size: 16px;
		opacity: 0.7;
	}
</style>
