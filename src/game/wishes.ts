import { FEAST } from './course';
import { WAGONS } from './express';
import type { Flight } from './flight';
import type { HazardKind } from './nights';

const closeTo = (kind: HazardKind) => (flight: Flight): number => flight.closeTo[kind] ?? 0;

/** What a wish asks for. The values come from one flight that reaches the tree. */
const MEASURES = {
  /** Presents in a row. */
  row: (flight: Flight) => flight.row.best,
  perfects: (flight: Flight) => flight.perfects,
  stars: (flight: Flight) => flight.stars,
  golds: (flight: Flight) => flight.golds,
  /** Snowmen who have got a present. */
  friends: (flight: Flight) => flight.friends.size,
  /** Buoys with their lamp on. */
  buoys: (flight: Flight) => flight.lit.size,
  /** Giant jellies that have thrown the sleigh up. */
  jellies: (flight: Flight) => flight.bounced.size,
  /** Presents for islands that drift. */
  drifts: (flight: Flight) => flight.adrift,
  /** Houses that have caught three presents. */
  feasts: (flight: Flight) => flight.feasts,
  trains: (flight: Flight) => flight.fullTrains,
  wreaths: (flight: Flight) => flight.bestWreaths,
  close: (flight: Flight) => flight.closeCalls,
  /** Stolen presents taken back from the magpie. */
  saved: (flight: Flight) => flight.caughtLoot.size,
  /** Close calls with what only this land has. */
  thunder: closeTo('thunder'),
  rockets: closeTo('rocket'),
  /** Seconds of the countdown to midnight that had their present. */
  strokes: (flight: Flight) => flight.strokes,
  /** Arrives with every heart. Cocoa can put it right again. */
  whole: (flight: Flight) => (flight.hearts >= flight.rules.hearts ? 1 : 0),
  /** Hits that are still allowed. */
  unhurt: (flight: Flight) => (flight.hits === 0 ? 1 : 0),
} satisfies Record<string, (flight: Flight) => number>;

export type Measure = keyof typeof MEASURES;

export interface Wish {
  from: string;
  text: string;
  measure: Measure;
  goal: number;
}

/** Three letters for every night, by its id. They come from children who live there. */
export const WISHES: Record<string, readonly [Wish, Wish, Wish]> = {
  hollow: [
    { from: 'Mia, 6', text: 'Deliver 10 presents in a row.', measure: 'row', goal: 10 },
    { from: 'Ben, 8', text: 'Hit 8 chimneys right in the middle.', measure: 'perfects', goal: 8 },
    { from: 'Zosia, 5', text: 'Fill all open cars of the express.', measure: 'trains', goal: 1 },
  ],
  pines: [
    { from: 'Oskar, 7', text: 'Fly past the snowmen without a hit.', measure: 'unhurt', goal: 1 },
    { from: 'Lena, 6', text: 'Deliver 20 presents in a row.', measure: 'row', goal: 20 },
    { from: 'Hugo, 9', text: 'Give a present to 2 snowmen.', measure: 'friends', goal: 2 },
  ],
  harbour: [
    { from: 'Nora, 8', text: 'Light 4 buoys, so the ships find home.', measure: 'buoys', goal: 4 },
    { from: 'Finn, 5', text: 'Fly through 5 wreaths in a row.', measure: 'wreaths', goal: 5 },
    { from: 'Ida, 7', text: 'Come through the fog without a hit.', measure: 'unhurt', goal: 1 },
  ],
  peaks: [
    { from: 'Tomek, 9', text: 'Collect 200 stars.', measure: 'stars', goal: 200 },
    { from: 'Emma, 6', text: 'Fill all open cars of the express.', measure: 'trains', goal: 1 },
    { from: 'Luis, 8', text: 'Fly under the ice without a hit.', measure: 'unhurt', goal: 1 },
  ],
  city: [
    { from: 'Amira, 7', text: 'Fly very close to 3 obstacles.', measure: 'close', goal: 3 },
    { from: 'Leo, 6', text: 'Save 5 presents from the magpie.', measure: 'saved', goal: 5 },
    { from: 'Yuki, 8', text: 'Fill the express twice.', measure: 'trains', goal: 2 },
  ],
  blizzard: [
    { from: 'Noah, 7', text: 'Hit 15 chimneys right in the middle.', measure: 'perfects', goal: 15 },
    { from: 'Hania, 5', text: 'Collect 150 stars in the storm.', measure: 'stars', goal: 150 },
    { from: 'The Snow Giant', text: 'Warm my heart without a single hit.', measure: 'unhurt', goal: 1 },
  ],
  candy: [
    { from: 'Pola, 6', text: 'Reach all 10 golden chimneys.', measure: 'golds', goal: 10 },
    { from: 'Max, 8', text: 'Fly through 6 wreaths in a row.', measure: 'wreaths', goal: 6 },
    { from: 'Ella, 9', text: 'Jump on 3 giant jellies.', measure: 'jellies', goal: 3 },
  ],
  clouds: [
    { from: 'Kai, 7', text: 'Come home with every heart.', measure: 'whole', goal: 1 },
    { from: 'Sara, 8', text: 'Fly very close to 2 thunderclouds.', measure: 'thunder', goal: 2 },
    { from: 'Igor, 6', text: 'Bring presents to 10 islands that drift.', measure: 'drifts', goal: 10 },
  ],
  newyear: [
    { from: 'Iga, 9', text: 'A present for each of the last 10 seconds.', measure: 'strokes', goal: 10 },
    { from: 'Grandpa Joe', text: 'Reach all 11 golden chimneys.', measure: 'golds', goal: 11 },
    { from: 'The Snow Giant', text: 'Fly very close to 2 rockets.', measure: 'rockets', goal: 2 },
  ],
  pole: [
    { from: 'Elf Pim', text: 'Fill the express twice. We work all year for this!', measure: 'trains', goal: 2 },
    { from: 'Elf Juna', text: 'Three presents each for 5 houses. We are many!', measure: 'feasts', goal: 5 },
    { from: 'Mrs. Claus', text: 'Hit 30 chimneys right in the middle.', measure: 'perfects', goal: 30 },
  ],
};

export const WISH_COUNT = Object.values(WISHES).flat().length;

export const wishesOf = (nightId: string): readonly Wish[] => WISHES[nightId] ?? [];

/** How far a flight has come, never more than the goal. */
export const progressOf = (wish: Wish, flight: Flight): number => Math.min(wish.goal, MEASURES[wish.measure](flight));

/** Reached for good, even while the flight goes on. */
export const isSure = (wish: Wish, flight: Flight): boolean => !AT_HOME.has(wish.measure) && progressOf(wish, flight) === wish.goal;

/** Only the landing decides about these. */
const AT_HOME: ReadonlySet<Measure> = new Set<Measure>(['unhurt', 'whole']);

/** How much more of something a flight can reach at most. */
const LEFT: Record<Measure, (flight: Flight) => number> = {
  // The giant's heart and the train make a row longer too.
  row: (flight) => flight.presentCount - flight.course.targetCount + chimneysLeft(flight).length + (flight.express ? (flight.express.fillable(flight.s) + 1) * WAGONS.length : 0),
  perfects: (flight) => chimneysLeft(flight).length,
  golds: (flight) => chimneysLeft(flight).filter(({ target }) => target!.gold).length,
  friends: (flight) => hazardsLeft(flight, 'snowman'),
  buoys: (flight) => ahead(flight.course.spots.filter(({ id }) => !flight.lit.has(id)).map(({ s }) => s), flight.s - PASSED),
  jellies: (flight) => ahead(flight.course.spots.filter(({ id }) => !flight.bounced.has(id)).map(({ s }) => s), flight.s - PASSED),
  drifts: (flight) => chimneysLeft(flight).filter(({ target }) => target!.drift).length,
  feasts: (flight) => flight.course.targetsUpTo(Infinity).filter(({ target }) => target!.feast && target!.s > flight.s - FEAST.reach).length,
  // With a magnet stars come from behind too.
  stars: (flight) => ahead(flight.course.content.stars, flight.s - 16),
  trains: (flight) => flight.express?.fillable(flight.s) ?? 0,
  wreaths: (flight) => flight.course.wreathCount - flight.pastWreaths.size,
  saved: (flight) => flight.lootAhead,
  close: (flight) => ahead(flight.course.content.hazards.map(({ s }) => s), flight.s - PASSED),
  thunder: (flight) => hazardsLeft(flight, 'thunder'),
  rockets: (flight) => hazardsLeft(flight, 'rocket'),
  strokes: (flight) => chimneysLeft(flight).filter(({ target }) => flight.course.strokeOf(target!)).length,
  whole: (flight) => (flight.rules.hearts - flight.hearts <= ahead(flight.course.content.cocoa, flight.s - PASSED) ? 1 : 0),
  unhurt: () => 0,
};

/** Metres behind something where the flight has done with it. */
const PASSED = 8;

const ahead = (places: readonly number[], from: number): number => places.reduce((count, s) => count + Number(s > from), 0);

const hazardsLeft = (flight: Flight, kind: HazardKind): number => ahead(flight.course.content.hazards.filter((hazard) => hazard.kind === kind).map(({ s }) => s), flight.s - PASSED);

/** Marked chimneys that are still ahead, or that a present in the air may reach. */
const chimneysLeft = (flight: Flight) =>
  flight.course.targetsUpTo(Infinity).filter(({ target }) => !flight.deliveredIds.has(target!.id) && (target!.s > flight.s || flight.presents.some((present) => present.target === target)));

/** What a row goes on from; everything else goes on from what the flight has. */
const NOW: Partial<Record<Measure, (flight: Flight) => number>> = { row: (flight) => flight.row.count, wreaths: (flight) => flight.wreathStreak };

/** Cannot come true on this flight any more. Says so only when nothing that is still ahead could change it. */
export const isLost = (wish: Wish, flight: Flight): boolean => {
  const { measure, goal } = wish;
  const has = progressOf(wish, flight);
  return has < goal && (NOW[measure]?.(flight) ?? has) + LEFT[measure](flight) < goal;
};

/** Numbers of the wishes a flight has granted so far. Coming home without a hit takes coming home. */
export const granted = (nightId: string, flight: Flight): number[] =>
  wishesOf(nightId).flatMap((wish, i) => (isSure(wish, flight) || (flight.phase === 'arrived' && progressOf(wish, flight) === wish.goal) ? [i] : []));
