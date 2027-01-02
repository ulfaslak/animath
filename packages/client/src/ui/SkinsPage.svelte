<script lang="ts">
	import {
		festivalUp,
		getSkin,
		powersOfSkin,
		setOfSkin,
		SKIN_SLOTS,
		wornSet
	} from '@mathgame/engine';
	import { MediaQuery } from 'svelte/reactivity';
	import { localDay } from '../badges/day';
	import { t } from '../copy';
	import { flags } from '../flags';
	import { optionKey, unfocusable } from '../input/press';
	import { game } from '../state/game.svelte';
	import { pause } from '../state/pause.svelte';
	import {
		setPictureKey,
		skinPictures,
		startedSets,
		wardrobeTiles
	} from '../state/wardrobe.svelte';
	import GiftIcon from './GiftIcon.svelte';
	import Tick from './Tick.svelte';

	/**
	 * The Skins page, in the pause menu's place, under its title line
	 * ([[UI_SPEC]] § Pause menu, "Skins"): on the left the skins the kid has
	 * won, slot by slot in `SKIN_SLOTS`' order under each slot's heading
	 * (`wardrobeOrder`), each its picture on a disc rimmed in its rarity's
	 * colour, a tick on the ones worn, and before them the sets the kid has a
	 * piece of (`startedSets`), each the trainer in the pieces won with how
	 * many of them there are; on the right the lit one's card: its
	 * picture big, its name, its rarity, what it does (`powersOfSkin`, the few
	 * that do anything), and a button that puts it on, or
	 * takes it off while it is worn. A set's card shows its pieces, a "?" for
	 * each still to win, and once all are won one button for the whole set.
	 * With none won yet, the page says how to
	 * win one. It reads `pause.option` (the lit skin, by its place in
	 * `wardrobeTiles`), `game.skins` and `game.outfit`; a skin is its
	 * `option:<i>` key, the card's button the lit one's, and the grid tells
	 * `pause.skinColumns` how many skins it lays to a row. Enter puts on and
	 * takes off through the pause controller's `wear` intent.
	 */

	/** A phone held sideways: smaller pictures, as "My badges"' smaller medals ([[UI_SPEC]] § Frame). */
	const short = new MediaQuery('max-height: 500px');

	const order = $derived(wardrobeTiles(game.skins));
	const setTiles = $derived(order.filter((o) => o.kind === 'set').length);
	const litAt = $derived(Math.min(pause.option, order.length - 1));
	const lit = $derived(order[litAt] ?? null);
	const setOn = $derived(wornSet(game.outfit));
	const worn = $derived(
		lit !== null && (lit.kind === 'set' ? setOn === lit.set : game.outfit[lit.slot] === lit.id)
	);
	/** The set the lit skin is a piece of, as far as it is won. */
	const partOf = $derived.by(() => {
		const set = lit?.kind === 'skin' ? setOfSkin(lit.id) : undefined;
		return set ? startedSets(game.skins).find((s) => s.set === set) : undefined;
	});
	/** The druid's festival up today, whose skin doors are where a skin is won. */
	const festival = $derived(festivalUp(flags.day ?? localDay())?.id ?? null);

	function rarityOf(id: string): string {
		return getSkin(id)?.rarity ?? 'common';
	}

	/** The grid: how many skins it lays to a row, told to `pause.skinColumns` as "My badges"' grid does. */
	function skinGrid(grid: HTMLElement) {
		const measure = () => {
			const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
			if (columns > 0 && columns !== pause.skinColumns) pause.skinColumns = columns;
		};
		const watch = new ResizeObserver(measure);
		watch.observe(grid);
		measure();
		return () => watch.disconnect();
	}
</script>

{#if lit === null}
	<!-- No skin won yet: what skins are, and, while a festival is up, where to win one. -->
	<div class="empty">
		<GiftIcon size={short.current ? 48 : 72} />
		<div class="name">{t('skins.empty')}</div>
		<div class="line">{t('skins.emptyHow')}</div>
		{#if festival === 'christmas'}<div class="goal">{t('skins.emptyCalendar')}</div>
		{:else if festival}<div class="goal">{t(`skins.emptyHoliday.${festival}`)}</div>{/if}
	</div>
{:else}
	<div class="skins">
		<div class="grid" {@attach skinGrid}>
			{#if setTiles > 0}
				<div class="slot">{t('skins.sets.heading')}</div>
				{#each order as tile, i (i)}
					{#if tile.kind === 'set'}
						{@const picture = skinPictures.pictures[setPictureKey(tile)]}
						{@const whole = tile.have.length === tile.set.pieces.length}
						<button
							type="button"
							class="skin"
							class:lit={i === litAt}
							data-press={optionKey(i)}
							{@attach unfocusable}
							{@attach (el) => {
								if (i === litAt) el.scrollIntoView({ block: 'nearest' });
							}}
						>
							<span class="disc set" class:whole>
								{#if picture}<img src={picture} alt="" draggable="false" />{/if}
							</span>
							{#if setOn === tile.set}
								<span class="worn"><Tick size={short.current ? 18 : 22} /></span>
							{:else}
								<span class="count" class:whole>{tile.have.length}/{tile.set.pieces.length}</span>
							{/if}
						</button>
					{/if}
				{/each}
			{/if}
			{#each SKIN_SLOTS as slot (slot)}
				{#if order.some((s) => s.kind === 'skin' && s.slot === slot)}
					<div class="slot">{t(`skins.slots.${slot}`)}</div>
					{#each order as skin, i (i)}
						{#if skin.kind === 'skin' && skin.slot === slot}
							{@const picture = skinPictures.pictures[skin.id]}
							<button
								type="button"
								class="skin {rarityOf(skin.id)}"
								class:lit={i === litAt}
								data-press={optionKey(i)}
								{@attach unfocusable}
								{@attach (el) => {
									if (i === litAt) el.scrollIntoView({ block: 'nearest' });
								}}
							>
								<span class="disc">
									{#if picture}<img src={picture} alt="" draggable="false" />{/if}
								</span>
								{#if game.outfit[slot] === skin.id}
									<span class="worn"><Tick size={short.current ? 18 : 22} /></span>
								{/if}
							</button>
						{/if}
					{/each}
				{/if}
			{/each}
		</div>
		<div class="card">
			{#if lit.kind === 'set'}
				{@const picture = skinPictures.pictures[setPictureKey(lit)]}
				{@const left = lit.set.pieces.length - lit.have.length}
				<span class="disc big set" class:whole={left === 0}>
					{#if picture}<img src={picture} alt="" draggable="false" />{/if}
				</span>
				<div class="name">{t(`skins.sets.names.${lit.set.id}`)}</div>
				<div class="pieces">
					{#each lit.set.pieces as piece (piece)}
						{@const has = lit.have.includes(piece)}
						<span class="disc piece {has ? rarityOf(piece) : 'missing'}">
							{#if !has}?{:else if skinPictures.pictures[piece]}<img
									src={skinPictures.pictures[piece]}
									alt=""
									draggable="false"
								/>{/if}
						</span>
					{/each}
				</div>
				{#each lit.have.flatMap(powersOfSkin) as power (power.id)}
					<div class="goal">{t(`skins.powers.${power.id}`)}</div>
				{/each}
				{#if left > 0}
					<div class="line">
						{t('skins.sets.pieces', { count: lit.have.length, total: lit.set.pieces.length })}
					</div>
					<div class="goal">{t('skins.sets.missing', { count: left })}</div>{/if}
			{:else}
				{@const picture = skinPictures.pictures[lit.id]}
				<div class="head">
					<span class="disc big {rarityOf(lit.id)}">
						{#if picture}<img src={picture} alt="" draggable="false" />{/if}
					</span>
					<div class="title">
						<div class="name">{t(`skins.names.${lit.id}`)}</div>
						<div class="rarity {rarityOf(lit.id)}">{t(`skins.rarity.${rarityOf(lit.id)}`)}</div>
					</div>
				</div>
				{#each powersOfSkin(lit.id) as power (power.id)}
					<div class="goal">{t(`skins.powers.${power.id}`)}</div>
				{/each}
				{#if partOf}
					<div class="line">
						{t(`skins.sets.names.${partOf.set.id}`)}: {t('skins.sets.pieces', {
							count: partOf.have.length,
							total: partOf.set.pieces.length
						})}
					</div>
				{/if}
			{/if}
			<!-- On a phone the tick on the skin and the button say it, and the button must fit. -->
			{#if worn && !(short.current && lit.kind === 'skin')}
				<div class="status">
					<Tick size={24} />{lit.kind === 'set' ? t('skins.sets.wearing') : t('skins.wearing')}
				</div>
			{/if}
			{#if lit.kind === 'skin' || lit.have.length === lit.set.pieces.length}
				<button
					type="button"
					class="wear"
					class:off={worn}
					data-press={optionKey(litAt)}
					{@attach unfocusable}
				>
					{#if lit.kind === 'set'}
						{worn ? t('skins.sets.takeOff') : t('skins.sets.putOn')}
					{:else}
						{worn ? t('skins.takeOff') : t('skins.putOn')}
					{/if}
				</button>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* The rarities' colours: a rim round a skin's disc, and its rarity's chip. */
	.common {
		--rarity: #56c271;
	}
	.rare {
		--rarity: #3d7be8;
	}
	.epic {
		--rarity: #9b6bd6;
	}
	.legendary {
		--rarity: #f5b83d;
	}
	/* The skins on the left, the lit one's card on the right; the menu's whole height. */
	.skins {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 16px;
	}
	.grid {
		min-height: 0;
		overflow-y: auto;
		/* A finger scrolls it; nothing else on the page moves. */
		touch-action: pan-y;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
		grid-auto-rows: max-content;
		align-content: start;
		gap: 6px;
		padding: 8px;
		border-radius: 12px;
		background: rgba(0, 0, 0, 0.04);
	}
	/* A slot's heading, across the grid: its skins start a row of their own under it. */
	.slot {
		grid-column: 1 / -1;
		padding: 8px 4px 0;
		font-weight: 800;
		font-size: 18px;
		opacity: 0.75;
	}
	.slot:first-child {
		padding-top: 0;
	}
	.skin {
		position: relative;
		display: grid;
		place-items: center;
		min-height: var(--tap);
		padding: 6px 0;
		border-radius: 14px;
		outline: 3px solid transparent;
		outline-offset: -3px;
		scroll-margin-top: 34px;
		scroll-margin-bottom: 8px;
	}
	.skin.lit {
		background: white;
		outline-color: var(--accent);
		box-shadow: 0 3px 0 var(--edge);
	}
	@media (hover: hover) and (pointer: fine) {
		.skin:not(.lit):hover {
			background: rgba(255, 159, 67, 0.12);
		}
	}
	/* A skin's picture on a disc, rimmed in its rarity's colour. */
	.disc {
		flex: none;
		display: grid;
		place-items: center;
		width: 68px;
		height: 68px;
		border-radius: 50%;
		background: #eef3f8;
		box-shadow: inset 0 0 0 4px var(--rarity);
		overflow: hidden;
	}
	.disc img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.disc.big {
		width: 128px;
		height: 128px;
		box-shadow: inset 0 0 0 6px var(--rarity);
	}
	/* A set: rimmed in grey until every piece is won, then in the accent. */
	.set {
		--rarity: #b9c2cc;
	}
	.set.whole {
		--rarity: var(--accent);
	}
	/* How many of a set's pieces are won, on the disc's corner. */
	.count {
		position: absolute;
		top: 2px;
		right: 4px;
		padding: 0 6px;
		border-radius: 999px;
		background: #66707c;
		color: white;
		font-weight: 800;
		font-size: 16px;
		line-height: 1.25;
	}
	.count.whole {
		background: var(--accent);
		color: #3a2a1c;
	}
	/* A set's pieces on its card, one still to win a question mark. */
	.pieces {
		display: flex;
		justify-content: center;
		gap: 6px;
	}
	.disc.piece {
		width: 52px;
		height: 52px;
		box-shadow: inset 0 0 0 3px var(--rarity);
	}
	.piece.missing {
		--rarity: #c9d0d8;
		color: #66707c;
		font-weight: 800;
		font-size: 24px;
	}
	/* Worn: a tick on the disc's corner, as a caught card's in the book. */
	.worn {
		position: absolute;
		top: 2px;
		right: 6px;
	}
	/* The lit skin: a white card lifted on the toy button's edge, as "My badges"' card is. */
	.card {
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 16px 16px 18px;
		box-sizing: border-box;
		border-radius: 14px;
		background: white;
		box-shadow: 0 3px 0 var(--edge);
		text-align: center;
		align-self: start;
		max-height: 100%;
	}
	/* A skin's picture over its name and rarity; beside them on a phone (below). */
	.head,
	.title {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.name {
		font-weight: 800;
		font-size: 24px;
		line-height: 1.15;
		overflow-wrap: anywhere;
		hyphens: auto;
	}
	.rarity {
		padding: 2px 12px;
		border-radius: 999px;
		background: var(--rarity);
		color: white;
		font-weight: 800;
		font-size: 16px;
	}
	/* Gold is too light for white letters: dark ones on it. */
	.rarity.legendary {
		color: #5a3d00;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 800;
		font-size: 18px;
	}
	.wear {
		margin-top: 4px;
		min-height: var(--tap);
		padding: 0 22px;
		border-radius: 999px;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 18px;
		box-shadow: 0 3px 0 var(--edge);
	}
	.wear.off {
		background: #e4e7ec;
		color: inherit;
	}
	/* No skin yet: the gift, and how to win one, in the page's middle. */
	.empty {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 16px;
		text-align: center;
	}
	.line {
		font-weight: 600;
		font-size: 18px;
		opacity: 0.8;
	}
	.goal {
		font-weight: 800;
		font-size: 18px;
	}
	/* A phone held sideways: smaller pictures, a narrower card, as "My badges"'. */
	@media (max-height: 500px) {
		.skins {
			grid-template-columns: minmax(0, 1fr) 250px;
			gap: 10px;
		}
		.grid {
			grid-template-columns: repeat(auto-fill, minmax(62px, 1fr));
			gap: 4px;
			padding: 6px;
		}
		.slot {
			font-size: 16px;
			padding-top: 4px;
		}
		.skin {
			padding: 4px 0;
			scroll-margin-top: 28px;
		}
		.disc {
			width: 52px;
			height: 52px;
		}
		.disc.big {
			width: 72px;
			height: 72px;
		}
		/* A set's pieces say it all where there is no room for its picture too. */
		.disc.big.set {
			display: none;
		}
		.count {
			top: 0;
			right: 0;
			padding: 0 4px;
		}
		.disc.piece {
			width: 38px;
			height: 38px;
			font-size: 18px;
		}
		.line,
		.goal {
			font-size: 16px;
		}
		.card {
			gap: 4px;
			padding: 8px 12px 10px;
		}
		.head {
			flex-direction: row;
			gap: 10px;
		}
		.head .disc.big {
			width: 56px;
			height: 56px;
		}
		.title {
			gap: 2px;
		}
		.name {
			font-size: 20px;
		}
	}
</style>
