// Loaded before every test file: unless a test picks its own, all state goes to a throwaway folder,
// so a test run never rotates or overwrites the real data/ (evidence chain, ladder, arena).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR ||= mkdtempSync(join(tmpdir(), 'ah-test-'));
process.env.SANDBOX_DIR ||= join(process.env.DATA_DIR, 'sandbox');
