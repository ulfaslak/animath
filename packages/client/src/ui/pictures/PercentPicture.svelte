<script lang="ts">
	import { PERCENT } from '@mathgame/engine';
	import { t } from '../../copy';

	/**
	 * A picture for a `percent` puzzle ([[UI_SPEC]] § Battle mode, "Puzzle
	 * pictures"). Out of 100: ten rows of ten squares of desert, filled from
	 * the top, a flower in each green one, with a wider gap after the fifth
	 * row and column. A part of an amount: a tank of water, 0 % and nothing at
	 * the bottom, 100 % and the amount at the top, blue up to the part asked,
	 * which has a "?" and no number. Its marks (quarters for 25, 50 and 75 %,
	 * else tenths) are not numbered either.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	const CELL = 28.5;
	const GAP = 9;
	const how = $derived(numbers[0] ?? 0);
	const p = $derived(numbers[1] ?? 0);
	const amount = $derived(numbers[2] ?? 0);

	const at = (i: number) => 3 + i * CELL + (i >= 5 ? GAP : 0);
	const SQUARES = Array.from({ length: 100 }, (_, i) => ({
		x: at(i % 10),
		y: at(Math.floor(i / 10))
	}));
	const PETALS = [0, 72, 144, 216, 288];

	/** The tank. */
	const TOP = 52;
	const BOTTOM = 312;
	const LEFT = 120;
	const RIGHT = 228;
	const level = $derived(BOTTOM - ((BOTTOM - TOP) * p) / 100);
	const parts = $derived(p % 25 === 0 ? 4 : 10);
	const marks = $derived(
		Array.from({ length: parts - 1 }, (_, i) => TOP + ((i + 1) * (BOTTOM - TOP)) / parts)
	);
	/** The "?" stands in the middle of the water, but never over the tank's ends. */
	const ask = $derived(Math.min((level + BOTTOM) / 2, BOTTOM - 27));
</script>

{#if how === PERCENT.part}
	<svg viewBox="0 0 {SIZE} 360" class="picture" aria-hidden="true">
		<rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} class="tank" />
		<rect x={LEFT} y={level} width={RIGHT - LEFT} height={BOTTOM - level} class="water" />
		{#each marks as y (y)}
			<line x1={LEFT} x2={LEFT + 20} y1={y} y2={y} class="mark" />
			<line x1={RIGHT - 20} x2={RIGHT} y1={y} y2={y} class="mark" />
		{/each}
		<rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} rx="6" class="glass" />
		<text x={LEFT - 10} y={TOP} class="end left">{t('puzzle.picture.percent', { n: 100 })}</text>
		<text x={LEFT - 10} y={BOTTOM} class="end left">{t('puzzle.picture.percent', { n: 0 })}</text>
		<text x={RIGHT + 10} y={TOP} class="end">{amount}</text>
		<text x={RIGHT + 10} y={BOTTOM} class="end">0</text>
		<circle cx={(LEFT + RIGHT) / 2} cy={ask} r="23" class="badge-ring" />
		<text x={(LEFT + RIGHT) / 2} y={ask} class="mystery">{t('puzzle.picture.missing')}</text>
	</svg>
{:else}
	<svg viewBox="0 0 {SIZE} {SIZE}" class="picture" aria-hidden="true">
		{#each SQUARES as { x, y }, i (i)}
			<rect {x} {y} width={CELL - 2} height={CELL - 2} rx="4" class="square" class:green={i < p} />
			{#if i < p}
				<g transform="translate({x + CELL / 2 - 1} {y + CELL / 2 - 1})">
					{#each PETALS as turn (turn)}
						<circle cx="0" cy="-5.5" r="4.6" transform="rotate({turn})" class="petal" />
					{/each}
					<circle r="3.4" class="heart" />
				</g>
			{/if}
		{/each}
	</svg>
{/if}

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.square {
		fill: #f3dfb0;
		stroke: #b98a4a;
		stroke-width: 1;
	}
	.square.green {
		fill: #5fae4e;
	}
	.petal {
		fill: #ffd9ee;
	}
	.heart {
		fill: #ffc93c;
	}
	.tank {
		fill: white;
	}
	.water {
		fill: #6fb1f2;
	}
	.glass {
		fill: none;
		stroke: var(--panel-ink);
		stroke-width: 4;
	}
	.mark {
		stroke: var(--panel-ink);
		stroke-width: 3;
	}
	.badge-ring {
		fill: white;
		stroke: var(--accent);
		stroke-width: 5;
	}
	.end,
	.mystery {
		font-weight: 800;
		font-size: 31px;
		dominant-baseline: central;
		fill: var(--panel-ink);
	}
	.end.left {
		text-anchor: end;
	}
	.mystery {
		text-anchor: middle;
	}
</style>
