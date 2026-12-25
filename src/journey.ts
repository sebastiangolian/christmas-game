import { joinedWindows, readWindows } from './game/calendar';
import { longestOf, type DailyRecord } from './game/daily';
import { FIRST_DAY, isDay } from './game/challenge';
import { readLogbook, type Logbook } from './game/logbook';
import { ENDLESS, NIGHTS } from './game/nights';
import { seal, unseal } from './game/seal';
import { sleighById } from './game/sleighs';
import { teamById } from './game/teams';
import { bestOf, type Progress } from './progress';
import { firstWindows, readDaily, readAmount, readNights, type Saved } from './store';

/** Everything that a player has reached. Settings, names and flights to fly against stay where they are. */
export type Luggage = Pick<Saved, 'nights' | 'sleigh' | 'team' | 'distance' | 'dawn' | 'daily' | 'windows' | 'logbook'>;

const KEY = 'journey=';
const VERSION = 1;

/** A link comes from anywhere. No real journey is longer or has larger numbers, not after years of flying. */
const LONGEST = 12_000;
const MOST = { score: 1_000_000, distance: 1_000_000, flights: 100_000, presents: 10_000_000, metres: 1_000_000_000 };

const COURSES: readonly string[] = [...NIGHTS, ENDLESS].map(({ id }) => id);

/** A number that no flight can reach is no number. */
const real = (value: number, most: number): number => (value <= most ? value : 0);

/** Only what the game knows, with numbers that can be true. */
const honest = ({ nights, sleigh, team, distance, dawn, daily, windows, logbook }: Luggage, today: string): Luggage => ({
  nights: Object.fromEntries(
    COURSES.filter((id) => Object.hasOwn(nights, id)).map((id) => {
      const { score, classic, daring, ...night } = nights[id]!;
      const [usual, brave] = [classic, daring].map((best = 0) => real(best, MOST.score));
      return [id, { ...night, score: real(score, MOST.score), ...(usual ? { classic: usual } : {}), ...(brave ? { daring: brave } : {}) }];
    }),
  ),
  sleigh: sleighById(sleigh).id,
  team: teamById(team).id,
  distance: real(distance, MOST.distance),
  dawn: real(dawn, MOST.distance),
  daily: daily && isPossible(daily, today) ? daily : null,
  windows: readWindows(windows, dayAfter(today)),
  logbook: { flights: real(logbook.flights, MOST.flights), presents: real(logbook.presents, MOST.presents), metres: real(logbook.metres, MOST.metres), told: real(logbook.told, MOST.presents), friends: real(logbook.friends, MOST.presents) },
});

const DAY = 86_400_000;
const dayAfter = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) + DAY).toISOString().slice(0, 10);
const numberOf = (day: string): number => Date.parse(`${day}T00:00:00Z`) / DAY;

/** Another device may be a day ahead in another part of the world, but no more, and no row is older than the game. */
const isPossible = ({ day, score, streak, longest = streak }: DailyRecord, today: string): boolean =>
  isDay(day) && numberOf(day) <= numberOf(today) + 1 && score <= MOST.score && Number.isInteger(streak) && streak >= 1 && Number.isInteger(longest) && Math.max(streak, longest) <= numberOf(day) - numberOf(FIRST_DAY) + 1;

/** The journey for another device, as the part of the address behind the `#`. No server has to keep it. */
export const writeJourney = (journey: Luggage, today: string): string => {
  const { nights, sleigh, team, distance, dawn, daily, windows, logbook } = honest(journey, today);
  // Only letters, digits and signs that no messenger takes for the end of a link.
  const text = btoa(JSON.stringify([VERSION, nights, sleigh, team, distance, daily, logbook, windows, dawn]));
  return seal(KEY, text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
};

export const readJourney = (hash: string, today: string): Luggage | null => {
  const link = hash.length > LONGEST ? null : unseal(KEY, hash);
  if (!link?.whole) return null;
  try {
    const [version, nights, sleigh, team, distance, daily, logbook, windows, dawn] = JSON.parse(atob(link.text.replace(/-/g, '+').replace(/_/g, '/'))) as unknown[];
    if (version !== VERSION || typeof sleigh !== 'string' || typeof team !== 'string') return null;
    const journey = honest({ nights: readNights(nights), sleigh, team, distance: readAmount(distance), dawn: readAmount(dawn), daily: readDaily(daily), windows: readWindows(windows), logbook: readLogbook(logbook) }, today);
    // The first links knew no calendar, only the days in a row.
    return windows === undefined ? { ...journey, windows: firstWindows(journey.daily) } : journey;
  } catch {
    return null;
  }
};

/** The address was meant to be a journey, but nobody can read it. */
export const isDamagedJourney = (hash: string, today: string): boolean => unseal(KEY, hash) !== null && !readJourney(hash, today);

/** Every day counts, wherever it was flown: two rows that touch or overlap are one. Otherwise the later one goes on. */
const joinedDays = (a: DailyRecord | null, b: DailyRecord | null): DailyRecord | null => {
  if (!a || !b) return a ?? b;
  const [early, late] = a.day < b.day ? [a, b] : [b, a];
  const first = ({ day, streak }: DailyRecord): number => numberOf(day) - streak + 1;
  const touch = first(late) <= numberOf(early.day) + 1;
  const best = early.day === late.day ? { score: Math.max(a.score, b.score), rating: Math.max(a.rating, b.rating) as DailyRecord['rating'], ...(a.classic || b.classic ? { classic: Math.max(a.classic ?? 0, b.classic ?? 0), beaten: Math.max(a.beaten ?? 0, b.beaten ?? 0) } : {}) } : {};
  const streak = touch ? numberOf(late.day) - Math.min(first(early), first(late)) + 1 : late.streak;
  return { ...late, ...best, streak, longest: Math.max(longestOf(a), longestOf(b), streak) };
};

/** The larger numbers, not the sum: the same link may be opened twice, and a journey may come back home. */
const fuller = (a: Logbook, b: Logbook): Logbook => ({
  flights: Math.max(a.flights, b.flights), presents: Math.max(a.presents, b.presents), metres: Math.max(a.metres, b.metres), told: Math.max(a.told, b.told), friends: Math.max(a.friends, b.friends),
});

const isNew = (nights: Progress): boolean => !Object.keys(nights).length;

/** The best of both journeys. Nothing that was reached on either device is lost. */
export const joined = (here: Luggage, there: Luggage): Luggage => ({
  nights: bestOf(here.nights, there.nights),
  // Whoever has already chosen here keeps the choice.
  sleigh: isNew(here.nights) ? there.sleigh : here.sleigh,
  team: isNew(here.nights) ? there.team : here.team,
  distance: Math.max(here.distance, there.distance),
  dawn: Math.max(here.dawn, there.dawn),
  daily: joinedDays(here.daily, there.daily),
  windows: joinedWindows(here.windows, there.windows),
  logbook: fuller(here.logbook, there.logbook),
});
