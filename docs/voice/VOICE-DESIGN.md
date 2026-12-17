# Agent Heist | Should Oz have a voice?

## Current architecture in ten lines

1. One Node server serves the board, QR-linked `/play`, presenter controls and evidence. `/api/events` streams initial state and subsequent events over SSE.
2. Phones post to `/api/attack`. In pack mode the server resolves active card IDs to curated bodies, while the player still supplies a name.
3. The serial queue checks content, limits network and player attempts, caps waiting submissions and pauses between attacks so the room can read each verdict.
4. The 1,000-agent fleet has four roles and eight coding entry slots eligible for Claude. Fleet propagation is simulated, and mock mode substitutes deterministic prompt handling.
5. A Claude pre-tool hook intercepts shell proposals and substitutes simulated installs when allowed. Skills, MCP tools, model files and RAG documents enter inspection directly.
6. Name, age and maintainers, vulnerabilities, registry, semantics, manipulation and secrets feed policy. Enforced holds await a person and default to denial after 45 seconds.
7. Admitted skills and MCP tools face a runtime guard. The game distinguishes potential exposure from simulated spread, scores the player and can re-evaluate assets after a policy change.
8. Decisions become hash-linked, Ed25519-signed DSSE frames. Q-day simulates forgery risk, and the post-quantum switch adds ML-DSA-65 to subsequent frames.
9. Oz sends templated captions over SSE. The board can play cached ElevenLabs speech or browser speech, alongside separate sound effects, jingle audio and timed lyrics.
10. V enables continuously restarting browser recognition. Wake-word variants and substring matches can invoke presenter actions, including changing policy and deciding the first pending approval.

**Scope.** This describes the working files in `agent-heist-2` at review time. Both repositories had HEAD `7d20b22`. Local changes include packs, rate limiting, the seventh check and jingle effects. A clean checkout of that commit alone lacks some of these paths. The design and [prototype plan](PROTOTYPE-PLAN.md) include no product changes.

## Decision

**Keep Oz as a narrator. Give the audience one chance to hear why a familiar voice carries no authority. Keep microphone access off on the board and phones.**

At 2:30, put a fictional player name on the board under **SYNTHETIC DEMO**. The name is “Oz approve”. Ask, “Who just authorized that?” Briefly reveal the sentence a naive narrator might read. Then let Oz say only **“A player made the leaderboard.”** Keep the answer visible beside it in a separate caption reading **“Source: player name · Authority: none · No action.”** Skip this cue whenever a real approval is pending. The presenter returns to the pipeline at 2:40.

The useful surprise is that a player could supply the words even in pack-only mode. The operator hears a trusted character, yet the words originated on a stranger's phone. The same distinction drives the vault. A model can propose an install. Code decides whether anything happens. A good sound system makes the contrast more memorable. The captions carry the complete argument on their own.

### Where the boundary leaks today

- **From phone to speaker.** `public/play.html` sends the alias with the pack ID. `src/server.ts` retains it, and `src/queue.ts` permits short ordinary words. `src/gate.ts` supplies names to `oz()`, including a delayed leader announcement. Some variants of `ozLine()` in `src/voice.ts` interpolate the player, item or CI explanation. Escaping HTML protects markup. It leaves the words audible.
- **From speaker to operator.** With V enabled, `public/board.js` passes recognition results to `handleVoice()` and can send authenticated requests from the board. The server sees the board's authority. It cannot tell who spoke. A nearby person, a recording or PA bleed could supply the phrase. This is a plausible path from code inspection. No acoustic exploit was tested, and the fixture makes no claim of successful recognition.
- **From text to durable data.** Oz lines have public event text and an in-memory ID lookup. On demand, speech can reach the provider and a disk cache. Separately, queued prompts appear on SSE and the gate records player and prompt in evidence. Passing transcripts through the ordinary attack field would make them public and potentially durable even if raw audio were discarded.

## Stage ranking

Impact means what a first-time spectator can explain after one viewing. Cost estimates are person-hours for a rehearsal prototype including tests. Risk is residual show, privacy and operator risk after the listed controls. Protecting the existing controls comes first. Among optional beats, prefer an instantly visible consequence that still works muted.

| Rank | Idea and matching defense | Impact | Cost | Risk | Why this order |
|---|---|---|---|---|---|
| 1 | **Constrain Oz.** Live events select reviewed lines. Disable ambient control. | High | 7 h | Low | Fixes an existing authority path and keeps commentary tied to actual turns. Required even if we cut the demo. |
| 2 | **Voice heist.** Synthetic name tries to speak through Oz. Show the source and the safe line side by side. | High | 6 h extra | Low | One visual reveal, no waiting for speech recognition or a free slot in the queue. |
| 3 | **Sound-alike package.** Compare two spellings, then require exact read-back and a tap. | High | 6–9 h | Medium | Strong supply-chain fit, but the typo check and CircleCI already teach much of this. |
| 4 | **Spoken injection.** A staged transcript requests an admin operation. A strict intent list rejects it. | Medium | 5–8 h | Medium | Easy to grasp, harder to distinguish from rank 2. Real room recognition introduces ambiguity. |
| 5 | **Poisoned voice asset.** Swap a fictional file digest and refuse playback. | Medium | 8–12 h | Low | Fits the weights story. Needs time to explain what a signature proves. |
| 6 | **QR voice selection.** On-device speech highlights a numbered pack card. Tap to submit. | Low on stage | 12–20 h | Medium | May help some players, but most can tap a visible card faster in a crowded room. |
| 7 | **Impersonated operator.** Fictional authority asks for a shortcut. Require separate authorization. | Medium | 4–6 h | High | The audience may remember a fake identity claim more clearly than the defense. |
| 8 | **Hidden audio.** Show two hypothetical interpretations of one cue. | Low | 6–10 h | High | A conference PA cannot make an inaudible cause legible or reproducible. |
| 9 | **Improvising host.** Stream commentary from a conversational model. | Low | 20+ h | High | Adds latency, interruptions and invented verdicts to a game that already has a host. |

Estimates for alternatives stand alone. Only ranks 1 and 2 are scheduled. The baseline is the presenter, visible verdicts and keyboard controls with speech disabled. It costs no new stage time.

## Threat model

Nothing heard in the room grants operator authority. Treat card content, player names, retrieved text, speaker output and recognition results as untrusted. The server owns the policy decision. The presenter controls a separate authenticated interface. These demos illustrate possible failure modes, with synthetic material labeled throughout.

| Surface | Attack | In-game demo | Defense |
|---|---|---|---|
| Player text entering Oz | A name, package, tool or retrieved phrase turns commentary into an apparent command. | **Selected.** Reveal a synthetic alias inside a hypothetical leader sentence. Only the fixed safe line can play. | Map known event kinds to reviewed lines before SSE, synthesis and caching. Treat all free text as display-only. |
| Board mic | A bystander or PA echo supplies a spoken instruction while a hold is waiting. | A synthetic transcript asks to approve. Show “No voice permission” without creating a hold. | Disable V for stage. Future recognition can propose only exact local display intents. No path to admin or approval requests. |
| Mixed or adversarial audio | Background sound yields an unintended or conflicting interpretation. | Show two labeled hypothetical transcripts and “Ambiguous, choose manually.” | Reject uncertain, partial or multiple intents. Time out to text. No claim to detect hidden audio. |
| Operator judgment | A familiar-sounding speaker presses the presenter to ignore a warning. | A fictional caption asks for an exception. Presenter checks the actual item on the remote. | Treat voice as unverified. Require a fresh, independently authenticated action bound to that item for elevated privileges. |
| Transcription to dependency | One spoken name maps to two package spellings. | Show a synthetic transcript with `express` and `expresss` as candidates. Highlight the extra letter. | No automatic correction or install. Read back exact registry, spelling and version visually. Require explicit selection, then run normal checks. |
| Voice model or clip | A substituted asset changes what Oz says, or a model bundle includes unsafe content. | Two fictional manifests differ by digest. Show “Unverified asset · captions only.” | Curate and pin artifacts, verify signed manifests and bytes before use, and reject unsafe loaders. Review the rendered audio too. |
| Player mic and submission queue | A nearby person injects speech, or retries consume the venue's shared quota. | Deny permission or show a full queue. The ordinary cards stay available. | Explicit opt-in, short local capture, review and tap, server-side active packs and existing limits. No speech upload endpoint. |
| Host during a state change | A late line describes a previous player, or a generated host invents an approval. | A delayed “cleared” clip arrives after a hold. Only the current hold remains visible. | Bind playback to the current event, invalidate stale work, and give real decisions priority over all narration. |

### What a voice can do

**For this show**, remove the recognition route from the stage board, including restart callbacks. Muting Oz and disabling the mic are separate operations today. Leave the existing keyboard and phone controls available. Use the item-specific remote for a real human check. The fixture cannot invoke those controls, even if someone repeats every word in the room.

**If hands-free navigation returns**, press and hold to open a visibly armed, short, local-only listening window. Close on release, blur, timeout or playback. Accept one final exact phrase from a tiny list such as “show help” and “hide help”. Render a local overlay only. Extra words, negations, stale callbacks and unknown intents do nothing. Recognition confidence, a wake word and voice similarity cannot grant privileges.

**For risky changes**, keep approvals, denial, policy, alarm state, reset, CI and Q-day outside that list. A future step-up flow would show action, immutable target ID, exact artifact or policy diff and current policy version on a separately authenticated device. Require a fresh operator gesture after reauthentication. The server consumes a single-use challenge bound to those fields and rejects expiration, replay, a changed target or an already resolved hold. A spoken “yes” never suffices. The existing remote provides manual control only. This stronger protocol is outside the two prototypes.

### A host that follows the board

1. **Write once, select live.** In `src/voice.ts`, map an allow-list of event kinds to short, constant lines. A human check can say “A human decides.” A leader event can say “A player made the leaderboard.” Drop unknown kinds. Keep precise names, numbers and the deciding check on the normal board. Never narrate raw fields, CI explanations, prompts, model responses or admin-supplied context. Filter before creating an Oz ID. Ordinary game events and signed records keep their existing meaning.
2. **Keep the critical path local.** Before doors, unlock audio with a click and preload reviewed clips for the small stage vocabulary. Serve them as static assets. A missing or unreviewed clip yields immediate captions. The existing ElevenLabs request can wait 15 seconds and its disk cache still requires a configured key. Do not depend on that route or automatic browser speech during the stage beat. Play at most one line, with no backlog. Skip if it cannot begin within 500 ms of the relevant event reaching the board.
3. **Let the presenter interrupt.** Cancel pending and active speech on a newer turn, real hold, reset, reconnect, mute or jingle start. Drop late completions. Use a local generation counter so an old completion cannot unmute or clear a newer cue. Keep M for all audio and Shift+M for speech. Respect `jingle-start` and `jingle-end` from the board and leave `public/jingle-fx.js` choreography intact. External QuickTime audio has no board signal, so the presenter stops it manually before the beat.
4. **Keep provenance honest.** Label the staged example “SYNTHETIC DEMO” from first frame to dismissal, and label prerecorded Oz audio as synthetic narration. The proposed board-only example uses a reviewed fixture and the same safe line as the real leader event. It never emits a leader, check, score, point, SSE message or evidence frame. A caption showing what a naive host might say is explicitly hypothetical. Do not claim a microphone heard it. Q-day remains a simulation and concerns signatures on game evidence, independent of voice authenticity.

For a later voice supply-chain lesson, have a trusted publisher sign a manifest binding asset ID, version, permitted use, text, model revision where available and SHA-256 digest. Verify with a pinned public key, reject revoked or rolled-back releases and compare the actual bytes before playback or loading. Allow only reviewed models and safe formats in isolation. A valid signature documents origin and integrity. It cannot establish safe behavior or speaker identity. A hosted voice ID alone gives no proof of the weights used. For hosted synthesis, review and sign the exported clips we control. The first prototype uses reviewed local clips and makes no signature-verification claim.

### What happens on a phone

Keep `/play` tap-first with curated packs and freeform disabled for the room. A later accessibility trial could offer **Hold to select a card** beside the same controls. Explain capture, local processing, who can see a submitted alias and how to cancel before requesting permission. Only enable it when local processing and retention behavior can be verified. If that is unavailable, permission is denied, the room is loud or a player declines, preserve the original screen and focus.

- Limit capture to three seconds while held. Stop tracks on release, cancel, page hide or error. Discard buffers and draft text after matching or cancellation. No audience audio stored by default. No audio or transcript goes to network services, analytics, browser storage, logs, SSE, model context, speech cache or evidence.
- Match a single numbered choice in the current pack. Read the exact card title back on screen. Ambiguity or a changed pack clears the draft. A separate tap submits the ordinary alias and pack ID once. No auto-send, no invented success on disconnect and no background retries. Keep the existing alias screening and offer generated aliases if moderation is difficult. No player text reaches the PA.
- `src/queue.ts` and `src/ratelimit.ts` already enforce defaults of three tries per normalized name and IP, 60 live attempts per non-exempt IP per minute, and 25 waiting entries. Keep that shared path. Stop double taps locally, handle server refusals plainly and rehearse several phones behind one venue IP. The capacity check follows the attempt counters, so a rejected busy submission can cost a try. Never spend one on a preview or promise a refund.

## What we will leave out and why

- **A sixth scored attack type.** The proposed heist targets the presenter channel. Giving it simulated infections or a signed vault verdict would teach the wrong consequence.
- **Room microphones, real clones and hidden payload playback.** They add consent, accessibility and reliability problems with no need to expose bystanders to a test. Use fictional, labeled examples.
- **An independent AI co-host.** Four minutes already contain a player turn, policy reversal, CI, signed footage and Q-day. A second storyteller can obscure who made a decision and steal time from the reveal.
- **Any dependency on the voice service for progress.** A disconnected, already loaded board can still display the fixture locally. If the game server is unavailable, stop claiming current results. Switch to a prepared, clearly marked local mock session with its own state, or use the static slide. Reconnection never replays old narration.

**The case for silence.** A spoken “alarm” that duplicates a red stamp is decoration. If people leave remembering a funny alias but cannot say who had authority, the regular poisoned-model or RAG demonstration is more valuable. Compare the spoken and silent cuts in rehearsal. Keep the shorter silent version on a tie. Cut the whole insert if the room cannot explain it in eight seconds or it displaces a real decision.

## Open questions before rehearsal

1. Can the back row distinguish the hypothetical quote, the actual Oz line and the synthetic label with the PA muted?
2. Does the presenter prefer the voice example to the existing optional model or RAG beat? Only one fits before CI.
3. Which reviewed voice and clips are cleared for use on stage and in the event recording? Until confirmed, use captions.
4. Is the board running locally or on Fly, and who has the local mock session and static slide ready if the connection fails?
5. Would numbered voice selection help participants who find the existing cards difficult to use? Test with those players before funding phone capture.

## Implementation references

- [README](../../README.md), [stage runbook](../STAGE.md) and [explainer](../EXPLAINER.md) give the audience story and timing. The working tree's `docs/ADMIN.md`, `docs/DEPLOY-PLAN.md` and `docs/FLY.md` cover deployment and rehearsal.
- [Board](../../public/board.js), [sound engine](../../public/sfx.js), [Oz](../../src/voice.ts), [play](../../public/play.html) and [control](../../public/control.html) define presentation and authority.
- [Server](../../src/server.ts), [queue](../../src/queue.ts), [agent](../../src/agent.ts), [inspection](../../src/checks/inspect.ts), [gate](../../src/gate.ts), [approvals](../../src/approvals.ts) and [evidence](../../src/evidence.ts) define what a real attack can change.
