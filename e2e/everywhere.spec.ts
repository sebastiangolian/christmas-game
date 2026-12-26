import AxeBuilder from '@axe-core/playwright';
import { sealed } from '../src/game/challenge';
import { devices, expect, test, type Page } from '@playwright/test';

const SAVED = '{"nights":{"hollow":{"rating":3,"score":900},"pines":{"rating":3,"score":900}},"distance":1200}';

const open = async (page: Page, saved = ''): Promise<void> => {
  await page.addInitScript((value) => value && localStorage.setItem('starlight-sleigh', value), saved);
  await page.goto('/?test&quality=minimal');
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
};

const problems = async (page: Page) => {
  // The scene behind the text changes all the time, so contrast is checked by eye on screenshots.
  const { violations } = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`);
};

/** Flies the first night to its end. */
const finish = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.start('hollow');
    for (let i = 0; i < 200 && window.sleigh.state !== 'result'; i++) window.sleigh.skip(1);
  });
  await expect(page.getByRole('button', { name: 'Send to a friend' })).toBeVisible();
};

test('no accessibility problems on any panel', async ({ page }) => {
  await open(page, SAVED);
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Start flying' }).click();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Workshop' }).click();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Team' }).click();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Tree' }).click();
  expect(await problems(page)).toEqual([]);
  await page.evaluate(() => window.sleigh.start('hollow'));
  expect(await problems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Take a picture' }).click();
  expect(await problems(page)).toEqual([]);
  await finish(page);
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  await expect(page.getByRole('dialog', { name: 'Send to a friend' })).toBeVisible();
  expect(await problems(page)).toEqual([]);
});

test('a challenge has no accessibility problems and fits on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`/?test&quality=minimal#${sealed(`2.harbour.1.bears.AAAABBBB.${'W'.repeat(28)}`)}`);
  await expect(page.getByRole('button', { name: 'Take off' })).toBeFocused();
  expect(await problems(page)).toEqual([]);
  expect(await page.evaluate(() => [...document.querySelectorAll('.menus *')].filter((item) => item.getBoundingClientRect().right > window.innerWidth).length)).toBe(0);
});

test('playing together has no accessibility problems and fits on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const outside = () => page.evaluate(() => [...document.querySelectorAll('.menus *')].filter((item) => item.getBoundingClientRect().right > window.innerWidth).map((item) => item.outerHTML.slice(0, 80)));
  await page.getByRole('button', { name: 'Play together' }).click();
  for (let i = 3; i <= 6; i++) await page.getByRole('button', { name: 'Add a player' }).click();
  for (let i = 1; i <= 6; i++) await page.getByRole('textbox', { name: `Name of player ${i}` }).fill('W'.repeat(14));
  expect(await problems(page)).toEqual([]);
  expect(await outside()).toEqual([]);
  await page.getByRole('button', { name: /^One after another/ }).click();
  expect(await problems(page)).toEqual([]);
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'is ready' }).click();
    await page.evaluate((auto) => {
      window.sleigh.auto = auto;
      for (let n = 0; n < 200 && window.sleigh.state !== 'turn'; n++) window.sleigh.skip(1);
    }, i % 2 > 0);
    expect(await outside()).toEqual([]);
  }
  await expect(page.getByRole('button', { name: 'Once more' })).toBeVisible();
  expect(await problems(page)).toEqual([]);
});

test('every panel fits on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, SAVED);
  const outside = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.menus *')]
        .filter((item) => {
          const box = item.getBoundingClientRect();
          return box.width > 1 && (box.left < 0 || box.right > window.innerWidth);
        })
        .map((item) => `${item.tagName} ${item.textContent?.trim().slice(0, 30)}`),
    );
  await page.getByRole('button', { name: 'Start flying' }).click();
  expect(await outside()).toEqual([]);
  await page.getByRole('button', { name: 'Workshop' }).click();
  expect(await outside()).toEqual([]);
  await page.getByRole('button', { name: 'Team' }).click();
  expect(await outside()).toEqual([]);
  await finish(page);
  expect(await outside()).toEqual([]);
  // The numbers of a very good flight do not run into each other.
  const spare = await page.evaluate(() => {
    document.querySelector('.numbers dd')!.textContent = '1,234,567';
    return [...document.querySelectorAll('.numbers dd')].map((item) => {
      const text = document.createRange();
      text.selectNodeContents(item);
      return item.parentElement!.getBoundingClientRect().width - text.getBoundingClientRect().width;
    });
  });
  expect(Math.min(...spare)).toBeGreaterThanOrEqual(0);
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  expect(await outside()).toEqual([]);
});

test('the display of a gentle flight fits on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, '{"settings":{"gentle":true},"nights":{"hollow":{"rating":3,"score":900}}}');
  // The metres of Endless Night belong to Endless Night.
  await page.evaluate(() => {
    window.sleigh.start('endless');
    window.sleigh.skip(1);
  });
  await expect(page.locator('.distance')).toHaveText(/\d+ m/);
  await page.evaluate(() => {
    window.sleigh.start('pole');
    window.sleigh.flight.stars = 374;
    window.sleigh.flight.delivered = 44;
  });
  await expect(page.locator('.distance')).toBeEmpty();
  await expect(page.getByText('374')).toBeVisible();
  const [hearts, tally, pause] = await page.evaluate(() => ['.hearts span:last-child', '.tally', '[data-pause]'].map((name) => document.querySelector(name)!.getBoundingClientRect()));
  expect(hearts!.right).toBeLessThanOrEqual(tally!.left);
  expect(pause!.right).toBeLessThanOrEqual(320);
});

test('after a lost flight the same night is offered first', async ({ page }) => {
  await open(page, SAVED);
  await page.evaluate(() => {
    window.sleigh.start('hollow');
    const { flight } = window.sleigh;
    flight.hearts = 1;
    // Straight into whatever comes, until nothing is left.
    for (let i = 0; i < 4000 && window.sleigh.state === 'flying'; i++) {
      const hazard = flight.course.chunk(Math.floor((flight.s + 20) / 80)).hazards.find(({ s }) => s > flight.s);
      if (hazard) Object.assign(flight, { x: hazard.x, y: hazard.y });
      window.sleigh.skip(1 / 60);
    }
    window.sleigh.skip(3);
  });
  await expect(page.getByRole('dialog', { name: 'The sleigh needs a rest' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fly again' })).toBeFocused();
});

for (const [name, viewport, insets] of [
  ['upright', { width: 390, height: 844 }, { top: 59, bottom: 34, left: 0, right: 0 }],
  ['on its side', { width: 844, height: 390 }, { top: 0, bottom: 21, left: 59, right: 59 }],
] as const) {
  test(`panels stay clear of the notch of a phone ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await open(page, SAVED);
    const hidden = () =>
      page.evaluate(({ top, bottom, left, right }) => {
        const menus = document.querySelector('.menus')!;
        // A scrolled list may stop in the middle of a pixel.
        const near = 0.5;
        // The list of sleighs scrolls by itself: its frame counts, not what is inside.
        const items = [...menus.querySelectorAll('button:not([hidden]), .sleighs')].filter((item) => !item.parentElement!.closest('.sleighs')).map((item) => ({ item, box: () => item.getBoundingClientRect() }));
        const names = (found: typeof items) => found.map(({ item, box }) => `${item.textContent?.trim()} ${JSON.stringify(box())}`);
        menus.scrollTop = 0;
        const first = names(items.filter(({ box }) => box().left < left - near || box().right > window.innerWidth - right + near || box().top < top - near));
        menus.scrollTop = 1e4;
        return [...first, ...names(items.filter(({ box }) => box().bottom > window.innerHeight - bottom + near))];
      }, insets);
    await page.getByRole('button', { name: 'Start flying' }).click();
    expect(await hidden()).toEqual([]);
    await page.getByRole('button', { name: 'Workshop' }).click();
    expect(await hidden()).toEqual([]);
    await finish(page);
    expect(await hidden()).toEqual([]);
    await page.getByRole('button', { name: 'Send to a friend' }).click();
    expect(await hidden()).toEqual([]);
  });
}


for (const width of [650, 820, 1024]) {
  test(`the way of the sleigh never covers the hearts at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1180 });
    await open(page, '{"settings":{"level":"gentle"}}');
    await page.evaluate(() => window.sleigh.start('hollow'));
    const route = await page.locator('.route').boundingBox();
    const last = await page.locator('.hearts > span').last().boundingBox();
    expect(route!.x).toBeGreaterThan(last!.x + last!.width);
  });
}

test('no card on the map cuts its own words', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page, SAVED);
  await page.getByRole('button', { name: 'Start flying' }).click();
  // A wider font than the one of this computer needs more lines.
  await page.addStyleTag({ content: '.card-text { letter-spacing: 0.06em; }' });
  const cut = await page.locator('.card').evaluateAll((cards) =>
    cards.filter((card) => card.querySelector('.card-name')!.getBoundingClientRect().top < card.getBoundingClientRect().top).map((card) => card.textContent),
  );
  expect(cut).toEqual([]);
  // The picture fills the card, and so does the shade below the words.
  const widths = await page.locator('.card').first().evaluate((card) => ['img', '.card-text'].map((part) => card.clientWidth - card.querySelector(part)!.clientWidth));
  expect(widths).toEqual([0, 0]);
});

test('the buttons of a result with a gentle offer stay inside a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await open(page, SAVED);
  await page.evaluate(() => {
    window.sleigh.start('harbour');
    window.sleigh.flight.hearts = 99;
    window.sleigh.skip(150);
  });
  await expect(page.getByRole('button', { name: 'Gentle flight' })).toBeVisible();
  const outside = await page.locator('.buttons button').evaluateAll((buttons) => {
    const panel = document.querySelector('.panel')!.getBoundingClientRect();
    return buttons.map((button) => button.getBoundingClientRect()).filter(({ left, right }) => left < panel.left || right > panel.right).length;
  });
  expect(outside).toBe(0);
});

test('up on the scrolled map goes to the card above, not to the head that stays in view', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await open(page, JSON.stringify({ nights: Object.fromEntries(['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard'].map((id) => [id, { rating: 3, score: 9 }])) }));
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /The Great Blizzard/ }).focus();
  for (const name of [/Crystal Peaks/, /Whispering Pines/]) {
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('button', { name })).toBeFocused();
  }
  // Nothing with the focus lies under the head.
  await page.keyboard.press('ArrowUp');
  const [head, focused] = await page.evaluate(() => [document.querySelector('.map header')!.getBoundingClientRect().bottom, document.activeElement!.getBoundingClientRect().top]);
  expect(focused).toBeGreaterThanOrEqual(head! - 8);
});

test('arrow keys move through the map', async ({ page }) => {
  await open(page, SAVED);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Frozen Harbour/ })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button', { name: /Whispering Pines/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: /Today/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeFocused();
});

test('a gamepad starts, steers, throws and pauses, with sound', async ({ page }) => {
  await page.addInitScript(() => {
    const { AudioContext } = window;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        document.documentElement.dataset.sound = 'on';
      }
    };
  });
  await open(page);
  await page.evaluate(() => {
    const felt: number[] = [];
    const pad = { vibrationActuator: { playEffect: (_: string, { strongMagnitude }: { strongMagnitude: number }) => (felt.push(strongMagnitude), Promise.resolve('complete')) }, felt, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const hold = (button: number, on: boolean) =>
    page.evaluate(([index, pressed]) => {
      (window as unknown as { pad: { buttons: { pressed: boolean }[] } }).pad.buttons[index as number]!.pressed = pressed as boolean;
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, [button, on] as const);
  const press = async (button: number) => {
    await hold(button, true);
    await hold(button, false);
  };
  await press(0);
  await expect.poll(() => page.evaluate(() => window.sleigh.state)).toBe('flying');
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'on');
  await hold(14, true);
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.x)).toBeLessThan(-3);
  await hold(14, false);
  await press(0);
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.presents.length)).toBe(1);
  // A hit is felt in the hands.
  await page.evaluate(() => {
    const { flight } = window.sleigh;
    const hazard = Array.from({ length: 12 }, (_, i) => flight.course.chunk(i + 1).hazards).flat().find(({ kind }) => kind === 'pine')!;
    Object.assign(flight, { x: hazard.x, y: 4, s: hazard.s - 3, safe: 0 });
    for (let i = 0; i < 60 && flight.hearts === 3; i++) window.sleigh.skip(1 / 60);
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { pad: { felt: number[] } }).pad.felt.some((strong) => strong > 0.5))).toBe(true);
  await press(9);
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await press(9);
  await expect.poll(() => page.evaluate(() => window.sleigh.state)).toBe('flying');
  // Its battery is empty: nobody steers any more.
  await page.evaluate(() => window.dispatchEvent(new Event('gamepaddisconnected')));
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  // Taking a picture: the sticks move the camera and leave the chosen button alone.
  await page.getByRole('button', { name: 'Take a picture' }).focus();
  await press(0);
  await expect(page.getByText('The sticks look around')).toBeVisible();
  const before = await page.evaluate(() => window.sleigh.camera.x);
  await page.evaluate(() => ((window as unknown as { pad: { axes: number[] } }).pad.axes = [-1, 0]));
  await expect.poll(() => page.evaluate(() => window.sleigh.camera.x)).toBeLessThan(before - 3);
  await expect(page.getByRole('button', { name: 'Save' })).toBeFocused();
});

test('plays without a network after the first visit', async ({ page, context }) => {
  await open(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The worker takes over open pages when it is ready.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  await expect.poll(() => page.evaluate(() => window.sleigh.flight.s)).toBeGreaterThan(1);
});

for (const [name, viewport] of [
  ['upright', { width: 360, height: 640 }],
  ['on its side', { width: 740, height: 360 }],
] as const) {
  test.describe(`a phone ${name}`, () => {
    const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
    test.use({ ...phone, viewport });

    test('steers with a drag and throws with a tap', async ({ page }) => {
      await open(page);
      await page.getByRole('button', { name: 'Start flying' }).tap();
      const touch = await page.context().newCDPSession(page);
      const at = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await at('touchStart', 150, 250);
      for (let x = 150; x <= 250; x += 10) await at('touchMove', x, 250);
      await expect.poll(() => page.evaluate(() => window.sleigh.flight.x)).toBeGreaterThan(6);
      await at('touchEnd', 250, 250);
      expect(await page.evaluate(() => window.sleigh.flight.presents.length)).toBe(0);
      await page.getByRole('button', { name: 'Throw a present' }).tap();
      await expect.poll(() => page.evaluate(() => window.sleigh.flight.presents.length)).toBe(1);
    });

    test('shows every panel without cutting anything off', async ({ page }) => {
      await open(page, SAVED);
      const cut = () =>
        page.evaluate(() => {
          const menus = document.querySelector('.menus')!;
          return {
            wide: menus.scrollWidth - menus.clientWidth,
            // Content above the start of a scroll area can never be reached.
            above: Math.min(0, ...[...menus.children].map((child) => child.getBoundingClientRect().top + menus.scrollTop)),
          };
        });
      await page.getByRole('button', { name: 'Start flying' }).tap();
      expect(await cut()).toEqual({ wide: 0, above: 0 });
      await page.getByRole('button', { name: 'Workshop' }).tap();
      expect(await cut()).toEqual({ wide: 0, above: 0 });
      await page.evaluate(() => {
        window.sleigh.auto = true;
        window.sleigh.start('harbour');
        window.sleigh.pause();
      });
      expect(await cut()).toEqual({ wide: 0, above: 0 });
      await page.evaluate(() => {
        window.sleigh.resume();
        window.sleigh.skip(120);
      });
      await expect(page.getByRole('button', { name: 'Next night' })).toBeInViewport();
      expect(await cut()).toEqual({ wide: 0, above: 0 });
    });
  });
}

test('a long name beside the score never moves the button for a pause', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`/?test&quality=minimal#${sealed(`2.hollow.1.bears.AAAABBBB.${'W'.repeat(28)}`)}`);
  await page.getByRole('button', { name: 'Take off' }).click();
  await page.evaluate(() => {
    window.sleigh.auto = true;
    window.sleigh.skip(12);
  });
  await expect(page.locator('.lead-by')).toContainText('WWW');
  const box = (await page.getByRole('button', { name: 'Pause' }).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect((await page.locator('.lead-by').boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height - 2);
});

test('a list that goes on below its edge says so', async ({ page }) => {
  // Also a large window at a zoom of 200%.
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page, SAVED);
  await page.getByRole('button', { name: 'Start flying' }).click();
  await page.getByRole('button', { name: /workshop/i }).click();
  const list = page.locator('.sleighs');
  await expect(list).toHaveClass(/has-more/);
  // Three rows at least, and the next one half hidden.
  expect(await list.evaluate((element) => element.clientHeight)).toBeGreaterThan(150);
  await page.getByRole('button', { name: /Heart of the Forest/ }).scrollIntoViewIfNeeded();
  await list.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(list).not.toHaveClass(/has-more/);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(list).not.toHaveClass(/has-more/);
});

test('fills the whole screen, and leaving it stops the flight', async ({ page }) => {
  await open(page);
  const button = page.getByRole('button', { name: 'Full screen' });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Start flying' }).click();
  expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
  // What the browser does on its own with a long press of Escape.
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('f');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
});

test('an F in a name is only a letter', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Play together' }).click();
  await page.getByRole('textbox', { name: 'Name of player 1' }).pressSequentially('Filip f');
  await expect(page.getByRole('textbox', { name: 'Name of player 1' })).toHaveValue('Filip f');
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
});

test('says its name while a slow connection brings the game', async ({ page }) => {
  let arrive = () => {};
  const waiting = new Promise<void>((done) => (arrive = done));
  await page.route(/assets\/.*\.js/, async (route) => {
    await waiting;
    await route.continue();
  });
  await page.goto('/?test&quality=minimal', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Starlight Sleigh' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Santa is packing the sleigh...');
  arrive();
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
  await expect(page.getByText('Santa is packing')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Starlight Sleigh' })).toHaveCount(1);
});

test('says so when the game does not arrive, and tries again', async ({ page }) => {
  await page.route(/assets\/.*\.js/, (route) => route.abort());
  await page.goto('/?test&quality=minimal');
  await expect(page.getByRole('status')).toHaveText('The game did not arrive. Is there a connection to the internet?');
  await page.unroute(/assets\/.*\.js/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Start flying' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('tells an old browser that it is too old', async ({ page }) => {
  // To an old browser the words of today make no sense.
  await page.route(/assets\/.*\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'const game = one ??? two;' }));
  await page.goto('/?test&quality=minimal');
  await expect(page.getByRole('status')).toHaveText(/^This browser is too old for the game/);
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

for (const [width, height] of [[1280, 720], [390, 844], [844, 390]] as const) {
  test(`a wish that comes true covers nothing at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, SAVED);
    const boxes = await page.evaluate(() => {
      // The parts of the game that no player can reach from outside.
      const game = window.sleigh as unknown as { start(id: string): void; skip(s: number): void; pause(): void; flight: { magnet: number; comet: number }; hud: { wish(wish: { from: string }, team: string): void; react(event: object, project: () => null): void } };
      game.start('pines');
      game.skip(3);
      Object.assign(game.flight, { magnet: 6, comet: 4 });
      game.hud.wish({ from: 'Zosia, 5' }, 'Polar bears');
      game.hud.react({ type: 'wreath', streak: 3, points: 150 }, () => null);
      return new Promise<{ top: number; bottom: number; left: number; right: number }[]>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => {
          for (const item of document.querySelectorAll('.float')) for (const animation of item.getAnimations()) animation.currentTime = 700;
          done([...document.querySelectorAll('.powers span, .float')].map((item) => item.getBoundingClientRect().toJSON()));
        })),
      );
    });
    expect(boxes.length).toBeGreaterThanOrEqual(5);
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      const apart = a.bottom <= b.top + 2 || b.bottom <= a.top + 2 || a.right <= b.left || b.right <= a.left;
      expect(apart, JSON.stringify([a, b])).toBe(true);
    }
  });
}

test('a larger text chosen in the browser makes the words larger, and they still fit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '{"nights":{"hollow":{"rating":2,"score":900}}}');
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const usual = await size();
  await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 24 } });
  await page.reload();
  await page.getByRole('button', { name: 'Start flying' }).click();
  expect(await size()).toBeGreaterThan(usual * 1.2);
  await page.getByRole('button', { name: 'Workshop' }).click();
  // Whole names, not cut at the edge.
  expect(await page.evaluate(() => [...document.querySelectorAll('.sleigh, .panel')].filter((item) => item.scrollWidth > item.clientWidth + 1).length)).toBe(0);

  // Two columns and the row of numbers fit beside each other, up to the largest text.
  await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  for (const [width, height] of [[390, 844], [650, 900], [820, 1180], [960, 700]] as const) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await page.getByRole('button', { name: 'Start flying' }).click();
    expect(await page.evaluate(() => [...document.querySelectorAll('.card')].filter((card) => card.getBoundingClientRect().right > innerWidth).length), `${width}`).toBe(0);
    await page.evaluate(() => {
      window.sleigh.start('hollow');
      window.sleigh.auto = true;
      window.sleigh.skip(30);
      window.sleigh.flight.score = 48_250;
    });
    await expect(page.locator('.score b')).toHaveText(/^\d\d,\d{3}$/);
    const edge = (await page.getByRole('button', { name: 'Pause' }).boundingBox())!;
    expect(edge.x + edge.width, `${width}`).toBeLessThanOrEqual(width);
  }
});
