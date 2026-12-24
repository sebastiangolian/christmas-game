import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Carol } from '../src/audio/carol';
import { Sound, starPitch } from '../src/audio/sound';
import { frequency, readChords, readMelody, silentNight, songBeats, SONGS } from '../src/audio/songs';

const carols = [...Object.values(SONGS), silentNight];

describe.each(carols)('$title, played in small pieces', (song) => {
  it('gives every note once, in order, round after round', () => {
    const carol = new Carol(song, 1);
    const beat = 60 / song.tempo;
    const round = songBeats(song) * beat;
    const heard: { at: number; pitch: number }[] = [];
    for (let now = 0.9; now < 1 + round * 2 - 0.3; now += 0.06) for (const step of carol.take(now, now + 0.25)) heard.push(...step.notes);
    const written = [0, 1].flatMap((n) => readMelody(song).flat().map((note) => ({ at: 1 + n * round + note.at * beat, pitch: note.pitch })));
    const expected = written.slice(0, heard.length);
    expect(heard.length).toBeGreaterThan(written.length - 4);
    heard.forEach((note, i) => {
      expect(note.pitch).toBe(expected[i]!.pitch);
      expect(note.at).toBeCloseTo(expected[i]!.at, 5);
    });
  });
});

it('goes on after a break without playing what was missed', () => {
  const carol = new Carol(silentNight, 0);
  carol.take(0, 1);
  const steps = carol.take(60, 60.25);
  expect(steps.length).toBeLessThan(3);
  expect(steps[0]!.at).toBeGreaterThanOrEqual(60);
});

it('keeps the many stars of a flight below the pitch where they would hurt', () => {
  for (const song of carols) for (const chord of readChords(song)) for (let streak = 0; streak < 60; streak++) {
    expect(frequency(starPitch(chord, streak))).toBeLessThan(1700);
  }
});

/** Just enough of the browser's sound system to see which tones are asked for. */
class FakeContext {
  static now = 0;
  static pitches: { at: number; hertz: number }[] = [];
  state = 'running';
  sampleRate = 100;
  destination = {};
  get currentTime(): number {
    return FakeContext.now;
  }
  private node(): object {
    const param = () => ({ value: 0, setValueAtTime: () => undefined, setTargetAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });
    const node = { connect: <T,>(to: T): T => to, start: () => undefined, stop: () => undefined, gain: param(), frequency: param(), Q: param(), threshold: param(), ratio: param() };
    return node;
  }
  createGain = () => this.node();
  createDynamicsCompressor = () => this.node();
  createWaveShaper = () => this.node();
  createConvolver = () => this.node();
  createBiquadFilter = () => this.node();
  createBufferSource = () => this.node();
  createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  createOscillator = () => {
    const node = this.node() as { frequency: { setValueAtTime: (hertz: number, at: number) => void } };
    node.frequency.setValueAtTime = (hertz, at) => void FakeContext.pitches.push({ hertz, at });
    return node;
  };
}

describe('the carol of a flight', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('window', globalThis);
    FakeContext.now = 0;
    FakeContext.pitches = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('goes on although the game asks for it in every frame', () => {
    const sound = new Sound();
    sound.unlock();
    for (let frame = 0; frame < 60 * 8; frame++) {
      sound.play(SONGS.hollow);
      FakeContext.now += 1 / 60;
      vi.advanceTimersByTime(1000 / 60);
    }
    // It used to start again and again, so only its first notes were heard, ten times a second.
    expect(new Set(FakeContext.pitches.map(({ hertz }) => hertz.toFixed(0))).size).toBeGreaterThan(20);
    expect(FakeContext.pitches.length / 8).toBeLessThan(60);
  });
});

it.each(['suspended', 'interrupted'])('wakes up with the next tap when it is %s', (state) => {
  // An iPhone says "interrupted" after a phone call.
  vi.stubGlobal('document', { hidden: false });
  const sound = new Sound();
  const resume = vi.fn(() => Promise.resolve());
  Object.assign(sound, { context: { state, resume } });
  sound.unlock();
  expect(resume).toHaveBeenCalledOnce();
});
