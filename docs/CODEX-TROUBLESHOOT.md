Troubleshoot task for Codex. Another engineer (Claude) owns the files listed under "Do not touch". Do not commit, deploy, run `fly`, or print secrets.

Repo: ~/dev/agent-heist (TypeScript, Node 22, tsx, no build step). Read docs/ADMIN.md first.

## Symptom
Robert's local board does not work at `http://localhost:8788/?k=open-sesame-007`. He starts it with `npm start` from the repo (his `.env` has `ADMIN_KEY=open-sesame-007`, Anthropic key, JFrog vars, `PUBLIC_URL`). He has not said what "not working" looks like: blank page, console error, connection refused, 403 on keys, or startup crash. Find out; do not guess.

## Steps
1. Reproduce from a clean shell: `npm install`, `npm run typecheck`, `npm test`, `npm start`, then `curl -si localhost:8788/healthz`, `curl -si 'localhost:8788/?k=open-sesame-007' | head`, `curl -s localhost:8788/api/state | head -c 400`. Note the first failing step and the exact error text.
2. Check what the unfinished secrets and contextual work might have broken: import cycles or missing exports in `src/checks/secrets.ts`, `src/checks/contextual.ts`, `src/types.ts`; startup output; every `public/*.js` with `node --check`.
3. Check the real-Claude path with the key present: `MOCK` unset, `ANTHROPIC_API_KEY` set to a dummy value must not crash startup (a failing agent call may only fail that attack, never the server). Check JFrog on with a bad URL (URL missing `https://`) does not crash or hang startup.
4. Headless browser check (Playwright or Chrome headless): open `/?k=open-sesame-007`, collect `pageerror` and console errors, check `#fleet` has non-zero size, press `1` and confirm an attack reaches a stamp on `/api/events` within 30 s.
5. Check for a stale process on port 8788 (`lsof -i :8788`), a `PORT` env override, and a `.env` parse problem (quoted values, trailing spaces, Windows line endings). Report only variable names and lengths, never values.

## Files you may edit
`src/checks/secrets.ts`, `src/checks/contextual.ts`, `src/checks/evaluate.ts`, `src/checks/facts.ts`, `src/checks/inspect.ts`, `src/types.ts`, `src/journey.ts`, `data/packs.json`, tests under `test/`, and any file you must change to fix a crash you can prove. Keep changes minimal; each fix gets a test that fails before and passes after.

## Do not touch
`src/server.ts`, `src/config.ts`, `src/queue.ts`, `src/ratelimit.ts`, `src/evidence.ts`, `src/voice.ts`, `public/board.js`, `public/board.html`, `public/sfx.js`, `public/jingle-fx.js`, Fly files, `.circleci/`, `.github/`. If the cause is in one of them, describe it as a request at the end of your answer: file, line, why, suggested change.

## Done report
Reply with: the exact symptom you reproduced (or "could not reproduce" plus what you ran), root cause, files changed, `npm test` and `npm run test:int` output, and requests for files you may not touch. Keep it under 40 lines.
