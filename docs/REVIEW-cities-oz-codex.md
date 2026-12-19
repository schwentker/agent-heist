# City Tour and Oz review

**Change before build.** Pilot SF and Ubud once city entry, quiz isolation and the shared fleet are specified. Keep voice for phase 4.

## 1. Separate practice, qualification and city entry

- **City entry currently fails both ways.** `qualifyStart` rejects floor 1 and `isOpen` always opens it. Gate every floor on city access first. Start with SF only.
- Add a distinct city qualifier targeting the next published city. A 4/5 pass grants entry only. Keep floor qualifiers inside accessible cities. Neither earns a stamp.
- Recommend a stamp on a server-scored floor 5 clear, even after skipping floors. That also opens the next city. Show skipped floors separately so the passport tells the truth.
- **Oz must never call `qualifyAnswer`.** It logs an unlock on pass and returns `answer` and `tell` after each pick. Share only the deal and timing logic. Give practice separate cards, IDs and a scorer with no progress writes.
- Deal straight to the phone using an opaque, single-use turn ID, request, type and deadline. Commit the pick or timeout before revealing feedback. Keep keys, explanations and future cards out of public city JSON, events and model history.
- A model can infer an answer from pasted text. During scored turns pause free chat, voice and hints server-side, including in other tabs. Drop late replies. Offer a fixed rules reminder and explain the decision afterward.

## 2. Bind progress to the run

- The shared crew code and editable name cannot establish ownership. Bind private tools and rounds to a server-issued player session. Keep legacy name-based progress low-trust and define how returning players claim it.
- Key progress by normalized player and validated city. Replay missing-city records as `sf` only. Reject invalid cities, events and floors. Derive stamps and entries on replay, including old SF clears. Surface failed log writes.
- Capture city at deal or enqueue and carry it through roles, qualifiers, frontier, missions and queue settlement. A presenter switch or another tab must never redirect credit. Validate content membership at start.
- `frontier.ts` counts hits by player across a fixed pack. Scope hits by city and require two distinct solvable attacks there. Namespace mission IDs to avoid bonus collisions. Test a delayed finish across a switch, duplicate events and mixed-log restart.
- Twelve cards cannot supply two disjoint eight-card rounds. Reuse core for floor 1 and use local cards on floor 2. Validate five distinct qualifier cards including both “do” and “ask” in every eligible pool.

## 3. Keep Oz private and useful

- Keep the board’s public `oz` event, approved clips and mute controls separate from phone conversations. Never broadcast chat, quiz feedback, reports or transcripts on `/api/events`.
- Validate tool names and arguments on the server. Derive player and city from the session. Treat names, attacks and reports as untrusted text. Return only approved fields, cap calls and time, and fall back to scripted guidance.
- Let Oz draft an idea or bug. Require a phone tap to save once. Render plain text, keep bugs private, require presenter approval for a redacted idea and opt-in credit. Never feed the review list back into Oz.
- Run the Oz mission against a fictional card and disposable inbox. Score a predicted refusal or review hold from a deterministic server event. A real disclosure or submission should never be a win condition.
- `gptLive.ts` exchanges SDP on the server and attaches a sideband socket. It does not mint browser secrets and it imports Zod. Choose one transport after checking current docs in phase 4. Reuse session binding, call deduplication and timeouts with built-ins. Cap voice minutes and keep captions and text available.

## 4. Use polygons for geography and stable slots for agents

- Use one versioned map format with ten normalized district polygons, stable IDs, squad index, label anchor and optional street paths. Place 100 deterministic interior points per squad. Validate bounds, unique coverage of IDs 0–999 and content references. A hex lattice adds little to canals or winding streets.
- Squads mix agent types. Read type and live status from the fleet snapshot. The server spreads across grid, random and cross-squad links, including invisible conduits. Animate reported generations only. Neighbours can guide decoration but cannot prove transmission.
- Keep one room fleet. Broadcast the presenter’s map ID in snapshots for board and phone. Label it separately from the player’s chosen ladder city. Reconcile the latest snapshot after animation since `setCells` drops updates while infections are pending. Cancel stale effects on recall, reset and reconnect.
- The crash starts when insets make `size` negative. Skip tiny layouts and bound radii in normal and zoom views. Test hidden-to-visible resize, 375 px district totals, reduced motion without pulses or shakes, and the 10,000-agent zoom.

## 5. Teaching and ownership

- Have the co-host pose one local decision and Oz explain its consequence. In Ubud ask where to check a shared input before distribution. In Marrakech compare two makers’ marks so the lesson is provenance. Keep local review before release.
- **Fair across the tour, heavy on Claude early.** Codex should own schema validation, shared renderer, content fixtures and map regression tests. Claude owns session, scoring, routes and moderation. Agree on one city manifest, public projection and round contract first. Assign phase 4 voice ownership separately.
