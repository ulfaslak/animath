import { BIOME_POLE, type Biome } from '../animals/types.js';
import type { LandId } from '../lands/ids.js';

/**
 * Which land each biome is in (#192), beside the pole The Arctic's are on
 * (`BIOME_POLE`): a leaf module, so the encounter rules can keep the animals
 * of each land, and of each pole, to their own place without reading the
 * land registry.
 */

const LANDS: Record<Biome, LandId> = {
	meadow: 'nordland',
	forest: 'nordland',
	river: 'nordland',
	mountain: 'nordland',
	sea: 'nordland',
	tundra: 'arctic',
	taiga: 'arctic',
	fell: 'arctic',
	'bird-cliffs': 'arctic',
	'frozen-lake': 'arctic',
	'arctic-ice': 'arctic',
	'arctic-ocean': 'arctic',
	'ice-sheet': 'arctic',
	rookery: 'arctic',
	'antarctic-ice': 'arctic',
	'southern-ocean': 'arctic',
	dunes: 'desert',
	outback: 'desert',
	canyon: 'desert',
	oasis: 'desert',
	'salt-pan': 'desert',
	'lava-field': 'desert'
};

/** Where in a biome wild animals are met. A biome can have any of them, or several. */
export interface BiomeWilds {
	/** On land, on its encounter tiles: tall grass (the river's reeds too), deep snow or scrub. */
	grass: boolean;
	/** From the boat, on deep water. */
	sea: boolean;
	/** Through a fishing hole in its ice, where the animals of the water alone under it bite. */
	holes: boolean;
}

const GRASS: BiomeWilds = { grass: true, sea: false, holes: false };
const SEA: BiomeWilds = { grass: false, sea: true, holes: false };
const SEA_ICE: BiomeWilds = { grass: true, sea: false, holes: true };

/** Where in each biome wild animals are met: what the druid's tips name (`meetingPlaces`). */
export const BIOME_WILDS: Readonly<Record<Biome, BiomeWilds>> = {
	meadow: GRASS,
	forest: GRASS,
	river: GRASS,
	mountain: GRASS,
	sea: SEA,
	tundra: GRASS,
	taiga: GRASS,
	fell: GRASS,
	'bird-cliffs': GRASS,
	// No encounter tile on a frozen lake: its drifts are plain snow.
	'frozen-lake': { grass: false, sea: false, holes: true },
	'arctic-ice': SEA_ICE,
	'arctic-ocean': SEA,
	'ice-sheet': GRASS,
	rookery: GRASS,
	'antarctic-ice': SEA_ICE,
	'southern-ocean': SEA,
	// Scrub grows in every one of the Desert's, and its pools have no deep water.
	dunes: GRASS,
	outback: GRASS,
	canyon: GRASS,
	oasis: GRASS,
	'salt-pan': GRASS,
	'lava-field': GRASS
};

/** The land `biome` is in. */
export function biomeLand(biome: Biome): LandId {
	return LANDS[biome];
}

/**
 * Whether two biomes are one place for the animals that visit: the same
 * land, and in The Arctic the same pole. A visitor comes only from its own
 * place (`encounters.ts`): a puffin never visits the Antarctic's sky.
 */
export function samePlace(a: Biome, b: Biome): boolean {
	return biomeLand(a) === biomeLand(b) && BIOME_POLE[a] === BIOME_POLE[b];
}
