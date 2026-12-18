# Agent Heist: shared brief (all models read this first)

## Inputs (read all)
- `build-plan-v2.md`: current plan (Dec 8 2026).
- `roadmap.md`: parked ideas. Don't re-propose them as new; you may argue to pull one forward.
- `prompts/figure-pack.md`: OpenRouter State of AI 2026 figures, quoted with labels. Your only report source.
- Repo `schwentker/agent-heist`: Dec 5 build (Node HTTP/SSE on Fly; JFrog Artifactory/Xray + CircleCI gates).
- Repo `schwentker/ucp-flight-recorder`: reference only for reusable code (discovery checks, redaction). Flight Recorder features are out of scope.

## Rules
- Critique and propose only. No code changes, commits, branches, PRs or pushes.
- Cite every report number by figure label (e.g. Fig. III.5), quoted exactly from the pack. No unlabeled numbers.
- Every pattern, incident or CVE needs a primary source URL. If you can't confirm one, write "unverified". Never invent IDs.
- Label each claim: [fact+source], [inference], or [opinion].
- Don't average away disagreement with the plan; say where you'd overrule it and why.

## Decided since plan v2 (Dec 8 2026; treat as locked unless you show it breaks something)
- Entry: a 2D illustrated library (ink and lamplight, some emojian glyphs); 3D later. Open library: any room any time. ~30 min full playthrough; progress saved in browser; no account.
- Rooms: Map Room; Protocol stacks (match each protocol to its trust boundary on a floor map); Incident archive (v1: find the step where a real public breach went wrong); Almanac (arrange report charts into a timeline of the year); Workshop (build a bundle that passes gate checks, then fix one the mentor broke); Vault (replays, scores, trophy shelf of beaten patterns, open wanted posters).
- Guides = Jungian archetypes named for pioneers: Ada Lovelace (Sage, librarian), Grace Hopper (Workshop), Alan Turing (Incident archive), Claude Shannon (sound and signals), Margaret Hamilton (Map Room). Hackers = Trickster, player = Hero, breach ghosts = Shadow. One mentor voice everywhere; guides speak in short lines.
- Sound: room tone per room; each shelf hums its protocol's tone.
- Wanted posters carry the real CVE or incident name.
- Library rooms and heist rounds share one simulation core. Puzzles unlock pattern cards; losing a round sends you to the room that teaches what broke.
- Every pattern card cites its source. v1 attacker patterns: cache poisoning (Fig. III.5) and router/provider swap to a malicious host (Fig. VI.2). v1 pattern sources: what matters most to JFrog. Assumption to test: SLSA + in-toto supply-chain integrity.
- Report data used two ways: Almanac cards and sim parameters. Regional data: cited public sources, US first.
- Map format: JSON schema in repo now; ATProto lexicon later.
- Plan v2 calls: presenter-only first round; AuthKit lesson = demo store's own revocation cutoff; share links expire after 7 days, score data kept.
- Open: win condition (leaning score-only; solo/multiplayer split possible). License decided later.

## Output
Use `prompts/template.md` exactly. No length cap. Write to `REVIEW-<model>.md`.
