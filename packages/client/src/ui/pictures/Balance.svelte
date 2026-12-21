<script lang="ts">
	/**
	 * A balance puzzle's sum on a pan balance ([[UI_SPEC]] § Battle mode,
	 * "Puzzle pictures"): a beam on a post, standing level, a plate on each
	 * end, and on each plate the weights of its side of the "=", so both
	 * sides plainly weigh the same. A side that is a sum is its numbers as
	 * weights of their own ("8" and "□" on the left, "5" and "6" on the
	 * right); any other side, with a minus or a times in it, is one weight
	 * with the side written on it ("8 × □"), and "a × □ + b" the weight
	 * "a × □" and the weight "b". The box's weight is orange, its "□" too:
	 * the one weight whose number is missing. The sum itself stays the
	 * question beside it, as the engine wrote it.
	 */
	import {
		BOX,
		CENTRES,
		NEEDLE_HALF,
		NEEDLE_X,
		PLATE_W,
		PLATE_Y,
		WEIGHT_H as H,
		WIDTH,
		balancePlates
	} from './balance-layout';

	let { numbers }: { numbers: readonly number[] } = $props();

	/** Where every weight stands (`balance-layout.ts`). */
	const plates = $derived(balancePlates(numbers));
</script>

<svg viewBox="0 56 {WIDTH} 154" class="picture" aria-hidden="true">
	<!-- The stand: a base, a post, and the beam level across it. -->
	<rect x="115" y="190" width="110" height="14" rx="7" class="stand" />
	<rect x="163" y="141" width="14" height="52" class="stand" />
	<rect x="66" y="136" width="208" height="10" rx="5" class="stand" />
	<!-- The needle straight up: the two sides weigh the same. -->
	<line x1={NEEDLE_X} y1="141" x2={NEEDLE_X} y2="96" class="needle" />
	<path
		d="M{NEEDLE_X - NEEDLE_HALF} 98 L{NEEDLE_X} 86 L{NEEDLE_X + NEEDLE_HALF} 98 Z"
		class="needle-tip"
	/>
	<circle cx={NEEDLE_X} cy="141" r="8" class="pivot" />
	{#each plates as plate, i (i)}
		{@const centre = CENTRES[i]!}
		<rect x={centre - 5} y={PLATE_Y + 8} width="10" height="18" class="stand" />
		<path
			d="M{centre - PLATE_W / 2} {PLATE_Y} H{centre + PLATE_W / 2} L{centre +
				PLATE_W / 2 -
				14} {PLATE_Y + 10} H{centre - PLATE_W / 2 + 14} Z"
			class="plate"
		/>
		<g
			transform="translate({plate.inner} {PLATE_Y}) scale({plate.scale}) translate({-plate.inner} {-PLATE_Y})"
		>
			{#each plate.weights as w, k (k)}
				<rect
					x={w.x}
					y={PLATE_Y - H}
					width={w.width}
					height={H}
					rx="8"
					class="weight"
					class:box={w.box}
				/>
				<text x={w.x + w.width / 2} y={PLATE_Y - H / 2 + 1} class="number"
					>{#each w.weight as part, p (p)}{p > 0 ? ' ' : ''}<tspan class:box-mark={part === BOX}
							>{part}</tspan
						>{/each}</text
				>
			{/each}
		</g>
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.stand {
		fill: var(--blue);
		stroke: var(--panel-ink);
		stroke-width: 2;
	}
	.pivot {
		fill: var(--panel-ink);
	}
	.needle {
		stroke: var(--panel-ink);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.needle-tip {
		fill: var(--panel-ink);
	}
	.plate {
		fill: #dfe3e8;
		stroke: var(--panel-ink);
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.weight {
		fill: #dfe3e8;
		stroke: var(--panel-ink);
		stroke-width: 2.5;
	}
	.weight.box {
		fill: #ffd7a8;
		stroke: var(--accent-edge);
	}
	.number {
		font-weight: 800;
		font-size: 28px;
		text-anchor: middle;
		dominant-baseline: central;
		fill: var(--panel-ink);
		white-space: pre;
	}
	.box-mark {
		fill: var(--accent-edge);
	}
</style>
