import type { Night } from './nights';
import { hasTrack, trackEnd, trackX, trackY } from './track';

/** Metres from the middle of one car to the next. */
export const CAR = 6.4;
/** The engine is 0. Every second car after it is open and waits for a present. */
export const CARS = 7;
export const WAGONS = [2, 4, 6] as const;
/** From here on to the right a present can reach the train. */
export const EXPRESS_X = 11;
const REACH = 3.6;

/** The Christmas express. It drives along the valley and lets the sleigh overtake it again and again. */
export class Express {
  /** Front of the engine. The first meeting comes early in the night. */
  s = 170;
  /** Counts the meetings of a night. */
  trip = 0;
  /** Cars that have got their present on this trip. */
  readonly loaded = new Set<number>();
  /** Cars with a present on the way. */
  readonly promised = new Set<number>();
  readonly speed: number;
  private readonly end: number;

  constructor(private readonly night: Night) {
    this.speed = night.speed[0] * 0.62;
    this.end = trackEnd(night);
  }

  step(sleighS: number, dt: number): void {
    // Slower than the sleigh. When it has fallen behind, it comes again far ahead.
    this.s += this.speed * dt;
    if (this.s >= sleighS - 30 && this.s <= sleighS + 420) return;
    this.s = sleighS + 290;
    this.trip++;
    this.loaded.clear();
    this.promised.clear();
  }

  /** Some part of it is outside the tunnel and close enough to be seen. */
  inView(sleighS: number): boolean {
    return hasTrack(this.night, Math.min(this.s, this.end - 1)) && this.s - (CARS - 1) * CAR < this.end && this.s - sleighS < 300;
  }

  /** Middle of a car, now or some seconds later. */
  car(index: number, later = 0): { x: number; y: number; s: number } {
    const s = this.s - index * CAR + this.speed * later;
    return { x: trackX(s), y: trackY(s) + 1.9, s };
  }

  /** The open car a present would fall into that lands at `s` after `later` seconds. */
  aim(s: number, later: number): number | null {
    for (const index of WAGONS) {
      if (this.loaded.has(index) || this.promised.has(index)) continue;
      const at = this.car(index, later);
      if (at.s > 4 && at.s < this.end - 6 && Math.abs(at.s - s) < REACH) return index;
    }
    return null;
  }

  /** Puts a present into a car. Returns true when all open cars are full. */
  load(index: number): boolean {
    this.promised.delete(index);
    this.loaded.add(index);
    return this.loaded.size === WAGONS.length;
  }
}
