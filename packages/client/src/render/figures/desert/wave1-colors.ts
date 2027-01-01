import type { AnimalDetails, SpeciesColors } from '../colors';

/** The fur and accent of the Desert's species, wave 1, by id. */
export const WAVE_1_COLORS: Readonly<Record<string, SpeciesColors>> = {
	'fennec-fox': { fur: 0xd98a45, accent: 0xf9b9ad },
	jerboa: { fur: 0xa9683c, accent: 0xfff6e6 },
	'thorny-devil': { fur: 0xe2a11f, accent: 0x7a2f1c },
	meerkat: { fur: 0x9c7650, accent: 0x2e2320 },
	bilby: { fur: 0x8fa3b8, accent: 0xf6a9b4 },
	budgie: { fur: 0x1f9e3a, accent: 0xffe23d },
	scarab: { fur: 0x23283a, accent: 0x8a5a2c },
	'desert-locust': { fur: 0xe8528a, accent: 0xffd84a },
	'peacock-spider': { fur: 0x3a3f9e, accent: 0xff5a2e },
	'marsupial-mole': { fur: 0xf0c419, accent: 0xf08a8a },
	'desert-tree-frog': { fur: 0xe9dfd2, accent: 0xffe03a },
	'rock-hyrax': { fur: 0x86694a, accent: 0xf7ecd2 },
	'naked-mole-rat': { fur: 0xf2a3a0, accent: 0xfff8e0 }
};

/** Their colours beyond those two, by species and part. */
export const WAVE_1_DETAILS = {
	'fennec-fox': { belly: 0xfff0d8 },
	jerboa: { ear: 0xf2b8a2 },
	'thorny-devil': { thorn: 0xfff0c2 },
	meerkat: { belly: 0xf0dcbc },
	bilby: { belly: 0xf4f1ee, tail: 0x24222a },
	budgie: { bars: 0x2a2c30, cheek: 0x3a6fd8, beak: 0xd9a25a },
	scarab: { shine: 0x3d4a78 },
	'desert-locust': { wing: 0xb8325f },
	'peacock-spider': { teal: 0x22c3b4, gold: 0xffc93a, leg: 0x6b5a50 },
	'marsupial-mole': { claw: 0xf7e6c4 },
	'desert-tree-frog': { stripe: 0x5a3d30, belly: 0xffffff },
	'rock-hyrax': { belly: 0xb89a74, patch: 0xe8b23a },
	'naked-mole-rat': { fold: 0xd97f80 }
} as const satisfies AnimalDetails;
