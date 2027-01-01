<script lang="ts">
	import { t } from '../../copy';

	/**
	 * A number pyramid for a `pyramid` puzzle ([[UI_SPEC]] § Battle mode,
	 * "Puzzle pictures"): two rows of sandstone blocks or three, each block
	 * standing on the two under it. The one asked is white with a thick orange
	 * edge and a "?"; a block whose number is not told is bare sand. Every
	 * block is the same size, whatever its number.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	const TALL = 300;
	const GAP = 4;
	const PAD = 4;
	/** Where each stone of a face stands, in blocks from the left and rows from the bottom. */
	const PLACES = [
		[0, 0],
		[1, 0],
		[2, 0],
		[0.5, 1],
		[1.5, 1],
		[1, 2]
	] as const;

	const rows = $derived(numbers[0] === 2 ? 2 : 3);
	const wide = $derived((SIZE - 2 * PAD) / rows);
	const high = $derived(Math.min(96, (TALL - 2 * PAD) / rows));
	const blocks = $derived(
		PLACES.flatMap(([x, y], i) =>
			// Two rows are stones 0, 1 and 3.
			rows === 2 && i !== 0 && i !== 1 && i !== 3
				? []
				: [
						{
							x: PAD + x * wide + GAP / 2,
							y: TALL / 2 + (rows * high) / 2 - (y + 1) * high + GAP / 2,
							asked: numbers[1] === i,
							shown: numbers[i + 2] ?? 0
						}
					]
		)
	);
</script>

<svg viewBox="0 0 {SIZE} {TALL}" class="picture" aria-hidden="true">
	{#each blocks as { x, y, asked, shown }, i (i)}
		<rect {x} {y} width={wide - GAP} height={high - GAP} rx="10" class="block" class:asked />
		{#if asked || shown > 0}
			<text x={x + (wide - GAP) / 2} y={y + (high - GAP) / 2} class="number">
				{asked ? t('puzzle.picture.missing') : shown}
			</text>
		{/if}
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.block {
		fill: #f3dfb0;
		stroke: var(--panel-ink);
		stroke-width: 3;
	}
	.block.asked {
		fill: white;
		stroke: var(--accent);
		stroke-width: 7;
	}
	.number {
		font-weight: 800;
		font-size: 42px;
		text-anchor: middle;
		dominant-baseline: central;
		fill: var(--panel-ink);
	}
</style>
