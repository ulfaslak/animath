<script lang="ts">
	/** A treasure chest, shut, open or empty (`state`), drawn as the world's is: wood, gold bands and a lock. */
	let { size = 96, state = 'shut' }: { size?: number; state?: 'shut' | 'open' } = $props();
</script>

<svg viewBox="0 0 96 80" width={size} height={(size * 80) / 96} aria-hidden="true">
	{#if state === 'open'}
		<path d="M14 30 L20 6 H76 L82 30 Z" fill="#8a5528" />
		<path d="M22 6 h9 l-3 24 h-10 Z M65 6 h9 l6 24 h-11 Z" fill="#f5b83d" />
		<rect x="14" y="28" width="68" height="10" fill="#4a2c14" />
		<circle cx="34" cy="31" r="6" fill="#ffd977" />
		<circle cx="49" cy="29" r="7" fill="#f5b83d" />
		<circle cx="63" cy="31" r="6" fill="#ffd977" />
	{:else}
		<path d="M12 36 V26 Q12 12 28 12 H68 Q84 12 84 26 V36 Z" fill="#b87839" />
		<path d="M22 36 V13 h10 V36 Z M64 36 V13 h10 V36 Z" fill="#f5b83d" />
	{/if}
	<rect x="12" y="36" width="72" height="36" rx="4" fill="#9c622d" />
	<rect x="22" y="36" width="10" height="36" fill="#f5b83d" />
	<rect x="64" y="36" width="10" height="36" fill="#f5b83d" />
	<rect x="12" y="33" width="72" height="6" rx="2" fill="#d99a2b" />
	<rect x="41" y="32" width="14" height="18" rx="4" fill="#ffd977" />
	<rect x="46.5" y="38" width="3" height="7" rx="1.5" fill="#4a2c14" />
</svg>
