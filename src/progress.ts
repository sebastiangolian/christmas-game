import { NIGHTS, type Night } from './game/nights';
import type { Result } from './game/rating';

export interface NightRecord {
  rating: 0 | 1 | 2 | 3;
  score: number;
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

export const totalStars = (progress: Progress): number =>
  NIGHTS.reduce((sum, night) => sum + (progress[night.id]?.rating ?? 0), 0);

/** Keeps the best rating and the best score, which may come from different flights. */
export const record = (progress: Progress, night: Night, result: Result): { newBest: boolean; opened: Night | null } => {
  const before = progress[night.id] ?? { rating: 0, score: 0 };
  const next = nightAfter(night);
  const wasOpen = next ? isOpen(progress, next) : true;
  progress[night.id] = {
    rating: Math.max(before.rating, result.rating) as NightRecord['rating'],
    score: Math.max(before.score, result.score),
  };
  return {
    newBest: before.score > 0 && result.score > before.score,
    opened: next && !wasOpen && isOpen(progress, next) ? next : null,
  };
};
