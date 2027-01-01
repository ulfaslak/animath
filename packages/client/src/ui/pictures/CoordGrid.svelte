<script lang="ts">
	import { COORDS } from '@mathgame/engine';
	import Camel from './Camel.svelte';

	/**
	 * A grid for a `coords` puzzle ([[UI_SPEC]] § Battle mode, "Puzzle
	 * pictures"): lines on sand, seven each way, with white stones on the
	 * crossings, a digit on each. A walk shows the camel and no numbers along
	 * the sides; a place has 0 to 6 along the bottom and up the left, or −3 to
	 * 3 with thick axes through the middle. They stand outside the grid, where
	 * no stone covers them. A mirror's axis is red and thicker, and the places
	 * a mirror or a corner starts from are orange squares.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	const LINES = [0, 1, 2, 3, 4, 5, 6];
	const MIDDLE = 3;

	const how = $derived(numbers[0] ?? 0);
	const walk = $derived(how === COORDS.walk);
	const four = $derived(how >= COORDS.placeInFour);
	const left = $derived(walk ? 26 : four ? 62 : 50);
	const step = $derived((SIZE - 22 - left) / 6);
	const tall = $derived(walk ? SIZE : SIZE + 2);
	const x = $derived((at: number) => left + at * step);
	const y = $derived((at: number) => 24 + (6 - at) * step);
	const label = $derived((at: number) => (four ? `${at - MIDDLE}`.replace('-', '−') : `${at}`));
	const stones = $derived(
		numbers.slice(5).map((stone) => ({
			digit: Math.floor(stone / 100),
			x: Math.floor(stone / 10) % 10,
			y: stone % 10
		}))
	);
	const from = $derived([numbers[1] ?? 0, numbers[2] ?? 0] as const);
	const squares = $derived(
		how === COORDS.corner
			? [from, [from[0], numbers[4] ?? 0] as const, [numbers[3] ?? 0, numbers[4] ?? 0] as const]
			: how === COORDS.mirrorUpright || how === COORDS.mirrorLevel
				? [from]
				: []
	);
</script>

<svg viewBox="0 0 {SIZE} {tall}" class="picture" aria-hidden="true">
	<rect x={left - 22} y="2" width={6 * step + 44} height={6 * step + 44} rx="12" class="sand" />
	{#each LINES as at (at)}
		<path d="M{x(at)} {y(0)}V{y(6)}M{x(0)} {y(at)}H{x(6)}" class="line" />
	{/each}
	{#if four}
		<path
			d="M{x(MIDDLE)} {y(0) + 14}V{y(6) - 14}"
			class="axis"
			class:mirror={how === COORDS.mirrorUpright}
		/>
		<path
			d="M{x(0) - 14} {y(MIDDLE)}H{x(6) + 14}"
			class="axis"
			class:mirror={how === COORDS.mirrorLevel}
		/>
	{/if}
	{#if !walk}
		{#each LINES as at (at)}
			<text x={x(at)} y={tall - 15} class="label">{label(at)}</text>
			<text x={left - 27} y={y(at)} class="label up">{label(at)}</text>
		{/each}
	{/if}
	{#each squares as [a, b], i (i)}
		<rect x={x(a) - 11} y={y(b) - 11} width="22" height="22" rx="3" class="from" />
	{/each}
	{#if walk}
		<Camel x={x(from[0])} y={y(from[1])} size={54} />
	{/if}
	{#each stones as stone (stone.digit)}
		<circle cx={x(stone.x)} cy={y(stone.y)} r="17.5" class="stone" />
		<text x={x(stone.x)} y={y(stone.y)} class="digit">{stone.digit}</text>
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.sand {
		fill: #f3dfb0;
	}
	.line {
		fill: none;
		stroke: #b98a4a;
		stroke-width: 2;
	}
	.axis {
		stroke: var(--panel-ink);
		stroke-width: 5;
		stroke-linecap: round;
	}
	.axis.mirror {
		stroke: #d93a3a;
		stroke-width: 9;
	}
	.from {
		fill: var(--accent);
		stroke: var(--panel-ink);
		stroke-width: 2.5;
	}
	.stone {
		fill: white;
		stroke: var(--panel-ink);
		stroke-width: 2.5;
	}
	.digit,
	.label {
		font-weight: 800;
		font-size: 24px;
		text-anchor: middle;
		dominant-baseline: central;
		fill: var(--panel-ink);
	}
	.label.up {
		text-anchor: end;
	}
	.digit {
		font-size: 30px;
	}
	/* A phone's picture is half as big: the numbers keep a size a kid can read. */
	@media (max-height: 560px) {
		.label {
			font-size: 31px;
			letter-spacing: -3px;
		}
		.digit {
			font-size: 31px;
		}
	}
</style>
