<script lang="ts">
	/**
	 * A light bulb, lit: the explore HUD's button for the idea card and the
	 * card's own heading. Drawn, not an emoji, so it looks the same on every
	 * device. Its size is the box it is put in.
	 */
	let { size = 24 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
	<!-- The glow, the glass, the screw cap and its threads. -->
	<circle class="glow" cx="12" cy="9.5" r="9" />
	<path
		class="glass"
		d="M12 2.5a7 7 0 0 0-4.2 12.6c.7.5 1.2 1.3 1.2 2.1v.3h6v-.3c0-.8.5-1.6 1.2-2.1A7 7 0 0 0 12 2.5Z"
	/>
	<path class="shine" d="M8.6 9.2a3.6 3.6 0 0 1 2.8-3.4" />
	<rect class="cap" x="9" y="17.5" width="6" height="3.2" rx="1" />
	<path class="thread" d="M9.4 19.1h5.2" />
	<rect class="cap" x="10.4" y="20.4" width="3.2" height="1.8" rx="0.9" />
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
	.glow {
		fill: rgba(245, 184, 61, 0.28);
	}
	.glass {
		fill: var(--warn);
		stroke: #d99a1e;
		stroke-width: 1.2;
		stroke-linejoin: round;
	}
	.shine {
		fill: none;
		stroke: rgba(255, 255, 255, 0.85);
		stroke-width: 1.4;
		stroke-linecap: round;
	}
	.cap {
		fill: #8a8f9c;
	}
	.thread {
		stroke: #6d7280;
		stroke-width: 0.8;
	}
</style>
