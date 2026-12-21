<script lang="ts">
	/**
	 * A balance puzzle's sum on a pan balance ([[UI_SPEC]] § Battle mode,
	 * "Puzzle pictures"): a beam on a post, standing level, a plate on each
	 * end, and on each plate its side of the "=" as a stack of weights, so
	 * both sides plainly weigh the same. Where each weight stands, and what
	 * it says, is `balance-layout.ts`. The box's weight is orange, its "□"
	 * too: the one weight whose number is missing. The sum itself stays the
	 * question beside it, as the engine wrote it.
	 */
	import {
		BEAM_Y,
		BOX,
		CENTRES,
		HEIGHT,
		LINE,
		NEEDLE_HALF,
		NEEDLE_TOP,
		NEEDLE_X,
		PAD_X,
		PLATE_W,
		PLATE_Y,
		WIDTH,
		balancePlates
	} from './balance-layout';

	let { numbers }: { numbers: readonly number[] } = $props();

	/** Where every weight stands (`balance-layout.ts`). */
	const plates = $derived(balancePlates(numbers));
</script>

<svg viewBox="0 0 {WIDTH} {HEIGHT}" class="picture" aria-hidden="true">
	<!-- The stand: a base, a post, and the beam level across it. -->
	<rect x={NEEDLE_X - 55} y={HEIGHT - 16} width="110" height="14" rx="7" class="stand" />
	<rect
		x={NEEDLE_X - 7}
		y={BEAM_Y + 5}
		width="14"
		height={HEIGHT - 16 - BEAM_Y - 3}
		class="stand"
	/>
	<rect
		x={CENTRES[0] - 20}
		y={BEAM_Y}
		width={CENTRES[1] - CENTRES[0] + 40}
		height="10"
		rx="5"
		class="stand"
	/>
	<!-- The needle straight up: the two sides weigh the same. -->
	<line x1={NEEDLE_X} y1={BEAM_Y + 5} x2={NEEDLE_X} y2={NEEDLE_TOP + 10} class="needle" />
	<path
		d="M{NEEDLE_X - NEEDLE_HALF} {NEEDLE_TOP + 12} L{NEEDLE_X} {NEEDLE_TOP} L{NEEDLE_X +
			NEEDLE_HALF} {NEEDLE_TOP + 12} Z"
		class="needle-tip"
	/>
	<circle cx={NEEDLE_X} cy={BEAM_Y + 5} r="8" class="pivot" />
	{#each plates as plate, i (i)}
		{@const centre = CENTRES[i]!}
		<rect x={centre - 5} y={PLATE_Y + 8} width="10" height={BEAM_Y - PLATE_Y - 6} class="stand" />
		<path
			d="M{centre - PLATE_W / 2} {PLATE_Y} H{centre + PLATE_W / 2} L{centre +
				PLATE_W / 2 -
				12} {PLATE_Y + 10} H{centre - PLATE_W / 2 + 12} Z"
			class="plate"
		/>
		<g
			transform="translate({centre} {PLATE_Y}) scale({plate.scale}) translate({-centre} {-PLATE_Y})"
		>
			{#each plate.weights as w, k (k)}
				<rect
					x={w.x}
					y={w.y}
					width={w.width}
					height={w.height}
					rx="8"
					class="weight"
					class:box={w.box}
				/>
				{#each w.lines as line, l (l)}
					<!-- A column sum's lines lined up on the right, ones under ones; one line in the middle. -->
					<text
						x={w.lines.length > 1 ? w.x + w.width - PAD_X : w.x + w.width / 2}
						y={w.y + (w.height - w.lines.length * LINE) / 2 + (l + 0.5) * LINE + 1}
						class="number"
						class:column={w.lines.length > 1}
						>{#each line as part, p (p)}{p > 0 ? ' ' : ''}<tspan class:box-mark={part === BOX}
								>{part}</tspan
							>{/each}</text
					>
				{/each}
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
		font-size: 26px;
		text-anchor: middle;
		dominant-baseline: central;
		fill: var(--panel-ink);
		white-space: pre;
	}
	.number.column {
		text-anchor: end;
	}
	.box-mark {
		fill: var(--accent-edge);
	}
</style>
