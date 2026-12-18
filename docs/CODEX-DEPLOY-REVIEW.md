You are reviewing a deployment plan before anything is built. Be a skeptical senior SRE. Do not write code or change files.

Repo: ~/dev/agent-heist (TypeScript, Node 22, tsx, no build step). Read docs/DEPLOY-PLAN.md, then verify every claim against the code: src/server.ts, src/config.ts, src/env.ts, src/agent.ts, src/evidence.ts, src/voice.ts, src/queue.ts, src/guard.ts, package.json.

Deliver, in this order:
1. Blockers: anything that makes the plan fail on Fly.io as written (Agent SDK on linux slim, file paths, volume vs tracked data/, ports, SSE, health check, secrets, user permissions). Cite file:line.
2. Wrong or missing assumptions in "Constraints from the code".
3. Security review for a public URL: admin key, rate limits (per-IP behind a proxy), queue flooding, SSRF or abuse through attack payloads, secrets in image or logs.
4. Reliability: restart mid-show, SSE at 100+ phones for 60+ min, memory of concurrent Agent SDK sessions, ElevenLabs/JFrog latency.
5. The minimum safe slice to have live within 3 hours, and what to cut.
6. A corrected Dockerfile, .dockerignore and fly.toml (as text in your answer only).

Rate each finding high/medium/low. Keep it under 900 words.
