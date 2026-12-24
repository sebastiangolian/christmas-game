import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/app';

declare global {
  interface Window {
    sleigh: Game;
  }
}

/** Opens the game and fails the test on any error in the page. */
const open = async (page: Page): Promise<string[]> => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/?test&quality=minimal');
  await expect(page.getByRole('heading', { name: 'Starlight Sleigh' })).toBeVisible();
  return errors;
};

test('a night can be flown from the title to the result', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByText('Arrow keys steer the sleigh')).toBeVisible();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(110);
  });
  await expect(page.getByRole('heading', { name: 'Every window is singing' })).toBeVisible();
  await expect(page.getByRole('img', { name: '3 of 3 stars' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the start' }).click();
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('keys steer, throw and pause', async ({ page }) => {
  const errors = await open(page);
  await page.keyboard.press('Enter');
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.x)).toBeGreaterThan(3);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.presents.length)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  const s = await page.evaluate(() => window.sleigh.flight.s);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.sleigh.flight.s)).toBe(s);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(s);
  expect(errors).toEqual([]);
});

test('the mouse steers and throws', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.mouse.move(300, 270);
  await page.mouse.move(250, 270);
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.x)).toBeLessThan(-5);
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.presents.length)).toBe(1);
});

test('sound switches are remembered', async ({ page }) => {
  await open(page);
  const music = page.getByRole('switch', { name: 'Music' });
  await expect(music).toBeChecked();
  await music.click();
  await expect(music).not.toBeChecked();
  await expect(music).toBeFocused();
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Music' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Sounds' })).toBeChecked();
});
