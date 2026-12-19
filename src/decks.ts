// The agent decks. Core is floor 1; frontier (migration + scale) is floor 2 and feeds the qualifiers.
import { readFileSync } from 'node:fs';

export type Choice = 'do' | 'refuse' | 'ask';
export interface Card { id: string; type: string; request: string; answer: Choice; tell: string; lasers: string[]; deck?: 'migration' | 'scale' }
export type DeckName = 'core' | 'frontier' | 'all';

const load = (f: string): Card[] => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
export const CORE: Card[] = load('agent-deck.json');
export const FRONTIER: Card[] = load('frontier-deck.json');
export const deck = (d: DeckName = 'core'): Card[] => d === 'frontier' ? FRONTIER : d === 'all' ? [...CORE, ...FRONTIER] : CORE;
export function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
