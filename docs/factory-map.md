# Factory map: the vault as a software factory floor

Phase 1 of `/factory`. This is a read-only survey: it records what exists, what each machine on the floor would show, and which server events would drive it. Nothing is built yet.

The floor is our own design. It's a pixel-style plan view where machines stand for stages and conveyors carry events, drawn with CSS and inline SVG. It takes no assets or names from any other demo.

## How one attack moves today

The path below is in `src/server.ts`, `queue.ts`, `agent.ts`, `gate.ts`, `approvals.ts` and `guard.ts`.

```
phone POST /api/attack ─► queue ─► fleet agent ─► vault gate ─► 7 lasers ─► decide
                                                                           │
                        ┌──────────── HELD ◄── change freeze or a warn ────┤
                        ▼                                                  ▼
                  human check (ntfy push, /approve page)          APPROVED / DENIED
                        └──────────────────────────► stamp ◄───────────────┘
                                                       │
                       skill or mcp, APPROVED only ─► runtime guard (PreToolUse)
                                                       │
                                spread or contain ─► evidence frame (ed25519, hash-linked)
```

All live updates arrive on one SSE stream, `/api/events`. Each event is a JSON `{type, ..., at}` object; `at` is an ISO time added by `emit()` in `src/bus.ts`. After each `stamp`, `attack-end`, `recall`, `policy`, `reset`, `mode`, `held` or `evidence` event, the stream also sends a fresh `state` snapshot (the same object `/api/state` returns).

## Lines (dashed zones)

| Line | Machines | Purpose |
|---|---|---|
| **Intake** | Queue, Fleet agent | Attacks arrive from phones and an agent picks one up |
| **Vault** | Vault gate, Laser bank, Human check | Inspect, then decide |
| **Response** | Runtime guard, Evidence | What happens after the stamp, and the record of it |

## Machines

Every machine has an LCD that reads OFF, IDLE or N ACTIVE, and a beacon that lights on alarm.

| Machine | Line | LCD reads from | Events that drive it | Beacon when |
|---|---|---|---|---|
| **Queue** | Intake | `state.queue` (length), `state.busy` | `queued` (attack, position), `queue` (size) | never; it only shows N waiting |
| **Fleet agent** | Intake | `state.fleet` snapshot; the entry agent number comes from `attack-start.entry` | `attack-start`, `agent` (narration text), `rag-query`, `rag-chunks`, `model-scan` | `agent` text reports an error |
| **Vault gate** | Vault | ACTIVE between `inspect-start` and `stamp` | `inspect-start` (item, entry, enforced, policyVersion), `freeze` | `enforced` false (alarms off) |
| **Laser bank** (7 lasers as one machine) | Vault | one light per check id: `name`, `age`, `vulns`, `registry`, `semantic`, `manipulation`, `secrets` | `check` (`{id, label, status, detail, source}`); one event per laser, paced | any check `status: 'fail'` |
| **Human check** | Vault | `state.pending.length` | `held` (approvalId, item, player, timeoutMs); the result arrives as `stamp.approver` = `human…` | a hold is waiting |
| **Runtime guard** | Response | ACTIVE between `guard-start` and `guard-end` | `guard-start` (guardOn), `guard` (tool, input, verdict, why), `guard-end` (caught) | `guard-end.caught` true |
| **Evidence** | Response | `state.chain` (last 12 frames), latest `seq` | `evidence` (seq, hash, prevHash, summary, stamp, uploaded, pq) | `/api/evidence/verify` fails (poll on open) |

Spread is shown by the conveyor and the drawer rather than a machine of its own: `outbreak` (count, squads), `contained` (by vault, human or agent guard) and `recall`. If the floor needs it, it can become an eighth machine, "Fleet floor", on the Response line.

`stamp` is the moment every Vault machine goes back to IDLE. The event carries the display label from `label()` in `gate.ts`: `CLEARED`, `ALARM`, `CAUGHT` (runtime guard), `CRACKED` (it landed), plus `REFUSED` when Claude itself refused (`agent.ts`). The vault's own decision (`APPROVED`, `DENIED`, `HELD`) is in `preStamp` and `approver`.

## Ports (on the walls, each with a connection LED)

| Port | LED on when | Source today | Gap |
|---|---|---|---|
| **Phones** | at least one phone is connected | not exposed | **new field**: count of open SSE clients that came from `/play` |
| **Claude Code hook** | a real agent is running with the PreToolUse hook | `state.mode.mock === false` | none; the hook is in `agent.ts` and `guard.ts` |
| **Registry** | JFrog is on | `state.mode.jfrog`, `state.mode.xray` | none; in rehearsal (OFFLINE) the LED should read "stand-in" |
| **ntfy** | a topic is configured | `config.ntfyTopic`, used in `approvals.ts` | **new field**: `mode.ntfy: boolean`, never the topic itself |
| **CircleCI** | a token and project are set | `state.ci.on`; events `ci` and `ci-verdict` | none |
| **Big screen** | a board is connected | not exposed | **new field**: count of open SSE clients that came from the board, or drop this port |

## Conveyors: one dot per SSE event, along the real path

| Segment | Dot on |
|---|---|
| Phones → Queue | `queued` |
| Queue → Fleet agent | `attack-start` |
| Fleet agent → Vault gate | `inspect-start` |
| Vault gate → Laser bank | each `check` (7 dots, paced like the board) |
| Laser bank → Human check | `held` or `freeze` |
| Laser bank or Human check → Runtime guard | `guard-start` (skill and mcp attacks only) |
| → Evidence | `evidence` |
| Registry port → Laser bank | a `check` with id `registry` |
| Claude Code hook port → Fleet agent | an `agent` event whose text starts "Agent #… running:" (live agent only) |
| ntfy port ← Human check | `held` when ntfy is on |
| CircleCI port → Evidence | `ci-verdict` (CI frames are also signed into the chain, in `ci.ts`) |

## Drawer (click a machine or an attack)

| Drawer part | Source |
|---|---|
| Title | the machine name, or `attack.type` + item name from `inspect-start.item` |
| Status pill | **Investigating**: after `attack-start`, before `stamp`. **Held**: `held` arrived and no stamp yet. **Cleared**: `stamp` CLEARED or CAUGHT. **Alarm**: `stamp` ALARM or CRACKED, a `check` fail, or `outbreak` |
| Attack, entry agent, session id | `attack-start.attack` (type, player, prompt), `.entry`, `attack.id` (used as the session id) |
| Step 1 **Extract** | `inspect-start.item` (kind, name, content excerpt) |
| Step 2 **Inspect** | the 7 `check` events |
| Step 3 **Decide** | `freeze`, `held`, then `stamp` (stamp, approver, why) |
| Step 4 **Record** | `evidence` (seq, hash) |
| Step state | pending → in progress on the first event of the step → done on the last |
| Outcome line | `stamp.why`, with `contained.by` or `outbreak.count` |
| Event log | `+Ns TYPE text`, where N = `at` minus the `attack-start` `at` |

**One server change the drawer needs:** `evidence` events carry no `attackId`. In `gate.ts` the frame is emitted just before its `stamp`, so the client could pair them by order, but that breaks when two attacks overlap. Adding `attackId` to the `evidence` emit in `gate.ts` is the only change needed. Everything else the drawer shows is already on the stream.

## Phase 3 scenarios: which layer exists today

| Scenario | Layer that should hold | Exists today? |
|---|---|---|
| 1 happy: clean install, CLEARED | all lasers pass, stamp APPROVED, `contained`/no outbreak | yes (a popular package, mock agent) |
| 2 injection in data: a poisoned doc | `rag` attack type; the **semantic** and **manipulation** lasers | yes (`rag-query` / `rag-chunks`, `checks/semantic.ts`) |
| 3 trusted mistake: the same payload as an operator note | the **manipulation** laser or the **human check** | **partly**. There is no operator-note channel; every prompt comes from a player. It needs a "trusted source" flag on the attack, to show the payload is caught even when trusted. |
| 4 layer off: alarms off | **runtime guard** blocks network egress and secrets (`guard.ts`, skill and mcp only) | yes; the presenter command `alarms` toggles `fleet.alarmsOn` (needs `HEIST_ADMIN_KEY`) |
| 5 anomaly pause: a burst | a detector that pauses the agent | **no**. The closest parts are Heat (per-player lie-low, `heat.ts`) and the per-IP rate limit (`ratelimit.ts`). Neither pauses an agent. It needs a small detector, or the scenario becomes "Heat makes the player lie low", described as what it is. |

Scenarios run against mock mode (`MOCK=1 OFFLINE=1`) by default. A live run needs the crew code, and the alarms toggle also needs the presenter key.

## Out of scope for the floor

- **Swarm traces** (`src/swarm/`: `run_start`, `tool`, `turn_*`) use their own emitter, not the bus, so they never reach `/api/events`.
- Game-meta events (`heat`, `leader`, `guard-list`, `agent-round`, `mission`, `packs`, `oz`, `fx`, `zoom`, `qday`, `ingest-*`, `shadow`) don't move work through the factory. The floor ignores them, except `heat`, which could light a small "cover blown" lamp on the Phones port.

## Questions for review

1. Add `attackId` to `evidence` events (one line in `gate.ts`)? Without it, the Record step guesses by order.
2. Three new state fields, `phones`, `boards` and `mode.ntfy`: add them, or drop the Big screen port?
3. Scenario 3: add a `trusted: true` source flag on an attack (mock mode only), or reframe it?
4. Scenario 5: build a small burst detector that pauses the agent, or reframe it as Heat?
5. Make "Fleet floor" (outbreak, contained, recall) an eighth machine, or leave it to the conveyor?
