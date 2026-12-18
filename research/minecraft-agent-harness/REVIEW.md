# P1 Review: yc-software/minecraft-agent-harness

Reviewed commit `775d558` ("Initial public release", 2026-10-29), cloned to a scratch dir. All `file:line` cites are
upstream paths at that commit unless prefixed `agent-heist:`. Anything not directly read in code is marked **(guess)**.

What I actually ran: `npm ci`, `npm test`, `eslint`, `prettier --check` inside a throwaway `node:22-bookworm` container
(free, local, no model key, no game server). Nothing else was executed.

---

## 1. License, deps, runtime, how to run, pinning

**License.** MIT, (c) 2026 Y Combinator (`LICENSE:1-3`, `package.json` `"license": "MIT"`). `src/skills/` and
`src/body/bot.js` derive from Mindcraft (MIT); the vision worker derives from prismarine-viewer (MIT)
(`THIRD_PARTY_NOTICES.md:1-10`, `README.md:121-125`). Keep those notices in any fork.

Direct runtime deps and licenses (checked in the container from `node_modules/*/package.json`):

| Package | Version | Pin | License |
| --- | --- | --- | --- |
| `@earendil-works/pi-ai` | 0.82.0 | exact (`package.json:44`) | MIT |
| `@earendil-works/pi-coding-agent` | 0.82.0 | exact (`package.json:45`) | MIT |
| `mineflayer` (+pathfinder 2.4.5, pvp 1.3.2, collectblock 1.6.0) | 4.33.0 | exact (`package.json:48`) | MIT |
| `minecraft-data` / `prismarine-item` / `vec3` | 3.116.0 / 1.18.0 / 0.1.10 | exact | MIT |
| `ses` (for `compute_js`) | 1.15.0 | exact (`package.json:54`) | Apache-2.0 |
| `e2b` | ^2.59.0 | caret (`package.json:46`) | MIT |
| `patch-package` | ^8.0.1 | caret (`package.json:52`) | MIT |

Transitive production tree: 402 packages, all permissive (MIT 196, Apache-2.0 85, BSD 23, ISC 11, BlueOak 10, other).
One package reports `UNLICENSED`; **(guess)** that is the root package itself, because it is `"private": true`.

**Runtime.** Node `>=22.19` (`package.json:22`). It uses `node:sqlite` for the mailbox (`src/comms/mailbox-store.js:1`).
The dev server needs Java 21 and Paper 1.21.6 (`README.md:40-47`). Your local Node is v16.14.2, so you'd need Node 22.19+
to run it.

**How to run** (`README.md:43-96`):

```sh
npm ci                                # postinstall applies patches/ via patch-package (package.json:26)
cp .env.example .env                  # provider key
npm run server                        # downloads Paper 1.21.6, offline mode, :25565
npm start -- --objective "..."        # one agent
npm start -- team examples/team.json  # 3 agents
```

Docker Compose runs `itzg/minecraft-server:java21` plus one agent (`compose.yaml:1-35`).

**Pinning gaps.**

- `Dockerfile:1` uses `node:22-bookworm` by tag, not digest. `compose.yaml:3` does the same for `itzg/minecraft-server:java21`.
- The Paper build is picked at download time. It takes the first STABLE build the API returns for 1.21.6
  (`scripts/dev-server.js:45-50`). The sha256 is checked, but only against the same API response
  (`scripts/dev-server.js:55-56`). So builds are not reproducible across dates.
- Five `patch-package` patches (473 lines) are bound to exact dependency versions (`patches/*.patch`). Any dependency bump
  needs the patches rebased.
- The model catalog is frozen at pi 0.82.0. The default model `openai/gpt-6.1-terra` is not in that catalog. It is aliased
  to `gpt-5.6-terra` settings, including cost metadata (`src/model/extra-models.js:3-7`, `src/config.js:12`). Newer models
  (for example Claude 5.x) need either an `EXTRA_MODELS` entry or `--models-file`.

**Tests, lint, format (run in container).** `npm test`: 318 tests, 317 pass, 1 skipped (the live Docker sandbox test
self-skips without a Docker daemon, `CONTRIBUTING.md:10-11`), 0 fail, about 88 s. `eslint .` is clean.
`prettier --check .` is clean.

**Where secrets are read.** I did not print any values.

| Secret | Where read | Notes |
| --- | --- | --- |
| `.env` file | `src/cli.js:118-121` (`process.loadEnvFile`) | loaded from cwd |
| Provider keys (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, ...) | pi `ModelRuntime` reads env; the name map is in `src/startup.js:6-24`; checked at `src/startup.js:39-40` | |
| `MODEL_API_KEY` (gateway) | `src/config.js:135-139` | sent as bearer or custom header |
| `E2B_API_KEY` | `src/config.js:53,102,150`, `src/cli.js:334` | also chooses the default sandbox |
| pi `auth.json` | `src/model/session.js:27` → `.agent-state/<name>/pi-sessions/<name>/auth.json` | **(guess)** only written if a pi login flow is used |
| RCON password | read from `server.properties` by `examples/bedwars/referee.mjs:27-43` | |

Exposure notes:

- Team children inherit the full parent env, including all keys (`src/cli.js:312-313`).
- Per-agent team config files are written with mode `0600` (`src/cli.js:353-373`). They contain the config, not the keys.
- The local sandbox and the local shared machine build a fresh, minimal env, so keys do not reach agent shells
  (`src/sandbox/shell-sandbox.js:100-108`, `src/shared-machine/local.js:23-30`).
- The `local` sandbox runs commands as your user with no isolation (`README.md:103-105`).
- The E2B shared machine has root and internet (`docs/multi-agent.md:39`).

---

## 2. Architecture

One agent is one Node process: Mineflayer body + pi model session + tools (`docs/architecture.md:3-20`). A supervisor
restarts the worker on kicks or disconnects with backoff of 5/10/20/40/60 s, at most 8 tries (`src/cli.js:182-233`).

### Agent loop (pi)

`MinecraftSession` wraps one `createAgentSession` from `@earendil-works/pi-coding-agent`
(`src/model/session.js:14-62`).

- **Session settings.** pi built-in tools are off (`noTools: 'builtin'`, `session.js:57`). Compaction is on, pi retry is
  off, analytics are off (`session.js:19-25`). Extensions, skills and context files are disabled (`session.js:35-45`).
- **Observe.** pi's `transformContext` hook calls `observe()` before every model call and appends "Current observation
  (fresh for this decision)" as a user message. The observation is *not* persisted to the transcript
  (`session.js:471-529`, `docs/architecture.md:26-28`). It contains up to 64 visible blocks, 40 entities, inventory,
  vitals and unread counts (`src/tools/game/observation.js:25-55`).
- **Reason / act.** The model acts only through tools. Assistant text is private (`docs/architecture.md:29-30`).
  `session.prompt("Next turn. Events since your last turn: [...]")` starts a cycle (`session.js:686-696`).
- **Schedule.** Events are queued by key and coalesced, with a max queue of 64 (`session.js:585-617`). Urgent
  hit/damage events can restart a cycle (`session.js:597-613`). Errors back off exponentially up to 5 min
  (`session.js:748-755`).
  - **Doc/code mismatch:** the docs say the agent idles 10 s after a final answer (`docs/architecture.md:31-32`). In code,
    continuous mode re-arms immediately (`session.js:761-763`; `continuous: true` at `src/agent.js:631`). Only
    `wait`-only idle cycles back off (`session.js:765-789`). This matters for cost.
- **Budgets.** The defaults are 400 model calls and 1200 tool calls per cycle (`session.js:333-334`). The agent overrides
  both to `Number.MAX_SAFE_INTEGER` (`src/agent.js:629-630`). In practice the only spend limiter is `--duration`.
- **Tool wrapper (key seam).** Every tool is wrapped in one place. The wrapper enforces the budget, merges the abort
  signal, measures time, sets `failureCode`, and emits telemetry and diagnostics (`session.js:386-455`). Calls from
  sandbox scripts (`tool go_to '{...}'`) go through the same wrapper via `invokeTool` (`session.js:366-380`).
- **Prompt caching.** There are explicit cache breakpoints for OpenAI-compatible payloads, and an
  `ephemeral cache_control` rewrite for Claude (`session.js:117-185, 530-536`).

### Mineflayer tools

`createGameTools` runs 12 domain builders (`src/tools/game-tools.js:93-143`) and sorts the tools into a fixed order
(`game-tools.js:48-92, 154-158`).

- **Wrapper.** `core.add` provides schema validation, body-tool routing through the action runner with per-tool timeouts,
  hit capture during actions, and structured failures with `failureCode` + `facts` + hints (`src/tools/game/core.js:22-155`).
  The failure vocabulary has 27 codes (`src/tools/game/failures.js:1-28`).
- **Action runner.** One body action at a time, abortable. If an action won't settle within 8 s, the body is marked
  unsafe and the process exits (`docs/architecture.md:41-44`, `src/agent.js:123-126`).
- **Tool count.** 36 tools in single mode, 43 in the full set. The schemas are about 23-26 KB, roughly 6-6.5k tokens
  per call (measured from `test/fixtures/tool-definitions.json`). The tool surface is snapshot-tested
  (`docs/architecture.md:76-79`).
- **Guards.** Slash commands are dropped at the packet level (`docs/architecture.md:52-53`). Built-block and edge/swim
  guards are installed in `src/tools/game/runtime.js:25-60`.

### Scripting sandbox

- **`run_shell`** runs in a persistent per-agent shell: Docker, E2B, or local bash (`src/tools/shell-tools.js:3-120`,
  `src/agent.js:545-579`). A relay plus a `tool` CLI let scripts call game tools (`docs/architecture.md:81-91`).
  `run_shell`, `session_history` and similar tools are blocked from inside the shell (`shell-tools.js:10-14`).
- **`compute_js`** is SES-isolated pure computation with no I/O (`docs/tools.md:88`).

### Memory

There are four layers:

1. **pi session.** Persisted and resumed via `SessionManager.continueRecent` (`session.js:47`), auto-compacted
   (`session.js:20`). `session_history` does literal search over the full transcript, including compacted turns
   (`docs/tools.md:91`, `src/model/session-history.js`).
2. **Notes.**
   - `~/memory.md` is created at startup (`src/agent.js:580-587`). The team prompt says "Keep notes in ~/memory.md"
     (`src/prompt.js:31`).
   - `~/death_log.md` is appended on every death (`src/agent.js:223-237`).
   - **Nothing forces those notes to be read back.** That is the YC "memory written but unused" finding, and it is
     visible in code.
3. **Private workspace.** `workspace_read/write/list` (`src/agent.js:495-520`).
4. **Shared state.**
   - Single mode: `plan.md` noticeboard (`src/agent.js:468-477`).
   - Team mode: `shared_exec` machine with `/shared/{plans,notes,tools}` and an author-stamped command `log`
     (`src/tools/shared-exec.js:36-95`, `src/shared-machine/local.js:6-79`).

### DMs, broadcast, directory

- **Mailbox.** One SQLite (WAL) mailbox is shared by every agent on the same state dir. It holds DMs, chat as heard per
  observer, and per-reader cursors (`src/comms/mailbox-store.js:44-108`).
- **DMs.** `send_dm` only reaches names in `peers`, plus online players in single mode
  (`src/tools/game/communication.js:10-35`, check at `:21`).
- **Team-mode notifications.** A 2 s poll injects unread DMs as urgent events and interrupts body actions, at most once
  per 15 s per sender (`src/agent.js:177-192, 313-331`).
- **Broadcast.** `post_chat` / `read_chat` (`communication.js:47-72`). These are **removed in team mode**
  (`src/agent.js:494`), and recent public chat is stripped from observations (`src/agent.js:462-465`).
- **Directory.** `directory` / `directory_search` list `peers` only, with online flag and position
  (`src/tools/directory-tools.js:11-39`).

---

## 3. Multi-agent orchestration

- **Spawn.** `minecraft-agent team <file>` (`src/cli.js:291-380`). Top-level keys are shared defaults and per-agent
  entries override them (`cli.js:297, 305-311`). Each agent gets `team: true` and `peers` = every other name in *that
  file* (`cli.js:302-311`). The CLI writes `<stateDir>/<name>.config.json` and spawns a child `run --config`
  (`cli.js:351-377`).
- **Scale limit.** No cap in code; the minimum is 2 agents (`cli.js:298`). The README claims a 50-agent survival server
  (`README.md:27`), which I did not verify. Practical limits, all **(guess)** from structure:
  - one Node process + one MC connection per agent
  - SQLite `busy_timeout` 10 s (`mailbox-store.js:57`)
  - local shared machine concurrency 4 (`src/shared-machine/local.js:78`)
  - provider rate limits (most likely the binding constraint)
- **Scheduling.** Agents start sequentially with `staggerSeconds` (default 3) between them (`cli.js:297, 376`). After
  that, every agent runs its own continuous loop. There is no global tick, turn order or barrier, so agents are fully
  asynchronous.
- **Team assignment.** One team file is one team. Opposing teams are separate `team` invocations with separate
  `stateDir`s, so mailbox and shared machine are per team (`examples/bedwars/README.md:14-15`, `red.json:6`,
  `blue.json:6`). There is no concept of leader, role or hierarchy (grep for leader/role/captain finds nothing).
  Personas come from `personality` and `soul` (`src/config.js:125-127`).
- **Referee pattern (Bed Wars).** An external referee does the following
  (`examples/bedwars/README.md:7-15`, `referee.mjs:350`, `examples/bedwars/tools.mjs:5-46`):
  - builds the arena and enforces rules over RCON
  - parses deaths from the server log
  - serves HTTP endpoints that a `toolsModule` exposes to agents as `buy` / `bedwars_status`
  - writes `state.json` and `result.json` (`referee.mjs:98-99, 279`)

  This is the cleanest existing template for an Agent Heist gate or referee.

---

## 4. Model provider layer

- **Model reference.** `--model provider/id`, parsed by `src/config.js:74-80`, resolved against pi's catalog
  (`src/model/session.js:64-74`) plus local aliases (`src/model/extra-models.js:9-15`).
  - OpenAI-Responses-compatible gateways go through `--base-url` + `MODEL_API_KEY` (`session.js:76-115`).
  - Ollama and other custom providers go through `--models-file` (`docs/configuration.md:91-94`).
- **Mixing per agent: supported now.** `model` and `thinking` can be set per agent in the team file
  (`docs/multi-agent.md:17-21`, `cli.js:305-311`). Each provider reads its own env key, so mixing Anthropic, OpenAI and
  Google in one team only needs all three keys set.
- **Per-agent, not per-stage.** One pi session holds one model for the life of the agent (`session.js:48-60`). Thinking
  level is switched on resume (`session.js:647-652, 685`), but there is no model switch.
- **Catalog lag.** pi 0.82.0 lists models only up to `claude-sonnet-5`, `claude-fable-5` and `gpt-5.6-*` (from the
  catalog dump in the container). Anything newer needs an alias. Aliased models inherit the borrowed model's `cost` table
  (`extra-models.js:14`), so pi's cost numbers will be wrong for them.

---

## 5. Telemetry

Per agent, under `.agent-state/<name>/` (`docs/configuration.md:143-164`):

| File | Content | Source |
| --- | --- | --- |
| `telemetry.jsonl` | `{time, agent, event, ...}` one per line | `src/agent.js:77-82` |
| `diagnostics.jsonl` | provider errors, tool errors, image drops | `src/agent.js:661-664`, `session.js:571-573` |
| `status.json`, `runtime-status.json` | status + position/health/action every 3 s | `src/agent.js:127-134, 666-676`, `src/lifecycle.js:32-48` |
| `pi-sessions/<name>/*` | full pi transcript: assistant text, tool calls/results | `session.js:16, 47` |
| `mailbox.sqlite` (team: `<stateDir>/shared/`) | full DM text, chat as heard | `src/config.js:170, 187` |
| `<shared>/log` | every `shared_exec` command with author | `docs/multi-agent.md:29-31` |

`telemetry.jsonl` event types (from `record(...)` call sites):

| Event | Source |
| --- | --- |
| `tool` (name, args clipped to 500 chars, ms, success, `failureCode`, short result) | `session.js:436-443` via `agent.js:653-656` |
| `cycle` (status, steps, toolCalls, observationMs, error) | `session.js:796-815` |
| `observation` (health, food, position, inventory) | `agent.js:639-645` |
| `hurt` (attacker, distance, health) | `agent.js:367-376` |
| `death`, `respawn` | `src/body/respawn.js:40, 57` |
| `death_log` | `agent.js:226` |
| `dig`, `place` | `agent.js:414-415` |
| `message_received` (sender + **char count only**) | `agent.js:180` |
| `shared_exec` (command, exit, ms) | `shared-exec.js:84-92` |
| `shell_log` | `agent.js:576` |
| `spawn`, `ready`, `kicked`, `connection_error`, `stopping`, `tool_result`, `memory_md_ready`, `soul_written` | various |

**Gaps that matter for a Flight Recorder:**

- **No token usage or cost** in telemetry. pi-ai messages carry `usage.input/output/cacheRead/cacheWrite/cost`
  (grep of `node_modules/@earendil-works/pi-ai/dist`). **(guess)** These are persisted in the pi session files and can be
  summed post hoc.
- **Assistant text** goes to console only (`agent.js:657`). It is not in telemetry.
- **DM text** appears only as the sender's `send_dm` tool args, clipped to 500 chars. The full text is in `mailbox.sqlite`.
- **No run id or experiment id**, and no cross-agent correlation. Each process stamps wall-clock time independently.
- **No replay.** You watch live in a Minecraft client, or read `result.json` events for Bed Wars. Physics and mobs make
  the world non-deterministic, so re-running is not replay.

---

## 6. Extension points, coupling, quality

**Extension points, roughly from cleanest to most invasive:**

1. **`toolsModule`.** An ES module returns extra tools with access to `{bot, name, team, options, schema}`. These get the
   same validation and action runner as built-ins, and name clashes with built-ins are refused
   (`docs/configuration.md:41-47`, `src/tools/extra-tools.js:6-14`, `src/tools/game-tools.js:144-153`).
   Limitation: the module receives no `mailbox`, `record` or session (`src/agent.js:478-480`). It can't write to
   `telemetry.jsonl` or wrap built-in tools.
2. **External referee over RCON + HTTP.** Bed Wars pattern, zero core changes.
3. **Per-agent config.** `model`, `thinking`, `personality`, `soul`, `objective`, `durationMinutes`, `respawn`.
   Unknown keys are dropped by `resolveConfig` (`src/config.js:118-164`), so new knobs need code there.
4. **Programmatic exports.** `startAgent`, `createGameTools`, `createMinecraftSession`, `buildSystemPrompt`
   (`src/index.js:13-21`). Not on npm: `"private": true` (`package.json:5`), so it would be a git dependency.
5. **Session hooks.** `turnHeadline`, `toolResultNote`, `observe`, `telemetry`, `cycleTelemetry`, `diagnostics`
   (`src/agent.js:617-665`). Powerful, but you can only reach them by editing `agent.js`.

**Coupling hot spots:**

- **`startAgent` in `src/agent.js:59-691`.** One function of about 630 lines that wires body, comms, tools, sandbox,
  prompt and session. Team-mode behaviour is spread over about 8 `if (team)` branches (`agent.js:310, 462, 490, 494, 497,
  500, 521, 534`). Comms-mode work lands here.
- **Process-global state.** `setSettings` (`src/agent.js:60`, `src/skills/settings.js`) and process signal handlers
  (`agent.js:193-206`) assume one agent per process.
- **Hard-coded system prompt** in `src/prompt.js:22-76`. Prompt A/B needs a code hook.
- **Mineflayer patches** pinned to exact versions (`patches/`), plus Paper 1.21.6 protocol assumptions
  (`docs/configuration.md:22-23`).
- **Tool descriptions are snapshot-tested.** Any wording change breaks `test/tools/tool-definitions.test.js` by design.

**Quality.**

- Code is dense but careful: abort signals everywhere, bounded outputs, atomic writes (`agent.js:53-57`), redaction
  of payloads in diagnostics (`session.js:442, 449`).
- 45 test files and 318 tests, none needing a server or key (`CONTRIBUTING.md:10-11`).
- CI on GitHub Actions: Node 22, `npm ci && npm run check` (`.github/workflows/ci.yml:8-18`).
- Formatting and lint are enforced.
- Known small bug: `durationMinutes: Infinity` or `1e15` throws `RangeError` instead of a config error
  (`src/config.js:110-114`; open PR #3).

---

## 7. Upstream activity (GitHub public API, 2026-12-09)

| Item | Value |
| --- | --- |
| Commits | 1 (`775d558`, 2026-10-29). Last push 2026-10-29. |
| Stars / forks | 247 / 35 |
| Issue #1 (2026-10-30) | "Alternative approach to harness?" (LLM brain + program executor). Open, 0 comments. |
| PR #2 (2026-11-08) | Dashboard + config changes from an outside contributor. Closed **unmerged**, 0 comments. |
| PR #3 (2026-12-06) | `durationMinutes` validation fix. Open, 0 comments. |

**Read:** this is a code drop, not an active project. Syncing with upstream will be cheap because almost nothing will
change, but you also shouldn't expect support or merged PRs.
