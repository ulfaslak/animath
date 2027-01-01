<script lang="ts">
	import type { ItemId } from '@mathgame/engine';

	/**
	 * A picture of a shop item, flat and chunky like the world's props: the
	 * axe, the pickaxe, the boat, the paraglider, the harness, and The Arctic's
	 * axe (a red handle and a blue blade, never Nordland's), ice pick, fishing
	 * rod, skis and dog sled, the Desert's sandboard, gloves, shovel, buggy and
	 * saddle, and every land's map. Always beside the item's
	 * name, so it is decoration (`aria-hidden`). The colours are the world's
	 * own (DESIGN § Palette): the trees' trunk brown, the rocks' grey, the
	 * water's blue, the trainer's coral, the figures' cream.
	 */
	let { id, size = 32 }: { id: ItemId; size?: number } = $props();

	/**
	 * The paraglider's wing: five cells round an arch, outer edge first, each
	 * a four-cornered piece, coral at the ends and in the middle, cream between.
	 */
	const WING_OUTER = [
		[1.3, 13.5],
		[6, 8.3],
		[12.5, 5.4],
		[19.5, 5.4],
		[26, 8.3],
		[30.7, 13.5]
	];
	const WING_INNER = [
		[5.6, 16],
		[9, 12.3],
		[13.5, 10.3],
		[18.5, 10.3],
		[23, 12.3],
		[26.4, 16]
	];
	const cells = [0, 1, 2, 3, 4].map((i) =>
		[WING_OUTER[i], WING_OUTER[i + 1], WING_INNER[i + 1], WING_INNER[i]]
			.map((p) => p!.join(','))
			.join(' ')
	);
	const outline = [...WING_OUTER, ...[...WING_INNER].reverse()].map((p) => p.join(',')).join(' ');
</script>

<svg class="item" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
	{#if id === 'axe'}
		<rect
			class="wood"
			x="14.5"
			y="6"
			width="4"
			height="23"
			rx="2"
			transform="rotate(-30 16.5 17.5)"
		/>
		<path class="metal" d="M13.5 4.5 21 3l3.8 6.6-5.6 4.1L15 11Z" />
		<path class="edge" d="M21 3l3.8 6.6-1.6 1.2L19.8 4.2Z" />
	{:else if id === 'pickaxe'}
		<rect class="wood" x="14" y="7" width="4" height="23" rx="2" transform="rotate(20 16 18.5)" />
		<path class="metal" d="M3 11.5C8 5.5 16 3.5 29 6.5 22 6.8 12 8.5 5 13.5Z" />
		<path class="edge" d="M3 11.5 5 13.5 3.8 14.2 2 12.2Z" />
	{:else if id === 'arctic-axe'}
		<!-- The Arctic's axe: a red handle wrapped in white, a broad blade of blue steel. -->
		<rect
			class="red"
			x="14.5"
			y="6"
			width="4"
			height="23"
			rx="2"
			transform="rotate(-30 16.5 17.5)"
		/>
		<rect class="cream" x="15" y="22" width="3" height="5" transform="rotate(-30 16.5 17.5)" />
		<path class="steel" d="M12 4 21.5 1.5l5 8.8-7.6 5.2L14.6 10Z" />
		<path class="edge" d="M21.5 1.5l5 8.8-1.8 1.3L20 3.2Z" />
	{:else if id === 'ice-pick'}
		<!-- The ice pick: a straight shaft, a spike at its foot, and a head with a long point. -->
		<rect class="red" x="14.6" y="6" width="3" height="21" rx="1.2" transform="rotate(15 16 16)" />
		<path class="steel" d="M17 28.5 15.8 31l-.9-2.7Z" transform="rotate(15 16 16)" />
		<path class="steel" d="M7 6.5h16.5l-1 3H12.5L4 12.5Z" transform="rotate(15 16 16)" />
		<path class="ice" d="M23.5 6.5h3.5v3h-4.5Z" transform="rotate(15 16 16)" />
	{:else if id === 'fishing-rod'}
		<!-- A rod bent by its line, the reel at its grip, and a red and white bobber. -->
		<path class="rod" d="M4 29C9 20 16 9 27 4" />
		<rect class="metal" x="6" y="22.5" width="4.5" height="4" rx="1.2" />
		<path class="line" d="M27 4c1 7 1 13 0 18" />
		<circle class="cream" cx="27" cy="24.5" r="2.6" />
		<path class="sail" d="M24.4 24.5a2.6 2.6 0 0 1 5.2 0Z" />
	{:else if id === 'skis'}
		<!-- Two red skis side by side, their tips curled up, and a pole across them. -->
		<path class="red" d="M7 29.5 9.5 6.5c.3-2.5 3.6-2.4 3.4.2L11.2 29.6Z" />
		<path class="red" d="M17 29.5 19.5 6.5c.3-2.5 3.6-2.4 3.4.2L21.2 29.6Z" />
		<rect class="cream" x="8.3" y="17" width="3.4" height="3" />
		<rect class="cream" x="18.3" y="17" width="3.4" height="3" />
		<path class="pole" d="M4 27 28 9" />
	{:else if id === 'sled'}
		<!-- A wooden sled from the side: its runners curled up in front, a blue load, the handlebar at the back. -->
		<path class="lines" d="M3 25h20c3 0 5-2 5-5" />
		<rect class="wood" x="9" y="18" width="15" height="3" rx="1" />
		<rect class="sled-load" x="11" y="13" width="11" height="5" rx="1.5" />
		<rect class="wood" x="5" y="10" width="2.5" height="15" rx="1" />
		<rect class="wood" x="4" y="9" width="7" height="2.5" rx="1" />
		<path class="wood-line" d="M10 21v4M17 21v4M23 21v4" />
	{:else if id === 'sandboard'}
		<!-- A short coral board, its nose turned up, a cream stripe along it and two straps. -->
		<g transform="rotate(-32 16 16)">
			<rect class="sail" x="2" y="11" width="28" height="10" rx="5" />
			<rect class="cream" x="5" y="15" width="22" height="2" rx="1" />
			<rect class="metal" x="9" y="10.5" width="3" height="11" rx="1" />
			<rect class="metal" x="19" y="10.5" width="3" height="11" rx="1" />
		</g>
	{:else if id === 'gloves'}
		<!-- A pair of thick leather gloves, a coral cuff on each. -->
		<path
			class="wood"
			d="M3 21V9.5a2 2 0 0 1 4 0V7.2a2 2 0 0 1 4 0v8l1.4-1.6c1.6-1.4 3.4.4 2.3 2L11 21Z"
		/>
		<rect class="sail" x="2.2" y="21" width="9.6" height="6" rx="1.5" />
		<path
			class="wood"
			d="M29 23V11.5a2 2 0 0 0-4 0V9.2a2 2 0 0 0-4 0v8l-1.4-1.6c-1.6-1.4-3.4.4-2.3 2L21 23Z"
		/>
		<rect class="sail" x="20.2" y="23" width="9.6" height="6" rx="1.5" />
	{:else if id === 'shovel'}
		<!-- A wooden shaft with a handle across its top, and a broad steel blade. -->
		<g transform="rotate(28 16 16)">
			<rect class="wood" x="14.5" y="4" width="3" height="17" rx="1" />
			<rect class="wood" x="11" y="1.5" width="10" height="3.2" rx="1.6" />
			<path class="steel" d="M10.5 18.5h11v6c0 3.4-3 5.3-5.5 6.5-2.5-1.2-5.5-3.1-5.5-6.5Z" />
		</g>
	{:else if id === 'buggy'}
		<!-- A little open car from the side: fat wheels, a coral body, a bar over the seat. -->
		<path class="pole" d="M9 17 12 7h9l3 10" />
		<path class="sail" d="M3 16h19l7 3v4H3Z" />
		<rect class="cream" x="11" y="13" width="7" height="3.5" rx="1" />
		<circle class="tyre" cx="8.5" cy="24" r="5" />
		<circle class="tyre" cx="23.5" cy="24" r="5" />
		<circle class="cream" cx="8.5" cy="24" r="2" />
		<circle class="cream" cx="23.5" cy="24" r="2" />
	{:else if id === 'saddle'}
		<!-- The Desert's saddle: a high seat on a blue striped blanket with tassels. -->
		<path class="steel" d="M3 14h26l-2 10H5Z" />
		<path class="cream" d="M4 17h24l-.5 2.4h-23Z" />
		<path class="wood" d="M6 15c-1-5 0-9 2.5-9 2 0 2 4 4 5h7c2-1 2-5 4-5 2.5 0 3.5 4 2.5 9Z" />
		<path class="tassel" d="M7 24v4M13 24v4M19 24v4M25 24v4" />
	{:else if id === 'map'}
		<!-- A map folded in three: green land, a blue lake, a dashed way to a red cross. -->
		<path class="paper" d="M2.5 7.5 11 4.5l10 3 8.5-3v20l-8.5 3-10-3-8.5 3Z" />
		<path class="land" d="M4 9.2 11 6.8v8.4c-2.6 1.4-4.6.2-7 1.6Z" />
		<path class="land" d="M21 9.3 28 6.9v6.4c-2.3.4-4.7 2-7 1.1Z" />
		<circle class="water" cx="24.2" cy="20.4" r="2.7" />
		<path class="fold" d="M11 4.5v20M21 7.5v20" />
		<path class="trail" d="M5.5 23c2.5-2.6 5-.6 7.5-3.1s4.3-6.2 7.6-6.9" />
		<path class="cross" d="m20.6 9.6 3.4 3.4m0-3.4-3.4 3.4" />
	{:else if id === 'boat'}
		<path class="water" d="M1 26c3-2 5-2 8 0s5 2 8 0 5-2 8 0 4 2 6 1v4H1Z" />
		<path class="wood" d="M3 20h26l-4 6H7Z" />
		<rect class="mast" x="15" y="4" width="2" height="16" rx="1" />
		<path class="sail" d="M17.5 5 26 17h-8.5Z" />
	{:else if id === 'harness'}
		<!-- A saddle from the side: its coral blanket, the seat with a horn in front, a stirrup. -->
		<path class="sail" d="M3 15h26v5.5c0 1.8-1.2 3-3 3H6c-1.8 0-3-1.2-3-3Z" />
		<path
			class="wood"
			d="M4 16c0-4.5 2.5-7 5.5-6.5 2.5 2.3 8.5 2.3 11 0 1.2-2.8 3.3-4.5 5.3-4 1.6.4 2.2 2.2 1.2 3.7-1.4 2-1.9 4.3-1.4 6.8Z"
		/>
		<path class="lines" d="M15 17v7.5" />
		<path class="metal" d="M11.5 24.5h7l-1.2 5h-4.6Z" />
	{:else}
		<!-- The lines from the wing down to the harness, then the wing's cells over them. -->
		<path
			class="lines"
			d="M5.6 16 14.5 26.5M13.5 10.3 15 26.5M18.5 10.3 17 26.5M26.4 16 17.5 26.5"
		/>
		{#each cells as cell, i (i)}
			<polygon class={i % 2 === 0 ? 'sail' : 'cream'} points={cell} />
		{/each}
		<polygon class="wing-edge" points={outline} />
		<rect class="sail" x="13" y="26" width="6" height="4.5" rx="1.6" />
	{/if}
</svg>

<style>
	.item {
		flex: none;
		display: block;
	}
	.wood {
		fill: #8b5a3c;
	}
	.mast {
		fill: #6e4630;
	}
	.metal {
		fill: #a8a39e;
	}
	.edge {
		fill: #e9e6e2;
	}
	.water {
		fill: #5ec8f2;
	}
	.red {
		fill: #c0392b;
	}
	.steel {
		fill: #6f9fc4;
	}
	.ice {
		fill: #bfe9fb;
	}
	.rod {
		fill: none;
		stroke: #8b5a3c;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.sled-load {
		fill: #2f6fb3;
	}
	/* The map: paper, the meadow's green, folds a shade darker than the paper. */
	.paper {
		fill: #f6edd8;
		stroke: #b59a6a;
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.land {
		fill: #8bd66b;
	}
	.fold {
		fill: none;
		stroke: #b59a6a;
		stroke-width: 1;
	}
	.trail {
		fill: none;
		stroke: var(--coral);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-dasharray: 2 2;
	}
	.cross {
		fill: none;
		stroke: #c0392b;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.wood-line {
		fill: none;
		stroke: #7a4b2a;
		stroke-width: 1.5;
	}
	.tyre {
		fill: #3a3f4a;
	}
	.tassel {
		fill: none;
		stroke: var(--coral);
		stroke-width: 2;
		stroke-linecap: round;
	}
	.pole {
		fill: none;
		stroke: #3a3f4a;
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.line {
		fill: none;
		stroke: #7d8a94;
		stroke-width: 0.8;
	}
	.sail {
		fill: var(--coral);
	}
	.cream {
		fill: #fff4e6;
	}
	/* An edge round the whole wing, so its cream cells read on the cream card. */
	.wing-edge {
		fill: none;
		stroke: var(--coral);
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.lines {
		fill: none;
		stroke: #2f2a28;
		stroke-width: 0.9;
		stroke-linecap: round;
	}
</style>
