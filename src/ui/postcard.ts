export const GREETINGS = [
  'Merry Christmas!', 'Happy New Year!', 'Happy Holidays!', 'Season\u2019s Greetings!', 'Peace and Joy!', 'Wesołych Świąt!', 'Frohe Weihnachten!', 'Joyeux Noël !', '¡Feliz Navidad!',
] as const;

export interface Card {
  greeting: string;
  /** Who sends it; may be empty. */
  from: string;
  /** Where the picture was taken: `in Snowy Hollow`. */
  place: string;
  delivered: number;
  rating: number;
  date: Date;
}

/** Size of the card, and of the picture on it, in pixels. */
export const CARD = { width: 1500, height: 1060 };
const EDGE = 26;
const MARGIN = 58;
export const PHOTO = { width: CARD.width - MARGIN * 2, height: 760 };

const DISPLAY = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const TEXT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/** Longest names still fit beside the stamp. */
const fit = (paint: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, room: number): void => {
  do paint.font = font(size);
  while (paint.measureText(text).width > room && (size -= 2) > 16);
};

const starPath = (paint: CanvasRenderingContext2D, x: number, y: number, radius: number): void => {
  paint.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.45 : radius;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    paint.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  paint.closePath();
};

const stamp = (paint: CanvasRenderingContext2D, x: number, y: number, rating: number): void => {
  const [w, h] = [150, 178];
  paint.save();
  paint.translate(x, y);
  paint.rotate(0.05);
  paint.fillStyle = '#ffffff';
  paint.shadowColor = 'rgb(60 40 20 / 0.35)';
  paint.shadowBlur = 10;
  paint.shadowOffsetY = 3;
  paint.fillRect(-w / 2, -h / 2, w, h);
  paint.shadowColor = 'transparent';
  // Bites of the perforation, in the colour of the card.
  paint.fillStyle = '#fffaf0';
  for (let i = 0; i <= 10; i++) for (const side of [-1, 1]) {
    paint.beginPath();
    paint.arc(-w / 2 + (i * w) / 10, (side * h) / 2, 5, 0, 7);
    paint.fill();
  }
  for (let i = 0; i <= 12; i++) for (const side of [-1, 1]) {
    paint.beginPath();
    paint.arc((side * w) / 2, -h / 2 + (i * h) / 12, 5, 0, 7);
    paint.fill();
  }
  const sky = paint.createLinearGradient(0, -h / 2, 0, h / 2);
  sky.addColorStop(0, '#0b1534');
  sky.addColorStop(1, '#2f55ad');
  paint.fillStyle = sky;
  paint.fillRect(-w / 2 + 13, -h / 2 + 13, w - 26, h - 26);
  // A tree in three layers with a star.
  paint.fillStyle = '#2f9f62';
  for (const [top, wide, tall] of [[-48, 22, 34], [-26, 33, 40], [0, 44, 46]] as const) {
    paint.beginPath();
    paint.moveTo(0, top);
    paint.lineTo(wide, top + tall);
    paint.lineTo(-wide, top + tall);
    paint.fill();
  }
  paint.fillStyle = '#8a5636';
  paint.fillRect(-7, 46, 14, 10);
  paint.fillStyle = '#ffd45c';
  starPath(paint, 0, -50, 13);
  paint.fill();
  for (let i = 0; i < 3; i++) {
    paint.fillStyle = i < rating ? '#ffd45c' : 'rgb(255 255 255 / 0.25)';
    starPath(paint, (i - 1) * 27, 66, 10);
    paint.fill();
  }
  paint.restore();
};

const postmark = (paint: CanvasRenderingContext2D, x: number, y: number, date: Date): void => {
  paint.save();
  paint.translate(x, y);
  paint.rotate(-0.2);
  paint.strokeStyle = paint.fillStyle = 'rgb(40 52 104 / 0.72)';
  paint.lineWidth = 4;
  for (const radius of [66, 45]) {
    paint.beginPath();
    paint.arc(0, 0, radius, 0, 7);
    paint.stroke();
  }
  // Waves of the cancelling machine run to the left.
  paint.lineWidth = 3;
  for (let row = -2; row <= 2; row++) {
    paint.beginPath();
    for (let i = 0; i <= 40; i++) paint.lineTo(-72 - i * 4, row * 17 + Math.sin(i * 0.55) * 5);
    paint.stroke();
  }
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.font = `700 24px ${TEXT}`;
  paint.fillText(date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase(), 0, -11);
  paint.fillText(String(date.getFullYear()), 0, 15);
  paint.restore();
};

/** Draws the card around a picture of the scene. */
export const drawCard = (photo: CanvasImageSource, card: Card): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const paint = canvas.getContext('2d')!;
  // Airmail stripes around cream paper.
  paint.fillStyle = '#fffaf0';
  paint.fillRect(0, 0, CARD.width, CARD.height);
  for (let i = -30; i < 70; i++) {
    paint.fillStyle = i % 2 ? '#d8303f' : '#2f8f5b';
    paint.beginPath();
    const x = i * 52;
    paint.moveTo(x, 0);
    paint.lineTo(x + 28, 0);
    paint.lineTo(x + 28 - CARD.height * 0.6, CARD.height);
    paint.lineTo(x - CARD.height * 0.6, CARD.height);
    paint.fill();
  }
  paint.fillStyle = '#fffaf0';
  paint.fillRect(EDGE, EDGE, CARD.width - EDGE * 2, CARD.height - EDGE * 2);
  paint.drawImage(photo, MARGIN, MARGIN, PHOTO.width, PHOTO.height);
  paint.strokeStyle = 'rgb(60 40 20 / 0.25)';
  paint.lineWidth = 2;
  paint.strokeRect(MARGIN, MARGIN, PHOTO.width, PHOTO.height);
  const below = MARGIN + PHOTO.height;
  paint.textAlign = 'left';
  paint.textBaseline = 'alphabetic';
  paint.fillStyle = '#b3202f';
  fit(paint, card.greeting, (size) => `700 ${size}px ${DISPLAY}`, 96, 960);
  paint.fillText(card.greeting, MARGIN + 6, below + 90);
  paint.fillStyle = '#3a3040';
  const presents = card.delivered ? `${card.delivered} ${card.delivered === 1 ? 'present' : 'presents'} delivered ${card.place}` : `Written ${card.place}`;
  fit(paint, presents, (size) => `500 ${size}px ${TEXT}`, 32, 960);
  paint.fillText(presents, MARGIN + 8, below + (card.from ? 152 : 160));
  if (card.from) {
    fit(paint, `From ${card.from}`, (size) => `italic 600 ${size}px ${DISPLAY}`, 38, 960);
    paint.fillText(`From ${card.from}`, MARGIN + 8, below + 194);
  }
  stamp(paint, CARD.width - MARGIN - 82, below + 116, card.rating);
  postmark(paint, CARD.width - MARGIN - 196, below + 128, card.date);
  return canvas;
};
