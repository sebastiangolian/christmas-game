import type { Flight } from './flight';
import type { HazardKind } from './nights';

const closeTo = (kind: HazardKind) => (flight: Flight): number => flight.closeTo[kind] ?? 0;

/** What a wish asks for. The values come from one flight that reaches the tree. */
const MEASURES = {
  /** Presents in a row. */
  row: (flight: Flight) => flight.bestCombo,
  perfects: (flight: Flight) => flight.perfects,
  stars: (flight: Flight) => flight.stars,
  golds: (flight: Flight) => flight.golds,
  trains: (flight: Flight) => flight.fullTrains,
  wreaths: (flight: Flight) => flight.bestWreaths,
  close: (flight: Flight) => flight.closeCalls,
  /** Stolen presents taken back from the magpie. */
  saved: (flight: Flight) => flight.caughtLoot.size,
  /** Close calls with what only this land has. */
  thunder: closeTo('thunder'),
  rockets: closeTo('rocket'),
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
    { from: 'Hugo, 9', text: 'Reach all 7 golden chimneys.', measure: 'golds', goal: 7 },
  ],
  harbour: [
    { from: 'Nora, 8', text: 'Hit 15 chimneys right in the middle.', measure: 'perfects', goal: 15 },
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
    { from: 'The Snow Giant', text: 'Come and see me without a hit.', measure: 'unhurt', goal: 1 },
  ],
  candy: [
    { from: 'Pola, 6', text: 'Reach all 8 golden chimneys.', measure: 'golds', goal: 8 },
    { from: 'Max, 8', text: 'Fly through 6 wreaths in a row.', measure: 'wreaths', goal: 6 },
    { from: 'Ella, 9', text: 'Hit 25 chimneys right in the middle.', measure: 'perfects', goal: 25 },
  ],
  clouds: [
    { from: 'Kai, 7', text: 'Come home with every heart.', measure: 'whole', goal: 1 },
    { from: 'Sara, 8', text: 'Fly very close to 2 thunderclouds.', measure: 'thunder', goal: 2 },
    { from: 'Igor, 6', text: 'Collect 220 stars.', measure: 'stars', goal: 220 },
  ],
  newyear: [
    { from: 'Iga, 9', text: 'Deliver 30 presents in a row.', measure: 'row', goal: 30 },
    { from: 'Grandpa Joe', text: 'Reach all 9 golden chimneys.', measure: 'golds', goal: 9 },
    { from: 'The Snow Giant', text: 'Fly very close to 2 rockets.', measure: 'rockets', goal: 2 },
  ],
  pole: [
    { from: 'Elf Pim', text: 'Fill the express twice. We work all year for this!', measure: 'trains', goal: 2 },
    { from: 'Elf Juna', text: 'Fly through 8 wreaths in a row.', measure: 'wreaths', goal: 8 },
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

/** Cannot come true on this flight any more. Says so only when nothing that is still ahead could change it. */
export const isLost = (wish: Wish, flight: Flight): boolean => {
  const { measure, goal } = wish;
  if (progressOf(wish, flight) >= goal) return false;
  if (measure === 'unhurt') return true;
  // Presents in the air may still arrive, and the train takes some too.
  const ahead = flight.presentCount - flight.passed + flight.presents.length;
  if (measure === 'row') return flight.combo + ahead + (flight.express ? 6 : 0) < goal;
  if (measure === 'perfects') return flight.perfects + ahead < goal;
  if (measure === 'golds') {
    const golden = flight.course.targetsUpTo(Infinity).filter(({ target }) => target!.gold && !flight.deliveredIds.has(target!.id));
    return flight.golds + golden.filter(({ target }) => target!.s > flight.s || flight.presents.some((present) => present.target === target)).length < goal;
  }
  return false;
};

/** Numbers of the wishes a flight has granted so far. Coming home without a hit takes coming home. */
export const granted = (nightId: string, flight: Flight): number[] =>
  wishesOf(nightId).flatMap((wish, i) => (isSure(wish, flight) || (flight.phase === 'arrived' && progressOf(wish, flight) === wish.goal) ? [i] : []));
