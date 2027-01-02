<script lang="ts">
	import type { PuzzleFace } from '@mathgame/engine';
	import Balance from './Balance.svelte';
	import BarChart from './BarChart.svelte';
	import ClockFace from './ClockFace.svelte';
	import FloorFence from './FloorFence.svelte';
	import FractionBar from './FractionBar.svelte';
	import Glyphs from './Glyphs.svelte';
	import RouteMap from './RouteMap.svelte';
	import NumberPyramid from './NumberPyramid.svelte';
	import CoordGrid from './CoordGrid.svelte';
	import MirrorRug from './MirrorRug.svelte';
	import PercentPicture from './PercentPicture.svelte';
	import StoneBag from './StoneBag.svelte';
	import IceBlocks from './IceBlocks.svelte';
	import Money from './Money.svelte';
	import NumberLine from './NumberLine.svelte';
	import Thermometer from './Thermometer.svelte';

	/**
	 * The picture of a puzzle with one (the Arctic's kinds, #191, the
	 * Desert's and the number line; the balance's beside its sum,
	 * `hasPicture`), drawn by
	 * the page from the face's numbers alone: no picture ever travels, so a
	 * friendly match's and a watched battle's are drawn the same way as the
	 * kid's own. SVG, so it is sharp at any size and its numbers are text in
	 * the game's font, sized with the card. It fills the slot it is given.
	 */
	let { face }: { face: PuzzleFace } = $props();
</script>

{#if face.kind === 'thermometer'}
	<Thermometer numbers={face.numbers} />
{:else if face.kind === 'kroner'}
	<Money numbers={face.numbers} />
{:else if face.kind === 'fraction'}
	<FractionBar numbers={face.numbers} />
{:else if face.kind === 'shape'}
	<FloorFence numbers={face.numbers} />
{:else if face.kind === 'barchart'}
	<BarChart numbers={face.numbers} />
{:else if face.kind === 'clock'}
	<ClockFace numbers={face.numbers} />
{:else if face.kind === 'numberline'}
	<NumberLine numbers={face.numbers} />
{:else if face.kind === 'blocks'}
	<IceBlocks numbers={face.numbers} />
{:else if face.kind === 'balance'}
	<Balance numbers={face.numbers} />
{:else if face.kind === 'chance'}
	<StoneBag numbers={face.numbers} />
{:else if face.kind === 'percent'}
	<PercentPicture numbers={face.numbers} />
{:else if face.kind === 'mirror'}
	<MirrorRug numbers={face.numbers} />
{:else if face.kind === 'coords'}
	<CoordGrid numbers={face.numbers} />
{:else if face.kind === 'pyramid'}
	<NumberPyramid numbers={face.numbers} />
{:else if face.kind === 'route'}
	<RouteMap numbers={face.numbers} />
{:else if face.kind === 'glyphs'}
	<Glyphs numbers={face.numbers} />
{/if}
