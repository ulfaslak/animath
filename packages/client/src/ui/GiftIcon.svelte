<script lang="ts">
	/**
	 * A wrapped present: on the Christmas calendar's last three doors, the
	 * ones with a skin behind them, and over the skin won when one opens. Red
	 * paper, a gold ribbon and bow. Always beside words that say what it is,
	 * so it is decoration (`aria-hidden`).
	 */
	let { size = 20 }: { size?: number } = $props();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
	<path
		class="bow"
		d="M16 10C12 4 6.5 5 7.5 8.5 8.3 11 13 10.6 16 10 19 10.6 23.7 11 24.5 8.5 25.5 5 20 4 16 10Z"
	/>
	<rect class="box" x="6" y="15" width="20" height="13" rx="1.5" />
	<rect class="lid" x="4" y="10" width="24" height="6" rx="1.5" />
	<rect class="ribbon" x="14" y="10" width="4" height="18" />
</svg>

<style>
	.icon {
		flex: none;
		display: inline-block;
		vertical-align: -0.15em;
	}
	.box {
		fill: #d63a3a;
	}
	.lid {
		fill: #e85454;
	}
	.ribbon,
	.bow {
		fill: #f5b83d;
	}
</style>
