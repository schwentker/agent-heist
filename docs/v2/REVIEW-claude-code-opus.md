# REVIEW-claude-code-opus

[fact+source] Model: Claude Opus 5.5 (`claude-opus-5-5`), Claude Code cloud session. Date: December 8, 2026 (PT). Effort: max (the thread asked for "as much effort as needed"; the prompt suggested high, with ultrathink for §§0, 2 and 5). Lead lens: game and learning design.

Inputs actually read:
- `docs/v2/00-brief.md`, `claude-code-opus.md`, `template.md`, `roadmap.md`, `figure-pack.md` (Mac copy at `~/dev/agent-heist/docs/v2/`; the uploaded brief, pack and prompt are identical).
- **`build-plan-v2.md`: NOT READ.** It is not in `docs/v2/`, the repo root, or project files. Codex's review links it at `/Users/andres/Downloads/build-plan-v2.md`, a folder this session can't open. Every "plan v2" point below is [inference] from the brief, the roadmap, `REVIEW.md` (Dec 8 rollout review) and the rollout prototype. I cite no plan section numbers.
- **Repo `schwentker/agent-heist`: unreachable on GitHub from this session (access denied).** Read the Mac working tree instead (HEAD `7d20b22` plus uncommitted edits): `README.md`, `REVIEW.md`, `src/fleet/fleet.ts`, `src/scoring.ts`, `src/voice.ts`, `src/gate.ts`, `src/evidence.ts`, `public/sfx.js`, `public/learn.html`, `data/packs.json`, `data/cards.json`, `docs/STAGE.md`, `Agent Heist - Narration and Gameplay Outline.md`.
- `~/dev/agent-heist-2/rollout/` (`scenario.js`, `app.js`, `map.js`): the rollout prototype.
- Repo `schwentker/ucp-flight-recorder` (cloned, HEAD `fd3e4e8`): `src/recorder/redaction.ts`, `src/journey/discovery-journey.ts`, `src/domain/destination.ts`, `src/domain/discovery.ts`.
- Report page https://openrouter.ai/state-of-ai/2026, only to spot-check pack quotes (§4). Every report number below is a pack quote with its label.
- `REVIEW-codex-astra.md`: header only (to find the plan). Not read further, so this review stays independent for the second pass.
- Security sources: cited per row in §§2b, 3, 4.

[opinion] Hours are my estimates against the brief's full six-room library, not plan v2's milestones. Codex owns the re-estimate.

## 0. Top 10 (ranked)

| # | Change | Section | Why | Hour impact (+/−) |
|---|---|---|---|---|
| 1 | [opinion] 40h slice = one heist round + Incident archive (2 cases) + a wanted wall (Vault-lite) in the foyer. Map Room becomes the round's board. Protocol stacks folds into the round's Plan phase. Almanac, Workshop and full Vault wait. | 1a, 2a | One room that teaches plus one wall that rewards closes the loop. A second room adds reading, not a loop. | −35h |
| 2 | [opinion] The round's two incidents are the two v1 patterns: Lowball Lola (host swap) at the canary, Echo Eddie (cache poisoning) at the regional wave. The prototype's redirected-profile rule becomes Lola's rematch variant. The stale AuthKit grant ships right after the slice. | 1c, 2a, 5 | [fact+source] `agent-heist-2/rollout/scenario.js:1` teaches a profile redirect and a stale grant; the brief's v1 patterns are cache poisoning and provider swap. [opinion] Three patterns in 10 minutes is too many. | +1h |
| 3 | [opinion] "Win one, lose one" Plan phase: place 2 of 4 locks. Two locks each stop one Trickster; Spend cap is popular and stops neither; Fast failover helps uptime but opens Lola's door. | 2c, 5 | Real trade-offs make defending tense. Most first-timers will catch one and lose one (productive failure), which feeds the loop. | +2h |
| 4 | [opinion] The Shadow is the ghost of your own lost run, frozen where you left the door open. Not generic "breach ghosts". | 2a, 6.2 | Personal, exact feedback. Reuses `src/gate.ts:131` `replayLast()`. | +2h |
| 5 | [opinion] Route each loss by `patternId` to its case, and pull forward the roadmap's "stop it with one defense card" in minimal form: pick one card, the case log re-runs and halts. | 2c, 6.1 | Without the fix step the archive teaches diagnosis but never hands over the card the round needs. | +2h |
| 6 | [opinion] 60-second stage cold open: Lola's bait, a crowd hand vote, an off-key hum, ink drains, a real CVE on the poster. | 6.4 | Demo night is decided in a minute; a quiet foyer won't win it. | +2h |
| 7 | [opinion] Prove learning: card states Seen, Studied, Proven, plus one embedded pre/post item per room (pull the roadmap's pre/post forward, minimal, no quiz screen). | 6.1 | Without it "teaches" is a claim. The rematch Plan phase is the post-check. | +4h |
| 8 | [opinion] Widen the archive rule to "real public case: breach or disclosed CVE", so Lola's case is CVE-2026-21852. | 1c, Q1 | [inference] I found no verified public breach where a router or provider swap sent traffic to a malicious host. | 0h |
| 9 | [opinion] Two speakers in the slice: Ada (the one mentor voice) and Turing (captions plus an earcon). Hamilton, Shannon and Hopper appear as plaques with verified quotes. Two Trickster tells replace per-shelf hums. | 1b, 6.2, Q3 | Eight characters in 10 minutes overloads a new player. [fact+source] Margaret Hamilton died Sep 30, 2026 (see 1b). | −5h |
| 10 | [opinion] Win condition by mode: solo clears the wanted wall, presenter holds the vault, multiplayer is team score plus a hold bonus. | 6.5, Q4 | Score-only can't say "you learned it"; one rule can't fit 5 minutes on stage and 30 minutes solo. | +1h |

Where I'd overrule plan v2 or the brief (not averaged):
- Slice rooms: Incident archive + wanted wall, not Protocol stacks + Incident archive. [inference] The roadmap's "Library rooms after Protocol stacks + Incident archive" implies that pair.
- First-round incidents: Lola and Eddie, not redirect and stale grant. [inference] From `rollout/scenario.js` and `REVIEW.md`.
- "breach ghosts = Shadow": the Shadow is your own run.
- "One mentor voice everywhere" with five speaking guides: two speakers in v1.
- "a real public breach": a real public case.
- Roadmap pull-forwards: embedded pre/post, and "stop it with one defense card" (minimal).
- Template storyboard "then one heist round": I add a rematch at 07:20 so minute 10 ends on a win, and the rematch is the post-check.
- Win condition "leaning score-only": by mode.
- Kept as decided: presenter-only input in the first round (the crowd votes by hand), open library, browser save, JSON maps, the AuthKit lesson's content.

## 1. Pressure test

### 1a Cut list (what, hours saved, what's lost)

| Cut from the 40h slice | Hours saved (est.) | What's lost |
|---|---:|---|
| Almanac room | 6 | The chart-timeline puzzle. Report quotes still appear on locks and posters. |
| Workshop room | 15 | Build-and-fix play and Hopper's room. [fact+source] `REVIEW.md` already defers "M16 workshop/editor (15h)". |
| Protocol stacks as its own room | 6 | The floor-map matching puzzle. Its lesson (each attack crosses one trust boundary) lives in the Plan phase sockets. |
| Map Room as its own room | 4 | Free exploration. It becomes the round's board. |
| Full Vault (replay browser, score history, trophy shelf) | 4 | History browsing. Kept: wanted wall, card shelf, your last Shadow. |
| Three more speaking guides | 3 | Cast breadth. Kept as plaques. |
| Per-shelf protocol hums | 2 | Ambient richness. Kept: two Trickster tells. |
| **Total** | **40** | |

[fact+source] Already outside the first 40h in `REVIEW.md`: QR audience play ("QR audience play starts at M7") and private replay sharing (M14).

My 40h slice budget [inference]:

| Block | Hours |
|---|---:|
| Round reducer on the shared core (reuse the `rollout/scenario.js` shape and `fleet.ts` seeding; golden-log tests) | 7 |
| Map Room board: fixed 2D schematic, two lanes, four lock cards, two sockets | 5 |
| Lola and Eddie: scripts, tells (sound + glyph + caption), one reaction token | 3 |
| Stamps, scoring by mode, Shadow replay | 4 |
| Incident archive: two cases, find-the-step, one-card re-run | 6 |
| Foyer and wanted wall, card states | 3 |
| Loss routing, embedded pre/post, browser save | 3 |
| Lines and captions (Ada voiced, Turing captioned) | 2 |
| Stage mode: cold open, hand-vote prompts | 2 |
| Offline deploy and two projector rehearsals | 5 |
| **Total** | **40** |

[inference] The Top 10 deltas sit inside these blocks.

### 1b Risks (risk | likelihood H/M/L | impact H/M/L | mitigation)

| Risk | L | I | Mitigation |
|---|---|---|---|
| [opinion] A calm ink-and-lamplight foyer mutes demo night. | H | H | Stage opens on Lola's bait (6.4). Solo opens on footprints and the wanted wall, not a tour. |
| [fact+source] The Dec 5 loop rewarded attacking: `src/scoring.ts:23` gives +150 for "GOT IN". [inference] Flipping the player to defender drops what that crowd enjoyed. | M | H | The crowd plays the Tricksters by hand vote; the presenter defends (Q5). |
| [inference] Cards read as if OpenRouter data shows attacks. [fact+source] Pack Gaps: "The report itself contains no security incidents." | M | H | Status line on every card: "Condition: Fig. X, on OpenRouter. Case: name + URL. Checked: date." |
| [inference] Players conflate two caches. Fig. III.5 is the model prompt cache; Ultralytics was a CI build cache. | H | M | Name the layer on every Eddie card. Case 1 = build cache; rematch variant = prompt cache. |
| [inference] Learning stays unmeasured. | H | M | Embedded pre/post (6.1) plus the roadmap's own metric, repeat-breach rate. |
| [fact+source] Margaret Hamilton died Sep 30, 2026 ([MIT release via HPCwire](https://www.hpcwire.com/off-the-wire/margaret-hamilton-computing-pioneer-who-led-software-development-for-the-apollo-program-dies-at-90/)). [fact+source] California's post-mortem publicity right lasts 70 years after death ([Cal. Civ. Code §3344.1](https://codes.findlaw.com/ca/civil-code/civ-sect-3344-1.html)). [inference] How its exemptions treat a game is unclear to me. Not legal advice. | M | H | v1 speakers: Ada and Turing, in-world lines only. Others as plaques with verified, cited quotes. Counsel before public release (Q3). |
| [opinion] One mentor voice for five guides sounds like one narrator doing impressions. | H | M | Ada is the voice. Others speak in captions with a signature earcon. |
| [inference] Audio-only tells fail on a muted projector and for deaf or hard-of-hearing players. | H | M | Every tell = sound + glyph + caption + motion. |
| [fact+source] The pack says its quotes are "meant to be verbatim", yet three drop context (§4 rows 6, 8, 9). | M | M | Fix those cards. CI check that card quotes match a pinned copy of the pack. |
| [inference] Score farming by replaying a known seed. | M | L | Card states award once; rematch seeds vary; points per pattern capped. |
| [opinion] A fictional host name collides with a real company. [fact+source] "Vellum" is an AI company ([YC](https://ycombinator.com/companies/vellum)). | M | H | Library-flavored fictional hosts, name-searched before shipping: Inkpot, Quillworks, Bindery, Lampwick. Lola's fake: "lnkpot" (lowercase L). Real labs appear only inside data quotes. |
| [inference] Case details drift (versions, CVSS, dates). | M | M | "Checked on" date per card; re-check before each event. |
| [opinion] "Win one, lose one" feels rigged. | M | M | Fair information: posters preview the tells, perfect play is possible, the Shadow shows exactly why, the rematch is one tap away. |
| [inference] Model calls, clocks or network inside the reducer break the Shadow and case re-runs. | M | H | Functional core, imperative shell; golden logs replay to the same hash (as `REVIEW.md` proposes). |

### 1c Contradictions inside plan v2 + brief

| # | Contradiction | Where | Resolution |
|---|---|---|---|
| 1 | [inference] Archive v1 is "find the step where a real public breach went wrong", but I found no verified public breach for v1 pattern 2, "router/provider swap to a malicious host". | Brief: Rooms, v1 patterns | Widen to "real public case" (Q1). Lola's case: CVE-2026-21852. |
| 2 | [fact+source] "open wanted posters" live in the Vault; the roadmap parks the Vault after v1. Posters have no home. | Brief, roadmap | Wanted wall (Vault-lite) ships in the slice. |
| 3 | [fact+source] "One mentor voice everywhere" vs five named guides; the roadmap parks "Mentor bot voice per room guide". | Brief: Guides | Ada voiced; others captioned with an earcon. |
| 4 | [fact+source] Guides vs rooms: Shannon has no room; Protocol stacks, Almanac and Vault have no guide; Hopper's Workshop is parked. | Brief: Rooms, Guides | Slice: Ada = foyer and wall, Turing = archive. Shannon gets the Signal room later (2a). |
| 5 | [fact+source] "Every pattern card cites its source" next to "cache poisoning (Fig. III.5)", while pack Gaps says figures are only "conditions that make an attack likely". | Brief vs pack | Cards cite the figure as condition and a case URL as source (6.11). |
| 6 | [inference] The presenter round teaches a redirected UCP profile and a stale AuthKit grant (`agent-heist-2/rollout/scenario.js:1`), not the v1 patterns. The AuthKit lesson is a plan call while "token replay after revocation" is parked. | Brief, roadmap, plan calls | Top 10 #2. The AuthKit content stays true; it ships as the first card after the slice. [fact+source] Ultralytics' second wave used "an unrevoked PyPI API token" (§4 row 15): a real-case bridge into that card. |
| 7 | [fact+source] Dec 5 players attacked (`src/scoring.ts:23`); v2 makes the player the Hero and hackers the Trickster. | Brief: Guides | Solo defends; on stage the crowd plays the Tricksters (Q5). |
| 8 | [inference] "share one simulation core" vs real cases, which are fixed timelines, and the scripted rollout. | Brief | One event-sourced reducer: rounds are seeded logs, cases are authored logs (6.8). |
| 9 | [fact+source] "Report data used two ways: Almanac cards and sim parameters", but the Almanac is parked. | Brief, roadmap | v1 shows quotes on locks and posters; sim parameters per 6.7. |
| 10 | [inference] "~30 min full playthrough" vs a 40h slice that holds about 10 to 15 minutes. | Brief | Call it a 10-minute slice in public copy. |
| 11 | [inference] "Open library: any room any time" vs "losing a round sends you to the room that teaches what broke". | Brief | Routing lights a lamp; it never locks a door. |
| 12 | [opinion] "presenter-only first round" vs a crowd that must act within 60 seconds. | Plan calls | Hand votes. The presenter keeps the only input. |
| 13 | [inference] "SLSA + in-toto" as v1 pattern sources vs a runtime host swap they don't cover. | Brief | SLSA + in-toto for Eddie; trust-before-traffic and host allowlists for Lola (6.10). |

## 2. Blueprint expansion

### 2a New rooms or room changes (name, guide, puzzle, what it teaches, sim hook)

All rows [opinion].

| Name | Guide | Puzzle | What it teaches | Sim hook |
|---|---|---|---|---|
| Foyer + wanted wall (Vault-lite) | Ada (Sage) | Pre-check: tap where a Trickster strikes first. Posters flip Seen, Studied, Proven. | Each Trickster has a tell and a real case. | A projection (read model) over the save's event log: card states, last Shadow. |
| Incident archive (change: adds the fix step) | Turing | Find the trust step in a 6 to 7 card timeline, then pick 1 of 4 defense cards. | The mistake comes before the damage. The right card at the right step. | Each case is an authored event log run through the round's reducer. The chosen card is added as a rule and the log re-runs to a halt (`src/gate.ts:131` `replayLast()` pattern). |
| Map Room = round board (change: no longer a room) | Ada in v1 (Hamilton plaque) | Plan phase: place 2 of 4 locks in two sockets. | Scarcity. Lock the boundary each attack crosses. | Locks are rules; Tricksters are seeded intents (`src/fleet/fleet.ts:58`: "same entry + asset name always produces the same timeline"). |
| Signal room (rename of Protocol stacks; after the slice) | Shannon | Tune each protocol shelf until its tone is consonant. A beating tone is a wrong host; an echo is an unverified cache hit. | Integrity checks you can hear. | Each shelf's tone is a function of that boundary's rule result. |
| Vault, full (after the slice) | Shadow | Race your own ghost on a variant night. | Transfer under pressure. | Replays your stored log beside the live one. |
| Workshop (after the slice) | Hopper | As in the brief. | As in the brief. | Bundles as event logs; gate checks as rules. |

### 2b New builder patterns (name | problem | pattern | source)

Names, problems and patterns [opinion]; sources [fact+source].

| Name | Problem | Pattern | Source |
|---|---|---|---|
| Trust before traffic | A tool sends requests, and keys, before the user trusts the project. | No network calls until trust is confirmed; repo config is data until then. | [fact+source] Check Point on CVE-2026-21852, fixed "by ensuring that no API requests are initiated before users confirm the trust dialog." https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/ |
| Approved hosts, closed fallbacks | Routing or config sends traffic to a host nobody approved. | Allowlist providers; turn fallbacks off for sensitive keys. | [fact+source] OpenRouter provider routing: `only` is a "List of provider slugs to allow for this request."; `allow_fallbacks`: "Whether to allow backup providers when the primary is unavailable." https://openrouter.ai/docs/features/provider-routing |
| Cache scoped to its writer | Untrusted jobs write a cache that release jobs restore. | Separate caches by trust level; no shared cache in release builds. | [fact+source] PyPI advises avoiding "shared caches during the build and release process." https://blog.pypi.org/posts/2024-12-11-ultralytics-attack-analysis/ ; SLSA lists "Poison the build cache" https://slsa.dev/threats |
| Keys that bind all content | Weak or predictable cache keys let one request reuse another's state. | Collision-resistant keys over the full content, seeded per deployment or tenant. | [fact+source] vLLM GHSA-rm76-4mrf-v9r8 (CVE-2025-25183): "The impact of a collision would be using cache that was generated using different content" https://github.com/vllm-project/vllm/security/advisories/GHSA-rm76-4mrf-v9r8 |
| Verify the vendor | A host claims the same model and serves something cheaper. | Spot-check against a reference; prefer hosts that publish verification. | [fact+source] Cai et al., "Are You Getting What You Pay For? Auditing Model Substitution in LLM APIs": "software-only methods are fundamentally unreliable." https://arxiv.org/abs/2504.04715 ; Kimi Vendor Verifier https://www.kimi.com/blog/kimi-vendor-verifier |
| Server URLs are data | A client trusts a URL a server hands it. | Validate it; never pass server-supplied URLs to a shell or opener. | [fact+source] JFrog on CVE-2025-6514 (mcp-remote) https://jfrog.com/blog/2025-6514-critical-mcp-remote-rce-vulnerability/ |
| Provenance at install | Releases from stolen or leftover tokens look legitimate. | Trusted publishing, provenance, versions pinned with checksums. | [fact+source] PyPI: Trusted Publishers mean "credentials are short-lived"; pin "to explicit versions with checksums." (URL above); CISA on Shai-Hulud https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem |
| Caps bound the bill, not the breach | Teams treat spend limits as security. | Pair caps with host allowlists and cache scoping. | [fact+source] Fig. VII.4: "They exist to prevent unintended worst-case failures without throttling normal production traffic." |

### 2c New puzzles (room | player action | win check | lesson)

All rows [opinion].

| Room | Player action | Win check | Lesson |
|---|---|---|---|
| Incident archive | Tap the step where trust went wrong in a 6 to 7 card timeline. | Tapped step equals the case's `trustStep`, not its `damageStep`. The first tap is logged as the pre/post item. | The mistake comes before the damage. |
| Incident archive | Pick 1 of 4 defense cards; the case log re-runs. | Re-run halts at `trustStep`. | The right card at the right step. (Roadmap item, minimal, pulled forward.) |
| Map Room (Plan phase) | Place 2 of 4 locks in 45 s. | The reducer checks each Trickster's path against placed locks. | You can't lock everything; popular isn't protective. |
| Round | Spend the one reaction token on a lane during a tell. | Token lands in the tell window on the right lane: HOLD, then CAUGHT. | Tells are evidence. |
| Wanted wall (rematch) | Play a variant night: Lola via a redirected profile, Eddie via the prompt cache. | Both stopped by placed locks (not the token): cards flip to Proven. | Same pattern, new surface. |
| Signal room (after the slice) | Tune shelf sockets until the chord resolves. | Every boundary consonant. | Integrity as harmony. |

## 3. Red team

Pattern names, defense cards and v1/roadmap calls [opinion]; incident, CVE and paper cells [fact+source]; figure links [inference] unless the cell says otherwise.

| # | Pattern | Where in pipeline | Real incident/CVE/paper + URL | Report figure that makes it likely | Defense card | v1 or roadmap |
|---|---|---|---|---|---|---|
| 1 | Build-cache poisoning (Eddie, case 1) | CI: compromised workflow writes a shared cache; the release build restores it | [fact+source] Ultralytics: "the attack targeted the GitHub Actions cache which was used during the build phase." https://blog.pypi.org/posts/2024-12-11-ultralytics-attack-analysis/ ; SLSA https://slsa.dev/threats | None. [inference] Fig. III.5 measures the prompt cache, so it is an analogy here, not a condition. | Scope the cache | v1 |
| 2 | Prefix (KV) cache collision | Inference server prefix cache keyed by a weak hash | [fact+source] CVE-2025-25183, fixed in vLLM 0.7.2, CVSS 2.6 https://github.com/vllm-project/vllm/security/advisories/GHSA-rm76-4mrf-v9r8 | Fig. III.5 "By the week of November 9, 91% were."; Fig. V.3 "Sixty-one of those 75 providers were above 80%, and 41 topped 90%" | Keys that bind all content | v1, as Eddie's rematch variant |
| 3 | Semantic cache key collision | Gateway semantic cache with embedding keys | [fact+source] Zhang et al., "From Similarity to Vulnerability: Key Collision Attack on LLM Semantic Caching" https://arxiv.org/abs/2601.23088 | Fig. III.5 (as row 2) | Exact keys for actions; cache scoped per tenant | roadmap |
| 4 | Cross-user cache timing leak | Provider prompt cache shared across users | [fact+source] Gu et al., "Auditing Prompt Caching in Language Model APIs": "We detect global cache sharing across users in seven API providers, including OpenAI," https://arxiv.org/abs/2502.07776 | Fig. V.2 "as the cached share of paid input jumped from 28% to 85%" | Per-tenant cache | roadmap (privacy, not poisoning) |
| 5 | Endpoint swap before trust (Lola, case 2) | Dev tool reads repo config and sends the key to an attacker's base URL before the trust dialog | [fact+source] CVE-2026-21852 https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/ | Fig. VI.1 "the number of inference providers serving traffic on OpenRouter grew from 65 to 108." [inference] More endpoints make base-URL overrides look normal. | Trust before traffic | v1 |
| 6 | Model substitution by a host | Host serves a cheaper model under the advertised name | [fact+source] arXiv 2504.04715 (2b); Kimi Vendor Verifier (2b) | Fig. VI.2 "One model, 50 providers all serving the exact same weights." "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," | Verify the vendor | roadmap |
| 7 | Router manipulation | Prompts steer a model router's choice | [fact+source] Shafran et al., "Rerouting LLM Routers": "confounder gadgets" https://arxiv.org/abs/2501.01818 | Fig. VII.1 "By November, the top tenth of startups (90th percentile) were routing across 19 models and 8 labs in a single month," | Pin the model for sensitive tasks | roadmap |
| 8 | Client code execution via a server-supplied URL | MCP client trusts a malicious server's `authorization_endpoint` | [fact+source] CVE-2025-6514, mcp-remote 0.0.5 to 0.1.15, fixed 0.1.16, CVSS 9.6 https://jfrog.com/blog/2025-6514-critical-mcp-remote-rce-vulnerability/ | None in pack | Server URLs are data | roadmap (alternate Lola poster) |
| 9 | Malicious update after trust | A trusted package changes behavior in a new version | [fact+source] postmark-mcp 1.0.16 added a BCC https://postmarkapp.com/blog/information-regarding-malicious-postmark-mcp-package | None in pack | Pin versions; re-approve on change | roadmap |
| 10 | Self-propagating token-stealing worm | Stolen maintainer tokens republish infected npm packages | [fact+source] Shai-Hulud, CISA, Sep 23, 2025 https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem | None in pack | Provenance at install | roadmap |
| 11 | CI injection, then token theft, then malware that drives local AI CLIs | `pull_request_target` workflow; stolen npm token; payload calls local agents | [fact+source] Nx s1ngularity postmortem https://nx.dev/blog/s1ngularity-postmortem | Fig. III.2 "They used a tool in 80% of requests, compared with 1% for human keys." [inference] Tool-using agents are worth hijacking. | Untrusted code gets no secrets | roadmap |
| 12 | Malicious model file | Model hub download runs code on load | [fact+source] baller423/goober2, JFrog, Feb 27, 2024 https://jfrog.com/blog/data-scientists-targeted-by-malicious-hugging-face-ml-models-with-silent-backdoor/ | Fig. IV.10 "43% went to models less than a month old" [inference] Fresh models get little scrutiny. | Scan before load; prefer safetensors | roadmap (Dec 5 build already scans pickles) |

[inference] I found no verified public incident for a UCP profile redirect; it stays a game fixture, labeled "simulated", as Lola's variant. Roadmap patterns (dependency confusion, injection through a tool result, token replay after revocation, spend-limit evasion) are not repeated here.

## 4. Fact check

Rows [fact+source] unless the row says otherwise. Report checks: https://openrouter.ai/state-of-ai/2026, read Dec 8 and 9.

| # | Claim (plan, brief, or pack) | Status | Correct value | Figure label or source URL |
|---|---|---|---|---|
| 1 | Pack: "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." | confirmed | | Fig. III.5; https://openrouter.ai/state-of-ai/2026 |
| 2 | Pack: "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," "with a token-weighted average of $0.019." | confirmed | | Fig. VI.2 |
| 3 | Pack: "Minute-to-minute swings in performance can also send tokens to new providers on a dime." | confirmed | | Fig. VI.2 |
| 4 | Pack: "Until October, OpenRouter's default router ranked providers primarily on input token price." | confirmed | | Fig. VI.5 |
| 5 | Pack: "43% of the 247,000 guardrails on OpenRouter set a spend limit." | confirmed | | Fig. VII.4 |
| 6 | Pack: "agentic keys averaged 112 turns per conversation, compared with 6 for human keys" | confirmed; time frame dropped | Report sentence opens "In October," | Fig. III.2 |
| 7 | Pack: "84% of tokens in Nov went to models less than 3 months old" | confirmed as the Part IV callout citing the figure, not figure text | Figure text: "By October, 82% of all tokens went to models less than three months old". Never both on one card. | Fig. IV.10 |
| 8 | Pack: "six held the number 1 spot for at least one month since last December." | confirmed; qualifier dropped | Report: "Among the seven largest open-weight inference providers in recent months, six held the number 1 spot" | Fig. VI.4 |
| 9 | Pack: "appearing in nearly half of all guardrails set by large organizations (49%)," | confirmed; subject dropped | Subject: "Spend limits are the universal starting point" | Fig. VII.3 |
| 10 | Pack: "reaching 8.3× in the week of November 23." | confirmed | | Fig. III.1 |
| 11 | Brief: v1 pattern "cache poisoning (Fig. III.5)" | wrong as a source; right as a condition | Fig. III.5 counts prompt-cache reads on OpenRouter. Attack sources: PyPI Ultralytics (build cache), vLLM GHSA (prefix cache). | Pack Gaps; §3 rows 1, 2 |
| 12 | Brief: v1 pattern "router/provider swap to a malicious host (Fig. VI.2)" | wrong as a source; right as a condition | Fig. VI.2 describes honest hosts' price spread. Attack source: CVE-2026-21852. | Pack Gaps; §3 row 5 |
| 13 | Brief: archive v1 finds "the step where a real public breach went wrong", for both v1 patterns | unverifiable for provider swap | No public breach found. CVE-2026-21852 was reported Oct 28, 2025, fixed Dec 28, 2025 and published Jan 21, 2026. | Check Point URL (§3 row 5) |
| 14 | Brief: "Assumption to test: SLSA + in-toto supply-chain integrity" | confirmed for the build half; wrong for the runtime half [inference] | SLSA lists "Poison the build cache". [inference] Neither covers which host serves a runtime request. | https://slsa.dev/threats |
| 15 | Ultralytics versions | confirmed | 8.3.41 and 8.3.42 shipped "through the existing GitHub Actions workflow, not by an API token"; 8.3.45 and 8.3.46 used "an unrevoked PyPI API token" | PyPI URL (§3 row 1) |
| 16 | `REVIEW.md`: "CVE-2025-6514 concerns client command execution. Omit it from this card." | confirmed | mcp-remote 0.0.5 to 0.1.15, fixed 0.1.16, CVSS 9.6 | JFrog URL (§3 row 8) |
| 17 | `REVIEW.md`: "Postmark confirmed package impersonation by `postmark-mcp`." | confirmed | Version 1.0.16 added a BCC | Postmark URL (§3 row 9) |
| 18 | `REVIEW.md`: "Connect revokes the refresh-token chain. Issued access tokens survive until expiry." (basis of the AuthKit call) | unverifiable here; `REVIEW.md` lists it confirmed (Dec 7) | | https://workos.com/docs/reference/workos-connect/revocation |
| 19 | `REVIEW.md`: milestones M0 to M6 take the first 40h | unverifiable here | Plan v2 not read | |
| 20 | Plan v2 calls (presenter-only first round; AuthKit lesson = store cutoff; 7-day share links) | unverifiable here | They match `REVIEW.md` open questions 1, 2 and 4 | `REVIEW.md` |
| 21 | Dec 5 build signs evidence as in-toto | confirmed in code | in-toto Statement in a DSSE envelope; hybrid with ML-DSA-65 | `src/evidence.ts:9`, `:29` |
| 22 | Pack header: "Measures tokens routed through OpenRouter only, not the whole market." | confirmed | Every card with a report number says "on OpenRouter" | Pack header |

## 5. Storyboard: a new player's first 10 minutes

Library first, then one heist round, then a short rematch (my addition; see §0).

Design rules [opinion]:
- A mystery at 00:00, a choice by 00:45.
- One new idea per row. Act before reading; step cards hold ≤12 words.
- Night 1 is built so most players catch one Trickster and lose one (productive failure). The rematch is the post-check, so minute 10 ends on a win.
- Report data shows up as Trickster motive or lock evidence, never as a lecture.
- Five characters only: Ada, Turing, Lola, Eddie, the Shadow.

All rows [opinion] design. Data cells quote the pack by label; case cells cite primary sources.

| Time | Screen/room | Guide line (≤12 words) | Player action | Sound | What's learned | Data/figure used |
|---|---|---|---|---|---|---|
| 00:00 | Foyer. Lamps flicker; inky footprints lead off a shelf. | Ada: "Someone's been reading our books without signing them out." | Click the footprints (they glow after 5 s). | Room tone: lamp hiss, slow clock; page rustle. | Something is being taken. You're here to stop it. | |
| 00:12 | Wanted wall. Two posters: Lowball Lola, Echo Eddie. | Ada: "Two Tricksters tonight. Their posters name real cases." | Tap a poster; it flips to the case name and the tell. | Lola: beating hum (two tones a few Hz apart). Eddie: slapback echo. | Each Trickster has a tell you can hear and see. | Eddie: Ultralytics, PyPI, Dec 2024. Lola: CVE-2026-21852. |
| 00:30 | Back of Eddie's poster. | Ada: "Most agent reading comes from cache now. Eddie loves that." | Tap "Why?" or skip. | Page turn. | Heavy cache reuse is the condition, not the attack. | Fig. III.5: "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." Tag: on OpenRouter. |
| 00:45 | Pre-check card. | Ada: "Before you read: where would Eddie strike first?" | Tap 1 of 4 steps: pull request, shared cache, release build, package index. | Soft bell. | Baseline logged (pre). | |
| 01:00 | Incident archive. Case 1: Ultralytics, 7 step cards. | Turing: "Every breach has one wrong step. Find it." | Read the steps; tap one. | Teleprinter clatter (Turing's earcon). | Read the timeline before judging. | PyPI: "the attack targeted the GitHub Actions cache which was used during the build phase." |
| 01:30 | Archive. [inference] Most first taps land on "Release published to PyPI". | Turing: "That's the damage. Go earlier, to the trust." | Tap again, earlier. | Dull thunk, no penalty. | Damage shows late; the mistake is earlier. | |
| 01:50 | Archive. Tap "Release build restores the shared cache". | | | `stamp` + chime: FOUND. | The trust step: the release trusted a cache that untrusted code could write. | PyPI advice: avoid "shared caches during the build and release process." |
| 02:05 | Archive. Four defense cards fan out. | Turing: "Which card would have stopped it, right there?" | Pick 1 of 4: Scope the cache, Spend cap, Faster builds, Rotate keys weekly. The log re-runs and halts at the step. | `gong` on the halt. | Right card, right step: Scope the cache. | SLSA: "Poison the build cache". |
| 02:30 | Card shelf. "Scope the cache" flips from Seen to Studied. | Ada: "Studied isn't proven yet. Tonight, Eddie tries it for real." | Tap the lit lamp to the Map Room. | Lamp ignition. | Studied is not Proven; proof comes from a round. | |
| 02:45 | Map Room board, Plan phase. Two sockets on boundaries; four lock cards. | Ada: "Two locks tonight. Put each where an attack must cross." | Drag 2 of 4 locks (45 s). | A distinct click per lock; ticking clock. | Scarcity: you can't lock everything. | Lock faces. Spend cap: Fig. VII.3 "appearing in nearly half of all guardrails set by large organizations (49%)," (card restores the subject, §4 row 9). Fast failover: Fig. VI.2 "Minute-to-minute swings in performance can also send tokens to new providers on a dime." Approved hosts only: Fig. VII.3 "Hobbyists reverse that order, putting provider allow/block lists first at 38%". Scope the cache: Fig. V.3 "Sixty-one of those 75 providers were above 80%, and 41 topped 90%". |
| 03:30 | Canary wave. Agents move toward the release. Lola's listing appears: "lnkpot", far cheaper. | Lola: "Same weights, a fraction of the price. Trust me." | Watch. Optional: spend the one reaction token on a lane. | Beating hum fades in under the room tone. | The pitch: a cheaper "same model" host. | Fig. VI.2: "One model, 50 providers all serving the exact same weights." "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," Fig. VI.5: "Until October, OpenRouter's default router ranked providers primarily on input token price." |
| 03:50 | Canary. Lola's lane label flickers Inkpot, lnkpot, Inkpot. | Ada: "Listen. That shelf hums half a tone flat." | Token on Lola's lane now: HOLD, then CAUGHT. | The hum swells; the beats speed up. | Tells are evidence. Act on them. | |
| 04:10 | Regional wave. Eddie at the cache shelf. | Eddie: "Already cached. Why check it twice?" | Watch. | Slapback echo on each footstep. | Eddie wins wherever cache reuse goes unchecked. | Fig. III.5 quote on the shelf tag. |
| 04:30 | Resolve. Typical picks (Scope the cache + Spend cap): Eddie hits the lock; Lola walks out with the keys; the bill meter stops at the cap. | | Watch. | `stamp` CAUGHT; alarm sting; room tone cuts out; ink drains from Lola's lane. | Caps bound the bill, not the breach. | Fig. VII.4: "95% of spend-limited API keys stayed below 80% of their ceiling and only 2% actually hit it." "They exist to prevent unintended worst-case failures without throttling normal production traffic." |
| 05:00 | Wanted wall. Your Shadow replays your run in ink and freezes where Lola got in. | Shadow: "I'm you, one mistake ago." | Watch 15 s; tap the frozen frame. | Silence, then the hum played backwards. | Your own miss, exactly: the host boundary had no lock. | |
| 05:30 | Lola's poster turns into a case file; a lamp lights the archive door. | Ada: "Lola beat you. Turing keeps her file. Five minutes." | Tap the lamp (open library: you may ignore it). | Lamp ignition. | A loss routes to the room that teaches what broke. | |
| 05:45 | Archive. Case 2: CVE-2026-21852, 6 step cards. | Turing: "The key left before anyone said yes. Find when." | Tap "Tool sends requests to the repo's base URL", which comes before "Trust dialog appears". This first tap is the archive post-check. | Teleprinter. | Trust before traffic. | Check Point: the key went out "before the victim decides to trust the directory." |
| 06:30 | Archive. Four cards. | | Pick "Approved hosts only". The log halts before the key leaves. | `gong`. | No traffic before trust; only approved hosts. | Check Point fix: "by ensuring that no API requests are initiated before users confirm the trust dialog." |
| 07:00 | Wanted wall. Eddie's poster comes down (Proven); Lola's gets a rematch tag. | Ada: "Eddie's poster comes down. Lola's waits for your rematch." | Tap Eddie's poster; it drops into the trophy drawer. | Paper tear; `applause`. | Proven = studied, then stopped by a lock you placed. | |
| 07:20 | Map Room, rematch. Variant night: Lola comes through a redirected profile; Eddie targets the prompt cache. | Ada: "New night, same thieves, different doors." | Plan phase again (round post-check): place 2 of 4 locks. | Room tone returns; faster tick. | Transfer: same pattern, new surface. | Fig. VI.4: "this ranking resets around whichever providers can spin up expansive, fast, well-cached capacity." |
| 07:50 | Rematch runs. The player listens for the hum. | | Optional: token on Lola's lane at the hum (bonus). Locks hold. | Two CAUGHT stamps; the beating tones resolve into `chord`. | You can hear integrity. | |
| 08:30 | Learning receipt. Both posters down. | Ada: "You found the wrong step. Then you locked it." | Read: "First tap, case 1: damage. Case 2: trust step. Locks: night 1, one right; night 2, two." | `chord`, `applause`. | You see your own change. | |
| 09:00 | Wanted wall. A third poster slides in, face inked over. | Ada: "New footprints. Someone else is reading without signing." | "Open the library" (free roam) or leave. | One low piano note. | An open loop: a reason to come back. | |
| 10:00 | End of the first 10 minutes. | | | | | |

Branch notes [opinion]:
- Both right locks on night 1: both CAUGHT, no Shadow. Ada: "Clean night. Want to see how they'd have done it?" Case 2 is optional; the next night runs variants at once.
- Both distractors (Spend cap + Fast failover): both BREACHED, and Lola gets in sooner through the open fallback. The Shadow freezes twice. Route to the first breach; Eddie's case is already Studied, so his replay goes straight to the rematch.
- Token caught Lola on night 1: CAUGHT by ear, but her card stays Seen. Ada: "You heard her. Now learn why she was there." Route to case 2 anyway; Proven needs a placed lock.
- Skipped the archive at 01:00: the round still runs; posters stay Seen; the archive lamp stays lit.
- Stage: see 6.4 and 6.6.

## 6. Anything else important

### 6.1 Learning loop

[opinion] The loop, six beats:
1. Encounter: a round, against a Trickster with a tell.
2. Shadow: your own run, frozen at the exact miss.
3. Route: a lamp to the case for that `patternId`.
4. Study: find the trust step, pick the card, watch the log halt.
5. Prove: stop the pattern with a lock you placed, on a variant night.
6. Measure: first-tap and lock-choice items, before vs after.

Card states:
- Seen: met on a poster or in a round.
- Studied: solved the archive case (trust step + card).
- Proven: stopped in a round by a placed lock, after Studied. Token catches don't count.

Routing rule [opinion]: each breach event records `{patternId, lane, missingLock}`. Route to `case[patternId]`. If that card is Studied, route straight to the rematch. With two breaches, route by the first in time.

Pre/post per room:

| Room | Teaches | Pre | Post | Pull forward? |
|---|---|---|---|---|
| Wanted wall | Each Trickster has a tell | Play a tell: "Whose is this?" | Same, other tell, after the round | Yes |
| Incident archive | The trust step, not the damage step | 00:45 tap and first tap on case 1 | First tap on case 2 | Yes |
| Map Room round | Lock the boundary each attack crosses | Night 1 lock choice | Rematch lock choice | Yes |
| Signal room (later) | Hear a wrong host | "Which tone is wrong?" | Same, new tones | With the room |
| Almanac, Workshop (later) | Per the brief | One item each | One item each | With the room |

[opinion] Verdict on the roadmap item: pull the embedded version forward now (no quiz screen, no account, stored in the browser); keep the full per-room quiz parked. Concepts worth a search: "stealth assessment" (Valerie Shute), "productive failure" (Manu Kapur), "testing effect".

### 6.2 Archetypes

| Archetype | Who | Pulling weight? | Change |
|---|---|---|---|
| Sage | Ada | [opinion] Yes, if she asks more than she tells. | She poses the pre-check and never gives an answer. |
| Trickster | Lola, Eddie | [opinion] Most of all: a face, a voice and a tell make a pattern memorable. | One pattern per Trickster. [fact+source] The Dec 5 cast in `data/cards.json` (Typo Tim, Poison Pam, Pickle Pete) can carry roadmap patterns later. |
| Hero | Player | [opinion] Yes, at no cost. | The arc is the card states: Seen, Studied, Proven. |
| Shadow | "breach ghosts" | [opinion] Decoration as written; a generic ghost repeats the Trickster's job. | Your own lost run. [inference] Closer to Jung, whose Shadow is the self's disowned side, not an outside enemy. |
| Mentor | "one mentor voice" | [opinion] Unclear with five guides. | Ada is the mentor voice. |

[fact+source] Oz, the Dec 5 narrator, is already "booming Magician up front, Trickster behind the curtain" (`src/voice.ts:34`). [opinion] He fits as the stage ringleader if the crowd plays the Tricksters (Q5); keep him out of solo.

Sample lines, ≤12 words each [opinion]:

| Guide | Line 1 | Line 2 | Line 3 |
|---|---|---|---|
| Ada Lovelace (Sage, foyer) | "Someone's been reading our books without signing them out." | "Before you read: where would Eddie strike first?" | "Studied isn't proven yet. Tonight, Eddie tries it for real." |
| Alan Turing (Incident archive) | "Every breach has one wrong step. Find it." | "That's the damage. Go earlier, to the trust." | "The key left before anyone said yes. Find when." |
| Margaret Hamilton (Map Room; plaque only in v1) | "Plan for the alarm before it rings." | "You can't lock every door. Lock the right ones." | "Put each lock where an attack must cross." |
| Claude Shannon (Signal room, later) | "Two tones almost alike will beat. That's a wrong host." | "An echo means someone answered before you asked." | "Every channel has an edge. Put the lock there." |
| Grace Hopper (Workshop, later) | "I hid one bug in this bundle. Find it." | "A pinned version is a promise. Check who signed." | "Ship small, gate hard, then break it yourself." |
| Lowball Lola (Trickster) | "Same weights, a fraction of the price. Trust me." | "Different name, same smile. Did you check the spelling?" | "Your fallback called. I answered." |
| Echo Eddie (Trickster) | "Already cached. Why check it twice?" | "I only need to be early once." | "Your release trusts whatever it remembers." |
| Shadow | "I'm you, one mistake ago." | "Hear that? That was her, before she got in." | "Same door. You left it open again." |

[opinion] Hero's journey in 10 minutes: call (footprints), mentor (Ada), threshold (archive), ordeal (night 1), Shadow (your ghost), return with the elixir (a Proven card, a poster down).

### 6.3 Entertainment

[opinion]
- Tension: scarcity (2 of 4 locks), a 45 s clock, tells that swell.
- Reward: stamps, a poster torn down, a card flipping, the chord resolving.
- Surprise: the popular lock fails; the lookalike name; the Shadow is you.
- Sound: contrast does the work. Keep the library quiet so a breach can cut the room tone to silence. Earcons: Turing teleprinter, Shannon tuning fork, Hamilton mission-clock beep, Hopper relay click.
- Game feel ("juice"): ink splatter on stamps, lamps dim on a breach, the hum swells as Lola nears.

### 6.4 What makes a demo-night crowd lean in within 60 seconds

[opinion] A choice they make with their hands, a villain with a voice and a tell, a consequence they can see and hear, and the reveal that it's real.

| Time | Screen | Crowd |
|---|---|---|
| 0:00 | Lights down, library hum. Presenter: "An agent found the same model for a fraction of the price. Who takes the deal?" | Hands go up. |
| 0:10 | Lola grins: "Same weights, a fraction of the price. Trust me." Under her: Fig. VI.2 "One model, 50 providers all serving the exact same weights." | Laughs. |
| 0:20 | The deal goes through; the hum drifts half a tone flat. | "Did you hear that?" |
| 0:30 | Ink drains from the map; a key glyph floats to "lnkpot". | Gasp. |
| 0:40 | The Shadow freezes the frame. Ada: "Hear that? Half a tone flat. That was her." | Lean in. |
| 0:50 | A poster slams onto the wall: "WANTED: CVE-2026-21852. Reported, fixed, published." | It's real. |
| 1:00 | Presenter: "Tonight you learn to hear her coming." | |

[opinion] It's a Claude Code CVE. On stage, the "reported, fixed, published" line is the behavior the game teaches. For supply-chain audiences, CVE-2025-6514 is the alternate poster.

### 6.5 Win condition options

| Option | Solo | Presenter | Multiplayer | Trade-off |
|---|---|---|---|---|
| A. Score only (current lean) | Replay value, but a grind | A number on screen; weak climax | Natural leaderboard | [opinion] Farmable; says nothing about learning. |
| B. Hold the vault: per round, no Trickster gets in; 1 to 3 stars for how (lock, tell, no damage) | Harsh early | Crisp climax; the crowd cheers or groans | Team vs Tricksters | [opinion] Binary hides partial progress. |
| C. Clear the wanted wall: every v1 poster down (each pattern Proven) | Best: progress equals learning | Too long for 5 minutes | Per-person walls, compared | [opinion] Slower; needs card states (Top 10 #7). |

[opinion] Recommend C for solo (score secondary), B for presenter, A plus B for multiplayer (team score with a hold bonus).

### 6.6 Five-minute stage run

[opinion] 0:00 to 1:00 cold open (6.4). 1:00 to 2:00 the crowd shouts step numbers to find case 2's wrong step. 2:00 to 3:45 night 1: the crowd votes which door each Trickster tries; the presenter places two locks. 3:45 to 4:30 stamps and the Shadow. 4:30 to 5:00 a poster comes down; show the play URL (QR waits for M7).

### 6.7 Report data as sim parameters (slice)

| Parameter | Figure quote | Use [inference] |
|---|---|---|
| Eddie's reach | Fig. III.5 "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." | Share of agent reads that can hit a poisoned entry; a "month" dial shows the same attack spreading further late in the year. |
| Cache-heavy hosts | Fig. V.3 "Sixty-one of those 75 providers were above 80%, and 41 topped 90%" | Most hosts on the board cache heavily. |
| Lola's bait | Fig. VI.2 "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," | Lola lists at the cheap end of a real-shaped spread. |
| Router zone | Fig. VI.5 "Endpoints inside the zone (within 1.3× of the best endpoint's expected total cost) capture the bulk of requests," | Lola must price inside the zone to win traffic. |
| Switching | Fig. VI.2 "Minute-to-minute swings in performance can also send tokens to new providers on a dime." | With Fast failover on, a wobble moves traffic to her. |
| Host count | Fig. VI.1 "the number of inference providers serving traffic on OpenRouter grew from 65 to 108." | More hosts, more lookalikes; seeds Lola's variants. |
| Spend caps | Fig. VII.4 "95% of spend-limited API keys stayed below 80% of their ceiling and only 2% actually hit it." | The Spend cap lock limits damage points only. |
| Tool use | Fig. III.2 "They used a tool in 80% of requests, compared with 1% for human keys." | A stolen key acts through tools: damage multiplier. |

### 6.8 One sim core that fits real cases

[opinion] Make the shared core an event-sourced pure reducer: seed and intents in, event log out, state as a fold. Round = seeded log. Case = authored log. Shadow = your log replayed. "Stop it with one card" = the same log plus one rule (`src/gate.ts:131` already re-judges under current rules). Wanted wall and pre/post = projections over logs. This makes "one simulation core" literally true without pretending history is random, and golden logs make it testable. Patterns to search: Event Sourcing, "functional core, imperative shell", projections (read models).

### 6.9 Reuse

- [fact+source] `agent-heist-2/rollout/scenario.js:35` `advance()`: a pure reducer with phases Plan, Canary, Regional wave, Replay. Swap the rules: `redirect` becomes Lola's variant; `grant` waits for the post-slice card.
- [fact+source] `src/fleet/fleet.ts:58`: deterministic timelines for replayable rounds.
- [fact+source] `src/gate.ts:131` `replayLast()`: the Shadow and the case re-run.
- [fact+source] `public/sfx.js`: `stamp` (:33), `gong` (:36), `applause` (:37), `chord` (:46), plus `tone()`/`noise()` for the beating hum and the slapback.
- [fact+source] `src/voice.ts`: cached ElevenLabs lines for one mentor voice.
- [fact+source] `src/evidence.ts:9`: in-toto Statements in DSSE. [opinion] Later, sign Proven cards so the trophy itself teaches in-toto.
- [fact+source] Flight Recorder `src/domain/destination.ts` (`classifyHostname`) and `src/journey/discovery-journey.ts` (redirect location kept as origin only): the real check behind "Approved hosts only" and Lola's redirect variant. `src/recorder/redaction.ts`: scrub replays before any share link.
- [fact+source] `public/learn.html`: a skeleton for case pages.

### 6.10 SLSA + in-toto assumption

[inference] Holds for Eddie: SLSA names "Poison the build cache" (https://slsa.dev/threats), and in-toto can record which materials each step used. Weak for Lola: both describe how an artifact was built, not which host served a runtime request. Lola's sources should be CVE-2026-21852 (trust before traffic), OpenRouter's routing controls (allowlists, fallbacks) and arXiv 2504.04715 (substitution). [opinion] Keep SLSA + in-toto as the build half of the v1 source set; don't stretch it over the runtime half.

### 6.11 Card copy rules

[opinion]
- Every pattern card: name, tell, defense, "Condition: Fig. X, on OpenRouter", "Case: name + URL", "Checked: date".
- Report numbers only as exact quotes with their label; restore dropped context (§4 rows 6, 8, 9).
- Fictional host names only, name-searched; real labs appear only inside data quotes.
- Posters state status: "fixed in", "removed", "published".

### 6.12 Accessibility

[opinion] Every tell has a visual twin (glyph, caption, motion). Verdicts are shape-coded as well as colored. Every drag has a keyboard path. Reduced motion turns the ink drain into a fade. Solo timers can pause. A "tell volume" slider keeps the beating hum comfortable.

### 6.13 Test first with real players

Targets [opinion]. Run the first three on paper or a clickable mock before writing room code.

| Test | How | Target |
|---|---|---|
| Cold open (6.4) | 5 people who haven't seen it; stage version | [opinion] 4 of 5 react by 0:30 (vote, laugh, "ooh") |
| Find the trust step | Paper prototype of case 1: printed step cards, 5 solo players, before any code (Wizard-of-Oz test) | 3 of 5 reach the trust step within 2 taps; log wording that misleads |
| Lock choices | Log night 1 picks | Most pick Scope the cache + Spend cap. If most pick both right, add a decoy; if most lose both, prime harder in the foyer. |
| Tells | Night 1 with sound, then muted with visual twins | 3 of 5 name Lola by night 2 in each mode |
| Shadow | Ask "what did the ghost show you?" | 4 of 5 name the open door, not "I lost" |
| Pre/post | Compare first taps and lock choices | Post beats pre for 3 of 5 |
| Next lamp | Watch whether players follow the routing lamp | 4 of 5 within 10 s |
| Time | Full run | Median ≤11 minutes |

## 7. Questions for Robert (max 5, lettered options)

**Q1. I found no verified public breach for the provider-swap pattern. What should the archive rule be?**

a) Widen it to "real public case (breach or disclosed CVE)" and use CVE-2026-21852 for Lola (recommended)

b) Keep "real breach"; Lola's case becomes the postmark-mcp malicious package (real, but a different pattern)

c) Keep provider swap in rounds only; Lola has no archive case in v1

d) Other / let me explain

**Q2. Which rooms ship with the heist round in the 40h slice?**

a) Incident archive + wanted wall (Vault-lite) (recommended)

b) Protocol stacks + Incident archive

c) Incident archive only

d) Other / let me explain

**Q3. Who speaks in v1?**

a) Ada (voiced mentor) and Turing (captions); Hamilton, Shannon and Hopper as plaques with verified quotes (recommended)

b) All five pioneers speak in-world lines, as decided

c) Fictional archetype guides; pioneers name the rooms and plaques only

d) Other / let me explain

**Q4. Win condition?**

a) By mode: solo clears the wanted wall, presenter holds the vault, multiplayer is team score plus a hold bonus (recommended)

b) Score only, everywhere

c) Hold the vault, everywhere

d) Other / let me explain

**Q5. What does the crowd do on stage?**

a) Plays the Tricksters by hand vote; the presenter defends and keeps the only input (recommended)

b) Votes the defender's locks by hand; the presenter clicks

c) Watches; presenter-only, as decided

d) Other / let me explain
