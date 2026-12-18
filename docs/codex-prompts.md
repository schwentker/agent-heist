# Codex prompts v2
Repo ~/dev/voice-customs. Start after tag s0. Branch codex/voice. Each task: read plan.md Rules + CONTRACTS.md first; write only your dirs; build against src/contracts/fakes.ts; end with green tests + commit. Model: Codex default (UNVERIFIED which model your account picks).

## B1 · reasoning high
```
Write only src/voice/**, tests/voice/**. Implement VoicePort with GPT-Live. Read first, don't guess: https://developers.openai.com/api/docs/guides/live-delegation, https://developers.openai.com/api/reference/resources/live/methods/create, https://developers.openai.com/api/docs/guides/voice-webrtc?api=live, https://developers.openai.com/api/docs/guides/voice-server-controls, https://developers.openai.com/api/docs/guides/live-conversations.
POST /v1/live/sessions: gpt-live-1.1, transport.type=webrtc, explicit transport.sdp, session.delegation.responses.model from env, Responses tools get_block + propose_decision only, no parallel tool calls, omit audio.format. Return SDP promptly; attach sideband concurrently; gate on both.
Sideband alone executes: on response.event with response.output_item.done function_call, track delegation/response/call ids, dedupe ids, call DecisionPort, send function_call_output with call_id via response.item.create, then one response.create after all pending. Tool args trusted only for blockId bound to session; details fetched from DecisionPort, not model. After session.started send one session.commentary.append, delegation_id null. Appends <=500 tokens. Event strings quoted as data. No transcript or audio logged. end: session.close, await session.closed with timeout.
Tests with mocked WS: nested function item + empty completion, duplicate attach in 3 s, replayed call, wrong blockId, excess args. Commit.
```

## B2 · reasoning high
```
Write only src/operator/**, public/**, fixtures/synthetic/**, tests/operator/**. Operator app on 127.0.0.1:8787: local operator login, session cookie, origin check, CSRF token, rate limit. Routes: pending list, SSE /events, POST /voice/session (calls VoicePort), POST /propose, /confirm, /cancel (DecisionPort). Page: pending blocks as text only, Talk button (register media + data listeners before offer), proposal card with exact pkg/version/action/target and Confirm, refusal shown, pending_upload shown as "Local only, not synced". Source label live|recorded always visible; "Switch to recorded event" enabled 5 s after request. Synthetic fixtures signed with TEST key, clearly labeled. Tests: public origin rejected, missing CSRF, other operator's block, delayed confirm after cancel, mic denied, autoplay blocked. Commit.
```

## 4b · reasoning medium (after s1)
```
Read CONTRACTS.md "For Codex"; fix those in your dirs. Add voice/operator failure tests from plan.md review gates (both readiness orders, longer outage). Write scripts/recording.md: backup recording checklist. Commit.
```

## R · reasoning high
```
Review only src/intake/** and src/decisions/** against plan.md Rules and CONTRACTS.md. Don't edit. Output: severity | file:line | issue | fix <=15 words.
```
