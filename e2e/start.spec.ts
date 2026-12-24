import { expect, test } from '@playwright/test';

test('the title screen opens without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Starlight Sleigh' })).toBeVisible();
  expect(errors).toEqual([]);
});
