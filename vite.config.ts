import { defineConfig } from 'vitest/config';
import { offline } from './scripts/offline.ts';

export default defineConfig({
  // Relative URLs, so the build works under the GitHub Pages path and from any folder.
  base: './',
  plugins: [offline()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1000 },
  // Some tests fly hundreds of nights. On a busy computer that takes a while.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 180_000 },
});
