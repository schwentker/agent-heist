# Missions handoff

Built six sourced missions, including the XZ analogy, and the phone flow from briefing through live checks to debrief. The server judges registered attacks on `attack-end`, awards 50 points once per player per mission via `award()`, and emits `mission` even on a loss or repeat win.

The Handover uses `passCount: 5` for the pinned request. The offline malware check still blocks installation. The Pickled Weights takes `ALARM`, `CLEARED` or `CRACKED` through the existing `predict` argument. The judge reads that saved choice as optional `outcome.predict`.

## Wiring

No changes to the public contract or additional wiring needed in the shared files I inspected.

- `server.ts` already serves `{ missions: publicMissions() }`, submits the body from `missionAttack(id)` before the freeform restriction, calls `startMission(id, missionId, cleanedPlayer, predict)` on success and calls `resetMissions()` on reset.
- `play.html` already supplies `#missions`, loads `/static/missions.js` and exposes `heist.fire` and `heist.on`. The existing bus supplies checks, stamps and attack completion. No second scoring hook is needed.

## Verification

- `node --import tsx --test test/missions.test.ts` passed 11/11, including wins and losses for every mission.
- `npx tsc --noEmit -p .` and `node --check public/missions.js` passed.
- Separate in-memory checks passed for all six UI flows and the mock parser with offline inspection. Configuration and human approval were simulated. A live 375 px browser rehearsal remains unverified.
