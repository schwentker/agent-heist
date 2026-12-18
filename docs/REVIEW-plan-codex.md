# Agent Heist pressure test

**Verdict: CHANGE, then GO.** All three features are worth building. Missions has the strongest educational payoff. Heat needs rebalancing. Roles needs tighter scoring controls.

## 1. Top risks, ranked

| Rank | Risk | Concrete fix |
|---|---|---|
| 1 | **Unwinnable missions.** Malicious pickle files deterministically fail `vulns`. PyPI cannot pass the current live governed-registry check. | Add `failLaser` and `predictOutcome` objectives. Test every mission against actual mock results. |
| 2 | **Booth gridlock.** `queue.ts` processes attacks serially. Two unanswered human holds can consume 90 seconds. | Reduce booth approval timeout to 10 seconds. Show estimated wait. |
| 3 | **Heat bypass.** Players can queue all three attacks before their first result raises heat. | Allow one outstanding attack per player. Reject before consuming a try. |
| 4 | **Incorrect scoring.** `gate.ts` scores per item, including replays. Runtime CAUGHT can still receive the existing APPROVED bonus. | Calculate bonuses from final outcomes. Award mission credit once per attack. Exclude replays from competitive scoring. |
| 5 | **Guard credit inflation.** `recordStop()` cannot establish that a proposed rule caused a stop. | Compare the same facts under the previous and applied policies. Credit only newly blocked outcomes. |
| 6 | **Reset contamination.** Running attacks survive reset. Phone `localStorage.used` survives too. | Introduce a round ID, invalidate stale results and synchronize phone state. |
| 7 | **Agent score farming.** The proposed API lacks authoritative round timing. | Server-issued round ID, shuffled cards, enforced deadlines and one answer per issued card. |
| 8 | **Lost tries.** `submit()` increments tries before checking queue capacity. | Move all admission checks before incrementing. |

## 2. Five open questions

1. **Heat:** Too punitive. Cap total gain at two stars per attack. Make five stars a 15-second cooldown. Apply repeat penalties per player, never globally.
2. **Guard:** Presenter selection is a bottleneck. Keep presenter approval, add audience voting and a ranked shortlist. Avoid automatic policy changes.
3. **Agent:** Start with 30 shuffled cards. Add mission-derived variants later. Use a separate role leaderboard.
4. **Accessibility:** Keep all six. Lead with plain-language hooks. Explain technical names during debrief.
5. **Races:** Yes. Calculate decay from immutable timestamps, preserve fractional stars, store cooldown expiry independently and atomically claim mission bonuses. Correlate every event by `attackId`.

## 3. Incident fact-check

| Mission | Finding and primary source |
|---|---|
| event-stream 2018 | **Correct with qualification.** A new maintainer introduced `flatmap-stream`, targeting Copay wallets. Version pinning is the simulation. [npm](https://blog.npmjs.org/post/180565383195/details-about-the-event-stream-incident.html). |
| torchtriton 2022 | **Correct.** A malicious same-name PyPI dependency displaced the official Linux nightly dependency. [PyTorch](https://pytorch.org/blog/compromised-nightly-dependency/). |
| xz-utils 2024 | **Analogy only.** Backdoored 5.6.0/5.6.1 releases targeted SSH through liblzma. Explicitly disclose the skill simulation. [Original disclosure](https://www.openwall.com/lists/oss-security/2024/03/29/4). |
| MCP poisoning 2025 | **Correct research demonstration.** Hidden tool-description instructions manipulated agents. [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks). |
| Slopsquatting 2025 | **Revise.** Researchers documented hallucinated package names that attackers could register. The relevant laser is existence (`age`), rather than spelling similarity. [USENIX](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen). |
| Pickled Weights 2024 | **Correct.** JFrog discovered a Hugging Face model capable of executing code during loading. [JFrog Research](https://jfrog.com/blog/data-scientists-targeted-by-malicious-hugging-face-ml-models-with-silent-backdoor/). |

## 4. Codex / Claude contract

**File ownership is clean with four amendments.**

- Claude additionally owns `src/types.ts`, `src/agent.ts` and `src/approvals.ts`. Carry trusted `missionId` and `roundId` through execution, including refusals and holds.
- Codex exports `judgeMission(id, outcome)` accepting item, checks, preStamp, final label and enforcement, plus atomic `claimMissionBonus()`.
- Claude exposes `fire()` returning the attack ID and forwards SSE events to `missions.js`. Support missions when freeform is disabled.
- Require deterministic offline integration tests. The existing “Pin event-stream” prompt already fails the mock parser. “Pin to event-stream@3.3.6” works.

**Build order:** Missions and Heat in parallel, then Roles. Rehearse with five simultaneous phones before booth deployment.

Read-only review completed. No files changed, no `.env` files opened, and no application tests executed.
