import {
	FIRST_LAND,
	Chart,
	WorldEdits,
	editedTileAt,
	tileRealm,
	type AnimalInstance,
	type Direction,
	type GameEvent,
	type GridPos,
	type PuzzleRecord,
	type Realm,
	type LandId,
	type Outfit,
	type Quest
} from '@mathgame/engine';

/**
 * The UI's read-only view of the game. It is filled exclusively from
 * authority events — Svelte components never poke game state directly.
 *
 * `mode` is the authority's mode: `loading` until the first game starts,
 * then `explore`; it flips to `battle` on `battle-started` and back on
 * `battle-ended`, and to `title` on `game-left`, when no game is under way
 * until the next `welcome`. The title screen itself is `title.svelte.ts`,
 * which is up before the first game too. The battle *screen* stays up a little longer
 * than that (the last events are narrated, then a result card waits for
 * Enter); that presentation state lives in `battle.svelte.ts`. A doctor
 * visit is not a mode: its card is in `doctor.svelte.ts`. What the message
 * line says is in `hud.svelte.ts`.
 */
class GameView {
	mode = $state<'loading' | 'title' | 'explore' | 'battle'>('loading');
	playerId = $state<string>('');
	/**
	 * The player's name: `welcome`'s, then `name-chosen`'s. Null until they
	 * have chosen one (a game saved before names asks for it on load). What
	 * other players see above this player's character.
	 */
	name = $state<string | null>(null);
	/**
	 * The world number the player is in (1 to 9999): `welcome`'s, then every
	 * `travelled`'s. Two players with the same number are in the same world.
	 */
	world = $state<number>(0);
	/**
	 * The land the player is in (`welcome`'s, then every `travelled`'s): with
	 * `world`, the place whose players see each other ([[PRODUCT]] §4 "Lands").
	 */
	land = $state<LandId>(FIRST_LAND);
	/** The lands unlocked: `welcome`'s, then every `unlocked-changed`'s. */
	unlocked = $state<string[]>([FIRST_LAND]);
	/** The world the game began in: `welcome`'s. */
	home = $state<number>(0);
	/** The generator seed of `world` in `land` (`landSeed(land, world)`). */
	seed = $state<number>(0);
	pos = $state<GridPos>({ x: 0, y: 0 });
	/** Where the last move came down, when it was a jump in the dune buggy; else null. */
	jumpedTo = $state<GridPos | null>(null);
	/** The way the player faces: `welcome`'s facing, then every move's direction, walked or blocked. */
	facing = $state<Direction>('down');
	/**
	 * Steps walked since `welcome` (the controls hint counts them). Bumps are
	 * not steps: a key held against a wall sends a blocked move every frame.
	 */
	steps = $state(0);
	party = $state<AnimalInstance[]>([]);
	/** The player's tokens: `welcome`'s, then every `belongings-changed`. */
	tokens = $state(0);
	/** The ids of the items the player owns (`hasItem`), in the order bought. */
	items = $state<string[]>([]);
	/** The skins the kid owns, in the order won: `welcome`'s, then every `skin-won` and `wardrobe-changed`. */
	skins = $state<string[]>([]);
	/** What the trainer wears, a skin id by slot: `welcome`'s, then every `skin-won` and `wardrobe-changed`. */
	outfit = $state.raw<Outfit>({});
	/** The druid's quest, under way or the last one done: `welcome`'s, then every `quest-changed`. */
	quest = $state.raw<Quest | null>(null);
	/** The puzzles the player has solved: `welcome`'s, then every `solved-changed`. */
	solved = $state(0);
	/** The puzzle record, every topic's answers ("My puzzles"): `welcome`'s, then every `puzzles-changed`. */
	puzzles = $state.raw<PuzzleRecord>({});
	/**
	 * The animal book's species seen (caught and set-free ones included),
	 * caught, set free at the druid's and told about by the druid, each in the
	 * order first met: `welcome`'s, then every `book-changed`.
	 */
	seen = $state<string[]>([]);
	caught = $state<string[]>([]);
	freed = $state<string[]>([]);
	told = $state<string[]>([]);
	/**
	 * Where the player is: out on the water, in the boat, or on land (the
	 * engine's `tileRealm` of their tile), or up in the air with the glider,
	 * whatever the tiles flown over (#91). Who goes first is the lead there: in
	 * the air, the first bird standing, the one a bird that notices the glider
	 * sizes up and the one that fights it.
	 */
	realm = $derived.by<Realm>(() => {
		if (this.flying) return 'air';
		// The world as the player left it: a broken ice block afloat is water.
		return tileRealm(editedTileAt(this.seed, this.edits, this.pos.x, this.pos.y).kind);
	});
	/**
	 * The tiles cleared in this world, by the player and by the others:
	 * `welcome`'s, then every `tile-cleared` and `others-cleared`. Immutable, so it is replaced, never changed in place.
	 */
	edits = $state.raw<WorldEdits>(WorldEdits.none);
	/**
	 * What the map has charted of this world (`Chart`): `welcome`'s or
	 * `travelled`'s, grown by every `charted`. Immutable, replaced, never
	 * changed in place. Empty without this land's map.
	 */
	chart = $state.raw<Chart>(Chart.none);
	/** Whether the kid owns this land's map: the round map in the corner, and M (`hasItem`). */
	hasMap = $derived(this.items.includes('map'));
	/**
	 * Up in the air with the glider, as the authority has it: from `took-off`
	 * until `landed`. Meanwhile `pos` is the tile the glider is over.
	 */
	flying = $state(false);

	/** How many more tugs the quicksand under the player takes; 0 when nothing holds them. */
	sunk = $state(0);

	apply(event: GameEvent): void {
		switch (event.type) {
			case 'welcome':
				this.playerId = event.playerId;
				this.name = event.name;
				this.world = event.world;
				this.land = event.land;
				this.unlocked = event.unlocked;
				this.home = event.home;
				this.seed = event.seed;
				this.pos = event.pos;
				this.facing = event.facing;
				this.steps = 0;
				this.party = event.party;
				this.tokens = event.tokens;
				this.items = event.items;
				this.skins = event.skins;
				this.outfit = event.outfit;
				this.quest = event.quest;
				this.solved = event.solved;
				this.puzzles = event.puzzles;
				this.seen = event.seen;
				this.caught = event.caught;
				this.freed = event.freed;
				this.told = event.told;
				this.edits = WorldEdits.decode(event.edits).withChests(new Set(event.chestsGone));
				this.chart = Chart.decode(event.chart);
				this.flying = false;
				this.sunk = 0;
				this.mode = 'explore';
				break;
			case 'took-off':
				if (event.playerId !== this.playerId) break;
				this.flying = true;
				this.sunk = 0;
				break;
			case 'glided':
				if (event.playerId === this.playerId) this.pos = event.pos;
				break;
			case 'landed':
				if (event.playerId !== this.playerId) break;
				this.pos = event.pos;
				this.facing = event.dir;
				this.flying = false;
				break;
			case 'name-chosen':
				if (event.playerId === this.playerId) this.name = event.name;
				break;
			case 'travelled':
				// Another world: where the player stands there, and what they cleared there.
				if (event.playerId !== this.playerId) break;
				this.world = event.world;
				this.land = event.land;
				this.seed = event.seed;
				this.pos = event.pos;
				this.facing = event.facing;
				this.edits = WorldEdits.decode(event.edits).withChests(new Set(event.chestsGone));
				this.chart = Chart.decode(event.chart);
				this.sunk = 0;
				break;
			case 'charted':
				if (event.playerId !== this.playerId) break;
				// Cut back to the save's budget: all of it, in place of the one before.
				this.chart = event.whole ? Chart.decode(event.cells) : this.chart.with(event.cells);
				break;
			case 'unlocked-changed':
				this.unlocked = event.unlocked;
				break;
			case 'tile-cleared':
				if (event.playerId === this.playerId) {
					this.edits = this.edits.with(event.pos).without(event.regrown);
				}
				break;
			case 'others-cleared':
				if (event.playerId === this.playerId) {
					this.edits = this.edits.replaced(event.chunks, event.cleared);
				}
				break;
			case 'chests-changed':
				if (event.playerId === this.playerId) {
					this.edits = this.edits.withChests(new Set(event.gone));
				}
				break;
			case 'player-moved':
				if (event.playerId !== this.playerId) break;
				this.pos = event.pos;
				this.jumpedTo = event.jump ? event.pos : null;
				this.facing = event.dir;
				// A slide on the ice is a step for every tile of it.
				this.steps += event.tiles ?? 1;
				break;
			case 'sank':
				if (event.playerId === this.playerId) this.sunk = event.tugs;
				break;
			case 'sand-tugged':
				if (event.playerId !== this.playerId) break;
				this.sunk = event.left;
				this.facing = event.dir;
				break;
			case 'player-blocked':
				if (event.playerId === this.playerId) this.facing = event.dir;
				break;
			case 'player-placed':
				if (event.playerId !== this.playerId) break;
				this.pos = event.pos;
				this.facing = event.dir;
				this.sunk = 0;
				break;
			case 'battle-started':
				this.mode = 'battle';
				break;
			case 'battle-ended':
				this.mode = 'explore';
				break;
			case 'game-left':
				this.mode = 'title';
				break;
			case 'party-changed':
			case 'party-edited':
				this.party = event.party;
				break;
			case 'belongings-changed':
				this.tokens = event.tokens;
				this.items = event.items;
				break;
			case 'skin-won':
			case 'wardrobe-changed':
				this.skins = event.skins;
				this.outfit = event.outfit;
				break;
			case 'quest-changed':
				this.quest = event.quest;
				break;
			case 'solved-changed':
				this.solved = event.solved;
				break;
			case 'puzzles-changed':
				this.puzzles = event.puzzles;
				break;
			case 'book-changed':
				this.seen = event.seen;
				this.caught = event.caught;
				this.freed = event.freed;
				this.told = event.told;
				break;
			case 'doctor-visit-ended':
				this.party = event.state.party.map((a) => ({ ...a }));
				break;
		}
	}
}

export const game = new GameView();
