import { hasItem } from '../items/catalog.js';
import { LAND_IDS, type LandId } from '../lands/ids.js';
import { ARCTIC_ANIMALS } from './arctic.js';
import { DESERT_ANIMALS } from './desert/index.js';
import { NORDLAND_ANIMALS } from './nordland.js';
import type { AnimalSpec, Biome, Realm } from './types.js';

/**
 * Each land's species, a file per land (`nordland.ts`, `arctic.ts`, and `desert/`, a file per wave), in the
 * order the land's tab of the animal book lists them (`LandSpec.species`).
 * Ordering of `attacks` matters: index 1 is weakest.
 * Species and attacks have ids, never names: what a player calls them is in
 * the client's copy files (`species.<id>.name`, `species.<id>.attacks.<id>`).
 * Where each one lives — its biomes, its realms and the ground it favours —
 * is [[PRODUCT]] §4 "Wild encounters", with a reason for each.
 */
export const LAND_ANIMALS: Readonly<Record<LandId, readonly AnimalSpec[]>> = {
	nordland: NORDLAND_ANIMALS,
	arctic: ARCTIC_ANIMALS,
	desert: DESERT_ANIMALS
};

/** The species catalog: every land's species, in the order the lands unlock. */
export const ANIMALS: readonly AnimalSpec[] = LAND_IDS.flatMap((land) => LAND_ANIMALS[land]);

const BY_ID = new Map(ANIMALS.map((a) => [a.id, a]));

export function getAnimal(id: string): AnimalSpec {
	const spec = BY_ID.get(id);
	if (!spec) throw new Error(`Unknown animal: ${id}`);
	return spec;
}

/**
 * Whether an animal of this species can fight where a battle is, in
 * `realm`: its realms include it. On land every land and amphibious animal
 * can; out on the water, in the boat, only the ones that swim, the
 * amphibious and the sea animals. The human's rule: "you can't fight on
 * water unless you have an amphibious animal". Up in the air, after a bird
 * followed the glider down, only the ones that fly: the birds.
 */
export function canFightIn(speciesId: string, realm: Realm): boolean {
	return getAnimal(speciesId).realms.includes(realm);
}

/**
 * Whether an animal of this species carries this owner on land: they have
 * the harness, or the Desert's saddle, and it is big enough to carry a kid ([[PRODUCT]] §4 "World",
 * riding). Only on land: the caller asks it only there, never out on the
 * water, where the boat carries the kid, nor up in the air.
 */
export function canRide(owner: { readonly items: readonly string[] }, speciesId: string): boolean {
	const seat = hasItem(owner, 'harness') || hasItem(owner, 'saddle');
	return seat && getAnimal(speciesId).carries === true;
}

/**
 * Whether an animal of this species pulls this owner's dog sled on land: they
 * have the sled, and it is one that could pull one in nature (`pulls`: the
 * reindeer, the Arctic wolf). A look only, as riding is: the caller asks it
 * only on land.
 */
export function canPull(owner: { readonly items: readonly string[] }, speciesId: string): boolean {
	return hasItem(owner, 'sled') && getAnimal(speciesId).pulls === true;
}

/**
 * The biomes whose sky a species flies over, where it may notice a kid on
 * the glider: none for an animal that does not fly, and for a bird its
 * `skies`, or where it lives when it names none.
 */
export function skiesOf(spec: AnimalSpec): readonly Biome[] {
	if (!spec.realms.includes('air')) return [];
	return spec.skies ?? spec.habitats;
}
