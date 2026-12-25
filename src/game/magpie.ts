import { clamp, lerp, smoothstep } from '../core/math';
import { Random } from '../core/random';
import { isCurtain } from './hazards';
import type { HazardKind } from './nights';
import { CHUNK, HALF_WIDTH, MAX_Y, MIN_Y, type Course, type Star } from './course';

/** A present that the magpie has dropped. It hangs on a little parachute. */
export type Loot = Star;

/** The magpie loves everything that shines. She takes presents from the sack and loses them on her way. */
export interface Theft {
  visit: number;
  /** Where the sleigh is when she comes, and when she is gone. */
  from: number;
  to: number;
  loot: readonly Loot[];
}

/** Metres she flies in front of the sleigh: over a second to see where the next present will be. */
export const AHEAD = 32;
const LOOT = 6;
const FEWEST = 3;
const APART = 44;
/** The first one falls when everybody has seen her. */
const LEAD = 95;
/** An endless night meets her again after this many metres. */
const AGAIN = 3600;

/** How far from its middle a present is still caught. */
export const CATCH_REACH = 2.7;

/** One way to spread the presents over the course. */
const lose = (course: Course, from: number, visit: number, plan: number): Loot[] => {
  const random = Random.for(course.seed, 607, visit, plan);
  const loot: Loot[] = [];
  let side = random.sign();
  for (let i = 0; i < LOOT; i++) {
    const at = from + LEAD + i * APART;
    const place = free(course, at, side, random, loot.at(-1));
    if (!place) continue;
    loot.push({ id: visit * 10 + i, ...place });
    // From one side of the good line to the other, like the bird herself.
    side = -side as 1 | -1;
  }
  return loot;
};

/** Metres before a visit at which there is still plenty of time to plan it. */
const EARLY = 700;

/**
 * Looks for good places for the presents of a visit. On an endless night this happens during the flight,
 * a little in every step, because all of it at once would make the picture stop for a moment.
 */
export class TheftPlan {
  private loot: Loot[] = [];
  private tries = 0;
  /** What was found; null when she never comes (again). */
  theft: Theft | null = null;
  done = false;

  constructor(private readonly course: Course, private visit: number) {
    this.begin(visit);
  }

  /** Planning may start when the sleigh is here. */
  get from(): number {
    return (this.course.night.magpieAt ?? Infinity) + this.visit * AGAIN - EARLY;
  }

  private begin(visit: number): void {
    const { magpieAt, length } = this.course.night;
    this.visit = visit;
    this.loot = [];
    this.tries = 0;
    // On a night that ends she comes only once, on some never.
    if (magpieAt === undefined || (visit > 0 && Number.isFinite(length))) this.done = true;
  }

  step(): void {
    if (this.done) return;
    const { course, visit } = this;
    const from = course.night.magpieAt! + visit * AGAIN;
    // A few plans, and the one with the most presents: between towers there is not always room for all.
    if (this.loot.length < LOOT && this.tries < (this.loot.length < FEWEST ? 40 : 8)) {
      const next = lose(course, from, visit, this.tries++);
      if (next.length > this.loot.length) this.loot = next;
    } else if (this.loot.length < FEWEST) {
      // Hardly any room for her here: she stays away, on an endless night until the next time.
      this.begin(visit + 1);
    } else {
      this.theft = { visit, from, to: from + LEAD + LOOT * APART, loot: this.loot };
      this.done = true;
    }
  }
}

/** Her first visit (0) or a later one, planned at once. */
export const theftFor = (course: Course, visit: number): Theft | null => {
  const plan = new TheftPlan(course, visit);
  while (!plan.done) plan.step();
  return plan.theft;
};

/** So many metres between two presents are enough to look around first. */
export const FAR = 66;
/** Metres that a sleigh has to keep from the middle of an obstacle. */
const ROOM = 5.2;
/** Those that fly around need more of it. */
const WIDE_ROOM: Partial<Record<HazardKind, number>> = { plane: 7.6, geese: 9 };
const ARCH_ROOM = 4.4;

/** Whoever has caught one present turns to the next at once. Nothing may stand between the two, whatever way they take. */
const isOpenWay = (course: Course, from: Omit<Loot, 'id'>, to: Omit<Loot, 'id'>): boolean => {
  const [left, right] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
  // Calm steering, not a race from edge to edge.
  if (right - left > (to.s - from.s - 8) * 0.3) return false;
  for (let index = Math.max(0, Math.floor((from.s - 6) / CHUNK)); index <= Math.floor((to.s + 8) / CHUNK); index++) {
    for (const { kind, x, s } of course.chunk(index).hazards) {
      if (s < from.s - 6 || s > to.s + 8 || kind === 'snowman') continue;
      if (isCurtain({ kind })) return false;
      const room = WIDE_ROOM[kind] ?? ROOM;
      if (kind === 'arch' ? left < x - ARCH_ROOM || right > x + ARCH_ROOM : x > left - room && x < right + room) return false;
    }
  }
  return true;
};

/** A place beside the good line where nothing dangerous is near. */
const free = (course: Course, at: number, side: number, random: Random, last?: Loot): Omit<Loot, 'id'> | null => {
  for (let attempt = 0; attempt < 60; attempt++) {
    const s = at + random.range(-8, 8) * (attempt < 20 ? 1 : 1.8);
    const path = course.guide(s);
    const x = clamp(path.x + side * (attempt % 2 ? -1 : 1) * (attempt < 20 ? random.range(2.6, 4) : random.range(1, 6)), -HALF_WIDTH + 1, HALF_WIDTH - 1);
    const y = clamp(path.y + random.range(-1.5, 2), MIN_Y + 1.5, MAX_Y - 1.5);
    const index = Math.floor(s / CHUNK);
    const near = [index - 1, index, index + 1].filter((n) => n >= 0).map((n) => course.chunk(n));
    const danger = near.some(({ hazards }) => hazards.some((hazard) => Math.abs(hazard.s - s) < 13 && Math.abs(hazard.x - x) < 8));
    const crowded = near.some(({ pickups, wreaths }) => [...pickups, ...wreaths].some((thing) => Math.abs(thing.s - s) < 9));
    if (danger || crowded) continue;
    // The first one, and one after a long break, is seen from the good line.
    const seen = s - AHEAD - 4;
    const start = last && s - last.s <= FAR ? last : { ...course.guide(seen), s: seen };
    if (isOpenWay(course, start, { x, y, s })) return { x, y, s };
  }
  return null;
};

/** Where she flies while the sleigh is at `s`; null when she is not there. */
export const magpieAt = ({ from, to, loot }: Theft, s: number): { x: number; y: number; s: number } | null => {
  if (s < from || s > to || !loot.length) return null;
  // She crosses the way from the side and leaves upwards.
  const coming = smoothstep(from, from + 45, s);
  const going = smoothstep(to - 45, to, s);
  const place = s + AHEAD;
  const next = loot.findIndex((item) => item.s >= place);
  const after = loot[next < 0 ? loot.length - 1 : next]!;
  const before = loot[Math.max(0, next < 0 ? loot.length - 1 : next - 1)]!;
  const t = after === before ? 1 : smoothstep(before.s, after.s, place);
  const first = loot[0]!;
  const side = first.x < 0 ? 1 : -1;
  return {
    x: lerp(lerp(side * 34, lerp(before.x, after.x, t), coming), after.x + side * 12, going),
    y: lerp(before.y, after.y, t) + 1.9 + (1 - coming) * 7 + going * 16 + Math.sin(place * 0.16) * 0.5,
    s: place + (1 - coming) * 14 + going * 20,
  };
};

/** She has already lost this one. */
export const isDropped = (loot: Loot, s: number): boolean => loot.s < s + AHEAD;
