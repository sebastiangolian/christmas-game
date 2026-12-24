import { describe, expect, it } from 'vitest';
import { readChords, readMelody, silentNight, songBeats, SONGS } from '../src/audio/songs';

describe.each([...Object.values(SONGS), silentNight])('$title', (song) => {
  it('has full bars and a chord for each of them', () => {
    const bars = song.melody.split('|');
    expect(readChords(song)).toHaveLength(bars.length);
    expect(songBeats(song)).toBe(bars.length * song.meter);
    bars.forEach((bar, i) => {
      const beats = bar.trim().split(/\s+/).reduce((sum, word) => sum + Number(word.split(':')[1] ?? 1), 0);
      expect(beats, `bar ${i + 1}: ${bar.trim()}`).toBe(song.meter);
    });
  });

  it('has chords that go with the tune', () => {
    const chords = readChords(song);
    readMelody(song).forEach((bar, i) => {
      if (!bar.length) return;
      const tones = chords[i]!.map((pitch) => pitch % 12);
      const fitting = bar.filter(({ pitch }) => tones.includes(pitch % 12)).reduce((sum, { beats }) => sum + beats, 0);
      const all = bar.reduce((sum, { beats }) => sum + beats, 0);
      expect(fitting / all, `bar ${i + 1}`).toBeGreaterThan(0.24);
    });
  });

  it('stays in the range of a music box', () => {
    for (const note of readMelody(song).flat()) {
      expect(note.pitch).toBeGreaterThanOrEqual(60);
      expect(note.pitch).toBeLessThanOrEqual(86);
    }
  });
});
