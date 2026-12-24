import type { FlightEvent } from '../game/flight';
import { frequency, readChords, readMelody, songBeats, type Note, type Song } from './songs';

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

interface Playing {
  song: Song;
  notes: Note[];
  chords: [number, number, number][];
  beats: number;
  /** Time of beat 0 of the current round. */
  origin: number;
  /** Next half beat to schedule. */
  next: number;
}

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
  private playing: Playing | null = null;
  private wanted: { song: Song; tempo: number } | null = null;
  private timer = 0;
  private musicOn = true;
  private effectsOn = true;

  /** Call from a click or key press. */
  unlock(): void {
    if (!this.context) this.build();
    if (this.context!.state === 'suspended' && !document.hidden) void this.context!.resume();
  }

  set(music: boolean, effects: boolean): void {
    this.musicOn = music;
    this.effectsOn = effects;
    if (!this.context) return;
    const now = this.context.currentTime;
    this.music.gain.setTargetAtTime(music ? 0.5 : 0, now, 0.05);
    this.effects.gain.setTargetAtTime(effects ? 0.75 : 0, now, 0.05);
  }

  /** Changes the carol. `tempo` scales its speed. */
  play(song: Song | null, tempo = 1): void {
    this.wanted = song && { song, tempo };
    if (!this.context) return;
    if (!song) {
      this.playing = null;
      return;
    }
    if (this.playing?.song === song) return;
    this.playing = {
      song: { ...song, tempo: song.tempo * tempo }, notes: readMelody(song).flat(), chords: readChords(song), beats: songBeats(song),
      origin: this.context.currentTime + 0.15, next: 0,
    };
    this.playing.song.title = song.title;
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
    this.wind.gain.gain.setTargetAtTime(force * 0.11, now, 0.2);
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
        this.hiss(now, 0.22, 700, 2600, 0.22);
        break;
      case 'delivered': {
        const base = 67 + Math.min(7, event.combo);
        const steps = event.target.gold ? [0, 4, 7, 12, 16, 19, 24] : event.perfect ? [0, 4, 7, 12, 16] : [0, 4, 7];
        steps.forEach((step, i) => this.bell(now + i * 0.065, base + step, 0.3, 0.9, this.effects));
        this.thump(now, 0.35, 190, 90);
        break;
      }
      case 'star':
        this.bell(now, 79 + PENTATONIC[Math.min(event.streak, PENTATONIC.length - 1)]!, 0.13, 0.35, this.effects);
        break;
      case 'pickup':
        [0, 5, 9, 12, 17].forEach((step, i) => this.bell(now + i * 0.05, 72 + step, 0.22, 0.6, this.effects));
        if (event.pickup.kind === 'comet') this.hiss(now, 1.4, 300, 5000, 0.3);
        break;
      case 'multiplier':
        if (event.value > 1) [0, 7, 12].forEach((step, i) => this.bell(now + 0.1 + i * 0.08, 84 + step, 0.16, 0.8, this.effects));
        break;
      case 'hit':
        this.thump(now, 0.9, 160, 40);
        this.hiss(now, 0.45, 2400, 300, 0.5);
        break;
      case 'smashed':
        this.thump(now, 0.6, 220, 60);
        this.hiss(now, 0.5, 900, 4200, 0.4);
        break;
      case 'wasted':
        this.thump(now, 0.3, 120, 60);
        this.hiss(now, 0.16, 1200, 400, 0.12);
        break;
      case 'passed':
        this.tone(now, frequency(58), 0.12, 0.35, 'triangle', frequency(53));
        break;
      case 'wreath':
        [0, 4, 7, 11].forEach((step, i) => this.bell(now + i * 0.045, 72 + Math.min(12, event.streak * 2) + step, 0.2, 0.8, this.effects));
        this.hiss(now, 0.35, 900, 3200, 0.16);
        break;
      case 'close':
        this.hiss(now, 0.3, 3000, 900, 0.25);
        this.bell(now + 0.05, 88, 0.12, 0.4, this.effects);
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
        [0, 4, 7, 12].forEach((step, i) => this.bell(now + i * 0.06, 62 + event.warmth + step, 0.26, 0.9, this.effects));
        break;
      case 'warm':
        [48, 55, 60, 64, 67, 72, 76, 79, 84, 88].forEach((pitch, i) => this.bell(now + i * 0.09, pitch, 0.3, 2.4, this.effects));
        this.hiss(now, 2.4, 4000, 300, 0.35);
        break;
      case 'arrived':
        [60, 64, 67, 72, 76, 79, 84].forEach((pitch, i) => this.bell(now + i * 0.11, pitch, 0.3, 2, this.effects));
        break;
      case 'lost':
        [67, 63, 60, 55].forEach((pitch, i) => this.tone(now + i * 0.2, frequency(pitch), 0.2, 0.4, 'triangle'));
        break;
    }
  }

  /** A star of the result, 1 to 3. */
  award(n: number): void {
    if (!this.context) return;
    const at = this.context.currentTime + n * 0.22;
    [0, 7, 12].forEach((step, i) => this.bell(at + i * 0.05, 69 + n * 4 + step, 0.28, 1.2, this.effects));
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
    if (this.context) this.bell(this.context.currentTime, 84, 0.1, 0.25, this.effects);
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
    this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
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

    this.set(this.musicOn, this.effectsOn);
    this.music.gain.value = this.musicOn ? 0.5 : 0;
    this.effects.gain.value = this.effectsOn ? 0.75 : 0;
    if (this.wanted) this.play(this.wanted.song, this.wanted.tempo);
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
    const { context, playing } = this;
    if (!context || !playing || context.state !== 'running') return;
    const { song, notes, chords, beats } = playing;
    const beat = 60 / song.tempo;
    // After a long break start from here instead of playing everything that was missed.
    const due = playing.origin + playing.next * 0.5 * beat;
    // After a busy moment the song goes on a little later. Late notes would all sound at once.
    if (due < context.currentTime) playing.origin += context.currentTime - due + 0.02;
    while (playing.origin + playing.next * 0.5 * beat < context.currentTime + 0.25) {
      const position = playing.next * 0.5;
      const at = playing.origin + position * beat;
      for (const note of notes) {
        if (note.at < position || note.at >= position + 0.5) continue;
        const start = at + (note.at - position) * beat;
        this.bell(start, note.pitch + 12, 0.2, Math.max(0.5, note.beats * beat * 1.6), this.music);
        this.pluck(start, note.pitch, 0.1, note.beats * beat);
        if (this.energy > 0.7) this.bell(start, note.pitch + 24, 0.05, 0.4, this.music);
      }
      const chord = chords[Math.floor(position / song.meter)]!;
      const inBar = position % song.meter;
      if (inBar === 0) this.bass(at, chord[0] - 12, beat * 1.1);
      if (inBar === 2 && song.meter === 4) this.bass(at, chord[2] - 12, beat);
      if (inBar % 1 === 0 && inBar > 0) for (const pitch of chord) this.pluck(at, pitch + 12, 0.035, beat * 0.6);
      if (inBar % 1 === 0) this.jingle(at, 0.055 + (inBar === 0 ? 0.03 : 0));
      if (this.energy > 0.2 && inBar % 1 === 0.5) this.jingle(at, 0.03);
      if (this.energy > 0.45) this.bell(at, chord[(playing.next * 2) % 3]! + 24, 0.045, 0.3, this.music);
      playing.next++;
      if (playing.next * 0.5 >= beats) {
        playing.origin += beats * beat;
        playing.next = 0;
      }
    }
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

  /** A small bell: a clear tone with two high, short overtones. */
  private bell(at: number, pitch: number, volume: number, length: number, to: AudioNode): void {
    const hertz = frequency(pitch);
    this.wave(at, 'sine', hertz, length, this.envelope(at, volume, length, to));
    this.wave(at, 'sine', hertz * 3.01, length * 0.4, this.envelope(at, volume * 0.28, length * 0.4, to));
    this.wave(at, 'sine', hertz * 5.4, length * 0.18, this.envelope(at, volume * 0.14, length * 0.18, to));
  }

  private pluck(at: number, pitch: number, volume: number, length: number): void {
    this.wave(at, 'triangle', frequency(pitch), length, this.envelope(at, volume, Math.max(0.15, length), this.music, 0.01));
  }

  private bass(at: number, pitch: number, length: number): void {
    this.wave(at, 'triangle', frequency(pitch), length, this.envelope(at, 0.24, length, this.music, 0.012));
    this.wave(at, 'sine', frequency(pitch), length, this.envelope(at, 0.14, length, this.music, 0.012));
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
    source.connect(filter).connect(this.envelope(at, volume * 2.2, 0.13, this.music));
    source.start(at, Math.random());
    source.stop(at + 0.15);
  }
}
