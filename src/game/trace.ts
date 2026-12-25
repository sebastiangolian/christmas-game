import { clamp } from '../core/math';
import { HALF_WIDTH, MAX_Y, MIN_Y } from './course';
import type { Flight } from './flight';
import type { Team } from './teams';

/** Metres between two marks. */
export const MARK = 20;
/** Longer than any night that ends, even when the giant takes his time. */
const MOST = 400;
/** So far the other sleigh can show the way. */
export const REMEMBERED = MOST * MARK;
/** All points of the game are multiples of this. */
const UNIT = 5;

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BASE = DIGITS.length;

export interface Mark {
  x: number;
  y: number;
  score: number;
}

/**
 * A flight in short: where the sleigh was and how many points it had, every 20 metres. Enough to fly
 * against it later, and so small that a whole night fits into a link.
 */
export class Trace {
  constructor(readonly marks: Mark[] = []) {}

  /** Writes down where the flight is by now. */
  follow({ s, x, y, score }: Pick<Flight, 's' | 'x' | 'y' | 'score'>): void {
    while (this.marks.length * MARK <= s && this.marks.length < MOST) this.marks.push({ x, y, score });
  }

  /** The flight is over; the last present may have landed after the last mark. */
  close({ x, y, score }: Pick<Flight, 'x' | 'y' | 'score'>): void {
    this.marks.push({ x, y, score });
  }

  get total(): number {
    return this.marks.at(-1)?.score ?? 0;
  }

  /** The place at a distance, or null behind the end of the flight. */
  at(s: number): { x: number; y: number } | null {
    const index = Math.floor(s / MARK);
    const [before, from, to, after] = [index - 1, index, index + 1, index + 2].map((i) => this.marks[clamp(i, 0, this.marks.length - 1)]);
    if (s < 0 || index + 1 >= this.marks.length) return null;
    const t = s / MARK - index;
    // A curve through the marks: a sleigh has no corners in its way.
    const curve = (key: 'x' | 'y'): number => {
      const [a, b, c, d] = [before![key], from![key], to![key], after![key]];
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
    return { x: clamp(curve('x'), -HALF_WIDTH, HALF_WIDTH), y: clamp(curve('y'), MIN_Y, MAX_Y) };
  }

  /** Points at the last mark before a distance. A flight that has ended keeps what it had. */
  scoreAt(s: number): number {
    return this.marks[clamp(Math.floor(s / MARK), 0, this.marks.length - 1)]?.score ?? 0;
  }

  /** Four letters for every mark. */
  toString(): string {
    let before = 0;
    return this.marks
      .map(({ x, y, score }) => {
        const won = clamp(Math.round((score - before) / UNIT), 0, BASE * BASE - 1);
        before += won * UNIT;
        const share = (value: number, from: number, to: number): number => clamp(Math.round(((value - from) / (to - from)) * (BASE - 1)), 0, BASE - 1);
        return [share(x, -HALF_WIDTH, HALF_WIDTH), share(y, MIN_Y, MAX_Y), Math.floor(won / BASE), won % BASE].map((digit) => DIGITS[digit]).join('');
      })
      .join('');
  }

  /** Reads what `toString` wrote, or nothing when it is damaged. */
  static read(text: unknown): Trace | null {
    if (typeof text !== 'string' || text.length < 8 || text.length % 4 || text.length > (MOST + 1) * 4 || !/^[\w-]+$/.test(text)) return null;
    const digits = [...text].map((letter) => DIGITS.indexOf(letter));
    let score = 0;
    const marks: Mark[] = [];
    for (let i = 0; i < digits.length; i += 4) {
      const [x, y, high, low] = digits.slice(i, i + 4) as [number, number, number, number];
      score += (high * BASE + low) * UNIT;
      marks.push({ x: -HALF_WIDTH + (x / (BASE - 1)) * 2 * HALF_WIDTH, y: MIN_Y + (y / (BASE - 1)) * (MAX_Y - MIN_Y), score });
    }
    return new Trace(marks);
  }
}

/** Somebody to fly against: an earlier flight on the same course. */
export interface Rival {
  /** As it stands behind a number: "350 ahead of ...". */
  name: string;
  trace: Trace;
  /** On an endless flight only this counts. */
  metres?: number;
  /** The animals that pull the other sleigh. */
  team: Team;
}
