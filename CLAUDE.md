# About

**Animath** is a browser math game for kids: a cheerful low-poly world you explore, wild animals you catch with a leash, and Game Boy Pokémon-style battles where every attack is a math puzzle. Kids in the same world see each other and can challenge each other to friendly matches. Everything about what the game *is* lives in [[PRODUCT]].

It is a pnpm workspace with three packages: `packages/engine` (pure TypeScript game rules, no dependencies), `packages/client` (Vite + Three.js + a Svelte HUD) and `packages/server` (Hono + Postgres via Drizzle). The game is live at https://animath.xyz, and every push to main that touches what is deployed deploys it there ([[DEVELOPMENT]] § Deployment). No React, anywhere, ever.

# Persistent agent context

`AGENTS/` contains persistent context. `AGENTS/DNA/*.md` files are _hard context_ and `AGENTS/*.md` files are _soft context_. Anything true about how this repo behaves is written into these files, never into an agent's private memory, which no other agent can read.

## Hard context: DNA

`AGENTS/DNA/` is the project's architectural guardrails: what the game is, its decisions, structure and interface contracts. The DNA grows with the project, but must never drift from the code. It evolves but doesn't change. Contributions that violate DNA cause cancer and must be avoided. Rules:

1. Don't write code which violates DNA. A task brief never overrides it: build the DNA and raise the conflict. Never bend a guardrail to fit code you have written: fit the code to the DNA, or get the guardrail changed first.
2. Grow DNA: when your work adds new structure, record it.
3. Don't let it drift: if something in DNA/ no longer matches the code, fix it. If it's unclear whether DNA or code should change, think deeply and resolve it only if you are certain, otherwise ask the human.
4. Do not take DNA changes lightly. If you make changes, you must have applied deep reasoning before doing so. Err on the side of asking the human before changing an existing DNA item.

The three rules a change most often brushes against: the engine is pure ([[DECISIONS]] § Engine; damage, catch outcomes, answer checking and walkability are engine code, never client or server code), every interaction is an intent and an event across the authority seam ([[DECISIONS]]), and kids read every string ([[DESIGN]] § Voice and copy).

**Think about the seam.** If a change can't be expressed as an intent the player chooses, decided by the authority and told back as an event, it will not survive the move to a server: redesign it now, while it is cheap.

### Reading DNA files

Read only the DNA files relevant to your task. All files are in `AGENTS/DNA/`.

**Each file holds one class of facts.** A fact is only recorded in one place.

| File             | Holds                                                                                                                                       | Test                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [[PRODUCT]]      | What the **player** gets: vision, the game rules and formulas in prose, the feature inventory, the roadmap.                                 | Could a player observe it?                                                                |
| [[DECISIONS]]    | A **choice** among alternatives we could have made differently. "Three.js, fixed orthographic camera."                                      | Could someone violate it by choosing otherwise? Disagreeing means arguing with the human. |
| [[INVARIANTS]]   | What must stay **true at runtime**, and the failure that taught it. "Damage strictly increases with attack index."                         | Could you write a test that fails when it stops being true?                               |
| [[ARCHITECTURE]] | **Where** code and data live: packages, modules, the authority seam, the data model, ports.                                                 | Could you verify it with `ls` or by opening the file?                                     |
| [[DESIGN]]       | Look and voice: aesthetic direction, palette, typography, copy rules, accessibility.                                                        |                                                                                           |
| [[UI_SPEC]]      | How each **mode is laid out and behaves on screen**: explore, battle, doctor, menus; input conventions.                                     | Would a designer recognise it as a convention?                                            |
| [[CHEATSHEET]]   | What a player can **actually do in today's build** and how: every key, hidden behaviour, known exploit. What works now, not what is planned. | Could a player do it right now?                                                           |
| [[DEVELOPMENT]]  | How to **work on** the game: setup, running, looking at it, testing ideology, migrations, deploy and prod access.                            | Is it a thing you _do_, not a thing the game does?                                        |

Statements migrate as they change kind. A decision that has been implemented and now has a test around it usually belongs in [[INVARIANTS]] rather than [[DECISIONS]]: the choice is settled, and what matters is what must not break. A formula belongs in [[PRODUCT]] (prose) and the engine (code), and nowhere else.

| Task type                                                 | Read these files                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| Any implementation work                                   | [[DECISIONS]], [[ARCHITECTURE]]                                    |
| Engine work — puzzles, battle, catching, world generation | + [[PRODUCT]] §4, [[INVARIANTS]]                                   |
| Client work — rendering, input, HUD, panels               | + [[UI_SPEC]], [[DESIGN]], [[CHEATSHEET]]                          |
| Server work — routes, schema, migrations                  | + [[DEVELOPMENT]]                                                  |
| Balance or difficulty tuning                              | [[PRODUCT]] §4, [[INVARIANTS]], [[DEVELOPMENT]] § Testing ideology |
| Deploy or prod operations                                 | [[DEVELOPMENT]] § Deployment                                       |
| Product scope or feature questions                        | [[PRODUCT]]                                                        |
| Broad or unclear scope                                    | All DNA files                                                      |

## Soft context

We also maintain records of project state in `AGENTS/*.md` files:

- **HUMAN_TODO**: [[HUMAN_TODO]] holds pending tasks only the human can do: accounts, consents, product decisions. You are conditioned to do as much as you possibly can (see § "Highly valued agent behavior"); running servers, migrations and database operations are yours, not the human's. Remove completed entries; add one when your work creates a manual follow-up.
- **ENVIRONMENT_NOTES**: [[ENVIRONMENT_NOTES]] collects what is true about this machine but not derivable from the code: the ports and Postgres instance shared with another project, the shared scratchpad, the browser quirks, the pnpm build-approval dance. Read it before blaming your change for a confusing local failure. Delete an entry in the same PR that fixes what it describes.
- **AGENT_MISTAKES**: [[AGENT_MISTAKES]] collects the mistakes agents have made in the past. The /cleanse command uses it to update agent context.
- **DEFERRED**: [[DEFERRED]] tracks **technical items** that are known but intentionally postponed: tech debt, hardening shortcuts, known limitations, cleanup that is cheaper later. The common theme: _not worth doing now, but we'll need to remember it later._ **Do NOT put features here**: anything a kid would notice is a GitHub issue. Each item must include **What**, **Why deferred** and a concrete **Trigger** ("someday" is not one). When your work resolves an item, remove it in the same PR.
- **REQUESTS**: [[REQUESTS]] is the ledger of what the kids asked for from the light bulb: one entry per request, in our own words, with the merged PRs that built it (or the human's decision not to) and the ideas' numbers. `pnpm roster` reads it, so the roster stops suggesting what is built, and says when a kid asks for something their game already had. **A PR that builds what kids asked for adds itself to its entry in the same PR.**

GitHub Issues fall under soft context too. They are the single source of truth for upcoming dev work (repo `ulfaslak/animath`). Run `gh issue list` to see open work. An open issue that carries a **claim comment** ("🔨 Started work on this.") is already being worked on by another agent: read it with `gh issue view <N> --comments` and keep away from it; when you pick one up, post that comment yourself. Look at defects first (`gh issue list --label bug`) and skip anything labelled `eventually` (parked work). File a `bug` freely when you find one outside your lane, with where you found it and a reproduction or evidence; `enhancement` is the human's, so put the idea in your PR body instead. `balance` needs a simulation before a PR. An issue's technical claims are a hypothesis, not a spec: verify them before building. Don't create an issue just to fit work into the tracker; a self-standing PR is fine.

# Workflow rules

In sessions where you edit files in this repository you must follow certain rules. Sessions where files aren't being changed are not covered by these rules unless explicitly stated.

## Always use worktrees when editing files in this repository

Branch from `origin/main`. Edits on main are forbidden, and there are **no size exceptions** (read-only tasks — research, exploration, answering questions — need no worktree). Use `git gtr`:

1. **List:** Run `git gtr list` to see all existing worktrees.
2. **Create:** From the primary clone, run `git gtr new <branch-name>` (example: `git gtr new feat/battle-reducer`). This creates a worktree in `../mathgame-worktrees/<branch>/`, copies `.env`, and runs `pnpm install` via `.gtrconfig`.
3. **Work:** `cd` into the worktree path shown by gtr. All edits, commits, and pushes happen there. **Commit early and frequently in worktrees**, so a deleted worktree costs nothing.
4. **After merge:** From the primary clone, run `git gtr rm <branch-name>`, then `git checkout main && git pull`, then `pnpm db:prune-tests` (each checkout's server tests keep a database of their own, [[DEVELOPMENT]] § Database). If the worktree directory is deleted while it's your cwd, the session becomes permanently stuck. **Never remove another agent's worktree.**

## Protecting existing work

Never use `git checkout -- <file>`, `git checkout <ref> -- .`, `git reset --hard`, `git stash` or `git clean` to inspect or restore: they delete uncommitted work, yours or the human's. Look at a ref with `git show <ref>:<path>` or `git diff`. Commit first, then restore with `git show HEAD:<path> > <path>`.

After resolving a merge conflict, run `scripts/merge-lost-lines.sh` and account for each line it prints.

**Never run `drizzle-kit generate`** ([[DECISIONS]] § Server). Write migrations by hand, following [[DEVELOPMENT]] § Migrations — read it before touching `packages/server/drizzle/`.

## PR body structure

At minimum, include `## Prompt`, `## Summary` and `## Test plan` (checklist), in that order. Add `## Decisions taken without asking` if any autonomous scope calls were made. Add `## Balance` with a simulation table if numbers changed. Add `## Mistakes found during self-testing` if you found any. Link an issue the PR addresses with `Closes #N`. Put a closing word (close, fix, resolve, in any form, a colon allowed) before an issue's number only in the PR that closes it. GitHub closes the issue on merge wherever the pair stands in the body, even in a sentence saying the issue stays open. The session ID footer goes last.

- **The prompt comes first.** `## Prompt` opens the body and quotes, verbatim in a blockquote, the human's directive prompt: the one that says what to build or fix, which is not always the first of the session. If several prompts give the directive together, quote each and join them with a `...` line. Add no context, summary or corrected typos: the human reads this section alone to know what the PR is. The repo is public, so replace a secret or a private person's details with `[redacted]`, and put an issue number in backticks if the quote would close an issue the PR doesn't.
- **Screenshots for anything visible.** If the PR changes what's on screen, add before/after screenshots (`scripts/screenshot.mjs` → `screenshots/`, which is gitignored). Publish them with `scripts/pr-screenshots.sh <pr-number> <file.png>...`, which adds them to the one `screenshots` branch in the folder `<pr-number>/` without checking it out, and paste the lines it prints: `![<image name>](https://github.com/ulfaslak/animath/blob/screenshots/<pr-number>/<image-name>.png?raw=true)` ([[DEVELOPMENT]] § Screenshots in PRs).
- **Pictures that explain.** If a descriptive image would make the work much easier for the human to understand (a diagram, a figure or a graph of any kind), include one in the PR body too. Render it to a PNG and publish it the same way.
- **Include session ID in every PR description.** `echo $CLAUDE_CODE_SESSION_ID`, then add a footer line `Session: <session-id>`, so future agents can trace back to the conversation that produced the changes.

## Making decisions autonomously

Given a prompt and the DNA, most decisions derive nicely from the context. Therefore you **default to deciding, then surfacing what was decided**. Decide confidently when the cost of a wrong call is a follow-up PR, not lost saves. **Ask only when:**

- The call is **irreversible**. E.g. a destructive migration, a save-format change with no upgrade path, a published protocol shape once multiplayer exists.
- It affects **how the game feels to a kid** in a way the human should own. E.g. difficulty calibration, what happens on losing, tone of copy, anything a parent would have an opinion about.
- It's **architectural and cross-cutting**. E.g. a decision that compounds across future work, especially anything that makes multiplayer harder (the authority seam in [[ARCHITECTURE]]).

**Surface every autonomous decision in the PR body.** Under a `## Decisions taken without asking` section, list each one briefly: what you decided, and why (one line each is enough). Do not document decisions in commit messages.

## The test-fix-learn cycle

**This cycle is non-negotiable for every PR, no size exceptions.** It ensures errors are caught before the human ever sees the PR, and that the project learns from each one.

### Phase 1: First pass PR

The first implementation pass should be your best effort. Think carefully, handle edge cases, get it right.

- Run `pnpm check`, `pnpm lint` and `pnpm test` from the repo root after your last edit, right before you commit. All three must be green: CI runs them on every pull request (`.github/workflows/checks.yml`) and again before deploying. `pnpm check` also builds the client, so code Safari 15 cannot run (engine code included: it ships to the page too) fails before the merge, not on the deploy.
  - Engine changes: add or extend property tests following `packages/engine/test/*.test.ts`. A new puzzle kind extends the independent solver in `puzzles.test.ts`.
  - **When writing or modifying tests**, read **Testing ideology** in [[DEVELOPMENT]] first.
- Format only your own files (`pnpm exec prettier --write <files>`).
- Update the DNA your change made stale. Most often that is [[PRODUCT]] §4 (a number or formula), [[PRODUCT]] §5 (something a player can see) and [[CHEATSHEET]] (a key, a way to reach something, an exploit).
- Commit, push, and open a PR. The **last commit message** of this phase must include `[not user-tested]`.

### Phase 2: Self-testing

Pick, without asking, the testing approaches from below that apply. Multiple can apply simultaneously:

**If the change is visible or interactive (rendering, input, HUD, any mode):**

1. **Run the game** with `/play`: your own client dev server and the screenshot script.
2. **Play the flow you changed** end to end, and **read every screenshot**. A rendering change is unverified until an agent has looked at a frame of it; a green build says nothing about what's on screen.
3. **Test non-obvious edge cases.** Anchor your findings in evidence. For example:
   - **Mode, grid and numeric edges**: explore ↔ battle ↔ doctor ↔ pause, reload mid-battle; chunk borders, negative coordinates, the spawn tile; 0 HP, difficulty 1 and 10, a party of one.
   - **Input edges**: key mashing, tab blur with a key down, a `dt` spike; a drag to the very first and last place, and held still at an edge; a double click on something that moves when clicked; a slow tap held still.
   - **Input modes and shared selectors**: keyboard and `--touch` at 1024×768; a rule added to a class its siblings share changes every sibling, so measure them all.
   - **Rendered layout, not just the DOM**: real lengths (long species names), the panel at 1024×768, an HP bar at 1/100. Check the pixel, not the class name. `pnpm fit` measures the title, explore, the pause menu and the druid's card with the widest names at every size, by keys and by touch, in both languages.
   - **A new figure** where a kid meets it: in a battle, from behind, close up, as the kid's own animal (`?party=<id>`), not only in `?zoo`.
   - **Adjacent features**: the save round-trip, and after `git merge origin/main` every overlay the merge brought in (`git diff --stat <merge-base> origin/main -- packages/client/src/ui`).
   - **Duplicated rosters**: a new puzzle kind, tile kind, biome, phase, intent or species: grep for a sibling member, in the code and in the DNA's prose, to find every list that must learn the new one. A new puzzle kind also joins `faceFits` in `face.ts`, which takes at most what its ladder makes, pinned to the ladder by a test as its siblings' cases are, and `solve` in `scripts/players.mts`. A new event fails `handlers.test.ts` on purpose, with the list of every file that branches on an event's type. A new screen state or hands-off phase: grep every gate that decides "may this happen now" (`calm`, `exploring`, `exploreOnScreen`, `busyNow`, `keyScreen`, `noteScreen`, `others.ts`) and every reader of any flag you reuse; a phase that offers something refuses every intent that does not answer it.
   - **The gate you ran vs. the gate that ships**: dev server vs. `pnpm build` output.

**If the change is engine-only (puzzles, formulas, catalog, world generation, a reducer):**

1. Tests green, including the property tests over the whole catalog and difficulty range.
2. **Simulate** anything touching balance (damage, HP, catch rates, difficulty tables, spawn weights) and paste the table under `## Balance`. Check it against the intent in [[PRODUCT]] §4.
3. **Eyeball the output.** Print 20 puzzles per kind at a few difficulties and read them as a kid would; print an ASCII map of a few chunks.

**If the change is server-only (routes, schema, migrations):**

1. Tests green. Apply the migration to a database of your own, never `mathgame`, the human's own, and verify the schema there with a direct query ([[DEVELOPMENT]] § Migrations).
2. Exercise the route with `curl` against your own API on that database, including a malformed body, no session, and an account that doesn't exist.

**Regardless of what the change is:**

1. **Prose is a claim.** Every comment, DNA line and copy string that describes behaviour your diff changes is a claim to re-verify: grep for prose describing the old behaviour. A removal also documents what old clients left behind, from the code it deletes. A cost quoted in prose (a duration, a size) is measured under the load it will meet, never copied.
2. **Fix everything you find.** Each bug gets a fix commit on the worktree branch. For each fix, run the **negative control** once (`scripts/negctl.sh` does it without risking uncommitted work): commit, revert the fix (or restore the triggering input), watch the check fail, then put it back with `git show HEAD:<path> > <path>`. **Break what the test claims to catch, not just the code it covers.**
3. **Tick off the test plan.** As you verify each item, check its box in the PR description (`gh pr edit`).
4. **Stop when confident.** You're done when you can't think of another way to break it.

**Phase 2 routinely takes longer than Phase 1 and produces several fix commits. That's the intention, not a sign something went wrong.** Fast and wrong is worse than slow and right. Don't rush this.

### Phase 2.5: Adversarial subagent review (engine and server diffs)

Launch a cold **`adversarial-reviewer`** subagent before your turn ends.

- **Always apply when the change touches `packages/engine/src/` or `packages/server/src/`.** When a diff has both an engine and a client part, the engine part still gets reviewed.
- **Lean towards applying when the change is large.** Changes that touch multiple parts of the game, or are complex and require deep understanding of the codebase.
- **Skip when the change is client-only with no rules logic.** E.g. styling, copy, a mesh tweak, a HUD layout.
- **How.** Give it **only the diff and the files it needs to read, not your reasoning, not the issue's framing, not "here's what I built and why."** It must not know the happy path.
- **The subagent reviews; it does not implement.** You triage the findings: fix the real ones as fix commits on the branch (they feed Phase 3), and note in the PR body why you rejected any you didn't act on.

### Phase 3: Document mistakes (only if you found any)

Before asking the human to merge, **if self-testing found real bugs you had to fix**, add a `## Mistakes found during self-testing` section to the PR description listing each. Then append to [[AGENT_MISTAKES]] with the date, issue ID, and a concise description focusing on the _category_ of error. The goal is to surface patterns that better context or refactors could prevent. **If self-testing found nothing**, add nothing.

### Phase 4: Clean up

- **Leave a clean state.** Kill the dev servers and background processes you started, and only those.

### Phase 5: Post-merge verification

**If you merge a PR in-session, you own Phase 5.** A merge that touches what is deployed starts the deploy workflow. Watch it to the end (`gh run watch <id>`, the id from `gh run list --limit 3`), then confirm prod's `/api/health` reports the merge commit's SHA (`curl -fsS https://animath.xyz/api/health`) and load the game there. A red run: read its log, then fix forward in a new PR, or `pnpm rollback <sha>` of the last good build if kids are stuck.

**If you merged with `[skip deploy]`, or the merge touched nothing deployed,** there is no deploy to wait for. Say so in one plain line and you're done.

## Production operations

You have full SSH access to the production server. **Do not ask the human to read logs, restart the app, restore a backup or perform other server tasks. Do them yourself.** [[DEVELOPMENT]] § Prod access says how to reach every part of prod, and `/redeploy` is the runbook for everything done by hand on it. Never change a file on the server: the next deploy resets the checkout.

## Strategies for context management

Be context conscious. Nothing is worth reading twice. Treat context as a resource with a burn rate.

### Don't read large files, grep for structure

For any file over ~300 lines, don't read the whole thing. Run a structural grep to get a table of contents:

```bash
grep -n "^export \|^function \|^class \|^interface \|^type \|^const \|^async function\|// ---\|// ===" path/to/file.ts
```

Then read only the sections you need.

### Keeping context spendable

- **Edit files with the Edit/Write tools, not with `python3`/`perl`/`sed` heredocs.** When a file is written out-of-band the harness re-emits the _entire file_ back into context. Reach for a script only when the change genuinely cannot be expressed as string replacements.
- **Write long prose — PR bodies, issue bodies — to a scratchpad file with Write, then `--body-file` it.**
- **Always hand read-heavy reconnaissance to an `Explore` subagent.** If the answer is small but the search is large, use a subagent.
- **Don't re-read a file you just edited to check the edit landed.** Edit fails loudly if the match missed.
- **Pipe test output through `tail`/`grep`.** A full vitest run is many lines; the summary is four.
- **Screenshots are read once.** Take the shot, read it, act.

# Working with the human

How to collaborate with the human (signals such as 🤘, how to write the final message) lives in their own user-level instructions, not in this repository. What is specific to this game:

- **First game project.** Game-loop, rendering and Three.js idioms are new to the human, so explain them concretely when a decision hinges on one ("an orthographic camera has no perspective, so a tile is the same size wherever it is on screen; that's what makes it read as a diorama"), not by name-dropping.
- **Show the numbers.** The human is a mathematician and will have sharp opinions about the puzzle ladder and balance formulas.
- **The players are the real reviewers:** the human's kid and the kid's friends.
- Dictated messages may say "Anna math" for Animath.
