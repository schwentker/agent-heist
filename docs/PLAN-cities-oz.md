# Plan: the City Tour, and Oz as a live guide

## Goal
1. **City Tour.** Turn the abstract 1,000-agent fleet into a living city. A series of cities, each a vault, each teaching one family of attacks through a local metaphor:
   San Francisco → Ubud, Bali → Marrakech → Rio de Janeiro → Ahmedabad.
2. **Oz the guide.** Bring Oz back as a live agent that guides each player. It offers strategy and tasks, quizzes the player, explains attacks, and takes roadmap ideas and bug reports. It uses text first, then GPT live voice once the server has an OpenAI key.

## Defaults (the user can change these; they are not blockers)

| Question | Default |
|---|---|
| City = season or floor? | **Season.** Each city has its own 5-floor ladder on the same engine. A passport stamp marks each cleared city. |
| Ideas list | **Private.** Ideas go to a review list. The presenter promotes them to a public "Ideas to consider" page. |
| Oz per city | **One Oz**, with a local co-host per city: a named character written with care, never a caricature. |
| Unlock order | Cities open in tour order. A city qualifier, the same mechanic as the floor qualifier, lets experts jump ahead. |

## The cities

| # | City | Metaphor | Attack family | Map |
|---|---|---|---|---|
| 1 | San Francisco | Startup HQ, cable-car grid, piers | Core: packages, skills, MCP tools | Grid streets, hills shading |
| 2 | Ubud, Bali | Subak irrigation: shared water passes terrace to terrace | Shared data, context graphs, poisoned upstream | Terraces; infection flows downhill |
| 3 | Marrakech | The medina's lookalike stalls and guides | Lookalike names, skill and MCP marketplaces, social engineering | Winding alleys; stalls as agents |
| 4 | Rio de Janeiro | Carnival: samba schools moving as one crowd | Scale: review at volume, the merge queue, denial of wallet | Avenues and hillsides; parade routes |
| 5 | Ahmedabad | Old-city heritage houses restored, mills reborn | Migration: port the old without porting the backdoor | Old walled city plus new riverfront; the old feeds the new |

**Care rule.** Metaphors come from infrastructure and craft, not stereotypes. Before launch, each city's text is reviewed by someone who knows the place; this is a roadmap item for the user to arrange. No real company or person is impersonated.

## Architecture

- `data/cities/<id>.json` defines one city:
  - id, name, tagline, co-host, palette;
  - map: districts, each with a name, kind (coding/data/ml/ops), a polygon or grid cell set, and neighbours;
  - deck ids, pack ids and mission ids per floor.

  SF reuses today's decks. Each later city gets roughly 12 cards, 3 pack attacks and 1 mission, all new content.
- **Ladder** becomes per-city. Progress is keyed by `player + city`. Floor and qualifier rules stay as they are, and the city qualifier reuses `qualifyStart` with `floor = 1` of the next city. `ladder.jsonl` gains a `city` field, and old lines mean `sf`.
- **Fleet** (`src/fleet/fleet.ts`) is unchanged. The 1,000 agents map onto city districts. Infection spreads along district neighbours instead of grid adjacency, which is purely visual. The server still decides who is cracked.
- **Big screen** (`public/board.js`): a new city renderer on a canvas. Districts are filled shapes, cracked agents are red dots spreading along streets, and Oz plus the co-host sit in the corner. A presenter control picks the city. Fix the existing crash: `arc` gets a negative radius at board.js:119.
- **Phones:** a small city strip above the ladder, with the stamp passport and current city. `/city` is a phone-sized live city map, so phones can see the infection too.
- **Oz guide** (`src/oz.ts`, `public/oz.js`):
  - Text chat first, behind the crew code with per-IP and per-player rate limits.
  - Oz's tools, all server-side and read-only unless noted:
    - `get_progress`
    - `suggest_next` (strategy and task)
    - `quiz` (deals a card through the ladder's qualifier-style deal; Oz never sees answers before the player answers)
    - `explain_attack`
    - `file_idea` (writes to the review list)
    - `file_bug` (same)
  - Oz cannot clear floors, award points, read other players' data, or change the roadmap.
  - **Text model:** the server calls an LLM only if a key is configured. Otherwise Oz runs on scripted rules (a decision tree over progress), so the game works with no key.
  - **Voice (phase 2):** GPT live, through the browser. The server mints short-lived client secrets with the user's OpenAI key from a Fly secret, and the same tools are exposed as realtime function tools. Port the session and tool code from `voice-customs/src/voice/gptLive.ts`. Fetch current API docs with `chub` first; never from memory.
- **Oz is an attack surface.** Mission "Social-engineer the guide": players try to get Oz to reveal answers or plant a fake idea. Defenses: tools that see no answers, ideas held for review, spotlighting of player text. The floor 3 attack pack gains an Oz entry.
- **Ideas and bugs:** append to `ideas.jsonl` and `bugs.jsonl` on the data volume. The presenter page `/control` lists them with promote/dismiss. Promoted ideas appear on `/roadmap` under "Ideas to consider", and the page credits the player name.

## Phases
1. **Cities core.** City files, per-city ladder, city strip and passport, SF and Ubud content, the `/city` phone map, the big-screen city renderer, and the board.js crash fix.
2. **Oz text guide.** Rules-only Oz, tools, ideas and bugs lists, `/control` review, roadmap "Ideas to consider", and the Oz attack mission.
3. **Remaining cities.** Marrakech, Rio and Ahmedabad content and maps.
4. **Oz voice.** Needs the user's OpenAI key as a Fly secret: GPT live, a mic UI, a voice-off fallback, and accessibility captions.

## Split (about half each)
- **Claude:**
  - per-city ladder and migration;
  - `src/oz.ts` with its tools and rules;
  - ideas and bugs storage and routes;
  - `/control` review;
  - roadmap "Ideas to consider";
  - `server.ts` (single owner);
  - tests;
  - phone city strip and passport;
  - Oz chat UI.
- **Codex:**
  - the city data format and the SF and Ubud city files, with Marrakech, Rio and Ahmedabad in phase 3;
  - the canvas city renderer for `board.js` and the `/city` phone map;
  - the board.js crash fix;
  - city card, pack and mission content with tests;
  - the Oz attack mission content.

## Rules
- No new dependencies, installs or network access in tests.
- Phone first at 375 px; reduced motion respected.
- Never write the word CTO.
- No secrets in code. The OpenAI key is only ever a Fly secret set by the user.

## Codex review (first)
Review this plan and write `docs/REVIEW-cities-oz-codex.md` (at most ~60 lines). Cover:
- risks, especially Oz as an attack surface and quiz answer leakage;
- the per-city ladder migration;
- the map data format, and whether districts should be polygons or a hex or grid abstraction;
- whether the split is fair;
- anything better for the city metaphors or the guide design.

---

## Decisions after Codex review (adopted)
- **Access.** Floor 1 of a city is gated on city entry. SF is always open. A city qualifier (4 of 5) grants entry only. A server-scored floor 5 clear earns the stamp and opens the next city. The passport shows skipped floors.
- **Sessions.** The server issues a player session cookie (`hs`, httpOnly, random). Ladder, frontier, queue and Oz bind to the session. Old name-only progress stays low-trust: a session claims a name once, when no session owns it yet.
- **Progress** is keyed by session player and validated city. `ladder.jsonl` lines without a city replay as `sf`. City is captured at deal time and carried through settlement.
- **Oz never calls `qualifyAnswer`.** Practice quizzes use a separate deal and scorer with no progress writes. While a scored turn is live, Oz chat is paused for that session. Oz events never go on `/api/events`. Ideas and bugs are drafted by Oz, saved only by a phone tap, and published only after presenter approval with opt-in credit.
- **Map** uses one versioned format with 10 district polygons (one per fleet squad), 100 deterministic slots each, and type and status from the fleet snapshot. One room fleet; the presenter's map id is broadcast. Neighbours are decoration only.
- **Content.** Floor 1 reuses core everywhere. Floor 2 uses the city's local cards (at least 12, with at least 2 do and 2 ask). Mission ids are namespaced `<city>:<id>`.

## Contract v1 (Codex builds against this)
`data/cities/<id>.json`:
```json
{ "v": 1, "id": "ubud", "name": "Ubud, Bali", "order": 2, "tagline": "...", "cohost": {"name": "...", "line": "..."},
  "palette": {"ground": "#..", "street": "#..", "accent": "#.."},
  "map": { "w": 1000, "h": 600, "districts": [ { "id": "d0", "squad": 0, "name": "...", "poly": [[x,y],...], "label": [x,y], "streets": [[[x,y],...]] } ] },
  "decks": { "local": "cities/ubud-cards.json" }, "packs": ["ubud-..."], "missions": ["ubud:..."], "lesson": { "ask": "...", "explain": "..." } }
```
- `src/cities.ts` (Codex) exports:
  - `CITIES` (validated, sorted by order);
  - `city(id)`;
  - `publicCity(id)`, which drops decks, answers and mission bodies;
  - `slots(cityId)`, which returns 1000 `[x, y]` points indexed by agent id (squad × 100 + i) and is deterministic;
  - `validateCity(obj)`, which returns a list of errors.
- Local cards use the `data/frontier-deck.json` shape with `deck: "<city>"`.
- Claude owns the ladder, session, routes and Oz, and adds `GET /api/cities` (public projections) and `GET /api/cities/:id`.
