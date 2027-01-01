<script lang="ts">
	import type { Direction } from '@mathgame/engine';
	import { onDestroy } from 'svelte';
	import { t } from '../copy';
	import { ARROW_KEYS, padDirection } from '../input/dpad';
	import { hold, press, release, unfocusable } from '../input/press';
	import { game } from '../state/game.svelte';
	import { hud } from '../state/hud.svelte';

	/**
	 * The touch controls in explore (UI_SPEC § Pointer and touch): the D-pad in the bottom
	 * left corner and the Talk and Menu buttons in the bottom right, where the
	 * thumbs of a kid holding a tablet rest, and once the glider is owned, Fly
	 * over Talk. Each is a key (`input/press.ts`): an arrow held down while the
	 * finger stays, Enter, Escape, and Space held down while a finger stays on
	 * Fly. So walking holds, taps and stops exactly as the arrow keys do, Fly
	 * holds and taps as Space does, and a finger still down when a battle, the
	 * doctor or the menu takes the screen lets go there: this component goes,
	 * and explore drops held keys meanwhile; lifted over the new screen, the
	 * finger presses nothing there (`input/taps.ts`). Each finger is its own:
	 * the D-pad and Fly each follow the one that holds them by its
	 * `pointerId`, and Talk and Menu take a tap (`data-press`) from any other,
	 * so a thumb walking on the D-pad never stops the other thumb's tap. The
	 * marks at the edge of the screen keep clear of every one (`data-keep-clear`).
	 */

	/** How far from the D-pad's centre, as a share of its width, a finger starts to press an arrow. */
	const DEAD_ZONE = 0.12;
	const ARROWS: readonly { dir: Direction; glyph: string }[] = [
		{ dir: 'up', glyph: '▲' },
		{ dir: 'left', glyph: '◀' },
		{ dir: 'right', glyph: '▶' },
		{ dir: 'down', glyph: '▼' }
	];

	/** The arrow held down now, if any. */
	let held = $state<Direction | null>(null);
	/** The one finger that steers; others on the pad are ignored. */
	let steering: number | null = null;

	function steer(dir: Direction | null): void {
		if (dir === held) return;
		if (held) release(ARROW_KEYS[held]);
		held = dir;
		if (dir) hold(ARROW_KEYS[dir]);
	}

	function aim(e: PointerEvent): Direction | null {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const dx = e.clientX - (box.left + box.width / 2);
		const dy = e.clientY - (box.top + box.height / 2);
		return padDirection(dx, dy, box.width * DEAD_ZONE);
	}

	function down(e: PointerEvent): void {
		if (steering !== null || e.button !== 0) return;
		steering = e.pointerId;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		steer(aim(e));
	}

	function move(e: PointerEvent): void {
		if (e.pointerId === steering) steer(aim(e));
	}

	function up(e: PointerEvent): void {
		if (e.pointerId === steering) letGo();
	}

	/**
	 * Let go of the arrow and forget the finger. Away from the page (the window
	 * loses the focus to another app or window, or the page is hidden), a finger
	 * can lift where the page never hears it, so explore's `Keyboard` drops
	 * every key it held; the D-pad lets go with it. Otherwise its arrow would
	 * stay lit while nothing walks, and the finger it still followed would keep
	 * every other finger off the pad. A finger still resting there when the kid
	 * comes back walks nothing until it is lifted and pressed again, as a held
	 * key does.
	 */
	function letGo(): void {
		steering = null;
		steer(null);
	}

	/** An arrow pressed without a pointer (a screen reader's click) takes one step. */
	function click(dir: Direction) {
		return (e: MouseEvent) => {
			if (e.detail === 0) press(ARROW_KEYS[dir]);
		};
	}

	/** Space is held down by a finger on Fly. */
	let flyHeld = $state(false);
	/** The finger on Fly; others are ignored until it lifts. */
	let flyFinger: number | null = null;

	function flyDown(e: PointerEvent): void {
		if (flyFinger !== null || e.button !== 0) return;
		flyFinger = e.pointerId;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		flyHeld = true;
		hold(' ');
	}

	function flyUp(e: PointerEvent): void {
		if (e.pointerId === flyFinger) letGoFly();
	}

	/**
	 * Lift Space and forget the finger: it lifted, or it was lost to the page
	 * as the D-pad's is (a blur, a hidden page, the screen changing). A glider
	 * in the air comes down: letting go always lands.
	 */
	function letGoFly(): void {
		flyFinger = null;
		if (!flyHeld) return;
		flyHeld = false;
		release(' ');
	}

	/** Fly pressed without a pointer (a screen reader's click): a tap of Space. */
	function flyClick(e: MouseEvent): void {
		if (e.detail === 0) press(' ');
	}

	function letGoAll(): void {
		letGo();
		letGoFly();
	}

	// The screen is changing (a battle, the doctor, the menu): let go of the arrow and of Fly.
	onDestroy(letGoAll);
</script>

<svelte:window onblur={letGoAll} />
<svelte:document onvisibilitychange={letGoAll} />

<!-- `data-keep-clear`: the marks at the edge of the screen never go under them (`keep-clear.ts`). -->
<div
	class="dpad"
	data-keep-clear
	role="group"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={up}
	onlostpointercapture={up}
>
	{#each ARROWS as arrow (arrow.dir)}
		<button
			type="button"
			class="arrow {arrow.dir}"
			class:on={held === arrow.dir}
			aria-label={arrow.dir === 'up'
				? t('explore.walkUp')
				: arrow.dir === 'down'
					? t('explore.walkDown')
					: arrow.dir === 'left'
						? t('explore.walkLeft')
						: t('explore.walkRight')}
			onclick={click(arrow.dir)}
			{@attach unfocusable}>{arrow.glyph}</button
		>
	{/each}
	<span class="hub"></span>
</div>

<button
	type="button"
	class="round menu-button"
	data-press="Escape"
	data-keep-clear
	{@attach unfocusable}
>
	<span class="bars" aria-hidden="true"><span></span><span></span><span></span></span>
	{t('hud.menu')}
</button>

<!-- Enter: named for what it does in front of the player, and lit when a press now would do it. -->
<button
	type="button"
	class="round talk-button"
	class:ready={hud.offers}
	data-press="Enter"
	data-keep-clear
	{@attach unfocusable}
>
	{hud.action === 'chop'
		? t('explore.chop')
		: hud.action === 'break' || hud.action === 'breakIce'
			? t('explore.break')
			: hud.action === 'fish'
				? t('explore.fish')
				: hud.action === 'pullUp'
					? t('explore.pullUp')
					: hud.action === 'dig'
						? t('explore.dig')
						: hud.action === 'open'
							? t('explore.open')
							: t('explore.talk')}
</button>

<!-- Space, held while the finger stays: the glider takes off after a moment and flies until it lifts. -->
{#if game.items.includes('glider')}
	<button
		type="button"
		class="round fly-button"
		class:on={flyHeld}
		data-keep-clear
		onpointerdown={flyDown}
		onpointerup={flyUp}
		onpointercancel={flyUp}
		onlostpointercapture={flyUp}
		onclick={flyClick}
		{@attach unfocusable}
	>
		{t('explore.fly')}
	</button>
{/if}

<style>
	.dpad {
		position: absolute;
		left: calc(20px + var(--safe-left));
		bottom: calc(20px + var(--safe-bottom));
		width: calc(var(--tap) * 4);
		height: calc(var(--tap) * 4);
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		grid-template-rows: repeat(3, 1fr);
		touch-action: none;
	}
	.arrow {
		display: grid;
		place-items: center;
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
		font-size: 24px;
		color: var(--panel-ink);
		opacity: 0.92;
	}
	.arrow.on {
		background: var(--accent);
		color: white;
	}
	.up {
		grid-area: 1 / 2;
		border-radius: var(--radius) var(--radius) 4px 4px;
	}
	.left {
		grid-area: 2 / 1;
		border-radius: var(--radius) 4px 4px var(--radius);
	}
	.right {
		grid-area: 2 / 3;
		border-radius: 4px var(--radius) var(--radius) 4px;
	}
	.down {
		grid-area: 3 / 2;
		border-radius: 4px 4px var(--radius) var(--radius);
	}
	/* The centre joins the arms into one cross; a finger resting there presses nothing. */
	.hub {
		grid-area: 2 / 2;
		background: var(--panel-bg);
		pointer-events: none;
	}

	.round {
		position: absolute;
		display: grid;
		place-items: center;
		align-content: center;
		border-radius: 50%;
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
		font-weight: 800;
		font-size: 18px;
		touch-action: manipulation;
	}
	.round:active {
		transform: scale(0.95);
	}
	.talk-button {
		right: calc(24px + var(--safe-right));
		bottom: calc(56px + var(--safe-bottom));
		width: calc(var(--tap) * 2);
		height: calc(var(--tap) * 2);
		font-size: 20px;
	}
	/* Facing a tent, or a tree or a rock with its tool: Talk is what to press, so it lights up
	   (the prompt says so in words too). */
	.talk-button.ready {
		background: var(--accent);
		color: white;
		animation: glow 1.6s ease-in-out infinite;
	}
	.menu-button {
		right: calc(24px + var(--tap) * 2 + 12px + var(--safe-right));
		bottom: calc(20px + var(--safe-bottom));
		width: calc(var(--tap) * 1.5);
		height: calc(var(--tap) * 1.5);
		gap: 3px;
		font-size: 16px;
	}
	/* Over Talk, under the same thumb: held down, it flies. */
	.fly-button {
		right: calc(24px + var(--tap) * 0.2 + var(--safe-right));
		bottom: calc(56px + var(--tap) * 2 + 14px + var(--safe-bottom));
		width: calc(var(--tap) * 1.6);
		height: calc(var(--tap) * 1.6);
		font-size: 18px;
		touch-action: none;
	}
	.fly-button.on {
		background: var(--accent);
		color: white;
	}
	.bars {
		display: grid;
		gap: 3px;
	}
	.bars span {
		display: block;
		width: 20px;
		height: 3px;
		border-radius: 2px;
		background: currentColor;
	}

	@keyframes glow {
		0%,
		100% {
			box-shadow:
				0 0 0 0 color-mix(in srgb, var(--accent) 60%, transparent),
				var(--hud-shadow);
		}
		50% {
			box-shadow:
				0 0 0 10px color-mix(in srgb, var(--accent) 0%, transparent),
				var(--hud-shadow);
		}
	}
	/* Less motion: the glow stays lit round Talk instead of pulsing out. */
	@media (prefers-reduced-motion: reduce) {
		.talk-button.ready {
			animation: none;
			box-shadow:
				0 0 0 6px color-mix(in srgb, var(--accent) 35%, transparent),
				var(--hud-shadow);
		}
	}
</style>
