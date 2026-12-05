// Small allowlist of popular names used for typosquat distance. Good enough for a demo.
export const POPULAR_NPM = [
  'react', 'react-dom', 'lodash', 'express', 'axios', 'chalk', 'commander', 'debug', 'moment', 'dayjs',
  'typescript', 'next', 'vue', 'webpack', 'vite', 'eslint', 'prettier', 'jest', 'vitest', 'zod',
  'dotenv', 'uuid', 'request', 'cross-env', 'colors', 'node-fetch', 'ws', 'socket.io', 'mongoose', 'prisma',
  'openai', '@anthropic-ai/sdk', '@modelcontextprotocol/sdk', 'jsonwebtoken', 'bcrypt', 'cors', 'body-parser',
  'electron', 'puppeteer', 'playwright', 'tailwindcss', 'event-stream', 'ua-parser-js', 'coa', 'rc',
];
export const POPULAR_PIP = [
  'requests', 'numpy', 'pandas', 'flask', 'django', 'fastapi', 'pydantic', 'torch', 'transformers',
  'anthropic', 'openai', 'boto3', 'urllib3', 'setuptools', 'pillow', 'scipy', 'colorama', 'beautifulsoup4',
];

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
