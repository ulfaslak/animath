import type { AnimalSpec } from './types.js';

/**
 * The Arctic's 50 species (#192), the starters first, in three waves: the
 * small land animals, the big ones and the birds, and the sea and
 * fishing-hole animals.
 */
export const ARCTIC_ANIMALS: readonly AnimalSpec[] = [
	// The Arctic's animals (#192), arriving in waves as Nordland's did; wave 1 is
	// its small land animals, tiers 1 and 2, the three starters first, wave 2 its
	// big ones below. Each lives on one pole only, the Arctic tern on both, and
	// lists only its own pole's biomes. HP and powers are about 2 to 2.3 times a
	// Nordland animal's of its tier,
	// so a fight takes as many hits; the catch rates are Nordland's. The weakest
	// attack asks a sum, and the stronger ones the Arctic's picture kinds, the
	// balance and units, never a times table, a pattern, a missing number or a root.
	{
		id: 'arctic-fox',
		tier: 1,
		maxHp: 48,
		catchRate: 0.85,
		habitats: ['tundra', 'bird-cliffs', 'arctic-ice'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'snow-sniff', kinds: ['add', 'sub'], power: 8 },
			{ id: 'fluffy-tail', kinds: ['thermometer'], power: 12 },
			{ id: 'snow-dive', kinds: ['clock'], power: 16 }
		]
	},
	{
		id: 'arctic-hare',
		tier: 1,
		maxHp: 50,
		catchRate: 0.85,
		habitats: ['tundra', 'fell'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'hop', kinds: ['add'], power: 8 },
			{ id: 'big-feet', kinds: ['shape'], power: 11 },
			{ id: 'zigzag-dash', kinds: ['barchart'], power: 15 }
		]
	},
	{
		// The Atlantic puffin, which nests on Greenland's and Svalbard's bird cliffs and
		// fishes out at sea.
		id: 'puffin',
		tier: 1,
		maxHp: 46,
		catchRate: 0.9,
		habitats: ['bird-cliffs'],
		skies: ['bird-cliffs', 'arctic-ocean'],
		realms: ['land', 'water', 'air'],
		favours: 'water',
		attacks: [
			{ id: 'waddle', kinds: ['add', 'sub'], power: 8 },
			{ id: 'beakful', kinds: ['kroner'], power: 11 },
			{ id: 'wing-dive', kinds: ['fraction'], power: 15 }
		]
	},
	{
		// The northern collared lemming, the one that turns white in winter.
		id: 'arctic-lemming',
		tier: 1,
		maxHp: 44,
		catchRate: 0.9,
		habitats: ['tundra'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'nibble', kinds: ['add'], power: 9 },
			{ id: 'tunnel-dash', kinds: ['balance'], power: 17 }
		]
	},
	{
		id: 'snow-bunting',
		tier: 1,
		maxHp: 45,
		catchRate: 0.9,
		habitats: ['tundra', 'fell', 'bird-cliffs'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'chirp', kinds: ['add'], power: 8 },
			{ id: 'snow-flurry', kinds: ['clock'], power: 10 },
			{ id: 'wing-flash', kinds: ['barchart'], power: 14 }
		]
	},
	{
		id: 'rock-ptarmigan',
		tier: 1,
		maxHp: 52,
		catchRate: 0.85,
		habitats: ['tundra', 'fell'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'peck', kinds: ['sub'], power: 8 },
			{ id: 'white-coat', kinds: ['thermometer'], power: 11 },
			{ id: 'snow-burrow', kinds: ['shape'], power: 14 }
		]
	},
	{
		// The Bohemian waxwing, of the northern forest's edge.
		id: 'waxwing',
		tier: 1,
		maxHp: 46,
		catchRate: 0.9,
		habitats: ['taiga'],
		realms: ['land', 'air'],
		favours: 'trees',
		attacks: [
			{ id: 'trill', kinds: ['add'], power: 8 },
			{ id: 'berry-feast', kinds: ['fraction'], power: 11 },
			{ id: 'crest-pop', kinds: ['kroner'], power: 15 }
		]
	},
	{
		id: 'adelie-penguin',
		tier: 1,
		maxHp: 54,
		catchRate: 0.8,
		habitats: ['rookery', 'antarctic-ice'],
		realms: ['land', 'water'],
		favours: 'rocks',
		attacks: [
			{ id: 'waddle', kinds: ['add', 'sub'], power: 7 },
			{ id: 'pebble-gift', kinds: ['kroner'], power: 11 },
			{ id: 'belly-slide', kinds: ['clock'], power: 15 }
		]
	},
	{
		// It nests in rock cracks on the mountains that stick up through the inland ice,
		// and flies out over the sea ice.
		id: 'snow-petrel',
		tier: 1,
		maxHp: 46,
		catchRate: 0.9,
		habitats: ['ice-sheet', 'rookery'],
		skies: ['ice-sheet', 'rookery', 'antarctic-ice'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'glide', kinds: ['sub'], power: 8 },
			{ id: 'oil-spit', kinds: ['balance'], power: 12 },
			{ id: 'blizzard', kinds: ['fraction'], power: 15 }
		]
	},
	{
		// The one animal on both poles: it nests in the Arctic and spends the southern
		// summer on the Antarctic's sea ice, the longest trip of any animal.
		id: 'arctic-tern',
		tier: 2,
		maxHp: 70,
		catchRate: 0.7,
		habitats: ['bird-cliffs', 'tundra', 'arctic-ice', 'antarctic-ice'],
		skies: [
			'bird-cliffs',
			'tundra',
			'arctic-ice',
			'antarctic-ice',
			'arctic-ocean',
			'southern-ocean'
		],
		realms: ['land', 'air'],
		favours: 'water',
		attacks: [
			{ id: 'plunge', kinds: ['add', 'sub'], power: 13 },
			{ id: 'head-peck', kinds: ['fraction'], power: 18 },
			{ id: 'long-trip', kinds: ['units'], power: 25 }
		]
	},
	{
		id: 'king-eider',
		tier: 2,
		maxHp: 74,
		catchRate: 0.65,
		habitats: ['bird-cliffs', 'tundra'],
		skies: ['bird-cliffs', 'tundra', 'arctic-ocean'],
		realms: ['land', 'water', 'air'],
		favours: 'water',
		attacks: [
			{ id: 'paddle', kinds: ['add'], power: 12 },
			{ id: 'deep-dive', kinds: ['units'], power: 18 },
			{ id: 'orange-crown', kinds: ['shape'], power: 24 }
		]
	},
	{
		// The common raven, which stays the whole winter and scavenges far out over
		// the lake ice and the sea ice too.
		id: 'raven',
		tier: 2,
		maxHp: 72,
		catchRate: 0.65,
		habitats: ['tundra', 'taiga', 'fell'],
		skies: ['tundra', 'taiga', 'fell', 'frozen-lake', 'arctic-ice'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'croak', kinds: ['sub'], power: 13 },
			{ id: 'clever-trick', kinds: ['balance'], power: 18 },
			{ id: 'food-stash', kinds: ['kroner'], power: 25 }
		]
	},
	{
		id: 'barnacle-goose',
		tier: 2,
		maxHp: 76,
		catchRate: 0.65,
		habitats: ['bird-cliffs', 'tundra'],
		realms: ['land', 'water', 'air'],
		favours: 'open',
		attacks: [
			{ id: 'honk', kinds: ['add', 'sub'], power: 12 },
			{ id: 'cliff-jump', kinds: ['blocks'], power: 19 },
			{ id: 'flock-flight', kinds: ['barchart'], power: 24 }
		]
	},
	{
		id: 'gentoo-penguin',
		tier: 2,
		maxHp: 76,
		catchRate: 0.65,
		habitats: ['rookery'],
		realms: ['land', 'water'],
		favours: 'open',
		attacks: [
			{ id: 'peck', kinds: ['add', 'sub'], power: 13 },
			{ id: 'fast-swim', kinds: ['clock'], power: 20 },
			{ id: 'pebble-pile', kinds: ['barchart'], power: 24 }
		]
	},
	{
		// The chinstrap penguin, named for the thin black strap under its chin.
		id: 'chinstrap',
		tier: 2,
		maxHp: 72,
		catchRate: 0.7,
		habitats: ['rookery'],
		realms: ['land', 'water'],
		favours: 'rocks',
		attacks: [
			{ id: 'squawk', kinds: ['sub'], power: 14 },
			{ id: 'flipper-slap', kinds: ['kroner'], power: 19 },
			{ id: 'rock-hop', kinds: ['fraction'], power: 26 }
		]
	},
	// The Arctic's big land animals (#192 wave 2), tiers 3 to 5, the birds among them. Same
	// rules as wave 1's; the bands are #192's (tier 3: 97–113 HP, catch 0.45–0.5, powers 16–27;
	// tier 4: 137–153, 0.3–0.35, 21–40; tier 5: 190–210, 0.2, 23–53).
	{
		// Wild and herded reindeer are one species (Rangifer tarandus); Sámi herders drive them
		// in front of a sled. It grazes the open tundra, the forest edge and the fells.
		id: 'reindeer',
		tier: 3,
		maxHp: 113,
		catchRate: 0.45,
		habitats: ['tundra', 'taiga', 'fell'],
		realms: ['land'],
		favours: 'open',
		pulls: true,
		attacks: [
			{ id: 'hoof-scrape', kinds: ['add', 'sub'], power: 16 },
			{ id: 'clicky-knees', kinds: ['clock'], power: 22 },
			{ id: 'antler-push', kinds: ['fraction'], power: 27 }
		]
	},
	{
		id: 'snowy-owl',
		tier: 3,
		maxHp: 107,
		catchRate: 0.5,
		habitats: ['tundra'],
		realms: ['land', 'air'],
		favours: 'open',
		attacks: [
			{ id: 'yellow-stare', kinds: ['add', 'sub'], power: 17 },
			{ id: 'lemming-hunt', kinds: ['barchart'], power: 23 },
			{ id: 'snow-swoop', kinds: ['shape'], power: 27 }
		]
	},
	{
		// An owl of the northern forest, which hears a vole under the snow and plunges in.
		id: 'great-grey-owl',
		tier: 3,
		maxHp: 109,
		catchRate: 0.5,
		habitats: ['taiga'],
		realms: ['land', 'air'],
		favours: 'trees',
		attacks: [
			{ id: 'big-face', kinds: ['add'], power: 17 },
			{ id: 'snow-plunge', kinds: ['fraction'], power: 23 },
			{ id: 'silent-wings', kinds: ['barchart'], power: 27 }
		]
	},
	{
		// The big white-winged gull of the Arctic's coasts, which robs the bird cliffs' nests.
		id: 'glaucous-gull',
		tier: 3,
		maxHp: 107,
		catchRate: 0.5,
		habitats: ['bird-cliffs', 'arctic-ice'],
		skies: ['bird-cliffs', 'arctic-ice', 'arctic-ocean'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'screech', kinds: ['add', 'sub'], power: 16 },
			{ id: 'egg-snatch', kinds: ['blocks'], power: 22 },
			{ id: 'sky-bully', kinds: ['clock'], power: 27 }
		]
	},
	{
		// The southern giant petrel, which nests on the Antarctic's rocky coasts and the islands
		// round it and scavenges over the sea ice.
		id: 'giant-petrel',
		tier: 3,
		maxHp: 113,
		catchRate: 0.45,
		habitats: ['rookery', 'antarctic-ice'],
		skies: ['rookery', 'antarctic-ice', 'southern-ocean'],
		realms: ['land', 'air'],
		favours: 'open',
		attacks: [
			{ id: 'beak-clack', kinds: ['add', 'sub'], power: 17 },
			{ id: 'stinky-spit', kinds: ['balance'], power: 24 },
			{ id: 'storm-ride', kinds: ['thermometer'], power: 27 }
		]
	},
	{
		// It breeds on the islands round Antarctica (South Georgia, Kerguelen), not on its ice:
		// the rookery coast stands in for that ring of islands.
		id: 'king-penguin',
		tier: 3,
		maxHp: 111,
		catchRate: 0.5,
		habitats: ['rookery'],
		realms: ['land', 'water'],
		favours: 'open',
		attacks: [
			{ id: 'trumpet', kinds: ['add', 'sub'], power: 17 },
			{ id: 'orange-ears', kinds: ['kroner'], power: 23 },
			{ id: 'deep-dive', kinds: ['units'], power: 27 }
		]
	},
	{
		// The wolf of the High Arctic: the same species as Nordland's wolf (Canis lupus), its
		// white northern kind, and the wild animal sled dogs come from.
		id: 'arctic-wolf',
		tier: 4,
		maxHp: 145,
		catchRate: 0.35,
		habitats: ['tundra', 'fell'],
		realms: ['land'],
		favours: 'rocks',
		pulls: true,
		attacks: [
			{ id: 'snow-trot', kinds: ['add', 'sub'], power: 22 },
			{ id: 'pack-hunt', kinds: ['blocks'], power: 30 },
			{ id: 'white-lunge', kinds: ['balance'], power: 38 }
		]
	},
	{
		// The biggest falcon, white in the High Arctic, nesting on the cliffs. In winter some
		// live for weeks out on the sea ice, hunting seabirds at the open water.
		id: 'gyrfalcon',
		tier: 4,
		maxHp: 138,
		catchRate: 0.35,
		habitats: ['fell', 'bird-cliffs', 'arctic-ice'],
		skies: ['fell', 'bird-cliffs', 'arctic-ice', 'tundra'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'sky-watch', kinds: ['add', 'sub'], power: 21 },
			{ id: 'fast-dive', kinds: ['units'], power: 31 },
			{ id: 'talon-strike', kinds: ['fraction'], power: 40 }
		]
	},
	{
		// The biggest penguin, and the only animal that breeds on the sea ice in the winter dark.
		id: 'emperor-penguin',
		tier: 4,
		maxHp: 152,
		catchRate: 0.3,
		habitats: ['antarctic-ice'],
		realms: ['land', 'water'],
		favours: 'open',
		attacks: [
			{ id: 'huddle', kinds: ['add', 'sub'], power: 21 },
			{ id: 'toboggan', kinds: ['clock'], power: 29 },
			{ id: 'egg-guard', kinds: ['blocks'], power: 36 }
		]
	},
	{
		// The wandering albatross, the widest wings of any bird. It nests on the islands round
		// Antarctica (the rookery coast stands in for them) and glides over the Southern Ocean.
		id: 'albatross',
		tier: 4,
		maxHp: 140,
		catchRate: 0.35,
		habitats: ['rookery'],
		skies: ['rookery', 'southern-ocean'],
		realms: ['land', 'air'],
		favours: 'open',
		attacks: [
			{ id: 'glide', kinds: ['add'], power: 22 },
			{ id: 'sky-dance', kinds: ['barchart'], power: 31 },
			{ id: 'wide-wings', kinds: ['fraction'], power: 39 }
		]
	},
	{
		// It hunts seals from the sea ice and swims between the floes.
		id: 'polar-bear',
		tier: 5,
		maxHp: 205,
		catchRate: 0.2,
		habitats: ['arctic-ice', 'tundra'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'ice-sniff', kinds: ['add', 'sub'], power: 24 },
			{ id: 'seal-wait', kinds: ['balance'], power: 33 },
			{ id: 'snow-swipe', kinds: ['fraction'], power: 44 },
			{ id: 'ice-pounce', kinds: ['blocks'], power: 53 }
		]
	},
	{
		id: 'musk-ox',
		tier: 5,
		maxHp: 210,
		catchRate: 0.2,
		habitats: ['tundra'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'shaggy-shake', kinds: ['add'], power: 23 },
			{ id: 'ring-wall', kinds: ['shape'], power: 32 },
			{ id: 'horn-crash', kinds: ['thermometer'], power: 44 }
		]
	},
	// The Arctic's sea and fishing-hole animals (#192 wave 3): every one lives in
	// the water only (realm water), as Nordland's sea animals do, so it is no
	// starter and is met only from the boat on the open sea's deep water, or
	// hooked through a fishing hole in the ice its habitats name (`holeTable`:
	// a hole's animals are the water-only species living in the ice it is in).
	// The open sea's north half is the `arctic-ocean`, its south half the
	// `southern-ocean`, so the whales and seals of the two poles never meet.
	{
		// The sea angel (Clione limacina), a see-through snail with no shell that swims on two
		// little wings and grabs its prey with hooks from its head.
		id: 'sea-angel',
		tier: 1,
		maxHp: 44,
		catchRate: 0.9,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'flutter', kinds: ['add'], power: 9 },
			{ id: 'angel-wings', kinds: ['blocks'], power: 12 },
			{ id: 'hook-grab', kinds: ['balance'], power: 16 }
		]
	},
	{
		// The polar cod, which lives right under the sea ice and hides in its cracks: it bites
		// through a fishing hole in the arctic-ice.
		id: 'polar-cod',
		tier: 1,
		maxHp: 46,
		catchRate: 0.85,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'tail-flick', kinds: ['add', 'sub'], power: 9 },
			{ id: 'ice-hide', kinds: ['thermometer'], power: 12 },
			{ id: 'big-school', kinds: ['blocks'], power: 16 }
		]
	},
	{
		// Antarctic krill, swarming under the sea ice to graze the algae that grow on it: it
		// bites through a fishing hole in the antarctic-ice.
		id: 'antarctic-krill',
		tier: 1,
		maxHp: 44,
		catchRate: 0.9,
		habitats: ['southern-ocean', 'antarctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'tiny-kick', kinds: ['add'], power: 9 },
			{ id: 'glow', kinds: ['barchart'], power: 12 },
			{ id: 'big-swarm', kinds: ['shape'], power: 16 }
		]
	},
	{
		// The Arctic char, the fish caught through the ice of Arctic lakes; some go to sea in
		// summer.
		id: 'arctic-char',
		tier: 2,
		maxHp: 72,
		catchRate: 0.65,
		habitats: ['frozen-lake', 'arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'fin-flick', kinds: ['add', 'sub'], power: 13 },
			{ id: 'red-belly', kinds: ['thermometer'], power: 20 },
			{ id: 'sea-trip', kinds: ['clock'], power: 25 }
		]
	},
	{
		// The lumpsucker, which holds fast to the rocks with a sucker on its belly.
		id: 'lumpsucker',
		tier: 2,
		maxHp: 80,
		catchRate: 0.6,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'wobble', kinds: ['add'], power: 12 },
			{ id: 'suction-cup', kinds: ['shape'], power: 17 },
			{ id: 'rock-hold', kinds: ['balance'], power: 22 }
		]
	},
	{
		// The ringed seal, which keeps its breathing holes in the sea ice open with its claws
		// all winter: it comes up through a fishing hole.
		id: 'ringed-seal',
		tier: 2,
		maxHp: 74,
		catchRate: 0.65,
		habitats: ['arctic-ice', 'arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'breath-hole', kinds: ['add', 'sub'], power: 13 },
			{ id: 'claw-scrape', kinds: ['shape'], power: 18 },
			{ id: 'snow-den', kinds: ['blocks'], power: 25 }
		]
	},
	{
		// The crocodile icefish (Chionodraco hamatus) under the Ross Sea's ice: its blood has no
		// red cells, so it is see-through.
		id: 'icefish',
		tier: 2,
		maxHp: 70,
		catchRate: 0.7,
		habitats: ['antarctic-ice', 'southern-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'ghost-swim', kinds: ['add'], power: 13 },
			{ id: 'clear-blood', kinds: ['thermometer'], power: 19 },
			{ id: 'croc-snap', kinds: ['balance'], power: 27 }
		]
	},
	{
		// The harp seal has its white pups on the drifting pack ice and keeps to the ice all
		// winter: it comes up through a fishing hole in the arctic-ice.
		id: 'harp-seal',
		tier: 3,
		maxHp: 108,
		catchRate: 0.45,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'flipper-wave', kinds: ['add'], power: 16 },
			{ id: 'white-pup', kinds: ['thermometer'], power: 21 },
			{ id: 'harp-splash', kinds: ['balance'], power: 26 }
		]
	},
	{
		// The Atlantic wolffish, whose big front teeth crunch crabs and shells.
		id: 'wolffish',
		tier: 3,
		maxHp: 104,
		catchRate: 0.5,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'grumpy-face', kinds: ['sub'], power: 17 },
			{ id: 'shell-crunch', kinds: ['kroner'], power: 25 }
		]
	},
	{
		id: 'snow-crab',
		tier: 3,
		maxHp: 98,
		catchRate: 0.5,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'pinch', kinds: ['add', 'sub'], power: 17 },
			{ id: 'long-legs', kinds: ['units'], power: 22 },
			{ id: 'shell-shove', kinds: ['blocks'], power: 26 }
		]
	},
	{
		// The Weddell seal saws its breathing holes open with its teeth, and hunts toothfish
		// under the ice.
		id: 'weddell-seal',
		tier: 3,
		maxHp: 112,
		catchRate: 0.45,
		habitats: ['antarctic-ice', 'southern-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'trill', kinds: ['add'], power: 16 },
			{ id: 'ice-saw', kinds: ['shape'], power: 22 },
			{ id: 'long-dive', kinds: ['units'], power: 27 }
		]
	},
	{
		// The beluga spends the winter among the sea ice, breathing at its cracks.
		id: 'beluga',
		tier: 4,
		maxHp: 148,
		catchRate: 0.35,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'chirp-song', kinds: ['add'], power: 22 },
			{ id: 'melon-bump', kinds: ['shape'], power: 30 },
			{ id: 'bubble-ring', kinds: ['kroner'], power: 37 }
		]
	},
	{
		// The hooded seal has its pups on the drifting pack ice.
		id: 'hooded-seal',
		tier: 4,
		maxHp: 150,
		catchRate: 0.3,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'grumble', kinds: ['sub'], power: 22 },
			{ id: 'red-balloon', kinds: ['thermometer'], power: 30 },
			{ id: 'hood-puff', kinds: ['balance'], power: 38 }
		]
	},
	{
		// The common minke whale of the North Atlantic and the Arctic (the Antarctic minke is a
		// species of its own).
		id: 'minke-whale',
		tier: 4,
		maxHp: 146,
		catchRate: 0.35,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'spout', kinds: ['add'], power: 22 },
			{ id: 'big-gulp', kinds: ['units'], power: 30 },
			{ id: 'tail-splash', kinds: ['barchart'], power: 38 }
		]
	},
	{
		// The Antarctic toothfish, hunted by Weddell seals under the McMurdo sea ice and fished
		// by scientists through holes in it.
		id: 'toothfish',
		tier: 4,
		maxHp: 144,
		catchRate: 0.35,
		habitats: ['antarctic-ice', 'southern-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'cold-swim', kinds: ['add', 'sub'], power: 22 },
			{ id: 'antifreeze', kinds: ['thermometer'], power: 30 },
			{ id: 'tooth-snap', kinds: ['kroner'], power: 38 }
		]
	},
	{
		// The crabeater seal eats no crabs: it sieves krill through its lobed teeth. It is the
		// commonest seal of the Antarctic pack ice.
		id: 'crabeater-seal',
		tier: 4,
		maxHp: 142,
		catchRate: 0.35,
		habitats: ['southern-ocean', 'antarctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'krill-sieve', kinds: ['add'], power: 21 },
			{ id: 'snake-wiggle', kinds: ['clock'], power: 30 },
			{ id: 'ice-dash', kinds: ['shape'], power: 38 }
		]
	},
	{
		// The walrus rests on the drifting sea ice between dives, and can break up through thin
		// ice with its head.
		id: 'walrus',
		tier: 5,
		maxHp: 208,
		catchRate: 0.2,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'whiskers', kinds: ['add', 'sub'], power: 24 },
			{ id: 'tusk-hook', kinds: ['kroner'], power: 34 },
			{ id: 'big-flop', kinds: ['clock'], power: 45 }
		]
	},
	{
		// The bowhead whale, the only great whale that lives all year in the Arctic; it breaks
		// the ice with its head and can live for 200 years.
		id: 'bowhead-whale',
		tier: 5,
		maxHp: 200,
		catchRate: 0.2,
		habitats: ['arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'ice-break', kinds: ['add'], power: 25 },
			{ id: 'long-song', kinds: ['barchart'], power: 35 },
			{ id: 'hundred-years', kinds: ['units'], power: 48 }
		]
	},
	{
		// The Greenland shark, so slow it was long caught on hand lines through the sea ice; it
		// can live about 400 years.
		id: 'greenland-shark',
		tier: 5,
		maxHp: 195,
		catchRate: 0.2,
		habitats: ['arctic-ice', 'arctic-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'slow-swim', kinds: ['add', 'sub'], power: 24 },
			{ id: 'sleepy-stare', kinds: ['thermometer'], power: 34 },
			{ id: 'old-jaws', kinds: ['fraction'], power: 45 }
		]
	},
	{
		// The narwhal spends the winter under the thick pack ice, breathing at its cracks.
		id: 'narwhal',
		tier: 5,
		maxHp: 198,
		catchRate: 0.2,
		habitats: ['arctic-ocean', 'arctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'tusk-wave', kinds: ['add'], power: 23 },
			{ id: 'unicorn-dive', kinds: ['shape'], power: 33 },
			{ id: 'tusk-joust', kinds: ['balance'], power: 44 }
		]
	},
	{
		// The southern elephant seal.
		id: 'elephant-seal',
		tier: 5,
		maxHp: 210,
		catchRate: 0.2,
		habitats: ['southern-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'snort', kinds: ['sub'], power: 24 },
			{ id: 'trunk-roar', kinds: ['kroner'], power: 34 },
			{ id: 'belly-slam', kinds: ['units'], power: 45 }
		]
	},
	{
		// The Antarctic blue whale, which comes to the Southern Ocean every summer to eat krill:
		// the biggest animal there has ever been.
		id: 'blue-whale',
		tier: 5,
		maxHp: 205,
		catchRate: 0.2,
		habitats: ['southern-ocean'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'krill-gulp', kinds: ['add', 'sub'], power: 25 },
			{ id: 'deep-rumble', kinds: ['units'], power: 36 },
			{ id: 'giant-spout', kinds: ['barchart'], power: 46 },
			{ id: 'big-blue', kinds: ['clock'], power: 53 }
		]
	},
	{
		// The leopard seal hunts along the Antarctic pack ice and rests on its floes.
		id: 'leopard-seal',
		tier: 5,
		maxHp: 192,
		catchRate: 0.2,
		habitats: ['southern-ocean', 'antarctic-ice'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'spotty-sneak', kinds: ['add', 'sub'], power: 25 },
			{ id: 'wide-jaws', kinds: ['kroner'], power: 35 },
			{ id: 'ice-edge-lunge', kinds: ['blocks'], power: 46 }
		]
	}
];
