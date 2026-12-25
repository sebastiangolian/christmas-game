import { clamp, smoothstep } from '../core/math';
import { Random } from '../core/random';
import { HOUSES, type HouseKind } from './houses';
import { CURTAIN, distanceTo, hazardShapes, PLANE, rocketPhase } from './hazards';
import { arrival, difficulty, LAND_LENGTH, landAt, madeOf, ramp, rhythmAt, type HazardKind, type Land, type Night, NIGHTS } from './nights';

/** Distances are in metres: x to the right, y up, s forward along the flight. */
export const CHUNK = 80;
/** Houses stand in rows across the valley. */
export const ROW = 16;
/** The sleigh can fly this far to each side of the middle. */
export const HALF_WIDTH = 16;
export const MIN_Y = 10;
export const MAX_Y = 22;

/** Quiet stretch before the first chimney and before the tree at the end. */
const INTRO = 130;
const OUTRO = 110;
/** The last ten chimneys of the year: where they stand, from the side where the way begins, and rows from the one before. */
export const COUNTDOWN = [[11, 5], [6, 2], [-6, 3], [-11, 2], [-6, 2], [6, 3], [11, 2], [6, 2], [-6, 3], [-11, 2]] as const;
/** From one ice arch to the next: long enough to see the second one and to fly over to its opening. */
const ARCH_GAP = 48;
/** The first snowman waits until the hands know what they do. */
const FIRST_SNOWMAN = 340;
/** From here on cocoa gets rare in Endless Night, metres. */
const THIN_AIR = 7000;
/** Before the giant hangs a cup of cocoa, this far from his plain. */
const COCOA_BEFORE_GIANT = 30;

export interface Drift {
  /** Metres to each side, with the sign of the way it goes when a present is due. */
  reach: number;
  /** So far before the chimney a present is due. */
  lead: number;
}

export interface Target {
  id: number;
  x: number;
  y: number;
  s: number;
  gold: boolean;
  /** Its island drifts. `x` is where it is when a present is due, so the good line leads there. */
  drift?: Drift;
  /** Many live here: there is room for `FEAST.presents` presents. */
  feast?: true;
}

/** Where a chimney is, across the valley, for a sleigh at a distance. It depends on the way and not on the time, so everybody meets the same. */
export const xOf = ({ x, s, drift }: Pick<Target, 'x' | 's' | 'drift'>, from: number): number => (drift ? x + drift.reach * Math.sin((from - s + drift.lead) / DRIFT.pace) : x);

/** Presents for a house where many live, metres and seconds for the others behind the first one, and the least room to the next chimney. */
export const FEAST = { presents: 3, reach: 24, reload: 0.15, room: 40, first: 300 };

export interface House {
  kind: HouseKind;
  x: number;
  s: number;
  /** 1 or -1: mirrored houses turn the other side to the street. */
  facing: 1 | -1;
  /** Picks a colour set. */
  look: number;
  target?: Target;
}

export interface Star {
  id: number;
  x: number;
  y: number;
  s: number;
}

export type PickupKind = 'cocoa' | 'magnet' | 'comet';

export interface Pickup extends Star {
  kind: PickupKind;
}

/** A ring of fir branches to fly through. */
export type Wreath = Star;

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  s: number;
  /** Shifts the movement, so neighbours do not move together. */
  phase: number;
  /** It stands in the middle of the way, and the stars lead around it. */
  blocks?: boolean;
}

/** Something to dive to, beside or under the way: a giant jelly or a buoy. It hurts nobody. */
export interface Spot {
  id: number;
  kind: 'jelly' | 'buoy';
  x: number;
  s: number;
}

/** How close to its middle the sleigh lands on it, how low it has to be, and how long it is thrown up. */
export const JELLY = { reach: 3.8, along: 3.2, top: 12.2, seconds: 0.55, points: 150 };
/** Stars that lead down to it and up again: metres from its middle, and their height. */
const BOUNCE = [[-15, 13.4], [-11, 12.4], [-7, 11.4], [3, 13.2], [7, 16.2], [11, 18.8], [15, 20.4], [19.5, 20.8], [24, 20]] as const;
/** A buoy is lit by a sleigh that comes down to its lamp, a moment before it is there: so everybody sees it shine. All of them together bring something more. */
export const BUOY = { ahead: 11, points: 100, all: 500 };
const DIP = [[-15, 13.6], [-11, 12.4], [-7, 11.4], [-3, 11], [3, 11], [7, 11.8], [11, 13], [15, 14.2]] as const;
/**
 * The room each needs. `before`, `behind`: metres without a danger. `after`, `until`: metres from the throw before and
 * to the next one. `house`: metres to a wall, `aside`: to the good line. Whoever is thrown up by a jelly needs more.
 */
const SPOT = {
  jelly: { before: 34, behind: 30, after: 14, until: 33, house: 4.6, aside: [0, 2, -2, 4, -4, 6, -6], apart: 160 },
  buoy: { before: 40, behind: 26, after: 29, until: 18, house: 3, aside: [0, 2, -2, 4, -4, 6, -6, 8, -8], apart: 150 },
} as const;
/** In every land of Endless Night that has them. */
const ENDLESS_FEASTS = 0.5;
const ENDLESS_SPOTS: Partial<Record<Land, Pick<Night, 'jellies' | 'buoys'>>> = { candy: { jellies: 3 }, harbour: { buoys: 3 } };

/** Five special stars that lead past something dangerous, within an arm's length of it. */
export interface Dare {
  id: number;
  stars: Star[];
}

export interface Chunk {
  index: number;
  houses: House[];
  stars: Star[];
  pickups: Pickup[];
  hazards: Hazard[];
  wreaths: Wreath[];
  dares: Dare[];
  spots: Spot[];
}

/** Those that stay about where they are. The room around them counts at their worst moment. */
export const DARING: ReadonlySet<HazardKind> = new Set(['cloud', 'balloon', 'pine', 'tower', 'lollipop', 'jack', 'geyser', 'thunder']);
/** `room`: metres between the middle of the sleigh and the danger, a little more than the sleigh needs. */
export const DARE = { count: 5, apart: 6.5, room: 1.45, points: 250 };

/** The least room to a danger at a place, wherever it sways. A cloud needs 63 seconds until it moves the same way again. */
const swayRoom = (hazard: Hazard, x: number, y: number, s: number): number =>
  Math.min(...Array.from({ length: 90 }, (_, i) => Math.min(...hazardShapes(hazard, i * 0.7).map((shape) => distanceTo(shape, x, y, s)))));

/** Metres from the start to the first curtain at the earliest, from the last one to the tree, and to any other danger. */
const FIRST_CURTAIN = 420;
const LAST_CURTAIN = 260;
const CURTAIN_ROOM = 40;
/** Heights of the good line at a curtain. */
const UNDER = 12.4;
const OVER = 19.4;

/** What stands in the middle of the way in every land: something that is seen from far away and does not come and go. */
const BLOCKER: Partial<Record<Land, HazardKind>> = { harbour: 'balloon', peaks: 'cloud', blizzard: 'pine', candy: 'lollipop', clouds: 'balloon', pole: 'pine', newyear: 'balloon' };
const FIRST_BLOCKER = 480;
const FIRST_TRAIL = 1280;
const BLOCKER_ROOM = 34;
const BLOCKERS_APART = 200;
/** Metres from its middle to the good line. */
const AROUND = 5.5;

/** Metres to each side, metres of the flight for a radian of the way there and back, and the first one at the earliest. */
const DRIFT = { reach: 3, pace: 40, first: 380 };
/** The first island that drifts comes after a long gap, so that there is time to see what is different, metres. */
const TIME_TO_SEE = 58;

interface Blocker {
  s: number;
  x: number;
  kind: HazardKind;
  /** Where the good line passes, and over how many metres it leads there and back. */
  way: number;
  before: number;
  behind: number;
}

/** Metres of the countdown, with a breath before it. */
const COUNT_LENGTH = COUNTDOWN.reduce((sum, [, rows]) => sum + rows, 0) * ROW - 3 * ROW;

/** Hazards that touch no ground. */
const FLOATING: ReadonlySet<HazardKind> = new Set(['cloud', 'balloon', 'thunder', 'geese', 'plane']);

/** How far before a chimney a present has to leave the sleigh, at cruising speed and medium height. */
const throwLead = (night: Night, s: number): number => (ramp(night.speed, difficulty(night, s)) + 14) * 0.76;

const weighted = <K extends string>(random: Random, weights: Partial<Record<K, number>>): K => {
  const entries = Object.entries(weights) as [K, number][];
  let roll = random.next() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1]![0];
};

const lastArchOf = ({ hazards }: Chunk): number => hazards.reduce((last, { kind, s }) => (kind === 'arch' ? Math.max(last, s) : last), -Infinity);

/** In a race of two nothing that both could want hangs closer to the middle. */
const BESIDE = 5;
/** In a race of two: this chimney stands in the middle. */
export const isMiddle = (id: number): boolean => id % 5 === 4;

/** World position of a chimney mouth, on level ground. */
export const chimneyOf = (house: Pick<House, 'kind' | 'x' | 's' | 'facing'>) => {
  const { chimney } = HOUSES[house.kind];
  return { x: house.x + chimney.x * house.facing, y: chimney.y, s: house.s - chimney.z * house.facing };
};

/**
 * Everything that stands or floats along one night. The same seed gives the same course, and parts
 * are made on demand, so an endless night costs no more than a short one.
 */
/** Metres along the valley of the things in it. */
export interface Contents {
  wreaths: number[];
  stars: number[];
  cocoa: number[];
  hazards: Pick<Hazard, 'kind' | 's'>[];
  /** Trails of blue stars. */
  dares: number[];
}

export class Course {
  private readonly targetHouses: House[] = [];
  private readonly random: Random;
  private readonly chunks = new Map<number, Chunk>();
  private complete = false;
  private contents: Contents | null = null;
  private marked = false;
  private hung: { s: number; high: boolean }[] | null = null;
  private standing: Blocker[] | null = null;
  private readonly low = new Map<number, readonly Spot[]>();
  /** Where the last arch of a part stands, for the part behind it. */
  private readonly lastArch = new Map<number, number>();

  constructor(
    readonly night: Night,
    readonly seed: number,
    /** For small children: islands drift only a little. */
    private readonly calm = false,
  ) {
    this.random = Random.for(seed, 101);
  }

  /** Marked houses in order, at least up to the given distance, on some nights all of them at once. */
  targetsUpTo(s: number): readonly House[] {
    if ((this.night.drifting || this.night.feasts) && !this.marked) this.mark();
    const { night, random, targetHouses } = this;
    const last = this.openFrom - OUTRO - (night.countdown ? COUNT_LENGTH : 0);
    while (!this.complete && (targetHouses.at(-1)?.s ?? 0) <= s) {
      const previous = targetHouses.at(-1);
      const rhythm = previous && rhythmAt(night, previous.s);
      const beat = rhythm?.[(targetHouses.length + rhythm.length - 1) % rhythm.length] ?? 1;
      const gap = previous ? ramp(night.gap, difficulty(night, previous.s)) * random.range(0.85, 1.15) * beat : INTRO;
      const row = Math.max(
        Math.round(((previous?.s ?? 0) + gap) / ROW - 0.5),
        previous ? Math.round(previous.s / ROW - 0.5) + 2 : 0,
      );
      const at = (row + 0.5) * ROW;
      if (at > last) {
        this.complete = true;
        if (night.countdown) this.countDown();
        break;
      }
      const kind = weighted(random, madeOf(night, at).houses);
      const facing = random.sign();
      const id = targetHouses.length;
      const house: House = { kind, x: previous && beat < 0.8 ? this.besideX(previous.x) : this.nextX(previous?.x ?? 0, at - (previous?.s ?? 0), ramp(night.speed, difficulty(night, at))), s: at, facing, look: random.int(0, 99) };
      if (night.duel) this.keepRight(house, id, previous?.x ?? 0);
      const { golds = 0.16 } = night;
      // The first ones are plain, so that a golden one is a surprise; on a golden night all are.
      const gold = golds === 1 || (id > 3 && random.chance(golds)) || (night.duel === true && isMiddle(id));
      targetHouses.push({ ...house, target: { id, ...chimneyOf(house), gold } });
      // In a flight through many lands a house is marked as soon as the next one is known.
      if (night.lands && id) this.markFeast(id - 1, landAt(night, targetHouses[id - 1]!.s).land === 'pole' ? ENDLESS_FEASTS : 0);
    }
    return targetHouses;
  }

  /** For a race of two: on the right half, and now and then exactly in the middle. */
  private keepRight(house: House, id: number, before: number): void {
    if (isMiddle(id)) house.x -= chimneyOf(house).x;
    // A clear move from one to the next, as on every course.
    else for (let attempt = 0; attempt < 12; attempt++) {
      house.x = this.random.range(5.5, 13);
      if (Math.abs(house.x - before) > 3) return;
    }
  }

  /** Some houses are special, but not where something else already asks for all the attention. */
  private mark(): void {
    this.marked = true;
    const { night, seed } = this;
    const houses = this.targetsUpTo(this.openFrom);
    const busy = [...this.curtains, ...this.blockers].map(({ s }) => s);
    let islands = 0;
    houses.forEach(({ target }, i) => {
      const { id, x, s } = target!;
      const lead = throwLead(night, s);
      const random = Random.for(seed, 613, id);
      const isCalm = busy.every((at) => at < s - lead - 45 || at > s - lead + 20);
      // First towards the middle, so that nobody has to look for it at the edge.
      if (s > DRIFT.first && isCalm && Math.abs(x) < 12.5 && night.drifting && (islands ? random.chance(night.drifting) : houses[i]!.s - (houses[i - 1]?.s ?? 0) >= TIME_TO_SEE)) {
        target!.drift = { reach: DRIFT.reach * (islands < 2 || this.calm ? 0.5 : 1) * (random.chance(0.7) ? Math.sign(x) : -Math.sign(x)), lead };
        islands++;
      }
      this.markFeast(i, night.feasts ?? 0, random);
    });
  }

  /** Many live here, if there is time for three presents. */
  private markFeast(i: number, share: number, random = Random.for(this.seed, 613, i)): void {
    const { target } = this.targetHouses[i]!;
    const { s, gold } = target!;
    const room = (this.targetHouses[i + 1]?.s ?? s) - s;
    if (s > FEAST.first && s < this.countFrom && !gold && room > FEAST.room && !this.targetHouses[i - 1]?.target!.feast && random.chance(share)) target!.feast = true;
  }

  /** Ten, nine, eight: one chimney for every second to midnight. */
  private countDown(): void {
    const { night, random, targetHouses } = this;
    const side = Math.sign(targetHouses.at(-1)!.x);
    let row = Math.round((this.openFrom - OUTRO - COUNT_LENGTH) / ROW - 0.5) - 3;
    COUNTDOWN.forEach(([x, rows], i) => {
      const s = ((row += rows) + 0.5) * ROW;
      const house: House = { kind: weighted(random, madeOf(night, s).houses), x: x * side, s, facing: random.sign(), look: random.int(0, 99) };
      const id = targetHouses.length;
      targetHouses.push({ ...house, target: { id, ...chimneyOf(house), gold: night.golds === 1 || i % 5 === 4 } });
    });
  }

  /** How many seconds of the year are left with this chimney, 10 to 1, or 0 for one before the countdown. */
  strokeOf({ id, s }: Target): number {
    // The chimney before the first of the ten may stand as close as they do.
    const left = s > this.countFrom ? this.targetCount - id : 0;
    return left <= COUNTDOWN.length ? left : 0;
  }

  /** From here on the last seconds of the year are counted down. */
  get countFrom(): number {
    return this.night.countdown ? this.openFrom - OUTRO - COUNT_LENGTH - ROW : Infinity;
  }

  /** From here on there are no houses and hazards: the square with the tree, or the plain of the giant. */
  get openFrom(): number {
    return this.night.giantAt ?? this.night.length;
  }

  /** Number of wreaths in a night that ends. */
  get wreathCount(): number {
    return this.content.wreaths.length;
  }

  /** Where everything lies in a night that ends. */
  get content(): Contents {
    if (this.contents) return this.contents;
    const all: Contents = { wreaths: [], stars: [], cocoa: [], hazards: [], dares: [] };
    for (let index = 0; index * CHUNK < this.night.length; index++) {
      // Built on the side, so the parts in use keep their state.
      const { wreaths, stars, pickups, hazards, dares } = this.chunks.get(index) ?? this.build(index);
      all.wreaths.push(...wreaths.map(({ s }) => s));
      all.stars.push(...stars.map(({ s }) => s));
      all.cocoa.push(...pickups.filter(({ kind }) => kind === 'cocoa').map(({ s }) => s));
      all.dares.push(...dares.map((dare) => dare.stars[0]!.s));
      all.hazards.push(...hazards.map(({ kind, s }) => ({ kind, s })));
    }
    return (this.contents = all);
  }

  /** Number of marked chimneys in a night that ends. */
  get targetCount(): number {
    return this.targetsUpTo(this.night.length).length;
  }

  /** The line a careful pilot flies: over each chimney when it is time to throw. */
  guide(s: number): { x: number; y: number } {
    const line = this.straight(s);
    for (const { s: at, way, before, behind } of this.blockers) {
      if (s <= at - before || s >= at + behind) continue;
      const bend = s < at ? before : behind;
      line.x += (way - line.x) * smoothstep(bend, bend * 0.35, Math.abs(at - s));
    }
    return line;
  }

  /** The same without anything that stands in the way. */
  private straight(s: number): { x: number; y: number } {
    const houses = this.targetsUpTo(s + 200);
    // The first one that is still ahead of a throw. An endless night has hundreds of houses, so no search from the start.
    let index = 0;
    for (let end = houses.length; index < end; ) {
      const middle = (index + end) >> 1;
      if (houses[middle]!.s > s) end = middle;
      else index = middle + 1;
    }
    while (index < houses.length && houses[index]!.s - throwLead(this.night, houses[index]!.s) <= s) index++;
    const before = houses[index - 1]?.target;
    const after = houses[index]?.target;
    const from = before ? { x: before.x, s: before.s - throwLead(this.night, before.s) + 5 } : { x: 0, s: 0 };
    const to = after ? { x: after.x, s: after.s - throwLead(this.night, after.s) - 6 } : { x: 0, s: from.s + 60 };
    const t = smoothstep(from.s, Math.max(from.s + 1, to.s), s);
    const wave = Math.sin(s * 0.021 + this.seed) * 2.4 + Math.sin(s * 0.047) * 1.2;
    const lift = after && after.y > 9 ? 2 : 0;
    let y = clamp(14 + wave + lift, MIN_Y + 0.5, MAX_Y - 1);
    // Early enough over or under a curtain that everybody sees which way it goes.
    for (const { s: at, high } of this.curtains) if (Math.abs(at - s) < 50) y += ((high ? UNDER : OVER) - y) * smoothstep(50, 16, Math.abs(at - s));
    return { x: from.x + (to.x - from.x) * t, y };
  }

  chunk(index: number): Chunk {
    let chunk = this.chunks.get(index);
    if (!chunk) {
      chunk = this.build(index);
      this.chunks.set(index, chunk);
    }
    return chunk;
  }

  /** Drops parts that are far behind the sleigh. */
  forgetBefore(index: number): void {
    for (const key of this.chunks.keys()) if (key < index) this.chunks.delete(key);
  }

  /** A new chimney: a clear move to the side, but never further than the sleigh can fly in time. */
  private nextX(previous: number, distance: number, speed: number): number {
    const reach = Math.min(20, ((distance - 11) / speed) * 11.5);
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = this.random.sign() * this.random.range(5.5, 12.5);
      const move = Math.abs(x - previous);
      if (move <= reach && move > 3) return x;
    }
    return Math.sign(previous || 1) * (Math.abs(previous) > 9 ? 6 : 12);
  }

  /** The next one of a volley stands nearly in line. */
  private besideX(previous: number): number {
    return Math.sign(previous) * clamp(Math.abs(previous) + this.random.range(-3, 3), 5.5, 12.5);
  }

  /** Curtains of lanterns or banks of cloud, high and low in turn, in the longest gaps between two throws. */
  get curtains(): readonly { s: number; high: boolean }[] {
    if (this.hung) return this.hung;
    const { night, openFrom } = this;
    const count = night.curtains ?? 0;
    const throws = count ? this.targetsUpTo(openFrom).map(({ s }) => s - throwLead(night, s)) : [];
    const from = FIRST_CURTAIN;
    const part = (openFrom - LAST_CURTAIN - from) / count;
    const hung: { s: number; high: boolean }[] = [];
    for (let i = 0; i < count; i++) {
      const places = throws.slice(1).map((next, n) => ({ s: Math.round((next + throws[n]!) / 2 / ROW) * ROW, room: next - throws[n]! }));
      const free = places.filter(({ s }) => s > from + part * i + 40 && s < from + part * (i + 1) - 40 && !(night.magpieAt && s > night.magpieAt - 60 && s < night.magpieAt + 360));
      const best = free.sort((a, b) => b.room - a.room || a.s - b.s)[0];
      if (best) hung.push({ s: best.s, high: hung.length % 2 === 0 });
    }
    return (this.hung = hung);
  }

  /** Between two throws, in front of the next chimney. Whoever looks only at the chimneys flies into them. */
  get blockers(): readonly Blocker[] {
    if (this.standing) return this.standing;
    const { night, openFrom } = this;
    const count = night.blockers ?? 0;
    this.standing = [];
    if (!count) return this.standing;
    const kind = BLOCKER[night.land] ?? 'cloud';
    const houses = this.targetsUpTo(openFrom);
    const throws = houses.map(({ s }) => s - throwLead(night, s));
    const last = Math.min(openFrom - LAST_CURTAIN, this.countFrom - 60);
    const isFree = (s: number): boolean =>
      this.curtains.every((curtain) => Math.abs(curtain.s - s) > CURTAIN_ROOM + 22) && !(night.magpieAt && s > night.magpieAt - 60 && s < night.magpieAt + 360);
    const places = throws.slice(1).flatMap((next, n) => {
      const s = Math.round((throws[n]! + (next - throws[n]!) * 0.56) / ROW) * ROW;
      const [from, to] = [houses[n]!.target!.x, houses[n + 1]!.target!.x];
      const x = from + (to - from) * 0.92;
      // Wait beside it, and then in front of the chimney.
      const back = Math.sign(from - to) || 1;
      const way = Math.abs(x + back * AROUND) < HALF_WIDTH - 0.5 ? x + back * AROUND : x - back * AROUND;
      const stands = FLOATING.has(kind) || houses.every((house) => Math.abs(house.s - s) > ROW || Math.abs(house.x - x) > HOUSES[house.kind].width / 2 + 2.6);
      // A present for a high roof leaves the sleigh much later.
      const isLow = houses[n]!.target!.y < 9;
      return stands && isLow && isFree(s) && Math.abs(to - from) < 14 ? [{ s, x, kind, way, before: Math.min(42, s - throws[n]! - 5), behind: Math.min(42, next - s - 6), room: next - throws[n]! }] : [];
    });
    // Where there is most time for it, but not all of them at once.
    const chosen: Blocker[] = [];
    for (const place of places.sort((a, b) => b.room - a.room || a.s - b.s)) {
      if (chosen.length < count && Math.min(place.before, place.behind) > 13 && place.s > FIRST_BLOCKER && place.s < last && chosen.every(({ s }) => Math.abs(s - place.s) > BLOCKERS_APART)) chosen.push(place);
    }
    return (this.standing = chosen.sort((a, b) => a.s - b.s));
  }

  /** Jellies and buoys of a night that ends. */
  get spots(): readonly Spot[] {
    return this.spotsAt(0);
  }

  /** Those in the same part of the course as this place: the whole night, or one land of Endless Night. None is close to the border of a part. */
  spotsAt(s: number): readonly Spot[] {
    const { night, openFrom } = this;
    const part = night.lands ? Math.max(0, Math.floor(s / LAND_LENGTH)) : 0;
    let spots = this.low.get(part);
    if (!spots) {
      const start = part * LAND_LENGTH;
      const { jellies, buoys } = night.lands ? ENDLESS_SPOTS[landAt(night, start).land] ?? {} : night;
      const [first, last] = night.lands ? [start + 100, start + LAND_LENGTH - 180] : [jellies ? 400 : 240, Math.min(openFrom - LAST_CURTAIN, this.countFrom - 60)];
      this.low.set(part, (spots = jellies ? this.place('jelly', jellies, first, last) : buoys ? this.place('buoy', buoys, first, last) : []));
    }
    return spots;
  }

  /** In the longest gaps between two throws, where nothing else is in the way there or up again. */
  private place(kind: Spot['kind'], count: number, first: number, last: number): readonly Spot[] {
    const { night } = this;
    const { before, behind, after, until, house: beside, aside, apart } = SPOT[kind];
    const houses = this.targetsUpTo(last + 200).filter(({ s }) => s > first - 200 && s < last + 200);
    const throws = houses.map(({ s }) => s - throwLead(night, s));
    const found: (Spot & { room: number })[] = [];
    const from = Math.max(0, Math.floor((first - CHUNK) / CHUNK));
    const dangers = Array.from({ length: Math.ceil((last + CHUNK) / CHUNK) - from }, (_, i) => this.dangersOf(from + i)).flat();
    const isFree = (x: number, s: number): boolean =>
      dangers.every((danger) => danger.s < s - before || danger.s > s + behind || Math.abs(danger.x - x) > (danger.kind === 'cloud' ? 9 : 7)) &&
      houses.every((house) => Math.abs(house.s - s) > ROW || Math.abs(house.x - x) > HOUSES[house.kind].width / 2 + beside) &&
      this.blockers.every((blocker) => Math.abs(blocker.s - s) > 50) &&
      !(night.magpieAt && s > night.magpieAt - 60 && s < night.magpieAt + 360);
    throws.slice(1).forEach((next, n) => {
      for (let s = Math.ceil(throws[n]! + after); s < next - until; s += 3) {
        const line = this.guide(s).x;
        const by = aside.find((way) => Math.abs(line + way) < 10 && isFree(line + way, s));
        if (by === undefined) continue;
        found.push({ id: houses[n]!.target!.id, kind, x: line + by, s, room: next - throws[n]! });
        return;
      }
    });
    const chosen: Spot[] = [];
    for (const { room: _, ...spot } of found.sort((a, b) => b.room - a.room || a.s - b.s)) {
      if (chosen.length < count && spot.s > first && spot.s < last && chosen.every(({ s }) => Math.abs(s - spot.s) > apart)) chosen.push(spot);
    }
    return chosen.sort((a, b) => a.s - b.s);
  }

  /** Stars show the way down and up again. The good line stays as it is. */
  private addSpots(chunk: Chunk, start: number, end: number): void {
    this.spotsAt(start).forEach((spot, i) => {
      if (spot.s >= start && spot.s < end) chunk.spots.push(spot);
      (spot.kind === 'jelly' ? BOUNCE : DIP).forEach(([by, y], n) => {
        const s = spot.s + by;
        if (s >= start && s < end) chunk.stars.push({ id: chunk.index * 100 + 40 + (i % 3) * 10 + n, x: spot.x, y, s });
      });
    });
  }

  private addBlockers(chunk: Chunk, start: number, end: number): void {
    if (!this.blockers.length) return;
    chunk.hazards = chunk.hazards.filter(({ s }) => this.blockers.every((blocker) => Math.abs(blocker.s - s) > BLOCKER_ROOM));
    this.blockers.forEach(({ s, x, kind }, i) => {
      const y = kind === 'pine' ? 19 : clamp(this.guide(s).y, 13, 17);
      if (s >= start && s < end) chunk.hazards.push({ id: chunk.index * 100 + 80 + i, kind, x, y, s, phase: i, blocks: true });
    });
  }

  private build(index: number): Chunk {
    const { night, seed } = this;
    const start = index * CHUNK;
    const end = start + CHUNK;
    const chunk: Chunk = { index, houses: [], stars: [], pickups: [], hazards: [], wreaths: [], dares: [], spots: [] };
    if (index < 0) return chunk;
    const targets = this.targetsUpTo(end + 200).filter((house) => house.s >= start && house.s < end);
    chunk.houses.push(...targets);
    this.addHazards(chunk, start, end);
    this.addBlockers(chunk, start, end);
    this.addHouses(chunk, start, Random.for(seed, 211, index));
    this.addCurtains(chunk, start, end);
    this.addStars(chunk, start, end);
    this.addSpots(chunk, start, end);
    this.addWreath(chunk, start);
    this.addDare(chunk, start, end);
    // The sky is clear for the countdown, and a moment before it.
    const free = (thing: { s: number }) => thing.s < this.countFrom - 3 * ROW;
    chunk.hazards = chunk.hazards.filter(free);
    chunk.pickups = chunk.pickups.filter(free);
    chunk.wreaths = chunk.wreaths.filter(free);
    chunk.dares = chunk.dares.filter(({ stars }) => stars.every(free));
    // Nothing to collect or to avoid around the tree at the end.
    const { openFrom } = this;
    // Behind the last chimney there is one question left: the star. Whoever steers for it is not led into a tree.
    if (!night.giantAt && Number.isFinite(openFrom) && end > openFrom - 3 * CHUNK) {
      const last = this.targetsUpTo(openFrom).at(-1)!.s;
      chunk.hazards = chunk.hazards.filter(({ s }) => s <= last);
    }
    if (end > openFrom - 60) {
      const before = (thing: { s: number }) => thing.s < openFrom - 60;
      // The giant's plain keeps its stars and pick-ups; they are the only help there.
      if (!night.giantAt) {
        chunk.stars = chunk.stars.filter(before);
        chunk.pickups = chunk.pickups.filter(before);
      }
      chunk.hazards = chunk.hazards.filter(before);
      chunk.wreaths = chunk.wreaths.filter(before);
      chunk.dares = chunk.dares.filter(({ stars }) => stars.every(before));
      chunk.houses = chunk.houses.filter((house) => house.s < openFrom - 40);
    }
    return chunk;
  }

  /** Nothing else is in the way there: one question at a time. */
  private addCurtains(chunk: Chunk, start: number, end: number): void {
    if (!this.curtains.length) return;
    chunk.hazards = chunk.hazards.filter(({ s }) => this.curtains.every((curtain) => Math.abs(curtain.s - s) > CURTAIN_ROOM));
    const [above, below] = this.night.land === 'clouds' ? (['bankHigh', 'bankLow'] as const) : (['lanternsHigh', 'lanternsLow'] as const);
    this.curtains.forEach(({ s, high }, i) => {
      if (s >= start && s < end) chunk.hazards.push({ id: chunk.index * 100 + 90 + i, kind: high ? above : below, x: 0, y: high ? CURTAIN.high : CURTAIN.low, s, phase: 0 });
    });
  }

  private addHouses(chunk: Chunk, start: number, random: Random): void {
    const { night } = this;
    const { land } = landAt(night, start);
    const density = land === 'pines' || land === 'peaks' ? 0.3 : land === 'clouds' ? 0.42 : 0.72;
    for (let row = 0; row < CHUNK / ROW; row++) {
      const s = start + (row + 0.5) * ROW;
      for (const side of night.duel ? ([1] as const) : ([-1, 1] as const)) {
        const x = side * random.range(6.5, 12.5);
        const facing = random.sign();
        const kind = weighted(random, madeOf(night, start).houses);
        const look = random.int(0, 99);
        const wanted = random.chance(density);
        const width = HOUSES[kind].width / 2;
        const free =
          chunk.houses.every((other) => other.s !== s || Math.abs(other.x - x) > width + HOUSES[other.kind].width / 2 + 0.8 + (other.target?.drift ? DRIFT.reach + 1.5 : 0)) &&
          chunk.hazards.every((hazard) => Math.abs(hazard.s - s) > 7 || Math.abs(hazard.x - x) > width + 3) &&
          this.spotsAt(s).every((spot) => Math.abs(spot.s - s) > 9 || Math.abs(spot.x - x) > width + 4.4);
        if (wanted && free) chunk.houses.push({ kind, x, s, facing, look });
      }
    }
  }

  private addHazards(chunk: Chunk, start: number, end: number): void {
    const { night, seed } = this;
    const random = Random.for(seed, 307, chunk.index);
    const expected = CHUNK / ramp(night.hazardGap, difficulty(night, start));
    const count = Math.floor(expected) + (random.chance(expected % 1) ? 1 : 0);
    for (let n = 0; n < count; n++) {
      // Between two rows of houses, so towers and trees do not grow through roofs.
      const slot = start + (CHUNK / count) * (n + random.next());
      const s = Math.floor(slot / ROW) * ROW;
      if (s < INTRO + 20 || s >= end || chunk.hazards.some((other) => Math.abs(other.s - s) < ROW)) continue;
      const kind = weighted(random, madeOf(night, start).hazards);
      if (!night.harsh && ((kind === 'arch' && s - this.archBefore(chunk, s) < ARCH_GAP) || (kind === 'snowman' && s < FIRST_SNOWMAN))) continue;
      const path = this.guide(s);
      const hazard: Hazard = { id: chunk.index * 100 + n, kind, x: 0, y: 0, s, phase: random.range(0, Math.PI * 2) };
      if (kind === 'arch') {
        hazard.x = clamp(path.x, -11, 11);
      } else {
        // Close to the good line, never on it.
        const clearance = kind === 'snowman' ? 0 : kind === 'pine' ? 4.6 : kind === 'rocket' ? 3.4 : 6.6 - night.daring * difficulty(night, s);
        // Whoever flies in circles needs room for them, or it comes from behind.
        const room = kind === 'plane' && !night.harsh ? Math.max(clearance, PLANE.radius + 2.8) : clearance;
        let side = random.sign();
        if (Math.abs(path.x + side * room) > HALF_WIDTH) side = -side as 1 | -1;
        hazard.x = clamp(path.x + side * (room + random.range(0, kind === 'rocket' ? 3 : 5)), -HALF_WIDTH, HALF_WIDTH);
        if (kind === 'snowman') hazard.x = random.sign() * random.range(2, 4);
        // On one half: inside or outside of the way. The middle stays open for both.
        if (night.duel) {
          const [out, inside] = [path.x + room + random.range(0, 3), path.x - room - random.range(0, 3)];
          hazard.x = out <= HALF_WIDTH && (side > 0 || inside < 4.5) ? out : inside;
          if (hazard.x < 4.5) continue;
        }
      }
      // Most rockets go up right when a sleigh without a delay comes by.
      if (kind === 'rocket' && Number.isFinite(night.length)) hazard.phase = rocketPhase(arrival(night, s), random.range(0.62, 0.92));
      if (kind === 'cloud' || kind === 'balloon') hazard.y = clamp(path.y + random.range(-2, 2), 12, 20);
      if (kind === 'pine') hazard.y = random.range(15, 19);
      if (kind === 'tower') hazard.y = 20;
      if (kind === 'lollipop') hazard.y = random.range(13, 19);
      // High enough to fly under it between two flashes.
      if (kind === 'thunder') hazard.y = random.range(17.5, 20.5);
      if (kind === 'plane') hazard.y = clamp(path.y + random.range(-2, 3), 12.5, 20);
      if (kind === 'geese') hazard.y = clamp(path.y + random.range(-2.5, 2.5), 11, 21);
      // A trunk or a tower must not stand in a marked house or in front of its chimney.
      const nearTarget = chunk.houses.some(
        (house) => Math.abs(house.s - s) <= ROW && Math.abs(house.x - hazard.x) < HOUSES[house.kind].width / 2 + 2.2,
      );
      if (nearTarget && !FLOATING.has(kind) && kind !== 'arch') continue;
      chunk.hazards.push(hazard);
    }
    this.lastArch.set(chunk.index, lastArchOf(chunk));
  }

  /** The arch before this place. Parts can be made in any order, so the one before may not be there yet. */
  private archBefore(chunk: Chunk, s: number): number {
    const here = lastArchOf(chunk);
    const before = chunk.index - 1;
    if (here > 0 || before < 0 || s - chunk.index * CHUNK >= ARCH_GAP) return here;
    if (!this.lastArch.has(before)) this.build(before);
    return this.lastArch.get(before)!;
  }

  private addStars(chunk: Chunk, start: number, end: number): void {
    const random = Random.for(this.seed, 401, chunk.index);
    let id = chunk.index * 100;
    // Two or three trails along the good line in every chunk.
    for (let s = start + random.range(0, 12); s < end; ) {
      const count = random.int(5, 8);
      for (let n = 0; n < count && s < end; n++, s += 4.2) {
        if (s > 45) chunk.stars.push({ id: id++, ...this.guide(s), s });
      }
      s += random.range(14, 30);
    }
    if (start > INTRO && random.chance(this.night.pickupChance ?? 0.34)) {
      const s = random.range(start + 10, end - 10);
      const path = this.guide(s);
      const kind = weighted<PickupKind>(random, this.night.pickups ?? { cocoa: start > THIN_AIR && !Number.isFinite(this.night.length) ? 1 : 3, magnet: 3, comet: 2 });
      const x = clamp(path.x + random.sign() * random.range(3, 6), -HALF_WIDTH + 1, HALF_WIDTH - 1);
      const y = clamp(path.y + random.range(-1, 3), MIN_Y + 1, MAX_Y - 1);
      chunk.stars = chunk.stars.filter((star) => Math.hypot(star.s - s, star.x - x) > 3);
      const blocked = chunk.hazards.some((hazard) => Math.abs(hazard.s - s) < 9 && Math.abs(hazard.x - x) < 7);
      if (!blocked && !(this.night.duel && x < BESIDE)) chunk.pickups.push({ id: chunk.index, kind, x, y, s });
    }
    const { giantAt, harsh } = this.night;
    const s = (giantAt ?? 0) - COCOA_BEFORE_GIANT;
    // Whoever has fought through the storm meets the giant with a heart more. It hangs on the line, so nobody has to look for it.
    if (giantAt && !harsh && s >= start && s < end) {
      chunk.stars = chunk.stars.filter((star) => Math.abs(star.s - s) > 4);
      chunk.pickups = [{ id: chunk.index, kind: 'cocoa', ...this.guide(s), s }];
    }
  }

  /** What is dangerous in a part of the course that nobody may have seen yet. */
  private dangersOf(index: number): Hazard[] {
    const [start, end] = [index * CHUNK, (index + 1) * CHUNK];
    const chunk: Chunk = { index, houses: this.targetsUpTo(end + 200).filter(({ s }) => s >= start && s < end), stars: [], pickups: [], hazards: [], wreaths: [], dares: [], spots: [] };
    this.addHazards(chunk, start, end);
    this.addBlockers(chunk, start, end);
    this.addCurtains(chunk, start, end);
    return chunk.hazards;
  }

  /** A second line of stars for whoever is not afraid. The good line stays as it is. */
  private addDare(chunk: Chunk, start: number, end: number): void {
    if (this.night.duel) return;
    // On the very first night nobody has to choose before they know how to fly.
    if (this.night.id === NIGHTS[0].id && start < FIRST_TRAIL) return;
    const half = (DARE.count - 1) / 2;
    // Also those right behind the last star.
    let dangers: Hazard[] | null = null;
    for (const hazard of chunk.hazards) {
      const reach = half * DARE.apart;
      if (!DARING.has(hazard.kind) || hazard.s - reach < start || hazard.s + reach > end) continue;
      // Behind the last chimney the star of the tree waits.
      if (hazard.s + reach > this.openFrom - OUTRO) continue;
      const line = this.guide(hazard.s);
      const side = line.x < hazard.x ? -1 : 1;
      // As close as nobody can be hit who flies through the middle of the stars, however the danger sways.
      let x = hazard.x;
      while (Math.abs(x) <= HALF_WIDTH && swayRoom(hazard, x, line.y, hazard.s) < DARE.room) x += side * 0.2;
      const detour = Math.abs(x - line.x);
      if (Math.abs(x) > HALF_WIDTH - 0.5 || detour < 1.6 || detour > 6) continue;
      // It costs courage, not a chimney: none is due on the other side of the way meanwhile, and no golden one shortly before or after.
      const isDue = this.targetsUpTo(end + 100).some(({ target }) => {
        const { x: aside, s, gold } = target!;
        return Math.abs(s - throwLead(this.night, s) - hazard.s) < reach + (gold ? 14 : 5) && Math.abs(aside - x) > 3;
      });
      if (isDue) continue;
      const stars = Array.from({ length: DARE.count }, (_, i): Star => {
        const s = hazard.s + (i - half) * DARE.apart;
        const good = this.guide(s);
        const bend = [0.6, 0.92, 1][Math.round(half - Math.abs(i - half))]!;
        return { id: chunk.index * 100 + i, x: good.x + (x - good.x) * bend, y: good.y + (line.y - good.y) * bend, s };
      });
      dangers ??= [...chunk.hazards, ...this.dangersOf(chunk.index + 1)];
      const isFree = stars.every((star) => dangers!.every((other) => swayRoom(other, star.x, star.y, star.s) >= DARE.room - 0.01));
      // On the way there and back nothing else stands on this side.
      const isAlone = dangers.every((other) => other === hazard || Math.abs(other.s - hazard.s) > reach + 14 || Math.abs(other.x - x) > 5.5);
      if (!isFree || !isAlone || [...chunk.pickups, ...chunk.wreaths].some((thing) => Math.abs(thing.s - hazard.s) < reach + 4)) continue;
      chunk.dares.push({ id: chunk.index, stars });
      return;
    }
  }

  /** In every second part of the course one wreath hangs on the good line, away from anything dangerous. */
  private addWreath(chunk: Chunk, start: number): void {
    if (chunk.index % 2 === 0 || start < INTRO) return;
    const random = Random.for(this.seed, 503, chunk.index);
    for (let attempt = 0; attempt < 8; attempt++) {
      const s = start + random.range(8, CHUNK - 8);
      const { x, y } = this.guide(s);
      // Whoever is thrown up by a jelly would fly over it.
      const free = [...chunk.hazards, ...chunk.pickups].every((thing) => Math.abs(thing.s - s) > 15) && this.spotsAt(s).every((spot) => s < spot.s - 16 || s > spot.s + (spot.kind === 'jelly' ? 42 : 24));
      if (!free || (this.night.duel && x < BESIDE)) continue;
      chunk.wreaths.push({ id: chunk.index, x, y: clamp(y + random.range(-1.5, 1.5), MIN_Y + 1.5, MAX_Y - 1.5), s });
      return;
    }
  }
}
