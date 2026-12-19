import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { runInNewContext } from 'node:vm';
import { CITIES, city, publicCity, slots, validateCity, type City } from '../src/cities.js';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const ubud = () => structuredClone(city('ubud')!);

test('the tour starts with SF and Ubud and every manifest validates', () => {
  assert.deepEqual(CITIES.slice(0,2).map(c => c.id), ['sf','ubud']);
  assert.equal(city('sf')?.decks.local, 'frontier-deck.json');
  assert.equal(city('ubud')?.decks.local, 'cities/ubud-cards.json');
  assert.equal(city('missing'), undefined);
  assert.equal(publicCity('missing'), undefined);
  for (const c of CITIES) assert.deepEqual(validateCity(c), []);
});

test('invalid maps, path traversal and foreign mission ids are rejected', () => {
  for (const input of [null, {}, [], {map:{districts:Array(10).fill(null)}}]) assert.ok(validateCity(input).length);
  const reject = (edit: (c: City) => void, pattern: RegExp) => {
    const c = ubud();
    edit(c);
    assert.match(validateCity(c).join(' '),pattern);
  };
  reject(c => c.v = 2 as 1, /version/);
  reject(c => c.map.districts.pop(), /10 districts/);
  reject(c => c.map.districts[0].squad = 1, /squad/);
  reject(c => c.map.districts[1].squad = 10, /squad/);
  reject(c => c.map.districts[0].poly[0] = [-1,42], /polygon/);
  reject(c => c.map.districts[0].poly[1] = [44,601], /polygon/);
  reject(c => c.map.districts[0].label = [0,0], /label/);
  reject(c => c.map.districts[0].streets = [[[0,0]]], /streets/);
  reject(c => Object.assign(c.map.districts[0],c.map.districts[1],{id:'d0',squad:0}), /slots/);
  reject(c => c.missions = ['sf:wrong'], /mission/);
  reject(c => c.missions = ['ubud:'], /mission/);
  reject(c => c.decks.local = '../outside.json', /path/);
});

test('local deck balance, unique IDs and minimum size are enforced offline', t => {
  const path = 'data/cities/ubud-cards.json';
  const cards = JSON.parse(read(path));
  assert.equal(cards.length,12);
  assert.ok(cards.every((c: {deck: string}) => c.deck === 'ubud'));
  const original = fs.readFileSync;
  let fixture = cards;
  const fake = t.mock.method(fs,'readFileSync',(file: URL, encoding: BufferEncoding) =>
    file.href === new URL('../' + path, import.meta.url).href ? JSON.stringify(fixture) : original(file,encoding));
  syncBuiltinESMExports();
  try {
    fixture = cards.slice(1);
    assert.match(validateCity(ubud()).join(' '), /12/);
    for (const choice of ['ask','do']) {
      fixture = cards.map((c: {answer:string}) => c.answer === choice ? {...c,answer:'refuse'} : c);
      assert.match(validateCity(ubud()).join(' '), new RegExp(choice + ' cards'));
    }
    fixture = [...cards,cards[0]];
    assert.match(validateCity(ubud()).join(' '), /Duplicate/);
  } finally {
    fake.mock.restore();
    syncBuiltinESMExports();
  }
});

function inside([x,y]: number[], polygon: number[][]) {
  let result = false;
  for (let i=0; i<polygon.length; i++) {
    const [a,b] = polygon[i], [c,d] = polygon[(i+1)%polygon.length];
    if ((b>y) !== (d>y) && x < a+(c-a)*(y-b)/(d-b)) result = !result;
  }
  return result;
}

for (const c of CITIES) {
  test(c.id + ' places every agent once inside its own squad, independent of call order', () => {
    const positions = slots(c.id);
    assert.equal(positions.length,1000);
    assert.equal(new Set(positions.map(p => p.join(','))).size,1000);
    for (let id=0; id<1000; id++) {
      const owners = c.map.districts.filter(d => inside(positions[id],d.poly));
      assert.deepEqual(owners.map(d => d.squad),[Math.floor(id/100)], 'agent ' + id);
    }
    assert.deepEqual(publicCity(c.id)?.slots,positions);
    slots('sf')[0][0] = -1;
    assert.deepEqual(slots(c.id),positions);
  });
  test(c.id + ' public projection contains map data and IDs without solutions', () => {
    const pub = publicCity(c.id)!;
    assert.deepEqual(pub.map,c.map);
    assert.ok(pub.missions.every(m => typeof m === 'string' && m.startsWith(c.id + ':')));
    assert.ok(pub.packs.every(p => typeof p === 'string'));
    const wire = JSON.stringify(pub);
    assert.doesNotMatch(wire, /"(decks?|cards?|answer|tell|body|lasers|objective|request|debrief)":/);
    for (const card of JSON.parse(read('data/' + c.decks.local))) {
      assert.ok(!wire.includes(JSON.stringify(card.tell)) && !wire.includes(JSON.stringify(card.request)));
    }
  });
}

// Run the actual canvas functions with an instrumented context, without a browser or a server.
function context() {
  const radii: number[] = [];
  const radius = (n: number) => { assert.ok(Number.isFinite(n) && n >= 0, 'invalid radius ' + n); radii.push(n); };
  const g = new Proxy({
    canvas: {width:1000,height:600},
    measureText: () => ({width:80}),
    arc: (_x:number,_y:number,r:number) => radius(r),
    arcTo: (_a:number,_b:number,_c:number,_d:number,r:number) => radius(r),
  }, {get: (obj,key) => Reflect.get(obj,key) ?? (() => {})});
  return {g,radii};
}

test('board skips tiny canvases and survives resize, target, ripples and zoom', () => {
  const source = read('public/board.js').split('// ---------- fleet canvas ----------')[1].split('// ---------- chart ----------')[0];
  const {g,radii} = context();
  const cv = { getContext: () => g, getBoundingClientRect: () => g.canvas };
  const scope = { $: () => cv, N:1000, window:{devicePixelRatio:1}, reduce:false, performance,
    requestAnimationFrame() {}, ResizeObserver:class { observe() {} } };
  runInNewContext(source + `
    atype.fill(1); target = 2;
    for (const [width,height] of [[0,0],[375,0],[90,200],[375,120]]) {
      Object.assign(g.canvas,{width,height});
      layout(); draw(10); zoomOn = true; zoomAt = 0; draw(200); zoomOn = false;
    }
  `,scope);
  assert.equal(radii.length,0);
  runInNewContext(`
    zoomAt = -1e9; ripples = [{i:1,t:500,c:'#fff'}];
    Object.assign(g.canvas,{width:375,height:170}); layout(); draw(100);
    zoomOn = true; zoomAt = 100; draw(350);
    Object.assign(g.canvas,{width:1400,height:720}); layout(); draw(1800);
    zoomOn = false; zoomAt = 1800; draw(3300);
  `,scope);
  assert.ok(radii.length >= 3000);
});

test('city changes ignore stale responses and draw only the current fleet', async () => {
  const {g,radii} = context();
  const pending = new Map<string,(r: unknown) => void>();
  const source = read('public/city.js').replace(/^export /gm,'');
  const view = runInNewContext(source + '\nnew CityView()', {
    document: {createElement: () => ({getContext: () => g})}, AbortSignal,
    fetch: (path:string) => new Promise(resolve => pending.set(path,resolve)),
  });
  const resolve = (id:string) => pending.get('/api/cities/'+id)!({ok:true,json:async () => publicCity(id)});
  const first = view.select('sf'), second = view.select('ubud');
  resolve('ubud'); await second;
  resolve('sf'); await first;
  assert.equal(view.city.id,'ubud');
  const fleet = {base:new Uint8Array(1000),infected:new Uint8Array(1000),atype:new Uint8Array(1000).fill(1),
    live:[44],infectAt:new Float64Array(1000)};
  fleet.infected[17] = 1;
  view.draw(g,fleet,100,true);
  assert.equal(radii.length,1000);
  radii.length = 0;
  view.draw(g,fleet,100,false,true);
  assert.equal(radii.length,1001);
  await view.select(null);
  assert.equal(view.city,null);
});

test('phone reconciles snapshots, recalls, reset and reconnect without inventing hits', async () => {
  const source = read('public/city.js').replace(/^export /gm,'');
  let paint!: (t:number) => void, send!: (e:unknown) => void, drop!: () => void;
  let old!: (response:unknown) => void;
  const motion = {matches:false};
  const feed = {onmessage: (_e:{data:string}) => {}, onerror: () => {}};
  const follow = runInNewContext(source + '\nfollowFleet', {
    EventSource: class { constructor() { return feed; } },
    fetch: () => new Promise(resolve => { old = resolve; }),
    performance:{now:() => 0}, matchMedia:() => motion,
    requestAnimationFrame: (fn:typeof paint) => { paint = fn; return 1; },
  });
  let map = '', counts: number[] = [], online = false;
  follow({getContext: () => ({})}, {select: (id:string) => { map = id; }, draw() {}},
    (c:number[]) => { counts = Array.from(c); }, (live:boolean) => { online = live; });
  send = e => feed.onmessage({data:JSON.stringify(e)});
  drop = () => feed.onerror();
  const snapshot = (id:string, hits:number[]) => ({type:'state',map:id,
    fleet:{cells:Array.from({length:1000},(_,i) => hits.includes(i) ? '3' : '0').join(''),types:'0'.repeat(1000),live:[]}});
  send(snapshot('ubud',[]));
  old({json: async () => snapshot('sf',[11])});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(map,'ubud');
  send({type:'outbreak',order:[5,0,214,3]});
  send(snapshot('ubud',[5,214]));
  paint(301);
  assert.deepEqual(counts,[1,0,0,0,0,0,0,0,0,0]);
  send({type:'recall',agents:[214]});
  paint(800);
  assert.equal(counts[2],0);
  send({type:'outbreak',order:[320,10]});
  send({type:'reset'});
  paint(2000);
  assert.ok(counts.every(n => !n));
  drop();
  assert.equal(online,false);
  send(snapshot('sf',[444]));
  motion.matches = true;
  send({type:'outbreak',order:[999,40]});
  paint(1);
  assert.equal(online,true);
  assert.deepEqual(counts,[0,0,0,0,1,0,0,0,0,1]);
});
