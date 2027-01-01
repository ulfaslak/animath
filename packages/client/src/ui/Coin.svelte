<script lang="ts">
	import type { CurrencyId } from '@mathgame/engine';
	import { currencyOf } from '../money';

	/**
	 * A coin of the land's money, beside the number and the word, so it is
	 * decoration (`aria-hidden`), and reads without its colour. Nordland's
	 * token: a gold coin with a cream heart, the druid's thank-you. The
	 * Arctic's ice dollar: a six-sided coin of pale ice blue with a white
	 * snowflake, another shape as well as another colour (#191: "it looks
	 * different on screen"). The Desert's opal: a milky oval stone with glints of
	 * three colours. The land on screen's by default.
	 */
	let { size = 22, currency }: { size?: number; currency?: CurrencyId } = $props();
	const kind = $derived(currency ?? currencyOf());

	/** A hexagon round (12, 12), point up, of radius `r`, as SVG points. */
	const hexagon = (r: number) =>
		[0, 1, 2, 3, 4, 5]
			.map((i) => {
				const a = (Math.PI / 3) * i - Math.PI / 2;
				return `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`;
			})
			.join(' ');
</script>

<svg class="coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
	{#if kind === 'ice-dollars'}
		<polygon class="ice-face" points={hexagon(11)} />
		<polygon class="ice-inner" points={hexagon(7.6)} />
		<!-- A snowflake: three strokes through the middle, each with a little V at both ends. -->
		<g class="flake">
			{#each [0, 60, 120] as turn (turn)}
				<g transform="rotate({turn} 12 12)">
					<path d="M12 6.4V17.6M10.4 7.6 12 9l1.6-1.4M10.4 16.4 12 15l1.6 1.4" />
				</g>
			{/each}
		</g>
	{:else if kind === 'opals'}
		<!-- A polished stone, wider than it is high, with glints of green, pink and blue. -->
		<ellipse class="opal-face" cx="12" cy="12" rx="11" ry="8.6" />
		<path class="opal-green" d="M5.4 12.6 9.2 7.4l2.6 3.4-2.4 4.4Z" />
		<path class="opal-pink" d="m12 15.6 2.2-4.2 3.8 1.4-2.4 3.6Z" />
		<path class="opal-blue" d="m13 10.2 1.6-3.4 3.8 2.6-1.4 2Z" />
		<ellipse class="opal-shine" cx="8.6" cy="7.4" rx="2.4" ry="1" transform="rotate(-18 8.6 7.4)" />
	{:else if kind === 'tokens'}
		<circle class="face" cx="12" cy="12" r="10.5" />
		<circle class="inner" cx="12" cy="12" r="7.5" />
		<path
			class="heart"
			d="M12 17.2 7.6 12.9a2.7 2.7 0 0 1 3.8-3.8l.6.6.6-.6a2.7 2.7 0 0 1 3.8 3.8Z"
		/>
	{:else}
		<!-- Another land's money: the type check fails here until its coin is drawn above. -->
		{kind satisfies never}
	{/if}
</svg>

<style>
	.coin {
		flex: none;
		display: block;
	}
	.face {
		fill: var(--warn);
		stroke: #c98a12;
		stroke-width: 1.5;
	}
	.inner {
		fill: none;
		stroke: #fbd67a;
		stroke-width: 1.2;
	}
	.heart {
		fill: var(--panel-cream);
	}
	.opal-face {
		fill: #f3eef8;
		stroke: #8d78b5;
		stroke-width: 1.5;
	}
	.opal-green {
		fill: #7fe0b4;
	}
	.opal-pink {
		fill: #ff9fc4;
	}
	.opal-blue {
		fill: #7cc4ff;
	}
	.opal-shine {
		fill: #ffffff;
	}
	.ice-face {
		fill: #9fdcf5;
		stroke: #2f7fb3;
		stroke-width: 1.5;
		stroke-linejoin: round;
	}
	.ice-inner {
		fill: none;
		stroke: #e6f7ff;
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.flake {
		fill: none;
		stroke: #ffffff;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
