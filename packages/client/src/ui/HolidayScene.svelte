<script lang="ts">
	/**
	 * The holiday so far, over the lit row's words ([[UI_SPEC]] § Doctor, "A
	 * holiday's card"): Fastelavn's barrel, a board gone for every knock, till
	 * the black cat's eyes in the dark look out of an empty frame; Easter's
	 * seven eggs in their nest; Halloween's seven pumpkins on the step, the
	 * opened ones lit. The words say the same, so it is decoration
	 * (`aria-hidden`), and the first thing to go where the card is short.
	 */
	import type { SkinHoliday } from '@mathgame/engine';
	import HolidayThing from './HolidayThing.svelte';

	let { holiday, opened }: { holiday: SkinHoliday; opened: readonly number[] } = $props();

	const PAINTS = ['#e0553f', '#f5b83d', '#3cb8b0', '#9b6bd6', '#f07fb0', '#56c271', '#3d7be8'];
	const SEVEN = [1, 2, 3, 4, 5, 6, 7];
</script>

<div class="scene {holiday}" aria-hidden="true">
	{#if holiday === 'fastelavn'}
		<svg viewBox="0 0 148 96" width="148" height="96">
			<path d="M74 0v10" stroke="#8b5a3c" stroke-width="3" />
			<!-- The dark inside, and the cat who waits there. -->
			<rect x="20" y="10" width="108" height="80" rx="8" fill="#3b2a1e" />
			<path d="M56 62 58 40l11 9h10l11-9 2 22a18 15 0 0 1-36 0Z" fill="#26262c" />
			<circle cx="67" cy="58" r="3.4" fill="#8ff0a4" /><circle
				cx="81"
				cy="58"
				r="3.4"
				fill="#8ff0a4"
			/>
			<path d="M71 65h6l-3 3Z" fill="#f07fb0" />
			{#each SEVEN as n (n)}
				{#if !opened.includes(n)}
					<g transform="translate({20 + (n - 1) * 15.43} 10)">
						<rect width="15" height="80" rx="3" fill={n % 2 ? '#c48a52' : '#b87f49'} />
						<rect y="26" width="15" height="28" fill={PAINTS[n - 1]} />
						<circle cx="7.5" cy="40" r="4" fill="#fff4e6" />
					</g>
				{/if}
			{/each}
			<path d="M18 22h112M18 78h112" stroke="#5c5566" stroke-width="6" stroke-linecap="round" />
		</svg>
	{:else}
		<div class="row">
			{#each SEVEN as n (n)}
				<span class:lit={opened.includes(n)}
					><HolidayThing {holiday} {n} opened={opened.includes(n)} size={40} /></span
				>
			{/each}
		</div>
	{/if}
</div>

<style>
	.scene {
		display: flex;
		justify-content: center;
	}
	.scene svg {
		display: block;
	}
	.row {
		display: flex;
		align-items: flex-end;
		padding: 6px 14px 4px;
		border-radius: 14px;
	}
	/* A nest of straw, a doorstep in the dusk. */
	.easter .row {
		background: linear-gradient(180deg, rgba(196, 154, 90, 0) 45%, #dcb878 46%);
		border-radius: 14px 14px 40px 40px;
		padding-bottom: 12px;
	}
	.halloween .row {
		background: #4a4163;
		gap: 2px;
	}
	.halloween .lit {
		filter: drop-shadow(0 0 6px #ffd84d);
	}
	/* A phone held sideways (`SHORT_SCREEN`) has room for the words only. */
	@media (max-height: 560px) {
		.scene {
			display: none;
		}
	}
</style>
