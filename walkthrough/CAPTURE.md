# Walkthrough capture: what is real and what is mock

The capture was taken on 2026-12-18 (US time) against a local capture server with `MOCK=1 OFFLINE=1`, with JFrog switched off in the game. Three scripted phone players (Crew, Guard, Agent) and one 1920×1080 big screen took part.
- The tag for each beat is in `beats.json`.
- The stills and clips are in `raw/`, and the full recordings are in `raw/full/`.

| Beat | Tag | Why |
|---|---|---|
| 01 Lobby + QR | mock | The board is in rehearsal mode. The QR points at the public site, but the phone joined the capture server. |
| 02 Crew picks a mission | real | Roles, missions and packs come from the real API. |
| 03 Lookalike attack | mock | A rule-based agent stands in for Claude, and installs are rewritten to echo. |
| 04 Curation block | mock | The "Blocked by registry policy (curation)" result is the rehearsal stand-in, not JFrog. |
| 05 Signed webhook | gap | Agent Heist has no webhook receiver; CI polls. Nothing was faked. |
| 06 Lasers on the big screen | mock | The laser logic is real, but its inputs (agent, registry, advisories) are stand-ins. |
| 07 Guard rule + vote | real | Propose and vote are real. The rule was not pushed, because the push needs the presenter key. |
| 08 Agent card | real | The deck, clock and scoring are real. A scripted player answers, and only ask and refuse came up. |
| 09 Evidence chain | mock | The ed25519 signatures and hash chain are real, but the frames record rehearsal verdicts and nothing was uploaded to Artifactory. |
| 10 Review Queue floor | real | Diffs, inspect tokens and decisions are real server logic. The diffs are fictional. |
| 11 Arena | mock | The outside agent is a rule-based script, not an AI agent. |

## The JFrog trial, checked live
The JFrog trial was checked live the same night. The redacted responses are in `raw/jfrog/`, each one timestamped and tagged real.
- **Curation:** at capture time, 0 policies and 0 audit events in the last 7 days. Set up afterwards: both npm remotes `curated:true`, 3 block policies (malicious packages; `expresss`; `expresss` even while a scan is pending). `expresss` still resolves 200, even uncached, and the audit log stays empty. Curation is not evaluating downloads on this trial, likely not active or not licensed (not confirmed through the API). See `raw/jfrog/curation-*.json`.
- **npm repositories:** `npm-remote` and `sample-npm-remote` both report `"curated": false`. The `sample-npm` virtual aggregates them.
- **Lookalike lookup:** `GET /api/npm/sample-npm/expresss` returns **200**, exactly like `express`. With no Curation policy, the lookalike gets through.
- **Webhooks:** there is one signed subscription (`use_secret_for_signing: true`), for a different app (voice-customs). Delivery logs are off.
- **Game token:** the JFrog token in the game's local config returns 401, so the game could not reach the trial.

## What it would take to make beats 04 and 05 real
- **04 Curation block:** policies are in place; Curation itself must be active on the platform (check the Curation page in the JFrog UI). Then give the game a working JFrog token, and re-run with `OFFLINE` unset.
- **05 Signed webhook:** build a webhook receiver in Agent Heist that verifies the JFrog signature, and subscribe it to Curation or artifact events.

## Re-running the capture
```
CREW_CODE=<crew code> PLAYWRIGHT_PATH=<path to playwright> npx tsx scripts/capture-walkthrough.ts
```
