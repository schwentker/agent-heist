# Claude Code prompts v2
Repo ~/dev/voice-customs. /clear between phases; each phase starts by reading CONTRACTS.md and ends with a commit. Codex runs codex-prompts.md in parallel after S0.

## Phase 0 · Sonnet 5.5 · medium · branch main
```
No feature code. 1) Inventory, table item|status|evidence, print no secrets: jf configured; Curation entitled; curated npm remote; generic repo voice-decisions + token can deploy/read, not delete; OPENAI_API_KEY project has gpt-live-1.1 + a backend model for Responses delegation; Node 24; cloudflared. 2) Scaffold Node 24 TS: express, zod, vitest, SQLite. 3) Write src/contracts/*.ts + src/contracts/fakes.ts + CONTRACTS.md exactly per plan.md "Contracts" and file-ownership table. Tests compile against fakes. Commit, tag s0. Stop on any FAIL with what I must do.
```

## A1 · Opus 5.5 · high · branch cc/intake
```
Read plan.md Rules, CONTRACTS.md, https://docs.jfrog.com/security/docs/curation-webhooks, https://docs.jfrog.com/integrations/docs/predefined-webhooks. Write only src/intake/**, src/db/**, fixtures/real/**, tests/intake/**.
Webhook listener on :8788 only. Signed HMAC-SHA256 mode only; bounded raw body; verify before parse; timingSafeEqual on equal lengths; reject X-JFrog-Event-Auth. zod on documented fields (package_name, package_version, curated_repository_name, username, reason, policies[], event_id) then map to BlockEvent. Require active blocking policy; ignore dry runs; quarantine malformed. Durable dedupe source+event_id+digest; same id different body -> quarantine. Drop username/email/URLs from stored event.
Then stop and ask me to trigger a harmless age-policy block (--ignore-scripts). Save sanitized copy to fixtures/real/, re-signed with TEST key. Confirm matching download audit event.
Tests: bad MAC + fallback header, 1-byte whitespace change, restart replay, same-id/different-body, unknown/renamed/mixed policy, dry-run-only, missing origin, Vulns example. Green, commit.
```

## A2 · Opus 5.5 · high · branch cc/intake
```
Read CONTRACTS.md, https://docs.jfrog.com/artifactory/reference/deployArtifact, https://docs.jfrog.com/artifactory/reference/getstorageitem, https://docs.jfrog.com/artifactory/docs/jfrog-properties. Write only src/decisions/**, src/db/**, tests/decisions/**. Implement DecisionPort.
Risk from trusted config of reviewed policy IDs; fail closed. Proposals bound to operator+session+block, expire, single use; stale/cancelled rejected. Approve on non-low risk -> Refusal, block stays pending, refusal logged separately, no artifact. pin_previous only to a verified prior version (Artifactory package versions), else refuse.
confirm: atomic SQLite claim per block, then freeze bytes, PUT voice-decisions/{UTC yyyy-mm-dd}/{blockId}.json with fixed encoded property keys, then GET content + ?properties; saved only if match. Unknown outcome -> pending_upload, reconcile by readback before any retry.
Tests: two-tab race, voice vs text race, lost response after success, restart across midnight, scoped npm name, multiple policy IDs, excess args, long reason. Green, commit.
```

## S1 · Opus 5.5 · high · branch main
```
Merge cc/intake and codex/voice (resolve only src/main.ts). Write src/main.ts wiring real DecisionPort + gptLive VoicePort; :8788 webhook, :8787 operator localhost. Run all tests + plan.md review gates; list failures by owner dir, fix only CC dirs, write the rest to CONTRACTS.md "For Codex". Commit, tag s1.
```

## 4a · Sonnet 5.5 · medium · branch main
```
Write scripts/replay.ts (POST signed fixture, label recorded), scripts/reset.ts (fresh demo namespace), scripts/demo.md from plan.md Demo table with exact commands + tunnel steps (tunnel :8788 only). Add missing intake/persistence failure tests. No new features. Commit.
```

## R · Opus 5.5 · high (after 4b)
```
Review only src/voice/** and src/operator/** against plan.md Rules and CONTRACTS.md. Don't edit. Output: severity | file:line | issue | fix <=15 words.
```
