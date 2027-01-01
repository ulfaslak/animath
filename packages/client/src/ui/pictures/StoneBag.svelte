<script lang="ts">
	import BarMark from './BarMark.svelte';

	/**
	 * A bag of stones for a `chance` puzzle ([[UI_SPEC]] § Battle mode,
	 * "Puzzle pictures"): a cloth bag seen from the front, its stones drawn on
	 * it in rows of four, or five when there are more than twelve, the same
	 * shapes together: blue circles, orange triangles, green squares, a bar
	 * chart's own first marks. No number says how many.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const stones = $derived(
		[0, 1, 2].flatMap((shape) => Array<number>(numbers[shape + 1] ?? 0).fill(shape))
	);
	const across = $derived(stones.length > 12 ? 5 : 4);
	const apart = $derived(across === 5 ? 46 : 54);
	const rows = $derived(Math.ceil(stones.length / across));
	const places = $derived(
		stones.map((shape, i) => ({
			shape,
			x: 150 + ((i % across) - (across - 1) / 2) * apart,
			y: 222 + (Math.floor(i / across) - (rows - 1) / 2) * apart
		}))
	);
</script>

<svg viewBox="0 0 300 360" class="picture" aria-hidden="true">
	<path
		d="M104 82Q60 24 92 20Q112 34 128 20Q150 36 172 20Q188 34 208 20Q240 24 196 82Z"
		class="cloth"
	/>
	<path
		d="M104 82C40 112 8 190 12 262C14 322 44 346 92 346H208C256 346 286 322 288 262C292 190 260 112 196 82Z"
		class="cloth"
	/>
	<path d="M98 84Q150 98 202 84" class="string" />
	<path d="M178 90Q196 104 192 124M178 90Q206 96 216 112" class="tie" />
	{#each places as { shape, x, y }, i (i)}
		<BarMark index={shape} {x} {y} size={across === 5 ? 40 : 46} />
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.cloth {
		fill: #f3dfb0;
		stroke: var(--panel-ink);
		stroke-width: 4;
		stroke-linejoin: round;
	}
	.string,
	.tie {
		fill: none;
		stroke: #8b5a3c;
		stroke-linecap: round;
		stroke-width: 10;
	}
	.tie {
		stroke-width: 5;
	}
</style>
