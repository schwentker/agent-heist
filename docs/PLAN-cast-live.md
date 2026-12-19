# The cast: one live agent, five guises

The agent from the cities plan ("Oz") becomes one in-game agent that changes costume with its role. The mockup is at `public/cast.html`. The Oz decisions in `docs/PLAN-cities-oz.md` still hold.

## Guises
| Guise | When it appears | Tools it may call (all validated on the server) |
|---|---|---|
| Guide | first visit, between floors, when a player is stuck | `hint(floor)`, `route(player)`: read-only |
| Sage | after a loss or a near miss | `explain(attack_id)`: reads /learn content only |
| Questioner | between rounds | `practice_card()`, `practice_answer()`: a separate deck and scorer that never write progress |
| Joker | after an alarm, at the heist party | none |
| Bug collector | when a player reports a bug or an idea | `draft_bug(text)`, `draft_idea(text)`: drafts only; the player taps Save, then the presenter approves before anything is published |

The server picks the guise from the game state, never from what the player says. The client can only ask for a guise the server allows.

## Hard rules (carried over from Codex's review)
- The agent never calls `qualifyAnswer`, and it can't see answers to scored cards.
- Chat and voice pause during a player's scored turn.
- Agent events never go on the public `/api/events` stream.
- Text from tool results and from players is treated as data, never as instructions.
- Every spoken line has a caption.

## Voice, in three stages
1. **Now: your ElevenLabs clone ("Selfie").**
   - Scripted moments use pre-generated clips: greetings, the sage's lessons for each of the 18 attacks, and the joker's heckles.
   - The clips are rendered once, stored as files, and played by the client like the existing preloaded Oz clips, so there's no API key at runtime. This follows today's rule that Oz plays only preloaded clips and never says arbitrary text.
2. **Live text: the agent in a chat bubble.**
   - The guise is shown as a small costume figure in the corner of `/play`.
   - The model sits behind a server route with tool validation and a per-player rate limit.
3. **GPT live voice.**
   - Reuse the `voice-customs` pattern (`src/voice/gptLive.ts`): a server-side session (`gpt-live-1.1`) with server-only tools on a backend model, and the client never holding a key.
   - Each guise gets its own instructions and its own tool allowlist.
   - The live voice will be an OpenAI voice, not your clone. To keep your voice live, the model would answer in text and ElevenLabs would stream the speech. That adds latency and needs an ElevenLabs API key as a Fly secret.
   - Needs `OPENAI_API_KEY` set as a Fly secret, by you. Before writing this code, check the current live-session docs.

## Build order
1. Costume figures as SVG components (from `cast.html`), each with its movement, honouring reduced motion.
2. Guise state machine on the server, plus `GET /api/cast/state`.
3. Pre-generated ElevenLabs clips for the scripted lines, with captions.
4. Text chat with the five tool allowlists, plus tests that prove the hard rules.
5. GPT live voice, after the secret is set.

## Done (steps 1, 2 and 4, rules mode: no API key)
- **Figures** (`public/cast.js`): the five costumes from the plates as SVG, each with its one movement, all still under `prefers-reduced-motion`. `/cast` (the gallery, `public/cast.html`) now draws its figures from the same file.
- **Widget on `/play`**: the figure, a caption and a text box. On a wide screen it stands in the gutter beside the page; under 680px it docks in a slim bar under the page, which reserves the room, so it never sits over a control. It hides while the intro's sticky buttons show, and closes and dims during a scored turn. Quick buttons per guise (Where next?, Practice card, Do/Refuse/Ask, Save); "Report" asks for the bug collector.
- **State machine** (`src/cast.ts`): the server picks the guise from what the game already announces on the bus (rounds, alarms, ladder clears), never from what the player types. Priority: party, then alarm (joker); three losses since a clear (guide, stuck); a loss or near miss (sage); a floor just cleared (guide); a round just played (questioner); first visit or idle (guide). The client can ask only for the collector.
- **Routes**: `GET /api/cast/state`, `POST /api/cast/say`, `POST /api/cast/save` (crew code applies), `GET /api/cast/board` (published items only), and for the presenter (`ADMIN_KEY`) `GET /api/cast/drafts`, `POST /api/cast/approve` (`d: approve` or reject) and `POST /api/cast/party` (`on: false` to end it).
- **Tools**: exactly the table above, through one gate (`callTool`). `explain` reads the /learn page; the questioner uses `data/practice-deck.json`, 12 cards no scored deck shares, scored in memory only. Drafts go to `bugs.jsonl` / `ideas.jsonl` in `DATA_DIR` as `draft`, then `saved`, then `published` or `rejected`.
- **Rate limit**: 20 messages a minute per player, 240 per IP (`src/ratelimit.ts`).
- **Hard rules, tested** in `test/cast.test.ts`: no `qualifyAnswer` or scored deck in the cast, and no scored card id or tell in any reply; chat pauses during an Agent round, a qualifier or a review-queue round; the cast never emits on the bus; the guise can't be picked by the client; drafts stay private until the presenter approves; practice leaves the ladder and `ladder.jsonl` untouched. Small read-only helpers say whether a player has a scored turn running (`inScoredRound`, `inQualifier`, `inReview`).
- **Clip manifest** (step 3, files still to render): `tools/cast-vo-manifest.json`, 36 lines: 12 greetings across the five guises, one sage lesson for each of the 18 attacks, and 6 joker heckles. Each points to `public/audio/cast/<id>.mp3`. The server offers a clip only when the file exists, and the widget plays it only while the chat panel is open. Captions always show, and the layout doesn't change.

Not done: step 3's audio files, step 5 (GPT live voice), and a presenter screen for the drafts (the routes are there; `/control` doesn't show them yet).
