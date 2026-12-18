import { advance, healthLabels, initialState, steps } from './scenario.js';
import { attachMap } from './map.js';

const get = (id) => document.getElementById(id);
const phases = [...document.querySelectorAll('.phases li')];
const bundle = get('bundle');
const swap = get('swap');
const action = get('action');
const entries = get('entries');
const empty = entries.firstElementChild;
const paintMap = attachMap(get('network'));
const slots = [...bundle.children];
let state = initialState();

function renderHistory() {
  if (!state.history.length) {
    entries.replaceChildren(empty);
    return;
  }
  entries.replaceChildren(...state.history.map((record) => {
    const item = document.createElement('article');
    item.className = 'entry';
    const top = document.createElement('div');
    top.className = 'entry-top';
    const title = document.createElement('strong');
    title.textContent = record.title;
    const verdict = document.createElement('span');
    verdict.className = record.hold ? 'verdict hold' : 'verdict';
    verdict.textContent = record.decision;
    top.append(title, verdict);
    const detail = document.createElement('p');
    detail.textContent = `${record.wave} · Expected: ${record.expected} Observed: ${record.observed}`;
    item.append(top, detail);
    return item;
  }));
}

function render(historyChanged = true) {
  const step = steps[state.step];
  phases.forEach((phase, index) => {
    if (step.phase === index) phase.setAttribute('aria-current', 'step');
    else phase.removeAttribute('aria-current');
  });
  get('phase-name').textContent = phases[step.phase].lastChild.textContent.trim();
  get('brief-label').textContent = step.label;
  get('brief-title').textContent = step.title;
  get('brief-copy').textContent = step.copy;
  action.firstElementChild.textContent = step.action;
  action.disabled = state.reversed;
  const note = get('action-note');
  note.dataset.tone = state.reversed || step.hold ? 'hold' : 'ready';
  note.textContent = state.reversed ? '⏸ AuthKit must be installed before UCP' : step.note;
  swap.hidden = state.step !== 0;
  bundle.hidden = state.step !== 0;
  const ordered = state.reversed ? [...slots].reverse() : slots;
  bundle.replaceChildren(...ordered);
  ordered.forEach((slot, index) => { slot.firstElementChild.textContent = `0${index + 1}`; });
  for (const [node, status] of Object.entries(state.health)) {
    const [icon, label] = healthLabels[status];
    const marker = document.querySelector(`[data-node="${node}"]`);
    marker.dataset.health = status;
    marker.querySelector('.node-icon').textContent = icon;
    marker.querySelector('small').textContent = label.toUpperCase();
    const health = get(`${node}-health`);
    health.textContent = `${icon} ${label}`;
    health.dataset.health = status;
  }
  const healthy = Object.values(state.health).filter((status) => status === 'healthy').length;
  get('health-count').textContent = `${healthy} / 2 HEALTHY`;
  const count = state.history.length;
  get('history-count').textContent = `${count} ${count === 1 ? 'DECISION' : 'DECISIONS'}`;
  if (historyChanged) renderHistory();
  paintMap(state.health);
}

function dispatch(intent) {
  const oldHistory = state.history;
  state = advance(state, intent);
  render(oldHistory !== state.history);
}

action.addEventListener('click', () => dispatch('continue'));
swap.addEventListener('click', () => dispatch('swap'));
get('reset').addEventListener('click', () => dispatch('reset'));
render();
