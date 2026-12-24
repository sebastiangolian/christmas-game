import type { QualityName } from './render/stage';

const LADDER: readonly QualityName[] = ['high', 'medium', 'low'];
/** Frames in one measurement. */
const SAMPLE = 100;
/** Below about 48 frames per second the picture gets simpler. */
const TOO_SLOW = 21;
/** So long takes a pause of the page, or a frame of a computer that draws without a graphics card. */
const PAUSE = 400;
/** One pause is a pause, but nobody pauses so many times in a row. */
const PAUSES = 6;
/** A phone that saves its battery shows 30 frames per second, whatever the picture. */
const SAVING = 1000 / 30;

/** Watches how long frames take and asks for a simpler picture when the computer cannot keep up. */
export class Pace {
  private frames = 0;
  private slow = 0;
  private total = 0;
  private even = 0;
  private pauses = 0;
  private limit = TOO_SLOW;
  private readonly best: QualityName;

  constructor(public quality: QualityName) {
    this.best = quality;
  }

  /** Returns another quality when it is needed. `ms` is the time since the last frame. */
  frame(ms: number): QualityName | null {
    if (ms > PAUSE) {
      // A pause of the page or a new flight says nothing about the graphics card.
      if (++this.pauses < PAUSES) return null;
      this.pauses = 0;
      return this.change(this.simpler);
    }
    this.pauses = 0;
    this.frames++;
    this.total += ms;
    if (ms > this.limit) this.slow++;
    if (Math.abs(ms - SAVING) < 3) this.even++;
    if (this.frames < SAMPLE) return null;
    const struggling = this.total / this.frames > this.limit && this.slow > SAMPLE / 2;
    const even = this.even > SAMPLE * 0.9;
    this.frames = this.slow = this.total = this.even = 0;
    if (!struggling) return null;
    if (this.simpler) return this.change(this.simpler);
    if (!even || this.limit !== TOO_SLOW) return null;
    // Even the simplest picture has not helped, so it is not the picture. Back to the nice one, and from
    // now on only frames that are slower than this count.
    this.limit = SAVING * 1.2;
    return this.change(this.best === this.quality ? undefined : this.best);
  }

  private get simpler(): QualityName | undefined {
    return LADDER[LADDER.indexOf(this.quality) + 1];
  }

  private change(to: QualityName | undefined): QualityName | null {
    if (!to) return null;
    this.quality = to;
    return to;
  }
}
