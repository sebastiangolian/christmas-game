import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs, so the build works under the GitHub Pages path and from any folder.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
});
