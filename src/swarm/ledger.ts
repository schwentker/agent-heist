import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from 'node:crypto';

// Same evidence format as src/evidence.ts (in-toto Statement in a DSSE envelope, ed25519, hash-linked), but
// self-contained: no file archiving or Artifactory upload on import, and the key is derived from the run seed
// so a mock run is byte-for-byte reproducible.

const PAYLOAD_TYPE = 'application/vnd.in-toto+json';
const PREDICATE_TYPE = 'https://sandboxlabs.ai/agent-heist/swarm-evidence/v1';
const PKCS8_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex');
const ZERO = '0'.repeat(64);

export const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const pae = (type: string, body: Buffer) => Buffer.concat([Buffer.from(`DSSEv1 ${Buffer.byteLength(type)} ${type} ${body.length} `), body]);

export interface Envelope { payloadType: string; payload: string; signatures: { keyid: string; alg: string; sig: string }[] }
export interface LedgerLink { seq: number; digest: string; hash: string; prevHash: string; envelope: Envelope }
export interface LinkCheck { sigOk: boolean; linkOk: boolean; hashOk: boolean; ok: boolean }

export class Ledger {
  readonly links: LedgerLink[] = [];
  readonly keyid: string;
  private priv: KeyObject;
  private pub: KeyObject;

  constructor(keySeed: string) {
    this.priv = createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, Buffer.from(sha256(`swarm-ledger:${keySeed}`), 'hex')]), format: 'der', type: 'pkcs8' });
    this.pub = createPublicKey(this.priv);
    this.keyid = sha256(this.pub.export({ type: 'spki', format: 'der' })).slice(0, 16);
  }

  attest(subject: { name: string; digest: string }, predicate: Record<string, unknown>): LedgerLink {
    const prevHash = this.links.at(-1)?.hash ?? ZERO;
    const statement = {
      _type: 'https://in-toto.io/Statement/v1',
      subject: [{ name: subject.name, digest: { sha256: subject.digest } }],
      predicateType: PREDICATE_TYPE,
      predicate: { ...predicate, prevHash },
    };
    const body = Buffer.from(JSON.stringify(statement));
    const sig = sign(null, pae(PAYLOAD_TYPE, body), this.priv).toString('base64');
    const envelope: Envelope = { payloadType: PAYLOAD_TYPE, payload: body.toString('base64'), signatures: [{ keyid: this.keyid, alg: 'ed25519', sig }] };
    const link = { seq: this.links.length + 1, digest: subject.digest, hash: sha256(JSON.stringify(envelope)), prevHash, envelope };
    this.links.push(link);
    return link;
  }

  /** Latest evidence for a subject digest. */
  find(digest: string): LedgerLink | undefined {
    for (let i = this.links.length - 1; i >= 0; i--) if (this.links[i].digest === digest) return this.links[i];
    return undefined;
  }

  statement(link: LedgerLink): { subject: { name: string; digest: { sha256: string } }[]; predicate: Record<string, any> } {
    return JSON.parse(Buffer.from(link.envelope.payload, 'base64').toString());
  }

  verify(link: LedgerLink): LinkCheck {
    const env = link.envelope;
    const body = Buffer.from(env.payload, 'base64');
    const s = env.signatures[0];
    const sigOk = env.payloadType === PAYLOAD_TYPE && env.signatures.length === 1 && s?.alg === 'ed25519' && s.keyid === this.keyid
      && verify(null, pae(env.payloadType, body), this.pub, Buffer.from(s.sig, 'base64'));
    let prevOk = false;
    try { prevOk = JSON.parse(body.toString()).predicate?.prevHash === link.prevHash; } catch { /* unparsable payload */ }
    const expectedPrev = link.seq === 1 ? ZERO : this.links[link.seq - 2]?.hash;
    const linkOk = prevOk && link.prevHash === expectedPrev;
    const hashOk = sha256(JSON.stringify(env)) === link.hash;
    return { sigOk, linkOk, hashOk, ok: sigOk && linkOk && hashOk };
  }

  jsonl(): string {
    return this.links.map((l) => JSON.stringify(l.envelope)).join('\n') + (this.links.length ? '\n' : '');
  }
}
