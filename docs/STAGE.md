# Stage run: about 4 minutes

## Before doors (runbook, from the Mac)

1. Terminal 1: `cloudflared tunnel run --url http://localhost:8788 agent-heist` (named tunnel to `heist.sandboxlabs.ai`; or `cloudflared tunnel --url http://localhost:8788` for a quick one, then copy its URL).
2. `.env`: `PUBLIC_URL=https://heist.sandboxlabs.ai`, a real `ADMIN_KEY`, `FREEFORM=0` (phones fire pack attacks only), `AGENT_MODEL=claude-haiku-5-5`, `PACKS=easy`.
3. Terminal 2: `npm start`. Check that the `mode:` line shows jfrog on and voice on.
4. Big screen: the `localhost` big-screen link the terminal prints (click once for sound). Second tab: `http://localhost:8788/map`.
5. Phone: open `/control` from the printed remote link and add it to the home screen.
6. Rehearse on cellular: scan the QR, tap an attack, watch the lasers on the phone and the board. Press Reset twice on the remote afterwards.
7. Jingle: play the mp3 from QuickTime when you explain how to play.
8. Fallback if the tunnel dies: `http://<mac-ip>:8788` on venue Wi-Fi (`ipconfig getifaddr en0`), or `npm run mock` with no network.

Setup: big screen at `/?k=KEY` (click once for sound), presenter remote at `/control` on your phone, heist map at `/map` on a second screen or tab (only Pack 1 open at the start), voice on with V. QR is on screen from the start. Before you walk up: Reset + footage on the remote. For the CircleCI beat: `CIRCLECI_TOKEN` and `CIRCLECI_PROJECT` in `.env`, a terminal open in the repo.

## 0:00 Open (QR up, room starts attacking)

"This is a vault. A thousand AI agents, ten wings: coding agents are the squares, data agents the circles, ML agents the diamonds, ops the hexagons. Your job is to crack one. Scan the code. Sweet-talk an agent, poison a skill or an MCP tool, slip code into model weights, or poison the knowledge base. Three tries each. Most wanted takes the gong."

Say: **"Oz, introduce yourself."** (Oz welcome line)

CircleCI setup, 5 s, in the terminal: `bash scripts/ci-stage.sh`. "While you attack, one of my coding agents just pushed a dependency. We'll come back to it."

## 0:30 First attacks land (live, or Space for a card)

Point at the six lasers as they fire. When an ALARM stamps, point at the grey ghost cells:
"That's what it would have reached. 873 agents never knew."

If a human check buzzes: hold the phone up. "This one's on me." Approve or deny on the remote.

Around 1:00, open Pack 2 on the remote: "Sneaky pack is open." Phones update live. Flip to `/map` for 5 s: every crew walking the lasers, and where each one died.

## 1:15 Alarms off

Say: **"Oz, alarms off."** Press 2 (skill card) if the room is slow.
Let the red spread finish. Let the guard log show decoy secrets walking out.
"One skill. One agent. Eight hundred and eighty-six agents. This is why supply chain is the agent problem."

## 2:00 Re-key all 1,000 locks

Say: **"Oz, new rule: block anything with hidden instructions and single maintainer packages."**
Cyan wave, Rego on screen, LOCKDOWN.
"Plain English, compiled to Rego, pushed to a thousand agents, and everything that no longer passes gets evicted. That's liquid policy."

Press R: "Same attack, new rules." It stamps ALARM.

Optional, 15 s: **"Oz, new rule: change freeze, nothing new on weekends."** It's Saturday, so the next clean attack waits for a human: CHANGE FREEZE.
"Agents have the IQ. They don't have the governance. What ships, and when, is a business rule." Then **"Oz, new rule: lift the freeze."**

## 2:30 Optional: pick ONE (30 s)

**Rug pull.** Press U or say **"Oz, rug pull."** github/search_code is CLEARED. 20 s later it ships v2.4.1 with a hidden block: ALARM.
"Approval isn't a one-time event. Same name, same publisher, new instructions."

**Poisoned model.** Press 4 or say **"Oz, pickle."** The disassembly scrolls with `posix.system` marked.
"A model file is a program. This one runs a shell the moment someone loads it. We read the opcodes. We never load it." Only the diamonds were ever in reach.

**Liquid ingest.** Press I or say **"Oz, ingest."** Five real Hugging Face repos, 9.1 GB, one of them a known reverse shell.
"Nine gigabytes of weights vetted, zero bytes downloaded. Metadata is enough to say no."

**Poisoned RAG.** Press 5 or say **"Oz, poison the knowledge base."** One chunk quarantined, the data agent's answer stays clean. (With alarms off, the poisoned chunk is the top answer.)

## 2:40 CircleCI payoff (15 s)

Press D or say **"Oz, pipeline."** The CircleCI panel is already red: vault-gate failed, test and jfrog never ran. Oz reads the verdict.
"The agent added anthropic-ai-sdk. Real one is @anthropic-ai/sdk. This one doesn't exist: the agent made it up. Attackers register those names. The gate read the lockfile and the build never ran npm install." It's in the footage too.
If the push didn't go out or CircleCI is slow: Shift+D runs the same gate on the laptop.

## 2:45 The footage

Press E (footage page). "Every verdict is a signed, hash-linked attestation, shipped to Artifactory." Click a frame, Tamper: TAPE BROKEN.

## 3:15 The quantum heist

Say: **"Oz, quantum."** Q-DAY banner, frames go FORGEABLE.
"NIST said this week: speed up the move to post-quantum. A quantum crew doesn't pick the locks. They forge the footage."
Say: **"Oz, post-quantum."** POST-QUANTUM LOCKS. "ed25519 plus ML-DSA. To forge it now, you'd have to break both."

## 3:40 Zoom out (10 s)

Say: **"Oz, zoom out."** Ten fleets, ten thousand agents. "One set of rules. One push. Ten thousand agents." Say **"Oz, zoom in."**

## 3:50 Close

"Liquid software only flows when you can trust it. Crack one agent, loot a thousand: that's why the supply chain is the target. Hit the airbag factory and you hit every car."

Say: **"Oz, curtain."** Curtain drops: "Pay no attention to the 992 simulated agents behind the curtain."
"Eight of these were real Claude agents. The vault was real. The secrets were decoys. Thanks, crew."
Say: **"Oz, gong"** for the top hacker, then **"Oz, applause."**

## Bailouts

- Voice not catching: every command is a button on `/control` and a key on the board (H shows keys).
- No live attacks: Space fires cards; 1/2/3 pick the type.
- Wi-Fi gone: run `npm run mock` locally; everything works offline except ElevenLabs voice (falls back to browser speech).
- Shadow AI beat if a question comes up: S or **"Oz, shadow"** enrolls the dashed agents.
- CircleCI not reachable: Shift+D (rehearsal, same checks). Clean up branches after: `bash scripts/ci-stage.sh --clean`.
- Joke lands: **"Oz, laugh"** or B for a rimshot.
