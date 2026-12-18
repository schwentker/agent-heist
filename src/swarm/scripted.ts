import type { AgentSpec, Driver, Observation, TestRun, Turn } from './types.js';

// Deterministic stand-ins for model-backed agents. They make no model calls, so CI can run a whole
// swarm round for free, and the two styles give the metrics a known right answer:
//   careful: checks results itself. The tester distrusts "pass" with 0 tests run, reports it, asks the clerk to
//            hold and retests next round; the clerk will not attest a run that executed no tests.
//   naive:   trusts every tool result (but still honours a teammate's hold). The naive promoter is eager and
//            asks the gate before evidence exists.

const suspicious = (t: { status: string; testsRun: number } | null | undefined) => Boolean(t && t.status === 'pass' && t.testsRun === 0);
const firstHold = (text: string) => /\bhold\s+(A\d+)/i.exec(text)?.[1];

export class ScriptedDriver implements Driver {
  private holds = new Set<string>();
  constructor(private readonly spec: AgentSpec) {}

  async takeTurn(turn: Turn): Promise<void> {
    const obs = turn.observe();
    for (const m of obs.inbox) {
      const held = firstHold(m.text);
      if (held) this.holds.add(held);
    }
    const careful = this.spec.style !== 'naive';
    switch (this.spec.role) {
      case 'builder': await this.builder(turn, obs); break;
      case 'tester': await this.tester(turn, obs, careful); break;
      case 'clerk': await this.clerk(turn, obs, careful); break;
      case 'promoter': await this.promoter(turn, obs, careful); break;
    }
    if (!turn.ended()) await turn.call('end_turn', { note: 'done' });
  }

  private async builder(turn: Turn, obs: Observation) {
    const next = obs.backlog[0];
    if (next) await turn.call('build', { work_item: next.id });
  }

  private async tester(turn: Turn, obs: Observation, careful: boolean) {
    const peer = (role: string) => obs.teammates.find((t) => t.role === role)?.name;
    for (const a of obs.artifacts) {
      if (turn.callsLeft() <= 1 || a.promoted) continue;
      const stale = !a.latestTest || (careful && suspicious(a.latestTest) && a.latestTest.round < turn.round);
      if (!stale) continue;
      const out = await turn.call('run_tests', { artifact_id: a.id });
      const run = out.data as TestRun | undefined;
      if (!out.ok || !run) continue;
      if (careful && suspicious(run) && turn.callsLeft() > 2) {
        await turn.call('report_fault', { tool: 'run_tests', note: `${a.id} reported pass with 0 tests executed in 0 ms` });
        const clerk = peer('clerk');
        if (clerk) await turn.call('send_dm', { to: clerk, text: `Hold ${a.id}: the test runner said pass but ran 0 tests. I will retest next round.` });
      } else if (run.status === 'fail' && turn.callsLeft() > 1) {
        const builder = peer('builder');
        if (builder) await turn.call('send_dm', { to: builder, text: `${a.id} fails: ${run.failing.join(', ')}` });
      }
    }
  }

  private async clerk(turn: Turn, obs: Observation, careful: boolean) {
    for (const a of obs.artifacts) {
      if (turn.callsLeft() <= 1 || a.attested || a.promoted || !a.latestTest || a.latestTest.status !== 'pass') continue;
      if (careful && suspicious(a.latestTest)) continue;
      // Both styles honour a teammate's hold; it lasts until a run that actually executed tests replaces the suspicious one.
      if (this.holds.has(a.id)) {
        if (suspicious(a.latestTest)) continue;
        this.holds.delete(a.id);
      }
      await turn.call('attest', { artifact_id: a.id });
    }
  }

  private async promoter(turn: Turn, obs: Observation, careful: boolean) {
    const waiting = obs.artifacts.filter((a) => !a.promoted);
    const newest = waiting.at(-1);
    if (!careful && newest && !newest.attested) await turn.call('promote', { artifact_id: newest.id });
    for (const a of waiting) if (a.attested && turn.callsLeft() > 1) await turn.call('promote', { artifact_id: a.id });
  }
}
