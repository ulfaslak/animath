import type { AnimalDetails, SpeciesColors } from '../colors';

/** The fur and accent of the Desert's species, wave 2, by id. */
export const WAVE_2_COLORS: Readonly<Record<string, SpeciesColors>> = {
	'sand-cat': { fur: 0xb98554, accent: 0x3a2c26 },
	echidna: { fur: 0x4a342a, accent: 0xffe7a8 },
	wombat: { fur: 0x6f6a72, accent: 0xe9d6c4 },
	'bearded-dragon': { fur: 0xf0a830, accent: 0x2a2224 },
	'horned-viper': { fur: 0x8c3f2a, accent: 0xffe9c0 },
	'woma-python': { fur: 0xf2c14a, accent: 0x6a2a1e },
	sandgrouse: { fur: 0x9a6b2e, accent: 0xffb45e },
	'rock-wallaby': { fur: 0x5d6674, accent: 0xffe1b0 },
	'fat-tailed-scorpion': { fur: 0xc9d94a, accent: 0x3b2a5e },
	'namaqua-chameleon': { fur: 0x2f8f7a, accent: 0xf7e04a },
	'african-bullfrog': { fur: 0x4f6b2a, accent: 0xffd23a },
	'dorcas-gazelle': { fur: 0xd9742e, accent: 0xfff7ea },
	emu: { fur: 0x4b3a33, accent: 0x39a6d8 },
	flamingo: { fur: 0xff6fa3, accent: 0x2a1c24 },
	pelican: { fur: 0xfdfdfb, accent: 0xff8fa0 },
	dingo: { fur: 0xf58a1f, accent: 0xfff8ec },
	caracal: { fur: 0xf0955a, accent: 0x17141a },
	'honey-badger': { fur: 0x1e1c20, accent: 0xf4f4f0 },
	aardvark: { fur: 0xb9a9b6, accent: 0xf6c0b8 },
	'hamadryas-baboon': { fur: 0xc9ccd6, accent: 0xf0607a },
	'inland-taipan': { fur: 0x9fae3c, accent: 0x141216 },
	'spurred-tortoise': { fur: 0x8a4b22, accent: 0xf4cf6a }
};

/** Their colours beyond those two, by species and part. */
export const WAVE_2_DETAILS = {
	'sand-cat': { belly: 0xffeed0, ear: 0xf0b49a },
	echidna: { face: 0x2c2224 },
	wombat: { muzzle: 0xc9b6a8 },
	'bearded-dragon': { belly: 0xffd98a, mouth: 0xff8f6a },
	'horned-viper': { belly: 0xc77a4a },
	'woma-python': { head: 0xffa51f },
	sandgrouse: { collar: 0x3a2418, face: 0xe2b32c },
	'rock-wallaby': { flank: 0x1f2026 },
	'fat-tailed-scorpion': { joint: 0xa3b52f },
	'namaqua-chameleon': { dark: 0x1f2b30 },
	'african-bullfrog': { mouth: 0x3a4a20, wart: 0x7f9a3f },
	'dorcas-gazelle': { stripe: 0x6a2f1a, horn: 0x3a2c2a },
	emu: { skin: 0x6a5c55, tuft: 0x1f1918 },
	flamingo: { deep: 0xe83f7a, bill: 0xfff0e6 },
	pelican: { wing: 0x23222a, bill: 0xffc9a8 },
	dingo: { inner: 0xffc9a0 },
	caracal: { belly: 0xfff0dc },
	'honey-badger': { mouth: 0xd8646a },
	aardvark: { belly: 0x94808f },
	'hamadryas-baboon': { body: 0x8f8a8c, hand: 0x5a5054 },
	'inland-taipan': { belly: 0xd9e08a },
	'spurred-tortoise': { skin: 0xc99a5a, rim: 0x5f3216 }
} as const satisfies AnimalDetails;
