import { FIRST_DAY, isDay } from './challenge';
import { dayOf, type DailyRecord } from './daily';

type Stars = DailyRecord['rating'];

/**
 * The windows that are open: a sign for every day of a month, such as `2026-12: '3.10'`.
 * The digit is the most stars of a flight that reached the tree, a dot is a window still closed.
 */
export type Windows = Readonly<Record<string, string>>;

const CLOSED = '.';

const split = (day: string): [string, number] => [day.slice(0, 7), Number(day.slice(8)) - 1];

/** The stars of a day, or nothing while its window is closed. */
export const starsOn = (windows: Windows, day: string): Stars | null => {
  const [month, i] = split(day);
  const sign = windows[month]?.[i] ?? CLOSED;
  return sign === CLOSED ? null : (Number(sign) as Stars);
};

/** Opens the window of a day, or puts more stars into it. */
export const opened = (windows: Windows, day: string, stars: Stars): Windows => {
  const [month, i] = split(day);
  const signs = [...(windows[month] ?? '').padEnd(i + 1, CLOSED)];
  signs[i] = String(Math.max(stars, starsOn(windows, day) ?? 0));
  return { ...windows, [month]: signs.join('') };
};

/** Every day of a month such as `2026-12`. */
export const daysOf = (month: string): string[] => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  return Array.from({ length: new Date(year, number, 0).getDate() }, (_, i) => dayOf(new Date(year, number - 1, i + 1)));
};

/** How many empty places there are before the first day. Weeks begin on Monday. */
export const startOf = (month: string): number => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  return (new Date(year, number - 1, 1).getDay() + 6) % 7;
};

export const monthOf = (day: string): string => day.slice(0, 7);

const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`);

/** Such as `20 December`. */
export const dayName = (day: string): string => dateOf(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Such as `December`. */
export const monthName = (month: string): string => dateOf(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });

/** The month before and the one after, as far as there are flights. */
export const around = (month: string, today: string): { before: string | null; after: string | null } => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  const [before, after] = [number - 2, number].map((other) => monthOf(dayOf(new Date(year, other, 1)))) as [string, string];
  return { before: before >= monthOf(FIRST_DAY) ? before : null, after: after <= monthOf(today) ? after : null };
};

export const isFull = (windows: Windows, month: string): boolean => daysOf(month).every((day) => starsOn(windows, day) !== null);

const entries = (windows: Windows): [string, Stars][] =>
  Object.keys(windows).flatMap((month) => daysOf(month).flatMap((day): [string, Stars][] => {
    const stars = starsOn(windows, day);
    return stars === null ? [] : [[day, stars]];
  }));

/** Windows that are open, of all months. */
export const openCount = (windows: Windows): number => Object.values(windows).reduce((sum, signs) => sum + signs.replaceAll(CLOSED, '').length, 0);

/** Only what makes sense: signs of months that exist, and no day before the first flight or after `last`. */
export const readWindows = (data: unknown, last = '9999-12-31'): Windows => {
  if (typeof data !== 'object' || !data || Array.isArray(data)) return {};
  const months = Object.entries(data as Record<string, unknown>).filter(([month, signs]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && typeof signs === 'string' && /^[.0-3]{1,31}$/.test(signs));
  return joinedWindows({}, Object.fromEntries(months) as Windows, last);
};

/** Every window that is open in one of the calendars, with the most stars. */
export const joinedWindows = (a: Windows, b: Windows, last = '9999-12-31'): Windows =>
  entries(b).filter(([day]) => isDay(day) && day <= last).reduce((all, [day, stars]) => opened(all, day, stars), a);
