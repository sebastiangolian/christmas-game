import type { FlightEvent } from '../game/events';
import type { Volume } from '../store';
import { Carol } from './carol';
import { frequency, type Song } from './songs';

type Chord = [number, number, number];

/** The n-th tone of a chord, counted upwards from its root: root, third, fifth, root an octave higher... */
export const chordTone = (chord: Chord, n: number): number => chord[((n % 3) + 3) % 3]! + 12 * Math.floor(n / 3);

/** Tones of a chord from the first one that is not lower than `lowest`. Every chord starts in the same range then. */
export const tonesFrom = (chord: Chord, lowest: number, count: number): number[] => {
  let first = 0;
  while (chordTone(chord, first) < lowest) first++;
  return Array.from({ length: count }, (_, i) => chordTone(chord, first + i));
};

/** Stars in a row climb six tones, then swing between the upper ones instead of getting ever higher. */
export const starPitch = (chord: Chord, streak: number): number => tonesFrom(chord, 67, 6)[streak < 6 ? streak : [4, 3, 4, 5][(streak - 6) % 4]!]!;

/** Volumes of the two groups. The music leads, the game plays along. */
const MUSIC = 0.9;
const EFFECTS = 0.55;
/** What the steps of the settings mean, from silence to loud. */
const STEPS = [0, 0.22, 0.5, 1] as const;

/**
 * All sound is synthesised here: a music box with bass and sleigh bells for the carols, and the
 * effects. Browsers allow sound only after the first key or click, so nothing starts before that.
 */
export class Sound {
  /** 0..1: more instruments join as the combo grows. */
  energy = 0;
  private context: AudioContext | null = null;
  private music!: GainNode;
  private effects!: GainNode;
  private room!: ConvolverNode;
  private noise!: AudioBuffer;
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private howl!: { gain: GainNode; filter: BiquadFilterNode };
  private carol: Carol | null = null;
  /** All tones of the carol that plays go through this one. */
  private voice: GainNode | null = null;
  /** Chords of the next and the last moments, so that the game sounds in tune with the music. */
  private harmony: { at: number; chord: Chord }[] = [];
  /** The carol to play. Remembered, because the first call comes before sound is allowed. */
  private wanted: Song | null = null;
  private timer = 0;
  private volume: { music: Volume; effects: Volume } = { music: 3, effects: 3 };
  private hushed = false;

  /** Call from a click, a key or a button of a gamepad. */
  unlock(): void {
    if (!this.context) this.build();
    // After a phone call an iPhone says "interrupted".
    if (this.context!.state !== 'running' && !document.hidden) void this.context!.resume();
  }

  set(music: Volume, effects: Volume): void {
    this.volume = { music, effects };
    this.applyVolume();
  }

  /** Turns the music down while the game is paused. */
  hush(on: boolean): void {
    this.hushed = on;
    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.music.gain.setTargetAtTime(MUSIC * STEPS[this.volume.music] * (this.hushed ? 0.35 : 1), now, 0.08);
    this.effects.gain.setTargetAtTime(EFFECTS * STEPS[this.volume.effects], now, 0.05);
  }

  /** Plays this carol from the start, or goes on with it when it is the one that plays already. */
  play(song: Song): void {
    this.wanted = song;
    if (!this.context || this.carol?.song === song) return;
    const now = this.context.currentTime;
    // The last tones of the old carol are in another key, so they fade before the new one begins.
    this.voice?.gain.setTargetAtTime(0, now, 0.12);
    this.voice = this.context.createGain();
    this.voice.connect(this.music);
    this.harmony = [];
    this.carol = new Carol(song, now + (this.carol ? 0.45 : 0.15));
  }

  /** Pausing the game or hiding the page stops the clock of the sound as well. */
  hold(paused: boolean): void {
    if (!this.context) return;
    if (paused) void this.context.suspend();
    else void this.context.resume();
  }

  /** Air around the sleigh; louder when it is fast or the wind blows. A `storm` (0 to 1) howls up and down. */
  air(speed: number, gust: number, storm = 0): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const force = Math.min(1, speed / 50 + Math.abs(gust) / 8);
    this.wind.gain.gain.setTargetAtTime(force * 0.08, now, 0.2);
    this.wind.filter.frequency.setTargetAtTime(280 + force * 900 + Math.abs(gust) * 90, now, 0.2);
    const howl = 0.5 + 0.3 * Math.sin(now * 0.9) + 0.2 * Math.sin(now * 2.3 + 1);
    this.howl.gain.gain.setTargetAtTime(storm * (0.05 + howl * 0.13), now, 0.3);
    this.howl.filter.frequency.setTargetAtTime(330 + howl * 420, now, 0.3);
  }

  react(event: FlightEvent): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    switch (event.type) {
      case 'throw':
        this.hiss(now, 0.22, 700, 2200, 0.16);
        break;
      case 'delivered':
        // Dozens of these as well, so they stay below the highest bells of the carol.
        this.chime(now, event.target.gold ? 67 : 71 + Math.min(4, Math.floor(event.combo / 3)), event.target.gold ? 7 : event.perfect ? 4 : 3, 0.24, 0.9);
        this.thump(now, 0.3, 190, 90);
        break;
      case 'bounce':
        // From low to high, like a spring.
        this.thump(now, 0.32, 150, 520);
        break;
      case 'friend':
        this.chime(now, 76, 4, 0.2, 0.8);
        break;
      case 'lit':
        // One step higher with every lamp.
        this.chime(now, 67 + event.count * 2, event.count === event.all ? 6 : 3, 0.2, 0.9);
        break;
      case 'feast':
        this.chime(now, 69 + event.count * 2, event.isFull ? 6 : 3, 0.22, 0.9);
        break;
      case 'loaded':
        this.chime(now, 67 + event.count * 2, 4, 0.22, 0.9);
        this.thump(now, 0.3, 230, 110);
        break;
      case 'express':
        this.chime(now + 0.15, 72, 7, 0.2, 1.4);
        break;
      case 'star':
        // Dozens of them in a minute: soft and never shrill.
        this.ping(now, starPitch(this.chord(now), event.streak), event.streak < 6 ? 0.1 : 0.07);
        break;
      case 'dared':
        this.ping(now, starPitch(this.chord(now), event.count + 3), 0.12);
        break;
      case 'crown':
        if (event.hit) this.chime(now, 79, 7, 0.2, 1.4);
        else this.ping(now, 62, 0.08);
        break;
      case 'dare':
        this.chime(now, 76, 5, 0.18, 0.9);
        break;
      case 'pickup':
        this.chime(now, 72, 5, 0.18, 0.6);
        if (event.pickup.kind === 'comet') this.hiss(now, 1.4, 300, 4000, 0.22);
        break;
      case 'multiplier':
        if (event.up) this.chime(now + 0.1, 79, 3, 0.12, 0.8);
        break;
      case 'hit':
        this.thump(now, 0.9, 160, 40);
        this.hiss(now, 0.45, 2000, 300, 0.4);
        break;
      case 'smashed':
        this.thump(now, 0.6, 220, 60);
        this.hiss(now, 0.5, 900, 3200, 0.3);
        break;
      case 'wasted':
        this.thump(now, 0.3, 120, 60);
        this.hiss(now, 0.16, 1200, 400, 0.12);
        break;
      case 'passed': {
        const root = this.chord(now)[0];
        this.tone(now, frequency(root), 0.1, 0.3, 'triangle', frequency(root - 5));
        break;
      }
      case 'magpie':
        // One soft chuckle. She is seen the whole time, so she does not have to be heard.
        [0, 0.11, 0.22].forEach((later, i) => this.tone(now + later, 392 - i * 45, 0.09, 0.09, 'triangle', 330 - i * 45));
        break;
      case 'caught':
        this.chime(now, 67 + Math.min(6, event.count) * 2, 4, 0.18, 0.8);
        break;
      case 'magpie-gone':
        if (event.points) this.chime(now + 0.1, 72, 7, 0.2, 1.4);
        break;
      case 'wreath':
        this.chime(now, 70 + Math.min(4, event.streak) * 2, 4, 0.16, 0.8);
        this.hiss(now, 0.35, 900, 2600, 0.1);
        break;
      case 'close':
        this.hiss(now, 0.3, 2400, 900, 0.18);
        break;
      case 'snowball':
        this.tone(now, 320, 0.14, 0.18, 'sine', 620);
        break;
      case 'giant':
        this.thump(now, 1, 70, 28);
        this.tone(now + 0.1, 55, 0.4, 1.8, 'sawtooth', 38);
        this.hiss(now, 1.8, 200, 900, 0.5);
        break;
      case 'heart':
        this.thump(now, 0.6, 110, 55);
        this.chime(now, 62 + event.warmth, 4, 0.22, 0.9);
        break;
      case 'warm':
        this.chime(now, 48, 10, 0.26, 2.4, 0.09);
        this.hiss(now, 2.4, 3000, 300, 0.25);
        break;
      case 'arrived':
        this.chime(now, 60, 7, 0.26, 2, 0.11);
        break;
      case 'lost': {
        const chord = this.chord(now);
        [5, 4, 3, 2].forEach((n, i) => this.tone(now + i * 0.2, frequency(chordTone(chord, n)), 0.2, 0.4, 'triangle'));
        break;
      }
    }
  }

  /** A wish has come true. */
  wish(): void {
    if (this.context) this.chime(this.context.currentTime + 0.12, 74, 5, 0.18, 1.2, 0.09);
  }

  /** A star of the result, 1 to 3. */
  award(n: number): void {
    if (this.context) this.chime(this.context.currentTime + n * 0.22, 65 + n * 5, 3, 0.22, 1.2);
  }

  /** The Christmas express: one short and one long call. */
  whistle(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const [at, length] of [[0, 0.28], [0.42, 0.95]] as const) {
      for (const pitch of [70, 74, 77]) this.tone(now + at, frequency(pitch) * 0.985, 0.055, length, 'triangle', frequency(pitch));
      this.hiss(now + at, length, 2600, 2100, 0.07);
    }
  }

  click(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.ping(now, tonesFrom(this.chord(now), 79, 1)[0]!, 0.12);
  }

  private build(): void {
    const context = new AudioContext({ latencyHint: 'interactive' });
    this.context = context;
    const master = context.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 5;
    // The compressor lifts sudden notes above full scale. This curve bends them back instead of cutting them.
    const half = context.createGain();
    half.gain.value = 0.5;
    const limit = context.createWaveShaper();
    limit.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2));
    master.connect(half).connect(limit).connect(context.destination);
    this.music = context.createGain();
    this.effects = context.createGain();
    this.music.gain.value = this.effects.gain.value = 0;
    this.music.connect(master);
    this.effects.connect(master);
    this.noise = context.createBuffer(1, context.sampleRate * 7, context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Reverb: two seconds of fading noise sound like a snowy valley.
    const echo = context.createBuffer(2, context.sampleRate * 2.2, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = echo.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3.2;
    }
    this.room = context.createConvolver();
    this.room.buffer = echo;
    const wet = context.createGain();
    wet.gain.value = 0.24;
    this.music.connect(this.room);
    this.effects.connect(this.room);
    this.room.connect(wet).connect(master);

    this.wind = this.blow(context, 0.7);
    // A narrow band of the same noise whistles like wind around a chimney.
    this.howl = this.blow(context, 9);

    this.applyVolume();
    if (this.wanted) this.play(this.wanted);
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  /** Endless noise through a filter; silent until its gain goes up. */
  private blow(context: AudioContext, narrow: number): { gain: GainNode; filter: BiquadFilterNode } {
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = narrow;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.effects);
    source.start();
    return { gain, filter };
  }

  dispose(): void {
    window.clearInterval(this.timer);
    void this.context?.close();
  }

  /** Hands the next quarter of a second of music to the browser. */
  private schedule(): void {
    const { context, carol } = this;
    if (!context || !carol || context.state !== 'running') return;
    const now = context.currentTime;
    this.harmony = this.harmony.filter(({ at }) => at > now - 2);
    for (const { at, beat, inBar, meter, index, round, chord, notes } of carol.take(now, now + 0.25)) {
      // Every second round is played by a soft pipe, so a carol that goes round does not tire.
      const pipe = round % 2 === 1;
      for (const note of notes) {
        const length = note.beats * beat;
        if (pipe) this.pipe(note.at, note.pitch, 0.13, length);
        else this.bell(note.at, note.pitch + 12, 0.13, Math.max(0.6, length * 1.6), this.voice!);
        this.pluck(note.at, note.pitch, pipe ? 0.05 : 0.12, length);
      }
      if (inBar === 0) {
        this.harmony.push({ at, chord });
        this.bass(at, chord[0] - 12, beat * 1.1);
        for (const pitch of chord) this.pad(at, pitch + 12, 0.022 + this.energy * 0.014, beat * meter);
      }
      if (inBar === 2 && meter === 4) this.bass(at, chord[2] - 12, beat);
      if (inBar % 1 === 0 && inBar > 0) for (const pitch of chord) this.pluck(at, pitch + 12, 0.03, beat * 0.6);
      if (inBar % 1 === 0) this.jingle(at, inBar === 0 ? 0.07 : 0.045);
      if (this.energy > 0.45) this.ping(at, tonesFrom(chord, 79, 3)[(index * 2) % 3]!, 0.03, this.voice!);
    }
  }

  /** The chord that sounds at this time; C major before the first one. */
  private chord(time: number): Chord {
    return this.harmony.filter(({ at }) => at <= time).at(-1)?.chord ?? this.harmony[0]?.chord ?? [48, 52, 55];
  }

  /** Bells running up the chord that sounds now. */
  private chime(at: number, lowest: number, count: number, volume: number, length: number, gap = 0.06): void {
    tonesFrom(this.chord(at), lowest, count).forEach((pitch, i) => this.bell(at + i * gap, pitch, volume, length, this.effects));
  }

  private envelope(at: number, volume: number, length: number, to: AudioNode, attack = 0.004): GainNode {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0004, at + length);
    gain.connect(to);
    return gain;
  }

  private wave(at: number, type: OscillatorType, hertz: number, length: number, to: AudioNode, end?: number): void {
    const oscillator = this.context!.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hertz, at);
    if (end) oscillator.frequency.exponentialRampToValueAtTime(end, at + length);
    oscillator.connect(to);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  /** A small bell: a clear tone with two short overtones, which get weaker for high bells, where they would hurt. */
  private bell(at: number, pitch: number, volume: number, length: number, to: AudioNode): void {
    const hertz = frequency(pitch);
    const bright = Math.min(1, 600 / hertz);
    this.wave(at, 'sine', hertz, length, this.envelope(at, volume, length, to));
    this.wave(at, 'sine', hertz * 3.01, length * 0.4, this.envelope(at, volume * 0.28 * bright, length * 0.4, to));
    this.wave(at, 'sine', hertz * 5.4, length * 0.18, this.envelope(at, volume * 0.12 * bright, length * 0.18, to));
  }

  /** One short, round tone. */
  private ping(at: number, pitch: number, volume: number, to: AudioNode = this.effects): void {
    this.wave(at, 'sine', frequency(pitch), 0.3, this.envelope(at, volume, 0.3, to, 0.008));
    this.wave(at, 'triangle', frequency(pitch - 12), 0.22, this.envelope(at, volume * 0.4, 0.22, to, 0.008));
  }

  /** A wooden pipe: starts softly and holds its tone. */
  private pipe(at: number, pitch: number, volume: number, length: number): void {
    const hold = Math.max(0.12, length * 0.92);
    for (const [ratio, share] of [[1, 1], [2, 0.22], [3, 0.08]] as const) this.wave(at, 'sine', frequency(pitch) * ratio, hold + 0.1, this.swell(at, volume * share, hold, 0.035));
  }

  /** Quiet strings under a whole bar. */
  private pad(at: number, pitch: number, volume: number, length: number): void {
    this.wave(at, 'triangle', frequency(pitch), length + 0.1, this.swell(at, volume, length, 0.22));
  }

  /** Volume that rises, stays and falls, unlike the envelope of a struck bell. */
  private swell(at: number, volume: number, length: number, rise: number): GainNode {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + rise);
    gain.gain.setValueAtTime(volume, at + Math.max(rise, length - 0.08));
    gain.gain.linearRampToValueAtTime(0, at + Math.max(rise, length - 0.08) + 0.12);
    gain.connect(this.voice!);
    return gain;
  }

  private pluck(at: number, pitch: number, volume: number, length: number): void {
    this.wave(at, 'triangle', frequency(pitch), length, this.envelope(at, volume, Math.max(0.15, length), this.voice!, 0.01));
  }

  private bass(at: number, pitch: number, length: number): void {
    this.wave(at, 'triangle', frequency(pitch), length, this.envelope(at, 0.24, length, this.voice!, 0.012));
    this.wave(at, 'sine', frequency(pitch), length, this.envelope(at, 0.14, length, this.voice!, 0.012));
  }

  private tone(at: number, hertz: number, volume: number, length: number, type: OscillatorType, end?: number): void {
    this.wave(at, type, hertz, length, this.envelope(at, volume, length, this.effects, 0.01), end);
  }

  private thump(at: number, volume: number, from: number, to: number): void {
    this.wave(at, 'sine', from, 0.28, this.envelope(at, volume, 0.28, this.effects), to);
  }

  private hiss(at: number, length: number, from: number, to: number, volume: number): void {
    const source = this.context!.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(this.envelope(at, volume, length, this.effects, 0.02));
    source.start(at, Math.random());
    source.stop(at + length + 0.02);
  }

  /** Sleigh bells: a short burst of very high noise. */
  private jingle(at: number, volume: number): void {
    const source = this.context!.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 8200;
    filter.Q.value = 5;
    source.connect(filter).connect(this.envelope(at, volume * 2.2, 0.13, this.voice!));
    source.start(at, Math.random());
    source.stop(at + 0.15);
  }
}
