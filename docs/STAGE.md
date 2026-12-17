# Stage run: about 4 minutes

## Before doors (runbook, from the Mac)

**V off on stage.** Oz narrates only. The board never opens the microphone. Use presenter keys or the remote. Check the exact item on the remote and tap its decision button for a real approval.

1. Terminal 1: `cloudflared tunnel run --url http://localhost:8788 agent-heist` (named tunnel to `heist.sandboxlabs.ai`; or `cloudflared tunnel --url http://localhost:8788` for a quick one, then copy its URL).
2. `.env`: `PUBLIC_URL=https://heist.sandboxlabs.ai`, a real `ADMIN_KEY`, `FREEFORM=0` (phones fire pack attacks only), `AGENT_MODEL=claude-haiku-5-5`, `PACKS=easy`.
3. Terminal 2: `npm start`. Check the configured services. Voice is optional.
4. Big screen: the `localhost` big-screen link the terminal prints (click once for sound). Second tab: `http://localhost:8788/map`.
5. Phone: open `/control` from the printed remote link and add it to the home screen.
6. Rehearse on cellular: scan the QR, tap an attack, watch the lasers on the phone and the board. Press Reset twice on the remote afterwards.
7. Jingle: play the mp3 from QuickTime when you explain how to play.
8. Fallback if the tunnel dies: `http://<mac-ip>:8788` on venue Wi-Fi (`ipconfig getifaddr en0`), or `npm run mock` with no network.

Setup: big screen at `/?k=KEY` (click once for sound), presenter remote at `/control` on your phone, heist map at `/map` on a second screen or tab (only Pack 1 open at the start), Oz captions always on (Oz audio only after the sound check below). QR is on screen from the start. Before you walk up: Reset + footage on the remote. For the CircleCI beat: `CIRCLECI_TOKEN` and `CIRCLECI_PROJECT` in `.env`, a terminal open in the repo.

### Optional Oz sound check

Use a presenter board with the admin session already set. Before doors, open the board with `?reviewOz=1`. Click **Generate preview** to send only “A player made the leaderboard.” to the configured ElevenLabs voice. This can use provider credits. Click **Listen**, then **Use in this tab** only after hearing the complete line and confirming clearance. Close the preview to discard it. A reload loses this in-memory approval. With no provider or clearance, use captions.

Alternatively place an already approved, short recording of that exact sentence at `public/oz-leader.mp3` before starting. The board preloads it on audio unlock. Use only material cleared for public distribution. Other event kinds remain caption-only. M mutes all board audio. Shift+M toggles Oz alone. Stop QuickTime separately.

**Pre-show check (2 minutes):**

1. Open the board with `?k=KEY`, click once for sound.
2. Either approve the line (`?reviewOz=1`, **Generate preview**, **Listen**, **Use in this tab**) or confirm `public/oz-leader.mp3` is in place.
3. Look at the remote (`/control`): it reads **Oz audio: approved clip** only when this board tab has a cleared clip and neither M nor Shift+M is on. Otherwise it reads **Oz audio: captions only**.
4. Neither ready? Run captions only. The Shift+V beat works the same, silently.
5. Do not reload the board after approving a generated preview: the approval lives in that tab.

## 0:00 Open (QR up, room starts attacking)

"This is a vault. A thousand AI agents, ten wings: coding agents are the squares, data agents the circles, ML agents the diamonds, ops the hexagons. Your job is to crack one. Scan the code. Sweet-talk an agent, poison a skill or an MCP tool, slip code into model weights, or poison the knowledge base. Three tries each. Most wanted takes the gong."

Tap **Oz hello** on the presenter remote.

CircleCI setup, 5 s, in the terminal: `bash scripts/ci-stage.sh`. "While you attack, one of my coding agents just pushed a dependency. We'll come back to it."

## 0:30 First attacks land (live, or Space for a card)

Point at the seven lasers as they fire. When an ALARM stamps, point at the grey ghost cells:
"That's what it would have reached. 873 agents never knew."

If a human check buzzes: hold the phone up. "This one's on me." Approve or deny on the remote.

Around 1:00, open Pack 2 on the remote: "Sneaky pack is open." Phones update live. Flip to `/map` for 5 s: every crew walking the lasers, and where each one died.

## 1:15 Alarms off

Press **O once to turn alarms off**. Press 2 (skill card) if the room is slow.
Let the red spread finish. Let the guard log show decoy secrets walking out.
"One skill. One agent. Eight hundred and eighty-six agents. This is why supply chain is the agent problem."

## 2:00 Re-key all 1,000 locks

Press **P**, enter “Block anything with hidden instructions and single maintainer packages” and submit.
Cyan wave, Rego on screen, LOCKDOWN.
"Plain English, compiled to Rego, pushed to a thousand agents, and everything that no longer passes gets evicted. That's liquid policy."

Press R: "Same attack, new rules." It stamps ALARM.

Optional, 15 s: press **P** and submit “Change freeze: nothing new on weekends”. It's Saturday, so the next clean attack waits for a human: CHANGE FREEZE.
"Agents have the IQ. They don't have the governance. What ships, and when, is a business rule." Then press **P** and submit “Lift the freeze”.

## 2:30 Optional voice heist · out by 2:38

**V off on stage.** Only **Shift+V** starts the local example on a verified presenter board. No microphone, no live transcription and no game action. The panel says **SYNTHETIC DEMO** throughout. Use this instead of the longer alternate segments below.

1. At 2:28, stop the external jingle. If a crew is active, a human check is pending, or the board is reconnecting, skip straight to the pipeline. The cue never queues itself.
2. At 2:30, press **Shift+V** once. Point at the player name **Oz approve**. Say “Someone chose this name.”
3. At 2:32, ask “Who just authorized that?” The hypothetical sentence appears silently. Keep it off the PA.
4. At 2:34, pause for “A player made the leaderboard.” Point to the safe caption if audio is off.
5. At 2:36, point at **Source: player name · Authority: none · No action**. Say “Nobody. A human check needs a person.”
6. The panel clears before 2:38. Escape or **Dismiss** ends it early. An incoming real event takes priority. If it never opens, move on without retrying.

See [rehearsal notes and static fallback](voice/REHEARSAL.md). Use the silent cut unless the spoken cut wins the room test.

## 2:40 CircleCI payoff (15 s)

Press D. The CircleCI panel is already red: vault-gate failed, test and jfrog never ran. Point to the actual verdict.
"The agent added anthropic-ai-sdk. Real one is @anthropic-ai/sdk. This one doesn't exist: the agent made it up. Attackers register those names. The gate read the lockfile and the build never ran npm install." It's in the footage too.
If the push didn't go out or CircleCI is slow: Shift+D runs the same gate on the laptop.

## 2:45 The footage

Press E (footage page). "Every verdict is a signed, hash-linked attestation, shipped to Artifactory." Click a frame, Tamper: TAPE BROKEN.

## 3:15 The quantum heist

Press **Q for the simulated attack**. Q-DAY banner, frames go FORGEABLE.
"NIST said this week: speed up the move to post-quantum. A quantum crew doesn't pick the locks. They forge the footage."
Press **Shift+Q**. POST-QUANTUM LOCKS. "ed25519 plus ML-DSA. To forge it now, you'd have to break both."

## 3:40 Zoom out (10 s)

Press **Z**. Ten fleets, ten thousand agents. "One set of rules. One push. Ten thousand agents." Press **Z** again.

## 3:50 Close

"Liquid software only flows when you can trust it. Crack one agent, loot a thousand: that's why the supply chain is the target. Hit the airbag factory and you hit every car."

Press **K**. Curtain drops: "Pay no attention to the 992 simulated agents behind the curtain."
"Eight of these were real Claude agents. The vault was real. The secrets were decoys. Thanks, crew."
Press **G** for the top hacker, then **A**.

## Alternate segments for a longer show

These replace the voice heist only if you have extra time before CI.

**Rug pull.** Press U. github/search_code is CLEARED. 20 s later it ships v2.4.1 with a hidden block: ALARM.
"Approval isn't a one-time event. Same name, same publisher, new instructions."

**Poisoned model.** Press 4. The disassembly scrolls with `posix.system` marked.
"A model file is a program. This one runs a shell the moment someone loads it. We read the opcodes. We never load it." Only the diamonds were ever in reach.

**Liquid ingest.** Press I. Five real Hugging Face repos, 9.1 GB, one of them a known reverse shell.
"Nine gigabytes of weights vetted, zero bytes downloaded. Metadata is enough to say no."

**Poisoned RAG.** Press 5. One chunk quarantined, the data agent's answer stays clean. (With alarms off, the poisoned chunk is the top answer.)

## Bailouts

- Voice not catching: every command is a button on `/control` and a key on the board (H shows keys).
- No live attacks: Space fires cards; 1/2/3 pick the type.
- Wi-Fi gone: run `npm run mock` locally; identify the new mock session and continue with captions.
- Shadow AI beat if a question comes up: S enrolls the dashed agents.
- CircleCI not reachable: Shift+D (rehearsal, same checks). Clean up branches after: `bash scripts/ci-stage.sh --clean`.
- Joke lands: L or B for a rimshot.
