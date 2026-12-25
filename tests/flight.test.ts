import { describe, expect, it } from 'vitest';
import { HALF_WIDTH, MAX_Y, MIN_Y } from '../src/game/course';
import { crossing, Flight, STEP } from '../src/game/flight';
import { RULES, type Rules } from '../src/game/rules';
import { HEART_SIZE } from '../src/game/giant';
import { daringNight, ENDLESS, NIGHTS, type Night } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly, still } from './helpers';
import { human, SKILLS, type Skill } from './human';

const calm: Night = { ...NIGHTS[0]!, hazards: { cloud: 1 }, hazardGap: [1e9, 1e9] };

describe('steering', () => {
  it('stays inside the valley', () => {
    const flight = new Flight(calm, 1);
    fly(flight, () => ({ ...still, x: 1, y: 1 }), 3);
    expect(flight.x).toBe(HALF_WIDTH);
    expect(flight.y).toBe(MAX_Y);
    fly(flight, () => ({ ...still, x: -1, y: -1 }), 4);
    expect(flight.x).toBe(-HALF_WIDTH);
    expect(flight.y).toBe(MIN_Y);
  });

  it('flies to a point and settles there', () => {
    const flight = new Flight(calm, 1);
    fly(flight, () => ({ ...still, goal: { x: -9, y: 12 } }), 3);
    expect(flight.x).toBeCloseTo(-9, 1);
    expect(flight.y).toBeCloseTo(12, 1);
  });
});

describe('presents', () => {
  it('land where the ring showed', () => {
    const flight = new Flight(calm, 1);
    const { aim } = flight;
    flight.step({ ...still, throwing: true });
    const present = flight.presents[0]!;
    expect(present.to.s).toBeCloseTo(flight.aim.s, 5);
    expect(Math.abs(present.to.s - aim.s)).toBeLessThan(1);
  });

  it('fall down, also next to a chimney that is higher than the sleigh', () => {
    const city = NIGHTS.find(({ id }) => id === 'city')!;
    const flight = new Flight({ ...city, hazards: calm.hazards, hazardGap: calm.hazardGap }, city.seed);
    const low = { ...still, goal: { x: 0, y: MIN_Y } };
    const high = flight.course.targetsUpTo(4000).find(({ target }) => target!.y > MIN_Y - 0.6)!.target!;
    let count = 0;
    const events = fly(flight, (f) => {
      const throwing = count === 0 && f.s > high.s - 90 && !f.aim.target;
      if (throwing) count++;
      return { ...low, throwing };
    }, 200);
    expect(count).toBe(1);
    expect(events.filter(({ type }) => type === 'wasted')).toHaveLength(1);
    expect(flight.presents).toHaveLength(0);
  });

  it('that miss end the row and cost one step of the multiplier', () => {
    const night = NIGHTS[0]!;
    const flight = new Flight(night, night.seed);
    while (flight.row.count < 10) fly(flight, autopilot, 0.1);
    expect(flight.multiplier).toBe(4);
    while (flight.presents.length || flight.aim.target) fly(flight, () => still, 0.05);
    const events = fly(flight, (now) => ({ ...still, throwing: now.presents.length === 0 && now.row.count > 0 }), 1.4);
    expect(events.map((event) => event.type)).toContain('wasted');
    expect(flight.row.count).toBe(0);
    expect(events).toContainEqual({ type: 'multiplier', value: 3, up: false });
    // Three more bring the step back.
    while (flight.row.count < 3) fly(flight, autopilot, 0.1);
    expect(flight.multiplier).toBeGreaterThanOrEqual(3);
  });

  it('are worth nothing more after a hit', () => {
    const night = NIGHTS[1]!;
    const flight = new Flight(night, night.seed);
    while (flight.row.count < 10) fly(flight, autopilot, 0.1);
    const hazard = Array.from({ length: 20 }, (_, i) => flight.course.chunk(i + 2).hazards).flat().find(({ kind, s }) => kind === 'pine' && s > flight.s + 30)!;
    Object.assign(flight, { x: hazard.x, y: 4, s: hazard.s - 3, safe: 0 });
    const events = fly(flight, () => ({ ...still, goal: { x: hazard.x, y: 4 } }), 0.5);
    expect(events).toContainEqual({ type: 'multiplier', value: 1, up: false });
    expect(flight).toMatchObject({ multiplier: 1, row: { count: 0 } });
  });

  it.each([
    ['early', 0, -9],
    ['late', 0, 9],
    ['left', -5, 0],
    ['right', 5, 0],
    [null, -12, 0],
  ] as const)('that miss say what was wrong: %s', (fault, dx, ds) => {
    const flight = new Flight(calm, 1);
    const target = flight.course.targetsUpTo(400)[0]!.target!;
    let thrown = false;
    const events = fly(flight, ({ aim }) => {
      const throwing = !thrown && aim.s >= target.s + ds;
      thrown ||= throwing;
      return { ...still, goal: { x: target.x + dx, y: 14 }, throwing };
    }, 9);
    expect(events.filter(({ type }) => type === 'wasted')).toMatchObject([{ fault }]);
  });

  it('that come when the sleigh is already over the chimney are late', () => {
    const faults: (string | null)[] = [];
    for (const night of NIGHTS) {
      const quiet = { ...night, hazards: calm.hazards, hazardGap: calm.hazardGap, wind: 0 };
      for (const { target } of new Flight(quiet, night.seed).course.targetsUpTo(900).slice(0, 8)) {
        const flight = new Flight(quiet, night.seed);
        flight.s = target!.s - 60;
        const events = fly(flight, ({ s, presents }) => ({ ...still, goal: { x: target!.x, y: 14 }, throwing: s >= target!.s - 1 && !presents.length }), 5);
        const present = events.flatMap((event) => (event.type === 'throw' ? [event.present] : []))[0]!;
        // By chance it may fall into the next chimney or right next to it.
        if (!present.target && !present.wagon) faults.push(present.fault);
      }
    }
    expect(faults.length).toBeGreaterThan(50);
    expect(faults.filter((fault) => fault === 'late').length / faults.length).toBeGreaterThan(0.85);
  });

  it('are worth more in a row', () => {
    const flight = new Flight(calm, 1);
    const points = fly(flight, autopilot).flatMap((event) =>
      event.type === 'delivered' && !event.target.gold && event.perfect ? [event.points] : [],
    );
    expect(points[0]).toBe(150);
    expect(points.at(-1)).toBe(750);
  });

  it('go to each chimney only once', () => {
    const flight = new Flight(calm, 1);
    fly(flight, (f) => ({ ...autopilot(f), throwing: f.aim.target !== null }));
    expect(flight.delivered).toBe(flight.deliveredIds.size);
    expect(flight.delivered).toBeLessThanOrEqual(flight.course.targetCount);
  });
});

describe('wreaths', () => {
  it('hang where a careful pilot flies anyway', () => {
    for (const night of NIGHTS) {
      const flight = new Flight(night, night.seed);
      expect(flight.course.wreathCount, night.name).toBeGreaterThanOrEqual(6);
      fly(flight, autopilot);
      expect(flight.wreaths, night.name).toBe(flight.course.wreathCount);
      expect(rate(flight).allWreaths, night.name).toBe(true);
    }
  });

  it('are worth more in a row, and a missed one starts again', () => {
    const flight = new Flight(calm, 1);
    const points: number[] = [];
    fly(flight, (f) => ({ ...autopilot(f), goal: { ...autopilot(f).goal!, ...(f.pastWreaths.size === 3 ? { y: 22, x: -16 } : {}) } })).forEach((event) => {
      if (event.type === 'wreath') points.push(event.points);
      if (event.type === 'wreath-missed') points.push(0);
    });
    expect(points.slice(0, 5)).toEqual([50, 100, 150, 0, 50]);
    expect(rate(flight).allWreaths).toBe(false);
  });
});

describe('damage', () => {
  const stormy: Night = { ...NIGHTS[0]!, length: 1e5, hazards: { cloud: 1 }, hazardGap: [20, 20] };
  const intoClouds = (flight: Flight) => {
    const next = [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / 80) + i).hazards).find((h) => h.s > flight.s);
    return { ...still, goal: next ? { x: next.x, y: next.y } : null };
  };

  it('costs one heart at a time and ends the flight at zero', () => {
    const flight = new Flight(stormy, 1);
    const events = fly(flight, intoClouds, 120);
    const hits = events.filter((event) => event.type === 'hit');
    expect(hits.map((event) => event.hearts)).toEqual([2, 1, 0]);
    expect(flight.phase).toBe('lost');
    expect(rate(flight).rating).toBe(0);
  });

  it('does nothing during a comet, clouds burst instead', () => {
    const flight = new Flight(stormy, 1);
    const events = [];
    for (let t = 0; t < 30; t += STEP) {
      flight.comet = 1;
      flight.step(intoClouds(flight));
      events.push(...flight.drainEvents());
    }
    expect(flight.hits).toBe(0);
    expect(events.some((event) => event.type === 'smashed')).toBe(true);
  });
});

describe('snowmen', () => {
  const snowy: Night = { ...NIGHTS[1]!, length: 3000, hazards: { snowman: 1 }, hazardGap: [60, 60], wind: 0 };

  it('bring down a sleigh that does not move, but not one that dodges', () => {
    const lazy = new Flight(snowy, 2);
    fly(lazy, () => still, 60);
    expect(lazy.phase).toBe('lost');
    const careful = new Flight(snowy, 2);
    fly(careful, autopilot);
    expect(careful.phase).toBe('arrived');
  });
});

describe('a careful pilot', () => {
  it.each(NIGHTS)('can earn three stars on $name', (night) => {
    for (const seed of [11, 12, 13, 14, 15, 16]) {
      const flight = new Flight(night, seed);
      fly(flight, autopilot);
      const result = rate(flight);
      expect(flight.phase, `seed ${seed} at ${Math.round(flight.s)} m`).toBe('arrived');
      expect(result.rating, `seed ${seed}: ${result.delivered} of ${result.targets}, ${flight.hits} hits`).toBe(3);
      expect(flight.hits, `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(flight.time).toBeGreaterThan(60);
      expect(flight.time).toBeLessThan(115);
    }
  });

  it.each([75, 120, 144, 240])('has the same chances on a display with %i Hz', (hertz) => {
    for (const night of NIGHTS) {
      const flight = new Flight(night, night.seed);
      fly(flight, autopilot, 200, 1 / hertz);
      expect(flight.phase, night.name).toBe('arrived');
      expect(rate(flight).rating, night.name).toBe(3);
    }
  });

  it('flies the same way in short and in long steps', () => {
    const path = (step: number): number[] => {
      const flight = new Flight(calm, 1);
      fly(flight, (f) => ({ ...still, x: Math.sin(f.time * 2), y: Math.cos(f.time * 3) }), 10, step);
      return [flight.x, flight.y, flight.s / 10];
    };
    const [x, y, s] = path(1 / 60) as [number, number, number];
    const fine = path(1 / 240) as [number, number, number];
    expect(Math.abs(fine[0] - x)).toBeLessThan(0.25);
    expect(Math.abs(fine[1] - y)).toBeLessThan(0.25);
    expect(Math.abs(fine[2] - s)).toBeLessThan(0.15);
  });

  it('gets far into Endless Night', () => {
    const flight = new Flight(ENDLESS, 5);
    fly(flight, autopilot, 240);
    expect(flight.s).toBeGreaterThan(4000);
    expect(flight.passed).toBeGreaterThan(50);
  });
});

describe('the warning about a snowball', () => {
  it('shows where it really passes', () => {
    const snowy: Night = { ...NIGHTS[1]!, length: 3000, hazards: { snowman: 1 }, hazardGap: [60, 60], wind: 0 };
    const flight = new Flight(snowy, 2);
    let warned: { x: number; y: number } | null = null;
    let checked = 0;
    for (let t = 0; t < 60; t += STEP) {
      flight.safe = 1;
      // They aim at the sleigh, so it moves away once it is warned.
      flight.step({ ...still, goal: { x: warned ? -8 : 8, y: 12 } });
      const ball = flight.snowballs[0];
      if (!ball) continue;
      const { eta, x, y } = crossing(ball, flight);
      if (eta > 0.8 && eta < 0.85) warned = { x, y };
      if (warned && eta > 0 && eta < 0.02) {
        expect(Math.hypot(ball.x - warned.x, ball.y - warned.y)).toBeLessThan(0.5);
        checked++;
        warned = null;
      }
    }
    expect(checked).toBeGreaterThan(3);
  });
});

describe('people of different skill', () => {
  /** Twenty flights on the course players get. */
  const flights = (id: string, skill: Skill, rules = RULES.classic) =>
    Array.from({ length: 20 }, (_, i) => {
      const night = NIGHTS.find((item) => item.id === id)!;
      const flight = new Flight(night, night.seed, rules);
      fly(flight, human(skill, i + 1));
      return rate(flight).rating;
    });
  const share = (ratings: number[], least: number): number => ratings.filter((rating) => rating >= least).length / ratings.length;

  it('a child gets through the first two nights', () => {
    for (const id of ['hollow', 'pines']) expect(share(flights(id, SKILLS.child), 1), id).toBeGreaterThanOrEqual(0.9);
  });

  it('a child can see the whole journey with a gentle flight', () => {
    for (const { id } of NIGHTS) expect(share(flights(id, SKILLS.child, RULES.gentle), 1), id).toBeGreaterThanOrEqual(0.6);
  });

  it('a beginner opens every night within a few tries', () => {
    for (const { id } of NIGHTS) expect(share(flights(id, SKILLS.beginner), 1), id).toBeGreaterThanOrEqual(0.6);
  });

  it('a regular player can earn all stars', () => {
    for (const { id } of NIGHTS) expect(share(flights(id, SKILLS.regular), 3), id).toBeGreaterThanOrEqual(0.5);
  });

  it.each(NIGHTS)('a daring flight over $name is hard and fair', (usual) => {
    const night = daringNight(usual);
    const best = new Flight(night, night.seed, RULES.daring);
    fly(best, autopilot);
    // It can be done without a single hit.
    expect(best.hits).toBe(0);
    expect(rate(best).rating).toBe(3);
    const crowns = (skill: Skill) => {
      const ratings = Array.from({ length: 16 }, (_, i) => {
        const flight = new Flight(night, night.seed, RULES.daring);
        fly(flight, human(skill, i + 1));
        return rate(flight).rating;
      });
      return ratings.filter((stars) => stars === 3).length;
    };
    // A crown takes somebody who plays often a few tries, not one and not ten.
    const regular = crowns(SKILLS.regular);
    expect(regular).toBeGreaterThan(5);
    expect(regular).toBeLessThan(15);
    // Two nights at the beginning are within reach of everybody.
    expect(crowns(SKILLS.beginner)).toBeLessThan(['hollow', 'pines'].includes(usual.id) ? 16 : 8);
    // Nobody has seen this course on the usual flight.
    expect(night.seed).not.toBe(usual.seed);
  });

  it('nobody flies through Endless Night forever', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const flight = new Flight(ENDLESS, seed);
      fly(flight, human(SKILLS.regular, seed), 900);
      expect(flight.phase, `seed ${seed}`).toBe('lost');
      expect(flight.s, `seed ${seed}`).toBeGreaterThan(1500);
    }
  });
});

describe('the Snow Giant', () => {
  const blizzard = NIGHTS.find((night) => night.giantAt)!;
  /** A flight that has just met him. */
  const meet = (seed = 3, rules = RULES.classic) => {
    const flight = new Flight(blizzard, seed, rules);
    flight.s = blizzard.giantAt! - 5;
    return flight;
  };

  it('stays until his heart is warm, then the night ends', () => {
    const flight = meet();
    // Nobody throws, and nothing can hurt the sleigh.
    fly(flight, (f) => ((f.safe = 1), still), 60);
    expect(flight.phase).toBe('flying');
    expect(flight.s).toBeGreaterThan(blizzard.length);
    const events = fly(flight, (f) => ((f.safe = 1), autopilot(f)), 60);
    expect(events.filter((event) => event.type === 'heart')).toHaveLength(HEART_SIZE);
    expect(events.filter((event) => event.type === 'warm')).toHaveLength(1);
    expect(flight.phase).toBe('arrived');
  });

  it('is not reached by presents thrown past him', () => {
    const flight = meet();
    const events = fly(flight, (f) => ((f.safe = 1), { ...still, throwing: true, goal: { x: f.giant && f.giant.x(1) > 0 ? -16 : 16, y: 14 } }), 14);
    expect(events.some((event) => event.type === 'wasted')).toBe(true);
    expect(flight.giant!.warmth).toBeLessThan(HEART_SIZE / 2);
  });

  it('always leaves a way through his snowballs', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const flight = meet(seed);
      const events = fly(flight, autopilot, 90);
      expect(flight.phase, `seed ${seed}`).toBe('arrived');
      expect(events.filter((event) => event.type === 'hit').length, `seed ${seed}`).toBeLessThanOrEqual(2);
    }
  });

  it('counts his presents in the rating', () => {
    const flight = new Flight(blizzard, 1);
    expect(flight.presentCount).toBe(flight.course.targetCount + HEART_SIZE);
  });
});

describe('gentle rules', () => {
  it.each([NIGHTS[0]!, NIGHTS.find(({ giantAt }) => giantAt)!])('forgives a press at the wrong moment in $name', (night) => {
    let missed = 0;
    const taps = (flight: Flight, often: boolean) => {
      let step = 0;
      while (flight.phase === 'flying') {
        const controls = autopilot(flight);
        // Not always in front of the giant.
        const goal = flight.giant && step % 400 < 200 ? { x: -controls.goal!.x, y: controls.goal!.y } : controls.goal;
        flight.step({ ...controls, goal, throwing: often && step % 40 === 0 });
        step++;
        for (const { type } of flight.drainEvents()) if (type === 'wasted') missed++;
      }
      return flight;
    };
    const quiet = taps(new Flight(night, night.seed, RULES.gentle), false);
    const without = missed;
    missed = 0;
    const busy = taps(new Flight(night, night.seed, RULES.gentle), true);
    expect(missed).toBeLessThanOrEqual(without);
    expect(busy.row.best).toBe(quiet.row.best);
    expect(busy.delivered).toBe(quiet.delivered);
    expect(busy.score).toBeGreaterThan(quiet.score * 0.75);
  });

  it('gives no extra points for the sure hand of Santa in an evening together', () => {
    const score = (rules: Rules) => {
      const flight = new Flight(NIGHTS[0]!, NIGHTS[0]!.seed, rules);
      fly(flight, autopilot);
      return flight;
    };
    const alone = score(RULES.gentle);
    const together = score({ ...RULES.gentle, noBonus: true });
    expect(together.perfects).toBe(alone.perfects);
    expect(together.score).toBeLessThan(alone.score * 0.8);
  });

  it('give a star to a child who only waves and still reaches the tree', () => {
    const wave = (rules: Rules) => {
      const flight = new Flight(NIGHTS[0]!, NIGHTS[0]!.seed, rules);
      fly(flight, (f) => ({ x: 0, y: 0, goal: { x: Math.sin(f.time * 2.2) * 14, y: 14 + Math.cos(f.time * 1.7) * 6 }, throwing: false }));
      return flight;
    };
    const flight = wave(RULES.gentle);
    expect(flight.phase).toBe('arrived');
    expect(rate(flight).share).toBeLessThan(0.5);
    expect(rate(flight)).toMatchObject({ rating: 1, kind: true });
    // Not for nothing at all, and not on the flights of the others.
    flight.delivered = 0;
    expect(rate(flight).rating).toBe(0);
    expect(rate(Object.assign(wave(RULES.gentle), { rules: RULES.classic })).rating).toBe(0);
  });

  it('throw for the player', () => {
    const flight = new Flight(NIGHTS[0]!, 4, RULES.gentle);
    fly(flight, (f) => ({ ...autopilot(f), throwing: false }));
    expect(rate(flight).rating).toBe(3);
    expect(flight.hearts).toBeGreaterThan(3);
  });
});
