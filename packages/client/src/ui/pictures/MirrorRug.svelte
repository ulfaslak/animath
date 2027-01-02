<script lang="ts">
	import { MIRROR } from '@mathgame/engine';

	/**
	 * A rug with a mirror line for a `mirror` puzzle ([[UI_SPEC]] § Battle
	 * mode, "Puzzle pictures"): a grid of pale squares, its tiles dark red,
	 * and the mirror a thick blue line that reaches a little past the rug. A
	 * missing tile looks like every other empty square. The line lies between
	 * squares, except the slanted one, which runs through their corners.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	const OUT = 12;

	const how = $derived(numbers[0] ?? 0);
	const wide = $derived(numbers[1] ?? 1);
	const high = $derived(numbers[2] ?? 1);
	const cell = $derived(Math.min(60, (SIZE - 2 * OUT - 4) / Math.max(wide, high)));
	const left = $derived((SIZE - wide * cell) / 2);
	const top = $derived((SIZE - high * cell) / 2);
	const squares = $derived(
		Array.from({ length: wide * high }, (_, i) => {
			const [x, y] = [i % wide, Math.floor(i / wide)];
			return { x, y, tile: Math.floor((numbers[y + 3] ?? 0) / 2 ** x) % 2 === 1 };
		})
	);
	const right = $derived(SIZE - left);
	const bottom = $derived(SIZE - top);
	const MID = SIZE / 2;
	/** Each mirror line, from end to end. */
	const lines = $derived(
		how === MIRROR.slanted
			? [[left - 8, top - 8, right + 8, bottom + 8] as const]
			: [
					[MID, top - OUT + 3, MID, bottom + OUT - 3] as const,
					[left - OUT + 3, MID, right + OUT - 3, MID] as const
				].filter((_, i) => how === MIRROR.both || (i === 0) === (how === MIRROR.upright))
	);
</script>

<svg viewBox="0 0 {SIZE} {SIZE}" class="picture" aria-hidden="true">
	{#each squares as { x, y, tile }, i (i)}
		<rect
			x={left + x * cell}
			y={top + y * cell}
			width={cell}
			height={cell}
			class="square"
			class:tile
		/>
	{/each}
	{#each ['edge', 'line'] as kind (kind)}
		{#each lines as [x1, y1, x2, y2], i (i)}
			<line {x1} {y1} {x2} {y2} class={kind} />
		{/each}
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.square {
		fill: #fbf1d9;
		stroke: #b98a4a;
		stroke-width: 2;
	}
	.square.tile {
		fill: #b4492f;
	}
	.edge,
	.line {
		fill: none;
		stroke-linecap: round;
		stroke: white;
		stroke-width: 12;
	}
	.line {
		stroke: var(--blue);
		stroke-width: 7;
	}
</style>
