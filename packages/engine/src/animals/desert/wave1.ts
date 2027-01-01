import type { AnimalSpec } from '../types.js';

/** The Desert's species, wave 1: the thirteen small ones, tier 1. */
export const WAVE_1: readonly AnimalSpec[] = [
	{
		// Vulpes zerda. The Sahara, from Morocco and Mauritania to Egypt and the Sinai.
		id: 'fennec-fox',
		tier: 1,
		maxHp: 72,
		catchRate: 0.9,
		habitats: ['dunes'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'ear-twitch', kinds: ['missing'], power: 12 },
			{ id: 'sand-dig', kinds: ['add', 'sub'], power: 17 },
			{ id: 'night-pounce', kinds: ['missing'], power: 24 }
		]
	},
	{
		// Jaculus jaculus. The Sahara, the Sahel and the Middle East, in sandy and rocky desert.
		id: 'jerboa',
		tier: 1,
		maxHp: 66,
		catchRate: 0.9,
		habitats: ['dunes', 'lava-field'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'tail-balance', kinds: ['add', 'double'], power: 13 },
			{ id: 'kangaroo-hop', kinds: ['missing'], power: 25 }
		]
	},
	{
		// Moloch horridus. Deserts and dry scrub in central and western Australia.
		id: 'thorny-devil',
		tier: 1,
		maxHp: 72,
		catchRate: 0.85,
		habitats: ['outback', 'dunes'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'ant-snack', kinds: ['missing'], power: 12 },
			{ id: 'wobble-walk', kinds: ['add', 'numberline'], power: 17 },
			{ id: 'spike-bump', kinds: ['missing'], power: 23 }
		]
	},
	{
		// Suricata suricatta. Botswana, Namibia and South Africa; well known at the Makgadikgadi salt pans.
		id: 'meerkat',
		tier: 1,
		maxHp: 72,
		catchRate: 0.85,
		habitats: ['salt-pan', 'outback', 'canyon'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'lookout', kinds: ['add', 'sub'], power: 12 },
			{ id: 'quick-dig', kinds: ['missing'], power: 17 },
			{ id: 'gang-rush', kinds: ['missing'], power: 24 }
		]
	},
	{
		// Macrotis lagotis. Dry north-western and central Australia.
		id: 'bilby',
		tier: 1,
		maxHp: 70,
		catchRate: 0.85,
		habitats: ['outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'nose-poke', kinds: ['missing'], power: 12 },
			{ id: 'burrow-spin', kinds: ['sub', 'double'], power: 24 }
		]
	},
	{
		// Melopsittacus undulatus. Dry scrub and grassland across inland Australia.
		id: 'budgie',
		tier: 1,
		maxHp: 67,
		catchRate: 0.9,
		habitats: ['outback', 'oasis'],
		realms: ['land', 'air'],
		skies: ['outback', 'oasis', 'canyon'],
		favours: 'trees',
		attacks: [
			{ id: 'chatter', kinds: ['missing'], power: 13 },
			{ id: 'seed-crack', kinds: ['add', 'sub'], power: 18 },
			{ id: 'flock-swirl', kinds: ['missing'], power: 25 }
		]
	},
	{
		// Scarabaeus sacer. North Africa, southern Europe and western Asia.
		id: 'scarab',
		tier: 1,
		maxHp: 78,
		catchRate: 0.85,
		habitats: ['dunes', 'oasis'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'ball-roll', kinds: ['missing'], power: 11 },
			{ id: 'head-shovel', kinds: ['add', 'missing'], power: 16 },
			{ id: 'dung-bowl', kinds: ['missing'], power: 22 }
		]
	},
	{
		// Schistocerca gregaria. Deserts of North and East Africa, Arabia and south-west Asia.
		id: 'desert-locust',
		tier: 1,
		maxHp: 67,
		catchRate: 0.9,
		habitats: ['dunes', 'oasis'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'leaf-munch', kinds: ['sub', 'double'], power: 13 },
			{ id: 'spring-kick', kinds: ['missing'], power: 18 },
			{ id: 'swarm-buzz', kinds: ['missing'], power: 25 }
		]
	},
	{
		// Maratus. Australia only; some species live on dry salt lakes.
		id: 'peacock-spider',
		tier: 1,
		maxHp: 66,
		catchRate: 0.9,
		habitats: ['salt-pan', 'outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'leg-wave', kinds: ['add', 'double'], power: 13 },
			{ id: 'big-leap', kinds: ['missing'], power: 19 },
			{ id: 'rainbow-dance', kinds: ['missing'], power: 26 }
		]
	},
	{
		// Notoryctes typhlops. Sand dunes and sandy plains in central Australia.
		id: 'marsupial-mole',
		tier: 1,
		maxHp: 74,
		catchRate: 0.8,
		habitats: ['dunes', 'outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'sand-swim', kinds: ['add', 'numberline'], power: 12 },
			{ id: 'shovel-paw', kinds: ['missing'], power: 16 },
			{ id: 'pop-up', kinds: ['missing'], power: 23 }
		]
	},
	{
		// Colleeneremia rubella. Northern and eastern Australia, also the deserts, wherever there is water.
		id: 'desert-tree-frog',
		tier: 1,
		maxHp: 70,
		catchRate: 0.85,
		habitats: ['oasis', 'outback'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'throat-puff', kinds: ['missing'], power: 12 },
			{ id: 'toe-stick', kinds: ['sub', 'numberline'], power: 17 },
			{ id: 'puddle-plop', kinds: ['missing'], power: 24 }
		]
	},
	{
		// Procavia capensis. Rocky places in Africa and the Middle East, also the volcanic Tibesti Mountains in the Sahara.
		id: 'rock-hyrax',
		tier: 1,
		maxHp: 78,
		catchRate: 0.85,
		habitats: ['canyon', 'lava-field'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'sunbathe', kinds: ['missing'], power: 11 },
			{ id: 'rock-hop', kinds: ['add', 'numberline'], power: 16 },
			{ id: 'loud-trill', kinds: ['missing'], power: 22 }
		]
	},
	{
		// Heterocephalus glaber. Dry Ethiopia, Kenya and Somalia, in tunnels under the ground.
		id: 'naked-mole-rat',
		tier: 1,
		maxHp: 66,
		catchRate: 0.9,
		habitats: ['lava-field'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'tooth-dig', kinds: ['missing'], power: 13 },
			{ id: 'back-up', kinds: ['sub', 'missing'], power: 18 },
			{ id: 'tunnel-train', kinds: ['missing'], power: 25 }
		]
	}
];
