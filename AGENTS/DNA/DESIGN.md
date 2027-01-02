# Design

Brand, look and voice. Screen layouts are in [[UI_SPEC]]; gameplay is in [[PRODUCT]].

## Users

Kids aged roughly 6–12, playing alone or with friends, in the same room or in the same world, on the devices [[PRODUCT]] §2 names. Some are early readers. All of them will find every bug, so the game has to be forgiving of mashed keys, mashed taps and wrong answers.

## Personality

Cheerful, kind, a little silly. The world is sunny and safe. Animals act like real animals: they bite, maul, roar and pounce, and a bear is *fierce*. What stays out is death, blood and real fear: a knocked-out animal is *tired*, not hurt. Winning feels big; losing feels like "go again".

## Aesthetic direction

**Colourful, cheerful low-poly.** Flat-shaded geometry, saturated but soft colours, warm sunlight with soft shadows, visible facets. The reference image is a Blender low-poly diorama: a tidy patch of world seen from a fixed diagonal angle, like a toy set on a table. Everything the camera sees should look like it could be picked up.

Rules that follow from that:

- **Fixed camera** ([[DECISIONS]] § Client). The world reads as a diorama because the angle never changes.
- **Facets, not textures.** Colour comes from materials and lighting, not image textures. `flatShading: true` everywhere.
- **Chunky silhouettes.** Trees are a cone on a cylinder, rocks are a dodecahedron, tents are a pyramid with the druid standing in front (a robe that is a six-sided cone, a round head with a white beard and a big round nose, a staff with a green gem, and his tell, a tall floppy hat: a crown whose tip bends over, a gold bobble on its tip, a gold band, a feather; a brim narrow enough that the camera, looking down, still sees his face) and his iron pot on a campfire of two crossed logs beside him, reeds a thin stalk with a brown head, flowers and bushes a twenty-sided ball, the boat half a cone laid on its side, wide at the stern, with a coral rim and a little deck across its front half. Animals are boxes, spheres and cones with one exaggerated tell each — the squirrel's curled tail, the rabbit's ears, the frog's eyes on top of its head, the deer's antlers — because at the game's camera a bear is 40 px tall and a squirrel 15. A curve is a torus arc (the squirrel's tail) or a five-sided tube tapering to a point (the octopus's arms, the whale's spout). A sea animal is only ever seen swimming, its lower part under the water ([[UI_SPEC]] § Battle mode), so its tell stands in its top part and reads from the camera above whichever way it swims: the octopus's arms curl up round its head, the starfish stands upright on one arm. Real models keep that vocabulary: few polygons, readable at 40 px tall.
- **Warm light.** One sun (slightly warm white) casting soft shadows, plus a hemisphere fill so shadows stay coloured, never black, and a small warm glow at each campfire: the ground round the fire turns golden, and the tent's side, the pot and the trees and grass nearest it catch the light, as a little lamp hanging over the fire would light them. It is painted, not a light ([[DECISIONS]] § Client), so the druid and passers-by don't catch it.
- **Gentle motion.** Steps hop and swing the trainer's arms; the druid is never still ([[UI_SPEC]] § Explore mode, "The druid"). Nothing snaps.
- **A little juice, no new assets.** Moments get a small flourish made from what is already in the game — a lunge, a shake, a ring of dust, a burst of confetti in the palette's colours, sparkles along an HP bar, an iris into battle. A flourish marks a moment the screen already shows; it never hides text or the animal it is about, never leaves the scene, never delays a key and never fills the screen with a flash ([[UI_SPEC]] § Sound and juice). Size one against the thing it frames, in a frame, not by its numbers.
- **Size follows tier.** On land the smallest figure is a tier-1 animal and the biggest a tier-5 one, and an animal two tiers up is always bigger; the shrew, the stag beetle and the robin are smaller than the squirrel, the sea eagle bigger than the golden eagle, the eagle-owl bigger than the tawny owl, the moose is the tallest on land, and the desert elephant the biggest. Nothing stands taller than the moose, the dromedary and the ostrich included: a taller animal's hat, and the leash thrown at it, leave the top of a battle's picture (`battle-scene.test.ts`). At sea the blue whale is the biggest, the humpback whale the biggest of Nordland's sea, the grey seal bigger than the harbour seal, the porpoise smaller than the dolphin and the lion's mane bigger than the moon jellyfish (`animals.test.ts`).
- **Gear and figures.** The skis are two red planks with turned-up tips, white bindings and two poles, with a spray of snow at speed. The dog sled has runners curled at the front, a slatted bed with a blue load, a handlebar, and two traces from its front to the lead's harness. The sandboard is coral with a cream stripe and turned-up tips. The dune buggy is sunny yellow, open, on four dark tyres, with round lamps, a bar behind the seat and a coral flag on a whip. A moose's antler is a flat seven-sided palm with points round its rim, on a short beam. The eagles (golden eagle, sea eagle, gyrfalcon) stand with their wings half open. In flight a wing folded down the bird's side (the owls', the buzzard's) is turned out and stretched to a span; one laid back along the body (the robin's, the heron's, the swan's) swings out about its front edge and lies flat, so nothing of it reaches across the back, stretched less; an eagle's half-open wing is only lifted. A penguin's flippers are not wings. The stag beetle's jaws are the deer's antlers laid forward.

## Palette

Hex values are the ones in `packages/client/src/render/palette.ts` (the animals' in `render/figures/<land>-colors.ts`) and `styles.css`; change both together. A few belong to one picture and live in its component: the coin's rims (`Coin.svelte`), the puzzle badge's rim (`Tick.svelte`), the tools' pale edge (`ItemIcon.svelte`, and `clearing.ts` for the tool in the trainer's fist), the hint's wand (`WandIcon.svelte`) and the amber of a "−N" (`DoctorCard.svelte`).

| Role                 | Hex       | Notes                                        |
| -------------------- | --------- | -------------------------------------------- |
| Sky / background     | `#8fd3f4` | Also the fog colour.                         |
| Grass                | `#8bd66b` | The meadow's.                                |
| Tall grass           | `#63b94a` | Darker, so encounter tiles read at a glance; blades `#4fa83d`. |
| Sand                 | `#f3d9a4` |                                              |
| Water                | `#5ec8f2` | Sits lower than land. The shallows along every shore. |
| Deep water           | `#3f9fdc` | The sea: water with water all round it, two tiles out. Bluer and darker than the shallows, so where sea animals live reads at a glance, as tall grass does on land. |
| Rock                 | `#a8a39e` / `#8e8a86`, `#a39e98` | Tile / boulder, in two greys. The peaks (rock at height 3 and up) are paler, `#bdb9b4`, and most of their boulders wear a snow cap, `#f3f6f4` (a cool white, never the figures' warm one). |
| Tree trunk           | `#8b5a3c` |                                              |
| Tree canopy          | `#2c7a43` / `#3a8f4c` / `#2f8a55` | Three dark greens, mixed randomly: trees grow only in the forest. The starter stage's bushes keep `#3e9e4f` / `#62bf5f`. |
| Tent cloth           | `#f2a65a` | Door `#d47c2a`.                              |
| The druid     | robe `#8a5fd0`, hat `#4a2f96`, belt, hat band and the bobble on its tip warn `#f5b83d`, feather trainer coral `#ff7e6b`, skin `#ffcfb0`, nose `#f5a48a`, beard off-white, eyes near-black, staff trunk `#8b5a3c`, gem good `#56c271` | `DOCTOR_COLORS`: purple and gold, a storybook witch's colours, the robe paler than the hat so the hat's shape reads against it; the gem is the druid's green. |
| His Christmas hat and button | Santa red `#d63a3a` (the button's darker edge `#a82626`), fur off-white `#fff4e6`; the button's rim, glow and bubble warn `#f5b83d`, its tree `#3a9a52` on `#2c7a43` with a trunk `#8b5a3c` and red baubles | 1 to 27 December ([[PRODUCT]] §4 "The Christmas calendar"): the hat swaps the purple for Santa red with a fur brim and bobble; the button (`FestiveButton.svelte`) and the calendar card's title wear the same red. |
| His holiday hats and buttons | jester red `#e0553f` and teal `#3cb8b0`; eggshell `#fff4e6` and chick `#ffd84d`; pumpkin `#ff9f43` and `#f07f1e`. The buttons and titles, white words on them: purple `#7d4fc4`, green `#3a8a4c`, orange `#c2570c` | Fastelavn, Easter and Halloween ([[PRODUCT]] §4 "The holidays"). |
| His campfire         | pot `#3e3947`, rim `#5c5566`; potion good `#56c271`, bubbles `#c6f2b4`; flames fire `#ffb347`, accent `#ff9f43` and warn `#f5b83d`; logs trunk | The potion, its bubbles and the flames are unlit, so they glow. The potion is the green of a full HP bar and of the druid's sparkles. |
| Fire / warm accent   | `#ffb347` | Also the UI accent (`--accent: #ff9f43`).    |
| Trainer (player)     | `#ff7e6b` shirt, `#ffcfb0` skin, `#2f4fa8` shorts, `#3d7be8` cap | The trainers are the only figures in blue shorts, so none reads as an animal. |
| Other trainers       | shirts `#f5c84a`, `#56c271`, `#9b6bd6`, `#f07fb0`, `#3cb8b0`, `#e0553f`, `#6cc3f0`, `#a8d84e`; caps `#2fa39a`, `#ff9f43`, `#f5c84a`, `#7a4fc0`, `#ff7e6b`, `#e0553f` | `TRAINER_LOOKS`: other players wear a shirt and a cap picked by their name, so a friend looks the same on every screen; the trainer's skin and blue shorts stay. No pair is the player's coral and blue, so nobody looks like you. Their boat's rim and pennant are their shirt's colour. |
| Skins                | `C` in `render/skins.ts`: white `#fbfaf6`, fur `#fff4e6`, Santa red `#d63a3a`, coral `#e0553f`, orange `#ff9f43`, gold `#f5c84a`, brass `#e8b33c` / `#b8862a`, greens `#3aa65a`, `#56c271`, `#2c7a43`, teal `#3cb8b0`, blues `#6cc3f0`, `#3d7be8`, `#2b4f9e`, denim `#3d6b9a`, purples `#9b6bd6`, `#6b3fa0`, `#b58ad6`, pink `#f07fb0`, steel `#b8c0c8` / `#8e979f`, slate `#627d95`, visor `#2b3a55`, tan `#c9a46a`, woods `#c48a52`, `#8b5a3c`, `#6b3f22`, hair `#6b4226`, shell `#3f7f4c` / `#8cc47e`, near-blacks `#2f2a28`, `#26262c` | Every colour a skin is made of ([[PRODUCT]] §4 "Skins"), from the game's own palette so a skin looks of the world: a Santa hat is the druid's Christmas red, a crown the warn gold. A hat leaves the trainer's hair (`#6b4226`) showing where it leaves the head bare. |
| Rarities             | common good `#56c271`, rare blue `#3d7be8`, epic purple `#9b6bd6`, legendary warn `#f5b83d` (dark brown words `#5a3d00` on it) | A skin's disc rim and its rarity's chip, on the Skins page and the druid's prize (`SkinsPage.svelte`, `DoctorCard.svelte`). The Skins tile's T-shirt is epic purple with a gold star (`SkinsIcon.svelte`); the present on a skin door red with a gold ribbon (`GiftIcon.svelte`). |
| Set effects          | the skins' own colours, brighter where they shine by themselves: flame `#ff7a2e` round `#ffe27a`, stars and jewels gold `#ffd75e`, smoke and cloud off-white | `SET_EFFECTS` in `render/set-effects.ts`: solid low-poly pieces that come and go by growing and shrinking, never see-through, kept close round the trainer and low enough to leave the name over it readable. |
| Animal fur           | Squirrel `#c9733a`, rabbit `#d9cbb8`, frog `#3aa66a`, fox `#e8762b`, otter `#8a5a3a`, red deer `#c48a52`, wolf `#7f858f`, bear `#5a3a28`; at sea crab `#e0553f`, starfish `#f2894e`, turtle `#8cc47e` (shell `#3f7f4c`), dolphin `#6f9fc4`, octopus `#b4589e`, humpback whale `#3d6b9a` | `ANIMAL_COLORS`: one fur (or skin) per species plus an accent for its tell (white tail tip, pink ear, tan muzzle, the frog's pale throat `#e3eea4`). The frog's green is bluer and darker than grass and tall grass, so it never melts into them. The whale's spout is water: the shallows' `#5ec8f2`, with off-white drops. The small animals of the countryside below: none the trainer's blue, none a grass green, sand or snow. |
| Small animals        | fur / accent: shrew `#6b4f3f` / `#d9c3a5` belly · wood mouse `#a8743f` / `#f3ece0` belly and ears · brown rat `#7a6a5a` / `#e9a6a6` bare pink tail, ears and feet · hedgehog `#8a6d4e` spines / `#d8b98f` face and feet · mole `#2f2b33` velvet / `#f0a5a0` hands and nose · common lizard `#7d6b3a` / `#e8b33c` belly · common toad `#9a7445` / `#d9632b` copper eyes · robin `#8a6a4a` / `#e8622c` breast · stag beetle `#3b2418` / `#8e3b1f` jaws · roe deer `#b5703d` / `#f3ece0` rump · badger `#8c8c8c` / `#f4f1ea` face · pine marten `#6b3f22` / `#f2c14e` bib · stoat `#a86a3a` / `#fff4e6` belly · adder `#8a8579` / `#2f2a28` zigzag · grey heron `#a7adb3` / `#e3b341` beak and legs · tawny owl `#9b6a3f` / `#d9b98a` face disc · raccoon `#8f8a85` / `#2f2a28` mask · beaver `#6e4a2e` / `#e0762e` teeth | One tell each ([[PRODUCT]] §5 Explore): the toad is browner and bumpier than the frog, never green; the tawny owl has no ear tufts. The stoat's tail tip, the badger's stripes, the roe deer's antlers, the raccoon's legs and the beaver's paddle tail are the shared near-black. |
| Big animals          | fur / accent: wild boar `#4a3a30` / `#efe6d4` tusks · mute swan `#f7f5ef` / `#e8762b` beak · eagle-owl `#b07a3e` / `#f28c1c` eyes · lynx `#c49a6c` / `#2f2a28` ear tufts and tail tip · wolverine `#4a3325` / `#d9a55b` side bands · golden eagle `#5a3e26` / `#d9a441` head, neck and feet · sea eagle `#6e5b47` / `#e8b83a` beak and feet · moose `#4b3a2e` / `#c9b08a` antlers · European bison `#5e4330` / `#2f2a28` horns, beard and tail tuft | One tell each, as above. The eagle-owl has ear tufts and orange eyes, so it never looks like the tawny owl. The boar's bristly ridge and snout disc, the swan's legs and the knob on its beak, and the eagles' wing tips are the shared near-black; the sea eagle's head and wedge tail are the shared off-white, and so is the lynx's muzzle. |
| Sea animals          | fur / accent: moon jellyfish `#cfe3f0` / `#b58ad6` four rings · plaice `#9a7b55` / `#e8622c` spots · lion's mane `#d9572b` / `#f2b04a` mane and threads · lobster `#2b3a55` / `#e8c75a` claw tips · harbour seal `#8f8a7e` / `#3a3632` spots · porpoise `#4a5560` / `#d9dde0` belly · grey seal `#6f7378` / `#c9c4b8` blotches · orca `#1e1e22` / `#f7f5ef` eye patches and belly | One tell each, in the top of the animal, over the water where it swims. The lobster is blue-black, as a live one is, never a cooked red; its eyes are the shared off-white on stalks, and so are the seals' whiskers. The seals' and the porpoise's eyes are the shared near-black. |
| The Arctic's small land animals | fur / accent: Arctic fox `#f2f4f6` / `#b9c6d3` belly, paws and ears · Arctic hare `#fbfaf6` / `#f2a7b4` nose, its ear tips near-black · puffin `#2a2b31` / `#f07a2a` beak and feet, a yellow `#f2c94c` stripe on the beak · Arctic lemming `#9b8774` / `#c8783c` collar and feet (its summer coat) · snow bunting `#f7f3ea` / `#2b2b30` wings and tail · rock ptarmigan `#f6f3ec` / `#d8343a` eyebrows · waxwing `#c39a7c` / `#f2c230` tail tip, red `#d23a2a` wax on the wings · Adélie penguin `#23262d` / `#eba7a0` feet · snow petrel `#fcfcfd` / `#26272c` eyes and bill · Arctic tern `#dfe5ea` / `#d8322a` bill and legs · king eider `#2a2a2f` / `#f0882a` crown, a blue-grey `#a9c4e0` head, green `#7fbf8a` cheeks · raven `#1f2028` / `#3d4560` throat · barnacle goose `#9298a0` / `#1f1f24` neck and head · gentoo penguin `#2a2e36` / `#f2662a` beak and feet · chinstrap `#2a2c33` / `#eba7a0` feet | One tell each, one a kid can see at a battle's size: the white fox's bushy tail and short pointed muzzle (Nordland's fox is red and square), the hare's black ear tips, the lemming's no ears, the bunting's black wings, the ptarmigan's red eyebrows, the petrel's all-white with a black eye; among the penguins the Adélie's white eye rings on an all-black head, the gentoo's orange beak and white band over its head, the chinstrap's white face and black strap. The white ones are white on the snow, told apart by shape and their dark eyes, noses and tips. |
| The Arctic's big land animals and birds | fur / accent: reindeer `#8b7c6a` / `#d8c6a2` antlers, a white `#eee6d6` neck, rump and muzzle · snowy owl `#fbfaf5` / `#f2c230` eyes, black flecks · great grey owl `#8d8f93` / `#dcdee1` face rings round a dark `#5e6167` ring, yellow eyes, a white bow tie · glaucous gull `#fbfbf8` / `#c6d0d8` back and wings, a yellow bill with a red spot · giant petrel `#6e665d` / `#e6d29a` bill, a paler `#9c958b` head · king penguin `#2e3440` / `#ff8a12` ears, breast and bill stripe · Arctic wolf `#f1ece0` / `#d3cab6` chest, muzzle and tail tip · gyrfalcon `#e4e8ea` / `#e0b23a` feet, a white head · emperor penguin `#2a2f3a` / `#f3e2a0` ears and neck wash · albatross `#fbfbf8` / `#f0a3a0` bill, black wing ends · polar bear `#f3ecd8` / `#1f1f24` nose and eyes · musk ox `#3b2c22` / `#d9ccb0` horns and socks, a paler `#7a6450` saddle | One tell each, and none takes its Nordland cousin's colours: the reindeer's big branched antlers and white neck (the red deer is red), the Arctic wolf cream white (Nordland's is grey), the polar bear yellowish white and long-necked (the bear is brown). The two owls by face: the snowy owl's round white head and yellow eyes, the great grey owl's rings and bow tie. The seabirds by bill and wing: the gull's yellow bill and white wing ends, the giant petrel's dusky brown and huge pale bill with its tube, the albatross's pink bill and long wings with black ends. The emperor penguin is a head taller than the king, a pale yellow wash on its neck; the king's orange vivid on its ears and breast. The musk ox's skirt of long hair hangs almost to the ground. |
| The Arctic's sea and fishing-hole animals | fur / accent: sea angel `#dfeaf2` / `#e8572c` insides · polar cod `#8c8470` / `#d9d6cb` belly and barbel · Antarctic krill `#f08a68` / `#ffd1b8` tail fan and leg joints · Arctic char `#5c6b58` / `#e8602c` belly and fins, pale spots `#f2e6c8` · lumpsucker `#6f8478` / `#d9733e` belly and sucker · ringed seal `#7e868e` / `#e4e7ea` rings · icefish `#eef2f2` / `#a9b8be` fins and snout · harp seal `#d0d4d8` / `#202228` face and harp · wolffish `#6f7d8c` / `#3c4652` stripes · snow crab `#c9692f` / `#f2d3a6` underside · Weddell seal `#3f4858` / `#aab4c0` flanks and spots · beluga `#f4f4ef`, all white (its accent `#c9cfd3` is not drawn) · hooded seal `#9a9fa6` / `#2c2f35` hood and blotches, a red `#d8343a` balloon · minke whale `#40474f` / `#eef0f1` belly and flipper bands · toothfish `#3a3a42` / `#77747c` belly and throat, mouth `#b04a4a` · crabeater seal `#d9c8a6` / `#b8a582` · walrus `#b57b62` / `#f3ead6` tusks · bowhead whale `#1e2026` / `#f2f2ec` chin · Greenland shark `#5c5850` / `#8f897c` belly, a pale `#f2e8c8` parasite at each eye · narwhal `#8a9198` / `#343a42` spots, tusk rings `#d8cdb0` · elephant seal `#7a6150` / `#56443a` trunk · blue whale `#627d95` / `#a6b9c8` belly and mottles · leopard seal `#8f959c` / `#34383e` spots, mouth `#c95a5a` | One tell each, in the top 60% of the animal, over the water where it swims. The seals share a body and the fish another, so a seal is told by its coat and head: the ringed seal's rings, the harp seal's black face and harp, the hooded seal's hood and balloon, the Weddell seal's dark coat with pale spots, the crabeater's plain blond, the leopard seal's spots and huge open jaws; none is the brown-grey of Nordland's two. |
| The Desert's small animals | fur / accent: fennec fox `#d98a45` / `#f9b9ad` (belly `#fff0d8`) · thorny devil `#e2a11f` / `#7a2f1c` (thorn `#fff0c2`) · budgie `#1f9e3a` / `#ffe23d` (bars `#2a2c30`, cheek `#3a6fd8`, beak `#d9a25a`) · jerboa `#a9683c` / `#fff6e6` (ear `#f2b8a2`) · meerkat `#9c7650` / `#2e2320` (belly `#f0dcbc`) · bilby `#8fa3b8` / `#f6a9b4` (belly `#f4f1ee`, tail `#24222a`) · scarab `#23283a` / `#8a5a2c` (shine `#3d4a78`) · desert locust `#e8528a` / `#ffd84a` (wing `#b8325f`) · peacock spider `#3a3f9e` / `#ff5a2e` (teal `#22c3b4`, gold `#ffc93a`, leg `#6b5a50`) · marsupial mole `#f0c419` / `#f08a8a` (claw `#f7e6c4`) · tree frog `#e9dfd2` / `#ffe03a` (stripe `#5a3d30`, belly `#ffffff`) · rock hyrax `#86694a` / `#f7ecd2` (belly `#b89a74`, patch `#e8b23a`) · naked mole-rat `#f2a3a0` / `#fff8e0` (fold `#d97f80`) | One tell each, in colours the sand does not have: nothing is plain sand, and a sand-coloured animal in nature is taken a step redder, greyer or darker. Three pairs of big ears are told apart by the rest: the fennec fox's black tail tip, the bilby's pink nose and half black, half white tail, the jerboa's two long legs. The budgie is green and yellow, the locust pink (a young one is), the spider's fan every colour at once. |
| The Desert's middle-sized animals | fur / accent: sand cat `#b98554` / `#3a2c26` (belly `#ffeed0`, ear `#f0b49a`) · echidna `#4a342a` / `#ffe7a8` (face `#2c2224`) · wombat `#6f6a72` / `#e9d6c4` (muzzle `#c9b6a8`) · bearded dragon `#f0a830` / `#2a2224` (belly `#ffd98a`, mouth `#ff8f6a`) · horned viper `#8c3f2a` / `#ffe9c0` (belly `#c77a4a`) · woma python `#f2c14a` / `#6a2a1e` (head `#ffa51f`) · sandgrouse `#9a6b2e` / `#ffb45e` (collar `#3a2418`, face `#e2b32c`) · rock wallaby `#5d6674` / `#ffe1b0` (flank `#1f2026`) · scorpion `#c9d94a` / `#3b2a5e` (joint `#a3b52f`) · chameleon `#2f8f7a` / `#f7e04a` (dark `#1f2b30`) · bullfrog `#4f6b2a` / `#ffd23a` (mouth `#3a4a20`, wart `#7f9a3f`) · Dorcas gazelle `#d9742e` / `#fff7ea` (stripe `#6a2f1a`, horn `#3a2c2a`) · emu `#4b3a33` / `#39a6d8` (skin `#6a5c55`, tuft `#1f1918`) · flamingo `#ff6fa3` / `#2a1c24` (deep `#e83f7a`, bill `#fff0e6`) · pelican `#fdfdfb` / `#ff8fa0` (wing `#23222a`, bill `#ffc9a8`) · dingo `#f58a1f` / `#fff8ec` (inner `#ffc9a0`) · caracal `#f0955a` / `#17141a` (belly `#fff0dc`) · honey badger `#1e1c20` / `#f4f4f0` (mouth `#d8646a`) · aardvark `#b9a9b6` / `#f6c0b8` (belly `#94808f`) · baboon `#c9ccd6` / `#f0607a` (body `#8f8a8c`, hand `#5a5054`) · inland taipan `#9fae3c` / `#141216` (belly `#d9e08a`) · tortoise `#8a4b22` / `#f4cf6a` (skin `#c99a5a`, rim `#5f3216`) | The snakes by pattern and pose: the horned viper lies in an S with two horns, the woma is striped all round with a golden head, the taipan is olive with a black head held high. The four long-legged birds of the land by neck: the emu's blue, the flamingo's S in pink on one leg, the pelican's bill and pouch, the ostrich's bare and pink. The chameleon is black on one side and pale on the other, the honey badger white above and black below. |
| The Desert's big animals | fur / accent: cheetah `#f5b02e` / `#1c1716` (belly `#fff0d2`) · perentie `#3d3a2c` / `#f8e7a0` (belly `#d9c58a`, tongue `#3f7fd0`) · wedge-tailed eagle `#2b2430` / `#e2a75a` (beak `#f0d8b0`, feet `#e8c89a`) · scimitar oryx `#fffaf0` / `#a13f20` (horn `#4a3a36`) · Barbary sheep `#d7a15e` / `#fbe6c4` (horn `#8a6a48`) · wild donkey `#a9b0c0` / `#1d1b20` (muzzle `#f2f2ee`) · Egyptian cobra `#6b2f2a` / `#ffc44d` (band `#2e1614`) · Nile monitor `#3b3d4c` / `#f2d43a` (belly `#e8d98a`, tongue `#e0566a`) · dromedary `#7a4a2e` / `#ffe2a8` (tuft `#4f2e1c`) · red kangaroo `#8f2a22` / `#ffe6d0` (nose `#3a2422`, baby `#c9683f`) · ostrich `#1b181c` / `#ff9c8c` (plume `#fff8f0`) · desert elephant `#6f7f9c` / `#fffbe8` (ear `#8d9ab4`, nail `#d8dbe2`) · lion `#c98a2c` / `#5a1f14` (muzzle `#ffe6bf`) · crocodile `#3f5a3a` / `#f7f0d0` (belly `#d8cf9a`, mouth `#e07a72`, ridge `#2b4029`) · black rhino `#b4b7bd` / `#4a3040` (horn `#f2ead8`, fold `#93979f`) | Each by one big shape: the cobra's hood, the sheep's curtain of hair, the oryx's two swords, the donkey's zebra socks, the dromedary's one hump, the kangaroo's boxer arms and the baby in its pouch, the elephant's trunk held high, the lion's dark sun of a mane, the crocodile's open mouth, the rhino's two horns. The two big lizards by neck and tail: the perentie holds a long ringed neck up, the Nile monitor is low with a banded, flat tail. |
| Figure details       | `#fff4e6` / `#2f2a28` | Off-white and near-black for tail tips, chests, noses, eyes. |
| Dust                 | `#f6efe2` | The ring a tired animal lies down in, and the poof where a trainer turns up out of nowhere (smaller, a miss's puff and a switch's in a friend's battle); fades as it spreads. Never grey smoke. |
| Confetti             | accent, good, warn, water, trainer shirt, off-white, rabbit pink | `CONFETTI_COLORS`: only colours already in the game. |
| Sparkles             | warn `#f5b83d` and good `#56c271`, with off-white in the battle scene, coral and blue on the result card, white at the druid | The druid's chunky four-pointed stars: along a healed animal's HP bar, in the battle scene (unlit, so they shine), round a wild animal a friend caught, and round the result card's headline. |
| Token                | warn `#f5b83d`, rim `#c98a12`, inner ring `#fbd67a`, heart `--panel-cream` | A gold coin with a cream heart, the druid's thank-you: on the druid's card, in the HUD, beside each price; a "+N" in good, a "−N" in amber `#d99a1e`. |
| Ice dollar           | face `#9fdcf5`, rim `#2f7fb3`, inner hexagon `#e6f7ff`, snowflake `#ffffff` | The Arctic's money (`Coin` with `ice-dollars`): a six-sided coin of pale ice blue with a white snowflake, another shape as well as another colour from the token, so a kid tells the lands' money apart without colour. |
| Puzzle solved        | good `#56c271`, rim `#3f9d57`, tick `--panel-cream` | A green badge with a cream tick, the green of a right answer (`Tick`): beside the count of puzzles solved in the HUD, as the coin is beside the tokens. |
| Animal book          | a kind caught: a disc of the meadow's grass `#8bd66b` (the shallows' `#5ec8f2` for a sea animal) under a soft white light, on a white card, with the `Tick`; a kind set free: the `FreeStamp`, a rose badge `#f27a9b`, rim `#d0587b`, with a `--panel-cream` heart, on the other corner and beside the count of kinds set free; a kind seen: a plain disc, its figure at 45% saturation; never seen: a dashed empty place and a "?" in ink at 30%; the book's picture: bound in the trainer's blue `#3d7be8`, its spine the shorts' `#2f4fa8`, cream `#fff4e6` pages and paw | The figures are the game's own, lit as the world is, each filling its disc. |
| Pause menu's tiles   | each on the trainer's blue at 12%; Worlds' globe the shallows' `#5ec8f2` rimmed in the deep water's `#3f9fdc`, islands of the meadow's grass `#8bd66b` and an off-white `#fff4e6` shine; Who's here's two trainers, skin `#ffcfb0`, the kid's coral shirt and blue cap in front, a friend's good-green shirt and accent cap behind; Settings' cog the trainer's blue `#3d7be8` round an off-white hole | `WorldsIcon`, `PlayersIcon`, `SettingsIcon`, beside the book's and My puzzles' pictures: only colours already in the game. The Settings screen's boxes are white at 80% on the toy button's edge (`--edge`), as a caught card in the book is. |
| Tools                | trunk `#8b5a3c` (mast `#6e4630`), rock `#a8a39e` with a pale edge `#e9e6e2`, water `#5ec8f2`, trainer coral | The shop's pictures (`ItemIcon`): an axe, a pickaxe, a boat with a coral sail, a paraglider's arched wing of coral and cream cells over its lines, the harness as a brown saddle on a coral blanket with a grey stirrup, flat and chunky in the world's own colours. The axe and the pickaxe in the trainer's fist while it swings are the same colours, as boxes. |
| The Arctic's tools   | red `#c0392b`, blue steel `#6f9fc4`, ice `#bfe9fb`, off-white `#fff4e6`; the rod trunk with a line `#7d8a94`; ski poles `#3a3f4a`; the sled trunk, its load `#2f6fb3`, slats `#7a4b2a`, runners near-black | `ItemIcon` too: the Arctic axe, a red handle wrapped in off-white and a broad blade of blue steel; the ice pick, a red shaft, a blue-steel head with an ice-blue point; the fishing rod, bent by its line, a rock-grey reel, a coral and off-white bobber; the skis, two red skis with off-white bindings and a pole across them; the sled, wooden, a blue load on it. Red and blue steel tell them from Nordland's brown and grey tools. |
| Puzzle pictures | thermometer: mercury bad `#f25f5c`, cold `#d6ecfa`, warm `#fde3d6`, 0 and colder blue `#3d7be8`; money: silver `#dfe3e8` rim `#8e969f` inner ring `#b8bfc7`, gold `#f3cf5d` rim `#b8860b` inner ring `#d9ad2f`, notes 50 `#b48be0`, 100 `#ffb366`, 200 `#7fd08f`; fraction: shaded `#ffd7a8`, the asked bracket accent; floor fresh wood `#e8c48f` with tiles `#b8864e`, fence trunk `#8b5a3c` and posts mast `#6e4630` round grass `#8bd66b`; bar marks blue circle `#3d7be8`, coral triangle `#ff7e6b`, good square `#56c271`, warn star `#f5b83d`, purple heart `#9b6bd6`; clock: rim blue, minute hand coral; number line: ink line and marks, the arrow accent and its "?" the accent's edge, as a fraction's asked pieces; ice blocks: the world's ice blocks, top `#e3f6fd`, front `#9fd8f2`, side `#6ab4dd`, edges the ice dollar's rim `#2f7fb3`, the corners of the layers asked rising in it and fading to nothing | In their components (`ui/pictures/`). Ink outlines everywhere but the ice blocks, edged in their own deep blue; a bar's mark is a shape as well as a colour, so a chart reads without colour. |
| Desert puzzle pictures | sand `#f3dfb0` with ink lines; Egyptian signs in ink | In their components (`ui/pictures/`). |
| Camel and oasis | camel `#c98f4e`; tracks `#b98a4a`, length tags white edged in it; palm trunk `#8b5a3c`, leaves `#3f9a4c`, grass `#8bd66b`, water blue `#3d7be8` | The desert's puzzle pictures (`Camel`, `RouteMap`): plain shapes with ink edges, never emoji. |
| Number pyramid | blocks sand `#f3dfb0` with ink edges; the one asked white with the accent's edge | `NumberPyramid`. |
| Grid of places | sand `#f3dfb0`, lines `#b98a4a`, white stones, the mirror axis red `#d93a3a`, a place to start from in the accent | `CoordGrid`. |
| Mirror rug | squares `#fbf1d9` edged `#b98a4a`, tiles `#b4492f`, the mirror blue with a white edge | `MirrorRug`. |
| Percent pictures | squares sand or green `#5fae4e`, petals `#ffd9ee`, water `#6fb1f2` in a white tank | `PercentPicture`. |
| Bag of stones | cloth `#f3dfb0` with an ink edge, string `#8b5a3c`; the stones are a bar chart's marks | `StoneBag`. |
| Hint                 | the trainer's blue `#3d7be8` (`--blue`); its pills blue at 14% over `--panel-cream`; the wand a robe-purple `#8a5fd0` stick with an off-white `#fff4e6` tip and a warn `#f5b83d` star rimmed `#c98a12` | The hint under a puzzle (`HintView`): its words and sum in blue, each part to work out first on a pill, a pattern's jumps and their arcs blue; its dots blue, the added ones accent, the taken ones blue at 25% crossed out in ink. The Hint button is the same pill (24% under a mouse pointer) with blue words and the wand. |
| Cleared ground       | gravel `#c9c0ad`, on the peaks `#d8d3ca`; fresh wood `#e8c48f` | Where a rock was broken: gravel, warmer and lighter than the rock round it, so it reads as a path, with the mountain's pebbles on it. Where a tree was chopped: the forest floor with a trunk-brown stump, its cut face and a few chips in fresh wood, which the axe also sends flying. |
| The boat             | hull trunk `#8b5a3c`, inside mast `#6e4630`, rim and pennant trainer coral `#ff7e6b` | `BOAT_COLORS`: the shop picture's boat in the world, a rowboat on the trainer's back and under them on the water. |
| The plane            | body off-white `#fff4e6`, high wing and tail accent `#ff9f43`, stripe trainer blue `#3d7be8`, windows `#aee4f4`, propeller, spinner and struts near-black `#2f2a28`, skis trunk `#8b5a3c` (a seaplane's floats off-white with a blue stripe) | `PLANE_COLORS`: the little bush plane between lands ([[UI_SPEC]] § Explore mode, "The plane"). |
| Skis, sled and rod in the world | skis red `#e0483b`, bindings `#f4f4f4`, poles `#3a3f4a`, spray `#fbfdff`; the sled's wood `#a86b3c`, runners `#7a4b2a`, a blue cloth `#2f6fb3`, traces `#3a2f2a`; the rod `#7a4b2e`, its reel `#9aa4ad`, its line `#f4f7fa`, a coral `#ff7e6b` and white bobber | `SKI_COLORS`, `SLED_COLORS`, `ROD_COLORS`: what the trainer wears, pulls and casts ([[UI_SPEC]] § Explore mode, "Skis", "The dog sled", "Fishing"). The Arctic animals' third and fourth colours are `ARCTIC_DETAILS`, by species and part. |
| The paraglider       | cells trainer coral `#ff7e6b` and off-white `#fff4e6` by turns, lines near-black `#2f2a28`; the landing ring off-white, the shadow under a flier near-black at 28% | `GLIDER_COLORS`: never the trainer's blue nor a grass green, so the wing reads against the sky and the meadow alike; the shop picture outlines the whole wing in coral, so its cream cells read on the cream card. Another player's canopy is their shirt's colour and off-white. |
| Birds in the air | the buzzard fur `#7a5634` / accent `#e9dcc0` (the pale band across its chest); the "!" over a bird that noticed the glider: an off-white bubble `#fff4e6`, the accent's ring `#ff9f43`, a near-black "!" `#2f2a28`; the sky battle's dome `#6cc2ec` overhead to the world's sky `#8fd3f4` at the horizon and a haze `#dcf1fa` under it, clouds `#fbfdff` with paler undersides `#dbe8f1` | `ANIMAL_COLORS`, `SKY_COLORS`. The buzzard's tell is its broad rounded wings, dark at their fingered tips, spread wide in the air, and the pale band: browner and paler-banded than the golden eagle, no white head or tail like the sea eagle. The "!" is unlit and drawn over everything, as the landing ring is. The clouds are a cool white, never the figures' warm off-white nor a tired animal's warm dust, so a bird reads against them. |
| Result card's rays   | warn at half strength | A burst behind a new friend's name, fading out at its rim. |
| Butterflies          | rabbit pink `#f5b8c4`, amber `#f5b83d`, off-white, trainer coral, sky `#8fd3f4` | `BUTTERFLY_COLORS`: two five-sided wings on a dark body, a little under half a tile across. |
| UI panel             | `rgba(255,252,245,.92)` | Cream, slightly translucent. Opaque (`--panel-cream`, `#fffcf5`) as the rim round big lettering. |
| Button edges         | `#d9771f` under the accent, ink at 20% under the rest | `--accent-edge`, `--edge`: the chunky toy button's darker edge (§ UI shapes). |
| Hits                 | warn, accent, coral | The hit badge's star and the hit's burst, by the hit's level: easy, medium, hard, and the same burst, smaller, floating up from an animal hit in a friend's battle. A hot heat scale, the number always in ink. |
| Thought bubble       | `--panel-cream`, a good rim on a right answer, a warn rim on a wrong one | Over a friend thinking in a battle ([[UI_SPEC]] § Explore mode, "Battles seen from outside"): a cream cloud with the sum in ink; a right answer's tick badge is good with a cream tick. Never red: a wrong answer is not scary. |
| Title letters        | `#ff7e6b`, `#ff9f43`, `#56c271`, `#3d7be8`, `#f5b83d` | "Animath" letter by letter: the trainer's coral and blue (`--coral`, `--blue`), the accent, good and warn. |
| UI ink               | `#2d2a32` |                                              |
| Good (HP, correct)   | `#56c271` |                                              |
| Warn (HP at half or under) | `#f5b83d` | Amber: an HP bar at a half or under and above a fifth, the leash's "maybe". |
| Bad (damage, wrong)  | `#f25f5c` | Also an HP bar at a fifth or under. Text on Good, Warn and Bad is ink, never white. |

Every ground tile's lightness is shifted by up to ±2.5 points (HSL), so a big field never reads as a grid.

Each biome has its own ground and tall grass (`BIOME_LOOK` in `palette.ts`), so a kid can tell where they are without reading anything. Tall grass keeps one grammar everywhere: a patch darker and greener than the ground round it, with blades standing in it.

| Biome    | Ground    | Tall grass / blades     | What else grows or lies about |
| -------- | --------- | ----------------------- | ----------------------------- |
| Meadow   | `#8bd66b` | `#63b94a` / `#4fa83d`   | Flowers on one grass tile in five, in the off-white, coral and fire orange already in the game. |
| Forest   | `#68b258` | `#4b9a44` / `#357d33`   | A darker floor. Crowded trees: often a young one beside the big one, and a bush (`#2f7d44` / `#3b8a47`) at their foot; crowding never makes them taller, since a tree hides the tile behind it. |
| River    | sand      | `#9fc45c` / `#5e9233`   | Reed beds: a yellow-green patch with tall thin reeds, most with a brown head (the trunks' `#8b5a3c`), never the meadow's tall grass on sand. |
| Mountain | `#a6b88f` | `#7b9b5a` / `#587d3c`   | Grey-green turf with pebbles (`#97928c`), too small to look like a rock that blocks; boulder fields, a big boulder with smaller ones round it; snow on the peaks. |
| Sea      | deep water `#3f9fdc` | none; the shallows' `#5ec8f2` in a battle's crests of waves | Nothing grows. In a battle, the deep water's surface over the animals' feet, and a sandy shore far behind. |

**The Arctic** keeps the grammar in snow: every land biome's ground is a cool snow white of its own shade, and its tall grass is deep snow, a patch bluer than the snow round it, heaped with white drifts (`#fbfdff`) where Nordland's stands with blades. No butterflies fly there. The trainer, and every other trainer there, wears the warm hat (below).

| Biome (pole) | Ground | Deep snow | What else grows or lies about |
| ------------ | ------ | --------- | ----------------------------- |
| Tundra (N)   | snow `#eef4f8` | `#d6e5f0` | Now and then a tuft of dry grass (`#c8b77a`) poking out of the snow; a stray rock or ice block. |
| Taiga (N)    | `#e3eeea`, a little green under the trees | `#c9dedb` | Spruces: two tiers of a dark blue-green (`#23604c` / `#2a6b55` / `#1f5a4a`) with snow on the tip, never Nordland's one-cone pines. |
| Fell (N)     | `#e1e6ec`, greyer | `#c8d3df` | Cold dark boulders (`#77747d` / `#8f8c95` on ground `#9b99a1`), standing taller, capped with snow; ice blocks. |
| Bird cliffs (N) | `#e9eef0` | `#d0dde6` | Rock along the shore, tall and capped with snow, as the fell's. |
| Frozen lake (N), sea ice (both) | the ice, `#aee4f4`; snowdrifts `#f3f7fa` | the sea ice's drifts, `#d6e5f0` | Streaks of shine (`#f4fcff`) across the ice, so it looks slippery; it sits a step below the snow and above the water. Fishing holes: a dark round of water (`#1f5f8f`) with a rim of snow lumps (`#f7fbff`), a bank of snow on every side. Wherever the ice meets something a kid can't step onto (a block, a hole, a rock, a tree, open water) its edge is a bank of plain snow. Ice blocks: a glassy blue (`#9fd8f2`) block with a paler top (`#e3f6fd`), often a small one beside it, on snow, on the ice or afloat. |
| Arctic Ocean (N), Southern Ocean (S) | the polar shallows `#4a9fd0`, deep water `#2f78b4` | none | Darker and colder than Nordland's water; ice blocks afloat. In a battle, the deep water under the animals, the shallows' blue in its crests, and far behind a strip of ice `#aee4f4` with snow `#eef4f8` beyond it. |
| Ice sheet (S) | `#f6f9fc`, the brightest | `#dde8f2`, sparse | Nearly lifeless: a nunatak's rocks, a few ice blocks. |
| Rookery (S)  | `#e4e2dd`, a warmer grey-white | `#d2d6db` | Pebbles (`#8d8a86`) and rock along the coast. |

**The Desert** keeps the grammar in sand, red earth and black rock. Its tall grass is dry scrub on a darker patch. Every ground colour stays clear of the furs of the animals that live on it (about 8 or more in OKLab × 100, the meerkat's brown on the red earth the nearest): check a new fur, or a new ground, against the other.

| Biome | Ground | Scrub | What else grows or lies about |
| ----- | ------ | ----- | ----------------------------- |
| Dunes | sand `#f3dcb0`, paler the higher (towards `#fff6e2`) | `#dcc084`, blades `#a98a3f` | Ripples in the sand, cacti (`#5a9a52`) with a pink flower. |
| Outback | red earth `#b65636` | `#9f4c30`, spiky golden tufts `#d8b24a` | Flat-topped acacias, termite mounds, pebbles; now and then a great red rock. |
| Canyon | `#c9796a` | `#b06a58` | Walls of banded rock (`#b9603f`, bands `#95452f` and `#e8b184`) with a flat pale top (`#e0a06f`), so the floor between them reads as the way through. |
| Oasis | `#cfc27e` | fresh green `#8fb050` | Palms with dates, a pool `#3fbfc4`. |
| Salt pan | white `#f6f3ee` | `#d9dccb`, round grey-green saltbush | Cracks in the salt. |
| Lava field | black `#443d45` | `#57503f`, yellow blades | Basalt boulders, geyser holes with a pale rim; lava (`#ff6a1f`, streaks `#ffc23d`, dark crusts) that glows by itself and lights nothing; a volcano, redder towards its top, its lava running over the rim. |

- **A dune's slide** is the one orange thing in the dunes: a smooth ramp (`#d79a55`) with pale streaks running down it and a tongue of sand at its foot, where the gentle side is pale steps. So a kid sees which side they can only come down.
- **The trail** is a trodden path from tile to tile, wandering a little inside each, with a footprint here and there: paler than the red and black ground, darker than sand and salt.
- **Quicksand** is a brown wet patch with rings in it, no two alike; **something buried** is a low mound with a corner of a box sticking out.
- **The sun hat** (`sunHat` in `animals.ts`, the land's `sun-hat` look): a wide straw brim and crown, with the band and a cloth over the neck in the colour of the trainer's own cap. **Opals**, the land's money, are a white oval with flecks of every colour.

The druid's tent looks the same in every land, on snow in The Arctic. **The warm hat**: a knitted hat in the colour of the trainer's own cap, a thick off-white cuff, flaps over the ears and an off-white bobble on top, in place of the cap (`warmHat` in `animals.ts`); every trainer wears it in The Arctic (the land's `warm-hat` look), so a friend still reads by their colours. A slide on the ice: [[UI_SPEC]] § Explore mode, "On the ice".

Colour is never the only signal: a wrong answer also shakes, a low HP bar also shows a number (a stack's slim bar of all its animals' HP, the count of them tired soon, "3 tired soon").

## Typography

**Nunito**, weights 600 and 800, served with the game ([[DECISIONS]] § Client). Rounded terminals suit the low-poly look and read well for kids.

- Puzzle prompt: 800, very large (≥ 40 px on a laptop). It is the most important text in the game.
- The game's name on the title: 800, 64–112 px, each letter its own colour with a cream rim and a soft shadow, bobbing gently out of step.
- HUD labels: 800, 16–18 px.
- Key reminders and body: 600, 16 px.
- A puzzle's hint: 800, 22–30 px, in the trainer's blue (smaller where the druid's card fits it: [[UI_SPEC]] § Doctor).
- Numbers in prompts use real operator glyphs: `×`, `÷`, `−`, `√`. Never `*` or `/`.
- A name in a box that would end it with "…" keeps the font's own line height. The box clips its top too, and a tighter line cuts the ring off an Å.

## UI shapes

Cream panels with 16 px radius and a soft drop shadow floating over the 3D scene. Buttons are pill-shaped with the accent colour for the primary action (Go!, OK, Talk, Save).

Shapes the battle made, for any screen to reuse ([[ARCHITECTURE]] § Component reuse):

- **The chunky toy button**: a darker edge under the button's face, 4 px deep (`--press`), that squashes flat when it is pressed, as a toy's button does: under the accent `--accent-edge` (`#d9771f`), under anything paler `--edge` (ink at a fifth). The battle's Go!, its attack tiles, its moves and level buttons wear it; a highlighted one is lifted and ringed in the accent.
- **The hit badge**: a little ten-pointed starburst and a number, what a hit is worth. A harder level's is bigger (16, 19, 22 px) and hotter: amber (warn), then the accent, then coral, with a thin ink rim. The number is always printed, in ink.
- **The hit's burst**: the same colours as a comic starburst of twelve points with a cream rim, the damage in it in ink ("−14"), bigger by the hit's level (sizes: [[UI_SPEC]] § Battle mode, "Status boxes"). It pops in and fades within its beat, beside the box it is about, never over a word or an animal.
- **The icon button**: a round disc in a calm, pale blue with a flat picture on it in the world's colours (the leash's fire orange, the trainer's blue, the good green, a door in trunk brown) and its word under it; a hint rides as a coloured ring inside the rim and a word in a pill of the same colour under the button's word. The attack tiles beside them are warm (the accent over the cream), so attacks and other moves never look alike.
- **Operator chips**: a sum's sign on a small tile of pale sky, in the trainer's blue, the prompts' own glyphs: a picture, never a button.
- **A paw** before a name marks the other side (the wild animal's status box).

Touch-sized targets: with the touch controls on, every row and button is a finger tall, and the controls a hand uses most sit in the bottom corners, under the thumbs of a kid holding a tablet (the sizes and places: [[UI_SPEC]] § Pointer and touch). A pressed button or key gives way a little, so a tap is seen to land.

## Icon

The fox's face, faceted like the figures, on the sky: its fur `#e8762b` in three shades lit from the upper left, off-white cheeks, and near-black ear insides, eyes and nose (`public/favicon.svg`). It still reads as a fox at 16 px, in a tab. A shared link's picture is a real frame of the game, the starters' stage, with "Animath" over it in the title's own letters.

## Voice and copy

Short, warm, second person. One idea per line. Words a seven-year-old reads without help.

- "Squirrel is tired." not "Squirrel has fainted."
- "Not quite!", then "Missed! The wild Bear shrugs it off.", not "Incorrect answer."
- "You caught a Fox!" with an exclamation mark. Big moments get big copy.
- "Good try!" when the whole party is tired, never "You lost".
- He is **the druid**, in every line: never "the doctor" alone (the code, and the docs where they name the code, call him the doctor for short). The human named him ([[DECISIONS]] § Gameplay); never a witch, a shaman or any other real people's healer.
- An animal the druid takes is **set free**, the human's words for it: made better, it goes home to the wild ("Bye bye, Fox! It feels much better now."). Never "released", "given away", "traded" or "sold"; the tokens are the druid's thank-you, not a price. Wild animals are grumpy because they are "a little bit sick", never ill, hurt or mean.
- No sarcasm, no "oops", no "error". No text the game can't stand behind if a kid reads it aloud.
- What the game says of a real animal is true and has a source: each `trivia.*` line in `en.yaml` ends with its own, in a comment. Nothing about blood spilt, hurt or dying, and a number a kid can picture ("as much as four grown-ups").

Every line exists in each language the game speaks ([[DECISIONS]] § Copy and languages). Each language is written, not translated word for word: say what a kid who speaks it would say.

### Danish

The same voice for a Danish seven-year-old reading alone: short, warm, one idea per line, everyday words. Read every line aloud before it ships; if it sounds like a textbook or a translation, say it the way a Danish parent would.

- Second person "du", never "De".
- "træt" for tired, never "besvimet", "slået ud" or "død".
- "Ikke helt!", then "Forbi! Den vilde bjørn ryster det af sig.", not "Forkert svar." Big moments get big copy and an exclamation mark: "Du fangede en ræv!", "Du vandt!". "Godt forsøgt!" when the whole party is tired, never "Du tabte".
- No anglicisms where Danish has a word a kid knows: "hold", not "team"; "snor", not "leash". No death or blood: no "dø", "dræbe" or "blod". A fierce animal's attacks may still bite, maul or pounce.
- Your own animal is called by its name in a label or a call ("Ræv", "Kom så, Ræv!") and with "the" in a sentence ("Ræven er træt.", "Lad os hjælpe ræven!"). A wild one is "en vild ræv" or "den vilde ræv". A nickname replaces all of them and is never translated.
- Danish nouns are *en* or *et*, and the article and "vild" follow: en vild ræv / den vilde ræv, but et vildt egern / det vilde egern. Each species' forms are written out in `da.yaml`, so a sentence never guesses. Don't use a pronoun for an animal ("den", "det") where its gender could be either: "Forbi!" rather than "Den ramte ikke", "Snoren gled af!" rather than "Den slap fri".
- Species names are lower case inside a sentence ("Du fangede et egern!") and capitalised alone, as a name or a label.
- The adjective after "er" follows the noun too: "et nyt spil er klart", "dyret er svagt". A line that can hold any species uses words that don't change with it: "Egernet er mester i plus og minus!", never "er god til".
- No comma before "og" or "eller" between two commands ("Skriv svaret og tryk på Enter", "Sig farvel og gå på opdagelse") or before the last item of a list ("sætte det forrest, flytte det eller give det et nyt navn"). Two sentences with a subject each keep theirs: "Jeg gør dem helt raske, og de kommer hjem til naturen."
- Say it the Danish way, not the English one: a hit takes points ("Den vilde ræv mister 4 point."), not "gør 4 i skade"; a switch costs a turn ("Det koster din tur."); a key reminder names what the key does in one word ("Enter vælg"), never "Enter gør det".

| English  | Dansk  | en / et | the …   | a wild …        | the wild …      |
| -------- | ------ | ------- | ------- | --------------- | --------------- |
| Squirrel | egern  | et      | egernet | et vildt egern  | det vilde egern |
| Rabbit   | kanin  | en      | kaninen | en vild kanin   | den vilde kanin |
| Frog     | frø    | en      | frøen   | en vild frø     | den vilde frø   |
| Fox      | ræv    | en      | ræven   | en vild ræv     | den vilde ræv   |
| Otter    | odder  | en      | odderen | en vild odder   | den vilde odder |
| Red deer | kronhjort | en   | kronhjorten | en vild kronhjort | den vilde kronhjort |
| Wolf     | ulv    | en      | ulven   | en vild ulv     | den vilde ulv   |
| Bear     | bjørn  | en      | bjørnen | en vild bjørn   | den vilde bjørn |
| Crab     | krabbe | en      | krabben | en vild krabbe  | den vilde krabbe |
| Starfish | søstjerne | en   | søstjernen | en vild søstjerne | den vilde søstjerne |
| Turtle   | skildpadde | en  | skildpadden | en vild skildpadde | den vilde skildpadde |
| Dolphin  | delfin | en      | delfinen | en vild delfin | den vilde delfin |
| Octopus  | blæksprutte | en | blæksprutten | en vild blæksprutte | den vilde blæksprutte |
| Humpback whale | pukkelhval | en | pukkelhvalen | en vild pukkelhval | den vilde pukkelhval |
| Shrew    | spidsmus | en    | spidsmusen | en vild spidsmus | den vilde spidsmus |
| Wood mouse | skovmus | en   | skovmusen | en vild skovmus | den vilde skovmus |
| Brown rat | brun rotte | en  | den brune rotte | en vild brun rotte | den vilde brune rotte |
| Hedgehog | pindsvin | et    | pindsvinet | et vildt pindsvin | det vilde pindsvin |
| Mole     | muldvarp | en    | muldvarpen | en vild muldvarp | den vilde muldvarp |
| Common lizard | skovfirben | et | skovfirbenet | et vildt skovfirben | det vilde skovfirben |
| Common toad | skrubtudse | en | skrubtudsen | en vild skrubtudse | den vilde skrubtudse |
| Robin    | rødhals | en     | rødhalsen | en vild rødhals | den vilde rødhals |
| Stag beetle | eghjort | en  | eghjorten | en vild eghjort | den vilde eghjort |
| Roe deer | rådyr  | et      | rådyret | et vildt rådyr  | det vilde rådyr |
| Badger   | grævling | en    | grævlingen | en vild grævling | den vilde grævling |
| Pine marten | skovmår | en  | skovmåren | en vild skovmår | den vilde skovmår |
| Stoat    | lækat  | en      | lækatten | en vild lækat  | den vilde lækat |
| Adder    | hugorm | en      | hugormen | en vild hugorm | den vilde hugorm |
| Grey heron | fiskehejre | en | fiskehejren | en vild fiskehejre | den vilde fiskehejre |
| Tawny owl | natugle | en     | natuglen | en vild natugle | den vilde natugle |
| Raccoon  | vaskebjørn | en  | vaskebjørnen | en vild vaskebjørn | den vilde vaskebjørn |
| Beaver   | bæver  | en      | bæveren | en vild bæver   | den vilde bæver |
| Wild boar | vildsvin | et    | vildsvinet | et vildsvin  | vildsvinet      |
| Mute swan | knopsvane | en   | knopsvanen | en vild knopsvane | den vilde knopsvane |
| Eagle-owl | stor hornugle | en | den store hornugle | en vild stor hornugle | den vilde store hornugle |
| Lynx     | los    | en      | lossen  | en vild los     | den vilde los   |
| Wolverine | jærv  | en      | jærven  | en vild jærv    | den vilde jærv  |
| Golden eagle | kongeørn | en | kongeørnen | en vild kongeørn | den vilde kongeørn |
| Sea eagle | havørn | en     | havørnen | en vild havørn | den vilde havørn |
| Buzzard  | musvåge | en     | musvågen | en vild musvåge | den vilde musvåge |
| Moose    | elg    | en      | elgen   | en vild elg     | den vilde elg   |
| European bison | europæisk bison | en | den europæiske bison | en vild europæisk bison | den vilde europæiske bison |
| Moon jellyfish | vandmand | en | vandmanden | en vild vandmand | den vilde vandmand |
| Plaice   | rødspætte | en   | rødspætten | en vild rødspætte | den vilde rødspætte |
| Lion's mane | brandmand | en | brandmanden | en vild brandmand | den vilde brandmand |
| Lobster  | hummer | en      | hummeren | en vild hummer | den vilde hummer |
| Harbour seal | spættet sæl | en | den spættede sæl | en vild spættet sæl | den vilde spættede sæl |
| Porpoise | marsvin | et     | marsvinet | et vildt marsvin | det vilde marsvin |
| Grey seal | gråsæl | en     | gråsælen | en vild gråsæl  | den vilde gråsæl |
| Orca     | spækhugger | en  | spækhuggeren | en vild spækhugger | den vilde spækhugger |

A species is called by its everyday name, the species a kid can learn (*spidsmus*, never *mus*, since a shrew is not a mouse; *hugorm*, not *slange*; *kongeørn*, not *ørn*), and a name of two words keeps both: *brun rotte*, whose adjective takes the definite form (*den brune rotte*), after an owner too (*Bos brune rotte*, its `bare` form), and so do *stor hornugle* (*hornugle* alone is another owl, the long-eared owl), *europæisk bison* and *spættet sæl* (*Bos store hornugle*, *Bos europæiske bison*, *Bos spættede sæl*). "Wild" is never said twice: the wild boar's `wild` forms are its name ("a Wild boar", *et vildsvin*, *vildsvinet*). The white-tailed eagle is the sea eagle (*havørn*) to a kid, the lion's mane jellyfish the lion's mane (*brandmand*), the harbour porpoise the porpoise (*marsvin*), and the whale the humpback whale (*pukkelhval*), since the orca and the porpoise are whales too. In The Arctic the sea angel (*Clione limacina*) is a *vingesnegl*, the group it belongs to, since *havengel* is the angel shark in Danish, and the toothfish a *tandfisk*, since its Danish trade name, *antarktisk isfisk*, would make it the icefish, another fish (*isfisk*). English names are British and capitalised mid-sentence as the others are ("a wild Grey heron", "an Adder", "an Eagle-owl", "a European bison", "an Orca"). Every name is 15 characters or fewer, so it fits the cards; the widest wild form, "Wild Humpback whale", fits the wild animal's status box.

The words the game uses for its things, the same on every screen:

| English | Dansk | Where |
| --- | --- | --- |
| tired | træt (trætte) | an animal at 0 HP: the tag, every line about it |
| wild | vild / vildt / vilde | a wild animal, following its gender |
| druid | druide (en: druiden, druidens) | the tents, the card ("Druide"), every line: "Gå til druiden!", "Druiden sælger en!", "hos druiden"; never "dyrlæge", and never "doktor" alone |
| token | mønt (mønter) | what the druid gives and the shop takes: "Du har 23 mønter", "2 mønter" on a row |
| ice dollar | iskrone (iskroner) | The Arctic's money, where Nordland's is the token: every line that names the land's money |
| heal (the tab) | gør rask | the druid's first tab ("Gør rask") |
| set free | slippe fri | the tab ("Slip fri"), its button ("Slip dem fri"), "Slip dyr fri", "Vælg de dyr, du vil slippe fri." |
| shop | butik | the tab ("Butik"), "Min butik åbner snart" |
| axe / pickaxe / boat | økse / hakke / båd (en) | the tools: "Øksen koster 8", "Værsgo, her er din økse!"; each form written out in `da.yaml` (`items.*`) |
| ice pick / fishing rod / skis / dog sled | ishakke / fiskestang / ski / hundeslæde (en; ski: skiene) | The Arctic's tools: "Ishakke", "din fiskestang", "dine ski", "din hundeslæde"; each form written out in `da.yaml` (`items.*`) |
| harness / ride | seletøj (et) / ride | the tool ("Seletøj", "dit seletøj", "Rid på store dyr."), "Sæt et stort dyr først og hop op!" |
| paraglider / fly | paraglider (en) / flyve | the tool ("Paraglider", "din paraglider", "Svæver over træer, sten og vand."), the touch button ("Flyv"), "Hold mellemrum nede for at flyve!", "flyver" in Who's here; a rock is "sten" there too, never "klipper" |
| a bird follows / grumpy / swoops down / up in the air | følger efter / gnaven / dykker ned / oppe i luften | a bird that noticed the glider ("En gnaven musvåge følger efter dig!", the grumpy form `aGrumpy` written out per bird, as every form is), the battle in the air ("En vild musvåge dykker ned!", "Den vilde musvåge bliver oppe i luften."), and "kan ikke flyve" on an animal that sits it out |
| chop (a tree) / break (a rock) | fælde / knuse | the prompts ("Tryk på Enter for at fælde træet", "… for at knuse stenen"), the touch button ("Fæld", "Knus"), "Du skal bruge en økse for at fælde træer." |
| ice block | isblok (isblokken, isblokke) | broken as a rock is: "Tryk på Enter for at knuse isblokken", "Du skal bruge en ishakke for at knuse isblokke." |
| can't swim | kan ikke svømme | out on the water: the switch list's tag, "Ræven kan ikke svømme og bliver i båden.", "Dine andre dyr kan ikke svømme." |
| lives in the sea | bor i havet | on land, a sea animal in a battle: the switch list's tag, "Krabben bor i havet og kæmper kun ude på vandet.", "Dine andre dyr bor i havet." — never "kan ikke gå", which a crab on a beach can |
| stays in the water / swims home | bliver i vandet / svømmer hjem | the end of a battle at sea, and its Run row: never "græsset" out there |
| bye bye (an animal set free) | farvel | "Sig farvel til ræven?", "Farvel, Ræv!" — "slip" only in "slip fri", and never "smid ud" or anything that sounds like getting rid of it |
| leash | snor | the battle row ("Snor"), its card ("Kast snoren"), "Du kaster snoren…" |
| catch | fange | "Du fangede en ræv!", "Svært at fange" |
| animal book | dyrebog | the pause menu's row and the book's title ("Dyrebog"), "Alle dyr, du møder, kommer i din dyrebog." |
| seen, met (in the book) | set, mødt | the book's count ("9 fanget · 14 set · 50 i alt"), a kind met and not caught ("Du har mødt en ræv.") |
| team | hold | "Dit hold", "kommer med på dit hold" |
| active, your active animal (the lead) | aktiv, dit aktive dyr | the lead's tag ("aktiv"), "Ræven er nu dit aktive dyr!", "Gør aktiv" in the menu, the druid's "Gør ræven til dit aktive dyr, så møder du en grævling oftere."; never "først ud", and "dit aktive dyr" where the adjective would follow the noun's gender (*egernet er aktivt*) |
| attack | angreb | "Tryk på et angreb og så på Kør!" |
| easy / medium / hard | let / mellem / svær | an attack's three levels |
| puzzle | opgave (opgaver) | "Løs en opgave" (the sum itself needs no words); the HUD's count ("312 opgaver") |
| hint | hjælp | the button with the wand under a puzzle ("Hjælp"), its key H |
| doubling / halving / number lines / ice blocks / units / Egyptian numbers / the shortest way / number pyramids / places on a grid / mirror patterns / percent / chance (a puzzle's topic) | fordobling / halvering / tallinjer / isblokke / enheder / egyptiske tal / den korteste vej / talpyramider / koordinater / spejlmønstre / procent / chance | an attack's card and its sentence, and My puzzles; every topic's word is in `da.yaml` (`battle.kinds.*`) |
| switch | skifte | the battle row ("Skift"), its card ("Skift dyr") |
| run away | løbe væk | the battle row ("Løb væk"), "Du slap væk!" |
| in battle | på banen | the switch list's tag |
| Correct! / Not quite! | Rigtigt! / Ikke helt! | every judged answer |
| hits for (damage) | mister … point | every line about a hit, naming the animal hit: "Den vilde ræv mister 12 point." |
| Go! | Kør! | the battle's button and its keys ("Enter kør"); "Så kører vi!" starts a new game |
| choose (↑ ↓) | flyt | every list's key reminder: "↑ ↓ flyt" |
| Keep playing | Spil videre | the pause menu |
| world | verden (verdener) | the Worlds row and screen ("Verdener", "Verden 42", "Du er i verden 42."), the HUD, the arrival ("Verden 42!") |
| home (the kid's own world) | hjem | "Dit hjem er verden 7.", "Det her er din hjemverden.", "Tag hjem", "Hjemme igen!" |
| go (to a world) | afsted | the Worlds screen's Go row ("Afsted til verden 42!") and its pad's big key ("Afsted") |
| type (digits) | skriv | the Worlds screen's key reminder ("0–9 skriv") |
| Language | Sprog | the title and the pause menu's Settings, listing "English" and "Dansk" |
| Settings | Indstillinger | the pause menu's tile and its screen, as a tablet's own settings are called |
| Who's here | Hvem er her | the pause menu's row and its list of the other players |
| Go to (a player) | gå hen til | "Gå hen til Ada", "Du er ved siden af Ada!" |
| steps away | skridt væk | "7 skridt væk", "cirka 120 skridt væk" |
| is here / went home / flew away | er her / gik hjem / fløj væk | the notes: "Ada er her!", "Bo gik hjem", "Bo fløj væk" |
| taking a break (in the menu) | holder pause | what another player is busy with: also "kæmper mod et vildt dyr", "hos druiden", "kæmper mod en ven" |
| friendly match | venskabskamp (en kamp) | the invite ("Ada vil have en venskabskamp!"), "En venskabskamp med Bo!"; what a player is busy with: "kæmper mod en ven" |
| challenge (a player) | udfordre | the button ("Udfordr Bo") |
| rematch | omkamp | the result's button ("Omkamp?"), "Bo vil have omkamp!" |
| leave (the match) | forlade | the move ("Forlad"), its card ("Forlad kampen"), "Du forlod kampen." |
| Bo's (animal) | Bos (Jonas', after s, x, z) | the other player's animal: "Bos kanin" (the species' `bare` form after the owner) |
| is working out (a sum) / is thinking | regner på / tænker | a friend's thought bubble, for screen readers: "Ada regner på 7 × 8 = ?", "Ada tænker…" |

Attack names are short, concrete Danish words or playful compounds a kid can say: Nøddekast, Lynspark, Hop, Stamp, Hulebid, Kvæk, Tungesnert, Stort plask, Nap, Spring, Rævestreg, Plask, Halesmæk, Spark, Hornstød, Bid, Hyl, Ulvespring, Labeslag, Brøl, Bjørnekram, Kæmpetramp.

## Sound

Gentle, synthesized, short. Every sound is made while the game runs, with WebAudio, from a few soft voices written as data (`packages/client/src/audio/cues.ts`, [[DECISIONS]] § Client). There are no sound files and no music yet.

- **Soft and short.** Sine and triangle tones; noise only through a filter, as a whoosh or a puff. Every cue is over in under 1.2 s, starts and ends in silence so nothing clicks, and plays through a modest master volume: kids play with the volume up.
- **Happy things rise.** Good moments climb a major chord: the encounter jingle, the correct chime, the caught and won fanfares, the heal sparkle, the new lead's ding-ding. Menus blip quietly, and an attack's level blip climbs with its level.
- **A miss is a soft bonk.** One round, low note. Never a buzzer, never a falling "wah-wah" that could sound like teasing. A key that can't do anything (a tired animal picked, a greyed row) makes no sound: the screen already says why, and a kid mashing keys must not be scolded. Only where the druid answers the pick, saying why (a locked land on Fly, Ask with every animal caught), does the bonk come, with his words.
- **A bird calls.** When a wild bird notices the glider, a squawk: a high mewing cry gliding down and wavering, twice, the second shorter, as a buzzard calls over the fields, with a breath of wind under it. Surprised, never scary; it comes with the bird's "!" and the message line.
- **Every cue goes with something on screen.** Sound is never the only signal. The chime comes with "Correct!", the thump with the shake and the "−10", the puff with the animal lying down, the fanfare with the result card. A kid playing with the sound off misses nothing.
- **Off is always one step away.** Sound is on by default. The Sound row (on the title and in the pause menu's Settings) and the N key turn it off and on, and the choice is remembered on this device. Turning it off cuts what is playing.
- **Silent until the first press.** Browsers let a page make sound only after a key press, a click or a tap they count as the player's (Escape and the modifier keys don't count), so the game starts silent and wakes on the first one.

## Accessibility

- Every state is readable without colour (numbers on HP bars, icons plus text for hit/miss, "active" on the lead's card).
- A word shown beside a colour says exactly what the colour encodes, and no more. If the word promises something the colour does not measure ("good chance" on a colour that only tracks HP), change what the colour measures or change the word.
- Every state is readable without sound (§ Sound): no cue plays for something the screen does not show.
- Keyboard-only play is complete: arrows/WASD, letters for a name, number keys, minus and Backspace, `:` or `.` in a time, Enter, Space, Escape, Tab on the account card, C (a friendly match), H (a hint), M (the map; + and − zoom it, 0 finds the trainer) and N (the sound) ([[CHEATSHEET]] § Controls).
- Touch-only play is complete: the D-pad, Talk, Fly, Menu, the number pad, and a tap on every row, button and card ([[UI_SPEC]] § Pointer and touch). A mouse reaches everything a finger does but walking, which is the keyboard's on a laptop. Nothing is only on hover.
- Motion is gentle; no full-screen flashes on a hit. The iris into a battle is a wipe, not a flash.
- A system set to reduce motion (`prefers-reduced-motion: reduce`) gets less of it, and what happened still shows ([[UI_SPEC]] § Sound and juice, "Reduced motion").
- Text never below 16 px; a numeric puzzle prompt (the sum) never below 32 px. A picture puzzle's question in words follows [[UI_SPEC]] § Battle mode, "Puzzle pictures", never below 16 px.
