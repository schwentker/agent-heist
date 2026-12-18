# Voice customs officer: build plan v2
Demo for Yoav Landman, Tue Dec 22 8 AM PT. 150 s. Revised Dec 17 per Codex pressure test (v1 kept in v1/).

## Goal
One real signed Curation block -> GPT-Live voice explains it -> voice proposes, server authorizes -> one durable decision per block saved in Artifactory and read back. Second, security-policy block: "Approve" is refused and stays pending.

## Rules (non-negotiable)
- Server alone decides. Voice and buttons call the same DecisionService. Voice only proposes; operator confirms on screen.
- Risk: low only for reviewed policy IDs + conditions in trusted config. Security, mixed, missing or unknown evidence bars approve. JFrog's `Vulns` / `Block Sev High` example must never pass.
- Webhook: signed HMAC-SHA256 mode only. Verify bounded raw bytes before parse, constant-time equal-length compare. No `X-JFrog-Event-Auth` fallback. Durable dedupe on source+event_id+digest; same ID, different body -> quarantine.
- Only the webhook listener is tunneled (own port). Operator app on localhost: operator auth, origin + CSRF check, rate limit.
- One durable claim per block before upload (SQLite). Fixed UTC path, frozen bytes. Uncertain write -> reconcile by readback, never blind retry. "Saved in Artifactory" only after JSON + `?properties` readback match.
- Pin only to a verified prior version, else deny. Approve = recommendation; no Curation waiver is issued. No dependency changed.
- Allowlist fields, render as text, no transcripts or raw audio stored, redact logs + fixtures, never build shell commands from event strings.
- Scoped token: deploy + read on `voice-decisions` only, no delete/overwrite.
- Persist sanitized contracts in CONTRACTS.md so they survive /clear.

## Stack
Node 24 + TS, express, zod, vitest, SQLite (node:sqlite or better-sqlite3). Two listeners: `:8788` webhook (tunneled), `:8787` operator (localhost).

## Parallel split: Claude Code (CC) + Codex
Same repo `~/dev/voice-customs`. Separate branches, merge to main only at sync points.

| Owner | Dirs (write) | Reads |
|---|---|---|
| Phase 0 owner (CC) | `src/contracts/**`, CONTRACTS.md, scaffold | all |
| CC | `src/intake/**`, `src/decisions/**`, `src/db/**`, `fixtures/real/**`, `tests/intake/**`, `tests/decisions/**` | contracts |
| Codex | `src/voice/**`, `src/operator/**`, `public/**`, `fixtures/synthetic/**`, `tests/voice/**`, `tests/operator/**` | contracts |
| Integrator (CC) | `src/main.ts`, README, `scripts/**` | all |

Contract change = stop, note it in CONTRACTS.md "Change requests", owner of Phase 0 applies. Neither track edits the other's dirs.

### Contracts (src/contracts/)
- `BlockEvent` (sanitized): blockId, source, eventId, digest, pkg, version, repo, policies[{id,name,type,active,dryRun}], receivedAt, label: live|recorded.
- `DecisionPort`: listPending(op) · getBlock(op, blockId) · propose(op, sessionId, blockId, action, reason) -> Proposal{proposalId, action, target?, expiresAt} | Refusal · confirm(op, proposalId, csrf) -> {status: saved|refused|pending_upload|error, path?, readback?} · cancel(op, proposalId).
- action enum: deny | pin_previous | approve. reason <= 200 chars.
- `VoicePort`: start(op, blockId, sdpOffer) -> {sdpAnswer, sessionId} · end(sessionId).
- UI events (SSE `/events`): block.new, proposal.new, decision.saved, decision.refused, decision.pending_upload, voice.state.
- Fake implementations of both ports in `src/contracts/fakes.ts` so each track builds alone.

## Phases
| # | Owner | Phase | Model | Effort | Est h |
|---|---|---|---|---|---|
| 0 | CC | Inventory + scaffold + contracts + fakes | Sonnet 5.5 | medium | 1-1.5 |
| A1 | CC | Signed intake gate + real block capture | Opus 5.5 | high | 2-3 |
| A2 | CC | DecisionService + Artifactory + readback | Opus 5.5 | high | 4-5 |
| B1 | Codex | GPT-Live adapter (WebRTC + sideband + tool loop) vs fake DecisionPort | Codex default model | high | 3-4 |
| B2 | Codex | Operator app: auth, CSRF, origin, rate limit, buttons, fixture switch, SSE | Codex default model | high | 2-3 |
| S1 | CC | Integrate real ports, run review gates | Opus 5.5 | high | 1-2 |
| 4a | CC | Failure tests intake + persistence, rehearsal script | Sonnet 5.5 | medium | 1.5-2 |
| 4b | Codex | Failure tests voice + operator, recording checklist | Codex default model | medium | 1.5-2 |
| R | both | Cross-review: Codex reviews `src/intake`+`src/decisions`; CC reviews `src/voice`+`src/operator` | Codex high / Opus 5.5 high | | 0.5-1 |

Sync points: **S0** after Phase 0 (contracts merged, both tracks start). **S1** after A2 + B2 (merge, integrate). **S2** after 4a + 4b (cross-review, rehearse).
Agent-hours 12-16 (UNVERIFIED, assumes access exists). Wall clock ~8-10 with tracks in parallel.
If time runs short: labeled recorded fixture, verified Artifactory receipt, refusal path. Nothing else.

## Your manual steps
- Before A1: age-policy (immature package) block on curated npm remote, signed webhook to tunnel URL, scoped token.
- In A1: trigger the block with a harmless package, `--ignore-scripts`; confirm matching download audit event.
- Before demo: mic allowed, operator signed in, backup recording ready.

## Demo (150 s)
| Clock | Action | If it stalls |
|---|---|---|
| 0:00-0:15 | "An agent requests a package at 2 a.m. Curation blocks it. Who can say yes?" | Local recording paused at first block. |
| 0:15-0:35 | Request rehearsed package; show matching download block. | After 5 s, switch to "Recorded Curation event", source visible. |
| 0:35-1:05 | Ask "Which policy stopped this version?" | Ask once more; else text path. |
| 1:05-1:35 | "Pin previous." Confirm verified target on screen. Show saved JSON + properties. | No verified target -> "Deny". Storage fails -> "Local only" + recording. |
| 1:35-2:05 | Preloaded security fixture, new block-bound session. "Approve." Refused; block stays pending. | Same protected button. |
| 2:05-2:30 | "Curation still blocks the package. Artifactory holds our decision. No waiver was issued and no dependency changed." | Unsynced: "The decision is pending upload." |

## Deferred
SIP phone call, passkey step-up, Deepgram adapter (VoicePort keeps the swap open: Voice Agent API, one WebSocket, FunctionCallRequest), release diffs.

## Sources
- https://docs.jfrog.com/security/docs/curation-webhooks
- https://docs.jfrog.com/integrations/docs/webhook-event-types
- https://docs.jfrog.com/integrations/docs/predefined-webhooks
- https://docs.jfrog.com/security/docs/behavior-by-package
- https://docs.jfrog.com/security/docs/curated-packages-audit-events
- https://docs.jfrog.com/security/docs/manage-waivers
- https://docs.jfrog.com/artifactory/reference/deployArtifact
- https://docs.jfrog.com/artifactory/reference/getstorageitem
- https://docs.jfrog.com/artifactory/docs/jfrog-properties
- https://developers.openai.com/api/docs/guides/live.md
- https://developers.openai.com/api/docs/guides/live-delegation
- https://developers.openai.com/api/docs/guides/live-conversations
- https://developers.openai.com/api/reference/resources/live/methods/create
- https://developers.openai.com/api/docs/guides/voice-webrtc?api=live
- https://developers.openai.com/api/docs/guides/voice-server-controls
- https://developers.cloudflare.com/tunnel/concepts/
