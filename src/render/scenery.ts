import { clamp, lerp, noise1, smoothstep } from '../core/math';
import { Random } from '../core/random';
import { CHUNK, ROW, type Chunk } from '../game/course';
import { HOUSES, type HouseKind } from '../game/houses';
import { landAt, madeOf, type Land, type Night } from '../game/nights';
import { LANDS, type PropKind } from './lands';
import { propVariants } from './models/props';
import { hasTrack, onTrack, trackEnd, trackX, trackY } from '../game/track';

export interface Placed {
  x: number;
  s: number;
  turn: number;
  scale: number;
}

export interface PlacedProp extends Placed {
  kind: PropKind;
  variant: number;
}

export interface PlacedHouse extends Placed {
  kind: HouseKind;
  look: number;
  /** Height of the place; without it the house stands on the ground. */
  y?: number;
}

const heightIn = (x: number, s: number, land: Land): number => {
  const side = Math.abs(x);
  if (land === 'clouds') {
    // A sea of clouds far below the islands.
    return noise1(s * 0.035 + x * 0.05, 21) * 2.4 + noise1(x * 0.13 - s * 0.07, 23) * 1.3 + smoothstep(20, 90, side) * LANDS.clouds.hills - 10;
  }
  const bumps = noise1(s * 0.09 + x * 0.21, 1) * 0.22;
  if (side < 17) return bumps - 0.1;
  const { hills } = LANDS[land];
  const steep = land === 'peaks' ? smoothstep(20, 62, side) : land === 'candy' ? smoothstep(19, 50, side) : smoothstep(17, 78, side);
  const roll = noise1(s * 0.024, x > 0 ? 5 : 9) * 0.5 + noise1(s * 0.06 + side * 0.07, 12) * 0.22 + 0.75;
  return bumps - 0.1 + steep * hills * roll + smoothstep(17, 30, side) * noise1(side * 0.13 + s * 0.05, 4) * 1.4;
};

/** Height of the snow. Level where houses stand, hills at the sides. */
export const groundHeight = (x: number, s: number, night: Night): number => {
  const { land, next, mix } = landAt(night, s);
  const height = mix ? lerp(heightIn(x, s, land), heightIn(x, s, next), mix) : heightIn(x, s, land);
  if (x < 12 || !hasTrack(night, s)) return height;
  return lerp(height, trackY(s) - 0.12, onTrack(x, s));
};

/** The snow is drawn as triangles between these lines across the valley and steps along it. */
export const GROUND_X = [-120, -96, -78, -64, -52, -43, -36, -30, -25, -21, -17, -12, -7, -3, 0, 3, 7, 12, 17, 21, 25, 30, 36, 43, 52, 64, 78, 96, 120];
export const GROUND_STEPS = 16;

/** Height of the snow as it is drawn. On a steep slope that is far from the exact height. */
export const drawnHeight = (x: number, s: number, night: Night): number => {
  const step = CHUNK / GROUND_STEPS;
  const at = clamp(x, GROUND_X[0]!, GROUND_X.at(-1)! - 0.01);
  const right = GROUND_X.findIndex((line) => line > at);
  const [x0, x1] = [GROUND_X[right - 1]!, GROUND_X[right]!];
  const s0 = Math.floor(s / step) * step;
  const [u, v] = [(at - x0) / (x1 - x0), (s - s0) / step];
  const b = groundHeight(x1, s0, night);
  const c = groundHeight(x0, s0 + step, night);
  if (u + v <= 1) {
    const a = groundHeight(x0, s0, night);
    return a + (b - a) * u + (c - a) * v;
  }
  const d = groundHeight(x1, s0 + step, night);
  return d + (c - d) * (1 - u) + (b - d) * (1 - v);
};

/** Lowest and highest snow under something round, and the one in its middle. */
export const underFoot = (x: number, s: number, radius: number, night: Night): { low: number; high: number; middle: number } => {
  const middle = drawnHeight(x, s, night);
  let low = middle;
  let high = middle;
  // The valley floor is level.
  if (Math.abs(x) + radius < 17) return { low, high, middle };
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const height = drawnHeight(x + Math.cos(angle) * radius, s + Math.sin(angle) * radius, night);
    low = Math.min(low, height);
    high = Math.max(high, height);
  }
  return { low, high, middle };
};

/** Radius of the ground that a house needs. */
export const footOf = (kind: HouseKind): number => HOUSES[kind].width * 0.6;

/** Low things may stand under the flight path, between the rows of houses. */
const LOW: ReadonlySet<PropKind> = new Set(['snowmanCute', 'gifts', 'candyCane', 'stall', 'fence', 'pine', 'pineLit', 'boat', 'igloo', 'banner', 'crystal', 'birch', 'carousel', 'gumdrop', 'cookie', 'gingerMan', 'donut', 'teddy', 'blocks', 'bauble', 'elves', 'penguins']);
const BIG: ReadonlySet<PropKind> = new Set(['skyscraper', 'peak', 'ship', 'spire', 'church', 'bonfire', 'chalet', 'lighthouse', 'ferrisWheel', 'windmill', 'carousel', 'iceCream', 'workshop', 'northPole']);

/** Metres that long or wide things need to every side of their middle; they would stick out of a house or stand on the rails. */
const ROOM: Partial<Record<PropKind, number>> = { ship: 11, deer: 7, spire: 6, chalet: 7, church: 8, bonfire: 5 };

/** Decorations of one part of the valley. They never influence the rules. */
export const decorate = (night: Night, seed: number, chunk: Chunk): { props: PlacedProp[]; houses: PlacedHouse[] } => {
  const { land } = landAt(night, chunk.index * CHUNK);
  const { props: weights } = LANDS[land];
  const random = Random.for(seed, 907, chunk.index);
  const props: PlacedProp[] = [];
  const houses: PlacedHouse[] = [];
  const start = chunk.index * CHUNK;
  // Nothing stands on the square with the tree or on the plain of the giant.
  /** The hill with the tunnel. */
  const inHill = (x: number, s: number): boolean => hasTrack(night, trackEnd(night) - 1) && s > trackEnd(night) - 3 && s < trackEnd(night) + 22 && x > 9 && x < 40;
  const clear = (s: number): boolean => s < (night.giantAt ?? night.length) - 48 || (!night.giantAt && s > night.length + 120);

  // More houses climb the slopes.
  if (land !== 'pines' && land !== 'peaks') {
    const kinds = Object.keys(madeOf(night, start).houses) as HouseKind[];
    for (let row = 0; row < CHUNK / ROW; row++) {
      for (const side of [-1, 1]) {
        // The slopes of cake are too steep for houses; there they stand at the foot.
        for (const distance of land === 'candy' ? [19.5] : [23, 33]) {
          if (random.chance(land === 'clouds' ? 0.72 : distance < 30 ? 0.34 : 0.55)) continue;
          // The railway needs this place.
          if (side > 0 && distance < 30 && hasTrack(night, start)) continue;
          houses.push({
            kind: random.pick(kinds), look: random.int(0, 99), x: side * (distance + (land === 'candy' ? random.range(-0.5, 1) : random.range(-2, 3))),
            s: start + (row + 0.5) * ROW + random.range(-3, 3), ...(land === 'clouds' ? { y: random.range(-3, 7) } : {}), turn: random.sign() > 0 ? 0 : Math.PI, scale: random.range(0.9, 1.1),
          });
        }
      }
    }
  }

  for (const [kind, amount] of Object.entries(weights) as [PropKind, number][]) {
    const count = Math.floor(amount) + (random.chance(amount % 1) ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const variant = random.int(0, propVariants(kind) - 1);
      const side = random.sign();
      let x: number;
      let s = start + random.next() * CHUNK;
      let turn = random.range(-0.5, 0.5);
      let scale = random.range(0.85, 1.15);
      if (kind === 'lamp') {
        x = (i % 2 ? 1 : -1) * 4.6;
        s = start + ((i + 0.5) * CHUNK) / Math.max(1, count);
        s = Math.round(s / ROW) * ROW + (i % 2 ? 1.5 : -1.5);
        turn = 0;
        scale = 1;
      } else if (kind === 'peak') {
        // Behind the edge of the slope, so the whole foot is in the ground.
        x = side * random.range(80, 98);
      } else if (kind === 'spire') {
        x = side * random.range(25, 66);
        turn = random.range(0, 6);
        scale *= 0.7 + Math.abs(x) * 0.009;
      } else if (kind === 'church') {
        x = side * random.range(27, 40);
        turn = -side * random.range(0.35, 0.6);
        scale = 1;
      } else if (kind === 'deer' || kind === 'bonfire') {
        x = side * random.range(18, 30);
        turn = -side * random.range(0, 1);
        scale = kind === 'deer' ? 1.5 : 1.2;
      } else if (kind === 'ship') {
        x = side * random.range(27, 44);
        // The bow looks to the player, a little to the valley.
        turn = -Math.PI / 2 + side * random.range(0.2, 0.7);
        scale = 1;
      } else if (kind === 'chalet') {
        x = side * random.range(24, 46);
        turn = -side * random.range(0.3, 0.7);
        scale = 1;
      } else if (kind === 'skyscraper') {
        x = side * random.range(42, 74);
        turn = 0;
      } else if (kind === 'ferrisWheel') {
        x = side * random.range(36, 56);
        turn = -side * 0.35;
        scale = 1;
      } else if (kind === 'nutcracker') {
        // Guards stand on both sides of the red carpet.
        x = (i % 2 ? 1 : -1) * 4.8;
        s = start + Math.round((((i >> 1) + 0.5) * CHUNK) / Math.ceil(count / 2) / ROW) * ROW;
        turn = (i % 2 ? -1 : 1) * 0.5;
        scale = 1;
        if (chunk.hazards.some((hazard) => Math.abs(hazard.s - s) < 4 && Math.abs(hazard.x - x) < 5)) continue;
      } else if (kind === 'workshop') {
        x = side * random.range(38, 54);
        turn = -side * 0.35;
        scale = 1.1;
      } else if (kind === 'northPole') {
        x = side * random.range(26, 40);
      } else if (kind === 'cloudPuff') {
        x = side * random.next() * 88;
        scale *= 1 + Math.abs(x) * 0.012;
      } else if (kind === 'isle') {
        x = side * random.range(24, 62);
        scale = 1;
      } else if (kind === 'castle') {
        x = side * random.range(46, 70);
        turn = -side * 0.4;
      } else if (kind === 'rainbow') {
        x = side * random.range(48, 66);
        turn = -side * 0.5;
      } else if (kind === 'airship') {
        x = side * random.range(28, 58);
        scale = 1;
      } else if (kind === 'skyLanterns') {
        x = side * random.range(27, 66);
        scale = 1;
      } else if (kind === 'iceCream') {
        x = side * random.range(27, 60);
        scale *= 1.25;
      } else if (kind === 'windmill') {
        x = side * random.range(24, 52);
        turn = -side * 0.3;
      } else if (kind === 'people' || kind === 'skaters') {
        // On the road or on the ice, between two rows of houses.
        x = kind === 'skaters' ? random.range(-2, 2) : side * random.range(3, 6.5);
        s = start + random.int(0, CHUNK / ROW - 1) * ROW + random.range(-2, 2);
        turn = random.range(-0.8, 0.8);
        scale = 1;
        if (chunk.hazards.some((hazard) => Math.abs(hazard.s - s) < 5 && Math.abs(hazard.x - x) < 5)) continue;
      } else if (kind === 'lighthouse') {
        x = side * random.range(21, 30);
      } else if (LOW.has(kind) && random.chance(kind === 'pine' ? 0.22 : 0.55)) {
        // Between two rows.
        x = side * random.range(5.6, 16);
        s = start + random.int(0, CHUNK / ROW - 1) * ROW + random.range(-0.8, 0.8);
        if (chunk.hazards.some((hazard) => Math.abs(hazard.s - s) < 5 && Math.abs(hazard.x - x) < 5)) continue;
        if (kind === 'pine' || kind === 'birch') scale *= 0.8;
      } else {
        x = side * (19 + random.next() ** 1.4 * 62);
        scale *= 1 + Math.abs(x) * 0.006;
      }
      if (kind === 'fence' || kind === 'banner') turn = 0;
      if (kind === 'donut' && Math.abs(x) < 18) scale *= 0.6;
      if (!clear(s) && Math.abs(x) < 34 && kind !== 'cloudPuff') continue;
      if (inHill(x, s)) continue;
      if (hasTrack(night, start) && Math.abs(x - trackX(s)) < Math.max(BIG.has(kind) ? 9 : 4.2, (ROOM[kind] ?? 0) + 1.5)) continue;
      const near = Math.max(BIG.has(kind) ? (kind === 'ferrisWheel' || kind === 'workshop' ? 12 : 7) : 4.6, ROOM[kind] ?? 0);
      if (kind !== 'cloudPuff' && houses.some((house) => Math.abs(house.s - s) < near && Math.abs(house.x - x) < near + 0.6)) continue;
      const room = ROOM[kind];
      if (room && props.some((other) => Math.hypot(other.x - x, other.s - s) < room + (ROOM[other.kind] ?? 1.5))) continue;
      props.push({ kind, variant, x, s, turn, scale });
    }
  }
  /** The slope may hide a part of the walls, but not the windows. */
  const even = ({ kind, x, s, scale, y }: PlacedHouse): boolean => {
    if (y !== undefined) return true;
    const { low, high } = underFoot(x, s, footOf(kind) * scale, night);
    return high - low < HOUSES[kind].walls * 0.7;
  };
  return { props, houses: houses.filter((house) => clear(house.s) && !inHill(house.x, house.s) && even(house)) };
};
