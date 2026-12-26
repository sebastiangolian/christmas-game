import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/app';
import { sealed } from '../src/game/challenge';
import { giftCourse, writeGift } from '../src/game/gift';
import { writeJourney } from '../src/journey';

declare global {
  interface Window {
    sleigh: Game;
  }
}

/** Opens the game and fails the test on any error in the page. */
const open = async (page: Page, quality = 'minimal'): Promise<string[]> => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`/?test&quality=${quality}`);
  await expect(page.getByRole('heading', { name: 'Starlight Sleigh' })).toBeVisible();
  return errors;
};

test('a night can be flown from the title to the result', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByText('Steer with the mouse or the arrow keys')).toBeVisible();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(110);
  });
  await expect(page.getByRole('heading', { name: 'Every window is singing' })).toBeVisible();
  await expect(page.getByRole('img', { name: '3 of 3 stars' })).toBeVisible();
  await expect(page.getByText('Whispering Pines is open now.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next night' })).toBeFocused();
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: /Snowy Hollow/ })).toContainText('Nobody is better than you here.');
  await expect(page.getByRole('button', { name: /Crystal Peaks/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Whispering Pines/ }).click();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.night.name)).toBe('Whispering Pines');
  expect(errors).toEqual([]);
});

test('Escape leaves the result for the map', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByRole('heading', { name: 'Every window is singing' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'The journey' })).toBeVisible();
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
  // Time to take the controls: three, two, one.
  await expect(page.locator('.ready')).toHaveText('3');
  expect(await page.evaluate(() => window.sleigh.flight.s)).toBe(s);
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(s);
  expect(errors).toEqual([]);
});

test('the sleigh waits while another window is in use', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.sleigh.state)).toBe('flying');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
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

test('the volume goes down in steps and is remembered', async ({ page }) => {
  await open(page);
  const music = page.getByRole('button', { name: /^Music/ });
  for (const step of ['loud', 'medium', 'quiet', 'off']) {
    await expect(music).toHaveAccessibleName(`Music: ${step}`);
    if (step !== 'off') await music.click();
  }
  await expect(music).toBeFocused();
  await page.reload();
  await expect(music).toHaveAccessibleName('Music: off');
  await expect(page.getByRole('button', { name: /^Sounds/ })).toHaveAccessibleName('Sounds: loud');
  await music.click();
  await expect(music).toHaveAccessibleName('Music: loud');
});

test('a gentle flight throws for the player', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":10}}}'));
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: 'Gentle' }).click();
  await page.getByRole('button', { name: /Snowy Hollow/ }).click();
  await expect(page.getByRole('img', { name: '5 of 5 hearts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the last night ends with the Snow Giant and the morning', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('blizzard');
    window.sleigh.skip(68);
  });
  await expect(page.getByText('Snow Giant')).toBeVisible();
  await page.evaluate(() => window.sleigh.skip(60));
  await expect(page.getByRole('heading', { name: 'Christmas morning' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('stars open sleighs and Endless Night', async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":2,"score":9}},"distance":10}'),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  // One that is not there yet can be looked at, and the own one comes back.
  await page.getByRole('button', { name: 'Gingerbread' }).click();
  await expect(page.getByText(/Gingerbread: only to look at\. \d more stars will bring it\./)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).sleigh ?? 'classic')).not.toBe('gingerbread');
  await page.getByRole('button', { name: 'Evergreen' }).click();
  await expect(page.getByRole('button', { name: 'Evergreen' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/only to look at/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to the journey' }).click();
  await page.getByRole('button', { name: /Endless Night/ }).click();
  // Without steering the sleigh is lost sooner or later.
  await page.evaluate(() => {
    for (let i = 0; i < 60 && window.sleigh.state === 'flying'; i++) window.sleigh.skip(10);
    window.sleigh.skip(5);
  });
  await expect(page.getByRole('heading', { name: /metres$/ })).toBeVisible();
  // On some courses nobody has to steer for three kilometres, and that earns a name.
  await expect(page.getByText(/^(Your longest flight so far|From now on you are a .*)!$/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await expect(page.getByRole('button', { name: 'Evergreen' })).toHaveAttribute('aria-pressed', 'true');
});

/** Shader programs in use after a few frames. */
const programs = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    return window.sleigh.programs;
  });

for (const quality of ['minimal', 'medium']) {
  test.describe(`nothing has to be compiled in the middle of a night, ${quality} picture`, () => {
    test.beforeEach(async ({ page }) => {
      // A small picture, because a computer without a graphics card draws the glow slowly.
      await page.setViewportSize({ width: 320, height: 180 });
      await open(page, quality);
      await page.evaluate(() => (window.sleigh.auto = true));
    });

    test('snowballs, a hit, the giant, the end', async ({ page }) => {
      await page.evaluate(() => window.sleigh.start('blizzard'));
      const before = await programs(page);
      await page.evaluate(() => {
        for (let i = 0; i < 900 && !window.sleigh.flight.snowballs.length; i++) window.sleigh.skip(1 / 60);
      });
      expect(await programs(page)).toBe(before);
      for (let i = 0; i < 4; i++) {
        await page.evaluate(() => {
          window.sleigh.flight.safe = 1;
          window.sleigh.skip(0.05);
        });
        expect(await programs(page)).toBe(before);
      }
      await page.evaluate(() => window.sleigh.skip(60));
      expect(await programs(page)).toBe(before);
      await page.evaluate(() => window.sleigh.skip(38));
      expect(await programs(page)).toBe(before);
    });

    test('the ghost of an earlier flight', async ({ page }) => {
      await page.evaluate(() => {
        window.sleigh.start('hollow');
        for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
        window.sleigh.start('hollow');
      });
      const before = await programs(page);
      // It comes into view when the ways part.
      await page.evaluate(() => {
        window.sleigh.auto = false;
        window.sleigh.skip(12);
      });
      await page.waitForTimeout(300);
      expect(await programs(page)).toBe(before);
    });

    for (const [name, night, seconds] of [['the magpie and her parachutes', 'candy', 38], ['rockets', 'newyear', 12]] as const) {
      test(name, async ({ page }) => {
        await page.evaluate((id) => window.sleigh.start(id), night);
        const before = await programs(page);
        for (let i = 0; i < 4; i++) {
          await page.evaluate((time) => window.sleigh.skip(time), i ? 1 : seconds);
          expect(await programs(page)).toBe(before);
        }
      });
    }
  });
}

test('losing the graphics card pauses the flight', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;
    const lost = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lost.loseContext();
    setTimeout(() => lost.restoreContext(), 300);
  });
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(3);
});

test('letters are granted, remembered and open a team', async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9,"wishes":[2]},"pines":{"rating":1,"score":9,"wishes":[0,1,2]}}}'),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /Snowy Hollow/ }).click();
  await expect(page.getByText('Letters for this night')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('list', { name: 'Letters' }).getByRole('listitem')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(120);
  });
  await expect(page.getByText(/New in the stable: Huskies/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('button', { name: 'Team' }).click();
  await page.getByRole('button', { name: 'Huskies' }).click();
  await expect(page.getByRole('button', { name: 'Huskies' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Unicorns' }).click();
  await expect(page.getByText(/Unicorns: only to look at/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Huskies' })).toHaveAttribute('aria-pressed', 'true');
});

test('a picture can be taken in a pause, from any side', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.skip(4);
  });
  await page.keyboard.press('Escape');
  const place = await page.evaluate(() => window.sleigh.flight.s);
  await page.getByRole('button', { name: 'Take a picture' }).click();
  const camera = () => page.evaluate(() => window.sleigh.camera);
  // It glides, and without a graphics card slowly: two pictures from the same place mean that it has arrived.
  const settled = async () => {
    for (let before = await camera(); ; ) {
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.waitForTimeout(250);
      const now = await camera();
      if (Math.hypot(now.x - before.x, now.y - before.y) < 0.02) return now;
      before = now;
    }
  };
  const first = await settled();
  await page.keyboard.press('ArrowLeft');
  const turned = await settled();
  expect(turned.x).toBeLessThan(first.x - 1);
  await page.getByRole('button', { name: 'Closer' }).click();
  await page.mouse.move(300, 200);
  await page.mouse.down();
  await page.mouse.move(300, 320, { steps: 4 });
  await page.mouse.up();
  const above = await settled();
  expect(above.y).toBeGreaterThan(turned.y + 1);
  // The mouse took the focus away from the buttons; the arrows work all the same.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  expect((await settled()).x).toBeGreaterThan(above.x + 1);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^starlight-sleigh-hollow-\d+\.jpg$/);
  await expect(page.getByText(`Saved: ${download.suggestedFilename()}`)).toBeVisible();
  // Back to the pause, and on with the flight from the same place.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  expect(await page.evaluate(() => window.sleigh.flight.s)).toBe(place);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(place);
});

test('the map remembers where the player comes from, and what is still missing', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
    localStorage.setItem('starlight-sleigh', JSON.stringify({ nights: Object.fromEntries(ids.map((id) => [id, { rating: id === 'city' ? 2 : 3, score: 9000 }])), distance: 700 }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByRole('button', { name: /Lantern City/ })).toBeFocused();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Workshop' })).toBeFocused();
  // Daring flights have results of their own, and the button for the level keeps the focus.
  await page.getByRole('button', { name: 'Daring' }).click();
  await expect(page.getByRole('button', { name: 'Daring' })).toBeFocused();
  await expect(page.getByText('No crown yet')).toHaveCount(10);
  await expect(page.locator('.card.is-next')).toContainText('Snowy Hollow');
  await page.getByRole('button', { name: 'Classic' }).click();
  await expect(page.getByText('No crown yet')).toHaveCount(0);
  // The longest flight is a goal on the way, and the next flight begins at the same card.
  await page.getByRole('button', { name: /Endless Night/ }).click();
  await expect(page.getByText('record 700 m')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('button', { name: /Endless Night/ })).toBeFocused();
});

test('a record and the logbook stay when the player leaves', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}},"distance":500,"logbook":{"flights":9,"presents":95,"metres":9000}}'));
  await page.reload();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('endless');
    while (window.sleigh.flight.s < 900) window.sleigh.skip(0.5);
  });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('button', { name: /Endless Night/ })).toContainText(/Longest flight\s*9\d\d m/);
  const { logbook } = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect([logbook.flights, logbook.presents > 100, logbook.metres > 9800]).toEqual([10, true, true]);
  // The round number is told with the next result.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.skip(150);
  });
  await expect(page.getByText('100 presents are in your logbook!')).toBeVisible();
});

test('a night brings a keepsake for the tree', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9,"crown":true}}}'));
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('pines');
    window.sleigh.skip(150);
  });
  await expect(page.getByText(/New on your tree: Pine cone\./)).toBeVisible();
  await page.getByRole('button', { name: 'Journey' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('button', { name: 'Tree' }).click();
  await expect(page.getByText('You have 2 of 10 keepsakes.')).toBeVisible();
  await expect(page.getByText(/^In your logbook: \d+ presents, 2 km$/)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Little house' })).toContainText('In a golden ring');
  await expect(page.getByRole('listitem').filter({ hasText: 'Still missing' })).toHaveCount(8);
  // The sleigh circles the tree and nothing ends the flight.
  await page.evaluate(() => window.sleigh.skip(60));
  await expect(page.getByRole('button', { name: 'Tree' })).toHaveAttribute('aria-current', 'true');
  // Escape goes back to the journey, where the autopilot flies again.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'The journey' })).toBeVisible();
  const before = await page.evaluate(() => window.sleigh.flight.s);
  expect(before).toBeLessThan(900);
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(before);
});

test("today's flight counts the days in a row", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 24, 18));
  await open(page);
  await page.evaluate(() =>
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"daily":{"day":"2026-12-23","score":5,"rating":1,"streak":4}}'),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByText('4 days in a row')).toBeVisible();
  await page.getByRole('button', { name: /Today's flight/ }).click();
  // The flight ends on the next day, but it is still the one of the 24th.
  await page.clock.setFixedTime(new Date(2026, 11, 25, 0, 1));
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(120);
  });
  await expect(page.getByText('5 days in a row!')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).daily.day)).toBe('2026-12-24');
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByText('5 days in a row')).toBeVisible();
  // A better one on the same day.
  await page.evaluate(() =>
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"daily":{"day":"2026-12-25","score":5,"rating":1,"streak":6}}'),
  );
  await page.reload();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('daily');
    window.sleigh.skip(120);
  });
  await expect(page.getByText('Your best flight today!')).toBeVisible();
});

test('a day that was missed waits in the calendar', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 2, 18));
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"daily":{"day":"2027-01-01","score":5,"rating":2,"streak":2}}'));
  await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /^Calendar/ }).click();
  await expect(page.getByRole('heading', { name: 'January 2027 1 of 31 open' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^2 January, today: .*, still closed/ })).toBeFocused();
  await expect(page.getByRole('button', { name: 'The month after' })).toBeDisabled();
  await page.getByRole('button', { name: 'The month before' }).click();
  await expect(page.getByRole('heading', { name: 'December 2026 1 of 31 open' })).toBeVisible();
  // There were no flights before. The way back stays under the hand.
  await expect(page.getByRole('button', { name: 'The month after' })).toBeFocused();
  await expect(page.locator('[data-spoken]')).toHaveText('December 2026 1 of 31 open');
  await expect(page.getByRole('button', { name: 'The month before' })).toBeDisabled();
  await page.getByRole('button', { name: /^20 December: / }).click();
  await expect(page.getByText(/^20 December: /)).toBeVisible();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(120);
  });
  await expect(page.getByText('The flight of 20 December')).toBeVisible();
  await expect(page.getByText('Another window of your calendar is open.')).toBeVisible();
  // The same day again, not today's flight.
  await page.getByRole('button', { name: /again/i }).click();
  expect(await page.evaluate(() => window.sleigh.flight.night.name)).toBe('The flight of 20 December');
  await page.evaluate(() => window.sleigh.skip(120));
  // Back to the other windows, where the player came from.
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.getByRole('button', { name: /^20 December: .*, [123] of 3 stars/ })).toBeFocused();
  await page.keyboard.press('Escape');
  // The days in a row are about today.
  await expect(page.getByText('2 days in a row')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Calendar/ })).toBeFocused();
});

test('the last star leads home, and from there to what is still open', async ({ page }) => {
  const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
  const nights = Object.fromEntries(ids.map((id, i) => [id, { rating: i ? 3 : 2, score: 5, wishes: i === 4 ? [0, 1] : [0] }]));
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights });
  await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    window.sleigh.skip(120);
  });
  await page.getByRole('button', { name: 'Home to your tree' }).click();
  const home = page.getByRole('dialog', { name: 'Every star is yours!' });
  await expect(home).toContainText('Stars: 30/30');
  await expect(home).toContainText(/Letters: \d+\/30/);
  await expect(home.getByRole('button', { name: 'Letters from Lantern City' })).toBeFocused();
  // Another tab does not begin the party again.
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'starlight-sleigh', newValue: '{}' })));
  await expect(home).toBeVisible();
  await page.keyboard.press('Escape');
  const card = page.getByRole('button', { name: /Lantern City/ });
  await expect(card).toBeFocused();
  await expect(card).toContainText(/\(\d+\): /);
  // The next flight is a usual one again.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.skip(120);
  });
  await expect(page.getByRole('button', { name: 'Fly again' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Home to your tree' })).toBeHidden();
});

test('letters are flown for on a usual flight, also after the last crown', async ({ page }) => {
  const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
  const nights = Object.fromEntries(ids.map((id) => [id, { rating: 3, score: 5, crown: true, wishes: [0] }]));
  await page.addInitScript((saved) => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights, told: ['stars'], settings: { level: 'daring' } });
  await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    window.sleigh.skip(120);
  });
  await page.getByRole('button', { name: 'Home to your tree' }).click();
  await expect(page.getByRole('dialog', { name: 'Ten crowns!' })).toBeVisible();
  await page.getByRole('button', { name: /^Letters from/ }).click();
  await expect(page.locator('[data-post]')).toContainText('Letters for this night');
  expect(await page.evaluate(() => window.sleigh.flight.rules.hearts)).toBe(3);
});

test('two fly one sleigh: one steers, the other throws', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two on one sleigh/ }).click();
  const roles = 'One steers with the mouse, the other throws with Space';
  await expect(page.getByText(roles, { exact: true })).toBeVisible();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await expect(page.getByText(roles, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ ...window.sleigh.flight.rules, state: window.sleigh.state }))).toMatchObject({ hearts: 5, autoThrow: false, state: 'flying' });
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(5);
  });
  await expect(page.locator('.hint')).toContainText('Space throws a present');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText(roles);
  await page.evaluate(() => {
    window.sleigh.resume();
    window.sleigh.skip(120);
  });
  await expect(page.getByText('Snowy Hollow, two on one sleigh')).toBeVisible();
  // The next night is for both of them too, but whoever begins at the title again flies as before.
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: 'Two on one sleigh' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two on one sleigh/ }).click();
  // It is meant for this visit: a child who flies alone later still has Santa.
  await page.getByRole('button', { name: 'Classic' }).click();
  await page.getByRole('button', { name: 'Gentle' }).click();
  await expect(page.getByRole('button', { name: 'Two on one sleigh' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Two on one sleigh' }).click();
  const pair = page.getByRole('button', { name: 'Two on one sleigh' });
  await expect(pair).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Five hearts. One of you steers, the other throws.')).toBeVisible();
  await page.getByRole('button', { name: 'Classic' }).click();
  await expect(pair).toBeHidden();
  await page.getByRole('button', { name: 'Gentle' }).click();
  await pair.click();
  await expect(page.getByText('Five hearts, and Santa throws the presents by himself.')).toBeVisible();
});

test('a game that was left open knows the new day', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 20, 18));
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"daily":{"day":"2026-12-20","score":9000,"rating":2,"streak":4}}'));
  await open(page);
  await expect(page.getByText('4 nights until Christmas Eve')).toBeVisible();
  const today = page.getByRole('button', { name: /^Today's flight/ });
  await expect(today).toHaveAccessibleName(/flown 4 days in a row/);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByText('4 days in a row')).toBeVisible();
  await page.clock.setFixedTime(new Date(2026, 11, 23, 9));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('4 days in a row')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByText('1 night until Christmas Eve')).toBeVisible();
  // The title leads straight to the flight of the day.
  await today.click();
  await expect.poll(() => page.evaluate(() => window.sleigh.state)).toBe('flying');
  expect(await page.evaluate(() => window.sleigh.flight.night.id)).toBe('daily');
});

test('a small child begins with a gentle flight and flies by tapping the chimneys', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true })).newPage();
  await open(page);
  await page.getByRole('button', { name: 'Fly with a small child' }).tap();
  await expect(page.getByText('Drag anywhere to steer, or tap a chimney')).toBeVisible();
  await expect(page.locator('.hud')).toHaveClass(/shows-hand/);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => {
      const { flight } = window.sleigh;
      const next = flight.course.targetsUpTo(flight.s + 300).find(({ target }) => target!.s > flight.s + 30)!.target!;
      while (next.s - flight.s > 110) window.sleigh.skip(0.1);
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    const at = await page.evaluate(() => {
      const { flight, stage } = window.sleigh as unknown as { flight: typeof window.sleigh.flight; stage: { project(x: number, y: number, s: number): { x: number; y: number } } };
      const next = flight.course.targetsUpTo(flight.s + 300).find(({ target }) => target!.s > flight.s + 30)!.target!;
      return stage.project(next.x, next.y + 3, next.s);
    });
    await page.touchscreen.tap(at.x, at.y);
    await page.evaluate(() => window.sleigh.skip(3));
  }
  expect(await page.evaluate(() => window.sleigh.flight.delivered)).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.hud')).not.toHaveClass(/shows-hand/);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    while (window.sleigh.state === 'flying') window.sleigh.skip(0.2);
    window.sleigh.skip(5.2);
    window.sleigh.auto = false;
  });
  // At the end a tap is no place to fly to: it leads on.
  await page.touchscreen.tap(400, 500);
  expect(await page.evaluate(() => (window.sleigh.skip(0.02), window.sleigh.state))).toBe('result');
  await expect(page.getByText('Snowy Hollow, gentle flight')).toBeVisible();
  await page.context().close();
});

test('somebody who is taken off the list of a running evening keeps the points', async ({ page }) => {
  const players = ['Ola', 'Tata', 'Mia'].map((name) => ({ name, gentle: false }));
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights: { hollow: { rating: 1, score: 9 } }, players, party: { players, courses: [['hollow', 5, 2]], points: [9000, 100], leader: null } });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: "Go on together: Mia's turn" }).click();
  await page.getByRole('button', { name: 'Remove player 1' }).click();
  await expect(page.getByText('That game goes on with its 3 players.')).toBeVisible();
  await page.getByRole('button', { name: "Go on: it is Mia's turn" }).click();
  await expect(page.getByRole('list', { name: 'Standings' })).toHaveText(/Ola9,000.*Tata100.*Mia–/);
});

test('a child who reaches the tree with few presents gets a star and kind words', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Fly with a small child' }).click();
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    window.sleigh.auto = true;
    while (flight.delivered < 2) window.sleigh.skip(0.1);
    flight.s = flight.finish - 5;
    window.sleigh.skip(10);
  });
  const result = page.getByRole('dialog', { name: 'The tree is glowing' });
  await expect(result).toContainText('You reached the tree and delivered 2 presents.');
  await expect(result).toContainText('Whispering Pines is open now.');
  // Nobody asks for ten in a row now.
  await expect(result).not.toContainText('Deliver 10 presents');
  await expect(result.getByRole('button', { name: 'Next night' })).toBeVisible();
  // Without any present there is one thing to say.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.flight.s = window.sleigh.flight.finish - 5;
    window.sleigh.skip(10);
  });
  await expect(page.getByText('The first present that finds a chimney brings a star.')).toBeVisible();
});

test('a postcard can be signed and saved', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(120);
  });
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  const picture = page.getByRole('img', { name: /Your postcard/ });
  const before = await picture.getAttribute('src');
  // P pauses a flight and Space throws, but not here.
  await page.getByLabel('From').pressSequentially('Pip P. Pepper');
  await expect(page.getByLabel('From')).toHaveValue('Pip P. Pepper');
  expect(await picture.getAttribute('src')).not.toBe(before);
  await page.getByRole('button', { name: 'Another greeting' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the postcard' }).click()]);
  expect(file.suggestedFilename()).toBe('starlight-sleigh-hollow.jpg');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Next night' })).toBeVisible();
  // Coming back is not a second result.
  expect(await page.evaluate(() => window.sleigh.state)).toBe('result');
  expect(errors).toEqual([]);
});

test('a wish that came true is kept when the player leaves the flight', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(45);
  });
  // Nobody has seen the letters yet, so nothing is said about them in the first night.
  await expect(page.getByText('A wish came true')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('button', { name: /Snowy Hollow/ })).toContainText(/[12]\/3/);
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).nights.hollow.wishes)).toContain(0);
});

test('a night is saved when the game is closed while the tree lights up', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 400 && window.sleigh.state === 'flying'; i++) window.sleigh.skip(0.5);
  });
  expect(await page.evaluate(() => window.sleigh.state)).toBe('ending');
  await expect(page.locator('[data-pause]')).toHaveCSS('opacity', '0');
  // What a phone does when somebody swipes the game away.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).nights.hollow.rating)).toBe(3);
});

test('two open tabs do not write over each other', async ({ page, context }) => {
  await open(page);
  const other = await context.newPage();
  await open(other);
  await other.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await page.bringToFront();
  await page.getByRole('button', { name: /^Music/ }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect(saved.nights.hollow.rating).toBe(3);
  expect(saved.settings.music).not.toBe(3);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByRole('button', { name: /Whispering Pines/ })).toBeEnabled();
});

test('a wish and the team it brings are told during the flight', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('starlight-sleigh', '{"nights":{"pines":{"rating":1,"score":9,"wishes":[0,1,2]},"harbour":{"rating":1,"score":9,"wishes":[0]}}}'),
  );
  await open(page);
  const told = await page.evaluate(async () => {
    const spoken = document.querySelector('[data-spoken]')!;
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 6000 && !document.querySelector('.floats')!.textContent!.includes('New in the stable'); i++) window.sleigh.skip(1 / 60);
    await new Promise((done) => new MutationObserver(done).observe(spoken, { childList: true }));
    return spoken.textContent;
  });
  // Read together with what happened at the same moment.
  expect(told).toMatch(/A wish came true: \w+, \d\. New in the stable: Huskies\. Delivered\. \d+ in a row\.$/);
});

test('two wishes that come true together can both be read', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const boxes = await page.evaluate(() => {
    window.sleigh.start('hollow');
    for (const from of ['The Snow Giant', 'Grandpa Joe']) (window.sleigh as unknown as { hud: { wish: (wish: object, team?: string) => void } }).hud.wish({ from, text: '', measure: 'row', goal: 1 }, from === 'The Snow Giant' ? 'Polar bears' : undefined);
    return [...document.querySelectorAll<HTMLElement>('.float-wish')].map((item) => ({ top: item.offsetTop, height: item.offsetHeight, width: item.offsetWidth }));
  });
  expect(boxes).toHaveLength(3);
  for (const [i, { top, width }] of boxes.entries()) {
    expect(width).toBeLessThanOrEqual(312);
    if (i) expect(top - boxes[i - 1]!.top).toBeGreaterThanOrEqual(boxes[i - 1]!.height * 0.9);
  }
});

test('whoever is still throwing at the end sees the result first', async ({ page }) => {
  // A small picture keeps a computer without a graphics card fast enough.
  await page.setViewportSize({ width: 320, height: 180 });
  await open(page);
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 400 && window.sleigh.state === 'flying'; i++) window.sleigh.skip(0.5);
    window.sleigh.skip(6);
  });
  // Throws on and on until the result is there, and a little longer.
  for (let i = 0, after = 0; i < 80 && after < 4; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    if (after || (await page.evaluate(() => window.sleigh.state)) === 'result') after++;
  }
  expect(await page.evaluate(() => window.sleigh.state)).toBe('result');
  // The hands are quiet now.
  const next = page.getByRole('button', { name: 'Next night' });
  await expect(next).toBeFocused();
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.sleigh.state)).toBe('flying');
  // Nobody has to read again how to steer.
  await expect(page.getByText('Steer with the mouse or the arrow keys')).toBeHidden();
});

test('a result that has just come keeps the chosen button and ignores a throw with B', async ({ page }) => {
  // The result waits less than a second for quiet hands. A small picture keeps a computer without a graphics card fast enough.
  await page.setViewportSize({ width: 160, height: 90 });
  await open(page);
  await page.evaluate(async () => {
    const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    const frames = async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    };
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
    pad.buttons[1]!.pressed = true;
    await frames();
    pad.buttons[1]!.pressed = false;
    await frames();
    document.querySelector<HTMLElement>('[data-action="map"]')!.focus();
  });
  expect(await page.evaluate(() => window.sleigh.state)).toBe('result');
  const journey = page.getByRole('button', { name: 'Journey' });
  await expect(journey).toBeEnabled();
  await expect(journey).toBeFocused();
});

test('the result names everything that a night has opened', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}'));
  await open(page);
  const fly = (night: string) =>
    page.evaluate((id) => {
      window.sleigh.auto = true;
      window.sleigh.start(id);
      for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
    }, night);
  await fly('pines');
  await expect(page.getByText('Frozen Harbour is open now.')).toBeVisible();
  await expect(page.getByText('Endless Night is open now.')).toBeVisible();
  await expect(page.getByText('New in the workshop: Midnight Express.')).toBeVisible();
  await fly('harbour');
  await expect(page.getByText('New in the workshop: Gingerbread and Candy Cane.')).toBeVisible();
  await expect(page.getByText('Endless Night is open now.')).toBeHidden();
});

test('the second flight over a night is a race against the best one', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  const fly = () =>
    page.evaluate(() => {
      window.sleigh.auto = true;
      window.sleigh.start('hollow');
      window.sleigh.skip(20);
    });
  await fly();
  await expect(page.locator('.lead-by')).toBeEmpty();
  await page.evaluate(() => {
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await fly();
  await expect(page.locator('.lead-by')).toContainText('your best');
});

test('a flight can be sent as a challenge, and the friend races it', async ({ page, browser }) => {
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  await page.getByRole('textbox', { name: 'From' }).fill('Maja <3');
  await page.getByRole('button', { name: 'Send a challenge' }).click();
  const link = await page.getByRole('textbox', { name: 'Link to the challenge' }).inputValue();
  expect(link).toContain('#race=2.hollow.');

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link.replace('/#', '/?test&quality=minimal#'));
  await expect(friend.getByRole('dialog', { name: 'Maja <3 challenges you!' })).toBeVisible();
  await friend.getByRole('button', { name: 'Take off' }).click();
  await friend.evaluate(() => window.sleigh.skip(20));
  await expect(friend.locator('.lead-by')).toContainText('behind Maja <3');
  await friend.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(friend.getByRole('heading', { name: 'Maja <3 stays ahead' })).toBeVisible();
  await expect(friend.getByRole('button', { name: 'Fly again' })).toBeFocused();
  await friend.getByRole('button', { name: 'Journey' }).click();
  expect(friend.url()).not.toContain('#');
});

test('an endless flight can be a challenge too: who flies further?', async ({ page, browser }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}},"distance":10,"signature":"Maja"}'));
  await open(page);
  const seed = await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('endless');
    window.sleigh.skip(60);
    window.sleigh.flight.hearts = 0;
    window.sleigh.flight.phase = 'lost';
    window.sleigh.flight.events.push({ type: 'lost' });
    window.sleigh.skip(8);
    return window.sleigh.flight.night.seed;
  });
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  await expect(page.getByRole('img', { name: /postcard/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send a challenge' }).click();
  const link = await page.getByRole('textbox', { name: 'Link to the challenge' }).inputValue();
  expect(link).toContain(`#race=2.endless2-${seed}-`);

  // A friend who has not opened Endless Night yet.
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link.replace('/#', '/?test&quality=minimal#'));
  await expect(friend.getByRole('dialog', { name: 'Maja challenges you!' })).toContainText(/[\d,]+ metres/);
  await friend.getByRole('button', { name: 'Take off' }).click();
  expect(await friend.evaluate(() => window.sleigh.flight.night.seed)).toBe(seed);
  await expect(friend.locator('.lead-by')).toContainText(/▼ [\d,]+ m to Maja/);
  await friend.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(70);
  });
  await expect(friend.locator('.lead-by')).toContainText('m further than Maja');
  // A break does not turn a flight that is only for fun into a record.
  await friend.keyboard.press('Escape');
  await friend.getByRole('button', { name: 'Resume' }).click();
  expect(await friend.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh') ?? '{}').distance ?? 0)).toBe(0);
  await friend.evaluate(() => {
    window.sleigh.flight.phase = 'lost';
    window.sleigh.flight.events.push({ type: 'lost' });
    window.sleigh.skip(8);
  });
  const result = friend.getByRole('dialog', { name: 'You beat Maja!' });
  await expect(result).toContainText(/[\d,]+ metres against [\d,]+\./);
  await expect(result).toContainText('Only for fun');
  await result.getByRole('button', { name: 'Send it back' }).click();
  await expect(friend.getByRole('heading', { name: 'Send it back to Maja' })).toBeVisible();
  // Once more over the same course.
  await friend.keyboard.press('Escape');
  await friend.getByRole('button', { name: 'Fly again' }).click();
  expect(await friend.evaluate(() => window.sleigh.flight.night.seed)).toBe(seed);
});

test('a challenge over a locked night is only for fun', async ({ page }) => {
  await page.goto(`/?test&quality=minimal#${sealed('2.city.0.bears.AAAABBBB.')}`);
  await expect(page.getByRole('dialog', { name: 'A friend challenges you!' })).toBeVisible();
  await page.getByRole('button', { name: 'Take off' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByRole('heading', { name: 'You beat your friend!' })).toBeVisible();
  // Only the logbook knows about it.
  const { nights, traces, logbook } = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect([nights, traces, logbook.flights]).toEqual([{}, {}, 1]);
});

test('a family plays together on one computer', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('textbox', { name: 'Name of player 1' }).fill('Ola');
  await page.getByRole('textbox', { name: 'Name of player 2' }).fill('Tata');
  await page.getByRole('switch', { name: 'Gentle flight for player 1' }).click();
  await page.getByRole('button', { name: 'Add a player' }).click();
  await expect(page.getByRole('textbox', { name: 'Name of player 3' })).toBeFocused();
  await page.getByRole('button', { name: /^One after another/ }).click();
  const fly = (auto: boolean) =>
    page.evaluate((on) => {
      window.sleigh.auto = on;
      for (let i = 0; i < 200 && window.sleigh.state !== 'turn'; i++) window.sleigh.skip(1);
    }, auto);
  await page.getByRole('button', { name: 'Ola is ready' }).click();
  await expect(page.getByRole('img', { name: '5 of 5 hearts' })).toBeVisible();
  await page.evaluate(() => window.sleigh.skip(8));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Ola is flying.')).toBeVisible();
  await page.getByRole('button', { name: 'Land here' }).click();
  await page.getByRole('button', { name: 'Tata is ready' }).click();
  await expect(page.getByRole('img', { name: '3 of 3 hearts' })).toBeVisible();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(20);
  });
  await expect(page.locator('.lead-by')).toContainText('Ola');
  await fly(true);
  await page.getByRole('button', { name: 'Player 3 is ready' }).click();
  await fly(false);
  await expect(page.getByRole('heading', { name: 'Tata wins!' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Standings' }).getByRole('listitem').first()).toContainText('Tata');
  // An evening together changes nothing on the journey, but remembers the players.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect(saved.nights).toEqual({});
  expect(saved.players).toEqual([{ name: 'Ola', gentle: true }, { name: 'Tata', gentle: false }, { name: '', gentle: false }]);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
});

test("New Year's Eve counts down to midnight", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('newyear');
    const { flight } = window.sleigh;
    while (flight.finish - flight.s > flight.speed * 5) window.sleigh.skip(0.1);
  });
  await expect(page.locator('.float-count', { hasText: /^[1-5]$/ }).first()).toBeVisible();
  // Without a graphics card the last seconds would take a minute.
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    while (flight.finish - flight.s > flight.speed * 0.6) window.sleigh.skip(0.05);
  });
  await expect(page.locator('.float-midnight', { hasText: 'Happy New Year!' })).toBeVisible({ timeout: 45_000 });
  // The words fit on the smallest phone, also at the moment when they are largest.
  expect(await page.locator('.float-midnight').evaluate((item) => (item as HTMLElement).offsetWidth)).toBeLessThan(320 / 1.12);
  await page.evaluate(() => {
    for (let i = 0; i < 60 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.5);
  });
  await expect(page.getByRole('heading', { name: 'Happy New Year!' })).toBeVisible();
});

test('a link opened in the middle of a flight waits until the player leaves', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.evaluate((hash) => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    window.sleigh.skip(5);
    location.hash = hash;
  }, sealed('2.city.0.bears.AAAABBBB.Ola'));
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.evaluate(() => {
    while (window.sleigh.state === 'flying') window.sleigh.skip(1);
  });
  // Another one comes while the tree lights up: the night is saved first.
  await page.evaluate((hash) => (location.hash = hash), sealed('2.pines.0.bears.AAAABBBB.Maja'));
  await expect(page.getByRole('dialog', { name: 'Maja challenges you!' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).nights.hollow.rating)).toBe(3);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
  expect(page.url()).not.toContain('#');
});

test('a night without a star offers a gentle flight', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    window.sleigh.flight.hearts = 99;
    window.sleigh.skip(150);
  });
  // Nothing was delivered, and the wishes of the first night are no riddle on the way.
  await expect(page.getByText('A gentle flight has five hearts')).toBeVisible();
  await page.getByRole('button', { name: 'Gentle flight' }).click();
  expect(await page.evaluate(() => [window.sleigh.state, window.sleigh.flight.rules.hearts, window.sleigh.flight.night.id])).toEqual(['flying', 5, 'hollow']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).settings.level)).toBe('gentle');
  // Santa throws, so there is no button for it, and a star needs no offer.
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(150);
  });
  await expect(page.getByRole('button', { name: 'Next night' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gentle flight' })).toHaveCount(0);
});

test('after a won challenge the journey goes on', async ({ page }) => {
  await page.goto(`/?test&quality=minimal#${sealed('2.hollow.0.bears.AAAABBBB.Ola')}`);
  await page.getByRole('button', { name: 'Take off' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(150);
  });
  await expect(page.getByText('Whispering Pines is open now.')).toBeVisible();
  await page.getByRole('button', { name: 'Next night' }).click();
  expect(await page.evaluate(() => [window.sleigh.state, window.sleigh.flight.night.id])).toEqual(['flying', 'pines']);
  expect(page.url()).not.toContain('#');
});

test('a waiting link opens when the player leaves the flight', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.evaluate((hash) => {
    window.sleigh.start('hollow');
    window.sleigh.skip(3);
    location.hash = hash;
  }, sealed('2.city.0.bears.AAAABBBB.Ola'));
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('dialog', { name: 'Ola challenges you!' })).toBeVisible();
});

test('a damaged link does not end an evening together', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^One after another/ }).click();
  await expect(page.getByRole('heading', { name: 'Player 1 begins' })).toBeVisible();
  await page.evaluate(() => (location.hash = '#race=2.city.0.x'));
  await page.waitForTimeout(200);
  await expect(page.getByRole('heading', { name: 'Player 1 begins' })).toBeVisible();
  // Said as soon as the evening is over.
  await page.getByRole('button', { name: 'Change the players' }).click();
  await page.getByRole('button', { name: 'Back to the title' }).click();
  await expect(page.getByRole('alert')).toContainText('This challenge is damaged');
});

test("a friend's flight of today that ends after midnight still counts for today", async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T23:59:00') });
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"daily":{"day":"2026-12-24","score":5,"rating":1,"streak":4}}'));
  await page.goto(`/?test&quality=minimal#${sealed('2.2026-12-25.0.bears.AAAABBBB.Ola')}`);
  await page.clock.runFor(200);
  await page.getByRole('button', { name: 'Take off' }).click();
  await page.clock.setSystemTime(new Date('2026-12-26T00:01:00'));
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByText('5 days in a row!')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).daily)).toMatchObject({ day: '2026-12-25', streak: 5 });
});

test('a damaged challenge says so', async ({ page }) => {
  await page.goto('/?test&quality=minimal#race=2.city.0.bears.AAAABB');
  await expect(page.getByRole('alert')).toContainText('This challenge is damaged');
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
  expect(page.url()).not.toContain('#');
  // Also when the game is already open.
  await page.evaluate(() => (location.hash = '#race=2.city.0.bears.AAAABBBB.Ola.wrong'));
  await expect(page.getByRole('alert')).toContainText('This challenge is damaged');
});

test('an evening that was finished in another tab cannot go on', async ({ page, context }) => {
  const party = { players: [{ name: 'Ola', gentle: false }, { name: 'Tata', gentle: false }], courses: [['hollow', 5]], points: [300], leader: null };
  await page.goto('/?test&quality=minimal');
  await page.evaluate((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { party });
  await page.reload();
  await page.getByRole('button', { name: "Go on together: Tata's turn" }).click();
  await page.getByRole('textbox', { name: 'Name of player 1' }).fill('Zuza');
  await expect(page.getByRole('button', { name: /^Go on/ })).toBeVisible();
  const other = await context.newPage();
  await other.goto('/?test&quality=minimal');
  await other.evaluate(() => localStorage.setItem('starlight-sleigh', '{}'));
  await expect(page.getByRole('button', { name: /^Go on/ })).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Name of player 1' })).toHaveValue('Zuza');
  await page.getByRole('button', { name: /^One after another/ }).click();
  await expect(page.getByRole('heading', { name: 'Zuza begins' })).toBeVisible();
});

test('an evening together survives a reload and ends on the podium when somebody has to go to bed', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('textbox', { name: 'Name of player 1' }).fill('Ola');
  await page.getByRole('textbox', { name: 'Name of player 2' }).fill('Tata');
  await page.getByRole('button', { name: /Courses to fly: 1/ }).click();
  await page.getByRole('button', { name: /^One after another/ }).click();
  const turn = async (player: string) => {
    await page.getByRole('button', { name: `${player} is ready` }).click();
    await page.evaluate(() => {
      window.sleigh.auto = true;
      for (let i = 0; i < 200 && window.sleigh.state !== 'turn'; i++) window.sleigh.skip(1);
    });
  };
  await turn('Ola');
  // Nobody has won against somebody who has not flown, and an evening that was ended by mistake goes on.
  await page.getByRole('button', { name: 'End the game' }).click();
  await expect(page.getByRole('heading', { name: 'Nobody has won yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Go on after all' }).click();
  await expect(page.getByRole('button', { name: 'Tata is ready' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: "Go on together: Tata's turn" }).click();
  // Whoever presses Enter without looking does not lose the evening.
  await expect(page.getByRole('button', { name: "Go on: it is Tata's turn" })).toBeFocused();
  await page.getByRole('textbox', { name: 'Name of player 1' }).fill('Mama');
  await page.getByRole('button', { name: /^Go on/ }).click();
  await expect(page.getByRole('heading', { name: /^Mama: .* points$/ })).toBeVisible();
  await turn('Tata');
  // Those points were won on the first course.
  await expect(page.getByText(/^Course 1 of 2/)).toBeVisible();
  await expect(page.getByText(/The next course is/)).toBeVisible();
  await page.getByRole('button', { name: 'Mama is ready' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('button', { name: 'Mama is ready' })).toBeVisible();
  await page.getByRole('button', { name: 'End the game' }).click();
  await expect(page.getByRole('heading', { name: / wins?!$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Play together' }).click();
  await expect(page.getByRole('button', { name: /^One after another/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Go on/ })).toBeHidden();
});

test('a daring flight has its own course and earns a crown', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":10}}}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: 'Daring' }).click();
  await expect(page.getByText('Three stars earn a crown, and crowns bring sleighs.')).toBeVisible();
  await expect(page.locator('.stars-total')).toHaveText('0/10crowns');
  await page.getByRole('button', { name: /Snowy Hollow/ }).click();
  await expect(page.getByRole('img', { name: '2 of 2 hearts' })).toBeVisible();
  // The letters are about the usual course.
  await expect(page.getByText('for this night')).toBeHidden();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByText('Crown 1 of 10! It adds a golden ring to your tree.')).toBeVisible();
  await expect(page.getByText('Snowy Hollow, daring flight')).toBeVisible();
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('img', { name: 'Crown of a daring flight' })).toBeVisible();
  // Today's flight is the same for everybody.
  await page.getByRole('button', { name: /Today/ }).click();
  await expect(page.getByRole('img', { name: '3 of 3 hearts' })).toBeVisible();
});

test('a journey moves to another device and joins the one that is there', async ({ page, browser }) => {
  const nights = { hollow: { rating: 2, score: 9000, wishes: [0] }, pines: { rating: 1, score: 4000 } };
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights, distance: 4200 });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /workshop/i }).click();
  await page.getByRole('button', { name: 'Tree' }).click();
  await page.getByRole('button', { name: 'Take your journey to another device' }).click();
  const link = (await page.getByRole('textbox', { name: 'Link to your journey' }).inputValue()).replace('/#', '/?test&quality=minimal#');

  const other = await (await browser.newContext()).newPage();
  await other.goto('/?test&quality=minimal');
  await other.evaluate(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":5000,"wishes":[1]}},"signature":"Ola"}'));
  await other.goto('about:blank');
  await other.goto(link);
  await expect(other.getByRole('dialog', { name: 'Bring this journey here?' })).toContainText(/Together\s+4 stars/);
  // Nothing happens to the journey here before the player says yes.
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).nights.pines)).toBeUndefined();
  await other.getByRole('button', { name: 'Bring it here' }).click();
  await expect(other.getByRole('button', { name: /Frozen Harbour/ })).toBeEnabled();
  expect(other.url()).not.toContain('#');
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!))).toMatchObject({
    nights: { hollow: { rating: 3, score: 9000, wishes: [0, 1] }, pines: { rating: 1, score: 4000 } }, distance: 4200, signature: 'Ola',
  });
});

test('a journey that is not wanted stays out, and a damaged one says so', async ({ page }) => {
  await page.goto(`/?test&quality=minimal#${writeJourney({ nights: { hollow: { rating: 3, score: 9 } }, sleigh: 'classic', team: 'reindeer', distance: 0, dawn: 0, daily: null, windows: {}, logbook: { flights: 1, presents: 1, metres: 1, told: 0, friends: 4 } }, '2026-12-25')}`);
  await expect(page.getByRole('dialog', { name: 'Bring this journey here?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
  expect(page.url()).not.toContain('#');
  expect(await page.evaluate(() => localStorage.getItem('starlight-sleigh') ?? '')).not.toContain('"rating":3');
  await page.evaluate(() => (location.hash = '#journey=abc.x'));
  await expect(page.getByRole('alert')).toContainText('This journey is damaged');
});

test('a journey that arrives during a flight waits for its end', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  const link = writeJourney({ nights: { pines: { rating: 3, score: 9 } }, sleigh: 'classic', team: 'reindeer', distance: 0, dawn: 0, daily: null, windows: {}, logbook: { flights: 1, presents: 1, metres: 1, told: 0, friends: 4 } }, '2026-12-25');
  await page.evaluate((hash) => (location.hash = hash), link);
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByRole('dialog', { name: 'Bring this journey here?' })).toContainText('this cannot be undone');
});

test('a phone that does not take the link shows it', async ({ browser }) => {
  const page = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 568, height: 320 } })).newPage();
  await page.addInitScript(() => {
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":2,"score":9}}}');
    navigator.share = () => Promise.reject(new DOMException('', (window as { reason?: string }).reason ?? 'AbortError'));
  });
  await page.goto('/?test&quality=minimal');
  for (const name of ['Start flying', 'Workshop', 'Tree']) await page.getByRole('button', { name }).click();
  const carry = page.getByRole('button', { name: 'Take your journey to another device' });
  await carry.click();
  // Closing the list of apps is no failure.
  await expect(page.getByRole('textbox', { name: 'Link to your journey' })).toHaveCount(0);
  await page.evaluate(() => Object.assign(window, { reason: 'NotAllowedError' }));
  await carry.click();
  await expect(page.getByRole('textbox', { name: 'Link to your journey' })).toBeFocused();
  // The way back is still in view.
  await expect(page.getByRole('button', { name: 'Back to the journey' })).toBeInViewport({ ratio: 1 });
});

test('the wishes of a night stay in sight, and one that is lost is crossed out', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":2,"score":9},"candy":{"rating":1,"score":9,"wishes":[1]}}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('candy');
    window.sleigh.auto = true;
  });
  await expect(page.locator('.post')).not.toHaveClass(/is-read/);
  const goals = page.locator('.goals [role="img"]');
  await expect(goals).toHaveCount(0);
  await page.evaluate(() => window.sleigh.skip(6));
  await expect(page.locator('.post')).toHaveClass(/is-read/);
  // The wreaths have been granted before.
  await expect(goals).toHaveCount(2);
  await expect(goals.first()).toHaveAttribute('aria-label', 'Reach all 10 golden chimneys. 0/10');
  // Nobody throws until the first golden chimney is far behind.
  await page.evaluate(() => {
    window.sleigh.auto = false;
    for (let i = 0; i < 60; i++) {
      window.sleigh.flight.safe = 9;
      window.sleigh.skip(0.5);
    }
  });
  await expect(goals.first()).toHaveAttribute('aria-label', 'Reach all 10 golden chimneys. Not on this flight.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listitem').filter({ hasText: 'Pola (6)' })).toContainText('Not on this flight');
  await expect(page.getByRole('listitem').filter({ hasText: 'Max (8) wished' })).toContainText('Granted');
});

test('after the last night the map leads to the closest star', async ({ page }) => {
  const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
  const nights = Object.fromEntries(ids.map((id, i) => [id, { rating: 1, score: 5000, missing: i === 2 ? 2 : 9 }]));
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights });
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('newyear');
    window.sleigh.auto = true;
    for (let i = 0; i < 900 && window.sleigh.state !== 'result'; i++) {
      // A flight with one star: from the middle on nobody throws any more.
      if (window.sleigh.flight.delivered >= 28) window.sleigh.auto = false;
      window.sleigh.flight.safe = 9;
      window.sleigh.skip(0.25);
    }
  });
  const result = page.getByRole('dialog', { name: 'Happy New Year!' });
  await expect(result.getByRole('button', { name: 'Frozen Harbour: 2 more for a star' })).toBeVisible();
  await expect(result).toContainText(/\d+ chimneys got no throw/);
  await page.getByRole('button', { name: 'Journey' }).click();
  const card = page.getByRole('button', { name: /Frozen Harbour/ });
  await expect(card).toBeFocused();
  await expect(card).toContainText('Only 2 more presents for a star!');
});

test('a daring flight counts the presents to the crown', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"settings":{"level":"daring"}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.auto = true;
    for (let i = 0; i < 900 && window.sleigh.state !== 'result'; i++) {
      if (window.sleigh.flight.delivered / window.sleigh.flight.presentCount >= 0.8) window.sleigh.auto = false;
      window.sleigh.flight.safe = 9;
      window.sleigh.skip(0.25);
    }
  });
  await expect(page.getByRole('dialog')).toContainText(/\d+ more for the crown/);
  await expect(page.getByRole('dialog')).toContainText('Your journey has another star.');
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: /Snowy Hollow/ })).toContainText(/Crown: \d+ more/);
});

test('nobody explains the express again after a reload', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"known":{"express":true,"magpie":"yes"}}'));
  await page.reload();
  const hints = await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.auto = true;
    const seen = new Set<string>();
    // Step by step with the display, like the player sees it.
    return new Promise<string[]>((done) => {
      const look = () => {
        window.sleigh.skip(0.4);
        seen.add(document.querySelector('.hint')!.textContent!);
        if (window.sleigh.flight.s < 700) requestAnimationFrame(look);
        else done([...seen]);
      };
      look();
    });
  });
  expect(hints.join()).not.toContain('express');
});

test('a long endless flight brings a name', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}},"distance":2950}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByRole('button', { name: /Endless Night/ })).toContainText('3 km make you a Night Owl.');
  await page.evaluate(() => {
    window.sleigh.start('endless');
    window.sleigh.flight.s = 2990;
    window.sleigh.auto = true;
    window.sleigh.skip(0.6);
  });
  await expect(page.locator('.float-wish')).toHaveText('3 km! Night Owl');
  await page.evaluate(() => {
    window.sleigh.flight.hearts = 1;
    window.sleigh.auto = false;
    for (let i = 0; i < 400 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.5);
  });
  await expect(page.getByText('From now on you are a Night Owl!')).toBeVisible();
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: /Endless Night/ })).toContainText('6 km make you a Star Wanderer.');
});

test('the last present lights the star, and without it the tree lights up too', async ({ page }) => {
  await page.goto('/?test&quality=minimal');
  await page.waitForFunction(() => 'sleigh' in window);
  const comeToTheStar = (throws: boolean) =>
    page.evaluate((auto) => {
      window.sleigh.auto = true;
      window.sleigh.start('hollow');
      for (let i = 0; i < 4000 && window.sleigh.flight.crown!.state === 'coming'; i++) window.sleigh.skip(0.05);
      window.sleigh.auto = false;
      // The next picture, before a slow computer is already past the star.
      return new Promise<string>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.sleigh.auto = auto;
            done(document.querySelector('.hint')!.textContent!);
          }),
        ),
      );
    }, throws);
  const result = () =>
    page.evaluate(() => {
      for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.2);
      return window.sleigh.state;
    });

  expect(await comeToTheStar(true)).toContain('The last present is for the star!');
  expect(await result()).toBe('result');
  expect(await page.evaluate(() => window.sleigh.flight.crown!.state)).toBe('hit');

  await comeToTheStar(false);
  expect(await result()).toBe('result');
  expect(await page.evaluate(() => window.sleigh.flight.crown!.state)).toBe('missed');
  expect(await page.evaluate(() => window.sleigh.flight.phase)).toBe('arrived');

  // Whoever has seen the tree light up need not wait for the end.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.auto = true;
    while (window.sleigh.state === 'flying') window.sleigh.skip(0.1);
    window.sleigh.auto = false;
    window.sleigh.skip(3.2);
  });
  expect(await page.evaluate(() => window.sleigh.state)).toBe('ending');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Fly again' })).toBeVisible({ timeout: 2_000 });
});

test('there is one word at a time in the middle, and the countdown has a line to itself', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  const boxes = (selector: string) => page.locator(selector).evaluateAll((items) => items.map((item) => ({ text: item.textContent!, ...(item.getBoundingClientRect().toJSON() as DOMRect) })));
  await page.evaluate(() => {
    window.sleigh.start('pines');
    window.sleigh.skip(1);
    const { flight } = window.sleigh;
    flight.events.push({ type: 'close', points: 300 }, { type: 'dare', points: 750, multiplier: 3 }, { type: 'close', points: 300 });
    window.sleigh.skip(1 / 60);
  });
  expect((await boxes('.float')).map(({ text }) => text)).toEqual(['Daring! +750']);

  // The wishes that come true with the last second of the year.
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('newyear');
    const { flight } = window.sleigh;
    while (flight.finish - flight.s > flight.speed * 6) window.sleigh.skip(0.1);
    document.querySelectorAll('.float').forEach((item) => item.remove());
  });
  await page.waitForFunction(() => document.querySelector('.float-count') && document.querySelector('.float-wish'), undefined, { timeout: 45_000 });
  // Both grow and shrink around their middle, so their sizes come from the layout.
  const [spaces, room] = await page.evaluate(() => {
    const middle = (item: Element) => item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2;
    const size = (item: Element) => (item as HTMLElement).offsetHeight;
    const second = document.querySelector('.float-count')!;
    return [[...document.querySelectorAll('.float-wish')].map((wish) => middle(wish) - middle(second) - size(wish) / 2), size(second)] as const;
  });
  // The number itself is less than half as high as its line.
  for (const space of spaces) expect(space).toBeGreaterThan(room * 0.25);
});

test('three opponents wait on a night that has a star, one after another', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9000}}}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /Snowy Hollow.*To beat: Elf Pim, 15,400/ }).click();
  await expect(page.locator('.hint')).toHaveText('The pale sleigh is Elf Pim. Can you beat 15,400 points?');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(12);
  });
  await expect(page.locator('.lead-by')).toContainText('Elf Pim');
  // A good flight, but not the best one.
  await page.evaluate(() => {
    while (window.sleigh.flight.score < 17000) window.sleigh.skip(0.1);
    window.sleigh.auto = false;
    window.sleigh.flight.s = window.sleigh.flight.finish - 5;
    window.sleigh.skip(12);
  });
  await expect(page.getByText(/^You have beaten Elf Pim! (Mrs. Claus|The North Wind) flies beside you next time/)).toBeVisible();
  // Small children fly without anybody to beat.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    window.sleigh.pause();
  });
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(page.getByText(/^To beat: /)).toBeVisible();
  await page.getByRole('button', { name: 'Gentle' }).click();
  await expect(page.getByText(/^To beat: /)).toBeHidden();
});

test('the letters leave the way free in a wide window, and the pale sleigh is explained once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":60000,"classic":60000,"wishes":[0,1,2]}},"traces":{"hollow":"AAAABBBB"}}'));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => window.sleigh.start('pines'));
  await expect(page.locator('.post')).toContainText('Letters for this night');
  expect((await page.locator('.post').boundingBox())!.x + (await page.locator('.post').boundingBox())!.width).toBeLessThan(1366 * 0.33);
  // Nothing else to read on this one.
  await page.evaluate(() => window.sleigh.start('hollow'));
  await expect(page.locator('.post')).toContainText('It flies beside you as a pale sleigh');
  await page.evaluate(() => window.sleigh.start('hollow'));
  await expect(page.locator('.post')).toBeEmpty();
});

test('says what a hit and a missed chimney have cost', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    const { flight } = window.sleigh;
    while (flight.multiplier < 4) window.sleigh.skip(0.2);
    window.sleigh.auto = false;
    while (flight.multiplier === 4) window.sleigh.skip(1 / 30);
  });
  await expect(page.locator('.float-fall')).toHaveText('Missed one: x3');
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    document.querySelectorAll('.float').forEach((item) => item.remove());
    flight.events.push({ type: 'multiplier', value: 1, up: false }, { type: 'hit', hearts: 2, x: 0, y: 14, s: flight.s });
    window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.float-fall')).toHaveText('x3 lost');
});

test('on Daring, Endless Night is a race against the dawn', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"settings":{"level":"daring"},"distance":7000,"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /Race the dawn.*Every present buys time/ }).click();
  await expect(page.locator('.hint')).toHaveText('No hearts tonight. Every present pushes the dawn away!');
  await expect(page.getByRole('img', { name: /^\d+ seconds until dawn$/ })).toBeVisible();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    while (window.sleigh.flight.delivered < 3) window.sleigh.skip(0.1);
  });
  await expect(page.locator('.float-perfect').first()).toContainText(/\+[\d.]+ s$/);
  await page.evaluate(() => {
    window.sleigh.auto = false;
    for (let i = 0; i < 90 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByText(/The sun is up.* metres more make you an Early Bird\./)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect(saved.distance).toBe(7000);
  expect(saved.dawn).toBeGreaterThan(300);
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: /Race the dawn/ })).toContainText('2 km make you an Early Bird.');
  await page.getByRole('button', { name: 'Classic' }).click();
  await expect(page.getByRole('button', { name: /Endless Night/ })).toContainText('7,000 m');
});

test("today's flight has opponents and a line for the chat", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 27, 18));
  await page.addInitScript(() => {
    localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text: string) => Promise.resolve(void Object.assign(window, { copied: text })) } });
  });
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('daily');
    window.sleigh.auto = true;
    window.sleigh.skip(8);
  });
  await expect(page.locator('.lead-by')).toContainText('Elf Pim');
  await page.evaluate(() => {
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByText(/You have beaten Elf Pim/)).toBeVisible();
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  await page.getByRole('button', { name: 'Send a challenge' }).click();
  await expect(page.getByText('The link is copied.')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(/^Starlight Sleigh, 27 December, [\w ]+: [\d,]+ points, ahead of (Mrs\. Claus|the North Wind)\. Everybody gets the same flight\. Can you beat that\?\nhttp.*#race=/);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(page.getByRole('button', { name: /^Today's flight/ })).toContainText(/[23] of 3 opponents beaten/);
});

test('with everything complete, the triumph fits on a phone and all its buttons can be reached', async ({ page }) => {
  const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
  const night = { rating: 3, score: 123450, classic: 123450, daring: 123450, wreaths: true, crown: true, wishes: [0, 1, 2] };
  const nights = { ...Object.fromEntries(ids.map((id) => [id, night])), harbour: { ...night, classic: 5 } };
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', saved), JSON.stringify({ nights }));
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('harbour');
    for (let i = 0; i < 400 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  const outside = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.panel, .panel .buttons button, .panel .tallies > span')]
        .map((element) => ({ text: element.textContent!.trim().slice(0, 30), ...element.getBoundingClientRect().toJSON() }))
        .filter(({ width, left, right }) => width > 0 && (left < 0 || right > innerWidth)),
    );
  await expect(page.locator('.panel .buttons button')).toHaveCount(5);
  for (const [width, height] of [[568, 320], [667, 375], [844, 390], [390, 844], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(outside, { message: `result at ${width}` }).toEqual([]);
  }
  await page.getByRole('button', { name: 'Home to your tree' }).click();
  for (const [width, height] of [[361, 800], [390, 844], [412, 915], [568, 320]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(outside, { message: `triumph at ${width}` }).toEqual([]);
  }
});

test('a race against the dawn begins somewhere else every time', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"settings":{"level":"daring"},"dawn":2500,"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  const seeds = await page.evaluate(() =>
    [0, 1, 2].map(() => {
      window.sleigh.start('endless');
      return window.sleigh.flight.seed;
    }),
  );
  expect(seeds).not.toContain(0);
});

test('a night says what is new before the first chimney, and a house for three presents counts them', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}},"known":{"curtains":4}}'));
  await page.goto('/?test&quality=minimal');
  for (const [night, words] of [['pines', 'New tonight: snowmen. Mind the snowballs, and throw them a present'], ['clouds', 'New tonight: some islands drift. The stars lead to where they will be'], ['pole', 'New tonight: some houses want three presents. Throw three times, quickly']] as const) {
    await page.evaluate((id) => {
      window.sleigh.auto = true;
      window.sleigh.start(id);
      window.sleigh.skip(1);
    }, night);
    await expect(page.locator('.hint')).toHaveText(words);
    await expect(page.locator('.wanted')).toBeEmpty();
  }
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    const { s } = flight.course.targetsUpTo(3000).find(({ target }) => target!.feast)!;
    while (flight.s < s - 62) window.sleigh.skip(1 / 60);
    window.sleigh.auto = false;
    window.sleigh.pause();
  });
  await expect(page.locator('.wanted')).toHaveText('3');
});

test('after the second loss in a row the gentle flight is the way on', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  const lose = () =>
    page.evaluate(() => {
      window.sleigh.start('pines');
      window.sleigh.flight.phase = 'lost';
      window.sleigh.flight.events.push({ type: 'lost' });
      for (let i = 0; i < 60 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.5);
    });
  await lose();
  await expect(page.locator('.panel .main-button')).toHaveText('Fly again');
  await expect(page.getByRole('button', { name: 'Gentle flight' })).toBeVisible();
  await lose();
  await expect(page.locator('.panel .main-button')).toHaveText('Gentle flight');
  await expect(page.getByText('Its stars open the next night too.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gentle flight' })).toHaveCount(1);
});

test('snowmen with a present come to the tree, and today says what tomorrow brings', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}},"logbook":{"flights":3,"presents":40,"metres":5000,"told":0,"friends":2}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('daily');
    for (let i = 0; i < 300 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByText(/Tomorrow: [A-Z][\w ]+\./)).toBeVisible();
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByRole('button', { name: /^Today's flight/ })).toContainText('Tomorrow: ');
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('button', { name: 'Tree' }).click();
  await expect(page.locator('.logbook')).toContainText('2 happy snowmen at your tree');
});

test('a flight can be wrapped, tried, sent and unwrapped by somebody new', async ({ page, browser }) => {
  await page.addInitScript(() => {
    localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}}}');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text: string) => Promise.resolve(void Object.assign(window, { copied: text })) } });
  });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Give a flight' }).click();
  // The furthest land that is open, and none that is not.
  await expect(page.getByRole('button', { name: 'Frozen Harbour' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Crystal Peaks' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Whispering Pines' }).click();
  await page.getByRole('button', { name: 'Golden night' }).click();
  await page.getByRole('button', { name: 'For a small child' }).click();
  await page.getByLabel('From').fill('Zosia');
  await page.getByLabel('Words').fill('For <b>Ben</b> & Mia');
  await page.getByRole('button', { name: 'Try it first' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 300 && window.sleigh.state !== 'wrap'; i++) window.sleigh.skip(1);
  });
  // Back at the paper with everything that was chosen.
  await expect(page.getByRole('button', { name: 'Golden night' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Words')).toHaveValue('For <b>Ben</b> & Mia');
  await page.getByRole('button', { name: 'Send the present' }).click();
  await expect(page.getByText('The link is copied.')).toBeVisible();
  const [words, said, link] = (await page.evaluate(() => (window as unknown as { copied: string }).copied)).split('\n') as [string, string, string];
  expect([words, said]).toEqual(['For <b>Ben</b> & Mia', 'I have wrapped a flight for you:']);
  // Other words need another link.
  await expect(page.locator('.wrap .link input')).toHaveValue(link);
  await page.getByLabel('Words').fill('Dear Ben');
  await expect(page.locator('.wrap .link')).toBeEmpty();
  // Another tab does not take the words away.
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'starlight-sleigh', newValue: localStorage.getItem('starlight-sleigh') })));
  await expect(page.getByLabel('Words')).toBeFocused();
  await expect(page.getByLabel('Words')).toHaveValue('Dear Ben');
  expect(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).nights))).toEqual(['hollow', 'pines']);

  const friend = await browser.newPage();
  await friend.goto(link.replace('/#', '/?test&quality=minimal#'));
  await expect(friend.getByRole('heading', { name: 'A present from Zosia!' })).toBeVisible();
  await expect(friend.getByText('“For <b>Ben</b> & Mia”')).toBeVisible();
  await friend.getByRole('button', { name: 'Unwrap and fly' }).click();
  await expect(friend.locator('.post')).toContainText('For <b>Ben</b> & Mia');
  expect(await friend.evaluate(() => window.sleigh.flight.rules.calm)).toBe(true);
  await friend.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 300 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await friend.getByRole('button', { name: 'Send it back' }).click();
  await expect(friend.getByRole('heading', { name: 'Send it back to Zosia' })).toBeVisible();
  // Only for fun: the journey begins at home.
  expect(await friend.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh') ?? '{}').nights ?? {})).toEqual({});
  await friend.goto('/?test&quality=minimal#gift=1.gift-1-1-5.0.a.b.wrong');
  await friend.reload();
  await expect(friend.getByRole('alert')).toContainText('This present is damaged');
  await friend.close();
});

test('a present for a small child is flown by one, whatever the sleigh was used for before', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}},"settings":{"level":"gentle","pair":true}}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Give a flight' }).click();
  await page.getByRole('button', { name: 'For a small child' }).click();
  await page.getByRole('button', { name: 'Try it first' }).click();
  expect(await page.evaluate(() => window.sleigh.flight.rules.autoThrow)).toBe(true);
  // The own journey stays as it was.
  await page.evaluate(() => window.sleigh.start('hollow'));
  expect(await page.evaluate(() => window.sleigh.flight.rules.autoThrow)).toBe(false);
});

test('a link at the smallest phone is not under the buttons, and long words stay in their card', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } });
  });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Give a flight' }).click();
  await page.getByLabel('Words').fill('W'.repeat(90));
  await page.getByRole('button', { name: 'Send the present' }).click();
  await expect(page.getByText('Copy this link.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const field = document.querySelector('.wrap .link input')!.getBoundingClientRect();
    return document.elementFromPoint(field.left + field.width / 2, field.top + field.height / 2) === document.querySelector('.wrap .link input');
  })).toBe(true);
  await page.getByRole('button', { name: 'Try it first' }).click();
  const post = page.locator('.post .plain');
  await expect(post).toContainText('WWW');
  expect(await page.locator('.post').evaluate((card) => card.scrollWidth <= card.clientWidth && card.getBoundingClientRect().right <= innerWidth)).toBe(true);
});

test('two on one sleigh hear their roles before the news, and an opponent only counts as introduced when there was a word', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}}}'));
  await page.goto('/?test&quality=minimal');
  const known = () => page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).known?.opponents ?? 0);
  await page.evaluate(() => {
    window.sleigh.start('pines');
    window.sleigh.skip(1);
  });
  // An older journey has met no snowman yet: the news go first.
  await expect(page.locator('.hint')).toContainText('New tonight: snowmen');
  await page.evaluate(() => window.sleigh.skip(3.8));
  await expect(page.locator('.hint')).not.toContainText('The pale sleigh');
  await page.evaluate(() => window.sleigh.pause());
  expect(await known()).toBe(0);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /Two on one sleigh/ }).click();
  await page.getByRole('button', { name: /3\. Frozen Harbour/ }).click();
  await page.evaluate(() => window.sleigh.skip(1));
  await expect(page.locator('.hint')).toContainText(/steer|throw/i);
  await page.evaluate(() => {
    while (window.sleigh.flight.s < 70) window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.hint')).toContainText('New tonight: dark buoys');
  // Then again until their first present, and nobody hears what only one player has to do.
  await page.evaluate(() => {
    while (window.sleigh.flight.s < 130) window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.hint')).toContainText('the other throws');
});

test('a missed day that was lost twice still has a way back, and promises no next night', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 28, 18));
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /^Calendar/ }).click();
  await page.locator('.window[data-id="2026-12-26"]').click();
  const lose = () =>
    page.evaluate(() => {
      window.sleigh.flight.phase = 'lost';
      window.sleigh.flight.events.push({ type: 'lost' });
      for (let i = 0; i < 60 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.5);
    });
  await lose();
  await page.getByRole('button', { name: 'Fly again' }).click();
  await lose();
  await expect(page.locator('.panel .main-button')).toHaveText('Gentle flight');
  await expect(page.getByText('Santa throws by himself.')).not.toContainText('next night');
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.window').first()).toBeVisible();
});

test('a day without anything special promises nothing', async ({ page }) => {
  // A golden night at the North Pole: no house there wants three.
  await page.clock.setFixedTime(new Date(2027, 1, 4, 18));
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}},"known":{"curtains":4,"snowmen":3}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('daily');
    window.sleigh.skip(1);
  });
  expect(await page.evaluate(() => window.sleigh.flight.night.land)).toBe('pole');
  await expect(page.locator('.hint')).not.toContainText('three');
});

test('two sleighs side by side: each hand has its own keys, and the first one gets the golden chimney', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}},"players":[{"name":"Zosia","gentle":false},{"name":"<b>Ben</b>","gentle":true},{"name":"Third","gentle":false}]}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  const display = page.getByRole('region', { name: 'Side by side' });
  await expect(display).toContainText('Zosia');
  await expect(display).toContainText('<b>Ben</b>');
  await expect(display.getByText('Santa throws')).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Flight' })).toBeHidden();
  // Both at once: A goes left with the first sleigh, the arrow goes right with the second one.
  const places = () => page.evaluate(() => [window.sleigh.duel!.placeOf(0).x, window.sleigh.duel!.placeOf(1).x] as const);
  await page.waitForFunction(() => window.sleigh.flight.s > 5);
  const [left, right] = await places();
  await page.keyboard.down('KeyA');
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await places())[0]).toBeLessThan(left - 1);
  await expect.poll(async () => (await places())[1]).toBeGreaterThan(right + 1);
  await page.keyboard.up('KeyA');
  await page.keyboard.up('ArrowRight');
  // Space throws only for the first one; Santa throws for the second.
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(window.sleigh.duel!.flights.map(({ presents }) => presents.length)))))).toEqual([1, 0]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText('Zosia: A D W S steer');
  await page.getByRole('button', { name: 'Start again' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 400 && window.sleigh.state !== 'duel'; i++) window.sleigh.skip(0.5);
  });
  await expect(page.getByRole('dialog', { name: /wins!|draw/ })).toContainText('golden');
  expect(await page.evaluate(() => window.sleigh.duel!.middles.size)).toBeGreaterThan(3);
  // It is only for fun, but the presents are in the logbook, and the list of players stays.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!));
  expect(Object.keys(saved.nights)).toEqual(['hollow']);
  expect(saved.logbook.presents).toBeGreaterThan(30);
  expect(saved.players.length).toBe(3);
  const land = await page.evaluate(() => window.sleigh.night.land);
  await expect(page.getByRole('button', { name: 'Next race' })).toBeEnabled();
  await page.getByRole('button', { name: 'Next race' }).click();
  await expect(display).toBeVisible();
  expect(await page.evaluate(() => window.sleigh.night.land)).not.toBe(land);
  await page.evaluate(() => {
    for (let i = 0; i < 400 && window.sleigh.state !== 'duel'; i++) window.sleigh.skip(0.5);
  });
  await expect(page.getByText(/Races won: Zosia \d, <b>Ben<\/b> \d/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Next race|A new match/ })).toBeEnabled();
  await page.getByRole('button', { name: /Next race|A new match/ }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  await expect(display).toBeHidden();
  await expect(page.getByRole('heading', { name: 'The journey' })).toBeVisible();
  // The journey goes on as usual.
  await page.evaluate(() => window.sleigh.start('hollow'));
  await expect(page.getByRole('region', { name: 'Flight' })).toBeVisible();
  expect(await page.evaluate(() => window.sleigh.duel)).toBeNull();
});

test('two gamepads and two halves of a screen steer two sleighs', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9}}}');
    const pads = [0, 1].map(() => ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }));
    Object.assign(window, { pads });
    navigator.getGamepads = () => pads as unknown as (Gamepad | null)[];
  });
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  await page.waitForFunction(() => window.sleigh.flight.s > 5);
  const wish = (left: number, right: number) => page.evaluate(([left, right]) => {
    const { pads } = window as unknown as { pads: { axes: number[] }[] };
    [pads[0]!.axes[0], pads[1]!.axes[0]] = [left!, right!];
  }, [left, right]);
  const places = () => page.evaluate(() => [window.sleigh.duel!.placeOf(0).x, window.sleigh.duel!.placeOf(1).x] as const);
  const before = await places();
  await wish(-1, 1);
  await expect.poll(async () => (await places())[0]).toBeLessThan(before[0] - 1);
  await expect.poll(async () => (await places())[1]).toBeGreaterThan(before[1] + 1);
  await wish(0, 0);
  const after = await places();
  await expect(page.getByRole('region', { name: 'Side by side' })).toContainText('The left stick steers');
  // Two fingers, one on each half.
  const touch = (type: string, id: number, x: number) => page.evaluate(([type, id, x]) => document.querySelector('.scene')!.dispatchEvent(new PointerEvent(type as string, { pointerId: id as number, pointerType: 'touch', clientX: x as number, clientY: 400, bubbles: true })), [type, id, x] as const);
  const { width } = page.viewportSize()!;
  await touch('pointerdown', 11, width * 0.2);
  await touch('pointerdown', 12, width * 0.8);
  await touch('pointermove', 11, width * 0.2 + 60);
  await touch('pointermove', 12, width * 0.8 - 60);
  await expect.poll(async () => (await places())[0]).toBeGreaterThan(after[0] + 1);
  await expect.poll(async () => (await places())[1]).toBeLessThan(after[1] - 1);
  // A tap throws for the half that it is on.
  await touch('pointerup', 12, width * 0.8 - 60);
  await touch('pointerdown', 13, width * 0.8);
  await touch('pointerup', 13, width * 0.8);
  await page.waitForFunction(() => window.sleigh.duel!.flights[1].presents.length > 0);
  expect(await page.evaluate(() => window.sleigh.duel!.flights[0].presents.length)).toBe(0);
});

const SIDE_BY_SIDE = '{"nights":{"hollow":{"rating":3,"score":9}},"players":[{"name":"Zosia","gentle":false},{"name":"Ben","gentle":false}]}';
/** To the result of a race, with two good pilots. */
const race = (page: Page) => page.evaluate(() => {
  window.sleigh.auto = true;
  for (let i = 0; i < 400 && window.sleigh.state !== 'duel'; i++) window.sleigh.skip(0.5);
  window.sleigh.auto = false;
});

test('a present that is opened on the result of a race is flown', async ({ page }) => {
  await page.addInitScript((saved) => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', saved), SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  await race(page);
  const presents = await page.evaluate(() => window.sleigh.duel!.flights.map(({ delivered }) => delivered));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).logbook)).toMatchObject({ flights: 2, presents: presents[0]! + presents[1]! });
  await page.evaluate((hash) => (location.hash = hash), writeGift({ course: giftCourse('pines', 0, 5), gentle: false, name: 'Ola', words: '' }));
  await page.getByRole('button', { name: 'Unwrap and fly' }).click();
  await page.evaluate(() => window.sleigh.skip(3));
  expect(await page.evaluate(() => [window.sleigh.state, window.sleigh.duel, window.sleigh.night.id, window.sleigh.flight.s > 20])).toEqual(['flying', null, giftCourse('pines', 0, 5), true]);
  await expect(page.getByRole('region', { name: 'Flight' })).toBeVisible();
});

test('a race that is left counts for both, and an evening that can go on knows the new names', async ({ page }) => {
  await page.addInitScript((saved) => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', saved), SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^One after another/ }).click();
  await page.getByRole('button', { name: 'Zosia is ready' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 600 && window.sleigh.state !== 'turn'; i++) window.sleigh.skip(0.5);
  });
  await page.reload();
  await page.getByRole('button', { name: 'Go on together' }).click();
  await page.getByLabel('Name of player 1').fill('Hania');
  await page.getByRole('switch', { name: 'Gentle flight for player 1' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  await page.evaluate(() => window.sleigh.skip(5));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the flight' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).logbook.flights)).toBe(3);
  await page.reload();
  await page.getByRole('button', { name: 'Go on together' }).click();
  await expect(page.getByLabel('Name of player 1')).toHaveValue('Hania');
  await expect(page.getByRole('switch', { name: 'Gentle flight for player 1' })).toHaveAttribute('aria-checked', 'true');
});

for (const [width, height] of [[1024, 768], [390, 844], [1280, 720]] as const) test(`both sleighs of a race stay in the picture at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', saved), SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  // Both far out, then one at the top and the other one at the bottom.
  for (const y of [14, 22]) {
    const places = await page.evaluate((y) => {
      const { duel } = window.sleigh;
      const stage = window.sleigh['stage'];
      for (let i = 0; i < 50; i++) {
        Object.assign(duel!.flights[0], { x: 16, y: y === 22 ? 10 : 14 });
        Object.assign(duel!.flights[1], { x: 16, y });
        stage.render(i / 20, 0.05, true);
      }
      return [-17.3, 17.3].map((x, i) => stage.project(x, duel!.flights[i]!.y - 1, duel!.flights[i]!.s)!);
    }, y);
    for (const place of places) {
      expect(place.x).toBeGreaterThan(0);
      expect(place.x).toBeLessThan(width);
      expect(place.y).toBeGreaterThan(0);
      expect(place.y).toBeLessThan(height - 10);
    }
  }
});

test('a race waits when the gamepad of one of the two goes away', async ({ page }) => {
  await page.addInitScript((saved) => {
    localStorage.setItem('starlight-sleigh', saved);
    const pads = [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }];
    Object.assign(window, { pads });
    navigator.getGamepads = () => pads as unknown as (Gamepad | null)[];
  }, SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  await page.waitForFunction(() => window.sleigh.flight.s > 5);
  await page.evaluate(() => ((window as unknown as { pads: { axes: number[] }[] }).pads[0]!.axes[0] = 1));
  await expect(page.getByRole('region', { name: 'Side by side' })).toContainText('The left stick steers');
  // The other one was the last to press something, on the keyboard.
  await page.keyboard.press('KeyA');
  await page.evaluate(() => {
    const [pad] = (window as unknown as { pads: { connected: boolean }[] }).pads;
    pad!.connected = false;
    window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: pad }));
  });
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
});

test('with one button Santa steers, and any key throws', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":1,"score":9}},"settings":{"level":"gentle","pair":true}}'));
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Start flying' }).click();
  const [one, two] = [page.getByRole('button', { name: 'One button' }), page.getByRole('button', { name: 'Two on one sleigh' })];
  await one.click();
  // Santa does a part of it, or a friend does.
  await expect(one).toHaveAttribute('aria-pressed', 'true');
  await expect(two).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Five hearts. Santa steers, and any key or tap throws.')).toBeVisible();
  await page.getByRole('button', { name: 'Classic' }).click();
  await expect(one).toBeHidden();
  await page.getByRole('button', { name: 'Gentle' }).click();
  await page.evaluate(() => window.sleigh.start('hollow'));
  await expect(page.locator('.hint')).toContainText('Santa steers. Press any key or click to throw a present');
  // Moments of the game, however slow the machine draws them.
  await page.evaluate(() => {
    for (let i = 0; i < 1200 && !window.sleigh.flight.aim.target; i++) window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.hint')).toContainText('Now!');
  await page.keyboard.press('KeyG');
  await page.waitForFunction(() => window.sleigh.flight.presents.length || window.sleigh.flight.delivered);
  expect(await page.evaluate(() => {
    const { flight } = window.sleigh;
    for (let i = 0; i < 240 && (flight.presents.length || flight.aim.target); i++) window.sleigh.skip(1 / 60);
    return flight.delivered;
  })).toBe(1);
  // A letter that stops other flights is a key like all others here, and a present in the snow is no mistake.
  await page.keyboard.press('KeyP');
  await page.waitForFunction(() => window.sleigh.flight.presents.length === 1);
  await page.evaluate(() => {
    for (let i = 0; i < 240 && window.sleigh.flight.presents.length; i++) window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.float-bad')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText('Santa steers. Press any key to throw.');
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect(one).toHaveAttribute('aria-pressed', 'true');
});

test('how far Santa steers by himself is no record', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":3,"score":9},"pines":{"rating":3,"score":9}},"distance":1234,"settings":{"level":"gentle","single":true}}'));
  await page.goto('/?test&quality=minimal');
  await page.evaluate(() => {
    window.sleigh.start('endless');
    window.sleigh.flight.hearts = 1;
    for (let i = 0; i < 900 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByRole('dialog')).toContainText('Only for fun: Santa has steered.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).distance)).toBe(1234);
  // Whoever leaves in the middle has no record either.
  await page.evaluate(() => {
    window.sleigh.start('endless');
    window.sleigh.skip(60);
  });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).distance)).toBe(1234);
});

test('the phone goes to a small child and comes back as it was', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{"nights":{"hollow":{"rating":2,"score":9000}}}'));
  await page.goto('/?test&quality=minimal');
  // The grown-up flies first, and leaves a line behind.
  const fly = () => page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 400 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(0.5);
    window.sleigh.auto = false;
  });
  await page.evaluate(() => window.sleigh.start('hollow'));
  await fly();
  await page.evaluate(() => (window.sleigh as unknown as { act(action: string): void }).act('title'));
  await page.getByRole('button', { name: 'Fly with a small child' }).tap();
  await expect(page.getByRole('button', { name: 'Gentle' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Snowy Hollow' }).tap();
  await expect(page.locator('.hint')).toContainText('Drag anywhere to steer, or tap a chimney');
  await expect(page.locator('.hud')).toHaveClass(/shows-hand/);
  await expect(page.locator('.post')).toBeHidden();
  await page.evaluate(() => window.sleigh.skip(12));
  // Nobody tells a child how far behind it is.
  await expect(page.locator('.lead-by')).toBeEmpty();
  await fly();
  await expect(page.getByRole('dialog')).toContainText('gentle flight');
  await expect(page.locator('.was')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).settings.level)).toBe('classic');
  await page.evaluate(() => (window.sleigh as unknown as { act(action: string): void }).act('title'));
  await page.getByRole('button', { name: 'Start flying' }).tap();
  await expect(page.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true');
  await page.context().close();
});

test('no choice hides behind the buttons at the edge', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const nights = Object.fromEntries(['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'].map((id) => [id, { rating: 3, score: 9, wishes: id === 'hollow' ? [0, 1] : [] }]));
  await page.addInitScript((nights) => localStorage.setItem('starlight-sleigh', JSON.stringify({ nights })), nights);
  await page.goto('/?test&quality=minimal');
  /** What a click in its middle would meet. */
  const isFree = (name: string) => page.getByRole('button', { name }).evaluate((button) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });
  await page.getByRole('button', { name: 'Give a flight' }).click();
  expect(await isFree('For a small child')).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Play together' }).click();
  for (const name of ['Add a player', 'Two sleighs side by side', 'One after another', 'Courses to fly', 'Two on one sleigh']) expect(await isFree(name), name).toBe(true);
  // The letter that is still open is the first one, and those of other flights are not told again.
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    const { flight } = window.sleigh;
    flight.s = flight.finish - 5;
    window.sleigh.skip(10);
  });
  await expect(page.getByRole('list', { name: 'Letters' }).getByRole('listitem')).toHaveCount(1);
});

test('a race says what to do, helps the one behind, and two wins make a match', async ({ page }) => {
  await page.addInitScript((saved) => localStorage.setItem('starlight-sleigh', saved), SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  const [left, right] = [page.locator('[data-slot="hint0"]'), page.locator('[data-slot="hint1"]')];
  await expect(left).toContainText('steer');
  // Nobody has delivered anything on the first hundred and fifty metres.
  await page.evaluate(() => window.sleigh.skip(6.5));
  await expect(left).toContainText('Bring the ring over a glowing chimney');
  await expect(right).toContainText('Enter throws');
  // Behind, and a golden chimney is near.
  await page.evaluate(() => {
    const { duel } = window.sleigh;
    duel!.flights[0].delivered = duel!.flights[1].delivered = 1;
    duel!.flights[1].score = 5000;
    const { course } = duel!.flights[1];
    const gold = course.targetsUpTo(3000).find(({ target }) => target!.gold && target!.s > duel!.flights[1].s + 60)!.target!;
    for (let i = 0; i < 2000 && gold.s - duel!.flights[1].s > 100; i++) window.sleigh.skip(1 / 30);
  });
  await expect(left).toHaveText('Gold counts double for you!');
  await expect(right).toBeEmpty();
  // The first one wins twice.
  const win = () => page.evaluate(() => {
    for (let i = 0; i < 400 && window.sleigh.state !== 'duel'; i++) {
      window.sleigh.duel!.flights[0].score = 90_000;
      window.sleigh.skip(0.5);
    }
  });
  await win();
  await expect(page.getByRole('dialog', { name: 'Zosia wins!' })).toContainText('Races won: Zosia 1, Ben 0. Two wins make a match.');
  await expect(page.getByRole('button', { name: 'Next race' })).toBeEnabled();
  await page.getByRole('button', { name: 'Next race' }).click();
  await win();
  await expect(page.getByRole('dialog', { name: 'Zosia wins the match!' })).toContainText('Races won: Zosia 2, Ben 0');
  await expect(page.locator('.podium')).toBeVisible();
  await expect(page.getByRole('button', { name: 'A new match' })).toBeEnabled();
  await page.getByRole('button', { name: 'A new match' }).click();
  await win();
  await expect(page.getByRole('dialog')).toContainText('Races won: Zosia 1, Ben 0.');
});

test('the title says where the journey goes on, and the first result has no letters from strangers', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', '{}'));
  await page.goto('/?test&quality=minimal');
  const lead = page.locator('.lead');
  await expect(lead).toContainText('Fly low, line up the ring');
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    window.sleigh.auto = true;
    while (flight.delivered < 4) window.sleigh.skip(0.1);
    flight.s = flight.finish - 5;
    window.sleigh.skip(10);
  });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Letters' })).toHaveCount(0);
  const ids = ['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear'];
  const come = async (nights: object, level = 'classic') => {
    await page.evaluate((saved) => localStorage.setItem('starlight-sleigh', JSON.stringify(saved)), { nights, settings: { level }, told: ['stars', 'journey', 'letters'] });
    await page.reload();
  };
  await come({ hollow: { rating: 1, score: 9 } });
  await expect(lead).toHaveText('The journey goes on in Whispering Pines.');
  await come(Object.fromEntries(ids.map((id) => [id, { rating: 2, score: 9, missing: id === 'city' ? 1 : 5 }])));
  await expect(lead).toHaveText('Lantern City. Only 1 more present for a star!');
  const full = (wishes: number[]) => Object.fromEntries(ids.map((id) => [id, { rating: 3, score: 9, wreaths: true, wishes: id === 'hollow' ? wishes : [0, 1, 2] }]));
  await come(full([0, 1]));
  await expect(lead).toHaveText('Snowy Hollow. Zosia (5): Fill all open cars of the express.');
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    const { flight } = window.sleigh;
    flight.s = flight.finish - 5;
    window.sleigh.skip(10);
  });
  // Somebody still waits here, so the way on is once more over this night.
  await expect(page.getByRole('button', { name: 'Fly again' })).toHaveClass(/main-button/);
  await come(full([0, 1]), 'daring');
  await expect(lead).toContainText('still has a crown for you.');
  await come(full([0, 1, 2]));
  await expect(lead).toContainText('Fly low, line up the ring');
});

test('two sleighs with one goal: both are needed, and three stars lead to a faster valley', async ({ page }) => {
  await page.addInitScript((saved) => localStorage.getItem('starlight-sleigh') ?? localStorage.setItem('starlight-sleigh', saved), SIDE_BY_SIDE);
  await page.goto('/?test&quality=minimal');
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('button', { name: /^Two sleighs, one goal/ }).click();
  const display = page.getByRole('region', { name: 'Side by side' });
  await expect(display.getByRole('img', { name: '0 of 3 stars' })).toBeVisible();
  // One is at the golden chimney, the other one not yet.
  await page.evaluate(() => {
    window.sleigh.auto = true;
    for (let i = 0; i < 4000 && !window.sleigh.duel!.middles.size; i++) window.sleigh.skip(1 / 60);
  });
  await expect(page.locator('.duel [data-slot="lead"]')).toHaveText(/is there. Now|Both of you!/);
  await race(page);
  const result = page.getByRole('dialog', { name: 'Every window is singing' });
  await expect(result).toContainText(/Valley 1, .*Together you delivered \d+ of \d+ presents.*The next valley is faster\./s);
  await expect(result.getByRole('button', { name: 'Next valley' })).toBeEnabled();
  await result.getByRole('button', { name: 'Next valley' }).click();
  expect(await page.evaluate(() => [window.sleigh.duel!.aim, window.sleigh.night.haste])).toEqual(['together', 1]);
  await race(page);
  await expect(page.getByRole('dialog')).toContainText('Your furthest: valley 2.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starlight-sleigh')!).valleys)).toBe(2);
  // A race after it is a race again.
  await page.getByRole('button', { name: 'Change the players' }).click();
  await page.getByRole('button', { name: /^Two sleighs side by side/ }).click();
  expect(await page.evaluate(() => [window.sleigh.duel!.aim, window.sleigh.night.haste])).toEqual(['against', 0]);
});
