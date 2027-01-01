import type { AnimalSpec } from '../types.js';
import { WAVE_1 } from './wave1.js';
import { WAVE_2 } from './wave2.js';
import { WAVE_3 } from './wave3.js';

/** The Desert's species, a file per wave, in the order its tab of the animal book lists them. */
export const DESERT_ANIMALS: readonly AnimalSpec[] = [...WAVE_1, ...WAVE_2, ...WAVE_3];
