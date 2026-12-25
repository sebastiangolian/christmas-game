/** So many deliveries or close calls lift the multiplier by one. */
const STEP = 3;
const MOST = 5;

/** Presents delivered in a row, and the multiplier that grows with them. A miss ends the row, but the multiplier outlives it. */
export class Row {
  count = 0;
  best = 0;
  /** What the multiplier is made of. */
  private swing = 0;

  /** `onChange` hears about every step of the multiplier. */
  constructor(
    private readonly onChange: (value: number, up: boolean) => void,
    /** The highest multiplier. */
    private readonly most = MOST,
  ) {}

  get multiplier(): number {
    return Math.min(this.most, 1 + Math.floor(this.swing / STEP));
  }

  /** One more in the row. */
  deliver(): void {
    this.count++;
    this.best = Math.max(this.best, this.count);
    this.lift();
  }

  /** Counts for the multiplier like a present, but not for the row. */
  lift(): void {
    this.turn(this.swing + 1);
  }

  /** A whole step at once. */
  jump(): void {
    if (this.multiplier < this.most) this.turn(this.multiplier * STEP);
  }

  /** A present that went astray costs one step. */
  miss(): void {
    this.count = 0;
    this.turn(Math.max(0, this.multiplier - 2) * STEP);
  }

  /** A hit costs all of it. */
  hit(): void {
    this.count = 0;
    this.turn(0);
  }

  private turn(swing: number): void {
    const before = this.multiplier;
    this.swing = swing;
    if (this.multiplier !== before) this.onChange(this.multiplier, this.multiplier > before);
  }
}
