# Prompt: Codex Astra (lead: code and architecture)

Read `prompts/00-brief.md`, then every input it lists. Fill `prompts/template.md` → `REVIEW-codex-astra.md`. All sections.

Lead lens, go deepest here:
- One sim core for library puzzles and heist rounds: module boundaries, state shape, determinism (seed + ordered inputs + versioned fixtures), save-in-browser format and migration.
- Map JSON schema: draft it in the review (schema text, not a repo file); path to an ATProto lexicon.
- Reuse vs rewrite of the Dec 5 agent-heist code (cite file paths); Fly app vs Cloudflare slice.
- How v1 attacker patterns (cache poisoning, provider swap) become sim mechanics driven by figure-pack values; name the parameters and their figure labels.
- Test plan: what makes a replay a regression test.
- Hours: re-estimate the first 40h with the library added. What must move out.

Do not edit code. Critique and propose only.
Suggested setting: highest reasoning effort for sections 0–4; medium for 5–7.
