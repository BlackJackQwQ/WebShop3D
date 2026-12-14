import { EventEmitter } from 'node:events';

/**
 * Tiny in-process pub/sub for Server-Sent Events.
 * Channels: 'public', 'admin', and `user:<accountId>`.
 * Single-instance only; swap for Redis pub/sub if the API ever scales out.
 */
const emitter = new EventEmitter();
emitter.setMaxListeners(0);

export function publish(channel, type, data = {}) {
  emitter.emit(channel, { type, ...data, at: new Date().toISOString() });
}

export function subscribe(channel, listener) {
  emitter.on(channel, listener);
  return () => emitter.off(channel, listener);
}
