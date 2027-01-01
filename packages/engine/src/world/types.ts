import type { Biome, Realm } from '../animals/types.js';
import type { LandId } from '../lands/ids.js';

export const CHUNK_SIZE = 16;

/**
 * Deep water is water whose every tile within this many tiles, diagonals
 * included, is water too: the 5×5 square round it. So the shallows along
 * every shore are at least two tiles wide, a river narrower than five tiles
 * has no deep water, and deep water is at least three steps from any land.
 */
export const DEEP_WATER_MARGIN = 2;

/**
 * What a tile is. `water` is the shallows along every shore; `deepwater` is
 * water with water all round it, `DEEP_WATER_MARGIN` tiles out (the middle
 * of a lake, the sea biome). Both are the player's only with a boat.
 *
 * The Arctic's own (#191; `world/arctic.ts`): `snow`, its plain ground;
 * `deepsnow`, its tall grass, where animals hide; `ice`, a frozen lake or
 * the sea ice over the water, where a step slides on (`world/slide.ts`);
 * `iceblock`, a block of ice that stops a walk, a boat and a slide alike,
 * standing on snow, on the ice or out in the water (`Tile.under`); and
 * `hole`, a fishing hole in the ice, which a kid faces and never steps into.
 *
 * The Desert's are eight more: `bare`, its plain ground (sand, red earth, salt
 * or black rock, by biome); `scrub`, its tall grass, where animals hide;
 * `slip`, a dune's steep side, and `vent`, a geyser's hole, which nobody
 * stands on; `quicksand`, ground that can be stood on; `cactus` and `lava`,
 * which stop a walk; and `buried`, ground with something sticking up from it.
 *
 * `chest`, a treasure chest, is no tile of any seeded world: only a player's
 * overlay shows one (`WorldEdits.withChests`), on plain ground, solid as a tent.
 */
export type TileKind =
	| 'grass'
	| 'tallgrass'
	| 'sand'
	| 'water'
	| 'deepwater'
	| 'rock'
	| 'tree'
	| 'tent'
	| 'snow'
	| 'deepsnow'
	| 'ice'
	| 'iceblock'
	| 'hole'
	| 'bare'
	| 'scrub'
	| 'slip'
	| 'quicksand'
	| 'cactus'
	| 'lava'
	| 'vent'
	| 'buried'
	| 'chest';

/** What an ice block stands on: snow on land, the ice of a lake or the sea, or open water. */
export type IceBlockGround = 'snow' | 'ice' | 'water';

/**
 * The tiles a tool can clear: a tree (the axe, The Arctic's arctic axe), a
 * rock (the pickaxe) and an ice block (the ice pick); in the Desert a cactus
 * (the gloves) and something buried (the shovel: `world/digging.ts`). See
 * `world/edits.ts`.
 */
export type ClearableKind = 'tree' | 'rock' | 'iceblock' | 'cactus' | 'buried';

export interface Tile {
	kind: TileKind;
	biome: Biome;
	/** Ground height in tile units; water, shallow or deep, is 0, hills rise above. Purely visual for now. */
	height: number;
	/**
	 * What a tool took from this tile: a tree chopped down, a rock or an ice
	 * block broken, a cactus pulled up or something dug up (`world/edits.ts`).
	 * All but the ice block leave plain ground (`PLAIN_GROUND`); an ice block what it stood on (`under`).
	 * This says what the renderer draws there: a stump, gravel, a few chips of
	 * ice. Absent on every tile of the seeded world itself.
	 */
	cleared?: ClearableKind;
	/**
	 * What an ice block (`iceblock`) stands on, so the renderer draws it there
	 * and the ice pick knows what it leaves: snow, a fishing hole in the ice, or
	 * water. On a block broken (`cleared: 'iceblock'`), what it stood on, still.
	 * Absent on every other tile.
	 */
	under?: IceBlockGround;
	/** The Desert's trail from tent to tent crosses this tile: plain ground, drawn trodden. */
	trail?: true;
}

export interface Chunk {
	cx: number;
	cy: number;
	/** Row-major, `CHUNK_SIZE × CHUNK_SIZE`; index = y * CHUNK_SIZE + x. */
	tiles: Tile[];
}

/**
 * Ground a player can stand on, on foot. A doctor's tent is solid: the
 * player talks to the doctor from the tile beside it (see `world/tents.ts`),
 * never inside it. Water takes a boat (`isPassable`).
 */
export function isWalkable(kind: TileKind): boolean {
	return (
		kind === 'grass' ||
		kind === 'tallgrass' ||
		kind === 'sand' ||
		kind === 'snow' ||
		kind === 'deepsnow' ||
		kind === 'ice' ||
		kind === 'bare' ||
		kind === 'scrub' ||
		kind === 'quicksand' ||
		kind === 'buried'
	);
}

/**
 * Each land's plain ground, nothing growing on it: Nordland's grass, The
 * Arctic's snow and the Desert's bare ground. What a spawn and a chest stand on, and what a tool leaves
 * where it cleared a tree or a rock (`clearedTile`). Land by land, since one
 * land's plain ground may be another's river bank (Nordland's `sand`), and a
 * kind added to Nordland's would move its spawns and chests.
 */
export const PLAIN_GROUND: Readonly<Record<LandId, TileKind>> = {
	nordland: 'grass',
	arctic: 'snow',
	desert: 'bare'
};

/** Whether a tile of this kind is the plain ground of `land`. */
export function isPlainGround(land: LandId, kind: TileKind): boolean {
	return kind === PLAIN_GROUND[land];
}

/** Ice a step slides on: a frozen lake or the sea ice (`world/slide.ts`). */
export function isIce(kind: TileKind): boolean {
	return kind === 'ice';
}

/** Water, shallow or deep. */
export function isWater(kind: TileKind): boolean {
	return kind === 'water' || kind === 'deepwater';
}

/** Where a player standing on a tile of this kind is: out on the water, or on land. */
export function tileRealm(kind: TileKind): Realm {
	return isWater(kind) ? 'water' : 'land';
}

/** What the player carries that changes where they can go: `gearOf` reads it off what they own. */
export interface Gear {
	/** The boat: water, shallow and deep, is theirs to sail. */
	readonly boat: boolean;
}

/** Gear of a player who owns nothing that changes where they go. */
export const NO_GEAR: Gear = { boat: false };

/**
 * Where a player with `gear` can go: walkable ground on foot, and with the
 * boat the water too. The one check behind every move, and behind where a
 * saved player may stand and the way to the nearest doctor.
 */
export function isPassable(kind: TileKind, gear: Gear = NO_GEAR): boolean {
	return isWalkable(kind) || (gear.boat && isWater(kind));
}

/**
 * Where an encounter on a tile of this kind happens, or null where none can:
 * tall grass (the river's reeds included) is land, and deep water, out in the
 * sea, is water, where only the species living in that realm come out. The
 * shallows along a shore are nobody's: crossing a river starts no battle.
 */
export function encounterRealm(kind: TileKind): Realm | null {
	// The Arctic's deep snow is its tall grass, and the Desert's scrub its; the ice, sliding by,
	// starts nothing.
	if (kind === 'tallgrass' || kind === 'deepsnow' || kind === 'scrub') return 'land';
	return kind === 'deepwater' ? 'water' : null;
}

/** Tiles where wild animals may appear. */
export function isEncounterTile(kind: TileKind): boolean {
	return encounterRealm(kind) !== null;
}

export interface GridPos {
	x: number;
	y: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

export function step(pos: GridPos, dir: Direction): GridPos {
	switch (dir) {
		case 'up':
			return { x: pos.x, y: pos.y - 1 };
		case 'down':
			return { x: pos.x, y: pos.y + 1 };
		case 'left':
			return { x: pos.x - 1, y: pos.y };
		case 'right':
			return { x: pos.x + 1, y: pos.y };
	}
}
