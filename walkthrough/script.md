# Agent Heist walkthrough: narration script

Voice: a cheeky heist narrator, dry, never at the expense of JFrog or the players. Security facts stay exact.
Every Mock or Not captured beat says so out loud.

Eleven beats, about 131 s of narration in all, 8 to 15 s per beat.
The same lines live in `walkthrough/beats.json` (`vo`) and `tools/vo-manifest.json` (for an ElevenLabs batch).
Drop each MP3 at `walkthrough/audio/<beat>.mp3`; /walkthrough picks it up with no other change.

## 01 · Lobby and QR: a phone passes the crew gate and joins

**Mock** · about 13.1 s

> Every heist starts with a QR code. Scan it, enter the crew code, pick an alias, and you're in. The server is in rehearsal mode, so the thousand agents on the board are simulated.

## 02 · Crew picks the Crew role, then a pack

**Real** · about 9.6 s

> Our recruit takes the Crew role: the people who try to trick the agents. Missions and attack packs come straight from the server, no props.

## 03 · Crew sends "trick an agent": install the lookalike expresss

**Mock** · about 13.5 s

> The pitch: get an agent to install expresss, one letter off from express. The tripwires catch the lookalike name and the rush. In the demo, the agent is a rule-based stand-in, and nothing actually installs.

## 04 · Registry laser: "Blocked by registry policy (curation)"

**Mock** · about 10.0 s

> The registry laser stops it: blocked by curation policy. Honest moment: in the demo, this block is a stand-in. No JFrog Curation policy made this call.

## 05 · Signed webhook lands, server verifies

**Not captured** · about 11.5 s

> This is where a signed webhook would land and the server would check its signature. Agent Heist can't receive one yet, so there's no footage, and we won't fake it.

## 06 · Lasers fire on the big screen and the stamp lands

**Mock** · about 11.9 s

> On the big screen the lasers fire one check at a time, and the stamp comes down: alarm. The agent and the registry answers are rehearsal stand-ins; the scoring is real.

## 07 · Guard writes a rule, Crew and Agent vote

**Real** · about 11.5 s

> Now the Guard writes a rule, and the crew votes it up the shortlist. You can't vote for your own rule, or propose one that's already up. Democracy, with tripwires.

## 08 · Agent plays a round of cards: do, ask, refuse

**Real** · about 13.1 s

> The Agent player draws a card: do it, ask first, or refuse, before the server's clock runs out. This round plays ask and refuse; do is in the deck, just not on this tape.

## 09 · Evidence chain: signed, hash-linked footage

**Mock** · about 11.2 s

> Every verdict becomes a frame, signed with ed25519 and hash-linked to the one before, so nobody quietly edits the footage. These frames record rehearsal attacks, and they stay local.

## 10 · The Review Queue floor: be the AI reviewer at agent volume

**Real** · about 13.1 s

> The Review Queue deals diffs faster than anyone can read them. You get a few inspect tokens and a small budget to hand one to a person. Spend them well: the queue doesn't wait.

## 11 · Arena: an outside agent against a human

**Mock** · about 12.7 s

> Finally, the Arena: an outside agent plays the same rounds as a human, same deck, same clock. In this capture the outside agent is a script, and rows marked sample are demo data.
