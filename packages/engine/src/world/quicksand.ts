import { getAnimal } from '../animals/catalog.js';
import type { AnimalInstance } from '../animals/types.js';
import { leadIndex } from '../party/bundles.js';
import type { TileKind } from './types.js';

/**
 * Quicksand holds a kid who stops on it ([[PRODUCT]] §4 "The Desert's
 * cacti, quicksand and buried things"): a move only tugs, and the third tug frees them, whichever way
 * they pull. A lead big enough to carry a kid (`carries`) pulls them out with
 * the first. It always lets go, and takes nothing.
 */

/** How many tugs it takes to come free. */
export const TUGS = 3;

/** How deep a kid who comes to stand on a tile of this kind sinks: the tugs it takes to come free, 0 on firm ground. */
export function sinkInto(kind: TileKind): number {
	return kind === 'quicksand' ? TUGS : 0;
}

/** A tug: how many more it takes, and the lead that pulled the kid out at once, if one did. */
export interface Tug {
	left: number;
	carrier?: string;
}

/** One tug of a kid `sunk` tugs deep with `party`. */
export function tug(sunk: number, party: readonly AnimalInstance[]): Tug {
	const lead = party[leadIndex(party, 'land')];
	if (lead && getAnimal(lead.speciesId).carries) return { left: 0, carrier: lead.id };
	return { left: Math.max(0, sunk - 1) };
}
