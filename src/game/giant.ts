import { clamp, smoothstep } from '../core/math';
import { Random } from '../core/random';
import { HALF_WIDTH } from './course';

/** Presents that warm the heart of the Snow Giant. */
export const HEART_SIZE = 14;
/** Metres between the sleigh and the giant during the meeting. */
export const GIANT_AHEAD = 64;
/** Height of the heart above the ground. */
export const HEART_Y = 15;
const HEART_REACH = 4.4;
/** A present needs this long to reach him. */
export const GIANT_FLIGHT = 1.05;
const ARRIVAL = 3.2;
/** How fast his snowballs close in on the sleigh. */
const BALL_SPEED = 34;
const GRAVITY = 9;

export interface Throw {
  x: number;
  y: number;
  /** Relative to the sleigh. */
  ahead: number;
  vx: number;
  vy: number;
  closing: number;
}

const sway = (t: number): number => (Math.sin(t * 0.62) * 8 + Math.sin(t * 1.37 + 1) * 2.6) * smoothstep(0, 3, t);

/**
 * The lonely giant at the North Pole. He walks backwards in front of the sleigh and throws snowballs,
 * until enough presents have reached his heart.
 */
export class Giant {
  warmth = 0;
  /** Seconds since he appeared. */
  time = 0;
  /** Seconds since his heart got warm; negative before. */
  since = -1;
  /** Seconds since the last throw, for his arms. */
  sinceThrow = 9;
  private next = ARRIVAL + 1.2;
  private round = 0;
  private readonly random: Random;

  constructor(seed: number) {
    this.random = Random.for(seed, 666);
  }

  /** After the storm: his heart is warm and he waves. */
  static friend(): Giant {
    const giant = new Giant(1);
    giant.warmth = HEART_SIZE;
    giant.since = 60;
    return giant;
  }

  get warm(): boolean {
    return this.warmth >= HEART_SIZE;
  }

  /** Metres in front of the sleigh. He comes out of the storm. */
  get ahead(): number {
    return GIANT_AHEAD + 120 * (1 - smoothstep(0, ARRIVAL, this.time));
  }

  get ready(): boolean {
    return this.time > ARRIVAL && !this.warm;
  }

  /** Where he stands now, or in a moment. */
  x(later = 0): number {
    return sway(Math.max(0, this.time + later - ARRIVAL));
  }

  /** Would a present that arrives after this time at x reach his heart? */
  reached(x: number, later = 0): boolean {
    return Math.abs(x - this.x(later)) <= HEART_REACH;
  }

  /** Returns true when this present was the last one needed. */
  give(): boolean {
    if (this.warm) return false;
    this.warmth++;
    if (this.warm) this.since = 0;
    return this.warm;
  }

  /** Moves on and returns the snowballs he throws now. */
  step(dt: number, sleigh: { x: number; y: number; vx: number }): Throw[] {
    this.time += dt;
    this.sinceThrow += dt;
    if (this.warm) {
      this.since += dt;
      return [];
    }
    if (this.time < this.next) return [];
    this.next = this.time + 2.5 - (this.warmth / HEART_SIZE) * 0.9;
    this.sinceThrow = 0;
    const goals = this.pattern(sleigh);
    const time = this.ahead / BALL_SPEED;
    return goals.map((x) => {
      const from = { x: this.x() + Math.sign(x - this.x() || 1) * 5, y: 17 };
      return { ...from, ahead: this.ahead - 3, vx: (x - from.x) / time, vy: (sleigh.y - from.y) / time + (GRAVITY / 2) * time, closing: BALL_SPEED };
    });
  }

  /** Where the snowballs should cross the path of the sleigh. There is always a way through. */
  private pattern({ x, vx }: { x: number; vx: number }): number[] {
    const aimed = clamp(x + vx * 0.4, -HALF_WIDTH, HALF_WIDTH);
    switch (this.round++ % 3) {
      case 0:
        return [aimed];
      case 1:
        // One where the sleigh is and one where it probably turns to.
        return [aimed, aimed + (aimed > 0 ? -8 : 8)];
      default: {
        // A row across the valley with a gap next to the sleigh.
        const lanes = [-15, -9, -3, 3, 9, 15];
        const own = lanes.reduce((best, lane, i) => (Math.abs(lane - aimed) < Math.abs(lanes[best]! - aimed) ? i : best), 0);
        const gap = clamp(own + this.random.sign(), 0, lanes.length - 1);
        return lanes.filter((_, i) => i !== gap && Math.abs(i - own) < 3);
      }
    }
  }
}
