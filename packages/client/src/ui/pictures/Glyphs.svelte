<script lang="ts">
	import { GLYPH_WORTH } from '@mathgame/engine';

	/**
	 * Egyptian numbers for a `glyphs` puzzle ([[UI_SPEC]] § Battle mode,
	 * "Puzzle pictures"): a sand-coloured stone with the signs on it, the
	 * biggest first, a row for each sign. Over a dashed line stands what each
	 * sign there is worth ("= 100"), so a kid needs to know none of them
	 * first. A row stands in fives, and ten or more of a sign is a full row of
	 * ten with the rest under it: the ten that make one of the next sign. No
	 * count and no sum is written anywhere.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	/** Taller than wide, as the room beside the number pad on a phone is. */
	const TALL = 360;
	/** The stone's edge to the first sign, and a line of the key. */
	const PAD = 12;
	const KEY = 44;

	/**
	 * Each sign as strokes in a box from −20 to 20, by its place in a face:
	 * the lotus flower, the coil of rope, the arch and the single stroke, as
	 * the Egyptians wrote 1000, 100, 10 and 1. The coil is an open spiral
	 * with wide gaps, so it stays a coil at a phone's size.
	 */
	const SIGNS = [
		{
			d: 'M0 19V-4M0 8Q-3 1 -11 2M0 8Q3 1 11 2M0 -4Q-13 -5 -15 -18L-7 -11L0 -19L7 -11L15 -18Q13 -5 0 -4Z',
			wide: 46,
			line: 3.5
		},
		{
			d: 'M5 0A6 6 0 0 0 -7 0A11 11 0 0 0 15 0A16 16 0 0 0 -17 0Q-17 13 -6 19',
			wide: 44,
			line: 4
		},
		{ d: 'M-7.5 17V-6A7.5 10 0 0 1 7.5 -6V17', wide: 26, line: 5 },
		{ d: 'M0 -16V17', wide: 26, line: 6 }
	] as const;

	/** The signs there are, the biggest first. */
	const there = $derived(
		SIGNS.map((sign, i) => ({
			...sign,
			worth: GLYPH_WORTH[i]!,
			count: numbers[i + 1] ?? 0
		})).filter((s) => s.count > 0)
	);
	/** Two to a line of the key, in two columns, the first with room for "= 1000". */
	const keyLines = $derived(Math.ceil(there.length / 2));
	const key = $derived(
		there.map((sign, i) => ({
			sign,
			x: i % 2 === 0 ? PAD + 16 : 186,
			y: PAD / 2 + KEY * (Math.floor(i / 2) + 0.5)
		}))
	);
	const top = $derived(PAD / 2 + KEY * keyLines);
	/** A row holds ten: the rest of a sign goes on a row of its own. */
	const rows = $derived(
		there.flatMap((sign) =>
			sign.count > 10
				? [
						{ sign, count: 10 },
						{ sign, count: sign.count - 10 }
					]
				: [{ sign, count: sign.count }]
		)
	);
	const row = $derived(Math.min(60, (TALL - PAD / 2 - top - 6) / rows.length));
	const scale = $derived(Math.min(1.1, (row - 4) / 40));
	const first = $derived(top + 6 + (TALL - PAD / 2 - top - 6 - row * rows.length) / 2);
	/** A small gap after the fifth, so a row reads as five and two more. */
	const at = (k: number, wide: number) => PAD + wide * (k + 0.5) + (k > 4 ? 12 : 0);
</script>

<svg viewBox="0 0 {SIZE} {TALL}" class="picture" aria-hidden="true">
	<rect x="2" y="2" width={SIZE - 4} height={TALL - 4} rx="18" class="stone" />
	{#each key as { sign, x, y }, i (i)}
		<path
			d={sign.d}
			transform="translate({x} {y}) scale(0.9)"
			stroke-width={sign.line}
			class="sign"
		/>
		<text x={x + 20} {y} class="worth">= {sign.worth}</text>
	{/each}
	<path d="M{PAD} {top}H{SIZE - PAD}" class="under" />
	{#each rows as { sign, count }, r (r)}
		{#each Array.from({ length: count }, (_, k) => k) as k (k)}
			<path
				d={sign.d}
				transform="translate({at(k, sign.wide)} {first + row * (r + 0.5)}) scale({scale})"
				stroke-width={sign.line}
				class="sign counted"
			/>
		{/each}
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.stone {
		fill: #f3dfb0;
		stroke: var(--panel-ink);
		stroke-width: 3;
	}
	.sign {
		fill: none;
		stroke: var(--panel-ink);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.under {
		stroke: var(--panel-ink);
		stroke-width: 2;
		stroke-dasharray: 6 6;
	}
	.worth {
		font-weight: 800;
		font-size: 30px;
		dominant-baseline: central;
		fill: var(--panel-ink);
	}
	/* A phone held sideways draws the stone small: its numbers a size bigger, 16 px or more. */
	@media (max-height: 560px) {
		.worth {
			font-size: 32px;
		}
	}
</style>
