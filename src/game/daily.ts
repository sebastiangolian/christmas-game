import { Random } from '../core/random';
import { NIGHTS, rhythmFor, type Night } from './nights';

/** A calendar day where the player lives, such as `2026-12-24`. */
export const dayOf = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');

export const dayAfter = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return dayOf(new Date(year, month - 1, date + 1));
};

export const dayBefore = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return dayOf(new Date(year, month - 1, date - 1));
};

/** What is different on a day. */
export interface Twist {
  name: string;
  text: string;
  change: (night: Night) => Partial<Night>;
}

const scale = ([start, end]: Night['gap'], by: number): Night['gap'] => [start * by, end * by];

export const TWISTS: readonly Twist[] = [
  { name: 'Golden night', text: 'Every chimney is a golden one.', change: () => ({ golds: 1 }) },
  { name: 'Comet rain', text: 'Comets are falling all over the valley.', change: () => ({ pickupChance: 0.85, pickups: { comet: 1 } }) },
  { name: 'Snowball fight', text: 'Every snowman is up and has good aim.',
    // In a quick volley the sleigh flies straight on, and no snowball would miss it.
    change: ({ hazardGap }) => ({ rhythm: undefined, hazards: { snowman: 3, cloud: 1 }, hazardGap: scale(hazardGap, 1.6) }) },
  { name: 'Flying start', text: 'Somebody has given the team too much sugar.', change: ({ speed, gap, hazardGap }) => ({ speed: scale(speed, 1.18), gap: scale(gap, 1.12), hazardGap: scale(hazardGap, 1.25) }) },
  { name: 'Strong wind', text: 'Hold on to your hat and steer against it.', change: () => ({ wind: 6 }) },
  { name: 'Busy night', text: 'Everybody has written a letter: more chimneys, close together.', change: ({ gap, hazardGap }) => ({ gap: scale(gap, 0.8), hazardGap: scale(hazardGap, 1.5) }) },
  { name: 'Hot cocoa for all', text: 'Cocoa everywhere, and you will need it.', change: ({ hazardGap }) => ({ pickupChance: 0.8, pickups: { cocoa: 1 }, hazardGap: scale(hazardGap, 0.85) }) },
];

const number = (day: string): number => Math.round(Date.UTC(...(day.split('-').map((part, i) => Number(part) - (i === 1 ? 1 : 0)) as [number, number, number])) / 86_400_000);

/** Flights of the days before keep their courses: their windows are open, and links lead there. */
const RHYTHM_FROM = '2026-12-27';

/** Everybody gets the same flight on the same day, and another one on the next. */
export const dailyFlight = (day: string): { night: Night; twist: Twist } => {
  const n = number(day);
  const random = Random.for(n, 24);
  // Neighbouring days never share the land or the twist.
  const lands = NIGHTS.filter(({ giantAt, land }) => giantAt === undefined && land !== 'newyear');
  // Fireworks belong to the last day of the year.
  const base = day.endsWith('-12-31') ? NIGHTS.find(({ land }) => land === 'newyear')! : lands[(n * 3) % lands.length]!;
  const twist = TWISTS[n % TWISTS.length]!;
  const { ending: _, edition: __, ...calm } = base;
  const isNew = day >= RHYTHM_FROM;
  const night = { ...calm, rhythm: isNew ? rhythmFor(n, base.land) : undefined, curtains: isNew ? base.curtains : undefined, blockers: isNew ? base.blockers : undefined, drifting: isNew ? base.drifting : undefined, feasts: isNew ? base.feasts : undefined, jellies: isNew ? base.jellies : undefined, buoys: isNew ? base.buoys : undefined, id: 'daily', name: "Today's flight", hint: twist.text, seed: random.int(1, 1e6), length: 1800 };
  return { night: { ...night, ...twist.change(night) }, twist };
};

export interface DailyRecord {
  /** The last day with a flight that reached the tree. */
  day: string;
  score: number;
  rating: 0 | 1 | 2 | 3;
  /** Days in a row. */
  streak: number;
  /** The most days in a row that there have ever been. */
  longest?: number;
  /** The best score of a classic flight, and how many of the three opponents it has beaten. */
  classic?: number;
  beaten?: number;
}

/** Flown on the other side of the date line, before a journey to the west. Further ahead only a wrong clock can be. */
const isTomorrow = ({ day }: DailyRecord, today: string): boolean => dayBefore(day) === today;

/** Days in a row up to today, or up to yesterday while today is still open. */
export const streakOn = (record: DailyRecord | null, today: string): number =>
  record && (record.day === today || record.day === dayBefore(today) || isTomorrow(record, today)) ? record.streak : 0;

export const recordDaily = (before: DailyRecord | null, today: string, { score, rating, classic = 0, beaten = 0 }: Pick<DailyRecord, 'score' | 'rating' | 'classic' | 'beaten'>): DailyRecord => {
  const races = (earlier: DailyRecord | null): Partial<DailyRecord> => {
    const most = Math.max(classic, earlier?.classic ?? 0);
    return most ? { classic: most, beaten: Math.max(beaten, earlier?.beaten ?? 0) } : {};
  };
  if (before && isTomorrow(before, today)) return before;
  if (before?.day === today) return { ...before, score: Math.max(before.score, score), rating: Math.max(before.rating, rating) as DailyRecord['rating'], ...races(before) };
  const streak = streakOn(before, today) + 1;
  return { day: today, score, rating, streak, longest: Math.max(longestOf(before), streak), ...races(null) };
};

export const longestOf = (record: DailyRecord | null): number => Math.max(record?.longest ?? 0, record?.streak ?? 0);

/** When it is for the player: the first words on the title. */
export const seasonOf = (day: string): string => {
  const [month, date] = day.split('-').slice(1).map(Number) as [number, number];
  if (month === 12 && date < 24) return `${24 - date} ${date === 23 ? 'night' : 'nights'} until Christmas Eve`;
  if (month === 12 && date === 31) return "New Year's Eve, one hour before midnight";
  if (month === 12 && date > 26) return 'The quiet nights before New Year';
  if (month === 1 && date < 7) return 'The first nights of a new year';
  return month === 12 ? 'Christmas Eve, one hour before dawn' : 'Somewhere it is always Christmas Eve';
};

/** From the last days of December people wish each other something else. */
export const isNewYear = (day: string): boolean => day.slice(5) > '12-28' || day.slice(5) < '01-15';
