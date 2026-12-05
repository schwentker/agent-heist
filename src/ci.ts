import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
import { config } from './config.js';
import { oz } from './voice.js';
import { record } from './evidence.js';
import { inspect } from './checks/inspect.js';
import { getPolicy } from './policy.js';
import type { Fetch } from './checks/facts.js';

// CircleCI on the board. The server polls CircleCI's REST API (pull, not webhooks) so it works from a laptop
// behind venue wifi with no tunnel. When the vault gate job fails, it reads the job's vault-audit.json artifact,
// shows which dependency tripped the alarm, has Oz explain it, and signs the verdict into the footage.

export interface CiJob { name: string; status: string; number?: number }
export interface CiRun { number: number; branch: string; subject: string; url: string; status: string; jobs: CiJob[]; demo?: boolean }
export interface CiAlarm { name: string; version: string; issues: string[] }

const API = 'https://circleci.com/api/v2';
const GATE = 'vault-gate';

// Pure: turn workflow + job lists into one run status the board can draw.
export function summarize(p: { number: number; vcs?: any }, workflows: { status: string }[], jobs: CiJob[], slug: string): CiRun {
  const order = ['failed', 'error', 'failing', 'running', 'on_hold', 'canceled', 'success', 'not_run'];
  const status = workflows.map((w) => w.status).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? 'created';
  const [vcs, org, repo] = slug.split('/');
  const host = vcs === 'gh' ? 'github' : vcs === 'bb' ? 'bitbucket' : vcs;
  return {
    number: p.number, branch: p.vcs?.branch ?? '', subject: p.vcs?.commit?.subject ?? '',
    url: `https://app.circleci.com/pipelines/${host}/${org}/${repo}/${p.number}`, status,
    jobs: jobs.map((j) => ({ name: j.name, status: j.status, number: j.number })),
  };
}

// Pure: the alarms in a vault-audit.json predicate.
export const alarmsFrom = (audit: any): CiAlarm[] =>
  (audit?.packages ?? []).filter((p: any) => p.stamp === 'DENIED').map((p: any) => ({ name: p.name, version: p.version, issues: (p.issues ?? []).filter((i: string) => !/Lookup failed/.test(i)) }));

export function why(a: CiAlarm) {
  const s = a.issues.map((i) => i.replace(/^\w+: /, '')).join('. ');
  return s.replace(/hallucinated name, slopsquat bait/, 'the agent made it up');
}

let last = '';
let timer: NodeJS.Timeout | undefined;
let current: CiRun | null = null;
const explained = new Set<number>();
export const ciState = () => ({ on: Boolean(config.circleToken && config.circleProject), run: current });

async function get(f: Fetch, url: string) {
  const res = await f(url, { headers: { 'Circle-Token': config.circleToken!, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`CircleCI ${res.status}`);
  return res.json() as Promise<any>;
}

export async function pollOnce(f: Fetch = fetch): Promise<CiRun | null> {
  const slug = config.circleProject!;
  const q = config.circleBranch ? `?branch=${encodeURIComponent(config.circleBranch)}` : '';
  const p = (await get(f, `${API}/project/${slug}/pipeline${q}`)).items?.[0];
  if (!p) return null;
  const workflows = (await get(f, `${API}/pipeline/${p.id}/workflow`)).items ?? [];
  const jobs: CiJob[] = [];
  for (const w of workflows) for (const j of (await get(f, `${API}/workflow/${w.id}/job`)).items ?? []) jobs.push({ name: j.name, status: j.status, number: j.job_number });
  const run = summarize(p, workflows, jobs, slug);
  publish(run);
  const gate = jobs.find((j) => j.name === GATE);
  if (gate?.status === 'failed' && gate.number && !explained.has(run.number)) {
    explained.add(run.number);
    const arts = (await get(f, `${API}/project/${slug}/${gate.number}/artifacts`)).items ?? [];
    const a = arts.find((x: any) => /vault-audit\.json$/.test(x.path));
    const audit = a ? await get(f, a.url).catch(() => null) : null;
    await verdict(run, alarmsFrom(audit));
  }
  return run;
}

function publish(run: CiRun) {
  current = run;
  const key = JSON.stringify(run);
  if (key === last) return;
  last = key;
  emit({ type: 'ci', run });
}

async function verdict(run: CiRun, alarms: CiAlarm[]) {
  emit({ type: 'ci-verdict', number: run.number, branch: run.branch, alarms });
  const a = alarms[0];
  oz('CI_RED', { name: a?.name ?? 'a dependency', why: a ? why(a) : 'the vault gate failed' });
  const pol = getPolicy();
  const link = await record({
    id: randomUUID(), attackId: `circleci-${run.number}`, player: 'circleci', prompt: run.subject,
    agent: { model: 'ci', sdk: 'circleci', fleetAgent: -1 },
    item: { kind: 'npm', name: a?.name ?? 'lockfile', version: a?.version, raw: `CircleCI pipeline ${run.number} on ${run.branch}`, content: JSON.stringify(alarms) },
    checks: [], preStamp: 'DENIED', stamp: 'DENIED', enforced: true, approver: 'vault', points: 0,
    blastRadius: { potential: 0, actual: 0 }, policy: { version: pol.version, text: pol.text }, time: new Date().toISOString(),
  });
  emit({ type: 'evidence', seq: link.seq, hash: link.hash, prevHash: link.prevHash, summary: link.summary, stamp: link.stamp, uploaded: link.uploaded, pq: link.pq });
}

export function startCiWatch(f: Fetch = fetch) {
  if (!ciState().on || timer) return;
  const tick = async () => {
    try { await pollOnce(f); } catch (e: any) { console.warn('circleci poll:', e.message); }
    const busy = current && ['running', 'failing', 'created'].includes(current.status);
    timer = setTimeout(tick, busy ? 4000 : 15000);
  };
  tick();
}
export function stopCiWatch() { clearTimeout(timer); timer = undefined; }

// Rehearsal and bailout: the same beat with no network to CircleCI. The gate verdict is still real:
// the dependency goes through the vault's own checks.
export async function ciDemo(name = 'anthropic-ai-sdk', pace = 1400) {
  const n = 900 + Math.floor(Math.random() * 99);
  const base = { number: n, branch: 'stage/agent-dep', subject: `agent: add ${name} for the Claude client`, url: '', demo: true };
  const jobs = (g: string): CiJob[] => [{ name: GATE, status: g }, { name: 'test', status: 'blocked' }, { name: 'jfrog', status: 'blocked' }];
  publish({ ...base, status: 'running', jobs: jobs('running') });
  await new Promise((r) => setTimeout(r, pace));
  const { checks, stamp } = await inspect({ kind: 'npm', name, version: '1.17.0', raw: `npm install ${name}` }, '', getPolicy());
  const issues = checks.filter((c) => c.status === 'fail' || c.status === 'warn').map((c) => `${c.id}: ${c.detail}`);
  const red = stamp === 'DENIED';
  const run = { ...base, status: red ? 'failed' : 'success', jobs: red ? jobs('failed') : jobs('success').map((j) => ({ ...j, status: 'success' })) };
  publish(run);
  if (red) await verdict(run, alarmsFrom({ packages: [{ name, version: '1.17.0', stamp, issues }] }));
  return { number: n, stamp, issues };
}
