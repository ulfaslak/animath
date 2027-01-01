import type { AnimalDetails, SpeciesColors } from './colors';

/** The Arctic's species' fur and accent, by id ([[DESIGN]] § Palette). */
export const ARCTIC_ANIMAL_COLORS: Readonly<Record<string, SpeciesColors>> = {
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
export const ARCTIC_DETAILS = {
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
} as const satisfies AnimalDetails;
