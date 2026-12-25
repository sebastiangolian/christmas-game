import type { DailyRecord } from './game/daily';
import { readLogbook, type Logbook } from './game/logbook';
import { seal, unseal } from './game/seal';
import { bestOf, type Progress } from './progress';
import { readDaily, readAmount, readNights, type Saved } from './store';

/** Everything that a player has reached. Settings, names and flights to fly against stay where they are. */
export type Luggage = Pick<Saved, 'nights' | 'sleigh' | 'team' | 'distance' | 'daily' | 'logbook'>;

const KEY = 'journey=';
const VERSION = 1;

/** The journey for another device, as the part of the address behind the `#`. No server has to keep it. */
export const writeJourney = ({ nights, sleigh, team, distance, daily, logbook }: Luggage): string => {
  // Only letters, digits and signs that no messenger takes for the end of a link.
  const text = btoa(JSON.stringify([VERSION, nights, sleigh, team, distance, daily, logbook]));
  return seal(KEY, text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
};

export const readJourney = (hash: string): Luggage | null => {
  const link = unseal(KEY, hash);
  if (!link?.whole) return null;
  try {
    const [version, nights, sleigh, team, distance, daily, logbook] = JSON.parse(atob(link.text.replace(/-/g, '+').replace(/_/g, '/'))) as unknown[];
    if (version !== VERSION || typeof sleigh !== 'string' || typeof team !== 'string') return null;
    return { nights: readNights(nights), sleigh, team, distance: readAmount(distance), daily: readDaily(daily), logbook: readLogbook(logbook) };
  } catch {
    return null;
  }
};

/** The address was meant to be a journey, but nobody can read it. */
export const isDamagedJourney = (hash: string): boolean => unseal(KEY, hash) !== null && !readJourney(hash);

/** The later day tells how long the row is now. */
const laterDay = (a: DailyRecord | null, b: DailyRecord | null): DailyRecord | null => {
  if (!a || !b || a.day !== b.day) return !b || (a && a.day > b.day) ? a : b;
  return { day: a.day, score: Math.max(a.score, b.score), rating: Math.max(a.rating, b.rating) as DailyRecord['rating'], streak: Math.max(a.streak, b.streak) };
};

/** The larger numbers, not the sum: the same link may be opened twice, and a journey may come back home. */
const fuller = (a: Logbook, b: Logbook): Logbook => ({
  flights: Math.max(a.flights, b.flights), presents: Math.max(a.presents, b.presents), metres: Math.max(a.metres, b.metres), told: Math.max(a.told, b.told),
});

const isNew = (nights: Progress): boolean => !Object.keys(nights).length;

/** The best of both journeys. Nothing that was reached on either device is lost. */
export const joined = (here: Luggage, there: Luggage): Luggage => ({
  nights: bestOf(here.nights, there.nights),
  // Whoever has already chosen here keeps the choice.
  sleigh: isNew(here.nights) ? there.sleigh : here.sleigh,
  team: isNew(here.nights) ? there.team : here.team,
  distance: Math.max(here.distance, there.distance),
  daily: laterDay(here.daily, there.daily),
  logbook: fuller(here.logbook, there.logbook),
});
