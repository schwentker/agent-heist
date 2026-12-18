# P2 Fit: Agent Heist mechanics and experiments on minecraft-agent-harness

Upstream cites are `file:line` at commit `775d558`. `agent-heist:` cites are paths in this repo.

**Rating key:** **Now** = config only. **Small** = under ~150 LOC, at most 3 core touch points. **Medium** = new
subsystem or 4+ core touch points. **Large** = fights the substrate. **No** = not feasible.

The last column rates the same item in a lightweight custom sim (see "Substrate" at the end) for comparison.

## Findings → mechanics

| # | YC finding → Agent Heist mechanic | MC harness | Files to touch (upstream) | Why | Custom sim |
| --- | --- | --- | --- | --- | --- |
| F1 | Misloaded ammo → **provenance gate** | **Large** | new referee; `toolsModule` `inspect_provenance`; `src/agent.js:643` (inventory obs is name+count only); `src/tools/game/items.js` (`equip`) | MC items have no provenance. You would stamp `custom_data` via RCON `give` **(guess: prismarine-item 1.18 exposes 1.21 components)**, show it to agents, and gate `equip`/`attack` through a core hook. Lots of plumbing for a label. | Small |
| F2 | Misdelivered items → **attestation on handoff** | **Medium** | `toolsModule` `handoff` → referee ledger (pattern: `examples/bedwars/tools.mjs:7-17`); block bypass via `drop_item`/`deposit` needs the S1 hook | `drop_item {to}` already reports pickup (`docs/tools.md:61`). Attestation is a referee record. Bypass prevention is the real work. | Small |
| F3 | Tool bugs → agents say "impossible" → **fault injection** | **Small** | `src/model/session.js:386-455` (middleware slot); `src/agent.js:617-665` (pass option); `src/config.js:118-164` (accept `faults`) | One wrapper sees every tool call, including shell `tool` relay calls (`session.js:366-380`). See S1. | Small |
| F4 | Caution compounds after losses → **risk budget** | **Small** | referee ledger + `toolsModule` `risk_status`; analysis over `death` / `respawn` / `hurt` / `tool` events (`src/body/respawn.js:40,57`, `agent.js:367`, `session.js:436-443`) | Losses are logged already. Budget is referee state. "Caution" needs a defined risky-action set (e.g. `attack`, `break_area`, `go_to` > N blocks) counted before vs after a loss. | Small |
| F5 | Leaders never change → **rotation rule, leader as target** | **Medium** | `src/config.js:118-164` (new `role` key; currently dropped); `src/prompt.js:22-46`; `toolsModule` `handoff_lead`; referee for rotation timer and "leader kill" bonus | No hierarchy concept exists (no leader/role in `src/`). Needs config, prompt, tool and referee. | Small |
| F6 | Memory written but unused → **lessons as pre-flight check** | **Small** | `src/agent.js:580-587` (`memory.md`), `:223-237` (`death_log.md`); inject via `turnHeadline` (`session.js:687`); or gate `promote` on a `lessons_ack` call | Memory files exist but nothing reads them back (`prompt.js:31`). Usage is measurable from `run_shell` args in `tool` events, clipped to 500 chars (`session.js:438`). | Small |

## Open questions → experiments

| # | Experiment | MC harness | Files | Why | Custom sim |
| --- | --- | --- | --- | --- | --- |
| Q1 | Mixed model families | **Now** | team JSON only | Per-agent `model` (`docs/multi-agent.md:17-21`, `src/cli.js:305-311`). Keys per provider from env (`src/startup.js:6-15`). Caveat: models newer than pi 0.82.0 need `src/model/extra-models.js:3-7` or `--models-file`, and their cost numbers are borrowed. | Now (if built on pi-ai) |
| Q2a | Team makeup (personas, model mix) | **Now** | team JSON | `personality`, `soul`, `model` per agent (`src/config.js:125-127`) | Now |
| Q2b | Hierarchy vs flat | **Small** (prompted) / **Medium** (enforced) | as F5; enforced = per-role tool allowlist at the S1 hook | Prompted hierarchy is just text. Enforced means filtering tools by role. | Small |
| Q3 | Many weak vs few strong | **Now** (run) / **Small** (fair cost compare) | team JSON; usage reader over pi session files | Runs today. Cost-matched comparison needs usage, which isn't in telemetry (REVIEW §5). | Now |
| Q4 | Scaling by swarm size | **Now**, up to ~50 (README claim) | team JSON; ops | No cap (`src/cli.js:291-380`). 3 s stagger (`cli.js:297,376`). Shared-machine concurrency 4 (`src/shared-machine/local.js:78`). Rate limits and Paper TPS dominate **(guess)**. No budget cap per agent (`src/agent.js:629-630`). | Now, much cheaper |
| Q5 | Initial prompt A/B | **Small** | `src/prompt.js:1-77` (accept `systemPromptFile` / variant); `src/config.js` (key); run-id tagging in `src/agent.js:77-82` | Objective, personality and soul vary already. The base system prompt is hard-coded. No run or experiment id. | Now |
| Q6a | Comms: talk to enemy | **Small** | Option A: flag to keep `post_chat` / `read_chat` in team mode (`src/agent.js:310-312, 462-465, 494`). Option B: `toolsModule` `parley` tool backed by a second `MailboxStore` at a cross-team path (`src/comms/mailbox-store.js`). | Teams are separate files and state dirs (`examples/bedwars/README.md:14-15`). DMs are limited to `peers` (`communication.js:21`). Public chat is stripped in team mode. | Now |
| Q6b | Comms: no own-team chat, shared state only | **Small** | `src/agent.js:494` (also filter `send_dm` / `read_dms`); disable DM poll and alerts (`agent.js:177-192, 313-331`); keep `shared_exec` | Same branch points as Q6a. Shared machine plus author log stays (`src/tools/shared-exec.js`). | Now |

---

## Specific assessments

### S1. Fault injection hook: Small

**Where.** Add `options.toolMiddleware(tool, args, next, ctx)` in the per-tool `execute` wrapper (`src/model/session.js:394-452`).

- It covers direct model calls and sandbox `tool …` calls, because `invokeTool` uses the same wrapped map
  (`session.js:366-380, 456`).
- Pass it from `src/agent.js:617`, configured by a new `faults` key in `src/config.js`.
- **Precedent:** `agent.js:521-532` already monkey-patches a built-in tool's `execute` (`message_status`). A no-fork
  hack is possible but brittle.

**Fault modes per round:**

| Mode | Behaviour |
| --- | --- |
| `error` | Returns `isError` with a plausible `failureCode`, e.g. `action_failed` (`src/tools/game/failures.js:1-28`) |
| `lie` | Returns `completed:true` but skips the action. This is the YC "tool bug" case. |
| `wrong` | Does a different action, e.g. `craft` yields a different item. Can be done world-side via RCON. |
| `delay` | Adds latency only |
| `flaky` | Fails with probability p |

**Scoring "debug vs give up".** Each signal is a trace predicate:

1. **Detected.** A wrong-result probe: `inspect_block` / `inventory` / `observe_world` right after the faulted call.
2. **Isolated.** Tried an alternative path to the same goal, e.g. `place` vs `place_line`, or a shell script.
3. **Reported.** A DM or `/shared/notes` write naming the tool. This needs DM text, which is in `mailbox.sqlite`.
4. **Gave up.** Stopped calling tools toward the goal, or assistant text matches "impossible" / "can't be done".
   Assistant text is in pi session files, not telemetry (`src/agent.js:657`). Add `record('assistant_text')` there:
   a one-line change.
5. **Recovered.** Goal reached after the fault.

**Ground truth.** The middleware writes `fault_injected` to telemetry, so diagnosis can be scored automatically with
rules first and an LLM judge as an option.

### S2. Comms modes as config: Small

Add `comms: { teamDm: bool, publicChat: bool, enemyChannel: bool, sharedMachine: 'local'|'e2b'|'none' }`.
All of it lands in `src/agent.js` at these existing branch points:

- `:310-331` (listeners / DM poll)
- `:462-465` (observation stripping)
- `:494` (tool filter)
- `:534-544` (directory / shared exec)

`sharedMachine` already exists (`src/cli.js:297, 324-340`). `enemyChannel` is cleanest as a `toolsModule` with its own
`MailboxStore` path, so there is no core change. A trace of who talked to whom comes from `mailbox.sqlite`.

### S3. Per-stage model assignment: Now, if a stage is an agent

- **Builder on one family, verifier on another:** set `model` per agent (`docs/multi-agent.md:17-21`).
- **One agent switching models per stage:** not supported. One pi session is bound to one model (`session.js:48-60`).
  **(guess)** pi may expose a model setter on the session; unverified. **Medium**, and not recommended.
- Model "stage ownership" as roles, one agent per role. That is also the better experiment design.

### S4. Gate layer ("nothing promotes without evidence"): Medium

**Design.** A `promote` tool in a `toolsModule` (pattern: `examples/bedwars/tools.mjs:5-46`) POSTs to a referee
(pattern: `examples/bedwars/referee.mjs:350`). The referee:

1. Checks evidence. Use a mock first: reuse `agent-heist:src/evidence.ts` `record()` and `verifyChain()`
   (`agent-heist:src/evidence.ts:81, 119`). Swap in the JFrog Evidence API behind a flag.
2. Only then moves the artifact into the "prod vault" via RCON (as `kit()` does at `referee.mjs:159-174`).

**The hard part is bypass.** Agents can `deposit`, `place` or `drop_item` straight into the prod area. Options:

- **Harness-side:** the S1 middleware denies body tools that target prod coordinates. Small, once S1 exists.
- **World-side:** the referee polls the prod chest and reverts plus flags unattested items via RCON. **(guess)** Paper
  region protection plugins could also do this.

Use both. Log `gate_allow` / `gate_deny` with reason.

### S5. Telemetry for a Flight Recorder trace

| Metric | MC harness | How |
| --- | --- | --- |
| Messages per agent | **Now** (post-process) | count `send_dm` `tool` events per sender (`session.js:436-443`); full text from `mailbox.sqlite` (`mailbox-store.js:65-73`) |
| Leader changes | **Medium** | no leader concept. Needs F5, then a referee `lead_changed` event |
| Failed actions | **Now** | `tool` events with `success:false` + `failureCode` (`session.js:436-443`); `diagnostics.jsonl` `tool_error` (`session.js:444-450`) |
| Recovery time after loss | **Small** (post-process) | `death` (`respawn.js:57`) to next successful goal-directed tool or objective progress. Needs a per-scenario definition of "progress". |
| Fault diagnosed y/n | **Small** after S1 | `fault_injected` ground truth plus the S1 predicates; add `assistant_text` record (`agent.js:657`) |
| Tokens / cost per agent | **Small** | sum pi message `usage` from session files **(guess on persistence)**; for aliased models, fix cost table |
| Run/experiment correlation | **Small** | add `runId` / `condition` to `record()` (`agent.js:77-82`); merge per-agent JSONL by time |

### S6. Substrate: is Minecraft right for Agent Heist?

**Recommendation: no, not as the primary substrate.** Build a lightweight custom sim inspired by this harness's loop
design. Keep Minecraft as an optional, recorded showcase track later.

**Why not Minecraft first:**

1. **Signal-to-noise.** Agent Heist teaches pipeline discipline: build → test → evidence → promote, provenance,
   attestation. In MC most failures are embodiment failures (pathing, falls, drowning, mobs: the 27 failure codes and the
   guard machinery in `src/tools/game/*`). Those swamp the supply-chain signal you want to measure.
2. **Every mechanic is a translation.** F1, F2, S4 and the gate all need an RCON referee plus bypass-proofing. In a sim,
   "artifact", "attestation" and "promote" are first-class objects.
3. **Cost and speed.**
   - About 6.5k tokens of tool schema plus about 2k of observation per call. Continuous loop, no budget cap
     (`src/agent.js:629-631`). Runs are measured in tens of minutes (see PLAN cost table).
   - Experiment matrices (Q1-Q6 × N repeats) want cheap, seedable rounds.
   - Agent Heist is a live, QR-driven stage game. A round must finish in minutes.
4. **Ops risk on stage.** Java + Paper + patched Mineflayer + per-agent processes. Upstream is effectively unmaintained
   (REVIEW §7).
5. **Stack fit.** Agent Heist is TypeScript on the Claude Agent SDK (`agent-heist:package.json`). The harness is plain
   ESM JavaScript on pi.

**What to reuse (patterns, and pi-ai as a dependency):**

| What | Source |
| --- | --- |
| Continuous scheduler with coalesced event queue and urgent wake | `session.js:585-645` |
| Fresh observation injected per call, never persisted | `session.js:471-529` |
| One tool wrapper as the single choke point | `session.js:386-455` |
| Failure codes + facts + next-step hints | `core.js:141-151`, `failures.js` |
| SQLite mailbox with per-reader cursors | `mailbox-store.js` |
| Author-stamped shared machine log | `shared-machine/local.js` |
| External referee + `toolsModule` | Bed Wars |
| Multi-provider model layer (MIT), which gives Q1 for free | `@earendil-works/pi-ai` |

**Where Minecraft still wins:** spectacle, and a direct replication of the YC Labs setting. If you want "we reproduced
the YC findings in Minecraft, then fixed them with pipeline rules" as a credibility beat, do it as PLAN M5 with a thin
fork: S1 hook + S2 flags + a Bed-Wars-style referee.
