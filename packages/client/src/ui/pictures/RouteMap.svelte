<script lang="ts">
	import { ROUTE_MAPS } from '@mathgame/engine';
	import Camel from './Camel.svelte';

	/**
	 * A map of tracks for a `route` puzzle ([[UI_SPEC]] § Battle mode, "Puzzle
	 * pictures"): a camel at the bottom, an oasis at the top, and the map's
	 * legs (`ROUTE_MAPS`) as dashed tracks between them through black dots,
	 * each with its length on a white tag at its middle. The maps are fixed
	 * and not to scale, so no way looks the shortest.
	 */
	let { numbers }: { numbers: readonly number[] } = $props();

	const SIZE = 300;
	const TALL = 360;
	type Spot = readonly [number, number];
	const START: Spot = [150, 318];
	const GOAL: Spot = [150, 46];

	/** Each map's legs, by the numbers `ROUTE_MAPS`' ways know them by. */
	const LEGS: readonly (readonly (readonly [Spot, Spot])[])[] = [
		[
			[START, [80, 182]],
			[[80, 182], GOAL]
		],
		[
			[START, [60, 222]],
			[
				[60, 222],
				[240, 146]
			],
			[[240, 146], GOAL]
		],
		[
			[START, [56, 182]],
			[[56, 182], GOAL],
			[START, [244, 182]],
			[[244, 182], GOAL]
		],
		[
			[START, [30, 182]],
			[[30, 182], GOAL],
			[START, [150, 182]],
			[[150, 182], GOAL],
			[START, [270, 182]],
			[[270, 182], GOAL]
		],
		[
			[START, [50, 182]],
			[[50, 182], GOAL],
			[START, [250, 182]],
			[[250, 182], GOAL],
			[
				[50, 182],
				[250, 182]
			]
		],
		[
			[START, [38, 230]],
			[
				[38, 230],
				[38, 138]
			],
			[[38, 138], GOAL],
			[START, [262, 230]],
			[
				[262, 230],
				[262, 138]
			],
			[[262, 138], GOAL],
			[
				[38, 230],
				[262, 230]
			],
			[
				[38, 138],
				[262, 138]
			]
		]
	];

	const legs = $derived(
		(LEGS[numbers[0] ?? 0] ?? [])
			.slice(0, ROUTE_MAPS[numbers[0] ?? 0]?.legs)
			.map(([from, to], i) => ({
				from,
				to,
				long: numbers[i + 2] ?? 0,
				x: (from[0] + to[0]) / 2,
				y: (from[1] + to[1]) / 2
			}))
	);
	/** The dots where tracks meet or bend: every end that is neither the camel nor the oasis. */
	const dots = $derived(
		legs.flatMap(({ from, to }) => [from, to]).filter((spot) => spot !== START && spot !== GOAL)
	);
	const wide = (n: number) => String(n).length * 19 + 16;
</script>

<svg viewBox="0 0 {SIZE} {TALL}" class="picture" aria-hidden="true">
	<rect x="2" y="2" width={SIZE - 4} height={TALL - 4} rx="18" class="sand" />
	{#each legs as { from, to }, i (i)}
		<path d="M{from.join(' ')}L{to.join(' ')}" class="track" />
	{/each}
	{#each dots as [x, y], i (i)}
		<circle cx={x} cy={y} r="9" class="dot" />
	{/each}
	<!-- The oasis: a palm by its water. -->
	<g transform="translate({GOAL[0]} {GOAL[1]})">
		<ellipse cx="0" cy="26" rx="38" ry="12" class="grass" />
		<ellipse cx="14" cy="28" rx="17" ry="6" class="water" />
		<path d="M-6 26Q-9 8 -2 -10" class="trunk" />
		<path
			d="M-2 -12Q-14 -26 -32 -14Q-18 -17 -2 -10Q-20 -10 -25 5Q-14 -7 -1 -9Q0 4 11 9Q9 -3 1 -10Q16 -12 29 0Q24 -18 3 -14Q12 -28 27 -26Q10 -36 -2 -12Z"
			class="leaves"
		/>
	</g>
	<Camel x={START[0] - 4} y={START[1]} size={62} />
	{#each legs as { long, x, y }, i (i)}
		<rect x={x - wide(long) / 2} y={y - 18} width={wide(long)} height="36" rx="9" class="tag" />
		<text {x} {y} class="long">{long}</text>
	{/each}
</svg>

<style>
	.picture {
		width: 100%;
		height: 100%;
	}
	.sand {
		fill: #f3dfb0;
		stroke: var(--panel-ink);
		stroke-width: 3;
	}
	.track {
		fill: none;
		stroke: #b98a4a;
		stroke-width: 9;
		stroke-dasharray: 14 8;
	}
	.dot {
		fill: var(--panel-ink);
	}
	.grass {
		fill: #8bd66b;
	}
	.water {
		fill: #3d7be8;
	}
	.trunk {
		fill: none;
		stroke: #8b5a3c;
		stroke-width: 7;
		stroke-linecap: round;
	}
	.leaves {
		fill: #3f9a4c;
		stroke: var(--panel-ink);
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.tag {
		fill: white;
		stroke: #b98a4a;
		stroke-width: 2;
	}
	.long {
		font-weight: 800;
		font-size: 31px;
		text-anchor: middle;
		dominant-baseline: central;
		fill: var(--panel-ink);
	}
</style>
