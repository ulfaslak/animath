<script lang="ts">
	import {
		buyRefusal,
		doorAnimal,
		getAnimal,
		getLand,
		getSkin,
		questWay,
		type PuzzleTopic,
		homeTokens,
		keepsATeam,
		mustStay,
		needsHealing,
		priceIn,
		tokensForTier,
		unlockProgress,
		type ItemId,
		type LandId
	} from '@mathgame/engine';
	import { tick } from 'svelte';
	import { t } from '../copy';
	import { doorDay, festivalWords } from '../doctor/festival';
	import { badgeGoalOf } from '../badges/words';
	import { questHow } from '../quest';
	import { doctorWords, NAMES_LISTED, namesOf } from '../doctor/lines';
	import { fit } from '../fit';
	import { optionKey, rowKey, tabKey, unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { itemName, itemUse, itemWords } from '../items';
	import { hasPicture } from '../kinds';
	import { moneyWords } from '../money';
	import { animalWords, nameOf, speciesName } from '../names';
	import { book } from '../state/book.svelte';
	import { game } from '../state/game.svelte';
	import { skinPictures } from '../state/wardrobe.svelte';
	import {
		calendarButton,
		doctor,
		doctorTabs,
		hurtIndexes,
		kindGoing,
		kindPicked,
		tabRows,
		type DoctorRow,
		type DoctorTab
	} from '../state/doctor.svelte';
	import FestiveButton from './FestiveButton.svelte';
	import HolidayScene from './HolidayScene.svelte';
	import HolidayThing from './HolidayThing.svelte';
	import Coin from './Coin.svelte';
	import GiftIcon from './GiftIcon.svelte';
	import HpBar from './HpBar.svelte';
	import ItemIcon from './ItemIcon.svelte';
	import PuzzlePanel from './PuzzlePanel.svelte';
	import SkinPrize from './SkinPrize.svelte';
	import Tick from './Tick.svelte';
	import { aboutWords, factWords, landOf, leadLines, whereLines } from '../where';

	/**
	 * The doctor's card, over the world at the bottom of the screen (UI_SPEC §
	 * Doctor): the doctor's line and the player's money across the top; on the
	 * left the tabs (heal, set free, shop, ask, and fly when there is another land)
	 * over the tab's list, which scrolls,
	 * with Set free's button and Bye under it; on the right what the
	 * highlighted row does, the confirm before a hand-over, or the puzzle in
	 * the same `PuzzlePanel` as battle. Everything comes from `doctor` (the
	 * presentation view) and every word from the copy files (`doctor.*`,
	 * `items.*`); keys are handled by `DoctorController`, so nothing here
	 * dispatches. A click or a tap is a key press (`data-press`,
	 * `input/taps.ts`): a row is its `row:<i>` key, a tab its `tab:<id>`, a
	 * choice of the confirm its `option:<i>`, and Back is Escape. With the
	 * touch controls on, the doctor's line sits over the puzzle, so the list
	 * has the card's height for rows a finger tall.
	 */
	const rows = $derived(
		tabRows(
			doctor.tab,
			doctor.party,
			doctor.shop,
			doctor.lands,
			doctor.questOffer !== null || doctor.quest !== null,
			doctor.festival
		)
	);
	/** The quest on the card, offered or under way: its skin, its kind of puzzle and how many. */
	const quest = $derived(doctor.questOffer ?? doctor.quest);
	/**
	 * The rows that scroll: the animals (and on set free each bundle's row)
	 * or the items. Set free's button and Bye stay put under them.
	 */
	const listed = $derived(
		rows.flatMap((row, k) =>
			row.kind === 'quest' ||
			row.kind === 'animal' ||
			row.kind === 'bundle' ||
			row.kind === 'item' ||
			row.kind === 'land' ||
			row.kind === 'reveal' ||
			row.kind === 'door'
				? [{ row, k }]
				: []
		)
	);
	const footer = $derived(
		rows.flatMap((row, k) =>
			row.kind === 'send' || row.kind === 'bye' || row.kind === 'back' ? [{ row, k }] : []
		)
	);
	/** While a festival is up: its button, docked in place of the druid's name on a phone. */
	const festive = $derived(calendarButton(doctor));
	const highlighted = $derived(rows[doctor.cursor]);
	const hurt = $derived(hurtIndexes(doctor.party));
	const marked = $derived(new Set(doctor.marked));
	const markedAnimals = $derived(doctor.party.filter((a) => marked.has(a.id)));
	/** What the animals picked bring together: the running total, before the sum is asked. */
	const reward = $derived(homeTokens(markedAnimals));
	/**
	 * Animals not picked who have to stay: picking one more would leave no
	 * friend who can walk on with the kid (the engine's `keepsATeam`).
	 */
	const staying = $derived(new Set(mustStay(doctor.party, doctor.marked)));
	/** Nobody at all can walk on with the kid (only tired or sea animals standing): nobody may go yet. */
	const noWalker = $derived(!keepsATeam(doctor.party));
	const leaving = $derived(new Set(doctor.leaving ?? []));
	/** While a heal is open: the species it helps, whose rows light up together. */
	const patientSpecies = $derived(
		doctor.patient === null ? null : (doctor.party[doctor.patient]?.speciesId ?? null)
	);
	/** Other species that need the doctor, besides the patient's: what up and down swap to. */
	const otherHurtSpecies = $derived(
		new Set(hurt.map((i) => doctor.party[i]!.speciesId).filter((s) => s !== patientSpecies)).size
	);
	/** The confirm or the surprise trip is up: the list and the tabs wait under it. */
	const asking = $derived(
		doctor.screen === 'confirm' || doctor.screen === 'offer' || doctor.screen === 'quest'
	);
	/** A right answer's reward is playing (the heal, the goodbye, the coins): the puzzle on screen is done. */
	const rewarding = $derived(
		doctor.healed !== null ||
			doctor.leaving !== null ||
			doctor.tokenPop !== null ||
			doctor.bought !== null
	);
	/**
	 * A puzzle for the kid to type, the number pad beside it. On a short screen
	 * (a phone held sideways) it has the whole card, as battle's puzzle has the
	 * whole panel: the list steps aside, since beside it the sum wrapped and the
	 * pad ran off the screen (#160). It comes back when a right answer's reward
	 * plays, which happens on its rows (the heal's "+N", the goodbye, the tool's
	 * tick), and then the puzzle keeps only the sum, the answer and "Correct!"
	 * (`done`), on every screen. The styles decide the screen; this only says when.
	 *
	 * A puzzle with a picture (the Arctic's kinds, #191, a number line, the balance) has the whole card on
	 * every screen, with a keyboard too, as it has battle's whole panel: beside
	 * the list, the picture, the question and the pad did not fit a tablet's
	 * card, and the question ran off it (`pictured`).
	 */
	const pictured = $derived(doctor.puzzle !== null && hasPicture(doctor.puzzle.kind));
	/**
	 * The animal the druid told about, or the one behind a calendar door, is
	 * up: like a picture puzzle, it has the whole card on every screen.
	 */
	const telling = $derived(doctor.told !== null || doctor.unveiled !== null);
	const solo = $derived(
		(touch.on || pictured) &&
			doctor.puzzle !== null &&
			(doctor.screen === 'puzzle' || doctor.screen === 'busy') &&
			!rewarding
	);

	/**
	 * The doctor's line stands in its column between the badge and the
	 * tokens. A word too wide for the column (a nickname of twelve W's) ran
	 * under the tokens (#161), and breaking it made the line so tall that the
	 * puzzle under it lost its last line; a long line made it three or four
	 * lines tall on a tablet, and the sum under it ran off the card (#166).
	 * Such a line is `crowded`: it flows round the badge and the tokens, its
	 * first line between them and the rest across the whole card. One still
	 * over three lines then (three names of twelve W's going home) is `small`,
	 * a size smaller. Laid out in the column first, then measured, each time
	 * the words or the card's width change, never its height, so the switch
	 * can't feed itself.
	 */
	const words = $derived(doctor.line ? doctorWords(doctor.line) : '');
	let talk: HTMLElement | undefined = $state();
	let talkWidth = $state(0);
	let crowded = $state(false);
	let small = $state(false);
	let measuring = 0;
	$effect(() => {
		const card = talk;
		if (!card) return;
		const watch = new ResizeObserver(() => (talkWidth = card.clientWidth));
		watch.observe(card);
		return () => watch.disconnect();
	});

	/**
	 * The tab strip's width, for how close its tabs sit (the styles' `.tabs`
	 * note): measured here, since Safari 15, which the game is for, has no
	 * container queries.
	 */
	let strip: HTMLElement | undefined = $state();
	let stripWidth = $state(0);
	/**
	 * A list too narrow for the tip's name ("Which animal is missing?") and
	 * "One puzzle" side by side (a phone held sideways, a screen held upright):
	 * the row drops "One puzzle", which the right-hand side says too, so its
	 * name shows whole. The strip is as wide as the list.
	 */
	const tight = $derived(stripWidth > 0 && stripWidth <= 340);
	$effect(() => {
		const el = strip;
		if (!el) return;
		const watch = new ResizeObserver(() => (stripWidth = el.clientWidth));
		watch.observe(el);
		return () => watch.disconnect();
	});
	$effect(() => {
		void words;
		void talkWidth;
		const run = ++measuring;
		crowded = false;
		small = false;
		const line = () => (run === measuring ? talk?.querySelector('.doctor-line') : null);
		void tick()
			.then(() => {
				const laid = line();
				if (!laid) return;
				crowded = laid.scrollWidth > laid.clientWidth + 1 || linesOf(laid) > 2;
				return tick();
			})
			.then(() => {
				const laid = line();
				if (laid && crowded) small = linesOf(laid) > 3;
			});
	});

	/** How many lines an element's words take, as laid out now. */
	function linesOf(el: Element): number {
		const range = document.createRange();
		range.selectNodeContents(el);
		const tops = Array.from(range.getClientRects())
			.filter((r) => r.width > 0)
			.map((r) => Math.round(r.top));
		return new Set(tops).size;
	}

	/**
	 * What the right-hand side holds, fitted to its card (`fit.ts`), a step at
	 * a time and only while it is still too tall: its lines closer, its words
	 * a size smaller (as on a phone), the hints gone, then the sum and the
	 * question at their smallest, then, with a puzzle's hint up, the story
	 * over its sum (the hint says what to do with the sum), then the druid's
	 * tip's story, which his line over the card says already (a phone has no
	 * room for it beside the pad with a picture and its Hint button), and
	 * last, for an animal told about, which animal to put first. Of an animal
	 * told about, what it is like goes with the hints, before who to put
	 * first: the fact is for fun, the tip is how the kid meets it, and the
	 * book keeps neither. `lean` brings the fact back in the tip's place.
	 * The doctor's line over it, the story over a sum and three names of
	 * twelve W's all take its room.
	 */
	const SIDE_STEPS = ['close', 'small', 'bare', 'least', 'hinted', 'said', 'lean'] as const;

	function tabName(tab: DoctorTab): string {
		switch (tab) {
			case 'heal':
				return t('doctor.tabs.heal');
			case 'home':
				return t('doctor.tabs.home');
			case 'shop':
				return t('doctor.tabs.shop');
			case 'ask':
				return t('doctor.tabs.ask');
			case 'fly':
				return t('doctor.tabs.fly');
			case 'calendar':
				return festivalWords(doctor.festival, 'button');
		}
	}

	/**
	 * What the card says under the fact about the animal behind a door: caught
	 * already; or new in the book (when its land has a page there), then
	 * where to look for it here (the first such line only: the fact comes
	 * first, and the card has room for little more), or the land it lives in.
	 */
	function doorLines(speciesId: string, observed: boolean): string[] {
		const animal = animalWords({ speciesId });
		if (game.caught.includes(speciesId)) return [t('doctor.calendar.caught', { animal })];
		const land = landOf(speciesId);
		const lines: string[] = [];
		if (observed && (land === doctor.land || doctor.unlocked.includes(land))) {
			lines.push(t('doctor.calendar.observed'));
		}
		if (land === doctor.land) lines.push(...whereLines(speciesId).slice(0, 1));
		else lines.push(t('doctor.calendar.meetIn', { animal, land: t(`lands.${land}.inLine`) }));
		return lines;
	}

	/** A land not unlocked yet: how many of the land before it are caught, of those it asks for; null when it is open. */
	function lockOf(land: LandId) {
		return doctor.unlocked.includes(land) ? null : unlockProgress(land, game.caught);
	}

	/** How many kinds of animal of the land the tent is in the kid has not caught yet: the ask tab's. */
	const uncaught = $derived(
		getLand(doctor.land).species.filter((id) => !game.caught.includes(id)).length
	);

	/** The animals of a kind, in party order: a bundle row's. */
	function kindOf(speciesId: string) {
		return doctor.party.filter((a) => a.speciesId === speciesId);
	}

	/** The highlighted kind's row leaves one of its kind behind when picked: the one who stays, and why. */
	const kindKeepsOne = $derived(
		highlighted?.kind === 'bundle' &&
			kindGoing(highlighted.speciesId, doctor).length < kindOf(highlighted.speciesId).length
	);

	/** A bundle row goes with its animals when fewer than two of them stay: it is gone after the goodbye. */
	function kindLeaves(speciesId: string): boolean {
		return leaving.size > 0 && kindOf(speciesId).filter((a) => !leaving.has(a.id)).length < 2;
	}

	/** The key a row is drawn by: an animal's id, a bundle's kind, an item's id. */
	function rowId(row: DoctorRow): string {
		switch (row.kind) {
			case 'animal':
				return doctor.party[row.partyIndex]!.id;
			case 'bundle':
				return `bundle:${row.speciesId}`;
			case 'item':
				return row.itemId;
			case 'land':
				return `land:${row.land}`;
			case 'door':
				return `door:${row.door}`;
			default:
				return row.kind;
		}
	}

	/** Other hurt animals of the same species as `i`: one puzzle heals them too. */
	function hurtBeside(i: number): number {
		const species = doctor.party[i]?.speciesId;
		return hurt.filter((j) => j !== i && doctor.party[j]!.speciesId === species).length;
	}

	/** The money of the land the tent is in: its words for a line, and its coin. */
	const money = () => moneyWords(doctor.land);
	const currency = $derived(getLand(doctor.land).currency);

	function price(itemId: ItemId): string {
		return t('doctor.shop.price', { count: priceIn(doctor.land, itemId), money: money() });
	}

	/** Why a highlighted item can't be bought, in words, or null. */
	function whyNot(itemId: ItemId): string | null {
		// The engine's own rule for `buy`, on the tokens and items the card shows.
		switch (buyRefusal(doctor, itemId)) {
			case 'already-owned':
				return t('doctor.shop.owned', { item: itemWords(itemId) });
			case 'not-enough-tokens':
				return t('doctor.shop.short', {
					count: priceIn(doctor.land, itemId) - doctor.tokens,
					money: money()
				});
			case 'not-for-sale':
			case null:
				return null;
		}
	}

	/** The question the confirm asks: the animals by name, or how many when there are more. */
	const sureTitle = $derived(
		markedAnimals.length <= NAMES_LISTED
			? t('doctor.home.sureTitle', { names: namesOf(markedAnimals) })
			: t('doctor.home.sureTitleMany', { many: markedAnimals.length })
	);

	/**
	 * The heal's sparkles: little stars that pop up along a healed animal's
	 * HP bar as it fills. `x` is where along the bar (%), `dx`/`dy` how far each
	 * flies (px), `d` its delay (s). With reduced motion they twinkle in place.
	 * None flies further left than the gap before the bar: a long name ends
	 * there.
	 */
	const SPARKS = [
		{ x: 8, dx: -6, dy: -26, d: 0, c: 'gold' },
		{ x: 16, dx: 8, dy: 22, d: 0.12, c: 'green' },
		{ x: 28, dx: -6, dy: -32, d: 0.05, c: 'white' },
		{ x: 40, dx: 10, dy: 20, d: 0.18, c: 'gold' },
		{ x: 52, dx: -8, dy: -28, d: 0.08, c: 'green' },
		{ x: 64, dx: 6, dy: 24, d: 0.22, c: 'white' },
		{ x: 76, dx: -10, dy: -24, d: 0.02, c: 'gold' },
		{ x: 88, dx: 8, dy: 26, d: 0.15, c: 'green' },
		{ x: 98, dx: 12, dy: -30, d: 0.25, c: 'white' }
	];

	/**
	 * The list scrolls: the highlighted row stays in view, and an edge with
	 * more rows past it fades out, so a kid sees there are more.
	 */
	let list: HTMLElement | undefined = $state();
	let moreAbove = $state(false);
	let moreBelow = $state(false);
	function measure(): void {
		if (!list) return;
		moreAbove = list.scrollTop > 1;
		moreBelow = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
	}
	$effect(() => {
		void doctor.cursor;
		void doctor.tab;
		void doctor.party.length;
		// While the confirm asks and the goodbye plays, the animals it is about are in view.
		const about =
			doctor.screen === 'confirm' || doctor.leaving !== null
				? list?.querySelector('.marked, .leaving')
				: null;
		(about ?? list?.querySelector('.selected'))?.scrollIntoView({ block: 'nearest' });
		measure();
	});
</script>

{#snippet questCard()}
	{#if quest}
		<!-- The skin the quest wins, on its rarity's disc, what wins it, and where such puzzles are. -->
		{@const rarity = getSkin(quest.skin)?.rarity ?? 'common'}
		{@const picture = skinPictures.pictures[quest.skin]}
		{@const how = questHow(
			questWay(doctor.party, doctor.land, quest.topic as PuzzleTopic),
			doctor.land
		)}
		<div class="ware quest-prize {rarity}">
			<span class="prize-picture">
				{#if picture}<img src={picture} alt="" draggable="false" />{/if}
			</span>
			<div class="where">
				<div class="detail strong">{badgeGoalOf(quest.topic, quest.need)}</div>
				<div class="detail">{t('doctor.quest.win')}</div>
				<div class="prize-line">
					<span class="ware-name">{t(`skins.names.${quest.skin}`)}</span>
					<span class="rarity">{t(`skins.rarity.${rarity}`)}</span>
				</div>
				{#if how}<div class="detail">{how}</div>{/if}
				<div class="detail counts">{t('doctor.quest.counts')}</div>
			</div>
		</div>
	{/if}
{/snippet}

<div class="doctor" class:solo={solo || telling} class:pictured={(solo && pictured) || telling}>
	<!-- The tokens come before the line, so that a crowded line's first line has them beside it. -->
	<div class="card talk" class:crowded class:small bind:this={talk}>
		{#if festive}<span class="who dock"><FestiveButton docked /></span>{/if}
		<span class="who" class:festive>{t('doctor.title')}</span>
		<span class="purse">
			<Coin {currency} />
			<span class="tokens">{t('doctor.tokens', { count: doctor.tokens, money: money() })}</span>
			{#if doctor.tokenPop}
				{#key doctor.tokenPop.n}
					<span class="token-pop" class:spend={doctor.tokenPop.amount < 0} aria-hidden="true">
						{doctor.tokenPop.amount > 0 ? '+' : '−'}{Math.abs(doctor.tokenPop.amount)}
					</span>
				{/key}
			{/if}
		</span>
		<span class="doctor-line">{words}</span>
	</div>

	<div class="card patients" class:asking inert={asking}>
		<div
			class="tabs"
			class:close={stripWidth > 0 && stripWidth <= 360}
			class:closer={stripWidth > 0 && stripWidth <= 310}
			bind:this={strip}
		>
			{#if doctor.tab === 'calendar'}
				<!-- The calendar's own card: its title in the strip's place, no tabs to go round. -->
				<span class="tab on festive {doctor.festival}">{tabName('calendar')}</span>
			{:else}
				{#each doctorTabs(doctor.lands) as tab (tab)}
					<button
						type="button"
						class="tab"
						class:on={doctor.tab === tab}
						data-press={tabKey(tab)}
						{@attach unfocusable}
					>
						{tabName(tab)}
					</button>
				{/each}
			{/if}
		</div>

		<div
			class="list tab-{doctor.tab}"
			class:more-above={moreAbove}
			class:more-below={moreBelow}
			bind:this={list}
			onscroll={measure}
		>
			{#each listed as { row, k } (rowId(row))}
				{#if row.kind === 'quest'}
					<!-- The druid's quest: the one he offers, or how far the one under way is. -->
					<button
						type="button"
						class="row quest"
						class:selected={doctor.cursor === k}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<GiftIcon size={22} />
						<span class="label"
							>{t(doctor.questOffer ? 'doctor.quest.offered' : 'doctor.quest.yours')}</span
						>
						{#if doctor.quest && !doctor.questOffer}
							<span class="worth"
								>{t('doctor.quest.progress', {
									got: doctor.quest.got,
									need: doctor.quest.need
								})}</span
							>
						{/if}
					</button>
				{:else if row.kind === 'bundle'}
					<!-- Several of one kind, as their card reads in the HUD: a pick here picks them all. -->
					{@const kind = kindOf(row.speciesId)}
					{@const picked = kindPicked(row.speciesId, doctor)}
					{@const going = kindGoing(row.speciesId, doctor)}
					<button
						type="button"
						class="row bundle"
						class:selected={doctor.cursor === k}
						class:marked={picked === 'all'}
						class:some={picked === 'some'}
						class:leaving={kindLeaves(row.speciesId)}
						class:group={row.groupStart}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<!-- Dashed, as its animals', when none of the kind may go (no one left to walk on with). -->
						<span class="check" class:stays={going.length === 0} aria-hidden="true"
							>{picked === 'all' ? '✓' : picked === 'some' ? '–' : ''}</span
						>
						<span class="label"
							>{speciesName(row.speciesId)}
							<span class="count">{t('team.count', { count: kind.length })}</span></span
						>
						<!-- What the pick brings: the one who stays, when one must, is not counted. -->
						{#if going.length > 0}
							<span class="worth">+{homeTokens(going)} <Coin size={16} {currency} /></span>
						{/if}
					</button>
				{:else if row.kind === 'animal'}
					{@const animal = doctor.party[row.partyIndex]!}
					{@const spec = getAnimal(animal.speciesId)}
					{@const healedBy = doctor.healed?.amounts[row.partyIndex]}
					{@const patient = patientSpecies === animal.speciesId && needsHealing(animal)}
					<button
						type="button"
						class="row"
						class:selected={doctor.cursor === k}
						class:patient={doctor.tab === 'heal' && patient && doctor.cursor !== k}
						class:cheer={healedBy !== undefined}
						class:healthy={doctor.tab === 'heal' && !needsHealing(animal) && healedBy === undefined}
						class:marked={doctor.tab === 'home' && marked.has(animal.id)}
						class:leaving={leaving.has(animal.id)}
						class:group={row.groupStart}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						{#if doctor.tab === 'home'}
							<!-- Ticked when picked; dashed when this one has to stay, so the kid sees it before trying. -->
							<span class="check" class:stays={staying.has(animal.id)} aria-hidden="true"
								>{marked.has(animal.id) ? '✓' : ''}</span
							>
						{/if}
						<span class="label">{nameOf(animal)}</span>
						<!-- "tired" in the empty bar, so the name has the row; the heal's stars and "+N" over the bar. -->
						<span class="bar">
							<HpBar hp={animal.hp} max={spec.maxHp} emptyTag={t('party.tired')} />
							{#if healedBy !== undefined && doctor.healed}
								{#key doctor.healed.n}
									<span class="sparkles" aria-hidden="true">
										{#each SPARKS as s, j (j)}
											<i
												class="spark {s.c}"
												style="left: {s.x}%; --dx: {s.dx}px; --dy: {s.dy}px; animation-delay: {s.d}s"
											></i>
										{/each}
									</span>
									<span class="heal">+{healedBy}</span>
								{/key}
							{/if}
						</span>
					</button>
				{:else if row.kind === 'item'}
					{@const owned = doctor.items.includes(row.itemId)}
					<button
						type="button"
						class="row"
						class:selected={doctor.cursor === k}
						class:healthy={buyRefusal(doctor, row.itemId) !== null && doctor.bought !== row.itemId}
						class:cheer={doctor.bought === row.itemId}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<ItemIcon id={row.itemId} size={28} />
						<span class="label">{itemName(row.itemId)}</span>
						<span class="worth">
							{#if owned}✓{:else}{priceIn(doctor.land, row.itemId)}
								<Coin size={16} {currency} />{/if}
						</span>
					</button>
				{:else if row.kind === 'land'}
					<!-- Another land: lit to fly there, or greyed with the way there so far ("37 / 50"). -->
					{@const lock = lockOf(row.land)}
					<button
						type="button"
						class="row land"
						class:selected={doctor.cursor === k}
						class:healthy={lock !== null}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<span class="label">{t(`lands.${row.land}.name`)}</span>
						<span class="worth">
							{#if lock}
								<Tick size={16} />{t('doctor.fly.progress', {
									caught: lock.caught,
									of: lock.of
								})}
							{:else}
								{t('doctor.fly.open')}
							{/if}
						</span>
					</button>
				{:else if row.kind === 'reveal'}
					<!-- The druid's tip: one puzzle, greyed once every animal here is caught. -->
					<button
						type="button"
						class="row land"
						class:selected={doctor.cursor === k}
						class:healthy={uncaught === 0}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<span class="label">{t('doctor.ask.row')}</span>
						{#if !tight}<span class="worth">{t('doctor.ask.cost')}</span>{/if}
					</button>
				{:else if row.kind === 'door'}
					<!-- A calendar door: its day, and the animal behind it once open; greyed before its day. -->
					{@const opened = doctor.doorsOpened.includes(row.door)}
					<button
						type="button"
						class="row land door"
						class:selected={doctor.cursor === k}
						class:healthy={row.door > doctor.doorsOpen}
						class:shake-a={doctor.shake?.row === k && doctor.shake.n % 2 === 0}
						class:shake-b={doctor.shake?.row === k && doctor.shake.n % 2 === 1}
						data-press={rowKey(k)}
						{@attach unfocusable}
					>
						<span class="caret">▸</span>
						<span class="label"
							>{#if doctor.festival !== 'christmas'}<span class="thing"
									><HolidayThing holiday={doctor.festival} n={row.door} {opened} size={26} /></span
								>{/if}{festivalWords(doctor.festival, 'title', {
								door: row.door
							})}{#if doctor.skinDoors.includes(row.door) && !opened}<span class="gift"
									><GiftIcon size={20} /></span
								>{/if}</span
						>
						<span class="worth">
							{#if opened}
								<Tick size={16} />{speciesName(doorAnimal(doctor.festival, row.door))}
							{:else if row.door === doctor.todaysDoor}
								{t('doctor.calendar.today')}
							{:else if row.door <= doctor.doorsOpen}
								{t('doctor.calendar.cost')}
							{/if}
						</span>
					</button>
				{/if}
			{/each}
		</div>

		<div class="footer">
			{#each footer as { row, k } (row.kind)}
				<button
					type="button"
					class="row {row.kind}"
					class:selected={doctor.cursor === k}
					class:off={row.kind === 'send' && marked.size === 0}
					data-press={rowKey(k)}
					{@attach unfocusable}
				>
					<span class="caret">▸</span>
					{#if row.kind === 'send'}
						<span class="label">{t('doctor.home.send')}</span>
						{#if marked.size > 0}<span class="worth">+{reward} <Coin size={16} {currency} /></span
							>{/if}
					{:else}
						<span class="label">{t(row.kind === 'back' ? 'doctor.back' : 'doctor.bye')}</span>
						{#if !touch.on}<kbd>{t('doctor.byeKey')}</kbd>{/if}
					{/if}
				</button>
			{/each}
		</div>
	</div>

	<div
		class="card puzzle"
		class:correct={doctor.judged?.correct === true}
		class:done={rewarding}
		class:tip={doctor.revealing || doctor.door !== null}
		{@attach fit(SIDE_STEPS)}
	>
		{#if doctor.puzzle && (doctor.screen === 'puzzle' || doctor.screen === 'busy')}
			{#if doctor.trade?.kind === 'home'}
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					story={t('doctor.home.story', {
						count: doctor.balance,
						amount: doctor.trade.reward,
						money: money()
					})}
					back={t('doctor.back')}
				/>
			{:else if doctor.trade?.kind === 'buy'}
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					story={t('doctor.shop.story', {
						count: doctor.balance,
						item: itemWords(doctor.trade.itemId),
						price: doctor.trade.price,
						money: money()
					})}
					back={t('doctor.back')}
				/>
			{:else if doctor.fare !== null}
				<!-- The fare: one puzzle of the land's own kinds, a taste of what waits there. -->
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					story={t('doctor.fly.story', { land: t(`lands.${doctor.fare}.inLine`) })}
					back={t('doctor.back')}
				/>
			{:else if doctor.revealing}
				<!-- The druid's tip: a puzzle at the size of the animal he has in mind. -->
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					story={t('doctor.ask.story')}
					back={t('doctor.back')}
				/>
			{:else if doctor.door !== null}
				<!-- A calendar door's puzzle: at the size of the animal behind it. -->
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					story={festivalWords(doctor.festival, 'story', { door: doctor.door })}
					back={t('doctor.back')}
				/>
			{:else}
				<!-- "Help another animal" under the puzzle's own reminder: beside the pad on touch,
				     where a doctor's line on three lines leaves the card no room for it below. -->
				<PuzzlePanel
					puzzle={doctor.puzzle}
					input={doctor.input}
					judged={doctor.judged}
					typing={doctor.screen === 'puzzle'}
					hinted={doctor.hinted}
					note={otherHurtSpecies > 0
						? touch.on
							? t('doctor.puzzleTouch')
							: t('doctor.puzzleKeys')
						: undefined}
					back={t('doctor.back')}
				/>
			{/if}
		{:else if doctor.screen === 'offer' && doctor.offer !== null}
			<!-- The surprise: a trip to the land caught open, no fare, at the first visit and every one after until the kid goes. -->
			<div class="question">
				{t('doctor.surprise.question', { land: t(`lands.${doctor.offer}.inLine`) })}
			</div>
			<div class="detail">{t('doctor.surprise.detail')}</div>
			<div class="choices">
				<button
					type="button"
					class="choice"
					class:lit={doctor.confirm === 0}
					data-press={optionKey(0)}
					{@attach unfocusable}
				>
					{t('doctor.surprise.notNow')}
				</button>
				<button
					type="button"
					class="choice yes"
					class:lit={doctor.confirm === 1}
					data-press={optionKey(1)}
					{@attach unfocusable}
				>
					{t('doctor.surprise.yes')}
				</button>
			</div>
			{#if !touch.on}<div class="keys">{t('doctor.surprise.keys')}</div>{/if}
		{:else if doctor.screen === 'quest'}
			{@render questCard()}
			<div class="choices">
				<button
					type="button"
					class="choice"
					class:lit={doctor.confirm === 0}
					data-press={optionKey(0)}
					{@attach unfocusable}
				>
					{t('doctor.quest.notNow')}
				</button>
				<button
					type="button"
					class="choice yes"
					class:lit={doctor.confirm === 1}
					data-press={optionKey(1)}
					{@attach unfocusable}
				>
					{t('doctor.quest.yes')}
				</button>
			</div>
			{#if !touch.on}<div class="keys">{t('doctor.quest.keys')}</div>{/if}
		{:else if doctor.screen === 'confirm'}
			<div class="question">{sureTitle}</div>
			<div class="detail">{t('doctor.home.sureDetail', { amount: reward, money: money() })}</div>
			<div class="choices">
				<button
					type="button"
					class="choice"
					class:lit={doctor.confirm === 0}
					data-press={optionKey(0)}
					{@attach unfocusable}
				>
					{t('doctor.home.keep')}
				</button>
				<button
					type="button"
					class="choice yes"
					class:lit={doctor.confirm === 1}
					data-press={optionKey(1)}
					{@attach unfocusable}
				>
					{t('doctor.home.yes')}
				</button>
			</div>
			{#if !touch.on}<div class="keys">{t('doctor.home.sureKeys')}</div>{/if}
		{:else if doctor.tab === 'home'}
			<div class="soft">{t('doctor.home.title')}</div>
			<!-- Once something is picked, the running total takes the explanation's place. -->
			{#if marked.size > 0}
				<div class="tally">
					<Coin size={24} {currency} />
					{t('doctor.home.picked', { count: marked.size, amount: reward, money: money() })}
				</div>
			{:else}
				<div class="detail">{t('doctor.home.how', { money: money() })}</div>
			{/if}
			{#if highlighted?.kind === 'bundle'}
				{@const kind = kindOf(highlighted.speciesId)}
				{@const going = kindGoing(highlighted.speciesId, doctor)}
				{#if going.length > 0}
					<div class="detail strong">
						{going.length === kind.length
							? t('doctor.home.kindWorth', {
									count: going.length,
									amount: homeTokens(going),
									money: money()
								})
							: t('doctor.home.kindWorthSome', {
									count: going.length,
									amount: homeTokens(going),
									money: money()
								})}
					</div>
				{/if}
			{:else if highlighted?.kind === 'animal' && doctor.party[highlighted.partyIndex]}
				{@const animal = doctor.party[highlighted.partyIndex]!}
				<!-- The one who has to stay walks on with the kid; with nobody who can, say what it brings. -->
				<div class="detail strong">
					{staying.has(animal.id) && !noWalker
						? t('doctor.home.stays', { animal: animalWords(animal) })
						: t('doctor.home.worth', {
								animal: animalWords(animal),
								count: tokensForTier(getAnimal(animal.speciesId).tier),
								money: money()
							})}
				</div>
			{/if}
			{#if staying.size > 0 || kindKeepsOne}
				<div class="detail">
					{noWalker ? t('doctor.home.noWalker') : t('doctor.home.keepOne')}
				</div>
			{/if}
			<div class="keys">{touch.on ? t('doctor.home.touch') : t('doctor.home.keys')}</div>
		{:else if doctor.tab === 'shop'}
			{#if doctor.shop.length === 0}
				<div class="soft">{t('doctor.shop.emptyTitle')}</div>
				<div class="detail">{t('doctor.shop.emptyDetail', { money: money() })}</div>
				<div class="keys">{touch.on ? t('doctor.allFitTouch') : t('doctor.allFitKeys')}</div>
			{:else if highlighted?.kind === 'item'}
				{@const itemId = highlighted.itemId}
				{@const why = whyNot(itemId)}
				<div class="ware">
					<ItemIcon id={itemId} size={64} />
					<div>
						<div class="ware-name">{itemName(itemId)}</div>
						<div class="detail">{itemUse(itemId)}</div>
					</div>
				</div>
				<div class="price"><Coin size={20} {currency} /> {price(itemId)}</div>
				{#if why}<div class="detail strong">{why}</div>{/if}
				<div class="keys">{touch.on ? t('doctor.shop.touch') : t('doctor.shop.keys')}</div>
			{:else}
				<!-- Bye is lit: what the tab is for, or that there is nothing left to buy. -->
				<div class="soft">
					{doctor.shop.every((id) => buyRefusal(doctor, id) === 'already-owned')
						? t('doctor.shop.allOwned')
						: t('doctor.shop.pick')}
				</div>
				<div class="detail">{t('doctor.byeDetail')}</div>
				<div class="keys">{touch.on ? t('doctor.shop.touch') : t('doctor.shop.keys')}</div>
			{/if}
		{:else if doctor.tab === 'calendar'}
			{#if doctor.unveiled}
				{#if doctor.prize && doctor.unveiled.skin}
					<!-- A skin door's second step: the skin it won, on a disc in its rarity's colour, its
					     name and rarity, and that the kid wears it now. -->
					<SkinPrize skin={doctor.unveiled.skin} />
				{:else}
					<!-- The animal behind the door: its picture and name, the druid's fact, and the book. -->
					{@const shown = doctor.unveiled}
					{@const picture = book.portraits[shown.speciesId]}
					<div class="ware told">
						<span class="told-picture">
							{#if picture}<img src={picture} alt="" draggable="false" />{/if}
						</span>
						<div class="where">
							<div class="ware-name">
								{#if doctor.festival !== 'christmas'}<span class="thing"
										><HolidayThing
											holiday={doctor.festival}
											n={shown.door}
											opened
											size={34}
										/></span
									>{/if}{speciesName(shown.speciesId)}
							</div>
							<div class="detail">{factWords(shown.speciesId)}</div>
							{#each doorLines(shown.speciesId, shown.observed) as line, i (i)}
								<div class="detail strong">{line}</div>
							{/each}
						</div>
					</div>
				{/if}
				<div class="choices">
					<button
						type="button"
						class="choice yes"
						class:lit={doctor.screen === 'told'}
						data-press={optionKey(0)}
						{@attach unfocusable}
					>
						{t('doctor.ask.ok')}
					</button>
				</div>
				{#if !touch.on}<div class="keys">{t('doctor.ask.toldKeys')}</div>{/if}
			{:else if highlighted?.kind === 'door'}
				{@const door = highlighted.door}
				{#if doctor.festival !== 'christmas'}
					<HolidayScene holiday={doctor.festival} opened={doctor.doorsOpened} />
				{/if}
				<div class="ware-name">{festivalWords(doctor.festival, 'title', { door })}</div>
				{#if doctor.doorsOpened.includes(door)}
					<div class="detail">
						{festivalWords(doctor.festival, 'behind', {
							animal: animalWords({ speciesId: doorAnimal(doctor.festival, door) })
						})}
					</div>
				{:else if door <= doctor.doorsOpen}
					<div class="detail">
						{festivalWords(doctor.festival, doctor.skinDoors.includes(door) ? 'howSkin' : 'how')}
					</div>
				{:else}
					{#if doctor.skinDoors.includes(door)}
						<div class="detail">{festivalWords(doctor.festival, 'howSkin')}</div>
					{/if}
					<div class="detail strong">
						{festivalWords(doctor.festival, 'later', {
							door,
							day: doctor.today === null ? '' : doorDay(doctor.today, door)
						})}
					</div>
				{/if}
				<div class="tally">
					<Tick size={24} />
					{festivalWords(doctor.festival, 'tally', { count: doctor.doorsOpened.length })}
				</div>
				<div class="keys">{festivalWords(doctor.festival, touch.on ? 'touch' : 'keys')}</div>
			{:else}
				<div class="soft">{tabName('calendar')}</div>
				<div class="tally">
					<Tick size={24} />
					{festivalWords(doctor.festival, 'tally', { count: doctor.doorsOpened.length })}
				</div>
				<div class="keys">{festivalWords(doctor.festival, touch.on ? 'touch' : 'keys')}</div>
			{/if}
		{:else if doctor.tab === 'ask'}
			{#if doctor.told}
				<!-- The animal the druid told about: its picture and name, what it is like, where to look. -->
				{@const told = doctor.told}
				{@const picture = book.portraits[told]}
				<div class="ware told">
					<span class="told-picture">
						{#if picture}<img src={picture} alt="" draggable="false" />{/if}
					</span>
					<!-- Beside the picture, so the picture takes no line of its own. -->
					<div class="where">
						<div class="ware-name">{speciesName(told)}</div>
						<div class="detail about">{aboutWords(told)}</div>
						{#each whereLines(told) as line, i (i)}
							<div class="detail strong">{line}</div>
						{/each}
						<div class="detail lead">{leadLines(told, doctor.party, game.caught).join(' ')}</div>
					</div>
				</div>
				<div class="choices">
					<button
						type="button"
						class="choice yes"
						class:lit={doctor.screen === 'told'}
						data-press={optionKey(0)}
						{@attach unfocusable}
					>
						{t('doctor.ask.ok')}
					</button>
				</div>
				{#if !touch.on}<div class="keys">{t('doctor.ask.toldKeys')}</div>{/if}
			{:else if uncaught === 0}
				<div class="soft">{t('doctor.ask.allTitle')}</div>
				<div class="detail">{t('doctor.byeDetail')}</div>
			{:else}
				<div class="soft">{t('doctor.ask.title')}</div>
				<div class="detail">{t('doctor.ask.how')}</div>
				<div class="tally">
					<Tick size={24} />
					{t('doctor.ask.left', { count: uncaught, land: t(`lands.${doctor.land}.inLine`) })}
				</div>
			{/if}
			{#if !doctor.told}
				<!-- The told screen has its own keys, under OK. -->
				<div class="keys">{touch.on ? t('doctor.ask.touch') : t('doctor.ask.keys')}</div>
			{/if}
		{:else if doctor.tab === 'fly'}
			{#if highlighted?.kind === 'land'}
				{@const land = highlighted.land}
				{@const lock = lockOf(land)}
				<div class="ware-name">{t('doctor.fly.title', { land: t(`lands.${land}.inLine`) })}</div>
				{#if lock}
					<div class="detail strong">
						{t(lock.all ? 'doctor.fly.how' : 'doctor.fly.howSome', {
							of: lock.of,
							from: t(`lands.${lock.from}.inLine`)
						})}
					</div>
					<div class="tally">
						<Tick size={24} />
						{t('doctor.fly.soFar', { caught: lock.caught, of: lock.of })}
					</div>
				{:else}
					<div class="detail">{t('doctor.fly.fare')}</div>
					<div class="detail">{t('doctor.fly.stays')}</div>
				{/if}
			{:else}
				<div class="soft">{t('doctor.fly.pick')}</div>
				<div class="detail">{t('doctor.byeDetail')}</div>
			{/if}
			<div class="keys">{touch.on ? t('doctor.fly.touch') : t('doctor.fly.keys')}</div>
		{:else if highlighted?.kind === 'quest'}
			{@render questCard()}
			<div class="keys">{touch.on ? t('doctor.listTouch') : t('doctor.listKeys')}</div>
		{:else if hurt.length === 0}
			<div class="soft">{t('doctor.allFit')}</div>
			<div class="keys">{touch.on ? t('doctor.allFitTouch') : t('doctor.allFitKeys')}</div>
		{:else}
			<div class="soft">{t('doctor.pick')}</div>
			<div class="detail">
				{#if highlighted?.kind === 'animal' && doctor.party[highlighted.partyIndex]}
					{@const i = highlighted.partyIndex}
					{hurtBeside(i) > 0
						? t('doctor.pickDetailMore', {
								animal: animalWords(doctor.party[i]!),
								others: hurtBeside(i)
							})
						: t('doctor.pickDetail', { animal: animalWords(doctor.party[i]!) })}
				{:else}
					{t('doctor.byeDetail')}
				{/if}
			</div>
			<div class="keys">{touch.on ? t('doctor.listTouch') : t('doctor.listKeys')}</div>
		{/if}
	</div>
</div>

<style>
	.doctor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: var(--doctor-panel);
		display: grid;
		/*
		 * The list has its 2 of 5 of the card, or as much more as its longest
		 * name needs beside an HP bar (twelve of the widest letters at 1024 px);
		 * the right-hand side has the rest, and never less than
		 * `--puzzle-least`: the number pad beside the widest prompt on one line.
		 */
		--puzzle-least: 534px;
		grid-template-columns:
			minmax(min(calc((100% - 12px) * 0.4), calc(100% - 12px - var(--puzzle-least))), max-content)
			minmax(var(--puzzle-least), 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		gap: 12px;
		padding: 0 calc(16px + var(--safe-right)) calc(16px + var(--safe-bottom))
			calc(16px + var(--safe-left));
		box-sizing: border-box;
	}
	/* Below the supported sizes, give the names the room before the puzzle. */
	@media (max-width: 900px) {
		.doctor {
			grid-template-columns: 1fr 1fr;
		}
	}
	/* Touch: the doctor's line over the puzzle, the list the card's full height. */
	:global(.touch) .talk {
		grid-column: 2;
		grid-row: 1;
	}
	:global(.touch) .patients {
		grid-column: 1;
		grid-row: 1 / span 2;
		padding: 6px 12px;
	}
	:global(.touch) .list,
	:global(.touch) .footer {
		grid-auto-rows: var(--tap);
	}
	/* Beside the pad the prompt needs the width more than the card's edges do. */
	:global(.touch) .puzzle {
		grid-column: 2;
		grid-row: 2;
		padding: 12px 14px;
	}
	.card {
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		box-sizing: border-box;
		min-height: 0;
	}

	.talk {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px;
		min-width: 0;
	}
	/*
	 * 1 to 27 December on a phone held sideways, where the card leaves no
	 * world in view: the Christmas button in the druid's name's place.
	 */
	.who.dock {
		display: none;
		padding: 0;
		background: none;
	}
	.who {
		flex: none;
		padding: 2px 12px;
		border-radius: 14px;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 16px;
	}
	.doctor-line {
		flex: 1;
		min-width: 0;
		font-weight: 800;
		font-size: 20px;
	}
	/*
	 * A line with a word too wide for its column, or too long for two lines
	 * there (`crowded`), flows round the badge and the tokens instead, which
	 * stand at either side of its first line: the lines under it have the
	 * whole card. Only a word wider than the whole card breaks.
	 */
	.talk.crowded {
		display: flow-root;
	}
	.crowded .who {
		float: left;
		margin: 1px 12px 0 0;
	}
	.crowded .purse {
		float: right;
		/*
		 * A pixel taller than the line beside it: it reaches a pixel over it,
		 * never onto the line under it, which has the card's whole width.
		 */
		margin: -1px 0 -4px 12px;
	}
	.crowded .doctor-line {
		overflow-wrap: break-word;
	}
	/*
	 * A line still over three lines when it flows (`small`: three names of
	 * twelve W's going home) has a row of its own under the badge and the
	 * tokens, across the card, and is a size smaller. Beside them, a smaller
	 * line's second line ran under the tokens.
	 */
	.talk.small {
		display: flex;
		flex-wrap: wrap;
		row-gap: 2px;
	}
	.small .who {
		margin: 0;
	}
	.small .purse {
		margin: 0 0 0 auto;
	}
	.small .doctor-line {
		order: 2;
		flex-basis: 100%;
		font-size: 17px;
	}
	/*
	 * On a narrow touch screen (a phone held sideways) the doctor's line has
	 * a row of its own under the name and the tokens, across the right-hand
	 * side, crowded or not: squeezed between them it came a word or two to a
	 * line, and grew so tall that it hid what the side under it says. A
	 * puzzle that has the whole card has the whole width for it to stand
	 * between them.
	 */
	@media (max-width: 900px) {
		:global(.touch) .doctor:not(.solo) .talk {
			display: flex;
			flex-wrap: wrap;
			row-gap: 2px;
			padding-top: 8px;
			padding-bottom: 8px;
		}
		:global(.touch) .doctor:not(.solo) .who {
			margin: 0;
		}
		:global(.touch) .doctor:not(.solo) .doctor-line {
			order: 2;
			flex-basis: 100%;
		}
		:global(.touch) .doctor:not(.solo) .purse {
			margin: 0 0 0 auto;
		}
	}
	/* The player's tokens, at the right of the doctor's line (first in the page, for `crowded`'s float). */
	.purse {
		position: relative;
		order: 1;
		flex: none;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 2px 12px 2px 6px;
		border-radius: 16px;
		background: rgba(245, 184, 61, 0.2);
		font-weight: 800;
		font-size: 18px;
		white-space: nowrap;
	}
	/* Tokens in or out: a "+N" or "−N" over the purse. */
	.token-pop {
		position: absolute;
		right: 8px;
		top: -18px;
		font-weight: 800;
		font-size: 24px;
		color: var(--good);
		text-shadow:
			0 2px 0 white,
			0 0 6px white;
		pointer-events: none;
		animation: pop 1.4s ease-out forwards;
	}
	.token-pop.spend {
		color: #d99a1e;
	}

	/*
	 * The tabs over the list; the list, which scrolls; Set free's button and
	 * Bye under it, always in view.
	 */
	.patients {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 8px 12px;
		min-width: 0;
		transition: opacity 0.2s;
	}
	/* Under the confirm: shown, but waiting. */
	.patients.asking > * {
		opacity: 0.55;
	}
	/*
	 * Five tabs in Danish ("Gør rask · Slip fri · Butik · Spørg · Flyv") need
	 * 351 px at their full padding, and a phone held sideways gives the strip
	 * 290 to 340 (scripts/doctor-fit.mjs measures it, "tabs"): there the tabs
	 * pack closer (`close` up to 360 px, `closer` up to 310, by the strip's
	 * measured width), at the same 16 px, never cut or scrolled.
	 */
	.tabs {
		flex: none;
		display: flex;
		gap: 4px;
		padding-bottom: 4px;
		border-bottom: 2px solid rgba(0, 0, 0, 0.06);
	}
	.tabs.closer {
		gap: 2px;
	}
	.tab {
		flex: 1;
		min-height: 32px;
		padding: 0 10px;
		border-radius: 12px;
		font-weight: 800;
		font-size: 16px;
		white-space: nowrap;
		opacity: 0.6;
	}
	:global(.touch) .tab {
		min-height: var(--tap);
	}
	.tab.on {
		opacity: 1;
		background: var(--accent);
		color: white;
	}
	/* The calendar's own card: its title, in Santa red, where the tabs were, as tall as a tab. */
	.tab.festive {
		display: flex;
		align-items: center;
		justify-content: center;
		background: #d63a3a;
	}
	/* A holiday's, in its button's colour. */
	.tab.festive.fastelavn {
		background: #7d4fc4;
	}
	.tab.festive.easter {
		background: #3a8a4c;
	}
	.tab.festive.halloween {
		background: #c2570c;
	}
	.tabs.close .tab {
		padding: 0 4px;
	}
	.tabs.closer .tab {
		padding: 0 3px;
	}
	@media (hover: hover) and (pointer: fine) {
		.tab:not(.on):hover {
			background: rgba(255, 159, 67, 0.12);
			opacity: 0.85;
		}
	}

	/*
	 * The rows line up in shared columns sized by the longest name there, so
	 * every name shows whole and the bars start together. On heal: name, HP
	 * bar (a tired animal's "tired" written in its empty bar). On set free:
	 * check, name, HP bar, a little closer together, so that "tired" and its
	 * numbers fit beside twelve of the widest letters at 1024 px (a bundle's
	 * row: its kind and how many, and what they all bring, in the bar's
	 * place). In the shop: picture, name, price. The caret sits in the row's
	 * left padding, outside the columns. A row is a subgrid of the list; a
	 * browser without subgrid lays each row out on its own, in the same
	 * columns. A subgrid's padding counts as a margin on the items at its
	 * edges, so the edge columns are sized by their content, never fixed: the
	 * first holds the row's 14 px beside what it shows, and the last one 10 px.
	 */
	.list {
		flex: 1;
		min-height: 0;
		/*
		 * Room over the first row for a heal's "+N" and stars, which rise over
		 * the row they heal: the list clips what leaves it, and its top edge
		 * cut them in half over the first row (#154). The list reaches up to
		 * the tabs' line for it (the column's gap), so the rows move down less.
		 */
		margin-top: -4px;
		padding-top: 18px;
		display: grid;
		grid-template-columns: minmax(0, max-content) minmax(130px, 1fr);
		grid-auto-rows: minmax(30px, 36px);
		align-content: start;
		gap: 2px 8px;
		overflow-y: auto;
		/* The highlighted row keeps clear of a faded edge as the list scrolls to it. */
		scroll-padding-block: 24px;
		overscroll-behavior: contain;
		/* The one thing a finger may scroll here, when the list is longer than the card. */
		touch-action: pan-y;
		scrollbar-width: thin;
	}
	/* More rows past an edge: that edge fades out. */
	.list.more-below {
		mask-image: linear-gradient(to bottom, black calc(100% - 22px), transparent);
	}
	.list.more-above {
		mask-image: linear-gradient(to top, black calc(100% - 22px), transparent);
	}
	.list.more-above.more-below {
		mask-image: linear-gradient(
			to bottom,
			transparent,
			black 22px,
			black calc(100% - 22px),
			transparent
		);
	}
	.list.tab-home {
		grid-template-columns: auto minmax(0, max-content) minmax(100px, 1fr);
		column-gap: 6px;
	}
	.list.tab-shop {
		grid-template-columns: auto minmax(0, max-content) minmax(max-content, 1fr);
	}
	/* Each row first in its list's columns on its own, for a browser without subgrid (Safari before 16). */
	.list .row {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: minmax(0, max-content) minmax(130px, 1fr);
		grid-template-columns: subgrid;
	}
	.list.tab-home .row {
		column-gap: 6px;
		grid-template-columns: auto minmax(0, max-content) minmax(100px, 1fr);
		grid-template-columns: subgrid;
	}
	.list.tab-shop .row {
		grid-template-columns: auto minmax(0, max-content) minmax(max-content, 1fr);
		grid-template-columns: subgrid;
	}
	/*
	 * On Ask and the calendar each row on its own: no name's column widens
	 * another's, so the tip's long name ("Which animal is missing?") keeps
	 * "One puzzle" beside it where there is room, and an opened door's animal
	 * ("✓ Emperor penguin") stays in the list on a phone held sideways.
	 */
	.list.tab-ask .row,
	.list.tab-calendar .row {
		grid-template-columns: minmax(0, max-content) minmax(max-content, 1fr);
	}
	/* The quest's row: the gift, what it is and how far, in columns of its own. */
	.list .row.quest {
		grid-template-columns: auto minmax(0, 1fr) auto;
	}
	/*
	 * In half the card (a phone held sideways, a screen held upright) the
	 * name gives way first: the HP column keeps "tired" and its numbers whole,
	 * as on Heal. At 100 px a tired bear's "0/100" ran past the list's edge
	 * and read "0/1". The rows' own columns too, for a browser without subgrid.
	 */
	@media (max-width: 900px) {
		.list.tab-home {
			grid-template-columns: auto minmax(0, max-content) minmax(130px, 1fr);
		}
		.list.tab-home .row {
			grid-template-columns: auto minmax(0, max-content) minmax(130px, 1fr);
			grid-template-columns: subgrid;
		}
	}
	.footer {
		flex: none;
		display: grid;
		grid-auto-rows: minmax(30px, 36px);
		gap: 2px;
	}
	.footer .row {
		display: flex;
		gap: 8px;
	}
	.row {
		position: relative;
		column-gap: 8px;
		align-items: center;
		padding: 0 10px 0 14px;
		border-radius: 12px;
		font-weight: 800;
		font-size: 18px;
		text-align: left;
	}
	/* A mouse over a row it can press. Never on touch, where hover sticks after a tap. */
	@media (hover: hover) and (pointer: fine) {
		.row:not(.selected):not(.healthy):not(.off):hover {
			background: rgba(255, 159, 67, 0.1);
		}
	}
	.row.selected {
		background: rgba(255, 159, 67, 0.22);
	}
	/* The rest of the species a heal is helping: lit with the one picked. */
	.row.patient {
		background: rgba(255, 159, 67, 0.12);
	}
	.row.healthy,
	.row.off {
		opacity: 0.55;
	}
	/* The first animal of the next species: a line between the groups. */
	.row.group::before {
		content: '';
		position: absolute;
		left: 10px;
		right: 10px;
		top: -2px;
		height: 1px;
		background: rgba(0, 0, 0, 0.1);
	}
	.row.marked {
		background: color-mix(in srgb, var(--good) 22%, transparent);
	}
	.row.marked.selected {
		background: color-mix(in srgb, var(--good) 34%, transparent);
	}
	/* Just healed, or just bought: lit up green and hopping once. */
	.row.cheer {
		background: color-mix(in srgb, var(--good) 30%, transparent);
		animation: cheer 0.5s ease-out;
	}
	/* Going home: off to the right, fading, with a little hop. */
	.row.leaving {
		animation: leave 1.4s ease-in forwards;
	}
	/* A row that can't be picked gives a little shake (two names, so each tap starts it again). */
	.row.shake-a {
		animation: nope-a 0.35s ease-out;
	}
	.row.shake-b {
		animation: nope-b 0.35s ease-out;
	}
	/* In the row's left padding, clear of what the row shows. */
	.caret {
		position: absolute;
		left: 3px;
		top: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		visibility: hidden;
		color: var(--accent);
	}
	.row.selected .caret {
		visibility: visible;
	}
	.check {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 2px solid rgba(0, 0, 0, 0.25);
		background: white;
		color: white;
		font-size: 16px;
		line-height: 1;
		box-sizing: border-box;
	}
	.row.marked .check {
		border-color: var(--good);
		background: var(--good);
	}
	/* Some of a kind picked, and more could be: a dash in a green ring. */
	.row.some .check {
		border-color: var(--good);
		color: var(--good);
		font-weight: 800;
	}
	/* The one who has to stay: an empty ring, dashed and faded, that no pick fills. */
	.check.stays {
		border-style: dashed;
		opacity: 0.45;
	}
	/* A bundle's row: over its animals, a shade darker, its kind's name and how many. */
	.row.bundle {
		background: rgba(45, 42, 50, 0.05);
	}
	.row.bundle.selected {
		background: rgba(255, 159, 67, 0.22);
	}
	.row.bundle.marked {
		background: color-mix(in srgb, var(--good) 22%, transparent);
	}
	.row.bundle.marked.selected {
		background: color-mix(in srgb, var(--good) 34%, transparent);
	}
	.count {
		margin-left: 4px;
		padding: 0 7px;
		border-radius: 8px;
		font-size: 16px;
		background: rgba(45, 42, 50, 0.08);
		font-variant-numeric: tabular-nums;
	}
	.label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* What an animal brings home, or what an item costs: at the right of the row. */
	.worth {
		justify-self: end;
		display: flex;
		align-items: center;
		gap: 4px;
		margin-left: auto;
		font-size: 16px;
		white-space: nowrap;
	}
	/* At the right of its column, at most 220 px long. */
	.bar {
		position: relative;
		justify-self: end;
		width: 100%;
		max-width: 220px;
	}
	.bye kbd,
	.back kbd {
		margin-left: auto;
	}
	/* The heal's "+N", over the bar's numbers. */
	.heal {
		position: absolute;
		right: 4px;
		top: -14px;
		font-weight: 800;
		font-size: 24px;
		color: var(--good);
		text-shadow:
			0 2px 0 white,
			0 0 6px white;
		pointer-events: none;
		animation: pop 1.2s ease-out forwards;
	}
	/* Along the HP bar, where it fills. */
	.sparkles {
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0;
		pointer-events: none;
	}
	/* A chunky four-pointed star, big enough to read as one beside an 8 px bar. */
	.spark {
		position: absolute;
		top: -10px;
		width: 20px;
		height: 20px;
		margin-left: -10px;
		clip-path: polygon(50% 0, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0 50%, 36% 36%);
		opacity: 0;
		animation: sparkle 0.9s ease-out forwards;
	}
	.spark.gold {
		background: var(--warn);
	}
	.spark.green {
		background: var(--good);
	}
	.spark.white {
		background: white;
	}
	kbd {
		font-family: inherit;
		font-size: 16px;
		padding: 0 8px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.08);
	}

	/*
	 * Centred, and fitted (`fit`, below) so that what it holds fits it. Were
	 * something still too tall, it starts at the top, so the sum and its
	 * story never leave the card. A browser that does not know `safe` keeps
	 * the plain centring before it. Its width is its own (`inline-size`), for
	 * the sum's size to follow.
	 */
	.puzzle {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		justify-content: safe center;
		gap: 10px;
		padding: 12px 20px;
		text-align: center;
		overflow: hidden;
		transition: background-color 0.3s;
		container-type: inline-size;
	}
	/*
	 * Without the pad the sum is as big as the screen's height allows, and no
	 * bigger than the card's width does: on a screen held upright with a
	 * keyboard (768×1024) its 64 px broke a sum over three lines in half the
	 * card. A sum in words (units) keeps the size it has in a battle.
	 */
	.puzzle :global(.puzzle-panel:not(.with-pad) .puzzle-prompt:not(.sides)) {
		/* Safari before 16 knows no container units, and keeps the screen's height alone. */
		font-size: clamp(40px, 7vh, 64px);
		font-size: clamp(40px, min(7vh, 12cqi), 64px);
	}
	/*
	 * Beside its picture a balance's sum has the column, not the card, about
	 * half of it: its size by half the card's width rule. By the whole card's
	 * width it was 64 px on a screen held upright with a keyboard, two lines
	 * of it beside the picture, and ran past the card's top; at 44 px there
	 * it is one line.
	 */
	.puzzle :global(.puzzle-panel.pictured:not(.with-pad) .puzzle-prompt:not(.sides)) {
		font-size: clamp(40px, 7vh, 64px);
		font-size: clamp(40px, min(7vh, 6cqi), 64px);
	}
	/* A sum of five-digit numbers that breaks does so evenly, never leaving "?" alone on its line. */
	.puzzle :global(.puzzle-prompt) {
		text-wrap: balance;
	}
	.puzzle.correct {
		background: color-mix(in srgb, var(--good) 22%, var(--panel-bg));
	}
	/*
	 * While a right answer's reward plays (`done`), the puzzle keeps only the
	 * sum, the answer and "Correct!": the pad, the story and Back are done
	 * with (Back would say bye while a beat plays), and the druid's
	 * cheer over the card can take three lines. A picture puzzle keeps its
	 * question in words and drops its picture: beside the list, which comes
	 * back for the reward, a phone's half card drew a number line's numbers
	 * at 10 px and a tablet's a bar chart's at 14, under any text's 16.
	 */
	.puzzle.done :global(.pad),
	.puzzle.done :global(.story),
	.puzzle.done :global(.back),
	.puzzle.done :global(.note),
	.puzzle.done :global(.picture-slot) {
		display: none;
	}
	/*
	 * The steps `fit` takes, in order, while what the side holds is still
	 * taller than its card (`SIDE_STEPS`). `close`: the lines closer.
	 */
	.puzzle:global([data-fit~='close']) {
		gap: 4px;
		padding-block: 8px;
	}
	.puzzle:global([data-fit~='close']) :global(.with-pad .question) {
		gap: 4px;
	}
	/* `small`: the words a size smaller, as on a phone, and the hint (`HintView`) and a prize (`SkinPrize`) too. */
	.puzzle:global([data-fit~='small']) {
		--hint-size: 20px;
		--prize-name: 22px;
		--prize-detail: 16px;
	}
	.puzzle:global([data-fit~='small']) :global(.story),
	.puzzle:global([data-fit~='small']) .detail {
		font-size: 16px;
	}
	.puzzle:global([data-fit~='small']) .soft {
		font-size: 26px;
	}
	.puzzle:global([data-fit~='small']) .tally {
		font-size: 17px;
	}
	.puzzle:global([data-fit~='small']) .question {
		font-size: 20px;
	}
	.puzzle:global([data-fit~='small']) .ware-name {
		font-size: 22px;
	}
	/*
	 * `bare`: the hints go (the keys, the Hint button's key cap, the tap hints, the note), and what
	 * they hint at stays; of an animal told about, what it is like goes too, and who to put first stays.
	 */
	.puzzle:global([data-fit~='bare']) .about,
	.puzzle:global([data-fit~='bare']) .counts,
	.puzzle:global([data-fit~='bare']) .keys,
	.puzzle:global([data-fit~='bare']) :global(.keys),
	.puzzle:global([data-fit~='bare']) :global(.hint-button kbd) {
		display: none;
	}
	/* `least`: the sum, its hint, the answer and the confirm's question at their smallest. */
	.puzzle:global([data-fit~='least']) {
		--hint-size: 17px;
	}
	.puzzle:global([data-fit~='least'])
		:global(.puzzle-panel:not(.with-pad) .puzzle-prompt:not(.sides)) {
		font-size: 40px;
	}
	.puzzle:global([data-fit~='least']) :global(.with-pad .puzzle-prompt:not(.sides)),
	.puzzle:global([data-fit~='least']) :global(.answer) {
		font-size: 32px;
	}
	/*
	 * A sum in words (units) keeps the battle's size, smaller than a sum of
	 * numbers, with the pad or without; its least is a phone's in a battle,
	 * 22 px, which three lines of Danish with the story and the Hint button
	 * over it need at 1024×768.
	 */
	.puzzle:global([data-fit~='least']) :global(.puzzle-prompt.sides) {
		font-size: 22px;
	}
	.puzzle:global([data-fit~='least']) .question {
		font-size: 17px;
	}
	/* `hinted`: with the hint up, the story over the sum goes; the doctor's line still says what it is for. */
	.puzzle:global([data-fit~='hinted']) :global(.puzzle-panel.hinted .story) {
		display: none;
	}
	/* `said`: the tip's story goes, hint or none; the druid's line over the card says the same. */
	/* A question's sentence its picture says already goes too, as in a battle (`aside`). */
	.puzzle:global([data-fit~='said']) :global(.ask .aside) {
		display: none;
	}
	.puzzle.tip:global([data-fit~='said']) :global(.story) {
		display: none;
	}
	/* `lean`, last: an animal told about whose tip on who to put first does not fit either, as on a phone: the tip goes, and what it is like comes back in its place. */
	.puzzle:global([data-fit~='lean']) .lead {
		display: none;
	}
	.puzzle:global([data-fit~='lean']) .about {
		display: block;
	}
	.soft {
		font-weight: 800;
		font-size: 32px;
		line-height: 1.15;
		opacity: 0.45;
	}
	.detail {
		font-weight: 600;
		font-size: 18px;
		max-width: 30em;
	}
	.detail.strong {
		font-weight: 800;
	}
	/* The skin a quest wins, on its rarity's disc (the colours of the Skins page and `SkinPrize`). */
	.quest-prize {
		--rarity: #56c271;
	}
	.quest-prize.rare {
		--rarity: #3d7be8;
	}
	.quest-prize.epic {
		--rarity: #9b6bd6;
	}
	.quest-prize.legendary {
		--rarity: #f5b83d;
	}
	.prize-picture {
		flex: none;
		display: grid;
		place-items: center;
		width: 96px;
		height: 96px;
		border-radius: 50%;
		background: #eef3f8;
		box-shadow: inset 0 0 0 4px var(--rarity);
		overflow: hidden;
	}
	.prize-picture img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.prize-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 10px;
	}
	.rarity {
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
	/* The running total of a hand-over: what the animals picked bring, before the sum. */
	.tally {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 14px 4px 8px;
		border-radius: 18px;
		background: rgba(245, 184, 61, 0.2);
		font-weight: 800;
		font-size: 20px;
	}
	.keys {
		font-weight: 600;
		font-size: 16px;
		opacity: 0.7;
	}
	/* The confirm before a hand-over: the question, what happens, and the two choices. */
	.question {
		font-weight: 800;
		font-size: 26px;
		line-height: 1.2;
		max-width: 22em;
		/* A name wider than the card (twelve W's on a phone) breaks rather than running off both sides. */
		overflow-wrap: anywhere;
	}
	.choices {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.choice {
		min-height: 40px;
		padding: 0 22px;
		border-radius: 20px;
		font-weight: 800;
		font-size: 18px;
		background: rgba(0, 0, 0, 0.06);
	}
	:global(.touch) .choice {
		min-height: var(--tap);
	}
	.choice.lit {
		background: rgba(255, 159, 67, 0.3);
		box-shadow: inset 0 0 0 3px var(--accent);
	}
	.choice.yes.lit {
		background: var(--accent);
		color: white;
	}
	@media (hover: hover) and (pointer: fine) {
		.choice:not(.lit):hover {
			background: rgba(255, 159, 67, 0.14);
		}
	}
	/* The highlighted item: its picture, name and use, then its price. */
	.ware {
		display: flex;
		align-items: center;
		gap: 16px;
		text-align: left;
	}
	.ware-name {
		font-weight: 800;
		font-size: 28px;
		line-height: 1.1;
	}
	/* The animal the druid told about: its figure's picture, as the animal book draws it. */
	.ware.told {
		align-items: flex-start;
	}
	.told-picture {
		flex: none;
		width: 72px;
		height: 72px;
		border-radius: 50%;
		background: rgba(45, 42, 50, 0.07);
		display: grid;
		place-items: center;
		overflow: hidden;
	}
	.told-picture img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	/* A holiday's own thing in its door's place: a board of the barrel, an egg, a pumpkin. */
	.thing {
		margin-right: 8px;
	}
	/* A phone held sideways: room for "Pumpkin 6 ✓ Great grey owl" on one line. */
	@media (max-height: 560px) {
		.label .thing {
			margin-right: 5px;
		}
		.label .thing :global(svg) {
			width: 20px;
			height: 20px;
		}
	}
	/* The present on each of a festival's skin doors, a skin behind it, till it is open. */
	.gift {
		margin-left: 6px;
	}
	.where {
		display: flex;
		flex-direction: column;
		gap: 4px;
		text-align: left;
	}
	/* The animal told about has the whole card: its lines take its width, so none need go. */
	.told .detail,
	.where .detail {
		max-width: 44em;
	}
	.price {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 800;
		font-size: 20px;
	}

	@keyframes cheer {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-4px);
		}
	}
	@keyframes leave {
		0% {
			opacity: 1;
			transform: translate(0, 0);
		}
		20% {
			opacity: 1;
			transform: translate(0, -5px);
		}
		100% {
			opacity: 0;
			transform: translate(40px, -2px);
		}
	}
	@keyframes nope-a {
		0%,
		100% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(-6px);
		}
		70% {
			transform: translateX(6px);
		}
	}
	@keyframes nope-b {
		0%,
		100% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(-6px);
		}
		70% {
			transform: translateX(6px);
		}
	}
	@keyframes pop {
		0% {
			opacity: 0;
			transform: translateY(8px) scale(0.8);
		}
		15% {
			opacity: 1;
			transform: translateY(0) scale(1.15);
		}
		70% {
			opacity: 1;
			transform: translateY(-10px) scale(1);
		}
		100% {
			opacity: 0;
			transform: translateY(-22px) scale(1);
		}
	}
	@keyframes sparkle {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.2) rotate(0deg);
		}
		30% {
			opacity: 1;
			transform: translate(calc(var(--dx) * 0.5), calc(var(--dy) * 0.5)) scale(1.1) rotate(45deg);
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(0.4) rotate(90deg);
		}
	}
	/* Less motion: nothing hops or slides; the "+N" and the goodbye fade in place, the sparkles twinkle. */
	@keyframes pop-still {
		0%,
		100% {
			opacity: 0;
		}
		15%,
		70% {
			opacity: 1;
		}
	}
	@keyframes twinkle {
		0%,
		100% {
			opacity: 0;
		}
		40% {
			opacity: 1;
		}
	}
	@keyframes fade-out {
		to {
			opacity: 0;
		}
	}
	@keyframes nope-small-a {
		0%,
		100% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(-2px);
		}
		70% {
			transform: translateX(2px);
		}
	}
	@keyframes nope-small-b {
		0%,
		100% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(-2px);
		}
		70% {
			transform: translateX(2px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row.cheer {
			animation: none;
		}
		.row.leaving {
			animation-name: fade-out;
		}
		.row.shake-a {
			animation-name: nope-small-a;
		}
		.row.shake-b {
			animation-name: nope-small-b;
		}
		.heal,
		.token-pop {
			animation-name: pop-still;
		}
		.spark {
			animation-name: twinkle;
		}
	}

	/*
	 * A puzzle with a picture has the whole card on every screen (`pictured`):
	 * the list steps aside and the doctor's line runs across the top, as on a
	 * phone held sideways below; Back leads to the list.
	 */
	.doctor.pictured {
		grid-template-columns: minmax(0, 1fr);
	}
	.doctor.pictured .patients {
		display: none;
	}
	.doctor.pictured .talk,
	.doctor.pictured .puzzle {
		grid-column: 1;
	}
	.doctor.pictured .puzzle :global(.note) {
		display: none;
	}

	/*
	 * A short screen, a phone held sideways (`SHORT_SCREEN`): the card keeps
	 * inside the screen (`--doctor-panel` in `styles.css`) and 8 px from its
	 * bottom, and the right-hand side's words are a size smaller, as battle's
	 * are there. A puzzle with its number pad has the whole card (`solo`):
	 * the list steps aside, the doctor's line runs across the top, and the
	 * hint to tap another animal goes, with no animal in view; Back leads to
	 * them. While a right answer's reward plays on the list, the right-hand
	 * side beside it keeps only the sum, the answer and "Correct!" (`done`).
	 */
	@media (max-height: 560px) {
		.who.dock {
			display: block;
		}
		.who.festive {
			display: none;
		}
		.doctor {
			gap: 8px;
			padding-bottom: calc(8px + var(--safe-bottom));
		}
		.doctor.solo {
			grid-template-columns: minmax(0, 1fr);
		}
		.doctor.solo .patients {
			display: none;
		}
		.doctor.solo .talk,
		.doctor.solo .puzzle {
			grid-column: 1;
		}
		.doctor.solo .puzzle {
			padding-block: 8px;
		}
		/* A bar chart's top number stands a little over its picture: room for it. */
		.doctor.pictured .puzzle {
			padding-top: 12px;
		}
		.doctor.solo .puzzle :global(.note) {
			display: none;
		}
		/*
		 * The tokens a size smaller too, so they share a row with the badge
		 * over the doctor's line at 667 px with four-digit tokens: beside the
		 * list the tokens went to a row of their own under the badge. The
		 * badge keeps its 16 px, the smallest text there is.
		 */
		.purse {
			font-size: 16px;
		}
		.soft {
			font-size: 26px;
		}
		.detail {
			font-size: 16px;
		}
		.tally {
			padding: 2px 12px 2px 6px;
			font-size: 17px;
		}
		/* Twelve W's on one line, the doctor's line's size. */
		.question {
			font-size: 20px;
		}
		/* Side by side in the narrow column, English's too, so Yes stays on the card. */
		.choice {
			padding: 0 14px;
		}
	}
</style>
