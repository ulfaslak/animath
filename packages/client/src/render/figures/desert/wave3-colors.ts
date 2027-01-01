import type { AnimalDetails, SpeciesColors } from '../colors';

/** The fur and accent of the Desert's species, wave 3, by id. */
export const WAVE_3_COLORS: Readonly<Record<string, SpeciesColors>> = {
	cheetah: { fur: 0xf5b02e, accent: 0x1c1716 },
	perentie: { fur: 0x3d3a2c, accent: 0xf8e7a0 },
	'wedge-tailed-eagle': { fur: 0x2b2430, accent: 0xe2a75a },
	'scimitar-oryx': { fur: 0xfffaf0, accent: 0xa13f20 },
	'barbary-sheep': { fur: 0xd7a15e, accent: 0xfbe6c4 },
	'wild-donkey': { fur: 0xa9b0c0, accent: 0x1d1b20 },
	'egyptian-cobra': { fur: 0x6b2f2a, accent: 0xffc44d },
	'nile-monitor': { fur: 0x3b3d4c, accent: 0xf2d43a },
	dromedary: { fur: 0x7a4a2e, accent: 0xffe2a8 },
	'red-kangaroo': { fur: 0x8f2a22, accent: 0xffe6d0 },
	ostrich: { fur: 0x1b181c, accent: 0xff9c8c },
	'desert-elephant': { fur: 0x6f7f9c, accent: 0xfffbe8 },
	lion: { fur: 0xc98a2c, accent: 0x5a1f14 },
	'desert-crocodile': { fur: 0x3f5a3a, accent: 0xf7f0d0 },
	'black-rhino': { fur: 0xb4b7bd, accent: 0x4a3040 }
};

/** Their colours beyond those two, by species and part. */
export const WAVE_3_DETAILS = {
	cheetah: { belly: 0xfff0d2 },
	perentie: { belly: 0xd9c58a, tongue: 0x3f7fd0 },
	'wedge-tailed-eagle': { beak: 0xf0d8b0, feet: 0xe8c89a },
	'scimitar-oryx': { horn: 0x4a3a36 },
	'barbary-sheep': { horn: 0x8a6a48 },
	'wild-donkey': { muzzle: 0xf2f2ee },
	'egyptian-cobra': { band: 0x2e1614 },
	'nile-monitor': { belly: 0xe8d98a, tongue: 0xe0566a },
	dromedary: { tuft: 0x4f2e1c },
	'red-kangaroo': { nose: 0x3a2422, baby: 0xc9683f },
	ostrich: { plume: 0xfff8f0 },
	'desert-elephant': { ear: 0x8d9ab4, nail: 0xd8dbe2 },
	lion: { muzzle: 0xffe6bf },
	'desert-crocodile': { belly: 0xd8cf9a, mouth: 0xe07a72, ridge: 0x2b4029 },
	'black-rhino': { horn: 0xf2ead8, fold: 0x93979f }
} as const satisfies AnimalDetails;
