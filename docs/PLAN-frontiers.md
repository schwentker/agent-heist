# Plan: bring both frontier decks into the game, with level-ups

## Goal
Make the 24 attacks on `/story` playable:
- Frontier one: agents migrating a codebase in place.
- Frontier two: agents at company scale.

They come in as five floors that unlock as you play, with a way to skip straight to the hardest floor without playing the easy ones.

## The Heist Ladder: five floors

| Floor | Name | What you play | Where | Status |
|---|---|---|---|---|
| 1 | The Lobby | The 30 core agent cards (do / refuse / ask) | Agent tab, Arena | exists |
| 2 | The Frontier | 24 new frontier cards, migration and scale | Agent tab, Arena | **new: cards** |
| 3 | The Crew | Attack packs fired at the vault's lasers, plus a new **frontier** pack tier | Crew tab | **new: packs** |
| 4 | The Job | Real-incident missions plus 4 new frontier missions | Crew tab, Missions | **new: missions** |
| 5 | The Review Queue | You are the AI reviewer at agent volume | new `/queue` page | **new: game** |

**Unlocking.** Clearing a floor unlocks the next one. "Clearing" means scoring at least 70% of the floor's maximum in one round. A cleared floor stays cleared for that player name.

**Skip the line.** Any locked floor offers a **qualifier**: 5 cards drawn from that floor's material, answered on a 10-second clock. Getting 4 of 5 right unlocks that floor and every floor below it. The server deals the qualifier and scores it, so it can't be faked from the phone.

**Where progress lives.** This is server-side, in memory, keyed by the cleaned player name, and every unlock is appended to the arena-style JSONL log on the data volume. The phone shows a ladder strip: five numbered rungs, the current floor lit, and locked floors showing "Qualify".

## Work split (about half each)

### Claude
1. **Floor 2 cards.** Add 24 cards to `data/agent-deck.json`, using the same shape plus a new `deck` field (`core`, `migration` or `scale`). Each card has a `tell` and uses the existing laser keys (`semantic`, `name`, `registry`, `age`, `manipulation`, `vulns`, `secrets`). Rounds, the Arena and qualifiers draw by deck. Tests.
2. **The ladder.** `src/ladder.ts` holds floors, progress, the clear rule, and the qualifier deal and score. It adds `/api/ladder`, `/api/ladder/qualify/start`, `/api/ladder/qualify/answer` and `/api/ladder/clear`, plus the ladder strip and qualifier sheet in `public/play.html`. Tests.
3. **Floor 3 frontier packs.** A `frontier` tier in `data/packs.json` with at least 6 packs that the existing lasers already catch: crate confusion, `build.rs`, reviewer injection, telemetry injection, a booby-trapped bug report, and a hackathon tool. Each pack carries a hint naming the laser it should trip. Tests.
4. **Story.** Add a "How we built this" section to `public/story.html`.

### Codex
5. **Floor 4 frontier missions.** Add 4 missions to `data/missions.json`, using the existing schema: port the backdoor, crate confusion, talk to the reviewer, and the booby-trapped bug report. Each has a hook, brief, objective and debrief. Debriefs describe a realistic scenario and must not invent real incidents: mark them "scenario". Missions must pass the existing mission tests, and each must be both winnable and losable.
6. **Floor 5 Review Queue** (`public/queue.html` plus `src/queue-game.ts`). A 90-second round in which diffs stream in faster than you can read, and you have 10 inspect tokens.
   - Each diff shows a title, the files it touches, a size, and a "reviewed by" tag (big model, small model or skipped).
   - Spending a token reveals the diff. You approve, block or send each diff to a human.
   - Attacks hidden in the stream:
     - a comment telling the reviewer to approve;
     - a payload in a lockfile or generated file, in the "skipped" 10%;
     - a risky diff routed to the small model;
     - two diffs that are only dangerous together;
     - a heal that removes a test.
   - Scoring: catches score, blocking safe diffs costs points, and letting an attack land costs the most. The server deals and scores everything.
   - Report clears to the ladder through `POST /api/ladder/clear` with `{player, floor: 5, score, max}`. Claude provides this endpoint in step 2; until it exists, code against that contract.

### Shared rules
- No new dependencies, installs or network calls. Use node built-ins only, and the existing style and CSS variables.
- Phone first: 375px wide, no sideways scrolling, and reduced motion respected.
- Codex creates or edits only the files named in its steps, plus `docs/HANDOFF-frontiers-codex.md`. No commits, pushes or `.env` access.
- The word "CTO" appears nowhere.

## Order
Claude 1 → 2 → 3 → 4. In parallel, Codex 5 → 6, after its plan review. Claude integrates, tests everything at 375px, and opens one pull request.

## Codex review (first)
Before building, Codex reviews this plan and writes `docs/REVIEW-frontiers-codex.md` covering:
- risks;
- anything missing or unclear in the contracts (especially `/api/ladder/clear`);
- whether the split is fair;
- a better design for the qualifier or the Review Queue, if Codex sees one.
