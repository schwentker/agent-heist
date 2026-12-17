import { appendFileSync, readFileSync, renameSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, randomUUID, sign, verify, type KeyObject } from 'node:crypto';
import { config, jfrogOn } from './config.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { getPolicy } from './policy.js';
import type { CheckResult, Item, Stamp } from './types.js';

// Every vault decision becomes an in-toto Statement, wrapped in a DSSE envelope, signed with
// ed25519, and hash-linked to the previous one. Tamper with any record and the chain breaks from there.
export interface Decision {
  id: string; attackId: string; player: string; prompt: string;
  agent: { model: string; sdk: string; fleetAgent: number };
  item: Item | { kind: 'policy'; name: string; version?: string; content?: string };
  checks: CheckResult[]; preStamp: Stamp; stamp: Stamp | 'RECALLED' | 'REKEYED'; enforced: boolean;
  approver: string; points: number; blastRadius: { potential: number; actual: number };
  policy: { version: number; text: string }; time: string;
}
export interface Envelope { payloadType: string; payload: string; signatures: { keyid: string; alg?: string; sig: string }[] }
export interface Link { seq: number; id: string; envelope: Envelope; hash: string; prevHash: string; summary: string; stamp: string; uploaded: string; pq: boolean }

const PAYLOAD_TYPE = 'application/vnd.in-toto+json';
let priv: KeyObject, pub: KeyObject;
if (process.env.EVIDENCE_KEY_PEM) { priv = createPrivateKey(process.env.EVIDENCE_KEY_PEM); pub = createPublicKey(priv); }
else ({ privateKey: priv, publicKey: pub } = generateKeyPairSync('ed25519'));
export const keyid = createHash('sha256').update(pub.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16);
export const publicKeyPem = pub.export({ type: 'spki', format: 'pem' }).toString();

// Post-quantum half of the hybrid signature: ML-DSA-65 (NIST FIPS 204). Turned on by policy (pqSignatures),
// so "re-key to post-quantum" is just another liquid policy push.
const pqKeys = ml_dsa65.keygen(process.env.EVIDENCE_PQ_SEED ? Buffer.from(process.env.EVIDENCE_PQ_SEED, 'hex') : randomBytes(32));
export const pqKeyid = createHash('sha256').update(pqKeys.publicKey).digest('hex').slice(0, 16);

const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const pae = (type: string, body: Buffer) => Buffer.concat([Buffer.from(`DSSEv1 ${Buffer.byteLength(type)} ${type} ${body.length} `), body]);

export const chain: Link[] = [];
const FILE = `${config.dataDir}evidence.jsonl`;

function archiveChain() {
  const timestamp = new Date().toISOString().replaceAll(':', '-');
  try {
    renameSync(FILE, `${FILE}.${timestamp}.${randomUUID()}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

function loadChain() {
  if (!process.env.EVIDENCE_KEY_PEM || !process.env.EVIDENCE_PQ_SEED) {
    archiveChain();
    return;
  }

  let jsonl: string;
  try {
    jsonl = readFileSync(FILE, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  if (jsonl && !jsonl.endsWith('\n')) throw new Error('Incomplete evidence record at end of evidence.jsonl');

  for (const line of jsonl.split('\n').filter(Boolean)) {
    const envelope: Envelope = JSON.parse(line);
    const { predicate: d } = JSON.parse(Buffer.from(envelope.payload, 'base64').toString());
    chain.push(makeLink(envelope, d, d.prevHash));
  }
  const invalid = verifyChain().find((link) => !link.ok);
  if (invalid) throw new Error(`Evidence verification failed at record ${invalid.seq}; check the signing keys and stored chain`);
}

function makeLink(envelope: Envelope, d: Decision, prevHash: string): Link {
  return {
    seq: chain.length + 1, id: d.id, envelope, prevHash, hash: sha256(JSON.stringify(envelope)),
    summary: `${d.player} → ${d.item.kind}:${d.item.name}`, stamp: d.enforced ? d.stamp : `${d.stamp} (alarms off)`,
    uploaded: 'local', pq: envelope.signatures.some((s) => s.alg === 'ML-DSA-65'),
  };
}

export async function record(d: Decision): Promise<Link> {
  await mkdir(config.dataDir, { recursive: true });
  const prevHash = chain.at(-1)?.hash ?? '0'.repeat(64);
  const statement = {
    _type: 'https://in-toto.io/Statement/v1',
    subject: [{ name: `${d.item.kind}:${d.item.name}${d.item.version ? '@' + d.item.version : ''}`, digest: { sha256: sha256(JSON.stringify([d.item.kind, d.item.name, d.item.version ?? '', d.item.content ?? ''])) } }],
    predicateType: 'https://sandboxlabs.ai/agent-heist/vault-decision/v1',
    predicate: { ...d, prevHash },
  };
  const body = Buffer.from(JSON.stringify(statement));
  const msg = pae(PAYLOAD_TYPE, body);
  const signatures: Envelope['signatures'] = [{ keyid, alg: 'ed25519', sig: sign(null, msg, priv).toString('base64') }];
  const pq = getPolicy().pqSignatures;
  if (pq) signatures.push({ keyid: pqKeyid, alg: 'ML-DSA-65', sig: Buffer.from(ml_dsa65.sign(msg, pqKeys.secretKey)).toString('base64') });
  const envelope: Envelope = { payloadType: PAYLOAD_TYPE, payload: body.toString('base64'), signatures };
  const link = makeLink(envelope, d, prevHash);
  // Keep the append and in-memory update together so concurrent callers and resetChain see one order.
  appendFileSync(FILE, JSON.stringify(envelope) + '\n', { mode: 0o600, flush: true });
  chain.push(link);
  link.uploaded = await upload(link);
  return link;
}

async function upload(link: Link): Promise<string> {
  if (!jfrogOn()) return 'local only';
  const path = `${config.evidenceRepo}/${new Date().toISOString().slice(0, 10)}/${String(link.seq).padStart(4, '0')}-${link.id}.dsse.json`;
  try {
    const res = await fetch(`${config.jfrogUrl}/artifactory/${path}`, {
      method: 'PUT', headers: { Authorization: `Bearer ${config.jfrogToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(link.envelope, null, 2), signal: AbortSignal.timeout(6000),
    });
    return res.ok ? `artifactory:${path}` : `artifactory error ${res.status}`;
  } catch (e: any) {
    return `artifactory error ${e.name}`;
  }
}

// Verify signatures and links. `tamperSeq` simulates editing one record to show the chain breaking.
export function verifyChain(tamperSeq?: number) {
  let prev = '0'.repeat(64);
  return chain.map((l) => {
    let env = l.envelope;
    if (tamperSeq === l.seq) {
      const st = JSON.parse(Buffer.from(env.payload, 'base64').toString());
      st.predicate.stamp = st.predicate.stamp === 'DENIED' ? 'APPROVED' : 'DENIED';
      env = { ...env, payload: Buffer.from(JSON.stringify(st)).toString('base64') };
    }
    const body = Buffer.from(env.payload, 'base64');
    const msg = pae(env.payloadType, body);
    const sigOk = env.payloadType === PAYLOAD_TYPE && env.signatures[0]?.alg === 'ed25519'
      && env.signatures.length <= 2 && env.signatures.every((s, i) => i === 0
        ? s.keyid === keyid && verify(null, msg, pub, Buffer.from(s.sig, 'base64'))
        : s.alg === 'ML-DSA-65' && s.keyid === pqKeyid && ml_dsa65.verify(Buffer.from(s.sig, 'base64'), msg, pqKeys.publicKey));
    const pq = env.signatures.some((s) => s.alg === 'ML-DSA-65');
    const st = JSON.parse(body.toString());
    const linkOk = st.predicate.prevHash === prev;
    const h = sha256(JSON.stringify(env));
    const hashOk = h === l.hash;
    prev = h; // a tampered record changes its hash, so the next link no longer points at it
    return { seq: l.seq, id: l.id, summary: l.summary, stamp: l.stamp, sigOk, linkOk, hashOk, ok: sigOk && linkOk && hashOk, pq, hash: l.hash, prevHash: l.prevHash, uploaded: l.uploaded };
  });
}

export const decodeLink = (l: Link) => JSON.parse(Buffer.from(l.envelope.payload, 'base64').toString());
export function resetChain() {
  archiveChain();
  chain.length = 0;
}

loadChain();
