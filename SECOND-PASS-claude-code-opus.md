# SECOND-PASS-claude-code-opus

[fact+source] Model: Claude Opus 5.5 (`claude-opus-5-5`), Claude Code cloud session. Date: December 8, 2026 (PT). Effort: max. Lead lens: game and learning design.

Inputs read for this pass:
- `REVIEW-codex-astra.md` (repo root, all 327 lines).
- `REVIEW-gemini-carbon.md`: **not in the repo.** Robert pasted the full text into the thread at 00:36 UTC Dec 9. I read that paste. Section numbers below follow its headings (G 4.1 to 4.4, then G 1, 2, 3.1, 3.2, 5, 6, 7).
- `REVIEW-claude-code-opus.md` (mine).
- `docs/v2/00-brief.md`, `docs/v2/figure-pack.md`.
- **`docs/v2/build-plan-v2.md`: read in full this pass** (Robert copied it in at 00:44 UTC). My first review was written without it. §3a lists what reading it changed.
- `SECOND-PASS-codex-astra.md` exists in the repo. I did not open it, so this pass stays independent.

Re-checked this pass. Each URL was opened Dec 8 or 9, 2026, unless the row says unverified:
- https://openrouter.ai/state-of-ai/2026 (Gemini's quote fixes).
- arXiv 2604.08407, 2608.17485, 2601.23088, 2504.04715.
- NDSS (Wu et al.).
- osv.dev CVE-2025-46570.
- Harness (ChainDrop).
- JFrog Research (LiteLLM, March).
- LiteLLM's RCA (October).
- Check Point (CVE-2026-21852).
- OpenRouter routing docs.

Shorthand: C = Codex review, G = Gemini review, R = my review, SP = this file, plan = `build-plan-v2.md`. Every report number is quoted from the pack with its label. Where the pack quote itself is wrong, §4 says so and gives the report's own words.

## 1. Agree (point | from | why)

| Point | From | Why |
|---|---|---|
| [opinion] Facts before verdicts: one pure evaluator for shelves, cases and rounds. Fixtures supply observed facts; only the evaluator issues a verdict. | C 2b, C 6 | [fact+source] `agent-heist-2/rollout/scenario.js:44-46` doesn't evaluate verdicts. It picks `'⏸ HOLD'` or `'✓ PASS'` from the step's `hold` flag. [inference] Without a shared evaluator, "losing sends you to the room that teaches what broke" can route to a room that judges the same facts differently. |
| [opinion] Perturb exactly one fixture field with the same seed and the same player action. The first differing gate row must be the expected one. | C 1b, C 6 | [opinion] This is the cheapest test that a presenter round is a simulation, not a slideshow. It also answers my own risk: my R 6.8 reducer claimed determinism but proposed no oracle. |
| [opinion] Split historical replay from policy experiment. The original run reproduces under its pinned policy. "Re-run with today's rules" gets a new run ID and a parent reference. | C 2b, C 4 | [fact+source] `src/gate.ts:129-131` says "Replay the last attack with today's rules", and `replayLast()` mints a new attack ID. [fact+source] Plan §4 makes the same conflation: "`src/gate.ts` re-judges cached facts under current policy: the same idea as replay-as-test." It isn't. |
| [fact+source] Fig. III.5 is not a poisoning probability. "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." [opinion] Use it as recompute units: the cost of invalidating the cache. | C 1b, C 3, C 4 | [opinion] This also gives my "Scope the cache" lock a cited price (SP 5 #5). |
| [fact+source] Liu et al., "Your Agent Is Mine" (arXiv 2604.08407): "we find 1 paid and 8 free routers actively injecting malicious code", "17 touching researcher-owned AWS canary credentials". https://arxiv.org/abs/2604.08407 | C 3, G 3.1 | [inference] This is in-the-wild evidence that malicious intermediaries exist. Lola's card should carry it under her CVE. Plan §3 already allows it: "Real incident/paper and real CVE where one exists". |
| [fact+source] Wu et al., NDSS 2026: "semantic caching is vulnerable to cache poisoning attacks, where an attacker injects crafted cache entries". Also Zhang et al., arXiv 2601.23088: "It achieves a hit rate of 86% in LLM response hijacking". | C 2c, C 3, G 3.1 | [opinion] These are the right sources for Eddie's response-cache variant, alongside Codex's "Check the cache receipt" card. NDSS: https://www.ndss-symposium.org/ndss-paper/when-cache-poisoning-meets-llm-systems-semantic-cache-poisoning-and-its-countermeasures/ · https://arxiv.org/abs/2601.23088 |
| [opinion] "A route change can be legitimate. Eligibility applies at every selection." A benign switch to another approved host passes. | C 2c, C 3 | [opinion] This fixes my "Fast failover" lock (§3 #14). The distractor becomes "Fallback to any host". |
| [fact+source] Fig. VI.2 numbers describe one model. Cards say so: "One model, 50 providers all serving the exact same weights." | C 3, C 4 | [opinion] Name DeepSeek V4.1 Flash 1017 on every card that uses the 17× range. |
| [opinion] Label the redirect a "UCP spec rule" and the stale grant an "authorization example". Reserve "incident" for real events. | C 1c | [fact+source] This matches plan §8: "Label each card **incident** (real event), **spec rule** or **authorization example**." |
| [opinion] Six visible doors from the start. Rooms whose puzzle hasn't shipped show what they will teach. | C 1a, C 1c | [fact+source] The brief locks "Open library: any room any time." My slice hid three rooms without showing that the lock breaks anything (§3 #17). |
| [opinion] Fixed schematic board with DOM controls for the slice. The animated map waits. | C 0 #4, C 1a | [fact+source] Plan §15 M2 spends 8h on "Phaser map, dots walking stages". [opinion] Four nodes and two waves don't need travel animation to teach. This stays inside the locked Phaser stack (plan §3), as Codex notes: "Keep the renderer replaceable." |
| [opinion] IndexedDB save. Inputs and receipts are written in one transaction, and each card is awarded once. A changed case is needed to earn a card. | C 2b, C 2c | [opinion] My R 6.1 card states (Seen, Studied, Proven) need exactly this: "Repeatedly reopening a hint or replay earns no new receipt." |
| [opinion] Slice lines are authored and selected by rule ID, so they work offline. No live mentor in the slice. | C 1c | [fact+source] This matches plan §10: "Demo slice uses authored/cached text only; live LLM from M8." |
| [opinion] Overrule multiplayer as the first 41 to 160h item. Finish the v1 patterns and player trials first. | C 1a, C 7 Q4 | [fact+source] Plan §15 puts M7 multiplayer (15h) first in hours 41 to 160, with "~160h by end of 2026" (plan §3). [opinion] A crowd round built on two untested patterns is the wrong order. |
| [opinion] Keep the 7h for deploy, offline launch and two projector rehearsals. | C 0 #10 | [fact+source] Plan §15 M6 already holds 7h. My 5h (R 1a) was low (§3 #3). |
| [fact+source] `src/evidence.ts` signs a private Agent Heist decision predicate. That is not SLSA build provenance. | C 4 | [opinion] Any trophy I sign (R 6.9) must say "decision record", not "provenance" (§3 #15). |
| [fact+source] Seven pack fixes, checked on the report page: Fig. IV.7 subject, Fig. III.4 "their", Fig. IV.6 subject, Fig. II.1 subject, Fig. IV.12 label, Fig. IV.4 period and denominator, and Fig. IV.8 parenthetical. | G 4.1 | I passed all seven in my R §4 (§3 #19). Exact values are in §4 below. |
| [opinion] Every Trickster card gets two source fields: market condition (figure label) and attack source (CVE, incident or paper). | G 1, G 4.1, G 7 | [fact+source] The pack's Gaps section says: "Attacker patterns use these figures only as **conditions that make an attack likely**". My R §4 rows 11 and 12 said "wrong as a source; right as a condition" but proposed no card field. |
| [opinion] Split cache cards by what breaks: integrity (poisoned answer or entry) vs confidentiality (cross-tenant leak). Confidentiality stays roadmap. | G 1, G 3.1 | [fact+source] KeyPooling (arXiv 2608.17485, Sun et al., Aug 18, 2026) measured OpenRouter-frame relay paths: "found cross-account reads for 12 of 28 labels carrying 33.7% of volume". https://arxiv.org/abs/2608.17485 [fact+source] CVE-2025-46570 is a vLLM prefix-cache timing side channel, fixed in 0.9.0. https://osv.dev/vulnerability/CVE-2025-46570 |
| [fact+source] ChainDrop: "Those releases retained valid SLSA provenance because the authorized build system had, in fact, produced them." "A valid signature should not override an unexpected or unreviewed change." https://www.harness.io/blog/chaindrop-npm-worm-valid-provenance | G 1, G 3.2 | [inference] This is the cleanest public case for the brief's "Assumption to test: SLSA + in-toto supply-chain integrity". Provenance shows origin, not intent. It supports Codex's "Evidence bound to a subject" (C 2b) and Codex's "Require independent evidence" card (C 3). |
| [fact+source] Both LiteLLM 2026 compromises are real. March: versions 1.82.7 and 1.82.8, TeamPCP; "There was no pinning or checksum verification" (https://research.jfrog.com/post/litellm-compromised-teampcp/). October: 1.107.0 (https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain). | G 3.1 | [opinion] Both belong in the archive after the slice. Gemini's account of the October attack chain is wrong in places (SP 2). |
| [opinion] Spend cap is a defender trap, not a defense against either Trickster. | G 6 | [fact+source] Fig. VII.4: "95% of spend-limited API keys stayed below 80% of their ceiling and only 2% actually hit it." "They exist to prevent unintended worst-case failures without throttling normal production traffic." [opinion] I had the same trap (R 0 #3). Two reviews reached it independently. |
| [fact+source] Fig. VI.5: "Until October, OpenRouter's default router ranked providers primarily on input token price." "Endpoints inside the zone (within 1.3× of the best endpoint's expected total cost) capture the bulk of requests," | G 4.2, G 7 | [opinion] Label the router mode on Lola's fixture. My R 6.7 already made Lola price inside the zone. Gemini adds the pre-October vs post-October switch, which the card should name. |
| [fact+source] Fig. VII.3 percentages are shares of guardrails, not shares of organizations: "appearing in nearly half of all guardrails set by large organizations (49%)," | G 4.2 | [opinion] Card copy rule: "of guardrails", never "of companies". |
| [inference] OpenRouter's agent traffic shape is developer and coding-harness traffic, not bank production. | G 4.2 | [fact+source] Plan §2 lists "(3) bank/fintech workshops" as an audience. [opinion] Bank workshop cards need a line like "developer gateway traffic on OpenRouter", or a banker will rightly object. |
| [opinion] Bounded integers for ticks, prices and scores (scaled units, basis points). | C 2b, G 5 | [inference] Determinism is reason enough (Codex). Gemini's extra reason, that ATProto Lexicon has no float type, is unverified by me this pass. |

## 2. Disagree (point | from | your counter | evidence: figure label or source URL)

| Point | From | Your counter | Evidence |
|---|---|---|---|
| [opinion] Keep the two presenter checks (UCP redirect, store cutoff) as the first round. Author the v1 attacker cards next. | C 0 #6, C 1c | [opinion] The first round should be the two v1 patterns. Both plan checks survive: the redirect as Lola's rematch variant, and the store cutoff as Eddie's return (SP 5 #3). Otherwise the slice has no attacker, and a loss can't route to a v1 pattern room. | [fact+source] Brief: "v1 attacker patterns: cache poisoning (Fig. III.5) and router/provider swap to a malicious host (Fig. VI.2)." Plan §3 locks "Hackers \| Real attacks only", yet plan §8 labels both first-40h cards spec rule / authorization example. C 0 #6 itself: "Neither establishes cache poisoning or a malicious provider." |
| [opinion] Protocol Stacks is the first room (+3h). | C 0 #1, C 1a | [opinion] Spend the same 3h on the Incident archive. A loss to Lola or Eddie should land on the real case (what happened, which step failed) before the abstract rule. For plan v3, the hours match; the choice is which room the first loss opens. | [fact+source] Brief: Incident archive "(v1: find the step where a real public breach went wrong)". Ultralytics (PyPI) and CVE-2026-21852 (Check Point) give step-by-step timelines (R 5). |
| [opinion] Postmark is the archive's first case. | C 2a, C 2c, C 7 Q3 | [opinion] Postmark is impersonation plus a malicious update, which is neither v1 pattern, so no slice loss routes there. Keep it for plan M9's forged-package card, where the plan already cites it. | [fact+source] https://postmarkapp.com/blog/information-regarding-malicious-postmark-mcp-package · plan §8 (Forged package, M9) |
| [opinion] Cache and provider shelves carry paper titles and "research demonstration". "A fabricated CVE or OpenRouter wanted poster would misidentify the evidence." | C 3 | [opinion] Agreed on "never fabricate". But real names exist, and the brief requires them. Lola's poster: CVE-2026-21852, an endpoint swap before trust. Eddie's poster: Ultralytics, a build-cache poisoning. Papers go on the card as supporting lines. | [fact+source] Brief: "Wanted posters carry the real CVE or incident name." Plan §3: "Real incident/paper and real CVE where one exists." https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/ · https://blog.pypi.org/posts/2024-12-11-ultralytics-attack-analysis/ |
| [opinion] Keep "post-revocation token replay" parked: "The store lesson can establish the resource's cutoff without adding an adversarial token-replay round." | C 3 | [opinion] Pull a minimal form forward at no cost. Eddie returns with a stolen key, and the store cutoff refuses it. It reuses plan §8's checker and Codex's own tick 20/21 golden pair. Real cases show this exact step failing (SP 6). | [fact+source] PyPI: Ultralytics 8.3.45 and 8.3.46 used "an unrevoked PyPI API token". LiteLLM RCA: "nobody followed through on revoking the administrative key". |
| [opinion] Storyboard opens on "Which door would you trust with a merchant's grant?" and ends on "What did the chart count?" | C 5 | [opinion] On demo night, minute one needs a Trickster and a real name, not a question about doors. Minute ten should end on a win (the rematch), not a units quiz. Keep Codex's units lesson, but as the Eddie card's caption. | [opinion] No external evidence. R 6.4 lists the stage beats. |
| [opinion] Margaret Hamilton speaks authored lines ("Margaret: 'Point to the first target before releasing the bundle.'"). | C 5 | [opinion] Don't write new words for a pioneer who died ten weeks ago. Hamilton gets a plaque with verified quotes. The voice stays Ada's. I'd overrule the brief's "guides speak in short lines" for her only. | [fact+source] Hamilton died Sep 30, 2026: https://www.hpcwire.com/off-the-wire/margaret-hamilton-computing-pioneer-who-led-software-development-for-the-apollo-program-dies-at-90/ · California's post-mortem publicity right: https://codes.findlaw.com/ca/civil-code/civ-sect-3344-1.html [inference] This is not a legal opinion. |
| [opinion] Solo ends at the deadline with score, serving targets and one shelf to revisit. | C 1c, C 7 Q2 | [opinion] Solo needs closure a player can see: clear the wanted wall, with score and serving targets still shown. A deadline with a shelf suggestion ends on homework. | [fact+source] Brief: "Open: win condition (leaning score-only; solo/multiplayer split possible)". Plan §3 says "Solo races the clock", while plan §7 applies "both target nodes ... healthy" to solo too. The plan already disagrees with itself. |
| [opinion] "A playable Vault would consume a second room budget." | C 1a | [opinion] The wanted wall is two hours of foyer, not a room: two posters that flip to Proven. It carries the brief's locked posters and closes the reward loop. | [fact+source] Brief: Vault holds "open wanted posters"; "Wanted posters carry the real CVE or incident name." |
| [fact+source] LiteLLM October, step 1: a coding agent echoes a token into AI gateway logs. "Three engineers' stolen GitHub CLI OAuth tokens". "With valid build provenance". | G 3.1, G 5 | [fact+source] LiteLLM's RCA says an admin key was committed to a public repo on May 27, 2026, and "nobody followed through on revoking the administrative key". On Oct 10 the key was used to obtain the org owner's GitHub CLI OAuth token. The release was built from the lookalike fork `Berri-AI/litellm` through private `BerriAI/project-releaser` workflows. The RCA says its first post wrongly suspected an internal deployment's logs. It says nothing about AI gateway prompt logs or about provenance validity. | https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain |
| [opinion] Grace Hopper's "Berri-AI hyphen trick" puzzle: a bundle whose DSSE signature and digest verify cleanly, modeled on LiteLLM 1.107.0. | G 5 | [opinion] Base "valid provenance, bad release" on ChainDrop, where valid provenance is documented. Use LiteLLM October for revocation and lookalike sources, and label any provenance detail a reconstruction. | [fact+source] Harness (ChainDrop) quote in SP 1. LiteLLM RCA (above). |
| [fact+source] "Integrity response poisoning ... occurs in semantic caches". The prefix KV cache side is confidentiality only. | G 4.1, G 1 | [fact+source] vLLM also had an integrity bug in the prefix cache: CVE-2025-25183, a hash collision that lets crafted prompts reuse another prompt's cached prefix. Fixed in 0.7.2, CVSS 2.6. Both sides exist at the prefix layer. | https://github.com/vllm-project/vllm/security/advisories/GHSA-rm76-4mrf-v9r8 · https://osv.dev/vulnerability/CVE-2025-46570 |
| [fact+source] LiteLLM is listed under Pattern B, "Malicious Router / Provider Swap". | G 3.1 | [inference] Both LiteLLM incidents are package and release-pipeline compromises with stolen credentials. No traffic was routed to a malicious inference host. They fit the credential and revocation thread (SP 6), not Lola. | JFrog Research (March) and LiteLLM RCA (October), URLs in SP 1. |
| [fact+source] CVE-2026-21852: "patched Jan 2026, CVSS 5.3". | G 3.1 | [fact+source] Check Point: fixed Dec 28, 2025, CVE published Jan 21, 2026. Affected versions below 2.0.65 agree. CVSS 5.3: unverified by me. | Check Point URL (row 4 above) |
| [fact+source] Fig. IV.1's "73% by the week of November 9 and 78% by the week of November 23" paraphrases the Introduction. | G 4.1 | [fact+source] That string appears in Fig. IV.1's own text on the report page. The pack quote is a fragment of the figure, not a paraphrase. | Fig. IV.1; https://openrouter.ai/state-of-ai/2026 |
| [opinion] Loss routing to Protocol Stacks + Almanac (cache), Map Room (provider) and Workshop + Archive (tampered package). | G 2 | [opinion] In a 40h slice, a loss can only route to a built room: the archive case for that Trickster. Gemini's table is a good target map for hour 160, not for the slice. | [fact+source] Brief: "losing a round sends you to the room that teaches what broke." Plan §15 builds no library room in M0 to M6. |
| [opinion] Solo win: "Seal all 6 Wanted Posters & pass Grace Hopper's Master Gate". | G 2 | [opinion] The slice has 2 patterns, not 6, and no Workshop. Solo win = clear the posters that exist. | [fact+source] Brief v1 patterns (two). Plan §15 (no Workshop in the first 40h). |
| [opinion] 12 Almanac cards plus Census, Fed, FDIC and EIA regional data now. | G 4.3, G 4.4 | [opinion] All of this is outside the slice. When the Almanac ships, fix two cards first. Card 6 mixes a spend share and a token share; Gemini's own text says "78% by the week of November 23" is "in tokens" under a "Spend" title. Card 9 puts Fig. IV.10's October 82% and the November 84% callout on one card, which Gemini's §4.1 flags as a merge error and my R §4 row 7 forbids. | Fig. IV.1, Fig. IV.10 quotes in §4. [opinion] Gemini's federal-data figures are unverified by me. |

## 3. Corrections to your own review (what changed your mind)

### 3a From reading plan v2 (new this pass)

1. [fact+source] Plan §15's first 40h are all round: M0 3, M1 11, M2 8, M3 6, M4 2, M5 3, M6 7. No library room is in them. My R 1a measured hours against the brief's full six-room library. Those numbers aren't comparable to the plan's. SP 5 now measures against plan v2.
2. [fact+source] My R 0 note "[inference] The roadmap's 'Library rooms after Protocol stacks + Incident archive' implies that pair" was wrong as a reading of the plan. Plan v2 builds no library room in the first 40h. My slice adds library hours to the plan; it doesn't swap one room for another.
3. [fact+source] Plan M6 already holds 7h for deploy plus projector rehearsal. My R 1a gave deploy 5h. The plan and Codex are right.
4. [fact+source] Plan §3 locks "Citations \| Real incident/paper and real CVE where one exists". Papers count, so Liu et al. can sit on Lola's card. My R 0 #8 ("widen the archive rule") now only needs the brief's archive wording changed: "real public case: breach, disclosed CVE, or in-the-wild measurement".
5. [fact+source] Plan §7 already subtracts "Σ defenseCost". Plan §3 defenses are "Rollback, revoke/rotate, reserve-bank regional halt; each costs score". [opinion] My four locks are placed before the round; the plan's defenses are reactions during it. Both fit one score. I should have priced the locks in the report's own units (SP 5 #5).
6. [fact+source] The contradiction I had only inferred is now on the page. Plan §3 locks "Hackers \| Real attacks only", and plan §8 labels both slice cards "spec rule" or "spec rule / authorization example". The plan's slice has no attacker.
7. [fact+source] Plan §4 repeats my R 6.8 and 6.9 error: it treats the `gate.ts` re-judge as replay.
8. [fact+source] Plan §2 audience "(3) bank/fintech workshops". [opinion] My card rule ("say 'on OpenRouter'") isn't enough for that room. Gemini's over-reach flags apply.
9. [fact+source] Plan §7 applies the both-targets-healthy win to solo and multiplayer, while plan §3 says "Solo races the clock". Codex's C 1c reading was right; I had it second-hand.
10. [fact+source] My R §4 rows 19 and 20, "unverifiable here", are now confirmed. M0 to M6 total 40h. P1, P2 and P4 are "pending yes" in the plan but locked by the later brief.

### 3b From Codex

11. [fact+source] `replayLast()` is a policy experiment, not history (`src/gate.ts:129-131`). My R 0 #4 and R 6.9 reused it for the Shadow. Now the Shadow is a pinned historical replay, and "re-run with my card" is the experiment.
12. [fact+source] Prototype verdicts are prewritten (`scenario.js:44-46`). I called `advance()` "a pure reducer" (R 6.9) and missed that verdicts aren't evaluated.
13. [fact+source] "Eddie's reach" (R 6.7) used Fig. III.5 as "Share of agent reads that can hit a poisoned entry". That is a wrong unit: the figure counts cached input tokens. It becomes the recompute cost of "Scope the cache".
14. [opinion] "Fast failover helps uptime but opens Lola's door" (R 0 #3, R 6.7) taught that failover is the danger. The danger is an ineligible host. The lock becomes "Fallback to any host"; "Approved hosts only" still allows failover.
15. [fact+source] `src/evidence.ts` signs a private decision predicate. My R 6.9 idea, "sign Proven cards so the trophy teaches in-toto", must label the result "decision record, not SLSA provenance".
16. [opinion] My rematch post-check (R 2c, R 5) replayed the same night with variants. Codex's rule is sharper: a card is earned only on a changed case, where one fixture field differs and the decision is independently right.
17. [opinion] My slice hid Almanac, Workshop and Vault. The brief locks an open library. Six doors, three with stub exhibits.
18. [inference] My R 0 #8 said "I found no verified public breach where a router or provider swap sent traffic to a malicious host." That is still true for a named breach. But it understated the evidence: Liu et al. measured routers doing it in the wild.

### 3c From Gemini

19. [fact+source] I spot-checked 10 pack quotes (R §4) and missed seven errors Gemini found (§4 rows 8 to 14). I re-checked all seven on the report page.
20. [opinion] I said Fig. III.5 and Fig. VI.2 are conditions, not sources, but gave cards no field for it. I'm adopting Gemini's two fields.
21. [fact+source] My R §3 row 4 used one source for cache confidentiality (Gu et al., arXiv 2502.07776). KeyPooling (2608.17485) measures the OpenRouter relay frame directly, and CVE-2025-46570 adds an engine CVE. Use all three; still roadmap.
22. [opinion] Spend cap card line: quote Fig. VII.4's "They exist to prevent unintended worst-case failures without throttling normal production traffic." It says why the lock stops neither Trickster better than my own copy did.

Kept after challenge, with reasons in SP 2:
- Lola = CVE-2026-21852.
- Eddie = Ultralytics.
- Archive before Stacks.
- Two speakers.
- Win by mode.
- 60-second cold open.

## 4. Fact conflicts (right value with label/URL, or "unresolved")

| # | Item | Codex | Gemini | Opus (R) | Right value | Label / URL |
|---|---|---|---|---|---|---|
| 1 | What Fig. III.5 measures | Cached input tokens; not a poisoning probability | "exact prefix KV-cache reads" | Prompt-cache reads; but R 6.7 used it as poisoning reach | [fact+source] "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." [inference] This is provider prompt (prefix) caching of input tokens. It is not a response cache, not a build cache, and not a probability. | Fig. III.5; https://openrouter.ai/docs/guides/best-practices/prompt-caching (Codex's link, not re-opened by me) |
| 2 | Public evidence for provider swap | Liu et al. supports the class; a specific OpenRouter case is unverified | "Strong real-world incidents ... exist for 2026" | "No verified public breach" | [fact+source] In-the-wild malicious routers: Liu et al. A named breach via provider swap: none found by any review. CVE-2026-21852 is a disclosed vulnerability; exploitation is unverified. LiteLLM is not a provider swap. | https://arxiv.org/abs/2604.08407 · Check Point URL (SP 2) |
| 3 | CVE-2026-21852 dates and score | n/a | "patched Jan 2026, CVSS 5.3" | Reported Oct 28, 2025; fixed Dec 28, 2025; published Jan 21, 2026 | [fact+source] Fixed Dec 28, 2025; published Jan 21, 2026; affected below 2.0.65. CVSS: **unresolved**. | https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/ |
| 4 | vLLM prefix-cache CVE | n/a | CVE-2025-46570 (timing side channel) | CVE-2025-25183 (hash collision) | [fact+source] Both are real, with different flaws. 25183: integrity, fixed in 0.7.2, CVSS 2.6. 46570: confidentiality, fixed in 0.9.0, CVSS 2.6, published 2025-05-29. | https://github.com/vllm-project/vllm/security/advisories/GHSA-rm76-4mrf-v9r8 · https://osv.dev/vulnerability/CVE-2025-46570 |
| 5 | LiteLLM Oct 21, 2026 chain | n/a | Three engineers' tokens; AI gateway logs; valid provenance; Issue #47826; `cook.pth` | n/a | [fact+source] As in SP 2: admin key committed May 27 and not revoked; org owner's GitHub CLI OAuth token obtained Oct 10; lookalike fork `Berri-AI/litellm`; private `BerriAI/project-releaser`; seven wheels to PyPI around 11:40 UTC Oct 21; PyPI quarantine at 13:23. Provenance validity, Issue #47826 and `cook.pth`: **unverified**. | https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain |
| 6 | LiteLLM March 24, 2026 | n/a | Datadog (homepage URL only); "cascading from Trivy/Checkmarx" | n/a | [fact+source] Versions 1.82.7 and 1.82.8. TeamPCP began with a Trivy `pull_request_target` PAT theft. LiteLLM CI ran unpinned Trivy v0.69.4: "There was no pinning or checksum verification". The Checkmarx link is unverified. | https://research.jfrog.com/post/litellm-compromised-teampcp/ |
| 7 | Semantic cache poisoning source | Wu et al., NDSS 2026 | Zhang et al., arXiv 2601.23088 | 2601.23088 (R §3 row 3) | [fact+source] Both are real; both cover semantic (response) caches. 2601.23088 v2 is dated 2026-06-30. | NDSS URL (SP 1) · https://arxiv.org/abs/2601.23088 |
| 8 | Fig. IV.7 subject | n/a | Three labs combined, not DeepSeek | Passed | [fact+source] Report: "That puts the three open-weight labs within five points of Anthropic's 39%." The labs are Moonshot AI 13%, Z.ai 12% and DeepSeek 9% of coding spend in the week of November 9. The pack's title, which pairs this quote with DeepSeek's token share, misleads. | Fig. IV.7 |
| 9 | Fig. III.4 "their" | n/a | Human keys | Passed | [fact+source] "In October, 25% of their requests asked for structured output": "their" = human keys. | Fig. III.4 |
| 10 | Fig. IV.6 subject | n/a | Claude | Passed | [fact+source] "Claude led coding spend in 44 of 52 weeks, but the leader's share shrank." | Fig. IV.6 |
| 11 | Provider counts | Uses Fig. VI.2 (50 providers, one model) | Three populations | Fig. VI.1 for Lola | [fact+source] Fig. II.1: "Total inference providers expanded from 78 to 131" (the pack drops "Total inference providers"). Fig. VI.1: "the number of inference providers serving traffic on OpenRouter grew from 65 to 108." Fig. V.3: "only 14 open-weight providers met our threshold" and "expanded fivefold to 75 providers". Different populations; never mix them on one card. | Fig. II.1, Fig. VI.1, Fig. V.3 |
| 12 | Fig. IV.12 quote | n/a | Quote is from Part IV's closing paragraph, not the retention chart | Passed | [fact+source] Report: "In October, accounts spending at least $10,000 a month used an average of 44 models, up from 23 in June." Cite it as Part IV (closing), not Fig. IV.12. | Fig. IV.12; report URL |
| 13 | Fig. IV.4 scope | n/a | September 2026; four closed frontier labs | Passed | [fact+source] Pack: "40% Anthropic and 39% OpenAI". The split is in September 2026, and the denominator is spend across the four closed frontier labs, not all spend. | Fig. IV.4 |
| 14 | Fig. IV.8 "the ten" | n/a | The top ten on the Artificial Analysis Intelligence Index | Passed | [fact+source] Report: "(Six of the ten launched during November, so their shares cover only part of the month.)" Which ten: Gemini's referent is **unverified** by me. | Fig. IV.8 |
| 15 | Fig. IV.10 | n/a | Two numbers, two periods | Same | [fact+source] "84% of tokens in Nov went to models less than 3 months old" is the Part IV callout. The figure text says "By October, 82% of all tokens went to models less than three months old". Never both on one card. | Fig. IV.10 |
| 16 | Fig. III.4 chart callouts (62% / 79%) | n/a | Chart vs prose variance | n/a | **Unresolved**: chart values are not in the pack, and I didn't read the chart. | Fig. III.4 |
| 17 | `replayLast()` | Policy experiment | n/a | Reused for Shadow and re-run | [fact+source] Codex is right: new attack ID, current policy. | `src/gate.ts:129-131` |
| 18 | OpenRouter routing docs URL | `/docs/guides/routing/provider-selection` | n/a | `/docs/features/provider-routing` | [fact+source] Both paths serve the same routing docs. No conflict. | https://openrouter.ai/docs/guides/routing/provider-selection |
| 19 | Plan facts I took from Codex | §§3, 7 clock and win; §8 two cards; §3 mentor in Worker; §10 authored slice; §15 M0 to M6; map nodes | n/a | Second-hand | [fact+source] All confirmed in `build-plan-v2.md`. "December multiplayer" is [inference] from plan §15 (M7 first in hours 41 to 160) and §3 ("~160h by end of 2026"). | plan §§3, 6, 7, 8, 10, 15 |
| 20 | Liu et al. venue | n/a | "ACM CCS 2026" | n/a | **Unverified**. The arXiv listing I read gives the title and the Apr 2026 date only. | https://arxiv.org/abs/2604.08407 |

## 5. Your revised Top 10 (ranked)

[opinion] Hour impacts are now measured against plan v2's first 40h (M0 to M6). That's a different basis from my first pass, so the numbers aren't comparable. They net to zero.

| # | Change | Section | Why | Hour impact (+/−) |
|---|---|---|---|---|
| 1 | [opinion] Slice = plan v2's round, recast on the v1 patterns, plus three additions: an Incident archive with 2 cases, an illustrated entry with all six doors visible (unbuilt rooms say what they'll teach), and the wanted wall. The board is a fixed schematic with DOM controls; the animated Phaser map waits. | plan §§6, 15; SP 1, 2 | One loop fits 40h: lose to a Trickster, read the real case, beat the rematch. Six doors keep the brief's open-library lock. | 0h (archive +3, entry and wall +2, M2 −4, M0 −1) |
| 2 | [opinion] Round incidents: Lowball Lola (provider swap) at the canary, Echo Eddie (cache poisoning) at the regional wave. The UCP redirect becomes Lola's rematch variant, labeled "UCP spec rule". Every Trickster card carries two source fields (market condition by figure label; attack source by CVE, incident or paper), names its cache layer, and names its router mode (Fig. VI.5). Posters: Lola = CVE-2026-21852 with Liu et al. underneath; Eddie = Ultralytics, with CVE-2025-25183 on the prompt-cache variant. | plan §§3, 8; brief; SP 2 | [fact+source] Plan §3 locks "Real attacks only", yet both plan slice cards are non-attacks. The brief locks the two v1 patterns and real names on posters. | 0h (content swap inside M1 and M5) |
| 3 | [opinion] Eddie comes back with a stolen key, and the merchant's revocation cutoff refuses it. This is the plan's AuthKit lesson (P2) as a real-case beat. In the archive, Ultralytics gets two wrong steps: the poisoned build cache, then the token nobody revoked. This pulls a minimal form of the roadmap's post-revocation replay forward. | plan §§2, 8, P2; SP 6 | It keeps plan §2's "rollback and grant revocation" success line and its checker. It also gives the AuthKit card a real case (SP 6). | 0h (reuses plan §8's checker and Codex's tick 20/21 golden pair) |
| 4 | [opinion] One pure evaluator for shelves, cases and rounds. Replace the prototype's prewritten verdicts and add the perturb-one-fixture test. | plan §§4, 16; C 2b, C 6 | [fact+source] `scenario.js:44-46` reads verdicts from a flag. A click-through can't prove a rule ran. | 0h (inside M1 and M3) |
| 5 | [opinion] Plan phase: place 2 of 4 locks (Scope the cache, Approved hosts only, Spend cap, Fallback to any host). Each cost comes from a figure: Scope the cache costs recompute units (Fig. III.5); Approved hosts only costs price headroom within "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," (Fig. VI.2); Spend cap is cheap and stops neither Trickster (Fig. VII.4). | plan §§3, 7; C 3; G 6 | Plan §7 already subtracts Σ defenseCost; this gives each cost a cited unit. Two reviews reached the Spend-cap trap independently. | +1h (M1) |
| 6 | [opinion] The Shadow is your own lost run, replayed as history under its pinned policy. "Re-run with my card" is a separate policy experiment with its own run ID and parent. The slice's gate history shows 3 columns. | plan §§4, 17; C 2b | Plan §4's "same idea as replay-as-test" is the conflation Codex caught. Plan §17's cut order already offers "gate history columns → 3". | −1h (M3) |
| 7 | [opinion] Prove learning. Card states are Seen, Studied and Proven. Proven needs a changed case and is awarded once, through IndexedDB receipts. Each loss routes by rule ID to that Trickster's archive case. | C 2b, C 2c; R 6.1 | Without this, "teaches" is a claim. Receipts stop farming. | +2h (new) |
| 8 | [opinion] 60-second cold open: Lola's poster ("WANTED: CVE-2026-21852"), a crowd hand vote, the off-key cue. The line under the poster quotes Liu et al.: "1 paid and 8 free routers actively injecting malicious code". | R 6.4; plan §2 | Demo night is decided in a minute. The plan's script starts at "Plan (45s)". | 0h (inside M6's 5-min script; reuses the M4 cue) |
| 9 | [opinion] Two speakers. Ada is voiced; Turing speaks in captions. Lines are authored and selected by rule ID, offline. Hamilton, Hopper and Shannon appear as plaques with verified quotes. Two Trickster tells replace per-shelf hums in the slice. | plan §§10, 14; brief | Fewer voices for a first-time player, and no new words for Hamilton (SP 2). | −2h (M4 −1, M5 −1) |
| 10 | [opinion] Win by mode. Presenter: both targets healthy (plan P3). Solo: clear the wanted wall, with score and serving targets shown. Multiplayer is decided at M7. | plan §§3, 7; brief | The plan contradicts itself on the solo win, and the brief leans score-only. One rule can't fit both a 5-minute stage round and a 30-minute solo run. | 0h |

[opinion] Revised 40h, in plan milestone terms:

| Milestone | Plan v2 | Opus | Change |
|---|---:|---:|---|
| M0 contracts and sources | 3 | 2 | Three reviews have already checked the slice's sources. |
| M1 sim (evaluator, 2 Tricksters, 4 priced locks, Eddie's return, score) | 11 | 12 | |
| M2 board (schematic, DOM controls) | 8 | 4 | |
| M3 gate history, golden replays, Shadow | 6 | 5 | |
| M4 sound and captions (two tells, gate chime) | 2 | 1 | |
| M5 fixtures and authored lines | 3 | 2 | |
| M6 deploy, offline launch, 2 rehearsals | 7 | 7 | |
| New: Incident archive (Ultralytics, CVE-2026-21852) | 0 | 3 | |
| New: entry with six doors, wanted wall | 0 | 2 | |
| New: loss routing, card states, IndexedDB receipts | 0 | 2 | |
| **Total** | **40** | **40** | |

Where I'd overrule plan v2 or the brief (side by side for plan v3, not averaged):
- **First-40h incidents** (plan §§0, 6, 8): Lola and Eddie, not redirect and stale grant. Both plan checks survive (Top 10 #2, #3). Codex keeps the plan's pair.
- **First room** (plan §15 has none): Opus puts the Incident archive first; Codex puts Protocol Stacks first. Same 3h. Gemini routes losses to rooms the slice doesn't build.
- **Board** (plan §15 M2): fixed schematic, as Codex proposes.
- **Solo win** (plan §7 P3): win by mode. Codex ends solo at the deadline; Gemini wants six posters plus the Workshop.
- **Replay** (plan §4): history and experiment split, as Codex proposes.
- **Hours 41 to 160** (plan §15): multiplayer after the v1 patterns and player trials, as Codex proposes.
- **Guides** (brief): Hamilton as a plaque only. Two speakers in v1. Codex keeps Hamilton speaking.
- **Archive wording** (brief): "real public case", aligned with plan §3's "Real incident/paper and real CVE where one exists".
- **Kept as decided:** presenter-only first round (P1), the AuthKit lesson's content (P2), 7-day links (P4), M6's 7h, and authored text in the slice (plan §10).

## 6. Biggest gap all three reviews missed

[inference] **Credential revocation is the step that failed in most of the real cases the three reviews cite. No review, and not the plan, connects that record to the one lesson the plan already builds: the store's revocation cutoff.**

Evidence:
- [fact+source] Ultralytics, Eddie's case in my review: the second wave, 8.3.45 and 8.3.46, shipped with "an unrevoked PyPI API token". https://blog.pypi.org/posts/2024-12-11-ultralytics-attack-analysis/
- [fact+source] LiteLLM, October 2026, Gemini's flagship case: "nobody followed through on revoking the administrative key". It was committed May 27 and used Oct 10. https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain
- [fact+source] LiteLLM, March 2026, and the npm worms in my R §3 (Shai-Hulud, Nx) all ran on stolen publishing credentials. Whether revocation lagged in those cases is unverified by me.
- [fact+source] Plan P2, marked [confirmed]: WorkOS says "Access tokens that were already issued stay valid until they expire." https://workos.com/docs/reference/workos-connect/revocation

How each review treated it:
- [fact+source] Codex labels the cutoff an "authorization example" with no real incident and keeps post-revocation replay parked (C 1c, C 3).
- [fact+source] I deferred the stale grant past the slice (R 0 #2).
- [fact+source] Gemini came closest. Its routing row "Stolen long-lived agent token after breach → Protocol Stacks / AuthKit Cutoff" names the link, but it filed LiteLLM under provenance and provider swap (G 2, G 3.1).

Why it matters:
- [opinion] **It resolves the slice's central tension without a third Trickster.** The brief locks two attacker patterns; the plan builds a revocation lesson. Eddie's return (Top 10 #3) makes the revocation card the second wrong step of Eddie's own real case. The plan's §2 success line ("rollback and grant revocation") stays whole, and the AuthKit card gets a real incident behind its authorization-example mechanism, as plan §8 requires.
- [inference] **It teaches transfer.** One root cause (a credential nobody killed) appears under a cache attack and a release-pipeline attack. A player who learns "revoke, then enforce your own cutoff" in the round can spot it in the next archive case. That transfer is what the Proven state should test.
- [inference] **It fits the decision Codex names for the JFrog-facing audience:** "Can I promote this artifact with the evidence I have?" Ultralytics and LiteLLM October both published through real registries with credentials that should have been dead. Provenance would have looked fine; ChainDrop shows the same thing from the other side.

Two smaller gaps:
- [opinion] **For the plan v3 merge:** two of the three first-pass reviews never read plan v2 (mine and Gemini's). Gemini still hasn't, as far as its text shows. Weigh plan-specific claims by whether the reviewer read the plan. Facts about the plan should come from `build-plan-v2.md` itself, which is now in `docs/v2/`.
- [opinion] **Pricing:** no review priced every defense in the report's own units. Codex priced the cache (recompute units). Gemini and I named the Spend-cap trap. Nobody priced "Approved hosts only" against Fig. VI.2's spread or the plan's own halt and revoke defenses. Top 10 #5 starts on this; the balance suite in plan §7 should test it.
