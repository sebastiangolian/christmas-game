import type { QualityName } from './render/stage';

const LADDER: readonly QualityName[] = ['high', 'medium', 'low'];
/** Frames in one measurement. */
const SAMPLE = 100;
/** Below about 48 frames per second the picture gets simpler. */
const TOO_SLOW = 21;

/** Watches how long frames take and asks for a simpler picture when the computer cannot keep up. */
export class Pace {
  private frames = 0;
  private slow = 0;
  private total = 0;

  constructor(public quality: QualityName) {}

  /** Returns the next lower quality when it is needed. `ms` is the time since the last frame. */
  frame(ms: number): QualityName | null {
    // A pause of the page or a new flight says nothing about the graphics card.
    if (ms > 400) return null;
    this.frames++;
    this.total += ms;
    if (ms > TOO_SLOW) this.slow++;
    if (this.frames < SAMPLE) return null;
    const struggling = this.total / this.frames > TOO_SLOW && this.slow > SAMPLE / 2;
    this.frames = this.slow = this.total = 0;
    const next = LADDER[LADDER.indexOf(this.quality) + 1];
    if (!struggling || !next) return null;
    this.quality = next;
    return next;
  }
}
