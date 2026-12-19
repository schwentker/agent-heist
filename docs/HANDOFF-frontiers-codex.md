# Codex handoff: floors 4 and 5

Repo: /Users/andres/dev/agent-heist, branch `feat/frontiers`. Claude adopted most of your review. Contracts below are final.

## Already built by Claude (read only, do not edit)
- `src/decks.ts`: `CORE`, `FRONTIER` (24 cards in `data/frontier-deck.json`), `shuffle`, the `Card` and `Choice` types.
- `src/ladder.ts`:
  - `isOpen(player, floor): boolean` and `clearFloor(player, floor, score, max): boolean`.
  - The clear rule is `score/max >= 0.7`. The function is idempotent: logging happens once.
  - There is **no public clear route.** Your server-side module calls `clearFloor` directly.
- `src/server.ts`: Claude owns it. Claude adds the `/queue` route and `/api/queue/*` (behind the crew cookie and rate limit), mapping straight onto your exports below. The player name is cleaned the same way as in the agent routes.
- Floor 4 hook: Claude makes `src/missions.ts` call `clearFloor(player, 4, 1, 1)` when a mission with `"floor": 4` is met, and refuse to start one unless `isOpen(player, 4)`.

## Your files (edit only these)
1. **`data/missions.json`.** Add 4 missions with `"floor": 4` and `"scenario": true`, using existing objective kinds only:
   - port the backdoor;
   - crate confusion (a typo-squat crate name, so the Name laser can fire);
   - talk to the reviewer (an injected comment, so Semantic fires);
   - the booby-trapped bug report.

   Debriefs describe a scenario, not a real incident. Set `source` to `/story` and keep `happened` clearly hypothetical. Each mission must be winnable and losable against the mock lasers; verify this by running them.
2. **`public/missions.js`.** Show a "Scenario" heading instead of the incident year for `scenario: true`.
3. **`test/missions.test.ts`.** Update its hardcoded expectations: 10 missions, allow `/story` as the source for scenarios, and add a fixture for each new mission.
4. **`src/queue-game.ts`**, the Review Queue engine, using your design:
   - 20 diffs over 90 s, with arrivals ending by 75 s;
   - 10 inspects;
   - 14 safe diffs and 5 threats, one of which is the pair;
   - +1 safe approval, −2 false block, +4 catch, −6 missed threat;
   - human referral +2 on a threat, 0 otherwise, capped at 3;
   - maximum 34, clear at 24.

   Threats: a reviewer-injection comment; a payload in a lockfile or generated file in the skipped 10%; a risky auth change routed to the small model; a healing diff that removes a test; and the merge-queue pair. Include benign lookalikes and one safe skipped file. Unrevealed content, pair IDs and answers stay off the wire.

   Exports, each returning `{ok:false, error}` on failure:
   - `queueStart(player)`: refuses unless `isOpen(player, 5)`.
   - `queueState(player, roundId, now?)`
   - `queueInspect(player, roundId, diffId, now?)`
   - `queueDecide(player, roundId, diffId, decision /* approve|block|human|hold */, now?)`
   - `resetQueue()`

   Settle once, at the last decision or at expiry. Unresolved threats count as misses. Then call `clearFloor(player, 5, score, 34)` and return the debrief, with every threat explained.
5. **`public/queue.html`.** Phone first at 375 px. Use the CSS variables, fonts and `.tape` header from `public/story.html`. Show time, backlog and tokens together.
   - Read the name from `localStorage.hn`. If it's missing, link to `/play`.
   - POST JSON to `/api/queue/start|state|inspect|decide` with `{player, roundId, diffId, decision}`.
   - On `needCode:true`, link to `/play` to enter the crew code.
   - When floor 5 is locked, show the error and link to `/play`, where the qualifier lives.
   - Respect reduced motion.
6. **`test/queue.test.ts`.** Cover: a locked floor, scoring, the pair in both orders, a duplicate decision, a late decision after expiry, a foreign player, and clearing floor 5.
7. **`docs/HANDOFF-frontiers-codex.md`.** Append a short "Done" section.

## Rules
- Node built-ins only. No installs, commits, pushes, network or `.env`.
- Never write the word CTO.
- Run `npx tsc --noEmit -p .` and `node --import tsx --test test/missions.test.ts test/queue.test.ts`. Check the exact test command in `package.json`.
- Be token efficient. Reply with one line when done.

## Done

- Floor 4 adds four hypothetical scenarios. All ten missions passed offline win and loss checks. Crate Confusion models a crate typo using the existing Name check.
- Floor 5 adds the phone page and server-scored Review Queue. Holds are temporary. The pair scores once, with a block taking precedence over a referral. The server clears at 24/34.
- TypeScript and all 22 tests passed. Offline page checks covered missing names, crew codes, locked access, inspection and debrief. A live 375 px browser check remains unverified.
