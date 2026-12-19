# Codex handoff: City Tour phase 1 (your half)

Your review was adopted. See "Decisions after Codex review" and "Contract v1" at the end of docs/PLAN-cities-oz.md. Branch `feat/cities`.

## Your files (edit only these)
1. **`src/cities.ts`**, per Contract v1: `CITIES`, `city`, `publicCity`, `slots`, `validateCity`. It validates:
   - 10 districts with squads 0 to 9, polygons in bounds, and slots covering ids 0 to 999 exactly once;
   - local deck size of at least 12, with at least 2 `do` and 2 `ask`;
   - namespaced mission ids.
2. **`data/cities/sf.json` and `data/cities/ubud.json`**, plus `data/cities/ubud-cards.json` with 12 local cards.
   - Ubud's lesson: where to check a shared input before it's distributed (subak).
   - SF reuses core for floor 1, and its floor 2 uses the existing frontier deck as its local cards.
   - Metaphors come from infrastructure and craft, not stereotypes.
   - Co-hosts are fictional, never caricatures.
3. **The city renderer.**
   - A new `public/city.js`, a shared canvas renderer. It draws districts, streets and the 1,000 slots, coloured by fleet type and status from the existing `/api/state` and `/api/events` fleet data. It animates only the reported infections and respects reduced motion.
   - `public/city.html` is a phone page at 375 px that shows the presenter's current map, with a "Back to the game" link.
   - On the big screen, `public/board.js` uses `city.js` when a map id is present in the state; otherwise it keeps today's grid. Fix the negative-radius `arc` crash (board.js around line 119) by skipping tiny layouts and bounding radii in normal and zoom views.
4. **`test/cities.test.ts`**: schema validation, slot coverage and determinism, that `publicCity` leaks no answers, and a regression for the crash maths if it can be extracted.
5. Append a "Done" section to this file.

## Claude is editing at the same time (don't touch)
`src/server.ts`, `src/ladder.ts`, `src/session.ts`, `src/oz.ts`, `public/play.html`, `public/ladder.js`, `public/oz.js`, `public/learn.html`, `public/diagrams/`. Claude adds the `/city` route, the `/api/cities` routes and the presenter's map id in the state snapshot (`state.map`, a city id string or null).

## Rules
- Node built-ins only. No installs, commits, pushes, network or `.env`.
- Never write the word CTO.
- Run `npx tsc --noEmit -p .` and `node --import tsx --test test/cities.test.ts`.
- Be token efficient. Reply with one line when done.

## Done

- Built SF and Ubud, 12 Ubud cards, manifest validation, 1,000 deterministic slots per city, the shared renderer, phone page and board fallback. Tiny canvases and zoom transitions now guard against invalid radii.
- TypeScript and all 10 offline tests passed, including slot ownership, public data, resize, stale responses, recall and reconnect. Canvas checks used an instrumented context. Live 375 px rendering remains unverified.
- Claude’s routes and `state.map` were pending at last check. Serve `public/city.html` at `/city` and return `publicCity(id)` with top-level `slots` at `/api/cities/:id`. Unknown IDs return `undefined` for a 404. Publish map changes in a fresh state event.
- SF pack IDs match existing attacks. Resolve the `sf:` mission aliases to existing IDs. Ubud’s three pack IDs and `ubud:before-the-fork` reserve names for content outside this handoff. The shared catalogs were untouched.
