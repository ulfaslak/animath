import type { AnimalSpec } from '../types.js';

/** The Desert's species, wave 2: the middle-sized ones, tiers 2 and 3. */
export const WAVE_2: readonly AnimalSpec[] = [
	{
		// Felis margarita. Sandy and stony deserts of the Sahara, Arabia and Central Asia.
		id: 'sand-cat',
		tier: 2,
		maxHp: 108,
		catchRate: 0.65,
		habitats: ['dunes', 'lava-field'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'silent-step', kinds: ['add', 'sub'], power: 20 },
			{ id: 'ear-tune', kinds: ['missing'], power: 29 },
			{ id: 'night-jump', kinds: ['missing'], power: 41 }
		]
	},
	{
		// Tachyglossus aculeatus. All of Australia, also the dry middle.
		id: 'echidna',
		tier: 2,
		maxHp: 120,
		catchRate: 0.6,
		habitats: ['outback', 'canyon'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'tongue-zip', kinds: ['missing'], power: 18 },
			{ id: 'spiky-ball', kinds: ['mul', 'missing'], power: 27 },
			{ id: 'ground-sink', kinds: ['missing'], power: 37 }
		]
	},
	{
		// Lasiorhinus latifrons. Dry scrub and plains in southern Australia, such as the Nullarbor.
		id: 'wombat',
		tier: 2,
		maxHp: 120,
		catchRate: 0.6,
		habitats: ['outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'cube-drop', kinds: ['missing'], power: 18 },
			{ id: 'belly-slide', kinds: ['sub', 'numberline'], power: 26 },
			{ id: 'bum-block', kinds: ['missing'], power: 36 }
		]
	},
	{
		// Pogona vitticeps. Dry woodland and rocky desert in eastern and central Australia.
		id: 'bearded-dragon',
		tier: 2,
		maxHp: 111,
		catchRate: 0.65,
		habitats: ['outback', 'canyon'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'sun-soak', kinds: ['add', 'sequence'], power: 19 },
			{ id: 'beard-puff', kinds: ['missing'], power: 28 },
			{ id: 'tail-whip', kinds: ['missing'], power: 39 }
		]
	},
	{
		// Cerastes cerastes. Sandy deserts in North Africa and Arabia.
		id: 'horned-viper',
		tier: 2,
		maxHp: 105,
		catchRate: 0.65,
		habitats: ['dunes', 'oasis'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'sand-hide', kinds: ['missing'], power: 20 },
			{ id: 'sidewind', kinds: ['sub', 'sequence'], power: 30 },
			{ id: 'scale-rasp', kinds: ['missing'], power: 42 }
		]
	},
	{
		// Aspidites ramsayi. Dry inland Australia, on sandy plains.
		id: 'woma-python',
		tier: 2,
		maxHp: 111,
		catchRate: 0.65,
		habitats: ['outback', 'dunes'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'tail-wiggle', kinds: ['mul', 'sequence'], power: 19 },
			{ id: 'hot-step', kinds: ['missing'], power: 28 },
			{ id: 'big-squeeze', kinds: ['missing'], power: 39 }
		]
	},
	{
		// Pterocles namaqua. Deserts of south-western Africa, such as the Namib, the Kalahari and Etosha.
		id: 'sandgrouse',
		tier: 2,
		maxHp: 105,
		catchRate: 0.7,
		habitats: ['salt-pan', 'oasis', 'dunes'],
		realms: ['land', 'air'],
		skies: ['salt-pan', 'oasis', 'dunes', 'canyon', 'lava-field', 'outback'],
		favours: 'water',
		attacks: [
			{ id: 'pebble-peck', kinds: ['missing'], power: 21 },
			{ id: 'wing-clap', kinds: ['add', 'double'], power: 30 },
			{ id: 'water-drop', kinds: ['missing'], power: 42 }
		]
	},
	{
		// Petrogale lateralis. Cliffs and rocky hills in western and central Australia.
		id: 'rock-wallaby',
		tier: 2,
		maxHp: 108,
		catchRate: 0.65,
		habitats: ['canyon'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'cliff-hop', kinds: ['add', 'numberline'], power: 20 },
			{ id: 'tail-swing', kinds: ['missing'], power: 29 },
			{ id: 'cave-dash', kinds: ['missing'], power: 40 }
		]
	},
	{
		// Androctonus australis. Deserts of North Africa, from Morocco to Egypt.
		id: 'fat-tailed-scorpion',
		tier: 2,
		maxHp: 114,
		catchRate: 0.6,
		habitats: ['lava-field', 'canyon', 'dunes'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'claw-snap', kinds: ['missing'], power: 19 },
			{ id: 'moon-glow', kinds: ['mul', 'div'], power: 28 },
			{ id: 'tail-tap', kinds: ['missing'], power: 38 }
		]
	},
	{
		// Chamaeleo namaquensis. Deserts of Namibia, South Africa and Angola, most of all the Namib.
		id: 'namaqua-chameleon',
		tier: 2,
		maxHp: 108,
		catchRate: 0.65,
		habitats: ['dunes', 'salt-pan'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'eye-roll', kinds: ['missing'], power: 20 },
			{ id: 'colour-swap', kinds: ['double', 'missing'], power: 29 },
			{ id: 'tongue-shot', kinds: ['missing'], power: 41 }
		]
	},
	{
		// Pyxicephalus adspersus. Dry grassland and rain pools in southern and eastern Africa, such as Botswana and Namibia.
		id: 'african-bullfrog',
		tier: 2,
		maxHp: 120,
		catchRate: 0.6,
		habitats: ['oasis'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'big-gulp', kinds: ['missing'], power: 18 },
			{ id: 'belly-flop', kinds: ['mul', 'div'], power: 26 },
			{ id: 'deep-croak', kinds: ['missing'], power: 36 }
		]
	},
	{
		// Gazella dorcas. The Sahara, the Sahel and the Horn of Africa, also the volcanic Tibesti Mountains and Djibouti.
		id: 'dorcas-gazelle',
		tier: 2,
		maxHp: 108,
		catchRate: 0.65,
		habitats: ['lava-field', 'salt-pan', 'oasis'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'tail-twitch', kinds: ['missing'], power: 20 },
			{ id: 'zigzag-run', kinds: ['sub', 'numberline'], power: 29 },
			{ id: 'bouncy-leap', kinds: ['missing'], power: 40 }
		]
	},
	{
		// Dromaius novaehollandiae. Most of Australia.
		id: 'emu',
		tier: 3,
		maxHp: 168,
		catchRate: 0.45,
		habitats: ['outback', 'oasis'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'stone-swallow', kinds: ['sub', 'div'], power: 24 },
			{ id: 'drum-call', kinds: ['missing'], power: 37 },
			{ id: 'long-stride', kinds: ['missing'], power: 47 }
		]
	},
	{
		// Phoeniconaias minor. Salty lakes and salt pans in Africa, such as Etosha and Makgadikgadi, and in India. Most are born at Lake Natron in Tanzania, next to a volcano.
		id: 'flamingo',
		tier: 3,
		maxHp: 159,
		catchRate: 0.5,
		habitats: ['salt-pan', 'oasis'],
		realms: ['land', 'air'],
		skies: ['salt-pan', 'oasis', 'lava-field'],
		favours: 'water',
		attacks: [
			{ id: 'one-leg-stand', kinds: ['missing'], power: 25 },
			{ id: 'pink-parade', kinds: ['mul', 'sequence'], power: 39 },
			{ id: 'beak-sweep', kinds: ['missing'], power: 49 }
		]
	},
	{
		// Pelecanus conspicillatus. Lakes and coasts all over Australia, also desert lakes when they fill with rain.
		id: 'pelican',
		tier: 3,
		maxHp: 162,
		catchRate: 0.5,
		habitats: ['oasis'],
		realms: ['land', 'water', 'air'],
		skies: ['oasis', 'salt-pan', 'outback', 'dunes', 'canyon'],
		favours: 'water',
		attacks: [
			{ id: 'pouch-scoop', kinds: ['add', 'barchart'], power: 25 },
			{ id: 'wide-glide', kinds: ['missing'], power: 38 },
			{ id: 'splash-down', kinds: ['missing'], power: 48 }
		]
	},
	{
		// Canis familiaris. Most of Australia, also the hot deserts in the middle.
		id: 'dingo',
		tier: 3,
		maxHp: 162,
		catchRate: 0.5,
		habitats: ['outback', 'dunes', 'canyon'],
		realms: ['land'],
		favours: 'open',
		pulls: true,
		attacks: [
			{ id: 'paw-twist', kinds: ['missing'], power: 25 },
			{ id: 'pack-run', kinds: ['mul', 'div'], power: 38 },
			{ id: 'long-howl', kinds: ['missing'], power: 48 }
		]
	},
	{
		// Caracal caracal. Dry parts of Africa, the Middle East and Central Asia.
		id: 'caracal',
		tier: 3,
		maxHp: 159,
		catchRate: 0.5,
		habitats: ['canyon', 'lava-field'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'ear-flick', kinds: ['mul', 'missing'], power: 25 },
			{ id: 'rock-stalk', kinds: ['missing'], power: 39 },
			{ id: 'sky-leap', kinds: ['missing'], power: 49 }
		]
	},
	{
		// Mellivora capensis. Africa, Arabia and India, also dry places such as the Kalahari and the edge of the Sahara.
		id: 'honey-badger',
		tier: 3,
		maxHp: 165,
		catchRate: 0.45,
		habitats: ['dunes', 'canyon', 'salt-pan'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'honey-raid', kinds: ['missing'], power: 24 },
			{ id: 'skin-twist', kinds: ['add', 'shape'], power: 38 },
			{ id: 'brave-charge', kinds: ['missing'], power: 48 }
		]
	},
	{
		// Orycteropus afer. Africa south of the Sahara, in grassland and dry scrub.
		id: 'aardvark',
		tier: 3,
		maxHp: 168,
		catchRate: 0.45,
		habitats: ['outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'snout-sniff', kinds: ['missing'], power: 24 },
			{ id: 'sticky-lick', kinds: ['mul', 'div'], power: 37 },
			{ id: 'power-dig', kinds: ['missing'], power: 47 }
		]
	},
	{
		// Papio hamadryas. Rocky desert by the Red Sea: Eritrea, Ethiopia, Djibouti, Somalia, Yemen and Saudi Arabia.
		id: 'hamadryas-baboon',
		tier: 3,
		maxHp: 165,
		catchRate: 0.45,
		habitats: ['lava-field', 'canyon'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'big-yawn', kinds: ['mul', 'sequence'], power: 24 },
			{ id: 'cliff-climb', kinds: ['missing'], power: 38 },
			{ id: 'troop-shout', kinds: ['missing'], power: 47 }
		]
	},
	{
		// Oxyuranus microlepidotus. Dry clay plains in the middle of eastern Australia.
		id: 'inland-taipan',
		tier: 3,
		maxHp: 150,
		catchRate: 0.5,
		habitats: ['outback'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'shy-slide', kinds: ['sub', 'numberline'], power: 26 },
			{ id: 'coat-change', kinds: ['missing'], power: 39 },
			{ id: 'lightning-nip', kinds: ['missing'], power: 49 }
		]
	},
	{
		// Centrochelys sulcata. The southern edge of the Sahara and the Sahel.
		id: 'spurred-tortoise',
		tier: 3,
		maxHp: 168,
		catchRate: 0.45,
		habitats: ['oasis', 'dunes'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		attacks: [
			{ id: 'shell-tuck', kinds: ['missing'], power: 24 },
			{ id: 'slow-push', kinds: ['mul', 'shape'], power: 36 },
			{ id: 'bulldozer', kinds: ['missing'], power: 46 }
		]
	}
];
