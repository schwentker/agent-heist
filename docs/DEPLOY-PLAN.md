# Deploy plan: Agent Heist on a hosted server

Goal: phones and the big screen reach the game at `https://heist.sandboxlabs.ai` from any network, without the presenter's laptop being the server. Must be usable this week, and safe to fall back from on stage.

## Constraints from the code (read before choosing a host)

1. **Single process, in-memory state.** Fleet, queue, scores, policy, approvals, RAG store, journeys, CI state all live in memory. Exactly one instance; no autoscaling, no multi-region.
2. **Long-lived SSE** at `/api/events` (15 s `: ping` keepalive already). The host proxy must allow streams of an hour or more and must not buffer.
3. **Claude Agent SDK** (`@anthropic-ai/claude-agent-sdk`) spawns the bundled Claude Code binary per attack. Needs a Linux build of the platform package (installed by `npm ci` on Linux), a writable HOME, and about 300-500 MB RAM per concurrent agent. The queue runs one attack at a time.
4. **Writes to `data/`**: `data/evidence.jsonl` (signed footage chain), `data/voice/` (ElevenLabs cache), `data/sfx/jingle.mp3` (presenter's track). `data/` also holds tracked files (`packs.json`, `cards.json`, `jingle.json`), so a volume cannot simply mount over `data/`.
5. **Secrets** read from env (and `.env` / `~/.jfrog-customs.env` locally): `ANTHROPIC_API_KEY`, `ADMIN_KEY`, `JFROG_URL`, `JFROG_TOKEN`, `ELEVENLABS_API_KEY`, `NTFY_TOPIC`, `CIRCLECI_TOKEN`, optional `EVIDENCE_KEY_PEM`, `EVIDENCE_PQ_SEED`.
6. **Runtime guard** maps `~/` paths to a decoy HOME. Runs fine in a container, but confirm the decoy dir is writable.
7. **Ephemeral keys**: without `EVIDENCE_KEY_PEM` / `EVIDENCE_PQ_SEED` the signing keys change on every restart, which breaks verification of earlier footage after a redeploy.

## Recommendation: Fly.io, one machine, one volume

Why Fly: the account is already set up, it runs a Dockerfile with a long-lived Node process, handles SSE through its proxy, offers volumes and certs, and sits in `sjc` near the venue. Render or Railway would also work. Cloudflare Workers/Pages would not (no long-lived Node process, no child processes for the Agent SDK).

### Code changes (small, before deploying)
- `DATA_DIR` env (default `./data`): evidence, voice cache and jingle go there, while tracked config stays in the repo. Touches `evidence.ts`, `voice.ts`.
- `HOST=0.0.0.0` listen (already the default) and `PORT` from env (already).
- `/healthz` route returning 200 cheaply (not `/api/state`, which builds the whole fleet snapshot).
- Trust `Fly-Client-IP` for the per-IP rate limit, because the proxy IP would otherwise rate-limit every phone together.
- Static assets: long cache for `/static/*`.
- Evidence keys: generate once and store as secrets (`EVIDENCE_KEY_PEM`, `EVIDENCE_PQ_SEED`).

### Files
`Dockerfile`
```
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data HOME=/home/heist
RUN useradd -m -d /home/heist heist && mkdir -p /data && chown heist /data
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .
USER heist
EXPOSE 8788
CMD ["npx", "tsx", "src/server.ts"]
```
`fly.toml`
```
app = "agent-heist"
primary_region = "sjc"
[build]
[env]
  PORT = "8788"
  PUBLIC_URL = "https://heist.sandboxlabs.ai"
  AGENT_MODEL = "claude-haiku-5-5"
[http_service]
  internal_port = 8788
  force_https = true
  auto_stop_machines = "off"
  auto_start_machines = true
  min_machines_running = 1
  [[http_service.checks]]
    path = "/healthz"
    interval = "15s"
    timeout = "3s"
[[vm]]
  size = "shared-cpu-2x"
  memory = "2gb"
[mounts]
  source = "heist_data"
  destination = "/data"
```

### Steps (Robert runs the Fly commands; nothing is created without him)
1. `fly apps create agent-heist`
2. `fly volumes create heist_data --region sjc --size 1`
3. `fly secrets set ANTHROPIC_API_KEY=… ADMIN_KEY=… JFROG_URL=https://sblai.jfrog.io JFROG_TOKEN=… ELEVENLABS_API_KEY=… NTFY_TOPIC=… CIRCLECI_TOKEN=… CIRCLECI_PROJECT=gh/schwentker/agent-heist EVIDENCE_PQ_SEED=… EVIDENCE_KEY_PEM="$(cat key.pem)"`
4. `fly deploy`, then `fly logs` and open `https://agent-heist.fly.dev/play`
5. Custom domain: `fly certs add heist.sandboxlabs.ai`, then in Cloudflare DNS a CNAME `heist` to `agent-heist.fly.dev`, **DNS only (grey cloud)** so Fly can issue the cert and SSE is not buffered by a second proxy. (Orange cloud works later with SSL mode Full, once verified.)
6. Upload the jingle: `fly ssh sftp shell`, then `put data/sfx/jingle.mp3 /data/sfx/jingle.mp3`
7. Rehearsal: 3 phones on cellular, one full stage run, the CircleCI beat, Q-day, and a redeploy mid-run to confirm the footage still verifies.

### Cost
shared-cpu-2x 2 GB with a 1 GB volume runs about $15-20 a month while it's always on. `fly scale count 0` between events stops the compute charge; the volume keeps the footage.

### Stage fallback
Keep the laptop path working: `npm start` plus a Cloudflare quick tunnel. Decide by 5:00 PM: if the hosted rehearsal isn't clean, the show runs from the laptop and the hosted server goes live next week.

## Risks to pressure-test
- Agent SDK binary on Linux in a slim image (glibc, ripgrep, permissions), and its memory under load.
- SSE through the Fly proxy for 60+ minutes with 100+ phones; reconnect behaviour on the phone page.
- Single machine restarts (deploys, host maintenance) lose in-memory game state mid-show. Is a snapshot to `/data` worth it?
- Rate limiting and abuse once the URL is public: admin key strength, attack queue flooding, language filter.
- Secrets: nothing in the image, no `.env` copied (`.dockerignore`), evidence keys stable.
- ElevenLabs voice cache on the volume. First play per line goes to the API: pre-warm before the show.
- JFrog evidence uploads and Xray from Fly's egress IPs (allowlists?).
- Time: about 4 hours to the show. What is the minimum safe slice for tonight?
