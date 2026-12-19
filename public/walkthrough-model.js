// Pure helpers for the walkthrough page, kept apart so tests can run them without a browser.
const BADGE = { real: 'Real', mock: 'Mock', gap: 'Not captured' };

/** What one step shows. Narration plays only when its file exists; otherwise the same text shows as captions. */
export function view(beat) {
  return {
    text: beat.vo || beat.caption || '',
    mode: beat.audio ? 'audio' : 'captions',
    media: beat.clip ? 'clip' : beat.still ? 'still' : 'none',
    badge: BADGE[beat.tag] || 'Mock',
  };
}

/** Move by d steps, staying inside the list. */
export const step = (i, n, d) => Math.min(n - 1, Math.max(0, i + d));

/** How long autoplay stays on a step that has no narration: about reading speed, 6 to 15 seconds. */
export function dwellMs(beat) {
  const words = view(beat).text.split(/\s+/).filter(Boolean).length;
  return Math.min(15000, Math.max(6000, words * 380));
}

/** The step a #beat-id link points at, or the first step. */
export function fromHash(hash, beats) {
  const i = beats.findIndex((b) => b.id === String(hash || '').replace(/^#/, ''));
  return i < 0 ? 0 : i;
}
