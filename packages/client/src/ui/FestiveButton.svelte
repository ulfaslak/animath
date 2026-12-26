<script lang="ts">
	/**
	 * The festival's button ([[UI_SPEC]] § Doctor, "The festive button"), up
	 * while Christmas's calendar or a holiday is and the druid's card is open:
	 * a pill in the festival's colour with a little picture (a tree, a barrel,
	 * an egg, a pumpkin), rimmed in gold, that bobs and shines in the middle
	 * of the world over the card, with the number of doors that wait to be
	 * opened in a gold bubble and, with a keyboard, its key. A tap is the key
	 * `tab:calendar`, as C and J are: it opens the festival's card.
	 *
	 * `docked`: on a phone held sideways, where the card leaves no world in
	 * view, the button is the little picture in the card's top corner, in
	 * place of the druid's name, and only shines.
	 */
	import { festivalWords } from '../doctor/festival';
	import { tabKey, unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { doctor } from '../state/doctor.svelte';
	import HolidayThing from './HolidayThing.svelte';

	let { docked = false }: { docked?: boolean } = $props();

	/** The doors whose day has come still shut: `doorsOpened` holds only the ones open today. */
	const waiting = $derived(Math.max(0, doctor.doorsOpen - doctor.doorsOpened.length));
</script>

<button
	type="button"
	class="festive-button {doctor.festival}"
	class:docked
	data-press={tabKey('calendar')}
	aria-label={festivalWords(doctor.festival, 'button')}
	{@attach unfocusable}
>
	<!-- The face and its bubble together: the bubble sits on the face, wherever the button's
	     edge is (on touch the docked one reaches a finger's width round its face). -->
	<span class="pill">
		<span class="face">
			{#if doctor.festival === 'christmas'}
				<svg class="tree" viewBox="0 0 24 28" aria-hidden="true">
					<path class="needles" d="M12 4 20 15h-3.5l5 7.5H2.5l5-7.5H4Z" />
					<rect class="trunk" x="10" y="22.5" width="4" height="4" rx="1" />
					<path
						class="star"
						d="m12 0 1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 6.2 9.5 7.6l.6-2.8L8 2.9l2.8-.3Z"
					/>
					<circle class="bauble" cx="9" cy="17.5" r="1.4" />
					<circle class="bauble" cx="15.5" cy="19.5" r="1.4" />
					<circle class="bauble" cx="12" cy="12" r="1.2" />
				</svg>
			{:else}
				<HolidayThing holiday={doctor.festival} n={7} size={docked ? 25 : 36} button />
			{/if}
			{#if !docked}<span class="word">{festivalWords(doctor.festival, 'button')}</span>{/if}
			{#if !docked && !touch.on}<kbd>{festivalWords(doctor.festival, 'key')}</kbd>{/if}
			<span class="sheen" aria-hidden="true"></span>
		</span>
		{#if waiting > 0}<span class="count">{waiting}</span>{/if}
	</span>
	{#if !docked}
		<svg class="sparkle one" viewBox="0 0 10 10" aria-hidden="true"
			><path d="M5 0 6 4 10 5 6 6 5 10 4 6 0 5 4 4Z" /></svg
		>
		<svg class="sparkle two" viewBox="0 0 10 10" aria-hidden="true"
			><path d="M5 0 6 4 10 5 6 6 5 10 4 6 0 5 4 4Z" /></svg
		>
		<svg class="sparkle three" viewBox="0 0 10 10" aria-hidden="true"
			><path d="M5 0 6 4 10 5 6 6 5 10 4 6 0 5 4 4Z" /></svg
		>
	{/if}
</button>

<style>
	.festive-button {
		--light: #e65050;
		--colour: #d63a3a;
		--edge: #a82626;
		--gold: var(--warn);
		position: absolute;
		left: 50%;
		/* In the middle of the world over the card: halfway down what the card leaves in view. */
		top: calc((100% - var(--doctor-panel)) / 2);
		translate: -50% -50%;
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		color: white;
		cursor: pointer;
		animation: bob 2.4s ease-in-out infinite;
	}
	.fastelavn {
		--light: #9b6bd6;
		--colour: #7d4fc4;
		--edge: #583394;
	}
	.easter {
		--light: #56b067;
		--colour: #3a8a4c;
		--edge: #27683a;
	}
	.halloween {
		--light: #e8762b;
		--colour: #c2570c;
		--edge: #8a3b05;
	}
	.pill {
		position: relative;
		display: block;
	}
	.face {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 22px 10px 16px;
		border-radius: 999px;
		overflow: hidden;
		background: linear-gradient(180deg, var(--light), var(--colour) 60%);
		border: 3px solid var(--gold);
		/* The chunky toy button's edge under its face, and a warm glow round it. */
		box-shadow:
			0 var(--press) 0 var(--edge),
			0 0 22px rgba(245, 184, 61, 0.75),
			var(--hud-shadow);
	}
	.festive-button:active .face {
		translate: 0 var(--press);
		box-shadow:
			0 0 0 var(--edge),
			0 0 22px rgba(245, 184, 61, 0.75);
	}
	.tree {
		flex: none;
		width: 30px;
		height: 35px;
	}
	.needles {
		fill: #3a9a52;
		stroke: #2c7a43;
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.trunk {
		fill: #8b5a3c;
	}
	.star {
		fill: var(--gold);
	}
	.bauble {
		fill: var(--colour);
		stroke: white;
		stroke-width: 0.6;
	}
	.word {
		font-weight: 800;
		font-size: 22px;
		white-space: nowrap;
		text-shadow: 0 1px 0 var(--edge);
	}
	kbd {
		font-family: inherit;
		font-weight: 800;
		font-size: 16px;
		padding: 0 8px;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.22);
	}
	/* A shine that sweeps across the face every few seconds. */
	.sheen {
		position: absolute;
		inset: -10px auto -10px 0;
		width: 40px;
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0),
			rgba(255, 255, 255, 0.55),
			rgba(255, 255, 255, 0)
		);
		rotate: 20deg;
		translate: -80px 0;
		animation: sheen 3s ease-in-out infinite;
		pointer-events: none;
	}
	.count {
		position: absolute;
		top: -10px;
		right: -8px;
		min-width: 28px;
		height: 28px;
		padding: 0 6px;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		border-radius: 14px;
		background: var(--gold);
		border: 2px solid var(--panel-cream);
		color: var(--panel-ink);
		font-weight: 800;
		font-size: 16px;
	}
	.sparkle {
		position: absolute;
		width: 16px;
		height: 16px;
		fill: #fff4c2;
		animation: twinkle 1.8s ease-in-out infinite;
		pointer-events: none;
	}
	.one {
		left: -14px;
		top: -8px;
	}
	.two {
		right: 18px;
		bottom: -18px;
		width: 12px;
		height: 12px;
		animation-delay: 0.6s;
	}
	.three {
		left: 38%;
		top: -20px;
		width: 11px;
		height: 11px;
		animation-delay: 1.2s;
	}

	/* On a phone held sideways: a little tree in the card's corner, the druid's name's place. */
	.docked {
		position: relative;
		left: auto;
		top: auto;
		translate: none;
		display: block;
		animation: none;
	}
	.docked .face {
		width: 34px;
		height: 34px;
		padding: 0;
		justify-content: center;
		border-width: 2px;
		box-shadow:
			0 2px 0 var(--edge),
			0 0 10px rgba(245, 184, 61, 0.7);
	}
	.docked .tree {
		width: 20px;
		height: 23px;
	}
	.docked .count {
		top: -6px;
		right: -9px;
		min-width: 22px;
		height: 22px;
		font-size: 16px;
		padding: 0 4px;
	}
	/* A finger's room round it on touch, without growing the druid's line. */
	:global(.touch) .docked {
		padding: 7px;
		margin: -7px;
	}

	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-8px);
		}
	}
	@keyframes sheen {
		0%,
		55% {
			translate: -80px 0;
		}
		100% {
			translate: 420px 0;
		}
	}
	@keyframes twinkle {
		0%,
		100% {
			opacity: 0.25;
			scale: 0.6;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}
	/* A phone held sideways (`SHORT_SCREEN`): the card leaves no world in view; the docked one shows. */
	@media (max-height: 560px) {
		.festive-button:not(.docked) {
			display: none;
		}
	}
	/* Less motion: it stands still, unshining, its stars lit. */
	@media (prefers-reduced-motion: reduce) {
		.festive-button,
		.sheen,
		.sparkle {
			animation: none;
		}
		.sheen {
			display: none;
		}
	}
</style>
