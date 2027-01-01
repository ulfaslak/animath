import type { Biome, LandId, TrainerLook as LandLook, Outfit, TileKind } from '@mathgame/engine';
import { ARCTIC_ANIMAL_COLORS, ARCTIC_DETAILS } from './figures/arctic-colors';
import type { SpeciesColors } from './figures/colors';
import { DESERT_ANIMAL_COLORS, DESERT_DETAILS } from './figures/desert/colors';
import { NORDLAND_COLORS } from './figures/nordland-colors';

/** Flat, saturated, cheerful. Hex values mirror AGENTS/DNA/DESIGN.md § Palette. */
export const TILE_COLORS: Record<TileKind, number> = {
	grass: 0x8bd66b,
	tallgrass: 0x63b94a,
	sand: 0xf3d9a4,
	water: 0x5ec8f2,
	// Deep water, two tiles out from every shore (the middle of a lake, the sea):
	// bluer and darker than the shallows,
	// so the sea animals' water reads at a glance, as tall grass does on land.
	deepwater: 0x3f9fdc,
	rock: 0xa8a39e,
	tree: 0x8bd66b, // ground under the tree
	tent: 0x8bd66b,
	chest: 0x8bd66b,
	// The Arctic (#191; `ARCTIC_COLORS` has the rest): snow a cool white, deep snow a
	// shade bluer, the ice a pale glassy cyan, a fishing hole's ice round it.
	snow: 0xeef4f8,
	deepsnow: 0xd6e5f0,
	ice: 0xaee4f4,
	iceblock: 0xeef4f8,
	hole: 0xaee4f4,
	// The Desert: its ground is its biome's (`BIOME_LOOK`), so these are the sand sea's, and
	// what is the same in every biome.
	bare: 0xf3dcb0,
	scrub: 0xdcc084,
	slip: 0xd79a55,
	quicksand: 0xb08a58,
	cactus: 0xf3dcb0,
	lava: 0xff6a1f,
	vent: 0x443d45,
	buried: 0xf3dcb0
};

/** The Desert's sun hat: its crown, and its brim a shade darker. */
export const HAT_STRAW = { straw: 0xf3d58a, strawDark: 0xe6bf6c } as const;

/**
 * The Desert's own colours ([[DESIGN]] § Palette, "The Desert"): pools of a
 * green blue, red sandstone in bands, basalt nearly black, lava the one thing
 * that glows, and a dune's steep side darker than its back with pale streaks
 * of sand running down it.
 */
export const DESERT_COLORS = {
	water: 0x3fbfc4,
	crest: 0xfff6e2,
	ripple: 0xe2c48f,
	crack: 0xd6cfc8,
	/** The trail on each biome's ground: paler than it, but on the pale sand and salt darker. */
	trail: {
		dunes: 0xe3c48f,
		outback: 0xcf7e59,
		canyon: 0xdd9c8b,
		oasis: 0xe2d69e,
		'salt-pan': 0xe2d8c8,
		'lava-field': 0x6a5f66
	},
	slide: 0xd79a55,
	streak: 0xf6dca8,
	quickRing: 0x9a7446,
	quickDeep: 0x7d5a34,
	quickBubble: 0xc49a62,
	wall: 0xb9603f,
	wallTop: [0xe0a06f, 0xdb9a69, 0xe4a877] as readonly number[],
	bandDark: 0x95452f,
	bandPale: 0xe8b184,
	rock: 0xa6492f,
	mound: 0x8f3d26,
	moundLight: 0xa54a2e,
	basalt: [0x2f2930, 0x3a333b, 0x262128] as readonly number[],
	volcano: 0x5c4340,
	lava: 0xff6a1f,
	lavaBright: 0xffc23d,
	sinter: 0xe9dcc4,
	sinterDark: 0xcdbb9c,
	hole: 0x2a4a52,
	palm: [0x3f8f3a, 0x4fa044, 0x35823a] as readonly number[],
	palmTrunk: 0x9a7148,
	dates: 0xa8521f,
	acacia: [0x7d9a45, 0x6f8c3e] as readonly number[],
	acaciaTrunk: 0x6d4a35,
	cactus: 0x5a9a52,
	cactusLight: 0x74b062,
	prickle: 0xf4ecc8,
	flower: 0xff6fa3,
	/** The bottom of a hole dug with the shovel. */
	dug: 0x6f4c30,
	twig: 0xa67c42,
	box: 0x8b5a3c,
	gold: 0xffc94d
} as const;

/**
 * The Arctic's own colours ([[DESIGN]] § Palette, "The Arctic"): its water a
 * darker, colder blue than Nordland's lakes, the deep water darker still; its
 * rocks a cold dark grey, capped with snow; the ice blocks a glassy blue-white
 * over the ice's cyan, with a lighter top; the shine on the ice; a fishing
 * hole's dark water; the taiga's spruces a darker, bluer green than
 * Nordland's pines, snow on their tips.
 */
export const ARCTIC_COLORS = {
	water: 0x4a9fd0,
	deepwater: 0x2f78b4,
	rockGround: 0x9b99a1,
	rock: 0x77747d,
	rockLight: 0x8f8c95,
	block: 0x9fd8f2,
	blockTop: 0xe3f6fd,
	shine: 0xf4fcff,
	hole: 0x1f5f8f,
	holeRim: 0xf7fbff,
	drift: 0xfbfdff,
	spruce: [0x23604c, 0x2a6b55, 0x1f5a4a] as readonly number[],
	/** Dry tundra grass poking out of the snow, and a rookery's pebbles. */
	tuft: 0xc8b77a,
	pebble: 0x8d8a86
} as const;

export const COLORS = {
	sky: 0x8fd3f4,
	trunk: 0x8b5a3c,
	canopy: 0x3e9e4f,
	canopyLight: 0x62bf5f,
	rock: 0x8e8a86,
	tentCloth: 0xf2a65a,
	tentDoor: 0xd47c2a,
	fire: 0xffb347,
	// The trainer: a kid in a coral shirt, blue shorts and a blue cap.
	playerShirt: 0xff7e6b,
	playerSkin: 0xffcfb0,
	playerShorts: 0x2f4fa8,
	playerCap: 0x3d7be8,
	// The UI's accent (`--accent` in styles.css), where the world shows it: the "!" over a bird's ring.
	accent: 0xff9f43,
	// Shared animal details.
	white: 0xfff4e6,
	dark: 0x2f2a28,
	// The little cloud a tired animal lies down in: a warm near-white, never grey smoke.
	dust: 0xf6efe2
} as const;

/**
 * What a trainer wears that tells one from another: the shirt, and the cap.
 * `wears` is how the land they are in dresses them (`LandSpec.look`): the cap
 * (`bare`, when left out), in The Arctic the `warm-hat`, a knitted hat of
 * the cap's colour, a white cuff and a bobble on top, or in the Desert the
 * `sun-hat`, a wide brim with a cloth over the neck.
 */
export interface TrainerLook {
	shirt: number;
	cap: number;
	wears?: LandLook;
	/**
	 * The skins worn, by slot ([[PRODUCT]] §4 "Skins", `render/skins.ts`): a
	 * hat in the cap's place (and the warm hat's), a shirt in the shirt's,
	 * and whatever the face and the back wear.
	 */
	outfit?: Outfit;
}

/** The player's own trainer: the coral shirt and the blue cap. */
export const PLAYER_LOOK: TrainerLook = { shirt: COLORS.playerShirt, cap: COLORS.playerCap };

/**
 * Other players' trainers ([[DESIGN]] § Palette): a shirt and a cap each,
 * picked by their name (`trainerLook`), so a friend looks the same on every
 * screen. Every one keeps the trainers' blue shorts, so a kid in any shirt
 * still reads as a trainer and never as an animal, and none is the player's
 * own coral and blue, so nobody looks like you.
 */
export const TRAINER_LOOKS: readonly TrainerLook[] = [
	{ shirt: 0xf5c84a, cap: 0x2fa39a }, // sunny yellow, teal cap
	{ shirt: 0x56c271, cap: 0xff9f43 }, // green, orange cap
	{ shirt: 0x9b6bd6, cap: 0xf5c84a }, // purple, yellow cap
	{ shirt: 0xf07fb0, cap: 0x7a4fc0 }, // pink, purple cap
	{ shirt: 0x3cb8b0, cap: 0xff7e6b }, // teal, coral cap
	{ shirt: 0xe0553f, cap: 0x2fa39a }, // red, teal cap
	{ shirt: 0x6cc3f0, cap: 0xe0553f }, // sky blue, red cap
	{ shirt: 0xa8d84e, cap: 0x7a4fc0 } // lime, purple cap
];

/**
 * How each biome looks, so a kid can tell where they are at a glance: its
 * ground, and its encounter tiles. Tall grass is always a patch darker and
 * greener than the ground round it, with blades standing up in it; the
 * river's is a reed bed on the sand, yellower, with tall reeds.
 */
interface BiomeLook {
	/** Plain ground: grass, and the ground under a tree or a tent. */
	ground: number;
	/** The ground of an encounter tile. */
	tallgrass: number;
	/** The blades (or reeds) standing in it. */
	blade: number;
}

export const BIOME_LOOK: Record<Biome, BiomeLook> = {
	meadow: { ground: TILE_COLORS.grass, tallgrass: TILE_COLORS.tallgrass, blade: 0x4fa83d },
	// A darker floor under the trees.
	forest: { ground: 0x68b258, tallgrass: 0x4b9a44, blade: 0x357d33 },
	// Sand, and reed beds yellower and lighter than the meadow's tall grass, so reeds never read as it.
	river: { ground: TILE_COLORS.sand, tallgrass: 0x9fc45c, blade: 0x5e9233 },
	// Grey-green turf, paler and greyer than any meadow.
	mountain: { ground: 0xa6b88f, tallgrass: 0x7b9b5a, blade: 0x587d3c },
	// Deep water all round: no ground, and no grass. A battle there is fought on
	// the deep water's blue, with the shallows' paler blue in the crests of its waves.
	sea: {
		ground: TILE_COLORS.deepwater,
		tallgrass: TILE_COLORS.deepwater,
		blade: TILE_COLORS.water
	},
	// The Arctic's: snow everywhere, each a shade of its own so a kid tells them apart, and
	// deep snow always bluer than the snow round it, drifts of white heaped on it.
	tundra: { ground: TILE_COLORS.snow, tallgrass: TILE_COLORS.deepsnow, blade: ARCTIC_COLORS.drift },
	// The taiga's floor a little green under the spruces.
	taiga: { ground: 0xe3eeea, tallgrass: 0xc9dedb, blade: ARCTIC_COLORS.drift },
	// The fell greyer, among its rocks.
	fell: { ground: 0xe1e6ec, tallgrass: 0xc8d3df, blade: ARCTIC_COLORS.drift },
	'bird-cliffs': { ground: 0xe9eef0, tallgrass: 0xd0dde6, blade: ARCTIC_COLORS.drift },
	'frozen-lake': { ground: 0xf3f7fa, tallgrass: TILE_COLORS.deepsnow, blade: ARCTIC_COLORS.drift },
	'arctic-ice': { ground: 0xf3f7fa, tallgrass: TILE_COLORS.deepsnow, blade: ARCTIC_COLORS.drift },
	'arctic-ocean': {
		ground: ARCTIC_COLORS.deepwater,
		tallgrass: ARCTIC_COLORS.deepwater,
		blade: ARCTIC_COLORS.water
	},
	// The ice sheet the brightest, nearly lifeless.
	'ice-sheet': { ground: 0xf6f9fc, tallgrass: 0xdde8f2, blade: ARCTIC_COLORS.drift },
	// The rookery's coast a warmer grey-white, pebbly.
	rookery: { ground: 0xe4e2dd, tallgrass: 0xd2d6db, blade: ARCTIC_COLORS.drift },
	'antarctic-ice': {
		ground: 0xf3f7fa,
		tallgrass: TILE_COLORS.deepsnow,
		blade: ARCTIC_COLORS.drift
	},
	'southern-ocean': {
		ground: ARCTIC_COLORS.deepwater,
		tallgrass: ARCTIC_COLORS.deepwater,
		blade: ARCTIC_COLORS.water
	},
	dunes: { ground: TILE_COLORS.bare, tallgrass: TILE_COLORS.scrub, blade: 0xa98a3f },
	outback: { ground: 0xb65636, tallgrass: 0x9f4c30, blade: 0xd8b24a },
	canyon: { ground: 0xc9796a, tallgrass: 0xb06a58, blade: 0xa3a14a },
	oasis: { ground: 0xcfc27e, tallgrass: 0x8fb050, blade: 0x4f8f38 },
	'salt-pan': { ground: 0xf6f3ee, tallgrass: 0xd9dccb, blade: 0x8fa286 },
	'lava-field': { ground: 0x443d45, tallgrass: 0x57503f, blade: 0xc4ab58 }
};

/**
 * A battle up in the air (#91): the sky over the birds, the world's `sky`
 * blue overhead paling to a haze at the horizon and under the clouds, and
 * clouds of a cool white with a paler blue-grey on their undersides, never
 * the figures' warm off-white nor a tired animal's warm dust.
 */
export const SKY_COLORS = {
	zenith: 0x6cc2ec,
	horizon: COLORS.sky,
	haze: 0xdcf1fa,
	cloud: 0xfbfdff,
	shade: 0xdbe8f1
} as const;

/**
 * The boat, in the shop picture's colours (`ItemIcon`): a hull of the trees'
 * trunk brown, the mast's darker brown inside it, a rim and a pennant in the
 * trainer's coral.
 */
export const BOAT_COLORS = {
	hull: COLORS.trunk,
	inside: 0x6e4630,
	trim: COLORS.playerShirt,
	pennant: COLORS.playerShirt
} as const;

/**
 * The paraglider, in the shop picture's colours (`ItemIcon`): cells of the
 * trainer's coral and the figures' cream, never the trainer's blue nor a
 * grass green, so the wing reads against the sky and the meadow alike; the
 * lines near-black. Another player's canopy is their shirt's colour and cream.
 */
export const GLIDER_COLORS = {
	canopy: COLORS.playerShirt,
	cream: COLORS.white,
	line: COLORS.dark,
	/** The shadow under a trainer in the air, and the landing ring's cream. */
	shadow: COLORS.dark,
	ring: COLORS.white
} as const;

/**
 * The plane between lands (`plane.ts`, #191): a cream body with the UI's
 * orange on its wings and a blue stripe, pale glass, dark struts and a dark
 * propeller, and skis of the boat's wood.
 */
export const PLANE_COLORS = {
	body: COLORS.white,
	wing: COLORS.accent,
	stripe: COLORS.playerCap,
	window: 0xaee4f4,
	dark: COLORS.dark,
	ski: COLORS.trunk
} as const;

/**
 * The Arctic's skis (`skis.ts`): bright red planks with a white binding, dark
 * poles, and the snow they spray at speed, the white of the drifts.
 */
export const SKI_COLORS = {
	ski: 0xe0483b,
	binding: 0xf4f4f4,
	pole: 0x3a3f4a,
	spray: ARCTIC_COLORS.drift
} as const;

/**
 * The Desert's sandboard and dune buggy (`vehicles.ts`): the board in the
 * trainer's coral with a cream stripe, the buggy a sunny yellow on dark tyres,
 * the sand they throw up, and the water of a geyser's jet.
 */
export const BUGGY_COLORS = {
	board: 0xf0654f,
	stripe: 0xfff4e6,
	body: 0xffc23d,
	lamp: 0xfffbe8,
	seat: 0x3f6fae,
	engine: 0x7d858c,
	bar: 0x4a4f57,
	tyre: 0x35302f,
	hub: 0xe9e6e2,
	flag: 0xf0654f,
	dust: 0xf1d9a8,
	jet: 0xa9e3f2,
	jetPale: 0xf2fbff
} as const;

/**
 * The dog sled (`sled.ts`): a sled of warm wood on darker runners, a blue
 * cloth load, and dark traces to the lead's harness.
 */
export const SLED_COLORS = {
	wood: 0xa86b3c,
	runner: 0x7a4b2a,
	cloth: 0x2f6fb3,
	trace: 0x3a2f2a
} as const;

/**
 * The fishing rod (`fishing.ts`): a brown rod with a grey reel, a pale line,
 * and a bobber of the trainer's coral and white, the ring round it white.
 */
export const ROD_COLORS = {
	rod: 0x7a4b2e,
	reel: 0x9aa4ad,
	line: 0xf4f7fa,
	bobber: COLORS.playerShirt,
	white: 0xffffff
} as const;

/**
 * The druid at every tent (`doctor.ts`): a purple robe and a taller,
 * floppy purple hat with the doctor's gold band, a coral feather and a gold
 * bobble on its tip, a white beard and a rosy nose, and a staff of trunk
 * brown with the doctor's green gem. His pot on the campfire is iron with
 * green potion bubbling in it: the green of an HP bar that is full, and of
 * the doctor's sparkles.
 */
export const DOCTOR_COLORS = {
	robe: 0x8a5fd0,
	hat: 0x4a2f96,
	band: 0xf5b83d,
	feather: COLORS.playerShirt,
	skin: COLORS.playerSkin,
	nose: 0xf5a48a,
	beard: COLORS.white,
	eyes: COLORS.dark,
	staff: COLORS.trunk,
	gem: 0x56c271,
	pot: 0x3e3947,
	potRim: 0x5c5566,
	potion: 0x56c271,
	bubble: 0xc6f2b4,
	// The campfire under the pot: the fire's amber, the UI accent and warn gold, all in the game.
	flame: COLORS.fire,
	flameHot: 0xff9f43,
	flameGold: 0xf5b83d,
	// His Christmas hat, 1 to 27 December: a Santa red, its fur brim and bobble a warm white.
	santa: 0xd63a3a,
	fur: 0xfff4e6,
	// His hats at the holidays: a jester's, an eggshell with a chick in it, a pumpkin.
	jesterRed: 0xe0553f,
	jesterTeal: 0x3cb8b0,
	eggshell: 0xfff4e6,
	chick: 0xffd84d,
	beak: 0xff9f43,
	pumpkin: 0xff9f43,
	pumpkinDark: 0xf07f1e,
	stalk: 0x2c7a43
} as const;

/** Trees grow only in the forest: three dark greens, mixed at random, so it reads as deep woods. */
export const CANOPY: readonly number[] = [0x2c7a43, 0x3a8f4c, 0x2f8a55];

/** What else grows or lies about: rocks, snow on the peaks, reeds' heads, bushes, flowers. */
export const PROP_COLORS = {
	/** A mountain boulder's second grey (the first is `COLORS.rock`), and the pebbles on its turf. */
	boulderLight: 0xa39e98,
	pebble: 0x97928c,
	/** The snow cap on the highest boulders: a cool white, never the figures' warm one. */
	snow: 0xf3f6f4,
	/** Rock tiles high on a mountain, paler round the snow. */
	rockHigh: 0xbdb9b4,
	/** Where a rock was broken: gravel, warmer and lighter than the rock, so it reads as a path. */
	gravel: 0xc9c0ad,
	/** The same high on a mountain, paler like the peaks' rock. */
	gravelHigh: 0xd8d3ca,
	/** A treasure chest: its wood, its lid's lighter wood, its gold bands and lock. */
	chest: 0x9c622d,
	chestLid: 0xb87839,
	chestGold: 0xf5b83d,
	/** Fresh wood: the cut face of a stump, and the chips an axe sends flying. */
	wood: 0xe8c48f,
	/** A reed's head: the trunks' brown. */
	cattail: COLORS.trunk,
	/** Round bushes at the foot of the forest's trees. */
	bush: [0x2f7d44, 0x3b8a47] as readonly number[],
	/** Flowers in the meadow: off-white, the trainer's coral, the fire's amber. */
	flower: [COLORS.white, COLORS.playerShirt, COLORS.fire] as readonly number[]
} as const;

/**
 * The caught celebration's confetti: colours already in the game — the UI
 * accent, good green, warn amber, water blue, the trainer's shirt, off-white
 * and the rabbit's pink ear.
 */
export const CONFETTI_COLORS: readonly number[] = [
	0xff9f43, 0x56c271, 0xf5b83d, 0x5ec8f2, 0xff7e6b, 0xfff4e6, 0xf5b8c4
];

/** The butterflies' wings: the rabbit's pink, amber, off-white, the trainer's coral, the sky's blue. */
export const BUTTERFLY_COLORS: readonly number[] = [
	0xf5b8c4, 0xf5b83d, 0xfff4e6, 0xff7e6b, 0x8fd3f4
];

/** The stars that twinkle round a caught animal or a winner: the doctor's gold, green and white. */
export const SPARKLE_COLORS: readonly number[] = [0xf5b83d, 0x56c271, 0xfff4e6];

/** Each land's species' colours, a file per land (`figures/<land>-colors.ts`). */
const LAND_COLORS: Readonly<Record<LandId, Readonly<Record<string, SpeciesColors>>>> = {
	nordland: NORDLAND_COLORS,
	arctic: ARCTIC_ANIMAL_COLORS,
	desert: DESERT_ANIMAL_COLORS
};

/**
 * One fur colour per species, plus an accent used for the part that makes
 * the silhouette read (a fox's white tail tip, a rabbit's pink ear). Keyed by
 * the engine's species id.
 */
export const ANIMAL_COLORS: Readonly<Record<string, SpeciesColors>> = Object.assign(
	{},
	...Object.values(LAND_COLORS)
);

/**
 * Details beyond fur and accent, each named by species and part
 * ([[DESIGN]] § Palette). Keyed by the engine's species id, as
 * `ANIMAL_COLORS` is. Nordland's species have none.
 */
export const ANIMAL_DETAILS = { ...ARCTIC_DETAILS, ...DESERT_DETAILS };
