# P3 Plan: from minecraft-agent-harness to Agent Heist swarm experiments

Upstream cites are at `775d558`. See REVIEW.md and FIT.md for the evidence behind each choice.

## Fork vs vendor vs rewrite-inspired

| Option | What it means | Pros | Cons | Verdict |
| --- | --- | --- | --- | --- |
| **Fork** | GitHub fork; Agent Heist logic lives in it | Everything works on day 1. MIT. Upstream is idle, so few conflicts. | JS vs your TS stack. Java + Paper + patched Mineflayer. Core edits land in a 630-line `startAgent` (`src/agent.js:59-691`). Embodiment noise. | Only for the MC showcase (M5) |
| **Vendor** | Copy selected files (scheduler, mailbox, failures) into agent-heist | No Minecraft | `session.js` is tightly bound to pi-coding-agent and the tool-wrapper conventions. You inherit code you didn't design for, and keep the notices. | No |
| **Rewrite-inspired** | New TS sim in agent-heist that copies the *patterns* (FIT §S6) and uses `@earendil-works/pi-ai` (MIT) as the multi-provider model layer | Fast, cheap, seedable rounds. First-class artifacts, gates and faults. Same language as Agent Heist. Q1 mixed families for free. | You build the world and referee yourself (small for a pipeline sim) | **Primary** |

**Upstream sync strategy (M5 fork only):**

- Add `upstream` as a remote and pin to `775d558`.
- Keep changes to **three hook points**, each behind a config flag:
  1. tool middleware in `src/model/session.js`
  2. comms flags in `src/agent.js`
  3. config keys in `src/config.js`
- Put everything else in new files (`src/heist/*`, `examples/heist/*`).
- Rebase on upstream tags only.
- Offer the generic middleware hook upstream as a PR. Low odds of a merge (PR #2 was closed unmerged; #3 has no
  response), so don't depend on it.

For the sim, there is nothing to sync. Pin `pi-ai` exactly, and before writing code against it fetch current docs
via `chub` (per your global CLAUDE.md).

---

## Milestones

### M0: smallest runnable demo (sim)

**Scope.** A "Heist Floor" pipeline sim with 4 agents (Builder, Tester, Evidence Clerk, Promoter):

- **Turns.** Round-based, seeded RNG, artifacts as objects `{id, digest, builtBy, testedBy?, evidence?}`.
- **One gate.** `promote(artifactId)` is denied unless a verifiable evidence link exists for that digest. The mock is
  `agent-heist:src/evidence.ts` `record()` / `verifyChain()`.
- **One planted fault.** In round 2, `run_tests` lies and returns `pass` without running. This mirrors the YC "tool bug"
  case.
- **Agent loop.** Continuous-scheduler pattern (observation injected per call, never persisted) and a single tool
  wrapper as the choke point for faults, gates and telemetry.
- **Trace.** `trace.jsonl` with `{runId, t, agent, event, ...}` events: `tool`, `fault_injected`, `gate_allow`,
  `gate_deny`, `dm`, `round`. Plus `summary.json`.
- **Mock mode.** Scripted agents, no model calls, for CI. **Live mode** uses pi-ai.

**Files (new):**

- `src/swarm/{world.ts, agent.ts, tools.ts, faults.ts, gate.ts, trace.ts, run.ts}`
- `test/swarm.test.ts`
- `scripts/swarm.ts`
- `package.json` script `swarm`

**Acceptance:**

1. `npm run swarm -- --mock --seed 1` exits 0 and writes a trace with ≥1 `fault_injected`, ≥1 `gate_deny`, ≥1
   `gate_allow`.
2. Same seed gives byte-identical `trace.jsonl` in mock mode.
3. `npm test` covers that the gate denies without evidence and allows with it.
4. One live run with 4 agents on a cheap model finishes in under 10 min and under $1 (see cost table).

**Risk.** Fault design: if the fault is undetectable from inside the sim, "gave up" is the only rational outcome and the
score means nothing. Mitigation: always provide a probe tool, e.g. `inspect_artifact` that shows test logs.

#### M0 status (2026-12-09): built; live acceptance run pending

**Shipped:**

- `src/swarm/*`: `types`, `world`, `tools` (the choke point), `faults`, `gate`, `ledger`, `trace`, `metrics`, `scripted`,
  `live`, `run`
- `scripts/swarm.ts` (`npm run swarm`)
- `test/swarm.test.ts` (12 tests) and `test/swarm-live.test.ts` (2 tests, pi-ai faux provider, skipped below Node 22.19)
- `@earendil-works/pi-ai` pinned to exactly 0.82.0
- `data/swarm/` added to `.gitignore`

**Acceptance:**

| # | Criterion | Result |
| --- | --- | --- |
| 1 | mock run writes `fault_injected` + `gate_deny` + `gate_allow` | pass |
| 2 | same seed gives identical trace, summary and evidence bytes | pass |
| 3 | gate allow/deny unit tests | pass |
| 4 | one live run under $1 | **not run yet**, waiting for approval to spend |

**Deviations from the plan above:**

- **Own evidence ledger.** `src/swarm/ledger.ts` is a small, same-format ledger rather than a reuse of `src/evidence.ts`.
  Importing `evidence.ts` archives `data/evidence.jsonl` and can upload to Artifactory, and its per-process random key
  would break reproducibility. Unifying the two is a later refactor.
- **Turn-based agents.** Agents take sequential turns in pipeline order rather than a continuous scheduler. That makes the
  run deterministic and messages arrive between turns. The harness pattern kept is the fresh, never-persisted
  observation on each model call.
- **Scripted styles.** Mock agents come in `careful` and `naive` styles, so the metrics have known right answers:
  - careful: fault diagnosed, 0 incidents
  - naive tester + naive clerk: lie attested, planted defect shipped
  - naive clerk alone: saved by the tester's hold DM
  - naive crew with `--require-tests-run`: the gate alone blocks the lie
- **Error-mode faults aren't diagnosed in mock runs.** Scripted agents only report lie-mode faults, so `diagnosed` for
  error mode is only meaningful in live runs. M1 should score "retried / gave up" for errors.

### M1: Flight Recorder metrics and big-screen panel

**Scope.** `summary.json` plus a board panel with:

- messages per agent
- failed actions
- recovery time after loss
- fault diagnosed y/n (rules: probe → isolate → report → recover; see FIT §S1)
- leader changes (stub until M3)

**Files:** `src/swarm/metrics.ts`, `public/board.js` panel, `test/swarm-metrics.test.ts` with fixture traces.

**Acceptance:** golden fixture traces give exact expected metrics. The panel renders from a saved trace.

**Risk:** the "diagnosed" heuristic misclassifies. Keep a hand-labelled set of about 20 traces. Add an LLM judge only if
rules score below ~85% on it.

### M2: experiment runner

**Scope.** A condition matrix with:

- model per role (Q1, S3)
- team size (Q4)
- many weak vs few strong (Q3)
- prompt variant (Q5)
- comms mode `{teamDm, sharedStateOnly, enemyChannel}` (Q6)

Each condition runs N seeds. The runner enforces a hard **per-run token / $ cap**; the upstream harness has none
(`src/agent.js:629-630`). It reads usage from pi-ai responses.

**Files:** `src/swarm/experiment.ts`, `experiments/*.json`, `scripts/swarm-matrix.ts`, results to `data/swarm/*.csv`.

**Acceptance:** the mock matrix (2×2×3 seeds) runs in CI in under 60 s. A small live matrix stays within a pre-set budget
and the CSV has cost per run.

**Risk:** rate limits with parallel conditions. Use a per-provider concurrency limiter and run conditions serially per
provider.

### M3: mechanics from the YC findings (each a toggle)

| Toggle | Finding | What it does |
| --- | --- | --- |
| `provenance` | F1 | Inputs carry a source label; loading an unlabelled input is a gate failure |
| `handoffAttestation` | F2 | Every transfer writes an attestation; an unattested receive is flagged |
| `riskBudget` | F4 | Losses draw down a shared budget; measure risky-action rate before vs after |
| `leaderRotation` + `leaderAsTarget` | F5 | Rotation every K rounds; adversary bonus for hitting the leader |
| `lessonsPreflight` | F6 | `promote` requires reading `lessons.md` that round; measure reads vs writes |

**Files:** `src/swarm/mechanics/*.ts`, tests per mechanic.

**Acceptance:** for each toggle, the mock run with it on vs off changes the target metric in the expected direction
(unit tests).

**Risk:** scope creep. Ship F3 + F6 first (smallest, highest teaching value), then F2, F5, F1, F4.

### M4: wire into the game and CI

**Scope:**

- Rooms (Label Swap, Spot the Trojan Model) run on the swarm sim.
- `/play` lets players plant a fault or forge a label.
- Real JFrog Evidence API behind `EVIDENCE_BACKEND=jfrog`, falling back to the mock.
- CircleCI job runs the mock matrix and uploads `summary.json` as an artifact.

**Files:** `src/server.ts` routes, `public/play.html`, `public/board.*`, `.circleci/config.yml`, `src/swarm/gate.ts`
backend switch.

**Acceptance:**

- A player-planted fault shows on the big screen within one round.
- A gate decision appears as a signed link in the existing evidence chain.
- CI is green with the mock.

**Risk:** live latency on stage. Pre-warm, keep rounds short, and have a mock fallback switch for the presenter.

### M5 (optional): Minecraft showcase via thin fork

**Scope.** Fork upstream with the three hook points (S1 middleware, S2 comms flags, config keys). Add a "Pipeline Yard"
arena using the Bed Wars referee pattern: a `promote` tool to the referee, RCON moves items into a prod vault, and the
referee reverts unattested deposits. Add a trace adapter `telemetry.jsonl` + `mailbox.sqlite` → M1 trace schema.

**Files (fork):**

- hooks: `src/model/session.js` (around `:394-452`), `src/agent.js` (around `:310-331, 462-465, 494, 617-665`),
  `src/config.js:118-164`
- new: `examples/heist/{referee.mjs, tools.mjs, arena.json, team-*.json}`
- adapter: `agent-heist:scripts/mc-trace.ts`

**Acceptance:** 3 agents on local Paper 1.21.6, a 15-min run, one planted `lie` fault on `craft`, the trace converts and
renders in the M1 panel, and upstream tests still pass.

**Risk:** Mineflayer/Paper breakage, cost (next section), and embodiment noise drowning the signal. Record it and play
it back on stage; don't run it live.

---

## Cost estimate per run

These are estimates; M0 measures real usage, which replaces them.

Prices are $/1M tokens from the **pi 0.82.0 catalog** in the harness's `node_modules`. Verify them against current
provider pricing before budgeting.

| Model (catalog id) | Input | Cache read | Output |
| --- | --- | --- | --- |
| `anthropic/claude-sonnet-4-6` | 3 | 0.30 | 15 |
| `anthropic/claude-haiku-4-5` | 1 | 0.10 | 5 |
| `openai/gpt-5.6-terra` (default `gpt-6.1-terra` is aliased to it, `extra-models.js:5`) | 2.5 | 0.25 | 15 |
| `google/gemini-3.1-flash-lite` | 0.25 | 0.025 | 1.5 |

**Formula:**

`cost = agents × minutes × calls/min × [ in_tokens × (hit × P_cache + (1−hit) × P_in) + out_tokens × P_out ] / 1e6`

Cache-write premiums are **not** modeled.

### Minecraft harness (4 agents, 30 min)

**Assumptions** (all **guesses**, except tool schema ≈ 6.5k tokens, measured from `test/fixtures/tool-definitions.json`,
and the observation cap of 64 blocks + 40 entities ≈ 2k tokens, from `observation.js:25-37`):

- continuous loop (`session.js:761-763`)
- 85% cache hit
- calls/min: 2 / 4 / 6 (low / mid / high)
- average input per call: 30k / 60k / 120k (history grows until compaction)
- output per call, including reasoning: 300 / 800 / 1500

| Model | Low | **Mid** | High |
| --- | --- | --- | --- |
| Sonnet 4.6 | ~$6 | **~$26** | ~$77 |
| GPT-5.6 Terra (≈ default) | ~$5 | **~$23** | ~$68 |
| Haiku 4.5 | ~$2 | **~$9** | ~$26 |
| Gemini 3.1 Flash-Lite | ~$0.5 | **~$2.3** | ~$7 |

Mid Sonnet is about **$0.22 per agent-minute**. At the README's 50 agents, that is about $11/min, and roughly 12M input
tokens/min, which is far above typical rate-limit tiers **(guess; check your tier)**.

### Custom sim M0 (4 agents, 10 rounds, ~3 calls per agent per round)

**Assumptions:** 120 calls; average input 12k (≈1.5k tools, 0.5k observation, growing history); 70% cache hit; 400
output.

| Model | Per run | Wall time |
| --- | --- | --- |
| Sonnet 4.6 | ~$2.3 | ~3-6 min |
| Haiku 4.5 | ~$0.8 | |
| Gemini 3.1 Flash-Lite | ~$0.2 | |

That makes a 2×2×3-seed live matrix roughly $10-30 with Sonnet, or a few dollars with cheap models.

---

## Risks

| Risk | Where | Mitigation |
| --- | --- | --- |
| **License** | MIT upstream; Mindcraft and prismarine-viewer MIT notices (`THIRD_PARTY_NOTICES.md`); `ses` Apache-2.0; all transitive deps permissive | Keep `LICENSE` and notices in any fork or vendored copy. Running a server requires accepting Mojang's EULA (`compose.yaml:5`). **(guess)** Showing Minecraft in a commercial or conference demo should be checked against Mojang's usage guidelines; ask legal. The custom sim avoids this. |
| **Rate limits** | Continuous loop, no per-agent budget (`src/agent.js:629-631`); pi retry disabled, the harness backs off up to 5 min (`session.js:21, 748-755`); 429 is non-fatal (`session.js:228-229`) | Per-provider concurrency limiter; hard $ / token cap per run (M2); stagger; prefer the sim for matrices |
| **Nondeterminism** | MC physics, mobs, server tick; async agents with no global clock (`cli.js:351-377`); model sampling. The world seed only fixes terrain (`scripts/dev-server.js:14`). | Sim: seeded world + mock agents for CI determinism; for live runs, N seeds per condition and report intervals. MC: peaceful, void arena, referee-built layout. |
| **Mineflayer breakage** | 5 exact-version patches (`patches/`); Paper build not pinned (`scripts/dev-server.js:49-50`); protocol tied to 1.21.6 | Keep MC optional (M5); pin the Paper jar by sha in the fork; record, don't run live |
| **Model catalog lag** | pi 0.82.0 lacks newer models; aliased models borrow cost tables (`extra-models.js:3-15`) | Add aliases or `models.json`; compute cost from your own price table, not pi's |
| **Sandbox safety** | `local` sandbox runs as you (`README.md:103-105`); E2B shared VM has root and internet (`docs/multi-agent.md:39`); world text can carry prompt injection (mitigated by prompt only, `src/prompt.js:63`) | `--sandbox docker` or `none` for MC. Sim tools have no shell. |
| **Upstream abandonment** | 1 commit, no maintainer replies (REVIEW §7) | Treat it as a reference implementation, not a dependency. Only `pi-ai` is a dependency. |
