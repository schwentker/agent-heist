export const config = {
  port: Number(process.env.PORT ?? 8788),
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8788}`,
  adminKey: process.env.ADMIN_KEY ?? 'change-me',
  jfrogUrl: (process.env.JFROG_URL ?? '').replace(/\/$/, ''),
  jfrogToken: process.env.JFROG_TOKEN ?? '',
  npmRemote: process.env.JFROG_NPM_REMOTE ?? 'npm-remote',
  evidenceRepo: process.env.JFROG_EVIDENCE_REPO ?? 'customs-evidence',
  useXray: process.env.USE_XRAY === '1',
  ntfyTopic: process.env.NTFY_TOPIC ?? '',
  model: process.env.AGENT_MODEL ?? 'claude-sonnet-5-5',
  mock: process.env.MOCK === '1' || !process.env.ANTHROPIC_API_KEY,
  holdTimeoutMs: Number(process.env.HOLD_TIMEOUT_MS ?? 45000),
  triesPerPlayer: Number(process.env.TRIES_PER_PLAYER ?? 3),
};
export const jfrogOn = () => Boolean(config.jfrogUrl && config.jfrogToken);
