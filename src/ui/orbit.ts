import { clamp, damp } from '../core/math';

export interface View {
  /** Around the sleigh: 0 from behind, positive to its right side. */
  turn: number;
  /** Above the horizon, in radians. */
  lift: number;
  /** Metres to the sleigh. */
  far: number;
}

const START: View = { turn: 0.7, lift: 0.2, far: 13 };
const LIMITS = { lift: [-0.15, 1.25], far: [6.5, 42] } as const;

export type OrbitStep = 'left' | 'right' | 'up' | 'down' | 'closer' | 'further';

const STEPS: Record<OrbitStep, (view: View) => void> = {
  left: (view) => (view.turn -= 0.4),
  right: (view) => (view.turn += 0.4),
  up: (view) => (view.lift += 0.16),
  down: (view) => (view.lift -= 0.16),
  closer: (view) => (view.far /= 1.25),
  further: (view) => (view.far *= 1.25),
};

/** Moves a camera around the sleigh with a mouse, one or two fingers, or steps from buttons and keys. */
export class Orbit {
  on = false;
  private goal = { ...START };
  private now = { ...START };
  private readonly fingers = new Map<number, { x: number; y: number }>();

  constructor(surface: HTMLElement) {
    surface.addEventListener('pointerdown', (event) => {
      if (!this.on) return;
      surface.setPointerCapture(event.pointerId);
      this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    surface.addEventListener('pointermove', ({ pointerId, clientX: x, clientY: y }) => {
      const from = this.fingers.get(pointerId);
      if (!this.on || !from) return;
      const spread = this.spread;
      this.fingers.set(pointerId, { x, y });
      if (spread) this.goal.far *= spread / Math.max(1, this.spread);
      else {
        this.goal.turn -= (x - from.x) * 0.006;
        this.goal.lift += (y - from.y) * 0.005;
      }
      this.keepInside();
    });
    for (const type of ['pointerup', 'pointercancel'] as const) surface.addEventListener(type, ({ pointerId }) => this.fingers.delete(pointerId));
    surface.addEventListener('wheel', (event) => {
      if (!this.on) return;
      // Two fingers on a trackpad come as a wheel with Ctrl, in small steps. Without this the whole page would grow.
      event.preventDefault();
      this.goal.far *= Math.exp(clamp(event.deltaY * (event.ctrlKey ? 5 : 1), -120, 120) * 0.0022);
      this.keepInside();
    }, { passive: false });
    // Safari has events of its own for that.
    let begun = 0;
    for (const type of ['gesturestart', 'gesturechange']) {
      surface.addEventListener(type, (event) => {
        if (!this.on) return;
        event.preventDefault();
        // On a phone the fingers have moved the camera already.
        if (this.fingers.size) return;
        if (type === 'gesturestart') begun = this.goal.far;
        else this.goal.far = begun / ((event as Event & { scale: number }).scale || 1);
        this.keepInside();
      });
    }
  }

  /** Begins at the same place every time. */
  start(): void {
    this.on = true;
    this.fingers.clear();
    this.goal = { ...START };
    this.now = { ...START };
  }

  stop(): void {
    this.on = false;
  }

  step(step: OrbitStep): void {
    STEPS[step](this.goal);
    this.keepInside();
  }

  /** Sticks and triggers of a gamepad, -1 to 1 each. */
  push(turn: number, lift: number, closer: number, dt: number): void {
    this.goal.turn += turn * 1.9 * dt;
    this.goal.lift += lift * 1.1 * dt;
    this.goal.far *= Math.exp(-closer * 1.4 * dt);
    this.keepInside();
  }

  /** The view for this frame, or null when nobody looks around. */
  follow(dt: number): View | null {
    if (!this.on) return null;
    for (const key of ['turn', 'lift', 'far'] as const) this.now[key] = damp(this.now[key], this.goal[key], 10, dt);
    return this.now;
  }

  /** Between two fingers, 0 with fewer. */
  private get spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 0;
  }

  private keepInside(): void {
    this.goal.lift = clamp(this.goal.lift, ...LIMITS.lift);
    this.goal.far = clamp(this.goal.far, ...LIMITS.far);
  }
}
