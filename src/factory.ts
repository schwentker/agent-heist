// The /factory floor shows who is watching. An SSE client's page is read from its Referer: phones play, boards show.
export type ClientKind = 'phone' | 'board' | 'other';
export function clientKind(referer?: string): ClientKind {
  let path = '';
  try { path = new URL(referer ?? '').pathname.replace(/\/+$/, '') || '/'; } catch { return 'other'; }
  if (path === '/play' || path === '/p') return 'phone';
  if (path === '/' || path === '/board') return 'board';
  return 'other';
}
// Open /api/events streams by kind. Counts only; no addresses or pages are kept.
export const clients: Record<ClientKind, number> = { phone: 0, board: 0, other: 0 };
