import { readChords, readMelody, songBeats, type Note, type Song } from './songs';

/** Half a beat of a carol, ready to be played. */
export interface Step {
  /** Time in seconds. */
  at: number;
  /** Seconds per beat. */
  beat: number;
  /** Beats since the start of the bar: 0, 0.5, 1... */
  inBar: number;
  meter: 3 | 4;
  /** Counts half beats from the start of the song. */
  index: number;
  /** Rounds played before this one, so that a repeat can sound different. */
  round: number;
  chord: [number, number, number];
  /** Notes of the melody that start in this step, with their own times. */
  notes: { at: number; pitch: number; beats: number }[];
}

/** One carol going round and round. Knows what comes when; nothing about how it sounds. */
export class Carol {
  private readonly notes: Note[];
  private readonly chords: [number, number, number][];
  private readonly steps: number;
  private readonly beat: number;
  /** Time of the first beat of this round. */
  private origin: number;
  private next = 0;
  private round = 0;

  constructor(readonly song: Song, start: number) {
    this.notes = readMelody(song).flat();
    this.chords = readChords(song);
    this.steps = songBeats(song) * 2;
    this.beat = 60 / song.tempo;
    this.origin = start;
  }

  /** The steps that start before `until` and were not handed out yet. */
  take(now: number, until: number): Step[] {
    const { beat } = this;
    // After a break or a busy moment the song goes on a little later. Late notes would all sound at once.
    const due = this.origin + this.next * 0.5 * beat;
    if (due < now) this.origin += now - due + 0.02;
    const steps: Step[] = [];
    for (let at = this.time; at < until; at = this.time) {
      const { meter } = this.song;
      const position = this.next * 0.5;
      steps.push({
        at, beat, meter, index: this.next, round: this.round, inBar: position % meter, chord: this.chords[Math.floor(position / meter)]!,
        notes: this.notes.filter((note) => note.at >= position && note.at < position + 0.5).map(({ at: start, pitch, beats }) => ({ at: at + (start - position) * beat, pitch, beats })),
      });
      this.next++;
      if (this.next === this.steps) {
        this.origin += this.steps * 0.5 * beat;
        this.next = 0;
        this.round++;
      }
    }
    return steps;
  }

  private get time(): number {
    return this.origin + this.next * 0.5 * this.beat;
  }
}
