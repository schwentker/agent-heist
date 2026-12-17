const rules = {
  redirect: {
    title: 'UCP profile origin', wave: 'Canary · Marketplace',
    expected: 'Direct HTTPS profile response from the merchant origin.',
    observed: 'The synthetic profile returned HTTP 302.',
    recovery: 'Rollback restored the approved profile. The canary can proceed.',
  },
  grant: {
    title: 'Merchant revocation cutoff', wave: 'Regional wave · Demo merchant',
    expected: 'Access grant issued after the merchant’s revocation cutoff.',
    observed: 'An unexpired grant was issued before the cutoff.',
    recovery: 'The simulator replaced the stale grant with a fresh one. The merchant can proceed.',
  },
};

export const healthLabels = {
  queued: ['◇', 'Queued'],
  hold: ['⏸', 'Held'],
  healthy: ['✓', 'Healthy'],
};

export const steps = [
  { phase: 0, label: 'RELEASE BUNDLE', title: 'Check the install order', copy: 'Install identity before commerce so the marketplace can verify grants at the gate.', action: 'Launch canary', note: '✓ Dependency satisfied' },
  { phase: 1, label: 'UCP · SPEC RULE', title: 'Canary held at discovery', copy: 'The marketplace profile redirected. The discovery gate paused this wave before rollout.', action: 'Roll back profile', note: '⏸ Marketplace gate held', hold: true, node: 'market', status: 'hold', rule: 'redirect' },
  { phase: 1, label: 'CANARY RECOVERED', title: 'Marketplace is healthy', copy: 'The approved profile passed discovery. Widen the rollout to the demo merchant.', action: 'Launch regional wave', note: '✓ Canary gate cleared', node: 'market', status: 'healthy', rule: 'redirect' },
  { phase: 2, label: 'AUTHKIT · AUTHORIZATION EXAMPLE', title: 'Merchant rejected a stale grant', copy: 'The grant still had time left. The merchant rejected it because it predated the store’s cutoff.', action: 'Revoke and reissue grant', note: '⏸ Merchant gate held', hold: true, node: 'merchant', status: 'hold', rule: 'grant' },
  { phase: 2, label: 'REGIONAL WAVE RECOVERED', title: 'Both targets are healthy', copy: 'The merchant accepted the fresh grant. Review the gates and the recovery at each wave.', action: 'Review gate history', note: '✓ Rollout complete', node: 'merchant', status: 'healthy', rule: 'grant' },
  { phase: 3, label: 'REPLAY', title: 'Release completed', copy: 'Two gates held rollout traffic. Review the observed facts and how each target recovered.', action: 'Play again', note: '✓ 2 of 2 targets healthy' },
];

export function initialState() {
  return { step: 0, reversed: false, health: { market: 'queued', merchant: 'queued' }, history: [] };
}

export function advance(state, intent) {
  if (intent === 'reset') return initialState();
  if (intent === 'swap') return state.step === 0 ? { ...state, reversed: !state.reversed } : state;
  if (intent !== 'continue' || state.reversed) return state;
  const step = state.step + 1;
  const next = steps[step];
  if (!next) return initialState();
  if (!next.rule) return { ...state, step };
  const rule = rules[next.rule];
  const record = next.hold
    ? { ...rule, observed: rule.observed, decision: '⏸ HOLD', hold: true }
    : { ...rule, observed: rule.recovery, decision: '✓ PASS', hold: false };
  return {
    ...state,
    step,
    health: { ...state.health, [next.node]: next.status },
    history: [...state.history, record],
  };
}
