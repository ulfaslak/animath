import type { Builder } from '../parts';
import { WAVE_1_BUILDERS } from './wave1';
import { WAVE_2_BUILDERS } from './wave2';
import { WAVE_3_BUILDERS } from './wave3';

/** How each of the Desert's species is made, by id, a file per wave. */
export const DESERT_BUILDERS: Readonly<Record<string, Builder>> = {
	...WAVE_1_BUILDERS,
	...WAVE_2_BUILDERS,
	...WAVE_3_BUILDERS
};
