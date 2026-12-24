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

  it('stays in the range of a music box', () => {
    for (const note of readMelody(song).flat()) {
      expect(note.pitch).toBeGreaterThanOrEqual(60);
      expect(note.pitch).toBeLessThanOrEqual(86);
    }
  });
});
