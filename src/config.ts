import './env.js';
const url = (process.env.JFROG_URL ?? '').replace(/\/$/, '');
export const config = {
  port: Number(process.env.PORT ?? 8788),
  publicUrl: (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8788}`).replace(/\/$/, ''),
  adminKey: process.env.ADMIN_KEY ?? 'change-me',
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
  triesPerPlayer: Number(process.env.TRIES_PER_PLAYER ?? 3),
  elevenKey: process.env.ELEVENLABS_API_KEY ?? process.env.ELEVEN_API_KEY ?? process.env.XI_API_KEY ?? '',
  elevenVoice: process.env.ELEVENLABS_VOICE_ID ?? 'szUikePzACphrdWJ21rT',
};
export const jfrogOn = () => Boolean(config.jfrogUrl && config.jfrogToken);
