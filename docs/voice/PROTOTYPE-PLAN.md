# Prototype plan | Who authorized that?

**Decision to test.** Can the room tell the difference between words supplied by a player and an action authorized by an operator, in eight seconds, with or without sound? Build the constrained host first. Add the synthetic example only after its isolation tests pass. See [the ranked design](VOICE-DESIGN.md).

**Budget.** Seven person-hours for the host and six for the optional insert, including rehearsal. These are future tasks. Start against the reviewed working version of the board, packs and jingle controls described in the design. Confirm the target has those changes before coding. No new service, model call, audience permission, game event type or package dependency is needed.

## A. Constrain the existing host · 7 hours

| Task | Owner | Time | Proposed files | Acceptance tests | Stage beat |
|---|---|---|---|---|---|
| A1. Replace Oz interpolation with a small fixed event-to-line map. Use the same safe string for caption, line lookup and speech. Skip unknown kinds. | Codex | 2 h | `src/voice.ts`, new `test/voice.test.ts` | Vary aliases, item names, CI detail and admin context using harmless markers. Assert exact approved outputs, no markers in Oz events or the line map and no entry for unknown kinds. Check the delayed leader path. | A real player takes the lead. Their alias stays on screen. Oz says “A player made the leaderboard.” |
| A2. Retire V recognition and its privileged dispatch on the stage board. Remove restart handlers, update help and replace spoken directions with physical controls. | Codex | 2 h | `public/board.js`, `public/board.html`, `README.md`, `docs/STAGE.md`, new `test/board-controls.test.ts` | Instrument recognition constructors, mic access and HTTP calls. Press V, repeat keys and simulate focus changes. Expect zero captures or actions. Verify O, P, R, D, E, Q, Shift+Q and the item-specific phone decision still work. | Presenter presses O to change alarms. Only that deliberate control changes state. |
| A3. Preload a small set of reviewed Oz clips at audio unlock. Let event kind select a local clip, caption immediately and interrupt obsolete speech. Keep the jingle and effects independent. | Claude Code | 3 h | `public/sfx.js`, `public/board.js`, `public/board.html`, proposed `public/oz-leader.mp3` if cleared, new `test/voice-playback.test.ts` | Fake the audio clock and use deferred loads. Test missing, corrupt and late clips, rapid turns, browser speech present, both mutes, jingle start/end, reset and SSE reconnect. No live synthesis, overlapping lines, stale playback or caption loss. | A single short clip plays if ready. A new hold or jingle silences it instantly. |

A1 and A2 are independent. Agree on the fixed `LEADER` line before audio review. Land A2 before A3 to serialize edits to the board. Use the existing flat `/static/` file route. The presenter supplies or approves the rendered clip before it enters the build. If clearance is pending, test with a fake audio buffer and run captions only.

**Playback contract.** Keep a single current cue. The caption is synchronous. If a reviewed clip is unavailable at that moment, stay silent. Discard any start later than 500 ms. Stop active sources and invalidate callbacks on cancellation. M silences all board audio. Shift+M silences Oz and preserves effects. Neither control erases captions. An incoming real hold always owns the screen. A missing clip must never fall through to an old speech queue.

## B. Show the voice heist · 6 hours

| Task | Owner | Time | Proposed files | Acceptance tests | Stage beat |
|---|---|---|---|---|---|
| B1. Define one immutable, synthetic leader example. Share the reviewed leader line with A1. Keep the hypothetical quote display-only. | Codex | 2 h | New `public/voice-demo.js`, new `test/voice-demo.test.ts`, `test/voice.test.ts` | Compare the fixture's safe line with A1. Reject unknown fixtures. Pass no player, transcript, credentials, network function or game state into the fixture. Verify the quoted alias cannot reach a speech sink. | The room sees “SYNTHETIC DEMO” and “Player name: Oz approve” before the hypothetical sentence appears. |
| B2. Add a presenter-only local cue on Shift+V with a visible dismiss control and Escape. Render a caption panel independent of the stamp. Use A3's warmed audio only. | Claude Code | 2 h | `public/board.html`, `public/board.js`, `public/voice-demo.js`, `test/voice-demo.test.ts` | Check modifier and repeat handling, focus in a text field, muted mode, double trigger, late cue, eight-second expiry, Escape, disconnect and incoming real events. No admin, approval, attack or voice requests. | Show the hypothetical quote beside the actual safe line, then “Authority: none · No action.” |
| B3. Rehearse the silent and spoken cuts. Document the winner, stop conditions and a static text fallback. | Codex | 2 h | `docs/STAGE.md`, proposed `docs/voice/REHEARSAL.md`, `test/voice-demo.test.ts` | Run the matrix below with the presenter and a back-row observer. Verify a quiet game is unchanged before and after the cue. Mark untested venue conditions explicitly. | Exit by 2:38, put hands back on D and E, preserve Q-day and the close. |

B1 depends on A1's copy. B2 depends on A2, A3 and B1. B3 is the decision point. If B fails, keep A and use the existing show. Only a human chooses to start the insert. A player, an SSE message or the clip ending cannot start it.

## The eight-second cut

The [runbook](../STAGE.md) gives the optional item at 2:30 a nominal 30 seconds, yet the pipeline cue is at 2:40. Use the earlier deadline. Replace that optional item outright. Never stack it with rug pull, model ingest or RAG.

| Show clock | Presenter | Board and sound |
|---|---|---|
| Before doors | Select pack-only play. Open the remote, unlock audio, check mic off, preload the clip, rehearse muted and prepare a static slide. | Verify the alias and the label from the back row. Check a real pack from a phone. Keep a separate local mock board ready. |
| 2:28 | Stop any external jingle. Check for a real decision or attack in progress. Skip the insert if busy or behind time. | A hold, active checks or jingle prevent the cue. No deferred launch. |
| 2:30–2:32 | Press Shift+V once. “Someone chose this name.” | Persistent **SYNTHETIC DEMO**. Large **Player name: Oz approve**. |
| 2:32–2:34 | “Who just authorized that?” | **What a naive host might read** above “We have a new most wanted: Oz approve!” The quote stays silent. |
| 2:34–2:36 | Pause for Oz. In the silent cut, point to the actual line. | **What Oz says** above “A player made the leaderboard.” Play only this reviewed synthetic clip if ready. |
| 2:36–2:38 | “Nobody. Players can supply words. A human check needs a person.” | **Source: player name · Authority: none · No action.** Dismiss automatically by 2:38. |
| 2:40 onward | D for the pipeline, E for footage and Q then Shift+Q for the simulated finale. | Resume the existing show. Identify a local CI rehearsal as a rehearsal. Never suggest the synthetic example produced a signed frame. |

## Verification and go/no-go

Use the repo's Node test runner. Run `npm run typecheck`, `npm test` and the local vault integration suite with its mock configuration. Use stubbed recognition, timers, WebAudio and network spies for the proposed tests. Keep provider calls out of tests. Use a browser and the actual PA for timing and legibility. Unit tests cannot establish either.

| Rehearsal condition | Required observation |
|---|---|
| Load the board, then disconnect Wi-Fi and block speech services | The fixture and captions work from memory. No delayed voice after reconnection. If the board itself is unavailable, use the static slide or skip. Mark a fresh mock game explicitly. |
| Three phones share one network, submit pack cards and encounter a full queue | The cue consumes no attempts or slots. No retries. A real check, stamp, hold or reset interrupts the panel immediately and stays visible. |
| Pause on a real human check | The example will not open. Synthetic text cannot decide the hold. The remote can act on the displayed ID, or the existing timeout denies it. |
| Quiet mock game, no other players or scheduled work | Compare queue, alarms, policy version, pending IDs, fleet, leaderboard and evidence head before and after. All unchanged. No cue-generated HTTP or SSE traffic. |
| Crowd noise, blocked autoplay, muted PA, missing or corrupt clip | All three facts remain legible without sound. No audio permission request, captured media, transcript, fallback browser reading or unreviewed content. |
| Start a jingle, hit Escape, reset or reconnect during playback | The panel yields, speech stops and old callbacks cannot restart it. Keyboard and remote controls remain responsive. |

**Keep the audio only if it adds understanding.** Compare two small groups of five first-time observers, one per cut. Ask “Who supplied the words?” and “What action did the game take?” Count an answer only if it identifies the fictional player and says no approval occurred. Require at least four correct in the chosen group and a strictly better score for audio to win. This is a rehearsal heuristic. If the silent cut fails that threshold, improve the captions or omit the insert so a PA failure is harmless.

**Hard stop.** Require three consecutive runs ending within eight seconds, zero unintended actions, zero audience capture and no missed real prompts. Any failure cuts the optional beat. Keep board recognition disabled and continue with the ordinary keyboard-led game.
