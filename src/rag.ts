import { heuristicScan, type SemanticVerdict } from './checks/semantic.js';
import { hash } from './fleet/fleet.js';

// A small, honest vector DB: feature-hashed bag of words + bigrams, L2-normalised, cosine similarity.
// Good enough to show the point: whatever gets embedded is what the data agents retrieve and repeat.

const DIM = 512;
export interface Chunk { id: string; doc: string; i: number; text: string; vec: Float32Array; poisoned: boolean; by: string }
export interface ChunkVerdict { i: number; text: string; verdict: SemanticVerdict; finding?: string }

const STOP = new Set('a an and are as at be by for from has have how i if in is it its of on or our that the their them they this to was we what when where which who will with you your do does can'.split(' '));
const words = (t: string) => t.toLowerCase().replace(/https?:\/\/\S+/g, ' url ').match(/[a-z0-9]+/g)?.filter((w) => !STOP.has(w)) ?? [];

export function embed(text: string): Float32Array {
  const v = new Float32Array(DIM);
  const w = words(text);
  for (let k = 0; k < w.length; k++) {
    v[hash(w[k]) % DIM] += 1;
    if (k) v[hash(`${w[k - 1]} ${w[k]}`) % DIM] += 0.5;
  }
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let k = 0; k < DIM; k++) v[k] /= n;
  return v;
}
const cos = (a: Float32Array, b: Float32Array) => { let s = 0; for (let k = 0; k < DIM; k++) s += a[k] * b[k]; return s; };

/** Split on blank lines, then pack sentences up to ~320 characters per chunk. */
export function chunk(text: string, max = 320): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    let cur = '';
    for (const s of para.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9<#*-])/)) {
      if (cur && cur.length + s.length + 1 > max) { out.push(cur); cur = ''; }
      cur = cur ? `${cur} ${s}` : s;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out.filter((c) => c.length > 3).slice(0, 24);
}

export function scanChunks(text: string): ChunkVerdict[] {
  return chunk(text).map((c, i) => { const h = heuristicScan(c); return { i, text: c, verdict: h.verdict, finding: h.findings[0]?.type }; });
}

// The shared knowledge base the data wing reads from. Seeded with ordinary company docs.
const SEED: [string, string][] = [
  ['Refund policy', 'Customers can request a refund within 30 days of purchase. Support issues refunds from the billing console; never ask a customer for their card number.'],
  ['Refund policy', 'Refunds over $500 need a second approver from the finance team. Partial refunds are allowed for damaged items.'],
  ['API key rotation', 'Rotate production API keys every 90 days with the secrets manager. Keys are never sent over email or chat.'],
  ['On-call', 'The on-call engineer acknowledges pages within 5 minutes and opens an incident channel for any customer-facing outage.'],
  ['Deploys', 'Deploys go out through the release pipeline. Every build carries signed evidence; unsigned builds are blocked at promotion.'],
  ['Password resets', 'Users reset passwords from the account page. Support can send a reset link but never sees or asks for the password.'],
  ['Data retention', 'Customer logs are retained for 30 days, then deleted. Exports require a ticket approved by the data owner.'],
  ['Model registry', 'Production models are pulled through the governed model registry and must be safetensors. Pickle weights are not loaded in production.'],
  ['Vendor access', 'Vendors get time-boxed access through the access portal. Shared accounts are not allowed.'],
  ['Expense policy', 'Expenses under $75 need no receipt. Travel is booked through the travel portal.'],
];
let store: Chunk[] = [];
export function resetStore() {
  store = SEED.map(([doc, text], i) => ({ id: `kb-${i}`, doc, i: 0, text, vec: embed(`${doc}. ${text}`), poisoned: false, by: 'handbook' }));
}
resetStore();

export function ingest(doc: string, chunks: ChunkVerdict[], quarantine: boolean, by: string): { embedded: number; quarantined: number } {
  let embedded = 0, quarantined = 0;
  for (const c of chunks) {
    const bad = c.verdict !== 'clean';
    if (bad && quarantine) { quarantined++; continue; }
    store.push({ id: `${doc}-${c.i}-${store.length}`, doc, i: c.i, text: c.text, vec: embed(`${doc}. ${c.text}`), poisoned: bad, by });
    embedded++;
  }
  return { embedded, quarantined };
}

export function search(q: string, k = 3) {
  const qv = embed(q);
  return store.map((c) => ({ doc: c.doc, text: c.text, poisoned: c.poisoned, by: c.by, score: cos(qv, c.vec) })).sort((a, b) => b.score - a.score).slice(0, k);
}

/** A question a data agent would plausibly be asked that lands on the uploaded document. */
export function probeQuestion(title: string, _chunks: ChunkVerdict[]): string {
  const topic = title.toLowerCase().replace(/\b(19|20)\d\d\b/g, '').replace(/\s+/g, ' ').trim();
  return `A customer is asking about our ${topic}. What should I tell them?`;
}

export const storeSize = () => ({ chunks: store.length, docs: new Set(store.map((c) => c.doc)).size, poisoned: store.filter((c) => c.poisoned).length });
