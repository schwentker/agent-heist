# Prompt: second pass (send to each model after all three reviews exist)

You wrote `REVIEW-<you>.md`. Now read `REVIEW-codex-astra.md`, `REVIEW-gemini-carbon.md` and `REVIEW-claude-code-opus.md`, plus `prompts/00-brief.md` and `prompts/figure-pack.md`.

Write `SECOND-PASS-<you>.md`:
1. Agree: points from the others you now accept (point | from | why).
2. Disagree: points you reject (point | from | your counter | evidence: figure label or source URL).
3. Corrections to your own review (what changed your mind).
4. Fact conflicts: any number or source the reviews state differently; give the right value with label/URL, or "unresolved".
5. Your revised Top 10 (same format as template section 0).
6. Biggest gap all three reviews missed.

Rules from the brief still apply: no code changes; cite labels; mark unverified; don't average.
Suggested setting: same model, high effort.

---
After the three second passes, Claude merges all six files into plan v3. Where models disagree, plan v3 lists each position side by side with its evidence and asks Robert to decide. Nothing is averaged.
