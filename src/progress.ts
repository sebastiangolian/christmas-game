import type { Level } from './game/rules';
import { ENDLESS, NIGHTS, type Night } from './game/nights';
import { sleighById, SLEIGHS, type SleighLook } from './game/sleighs';
import { RATING_STEPS, type Result } from './game/rating';
import { beatenOn } from './game/rivals';
import { TEAMS, teamById, type Team } from './game/teams';

export interface NightRecord {
  rating: 0 | 1 | 2 | 3;
  score: number;
  /** Every wreath was caught in one flight. */
  wreaths?: boolean;
  /** Three stars on a daring flight. */
  crown?: boolean;
  /** Best score of a classic flight. On gentle ones Santa throws so well that nobody of the story could keep up. */
  classic?: number;
  /** Best score of a daring flight, which has a course of its own. */
  daring?: number;
  /** Presents that the best flight so far would have needed for the next star, and a daring one for the crown. */
  missing?: number;
  missingCrown?: number;
  /** Numbers of the wishes that have come true, on any flight. */
  wishes?: number[];
}

/** Best results by the id of the night. */
export type Progress = Record<string, NightRecord>;

/** The first night is always open; the others need one star on the night before. */
export const isOpen = (progress: Progress, night: Night): boolean => {
  if (night === ENDLESS) return totalStars(progress) >= ENDLESS_STARS;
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
 * What the map offers first: the way on, or, when every night has a star, the night that needs the fewest presents for another one.
 * On daring flights the way on leads to the crowns that are missing.
 */
export const suggested = (progress: Progress, level: Level, last: string | null): string => {
  const way = nextNight(progress);
  if (!progress[way.id]?.rating) return way.id;
  // Another flight of today or without an end.
  if (last && !NIGHTS.some(({ id }) => id === last)) return last;
  // Whoever has just flown over a night has seen enough of it for the moment, unless it is much closer than the others.
  const distance = ({ id }: Night): number => (missingFor(progress[id], level) ?? UNKNOWN) + (id === last ? 3 : 0);
  const open = NIGHTS.filter(({ id }) => (level === 'daring' ? !progress[id]?.crown : (progress[id]?.rating ?? 0) < 3));
  if (open.length) return open.reduce((best, night) => (distance(night) < distance(best) ? night : best)).id;
  return (level === 'daring' ? null : stillOpen(progress, last)?.id) ?? last ?? way.id;
};

/** What a night still has for somebody with every star: letters first, then wreaths. Not the night that was flown last, if there is another. */
export const stillOpen = (progress: Progress, last: string | null = null): { id: string; letters: number } | null => {
  const letters = ({ id }: Night): number => 3 - (progress[id]?.wishes?.length ?? 0);
  const others = (nights: Night[]): Night[] => (nights.length > 1 ? nights.filter(({ id }) => id !== last) : nights);
  const asked = others(NIGHTS.filter((night) => letters(night) > 0));
  // The fewest letters first: they are the next small success.
  if (asked.length) return asked.map((night) => ({ id: night.id, letters: letters(night) })).reduce((best, night) => (night.letters < best.letters ? night : best));
  const [wreaths] = others(NIGHTS.filter(({ id }) => !progress[id]?.wreaths));
  return wreaths ? { id: wreaths.id, letters: 0 } : null;
};

/** Everything that can be collected on the journey: how much there is, and how much of it the player has. */
export const collected = (progress: Progress): Record<'stars' | 'wishes' | 'wreaths' | 'crowns' | 'rivals', readonly [number, number]> => ({
  stars: [totalStars(progress), NIGHTS.length * 3],
  wishes: [totalWishes(progress), NIGHTS.length * 3],
  wreaths: [totalWreaths(progress), NIGHTS.length],
  crowns: [totalCrowns(progress), NIGHTS.length],
  rivals: [totalBeaten(progress), NIGHTS.length * 3],
});

/** Something great that is complete. */
export const TRIUMPHS = ['everything', 'stars', 'crowns', 'rivals', 'wishes'] as const;
export type Triumph = (typeof TRIUMPHS)[number];

/** The greatest thing that is complete and that nobody has told the player about. */
export const triumphOf = (progress: Progress, told: readonly Triumph[]): Triumph | null => {
  const all = collected(progress);
  const isFull = (key: keyof typeof all): boolean => all[key][0] >= all[key][1];
  // Whoever has heard of everything knows about its parts.
  if (told.includes('everything')) return null;
  return TRIUMPHS.find((key) => !told.includes(key) && (key === 'everything' ? (Object.keys(all) as (keyof typeof all)[]).every(isFull) : isFull(key))) ?? null;
};

/** Older journeys do not know how close a flight was. */
const UNKNOWN = 6;

/** Presents missing for the next star or for the crown, if that is known. */
export const missingFor = (record: NightRecord | undefined, level: Level): number | undefined => (level === 'daring' ? record?.missingCrown : record?.missing);

/** Every night has a star: from now on the journey goes where the player wants. */
export const isComplete = (progress: Progress): boolean => NIGHTS.every(({ id }) => progress[id]?.rating);

/** The fewest presents that were ever missing for a step. */
const fewest = (a: number | undefined, b: number | undefined): number | undefined => (a === undefined ? b : b === undefined ? a : Math.min(a, b));

export const totalStars = (progress: Progress): number =>
  NIGHTS.reduce((sum, night) => sum + (progress[night.id]?.rating ?? 0), 0);

/** Keeps the best rating and the best score, which may come from different flights. */
export const record = (progress: Progress, night: Night, result: Result, level: Level = 'classic'): { newBest: boolean; opened: Night | null } => {
  const before: NightRecord = progress[night.id] ?? { rating: 0, score: 0 };
  const daring = level === 'daring';
  const classic = Math.max(before.classic ?? 0, level === 'classic' ? result.score : 0);
  const next = nightAfter(night);
  const wasOpen = next ? isOpen(progress, next) : true;
  const rating = Math.max(before.rating, result.rating) as NightRecord['rating'];
  const crown = before.crown || (daring && result.rating === 3);
  // A flight that was lost has missed more than presents.
  const need = (step: number): number | undefined => (result.lost ? undefined : Math.max(1, Math.ceil(step * result.targets) - result.delivered));
  // A daring course has other chimneys, so it says nothing about the usual one.
  const missing = rating === 3 ? undefined : fewest(rating === before.rating ? before.missing : undefined, daring ? undefined : need(RATING_STEPS[rating]!));
  const missingCrown = crown ? undefined : fewest(before.missingCrown, daring ? need(RATING_STEPS[2]) : undefined);
  progress[night.id] = {
    rating,
    ...(missing ? { missing } : {}),
    ...(missingCrown ? { missingCrown } : {}),
    score: daring ? before.score : Math.max(before.score, result.score),
    ...(classic ? { classic } : {}),
    ...(daring || before.daring ? { daring: Math.max(before.daring ?? 0, daring ? result.score : 0) } : {}),
    ...(before.wreaths || result.allWreaths ? { wreaths: true } : {}),
    ...(crown ? { crown: true } : {}),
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
    const classic = Math.max(one.classic ?? 0, two.classic ?? 0);
    const daring = Math.max(one.daring ?? 0, two.daring ?? 0);
    const wishes = [...new Set([...(one.wishes ?? []), ...(two.wishes ?? [])])].sort();
    const rating = Math.max(one.rating, two.rating) as NightRecord['rating'];
    const missing = fewest(one.rating === rating ? one.missing : undefined, two.rating === rating ? two.missing : undefined);
    const missingCrown = one.crown || two.crown ? undefined : fewest(one.missingCrown, two.missingCrown);
    best[id] = {
      rating,
      ...(missing ? { missing } : {}),
      ...(missingCrown ? { missingCrown } : {}),
      score: Math.max(one.score, two.score),
      ...(classic ? { classic } : {}),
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

/** Opponents left behind on usual flights. */
export const totalBeaten = (progress: Progress): number => NIGHTS.reduce((sum, { id }) => sum + beatenOn(id, progress[id]?.classic), 0);

/** `windows`: how many windows of the calendar are open. */
export const isUnlocked = (progress: Progress, sleigh: SleighLook, windows = 0): boolean =>
  totalStars(progress) >= sleigh.stars && totalWreaths(progress) >= (sleigh.wreaths ?? 0) && totalCrowns(progress) >= (sleigh.crowns ?? 0) && totalBeaten(progress) >= (sleigh.rivals ?? 0) && windows >= (sleigh.windows ?? 0);

/** What is still missing for a sleigh, as a sentence. */
export const needOf = (progress: Progress, { stars, crowns = 0, wreaths = 0, rivals = 0, windows = 0 }: SleighLook, open = 0): string => {
  const missing = [
    [stars - totalStars(progress), 'star', 'stars'], [crowns - totalCrowns(progress), 'crown', 'crowns'], [wreaths - totalWreaths(progress), 'night with every wreath', 'nights with every wreath'],
    [rivals - totalBeaten(progress), 'beaten opponent', 'beaten opponents'], [windows - open, 'window of the calendar', 'windows of the calendar'],
  ] as const;
  const parts = missing.filter(([count]) => count > 0).map(([count, one, many]) => `${count} more ${count === 1 ? one : many}`);
  return parts.length ? `${parts.join(' and ')} will bring it.` : '';
};

/** The chosen sleigh, or the classic one when the choice is not available. */
export const currentSleigh = (progress: Progress, id: string, windows = 0): SleighLook => {
  const sleigh = sleighById(id);
  return isUnlocked(progress, sleigh, windows) ? sleigh : SLEIGHS[0];
};

/** Sleighs that a flight has brought into the workshop. */
export const newSleighs = (before: Progress, now: Progress, windowsBefore = 0, windows = 0): SleighLook[] =>
  SLEIGHS.filter((sleigh) => !isUnlocked(before, sleigh, windowsBefore) && isUnlocked(now, sleigh, windows));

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
  return count === 1 ? '1 more letter will bring them.' : `${count} more letters will bring them.`;
};

/** The chosen team, or the reindeer when the choice is not available. */
export const currentTeam = (progress: Progress, id: string): Team => {
  const team = teamById(id);
  return hasTeam(progress, team) ? team : TEAMS[0];
};

/** Teams that a flight has brought into the stable. */
export const newTeams = (before: Progress, now: Progress): Team[] => TEAMS.filter((team) => !hasTeam(before, team) && hasTeam(now, team));
