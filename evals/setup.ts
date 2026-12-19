// Imported first by run.ts. The pipeline evals run the real gate, so give them a throwaway data folder,
// the mock runtime guard, no check pacing, and (unless --live) offline registry facts.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ah-evals-'));
process.env.SANDBOX_DIR = join(process.env.DATA_DIR, 'sandbox');
process.env.MOCK = '1';
process.env.CHECK_PACE_MS = '0';
process.env.NTFY_TOPIC = '';
if (!process.argv.includes('--live')) process.env.OFFLINE = '1';
