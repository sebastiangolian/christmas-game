import * as THREE from 'three';

export type Paint = THREE.ColorRepresentation | readonly [bottom: THREE.ColorRepresentation, top: THREE.ColorRepresentation];

export interface Part {
  paint: Paint;
  at?: readonly [number, number, number];
  turn?: readonly [number, number, number];
  scale?: number | readonly [number, number, number];
  /** Own light of the surface: 0 none, 1 a lit window, 3 a bulb. */
  glow?: number;
  /** Fairy lights: 0 steady, otherwise the phase of the blinking. */
  blink?: number;
  /** How much the wind moves it, metres at the top. */
  sway?: number;
  /** Keeps turning: speed around the upright axis, speed around the axis towards the player, height of that axis. */
  spin?: readonly [upright: number, facing: number, height: number];
  /** 0: no snow settles on it. */
  snow?: number;
}

/** A light that gets a soft halo. */
export interface Halo {
  at: THREE.Vector3;
  color: THREE.Color;
  size: number;
}

export interface Model {
  geometry: THREE.BufferGeometry;
  halos: Halo[];
  /** Has parts that keep turning. */
  moving: boolean;
}

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const place = new THREE.Vector3();
const size = new THREE.Vector3();
const vector = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const low = new THREE.Color();
const high = new THREE.Color();

/**
 * Collects simple shapes into one geometry with a colour and light effects per vertex, so a whole
 * house is a single draw call and all houses share one material.
 */
export class Builder {
  /** `simple` leaves out what nobody can see from a distance: fairy lights, round edges, fine curves. */
  constructor(readonly simple = false) {}

  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  /** glow, blink, sway, snow */
  private readonly effects: number[] = [];
  private readonly spins: number[] = [];
  private moving = false;
  private readonly indices: number[] = [];
  private readonly halos: Halo[] = [];

  add(geometry: THREE.BufferGeometry, part: Part): this {
    const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, glow = 0, blink = 0, sway = 0, spin = [0, 0, 0], snow = glow > 0 ? 0 : 1 } = part;
    if (part.spin) this.moving = true;
    const [sx, sy, sz] = typeof scale === 'number' ? [scale, scale, scale] : scale;
    matrix.compose(place.set(...at), quaternion.setFromEuler(euler.set(...turn)), size.set(sx, sy, sz));
    normalMatrix.getNormalMatrix(matrix);
    const paint = part.paint;
    const gradient = Array.isArray(paint);
    low.set((gradient ? paint[0] : paint) as THREE.ColorRepresentation);
    high.set((gradient ? paint[1] : paint) as THREE.ColorRepresentation);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const offset = this.positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      const height = max.y > min.y ? (position.getY(i) - min.y) / (max.y - min.y) : 0;
      vector.fromBufferAttribute(position, i).applyMatrix4(matrix);
      this.positions.push(vector.x, vector.y, vector.z);
      vector.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
      this.colors.push(low.r + (high.r - low.r) * height, low.g + (high.g - low.g) * height, low.b + (high.b - low.b) * height);
      this.effects.push(glow, blink, sway, snow);
      this.spins.push(...spin);
    }
    const flip = sx * sy * sz < 0;
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, flip ? 2 : 1, flip ? 1 : 2].map((n) => (index ? index.getX(i + n) : i + n) + offset);
      this.indices.push(a!, b!, c!);
    }
    return this;
  }

  box(w: number, h: number, d: number, part: Part): this {
    return this.add(new THREE.BoxGeometry(w, h, d), part);
  }

  /** A box with soft edges. */
  block(w: number, h: number, d: number, round: number, part: Part): this {
    if (this.simple) return this.box(w, h, d, part);
    const shape = new THREE.Shape();
    const [x, y, r] = [w / 2 - round, h / 2 - round, round];
    shape.absarc(x, y, r, 0, Math.PI / 2, false);
    shape.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
    shape.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
    shape.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2, false);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.001, d - round * 2),
      bevelEnabled: true,
      bevelThickness: round,
      bevelSize: round * 0.4,
      bevelOffset: -round * 0.4,
      bevelSegments: 1,
      curveSegments: 2,
    });
    geometry.translate(0, 0, -(d - round * 2) / 2);
    return this.add(geometry, part);
  }

  ball(radius: number, part: Part, detail = 10): this {
    if (this.simple) detail = Math.max(4, Math.ceil(detail * 0.5));
    return this.add(new THREE.SphereGeometry(radius, detail, Math.max(3, Math.round(detail * 0.7))), part);
  }

  /** Cylinder or cone standing on its middle. */
  tube(top: number, bottom: number, height: number, part: Part, sides = 10): this {
    if (this.simple) sides = Math.max(4, Math.ceil(sides * 0.6));
    return this.add(new THREE.CylinderGeometry(top, bottom, height, sides), part);
  }

  ring(radius: number, thickness: number, part: Part, segments = 18, arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(radius, thickness, this.simple ? 3 : 6, this.simple ? Math.ceil(segments / 2) : segments, arc), part);
  }

  /** A bent pipe through points. */
  pipe(points: readonly (readonly [number, number, number])[], radius: number, part: Part, segments = 12): this {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return this.add(new THREE.TubeGeometry(curve, this.simple ? Math.ceil(segments / 2) : segments, radius, this.simple ? 3 : 6), part);
  }

  /** A string of fairy lights hanging between points. */
  lights(points: readonly (readonly [number, number, number])[], count: number, colors: readonly THREE.ColorRepresentation[], bulb = 0.09, sag = 0): this {
    if (this.simple) return this;
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'catmullrom', 0.01);
    const geometry = new THREE.OctahedronGeometry(bulb, 0);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const point = curve.getPointAt(t);
      this.add(geometry, {
        paint: colors[i % colors.length]!,
        at: [point.x, point.y - Math.sin(t * Math.PI) * sag, point.z],
        glow: 2.6,
        blink: 1 + (i % colors.length) * 1.7,
      });
    }
    return this;
  }

  /** Puts everything from another builder into this one, moved by `by`. */
  merge(other: Builder, by: readonly [number, number, number]): this {
    const offset = this.positions.length / 3;
    other.positions.forEach((value, i) => this.positions.push(value + by[i % 3]!));
    for (const list of ['normals', 'colors', 'effects', 'spins'] as const) for (const value of other[list]) this[list].push(value);
    for (const index of other.indices) this.indices.push(index + offset);
    for (const { at, color, size: wide } of other.halos) this.halos.push({ at: at.clone().add(place.set(...by)), color, size: wide });
    this.moving ||= other.moving;
    return this;
  }

  halo(at: readonly [number, number, number], color: THREE.ColorRepresentation, haloSize: number): this {
    this.halos.push({ at: new THREE.Vector3(...at), color: new THREE.Color(color), size: haloSize });
    return this;
  }

  build(): Model {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('effect', new THREE.Float32BufferAttribute(this.effects, 4));
    if (this.moving) geometry.setAttribute('spin', new THREE.Float32BufferAttribute(this.spins, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return { geometry, halos: this.halos, moving: this.moving };
  }
}
