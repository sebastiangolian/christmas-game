/** Metres between the end of the flight and the tree. */
export const TREE_AHEAD = 62;

/**
 * The last present of a night is for the star of the tree. `y` and `before`: where it hangs, above the ground and in
 * front of the tree. `flight`: seconds a present needs to get there. `points`: times the multiplier, like a golden chimney.
 */
export const CROWN = { y: 20, before: 13, flight: 0.8, points: 300 };

const SWING = { reach: 5.5, period: 4.8 };
/** Seconds between the last chimney and the ring that stands up, so that a late throw does not waste the last present. */
const PAUSE = 0.4;

/** The star waits for the last present: balloons carry it to and fro in front of the tree. */
export class Crown {
  state: 'coming' | 'open' | 'thrown' | 'hit' | 'missed' = 'coming';
  /** Seconds since the last chimney. */
  private waited = 0;

  /** Where it waits for a present that is on its way. */
  private held: number | null = null;

  constructor(private readonly seed: number) {}

  /** Where the star is at a time of the flight. */
  x(time: number): number {
    return this.held ?? Math.sin((time / SWING.period) * Math.PI * 2 + (this.seed % 7)) * SWING.reach;
  }

  /** The star sees a good throw coming and stands still for it: whoever has it in the ring gets it. */
  wait(time: number): void {
    this.held = this.x(time);
  }

  /** `left`: metres to the end of the flight. A present has to arrive before. */
  step(dt: number, speed: number, left: number): void {
    if (this.state !== 'coming' && this.state !== 'open') return;
    this.waited += dt;
    if (left < speed * (CROWN.flight + 0.1)) this.state = 'missed';
    else if (this.waited > PAUSE) this.state = 'open';
  }
}
