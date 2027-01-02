<script lang="ts">
	import {
		ATTACK_LEVELS,
		attackDamage,
		bonusOf,
		bundles,
		canFightIn,
		catchProbability,
		getAnimal,
		hitSpan,
		puzzleDifficulty,
		puzzleTopic,
		puzzleTopics,
		type AttackLevel,
		type PuzzleTopic
	} from '@mathgame/engine';
	import {
		actionAt,
		attackRows,
		leashBand as bandOf,
		levelWord,
		rowOf,
		type FightMove,
		type LeashBand
	} from '../battle/menu';
	import { t } from '../copy';
	import { rowKey, unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { fit } from '../fit';
	import { kindList, wholePanel } from '../kinds';
	import { messageWords, whose, words } from '../lines';
	import { animalWords, nameOf, speciesName } from '../names';
	import { battle } from '../state/battle.svelte';
	import { match } from '../state/match.svelte';
	import ActionPreview, { type Preview } from './ActionPreview.svelte';
	import AttackTile from './AttackTile.svelte';
	import { triviaWords } from '../where';
	import Celebration from './Celebration.svelte';
	import HpBar from './HpBar.svelte';
	import MatchLeave from './MatchLeave.svelte';
	import MatchNotes from './MatchNotes.svelte';
	import MatchResult from './MatchResult.svelte';
	import MoveButton from './MoveButton.svelte';
	import PuzzlePanel from './PuzzlePanel.svelte';
	import StatusBox from './StatusBox.svelte';

	/**
	 * The battle screen's overlay: status boxes over the scene, a narration
	 * line, the two-column bottom panel (the actions or the party list | the
	 * preview card or the puzzle) and the result card. Everything it shows
	 * comes from `battle` (the presentation view), every number from the
	 * engine and every word from the copy files; keys are handled by
	 * `BattleController`, so nothing here dispatches. It composes the battle's
	 * pieces (`StatusBox`, `AttackTile`, `MoveButton`, `ActionPreview`), which
	 * take their data as props, so a friendly match can build its screen from
	 * the same ones (UI_SPEC § Component reuse). A click or a tap is a key
	 * press (`data-press`, `input/taps.ts`): a tile or a move is its `row:<i>`
	 * key and a level button its `level:<n>`, which only highlight and set,
	 * since a pick spends the turn; Go is Enter, which does the highlighted
	 * row; Back is Escape; and the result card, all of it, is Enter. Go and
	 * the result card's button stay dimmed until a pick would count
	 * (`battle.ready`).
	 *
	 * A friendly match is drawn here too (`battle.vs`, filled by
	 * `MatchController`): the other player's animal goes by its owner's name
	 * ("Bo's Rabbit"), the row of moves is Switch and Leave, the other's turn
	 * shows their puzzle without its answer and that they are thinking
	 * (`waiting`), and the result is the match's own (`MatchResult`), with the
	 * match's notes over the screen (`MatchNotes`) and, when Escape asks it,
	 * "Leave the match?" (`MatchLeave`).
	 */
	/**
	 * The puzzle card's look, fitted to the card (`fit.ts`) a step at a time
	 * and only while what it holds is still too tall: its lines closer, then
	 * the hint a size smaller, then the hint and the answer at their smallest,
	 * then the question's lines closer, and last a sentence its picture says
	 * already. A phone's card is 220 px tall, and beside its pad a kroner sum
	 * for two things, its picture and its hint would otherwise run over the
	 * card's top and bottom (seven lines of Danish at 667×375).
	 */
	const PUZZLE_STEPS = ['close', 'small', 'least', 'tight', 'said'] as const;

	/** The other player, in a friendly match. */
	const vs = $derived(battle.vs);
	const front = $derived(battle.party[battle.front] ?? null);
	const spec = $derived(front ? getAnimal(front.speciesId) : null);
	const opponent = $derived(battle.opponent);
	const opponentSpec = $derived(opponent ? getAnimal(opponent.speciesId) : null);
	/**
	 * The topic of the kid's own puzzle on screen (`puzzleTopic`), while it
	 * waits for its answer and once it is judged: from then on its attack's
	 * hit is known, one number. Null with none, and for the other player's
	 * puzzle in a match.
	 */
	const drawn = $derived(
		battle.puzzle && !(vs && battle.turn === 'opponent') ? puzzleTopic(battle.puzzle) : null
	);
	/**
	 * What attack `index` hits for at `level` (the engine's): `damage` the
	 * least and `high` the most over the topics its puzzle can be
	 * (`hitSpan`, with the battle's bonus), or, for the attack whose puzzle is
	 * on screen, exactly what it lands.
	 */
	function hitFor(index: number, level: AttackLevel): { damage: number; high: number } {
		if (!spec) return { damage: 0, high: 0 };
		if (drawn && action?.kind === 'attack' && action.index === index) {
			const damage = attackDamage(spec, index, level, true, bonusOf(battle.bonus, drawn));
			return { damage, high: damage };
		}
		const span = hitSpan(spec, index, level, battle.bonus);
		return { damage: span.low, high: span.high };
	}
	/** Each attack with its own level, that level's word and what it hits for there. */
	const tiles = $derived(
		spec
			? attackRows(spec, battle.levels).map((row) => ({
					...row,
					...hitFor(row.index, row.level)
				}))
			: []
	);
	/** Someone could step in; with nobody, Switch is greyed and says why. */
	const canSwitch = $derived(battle.pickable.some(Boolean));
	/** The party list in species groups (the party is in bundles), each row still its party slot. */
	const groups = $derived(bundles(battle.party));

	/** The highlighted animal of a long party list stays in view as the cursor walks it. */
	function showRow(row: HTMLElement) {
		row.scrollIntoView({ block: 'nearest' });
	}
	/** Go on the highlighted row would do nothing: a greyed Switch, or an animal that can't step in. */
	const goIdle = $derived(
		battle.screen === 'party'
			? !battle.pickable[battle.partyCursor]
			: !!spec && battle.cursor === rowOf('switch', spec.attacks.length, battle.moves) && !canSwitch
	);

	/** "adding, taking away, or missing numbers": the language's own "or" list. */
	function kindWords(topics: readonly PuzzleTopic[]): string {
		return kindList(topics, 'disjunction');
	}

	/** What the highlighted row of the action menu does: an attack, the leash, a switch or running. */
	const action = $derived(spec ? actionAt(battle.cursor, spec.attacks.length, battle.moves) : null);
	/** The attack tile the cursor is on, if it is on one. */
	const tile = $derived(action?.kind === 'attack' ? (tiles[action.index - 1] ?? null) : null);
	/** The highlighted row can't be done (a greyed Switch): Enter and Go do nothing there. */
	const greyed = $derived(action?.kind === 'switch' && !canSwitch);

	/** The leash's catch hint: a word and its colour (`leashBand`). */
	const leashHint = $derived.by(() => {
		const words =
			leashBand === 'good'
				? t('battle.leash.good')
				: leashBand === 'warn'
					? t('battle.leash.maybe')
					: t('battle.leash.hard');
		return { band: leashBand, words };
	});

	/**
	 * The HP the highlighted attack at its level would leave the wild animal
	 * with, from the engine's numbers on the HP on screen (`hitFor`: the
	 * very functions the battle lands the hit with, so the preview on its HP
	 * bar can never disagree with the hit). Before the puzzle is drawn, the
	 * softest hit its topics land: the bar never promises more than any
	 * puzzle does, and neither does "That would tire it out!". Shown while
	 * the menu is up and while that attack's puzzle waits for its answer,
	 * then exactly.
	 */
	const previewHp = $derived.by(() => {
		if (!spec || !opponent || !tile) return null;
		const choosing = battle.screen === 'actions' || (battle.screen === 'puzzle' && !battle.judged);
		if (!choosing) return null;
		return Math.max(0, opponent.hp - tile.damage);
	});

	/** What the highlighted move does, in words a kid can read: the sentence under its preview. */
	const detail = $derived.by(() => {
		if (!spec || !action || !opponent) return '';
		if (action.kind === 'attack') {
			if (!tile) return '';
			return t(vs ? 'match.attackDetail' : 'battle.attackDetail', {
				attack: tile.name,
				level: tile.word,
				kinds: kindWords(topicsOf(tile.index, tile.level)),
				damage:
					tile.high > tile.damage
						? t('battle.hitSpan', { low: tile.damage, high: tile.high })
						: tile.damage,
				...(vs ? { whose: whose(vs.name) } : {}),
				animal: animalWords(opponent)
			});
		}
		if (action.kind === 'leash') return t('battle.leash.detail', { animal: animalWords(opponent) });
		if (action.kind === 'leave') return t('match.leave.detail', { name: vs?.name ?? '' });
		if (action.kind === 'switch') {
			if (canSwitch) return t('battle.switch.detail');
			if (battle.party.length < 2) return t(vs ? 'match.switch.alone' : 'battle.switch.alone');
			// The others may be standing, only not able to fight here: out on the water
			// they can't swim, up in the air they can't fly, and on land they live in the sea.
			const others = battle.party.filter((_, i) => i !== battle.front);
			if (!others.some((a) => a.hp > 0 && !canFightIn(a.speciesId, battle.realm)))
				return t('battle.switch.allTired');
			return t(
				battle.realm === 'water'
					? 'battle.switch.noSwimmers'
					: battle.realm === 'air'
						? 'battle.switch.noFlyers'
						: 'battle.switch.noWalkers'
			);
		}
		return t(
			battle.realm === 'water'
				? 'battle.run.detailSea'
				: battle.realm === 'air'
					? 'battle.run.detailAir'
					: 'battle.run.detail',
			{ animal: animalWords(opponent) }
		);
	});

	/**
	 * What the puzzles of attack `index` can actually be at `level`, from the
	 * engine: a hard missing number can sit in a times table, and then it
	 * says so.
	 */
	function topicsOf(index: number, level: AttackLevel): PuzzleTopic[] {
		if (!spec) return [];
		const difficulty = puzzleDifficulty(spec.tier, index, level);
		return puzzleTopics(spec.attacks[index - 1]!.kinds, difficulty);
	}

	/** A move's word on its button. */
	function moveLabel(move: FightMove): string {
		switch (move) {
			case 'leash':
				return t('battle.leash.row');
			case 'switch':
				return t('battle.switch.row');
			case 'run':
				return t('battle.run.row');
			case 'leave':
				return t('match.leave.row');
		}
	}

	/** A move's title on the preview card: what picking it does. */
	function moveTitle(move: FightMove): string {
		switch (move) {
			case 'leash':
				return t('battle.menu.leash');
			case 'switch':
				return t('battle.menu.switch');
			case 'run':
				return t('battle.menu.run');
			case 'leave':
				return t('match.leave.title');
		}
	}

	/** The preview card for the highlighted row, before anything is picked. */
	const preview = $derived.by((): Preview | null => {
		if (!spec || !action || !opponent) return null;
		if (action.kind !== 'attack') {
			return {
				kind: 'move',
				icon: action.kind,
				title: moveTitle(action.kind),
				line: detail,
				hint: action.kind === 'leash' ? leashHint : undefined,
				off: greyed
			};
		}
		if (!tile) return null;
		return {
			kind: 'attack',
			name: tile.name,
			level: tile.level,
			damage: tile.damage,
			high: tile.high,
			levels: ATTACK_LEVELS.map((level) => ({
				level,
				word: levelWord(level),
				...hitFor(tile.index, level)
			})),
			topics: topicsOf(tile.index, tile.level),
			line: detail,
			tires: previewHp === 0 ? t(vs ? 'match.tiresOut' : 'battle.tiresOut') : null
		};
	});

	/** What a right answer to the puzzle on screen wins: its attack's hit, at its level, exactly (`hitFor` with the puzzle drawn). */
	const reward = $derived(tile ? { damage: tile.damage, level: tile.level } : undefined);

	/**
	 * The key reminder for the highlighted row: left and right change the
	 * level on an attack and go along the row on the other moves, and there
	 * is no Enter where it does nothing. With the touch controls on, a tap
	 * hint instead; on a greyed row, where Go does nothing, the way to an
	 * attack.
	 */
	const rowKeys = $derived.by(() => {
		if (touch.on) {
			return action?.kind === 'attack' || greyed
				? t('battle.menu.touchAttack')
				: t('battle.menu.touch');
		}
		if (action?.kind === 'attack') return t('battle.menu.keysAttack');
		return greyed ? t('battle.menu.keysGreyed') : t('battle.menu.keys');
	});

	/** What picking the highlighted animal of the party list would do. */
	const partyDetail = $derived.by(() => {
		const animal = battle.party[battle.partyCursor];
		if (!animal || !opponent) return '';
		const params = { animal: animalWords(animal) };
		if (battle.pickable[battle.partyCursor]) {
			if (battle.mustPick) return t('battle.switch.sendInFree', params);
			return vs
				? t('match.switch.sendIn', { ...params, whose: whose(vs.name) })
				: t('battle.switch.sendIn', params);
		}
		if (!canFightIn(animal.speciesId, battle.realm)) {
			return t(
				battle.realm === 'water'
					? 'battle.switch.cantSwim'
					: battle.realm === 'air'
						? 'battle.switch.cantFly'
						: 'battle.switch.inTheSea',
				params
			);
		}
		return animal.hp === 0 ? t('battle.switch.tired', params) : t('battle.switch.inBattle', params);
	});

	/**
	 * The leash hints at the real odds — the engine's `catchProbability` for
	 * this animal at the HP on screen, with this leash — never as a number
	 * (UI_SPEC), in the bands of `bandOf`. The word says what the colour says.
	 */
	const leashBand = $derived.by((): LeashBand => {
		if (!opponent || !opponentSpec) return 'bad';
		const hp = opponent.hp / opponentSpec.maxHp;
		return bandOf(catchProbability(hp, opponentSpec.catchRate, battle.leashQuality));
	});

	/**
	 * A narration beat split after each ".", "!" or "?" that ends a sentence:
	 * the space after it goes, and the mark stays with its sentence. Without
	 * a lookbehind, which a Safari before 16.4 cannot read (#169).
	 */
	function sentences(text: string): string[] {
		const out: string[] = [];
		const end = /[.!?]\s+/g;
		let from = 0;
		for (let found = end.exec(text); found !== null; found = end.exec(text)) {
			out.push(text.slice(from, found.index + 1));
			from = end.lastIndex;
		}
		out.push(text.slice(from));
		return out;
	}

	/**
	 * How the result card celebrates: big for an animal that joined the team
	 * (its name in big letters, a burst of rays, stars), small for a win (a
	 * few stars round the headline).
	 */
	const celebration = $derived.by(() => {
		if (battle.outcome === 'caught') return 'big';
		return battle.outcome === 'won' ? 'small' : null;
	});

	const headline = $derived.by(() => {
		switch (battle.outcome) {
			case 'won':
				return t('battle.result.won');
			case 'caught':
				return opponent
					? t('battle.result.caught', { animal: animalWords(opponent) })
					: t('battle.leash.caught');
			case 'lost':
				return t('battle.result.lost');
			case 'fled':
				return t('battle.result.fled');
			default:
				return '';
		}
	});
</script>

{#if opponent && opponentSpec}
	<!-- The leash flies under this box: `WILD_STATUS_BOX` in `render/battle-scene.ts` knows where it is. -->
	<div class="status opponent">
		<StatusBox
			name={vs
				? t('match.animalOf', { whose: whose(vs.name), animal: animalWords(opponent) })
				: t('battle.wildName', { animal: animalWords(opponent) })}
			id={opponent.id}
			hp={opponent.hp}
			max={opponentSpec.maxHp}
			opponent
			keepEnd={!!vs}
			acting={battle.turn === 'opponent'}
			preview={previewHp}
			hit={battle.hit?.side === 'opponent' ? battle.hit : null}
			burst="right"
		/>
	</div>
{/if}

{#if front && spec}
	<div class="status player">
		<StatusBox
			name={vs
				? t('match.animalOf', { whose: whose(vs.me), animal: animalWords(front) })
				: nameOf(front)}
			keepEnd={!!vs}
			id={front.id}
			hp={front.hp}
			max={spec.maxHp}
			acting={battle.turn === 'player'}
			hit={battle.hit?.side === 'player' ? battle.hit : null}
			burst="left"
		/>
	</div>
{/if}

{#if battle.hat && battle.screen !== 'result'}
	<div class="hat-label">{t(`battle.hatLabel.${battle.hat}`)}</div>
{/if}

{#if battle.line}
	<!-- Each sentence holds together, so a beat too long for one line breaks between them.
	     `hushed`: a match's note is up, which a short screen shows in the line's place. -->
	<div class="battle-line" class:hushed={!!vs && match.noted}>
		{#each sentences(words(battle.line)) as sentence, i (i)}{#if i > 0}{' '}{/if}<span
				class="sentence">{sentence}</span
			>{/each}
	</div>
{/if}

<!-- `solo`: a puzzle of the kid's own with the number pad beside it, which a short screen gives the whole panel.
     `wide`: a puzzle with a picture, or in words, which has the whole panel on every screen, a friendly match's other player's too. -->
<div
	class="panel"
	class:listing={battle.screen === 'party'}
	class:solo={!!battle.puzzle && touch.on && !(vs && battle.turn === 'opponent')}
	class:wide={!!battle.puzzle && wholePanel(battle.puzzle.kind)}
>
	{#if battle.screen === 'party'}
		<div class="card actions party">
			{#key battle.refused}
				{#each groups as group (group.speciesId)}
					{#if group.animals.length > 1}
						<!-- Several of one kind: a heading over them, as their card in the HUD reads. -->
						<div class="group">
							{speciesName(group.speciesId)}
							<span class="count">{t('team.count', { count: group.animals.length })}</span>
						</div>
					{/if}
					{#each group.animals as animal, k (animal.id)}
						{@const i = group.slots[k]!}
						{@const selected = battle.partyCursor === i}
						<button
							type="button"
							class="row"
							class:selected
							class:heads={k === 0 && group.animals.length > 1}
							class:off={!battle.pickable[i]}
							class:nudge={selected && battle.refused > 0}
							data-press={rowKey(i)}
							{@attach unfocusable}
							{@attach selected ? showRow : undefined}
						>
							<span class="caret">▸</span>
							<span class="label">{nameOf(animal)}</span>
							<span class="hp-cell"
								><HpBar hp={animal.hp} max={getAnimal(animal.speciesId).maxHp} /></span
							>
							<span class="how">
								{#if !canFightIn(animal.speciesId, battle.realm)}
									{t(
										battle.realm === 'water'
											? 'battle.switch.cantSwimTag'
											: battle.realm === 'air'
												? 'battle.switch.cantFlyTag'
												: 'battle.switch.seaTag'
									)}
								{:else if animal.hp === 0}
									{t('battle.switch.tiredTag')}
								{:else if i === battle.front}
									{t('battle.switch.inBattleTag')}
								{/if}
							</span>
						</button>
					{/each}
				{/each}
			{/key}
		</div>
	{:else}
		<div class="card actions menu" class:dim={battle.screen !== 'actions'}>
			{#if spec}
				<!-- The attacks: the heroes, one chunky tile each. -->
				<div class="attacks">
					{#each tiles as row, i (row.index)}
						<AttackTile
							name={row.name}
							word={row.word}
							level={row.level}
							damage={row.damage}
							high={row.high}
							press={rowKey(i)}
							selected={battle.cursor === i}
						/>
					{/each}
				</div>
				<!-- The other moves: a row of smaller round buttons under them. -->
				<div class="moves">
					{#each battle.moves as move (move)}
						{@const row = rowOf(move, spec.attacks.length, battle.moves)}
						<MoveButton
							icon={move}
							label={moveLabel(move)}
							press={rowKey(row)}
							selected={battle.cursor === row}
							off={move === 'switch' && !canSwitch}
							hint={move === 'leash' ? leashHint : undefined}
						/>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	<div
		class="card puzzle"
		class:correct={battle.judged?.correct === true}
		{@attach fit(PUZZLE_STEPS)}
	>
		{#if battle.puzzle && vs && battle.turn === 'opponent'}
			<!-- The other player's puzzle, watched while they think: never its answer, nor what they type. -->
			<PuzzlePanel
				puzzle={battle.puzzle}
				input=""
				judged={battle.judged}
				typing={false}
				watch={t('match.thinking', { name: vs.name })}
				back={battle.screen === 'waiting' ? t('match.leave.title') : undefined}
			/>
		{:else if battle.puzzle}
			<PuzzlePanel
				puzzle={battle.puzzle}
				input={battle.input}
				judged={battle.judged}
				typing={battle.screen === 'puzzle'}
				hinted={battle.hinted}
				story={battle.escaping ? t('battle.run.story') : undefined}
				reward={battle.escaping ? undefined : reward}
			/>
		{:else if vs && battle.screen === 'waiting'}
			<div class="soft">{t('match.theirTurn', { whose: whose(vs.name) })}</div>
			<div class="detail">{t('match.thinking', { name: vs.name })}</div>
			<!-- Leaving is always the kid's to do, their turn or not. -->
			<div class="footer">
				<div class="keys"></div>
				<div class="buttons">
					<button type="button" class="pill-button" data-press="Escape" {@attach unfocusable}>
						{t('match.leave.title')}
						{#if !touch.on}<kbd>{t('keys.esc')}</kbd>{/if}
					</button>
				</div>
			</div>
		{:else if battle.screen === 'party'}
			<div class="soft">{t('battle.switch.title')}</div>
			<div class="detail">{partyDetail}</div>
			<div class="footer">
				<div class="keys">
					{touch.on
						? t('battle.switch.touch')
						: battle.mustPick
							? t('battle.switch.mustPickKeys')
							: t('battle.switch.keys')}
				</div>
				<div class="buttons">
					{#if !battle.mustPick}
						<button type="button" class="pill-button" data-press="Escape" {@attach unfocusable}>
							{t('battle.backButton')}
							{#if !touch.on}<kbd>{t('keys.esc')}</kbd>{/if}
						</button>
					{/if}
					<button
						type="button"
						class="pill-button go"
						class:idle={goIdle || !battle.ready}
						data-press="Enter"
						{@attach unfocusable}
					>
						{t('battle.goButton')}
						{#if !touch.on}<kbd>{t('keys.enter')}</kbd>{/if}
					</button>
				</div>
			</div>
		{:else}
			{#if preview}
				<ActionPreview {preview} waiting={battle.screen !== 'actions'} />
			{/if}
			<div class="footer choosing">
				<div class="keys">{rowKeys}</div>
				<div class="buttons">
					<button
						type="button"
						class="pill-button go big"
						class:idle={goIdle || battle.screen !== 'actions' || !battle.ready}
						data-press="Enter"
						{@attach unfocusable}
					>
						{t('battle.goButton')}
						{#if !touch.on}<kbd>{t('keys.enter')}</kbd>{/if}
					</button>
				</div>
			</div>
		{/if}
	</div>
</div>

{#if vs && match.leaving && battle.screen !== 'result'}
	<!-- Escape asked: Stay, or Leave. The match's notes stay over it. -->
	<MatchLeave />
{/if}

{#if vs}
	<MatchNotes />
{/if}

{#if battle.screen === 'result' && vs}
	<MatchResult />
{:else if battle.screen === 'result'}
	<!-- All of it is the button: a tap anywhere goes on, as Enter does (and waits as Enter waits). -->
	<button type="button" class="result" data-press="Enter" {@attach unfocusable}>
		<span class="card result-card" class:caught={battle.outcome === 'caught'}>
			{#if celebration}
				<Celebration kind={celebration} name={opponent ? nameOf(opponent) : ''} />
			{/if}
			<span class="result-title">{headline}</span>
			{#if battle.closing}
				<span class="result-text">{messageWords(battle.closing)}</span>
			{/if}
			{#if battle.outcome === 'caught' && opponent}
				<!-- Something to read about the new friend, for a kid who wants to: the button waits no longer for it. -->
				<span class="result-text trivia">{triviaWords(opponent.speciesId)}</span>
			{/if}
			<span class="button" class:idle={!battle.ready}>
				{t('battle.result.button')}
				{#if !touch.on}<kbd>{t('keys.enter')}</kbd>{/if}
			</span>
		</span>
	</button>
{/if}

<style>
	/*
	 * Where the status boxes stand, and how wide: wide enough for a
	 * twelve-letter nickname of the widest letters (WWWWWWWWWWWW is 242 px).
	 * The box itself is `StatusBox`.
	 */
	.status {
		position: absolute;
		width: 280px;
		max-width: calc(50vw - 24px);
	}
	/*
	 * The leash's loop flies in under this box, never behind it:
	 * `WILD_STATUS_BOX` in `render/battle-scene.ts` mirrors where it is and how
	 * big (with `.status` above and `StatusBox`'s height). Change both together.
	 */
	.status.opponent {
		top: calc(16px + var(--safe-top));
		left: calc(16px + var(--safe-left));
	}
	.status.player {
		right: calc(16px + var(--safe-right));
		bottom: calc(var(--battle-panel) + 72px);
	}

	/*
	 * How to win the hat the wild animal wears, up as long as it can be won:
	 * under the animal, 12 px left of the player's box, on ground no animal
	 * reaches, 12 px over a line of two rows (long names). The top right corner is the quest banner's
	 * (`QuestBanner`), and under the animal's own status box the leash flies
	 * (`WILD_STATUS_BOX`), with no room to spare.
	 */
	.hat-label {
		position: absolute;
		bottom: calc(var(--battle-panel) + 92px);
		right: calc(308px + var(--safe-right));
		width: max-content;
		max-width: 220px;
		box-sizing: border-box;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		padding: 10px 16px;
		font-weight: 800;
		font-size: 16px;
		line-height: 1.25;
		text-align: center;
		text-wrap: balance;
	}
	/*
	 * A low window: that ground is where the wild animal stands, so the label is
	 * at the top, between the animal's status box and the quest's banner (up to
	 * 424 px wide, its glow 26 px more).
	 */
	@media (max-height: 680px) and (min-width: 1000px) {
		.hat-label {
			top: calc(16px + var(--safe-top));
			bottom: auto;
			left: calc(308px + var(--safe-left));
			right: auto;
		}
	}

	.battle-line {
		position: absolute;
		bottom: calc(var(--battle-panel) + 12px);
		left: 50%;
		transform: translateX(-50%);
		width: max-content;
		max-width: min(calc(100vw - 32px), 640px);
		box-sizing: border-box;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		padding: 10px 20px;
		font-weight: 800;
		font-size: 18px;
		text-align: center;
		/* A line too long for one (a long nickname) breaks into even halves, not a lone word. */
		text-wrap: balance;
	}
	/* A sentence stays whole on a line when it fits. */
	.sentence {
		display: inline-block;
	}

	.panel {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: var(--battle-panel);
		display: grid;
		grid-template-columns: minmax(300px, 2fr) 3fr;
		gap: 12px;
		padding: 0 calc(16px + var(--safe-right)) calc(16px + var(--safe-bottom))
			calc(16px + var(--safe-left));
		box-sizing: border-box;
	}
	/*
	 * The party list takes the wider side: each row holds a name of up to
	 * twelve letters, an HP bar and a tag, and the card beside it only a
	 * sentence and two buttons.
	 */
	.panel.listing {
		grid-template-columns: 3fr minmax(300px, 2fr);
	}
	/* Below the supported sizes, give the attack names the room before the puzzle. */
	@media (max-width: 900px) {
		.panel,
		.panel.listing {
			grid-template-columns: 1fr 1fr;
		}
	}
	/*
	 * A puzzle with a picture has the whole panel, on every screen: the
	 * picture, its question and the answer side by side need the room (a sum
	 * in words, "2 hours and 35 minutes = ? minutes", the width), and
	 * the menu beside them would only be dimmed. It comes back when the turn
	 * has played, as `solo`'s does.
	 */
	.panel.wide {
		grid-template-columns: 1fr;
	}
	.panel.wide .actions {
		display: none;
	}
	.card {
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		box-sizing: border-box;
		min-height: 0;
	}

	.actions {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		padding: 10px 12px;
		overflow: hidden;
	}
	/*
	 * The menu: the attack tiles over the row of other moves. Every tile and
	 * move of a bear (four attacks and three moves) fits the card at
	 * 1024×768 with the touch controls on, each a finger tall.
	 */
	.menu {
		gap: 8px;
	}
	.attacks {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-height: 0;
	}
	:global(.touch) .attacks {
		gap: 6px;
	}
	.moves {
		display: flex;
		justify-content: space-evenly;
		align-items: flex-start;
		gap: 6px;
		padding-top: 8px;
		border-top: 2px dashed rgba(45, 42, 50, 0.12);
	}
	/* A turn playing, or a puzzle up: the menu waits, dimmed, its pick still lit. */
	.actions.dim .attacks,
	.actions.dim .moves {
		opacity: 0.55;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 0 1 40px;
		width: 100%;
		box-sizing: border-box;
		min-height: 32px;
		padding: 0 10px;
		border-radius: 12px;
		font-weight: 800;
		font-size: 18px;
	}
	.row.selected {
		background: rgba(255, 159, 67, 0.22);
	}
	/* Touch: every row a finger tall. */
	:global(.touch) .actions.party {
		gap: 0;
		padding: 6px 12px;
	}
	:global(.touch) .row {
		flex: 0 0 var(--tap);
		min-height: var(--tap);
	}
	/* A mouse over a row it can press. Never on touch, where hover sticks after a tap. */
	@media (hover: hover) and (pointer: fine) {
		.actions:not(.dim) .row:not(.selected):hover {
			background: rgba(255, 159, 67, 0.1);
		}
	}
	.caret {
		width: 16px;
		visibility: hidden;
		color: var(--accent);
	}
	.row.selected .caret {
		visibility: visible;
	}
	.label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.how {
		font-weight: 600;
		font-size: 16px;
		opacity: 0.75;
		white-space: nowrap;
	}
	/* An animal that can't step in: still readable, clearly out. */
	.row.off > :not(.caret) {
		opacity: 0.45;
	}
	.hp-cell {
		flex: 0 1 150px;
		min-width: 100px;
	}
	/*
	 * The party list lines its rows up in shared columns — caret, name, HP bar,
	 * tag — sized by the longest name there, so every name shows whole (up to
	 * twelve letters of the widest, at 1024 px) and the bars start together.
	 * A row is a subgrid of the list; a browser without subgrid lays each row
	 * out on its own, in the same columns. A subgrid's padding counts as a
	 * margin on the items at its edges, so the caret's column is `auto`, to
	 * hold the row's 10 px beside the caret's 16 (a fixed 16 px pushed the
	 * caret into the gap, against the name).
	 */
	.party {
		display: grid;
		grid-template-columns: auto minmax(0, max-content) minmax(100px, 1fr) auto;
		grid-auto-rows: minmax(32px, 40px);
		/* Centred while it fits; a long team starts at the top and scrolls. */
		align-content: safe center;
		gap: 2px 8px;
		overflow-y: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		scrollbar-width: thin;
		/* The highlighted row, scrolled into view, stops short of the card's edge. */
		scroll-padding-block: 8px;
	}
	/* The first of a kind's group, scrolled into view from below, brings its heading with it. */
	.party .row.heads {
		scroll-margin-top: 40px;
	}
	/* The heading over several animals of one kind: their name and how many. */
	.party .group {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 10px;
		font-weight: 800;
		font-size: 16px;
		opacity: 0.7;
	}
	.party .count {
		font-size: 16px;
		padding: 0 7px;
		border-radius: 8px;
		background: rgba(45, 42, 50, 0.08);
		font-variant-numeric: tabular-nums;
	}
	:global(.touch) .party {
		grid-auto-rows: var(--tap);
		gap: 0 8px;
	}
	.party .row {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: 16px minmax(0, max-content) minmax(100px, 1fr) auto;
		grid-template-columns: subgrid;
		min-height: 0;
	}
	.party .how {
		min-width: 4.6em;
		text-align: right;
	}
	.row.nudge {
		animation: nudge 0.35s ease-out;
	}

	/* Centred while it fits; what could not fit would run off the bottom, never over the top. */
	.puzzle {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: safe center;
		gap: 8px;
		padding: 12px 20px;
		text-align: center;
		overflow: hidden;
		transition: background-color 0.3s;
	}
	.puzzle.correct {
		background: color-mix(in srgb, var(--good) 22%, var(--panel-bg));
	}
	/*
	 * The steps `fit` takes, in order, while what the card holds is still
	 * taller than the card (`PUZZLE_STEPS`). `close`: the lines closer.
	 */
	.puzzle:global([data-fit~='close']) {
		gap: 4px;
		padding-block: 4px;
	}
	.puzzle:global([data-fit~='close']) :global(.question) {
		gap: 3px;
	}
	/* `small`: the hint a size smaller (`HintView`), as the druid's crowded card has it. */
	.puzzle:global([data-fit~='small']) {
		--hint-size: 20px;
	}
	/* `least`: the hint at its smallest, as the druid's (17 px), and the answer box smaller. */
	.puzzle:global([data-fit~='least']) {
		--hint-size: 17px;
	}
	.puzzle:global([data-fit~='least']) :global(.answer) {
		font-size: 28px;
	}
	/* `tight`: the question's lines closer, and the hint's. */
	.puzzle:global([data-fit~='tight']) :global(.ask) {
		line-height: 1.15;
	}
	.puzzle:global([data-fit~='tight']) :global(.hint) {
		line-height: 1.1;
	}
	.puzzle:global([data-fit~='tight']) :global(.hint .sum) {
		row-gap: 1px;
	}
	/*
	 * `said`: last, a question's sentence that its picture says already goes
	 * (how a kroner sum is paid: `puzzle-words.ts`'s `aside`). A small phone's
	 * column beside a picture and the pad holds only so much Danish.
	 */
	.puzzle:global([data-fit~='said']) :global(.ask .aside) {
		display: none;
	}
	.soft {
		font-weight: 800;
		font-size: 32px;
		opacity: 0.45;
	}
	.detail {
		font-weight: 600;
		font-size: 18px;
		max-width: 30em;
	}
	.keys {
		font-weight: 600;
		font-size: 16px;
		opacity: 0.7;
	}
	/*
	 * Go (and Back on the party list), the highlighted row's Enter and the
	 * list's Escape, above the key reminder; with the touch controls on, beside
	 * the reminder at the card's right edge, under the right thumb.
	 */
	.footer {
		display: flex;
		flex-direction: column-reverse;
		align-items: center;
		gap: 10px;
	}
	/*
	 * Under the preview card, a row: the key reminder, then Go! at the right
	 * edge, where it is at the doctor's and under the right thumb on touch.
	 */
	.footer.choosing,
	:global(.touch) .footer {
		flex-direction: row;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		align-self: stretch;
		gap: 8px 10px;
		text-align: left;
	}
	:global(.touch) .footer {
		margin-top: 6px;
	}
	.footer.choosing .keys,
	:global(.touch) .footer .keys {
		flex: 1 1 12em;
	}
	.footer.choosing .buttons,
	:global(.touch) .buttons {
		margin-left: auto;
	}
	.buttons {
		display: flex;
		flex: none;
		gap: 12px;
	}
	/* A chunky toy button: its darker edge squashes flat when it is pressed. */
	.pill-button {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-height: var(--tap);
		padding: 0 24px;
		border-radius: 24px;
		background: rgba(0, 0, 0, 0.08);
		font-weight: 800;
		font-size: 18px;
		box-shadow: 0 var(--press) 0 var(--edge);
		margin-bottom: var(--press);
	}
	.pill-button kbd {
		background: rgba(0, 0, 0, 0.08);
	}
	.pill-button.go {
		min-width: 120px;
		justify-content: center;
		background: var(--accent);
		color: white;
		box-shadow: 0 var(--press) 0 var(--accent-edge);
	}
	/* The preview card's Go!: big, the thing to press once the move is set. */
	.pill-button.go.big {
		min-width: 150px;
		min-height: 50px;
		font-size: 22px;
		border-radius: 25px;
	}
	.pill-button.go kbd {
		background: rgba(255, 255, 255, 0.3);
	}
	/*
	 * Pressing it now would do nothing (a greyed Switch, a turn playing, the
	 * quiet moment before a new choice takes a pick), as Enter would.
	 */
	.pill-button.idle,
	.button.idle {
		opacity: 0.45;
	}
	.pill-button.go,
	.button {
		transition:
			opacity 0.2s ease-out,
			transform 0.08s ease-out,
			box-shadow 0.08s ease-out;
	}
	.pill-button:active {
		transform: translateY(calc(var(--press) - 1px));
		box-shadow: 0 1px 0 var(--edge);
	}
	.pill-button.go:active {
		box-shadow: 0 1px 0 var(--accent-edge);
	}
	.result {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		width: 100%;
		background: rgba(45, 42, 50, 0.25);
	}
	.result-card {
		display: block;
		padding: 28px 40px 32px;
		max-width: min(calc(100vw - 32px), 520px);
		text-align: center;
	}
	.result-title {
		display: block;
		font-weight: 800;
		font-size: 40px;
		line-height: 1.1;
	}
	.result-text {
		display: block;
		margin-top: 10px;
		font-weight: 600;
		font-size: 18px;
	}
	.button {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		margin-top: 22px;
		min-height: 48px;
		padding: 0 26px;
		border-radius: 24px;
		background: var(--accent);
		color: white;
		font-weight: 800;
		font-size: 18px;
		box-shadow: 0 var(--press) 0 var(--accent-edge);
	}
	kbd {
		font-family: inherit;
		font-size: 16px;
		padding: 2px 8px;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.3);
	}

	@keyframes nudge {
		20% {
			transform: translateX(-6px);
		}
		40% {
			transform: translateX(6px);
		}
		60% {
			transform: translateX(-4px);
		}
		80% {
			transform: translateX(3px);
		}
	}

	/* Less motion: a refused pick barely nudges. */
	@keyframes nudge-small {
		30% {
			transform: translateX(-2px);
		}
		60% {
			transform: translateX(2px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row.nudge {
			animation-name: nudge-small;
		}
	}

	/*
	 * A short screen, a phone held sideways (`--battle-panel` in `styles.css`):
	 * the cards are 220 px tall, so the menu stands its moves in a column beside
	 * the attack tiles, and a puzzle with its number pad has the whole panel
	 * (the menu beside it would only be dimmed). The status boxes and the
	 * narration line are a size smaller and keep 8 px from the edges and the
	 * panel, so the scene over the panel keeps room for both animals.
	 */
	@media (max-height: 560px) {
		/*
		 * Wide enough for the longest name of an animal the game has, at 16 px,
		 * beside the paw: "Wild Humpback whale" is 174 px (176 px of room).
		 */
		.status {
			width: 224px;
		}
		.status.opponent {
			top: calc(8px + var(--safe-top));
		}
		.status.player {
			bottom: calc(var(--battle-panel) + 8px);
		}
		/*
		 * The line stands at the top right, over the player's box: under it,
		 * down by the panel, is the player's animal, which a line there hid.
		 * Short, it keeps to the corner; a long one reaches left as far as the
		 * wild animal's box and 14 px more (16 + 224 + 14 + 16 px), so no line
		 * takes more than two.
		 */
		.battle-line {
			top: calc(8px + var(--safe-top));
			right: calc(16px + var(--safe-right));
			bottom: auto;
			left: auto;
			transform: none;
			max-width: calc(100vw - 270px - var(--safe-left) - var(--safe-right));
			padding: 6px 14px;
			font-size: 16px;
		}
		/*
		 * The line has the corner here, so the label stands on the panel, left
		 * of the player's box (16 + 224 + 8 px): on the ground between the
		 * animals, in two lines: a third would reach the wild one on a small phone.
		 */
		.hat-label {
			top: auto;
			left: auto;
			bottom: calc(var(--battle-panel) + 8px);
			right: calc(248px + var(--safe-right));
			max-width: 194px;
			padding: 4px 10px;
			line-height: 1.2;
		}
		.battle-line.hushed {
			visibility: hidden;
		}
		.panel {
			gap: 8px;
			padding-bottom: calc(8px + var(--safe-bottom));
		}
		.panel.solo {
			grid-template-columns: 1fr;
		}
		.panel.solo .actions {
			display: none;
		}
		/* The party list takes the wider side here too, so its names show whole. */
		.panel.listing {
			grid-template-columns: 3fr 2fr;
		}
		.row {
			font-size: 16px;
		}
		.actions {
			padding: 4px 8px;
		}
		.menu {
			flex-direction: row;
			align-items: center;
		}
		.attacks,
		:global(.touch) .attacks {
			flex: 1;
			min-width: 0;
			gap: 3px;
		}
		.moves {
			flex-direction: column;
			justify-content: center;
			align-self: stretch;
			gap: 2px;
			padding: 0 0 0 8px;
			border-top: 0;
			border-left: 2px dashed rgba(45, 42, 50, 0.12);
		}
		.moves :global(.move) {
			flex: none;
		}
		.puzzle {
			padding: 5px 12px;
			gap: 6px;
		}
		.soft {
			font-size: 26px;
		}
		.detail {
			font-size: 16px;
		}
		/* A catch's name, headline and trivia, whole on the lowest phone. */
		.result-card.caught {
			padding: 16px 32px 20px;
		}
		.caught .result-title {
			font-size: 30px;
		}
		.caught .result-text {
			margin-top: 6px;
		}
		.caught .button {
			margin-top: 12px;
		}
		/* The reminder beside Go!, in as many lines as it takes, never on a row of its own. */
		.footer.choosing {
			flex-wrap: nowrap;
		}
		.footer.choosing .keys {
			flex: 1 1 0;
			min-width: 0;
		}
		/* Back and Go! side by side in the party list's narrower card. */
		.pill-button {
			padding: 0 18px;
		}
		.pill-button.go {
			min-width: 96px;
		}
	}
</style>
