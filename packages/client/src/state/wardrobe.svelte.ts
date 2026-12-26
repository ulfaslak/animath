import { SKINS, SKIN_SETS, SKIN_SLOTS, type SkinSet, type SkinSlot } from '@mathgame/engine';

/**
 * The Skins page's order ([[UI_SPEC]] § Pause menu, "Skins"): the skins a
 * kid owns that this build draws, slot by slot in `SKIN_SLOTS`' order, each
 * slot's in the library's order, so a skin keeps its place however it was won.
 */
export function wardrobeOrder(owned: readonly string[]): { id: string; slot: SkinSlot }[] {
	const have = new Set(owned);
	return SKIN_SLOTS.flatMap((slot) =>
		SKINS.filter((s) => s.slot === slot && have.has(s.id)).map((s) => ({ id: s.id, slot }))
	);
}

/** A set the kid has a piece of, and the pieces of it they have, in its own order. */
export interface StartedSet {
	readonly set: SkinSet;
	readonly have: readonly string[];
}

/**
 * The sets with a piece won, in the library's order. A set with none stays
 * out of the page altogether: it is still a surprise.
 */
export function startedSets(owned: readonly string[]): StartedSet[] {
	const own = new Set(owned);
	return SKIN_SETS.map((set) => ({ set, have: set.pieces.filter((p) => own.has(p)) })).filter(
		(s) => s.have.length > 0
	);
}

/** One place on the Skins page: a set, or a skin in its slot. */
export type WardrobeTile =
	| ({ readonly kind: 'set' } & StartedSet)
	| { readonly kind: 'skin'; readonly id: string; readonly slot: SkinSlot };

/** Everything the page lays out, in order: the sets first, then the skins slot by slot. */
export function wardrobeTiles(owned: readonly string[]): WardrobeTile[] {
	return [
		...startedSets(owned).map((s) => ({ kind: 'set' as const, ...s })),
		...wardrobeOrder(owned).map((s) => ({ kind: 'skin' as const, ...s }))
	];
}

/**
 * A set's picture in `SkinPictures`: the trainer in the pieces won and no
 * other, so a missing one never shows.
 */
export function setPictureKey({ set, have }: StartedSet): string {
	return `set:${set.id}:${have.join('+')}`;
}

/**
 * The page's rows, `columns` tiles to a row at most, the sets and then each
 * slot starting a row of its own under its heading: where up and down go.
 */
export function wardrobeRows(
	owned: readonly string[],
	columns: number
): { start: number; length: number }[] {
	const per = Math.max(1, columns);
	const tiles = wardrobeTiles(owned);
	const rows: { start: number; length: number }[] = [];
	let start = 0;
	for (const part of ['set', ...SKIN_SLOTS]) {
		const here = tiles.filter((s) => (s.kind === 'set' ? 'set' : s.slot) === part);
		const end = start + here.length;
		for (let at = start; at < end; at += per)
			rows.push({ start: at, length: Math.min(per, end - at) });
		start = end;
	}
	return rows;
}

/**
 * The skins' pictures (`PortraitStudio.drawSkin`), by skin id, and the sets'
 * (`drawOutfit`), by `setPictureKey`: a PNG data URL, or '' for one that could not be drawn (its card keeps a plain disc).
 * Drawn one a frame while the Skins page or the druid's prize asks
 * (`main.ts`), as the animal book's are.
 */
class SkinPictures {
	pictures = $state<Record<string, string>>({});
}

export const skinPictures = new SkinPictures();
