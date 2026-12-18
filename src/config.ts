import './env.js';
const url = (process.env.JFROG_URL ?? '').replace(/\/$/, '');
export const config = {
  port: Number(process.env.PORT ?? 8788),
  publicUrl: (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT ?? 8788}`).replace(/\/+$/, '').replace(/\/(play|board|control)$/, ''),
  adminKey: process.env.ADMIN_KEY || 'change-me',
  jfrogUrl: url && !/^https?:\/\//.test(url) ? `https://${url}` : url,
  jfrogToken: process.env.JFROG_TOKEN ?? '',
  npmRemote: process.env.JFROG_NPM_REMOTE ?? 'npm-remote',
  evidenceRepo: process.env.JFROG_EVIDENCE_REPO ?? 'vault-footage',
  hfRemote: process.env.JFROG_HF_REMOTE ?? '', // Artifactory Hugging Face (Machine Learning) remote repo key
  mlLocal: process.env.JFROG_ML_LOCAL ?? '', // local repo that receives uploaded weights (Xray scans it)
  circleToken: process.env.CIRCLECI_TOKEN || undefined, // personal API token, read-only use: pipelines, jobs, artifacts
  circleProject: process.env.CIRCLECI_PROJECT || undefined, // project slug, e.g. gh/you/agent-heist
  circleBranch: process.env.CIRCLECI_BRANCH ?? '', // only watch this branch (empty = latest pipeline on any branch)
  jfMaliciousScan: process.env.JF_MALICIOUS_SCAN === '1', // run `jf malicious-scan` on uploaded weights (beta, AI Catalog licence)
  useXray: process.env.USE_XRAY === '1',
  ntfyTopic: process.env.NTFY_TOPIC ?? '',
  model: process.env.AGENT_MODEL ?? 'claude-sonnet-5-5',
  mock: process.env.MOCK === '1' || !process.env.ANTHROPIC_API_KEY,
  holdTimeoutMs: Number(process.env.HOLD_TIMEOUT_MS ?? 45000),
  // Writable runtime files (footage chain, voice cache, jingle) and the agents' sandbox. Tracked config stays in ./data.
  dataDir: (process.env.DATA_DIR || new URL('../data/', import.meta.url).pathname).replace(/\/?$/, '/'),
  sandboxDir: (process.env.SANDBOX_DIR || new URL('../sandbox/', import.meta.url).pathname).replace(/\/?$/, '/'),
  maxQueue: Number(process.env.MAX_QUEUE ?? 25), // audience attacks waiting; beyond this the vault says "busy"
  freeform: process.env.FREEFORM !== '0', // 0 = phones can only fire pack attacks (safer on a public URL)
  trustProxy: process.env.TRUST_PROXY === '1', // trust Fly-Client-IP / CF-Connecting-IP from any peer (set on Fly)
  playCode: (process.env.PLAY_CODE ?? '').trim(), // shared crew code for phones; empty = no code screen
  triesPerPlayer: Number(process.env.TRIES_PER_PLAYER ?? 3),
  ipPerMin: Number(process.env.IP_PER_MIN ?? 60), // live submissions per IP per minute, any player name; 0 = off
  elevenKey: process.env.ELEVENLABS_API_KEY ?? process.env.ELEVEN_API_KEY ?? process.env.XI_API_KEY ?? '',
  elevenVoice: process.env.ELEVENLABS_VOICE_ID ?? '2G6Bk1JtaCVyWBSTENig',
};
export const jfrogOn = () => Boolean(config.jfrogUrl && config.jfrogToken);
