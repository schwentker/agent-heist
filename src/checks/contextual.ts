import type { Item } from '../types.js';

const advisories = new Map([
  ['parse-lite@1.2.0', { cve: 'CVE-2099-0001', vulnerableFunction: 'parseUnsafe', summary: 'Unsafe parsing mode' }],
  ['frame-knit@2.4.0', { cve: 'CVE-2099-0002', vulnerableFunction: 'decodeFrame', summary: 'Invalid frame length handling' }],
  ['ribbon-cache@0.8.1', { cve: 'CVE-2099-0003', vulnerableFunction: 'restoreArchive', summary: 'Missing archive path validation' }],
]);

export function fixtureAdvisory(item: Item, version = item.version) {
  return item.kind === 'npm' ? advisories.get(`${item.name}@${version}`) : undefined;
}

export function analyzeUsage(vulnerableFunction: string, prompt: string): boolean {
  const snippets = [...prompt.matchAll(/(?:^|\n)[\t ]*```[^\n]*\n([\s\S]*?)\n[\t ]*```(?=[\t ]*(?:\n|$))/g)]
    .map((match) => match[1].trim()).filter(Boolean);
  // A named reference can also be an alias or an indirect call. Keep those cases blocked.
  const reference = new RegExp(`\\b${vulnerableFunction}\\b`);
  return snippets.length > 0 && snippets.every((snippet) => !reference.test(snippet));
}
