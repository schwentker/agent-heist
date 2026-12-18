# HANDBACK: minecraft-agent-harness review for Agent Heist

Files: `REVIEW.md` (P1), `FIT.md` (P2), `PLAN.md` (P3), all in `research/minecraft-agent-harness/`. Upstream reviewed at
`775d558`. Tests were run in a throwaway container: 317 pass, 1 skip, 0 fail. Lint and format are clean. No model
calls, no game server.

## Summary

1. **What it is.** MIT, Node 22.19+. One process per agent: Mineflayer body + pi (`@earendil-works/pi-coding-agent` 0.82.0) session + about 43 tools. Clean, well-tested code.
2. **The loop.** Continuous. A fresh observation is injected before every model call and never persisted. All tool calls, including those from sandbox scripts, go through one wrapper (`src/model/session.js:386-455`). That wrapper is the seam for faults, gates and telemetry.
3. **Teams.** One JSON file per team, with `model`, `personality` and `soul` per agent. So mixed model families, team makeup, many-weak vs few-strong, and swarm size are all supported **now**.
4. **Comms.** Team mode removes public chat and limits DMs to teammates (`src/agent.js:494`, `communication.js:21`). "Talk to enemy" and "no own-team chat" are each a **small** change at existing branch points.
5. **Gaps.** No leader/role concept. Memory files are written but never read back, which matches the YC finding in code (`src/agent.js:580-587`). Budgets are effectively unlimited (`src/agent.js:629-630`).
6. **Telemetry.** Per-agent JSONL covers tool calls, failures, hits, deaths and cycles. It lacks tokens/cost, assistant text, run ids and full DM text (that's in SQLite).
7. **Fault injection** is small: one middleware in the wrapper. A **gate layer** is medium: `promote` tool → referee (Bed Wars pattern) → evidence check, plus bypass-proofing.
8. **Upstream is a code drop.** 1 commit. The outside PR was closed unmerged; the other open PR and the issue have no replies. Easy to fork, but no support.
9. **Cost.** In Minecraft, 4 agents × 30 min ≈ $26 mid estimate on Sonnet 4.6 (range $6-77), about $2 on Flash-Lite. A pipeline sim round is about $0.2-2.3.
10. **Recommendation.** Don't build Agent Heist on Minecraft. Write a TS pipeline sim that copies the harness's patterns and uses `pi-ai` for multi-provider models. Keep a thin Minecraft fork as an optional, recorded showcase (M5).

## Top 3 decisions for you

1. **Substrate.**
   - **(rec)** Custom sim first, MC as an optional M5 showcase.
   - MC-first means accepting about 10× cost, slow non-replayable runs, and embodiment noise in your metrics.
2. **Model layer for the sim.**
   - **(rec)** `@earendil-works/pi-ai`: MIT, one API across Anthropic, OpenAI and Google, so Q1 comes for free.
   - Or stay on the Anthropic SDK / Agent SDK and add OpenRouter for other families.
3. **Gate backend for M0.**
   - **(rec)** Mock it with your existing signed chain (`src/evidence.ts` `record` / `verifyChain`), with the JFrog Evidence API behind a flag in M4.
   - Or go JFrog-real from day one (credentials and latency on the critical path).

## Open questions

- **Round length and venue.** Is a swarm round live on stage (needs under 5 min, mock fallback) or offline research with results shown on stage? This changes M2 vs M4 priority.
- **Budget.** What's the $ cap per live run and per experiment matrix? I'll hard-wire it in M2.
- **Players.** Should players plant faults and forge labels from `/play`? Or do they only watch the swarm while the presenter plants them?
- **Showcase value.** Is "we reproduced the YC Minecraft findings" a beat you want? If not, drop M5 entirely.
- **Scoring "fault diagnosed".** Rules only, or are you OK with an LLM judge (extra cost, its own nondeterminism)?
- **Rooms.** Which rooms come first on the sim? I assumed Label Swap (→ F1 provenance) and Spot the Trojan Model (→ F3 fault + S4 gate).
- **Unverified guesses** to confirm in M0:
  - pi session files persist `usage` per message.
  - pi exposes a per-session model setter.
  - prismarine-item exposes 1.21 item components.
  - Real throughput at 50 agents.
