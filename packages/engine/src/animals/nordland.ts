import type { AnimalSpec } from './types.js';

/**
 * Nordland's 50 species (#89), the first land's: three waves, the land's
 * small and big animals and the sea's. They are all there are: the count a
 * kid works towards (50) never moves under them, so a new species goes in its
 * own land's file.
 */
export const NORDLAND_ANIMALS: readonly AnimalSpec[] = [
	{
		id: 'squirrel',
		tier: 1,
		maxHp: 20,
		catchRate: 0.9,
		habitats: ['meadow', 'forest'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'nut-toss', kinds: ['add', 'sub'], power: 4 },
			{ id: 'scurry-kick', kinds: ['add', 'sub', 'missing'], power: 6 }
		]
	},
	{
		id: 'rabbit',
		tier: 1,
		maxHp: 22,
		catchRate: 0.85,
		habitats: ['meadow'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'hop', kinds: ['add', 'numberline'], power: 4 },
			{ id: 'thump', kinds: ['sub', 'missing'], power: 6 },
			{ id: 'burrow-bite', kinds: ['sequence'], power: 8 }
		]
	},
	{
		// A tier-1 animal of the river (with the brown rat and the toad since #89).
		// It counts in hops: sequences and times tables, where the squirrel and the
		// rabbit ask sums.
		id: 'frog',
		tier: 1,
		maxHp: 21,
		catchRate: 0.8,
		habitats: ['river'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'croak', kinds: ['sequence'], power: 4 },
			{ id: 'tongue-flick', kinds: ['double', 'mul'], power: 5 },
			{ id: 'big-splash', kinds: ['double', 'mul', 'sequence'], power: 7 }
		]
	},
	{
		id: 'fox',
		tier: 2,
		maxHp: 35,
		catchRate: 0.6,
		habitats: ['meadow', 'forest'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'nip', kinds: ['sub', 'missing'], power: 6 },
			{ id: 'pounce', kinds: ['double', 'mul', 'numberline'], power: 9 },
			{ id: 'trick', kinds: ['sequence'], power: 12 }
		]
	},
	{
		id: 'otter',
		tier: 2,
		maxHp: 32,
		catchRate: 0.65,
		habitats: ['river'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'splash', kinds: ['add', 'sub'], power: 5 },
			{ id: 'tail-whip', kinds: ['double', 'mul', 'missing'], power: 9 }
		]
	},
	{
		id: 'deer',
		tier: 3,
		maxHp: 50,
		catchRate: 0.5,
		habitats: ['forest', 'meadow'],
		realms: ['land'],
		favours: 'trees',
		carries: true,
		attacks: [
			{ id: 'kick', kinds: ['mul'], power: 8 },
			{ id: 'antler-charge', kinds: ['div', 'mul', 'numberline'], power: 12 }
		]
	},
	{
		id: 'wolf',
		tier: 4,
		maxHp: 70,
		catchRate: 0.35,
		habitats: ['forest', 'mountain'],
		realms: ['land'],
		favours: 'rocks',
		carries: true,
		attacks: [
			{ id: 'bite', kinds: ['mul'], power: 10 },
			{ id: 'howl', kinds: ['sequence'], power: 14 },
			{ id: 'lunge', kinds: ['div', 'sqrt'], power: 18 }
		]
	},
	{
		id: 'bear',
		tier: 5,
		maxHp: 100,
		catchRate: 0.2,
		habitats: ['mountain', 'forest'],
		realms: ['land'],
		favours: 'rocks',
		carries: true,
		attacks: [
			{ id: 'swipe', kinds: ['mul'], power: 12 },
			{ id: 'roar', kinds: ['sequence'], power: 16 },
			{ id: 'maul', kinds: ['div', 'sqrt'], power: 22 },
			{ id: 'crush', kinds: ['sqrt', 'sequence'], power: 28 }
		]
	},
	// The small animals of the Nordic countryside (#89 wave 1), by tier and then
	// as the issue lists them. Their numbers sit inside the bands #89 sets for
	// each tier round the prototype animals' (tier 1: 18–26 HP, catch 0.8–0.9,
	// powers 3–8; tier 2: 30–36, 0.6–0.7, 5–12), and their shape gives each its
	// character: the hedgehog a tank with a weak first attack, the shrew a glass
	// cannon. A tier-1 animal asks times tables only on a later attack, and
	// nothing below tier 3 asks division or square roots. Only the squirrel, the
	// rabbit and the frog are starters (`party/starters.ts`): the rest are caught.
	{
		id: 'shrew',
		tier: 1,
		maxHp: 18,
		catchRate: 0.9,
		habitats: ['meadow', 'forest'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'squeak', kinds: ['sequence'], power: 5 },
			{ id: 'hungry-bite', kinds: ['add', 'sub'], power: 8 }
		]
	},
	{
		id: 'wood-mouse',
		tier: 1,
		maxHp: 19,
		catchRate: 0.9,
		habitats: ['forest', 'meadow'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'scamper', kinds: ['add'], power: 4 },
			{ id: 'seed-stash', kinds: ['add', 'missing'], power: 6 },
			{ id: 'long-jump', kinds: ['sequence', 'numberline'], power: 8 }
		]
	},
	{
		id: 'brown-rat',
		tier: 1,
		maxHp: 22,
		catchRate: 0.85,
		habitats: ['river', 'meadow'],
		realms: ['land'],
		favours: 'water',
		attacks: [
			{ id: 'gnaw', kinds: ['sub'], power: 4 },
			{ id: 'rat-race', kinds: ['add', 'sub', 'numberline'], power: 6 },
			{ id: 'tail-swish', kinds: ['sequence', 'missing'], power: 8 }
		]
	},
	{
		id: 'hedgehog',
		tier: 1,
		maxHp: 26,
		catchRate: 0.85,
		habitats: ['meadow', 'forest'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'sniff', kinds: ['add'], power: 3 },
			{ id: 'curl-up', kinds: ['sequence'], power: 5 },
			{ id: 'spike-roll', kinds: ['add', 'sub'], power: 7 }
		]
	},
	{
		id: 'mole',
		tier: 1,
		maxHp: 22,
		catchRate: 0.85,
		habitats: ['meadow'],
		realms: ['land'],
		favours: 'open',
		attacks: [
			{ id: 'dig', kinds: ['add', 'sub'], power: 4 },
			{ id: 'molehill', kinds: ['missing', 'double', 'mul'], power: 8 }
		]
	},
	{
		id: 'common-lizard',
		tier: 1,
		maxHp: 19,
		catchRate: 0.9,
		habitats: ['meadow', 'mountain'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'sun-dash', kinds: ['add', 'numberline'], power: 4 },
			{ id: 'tail-trick', kinds: ['sequence'], power: 6 },
			{ id: 'quick-snap', kinds: ['add', 'sub'], power: 8 }
		]
	},
	{
		id: 'common-toad',
		tier: 1,
		maxHp: 23,
		catchRate: 0.8,
		habitats: ['river', 'forest'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'puff-up', kinds: ['sequence'], power: 4 },
			{ id: 'sticky-tongue', kinds: ['add', 'double', 'mul'], power: 5 },
			{ id: 'big-hop', kinds: ['double', 'mul', 'sequence', 'numberline'], power: 7 }
		]
	},
	{
		id: 'robin',
		tier: 1,
		maxHp: 19,
		catchRate: 0.9,
		habitats: ['forest', 'meadow'],
		realms: ['land', 'air'],
		favours: 'trees',
		attacks: [
			{ id: 'song', kinds: ['sequence'], power: 5 },
			{ id: 'peck', kinds: ['add', 'sub'], power: 6 },
			{ id: 'red-chest', kinds: ['add', 'missing'], power: 8 }
		]
	},
	{
		id: 'stag-beetle',
		tier: 1,
		maxHp: 24,
		catchRate: 0.8,
		habitats: ['forest'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'jaw-snap', kinds: ['add', 'sub'], power: 4 },
			{ id: 'wrestle', kinds: ['missing', 'sequence'], power: 7 }
		]
	},
	{
		id: 'roe-deer',
		tier: 2,
		maxHp: 31,
		catchRate: 0.65,
		habitats: ['meadow', 'forest'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'bark', kinds: ['add', 'sub'], power: 6 },
			{ id: 'spring', kinds: ['double', 'mul', 'numberline'], power: 9 },
			{ id: 'white-flash', kinds: ['sequence', 'missing'], power: 11 }
		]
	},
	{
		id: 'badger',
		tier: 2,
		maxHp: 35,
		catchRate: 0.6,
		habitats: ['forest', 'meadow'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'snuffle', kinds: ['add', 'sub'], power: 6 },
			{ id: 'dig-in', kinds: ['double', 'mul'], power: 9 },
			{ id: 'badger-charge', kinds: ['missing', 'sequence'], power: 11 }
		]
	},
	{
		id: 'pine-marten',
		tier: 2,
		maxHp: 32,
		catchRate: 0.65,
		habitats: ['forest'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'tree-leap', kinds: ['add', 'sub', 'numberline'], power: 6 },
			{ id: 'quick-paws', kinds: ['double', 'mul'], power: 9 },
			{ id: 'marten-bite', kinds: ['sequence'], power: 12 }
		]
	},
	{
		id: 'stoat',
		tier: 2,
		maxHp: 30,
		catchRate: 0.7,
		habitats: ['meadow', 'mountain'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'stoat-dance', kinds: ['sequence', 'numberline'], power: 7 },
			{ id: 'quick-bite', kinds: ['double', 'mul', 'missing'], power: 10 }
		]
	},
	{
		id: 'adder',
		tier: 2,
		maxHp: 30,
		catchRate: 0.65,
		habitats: ['meadow', 'mountain'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'hiss', kinds: ['sub', 'missing'], power: 6 },
			{ id: 'zigzag', kinds: ['sequence', 'numberline'], power: 8 },
			{ id: 'strike', kinds: ['double', 'mul'], power: 11 }
		]
	},
	{
		id: 'grey-heron',
		tier: 2,
		maxHp: 33,
		catchRate: 0.65,
		habitats: ['river'],
		realms: ['land', 'air'],
		favours: 'water',
		attacks: [
			{ id: 'wade', kinds: ['add', 'sub'], power: 6 },
			{ id: 'spear-beak', kinds: ['double', 'mul', 'missing'], power: 10 }
		]
	},
	{
		// Talon Grab asks doubling, times tables and missing numbers, not the division #89
		// wrote for it: nothing below tier 3 asks division ([[DECISIONS]] § Gameplay).
		id: 'tawny-owl',
		tier: 2,
		maxHp: 32,
		catchRate: 0.65,
		habitats: ['forest'],
		realms: ['land', 'air'],
		favours: 'trees',
		attacks: [
			{ id: 'hoot', kinds: ['sequence'], power: 5 },
			{ id: 'silent-swoop', kinds: ['double', 'mul'], power: 8 },
			{ id: 'talon-grab', kinds: ['double', 'mul', 'missing'], power: 11 }
		]
	},
	{
		id: 'raccoon',
		tier: 2,
		maxHp: 34,
		catchRate: 0.65,
		habitats: ['forest', 'river'],
		realms: ['land'],
		favours: 'water',
		attacks: [
			{ id: 'wash-up', kinds: ['add', 'sub'], power: 5 },
			{ id: 'clever-paws', kinds: ['missing', 'double', 'mul'], power: 8 },
			{ id: 'bandit-mask', kinds: ['sequence'], power: 11 }
		]
	},
	{
		id: 'beaver',
		tier: 2,
		maxHp: 36,
		catchRate: 0.6,
		habitats: ['river'],
		realms: ['land', 'water'],
		favours: 'water',
		attacks: [
			{ id: 'tail-slap', kinds: ['add', 'sub'], power: 5 },
			{ id: 'tree-gnaw', kinds: ['double', 'mul', 'missing'], power: 9 }
		]
	},
	{
		// The common buzzard (musvåge), Denmark's commonest bird of prey (#91): it
		// hunts over the open fields from a perch at the edge of the woods, so it
		// lives in the meadow and favours the trees; in #89's tier-2 band.
		id: 'buzzard',
		tier: 2,
		maxHp: 33,
		catchRate: 0.65,
		habitats: ['meadow'],
		realms: ['land', 'air'],
		favours: 'trees',
		attacks: [
			{ id: 'mew', kinds: ['add', 'sub'], power: 6 },
			{ id: 'sky-circles', kinds: ['sequence'], power: 9 },
			{ id: 'talon-drop', kinds: ['double', 'mul', 'missing'], power: 11 }
		]
	},
	// The big animals of the Nordic countryside (#89 wave 2), by tier and then as
	// the issue lists them, inside #89's bands (tier 3: 46–56 HP, catch 0.45–0.5,
	// two attacks of power 8–13; tier 4: 66–72, 0.3–0.35, three of 10–19; tier 5:
	// 105–110, 0.2, three or four of 12–27, which the bear stays outside of as it
	// was). The mute swan swims, as the toad and the beaver do.
	{
		id: 'wild-boar',
		tier: 3,
		maxHp: 56,
		catchRate: 0.45,
		habitats: ['forest'],
		realms: ['land'],
		favours: 'trees',
		carries: true,
		attacks: [
			{ id: 'snout-dig', kinds: ['mul'], power: 8 },
			{ id: 'tusk-charge', kinds: ['div', 'mul'], power: 13 }
		]
	},
	{
		id: 'mute-swan',
		tier: 3,
		maxHp: 48,
		catchRate: 0.5,
		habitats: ['river'],
		realms: ['land', 'water', 'air'],
		favours: 'water',
		attacks: [
			{ id: 'big-hiss', kinds: ['mul'], power: 8 },
			{ id: 'wing-beat', kinds: ['div', 'mul'], power: 12 }
		]
	},
	{
		id: 'eagle-owl',
		tier: 3,
		maxHp: 46,
		catchRate: 0.5,
		habitats: ['mountain', 'forest'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'orange-eyes', kinds: ['sequence', 'mul', 'numberline'], power: 9 },
			{ id: 'night-strike', kinds: ['div', 'sqrt'], power: 13 }
		]
	},
	{
		id: 'lynx',
		tier: 4,
		maxHp: 66,
		catchRate: 0.35,
		habitats: ['forest', 'mountain'],
		realms: ['land'],
		favours: 'trees',
		attacks: [
			{ id: 'stalk', kinds: ['mul'], power: 11 },
			{ id: 'snow-paws', kinds: ['sequence'], power: 15 },
			{ id: 'great-pounce', kinds: ['div', 'sqrt'], power: 19 }
		]
	},
	{
		id: 'wolverine',
		tier: 4,
		maxHp: 72,
		catchRate: 0.3,
		habitats: ['mountain'],
		realms: ['land'],
		favours: 'rocks',
		attacks: [
			{ id: 'growl', kinds: ['mul'], power: 10 },
			{ id: 'snow-dig', kinds: ['sequence'], power: 14 },
			{ id: 'never-give-up', kinds: ['div', 'sqrt'], power: 18 }
		]
	},
	{
		id: 'golden-eagle',
		tier: 4,
		maxHp: 66,
		catchRate: 0.35,
		habitats: ['mountain'],
		realms: ['land', 'air'],
		favours: 'rocks',
		attacks: [
			{ id: 'soar', kinds: ['mul'], power: 10 },
			{ id: 'sky-dive', kinds: ['sequence', 'mul'], power: 15 },
			{ id: 'golden-talons', kinds: ['div', 'sqrt'], power: 19 }
		]
	},
	{
		// The sea eagle to a kid (havørn): its id is the species' full name. It hunts
		// fish over the deep water too, so it flies over the sea as well as the river.
		id: 'white-tailed-eagle',
		tier: 4,
		maxHp: 68,
		catchRate: 0.35,
		habitats: ['river'],
		realms: ['land', 'air'],
		skies: ['river', 'sea'],
		favours: 'water',
		attacks: [
			{ id: 'glide', kinds: ['mul'], power: 10 },
			{ id: 'fish-grab', kinds: ['sequence'], power: 14 },
			{ id: 'huge-wings', kinds: ['div', 'sqrt'], power: 18 }
		]
	},
	{
		id: 'moose',
		tier: 5,
		maxHp: 110,
		catchRate: 0.2,
		habitats: ['forest', 'river'],
		realms: ['land'],
		favours: 'water',
		carries: true,
		attacks: [
			{ id: 'munch', kinds: ['mul'], power: 12 },
			{ id: 'lake-dip', kinds: ['sequence'], power: 17 },
			{ id: 'antler-shove', kinds: ['div', 'sqrt'], power: 24 }
		]
	},
	{
		// In the forest, where it lives in nature (Białowieża), not the meadow: the
		// meadow has no tier-4 animal, so a tier-5 one there would be much of what a
		// tier-4 lead meets in it (#89).
		id: 'european-bison',
		tier: 5,
		maxHp: 105,
		catchRate: 0.2,
		habitats: ['forest'],
		realms: ['land'],
		favours: 'open',
		carries: true,
		attacks: [
			{ id: 'stamp', kinds: ['mul'], power: 12 },
			{ id: 'dust-bath', kinds: ['sequence'], power: 16 },
			{ id: 'head-butt', kinds: ['div', 'sqrt'], power: 22 },
			{ id: 'stampede', kinds: ['sqrt', 'sequence'], power: 27 }
		]
	},
	// The sea animals: they live out on the deep water, in the sea biome, and
	// only there (realm water), so a kid meets them only from the boat, with
	// an animal that swims. One or more of each tier from 1 to 5, as on land,
	// each the twin in numbers of a named land animal of its tier (HP, catch
	// rate, and its attacks' number and powers: the crab the rabbit's, the
	// starfish the frog's, the moon jellyfish the wood mouse's, the plaice the
	// mole's, the turtle the otter's, the lion's mane the adder's, the lobster
	// the badger's, the dolphin the red deer's, the harbour seal the wild
	// boar's, the porpoise the mute swan's, the octopus the wolf's, the grey
	// seal the wolverine's, the whale the bear's and the orca the European
	// bison's), so a battle at sea is exactly as hard as one on land of its
	// size; only what the puzzles ask is their own. The small ones ask sums,
	// number patterns and number lines, never a times-table sum (a pattern may double, as
	// the rabbit's and the frog's do).
	{
		id: 'crab',
		tier: 1,
		maxHp: 22,
		catchRate: 0.85,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'pinch', kinds: ['add'], power: 4 },
			{ id: 'claw-clap', kinds: ['add', 'sub'], power: 6 },
			{ id: 'crab-walk', kinds: ['sequence', 'numberline'], power: 8 }
		]
	},
	{
		id: 'starfish',
		tier: 1,
		maxHp: 21,
		catchRate: 0.8,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'spin', kinds: ['sequence'], power: 4 },
			{ id: 'arm-slap', kinds: ['add', 'sub'], power: 5 },
			{ id: 'star-slam', kinds: ['add', 'sub'], power: 7 }
		]
	},
	{
		id: 'turtle',
		tier: 2,
		maxHp: 32,
		catchRate: 0.65,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'flipper-flap', kinds: ['add', 'sub'], power: 5 },
			{ id: 'shell-bump', kinds: ['sequence', 'missing'], power: 9 }
		]
	},
	{
		id: 'dolphin',
		tier: 3,
		maxHp: 50,
		catchRate: 0.5,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'click', kinds: ['sequence', 'add', 'numberline'], power: 8 },
			{ id: 'leap', kinds: ['div', 'mul'], power: 12 }
		]
	},
	{
		id: 'octopus',
		tier: 4,
		maxHp: 70,
		catchRate: 0.35,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'wiggle', kinds: ['mul'], power: 10 },
			{ id: 'ink-puff', kinds: ['sequence'], power: 14 },
			{ id: 'octo-hug', kinds: ['div', 'sqrt'], power: 18 }
		]
	},
	{
		id: 'whale',
		tier: 5,
		maxHp: 100,
		catchRate: 0.2,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'bubbles', kinds: ['mul'], power: 12 },
			{ id: 'whale-song', kinds: ['sequence'], power: 16 },
			{ id: 'spout', kinds: ['div', 'sqrt'], power: 22 },
			{ id: 'big-wave', kinds: ['sqrt', 'sequence'], power: 28 }
		]
	},
	// #89's third wave: the sea of the Nordic countryside, after the whale.
	{
		id: 'moon-jellyfish',
		tier: 1,
		maxHp: 19,
		catchRate: 0.9,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'drift', kinds: ['add', 'numberline'], power: 4 },
			{ id: 'pulse', kinds: ['sequence'], power: 6 },
			{ id: 'wobble', kinds: ['add', 'sub'], power: 8 }
		]
	},
	{
		id: 'plaice',
		tier: 1,
		maxHp: 22,
		catchRate: 0.85,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'sand-hide', kinds: ['add', 'sub'], power: 4 },
			{ id: 'flat-flip', kinds: ['add', 'sequence'], power: 8 }
		]
	},
	{
		// The lion's mane to a kid (brandmand): its id is the species' full name.
		id: 'lions-mane-jellyfish',
		tier: 2,
		maxHp: 30,
		catchRate: 0.65,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'long-strands', kinds: ['sub', 'missing', 'numberline'], power: 6 },
			{ id: 'sting', kinds: ['sequence'], power: 8 },
			{ id: 'fire-mane', kinds: ['double', 'mul'], power: 11 }
		]
	},
	{
		id: 'lobster',
		tier: 2,
		maxHp: 35,
		catchRate: 0.6,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'feeler-tap', kinds: ['add', 'sub'], power: 6 },
			{ id: 'crusher-claw', kinds: ['double', 'mul'], power: 9 },
			{ id: 'tail-flip', kinds: ['missing', 'sequence', 'numberline'], power: 11 }
		]
	},
	{
		// Water only, like every sea animal: seals haul out on sandbanks in nature, but an
		// amphibious animal living only in the sea is a kind the rules don't have (#89).
		id: 'harbour-seal',
		tier: 3,
		maxHp: 56,
		catchRate: 0.45,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'whiskers', kinds: ['mul'], power: 8 },
			{ id: 'belly-flop', kinds: ['div', 'mul'], power: 13 }
		]
	},
	{
		// The porpoise to a kid (marsvin).
		id: 'harbour-porpoise',
		tier: 3,
		maxHp: 48,
		catchRate: 0.5,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'echo', kinds: ['mul', 'sequence', 'numberline'], power: 8 },
			{ id: 'puff-and-dive', kinds: ['div', 'mul'], power: 12 }
		]
	},
	{
		id: 'grey-seal',
		tier: 4,
		maxHp: 72,
		catchRate: 0.3,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'seal-song', kinds: ['mul'], power: 10 },
			{ id: 'rock-flop', kinds: ['sequence'], power: 14 },
			{ id: 'big-bite', kinds: ['div', 'sqrt'], power: 18 }
		]
	},
	{
		id: 'orca',
		tier: 5,
		maxHp: 105,
		catchRate: 0.2,
		habitats: ['sea'],
		realms: ['water'],
		favours: 'water',
		attacks: [
			{ id: 'whistle', kinds: ['mul'], power: 12 },
			{ id: 'pod-hunt', kinds: ['sequence'], power: 16 },
			{ id: 'tail-slap', kinds: ['div', 'sqrt'], power: 22 },
			{ id: 'wave-wash', kinds: ['sqrt', 'sequence'], power: 27 }
		]
	}
];
