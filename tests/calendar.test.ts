import { describe, expect, it } from 'vitest';
import { around, dayName, daysOf, isFull, monthName, opened, readWindows, startOf, starsOn } from '../src/game/calendar';
import { load, save } from '../src/store';

describe('the calendar', () => {
  it('keeps the most stars of every day', () => {
    let windows = opened({}, '2026-12-05', 1);
    windows = opened(windows, '2026-12-03', 0);
    windows = opened(windows, '2026-12-05', 3);
    windows = opened(windows, '2026-12-05', 2);
    expect(windows).toEqual({ '2026-12': '..0.3' });
    expect(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-31', '2027-01-05'].map((day) => starsOn(windows, day))).toEqual([0, null, 3, null, null]);
  });

  it('knows the months', () => {
    expect(daysOf('2026-12')).toHaveLength(31);
    expect(daysOf('2027-02').at(-1)).toBe('2027-02-28');
    expect(daysOf('2028-02').at(-1)).toBe('2028-02-29');
    // A Tuesday, a Friday and a Monday.
    expect(['2026-12', '2027-01', '2027-02'].map(startOf)).toEqual([1, 4, 0]);
    expect(around('2026-12', '2026-12-25')).toEqual({ before: null, after: null });
    expect(around('2026-12', '2027-01-01')).toEqual({ before: null, after: '2027-01' });
    expect(around('2027-01', '2027-02-01')).toEqual({ before: '2026-12', after: '2027-02' });
    expect(dayName('2026-12-05')).toBe('5 December');
    expect(monthName('2027-01')).toBe('January');
  });

  it('is full when every window is open', () => {
    expect(isFull({ '2027-02': '1'.repeat(28) }, '2027-02')).toBe(true);
    expect(isFull({ '2027-02': '1'.repeat(27) }, '2027-02')).toBe(false);
  });

  it('forgets what makes no sense', () => {
    expect(readWindows({ '2026-12': '1.2', '2026-12-1': '1', '2027-01': 'x', '2027-02': '3'.repeat(31), '2027-03': '3'.repeat(32) })).toEqual({ '2026-12': '1.2', '2027-02': '3'.repeat(28) });
    for (const data of [null, 7, 'x', [], ['1']]) expect(readWindows(data)).toEqual({});
  });

  it('opens the windows of the days in a row that were flown before there was a calendar', () => {
    const from = (data: object) => load({ getItem: () => JSON.stringify(data) });
    const daily = { day: '2027-01-02', score: 5, rating: 2, streak: 4 };
    expect(from({ daily }).windows).toEqual({ '2026-12': `${'.'.repeat(29)}00`, '2027-01': '02' });
    expect(from({ daily, windows: {} }).windows).toEqual({});
    let text = '';
    const saved = from({ daily });
    save(saved, { setItem: (_, value) => (text = value) });
    expect(load({ getItem: () => text }).windows).toEqual(saved.windows);
  });
});
