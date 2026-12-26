import { Random } from '../core/random';
import type { PickupKind } from './course';
import type { HouseKind } from './houses';

export type Land = 'hollow' | 'pines' | 'harbour' | 'peaks' | 'city' | 'blizzard' | 'candy' | 'clouds' | 'pole' | 'newyear';
export type HazardKind = 'cloud' | 'balloon' | 'pine' | 'tower' | 'snowman' | 'arch' | 'lollipop' | 'geyser' | 'thunder' | 'geese' | 'jack' | 'plane' | 'rocket' | 'lanternsHigh' | 'lanternsLow' | 'bankHigh' | 'bankLow';

/** A value that changes from the start of a night to its end. */
export type Ramp = readonly [start: number, end: number];

export interface Night {
  id: string;
  name: string;
  /** Picks the course. A night is always the same, so a retry is a chance to learn it. */
  seed: number;
  land: Land;
  /** A longer flight passes through several lands, each `LAND_LENGTH` metres. */
  lands?: readonly Land[];
  /** One line shown on the map. */
  hint: string;
  /** Metres to the Christmas tree at the end. Infinity: the night never ends. */
  length: number;
  /** Metres per second. */
  speed: Ramp;
  /** Metres between marked chimneys. */
  gap: Ramp;
  /** Gaps are longer and shorter in turn, as shares of the usual one: a quick volley and then a square to breathe. */
  rhythm?: readonly number[];
  /** Every land on the way brings the rhythm of its own. */
  changing?: boolean;
  /** Goes up when the course changes. A ghost or a challenge of the old one would fly through the new houses. */
  edition?: number;
  /** What was different in the editions before, the oldest first. Links that people have sent still lead to them. */
  earlier?: readonly Partial<Pick<Night, 'rhythm' | 'curtains' | 'countdown' | 'blockers'>>[];
  /** Metres between hazards. */
  hazardGap: Ramp;
  /** How much closer than usual clouds and balloons float to the good line, metres at the hardest point. */
  daring: number;
  hazards: Partial<Record<HazardKind, number>>;
  houses: Partial<Record<HouseKind, number>>;
  /** The Snow Giant waits after this many metres. The night ends when his heart is warm. */
  giantAt?: number;
  /** For people who know the way: arches close behind one another, a snowman at the beginning, no cocoa before the giant. */
  harsh?: boolean;
  /** Curtains of lanterns across the whole street, or banks of cloud in the sky. The way on is above or below them. */
  curtains?: number;
  /** Share of the marked houses whose island drifts from side to side. */
  drifting?: number;
  /** Share of the marked houses where many live: they catch three presents in a row. */
  feasts?: number;
  /** So many giant jellies wait in the longest gaps: whoever dives onto one is thrown up to the stars. */
  jellies?: number;
  /** So many dark buoys wait in the longest gaps: whoever comes down to one lights it, and the fog lifts. */
  buoys?: number;
  /** So many times something dangerous stands right between two chimneys, in the middle of the way. */
  blockers?: number;
  /** The last chimneys are the last seconds of the year: a way from side to side, and nothing dangerous on it. */
  countdown?: boolean;
  /** The magpie comes with stolen presents after this many metres, on an endless night again and again. */
  magpieAt?: number;
  /** Two sleighs at once: every house stands on the right half or in the middle, and nothing needs the whole valley. */
  /** Together: the first valley is 0, and every step is faster. */
  haste?: number;
  duel?: boolean;
  /** Headline after a night that ends a part of the story. */
  ending?: string;
  /** Share of golden chimneys, chance of a pick-up in 80 metres, and which ones. */
  golds?: number;
  pickupChance?: number;
  pickups?: Partial<Record<PickupKind, number>>;
  /** Strength of side gusts, metres per second. */
  wind: number;
  /** What a daring flight changes besides its pace: a course of its own, chosen because it can be won without a hit. */
  daringly?: Partial<Pick<Night, 'seed' | 'daring' | 'gap'>> & { edition?: number };
}

/** Volleys of three, a gallop, and volleys of four. All of them have about as many chimneys as an even course. */
export const RHYTHMS = { threes: [0.6, 0.6, 1.8], gallop: [0.55, 1.45], fours: [0.6, 0.6, 0.6, 2.2] } as const;

/** Arches and snowmen want a sleigh that has time to turn away. A volley there would only be harder. */
const EVEN: ReadonlySet<Land> = new Set(['pines', 'peaks', 'blizzard']);

/** On a flight through several lands every one keeps its own. */
const RHYTHM_OF: Partial<Record<Land, Night['rhythm']>> = { hollow: RHYTHMS.gallop, harbour: RHYTHMS.threes, city: RHYTHMS.fours, candy: RHYTHMS.threes, pole: RHYTHMS.gallop };

/** The rhythm at a distance. */
export const rhythmAt = (night: Night, s: number): Night['rhythm'] => (night.changing ? RHYTHM_OF[landAt(night, s).land] : night.rhythm);

/** For a course that nobody has chosen by hand: one of the rhythms, or an even one. */
export const rhythmFor = (seed: number, land: Land): Night['rhythm'] => (EVEN.has(land) ? undefined : [undefined, ...Object.values(RHYTHMS)][Random.for(seed, 77).int(0, 3)]);

export const NIGHTS: readonly Night[] = [
  {
    id: 'hollow',
    name: 'Snowy Hollow',
    seed: 21,
    land: 'hollow',
    hint: 'A quiet village and a clear sky.',
    length: 1900,
    speed: [21, 24],
    gap: [80, 56],
    hazardGap: [200, 100],
    daring: 0,
    hazards: { cloud: 3, pine: 1 },
    houses: { cottage: 4, cabin: 1, townhouse: 1, gingerbread: 1 },
    wind: 0,
    daringly: { seed: 56 },
  },
  {
    id: 'pines',
    name: 'Whispering Pines',
    seed: 15,
    land: 'pines',
    hint: 'Tall trees, and snowmen with good aim.',
    length: 2100,
    speed: [23, 26],
    gap: [72, 50],
    hazardGap: [100, 56],
    daring: 0.6,
    hazards: { pine: 4, snowman: 2, cloud: 1 },
    houses: { cabin: 4, lodge: 2 },
    wind: 0,
    daringly: { seed: 37 },
  },
  {
    id: 'harbour',
    name: 'Frozen Harbour',
    seed: 7,
    land: 'harbour',
    hint: 'Fog over the ice. Who lights the buoys?',
    length: 2200,
    speed: [24, 27],
    gap: [66, 46],
    hazardGap: [82, 44],
    daring: 1.4,
    hazards: { balloon: 4, cloud: 2, tower: 1 },
    houses: { cottage: 2, townhouse: 3, cabin: 1 },
    blockers: 3,
    buoys: 5,
    edition: 3,
    earlier: [{}, { blockers: 3 }],
    wind: 1.5,
    daringly: { seed: 73 },
  },
  {
    id: 'peaks',
    name: 'Crystal Peaks',
    seed: 12,
    land: 'peaks',
    hint: 'Ice arches and mountain wind.',
    length: 2300,
    speed: [25, 28],
    gap: [66, 46],
    hazardGap: [76, 40],
    daring: 1.8,
    hazards: { arch: 3, cloud: 2, pine: 2, snowman: 1 },
    houses: { lodge: 3, cabin: 2 },
    blockers: 3,
    edition: 2,
    earlier: [{}],
    wind: 3.5,
    daringly: { seed: 3 },
  },
  {
    id: 'city',
    name: 'Lantern City',
    seed: 10,
    land: 'city',
    hint: 'Lanterns across the street, and a thief.',
    length: 2500,
    speed: [26, 30],
    gap: [54, 40],
    hazardGap: [68, 36],
    daring: 2.1,
    hazards: { tower: 3, balloon: 3, cloud: 2 },
    houses: { townhouse: 3, highrise: 3, gingerbread: 1 },
    magpieAt: 1050,
    curtains: 5,
    edition: 2,
    earlier: [{ curtains: undefined }],
    wind: 1,
    daringly: { seed: 29, edition: 2 },
  },
  {
    id: 'blizzard',
    name: 'The Great Blizzard',
    seed: 9,
    land: 'blizzard',
    hint: 'Somebody enormous is lonely.',
    length: 2300,
    giantAt: 1640,
    ending: 'Christmas morning',
    speed: [26, 30],
    gap: [60, 44],
    hazardGap: [62, 36],
    daring: 2.3,
    hazards: { cloud: 4, snowman: 3, pine: 2, arch: 1 },
    houses: { gingerbread: 3, cottage: 2, lodge: 1 },
    blockers: 3,
    edition: 2,
    earlier: [{}],
    wind: 3,
    daringly: { seed: 18 },
  },
  // The way home, after the storm.
  {
    id: 'candy',
    name: 'Candy Canyon',
    seed: 5,
    land: 'candy',
    hint: 'Hot chocolate geysers and giant jellies.',
    length: 2400,
    speed: [26, 30],
    gap: [58, 42],
    // Three, five, three: before anybody gets used to it there is something else.
    rhythm: [0.6, 0.6, 1.8, 0.6, 0.6, 0.6, 0.6, 2.2, 0.6, 0.6, 1.8],
    blockers: 2,
    jellies: 5,
    edition: 5,
    earlier: [{ rhythm: undefined }, { rhythm: [0.6, 0.6, 1.8] }, {}, { blockers: 2 }],
    hazardGap: [66, 36],
    daring: 2.1,
    hazards: { geyser: 4, lollipop: 4, cloud: 1 },
    houses: { gingerbread: 3, cupcake: 4 },
    magpieAt: 900,
    wind: 1.5,
    // Geysers and lollipops leave more room than chimneys and arches, so the houses come faster.
    daringly: { seed: 1, daring: 3.1, gap: [48, 34], edition: 2 },
  },
  {
    id: 'clouds',
    name: 'Cloud Kingdom',
    seed: 4,
    land: 'clouds',
    hint: 'Islands that drift. Mind the lightning.',
    length: 2450,
    speed: [26, 30],
    gap: [60, 44],
    hazardGap: [66, 36],
    daring: 2,
    hazards: { thunder: 4, geese: 2, balloon: 3, cloud: 1 },
    houses: { cottage: 3, townhouse: 2, lodge: 1, cabin: 1 },
    wind: 2,
    curtains: 4,
    blockers: 2,
    drifting: 0.35,
    edition: 3,
    earlier: [{ curtains: undefined }, {}],
    daringly: { seed: 59, edition: 2 },
  },
  {
    id: 'pole',
    name: 'The North Pole',
    seed: 3,
    land: 'pole',
    hint: 'Home at last. Hundreds of elves are waiting.',
    length: 2600,
    ending: 'Home for Christmas',
    speed: [27, 31],
    gap: [58, 41],
    rhythm: RHYTHMS.gallop,
    feasts: 0.6,
    blockers: 4,
    edition: 4,
    earlier: [{ rhythm: undefined }, { rhythm: [0.6, 1.2, 0.6, 1.6] }, {}],
    hazardGap: [62, 35],
    daring: 2.2,
    hazards: { jack: 4, plane: 3, pine: 2, snowman: 1 },
    houses: { elfhouse: 4, giftbox: 3 },
    magpieAt: 1250,
    wind: 1,
    daringly: { seed: 46 },
  },
  // One more flight, a week later.
  {
    id: 'newyear',
    name: "New Year's Eve",
    seed: 14,
    land: 'newyear',
    hint: 'Ten chimneys for the last ten seconds.',
    length: 2600,
    ending: 'Happy New Year!',
    speed: [27, 31],
    gap: [57, 41],
    rhythm: RHYTHMS.fours,
    countdown: true,
    blockers: 3,
    edition: 4,
    earlier: [{ rhythm: undefined, countdown: undefined }, { countdown: undefined }, {}],
    hazardGap: [62, 35],
    daring: 2.1,
    hazards: { rocket: 6, balloon: 2, tower: 1 },
    houses: { townhouse: 3, highrise: 3, cottage: 2 },
    wind: 1,
    daringly: { seed: 40, edition: 3 },
  },
];

export const ENDLESS: Night = {
  id: 'endless',
  name: 'Endless Night',
  seed: 0,
  land: 'hollow',
  lands: ['hollow', 'pines', 'candy', 'city', 'harbour', 'pole', 'peaks'],
  hint: 'How far can you fly without a break?',
  length: Infinity,
  speed: [23, 44],
  gap: [66, 52],
  hazardGap: [90, 34],
  daring: 2.4,
  // Every land brings its own; see `madeOf`.
  hazards: { cloud: 1 },
  houses: { cottage: 1 },
  magpieAt: 1500,
  wind: 1,
  changing: true,
};

/** What a course is called in links and on the shelf of best flights. */
export const courseId = ({ id, edition }: Night): string => (edition ? `${id}-${edition}` : id);

/** Nights as they were before their houses moved. */
export const EARLIER: readonly Night[] = NIGHTS.flatMap(({ earlier = [], ...night }) => earlier.map((before, i) => ({ ...night, blockers: undefined, drifting: undefined, feasts: undefined, jellies: undefined, buoys: undefined, ...before, edition: i ? i + 1 : undefined })));

/** Where the best flight over the second course of a night is kept. A course that has changed gets a new edition: a ghost of the old one would fly through its houses. */
export const daringCourse = ({ id, daringly }: Night): string => `${id}!${daringly?.edition ?? ''}`;

/** Endless Night begins in another land every time, so its first minute is not always the same. */
export const endlessNight = (seed: number): Night => {
  const lands = ENDLESS.lands!;
  const first = seed % lands.length;
  return { ...ENDLESS, seed, lands: [...lands.slice(first), ...lands.slice(0, first)] };
};

/** The same night for people who know it: faster, closer to everything dangerous, and more of it. */
export const daringNight = (night: Night): Night => {
  const scale = ([start, end]: Ramp, by: number): Ramp => [start * by, end * by];
  const { daring, seed, gap } = { ...night, ...night.daringly };
  return { ...night, rhythm: undefined, blockers: undefined, seed, gap, speed: scale(night.speed, DARING.speed), hazardGap: scale(night.hazardGap, DARING.hazards), harsh: true, daring: daring + DARING.closer, wind: night.wind * 1.3 };
};

/** Whether two daring courses ask for the same. Their houses may be the same without it. */
export const isSameDaring = (a: Night, b: Night): boolean =>
  a.curtains === b.curtains && a.countdown === b.countdown && a.drifting === b.drifting && a.feasts === b.feasts && a.jellies === b.jellies && a.buoys === b.buoys;

const DARING = { speed: 1.18, hazards: 0.7, closer: 0.8 };

/** Endless Night reaches its top difficulty after this many metres. */
const ENDLESS_RAMP = 7000;
/** What is added to the top difficulty on the longest flights. */
const ENDLESS_MORE = 0.15;

/** 0 at the start of a night, 1 at its hardest, and a little more far out in Endless Night. */
export const difficulty = (night: Night, s: number): number => {
  if (Number.isFinite(night.length)) return Math.min(1, Math.max(0, s / night.length));
  // Soon interesting, and then slowly harder: nobody wants to fly for minutes before it begins.
  const usual = 1 - (1 - Math.min(1, Math.max(0, s / ENDLESS_RAMP))) ** 2;
  // Very few come this far. For them it goes on growing, always more slowly.
  return usual + ENDLESS_MORE * (1 - Math.exp(-Math.max(0, s - ENDLESS_RAMP) / 8000));
};

export const ramp = ([start, end]: Ramp, t: number): number => start + (end - start) * t;

/** Seconds until a sleigh that nothing slows down is at a place of a night that ends. */
export const arrival = ({ speed: [start, end], length }: Night, s: number): number =>
  end === start ? s / start : (length / (end - start)) * Math.log(1 + ((end - start) * s) / (length * start));

/** Whole parts of the course, so a part always belongs to one pair of lands. */
export const LAND_LENGTH = 1200;
/** The last metres of a land already look like the next one. */
const LAND_CHANGE = 160;

/** The land at a distance, and how far it has already turned into the next one (0..1). */
export const landAt = (night: Night, s: number): { land: Land; next: Land; mix: number } => {
  const { lands, land } = night;
  if (!lands) return { land, next: land, mix: 0 };
  const index = Math.max(0, Math.floor(s / LAND_LENGTH));
  const left = (index + 1) * LAND_LENGTH - s;
  return {
    land: lands[index % lands.length]!,
    next: lands[(index + 1) % lands.length]!,
    mix: Math.min(1, Math.max(0, 1 - left / LAND_CHANGE)),
  };
};

/** Houses and obstacles at a distance. A flight through several lands meets those of the night of each land. */
export const madeOf = (night: Night, s: number): Pick<Night, 'houses' | 'hazards'> =>
  night.lands ? NIGHTS.find(({ land }) => land === landAt(night, s).land)! : night;
