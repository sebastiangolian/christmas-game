/** The sleighs in Santa's workshop. They look different and fly the same. */
export interface SleighLook {
  id: string;
  name: string;
  /** Stars of the journey needed to use it. */
  stars: number;
  /** Nights on which every wreath was caught. */
  wreaths?: number;
  /** Crowns from daring flights needed as well. */
  crowns?: number;
  /** Opponents of the journey that have to be beaten. */
  rivals?: number;
  /** Windows of the calendar that have to be open. */
  windows?: number;
  body: string;
  dark: string;
  trim: string;
  cushion: string;
  /** Santa's clothes. */
  coat: string;
  /** Colour of the stardust behind it, fresh and fading. */
  dust: string;
  dustEnd: string;
  pattern: 'star' | 'holly' | 'moons' | 'icing' | 'stripes' | 'crystals' | 'waves' | 'crown' | 'wreath';
  /** Own light of the body. */
  glow?: number;
}

const RED = '#cf2233';

export const SLEIGHS: readonly [SleighLook, ...SleighLook[]] = [
  { id: 'classic', name: 'Classic', stars: 0, body: '#c4202f', dark: '#7d0f22', trim: '#ffcf5a', cushion: '#2f6b4f', coat: RED, dust: '#ffd977', dustEnd: '#ff7ab0', pattern: 'star' },
  { id: 'evergreen', name: 'Evergreen', stars: 3, body: '#1f7d4c', dark: '#0d4029', trim: '#f4e3b0', cushion: '#b3263a', coat: RED, dust: '#a8ffb0', dustEnd: '#ffe27a', pattern: 'holly' },
  { id: 'midnight', name: 'Midnight Express', stars: 5, body: '#24357e', dark: '#0e1640', trim: '#c9d8ff', cushion: '#5d3f9e', coat: '#2c3f94', dust: '#9fc0ff', dustEnd: '#c58aff', pattern: 'moons' },
  { id: 'gingerbread', name: 'Gingerbread', stars: 7, body: '#a9632d', dark: '#6b3716', trim: '#fff6ec', cushion: '#e2475b', coat: '#d8485c', dust: '#ffd9a0', dustEnd: '#ff9ab8', pattern: 'icing' },
  { id: 'candy', name: 'Candy Cane', stars: 9, body: '#fff4f2', dark: '#f0c9cc', trim: '#e2304a', cushion: '#2f9f62', coat: RED, dust: '#ffffff', dustEnd: '#ff4b6b', pattern: 'stripes' },
  { id: 'ice', name: 'Ice Crystal', stars: 12, body: '#9fdcff', dark: '#3f86c8', trim: '#ffffff', cushion: '#5d8fd8', coat: '#5aa6dc', dust: '#c9f3ff', dustEnd: '#6fa8ff', pattern: 'crystals', glow: 0.22 },
  { id: 'aurora', name: 'Aurora', stars: 15, body: '#1fc59a', dark: '#5b2fae', trim: '#e6fff6', cushion: '#31206e', coat: '#6a3fc0', dust: '#6dffc0', dustEnd: '#b06bff', pattern: 'waves', glow: 0.3 },
  { id: 'gold', name: 'Solid Gold', stars: 18, body: '#ffc93f', dark: '#b0700f', trim: '#fff3c4', cushion: '#8c1f3c', coat: RED, dust: '#ffe88a', dustEnd: '#ffb02e', pattern: 'crown', glow: 0.18 },
  { id: 'floss', name: 'Candy Floss', stars: 20, body: '#ff9ccb', dark: '#b8558f', trim: '#fff6fb', cushion: '#6fc7e8', coat: '#e86aa6', dust: '#ffc2e2', dustEnd: '#8fdcff', pattern: 'icing', glow: 0.14 },
  { id: 'sunrise', name: 'Sunrise', stars: 23, body: '#ff9d5c', dark: '#a8407c', trim: '#fff0cf', cushion: '#4a4fa8', coat: '#d8486a', dust: '#ffe2a0', dustEnd: '#ff7a9a', pattern: 'waves', glow: 0.2 },
  { id: 'polar', name: 'Polar Star', stars: 26, body: '#f3f6ff', dark: '#6f86d8', trim: '#ffcf5a', cushion: '#c22a3c', coat: RED, dust: '#8fffd0', dustEnd: '#ff7ae0', pattern: 'star', glow: 0.16 },
  { id: 'midnightsparkle', name: 'Midnight Sparkle', stars: 29, body: '#2a1a5e', dark: '#120a30', trim: '#ffd45c', cushion: '#e2304a', coat: '#3a2a86', dust: '#ffe27a', dustEnd: '#ff5fa8', pattern: 'moons', glow: 0.24 },
  { id: 'storm', name: 'Storm Rider', stars: 0, crowns: 5, body: '#39506e', dark: '#16202f', trim: '#ffe45c', cushion: '#7fb4ff', coat: '#2b4a80', dust: '#fff3a0', dustEnd: '#6fa8ff', pattern: 'crystals', glow: 0.12 },
  { id: 'comet', name: 'Comet', stars: 0, crowns: 10, body: '#1b1035', dark: '#0a0618', trim: '#ff9a3c', cushion: '#ff5a4a', coat: '#5a2a8c', dust: '#ffd27a', dustEnd: '#ff4a2a', pattern: 'crown', glow: 0.35 },
  { id: 'slipstream', name: 'Slipstream', stars: 0, rivals: 15, body: '#e9f1ff', dark: '#8aa4d6', trim: '#2f6bff', cushion: '#1d3f9e', coat: '#2b5fd0', dust: '#e4f0ff', dustEnd: '#5fa0ff', pattern: 'waves', glow: 0.14 },
  { id: 'northwind', name: 'North Wind', stars: 0, rivals: 30, body: '#2f9fc4', dark: '#103a63', trim: '#f2fbff', cushion: '#bfe9ff', coat: '#dff4ff', dust: '#ffffff', dustEnd: '#54e0ff', pattern: 'crystals', glow: 0.3 },
  { id: 'forest', name: 'Heart of the Forest', stars: 0, wreaths: 6, body: '#6b2f2a', dark: '#2c4a33', trim: '#9fe0a0', cushion: '#d8323c', coat: '#2c7a48', dust: '#ff8f8f', dustEnd: '#7dff9a', pattern: 'wreath', glow: 0.08 },
  { id: 'candlelight', name: 'Candlelight', stars: 0, windows: 7, body: '#8c3a1e', dark: '#43160f', trim: '#ffd890', cushion: '#ffb347', coat: '#a8302a', dust: '#ffe6a8', dustEnd: '#ff8a3c', pattern: 'star', glow: 0.26 },
  { id: 'advent', name: 'Advent', stars: 0, windows: 24, body: '#0f6142', dark: '#07301f', trim: '#ffd45c', cushion: '#cf2233', coat: RED, dust: '#ffd977', dustEnd: '#7dff9a', pattern: 'wreath', glow: 0.18 },
];

/** For a second sleigh in the same picture: one that nobody takes for the first. */
export const otherSleigh = ({ id }: SleighLook): SleighLook => sleighById(id === 'classic' || id === 'candlelight' || id === 'forest' || id === 'candy' ? 'ice' : 'classic');

export const sleighById = (id: string): SleighLook => SLEIGHS.find((look) => look.id === id) ?? SLEIGHS[0];
