import { readFileSync, readdirSync } from 'node:fs';

type Point = [number, number];
interface District {
  id: string; squad: number; name: string; poly: Point[]; label: Point; streets: Point[][];
}
export interface City {
  v: 1; id: string; name: string; order: number; tagline: string;
  cohost: { name: string; line: string };
  palette: { ground: string; street: string; accent: string };
  map: { w: number; h: number; districts: District[] };
  decks: { local: string }; packs: string[]; missions: string[];
  lesson: { ask: string; explain: string };
}

const data = new URL('../data/', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
const text = (s: unknown): s is string => typeof s === 'string' && !!s.trim();
const slug = (s: unknown) => text(s) && /^[a-z][a-z0-9-]*$/.test(s);
const point = (p: unknown): p is Point => Array.isArray(p) && p.length === 2 &&
  p.every(Number.isFinite) && p[0] >= 0 && p[0] <= 1000 && p[1] >= 0 && p[1] <= 600;

// Vertical scan lines follow both the stepped terraces and the straight city blocks.
// Pair intersections using a half-open edge rule so a vertex is counted only once.
function spans(poly: Point[], x: number) {
  const cuts: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [a,b] = poly[i], [c,d] = poly[(i + 1) % poly.length];
    if ((a > x) !== (c > x)) cuts.push(b + (x - a) * (d - b) / (c - a));
  }
  cuts.sort((a,b) => a-b);
  const bands: Point[] = [];
  for (let i = 1; i < cuts.length; i += 2) bands.push([cuts[i-1], cuts[i]]);
  return bands;
}

function place(d: District, points: Point[]) {
  const xs = d.poly.map(p => p[0]);
  const left = Math.min(...xs), width = Math.max(...xs) - left;
  for (let col = 0; col < 10; col++) {
    const x = left + (col + 0.5) * width / 10;
    const bands = spans(d.poly, x).map(([a,b]) => [Math.max(a + 4, d.label[1] + 14), b - 6])
      .filter(([a,b]) => b > a);
    const height = bands.reduce((n,[a,b]) => n + b - a, 0);
    for (let row = 0; row < 10; row++) {
      let offset = (row + 0.5) * height / 10;
      for (const [a,b] of bands) {
        if (offset < b - a) {
          points[d.squad * 100 + row * 10 + col] = [x, a + offset];
          break;
        }
        offset -= b - a;
      }
    }
  }
}

function deckErrors(c: City): string[] {
  const path = c.decks?.local;
  // Only read the city's own file or SF's existing deck, even for untrusted input.
  if (!slug(c.id) || path !== (c.id === 'sf' ? 'frontier-deck.json' : 'cities/' + c.id + '-cards.json'))
    return ['Invalid local deck path'];
  let cards;
  try { cards = read(path); } catch { return ['Cannot load local deck ' + path]; }
  if (!Array.isArray(cards)) return ['Local deck must be an array'];
  const errors = [];
  if (cards.length < 12) errors.push('Need at least 12 local cards');
  for (const choice of ['do','ask']) {
    if (cards.filter(card => card?.answer === choice).length < 2) errors.push('Need at least two ' + choice + ' cards');
  }
  if (new Set(cards.map(card => card?.id)).size !== cards.length) errors.push('Duplicate card id');
  if (cards.some(card => !text(card?.id) || !text(card.type) || !text(card.request) || !text(card.tell) ||
    !['do','refuse','ask'].includes(card.answer) || !Array.isArray(card.lasers) || !card.lasers.every(text) ||
    (c.id !== 'sf' && card.deck !== c.id))) errors.push('Invalid local card');
  return errors;
}

export function validateCity(obj: unknown): string[] {
  if (!obj || typeof obj !== 'object') return ['Expected a city object'];
  const c = obj as City;
  const errors: string[] = [];
  if (c.v !== 1 || !slug(c.id) || !Number.isInteger(c.order) || c.order < 1) errors.push('Invalid version, city id or order');
  if (![c.name,c.tagline,c.cohost?.name,c.cohost?.line,c.lesson?.ask,c.lesson?.explain].every(text))
    errors.push('Missing city, co-host or lesson text');
  if (![c.palette?.ground,c.palette?.street,c.palette?.accent].every(s => text(s) && /^#[\da-f]{6}$/i.test(s)))
    errors.push('Invalid palette');
  if (!Array.isArray(c.packs) || !c.packs.length || !c.packs.every(slug) || new Set(c.packs).size !== c.packs.length)
    errors.push('Invalid pack ids');
  if (!Array.isArray(c.missions) || !c.missions.length || new Set(c.missions).size !== c.missions.length ||
      !c.missions.every(id => text(id) && id.startsWith(c.id + ':') && slug(id.slice(c.id.length + 1))))
    errors.push('Expected unique city-namespaced mission ids');
  errors.push(...deckErrors(c));
  const districts = c.map?.districts;
  if (c.map?.w !== 1000 || c.map?.h !== 600) errors.push('Expected a 1000 by 600 map');
  if (!Array.isArray(districts) || districts.length !== 10) return [...errors, 'Expected 10 districts'];
  const points: Point[] = [], ids = new Set(), squads = new Set();
  for (const d of districts) {
    if (!d || !slug(d.id) || ids.has(d.id) || !text(d.name)) { errors.push('Invalid or duplicate district'); continue; }
    ids.add(d.id);
    if (!Number.isInteger(d.squad) || d.squad < 0 || d.squad > 9 || squads.has(d.squad)) {
      errors.push(d.id + ': invalid or duplicate squad'); continue;
    }
    squads.add(d.squad);
    if (!Array.isArray(d.poly) || d.poly.length < 3 || !d.poly.every(point)) {
      errors.push(d.id + ': invalid polygon'); continue;
    }
    if (!Array.isArray(d.streets) || !d.streets.every(s => Array.isArray(s) && s.length >= 2 && s.every(point)))
      errors.push(d.id + ': invalid streets');
    if (!point(d.label) || !spans(d.poly, d.label[0]).some(([a,b]) => a < d.label[1] && d.label[1] < b)) {
      errors.push(d.id + ': label outside polygon'); continue;
    }
    place(d, points);
  }
  if (Object.keys(points).length !== 1000 || new Set(points.map(p => p.join(','))).size !== 1000)
    errors.push('Expected 1000 distinct slots for agents 0 to 999');
  return errors;
}

export const CITIES: City[] = readdirSync(new URL('cities/', data))
  .filter(file => file.endsWith('.json') && !file.endsWith('-cards.json'))
  .map((file): City => {
    const c = read('cities/' + file);
    const errors = validateCity(c);
    if (file !== c?.id + '.json') errors.push('Filename must match city id');
    if (errors.length) throw new Error(file + ': ' + errors.join(', '));
    return c;
  }).sort((a,b) => a.order - b.order);
if (new Set(CITIES.map(c => c.order)).size !== CITIES.length) throw new Error('Duplicate city order');

export const city = (id: string) => CITIES.find(c => c.id === id);

export function slots(cityId: string): Point[] {
  const points: Point[] = [];
  for (const d of city(cityId)?.map.districts ?? []) place(d, points);
  return points;
}

// Build a public projection explicitly. No private card or mission data crosses this boundary.
export function publicCity(id: string) {
  const c = city(id);
  if (!c) return undefined;
  const { v, name, order, tagline, cohost, palette, map, lesson } = c;
  return {
    v, id, name, order, tagline,
    cohost: { name: cohost.name, line: cohost.line },
    palette: { ground: palette.ground, street: palette.street, accent: palette.accent },
    lesson: { ask: lesson.ask, explain: lesson.explain },
    map: { w: map.w, h: map.h, districts: map.districts.map(({id,squad,name,poly,label,streets}) =>
      ({id,squad,name,poly,label,streets})) },
    slots: slots(id), packs: [...c.packs], missions: [...c.missions],
  };
}
