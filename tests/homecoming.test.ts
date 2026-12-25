import { expect, it } from 'vitest';
import { starsOn } from '../src/game/calendar';
import { dailyFlight } from '../src/game/daily';
import { ENDLESS, NIGHTS } from '../src/game/nights';
import type { Result } from '../src/game/rating';
import { opponentsOf, opponentsOver, type Opponent } from '../src/game/rivals';
import { Trace } from '../src/game/trace';
import { courseOf, keep, type Landing } from '../src/homecoming';
import type { Progress } from '../src/progress';
import { load } from '../src/store';

const [first, second] = NIGHTS as [(typeof NIGHTS)[number], (typeof NIGHTS)[number]];
const TODAY = '2026-12-25';
const daily = dailyFlight(TODAY).night;
const start = (nights: Progress = {}) => ({ ...load({ getItem: () => null }), nights });
const flown = (score: number): Trace => new Trace([{ x: 0, y: 16, score: 0 }, { x: 0, y: 16, score }]);

/** Writes a flight down and tells what is new. */
const land = (saved: ReturnType<typeof start>, { rating = 1, score = 1000, allWreaths = false, ...more }: Partial<Landing & Pick<Result, 'rating' | 'score' | 'allWreaths'>> = {}) =>
  keep(saved, {
    night: first, day: TODAY, level: 'classic', flight: { s: 2000, phase: 'arrived' }, trace: flown(score), wishes: [], before: structuredClone(saved.nights), record: saved.distance,
    result: { rating, score, allWreaths, delivered: 5, targets: 10, share: 0.5 }, ...more,
  });

it('tells about everything that a first flight brings', () => {
  const saved = start();
  const { newBest, news } = land(saved, { rating: 3, allWreaths: true, wishes: [0, 1] });
  expect(newBest).toBe(false);
  expect(news).toEqual([`${second.name} is open now.`, 'New on your tree: Little house.', 'Every wreath of this night is yours!', expect.stringMatching(/^New in the workshop: /)]);
  expect(saved.nights.hollow).toEqual({ rating: 3, score: 1000, classic: 1000, wreaths: true, wishes: [0, 1] });
  // The same again is no news, a better score is.
  expect(land(saved, { rating: 3, allWreaths: true, wishes: [0] })).toMatchObject({ newBest: false, news: [] });
  expect(land(saved, { rating: 1, score: 1005 })).toMatchObject({ newBest: true, news: ['A new best score!'] });
});

it('tells whom a flight has beaten, who comes next and how little was missing', () => {
  const [pim, claus, wind] = opponentsOf('hollow').map(({ points }) => points) as [number, number, number];
  const number = (points: number) => points.toLocaleString('en-US');
  const saved = start({});
  expect(land(saved, { rating: 1, score: 9000 }).news.at(-1)).toBe(`Elf Pim flies beside you next time: ${number(pim)} points.`);
  expect(land(saved, { rating: 1, score: pim - 200 }).behind).toBe(`Elf Pim: ${number(pim)}. You were 200 behind.`);
  expect(land(saved, { rating: 1, score: pim }).behind).toBe(`${number(pim)} points: exactly as many as Elf Pim!`);
  expect(land(saved, { rating: 1, score: pim - 5000 })).toMatchObject({ news: [], behind: `Elf Pim: ${number(pim)}. You were 5,000 behind.` });
  expect(land(saved, { rating: 1, score: claus + 5 }).news).toEqual([`You have beaten Elf Pim and Mrs. Claus! The North Wind flies beside you next time: ${number(wind)} points.`]);
  // On a gentle flight and on the course for experts nobody of them is there.
  for (const level of ['gentle', 'daring'] as const) expect(land(start({ hollow: { rating: 1, score: 9 } }), { level, rating: 1, score: wind + 5 }).news.join(' ')).not.toMatch(/beaten|beside/);
  expect(land(saved, { rating: 1, score: wind + 5 }).news).toEqual(['You have beaten the North Wind! Nobody is better than you here.']);
  // The very first flight may beat somebody too, and that comes before smaller news.
  expect(land(start({}), { rating: 3, score: claus + 5 }).news[1]).toBe(`You have beaten Elf Pim and Mrs. Claus! The North Wind flies beside you next time: ${number(wind)} points.`);
  // Without a star there was no race.
  expect(land(start({}), { rating: 0, score: pim + 5 }).news.join(' ')).not.toMatch(/beaten/);
  // Santa's sure hand on a gentle flight beats nobody.
  const child = start({ hollow: { rating: 1, score: 9 } });
  land(child, { level: 'gentle', rating: 3, score: wind + 5 });
  expect(land(child, { rating: 3, score: pim + 5 }).news.at(-1)).toMatch(/^You have beaten Elf Pim! Mrs. Claus flies beside you next time/);
});

it('keeps daring and usual flights apart', () => {
  const saved = start({ hollow: { rating: 3, score: 5000 } });
  expect(land(saved, { level: 'daring', rating: 3, score: 3000 }).news).toEqual(['Crown 1 of 10! It adds a golden ring to your tree.']);
  expect(saved.nights.hollow).toMatchObject({ score: 5000, daring: 3000, crown: true });
  expect(Object.keys(saved.traces)).toEqual([courseOf(first, TODAY, 'daring')]);
  land(saved, { score: 4000 });
  expect(Trace.read(saved.traces.hollow)?.total).toBe(4000);
  land(saved, { score: 3500 });
  expect(Trace.read(saved.traces.hollow)?.total).toBe(4000);
});

it('counts days in a row, and only flights that reach the tree', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  saved.daily = { day: '2026-12-24', score: 9000, rating: 3, streak: 4 };
  saved.traces['2026-12-24'] = flown(9000).toString();
  expect(land(saved, { night: daily, flight: { s: 900, phase: 'lost' }, rating: 0 })).toMatchObject({ newBest: false, news: ['Only a flight that reaches the tree counts for the day.'] });
  expect(saved.daily.day).toBe('2026-12-24');
  expect(land(saved, { night: daily, rating: 2 })).toMatchObject({ newBest: false, news: ['5 days in a row!', expect.stringMatching(/^Tomorrow: [A-Z]/)] });
  expect(land(saved, { night: daily, score: 1200 })).toMatchObject({ newBest: true, news: ['Your best flight today!', expect.stringMatching(/^Tomorrow: /)] });
  expect(saved.daily).toEqual({ day: TODAY, score: 1200, rating: 2, streak: 5, longest: 5, classic: 1200, beaten: 0 });
  expect(saved.nights.daily).toBeUndefined();
  // The flight of yesterday is gone, the one of today stays.
  expect(Object.keys(saved.traces)).toEqual([TODAY]);
});

it('has the three opponents on the flight of today, but not on one of another day', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  const [pim, claus, wind] = opponentsOver(daily) as [Opponent, Opponent, Opponent];
  expect(land(saved, { night: daily, score: pim.points - 500 }).behind).toMatch(/^Elf Pim: .* You were 500 behind\.$/);
  // Santa throws on a gentle flight, so it says nothing about them.
  land(saved, { night: daily, level: 'gentle', score: wind.points + 5 });
  expect(saved.daily).toMatchObject({ score: wind.points + 5, classic: pim.points - 500, beaten: 0 });
  expect(land(saved, { night: daily, score: claus.points + 5 }).news.join(' ')).toContain('You have beaten Elf Pim and Mrs. Claus! The North Wind flies beside you next time');
  expect(saved.daily).toMatchObject({ classic: claus.points + 5, beaten: 2 });
  // Whoever does not reach the tree has beaten nobody.
  expect(land(saved, { night: daily, score: wind.points + 5, rating: 0, flight: { s: 900, phase: 'lost' } }).news.join(' ')).not.toContain('beaten');
  expect(land(saved, { night: daily, day: '2026-12-20', late: true, score: wind.points + 5 }).news.join(' ')).not.toContain('beaten');
});

it('measures Endless Night in metres', () => {
  const saved = start({ hollow: { rating: 3, score: 1 }, pines: { rating: 1, score: 1 } });
  expect(land(saved, { night: ENDLESS, rating: 0, flight: { s: 1500.7, phase: 'lost' } }).newBest).toBe(false);
  expect(saved.distance).toBe(1500);
  expect(land(saved, { night: ENDLESS, rating: 0, score: 9999, flight: { s: 1400, phase: 'lost' } }).newBest).toBe(false);
  expect(land(saved, { night: ENDLESS, rating: 0, flight: { s: 1600, phase: 'lost' } })).toMatchObject({ newBest: true, news: ['Your longest flight so far!'] });
  expect(saved.traces).toEqual({});
  expect(land(saved, { night: ENDLESS, rating: 0, flight: { s: 6100, phase: 'lost' } }).news).toEqual(['From now on you are a Star Wanderer!']);
  // A shorter one later brings no old name again.
  expect(land(saved, { night: ENDLESS, rating: 0, flight: { s: 3100, phase: 'lost' } }).news).toEqual([]);
});

it('keeps a race against the dawn apart', () => {
  const saved = start({ hollow: { rating: 3, score: 1 }, pines: { rating: 1, score: 1 } });
  expect(land(saved, { night: ENDLESS, rating: 0, flight: { s: 900, phase: 'lost' } }).news).toEqual(['On Daring, Endless Night is a race against the dawn.']);
  const race = { night: ENDLESS, level: 'daring', rating: 0, record: 0 } as const;
  expect(land(saved, { ...race, flight: { s: 2100, phase: 'lost' } }).news).toEqual(['From now on you are an Early Bird!']);
  expect(land(saved, { ...race, record: 2100, flight: { s: 2300, phase: 'lost' } })).toMatchObject({ newBest: true, news: ['Your longest flight so far!'] });
  expect(saved).toMatchObject({ distance: 900, dawn: 2300 });
});

it('opens Endless Night with the fourth star', () => {
  const saved = start({ hollow: { rating: 3, score: 1 } });
  expect(land(saved, { night: second, rating: 1 }).news).toContain('Endless Night is open now.');
  expect(land(saved, { night: second, rating: 2 }).news).not.toContain('Endless Night is open now.');
});

it('opens the window of a day that was missed, and leaves the row of days alone', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  saved.daily = { day: TODAY, score: 9000, rating: 3, streak: 4 };
  saved.traces[TODAY] = flown(9000).toString();
  const late = { night: daily, day: '2026-12-20', late: true };
  expect(land(saved, { ...late, flight: { s: 900, phase: 'lost' } }).news).toEqual(['Only a flight that reaches the tree opens its window.']);
  expect(saved.windows).toEqual({});
  expect(land(saved, late)).toMatchObject({ newBest: false, news: ['Another window of your calendar is open.'] });
  expect(land(saved, { ...late, rating: 3 }).news).toEqual([]);
  expect(land(saved, late).news).toEqual([]);
  expect(starsOn(saved.windows, '2026-12-20')).toBe(3);
  expect(saved.daily).toEqual({ day: TODAY, score: 9000, rating: 3, streak: 4 });
  expect(Object.keys(saved.traces)).toEqual([TODAY]);
});

it('tells when every window of a month is open', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  saved.windows = { '2026-12': `${'1'.repeat(24)}.${'1'.repeat(6)}` };
  expect(land(saved, { night: daily }).news).toContain('Every window of December is open!');
  expect(land(saved, { night: daily }).news).not.toContain('Every window of December is open!');
});

it('says when a row of days has ended, and remembers the longest one', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  saved.daily = { day: '2026-12-22', score: 9000, rating: 3, streak: 6 };
  expect(land(saved, { night: daily }).news).toContain('A new row of days begins. Your longest one: 6.');
  expect(land(saved, { night: daily }).news.join()).not.toContain('A new row');
  expect(saved.daily).toMatchObject({ streak: 1, longest: 6 });
});

it('brings sleighs for open windows', () => {
  const saved = start({ hollow: { rating: 1, score: 1 } });
  saved.windows = { '2026-12': '1'.repeat(6) };
  expect(land(saved, { night: daily, day: '2026-12-20', late: true }).news).toEqual(['Another window of your calendar is open.', 'New in the workshop: Candlelight.']);
  saved.windows = { '2026-12': '1'.repeat(23) };
  expect(land(saved, { night: daily }).news).toContain('New in the workshop: Advent.');
});
