# Agent Heist admin guide

Run commands from the repo root (`~/dev/agent-heist`) unless noted. Presenter-only: it names where keys live but never contains one.

## 1. Where things run

| Place | Address | Notes |
| --- | --- | --- |
| Your Mac | `http://localhost:8788` | Real Claude agent if `ANTHROPIC_API_KEY` is in `.env`. Show from here. |
| Cloudflare tunnel | `https://heist.sandboxlabs.ai` | Points at the Mac. `PUBLIC_URL` must match, without `/play`. |
| Fly rehearsal | `https://agent-heist.fly.dev` | Mock mode: canned checks, scripted agent, phones fire packs only. |

## 2. Screens

| Page | For | Path |
| --- | --- | --- |
| Board | big screen | `/` or `/board` |
| Phone | players (QR on the board) | `/play` |
| Remote | presenter phone or laptop | `/control` |
| Journey map | second screen | `/map` |
| Evidence | verify, tamper, Q-day | `/evidence` |
| Approvals | human check | `/approve/<id>` (link arrives on ntfy) |

Open each presenter page once with the key in the link, then plain paths work (the browser remembers it per site):

```
http://localhost:8788/?k=YOUR_ADMIN_KEY
https://agent-heist.fly.dev/?k=YOUR_ADMIN_KEY
```

Print the Fly link without showing the key on screen history elsewhere:

```
echo "https://agent-heist.fly.dev/?k=$(grep ADMIN_KEY ~/agent-heist.fly.env | cut -d= -f2)"
```

Keys live in: `.env` (Mac) and `~/agent-heist.fly.env` (Fly). If a key box keeps appearing: wrong key for that site, or the server runs old code (redeploy). Clear a bad saved key in the browser console: `localStorage.removeItem('vk')`, then reload.

## 3. Keys on the board

`H` keys panel. Hold `S` + `X` together for sound effects. Any attack key closes the panels. `Esc` closes them too.
Space next attack, 1 prompt, 2 skill, 3 MCP, 4 poison model, 5 poison RAG, letter O alarms on/off, P new rule, R replay, Y/N approve or deny, U rug pull, Q Q-day, Shift+Q post-quantum re-key, E evidence, I liquid ingest, S shadow AI sweep, Z zoom 10,000, D CircleCI live, Shift+D CircleCI rehearsal, F lyrics only (Shift+F jingle + lyrics), K curtain, V voice, M mute.

## 4. Mac: start, stop, rebuild

```
npm install
npm start
npm run mock
```
Stop with Ctrl+C in that terminal. Restart after any `src/` change (public/ files only need a browser reload). Mock mode (`MOCK=1`) uses the scripted agent and needs no Anthropic key.

Cloudflare tunnel (hostname `heist.sandboxlabs.ai`): run your usual `cloudflared tunnel run` command in a second terminal. Check: `curl -fsS https://heist.sandboxlabs.ai/healthz`.

## 5. Resets

| What | How |
| --- | --- |
| Whole game (queue, scores, fleet, policy, chain archived) | POST `/api/admin/reset` with the key, or the Reset button on `/control` |
| Rules back to default | Reset, or `P` with a new rule |
| Alarms | `O` |
| Packs shown on phones | toggles on `/control` (or env `PACKS=easy,sneaky`) |
| Fly restart | `fly machine restart <id> --app agent-heist` (queue, scores reset; evidence chain stays on the volume) |

```
curl -s -X POST -H "x-admin-key: $KEY" https://agent-heist.fly.dev/api/admin/reset
```

## 6. Fly commands

```
fly status --app agent-heist
fly machine list --app agent-heist
fly checks list --app agent-heist
fly logs --app agent-heist
fly deploy --app agent-heist --ha=false
fly scale count 0 --app agent-heist
fly scale count 1 --app agent-heist
curl -fsS https://agent-heist.fly.dev/healthz
```
Update secrets: edit `~/agent-heist.fly.env`, run `fly secrets import --app agent-heist < ~/agent-heist.fly.env`, then deploy. Keep the same `EVIDENCE_KEY_PEM` and `EVIDENCE_PQ_SEED` on every deploy or startup refuses. Full steps and rollback: `docs/FLY.md`.

## 7. Tests and checks

| Command | What it checks |
| --- | --- |
| `npm test` | unit tests (about 35) |
| `npm run test:int` | end to end, JFrog tests skip without credentials |
| `npm run typecheck` | TypeScript |
| `npm run eval` | 51 attack cases against the gates |
| `npm run audit:vault` | lockfile audit (what CircleCI `vault-gate` runs) |
| `scripts/fly-smoke.sh` | Docker build plus smoke test of the Fly image |

Re-run only what failed while fixing.

## 8. Health and logs

| Where | What |
| --- | --- |
| Terminal running `npm start` | mode line (jfrog, xray, voice), CircleCI poll warnings |
| `GET /api/state` | current fleet, policy, packs, ci |
| `GET /api/evidence` and `/api/evidence/verify` | signed footage chain and its check |
| `GET /api/journeys` | per-crew paths for `/map` |
| `data/evidence.jsonl` | the chain on disk (Fly: `/data/evidence.jsonl`) |
| `fly logs --app agent-heist` | hosted server output |

## 9. JFrog

| Need | Where |
| --- | --- |
| Platform | `https://sblai.jfrog.io` |
| Footage files | Application > Artifactory > Artifacts > `vault-footage` |
| Package cache | Artifacts > `npm-remote` |
| CI builds and evidence | Builds > `agent-heist`, `agent-heist-circleci` (Evidence tab) |
| Xray scans | Application > Xray > Scans List |
| Curation | Application > Curation > Policies |
| MCP for Claude | `https://sblai.jfrog.io/mcp` |

Env: `JFROG_URL` (with `https://`), `JFROG_TOKEN`, `JFROG_NPM_REMOTE`, `JFROG_EVIDENCE_REPO`, `JFROG_HF_REMOTE`, `USE_XRAY=1`, `JF_MALICIOUS_SCAN=1`. Setup helper: `scripts/jfrog-setup.sh`.

## 10. CircleCI

| Need | Where |
| --- | --- |
| Pipelines and job logs | `https://app.circleci.com` > project `agent-heist` |
| `vault-gate` report | job > Artifacts > `vault-audit.json` |
| Test Analytics | job > Tests tab, project > Insights |
| Hosted MCP for Claude | `https://mcp.circleci.com/v1/mcp` |
| Board live panel | env `CIRCLECI_TOKEN`, `CIRCLECI_PROJECT`, optional `CIRCLECI_BRANCH` |

```
scripts/ci-stage.sh
scripts/ci-stage.sh --clean
```
First pushes a `stage/agent-dep-HHMMSS` branch with the fake `anthropic-ai-sdk` so the gate turns red live. Second removes the stage branches. Board keys: `D` live poll, `Shift+D` rehearsal.

## 11. Other env switches

`PUBLIC_URL`, `ADMIN_KEY`, `PORT`, `MOCK`, `OFFLINE`, `PACKS`, `FREEFORM=0` (phones fire packs only), `MAX_QUEUE` (25), `TRIES_PER_PLAYER` (3), `IP_PER_MIN` (60), `TRUST_PROXY=1` (Fly), `DATA_DIR`, `SANDBOX_DIR`, `ELEVENLABS_API_KEY`, `NTFY_TOPIC`. Template: `.env.example`.

## 12. Before doors

1. `npm start`, tunnel up, `/healthz` ok.
2. Board open with key saved, `/map` on a second screen.
3. Phone test on cellular: scan QR, fire one pack, see lasers and stamp.
4. Soundtrack playing from its own device.
5. Reset the game (section 5) so scores start at zero.
