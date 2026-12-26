import type { Biome, Outfit, TileKind } from '@mathgame/engine';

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
	hole: 0xaee4f4
};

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
 * In The Arctic (`warm`, the land's `warm-hat` look) the cap is a knitted
 * hat of the cap's colour, a white cuff and a bobble on top.
 */
export interface TrainerLook {
	shirt: number;
	cap: number;
	warm?: boolean;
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
	}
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

/**
 * One fur colour per species, plus an accent used for the part that makes
 * the silhouette read (a fox's white tail tip, a rabbit's pink ear). Keyed by
 * the engine's species id.
 */
export const ANIMAL_COLORS: Record<string, { fur: number; accent: number }> = {
	squirrel: { fur: 0xc9733a, accent: 0xf2d9b8 },
	rabbit: { fur: 0xd9cbb8, accent: 0xf5b8c4 },
	frog: { fur: 0x3aa66a, accent: 0xe3eea4 },
	fox: { fur: 0xe8762b, accent: 0xfff4e6 },
	otter: { fur: 0x8a5a3a, accent: 0xdbb98f },
	deer: { fur: 0xc48a52, accent: 0x6b4a2f },
	wolf: { fur: 0x7f858f, accent: 0xc5cad2 },
	bear: { fur: 0x5a3a28, accent: 0xb08560 },
	// The small animals of #89 wave 1: none the trainer's blue, none a grass green.
	shrew: { fur: 0x6b4f3f, accent: 0xd9c3a5 },
	'wood-mouse': { fur: 0xa8743f, accent: 0xf3ece0 },
	'brown-rat': { fur: 0x7a6a5a, accent: 0xe9a6a6 },
	hedgehog: { fur: 0x8a6d4e, accent: 0xd8b98f },
	mole: { fur: 0x2f2b33, accent: 0xf0a5a0 },
	'common-lizard': { fur: 0x7d6b3a, accent: 0xe8b33c },
	'common-toad': { fur: 0x9a7445, accent: 0xd9632b },
	robin: { fur: 0x8a6a4a, accent: 0xe8622c },
	'stag-beetle': { fur: 0x3b2418, accent: 0x8e3b1f },
	'roe-deer': { fur: 0xb5703d, accent: 0xf3ece0 },
	badger: { fur: 0x8c8c8c, accent: 0xf4f1ea },
	'pine-marten': { fur: 0x6b3f22, accent: 0xf2c14e },
	stoat: { fur: 0xa86a3a, accent: 0xfff4e6 },
	adder: { fur: 0x8a8579, accent: 0x2f2a28 },
	'grey-heron': { fur: 0xa7adb3, accent: 0xe3b341 },
	'tawny-owl': { fur: 0x9b6a3f, accent: 0xd9b98a },
	raccoon: { fur: 0x8f8a85, accent: 0x2f2a28 },
	beaver: { fur: 0x6e4a2e, accent: 0xe0762e },
	// The big animals of #89 wave 2, the same way.
	'wild-boar': { fur: 0x4a3a30, accent: 0xefe6d4 },
	'mute-swan': { fur: 0xf7f5ef, accent: 0xe8762b },
	'eagle-owl': { fur: 0xb07a3e, accent: 0xf28c1c },
	lynx: { fur: 0xc49a6c, accent: 0x2f2a28 },
	wolverine: { fur: 0x4a3325, accent: 0xd9a55b },
	'golden-eagle': { fur: 0x5a3e26, accent: 0xd9a441 },
	'white-tailed-eagle': { fur: 0x6e5b47, accent: 0xe8b83a },
	// The buzzard of #91: brown, with a pale band across its chest.
	buzzard: { fur: 0x7a5634, accent: 0xe9dcc0 },
	moose: { fur: 0x4b3a2e, accent: 0xc9b08a },
	'european-bison': { fur: 0x5e4330, accent: 0x2f2a28 },
	crab: { fur: 0xe0553f, accent: 0xf7b89a },
	starfish: { fur: 0xf2894e, accent: 0xffd08a },
	turtle: { fur: 0x8cc47e, accent: 0x3f7f4c },
	dolphin: { fur: 0x6f9fc4, accent: 0xe6eef4 },
	octopus: { fur: 0xb4589e, accent: 0xf0a8d8 },
	whale: { fur: 0x3d6b9a, accent: 0xdfe8ee },
	// The sea of #89 wave 3: the lobster blue-black, as it is alive (red only once cooked).
	'moon-jellyfish': { fur: 0xcfe3f0, accent: 0xb58ad6 },
	plaice: { fur: 0x9a7b55, accent: 0xe8622c },
	'lions-mane-jellyfish': { fur: 0xd9572b, accent: 0xf2b04a },
	lobster: { fur: 0x2b3a55, accent: 0xe8c75a },
	'harbour-seal': { fur: 0x8f8a7e, accent: 0x3a3632 },
	'harbour-porpoise': { fur: 0x4a5560, accent: 0xd9dde0 },
	'grey-seal': { fur: 0x6f7378, accent: 0xc9c4b8 },
	orca: { fur: 0x1e1e22, accent: 0xf7f5ef },
	// The Arctic's small land animals (#192 wave 1). The fox, the hare and the ptarmigan in
	// their white winter coats, each a different white beside the snow, and never Nordland's
	// fox's red; the lemming in its summer coat with its rusty collar.
	'arctic-fox': { fur: 0xf2f4f6, accent: 0xb9c6d3 },
	'arctic-hare': { fur: 0xfbfaf6, accent: 0xf2a7b4 },
	puffin: { fur: 0x2a2b31, accent: 0xf07a2a },
	'arctic-lemming': { fur: 0x9b8774, accent: 0xc8783c },
	'snow-bunting': { fur: 0xf7f3ea, accent: 0x2b2b30 },
	'rock-ptarmigan': { fur: 0xf6f3ec, accent: 0xd8343a },
	waxwing: { fur: 0xc39a7c, accent: 0xf2c230 },
	'adelie-penguin': { fur: 0x23262d, accent: 0xeba7a0 },
	'snow-petrel': { fur: 0xfcfcfd, accent: 0x26272c },
	'arctic-tern': { fur: 0xdfe5ea, accent: 0xd8322a },
	'king-eider': { fur: 0x2a2a2f, accent: 0xf0882a },
	raven: { fur: 0x1f2028, accent: 0x3d4560 },
	'barnacle-goose': { fur: 0x9298a0, accent: 0x1f1f24 },
	'gentoo-penguin': { fur: 0x2a2e36, accent: 0xf2662a },
	chinstrap: { fur: 0x2a2c33, accent: 0xeba7a0 },
	// Its big ones (#192 wave 2). The Arctic wolf cream white where Nordland's wolf is grey, the
	// reindeer grey-brown where the red deer is red, and the polar bear yellowish white where
	// the bear is brown, so the book's two pages never show one animal twice. The king
	// penguin's orange is vivid, the emperor's a pale yellow wash: its tell beside the king.
	reindeer: { fur: 0x8b7c6a, accent: 0xd8c6a2 },
	'snowy-owl': { fur: 0xfbfaf5, accent: 0xf2c230 },
	'great-grey-owl': { fur: 0x8d8f93, accent: 0xdcdee1 },
	'glaucous-gull': { fur: 0xfbfbf8, accent: 0xc6d0d8 },
	'giant-petrel': { fur: 0x6e665d, accent: 0xe6d29a },
	'king-penguin': { fur: 0x2e3440, accent: 0xff8a12 },
	'arctic-wolf': { fur: 0xf1ece0, accent: 0xd3cab6 },
	gyrfalcon: { fur: 0xe4e8ea, accent: 0xe0b23a },
	'emperor-penguin': { fur: 0x2a2f3a, accent: 0xf3e2a0 },
	albatross: { fur: 0xfbfbf8, accent: 0xf0a3a0 },
	'polar-bear': { fur: 0xf3ecd8, accent: 0x1f1f24 },
	'musk-ox': { fur: 0x3b2c22, accent: 0xd9ccb0 },
	// The Arctic's sea and fishing-hole animals (#192 wave 3). Its seals each a coat of their
	// own (the ringed seal's rings, the harp seal's harp, the hooded seal's blotches, the
	// Weddell seal's dark coat with pale spots, the crabeater's plain blond, the leopard
	// seal's spots), none the brown-grey of Nordland's two.
	'sea-angel': { fur: 0xdfeaf2, accent: 0xe8572c },
	'polar-cod': { fur: 0x8c8470, accent: 0xd9d6cb },
	'antarctic-krill': { fur: 0xf08a68, accent: 0xffd1b8 },
	'arctic-char': { fur: 0x5c6b58, accent: 0xe8602c },
	lumpsucker: { fur: 0x6f8478, accent: 0xd9733e },
	'ringed-seal': { fur: 0x7e868e, accent: 0xe4e7ea },
	icefish: { fur: 0xeef2f2, accent: 0xa9b8be },
	'harp-seal': { fur: 0xd0d4d8, accent: 0x202228 },
	wolffish: { fur: 0x6f7d8c, accent: 0x3c4652 },
	'snow-crab': { fur: 0xc9692f, accent: 0xf2d3a6 },
	'weddell-seal': { fur: 0x3f4858, accent: 0xaab4c0 },
	beluga: { fur: 0xf4f4ef, accent: 0xc9cfd3 },
	'hooded-seal': { fur: 0x9a9fa6, accent: 0x2c2f35 },
	'minke-whale': { fur: 0x40474f, accent: 0xeef0f1 },
	toothfish: { fur: 0x3a3a42, accent: 0x77747c },
	'crabeater-seal': { fur: 0xd9c8a6, accent: 0xb8a582 },
	walrus: { fur: 0xb57b62, accent: 0xf3ead6 },
	'bowhead-whale': { fur: 0x1e2026, accent: 0xf2f2ec },
	'greenland-shark': { fur: 0x5c5850, accent: 0x8f897c },
	narwhal: { fur: 0x8a9198, accent: 0x343a42 },
	'elephant-seal': { fur: 0x7a6150, accent: 0x56443a },
	'blue-whale': { fur: 0x627d95, accent: 0xa6b9c8 },
	'leopard-seal': { fur: 0x8f959c, accent: 0x34383e }
};

/**
 * The Arctic's animals' details beyond their fur and accent, each named by
 * species and part ([[DESIGN]] § Palette, the Arctic's animals): a puffin's
 * yellow stripe on its beak, a waxwing's red wax, a hooded seal's red balloon.
 * Keyed by the engine's species id, as `ANIMAL_COLORS` is.
 */
export const ANIMAL_DETAILS = {
	puffin: { beakStripe: 0xf2c94c, beakBand: 0x8a8f99 },
	'snow-bunting': { beak: 0xe0b050 },
	waxwing: { tail: 0x8a8f99, wing: 0x6f6f78, wax: 0xd23a2a },
	'snow-petrel': { legs: 0x5b6370 },
	'king-eider': { breast: 0xf3e3d2, head: 0xa9c4e0, cheek: 0x7fbf8a, bill: 0xd8322a },
	raven: { eye: 0x8a8f99 },
	reindeer: { neck: 0xeee6d6 },
	'great-grey-owl': { ring: 0x5e6167, beak: 0xe8c45a, eye: 0xf2c230 },
	'glaucous-gull': { bill: 0xf2c230, billSpot: 0xd8322a, legs: 0xf0b0a8 },
	'giant-petrel': { head: 0x9c958b, billTip: 0x8fa36a, legs: 0x5b6370 },
	'king-penguin': { feet: 0x2a2a2f, breast: 0xffc04a },
	'arctic-wolf': { eye: 0xb8862a },
	gyrfalcon: { beak: 0x5b6370 },
	'emperor-penguin': { feet: 0x2a2a2f, billStripe: 0xf0a08a },
	albatross: { legs: 0xd9c3c0 },
	'musk-ox': { saddle: 0x7a6450, muzzle: 0x9a8c7c },
	'arctic-char': { spots: 0xf2e6c8 },
	'hooded-seal': { balloon: 0xd8343a },
	toothfish: { mouth: 0xb04a4a },
	'greenland-shark': { parasite: 0xf2e8c8 },
	narwhal: { tuskRing: 0xd8cdb0 },
	'leopard-seal': { mouth: 0xc95a5a }
} as const satisfies Record<string, Record<string, number>>;
