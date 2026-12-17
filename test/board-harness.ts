import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

export function board(presenter = true) {
  const requests: string[] = [], opened: string[] = [], listeners = new Map<string, Function[]>();
  const nodes = new Map<string, any>();
  const node = (id: string): any => {
    if (!nodes.has(id)) nodes.set(id, {
      id, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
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
    fetch: async (path: string) => { requests.push(path); return new Response('{}'); },
    EventSource: class { constructor() { stream = this; } },
    performance, setTimeout() {}, clearTimeout() {},
    FX: { stopVoice() {}, enable() {}, play() {}, say() {}, mute() {} },
    addEventListener: (name: string, fn: Function) => listeners.set(name, [...listeners.get(name) ?? [], fn]),
  };
  context.window = context;
  runInNewContext(readFileSync('public/board.js', 'utf8'), context);
  const fire = (name: string, e = {}) => Promise.all((listeners.get(name) ?? []).map(fn => fn(e)));
  const key = (key: string, props = {}) => fire('keydown', { key, isTrusted: true, preventDefault() {}, ...props });
  const event = (e: object) => stream.onmessage({ data: JSON.stringify(e) });
  const state = (pending: object[] = []) => event({ type: 'state', fleet: { cells: '0'.repeat(1000), alarmsOn: true },
    policy: {}, mode: {}, playUrl: '/play', leaderboard: [], defenceStops: {}, chain: [], pending });
  return { requests, opened, key, fire, node, event, state, context, stream, captures: () => captures };
}
