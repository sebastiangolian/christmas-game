import { clamp } from '../core/math';
import { difficulty, ramp, type Night } from './nights';

/** Seconds of the night at the start, and the most that somebody can save up. `treat`: for a snowman, a jelly, a buoy or a house full of elves. */
export const DAWN = { start: 30, most: 40, trail: 3, cocoa: 5, loot: 0.5, treat: 1, hit: 4 };
/** What a perfect present is worth at the start and far out, as a share of the way to the next chimney. */
const WORTH = { start: 1.2, end: 0.45, over: 7000 };

/** The seconds until dawn in a flight without hearts. */
export class Dawn {
  left = DAWN.start;

  constructor(private readonly night: Night) {}

  /** Seconds that a present brings. The night gets shorter, so in the end the dawn always wins. */
  worthOf(s: number, perfect: boolean, gold: boolean): number {
    const hard = difficulty(this.night, s);
    const way = ramp(this.night.gap, hard) / ramp(this.night.speed, hard);
    // Trails and cocoa bring time too, so far out a present alone has to be worth less and less.
    const share = ramp([WORTH.start, WORTH.end], clamp(s / WORTH.over, 0, 1)) * Math.min(1, (WORTH.over * 1.5) / Math.max(1, s));
    return Math.round(way * share * (perfect ? 1 : 0.65) * (gold ? 2 : 1) * 10) / 10;
  }

  /** Returns what has really been added. */
  add(seconds: number): number {
    const before = this.left;
    this.left = Math.min(DAWN.most, this.left + seconds);
    return this.left - before;
  }

  /** Returns true when the night is over. */
  step(dt: number): boolean {
    this.left = Math.max(0, this.left - dt);
    return this.left === 0;
  }
}
