# REVIEW-codex-astra

[fact+source] Codex Astra architecture assignment · December 8, 2026. The assignment suggests highest effort for §§0–4 and medium for §§5–7. The runtime did not expose a verifiable effort setting.

[fact+source] Inputs read: the Dec 8 shared brief, Codex Astra assignment and figure pack in `docs/v2/`, the [build plan](/Users/andres/Downloads/build-plan-v2.md), and the template and roadmap supplied in chat and in `docs/v2/`. Both requested repositories were reachable locally. I read the [Dec 5 Agent Heist commit](https://github.com/schwentker/agent-heist/tree/7d20b22d283dd7fb50745c4633c2ed57f9fd96a7) and the [Flight Recorder reference commit](https://github.com/schwentker/ucp-flight-recorder/tree/fd3e4e8eb6331eabb7eef6da9e275cd95c3a09d1). I also inspected the current Fly configuration and two local, uncommitted references identified below. The supplied figure pack is the sole source of report measurements. The local build plan ends at §18. For the parked list referenced as §19 in the roadmap, I used the separately supplied roadmap.

## 0. Top 10 (ranked)

| Rank and change | Section | Why | Hour impact (+/−) |
|---|---|---|---:|
| 1. [opinion] Give the Stacks puzzle and the canary the same discovery rule. | Plan §§4–6 | A player who holds a redirect at the shelf should recognize the identical decision on the map. | +3 h Stacks |
| 2. [opinion] Pin the replay contract and give changed-policy runs a separate identity. | Plan §§4, 16 | A later policy can make a past failure disappear. The original verdict must remain reproducible. | 0 h within M3 |
| 3. [opinion] Use one ink-and-lamplight illustration with keyboard-accessible room entrances. | Brief, entry | The first playable question can happen within a minute. | +2 h entry |
| 4. [opinion] Start with a fixed schematic and accessible controls. | Plan §15 M2 | The four nodes and the hold/recovery sequence carry the demo. Animated travel can wait. | −4 h |
| 5. [opinion] Save accepted inputs and mastery receipts transactionally in the browser. | Brief, progress | A reload should resume the run and award each card once. | +2 h save |
| 6. [opinion] Keep the two presenter checks. Author the two attacker cards next. | Plan §§6, 8 | The UCP redirect and store cutoff each have an identifiable checker. Neither establishes cache poisoning or a malicious provider. | 0 h in first 40 |
| 7. [opinion] Use the fixed scenario to simplify the first engine milestone. | Plan §15 M1 | Hand-authored fixture timing is sufficient to demonstrate ordering, replay and recovery. | −1 h |
| 8. [opinion] Start from the verified sources and draft map contract below. | Plan §15 M0 | The implementer can spend setup time pinning fixtures and reviewing the contract. | −1 h |
| 9. [opinion] Reuse a synthesized cue, two shelf tones and visible captions. | Plan §15 M4 | The audience can identify the checker even with the projector muted. | −1 h |
| 10. [opinion] Protect both offline projector rehearsals. | Plan §15 M6 | A cold start with the network off is the release test most like Robert’s stage slot. | 0 h (keep 7 h) |

[opinion] Hour impacts are estimates against plan v2. The additions and savings net to zero. They assume one engineer, one locally available illustration or a simple original ink drawing, and access to the existing demo worktrees.

## 1. Pressure test

### 1a Cut list (what, hours saved, what's lost)

| First-40h cut | Hours freed | What the audience loses |
|---|---:|---|
| [opinion] Simplify the Phaser rollout implementation to one schematic, fixed nodes and DOM controls. Keep the renderer replaceable. | 4 | Animated dots, free camera movement and a polished map reveal. |
| [opinion] Use a fixed canary and one regional wave. Retain a seed in the run envelope and defer probabilistic balancing. | 1 | Variation on successive presenter runs. |
| [opinion] Use the inspected code paths and primary-source pairs in this review for M0. | 1 | Time for discovery outside the two release cases. |
| [opinion] Reduce audio production to short synthesized cues, captions and a mute control. | 1 | Distinctive room ambience and layered incident transitions in the first demo. |

| Revised first 40 hours | h | Acceptance |
|---|---:|---|
| [opinion] M0 · contracts and evidence | 2 | Fixed map validates. Each presenter case has a source, checker and synthetic fixture ID. |
| [opinion] M1 · shared engine | 10 | Fixed bundle order, canary, regional wave, hold, rollback, cutoff recovery and defender scoring operate on ordered inputs. |
| [opinion] M2 · round controls | 4 | Presenter can advance both waves, choose a recovery, inspect serving targets and restart by keyboard. |
| [opinion] M3 · gate history and regression | 6 | One history view explains expected fact, observation, decision and recovery. The pinned replay produces identical results in browser and headless tests. |
| [opinion] M4 · sound and captions | 1 | Shelf focus and gate decisions remain distinguishable with audio off. |
| [opinion] M5 · two sanitized fixtures and mentor copy | 3 | Bundle includes a direct/redirect pair, grant boundary examples and short authored lines. |
| [opinion] M6 · static deploy, local launch, rehearsal | 7 | From a clean browser profile with external networking disabled, complete two sub-five-minute rounds on the projector using local assets. |
| [opinion] Illustrated entry | 2 | All six entrances are navigable. Exhibits awaiting their puzzle identify what they will teach. No keys gate entry. |
| [opinion] One working Protocol Stacks puzzle | 3 | Match UCP and the store grant to their checkers, decide a changed case and carry the result into the round. |
| [opinion] Browser progress | 2 | Reload at a held canary, resume and earn one card. The migration contract below has one saved example. |
| **Total** | **40** | **[opinion] One playable room, one complete round, one replay.** |

[opinion] The first cut if the illustration or save runs long is animation and audio variation inside those milestones. Retain the regional wave, captions, the two store-boundary decisions and the offline rehearsal. The full half-hour library is a later acceptance target. A working gate-history screen is enough at hour 40. A playable Vault would consume a second room budget.

[opinion] For hours 41–160, budget 12 for the Incident Archive and its documented Postmark case, 16 for the two v1 pattern fixtures and their defenses, 10 for authored Stacks/Map Room variations, 10 for source review and US map data, 12 for save/replay compatibility, 12 for accessibility and player trials, 8 for score tuning, 10 for projector and offline hardening, 10 for incremental library art and sound, and 20 reserve. Total 120 h. This overrules v2’s December multiplayer and live-mentor timing. If multiplayer takes priority, trade it explicitly against content and reserve, including reconnection and load testing. Almanac, Workshop and Vault interactions stay in their parked order. The gate-history screen remains available throughout.

### 1b Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| [inference] A presenter clicks through a scripted sequence and calls it proof a rule ran. | H | H | Change one fixture field while keeping the seed and player action fixed. The gate must change at the expected step. |
| [inference] A player reads a high cache share as a breach rate. | H | H | Give the meter units. Identify the synthetic case separately and compare two runs with the same incident. |
| [inference] A cutoff animation implies WorkOS invalidated every issued access token. | M | H | Show issuer validity and store acceptance side by side. Test the exact equality boundary. |
| [inference] Reloading shows a current policy decision in an old replay. | M | H | Bind artifact digests to the run and fail visibly if the required version is unavailable. |
| [inference] A crash or second tab double-awards the same trophy. | M | M | Use one transaction with a save revision and a unique mastery receipt. On conflict reopen the latest save. |
| [inference] A real district or bank on the map suggests a real commercial or supervisory relationship. | M | H | Cite geography at the node. Mark every scenario lane and halt power as authored game policy. |
| [inference] A retained score can be joined back to an expired share. | M | M | Separate local full replays, expiring public summaries and retained aggregate scores at the data-model boundary. |

### 1c Contradictions inside plan v2 + brief

| Tension | Resolution |
|---|---|
| [fact+source] Plan §§3, 7 name a clock race and a both-targets-healthy win. The brief leaves the win open and leans score-only. | [opinion] End solo on deadline or completion, always show score and which targets served. A learning receipt requires an independently correct decision on a changed case. For presenter mode, count both targets healthy as rehearsal success. Decide team victory with multiplayer later. |
| [fact+source] Plan §8 has two opening “incidents.” The brief specifies two different attacker patterns and an archive of public breaches. | [opinion] Label the opening events “UCP spec rule” and “store authorization example.” Give the research patterns a separate fixture pair. Reserve real incident names for documented exhibits. |
| [fact+source] The brief names six destinations and an open library. The roadmap places Almanac, Workshop and Vault after Stacks and Archive. | [opinion] Open every entrance from the start. Ship depth in the roadmap order. A visitor can inspect a source or a sample exhibit before the full puzzle ships. |
| [fact+source] Plan §§3, 13 describe stored learning data and time-limited sharing. The brief locks seven-day links and retained score data. | [opinion] Delete link lookup and shared replay payload at expiry. Keep a score histogram by scenario/ruleset, with no replay ID, handle or deletion secret. Enforce expiry on read even when a purge job is late. |
| [fact+source] Plan §3 puts a live mentor in a Worker. §10 uses authored text in the slice. The brief calls for one voice across named guides. | [opinion] One authored voice, different guide roles. Selecting the line by rule ID also makes the experience work offline. |
| [fact+source] Plan §§3–4 says North America first. The brief says to begin regional data with the US. | [opinion] Release a US scenario on a North America frame and label the other geography outside the modeled region. |

## 2. Blueprint expansion

### 2a New rooms or room changes

| Room | Guide | Puzzle or change | What it teaches | Sim hook |
|---|---|---|---|---|
| [opinion] Map Room | Margaret Hamilton | Trace the first gate that can stop a wave before it reaches the merchant. | A node can observe a fact without authority to enforce it. | Read the same directed links, checker and target flags the wave uses. |
| [opinion] Protocol Stacks · first 40 h | Ada Lovelace, with Claude Shannon’s shelf tones | Place UCP discovery at the marketplace and the grant cutoff at the merchant. Decide an unseen variation. | Which component has enough evidence and authority to act. | Submit a checker selection and disposition. Compare against the actual rule result. |
| [opinion] Incident Archive · next | Alan Turing | In the documented Postmark impersonation, select the point where package identity was accepted. | A convincing name and a verified publisher are different pieces of evidence. | Compare an authored sequence with the expected trust boundary. Label the sequence a reconstruction. [Postmark’s notice](https://postmarkapp.com/blog/information-regarding-malicious-postmark-mcp-package/) |
| [opinion] Almanac · parked | Ada and Claude Shannon | Arrange dated chart fragments and inspect the population/unit on each. | Reported token shares describe the routed workload. | Use the same content IDs as the sim preset selector. Sort using authored period keys with ties allowed. |
| [opinion] Workshop · parked | Grace Hopper | Build a passing bundle, then repair the one fact the mentor changed. | A repair should clear the failed rule while preserving the other checks. | Branch a fixture and rerun the shared evaluator. |
| [opinion] Vault · parked | Ada Lovelace | Open a mastery receipt and replay the decision that earned it. | A score records performance. A gate record can explain the specific decision. | Read the same event log and branch metadata as the end-of-round screen. |

### 2b New builder patterns

| Name | Problem | Pattern | Source |
|---|---|---|---|
| [opinion] Facts before verdicts | A room and the round can disagree on identical evidence. | One pure evaluator consumes approved facts plus pinned policy. The room asks for a prediction and the round acts on the result. | [Existing rule split](https://github.com/schwentker/agent-heist/blob/7d20b22/src/checks/evaluate.ts) |
| [opinion] Evidence bound to a subject | A signed statement for one artifact can look persuasive beside another. | Before promotion, match the subject digest and the expected signer/builder policy. Record the check that failed. | [SLSA verification](https://slsa.dev/spec/v1.2/verifying-artifacts) · [in-toto Statement](https://github.com/in-toto/attestation/blob/main/spec/v1/statement.md) |
| [opinion] Historical replay and policy experiment | Rejudging the old inputs answers a different question once the policy changes. | Reproduce the old run first. A policy experiment gets its own version vector and parent reference. | [Existing policy replay](https://github.com/schwentker/agent-heist/blob/7d20b22/src/gate.ts) · [canonical JSON](https://www.rfc-editor.org/rfc/rfc8785) |
| [opinion] Project before persisting | A trace can contain prompts, headers and identifiers. | Construct a new object from bounded enums, integers and approved IDs. Exercise redaction on the import boundary too. | [Flight Recorder redactor](https://github.com/schwentker/ucp-flight-recorder/blob/fd3e4e8/src/recorder/redaction.ts) |

**Shared simulation boundary**

| Proposed module | Owns | Interface across the boundary |
|---|---|---|
| [opinion] Content | Stable IDs, versioned map, protocol changes, fixture facts, rules, guide lines, source register and room-to-rule index. | Validate references, compute immutable pack digests and hand a read-only bundle to the engine. |
| [opinion] Simulation | Rules, finite actions, clock, seeded choices, gate records, wave health and score. | Start from a bundle plus initial configuration. Each transition consumes one sequenced input and returns new state plus events. |
| [opinion] Scenario | Sequence of authored observations and allowed recoveries for this room or round. | Inputs describe observed facts. The engine alone produces a verdict. |
| [opinion] Client | Entry illustration, DOM controls, map renderer, text, sound and motion. | Send intents, show projections. Captions and animations consume the same decision ID. |
| [opinion] Persistence and host | Browser saves and the offline asset bundle. A later room host may admit or reject intents. | Persist accepted inputs. A future host assigns sequence numbers before broadcasting. |

[opinion] Separate immutable world data, run state and learning progress. World data holds map nodes/lanes, boundaries, fixture records and rule versions. Run state holds `tick, phase, wave, nodeHealthById, servingBundleByNode, selectedSlots, activePolicy, currentGrants, haltedNodes, rngStateByStream, nextInputIndex, awardedIncidentIds, scoreParts`. Learning progress holds mastered card revisions and the failed rule that prompted a return visit. The player can enter any room with an empty progress record. For a static chart or archive sequence, the engine can evaluate an ordering or a boundary choice from content. It need not simulate network traffic for those puzzles.

[opinion] A run header records engine build, RNG algorithm revision, seed, content/rules/map/fixture digests, initial bundle and policy, scenario ID, mode and initial state digest. Record accepted `{tick, seq, actorRole, kind, payload}` entries with a distinct fixture-observation kind. Schedule authored observations on fixed ticks. Resolve same-tick ties by a documented phase order, then sequence within phase: observation → player action → evaluation → scoring. An observation and a verdict must have separate types. A replay feeds the recorded observations once. The scheduler is disabled during playback.

[opinion] Use bounded integers for ticks, timing, score and accounting. Give each stochastic subsystem a named stream derived from the seed and stable subsystem ID. A sound cue cannot advance a route choice. Iterate entities by stable ID with a specified comparison. Canonicalize ordered events and the score breakdown as UTF-8 before hashing. A gate record carries tick, sequence, checker, rule ID/revision, node, expected value, observed value, decision, reason and causal input ID. A recovery event references the decision it repaired. [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785)

**Browser save and migration**

[opinion] Use IndexedDB with a profile record and one entry per local run. In one transaction, advance the run cursor, save newly accepted inputs and apply newly earned receipts. Use a compare-and-increment revision for two-tab conflicts. The proposed logical envelope is:

```json
{
  "saveFormat": 2,
  "revision": 8,
  "profile": {
    "currentRoom": "protocol-stacks",
    "receipts": [{"card": "discovery-origin", "revision": 1, "runId": "local-a", "seq": 4}]
  },
  "activeRun": {"runId": "local-a", "lastAcceptedSeq": 4},
  "settings": {"muted": true, "reducedMotion": true}
}
```

[opinion] Store the immutable header and accepted input list under the run ID. A checkpoint is optional and disposable. On resume, verify the versions and rebuild state up to the committed cursor. Key mastery by card ID and revision, with the earning run for inspection. A v1 save containing room visits can migrate visits to v2. It earns no mastery without a matching decision. Preserve the old record until the migration transaction commits. For an unknown newer format, open read-only. For a missing engine pack, show any saved summary as historical and offer a fresh run. On quota failure, keep playing in memory and show “Progress could not be saved.” Test starting, reloading and reopening from the same local origin before stage use. [IndexedDB transactions](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)

**Map exchange contract**

[opinion] Use a small authored graph for both the floor puzzle and the rollout. The following is the proposed JSON Schema in full. The example follows it. Ship the schema with the future implementation. This review embeds it for inspection.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Agent Heist regional scenario map",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "id", "revision", "region", "sourceIds", "nodes", "links"],
  "properties": {
    "schemaVersion": {"const": 1},
    "id": {"$ref": "#/$defs/id"},
    "revision": {"type": "integer", "minimum": 1},
    "region": {"$ref": "#/$defs/id"},
    "sourceIds": {"$ref": "#/$defs/ids", "minItems": 1},
    "nodes": {"type": "array", "minItems": 1, "maxItems": 64, "items": {"$ref": "#/$defs/node"}},
    "links": {"type": "array", "maxItems": 256, "items": {"$ref": "#/$defs/link"}}
  },
  "$defs": {
    "id": {"type": "string", "pattern": "^[a-z][a-z0-9-]{0,47}$"},
    "ids": {"type": "array", "maxItems": 32, "uniqueItems": true, "items": {"$ref": "#/$defs/id"}},
    "node": {
      "type": "object", "additionalProperties": false,
      "required": ["id", "kind", "boundary", "target", "ruleIds", "x", "y"],
      "properties": {
        "id": {"$ref": "#/$defs/id"},
        "kind": {"enum": ["bank", "reserve-bank", "marketplace", "merchant"]},
        "boundary": {"$ref": "#/$defs/id"}, "target": {"type": "boolean"},
        "ruleIds": {"$ref": "#/$defs/ids"},
        "x": {"type": "integer", "minimum": 0, "maximum": 1000},
        "y": {"type": "integer", "minimum": 0, "maximum": 1000}
      }
    },
    "link": {
      "type": "object", "additionalProperties": false,
      "required": ["id", "from", "to", "protocolIds", "basis"],
      "properties": {
        "id": {"$ref": "#/$defs/id"}, "from": {"$ref": "#/$defs/id"}, "to": {"$ref": "#/$defs/id"},
        "protocolIds": {"$ref": "#/$defs/ids", "minItems": 1}, "basis": {"const": "scenario"}
      }
    }
  }
}
```

```json
{
  "schemaVersion": 1, "id": "us-canary", "revision": 1, "region": "us",
  "sourceIds": ["fed-districts"],
  "nodes": [
    {"id":"bank","kind":"bank","boundary":"bank-local","target":false,"ruleIds":[],"x":130,"y":620},
    {"id":"reserve","kind":"reserve-bank","boundary":"regional-halt","target":false,"ruleIds":[],"x":300,"y":240},
    {"id":"market","kind":"marketplace","boundary":"discovery","target":true,"ruleIds":["ucp-direct-profile"],"x":595,"y":450},
    {"id":"shop","kind":"merchant","boundary":"store","target":true,"ruleIds":["grant-after-cutoff"],"x":845,"y":680}
  ],
  "links": [
    {"id":"canary","from":"bank","to":"market","protocolIds":["ucp"],"basis":"scenario"},
    {"id":"regional","from":"market","to":"shop","protocolIds":["authkit","ucp"],"basis":"scenario"}
  ]
}
```

[opinion] CI needs a second pass for graph semantics. Reject duplicate node or link IDs, self-links for this slice, dangling endpoints, unknown source/rule/protocol/boundary IDs, and unreachable targets from the scenario’s declared canary entry. Require the presenter map to have its specified four roles and two targets. The reserve node issues a scenario-scoped control action. It needs no invented transaction lane. Keep positions schematic, rule IDs linked to a versioned catalogue, and the regional source register offline. Use Federal Reserve geography and, if bank locations are needed, a dated FDIC BankFind snapshot. Both sources describe institutions or places. The game authors the rollout edges. [JSON Schema](https://json-schema.org/draft/2020-12) · [Federal Reserve](https://www.federalreserve.gov/aboutthefed/federal-reserve-system.htm) · [FDIC](https://api.fdic.gov/banks/docs)

[opinion] For the parked ATProto work, publish under a domain Robert controls, for example the proposed NSID `ai.sandboxlabs.agentheist.map`. Give its Lexicon a `main` record and named object definitions for nodes and links. Map IDs to bounded strings, coordinates/revisions to integers, and graph collections to bounded arrays. Run the same semantic checks after decoding either format. Pin the record’s AT URI plus CID when importing a particular revision, render a local copy offline, and preserve the internal map digest in the replay. Test JSON → record → JSON with identical canonical game fields and reject digest mismatches. Publication is opt-in and belongs after v1. [Lexicon](https://atproto.com/specs/lexicon) · [NSIDs](https://atproto.com/specs/nsid) · [record keys](https://atproto.com/specs/record-key)

### 2c New puzzles

| Room | Player action | Win check | Lesson |
|---|---|---|---|
| [opinion] Stacks | Place the profile at its checker, then decide a same-origin redirect. | Select the discovery checker and hold the changed example on `ucp-direct-profile`. | Even a same-origin redirect fails the profile rule. [Dated UCP spec](https://ucp.dev/2026-08-25/specification/overview/) |
| [opinion] Stacks, grant shelf | Decide which merchant requests proceed just before, at and after its cutoff. | Reject earlier and equal issue times. Accept a later, otherwise-valid grant. | Issuer validity and the store’s local decision can differ. [WorkOS](https://workos.com/docs/reference/workos-connect/revocation) |
| [opinion] Incident Archive | Select the first unsupported identity claim in the Postmark exhibit. | Identify acceptance of an impersonating package, then point to the evidence that distinguishes the publisher. | The notice documents impersonation. The gate is an authored teaching intervention. [Postmark](https://postmarkapp.com/blog/information-regarding-malicious-postmark-mcp-package/) |
| [opinion] Stacks, v1 extension | Choose eligible inference hosts before selecting the cheapest available route. | Reject the unapproved host and accept a different approved host with the same model. | A route change can be legitimate. Eligibility applies at every selection. [Provider routing](https://openrouter.ai/docs/guides/routing/provider-selection) |
| [opinion] Stacks, v1 extension | Compare the cached answer’s receipt with the approved context, then act on a second receipt. | Hold the mismatched entry and accept the matching one. | A successful cache read supplies no independent integrity verdict. [Semantic caching study](https://www.ndss-symposium.org/ndss-paper/when-cache-poisoning-meets-llm-systems-semantic-cache-poisoning-and-its-countermeasures/) |

[opinion] Index each missed rule by `ruleId → roomId, exerciseId`. The debrief offers the relevant shelf and preserves the original run. Earn a rules card on a correct changed example. Earn a v1 attacker-pattern trophy only after the player distinguishes a benign case from the affected one. Repeatedly reopening a hint or replay earns no new receipt.

## 3. Red team

| Pattern | Where in pipeline | Real incident/CVE/paper + primary URL | Report figure / relevance | Defense card | v1 or roadmap |
|---|---|---|---|---|---|
| [fact+source] Semantic response-cache poisoning | Reuse of an application’s saved answer | Researchers demonstrated integrity failures in semantic response caches. [Wu et al., NDSS](https://www.ndss-symposium.org/ndss-paper/when-cache-poisoning-meets-llm-systems-semantic-cache-poisoning-and-its-countermeasures/) | [inference] Fig. III.5 motivates a reuse lesson. Its input-token denominator differs from the paper’s saved responses. No attack likelihood is established. | [opinion] **Check the cache receipt**: verify the approved context, subject and author before allowing a cached decision to affect rollout. | Locked v1 |
| [fact+source] A route changes to an untrusted inference host | Router chooses an endpoint for an approved model | Researchers observed malicious behavior by third-party LLM intermediaries. A specific OpenRouter provider compromise or swap is **unverified**. [Authors’ paper](https://arxiv.org/abs/2604.08407) | [inference] Fig. VI.2 describes provider choice for a specific model. It supplies no malicious-host count or switching probability. | [opinion] **Check the serving host**: restrict candidates by host policy on every selection, then choose among the eligible routes. [Routing controls](https://openrouter.ai/docs/guides/routing/provider-selection) | Locked v1 |
| [fact+source] An approved release tag moves | Approval of a CI component → resolution at build time | The project incident thread documents compromised tags in `tj-actions/changed-files`. [Project incident](https://github.com/tj-actions/changed-files/issues/2463) · [Discoverer’s report](https://www.stepsecurity.io/blog/harden-runner-detection-tj-actions-changed-files-action-is-compromised) | [inference] No figure measures CI tag movement. Fig. IV.10 measures model age only. | [opinion] **Compare approved revision**: show a hold when the resolved immutable ID differs from the reviewed one. | Roadmap candidate, distinct from parked package dependency confusion |
| [fact+source] A trusted build system emits a compromised artifact | Build → publication → promotion | SolarWinds reported evidence of compromise in its Orion software build system. [SolarWinds SEC filing](https://www.sec.gov/Archives/edgar/data/1739942/000162828020017451/swi-20201214.htm) | [inference] No qualifying report figure. | [opinion] **Require independent evidence**: give the defender a separate trusted verification result and an option to hold promotion while evidence is missing. | Roadmap candidate. Useful limit case for the provenance lesson |

**How the locked attacker patterns play**

| Named sim parameter | Pack value, quoted exactly | Proposed effect |
|---|---|---|
| [fact+source] `cachedInputShareEarly`, `cachedInputShareLate` | Fig. III.5: “In the week of December 1, 2025, 55% of agentic input tokens were read from cache.” “By the week of November 9, 91% were.” | [opinion] Allocate a fixed synthetic input budget between cached and fresh token units. Show how many units must be recomputed when the defender invalidates the modeled cache. |
| [fact+source] `providerCatalogSize` | Fig. VI.2: “One model, 50 providers all serving the exact same weights.” | [opinion] Populate a fictional catalogue for this model-specific preset. Surface only current, cheapest eligible, and proposed replacement in the UI. |
| [fact+source] `minEffectivePricePerMillion`, `maxEffectivePricePerMillion` | Fig. VI.2: “effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens,” | [opinion] Store the endpoints as scaled integers. Use them to bound the synthetic price choices. Authored interior prices are marked synthetic. |
| [fact+source] `routingSignals` | Fig. VI.2: “Speed, uptime, cache hit rates, and available capacity in combination decide where requests are routed.” | [opinion] A recorded capacity change makes the current host unavailable. Filter for eligibility, then rank the remaining hosts using a documented game policy and stable tie-break. |

[opinion] **Cache case.** In the benign fixture, a saved application answer has a receipt for the approved context and the correct subject. In the altered fixture, the receipt refers to a different context. The player chooses reuse or rebuild. Reuse after a mismatch holds the wave under the strict policy. Rebuilding obtains a known-good fixture and incurs a recomputation cost. A deliberately permissive teaching branch shows the failed boundary and sends the player to the cache shelf. Use integer arithmetic: cached units = floor(input units × preset share), fresh units = input units − cached units. Carry rounding remainder or allocate once per whole wave. Label the recomputation cost as an authored analogy between two cache layers. The synthetic rebuild covers the whole wave only when the selected context invalidates every cached unit. A subset needs its own explicitly scoped unit count. The research paper models answer reuse. The OpenRouter figure measures cached **input tokens**. A matching receipt also cannot certify the truth of an originally approved answer. [NDSS paper](https://www.ndss-symposium.org/ndss-paper/when-cache-poisoning-meets-llm-systems-semantic-cache-poisoning-and-its-countermeasures/) · [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching)

[opinion] **Provider case.** Keep the model ID and weights label constant. A fixed fixture marks the current host unavailable and another host cheaper but outside the approved set. The defender can use an approved alternative at a stated cost, or pause if none qualify. Record selected host ID, eligibility, price and decision. A benign switch to another approved host passes. A separate observer-only fixture identifies the fictional hostile host for debrief. The player sees the available policy evidence before deciding. There are no real endpoints, routing calls or player-supplied destinations. Switch timing and host trust come from the fixture. [Intermediary study](https://arxiv.org/abs/2604.08407) · [Routing policy](https://openrouter.ai/docs/guides/routing/provider-selection)

[inference] The strongest JFrog fit is the decision **“Can I promote this artifact with the evidence I have?”** JFrog documents signed subject-bound evidence and Curation can enforce a package policy. SLSA supplies verification expectations, in-toto supplies the statement structure, and the game supplies the fixture. Those sources support an artifact-integrity card. Host eligibility belongs to inference routing. A semantic cache needs its own approval policy. JFrog’s internal prioritization of these problems is **unverified**. [JFrog Evidence](https://docs.jfrog.com/governance/docs/evidence-quick-start) · [JFrog Curation](https://docs.jfrog.com/security/docs/part-3-block-malicious-packages) · [SLSA verification](https://slsa.dev/spec/v1.2/verifying-artifacts)

[opinion] Keep the roadmap’s package dependency confusion, tool-result injection, post-revocation token replay and spend-limit evasion parked. The store lesson can establish the resource’s cutoff without adding an adversarial token-replay round. The archive uses Postmark’s real incident name. The cache and provider shelves carry the paper titles and “research demonstration”. A fabricated CVE or OpenRouter wanted poster would misidentify the evidence.

## 4. Fact check

| Claim (plan, brief, or pack) | Status | Correct value or scope | Figure label or source URL |
|---|---|---|---|
| [fact+source] Agentic input reuse rose between the two chart snapshots. | Confirmed against pack | “In the week of December 1, 2025, 55% of agentic input tokens were read from cache.” “By the week of November 9, 91% were.” Population: agentic input tokens routed on OpenRouter. | Fig. III.5 |
| [fact+source] Cache reuse can be used as the chance of receiving a poisoned answer. | Wrong | The pack measures cached input tokens. The security research studies semantic response caching. Neither supplies that probability. | Fig. III.5 · [NDSS study](https://www.ndss-symposium.org/ndss-paper/when-cache-poisoning-meets-llm-systems-semantic-cache-poisoning-and-its-countermeasures/) |
| [fact+source] The provider count and effective price spread characterize the whole model market. | Wrong | The example is DeepSeek V4.1 Flash 1017: “One model, 50 providers all serving the exact same weights.” “effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens,” | Fig. VI.2 |
| [fact+source] The report documents a malicious provider swap on OpenRouter. | Wrong | The pack gives routing conditions only. The separate intermediary paper supports the threat class. A specific OpenRouter incident is **unverified**. | Fig. VI.2 · [Authors’ paper](https://arxiv.org/abs/2604.08407) |
| [fact+source] A UCP profile redirect should hold discovery. | Confirmed | The April and August dated profiles both forbid redirects. A direct profile and a same-origin redirect give a clean control pair. The simulated response is a spec example. | [UCP April](https://ucp.dev/2026-04-08/specification/overview/) · [UCP August](https://ucp.dev/2026-08-25/specification/overview/) |
| [fact+source] WorkOS refresh-token revocation immediately kills every issued access token. | Wrong | Previously issued access tokens retain their expiry. The merchant can enforce a stricter local rule. The local demo store rejects issue times at or before its cutoff. | [WorkOS](https://workos.com/docs/reference/workos-connect/revocation) · [local store comparison](/Users/andres/dev/fr-p3/demo-store/src/state.ts) |
| [fact+source] A signed Heist decision proves SLSA build provenance. | Wrong | The Dec 5 record uses a private vault-decision predicate. Its subject hashes item description fields. Verifying SLSA build provenance requires the artifact digest, provenance predicate and trusted builder/signer expectations. | [Heist evidence](https://github.com/schwentker/agent-heist/blob/7d20b22/src/evidence.ts) · [SLSA v1.2](https://slsa.dev/spec/v1.2/verifying-artifacts) · [in-toto Statement v1](https://github.com/in-toto/attestation/blob/main/spec/v1/statement.md) |
| [fact+source] A green pipeline proves Xray completed a clean scan. | Wrong | The Dec 5 configuration converts a failing `jf audit` command to a message. The earlier lockfile gate can stop the downstream test install. Record scan availability independently of the job’s overall status. | [Dec 5 CircleCI config](https://github.com/schwentker/agent-heist/blob/7d20b22/.circleci/config.yml) |
| [fact+source] The existing replay reproduces historical decisions under their original policy. | Wrong | It reuses facts, allocates a new attack identity and executes current rules. Historical verification needs pinned original inputs and policy. | [Heist gate](https://github.com/schwentker/agent-heist/blob/7d20b22/src/gate.ts) |
| [fact+source] The project has a real incident suitable for a JFrog-oriented archive. | Confirmed | Postmark documents an impersonating npm package that stole email. A publisher check is an authored intervention. A compromise of Postmark’s official package is **unverified**. | [Postmark notice](https://postmarkapp.com/blog/information-regarding-malicious-postmark-mcp-package/) |
| [fact+source] MCP’s July 2026 change removed protocol-level sessions. | Confirmed | Use the dated changelog on a future migration card. | [MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog) |
| [fact+source] RCS and Poppy are versioned protocol references. | Confirmed | Pipecat labels Real-time Context Standard 0.1 alpha. Personal Agent Protocol publishes a 1.0 spec. Neither belongs in the two-protocol stage round. | [Pipecat](https://docs.pipecat.ai/api-reference/standards/real-time-context-standard) · [Personal Agent Protocol](https://personalagentprotocol.org/docs/1.0/spec) |
| [fact+source] The Shopify storefront tool changes were a vendor migration. | Confirmed | Shopify announced its tool and endpoint deprecation on April 22, 2026. Label the card with Shopify as issuer. | [Shopify changelog](https://shopify.dev/changelog/posts/storefront-catalog-mcp-now-implements-ucp) |
| [fact+source] x402 v2 and the A2A v1.0.1 release exist. | Confirmed | Retain dated source links for later protocol shelves. The AuthKit-before-commerce ordering on this map is a scenario policy. | [x402 v2](https://x402.org/x402-v2-launch/) · [A2A release](https://github.com/a2aproject/A2A/releases/tag/v1.0.1) |
| [fact+source] The regional halt in plan §3 is a real reserve-bank power over the modeled merchant lane. | Unverifiable | The Fed source supplies district geography. Authority over that merchant lane is unverified. Label the halt and the links as game mechanics. | [Federal Reserve](https://www.federalreserve.gov/aboutthefed/federal-reserve-system.htm) · plan §§3, 6 |

[opinion] At publication, retain the exact pack excerpt, figure label, period, denominator and scope on each Almanac card. Never interpolate a chart from two quoted snapshots. If cards share a time window, accept either order or ask the player to place them in the same window. A missing chart series remains an open content item.

## 5. Storyboard: a new player's first 10 minutes

[opinion] One new visitor, one authored mentor voice and an unlocked library. The presenter can jump directly to the round at 02:15. All sounds have captions and all placements have a keyboard alternative.

| Time (mm:ss) | Screen/room | Guide line (≤12 words) | Player action | Sound | What’s learned | Data/figure used |
|---|---|---|---|---|---|---|
| 00:00–00:30 | Illustrated library | Ada: “Which door would you trust with a merchant’s grant?” | Enter freely. Follow the grant glyph to Stacks. | Low room tone. Shelf rises on focus | The choice is about who checks. | Authored room index |
| 00:30–01:15 | Protocol Stacks | Ada: “Place the profile where someone can refuse the redirect.” | Match the UCP shelf card to the marketplace checker. | Shelf tone. Caption “Discovery” | A profile is checked at discovery. | Dated UCP rule |
| 01:15–02:15 | Protocol Stacks | Ada: “The grant still works. Who can refuse it here?” | Place the grant at the merchant and judge a fresh example. | Second shelf tone. Quiet chime | The merchant owns its local cutoff. | Store fixture |
| 02:15–02:55 | Heist · map and plan | Margaret: “Point to the first target before releasing the bundle.” | Select the marketplace, set the authored order and start. | Map tone. Caption “Canary” | Only the first wave is exposed. | Fixed US scenario |
| 02:55–03:50 | Heist · canary | Margaret: “The profile moved. Should this wave continue?” | Inspect the direct-profile expectation and hold the redirect. | Off-key cue. Hold icon | A plausible destination can violate discovery policy. | Synthetic redirect |
| 03:50–04:35 | Heist · recovery | Margaret: “Restore the approved profile. Read the gate again.” | Roll back, inspect a direct profile and release the canary. | Gate chime | The player can name what changed. | Baseline fixture |
| 04:35–05:35 | Heist · regional wave | Ada: “The issuer accepts it. Will the store?” | Compare grant issue tick with local cutoff. Reject stale grant. | Grant tone. Caption “Store hold” | Two authorities can reach different decisions. | Synthetic grant pair |
| 05:35–06:20 | Heist · merchant recovery | Ada: “Which grant can serve the next request?” | Select a grant issued after the cutoff. Restore service. | Resolved chord | Recovery changes evidence at one boundary. | Store rule |
| 06:20–07:00 | Heist · gate history | Margaret: “Show me the first decision that changed the rollout.” | Open one row, see the evidence and its recovery. | Soft chime, also visible | The player can explain the result from the record. | Same run and rule IDs |
| 07:00–08:20 | Stacks · return visit | Ada: “Same origin this time. Does the redirect pass?” | Decide a fresh variation. Earn the discovery card once. | Shelf hum. Receipt caption | A correct transfer earns mastery. | UCP same-origin control |
| 08:20–10:00 | Library · evidence shelf | Claude Shannon: “What did the chart count?” | Inspect a chart caption. Choose the measured unit, then revisit either room. | Quiet shelf tone | Cached input tokens and reused answers measure different things. | Fig. III.5. Static excerpt until Almanac ships |

[opinion] The heist occupies 02:15–07:00. The first and last minutes can be skipped on stage without cutting either recovery. The last shelf is a static teaching card on the library floor. The parked Almanac timeline and trophy shelf can arrive later.

## 6. Anything else important

**What to keep from December 5**

| Source inspected | Decision | Why |
|---|---|---|
| [fact+source] [`src/checks/evaluate.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/checks/evaluate.ts) and [`src/checks/facts.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/checks/facts.ts) separate collection and decision. | [opinion] Reuse pure rules where their inputs match exactly. Write small typed rules for profile origin, grant cutoff, cache context and provider eligibility. | Missing required evidence must hold the wave. Preserve `unavailable` separately from `notApplicable`, `pass` and a known policy violation. |
| [fact+source] [`src/gate.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/gate.ts), [`src/bus.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/bus.ts) and [`src/scoring.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/scoring.ts) use live state, wall time or process-wide collections. | [opinion] Retain the before/after policy demonstration on Fly. Rebuild ordering and defender scoring in the sim. | The old scorer explicitly rewards threats that get through. Its incentives are reversed for the defender. |
| [fact+source] [`src/fleet/fleet.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/fleet/fleet.ts) includes seeded random and hash functions alongside a fixed fleet. | [opinion] Reuse the deterministic seed logic with golden vectors if its sequence is pinned. Retain stream state in checkpoints. Use the authored graph for the new scenario. | The existing fleet topology and compatibility mix describe the older game. |
| [fact+source] [`src/ci.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/ci.ts) has a pure job summarizer and live polling. [`src/evidence.ts`](https://github.com/schwentker/agent-heist/blob/7d20b22/src/evidence.ts) signs Heist decisions. | [opinion] Borrow the job vocabulary and evidence structure. Project bounded fields into fixtures. Keep CI tokens, raw subjects and signing keys on Fly. | An unavailable scan can be displayed honestly. An internal replay digest answers reproducibility. It carries no publisher authority. |
| [fact+source] [`public/sfx.js`](https://github.com/schwentker/agent-heist/blob/7d20b22/public/sfx.js) contains browser audio cues. The local [`fly.toml`](fly.toml) configures a mounted data directory. | [opinion] Reuse selected cue shapes in the renderer. Keep the Node/SSE demo on Fly and ship the slice as local assets plus Cloudflare Workers Static Assets. | First-40h play needs no remote runtime, live application secrets or server-side save. [Cloudflare static assets](https://developers.cloudflare.com/workers/static-assets/) |
| [fact+source] In a sibling checkout, [`rollout/scenario.js`](/Users/andres/dev/agent-heist-2/rollout/scenario.js) and [`rollout/app.js`](/Users/andres/dev/agent-heist-2/rollout/app.js) already show the fixed canary, cutoff and gate history. These are local prototype files outside the Dec 5 commit. | [opinion] Reuse the interaction and projection ideas. Replace the prewritten step verdicts with evaluated facts. | Changing one fixture must be able to change the result while the presenter takes the same action. |
| [fact+source] Flight Recorder has [discovery selection](https://github.com/schwentker/ucp-flight-recorder/blob/fd3e4e8/src/domain/discovery.ts), [mocked redirect cases](https://github.com/schwentker/ucp-flight-recorder/blob/fd3e4e8/src/replay/cases.ts), [redaction](https://github.com/schwentker/ucp-flight-recorder/blob/fd3e4e8/src/recorder/redaction.ts) and [redaction tests](https://github.com/schwentker/ucp-flight-recorder/blob/fd3e4e8/tests/unit/redaction.test.ts). | [opinion] Lift the smallest fixture pair and test semantics, with an origin pointer. Preserve the difference between compatible, unsupported and unresolved. | Store only approved facts. Importing the recorder, network adapters or trace UI would enlarge both the demo and its data surface. |
| [fact+source] The separate local [demo-store state](/Users/andres/dev/fr-p3/demo-store/src/state.ts) and [store test](/Users/andres/dev/fr-p3/demo-store/tests/store.test.ts) exercise a resource-side cutoff. | [opinion] Reduce to relative ticks and two Boolean outcomes, issuer-valid and store-accepts. Give equality its own case. | Distinguishes a store rule from a live WorkOS observation. |

[opinion] **Deployment boundary.** Serve the same built static directory from a fixed localhost origin and Workers Static Assets. Vendor fonts, art, audio, fixtures and old packs required by the demo. Cold-load locally with the WAN unavailable. An already-warm browser cache cannot prove the venue path. For a later hosted room, a Durable Object can own sequencing, deduplication and reconnect cursors. Keep player IDs room-local and the presenter capability off public join links. Make cloud hosting optional on demo night.

**When a replay qualifies as a regression test**

[opinion] A golden case should be readable without a hash tool. Here is the smallest useful pair for the merchant. The ticks are invented game inputs. Both cases use the same otherwise-valid issuer grant, store cutoff tick of 20 and policy revision.

| Observed grant issue tick | Expected checker and verdict | Expected consequence |
|---:|---|---|
| 20 | [opinion] Merchant · `grant-after-cutoff` · reject grant | Hold the merchant wave and record the cutoff equality as the reason. |
| 21 | [opinion] Merchant · `grant-after-cutoff` · accept grant | Mark the upgraded merchant serving and begin earning healthy target-ticks. |

| Test | Oracle and failure the reviewer should see |
|---|---|
| [opinion] Independently authored golden trace | Freeze the initial state, complete version vector, ordered inputs and fixture observations. A reviewer approves expected gate rows and score parts from the rule definitions. Store the complete expected rows alongside hashes. A test run cannot regenerate its own expected file. |
| [opinion] Perturb exactly one observation | Change a direct profile to a same-origin redirect with the same inputs. The first difference must be the canary’s discovery verdict. Change the grant’s issue tick to equal the cutoff. The store must hold. Identify the first differing tick, rule and field. |
| [opinion] Cross-runtime and resume parity | Replay in Node, a real browser and a local Worker runtime with the network disabled. Assert the same canonical event, terminal-state and score hashes. Pause at a held canary, persist, reload and finish. Compare against uninterrupted play. |
| [opinion] Timeline integrity | Reject unknown fixture revisions, conflicting duplicate sequence numbers and decreasing ticks. A retried input with the same idempotency key produces one accepted input and one credit. Restore the initial seed, never the audio RNG. |
| [opinion] Distinguish history from a policy experiment | The original still reproduces its expected rows after a new policy is installed. A different-policy branch must carry a new run identity and parent reference even when the score happens to match. |
| [opinion] Rule and learning parity | The shelf and the wave produce the same checker, reason and result for the same input facts and policy. A changed-case mastery receipt can be awarded once. Losing a wave returns the player to the exercise indexed by the failed rule. |
| [opinion] Figure and source integrity | Validate preset units, period, population and quote against the pack label. With the incident fixture fixed, changing the cache preset changes recomputation units. Raising catalogue size alone cannot silently add hostile providers. |
| [opinion] Score and balance | Show healthy upgraded target-ticks, unique incident credit, recovery costs and ambition separately. For fixed slots, keep ambition constant. Halted or unupgraded nodes earn no serving credit. Pair seeds across halt-all, approve-all and staged recovery. Recovery should beat halt-all on the fixed serviceable case. Score teach-mode mastery separately. |

[opinion] **First player test.** Give a newcomer a structurally valid, unexpired grant that the merchant should reject. Ask them to point to the checker before revealing the feedback. Then give them a fresh grant and watch whether they reverse their decision for the right reason. Run the same exercise muted and by keyboard. Observe which boundary they choose, where they hesitate and whether they can find the confirming row. A player who passes by always holding has exposed a puzzle defect. This small test fits the initial rehearsal. The roadmap’s full room-by-room pre/post quiz can wait.

[opinion] **Decision rehearsal for JFrog.** Show three labeled fixture receipts for the same promotion decision: a completed vulnerability scan, an unavailable scan, and a verified statement for a different digest. Ask which evidence should prevent promotion and which recovery would clear that gate. Which case the intended JFrog audience wants to discuss first is better evidence of priority than a logo or a standards citation.

## 7. Questions for Robert (max 5, lettered options)

1. [opinion] Which outcome should the projector audience remember? **A.** The same profile fails the same rule in the Stacks and in the canary (recommended). **B.** An unexpired grant can still fail at the merchant. **C.** Both, with equal stage time.
2. [opinion] What should a solo player take away at the deadline? **A.** Score, serving targets and one shelf to revisit (recommended). **B.** A win only when both upgraded targets serve. **C.** A mastery result based on a changed case.
3. [opinion] Which first JFrog conversation should the archive support? **A.** Prove the artifact is the one approved for promotion (recommended). **B.** Explain how a registry blocks an impersonating package. **C.** Interpret incomplete scan evidence.
4. [opinion] If hours 41–160 get tight, what should displace content polish or reserve? **A.** Neither. Finish the two v1 patterns and run player trials (recommended). **B.** A hosted multiplayer pilot including recovery testing. **C.** A live mentor with a bounded response and authored fallback.
