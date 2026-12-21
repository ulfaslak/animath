import { SKINS, SKIN_SLOTS, type SkinSlot } from '@mathgame/engine';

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

/**
 * The page's rows, `columns` skins to a row at most, each slot starting a row
 * of its own under its heading: where up and down go.
 */
export function wardrobeRows(
	owned: readonly string[],
	columns: number
): { start: number; length: number }[] {
	const per = Math.max(1, columns);
	const order = wardrobeOrder(owned);
	const rows: { start: number; length: number }[] = [];
	let start = 0;
	for (const slot of SKIN_SLOTS) {
		const end = start + order.filter((s) => s.slot === slot).length;
		for (let at = start; at < end; at += per)
			rows.push({ start: at, length: Math.min(per, end - at) });
		start = end;
	}
	return rows;
}

/**
 * The skins' pictures (`PortraitStudio.drawSkin`), by skin id: a PNG data
 * URL, or '' for one that could not be drawn (its card keeps a plain disc).
 * Drawn one a frame while the Skins page or the druid's prize asks
 * (`main.ts`), as the animal book's are.
 */
class SkinPictures {
	pictures = $state<Record<string, string>>({});
}

export const skinPictures = new SkinPictures();
