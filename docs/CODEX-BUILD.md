You are building the hosted (Fly.io) half of Agent Heist. Another engineer (Claude) is working on the same repo at the same time, so stay strictly inside the files listed under "Yours". Do not deploy, do not run any `fly` command that creates or changes anything, do not commit, and do not print secrets.

Repo: ~/dev/agent-heist (TypeScript, Node 22, tsx, no build step). Read docs/DEPLOY-PLAN.md and your own review in docs/CODEX-DEPLOY-REVIEW.md for context.

Already done by Claude (now in the repo, don't redo):
- `/healthz` returns 200 "ok" (src/server.ts)
- `DATA_DIR` (footage chain, voice cache, jingle) and `SANDBOX_DIR` (agent work dir and decoy home) in src/config.ts, used by evidence.ts, voice.ts, guard.ts, agent.ts. Tracked JSON stays in ./data.
- `TRUST_PROXY=1` trusts Fly-Client-IP / CF-Connecting-IP. Otherwise they're trusted only from a loopback peer (cloudflared).
- `MAX_QUEUE` (default 25) caps the audience queue. `FREEFORM=0` limits phones to pack attacks (server-side check; the phone hides custom attacks).
- `/api/admin/*` is POST only. The default `change-me` key works only from loopback without proxy headers. The key isn't printed when stdout isn't a TTY.

Yours (only these files):
1. `Dockerfile`, `.dockerignore`, `fly.toml` (new). Based on your proposed slice, plus:
   - `DATA_DIR=/data` and `SANDBOX_DIR=/data/sandbox` on a Fly volume `heist_data`. Create and chown the dirs at container start (entrypoint script `scripts/fly-entrypoint.sh` is yours too), because the volume mounts after build.
   - `TRUST_PROXY=1`, `FREEFORM=0`, `MOCK=1` for the rehearsal profile, behind an env switch so a later "live" profile only needs secrets plus `MOCK=0`.
   - Exactly one machine (note `--ha=false` in the docs).
2. `src/evidence.ts`: on boot, reload the chain from `${config.dataDir}evidence.jsonl` so a restart keeps verifying and appending to the same chain. It needs the same keys: if `EVIDENCE_KEY_PEM` / `EVIDENCE_PQ_SEED` are missing, start a fresh chain file (rename the old one with a timestamp) instead of producing a broken chain. Keep the exported API unchanged.
3. Canned checks for hosted rehearsal: `OFFLINE=1` makes registry, vuln and governed facts deterministic with no network (`src/checks/facts.ts` only; keep `inspect.ts` unchanged if you can). Typosquats and nonexistent names must still trip ALARM. Base it on the existing name and popularity data.
4. `scripts/fly-smoke.sh` (new): with Docker (colima is installed), build the image, run it with `-e MOCK=1 -e OFFLINE=1 -e ADMIN_KEY=smoke-test-key`, and check `/healthz`, `/api/packs`, `/play`, then one pack attack through `/api/attack` reaching a stamp on `/api/events` within 30 s. Also report peak memory (`docker stats --no-stream`). Run it and include the output.
5. `docs/FLY.md` (new): exact commands for Robert, in order: apps create, volume, secrets (names only), `fly deploy --ha=false`, verify one machine, certs and the Cloudflare CNAME (DNS only), jingle upload via sftp, rollback, scale to 0. Plus a 10-line rehearsal checklist.
6. Tests: add `test/offline.test.ts` for canned facts and the chain reload. `npm test` and `npm run test:int` must stay green.

Not yours: everything else, especially src/server.ts, src/config.ts, public/*, src/queue.ts, src/agent.ts, src/guard.ts, src/voice.ts. If you need a change there, write it as a short request at the end of your answer and Claude will make it.

When done, reply with: the files changed, the test output, the smoke test output (including peak memory), and anything you'd still call a blocker for a public rehearsal.
