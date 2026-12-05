import { EventEmitter } from 'node:events';
export const bus = new EventEmitter();
bus.setMaxListeners(500);
export type BusEvent = { type: string; [k: string]: unknown };
export const emit = (e: BusEvent) => bus.emit('event', { ...e, at: new Date().toISOString() });
