# Brief for Codex: 18 animated pattern diagrams

Make one self-contained, animated SVG for each design pattern on the playbook page (`public/playbook.html`, sections 2 and 3). Read that page first. Each diagram must teach its pattern at a glance.

## Files you may create (nothing else)
- `public/diagrams/<slug>.svg`, one per slug below.
- `public/diagrams/index.html`: a plain review page showing all 18 with their titles.
- `docs/HANDOFF-diagrams-codex.md`: a short note when done (what you made, anything unsure).

Do not edit any other file. No commits, pushes, package installs, or `.env` access. Claude wires the diagrams into the playbook.

## Slugs
Design principles: `front-door`, `cool-off`, `pin-digest`, `provenance`, `sbom`, `short-lived-creds`, `policy-as-code`, `recall`.
Agentic CI: `untrusted-contributor`, `read-write-lanes`, `text-is-data`, `tool-allowlist`, `closed-egress`, `secret-broker`, `human-gate`, `decision-log`, `eval-gate`, `kill-switch`.

## Style: 80% Edward Tufte, 20% Joan Miró
- **Tufte (the structure).** Maximise data-ink: thin hairlines (1 to 1.5 px), no boxes or shadows unless they carry meaning, no gradients, no legends: label things directly. Quiet ink on the page's dark panel (background `#0c1210`, ink `#eef3ee`, muted `#8fa39a`, hairlines `#1d2a25` to `#31483c`). Consistent layout across all 18 so they read as small multiples: flow left to right, same margins and label sizes.
- **Miró (the accents, sparingly).** A few flat primary shapes: a red `#ff2a4f` dot or star for the attacker or bad item, a yellow `#ffc21a` crescent or disc for a human or warning, a blue `#3ee6ff` for trusted or governed paths, a solid black silhouette for the agent. One or two hand-drawn-looking curved lines per diagram. Playful, never cluttered.
- Labels: `font-family: "IBM Plex Mono", ui-monospace, monospace`, at least 14 px at the 640-wide viewBox. Short words; at most 6 labels per diagram.

## Motion
- Show flow where it helps: small dots travel along paths (SMIL `animateMotion` or CSS), a bad item stops at the gate and turns red, a token fades as it expires, a switch flips. Slow and calm (3 to 6 s loops). No flashing.
- `@media (prefers-reduced-motion: reduce)` in the SVG's `<style>` stops all motion and shows the end state.
- Must animate when embedded as `<img src>`: no scripts, no external files or fonts.

## Technical
- `viewBox="0 0 640 240"`, readable at 360 px wide. Under 8 KB each.
- `<title>` and `<desc>` in every file (desc says what the diagram shows, in one sentence).
- Accurate to the playbook text: do not invent claims.

## Done
All 18 SVGs plus `index.html` render without errors in a browser, and the handoff note is written.
