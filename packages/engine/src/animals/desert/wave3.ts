import type { AnimalSpec } from '../types.js';

/** The Desert's species, wave 3: the big ones, tiers 4 and 5. */
export const WAVE_3: readonly AnimalSpec[] = [
	{
		// Acinonyx jubatus. Africa, also desert mountains in the Sahara, and a few in Iran.
		id: 'cheetah',
		tier: 4,
		maxHp: 207,
		catchRate: 0.35,
		habitats: ['salt-pan', 'lava-field', 'dunes'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'tail-steer', kinds: ['mul', 'div'], power: 33 },
			{ id: 'bird-chirp', kinds: ['missing'], power: 48 },
			{ id: 'top-speed', kinds: ['missing'], power: 64 }
		]
	},
	{
		// Varanus giganteus. Rocky hills and gorges in the Australian desert.
		id: 'perentie',
		tier: 4,
		maxHp: 222,
		catchRate: 0.3,
		habitats: ['canyon', 'outback'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'tongue-taste', kinds: ['missing', 'sqrt'], power: 32 },
			{ id: 'stand-tall', kinds: ['missing'], power: 46 },
			{ id: 'tail-lash', kinds: ['missing'], power: 61 }
		]
	},
	{
		// Aquila audax. All of Australia, also the deserts.
		id: 'wedge-tailed-eagle',
		tier: 4,
		maxHp: 210,
		catchRate: 0.35,
		habitats: ['outback', 'canyon'],
		realms: ['land', 'air'],
		skies: ['outback', 'canyon', 'dunes'],
		favours: 'rocks',
		attacks: [
			{ id: 'high-circle', kinds: ['missing'], power: 33 },
			{ id: 'wind-ride', kinds: ['mul', 'numberline'], power: 47 },
			{ id: 'wedge-dive', kinds: ['missing'], power: 63 }
		]
	},
	{
		// Oryx dammah. Once all over the edge of the Sahara; today wild in Chad again.
		id: 'scimitar-oryx',
		tier: 4,
		maxHp: 219,
		catchRate: 0.3,
		habitats: ['dunes', 'oasis'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		attacks: [
			{ id: 'hoof-scrape', kinds: ['mul', 'sub'], power: 32 },
			{ id: 'white-dash', kinds: ['missing'], power: 47 },
			{ id: 'horn-sweep', kinds: ['missing'], power: 62 }
		]
	},
	{
		// Ammotragus lervia. Dry mountains in North Africa, such as the volcanic Tibesti Mountains in the Sahara.
		id: 'barbary-sheep',
		tier: 4,
		maxHp: 225,
		catchRate: 0.3,
		habitats: ['canyon', 'lava-field'],
		realms: ['land'],
		favours: 'rocks',
		carries: true,
		attacks: [
			{ id: 'beard-shake', kinds: ['missing'], power: 32 },
			{ id: 'cliff-jump', kinds: ['div', 'missing'], power: 46 },
			{ id: 'horn-clash', kinds: ['missing'], power: 60 }
		]
	},
	{
		// Equus africanus. Rocky and volcanic desert in Eritrea, Ethiopia and Somalia, also the salty Dallol Depression.
		id: 'wild-donkey',
		tier: 4,
		maxHp: 222,
		catchRate: 0.3,
		habitats: ['lava-field', 'salt-pan'],
		realms: ['land'],
		favours: 'rocks',
		carries: true,
		pulls: true,
		attacks: [
			{ id: 'loud-bray', kinds: ['mul', 'kroner'], power: 32 },
			{ id: 'stone-trot', kinds: ['missing'], power: 46 },
			{ id: 'back-kick', kinds: ['missing'], power: 61 }
		]
	},
	{
		// Naja haje. North and West Africa down to Kenya, often near water.
		id: 'egyptian-cobra',
		tier: 4,
		maxHp: 210,
		catchRate: 0.35,
		habitats: ['oasis'],
		realms: ['land'],
		favours: 'water',
		attacks: [
			{ id: 'slow-sway', kinds: ['missing'], power: 33 },
			{ id: 'loud-hiss', kinds: ['sequence', 'double'], power: 47 },
			{ id: 'hood-strike', kinds: ['missing'], power: 63 }
		]
	},
	{
		// Varanus niloticus. Along the Nile and by rivers and lakes in most of Africa south of the Sahara.
		id: 'nile-monitor',
		tier: 4,
		maxHp: 213,
		catchRate: 0.35,
		habitats: ['oasis'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'river-glide', kinds: ['div', 'sqrt'], power: 33 },
			{ id: 'claw-climb', kinds: ['missing'], power: 47 },
			{ id: 'tail-crack', kinds: ['missing'], power: 63 }
		]
	},
	{
		// Camelus dromedarius. North Africa and Arabia, living with people; wild herds in Australia. It carries salt across the Danakil salt desert.
		id: 'dromedary',
		tier: 5,
		maxHp: 315,
		catchRate: 0.2,
		habitats: ['dunes', 'salt-pan', 'outback'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		pulls: true,
		attacks: [
			{ id: 'lip-flap', kinds: ['mul', 'kroner'], power: 38 },
			{ id: 'sand-stomp', kinds: ['missing'], power: 50 },
			{ id: 'hump-bump', kinds: ['missing'], power: 66 },
			{ id: 'desert-march', kinds: ['missing'], power: 77 }
		]
	},
	{
		// Osphranter rufus. Dry grassland and desert all over inland Australia.
		id: 'red-kangaroo',
		tier: 5,
		maxHp: 300,
		catchRate: 0.2,
		habitats: ['outback'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		attacks: [
			{ id: 'forearm-lick', kinds: ['missing'], power: 40 },
			{ id: 'boxing-jab', kinds: ['mul', 'double'], power: 53 },
			{ id: 'giant-leap', kinds: ['missing'], power: 70 }
		]
	},
	{
		// Struthio camelus. Dry plains in Africa; lives on the Makgadikgadi salt pans even in the dry season.
		id: 'ostrich',
		tier: 5,
		maxHp: 300,
		catchRate: 0.2,
		habitats: ['salt-pan', 'dunes'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		pulls: true,
		attacks: [
			{ id: 'big-blink', kinds: ['sequence', 'sqrt'], power: 40 },
			{ id: 'feather-dance', kinds: ['missing'], power: 53 },
			{ id: 'sprint-kick', kinds: ['missing'], power: 71 }
		]
	},
	{
		// Loxodonta africana. Dry river beds in the Namib Desert in Namibia.
		id: 'desert-elephant',
		tier: 5,
		maxHp: 315,
		catchRate: 0.2,
		habitats: ['dunes', 'canyon', 'oasis'],
		realms: ['land'],
		favours: 'water',
		carries: true,
		pulls: true,
		attacks: [
			{ id: 'dust-bath', kinds: ['div', 'barchart'], power: 38 },
			{ id: 'well-dig', kinds: ['missing'], power: 49 },
			{ id: 'trunk-swing', kinds: ['missing'], power: 65 },
			{ id: 'earth-shake', kinds: ['missing'], power: 76 }
		]
	},
	{
		// Panthera leo. Africa and India; some live in the Namib Desert and by the Etosha salt pan.
		id: 'lion',
		tier: 5,
		maxHp: 303,
		catchRate: 0.2,
		habitats: ['salt-pan', 'dunes'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		attacks: [
			{ id: 'lazy-stretch', kinds: ['missing', 'shape'], power: 39 },
			{ id: 'mane-shake', kinds: ['missing'], power: 52 },
			{ id: 'pride-run', kinds: ['missing'], power: 67 },
			{ id: 'mighty-roar', kinds: ['missing'], power: 79 }
		]
	},
	{
		// Crocodylus suchus. West and Central Africa, also water holes in the Sahara in Mauritania and Chad.
		id: 'desert-crocodile',
		tier: 5,
		maxHp: 312,
		catchRate: 0.2,
		habitats: ['oasis'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'still-float', kinds: ['div', 'numberline'], power: 38 },
			{ id: 'cave-wait', kinds: ['missing'], power: 50 },
			{ id: 'jaw-snap', kinds: ['missing'], power: 67 }
		]
	},
	{
		// Diceros bicornis. Eastern and southern Africa; some live in the rocky desert of Namibia, among old lava hills.
		id: 'black-rhino',
		tier: 5,
		maxHp: 315,
		catchRate: 0.2,
		habitats: ['lava-field', 'canyon'],
		realms: ['land'],
		favours: 'rocks',
		carries: true,
		attacks: [
			{ id: 'mud-roll', kinds: ['mul', 'sqrt'], power: 38 },
			{ id: 'lip-grab', kinds: ['missing'], power: 49 },
			{ id: 'horn-push', kinds: ['missing'], power: 65 },
			{ id: 'rhino-rush', kinds: ['missing'], power: 76 }
		]
	}
];
