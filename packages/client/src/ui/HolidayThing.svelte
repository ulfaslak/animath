<script lang="ts">
	/**
	 * What a holiday opens one of a day ([[PRODUCT]] §4 "The holidays"), drawn:
	 * a painted board of Fastelavn's barrel, an egg of Easter's in a pattern of
	 * its own, a pumpkin of Halloween's with a face of its own. `n` (from 1)
	 * says which of the seven it is, `opened` whether it is: the board broken
	 * in two, the egg cracked, the pumpkin lit. `button`: as the festive
	 * button wears it, the whole barrel at Fastelavn. Always beside words that
	 * say what it is, so it is decoration (`aria-hidden`).
	 */
	import type { SkinHoliday } from '@mathgame/engine';

	let {
		holiday,
		n,
		opened = false,
		size = 26,
		button = false
	}: {
		holiday: SkinHoliday;
		n: number;
		opened?: boolean;
		size?: number;
		button?: boolean;
	} = $props();

	const PAINTS = ['#e0553f', '#f5b83d', '#3cb8b0', '#9b6bd6', '#f07fb0', '#56c271', '#3d7be8'];
	const EGGS = ['#f7b5d0', '#a9dcf5', '#ffe08a', '#bfe6b4', '#d9c2ef', '#ffc79a', '#f5c84a'];
	const k = $derived((n - 1) % 7);
	const paint = $derived(PAINTS[k]!);
	const other = $derived(PAINTS[(k + 2) % 7]!);
	const EGG = 'M16 3C23 3 27 13 27 19.5A11 10.5 0 0 1 5 19.5C5 13 9 3 16 3Z';
	const uid = $props.id();
</script>

<svg class="thing" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
	{#if holiday === 'fastelavn' && button}
		<path d="M8 4h16q4 12 0 24H8Q4 16 8 4Z" fill="#c48a52" />
		<path d="M13 4q-2.4 12 0 24M19 4q2.4 12 0 24" stroke="#8b5a3c" stroke-width="1.4" fill="none" />
		<path d="M7 9.5h18M7 22.5h18" stroke="#5c5566" stroke-width="2.6" />
		<path d="M12 14.6 12.6 11l2.2 1.7h2.4L19.4 11l.6 3.6a4 3.6 0 0 1-8 0Z" fill="#26262c" />
		<circle cx="14.4" cy="15" r=".8" fill="#56c271" /><circle
			cx="17.6"
			cy="15"
			r=".8"
			fill="#56c271"
		/>
	{:else if holiday === 'fastelavn'}
		{#if opened}
			<g transform="rotate(-16 12 10)">
				<path d="M11 2h10v11l-2.5-2-2 3.5-2.5-3-3 2.5Z" fill="#c48a52" />
				<path d="M11 5h10v3.5H11Z" fill={paint} />
			</g>
			<g transform="rotate(14 18 24)">
				<path d="M11 30h10V20l-2.5-1.5-2 3-2.5-3.5-3 3Z" fill="#c48a52" />
				<path d="M11 24.5h10V28H11Z" fill={paint} />
			</g>
		{:else}
			<rect x="11" y="2" width="10" height="28" rx="1.5" fill="#c48a52" />
			<path d="M11 5h10v4H11ZM11 23h10v4H11Z" fill={paint} />
			<circle cx="16" cy="16" r="3" fill={other} />
		{/if}
	{:else if holiday === 'easter'}
		<clipPath id="{uid}-egg"><path d={EGG} /></clipPath>
		<g clip-path="url(#{uid}-egg)">
			<rect width="32" height="32" fill={EGGS[k]} />
			{#if k === 0}
				<path d="M4 13l4 4 4-4 4 4 4-4 4 4 4-4" stroke="white" stroke-width="2.6" fill="none" />
				<path d="M4 23h24" stroke={paint} stroke-width="2.6" />
			{:else if k === 1}
				<path d="M4 11h24M4 21h24" stroke="#fff4c2" stroke-width="3" />
				<g fill="#3d7be8"
					><circle cx="10" cy="16" r="1.8" /><circle cx="16" cy="16" r="1.8" /><circle
						cx="22"
						cy="16"
						r="1.8"
					/></g
				>
			{:else if k === 2}
				<g fill="#e0553f"
					><circle cx="16" cy="9" r="2" /><circle cx="11" cy="15" r="2" /><circle
						cx="21"
						cy="15"
						r="2"
					/><circle cx="16" cy="21" r="2" /><circle cx="9" cy="23" r="2" /><circle
						cx="23"
						cy="23"
						r="2"
					/></g
				>
			{:else if k === 3}
				<path
					d="M4 10q4-4 8 0t8 0 8 0M4 18q4-4 8 0t8 0 8 0M4 26q4-4 8 0t8 0 8 0"
					stroke="#3a9a52"
					stroke-width="2.4"
					fill="none"
				/>
			{:else if k === 4}
				<g fill="white"
					><circle cx="16" cy="12.6" r="2.6" /><circle cx="19.4" cy="15.2" r="2.6" /><circle
						cx="18"
						cy="19"
						r="2.6"
					/><circle cx="14" cy="19" r="2.6" /><circle cx="12.6" cy="15.2" r="2.6" /></g
				>
				<circle cx="16" cy="16.2" r="2.2" fill="#f5b83d" />
			{:else if k === 5}
				<path d="M8 2v30M13 2v30M19 2v30M24 2v30" stroke="#9b6bd6" stroke-width="2" />
				<path d="M4 16h24" stroke="white" stroke-width="4" />
			{:else}
				<path
					d="m16 9 1.9 4.4 4.7.4-3.6 3.1 1.1 4.7L16 19l-4.1 2.6 1.1-4.7-3.6-3.1 4.7-.4Z"
					fill="#fff4c2"
				/>
			{/if}
			{#if opened}
				<path
					d="M4 17l4-3 3 4 4-5 3 5 4-4 3 3 4-3v6l-4 2-3-3-4 4-3-5-4 5-3-4-4 3Z"
					fill="#6b4a2c"
				/>
			{/if}
		</g>
		<path d={EGG} fill="none" stroke="rgba(90, 60, 30, 0.35)" stroke-width="1" />
	{:else}
		<path d="M15 8q-.5-4 3-5.5l1.6 1.8Q17.6 5.4 18 8Z" fill="#2c7a43" />
		<ellipse cx="9.5" cy="18.5" rx="7" ry="9.5" fill="#f07f1e" />
		<ellipse cx="22.5" cy="18.5" rx="7" ry="9.5" fill="#f07f1e" />
		<ellipse cx="16" cy="18.5" rx="7.5" ry="10.5" fill="#ff9f43" />
		<g fill={opened || button ? '#ffe96b' : '#7a3b0c'}>
			{#if k % 3 === 0}
				<path d="M8.5 17 11 12.5l2.5 4.5ZM18.5 17 21 12.5l2.5 4.5Z" />
			{:else if k % 3 === 1}
				<circle cx="11" cy="15" r="2.3" /><circle cx="21" cy="15" r="2.3" />
			{:else}
				<path d="M8.4 16.5a2.7 3.4 0 0 1 5.4 0ZM18.2 16.5a2.7 3.4 0 0 1 5.4 0Z" />
			{/if}
			{#if k % 2 === 0}
				<path d="M8.5 20.5h15Q22 26 16 26T8.5 20.5Z" />
			{:else}
				<path d="M8 20.5q8 3.6 16 0-1.6 5.7-8 5.7T8 20.5Z" />
			{/if}
		</g>
		<path d="M13.4 20.3h2.4v2.2h-2.4Z" fill="#ff9f43" />
	{/if}
</svg>

<style>
	.thing {
		flex: none;
		display: inline-block;
		vertical-align: -0.3em;
	}
</style>
