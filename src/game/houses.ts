/** House shapes shared by the rules (where is the chimney?) and the renderer (what to build). */
export type HouseKind = 'cottage' | 'cabin' | 'townhouse' | 'gingerbread' | 'lodge' | 'highrise' | 'cupcake' | 'elfhouse' | 'giftbox';

export interface HouseShape {
  /** Footprint: across the street and along it. */
  width: number;
  depth: number;
  /** Height of the walls and of the roof ridge above the ground. */
  walls: number;
  ridge: number;
  /** Chimney mouth relative to the middle of the house at ground level. */
  chimney: { x: number; y: number; z: number };
}

export const HOUSES: Record<HouseKind, HouseShape> = {
  cottage: { width: 6.4, depth: 6, walls: 3, ridge: 6, chimney: { x: 1.5, y: 6.7, z: 0.6 } },
  cabin: { width: 7, depth: 5.6, walls: 2.6, ridge: 5.6, chimney: { x: -1.9, y: 6.3, z: 0 } },
  townhouse: { width: 5.4, depth: 6, walls: 5.4, ridge: 8, chimney: { x: 1.2, y: 8.5, z: -0.6 } },
  gingerbread: { width: 6.2, depth: 6.2, walls: 3.2, ridge: 6.8, chimney: { x: -1.5, y: 7.3, z: 0.4 } },
  lodge: { width: 8.6, depth: 6.6, walls: 3.4, ridge: 7, chimney: { x: 2.4, y: 7.6, z: 0 } },
  highrise: { width: 6, depth: 6, walls: 8.4, ridge: 9.2, chimney: { x: 1.4, y: 9.8, z: 0.8 } },
  elfhouse: { width: 6, depth: 6, walls: 3, ridge: 7.4, chimney: { x: 1.7, y: 6.6, z: 0.3 } },
  giftbox: { width: 5.8, depth: 5.8, walls: 5.4, ridge: 6.2, chimney: { x: 1.6, y: 7.2, z: 0.9 } },
  cupcake: { width: 6, depth: 6, walls: 3.4, ridge: 7.6, chimney: { x: 1.5, y: 7.4, z: 0.2 } },
};
