import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4319);

export default defineConfig({
  testDir: 'e2e',
  timeout: process.env.CI ? 180_000 : 90_000,
  // Without a graphics card the game runs in slow motion, and a busy computer may need half a minute for its first picture.
  expect: { timeout: process.env.CI ? 45_000 : 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 960, height: 540 },
    actionTimeout: process.env.CI ? 45_000 : 5_000,
    screenshot: 'only-on-failure',
    launchOptions: {
      // CI has no GPU: WebGL runs on the software renderer there.
      args: process.env.CI
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
});
