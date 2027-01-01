import type { AnimalInstance } from './animals/types.js';
import type { BadgeCounts } from './badges/earn.js';
import type { BattleEvent, BattleIntent, BattleState } from './battle/types.js';
import type { Quest } from './doctor/quest.js';
import type { DoctorEvent, DoctorIntent, DoctorState } from './doctor/types.js';
import type { Line } from './lines.js';
import type { NameRejection } from './names.js';
import type { NewGameRejection } from './party/starters.js';
import type { ItemId } from './items/catalog.js';
import type { LandId } from './lands/ids.js';
import type { MatchEvent, MatchSide } from './match/types.js';
import type { PartyEvent, PartyIntent } from './party/types.js';
import type { PuzzleRecord } from './puzzles/record.js';
import type { Outfit } from './skins/catalog.js';
import type { SkinSource } from './skins/give.js';
import type { ChunkRef } from './world/edits.js';
import type { ChestRef } from './chests/marks.js';
import type { ChestEvent, ChestIntent, ChestState } from './chests/visit.js';
import type { Traits } from './skins/powers.js';
import type { TakeOffRejection } from './world/flight.js';
import type { Find } from './world/digging.js';
import type { ClearableKind, Direction, GridPos } from './world/types.js';
import type { TravelRejection } from './world/worlds.js';

/**
 * The client ↔ authority protocol.
 *
 * The client never mutates game state. It sends *intents* ("I want to walk
 * left", "I answer 42") to an `Authority`, which validates them against the
 * rules and emits *events* describing what actually happened. Every
 * single-player rule runs in `LocalAuthority`, in the client process, for
 * every player; what two players share (who is where, a friendly match) is
 * the server's to decide ([[DECISIONS]] § Multiplayer). Either way the UI and
 * renderer only send intents and read events.
 */

export type Intent =
	/**
	 * A step the way `dir` points, while the arrow is held (each sent once the
	 * last is down). On The Arctic's snow with skis it is a ski step
	 * (`skiMove`): speed builds while one way is held. Held by quicksand it is a
	 * tug and no step (`sand-tugged`).
	 */
	| { type: 'move'; dir: Direction }
	/**
	 * The arrow let go while moving fast on skis: coast on (`coast`), a tile
	 * for each speed level, each slower. Answered with `player-moved`, or with
	 * nothing when the kid was not moving fast enough to coast. Only while
	 * exploring.
	 */
	| { type: 'coast' }
	/**
	 * Enter, or the touch controls' Talk: whatever the player faces. A tent
	 * opens a doctor visit (`canTalkToDoctor`); a tree, a rock or an ice block
	 * is cleared with its tool (`clearTile`: `tile-cleared`, or `tool-needed`
	 * without the tool); a fishing hole is fished with the fishing rod
	 * (`castLine`: `line-cast`, or `tool-needed` without it); something buried,
	 * ahead or underfoot, is dug up with the shovel (`tile-cleared`, then
	 * `dug-up`, or `tool-needed`); anything else is `nothing-to-interact`.
	 */
	| { type: 'interact' }
	| { type: 'battle'; intent: BattleIntent }
	/** Only during a doctor visit. A visit starts with `interact` while `canTalkToDoctor` holds. */
	| { type: 'doctor'; intent: DoctorIntent }
	/**
	 * Reorder or rename the party (the pause menu). The authority passes what
	 * the player is doing to `applyPartyIntent`, which accepts it only while
	 * exploring. Always answered with a `party-edited`.
	 */
	| { type: 'party'; intent: PartyIntent }
	/**
	 * Start a new game with the starter the player picked, the name they gave
	 * it, and the player's own name, as typed (the title's name box and
	 * starter screen). The engine's `chooseStarter` checks the starter: one
	 * of `STARTERS`, a nickname that is text, cleaned like a rename; and
	 * `checkName` the player's name (without one, the game asks for it later).
	 * Only while no game is under way, which is at the title. The game starts
	 * in a world the authority picks, its home. Answered with `welcome`
	 * (`newGame: true`), or `new-game-refused`.
	 */
	| { type: 'new-game'; speciesId: string; nickname?: string; name?: string }
	/**
	 * The player's name, as typed (a game saved before names asks for one on
	 * load). `checkName` checks it. While a game is under way, whatever the
	 * player is doing. Answered with `name-chosen`, or `name-refused`.
	 */
	| { type: 'choose-name'; name: string }
	/**
	 * Put skin `skin` on, in slot `slot` (the wardrobe, [[PRODUCT]] §4
	 * "Skins"), or with null take off what the slot wears. A look only: it
	 * changes nothing else. While a game is under way, whatever the player is
	 * doing. Taken only for a slot of this build and a skin the kid owns of
	 * that slot. Answered with `wardrobe-changed`, or with nothing when
	 * refused or when the slot already wears it.
	 */
	| { type: 'wear'; slot: string; skin: string | null }
	/**
	 * Put every piece of the skin set `set` on at once (`on`), or take the
	 * whole set off (the wardrobe, [[PRODUCT]] §4 "Skins"). Only a set of this
	 * build the kid owns every piece of can be put on, and only one worn whole
	 * taken off. Answered with one `wardrobe-changed`, or with nothing when
	 * refused or when it is already so.
	 */
	| { type: 'wear-set'; set: string; on: boolean }
	/**
	 * Go to world `world`, a world number as the player chose it. Only while
	 * exploring: in a battle, at the doctor or in the air it does nothing. The engine's
	 * `travel` checks it and remembers the world left. Answered with
	 * `travelled`, or `travel-refused`.
	 */
	| { type: 'travel'; world: number }
	/**
	 * Pick the first animal of the land the player has just flown to, one of
	 * its starters (`LandSpec.starters`), with a name for it as typed: only
	 * while the authority waits for one (`starter-wanted`: the player is in a
	 * land with no animal of theirs there, `needsStarter`). The engine's
	 * `chooseStarter` checks it, with the land's starters. Answered with
	 * `party-changed` (the starter, alone) and `book-changed`, or
	 * `starter-refused`.
	 */
	| { type: 'pick-starter'; speciesId: string; nickname?: string }
	/**
	 * Go to another player in this world, who stands at `near` (the presence
	 * server's word for where: [[DECISIONS]], the server is the authority for
	 * where players are). Only while exploring. The authority puts the player
	 * on `arrivalSpot` beside that tile, in its own world as the player left
	 * it: `player-placed`, or `go-to-refused` when there is nowhere to stand.
	 * No step is taken, so no encounter is rolled.
	 */
	| { type: 'go-to'; near: GridPos }
	/**
	 * Space held (the touch controls' Fly): take off with the glider, the way
	 * the player faces (the engine's `takeOff`). Only while exploring.
	 * Answered with `took-off`, or `take-off-refused` when there is no glider
	 * or nowhere to land in the `GLIDE_TILES` ahead.
	 */
	| { type: 'take-off' }
	/**
	 * In the air: one tile on (the screen sends one each time the last tile is
	 * flown, at the glide's pace, for as long as Space is held and after it,
	 * on to the landing tile). Answered with `glided`, and `bird-follows` when
	 * a bird notices the glider over the tile. At the reach it goes no
	 * further: a glide past it lands there (`landed`), so the reach is always
	 * flown over before it is landed on.
	 */
	| { type: 'glide' }
	/**
	 * In the air: come down, on the first tile at or after the one the glider
	 * is over that the player can stand on (`landFlight`), every tile on to it
	 * entered as a glide enters one (a bird may notice the glider over it:
	 * `bird-follows`). Answered with `landed`, `tile-cleared` when the landing
	 * chops a tree or breaks a rock, and `battle-started` (a battle in the
	 * air) when a bird followed the glider down.
	 */
	| { type: 'land' }
	/**
	 * Leave the game for the title (the pause menu's Quit to title). Only
	 * while exploring: in a battle, at the doctor or in the air it does
	 * nothing, so no way out of any of them opens through the title. The game
	 * stops where it stands, and a later start picks it up there. Answered
	 * with `game-left`; after it nothing walks, rolls or saves until a game
	 * starts.
	 */
	| { type: 'leave-game' }
	/**
	 * A friendly match took a step: `events` are that step's, as the match's
	 * own authority (the server) sent them to this player, who plays `side`,
	 * in match `match` (its id), whose view says `step` intents accepted now.
	 * The player's right answers among them count as solved puzzles, as a
	 * right answer in a battle does (`countSolved` with `side`); the other
	 * player's never do, and nothing else in the game changes (a match is the
	 * server's: [[DECISIONS]] § Multiplayer). In any mode while a game is
	 * under way. A step of a match is counted once: one at or below a step
	 * already counted for that match is ignored, as is a batch that is not
	 * one step's events (`MAX_MATCH_EVENTS` at most, with no holes, and at
	 * most one `answer-judged`), a side that is not `a` or `b`, or a step or a
	 * match id that is not one. The answers were judged by the server; the
	 * authority only counts, so a step adds at most one puzzle solved. Answered with `solved-changed` when a right answer of
	 * the player's was among them, else with nothing.
	 */
	| {
			type: 'match-answers';
			match: string;
			step: number;
			side: MatchSide;
			events: readonly MatchEvent[];
	  }
	/**
	 * Another player is in the world with this one: the client saw them
	 * there (`presence`). The first time earns Social animal ([[PRODUCT]] §4
	 * "Badges"), and nothing else in the game changes. In any mode while a
	 * game is under way. Who is where is the server's to say, so the
	 * authority takes the client's word for it, as for a match's answers.
	 * Answered with `badges-changed` when it earns the badge, else with nothing.
	 */
	| { type: 'met-player' }
	/**
	 * What the players cleared in this land and world, as the server says:
	 * `live`, somebody just now; else at some time before. In any mode, since the world goes on round a battle.
	 * For another land or world (one just left) it is nothing. It only ever
	 * clears tiles: none comes back. Answered with `others-cleared` when the world
	 * changed, else with nothing.
	 */
	| {
			type: 'share-clearings';
			land: LandId;
			world: number;
			cleared: readonly string[];
			live: boolean;
	  }
	/** At a treasure chest: an answer to its puzzle, or `leave`. Answered with `chest-visit-updated` or `chest-visit-ended`. */
	| { type: 'chest'; intent: ChestIntent }
	/**
	 * The host's word on a `chest-claim`, or on a chest opened offline
	 * (`chestsOwed`): `yours`, this kid was first; `taken`, somebody else was
	 * (`by`, their name when it is known); `none`, there was nobody to ask, so
	 * the chest opens and the server is told later. In any mode.
	 */
	| { type: 'chest-word'; chest: ChestRef; word: 'yours' | 'taken' | 'none'; by?: string }
	/**
	 * Treasure chests opened in this land and world, as the server says, in
	 * `WorldEdits`' text form (`by`: who opened one just now, when known). A kid
	 * at one of these has lost it. None comes back. In any mode. For another
	 * land or world it is nothing. Answered with `chests-changed` when any went.
	 */
	| {
			type: 'share-chests';
			land: LandId;
			world: number;
			opened: readonly string[];
			by?: string;
	  }
	/**
	 * The day it is on the kid's own calendar, `YYYY-MM-DD`: the host tells
	 * it before the game starts and again whenever the date turns, so the
	 * authority reads no clock and a session replays from its intents. A
	 * puzzle solved on a day later than the last one counted is one more day
	 * played ([[PRODUCT]] §4 "Badges"). In any mode, a game under way or not.
	 * Answered with nothing: a day alone changes nothing a kid sees.
	 */
	| { type: 'day'; day: string };

export type GameEvent =
	/**
	 * The game starts, or starts over: a new game, or one picked up from a
	 * save. Carries the facing too, so a restored player looks the way they
	 * did, the tokens and items, the puzzles solved (`solved`) and the puzzle
	 * record (`puzzles`), and the animal
	 * book's species seen, caught, set free and told about by the druid (`seen`, `caught`, `freed`, `told`). A `battle-started` follows when the save
	 * was taken mid-battle. `newGame` tells the two apart: true for a game
	 * that begins here (a starter just picked, or a throwaway game), false for
	 * one picked up. `world` is the world number the player is in, `land` the
	 * land (`unlocked`: the lands unlocked, `unlockLands`), and `seed` its
	 * generator seed (`landSeed(land, world)`), `home` the world the game began
	 * in, `name` the player's name (null until chosen). `edits` are the tiles
	 * the player has cleared in `world`, in `WorldEdits`' text form: the world
	 * is the seed's, as they left it. `badges` are the badges earned, by id, in
	 * the order earned, and `counts` each ladder's number (`badgeCounts`), as
	 * `badges-changed` has them; a game picked up is given, quietly, every
	 * badge it holds and had no badge for yet (a game from before badges, or
	 * a family a newer build added), and `found` says how many: the client
	 * says so once, without a celebration for each. A new game's badges come
	 * after it, in a `badges-changed`. `skins` are the skins the kid owns and
	 * `outfit` what the trainer wears, as `wardrobe-changed` has them, and
	 * `quest` the druid's quest, as `quest-changed` has it.
	 * `chart` is what the map has charted of `world` (`Chart`'s text form):
	 * empty without the land's map, and before it charted anything.
	 */
	| {
			type: 'welcome';
			playerId: string;
			name: string | null;
			world: number;
			land: LandId;
			unlocked: string[];
			home: number;
			seed: number;
			pos: GridPos;
			facing: Direction;
			party: AnimalInstance[];
			tokens: number;
			items: string[];
			solved: number;
			puzzles: PuzzleRecord;
			seen: string[];
			caught: string[];
			freed: string[];
			told: string[];
			newGame: boolean;
			edits: string[];
			chestsGone: string[];
			badges: string[];
			counts: BadgeCounts;
			found: number;
			skins: string[];
			outfit: Outfit;
			quest: Quest | null;
			chart: string[];
	  }
	/**
	 * The kid turned to a treasure chest (`interact`): its puzzle, and the
	 * chances left. `visit` numbers it; the events after it carry the same.
	 */
	| { type: 'chest-visit-started'; visit: number; state: ChestState }
	/** An answer was judged at the chest: `events`, and the state after them. */
	| { type: 'chest-visit-updated'; visit: number; events: ChestEvent[]; state: ChestState }
	/**
	 * The visit is over. `left`: put away, the chest and the chances still
	 * there. `gone`: three wrong answers, and it is gone for this kid. `opened`:
	 * it is theirs; a `skin-won` came just before, or, for a kid who owns every
	 * skin, `tokens` (with a `belongings-changed`). `taken`: somebody else was
	 * first (`by`, their name when it is known).
	 */
	| { type: 'chest-visit-ended'; visit: number; how: 'left' | 'gone' }
	| { type: 'chest-visit-ended'; visit: number; how: 'opened'; tokens?: number }
	| { type: 'chest-visit-ended'; visit: number; how: 'taken'; by?: string }
	/** The kid solved `chest`: the host asks the server who was first, and answers with `chest-word`. */
	| { type: 'chest-claim'; chest: ChestRef }
	/** The chests no longer standing in this world for this kid, all of them, as `"x,y"` (`WorldEdits.withChests`). */
	| { type: 'chests-changed'; playerId: string; gone: string[] }
	/** `new-game` was refused, and nothing started: why, as a code. */
	| { type: 'new-game-refused'; reason: NewGameRejection }
	/** The player has a name now (`choose-name`): the name as `checkName` keeps it. */
	| { type: 'name-chosen'; playerId: string; name: string }
	/** `choose-name` was refused, and the name is as it was: why, as a code the client words kindly. */
	| { type: 'name-refused'; reason: NameRejection }
	/**
	 * The player went to another world (`travel`), or flew to another land
	 * (a `doctor` intent whose fare was paid: `flew`): the place left is
	 * remembered, and this is the place reached, in `welcome`'s terms: its
	 * world number, land and seed, where they stand and face, and the tiles
	 * they cleared there. Put the player on `pos` without a tween and draw the
	 * new world. `firstVisit`: they had not been there (or it was forgotten):
	 * after `travel` they stand at its spawn; after a flight they come down at
	 * a tent either way (`tentArrival`). Across world numbers the party,
	 * tokens and items travel unchanged; to another land, that land's own
	 * follow at once (`party-changed`, `belongings-changed`), and
	 * `starter-wanted` when it has none of the player's animals yet. `chart`
	 * is what the map has charted of the world reached, as `welcome`'s.
	 */
	| {
			type: 'travelled';
			playerId: string;
			world: number;
			land: LandId;
			seed: number;
			pos: GridPos;
			facing: Direction;
			edits: string[];
			chestsGone: string[];
			firstVisit: boolean;
			chart: string[];
	  }
	/** `travel` went nowhere: why, as a code. */
	| { type: 'travel-refused'; reason: TravelRejection }
	/**
	 * The player is in `land` with no animal of theirs there (`needsStarter`):
	 * they pick one of `starters` (`pick-starter`). Until they do, they stay
	 * beside the druid they came down at: nothing walks, flies or
	 * travels, and the druid still talks (a flight back included).
	 * Sent after the flight's `travelled`, and after `welcome` for a game
	 * saved while waiting.
	 */
	| { type: 'starter-wanted'; land: LandId; starters: string[] }
	/** `pick-starter` was refused, and nothing changed: why, as a code (`not-wanted`: no pick is waited for). */
	| { type: 'starter-refused'; reason: 'not-wanted' | 'not-a-starter' | 'not-text' }
	/**
	 * The lands unlocked grew (`unlockLands`): the kid caught the last kind
	 * a land asks for (`opensAt`). The whole list, in unlock order. Sent right after the
	 * `book-changed` that did it.
	 */
	| { type: 'unlocked-changed'; unlocked: string[] }
	/** The player left the game for the title (`leave-game`). No game is under way now. */
	| { type: 'game-left' }
	/**
	 * A `move` went: to `pos`, the way `dir` points. On the ice it slid
	 * (`moveFrom`): `tiles` says how many tiles it went in a straight line,
	 * every one of them a step, the last `pos`; absent, one. The client slides
	 * the trainer over them; the authority already stands at the end.
	 */
	/**
	 * On skis (`skiMove`, `coast`) `speeds` gives the speed level each tile
	 * was crossed at, 0 a walk to `TOP`, for the screen to pace them; `coast`
	 * marks the glide after the arrow was let go.
	 *
	 * In the Desert the tiles of a move can go down a dune's steep side or over
	 * a pair of geysers (`travel`), which the client reads from their kinds.
	 * What it can't read there is told: `board`, the slide ran on past the
	 * foot on the sandboard (`boardOn`); `jump`, the buggy left the crest and
	 * flew from there to `pos` (`buggyMove`).
	 */
	| {
			type: 'player-moved';
			playerId: string;
			pos: GridPos;
			dir: Direction;
			tiles?: number;
			speeds?: number[];
			coast?: true;
			board?: true;
			jump?: true;
	  }
	| { type: 'player-blocked'; playerId: string; dir: Direction }
	/**
	 * The kid walked into a cactus without the gloves (right after the
	 * `player-blocked`): their lead, `animalId`, lost `lost` HP and has `hp`
	 * left, never under 1 (`prickAhead`). Once until they move on. A
	 * `party-changed` follows.
	 */
	| { type: 'cactus-pricked'; playerId: string; animalId: string; lost: number; hp: number }
	/** The kid came to stand on quicksand, however they got there: it takes `tugs` moves to come free. */
	| { type: 'sank'; playerId: string; tugs: number }
	/**
	 * A `move` while the quicksand held them: a tug the way `dir` points and no
	 * step. `left` more free them; at 0 the next `move` goes. `carrier`: the
	 * lead, big enough to carry a kid, that pulled them out at once.
	 */
	| { type: 'sand-tugged'; playerId: string; dir: Direction; left: number; carrier?: string }
	/**
	 * The map charted more of the world the player is in (`Chart.around`): a
	 * move, a placing, a tile flown or a landing took them near cells not yet
	 * charted, or they just bought the land's map. `cells` holds every chunk
	 * that grew, each with its whole mask, in `Chart`'s text form: the chart
	 * now is the one before `with(cells)`. With `whole`, the save's budget cut
	 * the chart back round the player (`fitCharts`): `cells` is all of it,
	 * and it replaces the one before. Only with the land's map.
	 */
	| { type: 'charted'; playerId: string; cells: string[]; whole?: true }
	/**
	 * The player was put on a tile without walking there: `go-to` put them
	 * beside another player (`arrivalSpot`), facing `dir`, towards them. It can
	 * be hundreds of tiles away, so there is nothing to tween: the client shows
	 * them there at once, with a poof. No step was taken, so nothing was rolled.
	 */
	| { type: 'player-placed'; playerId: string; pos: GridPos; dir: Direction }
	/**
	 * `go-to` found nowhere near that spot the player could stand and walk on
	 * from (`arrivalSpot` is null): out at sea without a boat, say. Nothing
	 * changed; the client says so in its own words.
	 */
	| { type: 'go-to-refused'; reason: 'no-room' }
	| { type: 'battle-started'; state: BattleState }
	/**
	 * One battle intent was applied. `events` is what happened, in order, and
	 * `state` is the battle after all of them; animate the events, then show
	 * the state. When the last event is `ended`, a `battle-ended` follows.
	 */
	| { type: 'battle-updated'; state: BattleState; events: readonly BattleEvent[] }
	| { type: 'battle-ended'; state: BattleState }
	/**
	 * The party changed outside a battle turn: HP written back after a battle
	 * (a lost one too: tired where it was fought, or looked after by a doctor
	 * who came, `knockOut`), a caught animal joining, animals healed at the
	 * doctor or gone home from there (sent at once, mid-visit). Always the
	 * whole party, in order.
	 */
	| { type: 'party-changed'; party: AnimalInstance[] }
	/**
	 * The player's tokens or items changed: the doctor gave tokens for animals
	 * helped home, or the shop sold an item (sent at once, mid-visit). Always
	 * both, whole.
	 */
	| { type: 'belongings-changed'; tokens: number; items: string[] }
	/**
	 * The kid won skin `skin` (`giveSkin`): theirs for good, and the trainer
	 * wears it now, and with a set's last piece the whole set. `from` says what gave it. `skins` (every skin owned, in the
	 * order won) and `outfit` (what the trainer wears, by slot) are both whole,
	 * after it; no `wardrobe-changed` comes beside it. Never sent for a skin
	 * owned already. A client celebrates it on a card of its own, but for one
	 * from `calendar` or `holiday` (a holiday's door), which the druid's card shows.
	 */
	| { type: 'skin-won'; skin: string; from: SkinSource; skins: string[]; outfit: Outfit }
	/**
	 * What the trainer wears (`outfit`, by slot) changed: a `wear`. `skins`,
	 * the skins owned in the order won, comes with it. Always both, whole.
	 */
	| { type: 'wardrobe-changed'; skins: string[]; outfit: Outfit }
	/**
	 * The druid's quest (`doctor/quest.ts`) is `quest` now: taken, a right
	 * answer of its kind counted (`answered`), done (`got` is `need`: the
	 * skin's own events follow), or with another skin to win, the kid having
	 * won its own somewhere else. Null when every skin is won. Sent at the end
	 * of the intent that did it.
	 */
	| { type: 'quest-changed'; quest: Quest | null; answered: boolean }
	/**
	 * The player solved a puzzle: an answer was judged right (`countSolved`),
	 * in a battle, at the doctor or in a friendly match. `solved` is the whole
	 * count now. Sent right after the event that judged it; never for a wrong answer.
	 */
	| { type: 'solved-changed'; solved: number }
	/**
	 * An answer was judged, right or wrong (`recordAnswers`), in a battle, at
	 * the doctor or in a friendly match: `puzzles` is the whole record now.
	 * Sent right after the event that judged it.
	 */
	| { type: 'puzzles-changed'; puzzles: PuzzleRecord }
	/**
	 * The animal book grew (`animals/book.ts`): a wild battle started against
	 * a species never seen before, a leash throw caught one never caught
	 * before, a hand-over at the druid's set free one never set free
	 * before, or the druid told about one he had not told about last (a
	 * friendly match never changes it). Always all four lists, whole, each
	 * in the order first met, but `told` in the order last told. Sent right after the event that
	 * showed it; never when nothing is new.
	 */
	| { type: 'book-changed'; seen: string[]; caught: string[]; freed: string[]; told: string[] }
	/**
	 * The badges ([[PRODUCT]] §4 "Badges"): `badges` every one earned, by id,
	 * in the order earned (an id this build lacks kept as it is); `fresh` the
	 * ones this intent earned, in the catalogue's order, for the client to
	 * celebrate; `counts` each ladder's number now (`badgeCounts`), for the
	 * badges page's progress. Sent at the end of an intent that earned a
	 * badge or changed a count but the steps walked: those change on every
	 * step, so they ride along with the next one, and a walk is not told
	 * twice. A badge is never taken back.
	 */
	| { type: 'badges-changed'; badges: string[]; fresh: string[]; counts: BadgeCounts }
	/**
	 * Something to say on the message line, as a copy key and its values; the
	 * client words it in the language on screen. Never a finished sentence.
	 */
	| { type: 'message'; line: Line }
	/**
	 * `interact` found nothing to talk to: no tent in front of the player, as
	 * the authority saw them, and no tree or rock to clear. Nothing changed;
	 * the client may say how to find a doctor, in its own words.
	 */
	| { type: 'nothing-to-interact'; playerId: string }
	/**
	 * `interact` while facing a tent opened a visit. Walking waits until
	 * `doctor-visit-ended`. `visit` tells visits apart (a `DoctorState` starts
	 * its `step` at 0 every time): every event of one visit carries the same
	 * one, and a later visit a different one.
	 */
	| { type: 'doctor-visit-started'; visit: number; state: DoctorState }
	/**
	 * One doctor intent was applied. As with `battle-updated`: animate `events`
	 * in order, then show `state`. When the last event is `ended`, a
	 * `doctor-visit-ended` follows.
	 */
	| {
			type: 'doctor-visit-updated';
			visit: number;
			state: DoctorState;
			events: readonly DoctorEvent[];
	  }
	/** `state.party` is the party after the visit. */
	| { type: 'doctor-visit-ended'; visit: number; state: DoctorState }
	/**
	 * One party intent was applied. `events` says what happened (`reordered`,
	 * `renamed`, or `rejected`, when the party is unchanged) and `party` is the
	 * whole party after it, in order.
	 */
	| { type: 'party-edited'; party: AnimalInstance[]; events: readonly PartyEvent[] }
	/**
	 * `interact` cleared the tile the player faces (`clearTile`): the tree at
	 * `pos` chopped down with the axe, the rock broken with the pickaxe, or
	 * the ice block broken with the ice pick, the cactus pulled up with the
	 * gloves, or what was buried dug up with the shovel (`dug-up` follows). It is plain ground from now on,
	 * or what the block stood on (`clearedTile`). `regrown` are the chunks whose cleared
	 * tiles grew back to keep the save small (far away, and nearly always
	 * none). Apply both to the world on screen (`WorldEdits.with`, `without`).
	 */
	| {
			type: 'tile-cleared';
			playerId: string;
			pos: GridPos;
			was: ClearableKind;
			tool: ItemId;
			regrown: ChunkRef[];
	  }
	/**
	 * What the shovel dug up at `pos` (`findAt`): opals, theirs at once (a
	 * `belongings-changed` follows), or an animal, whose battle follows
	 * (`battle-started`); with nobody in the team able to fight, it only ran
	 * off (`ranOff`).
	 */
	| { type: 'dug-up'; playerId: string; pos: GridPos; find: Find; ranOff?: true }
	/**
	 * Others changed the world the player is in: in each of `chunks`, exactly
	 * the tiles of `cleared` (`WorldEdits`' text form) are cleared now, the
	 * player's own among them. `live`: somebody did it this moment.
	 */
	| {
			type: 'others-cleared';
			playerId: string;
			chunks: ChunkRef[];
			cleared: string[];
			live: boolean;
	  }
	/**
	 * `interact` while facing something to clear (`ClearableKind`) without the
	 * tool it takes, or a fishing hole (`hole`) without the fishing rod. Nothing
	 * changed; the client may say that the doctor sells one.
	 */
	| { type: 'tool-needed'; playerId: string; kind: ClearableKind | 'hole'; tool: ItemId }
	/**
	 * `interact` facing the fishing hole at `hole` with the fishing rod: a line
	 * was cast into it (`castLine`), a step of the count. `bite`: an animal of
	 * `speciesId` bit, and its battle in the water follows (`battle-started`);
	 * `nothing`: nothing bit this time; `no-swimmer`: nobody in the team can
	 * swim, so nothing bites (nothing was drawn).
	 */
	| {
			type: 'line-cast';
			playerId: string;
			hole: GridPos;
			outcome: 'bite' | 'nothing' | 'no-swimmer';
			speciesId?: string;
	  }
	/**
	 * `take-off`: the player is up in the air over `from`, gliding `dir` (the
	 * way they face), and will come down at most `reach` tiles out. Nothing
	 * but `glide` and `land` is taken until `landed`. `traits`: what the skin
	 * powers worn now change for the whole flight (its pace, for the screen).
	 */
	| {
			type: 'took-off';
			playerId: string;
			from: GridPos;
			dir: Direction;
			reach: number;
			traits: Traits;
	  }
	/** `take-off` was refused, and nothing changed: why, as a code the client words kindly. */
	| { type: 'take-off-refused'; playerId: string; reason: TakeOffRejection }
	/**
	 * `glide`: the player is over `pos` now, `flown` tiles out, one tile on.
	 * Each tile flown is a step. Nothing on the ground notices a kid up in the
	 * air; a bird may (`bird-follows`).
	 */
	| { type: 'glided'; playerId: string; pos: GridPos; flown: number }
	/**
	 * Up in the air, a wild bird of `speciesId` noticed the glider over `pos`,
	 * `flown` tiles out, and follows it down: the battle in the air starts as
	 * the player lands (`battle-started`, right after `landed`). At most one
	 * bird follows a flight, and only a team with a bird standing is noticed.
	 * When the tile is the one the flight lands on, the bird swoops in there.
	 */
	| { type: 'bird-follows'; playerId: string; speciesId: string; pos: GridPos; flown: number }
	/**
	 * The flight came down on `pos`, `flown` tiles from where it took off (the
	 * kid let go, or it reached its reach): a tile they can stand on, the
	 * ground, or the water in the boat. A `tile-cleared` follows when they came
	 * down on a tree or a rock their tool clears, and a `battle-started` when a
	 * bird followed them down (`bird-follows`): the landing always comes
	 * first. The player walks on from here, facing the way they flew.
	 */
	| { type: 'landed'; playerId: string; pos: GridPos; dir: Direction; flown: number };

export interface Authority {
	dispatch(intent: Intent): void;
	subscribe(listener: (event: GameEvent) => void): () => void;
}
