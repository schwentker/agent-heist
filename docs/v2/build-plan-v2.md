# Agent Heist: build plan v2

Status: v2, Dec 8 2026. Changes since v1: Codex's design review (Robert's paste, Dec 8) folded in. v1 stays in build-plan.md for comparison.

Markers:
- **[confirmed]** Claude checked the source page on Dec 8 2026.
- **[codex]** Codex's claim with its cited source; not rechecked by Claude. Check before it goes on a card or into code.
- **[to-verify]** nobody has checked it yet.
- **[pending yes]** recommended decision; Robert hasn't confirmed it.

---

## 0. What changed from v1

1. Fixed North America map and two incidents for the demo slice: a redirected UCP profile and a stale AuthKit access grant. Node-count picker, free slot ordering and the third incident card move out of the first 40h.
2. The replay is now a test of the simulation: pinned initial state, rules, versions and ordered inputs reproduce every gate decision offline.
3. Inspect and replay merge into one **gate history** view.
4. Every external signal is a sanitized fixture inside the sim. Fresh captures, live adapters and LLM hackers are deferred.
5. Deploy + projector rehearsal goes from 2h to 7h. Presenter can launch locally offline and finish the replay inside 5 minutes.
6. Fact corrections: RCS, Poppy, MCP versions, UCP redirect rule date, AuthKit revocation semantics, package-card CVE (see §9).
7. Win condition: both target nodes must finish healthy [pending yes].
8. Replay sharing: opt-in, 7-day expiry, separate deletion secret [pending yes].

## 1. What it is

Browser game teaching how agentic software ships through pipelines across banks, reserve banks and marketplaces. Players are dots dressed in protocol "clothing". A round is a ~5-minute progressive rollout of a protocol upgrade bundle while agentic hackers attack. Not a shooter.

Mechanics drawn from: city-builder map, Lemmings-style rollout, Papers, Please-style gate checks naming the rule, Rez-style protocol tones, EVE-style economic shocks. No borrowed names, art or sound.

## 2. Goals and audiences

Audiences in order: (1) Robert's demo nights and talks, (2) Linux Foundation / Agentic AI Foundation course, (3) bank/fintech workshops, (4) Unicorn Summit Lisbon 2027 buildathon.

**First 40h success:** a presenter, offline on a projector, runs one round in under 5 minutes: plan, canary, one regional wave, two incidents caught or missed, rollback and grant revocation, replay naming every rule.

Non-goals for the first 40h: QR audience play (M7), node-count picker, free ordering, third incident, layered audio, live calls, LLM hackers, more than UCP + AuthKit.

## 3. Decisions

### Locked (Robert's answers, Q1-Q38)

| Area | Decision |
|---|---|
| Protocols | MCP, UCP, RCS, AuthKit/OAuth, x402, A2A; Poppy only at the consumer edge. Real specs and versions only. |
| Representation | Clothing on dots, lanes for traffic, gates for checks |
| Upgrade | Bundle of protocol versions with dependencies plus breaking spec changes; real past changes first, hypothetical only in sandbox |
| Placement | Default map placement; free placement advanced mode (later) |
| Vulnerability | Weighted: surface, dependency order, version skew, trust boundaries |
| Bundle UI | Ordered card slots, auto-drawn dependency lines, red when out of order; graph editor later |
| Round | Canary then regional waves (progressive delivery) |
| Defenses | Rollback, revoke/rotate, reserve-bank regional halt; each costs score |
| Scoring | Uptime + forgeries blocked − defense costs + ambition bonus; lesson score in teach mode only |
| Winning | Solo races the clock; multiplayer defenders vs hackers on uptime (for now) |
| Hackers | Real attacks only; scripted in solo; live LLM only when Robert hosts; public rooms scripted |
| Mentor | Claude via Anthropic API in a Worker; teach/play toggle; nudge, explain, glossary card |
| Region | North America first |
| Real calls | Recorded by default, live opt-in; live only to WorkOS demo store and his JFrog/CircleCI pipeline |
| Stack | Phaser + TypeScript on Cloudflare; sim in plain TS outside Phaser |
| Glyphs | Fixed emojian-style set per protocol |
| Sound v1 | Protocol tones, off-key hacks, gate chimes, threat drone; generative later |
| Accessibility | Colorblind-safe, sound captions from v1 |
| Multiplayer | Browser-only QR, no sign-in, DO per room, auto-balance with side swap ("maybe") |
| Replays | Seeded, replayable, rule named per attack, shareable |
| Data | Stored for learning; archive/delete later |
| Citations | Real incident/paper and real CVE where one exists |
| Repo | Merge into schwentker/agent-heist |
| Build | Codex/Claude Code from this plan |
| Effort | 40h minimum, ~160h by end of 2026 |

### Pending Robert's yes (from the review's open questions)

| # | Recommendation | Why |
|---|---|---|
| P1 | Presenter-only first round; QR play starts at M7 | Demo slots fail on venue wifi, not gameplay |
| P2 | Store revocation cutoff is the AuthKit lesson | Revoking a refresh token doesn't kill issued access tokens [confirmed]; the store must enforce its own cutoff |
| P3 | Both target nodes must finish healthy to win | Otherwise "halt everything" wins |
| P4 | Replay links opt-in, 7-day expiry, separate deletion secret | Conflicts with locked "store for learning; archive later": choose 7-day purge or longer retention for learning |
| P5 | Original glyphs, MIT code; lesson/media license (e.g. CC BY 4.0) decided before Lisbon or course reuse | v1 open question |

## 4. Architecture

Ports and adapters; the sim never imports Phaser, fetch, the Anthropic SDK or DO APIs.

```
packages/
  sim/        pure TS step(state, inputs) -> state + events. Integer ticks, seeded RNG per subsystem.
  content/    protocols, versions, bundles, incidents, rules, glossary, sources, fixtures (versioned)
  client/     Phaser renders interpolated snapshots; DOM controls submit intents; gate history view
  worker/     Cloudflare Worker: static assets, room DOs (M7+), mentor (M8+)
  adapters/   FixtureSignals (default), Mentor{Cached,Claude}, Hacker{Scripted}; Live* deferred
```

Authority and determinism (review §§4-6, 11):
- `sim.step` consumes: integer tick, seeded subsystem RNG streams, initial config, ordered inputs.
- Every external signal enters as a **normalized outcome** from a versioned fixture, never a live call during play in the first 160h.
- Record: accepted intents and normalized outcomes, each with tick + sequence, plus engine, content and fixture versions.
- Golden check: derived event-log hash and score hash must match across browser and Worker runs.
- Phaser interpolates snapshots only. DOM controls submit intents only.
- Multiplayer (M7): the room DO validates role and phase, sequences and dedupes inputs, checkpoints, resyncs reconnects, and stops timers between rounds so idle rooms can hibernate [codex: active timers prevent hibernation].

Deploy: first 40h as a separate slice on Workers Static Assets [codex recommendation], plus a local offline launch (`npm run demo`) that needs no network.

Reuse from the Dec 5 agent-heist checkout (per Codex, which read it; not seen by Claude) [codex]:
- Node HTTP/SSE app on Fly today; the slice ships separately and doesn't replace it.
- Decision pattern in `src/checks/evaluate.ts`; CircleCI summaries in `src/ci.ts`; QR rendering; existing sound cues.
- `src/gate.ts` re-judges cached facts under current policy: the same idea as replay-as-test.
- CircleCI Xray audit tolerates failure: give **scan unavailable** its own verdict (not pass, not fail).
- Flight Recorder discovery checks and redaction tests; demo store auth test exercises the store cutoff. The fr-p1 probe used a fake authorization server, so live tenant behavior is unverified by fixtures.

## 5. Data model

Content:
- `Protocol { id, name, role, glyph, tone, colorPair, specUrl, versions[] }`
- `Version { protocolId, version, specUrl, breakingChanges[], requires[], surfaceWeight }`
- `SpecChange { id, protocolId, from, to, summary, sourceUrl, kind: protocol|vendor, real }`
- `Bundle { id, slots[] }` (order = install order)
- `Incident { id, name, targets[], stage, inGameFact, checkedBy, ruleIds[], consequence, sources[], label: incident|spec-rule|authorization-example }`
- `Rule { id, name, expects, plainText, protocolId }`
- `Fixture { id, kind: synthetic|captured, capturedAt?, approvedFields[], payload, version }`
- `GlossaryCard { protocolId, oneLiner, why, commonMistake }`

Runtime:
- `World { regionId, nodes[], links[], seed }`, `Node { id, kind, installed[], health, halted, target: boolean }`
- `Dot { id, wave, nodeId, stage, clothing[] }`
- `Input { tick, seq, actor, intent }`
- `GateRecord { tick, wave, nodeId, ruleId, expected, observed, decision, recovery? }` (powers gate history)
- `Replay { id, versions{engine,content,fixtures}, seed, initialConfig, inputs[], outcomes[], eventHash, scoreHash }`

## 6. Round loop (demo slice)

Fixed NA map: one bank, one reserve bank, one marketplace, one merchant/demo store; two **target nodes** (marketplace + merchant).

1. **Plan (45s):** fixed-order bundle: AuthKit then UCP; dependency line red if swapped (swap allowed only to show the error).
2. **Canary (1 min):** one bank + one marketplace; incident 1 (redirected UCP profile).
3. **Regional wave (2.5 min):** widen to merchant; incident 2 (stale AuthKit grant); presenter can roll back or revoke.
4. **Replay (45s):** gate history: expected fact, observed fact, decision, affected wave, recovery.

Later rounds add more waves, the node-count picker, free ordering and hackers escalating.

## 7. Scoring and balance

- Win (solo and multiplayer): both target nodes serving the bundle, healthy, by the deadline [pending yes P3].
- Score healthy **upgraded node-ticks**; count each blocked incident once (no farming repeated blocks).
- `score = W_UP × upgradedHealthyNodeTicks + W_BLOCK × uniqueIncidentsBlocked − Σ defenseCost + W_AMB × ambition [+ lessonScore in teach mode]`
- Threat weight as v1 (surface + dependency order + version skew + trust boundaries).
- Balance test: 1,000 paired seeds comparing empty, maximal, staged and halt-all strategies across skew settings. Fail tuning if either extreme always wins or repeated blocks earn points.

## 8. Incident cards

Rule for every card: it changes only an in-game fact. Replay shows who checked it, which rule fired or was missing, and the consequence. Label each card **incident** (real event), **spec rule** or **authorization example**. No invented incidents or CVEs.

| Card | When | In-game fact | Caught by | Label | Sources |
|---|---|---|---|---|---|
| Redirected UCP profile | first 40h | recorded 3xx on the marketplace's `/.well-known/ucp` holds the wave | Profile must be HTTPS at origin; 3xx rejected | spec rule | UCP spec: redirects banned since 2026-04-08, still in 2026-08-25; profiles may publish message-verification keys (not required) [codex: ucp.dev/2026-04-08 and /2026-08-25 overview] |
| Stale AuthKit grant | first 40h | access token issued before the store's revocation cutoff still valid at WorkOS, fails the merchant gate | Store-enforced revocation cutoff | spec rule / authorization example | WorkOS Connect: "Access tokens that were already issued stay valid until they expire." [confirmed: workos.com/docs/reference/workos-connect/revocation]; introspection, RFC 7009, RFC 7662 [codex] |
| Scope escalation | M9 | missing operation scope | Resource checks scope; audience checked separately; user permissions enforced | authorization example | WorkOS token claims [codex]; MCP authorization (OAuth 2.1 draft + RFC 8707) [codex] |
| Prompt injection in listing | M9 | catalog text marked untrusted tries an unauthorized action | Policy denies; tool output not treated as instruction | incident-class (paper + documented MCP surfaces) | Greshake et al. arXiv 2302.12173; Invariant Labs tool poisoning and GitHub MCP write-ups; OWASP LLM01 [codex] |
| Forged package | M9 | simulated digest / publisher / builder provenance mismatch | Approved publisher + provenance + digest; a scan alone can't establish authorship | incident | Postmark's notice on the malicious postmark-mcp package; SLSA v1.2 verifying artifacts; Sigstore cosign verify [codex]. **CVE-2025-6514 removed**: it concerns client command execution in mcp-remote, not package forgery [codex] |

Later candidates: MCP tool metadata changed after approval → model a changed metadata digest requiring reapproval (Invariant documents it) [codex]. x402 replay/facilitator spoof, A2A card spoof, RCS context poisoning: no verified incidents; only as spec rules or sandbox mode.

## 9. Protocol facts

| Protocol | Fact | Status |
|---|---|---|
| MCP | Dated versions 2024-11-05, 2025-03-26, 2025-06-18, 2025-11-25 (historical); **current 2026-07-28**; versions after 2025-11-25 drop the initialization handshake | [confirmed: modelcontextprotocol.io/specification/versioning] |
| MCP | 2025-03-26 replaced HTTP+SSE with Streamable HTTP; 2026-07-28 removed protocol-level sessions | [codex: changelogs] |
| UCP | Latest tagged release 2026-08-25; profile at HTTPS `/.well-known/ucp`; capabilities like `dev.ucp.shopping.checkout`, `dev.ucp.shopping.order` | [codex] |
| UCP | Redirect ban since 2026-04-08 (v1 said August: wrong); 2026-04-08 made Order currency required | [codex] |
| Shopify | Apr 22 2026 deprecated earlier storefront tools for `search_catalog`, `lookup_catalog` and a new endpoint. Label as **vendor migration**, not protocol | [codex] |
| RCS | Real-time Context Standard **0.1, alpha**, not backward compatible before 1.0; published on Pipecat docs, implemented from Pipecat 1.15.0 | [confirmed: docs.pipecat.ai/api-reference/standards/real-time-context-standard] |
| RCS | Deepgram co-published it | [codex: deepgram.com/blog/daily-pipecat-deepgram] |
| Poppy | Personal Agent Protocol, public 1.0 spec; consumer edge only | [codex: personalagentprotocol.org/docs/1.0/spec] |
| AuthKit | WorkOS product; Connect public clients use PKCE | [codex] |
| AuthKit | Revoking refresh token doesn't revoke issued access tokens | [confirmed] |
| x402 | Coinbase-originated, now x402 Foundation (Linux Foundation); v2 changed payment headers, multiple facilitators | [codex]. An "AuthKit before x402" dependency is **game policy**, label it so |
| A2A | AAIF project under Linux Foundation; release 1.0.1; JSON Agent Card with optional signatures | [codex] |
| DO | 40-player room is a design cap (API ceiling far higher); benchmark 40 phones; alarms can repeat after failure | [codex] |
| Mentor model | Haiku-class ID; recheck availability and run mentor evals at M8 | [to-verify at M8] |

Real migrations available for "breaking change" cards: MCP 2025-03-26 transport, MCP 2026-07-28 sessions removal, UCP 2026-04-08 Order currency; Shopify tool deprecation as vendor migration.

## 10. Mentor

As v1, plus (review §§10-13):
- Inputs are rule IDs and enums only; no free text from players, listings or providers.
- Validate the reply against the actual gate decision; on mismatch or schema failure, use authored text.
- Demo slice uses authored/cached text only; live LLM from M8.
- Atomic model budget reservation per room and globally; kill switch.

## 11. Multiplayer (M7+)

- QR opens play, anonymous handle, no sign-in [locked].
- Host privileges bound to a short-lived **authenticated room session**, never carried in a QR link.
- Rate limits on joins, intents and calls per actor, per room and globally.
- Room recovery and load tests (40 phones) budgeted in the 41-160h plan.

## 12. External boundaries (any future live call)

- Fixed operator-selected **read**; exact origin and path; redirects disabled; bounded response size and timeout; fixture fallback.
- Scoped Worker secret per target; never sent to clients or written to replays.
- Game choices can never select an external operation.
- Fixtures: label synthetic or captured, version them, retain only approved fields; redaction tests in CI.
- Live adapters (WorkOS store, JFrog/Xray, CircleCI) deferred past 160h unless Robert pulls them back.

## 13. Privacy and retention

- Solo playback stays local (no upload).
- Shared replays (M14): explicit opt-in with preview, random revocable link, separate deletion secret [pending yes P4].
- Stored shared records in D1 hold bounded summaries; purge after 7 days [pending yes P4; conflicts with "store for learning", Robert to choose].
- Never in shared records or logs: handles, IPs, wall-clock times, URLs, credentials, free text, raw model/provider output.

## 14. Sound and accessibility

- First 40h: protocol tones + off-key hack cue + gate chime (layered audio, threat drone deferred).
- Captions for every sound event; shape-coded verdicts (never color alone); keyboard play; reduced motion. Colorblind-safe palette.

## 15. Milestones

**First 40h (revised per review: 3 / 11 / 8 / 6 / 2 / 3 / 7)**

| # | h | Deliverable | Done when |
|---|---|---|---|
| M0 | 3 | Read agent-heist repo; layout; confirm UCP + AuthKit facts marked [codex] | Two incident cards have checked sources |
| M1 | 11 | `sim`: fixed NA map, seeded RNG streams, canary + one regional wave, rollback, simulated grant revocation, two incidents, scoring; **deterministic inputs** and replay record | Same inputs → same event + score hash |
| M2 | 8 | Phaser map, dots walking stages, fixed bundle slots with dependency line, HUD, keyboard controls | Presenter plays one round end to end |
| M3 | 6 | Gate history view (merged inspect + replay) + **replay tests** (golden replays reproduce every gate decision offline) | Replay tests green in CI |
| M4 | 2 | Protocol tones, hack cue, gate chime, captions | Every sound has a caption |
| M5 | 3 | Sanitized fixtures from existing Flight Recorder / demo store tests, labeled synthetic or captured; authored mentor text | Runs with network off |
| M6 | 7 | Workers Static Assets deploy, local offline launch, projector rehearsal, 5-min script | Two clean rehearsals under 5 min |

**Hours 41-160 (revised)**

| # | h | Deliverable |
|---|---|---|
| M7 | 15 | Multiplayer: DO rooms, QR join, handles, auto-balance + side swap, scripted hackers |
| M8 | 10 | Mentor via Claude in Worker: cache, eval set, validation, budget |
| M9 | 10 | Third card (scope) + listing injection + forged package incidents |
| M11 | 4 | One verified MCP migration as a breaking-change card |
| M12 | 10 | Learn tab: one page per protocol + glossary cards; teach-mode lesson score |
| M14 | 10 | Score storage; opt-in replay sharing |
| New | 15 | Room recovery + load tests (40 phones) |
| New | 8 | Private replay sharing + deletion (secret, expiry, purge job) |
| New | 8 | Phone + accessibility trials |
| M17 | 10 | Polish, perf, Lisbon starter kit |
| Reserve | 20 | Contingency |

Total 120h. Deferred beyond 160h: M10 live adapters (10h), M13 LLM hackers (10h), M15 course packaging (10h), M16 workshop/sandbox/free placement (15h), 6h of M11 protocol expansion (A2A, x402, RCS cards).

Note: deferring M13 means "live LLM hackers when Robert hosts" (locked decision) arrives after 2026. Robert may swap it for contingency hours.

## 16. Test strategy

- Sim unit tests per rule and incident; property tests for determinism, score bounds, no negative health.
- Replay-as-test: golden replays (pinned versions + inputs) reproduce every gate decision; event and score hashes compared browser vs Worker.
- Balance suite: 1,000 paired seeds, four strategies, skew settings (§7).
- Content schema: every card has a label and source; CI fails on a [codex] or [to-verify] source in a shipped card.
- Fixtures: redaction tests; approved-fields check.
- Client: Playwright smoke of one presenter round + gate history; offline mode test.
- Worker (M7+): DO lifecycle, reconnect resync, timers stopped between rounds, rate limits, host-session gating.
- Mentor (M8): eval set; reply-vs-decision validation.

## 17. Risks

| Risk | Mitigation |
|---|---|
| 40h too tight | Revised hours; cut order: tones → one cue; gate history columns → 3; regional wave → canary only |
| Venue wifi | Local offline launch; fixtures only |
| Stale or wrong protocol facts | §9 markers; CI blocks unverified sources on shipped cards |
| Fixture provenance unclear | synthetic/captured labels, versions, approved fields |
| Replay privacy | local solo; opt-in sharing; field blocklist |
| Mentor says something false | enum inputs, validation against decision, authored fallback |
| Host privilege leak via QR | authenticated short-lived room session |
| DO cost/hibernation | stop timers between rounds; benchmark 40 phones |
| Two codebases (Fly app + slice) drift | shared `content/` package; decide merge path in M0 |
| Retention conflict (7-day purge vs learning data) | Robert decides P4 |

## 18. Open questions

1. P1-P5 above (pending yes).
2. Retention: 7-day purge for shared replays, or keep for learning and archive later?
3. Does the slice eventually replace the Fly app or live beside it?
4. Keep M13 (LLM hackers when hosting) deferred past 2026, or swap in from contingency?
5. Host-session auth: AuthKit login for the host (dogfooding) or a simple signed session?
