# Frontiers review

**Change before building.** Settle score ownership, round boundaries and test ownership first.

## 1. Floor 5 trust boundary

- Reject the proposed public `{player, floor, score, max}`. Anyone can claim 1/1 for any alias. Range checks and the shared crew cookie cannot prove play.
- Prefer no public clear route. On completion, the queue server calls the ladder directly with its immutable result. The phone only reads progress.
- If `POST /api/ladder/clear` stays, accept only `{roundId}` plus a private session credential. Resolve owner, floor, score and max from the stored finished round. Reject unknown, foreign, unfinished or stale rounds.
- Check floor access at start. Bind the round to a server-issued player session, floor, deal, scoring version, reset generation and deadline. A cleaned name is a display label anyone can reuse.
- Settle once on the last decision or expiry, including unanswered items. Record the round ID with progress. Retries return the same result without a second award or log entry.
- Apply `crewOk` to ladder and queue APIs. Enforce locks on Agent, Arena, pack and mission submissions too. Hiding buttons leaves direct requests open.
- Decide if progress survives restart. Arena logging is best effort. For durable clears, append before acknowledging, surface write failures and replay deduplicated records at startup. Keep active rounds on one process.

## 2. Define a clear for each floor

- Use `10 * score >= 7 * max` with a positive server-defined maximum. Track unlocked and cleared separately. Qualifying for 5 grants access through 5. Winning 5 earns completion.
- Floors 1–2. Agent rounds offer 80 points including partial credit, so 60 is the first passing score. Finalize on answer eight or expiry. Today `roles.ts` waits for another `nextCard` call.
- Arena has six turns, asymmetric scores and opponent-dependent opportunities. Keep it practice-only initially. Keep deck selection independent of Arena difficulty and filter both deck loaders before shuffling.
- Floors 3–4. Packs and missions share three tries on the phone and server. Neither defines a round. Three binary objectives at 70% require a perfect three.
- Give each floor its own three attempts. Each attempt earns one point for predicting the check, one for the objective and one for identifying the defense. Seven of nine clears. Keep variable vault points and one-time bonuses separate.
- Pin each attempt to one eligible live attack ID. Exclude presenter cards and replays. Decide what happens if the presenter closes the tier, disables alarms or resets mid-round.

## 3. Qualifier

- Use ten seconds per card, five distinct server-dealt cases, four exact answers, no partial credit. Include safe, risky and ambiguous cases so blanket refusal fails. Mix both frontier decks.
- Floors 3–5 lack qualifier banks. Map pack hints, mission scenarios and short review cases to private answer keys. Hide hints, tells, answers and debriefs until submission.
- Return the next case with each answer. Bind attempts to the session and target floor. Resume the same timed case on reload, count timeouts as misses and limit immediate redraws.

## 4. Review Queue

- Try 20 diffs over 90 seconds, two skipped reviews, ten inspections. Finish arrivals by 75 seconds. Keep the selected diff still while the backlog grows. Show time, backlog and tokens together.
- Deal equivalent mixes with benign lookalikes. Include a safe skipped file. Give every threat a visible clue. Retain prior decisions and a shared file or symbol so the pair is discoverable.
- Treat the pair as one threat. Allow a hold until both arrive. Only two approvals let it land. Score it once and explain the interaction in the debrief.
- Example with 14 safe diffs and five threats including the pair: +1 safe approval, −2 false block, +4 catch, −6 missed threat. Cap human referrals at three, worth +2 on threats and zero otherwise. Unresolved threats count as misses, safe timeouts earn zero. Maximum 34, clear at 24.
- Agree on `/api/queue/{start,state,inspect,decide}`. The server releases metadata on schedule, charges once per inspected diff and accepts one final decision per ID. Keep unrevealed content, pair IDs and answers off the wire.

## 5. Split and blockers

- Claude carries more integration risk. Keep one owner for `server.ts`, routes, access checks, reset and ladder persistence. Give Codex the mission and queue tests plus the scenario display changes. Expand the file list explicitly before implementation.
- `test/missions.test.ts` hardcodes six entries, HTTPS sources, per-ID loss fixtures and expected stamps. Four JSON additions alone cannot pass. `test/roles.test.ts` also hardcodes 30 cards.
- Add a typed scenario flag and a scenario heading in `public/missions.js`. Use a story reference for scenarios. Verify mock laser behavior and disclose analogies where the vault lacks native Rust support.
- Acceptance tests should cover a forged clear, another session’s round, duplicate requests, late answers, reset during play, both pair orders and a 375 px qualifier-to-queue run.
