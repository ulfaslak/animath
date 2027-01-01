# Requests

What the kids asked for from the light bulb ([[DEVELOPMENT]] § Ideas), one entry per request, and what answered it. `pnpm roster` reads this file as main holds it: under the ideas it lists every entry with when each of its PRs merged, and an idea an entry names gets a line saying whether the build the kid sent it from already held those PRs. The `/roster` agent looks each new idea up here, and in the open issues, before it suggests an issue.

The repository is public. An entry says what the kids want in our own words: never a kid's words, never who asked. An idea is named only by its number, which the roster prints (`idea 12`).

**When to write here.**

- A PR that builds what kids asked for adds itself to the request's entry, or adds the entry, in the same PR, with the ideas' numbers the issue names.
- After a `/roster` run, when the human agrees that an idea belongs to an entry, or that something built is missing here: a PR of its own that changes only this file.
- The human decides not to build a request: a Not planned entry, so the roster stops suggesting it.

A request with an issue and nothing merged yet has no entry: the roster finds it among the open issues. Group by request, not by idea: when the kids ask for the same thing again, the new idea's number joins the entry that is there. A request asked for from a build that already had it is a signal, not noise: it does not work, or the kid did not find it.

**The form**, which every pull request checks (`pnpm check:requests`):

- A heading `## <the request>`, and right under it, with no blank line between them, the fields:
  - exactly one of `- **Built:**`, with a line per PR under it, two spaces in: `  - #N: what it gave`; or `- **Not planned:** <YYYY-MM-DD>: why`, the day the human decided. The roster finds when each PR merged in main's history, so a PR can add itself before it is merged.
  - `- **Ideas:** 1, 2`: the ideas that asked for it, before it was built or after (optional).
- Then a blank line, and a few lines of prose: what a kid gets, where to find it, and what of the request is still not built.

## Catching the animals that live in the water

- **Built:**
  - #279: in The Arctic a swimmer chosen on land goes first on the water, so it fights at a fishing hole, and the druid says where the open sea is
- **Ideas:** 1, 2

Kids found they could not catch sea animals. The catching was fair; meeting them was the hard part. In The Arctic, the open sea is the deep water just south of the start, reached in the boat; the shallow water round the far north's sea ice holds no sea animal. In Nordland the sea animals live on the deep water out in the lakes, met from the boat (next entry).

## Fish, and a way out onto the water

- **Built:**
  - #69: the boat, from the druid's shop, which sails every lake, shallow and deep
  - #74: sea animals out on the deep water, met from the boat
  - #145: Nordland's sea animals, the plaice among them
  - #199: The Arctic's sea ice, to walk and slide on, and its fishing holes
  - #204: The Arctic's sea and fishing-hole animals, the polar cod, the Arctic char and the Greenland shark among them
  - #268: more animals at the fishing holes for a big swimmer
- **Ideas:** 4

Nobody walks on open water: the boat sails it, and in The Arctic a kid walks and slides on the frozen sea. The fish are the plaice in Nordland's sea, met from the boat, and in The Arctic the polar cod, the Arctic char and the Greenland shark, most of them hooked through a fishing hole with the fishing rod from the Arctic's shop.

## Clothes to wear

- **Built:**
  - #280: skins, worn from the Skins tile on the pause menu: hats, things for the face, shirts and things on the back
  - #286: the druid's quests: answer puzzles of one kind and win the skin shown
  - #287: wild animals in hats: catch one and win its hat
  - #288: treasure chests: a rare find with a hard puzzle, and a skin for the first to solve it
  - #289: skin sets: wear every piece of one and an effect shows round the trainer
  - #291: Fastelavn, Easter and Halloween at the druid's, each with skins of its own
- **Ideas:** 6

Every skin is won, never bought, and is put on at once; the Skins tile on the pause menu shows the ones a kid has and changes what is worn. All year round there are three ways: a quest from the druid, which shows its skin first; a treasure chest, for the first kid to solve its puzzle; and a wild animal in a hat, about one in twenty, whose hat goes to the kid who catches it. At holidays the druid's doors give more: three of the Christmas calendar's, and three each at Fastelavn, Easter and Halloween, whose skins are won in no other way. A kid never wins the same skin twice, so all of them can be collected in time. Other players see what a kid wears. There are no shoes.

## Lava

- **Built:**
  - #297: the Desert's lava fields, black rock with glowing lava and a volcano, and geysers that throw a kid over the lava
- **Ideas:** 5

The lava fields are out in the Desert, the land after The Arctic. Lava can't be walked on, so nobody gets hurt; a geyser throws a kid across it, and another one back. The idea's wording was unclear, so this is our reading of it.
