<script lang="ts">
	/**
	 * The Skins page's picture on the pause menu's title line, flat and chunky
	 * as the other tiles' are: a T-shirt in a purple, a gold star on its
	 * chest. Always beside words that say what it is, so it is decoration
	 * (`aria-hidden`).
	 */
	let { size = 28 }: { size?: number } = $props();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
	<path
		class="shirt"
		d="M11.5 4.5 4 8.5 6.8 14.8 9.5 13.6V27.5H22.5V13.6L25.2 14.8 28 8.5 20.5 4.5C19.8 6.4 18.1 7.6 16 7.6S12.2 6.4 11.5 4.5Z"
	/>
	<path
		class="star"
		d="M16 12.2 17.2 15.2 20.4 15.4 17.9 17.4 18.7 20.6 16 18.8 13.3 20.6 14.1 17.4 11.6 15.4 14.8 15.2Z"
	/>
</svg>

<style>
	.icon {
		flex: none;
		display: block;
	}
	.shirt {
		fill: #9b6bd6;
		stroke: #6f45a8;
		stroke-width: 1.2;
		stroke-linejoin: round;
	}
	.star {
		fill: #f5b83d;
	}
</style>
