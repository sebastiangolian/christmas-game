import type { Land } from '../game/nights';

/**
 * Old carols, all in the public domain. A bar is written as `note:beats`, bars are separated by `|`,
 * `-` is a rest. Every bar has one chord.
 */
export interface Song {
  title: string;
  /** Quarter notes per minute. */
  tempo: number;
  /** Quarter notes in a bar. */
  meter: 3 | 4;
  melody: string;
  chords: string;
}

const jingleBells: Song = {
  title: 'Jingle Bells (J. L. Pierpont, 1857)',
  tempo: 176,
  meter: 4,
  melody: `
    G4 E5 D5 C5 | G4:3 G4:.5 G4:.5 | G4 E5 D5 C5 | A4:4 | A4 F5 E5 D5 | B4:4 | G5 G5 F5 D5 | E5:4 |
    G4 E5 D5 C5 | G4:4 | G4 E5 D5 C5 | A4:3 A4 | A4 F5 E5 D5 | G5 G5 G5 G5 | A5 G5 F5 D5 | C5:2 G5:2 |
    E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | E5 D5 D5 E5 | D5:2 G5:2 |
    E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | G5 G5 F5 D5 | C5:4`,
  chords: 'C C C F F G G C C C C F F G G C C C C C F C D G C C C C F C G C',
};

const christmasTree: Song = {
  title: 'O Tannenbaum (German folk tune)',
  tempo: 112,
  meter: 3,
  melody: `
    -:2 C5 | F5:.75 F5:.25 F5:1.5 G5:.5 | A5:.75 A5:.25 A5:1.5 A5:.5 | G5:.5 A5:.5 Bb5 E5 | G5 F5 C5 |
    F5:.75 F5:.25 F5:1.5 G5:.5 | A5:.75 A5:.25 A5:1.5 A5:.5 | G5:.5 A5:.5 Bb5 E5 | G5 F5 -:.5 C6:.5 |
    C6:.5 A5:.5 D6:1.5 C6:.5 | C6:.5 Bb5:.5 Bb5:1.5 Bb5:.5 | Bb5:.5 G5:.5 C6:1.5 Bb5:.5 | Bb5:.5 A5:.5 A5 C5 |
    F5:.75 F5:.25 F5:1.5 G5:.5 | A5:.75 A5:.25 A5:1.5 A5:.5 | G5:.5 A5:.5 Bb5 E5 | G5 F5:2`,
  chords: 'F F F C F F F C F F Gm C F F F C F',
};

const wishYou: Song = {
  title: 'We Wish You a Merry Christmas (English carol)',
  tempo: 168,
  meter: 3,
  melody: `
    -:2 G4 | C5 C5:.5 D5:.5 C5:.5 B4:.5 | A4 A4 A4 | D5 D5:.5 E5:.5 D5:.5 C5:.5 | B4 G4 G4 | E5 E5:.5 F5:.5 E5:.5 D5:.5 | C5 A4 G4:.5 G4:.5 | A4 D5 B4 | C5:2 G4 |
    C5 C5 C5 | B4:2 B4 | C5 B4 A4 | G4:2 D5 | E5 D5 C5 | G5 G4 G4:.5 G4:.5 | A4 D5 B4 | C5:2 -`,
  chords: 'C C F D G E Am G C C G Am G C C G C',
};

const bells: Song = {
  title: 'Shchedryk (M. Leontovych, 1916)',
  tempo: 184,
  meter: 3,
  melody: `
    Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 |
    Bb5 A5:.5 Bb5:.5 G5 | Bb5 A5:.5 Bb5:.5 G5 | Bb5 A5:.5 Bb5:.5 G5 | Bb5 A5:.5 Bb5:.5 G5 |
    D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 |
    G5 G5 G5:.5 F5:.5 | Eb5 Eb5 Eb5:.5 D5:.5 | C5 C5 C5:.5 D5:.5 | Eb5 D5:2 |
    G5 G5 G5:.5 F5:.5 | Eb5 Eb5 Eb5:.5 D5:.5 | C5 C5 C5:.5 D5:.5 | Eb5 D5:2 |
    D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 | C5:.5 D5:.5 C5 Bb4 | D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 | C5:.5 D5:.5 C5 Bb4 |
    Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | G4:3`,
  chords: 'Gm Gm Gm Gm Gm Bb Eb Gm Gm Bb Eb Bb Gm Eb Cm D Gm Eb Cm D D Gm D Gm Gm Eb Bb Gm',
};

const deckTheHalls: Song = {
  title: 'Deck the Halls (Welsh tune, 16th century)',
  tempo: 184,
  meter: 4,
  melody: `
    G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
    G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
    D5:1.5 E5:.5 F5 D5 | E5:1.5 F5:.5 G5 D5 | E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 | B5 A5 G5:2 |
    G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5 D5 C5:2`,
  chords: 'C C G C C C G C G C D G C C F C',
};

const godRestYe: Song = {
  title: 'God Rest Ye Merry, Gentlemen (English carol)',
  tempo: 168,
  meter: 4,
  melody: `
    -:3 E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 B4 |
    C5 A4 B4 C5 | D5 E5 B4 A4 | G4 E4 F#4 G4 | A4:2 G4 A4 | B4:2 C5 B4 | B4 A4 G4 F#4 | E4:2 G4:.5 F#4:.5 E4 | A4:2 G4 A4 |
    B4 C5 D5 E5 | B4 A4 G4 F#4 | E4:4`,
  chords: 'Em Em Em C B Em Em C B Am G Em D G B Em D G B Em',
};

export const silentNight: Song = {
  title: 'Silent Night (F. X. Gruber, 1818)',
  tempo: 92,
  meter: 3,
  melody: `
    G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 |
    A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 |
    D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5 G4 E4 | G4:1.5 F4:.5 D4 | C4:3 | -:3`,
  chords: 'C C C C G G C C F F C C F F C C G G C C C G C C',
};

/** The first eight bars are Tchaikovsky's. The middle part was written for this game. */
const sugarPlum: Song = {
  title: 'Dance of the Sugar Plum Fairy (P. I. Tchaikovsky, 1892)',
  tempo: 176,
  meter: 4,
  melody: `
    -:3 G5:.5 E5:.5 | G5 F#5 D#5 E5 | D5:.5 D5:.5 D5 C#5:.5 C#5:.5 C#5 | C5:.5 C5:.5 C5 B4:.5 E5:.5 C5:.5 E5:.5 |
    B4 -:2 G4:.5 E4:.5 | G4 F#4 C5 B4 | G5:.5 G5:.5 G5 F#5:.5 F#5:.5 F#5 | E5:.5 E5:.5 E5 D#5:.5 F#5:.5 E5:.5 F#5:.5 |
    D#5 -:2 G5:.5 E5:.5 | G5 F#5 D#5 E5 | D5:.5 D5:.5 D5 C#5:.5 C#5:.5 C#5 | C5:.5 C5:.5 C5 B4:.5 E5:.5 C5:.5 E5:.5 |
    B4 -:2 B4 | A4 C5 E5 A5 | G5:.5 F#5:.5 G5 E5:2 | A4 C5 F#5 A5 | G5:.5 F#5:.5 E5 B4:2 |
    A4 C5 E5 A5 | G5 F#5 E5 D#5 | E5 B4 G4 B4 | E4:3 -`,
  chords: 'Em Em G Am Em Em Em B B Em G Am Em Am Em D Em Am B Em Em',
};

const angels: Song = {
  title: 'Angels We Have Heard on High (French carol)',
  tempo: 176,
  meter: 4,
  melody: `
    A4 A4 A4 C5 | C5:1.5 Bb4:.5 A4:2 | A4 G4 A4 C5 | A4:1.5 G4:.5 F4:2 |
    A4 A4 A4 C5 | C5:1.5 Bb4:.5 A4:2 | A4 G4 A4 C5 | A4:1.5 G4:.5 F4:2 |
    C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5 | Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5 | A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5 | G4:1.5 C4:.5 C4:2 |
    F4 G4 A4 Bb4 | A4:2 G4:2 |
    C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5 | Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5 | A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5 | G4:1.5 C4:.5 C4:2 |
    F4 G4 A4 Bb4 | A4:2 G4:2 | F4:4`,
  chords: 'F F C F F F C F F Gm F C F C F Gm F C F C F',
};

const comeAllYe: Song = {
  title: 'O Come, All Ye Faithful (J. F. Wade, 1743)',
  tempo: 160,
  meter: 4,
  melody: `
    -:3 G4 | G4:2 D4 G4 | A4:2 D4:2 | B4 A4 B4 C5 | B4:2 A4 G4 | G4:2 F#4 E4 | F#4 G4 A4 B4 | F#4:2 E4:1.5 D4:.5 | D4:4 |
    D5:2 C5 B4 | C5:2 B4:2 | A4 B4 G4 A4 | F#4:1.5 E4:.5 D4 G4 | G4 F#4 G4 A4 | G4:2 D4 B4 | B4 A4 B4 C5 | B4:2 A4 B4 |
    C5 B4 A4 G4 | F#4:2 G4 C5 | B4:2 A4:1.5 G4:.5 | G4:4`,
  chords: 'G G D G G Em D A D G C D D G G G G Am D D G',
};

const auldLangSyne: Song = {
  title: 'Auld Lang Syne (Scottish folk tune)',
  tempo: 138,
  meter: 4,
  melody: `
    -:3 C4 | F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 F4:.5 A4 C5 | D5:3 D5 |
    C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 D5 |
    C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 D5 | C5:1.5 A4:.5 A4 C5 | D5:3 F5 |
    C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:4`,
  chords: 'F F C F Bb F C Bb F F C F Bb F C Bb F',
};

export const SONGS: Record<Land, Song> = {
  hollow: jingleBells,
  pines: christmasTree,
  harbour: wishYou,
  peaks: bells,
  city: deckTheHalls,
  blizzard: godRestYe,
  candy: sugarPlum,
  clouds: angels,
  pole: comeAllYe,
  newyear: auldLangSyne,
};

export interface Note {
  /** Beats from the start of the song. */
  at: number;
  beats: number;
  /** MIDI number. */
  pitch: number;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const pitchOf = (name: string): number => {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`Unknown note "${name}"`);
  return (Number(match[3]) + 1) * 12 + STEPS[match[1]!]! + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0);
};

/** Bars of a song as notes. */
export const readMelody = (song: Song): Note[][] =>
  song.melody.split('|').map((bar, index) => {
    let at = index * song.meter;
    return bar.trim().split(/\s+/).flatMap((word) => {
      const [name, beats = '1'] = word.split(':');
      const note = { at, beats: Number(beats), pitch: name === '-' ? 0 : pitchOf(name!) };
      at += note.beats;
      return name === '-' ? [] : [note];
    });
  });

/** Root, third and fifth of every bar, in the octave below middle C. */
export const readChords = (song: Song): [number, number, number][] =>
  song.chords.split(' ').map((name) => {
    const minor = name.endsWith('m');
    const root = 48 + (pitchOf(`${minor ? name.slice(0, -1) : name}4`) % 12);
    return [root, root + (minor ? 3 : 4), root + 7];
  });

export const songBeats = (song: Song): number => song.chords.split(' ').length * song.meter;

export const frequency = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
