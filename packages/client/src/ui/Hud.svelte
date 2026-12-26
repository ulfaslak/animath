<script lang="ts">
	import { bundles, isItemId, leadIndex, spawnPoint, type Bundle } from '@mathgame/engine';
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { coordinates, mathNumber } from '../coordinates';
	import { t } from '../copy';
	import { flags } from '../flags';
	import {
		HOLD_MS,
		carriedBy,
		dragPhase,
		edgeSpeed,
		landing,
		shiftOf,
		type Column,
		type DragPhase,
		type Pointer
	} from '../input/drag';
	import { TIP_KEY } from '../explore/tip-card';
	import {
		BADGES_KEY,
		MAP_KEY,
		IDEAS_KEY,
		animalKey,
		bundleKey,
		moveKey,
		openKey,
		press,
		unfocusable
	} from '../input/press';
	import { itemName } from '../items';
	import { moneyWords } from '../money';
	import { touch } from '../input/touch.svelte';
	import { motion } from '../motion';
	import { safeArea } from '../safe-area';
	import { badges } from '../state/badges.svelte';
	import { game } from '../state/game.svelte';
	import { hud } from '../state/hud.svelte';
	import { team } from '../state/team.svelte';
	import MiniMap from './MiniMap.svelte';
	import BundleAnimals from './BundleAnimals.svelte';
	import BundleCard from './BundleCard.svelte';
	import ChallengeButton from './ChallengeButton.svelte';
	import IdeaIcon from './IdeaIcon.svelte';
	import TipCard from './TipCard.svelte';
	import Coin from './Coin.svelte';
	import ItemIcon from './ItemIcon.svelte';
	import BadgeNote from './BadgeNote.svelte';
	import BadgesIcon from './BadgesIcon.svelte';
	import PresenceNote from './PresenceNote.svelte';
	import Tick from './Tick.svelte';

	/**
	 * The explore HUD. The party column, unfolded: one card per species, in battle
	 * order (`BundleCard`; the party is kept in bundles), a card of several
	 * animals a stack. The lead — the engine's `leadIndex`, the first animal
	 * standing, the one a battle sends out — marks its card "active".
	 * Under the cards, the keys for choosing and for the menu; at the bottom,
	 * the message line (`state/hud.svelte.ts`), which also says who goes first
	 * after a party edit.
	 *
	 * With more than one animal the column starts folded: the active animal
	 * alone, on a card with the rest of the party peeking out behind it (a
	 * deck). Tab unfolds it to every card and folds it again, and so do a
	 * click or a tap on the deck and the button under it ("See all your
	 * animals", "Hide the others"); a step folds it, and so does leaving
	 * explore (`state/team.svelte.ts`). The number keys pick a card folded or
	 * not; the key caps, the drag and the hints for both show unfolded.
	 *
	 * The column scrolls when it is taller than the screen allows. A stack's
	 * animals, each with its name and HP, show beside it (`BundleAnimals`)
	 * while a mouse points at it, and while it is open: a click or a tap on
	 * it opens and closes it (`open:<species>`, `state/team.svelte.ts`). A
	 * card of one animal is that animal's key instead (`bundle:<species>`),
	 * and an animal beside an open card is its own (`animal:<id>`): either
	 * goes first. The number keys pick the first nine cards.
	 *
	 * A card is dragged up or down the column to another place: with a mouse
	 * once it moves, with a finger once it has held still for a moment and
	 * then moves (moving first scrolls the column); a press that never moved
	 * is a tap, however long it rested (`input/drag.ts`). Carried to the
	 * column's top or bottom edge, the card keeps the column scrolling while it
	 * is held there. Dropped, it is the key `move:<species>:<to>`
	 * (`input/press.ts`), which the explore controller sends as
	 * `move-species`; until the party comes back in its new order the cards
	 * stay where the drop left them. Every action is a key press, so a pointer
	 * goes through the same screen and guards a key does.
	 *
	 * At the top right, the player's tokens and right under them the
	 * puzzles they have solved and the badges they have earned (a tap on
	 * those opens My badges, `BADGES_KEY`), then the tools they own, each
	 * with its name, and the world they are in. At the bottom right, where they stand in it:
	 * their coordinates, counted from the world's spawn (`coordinates.ts`), and over
	 * them two round buttons: the light bulb, which opens the idea card (`IDEAS_KEY`),
	 * and "?", which shows a tip (`TIP_KEY`) at the top of the bottom column (`TipCard`).
	 */
	const list = $derived(bundles(game.party));
	const leadAt = $derived(leadIndex(game.party, game.realm));
	const leadId = $derived(game.party[leadAt]?.id ?? null);
	/** More than one animal: the column folds to the active animal alone, the rest behind it. */
	const folds = $derived(game.party.length > 1);
	const folded = $derived(folds && !team.all);
	/**
	 * The folded column's animal: the active one; with nobody standing who can
	 * go first where the kid is (the boat with no swimmer), the one that leads
	 * on land; with every animal tired, the first.
	 */
	const front = $derived.by(() => {
		const at = [leadAt, leadIndex(game.party, 'land'), 0].find((i) => i >= 0) ?? 0;
		const animal = game.party[at];
		return animal ? [animal] : [];
	});
	/** With one card, or folded, there is nobody to choose between: no numbers, nothing to drag. */
	const choosing = $derived(!folded && list.length > 1);
	/** Some card holds several animals, which open to show them. */
	const stacks = $derived(list.some((b) => b.animals.length > 1));
	/** The number keys 1 to 9 reach the first nine cards. */
	const KEYS = 9;
	/** The cards' order, to see when a dropped card has landed. */
	const order = $derived(list.map((b) => b.speciesId).join());
	/** The tools owned, in the order bought; an id this build doesn't know shows nothing. */
	const tools = $derived(game.items.filter(isItemId));
	/**
	 * Where the player stands, from their world's spawn: after every step, and
	 * tile by tile while they sail or glide. The spawn is the engine's, already
	 * worked out for this world by the authority (`spawnPoint` keeps it).
	 */
	const here = $derived(coordinates(game.pos, spawnPoint(game.seed)));
	/** With the glider, Fly stands over the touch controls' Talk, and the coordinates over it. */
	const flies = $derived(game.items.includes('glider'));

	/** What a click or a tap on a card presses: open a stack, or choose its one animal. */
	function cardKey(bundle: Bundle): string | null {
		if (bundle.animals.length > 1) return openKey(bundle.speciesId);
		return choosing ? bundleKey(bundle.speciesId) : null;
	}

	// --- the open card ----------------------------------------------------------

	/** The stack a mouse points at, if any. */
	let hovered = $state<string | null>(null);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	/** The stack whose animals show: the one opened, else the one pointed at; none while a card is lifted. */
	const shown = $derived.by(() => {
		if (folded || (drag && drag.phase !== 'pressed')) return null;
		const id = team.open ?? hovered;
		return list.find((b) => b.speciesId === id && b.animals.length > 1) ?? null;
	});

	function pointAt(e: PointerEvent, speciesId: string) {
		if (e.pointerType !== 'mouse' || drag) return;
		clearTimeout(hideTimer);
		hovered = speciesId;
	}

	function pointAway(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		clearTimeout(hideTimer);
		// Time for the pointer to cross the gap to the animals beside the card.
		hideTimer = setTimeout(() => (hovered = null), 160);
	}

	function pointAtAnimals(e: PointerEvent) {
		if (e.pointerType === 'mouse') clearTimeout(hideTimer);
	}

	let root = $state<HTMLElement>();
	let column = $state<HTMLElement>();
	/** Where the open card's animals stand, beside the column, top-aligned with the card. */
	let fanAt = $state<{ top: number; left: number; height: number } | null>(null);

	function placeAnimals(): void {
		const card = shown && column?.querySelector<HTMLElement>(`[data-species="${shown.speciesId}"]`);
		if (!card || !root || !column) {
			fanAt = null;
			return;
		}
		const base = root.getBoundingClientRect();
		const box = card.getBoundingClientRect();
		// Clear of the message line at the bottom of the screen, above the safe area.
		const bottom = window.innerHeight - safeArea().bottom - 84;
		// Beside the card when there is room for a few rows below it, else as low as fits.
		const want = Math.min(bottom - 16, 280);
		const top = bottom - box.top >= want ? box.top : bottom - want;
		fanAt = {
			top: top - base.top,
			left: column.getBoundingClientRect().right - base.left + 4,
			height: bottom - top
		};
	}

	$effect(() => {
		void shown;
		void order;
		void touch.on;
		placeAnimals();
	});

	// The HUD leaves the screen (a battle, the doctor, the menu): an open card closes.
	$effect(() => () => {
		team.close();
		clearTimeout(hideTimer);
		clearTimeout(holdTimer);
		clearTimeout(dropTimer);
		stopScrolling();
	});

	// --- dragging a card --------------------------------------------------------

	interface Drag {
		speciesId: string;
		pointerId: number;
		pointer: Pointer;
		/** The card's place when it was picked up. */
		from: number;
		/** The cards' order then: a drag only draws over the column it was measured on. */
		order: string;
		/** When the pointer went down (`performance.now()`), and where, and where it is. */
		downAt: number;
		startY: number;
		y: number;
		/** Pressed, lifted (it still taps if let go), or carried (a drag, never a tap). */
		phase: DragPhase;
		/** Dropped at `to`, waiting for the party to come back in that order. */
		dropped: boolean;
		to: number;
		startScroll: number;
		scroll: number;
		/** The column when the card lifted: each card's top and height. */
		column: Column;
	}
	let drag = $state<Drag | null>(null);
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let dropTimer: ReturnType<typeof setTimeout> | undefined;

	function pickUp(e: PointerEvent, from: number, speciesId: string) {
		// Up in the air the cards stay put, as a number key or a tap on them does nothing there.
		if (!choosing || e.button !== 0 || drag || game.flying) return;
		drag = {
			speciesId,
			pointerId: e.pointerId,
			pointer: e.pointerType === 'mouse' ? 'mouse' : 'finger',
			from,
			order,
			downAt: performance.now(),
			startY: e.clientY,
			y: e.clientY,
			phase: 'pressed',
			dropped: false,
			to: from,
			startScroll: 0,
			scroll: 0,
			column: { tops: [], heights: [] }
		};
		if (drag.pointer === 'finger') holdTimer = setTimeout(() => advance(HOLD_MS), HOLD_MS);
	}

	/**
	 * The press moves on as the pointer moves or holds still (`dragPhase`):
	 * the card lifts, is carried, or a finger that moved first lets it go to
	 * scroll the column. `heldMs`: how long it has been down, if not now.
	 */
	function advance(heldMs?: number) {
		const d = drag;
		if (!d || d.dropped) return;
		const held = heldMs ?? performance.now() - d.downAt;
		const next = dragPhase(d.pointer, d.phase, Math.abs(d.y - d.startY), held);
		if (next === 'scroll') return letGo();
		if (d.phase === 'pressed' && next !== 'pressed') lift(d);
		d.phase = next;
		if (next === 'carried') keepScrolling();
	}

	/** The card lifts: measure the column it lifts from. */
	function lift(d: Drag) {
		if (!column) return;
		const cards = [...column.querySelectorAll<HTMLElement>('.bundle')];
		d.column = { tops: cards.map((c) => c.offsetTop), heights: cards.map((c) => c.offsetHeight) };
		d.startScroll = d.scroll = column.scrollTop;
		hovered = null;
	}

	function drift(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.pointerId || drag.dropped) return;
		drag.y = e.clientY;
		advance();
	}

	function drop(e: PointerEvent) {
		const d = drag;
		if (!d || e.pointerId !== d.pointerId || d.dropped) return;
		clearTimeout(holdTimer);
		stopScrolling();
		// Never carried: a tap, which `input/taps.ts` has already pressed, as the card still named its key.
		const to = d.phase === 'carried' ? landing(d.column, d.from, offset(d)) : d.from;
		if (to === d.from || order !== d.order) {
			drag = null;
			return;
		}
		d.dropped = true;
		d.to = to;
		press(moveKey(d.speciesId, to));
		// The party comes back in its new order on the next frame; should nothing come, let go.
		dropTimer = setTimeout(() => (drag = null), 600);
	}

	function letGo() {
		clearTimeout(holdTimer);
		stopScrolling();
		drag = null;
	}

	/** How far the lifted card is drawn from its place: as far as the pointer and the column's scroll have carried it. */
	function offset(d: Drag): number {
		return carriedBy(d.column, d.from, d.y - d.startY + (d.scroll - d.startScroll));
	}

	/** How far card `k` is drawn from its place while a card is lifted or dropped. */
	function shift(k: number): number {
		const d = drag;
		if (!d || d.phase === 'pressed' || order !== d.order) return 0;
		const by = offset(d);
		const to = d.dropped ? d.to : landing(d.column, d.from, by);
		return shiftOf(d.column, d.from, to, k, by, d.dropped);
	}

	/** The column scrolled (the edge, a wheel): a lifted card stays under the pointer. */
	function scrolled() {
		placeAnimals();
		if (drag && drag.phase !== 'pressed' && !drag.dropped && column) drag.scroll = column.scrollTop;
	}

	// --- scrolling the column under a card held at its edge --------------------

	let edgeFrame = 0;
	/** The last frame's time, and the scroll owed below a whole pixel, carried to the next frame. */
	let edgeClock = 0;
	let edgeOwed = 0;

	/**
	 * While the carried card is at the column's top or bottom edge, the column
	 * scrolls under it frame by frame, whether the pointer moves or rests
	 * (`edgeSpeed`), until the column's end shows or the card leaves the edge;
	 * the next move starts it again.
	 */
	function keepScrolling() {
		if (edgeFrame) return;
		edgeClock = 0;
		edgeFrame = requestAnimationFrame(scrollStep);
	}

	function stopScrolling() {
		cancelAnimationFrame(edgeFrame);
		edgeFrame = 0;
		edgeOwed = 0;
	}

	function scrollStep(now: number) {
		edgeFrame = 0;
		const d = drag;
		if (!d || d.phase !== 'carried' || d.dropped || !column) return;
		const card = column.querySelector<HTMLElement>(`[data-species="${d.speciesId}"]`);
		const speed = card
			? edgeSpeed(card.getBoundingClientRect(), column.getBoundingClientRect(), d.y - d.startY)
			: 0;
		if (speed === 0) {
			edgeOwed = 0;
			return;
		}
		// A frame's time, never more than a tenth of a second: a page that was away doesn't jump.
		const dt = edgeClock ? Math.min(0.1, (now - edgeClock) / 1000) : 1 / 60;
		edgeClock = now;
		edgeOwed += speed * dt;
		const step = Math.trunc(edgeOwed);
		edgeOwed -= step;
		if (step !== 0) {
			const before = column.scrollTop;
			column.scrollTop = before + step;
			d.scroll = column.scrollTop;
			// The column's end: nothing more to show that way.
			if (column.scrollTop === before) return;
		}
		edgeFrame = requestAnimationFrame(scrollStep);
	}

	// The column folded (Tab, a step) under a card held or dropped: its card is gone, so let
	// go of it, and of a stack the mouse pointed at.
	$effect(() => {
		if (!folded) return;
		untrack(() => {
			if (drag) letGo();
			clearTimeout(dropTimer);
			hovered = null;
		});
	});

	// The party came back in another order: the drop has landed, and the column is itself again.
	$effect(() => {
		void order;
		untrack(() => {
			if (drag?.dropped) {
				clearTimeout(dropTimer);
				drag = null;
			}
		});
	});

	/**
	 * While a card is lifted a finger moves it, not the column: the column
	 * would scroll otherwise (`touch-action: pan-y`), and the browser would
	 * take the finger away from the card.
	 */
	function holdStill(node: HTMLElement) {
		const still = (e: TouchEvent) => {
			if (drag && drag.phase !== 'pressed' && e.cancelable) e.preventDefault();
		};
		node.addEventListener('touchmove', still, { passive: false });
		return () => node.removeEventListener('touchmove', still);
	}
</script>

<!-- The button that unfolds the column to every card, and folds it to the active animal again:
     Tab, with its key cap without the touch controls. First under the cards, folded or not. -->
{#snippet fold()}
	<button
		type="button"
		class="fold"
		class:open={!folded}
		data-press="Tab"
		aria-expanded={!folded}
		{@attach unfocusable}
	>
		{#if !touch.on}<kbd>{t('keys.tab')}</kbd>{/if}
		{folded ? t('hud.seeAll') : t('hud.hideOthers')}
		<svg class="chevron" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
			<path d="M1.5 1.5 6 6l4.5-4.5" />
		</svg>
	</button>
{/snippet}

<!-- `data-keep-clear`: the marks at the edge of the screen, a friend's arrow and the way to
     the doctor, never go under it (`keep-clear.ts`); nor under anything else so marked. -->
<div class="party" bind:this={root} data-keep-clear>
	<div class="cards" bind:this={column} onscroll={scrolled} {@attach holdStill}>
		{#if folded}
			<!-- The active animal alone, the rest of the party behind it: Tab unfolds them. -->
			<BundleCard
				animals={front}
				{leadId}
				deck
				press="Tab"
				aria-expanded="false"
				data-species={front[0]?.speciesId}
			/>
		{:else}
			{#each list as bundle, i (bundle.speciesId)}
				{@const mine = drag?.speciesId === bundle.speciesId ? drag : null}
				{@const up = mine !== null && mine.phase !== 'pressed'}
				<BundleCard
					animals={bundle.animals}
					{leadId}
					showLead={choosing}
					keyCap={choosing && i < KEYS ? String(i + 1) : null}
					press={mine?.phase === 'carried' ? 'drag' : cardKey(bundle)}
					open={shown?.speciesId === bundle.speciesId}
					class={up ? (mine?.dropped ? 'carried dropped' : 'carried') : 'still'}
					style="transform: translateY({shift(i)}px)"
					data-species={bundle.speciesId}
					onpointerdown={(e: PointerEvent) => pickUp(e, i, bundle.speciesId)}
					onpointermove={drift}
					onpointerup={drop}
					onpointercancel={letGo}
					onpointerenter={(e: PointerEvent) => pointAt(e, bundle.speciesId)}
					onpointerleave={pointAway}
				/>
			{/each}
		{/if}
	</div>
	{#if touch.on}
		{#if folds || stacks || choosing}
			<div class="keys">
				{#if folds}{@render fold()}{/if}
				{#if !folded && (stacks || choosing)}
					<span>{stacks ? t('hud.openTouch') : t('hud.pickLeadTouch')}</span>
				{/if}
				{#if choosing}<span class="quiet">{t('hud.dragTouch')}</span>{/if}
			</div>
		{/if}
	{:else}
		<div class="keys">
			{#if folds}{@render fold()}{/if}
			{#if choosing}
				<span><kbd>1</kbd>–<kbd>{Math.min(list.length, KEYS)}</kbd> {t('hud.pickLead')}</span>
			{/if}
			<button type="button" class="esc" data-press="Escape" {@attach unfocusable}>
				<kbd>{t('keys.esc')}</kbd>
				{t('hud.menu')}
			</button>
			{#if choosing}<span class="quiet">{t('hud.dragMouse')}</span>{/if}
		</div>
	{/if}
	{#if shown && fanAt}
		<!-- The open card's animals, beside the column, outside its scroll. -->
		<div
			class="fan"
			role="group"
			class:still={motion.reduced}
			style="top: {fanAt.top}px; left: {fanAt.left}px; max-height: {fanAt.height}px"
			onpointerenter={pointAtAnimals}
			onpointerleave={pointAway}
			transition:fade={{ duration: motion.reduced ? 0 : 120 }}
			data-keep-clear
		>
			<BundleAnimals
				animals={shown.animals}
				leadId={game.party.length > 1 ? leadId : null}
				press={(animal) => animalKey(animal.id)}
				class="fan-list"
			/>
		</div>
	{/if}
</div>

<!-- The player's tokens, the puzzles they have solved and the badges they have earned, the tools
     they own, and the world they are in. -->
<!-- With `?debug` the position and the cues have the corner; these go under them. -->
<!-- This land's map, once the kid owns it: the round map in the very corner, the rest under it. -->
{#if game.hasMap}<MiniMap />{/if}
<div
	class="belongings"
	class:below-debug={flags.debug}
	class:under-map={game.hasMap}
	data-keep-clear
>
	<!-- Two rows on a phone held sideways (`.counts`, `.kit`); on a taller screen one column. -->
	<div class="counts">
		<div class="purse">
			<Coin />{t('hud.tokens', { count: game.tokens, money: moneyWords() })}
		</div>
		<!-- Right under the tokens, one above the other: side by side, the corner would reach
		     the note at the top of the screen on a tablet (`PresenceNote`). -->
		<div class="solved"><Tick />{t('hud.solved', { count: game.solved })}</div>
	</div>
	<div class="kit">
		{#if tools.length > 0}
			<div class="tools">
				{#each tools as id (id)}
					<!-- On a phone held sideways, the picture alone; the name stays for a screen reader. -->
					{#if id === 'map'}
						<!-- The map's chip opens the whole map, as M and the round map do: on a phone
						     held sideways, where the round map has no room, the one way by touch. -->
						<button type="button" class="tool map-chip" data-press={MAP_KEY} {@attach unfocusable}>
							<ItemIcon {id} size={24} /><span class="tool-name">{itemName(id)}</span>
						</button>
					{:else}
						<div class="tool">
							<ItemIcon {id} size={24} /><span class="tool-name">{itemName(id)}</span>
						</div>
					{/if}
				{/each}
			</div>
		{/if}
		<!-- The number a kid reads out to a friend, a glance away. -->
		<div class="world">{t('worlds.world', { world: game.world })}</div>
	</div>
	<!-- The badges earned, the corner's one thing to press: a tap opens My badges. Under the
	     puzzles on a tall screen (`order`); on a phone held sideways, a row of its own. -->
	<button type="button" class="earned" data-press={BADGES_KEY} {@attach unfocusable}>
		<BadgesIcon size={24} />{t('hud.badges', { count: badges.count })}
	</button>
</div>

<!-- The bottom-right corner, or over the touch controls' buttons there: the light bulb (an
     idea for the game) and "?" (a tip), and under them where the player stands, x to the
     right and y up the screen, counted from the world's spawn. -->
<div class="corner" class:over-fly={flies}>
	<div class="asks" data-keep-clear>
		<button
			type="button"
			class="ask"
			data-press={IDEAS_KEY}
			aria-label={t('ideas.button')}
			{@attach unfocusable}
		>
			<IdeaIcon size={28} />
		</button>
		<button
			type="button"
			class="ask tip-ask"
			data-press={TIP_KEY}
			aria-label={t('tips.button')}
			{@attach unfocusable}>?</button
		>
	</div>
	<div class="coords" data-keep-clear>
		{t('hud.coordinates', { x: mathNumber(here.x), y: mathNumber(here.y) })}
	</div>
</div>

<!-- The bottom of the screen: the Challenge button, when another player stands within
     reach, over the message line: the latest message while it is fresh, then the doctor
     prompt or the controls hint (see `state/hud.svelte.ts`). One column, so however many
     lines the message line takes, the button stands clear of it. On a short screen the
     note about who came or went stands at its top, over the button (`PresenceNote`), so
     the button never moves under a finger as a note comes and goes. -->
<div class="bottom" data-keep-clear>
	<TipCard />
	<BadgeNote where="bottom" />
	<PresenceNote where="bottom" />
	<ChallengeButton />
	{#if hud.message || hud.hint}
		<div class="hint" transition:fade={{ duration: 400 }}>
			{#if hud.message}
				<div class="message" transition:fade={{ duration: 400 }}>{hud.message}</div>
			{/if}
			{#if hud.hint}
				<div class="prompt" class:waiting={hud.action !== null && !hud.offers}>{hud.hint}</div>
			{/if}
		</div>
	{/if}
</div>

<svelte:window onresize={placeAnimals} />

<style>
	.party {
		position: absolute;
		top: calc(16px + var(--safe-top));
		left: calc(16px + var(--safe-left));
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		max-height: calc(100vh - 32px - var(--safe-top) - var(--safe-bottom));
	}
	/* With the touch controls on, the column stops above the D-pad in the bottom-left corner. */
	:global(.touch) .party {
		max-height: calc(
			100vh - 16px - 20px - var(--tap) * 4 - 16px - var(--safe-top) - var(--safe-bottom)
		);
	}
	/*
	 * A short screen with the touch controls on (a phone held sideways): the
	 * room over the D-pad is the cards' (116 px at 740×360), and the hint
	 * under them gives way, the fold button with it. A tap on a card does what
	 * it always does, and a tap on the folded card unfolds the column.
	 */
	@media (max-height: 560px) {
		:global(.touch) .keys {
			display: none;
		}
		/*
		 * Without the touch controls the column would reach down beside the
		 * message line, which on a screen this narrow is under its keys: it
		 * stops above a message line of three lines instead (a message over a
		 * prompt that wraps, "Tryk på Enter for at snakke med / druiden" at
		 * 667 px), as it stops above the D-pad with them, and scrolls.
		 */
		.party {
			max-height: calc(100vh - 32px - 92px - var(--safe-top) - var(--safe-bottom));
		}
	}
	/*
	 * The cards, as wide as the widest of them needs, all the same; the column
	 * scrolls when it is taller than the screen allows. Its padding keeps the
	 * cards' shadows, the lead's ring and a stack's cards behind it inside the
	 * scroll box, which would cut them off.
	 */
	.cards {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 8px;
		min-height: 0;
		flex: 0 1 auto;
		overflow-y: auto;
		overscroll-behavior: contain;
		/* The one thing a finger may scroll in explore: the column, when it is long. */
		touch-action: pan-y;
		scrollbar-width: thin;
		padding: 4px 16px 14px 4px;
		margin: -4px -16px -14px -4px;
	}
	/* A card keeps its height: the column scrolls rather than squeeze them. */
	.cards :global(.bundle) {
		flex: none;
	}
	.cards :global(.bundle.still) {
		transition:
			transform 0.16s ease-out,
			scale 0.12s ease-out;
	}
	:global(.touch) .cards :global(.bundle) {
		min-height: var(--tap);
	}
	/*
	 * The card lifted or carried: above the others, a little bigger, with a
	 * deeper shadow, so a finger held still sees it can move the card now.
	 */
	.cards :global(.bundle.carried) {
		z-index: 2;
		cursor: grabbing;
		/* No more than the column's 4 px of padding to the left holds, at the widest card (320 px). */
		scale: 1.025;
		transition: scale 0.12s ease-out;
		box-shadow:
			0 10px 24px rgba(45, 42, 50, 0.28),
			var(--hud-shadow);
	}
	.cards :global(.bundle.dropped) {
		transition:
			transform 0.12s ease-out,
			scale 0.12s ease-out;
	}
	@media (hover: hover) and (pointer: fine) {
		.cards :global(button.bundle.still) {
			cursor: grab;
		}
		.esc:hover {
			text-decoration: underline;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cards :global(.bundle.still),
		.cards :global(.bundle.carried),
		.cards :global(.bundle.dropped) {
			transition: none;
		}
	}
	.esc,
	.fold {
		display: flex;
		align-items: center;
		gap: 4px;
		font-weight: 800;
	}
	/* The chevron points down to the cards it shows, and up once they show. */
	.chevron {
		flex: none;
		margin-left: 2px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: rotate 0.16s ease-out;
	}
	.fold.open .chevron {
		rotate: 180deg;
	}
	/* With the touch controls on, a button a finger can't miss: as tall as every other. */
	:global(.touch) .fold {
		min-height: var(--tap);
		font-size: 18px;
	}
	@media (hover: hover) and (pointer: fine) {
		.fold:hover {
			text-decoration: underline;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}
	.keys {
		display: flex;
		flex: none;
		flex-direction: column;
		/* Past the cards' scroll box, which reaches 14 px under them for their shadows: a card
		   the column cuts off at its bottom is never under the hint. */
		margin-top: 6px;
		gap: 4px;
		max-width: 320px;
		box-sizing: border-box;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		padding: 6px 12px 6px 8px;
		font-weight: 800;
		font-size: 16px;
	}
	.quiet {
		font-weight: 600;
		opacity: 0.75;
	}
	kbd {
		display: inline-block;
		min-width: 12px;
		font-family: inherit;
		font-size: 16px;
		line-height: 1.3;
		text-align: center;
		padding: 0 6px;
		border-radius: 7px;
		background: rgba(0, 0, 0, 0.1);
		box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.12);
	}
	/* An open card's animals: a card of their own beside the column, scrolling when long. */
	.fan {
		position: absolute;
		display: flex;
		flex-direction: column;
		width: max-content;
		min-width: 300px;
		/* As wide as a name of twelve of the widest letters needs beside its bar and tag, when there is room. */
		max-width: calc(100vw - 340px - var(--safe-left) - var(--safe-right));
		box-sizing: border-box;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		padding: 6px;
		z-index: 3;
	}
	.fan :global(.fan-list) {
		min-height: 0;
	}
	.bottom {
		position: absolute;
		bottom: calc(16px + var(--safe-bottom));
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		width: max-content;
		/*
		 * Clear of the coordinates in the bottom-right corner (`.coords`, up to
		 * 160 px wide while x and y have four digits), on both sides, as it is centred.
		 */
		max-width: calc(100vw - 2 * (16px + 160px + 12px + max(var(--safe-left), var(--safe-right))));
		/* Only what is in it takes a tap: the space between is the world's. */
		pointer-events: none;
	}
	.bottom > :global(*) {
		pointer-events: auto;
	}
	.hint {
		max-width: 100%;
		box-sizing: border-box;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		padding: 8px 16px;
		font-weight: 600;
		text-align: center;
	}
	.prompt {
		font-weight: 800;
	}
	/* With the touch controls on, the line stays between the D-pad and the buttons. */
	:global(.touch) .bottom {
		max-width: calc(
			100vw - 2 * (20px + var(--tap) * 4 + 20px + max(var(--safe-left), var(--safe-right)))
		);
	}
	/* Enter would not count yet: the line keeps its place and says nothing. */
	.prompt.waiting {
		visibility: hidden;
	}
	.message + .prompt {
		margin-top: 2px;
	}
	/* The top right: the tokens, the puzzles solved, the badges, and the tools and the world under them. */
	.belongings {
		position: absolute;
		top: calc(16px + var(--safe-top));
		right: calc(16px + var(--safe-right));
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
		pointer-events: none;
	}
	.belongings.below-debug {
		top: calc(100px + var(--safe-top));
	}
	/*
	 * The round map (`MiniMap`, 140 px with its rim) has the very corner; the column stands
	 * under it, 10 px down, on the same right edge. There the tools are pictures, side by
	 * side, one row, as on a phone (The Arctic's eight 300 px wide): a column of them, or
	 * two rows, would reach the light bulb over Fly at 1280×720. A phone held sideways has
	 * no round map (no room): the corner stays as it was.
	 */
	@media (min-height: 561px) {
		.belongings.under-map {
			top: calc(16px + 140px + 10px + var(--safe-top));
		}
		.belongings.under-map.below-debug {
			top: calc(100px + 140px + 10px + var(--safe-top));
		}
		.under-map .tools {
			flex-direction: row;
			gap: 4px;
		}
		.under-map .tool {
			padding: 3px 5px;
		}
		/* The name is still there for a screen reader, only not drawn (as on a phone). */
		.under-map .tool-name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	/* The map's chip opens the whole map: like the badges' pill, a finger's 48 px presses it. */
	.map-chip {
		position: relative;
		/* Over the badges' pill's reach, which runs up over the tools' row on a phone. */
		z-index: 1;
		pointer-events: auto;
		cursor: pointer;
	}
	.map-chip::before {
		content: '';
		position: absolute;
		inset: -6px -3px;
	}
	@media (hover: hover) and (pointer: fine) {
		.map-chip:hover {
			background: white;
		}
	}
	/* On a tall screen the two rows are not there: their pills stand in the one column. */
	.counts,
	.kit {
		display: contents;
	}
	.tools {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
	}
	/* Last in the markup, so a phone's rows keep it out of theirs; on a tall screen, under the puzzles. */
	.earned {
		order: 1;
	}
	.tools,
	.world {
		order: 2;
	}
	.solved,
	.purse,
	.earned,
	.tool {
		display: flex;
		align-items: center;
		gap: 6px;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		font-weight: 800;
		white-space: nowrap;
	}
	.solved,
	.purse,
	.earned {
		padding: 6px 14px 6px 8px;
		font-size: 18px;
	}
	/*
	 * The one pill to press: the corner itself lets taps through to the world.
	 * It is drawn as slim as its neighbours, and a finger's 48 px (`--tap`)
	 * presses it: what is under the pill's edges is the pill's.
	 */
	.earned {
		position: relative;
		pointer-events: auto;
	}
	.earned::before {
		content: '';
		position: absolute;
		inset: -6px -3px;
	}
	@media (hover: hover) and (pointer: fine) {
		.earned:hover {
			background: white;
		}
	}
	.tool {
		padding: 3px 12px 3px 6px;
		font-size: 16px;
	}
	.world {
		padding: 3px 12px;
		border-radius: var(--radius);
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
		font-weight: 800;
		font-size: 16px;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	/*
	 * A short screen, a phone held sideways (under 560 px tall, the battle's
	 * line, `SHORT_SCREEN`): the corner packs into two rows, 66 px tall, and
	 * the badges under them, so it ends above Fly, which stands over Talk
	 * under the right thumb (at 740×360 Fly's top is 117 px down). The tokens
	 * and the puzzles side by side, in the tools' and the world's size; under
	 * them the tools as pictures, side by side, a row of their own (six of
	 * Nordland's, the map one of them, and eight of The Arctic's); under
	 * those the world and the badges, slimmer. Each row as wide as it needs:
	 * with the widest party name (its cards 320 px) and four-digit counts it
	 * still keeps clear of the party at 667 px. The note
	 * that would stand at the top of the screen between the corners stands
	 * over the message line instead (`PresenceNote`).
	 */
	@media (max-height: 560px) {
		.belongings {
			display: grid;
			grid-template-columns: auto auto;
			justify-content: end;
			justify-items: end;
			align-items: center;
		}
		.counts {
			display: flex;
			align-items: center;
			gap: 6px;
			grid-column: 1 / -1;
			order: 0;
		}
		.tools {
			flex-direction: row;
			gap: 4px;
			grid-column: 1 / -1;
			order: 1;
		}
		.world {
			order: 2;
			padding: 2px 10px;
		}
		.solved,
		.purse {
			padding: 4px 12px 4px 7px;
			font-size: 16px;
		}
		/*
		 * A row of its own under the other two, slimmer than they are and closer, so it ends
		 * 112 px down, clear of Fly (117 px down at 740×360).
		 */
		.earned {
			order: 3;
			padding: 2px 10px 2px 5px;
			font-size: 16px;
		}
		.earned :global(.icon) {
			width: 20px;
			height: 20px;
		}
		/* A finger's 48 px, mostly upwards, over the tools' row: below it is Fly. */
		.earned::before {
			inset: -18px -3px -4px;
		}
		.tool {
			padding: 3px 5px;
		}
		/* The name is still there for a screen reader, only not drawn. */
		.tool-name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	/*
	 * The bottom-right corner: where the player stands, a pill like the
	 * world's, and over it the light bulb and "?", side by side. The arrows
	 * keep clear of them (`data-keep-clear`), and so does the message line
	 * (`.bottom`). Only the buttons take a tap: the space between is the world's.
	 */
	.corner {
		position: absolute;
		right: calc(16px + var(--safe-right));
		bottom: calc(16px + var(--safe-bottom));
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
		pointer-events: none;
	}
	.asks {
		display: flex;
		gap: 8px;
	}
	.ask {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
		pointer-events: auto;
	}
	.ask:active {
		transform: scale(0.94);
	}
	.tip-ask {
		font-weight: 800;
		font-size: 24px;
		line-height: 1;
		color: var(--accent-edge);
	}
	/* A finger's size on a touch screen. */
	:global(.touch) .ask {
		width: 44px;
		height: 44px;
	}
	.coords {
		padding: 3px 12px;
		border-radius: var(--radius);
		background: var(--panel-bg);
		box-shadow: var(--hud-shadow);
		font-weight: 800;
		font-size: 16px;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
	}
	/*
	 * With the touch controls on, that corner is the right thumb's: Talk and
	 * Menu (`TouchControls`: Talk stands 56 px up and is two taps tall). The
	 * coordinates stand just over Talk, where the thumb doesn't cover them...
	 */
	:global(.touch) .corner {
		bottom: calc(56px + var(--tap) * 2 + 12px + var(--safe-bottom));
	}
	/* ...and with the glider just over Fly, which stands 14 px over Talk, 1.6 taps tall. */
	:global(.touch) .corner.over-fly {
		bottom: calc(56px + var(--tap) * 3.6 + 14px + 12px + var(--safe-bottom));
	}
	/*
	 * A short screen, a phone held sideways, has no room over Fly under the
	 * top right corner: there the coordinates stand beside Fly, on its left,
	 * level with its middle (Fly is centred over Talk, its left edge 24 px +
	 * 1.8 taps in). The light bulb and "?" stand under them, right edges lined
	 * up, above Menu and left of Talk: beside them they would reach into the
	 * message line's column, and over them into the top right corner.
	 */
	@media (max-height: 560px) {
		:global(.touch) .corner.over-fly {
			right: calc(24px + var(--tap) * 1.8 + 12px + var(--safe-right));
			bottom: calc(56px + var(--tap) * 2.8 + 14px + var(--safe-bottom));
			translate: 0 50%;
		}
		:global(.touch) .corner.over-fly .asks {
			position: absolute;
			top: calc(100% + 8px);
			right: 0;
		}
	}
</style>
