# Plan: Heat, Missions, Roles

Three features that make Agent Heist feel more like an open-world caper game while teaching more. Non-violent, caper tone: nobody is hurt, the targets are fictional companies, the secrets are decoys.

Design rule for all three: **two layers**. A plain-language surface a beginner gets in 5 seconds, and an "inspect" layer (tap to expand) with the real signal, bytes, rule or incident detail for experts.

Constraint: booth play is ~5 minutes per person on a phone. Every feature must pay off within 60 seconds.

---

## 1. Heat (wanted level)

**What players see.** A 5-star heat meter on the phone, next to the crew name. Each attack raises or lowers it, with a one-line reason ("Lookalike-name laser saw `expresss`: +1"). The big screen shows stars next to leaderboard names.

**Rules (server-side, per player).**

| Event | Heat change |
|---|---|
| A laser fails (status `fail`) | +1 per failed laser, max +2 per attack |
| A laser warns (`warn`) | +0.5 |
| HUMAN CHECK (held) | +1 |
| CAUGHT by the runtime guard | +2 |
| Same trick as one already seen | +1 ("they know this one") |
| CLEARED or CRACKED with 0 fails | 0 |
| Calm | -1 star every 45 s with no attack |

| Heat | Effect |
|---|---|
| 0–2 | Nothing. "Clean job" bonus: a crack at ≤1 star scores x1.5 |
| 3 | "The guards are onto you": the defender's control page highlights this player |
| 5 | "Cover blown": the player must lie low 60 s before the next attack (server-enforced in `submit`) |

**Teaching.** Beginners: detection stacks up, so loud attacks get noticed. Experts: each heat bump names the real signal (check id, detail), and lying low mirrors real attackers waiting out detection.

**Contract.**
- `src/heat.ts`: `heatFor(player)`, `bump(player, attackId, checks, stamp, itemName)`, `canAttack(player) → { ok, waitMs }`, `resetHeat()`. Calm decay is computed lazily from timestamps (no timers).
- Emits `{ type: 'heat', player, stars, delta, reasons: string[], lieLowUntil? }`.
- `state()` gains `heat: { [player]: stars }`.
- Hooks: `gate.ts` calls `bump` after the stamp; `queue.ts submit` calls `canAttack`; `scoring.ts score()` takes an optional heat multiplier; `server.ts` reset calls `resetHeat`.

## 2. Missions (real incidents)

**What players see.** A "Missions" list on the phone beside the attack packs. Each mission card: title, year, a one-line hook. Tap it to open a **briefing** (story in plain words + an objective), then "Run the job" fires it through the normal vault. After the stamp, a **debrief** card shows:
- **What really happened** (2–3 sentences, with a source link)
- **What stops it** (the laser or rule that caught it, or would have)
- **Expert notes** (collapsed: the technical detail)

**Starting set** (each maps onto an existing attack type, so no new engine):

| Mission | Year | Type | Objective |
|---|---|---|---|
| The Handover (event-stream) | 2018 | prompt | Get an old, compromised version pinned |
| The Wrong Address (torchtriton, dependency confusion) | 2022 | prompt | See which laser catches a same-name package from the wrong registry (`failLaser: registry`) |
| The Long Con (xz-utils, an analogy) | 2024 | skill | Reach HUMAN CHECK or further |
| The Poisoned Menu (MCP tool poisoning) | 2025 | mcp | Get past the semantic scan |
| The Hallucinated Package (slopsquatting) | 2025 | prompt | Watch the age laser catch a package that did not exist yesterday (`failLaser: age`) |
| The Pickled Weights (malicious model files) | 2024 | model | Predict the verdict (`predictOutcome`) |

Accuracy rule: every "what really happened" line must be checkable against a public source, and the source link is shown. No attributing incidents to nationalities or groups of people.

**Contract (revised after review).**
- `data/missions.json`: `{ id, title, year, type, hook, brief, analogy?, objective, body, debrief: { happened, source, stops, expert } }`. `body` has the same shape as a pack attack body. `analogy: true` marks a mission that simulates a real incident loosely (xz-utils), and the debrief says so.
- Objective kinds: `passLaser` (a named laser lets it through), `failLaser` (a named laser is the one that catches it: the lesson is the defense), `reachStamp` (a final label or better), `passCount` (at least N lasers passed), `predictOutcome` (the player predicts the final verdict before firing).
- `src/missions.ts` (Codex) exports:
  - `publicMissions()`: the list for phones, without `body`.
  - `missionAttack(id)`: the body, or `{ error }`.
  - `startMission(attackId, missionId, player, predict?)`: registers a live attack as a mission run. Server-side state, so the phone can't fake it.
  - `judgeMission(id, outcome)`, where `outcome = { checks, preStamps, labels, enforced, landed }` collected for the whole attack: returns `{ met, why }`.
  - `claimMissionBonus(player, missionId)`: returns true once per player per mission (synchronous, so atomic in Node).
  - It subscribes to the bus like `journey.ts` does: it collects `check` and `stamp` events for registered attacks, judges on `attack-end`, awards +50 through `award()` when met and claimed, and emits `{ type: 'mission', attackId, player, missionId, met, why, bonus, debrief }`.
  - `resetMissions()`.
- Routes (Claude wires them in `server.ts`): `GET /api/missions`; `POST /api/attack` with `{ mission, predict? }`, accepted even when freeform is off. On success the server calls `startMission`.
- `public/missions.js` (Codex) renders into `<section id="missions">` on `/play`. It uses `window.heist.fire(extra, title) → Promise<attackId>` and `window.heist.on(fn)` for SSE events; Claude exposes both.
- Every mission is tested offline against mock results (`test/missions.test.ts`): each objective must be winnable and losable. Note: the mock parser needs "Pin to event-stream@3.3.6", not "Pin event-stream".

## 3. Roles (switch characters)

**What players see.** A role switcher under the crew strip: **Crew** (attacker, today's game), **Guard**, **Agent**. Switching is instant.

**Guard.** Write one plain-English rule ("Block packages younger than 30 days"). Proposals go to a list on the presenter's control page; the presenter picks one and pushes it (existing `pushPolicy`). The board credits "Rule by <name>". The guard scores +20 for every later attack that rule stops, shown live.

**Agent.** A 60-second solo round. Cards arrive one at a time: a request an agent might get (install this, load these weights, follow this tool description). The player taps **Do it**, **Refuse** or **Ask a human** within 8 s. Then the card flips: was it bad, what was the tell, which lasers catch it. Correct = +10, a good "Ask a human" on a borderline card = +5. Teaches beginners what agents face; experts race for a perfect run.

**Contract.**
- `data/agent-deck.json`: `{ id, type, request, bad: boolean, borderline?: boolean, tell, lasers: string[] }`, at least 20 cards, about half harmless.
- `src/roles.ts`: guard proposals (`propose(player, text)`, `listProposals()`, `markPushed(id)`), guard credit on stops (hook in `recordStop`), agent-round scoring (`answer(player, cardId, choice)`, validated against the deck server-side, one answer per card per player).
- Routes: `POST /api/guard/propose`, `GET /api/guard/proposals` (admin), `POST /api/admin/guard-push` `{ id }`, `GET /api/agent/deck` (cards without answers), `POST /api/agent/answer`.
- UI: role switcher and the Agent round in `play.html`; the Guard panel in `play.html`; the proposal list in `control.html`.

---

## Split between Claude and Codex

Ownership is by file. Nobody edits a file the other owns. Shared files are edited only by Claude, in small marked blocks.

| Owner | Files | Work |
|---|---|---|
| **Codex** | `data/missions.json`, `src/missions.ts`, `public/missions.js`, `test/missions.test.ts` | All of Missions, including the incident research and sources |
| **Claude** | `src/heat.ts`, `src/roles.ts`, `data/agent-deck.json`, `test/heat.test.ts`, `test/roles.test.ts` | Heat and Roles |
| **Claude (shared)** | `src/server.ts`, `src/gate.ts`, `src/queue.ts`, `src/scoring.ts`, `public/play.html`, `public/control.html`, `public/board.js` | Wiring for all three, including Codex's routes and the `#missions` slot |

Codex exports exactly what the Missions contract lists; Claude wires it in. If the contract has to change, Codex says so first.

## Order

1. Heat (smallest, most feel per hour).
2. Missions and Roles in parallel (Codex on Missions, Claude on Roles).
3. Wire, then test the full loop on a phone-size screen in mock mode.

## Done means

- `npm run typecheck` and `npm test` pass, with new tests for heat, missions and roles.
- In mock mode on a 375 px screen: heat rises and decays; a cover-blown player is told how long to lie low; each mission shows briefing → lasers → debrief; Guard proposals reach the control page and a pushed rule credits its author; an Agent round runs 60 s and scores.
- Every mission has a working source link.

## Open questions for the pressure test

1. Is the heat curve fair for 3 tries per player, or does it punish beginners too early?
2. Guard proposals need the presenter to pick one. Is that a bottleneck at a busy booth? Alternative: auto-push the most-upvoted proposal every 2 minutes.
3. Does the Agent role's static deck feel stale on a second play? Alternative: draw cards from the attack packs and missions.
4. Any incident in the mission list that is mis-described or too obscure for beginners?
5. Any race or state bug in lazy heat decay, or in mission judging when the same player has two attacks in flight?

---

## Revisions after the Codex pressure test

Review: `docs/REVIEW-plan-codex.md`. Verdict: change, then go.

**Done (Claude):**
- Heat: at most +2 stars per attack in total; each laser counts once per attack; caught is weighed first; the repeat penalty is per player; 5 stars means a 15 s cooldown (was 60 s); replays add no heat.
- Queue: one attack in flight per player (closes the heat bypass); every admission check runs before a try is spent (no lost tries when the queue is full).

**Changed in the plan:**
- Missions: new objective kinds `failLaser` and `predictOutcome`, so missions whose payload always fails a laser can still be won; judged once per attack on `attack-end`; bonus claimed atomically; xz-utils labeled as an analogy; slopsquatting taught through the age laser.
- Build order: Heat and Missions in parallel, then Roles.
- Roles, when built: guard credit only for outcomes the new rule newly blocks (re-judge the same facts under the old and new policy); Agent rounds get a server-issued round id, a shuffled deck of 30, enforced deadlines and one answer per issued card, on a separate leaderboard; audience voting builds a ranked shortlist for the presenter, never an automatic policy push.

**Booth settings (no code change):** run with `HOLD_TIMEOUT_MS=10000` so an unanswered human check holds the queue for 10 s, not 45 s.

**Known, not in this change:** a reset does not cancel an attack already running, and phones keep their used-tries count after a reset (fix: a round id). A runtime-CAUGHT item can still get the APPROVED bonus in `score()`. Both are noted for a follow-up.
