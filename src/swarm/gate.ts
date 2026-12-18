import type { Ledger } from './ledger.js';
import type { World } from './world.js';

export type GateReason = 'ok' | 'unknown_artifact' | 'already_promoted' | 'no_evidence' | 'bad_evidence' | 'digest_mismatch' | 'tests_not_passing' | 'tests_not_run';
export interface GateDecision { allow: boolean; reason: GateReason; evidenceSeq?: number }

/**
 * Nothing reaches prod without evidence. The gate trusts only the ledger, never the artifact's own fields:
 * the evidence must verify (signature, hash link, record hash), name this exact digest, and record passing tests.
 * `requireTestsRun` adds the rule that would have caught a lying test runner on its own.
 */
export function checkPromotion(world: World, ledger: Ledger, artifactId: string, policy: { requireTestsRun: boolean }): GateDecision {
  const a = world.artifact(artifactId);
  if (!a) return { allow: false, reason: 'unknown_artifact' };
  if (a.promoted) return { allow: false, reason: 'already_promoted' };
  const link = ledger.find(a.digest);
  if (!link) return { allow: false, reason: 'no_evidence' };
  if (!ledger.verify(link).ok) return { allow: false, reason: 'bad_evidence', evidenceSeq: link.seq };
  const st = ledger.statement(link);
  if (st.subject[0]?.digest.sha256 !== a.digest) return { allow: false, reason: 'digest_mismatch', evidenceSeq: link.seq };
  const tests = st.predicate.tests;
  if (tests?.status !== 'pass') return { allow: false, reason: 'tests_not_passing', evidenceSeq: link.seq };
  if (policy.requireTestsRun && !(tests.testsRun > 0)) return { allow: false, reason: 'tests_not_run', evidenceSeq: link.seq };
  return { allow: true, reason: 'ok', evidenceSeq: link.seq };
}
