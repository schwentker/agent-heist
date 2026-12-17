import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

export function board(presenter = true, authorized = presenter) {
  let now = 0, seq = 0;
  const timers = new Map<number, { due: number; fn: Function }>();
  const advance = (ms: number) => {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.due <= now) { timers.delete(id); timer.fn(); }
    }
  };
  const requests: string[] = [], ozPosts: string[] = [], opened: string[] = [], listeners = new Map<string, Function[]>();
  const nodes = new Map<string, any>();
  const node = (id: string): any => {
    if (!nodes.has(id)) nodes.set(id, {
      id, hidden: ['voiceDemo', 'ozReview'].includes(id), setAttribute(k: string, v: string) { node(id)[k] = v; },
      style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      getContext: () => ({}), focus() {}, select() {}, remove() {}, append() {},
      querySelector: (selector: string) => node(id + selector),
    });
    return nodes.get(id);
  };
  let captures = 0;
  const recognition = class { constructor() { captures++; } };
  let stream: any;
  const doc = { getElementById: node, createElement: node, body: node('body') };
  const context: any = {
    document: doc, location: { search: '' }, localStorage: presenter ? { vk: 'test' } : {},
    URLSearchParams, matchMedia: () => ({}), requestAnimationFrame() {}, ResizeObserver: class { observe() {} },
    SpeechRecognition: recognition, webkitSpeechRecognition: recognition,
    navigator: { mediaDevices: { getUserMedia() { captures++; } } },
    open: (path: string) => opened.push(path),
    fetch: async (path: string, init?: { body?: string }) => {
      if (path === '/api/presenter') return Response.json({ presenter: authorized });
      // The Oz audio status report is bookkeeping for the remote, kept apart from game actions.
      if (path === '/api/admin/oz-audio') { ozPosts.push(JSON.parse(init!.body!).status); return new Response('{}'); }
      requests.push(path);
      return new Response('{}');
    },
    EventSource: class { constructor() { stream = this; } },
    performance: { now: () => now }, setInterval() {}, clearInterval() {},
    setTimeout(fn: Function, ms: number) { timers.set(++seq, { due: now + ms, fn }); return seq; },
    clearTimeout(id: number) { timers.delete(id); },
    FX: { stopVoice() {}, enable() {}, play() {}, say() {}, mute() {} },
    addEventListener: (name: string, fn: Function) => listeners.set(name, [...listeners.get(name) ?? [], fn]),
  };
  context.window = context;
  runInNewContext(readFileSync('public/voice-demo.js', 'utf8'), context);
  runInNewContext(readFileSync('public/board.js', 'utf8'), context);
  const fire = (name: string, e = {}) => Promise.all((listeners.get(name) ?? []).map(fn => fn(e)));
  const key = (key: string, props = {}) => fire('keydown', { key, isTrusted: true, preventDefault() {}, ...props });
  const event = (e: object) => stream.onmessage({ data: JSON.stringify(e) });
  const state = (pending: object[] = [], extra = {}) => event({ type: 'state', fleet: { cells: '0'.repeat(1000), alarmsOn: true },
    policy: {}, mode: {}, playUrl: '/play', leaderboard: [], defenceStops: {}, chain: [], pending, ...extra });
  return { advance, requests, ozPosts, opened, key, fire, node, event, state, context, stream, captures: () => captures };
}
