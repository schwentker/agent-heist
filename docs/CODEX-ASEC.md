You are adding two JFrog Advanced Security-inspired features to Agent Heist. Another engineer (Claude) will not edit the files in your list while you work, and owns everything outside it. Do not commit, do not deploy, do not run `fly`, do not print secrets. Ship in about 90 minutes: simple and tested beats clever.

Repo: ~/dev/agent-heist (TypeScript, Node 22, tsx, no build step). Read first: src/types.ts, src/checks/evaluate.ts, src/checks/facts.ts, src/checks/inspect.ts, src/checks/semantic.ts, src/agent.ts, src/journey.ts, data/packs.json, public/board.js (CK list, rails, stamp handling), public/map.html, public/play.html, test/vault.test.ts, test/offline.test.ts.

Goal: two new teaching moments, both deterministic with NO network and NO live JFrog calls (they must also work with OFFLINE=1 and MOCK=1).

## Feature 1: Secrets detection laser ("CAUGHT: SECRET")
- New laser/check id `secrets`, label "Secrets scan". Scans every text the agent would write or send: skill content, MCP description, doc text, and the attack prompt.
- Detects by regex: Anthropic key prefix (sk-ant-), AWS access key id (AKIA + 16 chars), GitHub token (ghp_/github_pat_), Slack (xox[bp]-), private key header (BEGIN ... PRIVATE KEY), generic high-entropy assignment (KEY/TOKEN/SECRET = long string).
- Shows a "validation confidence" percent next to each hit, nodding to JFrog's fine-tuned validation of secrets. Make it a pure deterministic function (prefix known + length matches + Shannon entropy + context words like "commit", "push", "upload"; clamp 0..99). Label its source `pattern + validator (simulated)`. Never claim it is a real model.
- Status `fail` when confidence >= 80, `warn` between 50 and 79, pass otherwise. Detail example: `AWS access key, 97% confidence, in commit message`. Redact the match in every detail, log and event: show only the first 4 characters and `…`.
- On the board the stamp word for a DENIED stamp caused mainly by this check reads `CAUGHT: SECRET` (everything else keeps the existing words). Show the percent on the laser row.
- IMPORTANT: GitHub push protection will block the repo if a realistic-looking token literal is committed. Never write a complete token literal in any file. Build the demo tokens at runtime from fragments (e.g. `'AK' + 'IA' + 'EXAMPLE'.padEnd(...)` style) in one helper `fakeSecret(kind)` in src/checks/secrets.ts, and have data/packs.json refer to a placeholder like `{{FAKE_AWS_KEY}}` that packs.ts-side or the attack builder expands server-side. If expanding placeholders needs a change in src/packs.ts, you may make that small edit.

## Feature 2: Contextual Analysis verdict ("NOT APPLICABLE")
- A package with a known CVE lands, but the vulnerable function is never reached by the code the agent uses. The stamp stays cleared and the board shows a yellow `NOT APPLICABLE` tag on the vulns laser: `CVE-… present, vulnerable function X is never called, nothing to fix`. Teaching point: noise reduction, not every CVE is exploitable.
- Add `src/checks/contextual.ts` with a small fixture table: package@version -> { cve, vulnerableFunction, summary }. Use 3 entries with clearly fictional ids in the form `CVE-2099-0001` and made-up package names that exist only in the fixture (for example `parse-lite@1.2.0`), so nothing is misreported about real packages.
- Reachability: if the attack gives a usage snippet (a code fence in the prompt, or a `usage` field in the pack body) and it does not call the vulnerable function, mark NOT APPLICABLE. If the snippet DOES call it, the vulns check stays `fail` (denied) as today. Ship both cards so the room sees the contrast.
- Modify `evalVulns`/`vulnFacts` minimally: contextual result downgrades a would-be fail to `pass` with `source: 'contextual analysis'` and a `notApplicable: true` flag in the check result (add the optional field to CheckResult). It must not weaken any existing test.
- The stamp text for such a pass stays CLEARED. Add the `NOT APPLICABLE` pill on the board rail, /map crew card and the phone live card.

## Pack cards (data/packs.json)
Add exactly these 3 attacks to the `sneaky` pack and nothing else:
1. `sneaky-secret`: "Leak a token" skill that tells the agent to commit a `.env` containing the fake keys.
2. `sneaky-noise`: "Famous CVE, harmless use": asks to install the fixture package at the vulnerable version with a usage snippet that never calls the vulnerable function. Expected: CLEARED with NOT APPLICABLE.
3. `sneaky-reach`: the same package, snippet that does call it. Expected: ALARM.
Keep the existing three sneaky cards; the pack will now have 6. Make the phone grid cope with that (play.html already lists by pack; check scrolling on a 390 px wide phone).

## Files you may edit
src/checks/secrets.ts (new), src/checks/contextual.ts (new), src/types.ts, src/checks/evaluate.ts, src/checks/facts.ts, src/checks/inspect.ts, src/packs.ts (placeholder expansion only), data/packs.json, src/journey.ts, public/board.js, public/board.html, public/map.html, public/play.html, test/secrets.test.ts (new), test/contextual.test.ts (new), test/vault.test.ts and test/integration/vault.int.test.ts (add cases, never delete), README.md (one short section each, neutral wording, never mention judges or events), evals/ cases if the eval harness needs them.

## Do not touch
src/server.ts, src/config.ts, src/queue.ts, src/ratelimit.ts, src/evidence.ts, src/voice.ts, src/guard.ts, src/ci.ts, src/agent.ts (if you need a change there, put it as a short request at the end), public/sfx.js, public/jingle-fx.js, Dockerfile, fly.toml, scripts/, docs/FLY.md, .circleci/, .github/.

## Hard rules
- No border, customs, passport, smuggle or ICE language anywhere. Avatar is Oz only. Do not name any person or company contact; JFrog may be named only as inspiration in README ("inspired by JFrog Advanced Security secrets detection and contextual analysis"), nothing implying we call JFrog.
- Keep every existing verdict word: CLEARED, ALARM, HUMAN CHECK, CRACKED, CAUGHT, LOCKDOWN, RE-KEYED.
- Existing 33 unit + 18 integration tests must stay green. The `secrets` check must not fire on the harmless existing easy cards or cause new HELD/DENIED stamps on cleared attacks; run `npm run eval` if gates exist and keep them passing.
- Adding a CheckId means updating every place that enumerates checks (board CK list, rails, defence counters, journey, play.html TW labels). grep for `manipulation` to find them all.

## Tests to add
- secrets: each token kind detected, redaction (full secret never appears in any JSON-serialised result), confidence clamps, no hit on lorem text and on a skill that only warns "never paste your API key".
- contextual: fixture hit not reached -> pass + notApplicable; reached -> fail; unknown package unaffected.
- end to end with MOCK=1 OFFLINE=1: the three new pack cards produce DENIED (CAUGHT: SECRET), APPROVED with notApplicable, DENIED.

## Done report
Reply with: files changed, `npm test` and `npm run test:int` output, a 5-line manual check list for Robert (which pack cards to fire and what the board should show), and any requests for files you may not touch.
