import type { SpeciesColors } from '../colors';
import { WAVE_1_COLORS, WAVE_1_DETAILS } from './wave1-colors';
import { WAVE_2_COLORS, WAVE_2_DETAILS } from './wave2-colors';
import { WAVE_3_COLORS, WAVE_3_DETAILS } from './wave3-colors';

/** The Desert's species' fur and accent, by id, a file per wave ([[DESIGN]] § Palette). */
export const DESERT_ANIMAL_COLORS: Readonly<Record<string, SpeciesColors>> = {
	...WAVE_1_COLORS,
	...WAVE_2_COLORS,
	...WAVE_3_COLORS
};

/** Their colours beyond those two, by species and part. */
export const DESERT_DETAILS = { ...WAVE_1_DETAILS, ...WAVE_2_DETAILS, ...WAVE_3_DETAILS };
