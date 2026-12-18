# Prompt: Gemini Carbon (lead: fact check against the report)

Read `prompts/00-brief.md`, then every input it lists. Fill `prompts/template.md` → `REVIEW-gemini-carbon.md`. All sections.

Lead lens, go deepest here:
- Section 4 first: check every number and claim in plan v2, the brief and the figure pack against the report's figure labels. Flag quotes that don't match the figure they cite.
- For each sim parameter proposed from the report: is the inference sound? The report measures OpenRouter traffic only; flag any over-reach to "the market" or to banks.
- Almanac: pick 12 figures that make the best timeline cards; give label, card title (≤8 words), one-line takeaway.
- Attacker patterns: the report has no security incidents. For cache poisoning and provider swap, find real primary sources (incident, paper, CVE); mark "unverified" if none.
- JFrog-first assumption (SLSA + in-toto): confirm current versions from slsa.dev and in-toto.io, or correct it.
- US regional data: list cited public sources you'd use; flag any you can't confirm.

Do not edit code. Critique and propose only.
Suggested setting: highest reasoning effort, grounding/search on, for sections 3–4; medium for the rest.
