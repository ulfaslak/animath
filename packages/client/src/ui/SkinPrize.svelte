<script lang="ts">
	import { getSkin, powersOfSkin, setCompletedBy, wornSet } from '@mathgame/engine';
	import { t } from '../copy';
	import { game } from '../state/game.svelte';
	import { skinPictures } from '../state/wardrobe.svelte';
	import GiftIcon from './GiftIcon.svelte';

	/**
	 * A skin just won ([[UI_SPEC]] § Doctor, "The Christmas calendar", and §
	 * Explore mode, "A skin won"): its picture on a disc in its rarity's colour,
	 * its name and rarity, what it does (`powersOfSkin`, the few that do anything), and that the kid wears it now, or that it was
	 * a set's last piece and they wear the whole set. What every card that
	 * gives a skin shows; the card round it, its Thank you! and the fanfare are
	 * the card's own. Its picture is drawn by `main.ts` while a card asks.
	 *
	 * A crowded card makes its words smaller with `--prize-name` and
	 * `--prize-detail`.
	 */
	let { skin }: { skin: string } = $props();
	const rarity = $derived(getSkin(skin)?.rarity ?? 'common');
	/**
	 * The set this skin made whole, and whether the kid wears all of it: not
	 * when a skin won since, whose card waits behind this one, took a place.
	 */
	const whole = $derived(setCompletedBy(skin, game.skins));
	const wearing = $derived(wornSet(game.outfit) === whole);
	const picture = $derived(skinPictures.pictures[skin]);
</script>

<div class="ware told prize {rarity}">
	<span class="picture">
		{#if picture}<img src={picture} alt="" draggable="false" />{/if}
	</span>
	<div class="where">
		<div class="won"><GiftIcon size={22} />{t('skins.won')}</div>
		<div class="ware-name">{t(`skins.names.${skin}`)}</div>
		<div><span class="rarity">{t(`skins.rarity.${rarity}`)}</span></div>
		<div class="detail">
			{whole
				? t(wearing ? 'skins.sets.doneWorn' : 'skins.sets.done', {
						name: t(`skins.sets.names.${whole.id}`)
					})
				: t('skins.wornNow')}
		</div>
		{#each powersOfSkin(skin) as power (power.id)}
			<div class="detail">{t(`skins.powers.${power.id}`)}</div>
		{/each}
	</div>
</div>

<style>
	.prize {
		display: flex;
		align-items: flex-start;
		gap: 16px;
		text-align: left;
	}
	/* The rarities' colours, as on the Skins page. */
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
	.picture {
		flex: none;
		width: 72px;
		height: 72px;
		border-radius: 50%;
		background: #eef3f8;
		box-shadow: inset 0 0 0 4px var(--rarity);
		display: grid;
		place-items: center;
		overflow: hidden;
	}
	.picture img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.where {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.won {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 800;
		font-size: 16px;
		color: #b52b2b;
	}
	.ware-name {
		font-weight: 800;
		font-size: var(--prize-name, 28px);
		line-height: 1.1;
	}
	.rarity {
		display: inline-block;
		padding: 1px 10px;
		border-radius: 999px;
		background: var(--rarity);
		color: white;
		font-weight: 800;
		font-size: 16px;
	}
	.legendary .rarity {
		color: #5a3d00;
	}
	.detail {
		font-weight: 800;
		font-size: var(--prize-detail, 18px);
		max-width: 44em;
	}
	/* A short screen, a phone held sideways (`SHORT_SCREEN`): as every card's words there. */
	@media (max-height: 560px) {
		.detail {
			font-size: 16px;
		}
	}
</style>
