import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

/** The service worker. `FILES` and `VERSION` are filled in by the build. */
export const worker = (files: string[], version: string): string => `
const CACHE = 'starlight-sleigh-${version}';
const FILES = ${JSON.stringify(files)};
const PATIENCE = 3000;

self.addEventListener('install', (event) => {
  // Past the memory of the browser, which may still hold files of the version before.
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('starlight-sleigh-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The page itself comes from the network when there is one, so a new version shows up at once. A network
// that is there but does not answer, as in a train, must not keep anybody from the game.
const page = async (request) => {
  const network = fetch(request);
  network.catch(() => undefined);
  const answer = await Promise.race([network, new Promise((done) => setTimeout(done, PATIENCE))]).catch(() => undefined);
  if (answer && (answer.ok || answer.type === 'opaqueredirect')) return answer;
  return (await caches.match('./')) ?? network;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)));
});
`;

const list = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? list(join(folder, entry.name)) : [join(folder, entry.name)]));

/** Makes the built game work without a network after the first visit. */
export const offline = (): Plugin => {
  let folder = 'dist';
  return {
    name: 'offline',
    apply: 'build',
    configResolved: (config) => {
      folder = config.build.outDir;
    },
    closeBundle: () => {
      const files = list(folder).filter((file) => !file.endsWith('sw.js') && !file.endsWith('.map') && !file.endsWith('share.jpg')).sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(readFileSync(file));
      const urls = files.map((file) => `./${relative(folder, file).replaceAll('\\', '/')}`).map((url) => (url === './index.html' ? './' : url));
      writeFileSync(join(folder, 'sw.js'), worker(urls, hash.digest('hex').slice(0, 12)));
    },
  };
};
