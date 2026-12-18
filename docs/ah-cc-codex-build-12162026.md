# Build log: ah-cc-codex-build-12162026

**Build:** Voice customs officer (Agent Heist voice track), built by Claude Code (CC) and Codex in parallel
**Window:** Tue Dec 16, 2026 21:38 PT to Wed Dec 17, 2026 12:14 PT (about 14.5 hours, both tracks overlapping)
**Repos:** `~/dev/voice-customs` (main build) and `~/dev/agent-heist-2` (Oz narrator voice prototype, Dec 17)
**Demo target:** Yoav Landman, Tue Dec 22, 8 AM PT, 150 seconds
**Compiled:** Dec 17, 2026 by Claude Code, from git history, commit trailers, branch names, CONTRACTS.md, docs/plan.md, cc-prompts.md and codex-prompts.md

How authorship was decided: CC commits carry a `Co-Authored-By: Claude …` trailer and live on `main` or `cc/*`. Codex commits have no trailer and live on `codex/*`. Codex session logs for these repos were not on this Mac, so the Codex column is inferred from branch and trailer, not from a transcript.

---

## 1. High-level summary

| | Claude Code | Codex |
|---|---|---|
| Role | Phase 0 owner, server side (intake, decisions, DB), integrator, reviewer of Codex dirs | Client side (GPT-Live voice, operator UI), reviewer of CC dirs, Oz voice prototype |
| Models | Sonnet 5.5 (Phase 0, 4a), Opus 5.5 (A1, A2, S1, R, fixes) | Codex default model, reasoning high (B1, B2, R) and medium (4b) |
| Branches | `main`, `cc/intake`, `cc/snapshot-audit`, `cc/voice-proto-ready` | `codex/voice`, `codex/voice-design`, `codex/voice-prototype` |
| voice-customs commits | 21 (16 authored + 5 merges of `codex/voice`) | 12 (plus 5 `backup/codex-voice-*` refs) |
| agent-heist-2 commits | 3 (WIP snapshot, secret audit, voice-proto-ready) | 8 (design doc + A1 to B3) |
| Result | voice-customs: 241 / 241 tests pass, `tsc --noEmit` clean (re-run Dec 17 13:19 PT). Tags `s0`, `s0-verified`, `s1`, `s2`. Live Artifactory receipt saved and read back. | |

**Outcome in one line:** a signed JFrog Curation block reaches a localhost operator app, a GPT-Live voice explains it and proposes a decision, the server alone authorizes it, and one decision per block is saved to Artifactory `voice-decisions` and verified by readback. Approve on a security-policy block is refused and stays pending.

---

## 2. Timeline (PT)

| Time | Who | Step | Commit / tag |
|---|---|---|---|
| Dec 16 ~20:46 | CC + Codex | Pre-build pressure test of plan v1, rewritten as plan v2 (`docs/plan.md`, `cc-prompts.md`, `codex-prompts.md`) | docs only |
| 21:38 | CC (Sonnet) | **Phase 0:** scaffold, `src/contracts/*`, fakes, CONTRACTS.md. npm was blocked at first, so marked unverified | `17ac699`, tag `s0` |
| 21:54 | CC (Sonnet) | Phase 0 verified: toolchain, vitest root pinned, lockfile written through JFrog | `324b480`, tag `s0-verified` |
| 21:59 | Codex | **B1:** GPT-Live WebRTC session, sideband, proposal tools (`get_block`, `propose_decision`) against fake DecisionPort | `340ff36` / `8f11d96` |
| 22:05 | Codex | **B2:** local operator UI, confirmation card, recorded-intake controls, SSE | `6b5a3d7` / `c95020f` |
| 22:42 | CC (Opus) | **A1:** signed Curation webhook intake on synthetic fixtures (HMAC verify before parse, dedupe, quarantine) | `c9a771b` |
| 22:54 | Codex | B2 follow-up: separate synthetic events, match A1 signed intake | `7852e9b` / `598418e` |
| 22:58 | CC | Contract change: `PolicyInfo.condition` (JFrog `condition_name`) | `d28340f` |
| 23:06 | CC (Opus) | **A2:** DecisionService, durable SQLite claim, Artifactory upload + readback | `8a6b977`, `3c2fabf` |
| 23:06 | Codex | **4b:** voice and operator failure-path tests, policy conditions shown | `683c5a8` |
| 23:13 | Codex | Align operator confirm, retry and CSRF with A2 | `c8c1af4` |
| 23:18 | CC | Fix findings from Codex's review of intake and decisions | `9a4f385` |
| 23:19 | CC (Opus) | **S1:** merge `codex/voice` (B1, B2, 4b) into main; wire `src/main.ts` (webhook :8788, TEST-key replay :8789, operator :8787); smoke results to CONTRACTS.md | `b0dbffd`, `01ca844`, `3a310dc`, tag `s1` |
| 23:24 | Codex | Fix S1 items handed over in CONTRACTS.md "For Codex" (replay URL, startup failure, refusal notices) | `b8efcfd` |
| 23:28 | CC (Sonnet) | **4a:** replay/reset scripts, demo runbook, intake + persistence failure tests | `e9c42c5` |
| 23:43 | CC | Merge S1 fixes from Codex | `e8b2dac` |
| Dec 17 00:04 | Codex | **R (cross-review) fixes, Codex side:** operator credential isolation, voice limits, startup handling | `38318ea` |
| 00:05 | CC | **R fixes, CC side:** lease fencing, create-only upload, no session secrets at rest; notes for Codex; merge | `dd5977b`, `ef43c2f`, `b93eeaf`, `cd3bbfc` |
| 00:06 | Codex | Session correlation assertion aligned with DecisionService | `2e00805`, merged `d1b84d8`, tag `s2` |
| 07:06 (approx.) | CC | Live smoke: receipt `voice-decisions/2026-12-17/smoke-20261217070653.json` saved; content and properties read back | recorded in CONTRACTS.md |
| 10:16 | CC | Intake signature switched to hex HMAC in `X-JFrog-Event-Auth`, **verified against a live JFrog delivery** | `ef5306d` |
| 10:23 | Codex | Replay uses the verified signing header; synthetic fixtures wrapped in the real webhook envelope | `199a78d` |
| 10:41 | CC | Intake accepts the `curation_package` envelope domain; named tunnel config and runbook; merge | `7d04965`, `e786bea`, `0021086` |
| 10:57 | Codex | agent-heist-2: design stage-safe **Oz narrator** + synthetic voice heist rehearsal | `fa8a88e` / `0c638bd` |
| 11:17 | CC | agent-heist-2: WIP snapshot of 61 stage files as the prototype base (scratch patch scripts left out, secrets stay gitignored) | `f6880c3` (`wip/stage-20261217`) |
| 11:20 to 11:33 | Codex | agent-heist-2: A1 fixed narration, speech off disk; A2 no ambient voice control; A3 preloaded audio only; B1 immutable synthetic leader; B2 local 8-second synthetic heist; B3 muted-cut rehearsal, stage cues | `7dc39be` to `8b309df` (`codex/voice-prototype`) |
| 12:07 | CC | Secret audit of the WIP snapshot: no real secrets found | `776aae7` (`cc/snapshot-audit`) |
| 12:14 | CC | On top of Codex's prototype: /control shows Oz audio status, removed unauthenticated `GET /api/voice/:id`, speech-sink tests | `afa2dc5` (`cc/voice-proto-ready`) |

---

## 3. What Claude Code did

1. **Contracts first (Phase 0, Sonnet 5.5, medium).** Wrote `BlockEvent`, `DecisionPort`, `VoicePort`, SSE event names and fakes so Codex could build B1 and B2 without waiting. Ran an access inventory (jf configured, Curation, `voice-decisions` repo, OpenAI model access, Node 24, cloudflared) without printing secrets.
2. **Signed intake (A1, Opus 5.5, high).** Webhook listener on its own port. HMAC-SHA256 on bounded raw bytes before parsing, constant-time compare, durable dedupe on source + event_id + digest, same id with a different body goes to quarantine, dry-run and unknown policies ignored or quarantined, username/email/URLs dropped.
3. **Decisions and Artifactory (A2, Opus 5.5, high).** Risk from trusted config of reviewed policy IDs, fail closed. Proposals bound to operator, session and block, single use, expiring. Atomic SQLite claim per block, frozen bytes, PUT to a fixed UTC path, then GET content and `?properties`; "saved" only when both match. Unknown outcome becomes `pending_upload` and is reconciled by readback, never blind retry.
4. **Integration (S1).** Merged `codex/voice`, wrote `src/main.ts`, ran the review gates, fixed CC-owned failures and wrote the rest to CONTRACTS.md "For Codex".
5. **Rehearsal tooling (4a, Sonnet 5.5).** `scripts/replay.ts`, `scripts/reset.ts`, `scripts/demo.md`, more failure tests.
6. **Cross-review (R).** Reviewed `src/voice` and `src/operator`; applied CC-side fixes (lease fencing, create-only upload, no session secrets at rest).
7. **Live verification (Dec 17).** Confirmed the real JFrog signing header from a live delivery and changed intake to match; live Artifactory receipt with readback.
8. **agent-heist-2.** Snapshotted the uncommitted stage work to `wip/stage-20261217`, audited it for secrets, then hardened Codex's Oz prototype (removed a public synthesis route that called the voice provider with no admin check).

## 4. What Codex did

1. **GPT-Live voice adapter (B1, high).** WebRTC session creation, sideband that alone executes tool calls, dedupe of call ids, tool arguments trusted only for the block bound to the session, no transcript or audio logged.
2. **Operator app (B2, high).** Localhost operator login, session cookie, origin check, CSRF token, rate limit, pending list, Talk button, proposal card with Confirm, refusal display, `live | recorded` label always visible, synthetic fixtures signed with a TEST key.
3. **Failure tests (4b, medium).** Voice and operator failure paths, both readiness orders, longer outage; recording checklist.
4. **Cross-review (R).** Reviewed `src/intake` and `src/decisions`; CC fixed those findings in `9a4f385`. Applied its own R fixes (credential isolation, voice limits, startup handling).
5. **Follow-through after live data.** Switched replay to the verified `X-JFrog-Event-Auth` header and wrapped fixtures in the real envelope.
6. **agent-heist-2 Oz narrator.** Wrote the voice design and prototype plan, then built A1 to B3: fixed narration only, no ambient voice control, preloaded audio only, display-only synthetic quotes, local 8-second synthetic heist with real-event priority, muted-cut rehearsal.

## 5. How they coordinated

- **File ownership** split by directory (CC: `src/intake`, `src/decisions`, `src/db`, `src/main.ts`, scripts; Codex: `src/voice`, `src/operator`, `public`, synthetic fixtures). Neither edited the other's dirs.
- **CONTRACTS.md** was the shared channel: contract changes, "As built" notes and "For Codex" handoffs. One contract change (`PolicyInfo.condition`) went through it.
- **Sync points** as git tags: `s0` (contracts), `s1` (integration), `s2` (after cross-review).
- **Backups:** each time CC merged, the Codex branch tip was kept as `backup/codex-voice-<sha>`.

---

## 6. Supply chain and CI detail

### voice-customs

| Item | Detail |
|---|---|
| Runtime | Node >= 24, TypeScript, `type: module`, run with `tsx` (no build step) |
| Direct deps | `express ^5`, `zod ^4` |
| Dev deps | `typescript ^5`, `vitest ^3`, `tsx ^4`, `@types/node ^24`, `@types/express ^5` |
| Lockfile | `package-lock.json`, 178 packages, **every `resolved` URL is `https://sblai.jfrog.io`** (none from registry.npmjs.org) |
| Package routing | `.jfrog/local/package-resolution.json` binds npm to Artifactory repo `sample-npm` (created Dec 16 21:53 PT). Phase 0's first commit was "unverified: npm blocked" until this binding existed |
| Storage | Artifactory generic repo `voice-decisions`, scoped token (deploy + read, no delete/overwrite), path `voice-decisions/{UTC yyyy-mm-dd}/{blockId}.json` with fixed property keys, create-only upload |
| Inbound trust | JFrog Curation webhook, hex HMAC in `X-JFrog-Event-Auth`, verified against a live delivery Dec 17 |
| Secrets | `.env` present locally and gitignored; not read for this log |
| CI | **None yet.** No `.github/workflows` or `.circleci` in the repo. Verification is local: `npm test` (vitest), `npm run typecheck` |
| Last local run | Dec 17 13:19 PT: 16 test files, 241 tests passed; `tsc --noEmit` clean |
| Open items | `pin_previous` version lookup (`GET /artifactory/api/npm/{repo}/{pkg}`) untested live; the decisions token got 404 and needs a read token on the curated npm remote |

### agent-heist / agent-heist-2 (for reference, CI already in place)

| Item | Detail |
|---|---|
| CircleCI (`.circleci/config.yml`) | `vault-gate` runs the same tripwires on every direct dep in `package-lock.json` **before** `npm ci`; `test` job: typecheck, unit tests via CircleCI Test Analytics (`agent-heist-unit` suite, added by Codex in `f812f0f`), integration tests (mock server, SSE, plugin hook), pickle-opcode model scan, rule evals (gated), Haiku evals (report only) |
| CircleCI `jfrog` job (main, `jfrog` context) | JFrog CLI from npm (no `curl | sh`), OIDC token exchange or access token, `jf npm ci` through the Artifactory npm remote, `jf audit` (Xray), live JFrog integration tests, vault audit + evals + model scan uploaded under `circleci/$CIRCLE_BUILD_NUM/`, `jf rt build-publish`, optional `jf build-scan`, signed evidence via `jf evd create` |
| GitHub Actions (`ci.yml`) | `vault-ci` on push to main and PRs: `npm ci`, typecheck, unit, integration, model fixtures, evals, Haiku evals if the key exists, eval report to job summary |
| Remote branches | `main`, `stage/agent-dep-165820` (adds Anthropic SDK), `codex/circleci-test-analytics`. None of the Dec 16 to 17 voice work is pushed |

---

## 7. Background: earlier CC and Codex work on Agent Heist (Dec 4 to 10)

| Date | Who | What |
|---|---|---|
| Dec 4 to 5 | Robert + CC | "Break My Agent v0", then "Break My Swarm" (`4128bbb`, `7d20b22`) |
| Dec 5 | Codex | Deploy review (`docs/CODEX-DEPLOY-REVIEW.md`), Fly.io build (`CODEX-BUILD.md`: Dockerfile, fly.toml, offline facts, chain reload, smoke script), JFrog Advanced Security features (`CODEX-ASEC.md`), troubleshooting (`CODEX-TROUBLESHOOT.md`) |
| Dec 5 to 7 | CC | Sandbox attack runs (typosquat `lodahs`, `event-stream@3.3.6`, poisoned MCP tools) against the vault; Xray wired in; plan to fall back to OSV when Xray misses `event-stream` |
| Dec 6 | Codex | CircleCI Test Analytics (`f812f0f`) |
| Dec 7 to 8 | CC + Codex | Independent rollout reviews and second passes (`REVIEW-claude-code-opus.md`, `REVIEW-codex-astra.md`, `SECOND-PASS-*`); both cleaned files and built the first v2 UI separately in `agent-heist-2` to compare |
| Dec 9 to 10 | CC | M0 swarm pipeline (`npm run swarm`): scripted agents, planted fault, promotion gate, deterministic evidence ledger, 14 new tests |

---

## 8. Not pushed / next steps

- Nothing from Dec 16 to 17 is pushed. voice-customs has no git remote configured; agent-heist-2 voice branches are local.
- Add CI to voice-customs (mirror the agent-heist pattern: lockfile gate before `npm ci`, `jf npm ci` via `sample-npm`, vitest + typecheck, build info and evidence).
- Get a read token on the curated npm remote and test `pin_previous` live.
- Merge order in agent-heist-2 if kept: `wip/stage-20261217` → `codex/voice-prototype` → `cc/voice-proto-ready`.
