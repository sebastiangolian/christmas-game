import { describe, expect, it } from 'vitest';
import { worker } from '../scripts/offline';

describe('the service worker', () => {
  it('stores fresh files, not what the browser remembers of the version before', async () => {
    const stored: Request[] = [];
    const handlers: Record<string, (event: { waitUntil: (work: Promise<unknown>) => void }) => void> = {};
    const self = { addEventListener: (name: string, handler: (typeof handlers)[string]) => (handlers[name] = handler), skipWaiting: async () => undefined };
    const caches = { open: async () => ({ addAll: async (files: Request[]) => stored.push(...files) }) };
    class Asked extends Request {
      constructor(file: string, options?: RequestInit) {
        super(new URL(file, 'https://game.example/'), options);
      }
    }
    new Function('self', 'caches', 'Request', worker(['./', './a.js'], 'x'))(self, caches, Asked);
    let work: Promise<unknown> = Promise.resolve();
    handlers.install!({ waitUntil: (promise) => (work = promise) });
    await work;
    expect(stored.map(({ url, cache }) => [url, cache])).toEqual([
      ['https://game.example/', 'reload'],
      ['https://game.example/a.js', 'reload'],
    ]);
  });
});
