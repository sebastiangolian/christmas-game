// Takes the pictures of the lands on the map, and the one shown with a shared link, from the game itself.
// Start `npm run dev -- --port 5173` first, then run `node scripts/land-pictures.mjs`.
import { chromium } from '@playwright/test';

const SCENES = { hollow: 18.4, pines: 47, harbour: 33, peaks: 27.6, city: 41, blizzard: 37, candy: 24.6, clouds: 30, pole: 30 };
const port = process.argv[2] ?? 5173;
// Name one land, or `endless`, to take only its picture.
const only = process.argv[3];

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
for (const [land, seconds] of Object.entries(SCENES)) {
  if (only && only !== land) continue;
  await page.goto(`http://localhost:${port}/?test&quality=high`);
  await page.waitForFunction(() => window.sleigh);
  await page.evaluate(
    ([id, time]) => {
      window.sleigh.auto = true;
      window.sleigh.start(id);
      window.sleigh.skip(time);
    },
    [land, seconds],
  );
  await page.addStyleTag({ content: '.hud, .menus { display: none !important; } .scene { zoom: 1; }' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `public/lands/${land}.jpg`, type: 'jpeg', quality: 72, scale: 'css' });
}
if (only && only !== 'endless') process.exit();
// A wide strip for Endless Night, where one land turns into the next.
await page.setViewportSize({ width: 1280, height: 420 });
await page.goto(`http://localhost:${port}/?test&quality=high`);
await page.waitForFunction(() => window.sleigh);
await page.evaluate(() => {
  window.sleigh.auto = true;
  window.sleigh.start('endless');
  window.sleigh.flight.s = 3440;
  window.sleigh.skip(1.5);
});
await page.addStyleTag({ content: '.hud, .menus { display: none !important; }' });
await page.waitForTimeout(900);
await page.screenshot({ path: 'public/lands/endless.jpg', type: 'jpeg', quality: 72, clip: { x: 0, y: 60, width: 1280, height: 250 } });
if (only) process.exit();
// The title over the first village, for a link shared in a chat.
await page.setViewportSize({ width: 1200, height: 630 });
await page.goto(`http://localhost:${port}/?test&quality=high`);
await page.waitForFunction(() => window.sleigh);
await page.evaluate(() => window.sleigh.skip(12));
await page.addStyleTag({ content: '.menus, .menus::before { background: none !important; } .menus button, .menus .row, .menus p:not(:first-child) { visibility: hidden !important; }' });
await page.waitForTimeout(900);
await page.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 80 });
await browser.close();
