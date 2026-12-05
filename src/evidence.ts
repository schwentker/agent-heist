import { appendFile, mkdir } from 'node:fs/promises';
import { config, jfrogOn } from './config.js';
import type { EvidenceRecord } from './types.js';

const FILE = new URL('../data/evidence.jsonl', import.meta.url);
export const trail: EvidenceRecord[] = [];

export async function writeEvidence(rec: EvidenceRecord): Promise<{ local: true; artifactory: string }> {
  trail.push(rec);
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await appendFile(FILE, JSON.stringify(rec) + '\n');
  if (!jfrogOn()) return { local: true, artifactory: 'off' };
  const path = `${config.evidenceRepo}/${rec.time.slice(0, 10)}/${rec.id}.json`;
  try {
    const res = await fetch(`${config.jfrogUrl}/artifactory/${path}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${config.jfrogToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(rec, null, 2),
      signal: AbortSignal.timeout(6000),
    });
    return { local: true, artifactory: res.ok ? path : `error ${res.status}` };
  } catch (e: any) {
    return { local: true, artifactory: `error ${e.name}` };
  }
}
