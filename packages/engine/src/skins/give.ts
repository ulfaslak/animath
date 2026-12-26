import { getSkin, type Outfit } from './catalog.js';
import { putOnSet, setCompletedBy } from './sets.js';

/** Where a skin was won: behind a door of the Christmas calendar or a holiday's, or from a source away from the druid's card. */
export type SkinSource = 'calendar' | 'chest' | 'quest' | 'animal' | 'holiday';

/** What a kid owns (`skins`, in the order won) and what the trainer wears (`outfit`, by slot). */
export interface Wardrobe {
	readonly skins: readonly string[];
	readonly outfit: Outfit;
}

/**
 * Give skin `id`: the kid owns it from now on, last in the order won, and the
 * trainer puts it on at once, in its slot. The one way a skin is given,
 * whatever gave it. A set's last piece puts the whole set on with it, so its
 * effect shows at once. Null, and nothing changes, when the kid owns it already
 * or this build has no such skin. `wardrobe` is never changed.
 */
export function giveSkin(
	wardrobe: Wardrobe,
	id: string
): { skins: string[]; outfit: Record<string, string> } | null {
	const won = getSkin(id);
	if (won === undefined || wardrobe.skins.includes(id)) return null;
	const skins = [...wardrobe.skins, id];
	const set = setCompletedBy(id, skins);
	const outfit = set ? putOnSet(wardrobe.outfit, set) : { ...wardrobe.outfit, [won.slot]: id };
	return { skins, outfit };
}
