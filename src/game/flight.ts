import { noMishaps } from './advice';
import { clamp, damp, noise1 } from '../core/math';
import { BUOY, CHUNK, COUNTDOWN, Course, DARE, FEAST, HALF_WIDTH, JELLY, MAX_Y, MIN_Y, xOf, type Hazard, type PickupKind, type Spot, type Target } from './course';
import { Dawn, DAWN } from './dawn';
import type { Aim, Fault, FlightEvent, Present, Snowball } from './events';
import { Express, EXPRESS_X, WAGONS } from './express';
import { Crown, CROWN, TREE_AHEAD } from './crown';
import { Giant, GIANT_FLIGHT, HEART_SIZE, HEART_Y } from './giant';
import { distanceTo, hazardShapes, isForBigOnes } from './hazards';
import { difficulty, LAND_LENGTH, landAt, ramp, type Night, type HazardKind } from './nights';
import { CATCH_REACH, TheftPlan, theftFor, type Theft } from './magpie';
import { Row } from './row';
import { RULES, type Rules } from './rules';
import { hasTrack } from './track';

/** The longest step. Shorter ones give the same flight. */
export const STEP = 1 / 60;

const SIDE_SPEED = 19;
const CLIMB_SPEED = 13;
const GRAVITY = 24;
/** A present flies this much faster than the sleigh, so it lands ahead, where the player looks. */
const THROW_SPEED = 14;
const RELOAD = 0.28;
/** Where a snowman holds out his arms. */
const SNOWMAN_Y = 4.4;
const FRIEND = 150;
/** The way to the giant is long, so Santa takes more care. */
const GIANT_RELOAD = 0.6;
const SAFE_TIME = 1.8;
const COMET_TIME = 4.5;
const MAGNET_TIME = 9;
const BODY = 1.1;
/** No throw for this many metres before a chimney: nobody tried to reach it. */
const UNTRIED = 48;
const SNOWBALL_GRAVITY = 9;
/** How far from the middle of a wreath the sleigh still flies through. */
export const WREATH_REACH = 3.1;
/** Points for flying past something dangerous within an arm's length, times the multiplier: as much as a present. */
const CLOSE = 100;

export interface Controls {
  /** -1..1, or a point to fly to when `goal` is set. */
  x: number;
  y: number;
  goal: { x: number; y: number } | null;
  throwing: boolean;
}

/** Points for all presents that the magpie has stolen. */
const ALL_LOOT = 1000;

/** Points for a train with a present in every open car. */
const FULL_TRAIN = 600;

/** Points for a present on every one of the last ten seconds of the year. */
const FULL_COUNT = 1500;

const PERFECT = { x: 1, s: 1.8 };

/** When and where a snowball will pass the sleigh, if the sleigh keeps its speed. */
export const crossing = (ball: Snowball, flight: Pick<Flight, 's' | 'speed'>): { eta: number; x: number; y: number } => {
  const eta = (ball.s - flight.s) / (flight.speed - ball.vs);
  return { eta, x: ball.x + ball.vx * eta, y: ball.y + ball.vy * eta - (SNOWBALL_GRAVITY / 2) * eta * eta };
};

export type Phase = 'flying' | 'arrived' | 'lost';

/** One flight over one night. Advances in small steps and reports what happened as events. */
export class Flight {
  readonly course: Course;
  phase: Phase = 'flying';
  time = 0;
  x = 0;
  y = 14;
  s = 0;
  vx = 0;
  vy = 0;
  speed: number;
  hearts: number;
  /** The seconds that are left on a race against the dawn, instead of hearts. */
  readonly dawn: Dawn | null;
  score = 0;
  stars = 0;
  delivered = 0;
  perfects = 0;
  /** Seconds of the countdown that had their present. */
  strokes = 0;
  /** Golden chimneys reached. */
  golds = 0;
  /** Presents for islands that drift. */
  adrift = 0;
  closeCalls = 0;
  /** The same for every kind of danger. */
  readonly closeTo: Partial<Record<HazardKind, number>> = {};
  /** Marked chimneys already behind the sleigh. */
  passed = 0;
  readonly row: Row;
  /** So many usual presents a golden chimney is worth. */
  goldWorth = 3;
  /** Wreaths flown through, all in all and in a row. */
  wreaths = 0;
  wreathStreak = 0;
  bestWreaths = 0;
  hits = 0;
  readonly mishaps = noMishaps();
  /** Where the last present left the sleigh. */
  private lastThrow = -Infinity;
  safe = 0;
  comet = 0;
  magnet = 0;
  aim: Aim = { x: 0, y: 0, s: 40, target: null, perfect: false, giant: null, wagon: null, snowman: null, crown: null };
  readonly express: Express | null;
  /** Presents for the express, and how often all its open cars were full. */
  loaded = 0;
  fullTrains = 0;
  /** The visit of the magpie, now or next. */
  theft: Theft | null;
  readonly caughtLoot = new Set<number>();
  giant: Giant | null = null;
  /** The star that waits for the last present. The giant is an ending of his own. */
  readonly crown: Crown | null;
  /** Where the night ends. The meeting with the giant moves it. */
  finish: number;
  readonly presents: Present[] = [];
  readonly snowballs: Snowball[] = [];
  readonly deliveredIds = new Set<number>();
  readonly takenStars = new Set<number>();
  readonly takenPickups = new Set<number>();
  /** Stars taken from every daring trail, by its id. */
  readonly dared = new Map<number, Set<number>>();
  /** Daring trails that were caught as a whole. */
  dares = 0;
  readonly smashedHazards = new Set<number>();
  /** Wreaths behind the sleigh: true when it flew through. */
  readonly pastWreaths = new Map<number, boolean>();
  events: FlightEvent[] = [];

  private chasing = false;
  /** Her next visit on an endless night. */
  private plan: TheftPlan | null = null;
  private reload = 0;
  private nextId = 1;
  private starStreak = 0;
  private lastStarAt = -10;
  private nextTarget = 0;
  /** Presents on the way to a chimney, or in it. */
  private readonly promised = new Map<number, number>();
  /** The house where many live that is catching presents right now, and up to where. */
  private feast: { id: number; until: number } | null = null;
  /** Until then a throw into nothing is no mistake: the fourth of three presents, or one that comes a moment too late. */
  private sated = 0;
  /** Houses that have caught every present they have room for. */
  feasts = 0;
  private readonly closest = new Map<number, number>();
  private readonly thrown = new Set<number>();
  /** Giant jellies that have thrown the sleigh up, and when that was. */
  readonly bounced = new Map<number, number>();
  private flung = 0;
  /** Buoys that shine. */
  readonly lit = new Set<number>();
  /** Snowmen with a present on the way. */
  private readonly greeted = new Set<number>();
  /** Snowmen who have got theirs. */
  readonly friends = new Set<number>();

  constructor(
    readonly night: Night,
    readonly seed: number,
    readonly rules: Rules = RULES.classic,
  ) {
    this.course = new Course(night, seed, rules.calm);
    this.row = new Row((value, up) => this.events.push({ type: 'multiplier', value, up }), rules.most);
    this.speed = night.speed[0];
    this.hearts = rules.hearts;
    this.dawn = rules.dawn ? new Dawn(night) : null;
    this.finish = night.length;
    this.express = hasTrack(night, 1) ? new Express(night) : null;
    this.crown = Number.isFinite(night.length) && !night.giantAt && !night.duel ? new Crown(seed) : null;
    this.theft = night.duel ? null : theftFor(this.course, 0);
    this.updateAim();
  }

  get multiplier(): number {
    return this.row.multiplier;
  }

  /** 0..1 along the night; endless nights stay at 0. */
  get progress(): number {
    return Number.isFinite(this.night.length) ? clamp(this.s / this.finish, 0, 1) : 0;
  }

  /** Presents to deliver this night, with those for the giant. */
  get presentCount(): number {
    return Number.isFinite(this.night.length) ? this.course.targetCount + (this.night.giantAt ? HEART_SIZE : 0) : this.passed;
  }

  /** Somebody else has got this one: nothing is missed, and a throw that comes a moment too late costs nothing. */
  leave({ id }: Target): void {
    this.promised.set(id, 1);
    this.deliveredIds.add(id);
    this.sated = this.time + 0.9;
  }

  /** Begins somewhere else than in the middle. */
  beginAt(x: number): void {
    this.x = x;
    this.updateAim();
  }

  /** A present is on its way there, or it has one. */
  isServed({ id }: Target): boolean {
    return this.promised.has(id) || this.deliveredIds.has(id);
  }

  /** So many presents a house still has room for. */
  roomFor({ id, feast }: Target): number {
    return (feast ? FEAST.presents : 1) - (this.promised.get(id) ?? 0);
  }

  /** Has caught the first of its presents and is waiting for the others. */
  isFeasting({ id }: Target): boolean {
    return this.feast?.id === id && this.s < this.feast.until;
  }

  /** Stolen presents that can still be caught. While nobody knows whether the magpie comes again there is no end to them. */
  get lootAhead(): number {
    if (this.theft) return this.theft.loot.filter(({ id, s }) => !this.caughtLoot.has(id) && s > this.s - CATCH_REACH).length;
    return this.plan && !this.plan.done ? Infinity : 0;
  }

  drainEvents(): FlightEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  step(controls: Controls, dt = STEP): void {
    if (this.phase !== 'flying') return;
    this.time += dt;
    this.reload -= dt;
    this.safe = Math.max(0, this.safe - dt);
    this.comet = Math.max(0, this.comet - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.fly(controls, dt);
    this.landOnJelly();
    this.lightBuoy();
    this.meetGiant(dt);
    this.express?.step(this.s, dt);
    if (this.crown && this.isDelivered) this.crown.step(dt, this.speed, this.finish - this.s);
    this.updateAim();
    // Where Santa throws, a press at the wrong moment is no mistake.
    const { target, giant, wagon, snowman, crown } = this.aim;
    const wanted = controls.throwing && (!this.rules.autoThrow || target !== null || giant === true || wagon !== null || snowman !== null || crown === true);
    if (wanted || ((this.rules.autoThrow || this.comet > 0) && this.wellAimed())) this.throwPresent();
    this.movePresents(dt);
    this.passTargets();
    this.collect(dt);
    this.chaseMagpie();
    this.moveSnowballs(dt);
    this.checkHazards();
    this.course.forgetBefore(Math.floor(this.s / CHUNK) - 2);
    if (this.phase === 'flying' && this.dawn?.step(dt)) this.lose();
    if (this.phase === 'flying' && this.s >= this.finish) {
      this.phase = 'arrived';
      this.events.push({ type: 'arrived' });
    }
  }

  private fly(controls: Controls, dt: number): void {
    const { night } = this;
    const cruise = ramp(night.speed, difficulty(night, this.s));
    // Right after a hit the sleigh loses pace, a comet makes it fly.
    const pace = this.comet > 0 ? 1.7 : this.safe > 1 ? 0.7 : 1;
    this.speed = damp(this.speed, cruise * pace, 3, dt);
    this.s += this.speed * dt;
    const { goal } = controls;
    const wantX = goal ? clamp((goal.x - this.x) * 5.5, -SIDE_SPEED, SIDE_SPEED) : clamp(controls.x, -1, 1) * SIDE_SPEED;
    const wantY = this.time < this.flung ? CLIMB_SPEED * 1.6 : goal ? clamp((goal.y - this.y) * 5.5, -CLIMB_SPEED, CLIMB_SPEED) : clamp(controls.y, -1, 1) * CLIMB_SPEED;
    this.vx = damp(this.vx, wantX, 9, dt);
    this.vy = damp(this.vy, wantY, 9, dt);
    this.x += (this.vx + this.gust) * dt;
    this.y += this.vy * dt;
    if (Math.abs(this.x) > HALF_WIDTH) {
      this.x = clamp(this.x, -HALF_WIDTH, HALF_WIDTH);
      this.vx = 0;
    }
    if (this.y < MIN_Y || this.y > MAX_Y) {
      this.y = clamp(this.y, MIN_Y, MAX_Y);
      this.vy = 0;
    }
  }

  /** Whoever comes down onto one flies up again at once. It pays like a daring moment. */
  private landOnJelly(): void {
    const jelly = this.below('jelly', this.bounced, JELLY.along);
    if (!jelly) return;
    this.bounced.set(jelly.id, this.time);
    this.flung = this.time + JELLY.seconds;
    this.vy = CLIMB_SPEED * 1.6;
    const points = JELLY.points * this.multiplier;
    this.score += points;
    this.shift(DAWN.treat);
    this.events.push({ type: 'bounce', jelly, points });
    this.row.lift();
  }

  /** What the sleigh has come down to, unless it is in `done`. */
  private below(which: Spot['kind'], done: { has(id: number): boolean }, ahead: number): Spot | undefined {
    if (this.y > JELLY.top) return undefined;
    return this.course.spotsAt(this.s).find(({ id, kind, x, s }) => kind === which && !done.has(id) && s > this.s - JELLY.along && s < this.s + ahead && Math.abs(x - this.x) < JELLY.reach);
  }

  private lightBuoy(): void {
    const buoy = this.below('buoy', this.lit, BUOY.ahead);
    if (!buoy) return;
    this.lit.add(buoy.id);
    const { count, all } = this.lamps;
    const points = (BUOY.points + (count === all ? BUOY.all : 0)) * this.multiplier;
    this.score += points;
    this.shift(DAWN.treat);
    this.events.push({ type: 'lit', buoy, count, all, points });
  }

  /** The buoys of this part of the course. */
  private get lamps(): { count: number; all: number } {
    const buoys = this.course.spotsAt(this.s).filter(({ kind }) => kind === 'buoy');
    return { count: buoys.filter(({ id }) => this.lit.has(id)).length, all: buoys.length };
  }

  /** -1 thick fog where every buoy is dark, 0 the usual air of the land, 1 a clear night with all of them lit. */
  get air(): number {
    const { count, all } = this.lamps;
    if (!all) return 0;
    const air = (count / all) * 2 - 1;
    // On a flight through many lands the fog comes and goes with the harbour.
    return this.night.lands ? air * clamp((this.s % LAND_LENGTH) / 120, 0, 1) * (1 - landAt(this.night, this.s).mix) : air;
  }

  /** Side wind right now, metres per second. */
  get gust(): number {
    return this.night.wind * noise1(this.time * 0.35, 3);
  }

  /** Every chimney is behind the sleigh. */
  private get isDelivered(): boolean {
    return this.passed >= this.course.targetCount;
  }

  private upcoming(): Target | null {
    const houses = this.course.targetsUpTo(this.s + 250);
    for (let i = this.nextTarget; i < houses.length; i++) {
      const target = houses[i]!.target!;
      if ((!this.promised.has(target.id) || (this.isFeasting(target) && this.roomFor(target) > 0)) && target.s > this.s + 6) return target;
    }
    return null;
  }

  private meetGiant(dt: number): void {
    const { giantAt } = this.night;
    if (giantAt === undefined || this.s < giantAt) return;
    if (!this.giant) {
      this.giant = new Giant(this.seed);
      this.events.push({ type: 'giant' });
    }
    for (const { x, y, ahead, vx, vy, closing } of this.giant.step(dt, this)) {
      const ball = { id: this.nextId++, x, y, s: this.s + ahead, vx, vy, vs: this.speed - closing };
      this.snowballs.push(ball);
      this.events.push({ type: 'snowball', ball });
    }
    // The end stays out of reach until his heart is warm.
    if (!this.giant.warm) this.finish = this.s + 230;
  }

  private updateAim(): void {
    const { giant } = this;
    if (giant && !giant.warm) {
      const on = giant.ready && giant.reached(this.x, GIANT_FLIGHT);
      this.aim = { x: this.x, y: HEART_Y, s: this.s + giant.ahead - 5, target: null, perfect: false, giant: on, wagon: null, snowman: null, crown: null };
      return;
    }
    if (this.crown?.state === 'open') {
      // From the line in the middle a small child reaches the star nearly all the time.
      const reach = this.rules.reach.x * (this.rules.autoThrow ? 1.3 : 1.15);
      const on = Math.abs(this.x - this.crown.x(this.time)) <= reach;
      this.aim = { x: this.x, y: CROWN.y, s: this.finish + TREE_AHEAD - CROWN.before, target: null, perfect: false, giant: null, wagon: null, snowman: null, crown: on };
      return;
    }
    const target = this.upcoming();
    const y = target && target.s - this.s < 130 ? target.y : 7;
    const fall = Math.sqrt((2 * Math.max(0.5, this.y - 0.6 - y)) / GRAVITY);
    const s = this.s + (this.speed + THROW_SPEED) * fall;
    const dx = target ? Math.abs(xOf(target, this.s) - this.x) : Infinity;
    const ds = target ? Math.abs(target.s - s) : Infinity;
    // A comet is a gift: it throws by itself and is generous about the line.
    const reach = this.comet > 0 ? { x: this.rules.reach.x * 2, s: this.rules.reach.s * 2 } : this.rules.reach;
    const isMore = target !== null && this.isFeasting(target);
    // They reach out for the second and the third one.
    const inside = isMore ? dx <= reach.x * 3 : (dx / reach.x) ** 2 + (ds / reach.s) ** 2 <= 1;
    this.aim = {
      x: this.x,
      y,
      s,
      target: inside ? target : null,
      perfect: !isMore && inside && dx <= PERFECT.x && ds <= PERFECT.s,
      giant: null,
      wagon: null,
      snowman: null,
      crown: null,
    };
    if (!inside) this.aimAtExpress();
    if (!inside && this.aim.wagon === null) this.aimAtSnowman(target);
  }

  /** Snowmen like presents too, as long as no chimney is due. */
  private aimAtSnowman(next: Target | null): void {
    const s = this.s + (this.speed + THROW_SPEED) * Math.sqrt((2 * Math.max(0.5, this.y - 0.6 - SNOWMAN_Y)) / GRAVITY);
    if (next && Math.abs(next.s - s) < 10) return;
    const { reach } = this.rules;
    for (const { hazards } of this.nearby()) {
      const snowman = hazards.find((hazard) => hazard.kind === 'snowman' && !this.greeted.has(hazard.id) && ((hazard.x - this.x) / reach.x) ** 2 + ((hazard.s - s) / reach.s) ** 2 <= 1);
      if (snowman) this.aim = { ...this.aim, x: snowman.x, y: SNOWMAN_Y, s: snowman.s, snowman };
    }
  }

  /** At the right edge the ring jumps to an open car of the express. */
  private aimAtExpress(): void {
    const { express } = this;
    if (!express || this.x < EXPRESS_X || Math.abs(express.s - this.s) > 110) return;
    const fall = Math.sqrt((2 * Math.max(0.5, this.y - 0.6 - 2.9)) / GRAVITY);
    const wagon = express.aim(this.s + (this.speed + THROW_SPEED) * fall, fall);
    if (wagon !== null) this.aim = { ...this.aim, ...express.car(wagon, fall), wagon };
  }

  /** For automatic throws: wait for the best moment, but do not let the chimney get away. */
  private wellAimed(): boolean {
    const { target, perfect, s, giant, wagon, snowman, crown } = this.aim;
    if (giant !== null) return giant;
    if (crown !== null) return crown;
    if (wagon !== null || snowman !== null) return true;
    return target !== null && (perfect || s >= target.s);
  }

  private throwPresent(): void {
    if (this.reload > 0) return;
    const { aim } = this;
    if (aim.crown !== null) {
      this.throwToCrown(aim.crown);
      return;
    }
    // One present is left, and it is for the star.
    if (this.crown && this.isDelivered && aim.wagon === null) return;
    if (!aim.target && aim.wagon === null && !aim.snowman && this.time < this.sated) return;
    const forGiant = aim.giant !== null;
    if (forGiant && !this.giant!.ready) return;
    this.reload = forGiant ? GIANT_RELOAD : aim.target?.feast ? FEAST.reload : RELOAD;
    const fallTime = forGiant ? GIANT_FLIGHT : (aim.s - this.s) / (this.speed + THROW_SPEED);
    const present: Present = {
      id: this.nextId++,
      x: this.x,
      y: this.y - 0.6,
      s: this.s,
      age: 0,
      fallTime,
      from: { x: this.x, y: this.y - 0.6, s: this.s },
      // A good throw is guided the last bit into the chimney. A bad one falls to the ground.
      to: aim.target
        ? { x: xOf(aim.target, this.s), y: aim.target.y, s: aim.target.s }
        // Next to a high chimney the sleigh may be lower than the ring; a present still falls down.
        : { x: aim.x, y: forGiant || aim.wagon !== null || aim.snowman ? aim.y : Math.min(aim.y, this.y - 1.1), s: aim.s },
      target: aim.target,
      helping: aim.target ? (this.promised.get(aim.target.id) ?? 0) + 1 : 0,
      perfect: aim.perfect,
      fault: this.faultOf(aim),
      forGiant,
      wagon: aim.wagon === null ? null : { index: aim.wagon, trip: this.express!.trip },
      snowman: aim.snowman,
      crown: null,
    };
    if (aim.target) {
      const { id, feast } = aim.target;
      this.promised.set(id, present.helping);
      if (feast && present.helping === 1) this.feast = { id, until: this.s + FEAST.reach };
      if (feast) this.sated = this.time + 0.9;
    }
    if (aim.wagon !== null) this.express!.promised.add(aim.wagon);
    if (aim.snowman) this.greeted.add(aim.snowman.id);
    this.presents.push(present);
    this.events.push({ type: 'throw', present });
    this.lastThrow = this.s;
  }

  private throwToCrown(hit: boolean): void {
    const { x, y, s } = this.aim;
    this.crown!.state = 'thrown';
    if (hit) this.crown!.wait(this.time);
    const from = { x: this.x, y: this.y - 0.6, s: this.s };
    const present: Present = {
      id: this.nextId++,
      ...from,
      age: 0,
      fallTime: CROWN.flight,
      from,
      to: { x: hit ? this.crown!.x(this.time) : x, y, s },
      target: null,
      helping: 0,
      perfect: false,
      fault: null,
      forGiant: false,
      wagon: null,
      snowman: null,
      crown: hit,
    };
    this.presents.push(present);
    this.events.push({ type: 'throw', present });
  }

  /** No row and no star depends on it. */
  private arriveAtCrown({ x, y, s, crown }: Present): void {
    // Santa has another one, as long as there is time.
    this.crown!.state = crown ? 'hit' : 'open';
    const points = crown ? CROWN.points * this.multiplier : 0;
    this.score += points;
    this.events.push({ type: 'crown', hit: crown!, points, x, y, s });
  }

  private faultOf({ x, s, target, giant, wagon, snowman }: Aim): Fault | null {
    if (target || giant !== null || wagon !== null || snowman) return null;
    const { reach } = this.rules;
    let nearest = Infinity;
    let fault: Fault | null = null;
    // The one meant may be right under the sleigh: whoever throws there is far too late.
    for (const { target: chimney } of this.course.targetsUpTo(this.s + 250).slice(Math.max(0, this.nextTarget - 1))) {
      if (this.promised.has(chimney!.id)) continue;
      const across = (x - xOf(chimney!, this.s)) / reach.x;
      const along = (s - chimney!.s) / reach.s;
      // A throw that comes late is late by up to the whole way that a present flies.
      const off = along > 0 ? along * 0.5 : along;
      const distance = Math.hypot(across, off);
      // Far from every chimney nobody can say what was meant.
      if (Math.abs(across) > 4 || Math.abs(off) > 5 || distance > nearest) continue;
      nearest = distance;
      fault = Math.abs(across) > Math.abs(off) ? (across < 0 ? 'left' : 'right') : along < 0 ? 'early' : 'late';
    }
    return fault;
  }

  private movePresents(dt: number): void {
    for (let i = this.presents.length - 1; i >= 0; i--) {
      const present = this.presents[i]!;
      const { from, to, fallTime } = present;
      present.age += dt;
      const t = present.age / fallTime;
      if (present.forGiant) {
        // He moves as fast as the sleigh, so the way there is measured from the sleigh.
        const { giant } = this;
        present.s = this.s + giant!.ahead * t;
        present.y = from.y + (HEART_Y - from.y) * t + Math.sin(t * Math.PI) * 3;
        if (t >= 1) {
          this.presents.splice(i, 1);
          this.arriveAtGiant(present);
        }
        continue;
      }
      if (present.crown !== null) {
        present.x = from.x + (to.x - from.x) * t;
        present.s = from.s + (to.s - from.s) * t;
        present.y = from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 4;
        if (t >= 1) {
          this.presents.splice(i, 1);
          this.arriveAtCrown(present);
        }
        continue;
      }
      // The chimney may be drifting meanwhile.
      if (present.target?.drift) to.x = xOf(present.target, this.s);
      present.x = from.x + (to.x - from.x) * t;
      present.s = from.s + (to.s - from.s) * t;
      present.y = from.y + (to.y - from.y) * t * t;
      if (present.target || present.wagon || present.snowman ? t >= 1 : present.y <= 0.3) {
        this.presents.splice(i, 1);
        if (present.snowman) this.befriend(present.snowman);
        else if (present.wagon) this.loadExpress(present);
        else if (present.target && present.helping > 1) this.serve(present.target, present.helping);
        else if (present.target) this.deliver(present.target, present.perfect);
        else if (this.rules.steered) this.events.push({ type: 'wasted', x: present.x, y: present.y, s: present.s, fault: null, free: true });
        else {
          this.row.miss();
          if (present.fault) this.mishaps.faults[present.fault] = (this.mishaps.faults[present.fault] ?? 0) + 1;
          this.events.push({ type: 'wasted', x: present.x, y: present.y, s: present.s, fault: present.fault });
        }
      }
    }
  }

  private arriveAtGiant({ x, y, s }: Present): void {
    const giant = this.giant!;
    if (giant.warm) return;
    if (!giant.reached(x)) {
      if (!this.rules.steered) this.row.miss();
      this.events.push({ type: 'wasted', x, y, s, fault: null, free: this.rules.steered });
      return;
    }
    this.row.deliver();
    this.delivered++;
    const points = 200 * this.multiplier;
    this.score += points;
    const last = giant.give();
    this.events.push({ type: 'heart', warmth: giant.warmth, points, x: giant.x(), y: HEART_Y, s });
    if (last) {
      this.finish = this.s + 230;
      this.snowballs.length = 0;
      this.events.push({ type: 'warm' });
    }
  }

  private deliver(target: Target, perfect: boolean): void {
    this.row.deliver();
    this.delivered++;
    if (perfect) this.perfects++;
    if (target.gold) this.golds++;
    if (target.drift) this.adrift++;
    this.deliveredIds.add(target.id);
    const points = (100 + (perfect && !this.rules.noBonus ? 50 : 0)) * (target.gold ? this.goldWorth : 1) * this.multiplier;
    this.score += points;
    if (this.dawn) this.shift(this.dawn.worthOf(this.s, perfect, target.gold));
    this.events.push({ type: 'delivered', target, x: xOf(target, this.s), points, perfect, combo: this.row.count });
    this.strike(target, true);
  }

  /** The second and the third one are for fun and for points: no star and no row depends on them. */
  private serve(target: Target, count: number): void {
    const isFull = count === FEAST.presents;
    if (isFull) this.feasts++;
    const points = (isFull ? 200 : 100) * this.multiplier;
    this.score += points;
    if (isFull) this.shift(DAWN.treat);
    this.events.push({ type: 'feast', target, x: xOf(target, this.s), count, isFull, points });
  }

  /** He only wanted to play. Counts like a daring moment, not like a chimney. */
  private befriend(snowman: Hazard): void {
    this.friends.add(snowman.id);
    const points = FRIEND * this.multiplier;
    this.score += points;
    this.shift(DAWN.treat);
    this.events.push({ type: 'friend', snowman, points });
    this.row.lift();
  }

  /** Seconds that push the dawn away, or bring it closer. */
  private shift(seconds: number): void {
    if (this.dawn) this.events.push({ type: 'time', seconds: this.dawn.add(seconds) });
  }

  private lose(): void {
    this.phase = 'lost';
    this.events.push({ type: 'lost' });
  }

  /** Every present strikes the clock; a second without one goes by quietly. */
  private strike(target: Target, hit: boolean): void {
    const left = this.course.strokeOf(target);
    if (!left) return;
    if (hit) this.strokes++;
    const points = hit && this.strokes === COUNTDOWN.length ? FULL_COUNT : 0;
    this.score += points;
    this.events.push({ type: 'stroke', left, hit, points, x: target.x, s: target.s });
  }

  private loadExpress({ wagon, x, y, s }: Present): void {
    const express = this.express!;
    // The train may have started its next trip in the meantime.
    if (wagon!.trip !== express.trip) return;
    this.row.deliver();
    this.loaded++;
    const full = express.load(wagon!.index);
    const points = 200 * this.multiplier;
    this.score += points;
    this.events.push({ type: 'loaded', points, count: express.loaded.size, x, y, s });
    if (!full) return;
    this.fullTrains++;
    // Whoever leaves the chimneys at x5 gives up more, so the train has to pay more too.
    const whole = FULL_TRAIN * this.multiplier;
    this.score += whole;
    this.events.push({ type: 'express', points: whole });
  }

  /** Beside the train nobody can throw at the chimneys too: those that go by meanwhile cost nothing. */
  private get atExpress(): boolean {
    return this.express !== null && this.x > EXPRESS_X - 3 && Math.abs(this.express.car(WAGONS[1]).s - this.s) < 60;
  }

  private passTargets(): void {
    const houses = this.course.targetsUpTo(this.s + 250);
    for (let house = houses[this.nextTarget]; house && house.s < this.s; house = houses[this.nextTarget]) {
      const target = house.target!;
      this.nextTarget++;
      this.passed++;
      if (!this.promised.has(target.id)) {
        if (!this.atExpress) this.row.miss();
        this.events.push({ type: 'passed', target });
        this.strike(target, false);
        // A throw after the chimney before it was meant for this one, however early it came.
        const since = house.s - (houses[this.nextTarget - 2]?.s ?? 0);
        if (this.s - this.lastThrow > Math.max(UNTRIED, since)) this.mishaps.skipped++;
      }
    }
  }

  private *nearby(): Generator<ReturnType<Course['chunk']>> {
    const index = Math.floor(this.s / CHUNK);
    yield this.course.chunk(Math.max(0, index - 1));
    if (index > 0) yield this.course.chunk(index);
    yield this.course.chunk(index + 1);
  }

  /** With the last heart nobody is led into danger. */
  get showsDares(): boolean {
    return !this.rules.calm && this.hearts > 1;
  }

  private collectDares({ dares }: ReturnType<Course['chunk']>): void {
    for (const { id, stars } of dares) {
      const taken = this.dared.get(id) ?? new Set<number>();
      for (const star of stars) {
        if (taken.has(star.id) || Math.hypot(star.x - this.x, star.y - this.y, star.s - this.s) > 2.2) continue;
        this.dared.set(id, taken.add(star.id));
        this.score += 20;
        this.events.push({ type: 'dared', star, count: taken.size });
        if (taken.size < stars.length) continue;
        this.dares++;
        this.shift(DAWN.trail);
        this.row.jump();
        const points = DARE.points * this.multiplier;
        this.score += points;
        this.events.push({ type: 'dare', points, multiplier: this.multiplier });
      }
    }
  }

  private collect(dt: number): void {
    const pull = this.magnet > 0 || this.comet > 0;
    for (const chunk of this.nearby()) {
      if (this.showsDares) this.collectDares(chunk);
      for (const star of chunk.stars) {
        if (this.takenStars.has(star.id) || Math.abs(star.s - this.s) > 20) continue;
        const distance = Math.hypot(star.x - this.x, star.y - this.y, star.s - this.s);
        if (pull && distance < 15) {
          const rate = 1 - Math.exp(-9 * dt);
          star.x += (this.x - star.x) * rate;
          star.y += (this.y - star.y) * rate;
          star.s += (this.s + 1 - star.s) * rate;
        }
        if (distance > 2.2) continue;
        this.takenStars.add(star.id);
        this.stars++;
        this.score += 10;
        this.starStreak = this.time - this.lastStarAt < 0.6 ? this.starStreak + 1 : 0;
        this.lastStarAt = this.time;
        this.events.push({ type: 'star', star, streak: this.starStreak });
      }
      for (const wreath of chunk.wreaths) {
        if (wreath.s > this.s || this.pastWreaths.has(wreath.id)) continue;
        const through = Math.hypot(wreath.x - this.x, wreath.y - this.y) < WREATH_REACH;
        this.pastWreaths.set(wreath.id, through);
        if (!through) {
          this.wreathStreak = 0;
          this.events.push({ type: 'wreath-missed', wreath });
          continue;
        }
        this.wreaths++;
        this.wreathStreak++;
        this.bestWreaths = Math.max(this.bestWreaths, this.wreathStreak);
        const points = 50 * Math.min(5, this.wreathStreak);
        this.score += points;
        this.events.push({ type: 'wreath', wreath, streak: this.wreathStreak, points });
      }
      for (const pickup of chunk.pickups) {
        if (this.takenPickups.has(pickup.id)) continue;
        if (Math.hypot(pickup.x - this.x, pickup.y - this.y, pickup.s - this.s) > 2.8) continue;
        this.takenPickups.add(pickup.id);
        this.events.push({ type: 'pickup', pickup, healed: this.use(pickup.kind) });
      }
    }
  }

  private chaseMagpie(): void {
    const { theft, s, plan } = this;
    if (plan && s > plan.from) {
      plan.step();
      if (plan.done) [this.theft, this.plan] = [plan.theft, null];
    }
    if (!theft || s < theft.from) return;
    if (!this.chasing) {
      this.chasing = true;
      this.events.push({ type: 'magpie' });
    }
    const caught = (): number => theft.loot.filter(({ id }) => this.caughtLoot.has(id)).length;
    for (const loot of theft.loot) {
      if (this.caughtLoot.has(loot.id) || Math.hypot(loot.x - this.x, loot.y - this.y, loot.s - s) > CATCH_REACH) continue;
      this.caughtLoot.add(loot.id);
      const points = 150;
      this.score += points;
      this.shift(DAWN.loot);
      this.events.push({ type: 'caught', loot, count: caught(), points });
    }
    if (s < theft.to) return;
    this.chasing = false;
    const count = caught();
    const points = count === theft.loot.length ? ALL_LOOT : 0;
    this.score += points;
    this.events.push({ type: 'magpie-gone', count, all: theft.loot.length, points });
    this.theft = null;
    this.plan = new TheftPlan(this.course, theft.visit + 1);
  }

  /** Returns true when cocoa gave a heart back. With full hearts it is worth points instead. */
  private use(kind: PickupKind): boolean {
    if (kind === 'magnet') this.magnet = MAGNET_TIME;
    if (kind === 'comet') this.comet = COMET_TIME;
    if (kind !== 'cocoa') return false;
    if (this.dawn) {
      this.shift(DAWN.cocoa);
      return true;
    }
    if (this.hearts < this.rules.hearts) {
      this.hearts++;
      return true;
    }
    this.score += 150;
    return false;
  }

  private moveSnowballs(dt: number): void {
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const ball = this.snowballs[i]!;
      ball.vy -= SNOWBALL_GRAVITY * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.s += ball.vs * dt;
      if (Math.hypot(ball.x - this.x, ball.y - this.y, ball.s - this.s) < BODY + 0.7) {
        this.snowballs.splice(i, 1);
        this.hit(ball, 'snowball');
      } else if (ball.y < 0 || ball.s < this.s - 15) {
        this.snowballs.splice(i, 1);
      }
    }
  }

  private checkHazards(): void {
    for (const chunk of this.nearby()) {
      for (const hazard of chunk.hazards) {
        if (this.smashedHazards.has(hazard.id) || (this.rules.calm && isForBigOnes(hazard))) continue;
        const ahead = hazard.s - this.s;
        if (hazard.kind === 'snowman') this.maybeThrowSnowball(hazard, ahead);
        if (Math.abs(ahead) > 6) {
          if (ahead < -6 && this.closest.has(hazard.id)) this.rewardClose(hazard);
          continue;
        }
        const distance = Math.min(...hazardShapes(hazard, this.time).map((shape) => distanceTo(shape, this.x, this.y, this.s))) - BODY;
        if (distance > 0) {
          this.closest.set(hazard.id, Math.min(distance, this.closest.get(hazard.id) ?? Infinity));
        } else if (this.comet > 0) {
          this.smashedHazards.add(hazard.id);
          this.closest.delete(hazard.id);
          this.score += 50;
          this.events.push({ type: 'smashed', hazard });
        } else {
          this.closest.set(hazard.id, Infinity);
          this.hit({ x: this.x, y: this.y, s: this.s }, hazard.kind);
        }
      }
    }
  }

  private rewardClose({ id, kind }: Hazard): void {
    const distance = this.closest.get(id)!;
    this.closest.delete(id);
    if (distance < 1.1 && this.safe === 0) {
      this.row.lift();
      const points = CLOSE * this.multiplier;
      this.score += points;
      this.closeCalls++;
      this.closeTo[kind] = (this.closeTo[kind] ?? 0) + 1;
      this.events.push({ type: 'close', points });
    }
  }

  private maybeThrowSnowball(hazard: Hazard, ahead: number): void {
    if (ahead > 62 || ahead < 40 || this.thrown.has(hazard.id)) return;
    this.thrown.add(hazard.id);
    // Aims at where the sleigh will be if it does not turn.
    const from = { x: hazard.x, y: 3.4, s: hazard.s };
    const time = ahead / (this.speed + 16);
    const ball: Snowball = {
      id: this.nextId++,
      ...from,
      vx: (clamp(this.x + this.vx * 0.3, -HALF_WIDTH, HALF_WIDTH) - from.x) / time,
      vy: (this.y - from.y) / time + 4.5 * time,
      vs: -16,
    };
    this.snowballs.push(ball);
    this.events.push({ type: 'snowball', ball });
  }

  private hit(at: { x: number; y: number; s: number }, by: HazardKind | 'snowball'): void {
    if (this.safe > 0 || this.comet > 0 || this.phase !== 'flying') return;
    this.hits++;
    this.mishaps.hits[by] = (this.mishaps.hits[by] ?? 0) + 1;
    if (this.dawn) this.shift(-DAWN.hit);
    else this.hearts--;
    this.safe = SAFE_TIME;
    this.row.hit();
    this.events.push({ type: 'hit', hearts: this.hearts, x: at.x, y: at.y, s: at.s });
    if (this.hearts <= 0) {
      this.lose();
    }
  }
}
