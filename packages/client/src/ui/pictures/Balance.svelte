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
	let { numbers }: { numbers: readonly number[] } = $props();

	const BOX = '□';
	type Weight = readonly (number | string)[];

	/** Each side's weights, by the balance's form (`BALANCE_FORMS` in the engine's `face.ts`). */
	function sides(form: number, a: number, b: number, c: number): [Weight[], Weight[]] {
		switch (form) {
			case 1:
				return [[[a, '−', BOX]], [[b, '−', c]]];
			case 2:
				return [[[a, '×', BOX]], [[b, '×', c]]];
			case 3:
				return [[[a, '×', BOX], [b]], [[c]]];
			case 4:
				return [[[a, '×', BOX, '−', b]], [[c]]];
			default:
				return [
					[[a], [BOX]],
					[[b], [c]]
				];
		}
	}

	const pans = $derived(sides(numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0, numbers[3] ?? 0));

	/** The numbers' size, in the picture's units: 17 px and more on a phone's smallest slot. */
	const FONT = 28;
	/** A weight's height, the room either side of its words, and the gap between two weights. */
	const H = 46;
	const PAD = 8;
	const GAP = 8;
	/** The narrowest weight, a two-digit one's, so "5" is a block like "15", not a sliver. */
	const MIN_W = 1.24 * FONT + 2 * PAD;
	/** The plates' tops, their width, and each plate's middle. */
	const PLATE_Y = 112;
	const PLATE_W = 150;
	const CENTRES = [85, 255] as const;

	/** About how wide a weight's words are, in ems: a digit or a sign 0.62, the box 0.78, a space 0.3. */
	function ems(weight: Weight): number {
		const glyphs = weight.reduce<number>(
			(sum, part) => sum + (part === BOX ? 0.78 : String(part).length * 0.62),
			0
		);
		return glyphs + (weight.length - 1) * 0.3;
	}

	interface Placed {
		x: number;
		width: number;
		weight: Weight;
		box: boolean;
	}

	/**
	 * A plate's weights side by side, centred on it, and how much they are
	 * drawn smaller to fit it. They may stand out past the plate by 5 either
	 * side, so the longest side the ladder asks ("9 × □ − 20") keeps its full
	 * size, never under 16 px on a phone's slot: smaller is only for a face
	 * longer than any the engine makes.
	 */
	function placed(weights: Weight[], centre: number): { weights: Placed[]; scale: number } {
		const widths = weights.map((w) => Math.max(MIN_W, ems(w) * FONT + 2 * PAD));
		const total = widths.reduce((s, w) => s + w, 0) + GAP * (weights.length - 1);
		const scale = Math.min(1, (PLATE_W + 10) / total);
		let x = centre - total / 2;
		const out = weights.map((weight, i) => {
			const at = { x, width: widths[i]!, weight, box: weight.includes(BOX) };
			x += widths[i]! + GAP;
			return at;
		});
		return { weights: out, scale };
	}

	const plates = $derived(pans.map((weights, i) => placed(weights, CENTRES[i]!)));
</script>

<svg viewBox="0 56 340 154" class="picture" aria-hidden="true">
	<!-- The stand: a base, a post, and the beam level across it. -->
	<rect x="115" y="190" width="110" height="14" rx="7" class="stand" />
	<rect x="163" y="141" width="14" height="52" class="stand" />
	<rect x="66" y="136" width="208" height="10" rx="5" class="stand" />
	<!-- The needle straight up: the two sides weigh the same. -->
	<line x1="170" y1="141" x2="170" y2="96" class="needle" />
	<path d="M164 98 L170 86 L176 98 Z" class="needle-tip" />
	<circle cx="170" cy="141" r="8" class="pivot" />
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
			transform="translate({centre} {PLATE_Y}) scale({plate.scale}) translate({-centre} {-PLATE_Y})"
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
