import type { Level } from './game/flight';
import { NIGHTS, type Night } from './game/nights';
import { sleighById, SLEIGHS, type SleighLook } from './game/sleighs';
import type { Result } from './game/rating';
import { TEAMS, teamById, type Team } from './game/teams';

export interface NightRecord {
  rating: 0 | 1 | 2 | 3;
  score: number;
  /** Every wreath was caught in one flight. */
  wreaths?: boolean;
  /** Three stars on a daring flight. */
  crown?: boolean;
  /** Best score of a daring flight, which has a course of its own. */
  daring?: number;
  /** Numbers of the wishes that have come true, on any flight. */
  wishes?: number[];
}

/** Best results by the id of the night. */
export type Progress = Record<string, NightRecord>;

/** The first night is always open; the others need one star on the night before. */
export const isOpen = (progress: Progress, night: Night): boolean => {
  const index = NIGHTS.indexOf(night);
  return index === 0 || (progress[NIGHTS[index - 1]!.id]?.rating ?? 0) >= 1;
};

export const nightAfter = (night: Night): Night | undefined => {
  const index = NIGHTS.indexOf(night);
  return index < 0 ? undefined : NIGHTS[index + 1];
};

/** The night the player should fly next: the first open one without a star, or the last. */
export const nextNight = (progress: Progress): Night =>
  NIGHTS.find((night) => isOpen(progress, night) && !progress[night.id]?.rating) ?? NIGHTS[NIGHTS.length - 1]!;

/**
 * What the map offers first: the way on, or, when every night has a star, the flight before this moment.
 * On daring flights the way on leads to the crowns that are missing.
 */
export const suggested = (progress: Progress, level: Level, last: string | null): string => {
  const way = nextNight(progress);
  if (!progress[way.id]?.rating) return way.id;
  const missing = (night: Night): boolean => (level === 'daring' ? !progress[night.id]?.crown : (progress[night.id]?.rating ?? 0) < 3);
  const before = NIGHTS.find(({ id }) => id === last);
  if (last && (!before || missing(before))) return last;
  return (NIGHTS.slice(before ? NIGHTS.indexOf(before) : 0).find(missing) ?? NIGHTS.find(missing) ?? before ?? way).id;
};

export const totalStars = (progress: Progress): number =>
  NIGHTS.reduce((sum, night) => sum + (progress[night.id]?.rating ?? 0), 0);

/** Keeps the best rating and the best score, which may come from different flights. */
export const record = (progress: Progress, night: Night, result: Result, daring = false): { newBest: boolean; opened: Night | null } => {
  const before: NightRecord = progress[night.id] ?? { rating: 0, score: 0 };
  const next = nightAfter(night);
  const wasOpen = next ? isOpen(progress, next) : true;
  progress[night.id] = {
    rating: Math.max(before.rating, result.rating) as NightRecord['rating'],
    score: daring ? before.score : Math.max(before.score, result.score),
    ...(daring || before.daring ? { daring: Math.max(before.daring ?? 0, daring ? result.score : 0) } : {}),
    ...(before.wreaths || result.allWreaths ? { wreaths: true } : {}),
    ...(before.crown || (daring && result.rating === 3) ? { crown: true } : {}),
    ...(before.wishes ? { wishes: before.wishes } : {}),
  };
  return {
    newBest: daring ? (before.daring ?? 0) > 0 && result.score > before.daring! : before.score > 0 && result.score > before.score,
    opened: next && !wasOpen && isOpen(progress, next) ? next : null,
  };
};

/** The best of two journeys of the same player, night by night. */
export const bestOf = (a: Progress, b: Progress): Progress => {
  const best: Progress = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [one, two] = [a[id], b[id]].map((night): NightRecord => night ?? { rating: 0, score: 0 }) as [NightRecord, NightRecord];
    const daring = Math.max(one.daring ?? 0, two.daring ?? 0);
    const wishes = [...new Set([...(one.wishes ?? []), ...(two.wishes ?? [])])].sort();
    best[id] = {
      rating: Math.max(one.rating, two.rating) as NightRecord['rating'],
      score: Math.max(one.score, two.score),
      ...(daring ? { daring } : {}),
      ...(one.wreaths || two.wreaths ? { wreaths: true } : {}),
      ...(one.crown || two.crown ? { crown: true } : {}),
      ...(wishes.length ? { wishes } : {}),
    };
  }
  return best;
};

/** Stars of the journey that open Endless Night. */
export const ENDLESS_STARS = 4;

export const totalWreaths = (progress: Progress): number => NIGHTS.filter((night) => progress[night.id]?.wreaths).length;

export const totalCrowns = (progress: Progress): number => NIGHTS.filter((night) => progress[night.id]?.crown).length;

export const isUnlocked = (progress: Progress, sleigh: SleighLook): boolean =>
  totalStars(progress) >= sleigh.stars && totalWreaths(progress) >= (sleigh.wreaths ?? 0) && totalCrowns(progress) >= (sleigh.crowns ?? 0);

/** What is still missing for a sleigh, as a sentence. */
export const needOf = (progress: Progress, { stars, crowns = 0, wreaths = 0 }: SleighLook): string => {
  const missing = [
    [stars - totalStars(progress), 'star', 'stars'], [crowns - totalCrowns(progress), 'crown', 'crowns'], [wreaths - totalWreaths(progress), 'night with every wreath', 'nights with every wreath'],
  ] as const;
  const parts = missing.filter(([count]) => count > 0).map(([count, one, many]) => `${count} more ${count === 1 ? one : many}`);
  return parts.length ? `${parts.join(' and ')} will bring it.` : '';
};

/** The chosen sleigh, or the classic one when the choice is not available. */
export const currentSleigh = (progress: Progress, id: string): SleighLook => {
  const sleigh = sleighById(id);
  return isUnlocked(progress, sleigh) ? sleigh : SLEIGHS[0];
};

/** Sleighs that a flight has brought into the workshop. */
export const newSleighs = (before: Progress, now: Progress): SleighLook[] =>
  SLEIGHS.filter((sleigh) => !isUnlocked(before, sleigh) && isUnlocked(now, sleigh));

/** Writes down wishes that have come true, also in the middle of a flight. */
export const grant = (progress: Progress, night: Night, wishes: readonly number[]): void => {
  if (!wishes.length) return;
  const before: NightRecord = progress[night.id] ?? { rating: 0, score: 0 };
  progress[night.id] = { ...before, wishes: [...new Set([...(before.wishes ?? []), ...wishes])].sort() };
};

export const totalWishes = (progress: Progress): number => NIGHTS.reduce((sum, night) => sum + (progress[night.id]?.wishes?.length ?? 0), 0);

export const hasTeam = (progress: Progress, team: Team): boolean => totalWishes(progress) >= team.wishes;

/** The same for a team. */
export const needOfTeam = (progress: Progress, { wishes }: Team): string => {
  const count = wishes - totalWishes(progress);
  return count === 1 ? '1 more wish will bring them.' : `${count} more wishes will bring them.`;
};

/** The chosen team, or the reindeer when the choice is not available. */
export const currentTeam = (progress: Progress, id: string): Team => {
  const team = teamById(id);
  return hasTeam(progress, team) ? team : TEAMS[0];
};

/** Teams that a flight has brought into the stable. */
export const newTeams = (before: Progress, now: Progress): Team[] => TEAMS.filter((team) => !hasTeam(before, team) && hasTeam(now, team));
