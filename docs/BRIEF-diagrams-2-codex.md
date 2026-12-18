# Brief for Codex: 19 more playbook diagrams

Same style, size, rules and file limits as `docs/BRIEF-diagrams-codex.md` (read it first) and the 18 diagrams you already made in `public/diagrams/`. Match them so all 37 read as one set. Read `public/playbook.html` sections 1, 4 and 5 for the facts. Do not invent claims.

## Files you may create (nothing else)
- `public/diagrams/<slug>.svg` for each slug below.
- Add the new ones to `public/diagrams/index.html` (you own that file).
- `docs/HANDOFF-diagrams-2-codex.md` when done.

No other edits, commits, pushes, installs or `.env` access.

## 1. The map: `map.svg` (viewBox 640 x 360, the one exception to 240 high)
An entity-relationship style diagram of the six links: Source, Dependencies, Build, Artifacts, Deploy, Agent context.
- Entities as quiet labelled nodes; relationships as hairline arrows with a short verb label (for example Source "built by" Build, Dependencies "pulled into" Build, Build "produces" Artifacts, Artifacts "shipped by" Deploy, Agent context "steers" Build and Deploy).
- A few red Miró marks on the edges where hijacks enter (one per link at most), and slow dots flowing along the main chain Source → Build → Artifacts → Deploy.

## 2. Attacks: one per row of the section 4 table (14)
Each shows the attack path in red and the defense that stops it in blue, with the game's laser named once.
Slugs: `atk-typosquat`, `atk-slopsquat`, `atk-dep-confusion`, `atk-handover`, `atk-long-con`, `atk-ci-action`, `atk-workflow-injection`, `atk-worm`, `atk-build-step`, `atk-prompt-injection`, `atk-mcp-poisoning`, `atk-skill-poisoning`, `atk-pickle`, `atk-rag-poisoning`.

## 3. Maturity ladder: one per level (4)
Slugs: `ladder-1`, `ladder-2`, `ladder-3`, `ladder-4`. Each shows a 4-step ladder with that level lit and the other steps faint, plus that level's few key controls as short labels. Motion: a dot climbs to the lit step.

## Done
All 19 SVGs valid, under 8 KB each (map under 10 KB), listed on the review page, and the handoff note written.
