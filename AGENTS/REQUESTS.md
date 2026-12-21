# Requests

What the kids asked for from the light bulb ([[DEVELOPMENT]] § Ideas), one entry per request, and what answered it. `pnpm roster` reads this file: under the ideas it lists every entry, and an idea an entry names gets a line saying whether the build the kid sent it from already had what was built. The `/roster` agent looks each new idea up here, and in the open issues, before it suggests an issue.

The repository is public. An entry says what the kids want in our own words: never a kid's words, never who asked. An idea is named only by its number, which the roster prints (`idea 12`).

**When to write here.**

- A PR that builds what kids asked for adds itself to the request's entry, or adds the entry, in the same PR, with the ideas' numbers the issue names.
- After a `/roster` run, when the human agrees that an idea belongs to an entry, or that something built is missing here: a PR of its own that changes only this file.
- The human decides not to build a request: a Not planned entry, so the roster stops suggesting it.

A request with an issue and nothing merged yet has no entry: the roster finds it among the open issues. Group by request, not by idea: when the kids ask for the same thing again, the new idea's number joins the entry that is there. A request asked again from a build that already had it is a signal, not noise: it does not work, or the kid did not find it.

**The form**, which `pnpm lint` checks (`scripts/check-requests.mjs`):

- A heading `## <the request>`, then exactly one of:
  - `- **Built:**`, then a line per merged PR: `  - #N <mergedAt>: what it gave`, with the time as `gh pr view N --json mergedAt -q .mergedAt` prints it (`2026-12-21T10:42:04Z`). The roster compares it with the time of the commit an idea's build was made from.
  - `- **Not planned:** <YYYY-MM-DD>: why`, the day the human decided.
- `- **Ideas:** 1, 2`: the ideas that asked for it, before it was built or after (optional).
- Then a few lines of prose: what a kid gets, where to find it, and what of the request is still not built.

## Catching the animals that live in the water

- **Built:**
  - #279 2026-12-21T10:42:04Z: in The Arctic a swimmer chosen on land goes first on the water, so it fights at a fishing hole, and the druid says where the open sea is
- **Ideas:** 1, 2

Kids found they could not catch sea animals. The catching was fair; meeting them was the hard part. In The Arctic, the open sea is the deep water just south of the start, reached in the boat; the shallow water round the far north's sea ice holds no sea animal. In Nordland the sea animals live on the deep water out in the lakes, met from the boat (next entry).

## Fish, and a way out onto the water

- **Built:**
  - #69 2026-09-26T13:00:43Z: the boat, from the druid's shop, which sails every lake, shallow and deep
  - #74 2026-09-26T14:22:50Z: sea animals out on the deep water, met from the boat
  - #145 2026-09-28T02:54:10Z: Nordland's sea animals, the plaice among them
  - #199 2026-10-08T14:29:15Z: The Arctic's sea ice, to walk and slide on, and its fishing holes
  - #204 2026-10-08T17:45:51Z: The Arctic's sea and fishing-hole animals, the polar cod, the Arctic char and the Greenland shark among them
  - #268 2026-11-26T09:05:49Z: more animals at the fishing holes for a big swimmer
- **Ideas:** 4

Nobody walks on open water: the boat sails it, and in The Arctic a kid walks and slides on the frozen sea. The fish are the plaice in Nordland's sea, met from the boat, and in The Arctic the polar cod, the Arctic char and the Greenland shark, most of them hooked through a fishing hole with the fishing rod from the Arctic's shop.

## Clothes to wear

- **Built:**
  - #280 2026-12-21T11:17:25Z: skins, worn from the Skins tile on the pause menu: hats, things for the face, shirts and things on the back
- **Ideas:** 6

The Christmas calendar's doors 22, 23 and 24 each give a random skin, so a kid has three at most, won from 22 to 27 December, when the calendar goes away until next December. Other players see what a kid wears. There are no shoes.
