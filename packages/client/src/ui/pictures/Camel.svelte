<script lang="ts">
	/**
	 * A little camel for the desert's puzzle pictures, standing with its feet
	 * `size` × 0.4 under (`x`, `y`), its middle there: one hump, looking
	 * right. Plain shapes in ink and camel brown, so it reads at 24 px.
	 */
	let { x, y, size = 60 }: { x: number; y: number; size?: number } = $props();
</script>

<g transform="translate({x} {y}) scale({size / 60})" class="camel">
	<path d="M-15 8V24M-8 9V24M9 9V24M16 8V24" class="leg" />
	<path
		d="M-20 9Q-25 -3 -15 -6Q-10 -7 -7 -14Q-2 -25 4 -14Q7 -7 13 -7Q18 -7 19 -14L20 -20Q21 -27 27 -26L34 -23Q37 -20 33 -18L27 -17Q28 -4 22 5Q19 11 12 11H-14Q-19 12 -20 9Z"
		class="body"
	/>
	<path d="M-20 2Q-26 5 -25 13" class="tail" />
	<circle cx="26.5" cy="-21.5" r="1.6" class="eye" />
</g>

<style>
	.body {
		fill: #c98f4e;
		stroke: var(--panel-ink);
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.leg,
	.tail {
		fill: none;
		stroke: var(--panel-ink);
		stroke-width: 4;
		stroke-linecap: round;
	}
	.tail {
		stroke-width: 2.5;
	}
	.eye {
		fill: var(--panel-ink);
	}
</style>
