import { Course, isMiddle, type Chunk } from './course';
import { Flight, type Controls } from './flight';
import type { FlightEvent } from './events';
import { NIGHTS, rhythmFor, type HazardKind, type Land, type Night } from './nights';
import { RATING_STEPS } from './rating';
import { RULES } from './rules';

/** Metres of a race of two: about a minute. */
const LENGTH = 1700;

/** Whoever wins so many races wins the match. */
export const MATCH = 2;

/** Two sleighs next to each other in the middle do not fly through one another. */
export const LANE = 1.4;
/** A high multiplier pays the leader for leading, and the race would be over at half of the way. */
const MOST = 2;
/** Whoever is behind by more than a tenth gets twice as much for a golden chimney. */
const BEHIND = 0.9;
const GOLD = { usual: 3, behind: 6 };

/** What fits on one half of the valley. An arch or a plane needs all of it. */
const NARROW: ReadonlySet<HazardKind> = new Set(['cloud', 'balloon', 'pine', 'tower', 'snowman', 'lollipop', 'geyser', 'thunder', 'rocket']);

/** Lands for a race of two: those where at least two kinds of dangers fit. */
export const DUEL_LANDS: readonly Night[] = NIGHTS.filter(({ giantAt, hazards }) => giantAt === undefined && Object.keys(hazards).filter((kind) => NARROW.has(kind as HazardKind)).length > 1);

/** Two who bring everything together get a faster valley next time, up to this step. */
export const HASTIEST = 10;

/** The course of one player, on the right half. The other one flies over the same, seen in a mirror. `haste`: steps faster and fuller than usual. */
export const duelNight = (land: Land, seed: number, haste = 0): Night => {
  const [faster, closer] = [1 + haste * 0.08, 1 - haste * 0.035];
  const { ending: _, edition: __, earlier: ___, giantAt: ____, magpieAt: _____, ...base } = NIGHTS.find((night) => night.land === land)!;
  const hazards = Object.fromEntries(Object.entries(base.hazards).filter(([kind]) => NARROW.has(kind as HazardKind)));
  return {
    ...base, hazards, id: 'duel', seed, length: LENGTH, duel: true, haste, wind: 0, golds: 0,
    speed: [24 * faster, 29 * faster], gap: [58, 46], hazardGap: [90 * closer, 58 * closer], rhythm: rhythmFor(seed, land),
    curtains: undefined, drifting: undefined, feasts: undefined, jellies: undefined, buoys: undefined, blockers: undefined, countdown: undefined,
    // Hearts do not count here, and the sleighs stay side by side.
    pickups: { magnet: 1 }, pickupChance: 0.25,
  };
};

/** Both halves of the valley, for the picture. */
export class Mirrored extends Course {
  private readonly both = new Map<number, Chunk>();

  override chunk(index: number): Chunk {
    let chunk = this.both.get(index);
    if (!chunk) {
      const half = super.chunk(index);
      const { houses, hazards } = half;
      const across = houses.filter(({ target }) => !target || !isMiddle(target.id)).map((house) => ({ ...house, x: -house.x, facing: -house.facing, target: undefined }) as (typeof houses)[number]);
      chunk = { ...half, houses: [...houses, ...across], hazards: [...hazards, ...hazards.map((hazard) => ({ ...hazard, x: -hazard.x }))] };
      this.both.set(index, chunk);
    }
    return chunk;
  }
}

/** Against each other, or both for the same valley. */
export type Aim = 'against' | 'together';

/** What two have brought together. */
export interface Pair {
  delivered: number;
  targets: number;
  /** Golden chimneys that have got a present from both, and all of them. */
  shared: number;
  golds: number;
  share: number;
  rating: 0 | 1 | 2 | 3;
}

export interface Racer {
  name: string;
  /** Santa throws. */
  gentle: boolean;
}

const SIDES: Record<string, string> = { left: 'right', right: 'left' };

/** Everything that says where something is, on the other side of the valley. */
export const mirrored = <T>(event: T): T => {
  if (typeof event !== 'object' || event === null) return event;
  return Object.fromEntries(Object.entries(event).map(([key, value]) => [key, key === 'x' && typeof value === 'number' ? -value : key === 'fault' ? (SIDES[value as string] ?? value) : typeof value === 'object' && !Array.isArray(value) ? mirrored(value) : value])) as T;
};

/** The same for what a player wants. */
const turned = (controls: Controls): Controls => ({ ...controls, x: -controls.x, goal: controls.goal && { x: -controls.goal.x, y: controls.goal.y } });

/** Two sleighs at once. Each flight takes place on the right half; the first player sees it in a mirror, on the left. */
export class Duel {
  readonly flights: readonly [Flight, Flight];
  /** Golden chimneys in the middle that somebody has got, and who. */
  readonly middles = new Map<number, 0 | 1>();
  /** Together: those that both have found. */
  readonly shared = new Set<number>();
  private readonly golds: number;

  constructor(readonly night: Night, readonly racers: readonly [Racer, Racer], readonly aim: Aim = 'against') {
    const [left, right] = racers.map(({ gentle }) => new Flight(night, night.seed, { ...RULES.classic, most: MOST, reach: gentle ? RULES.gentle.reach : RULES.classic.reach, autoThrow: gentle, noBonus: gentle })) as [Flight, Flight];
    this.flights = [left, right];
    for (const flight of this.flights) flight.beginAt(6);
    this.golds = right.course.targetsUpTo(night.length).filter(({ target }) => isMiddle(target!.id)).length;
  }

  get isOver(): boolean {
    return this.flights.some(({ phase }) => phase !== 'flying');
  }

  /** Every chimney of the valley counts once, and a golden one only when both have found it. */
  get pair(): Pair {
    const { flights, shared: { size: shared }, golds } = this;
    const targets = (flights[1].course.targetCount - golds) * 2 + golds;
    const delivered = flights.reduce((sum, flight) => sum + flight.delivered - flight.golds, 0) + shared;
    const share = delivered / targets;
    return { delivered, targets, shared, golds, share, rating: RATING_STEPS.filter((step) => share >= step).length as Pair['rating'] };
  }

  /** A golden chimney is worth double for this player now. */
  isBehind(player: 0 | 1): boolean {
    return this.aim === 'against' && this.flights[player].score < this.flights[1 - player]!.score * BEHIND;
  }

  /** The one with more points, or nobody. */
  get winner(): 0 | 1 | null {
    const [left, right] = this.flights;
    return left.score === right.score ? null : left.score > right.score ? 0 : 1;
  }

  /** What the players want, as they see it: left is left for both. */
  step(controls: readonly [Controls, Controls], dt: number): void {
    const { flights } = this;
    // Whoever throws first is first; with both at the same moment chance decides, not the place.
    for (const i of [0, 1] as const) flights[i].goldWorth = this.isBehind(i) ? GOLD.behind : GOLD.usual;
    const order = Math.random() < 0.5 ? ([0, 1] as const) : ([1, 0] as const);
    for (const i of order) {
      const flight = flights[i];
      flight.step(i ? controls[1] : turned(controls[0]), dt);
      // A hit costs the multiplier and a moment, but nobody has to stop.
      flight.hearts = flight.rules.hearts;
      if (flight.x < LANE) [flight.x, flight.vx] = [LANE, Math.max(0, flight.vx)];
      if (this.aim === 'against') for (const { target } of flight.presents) if (target && isMiddle(target.id) && !this.middles.has(target.id)) {
        this.middles.set(target.id, i);
        flights[1 - i]!.leave(target);
      }
    }
    // They stay side by side: nobody waits for the slower one.
    const [s, speed] = [Math.max(...flights.map((flight) => flight.s)), Math.max(...flights.map((flight) => flight.speed))];
    for (const flight of flights) if (flight.phase === 'flying') Object.assign(flight, { s, speed });
  }

  /** What has happened, as it is seen: on the left half for the first player. */
  drainEvents(): { player: 0 | 1; event: FlightEvent }[] {
    return this.flights.flatMap((flight, i) => flight.drainEvents().map((event) => {
      if (this.aim === 'together' && event.type === 'delivered' && event.target.gold) {
        const { id } = event.target;
        if (this.middles.has(id)) this.shared.add(id);
        else this.middles.set(id, i as 0 | 1);
      }
      return { player: i as 0 | 1, event: i ? event : mirrored(event) };
    }));
  }

  /** Where a sleigh is seen. */
  placeOf(player: 0 | 1): { x: number; y: number } {
    const { x, y } = this.flights[player];
    return { x: player ? x : -x, y };
  }
}
