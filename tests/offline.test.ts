import { afterEach, describe, expect, it, vi } from 'vitest';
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

  describe('asked for the page', () => {
    afterEach(() => void vi.useRealTimers());

    const visit = async (network: () => Promise<unknown>) => {
      vi.useFakeTimers();
      const handlers: Record<string, (event: unknown) => void> = {};
      const self = { addEventListener: (name: string, handler: (typeof handlers)[string]) => (handlers[name] = handler) };
      new Function('self', 'caches', 'fetch', 'location', worker(['./'], 'x'))(self, { match: async () => 'remembered' }, network, { origin: 'https://game.example' });
      let answer: Promise<unknown> = Promise.resolve();
      handlers.fetch!({ request: { method: 'GET', mode: 'navigate', url: 'https://game.example/' }, respondWith: (promise: Promise<unknown>) => (answer = promise) });
      await vi.advanceTimersByTimeAsync(3000);
      return answer;
    };

    it('takes the new one from the network', async () => {
      const page = { ok: true };
      expect(await visit(async () => page)).toBe(page);
    });

    it.each([
      ['there is no network', () => Promise.reject(new Error('offline'))],
      ['the network does not answer', () => new Promise(() => undefined)],
      ['the server has a problem', async () => ({ ok: false, type: 'basic' })],
    ])('takes the remembered one when %s', async (_, network) => {
      expect(await visit(network)).toBe('remembered');
    });
  });
});
