import type { Flight } from './flight';

/** Share of marked chimneys needed for one, two and three stars. */
export const RATING_STEPS = [0.5, 0.75, 0.9] as const;

export interface Result {
  delivered: number;
  targets: number;
  share: number;
  rating: 0 | 1 | 2 | 3;
  score: number;
}

export const rate = (flight: Flight): Result => {
  const targets = Number.isFinite(flight.night.length) ? flight.course.targetCount : flight.passed;
  const share = targets === 0 ? 0 : flight.delivered / targets;
  const reached = flight.phase === 'arrived' ? RATING_STEPS.filter((step) => share >= step).length : 0;
  return { delivered: flight.delivered, targets, share, rating: reached as Result['rating'], score: flight.score };
};
