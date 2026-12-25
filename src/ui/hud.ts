import { CHUNK, DARE, type Hazard } from '../game/course';
import { DAWN } from '../game/dawn';
import { WAGONS } from '../game/express';
import { nextRank, type Rank } from '../game/ranks';
import type { Known } from '../store';
import { isLost, isSure, progressOf } from '../game/wishes';
import { wishIcon } from './panels/parts';
import { HEART_SIZE } from '../game/giant';
import type { Fault, FlightEvent } from '../game/events';
import type { Flight } from '../game/flight';
import type { Opponent } from '../game/rivals';
import { MARK, type Rival } from '../game/trace';
import type { Device } from '../input';
import type { Wish } from '../game/wishes';
import { icons } from './icons';
import { escape } from './text';

/** Who does what on one sleigh. The device is the one that steers. */
export const ROLES: Record<Device, string> = {
  keys: 'One steers with the arrows, the other throws with Space or the mouse',
  mouse: 'One steers with the mouse, the other throws with Space',
  touch: 'One drags to steer, the other taps to throw',
  pad: 'One steers with the stick, the other throws with A',
};

const HINTS: Record<Device, { steer: string; throw: string }> = {
  keys: { steer: 'Arrow keys steer the sleigh', throw: 'Space throws a present' },
  mouse: { steer: 'Steer with the mouse or the arrow keys', throw: 'Click to throw a present' },
  touch: { steer: 'Drag anywhere to steer', throw: 'Tap to throw' },
  pad: { steer: 'The left stick steers', throw: 'Press A to throw a present' },
};

/** Long enough to read it twice; then the view is free again. */
const HINT_TIME = 4;
/** Flights on which the blue stars are explained, unless somebody catches a whole trail before. */
const DARE_HINTS = 3;
/** Flights on which the train is explained to somebody who never flies there. */
const EXPRESS_HINTS = 3;
/** Seconds until dawn from which on the clock turns red. */
const DAWN_SOON = 8;
/** Somebody of the story flies along: said on the first flights. */
const OPPONENT_HINTS = 3;
/** So many points behind, and with less than half of theirs, there is no race any more. */
const HOPELESS = 5000;
/** Curtains of lanterns until everybody knows what the arrows mean. */
const CURTAIN_HINTS = 4;
/** What is explained during a flight, how often, and the seconds somebody needs to read it. */
type Lesson = 'drifts' | 'feasts' | 'snowmen' | 'jellies' | 'buoys';
const LESSONS = 3;
const TIME_TO_READ = 1.4;
/** For nights that bring something everybody can try at once. */
const NEW_TONIGHT: Record<string, string> = {
  harbour: 'New tonight: balloons, and blue stars close beside them. Dare to follow a trail',
  peaks: 'New tonight: arches of ice. Fly through the middle',
  newyear: 'New tonight: rockets. A thin line shows where one will rise',
};
/** The first chimney is close, metres. */
const NEWS_UNTIL = 105;
const ROLES_UNTIL = 55;
/** Seconds for the letters at the beginning. */
const READING = 5;

/** Says what to do better next time. */
const FAULTS: Record<Fault, string> = { early: 'Too early', late: 'Too late', left: 'Too far left', right: 'Too far right' };

const number = new Intl.NumberFormat('en-US');

/** The display during a flight. Writes to the page only when a value changes. */
export class Hud {
  readonly element = document.createElement('div');
  private readonly shown = new Map<string, string>();
  private readonly floats: HTMLElement[] = [];
  /** For screen readers. Beside the display, which is silent as soon as the flight is over. */
  readonly spoken = document.createElement('div');
  private readonly words: string[] = [];
  private knowsHow = false;
  /** Seconds to midnight that were shown last. */
  private countdown = 11;
  /** Has said that the dawn is near. */
  private warned = false;
  /** What the event that comes next has brought in a race against the dawn. */
  private seconds: number | null = null;
  private multiplier = 1;
  /** What the multiplier was, when it has just gone down. */
  private lowered: number | null = null;
  /** The mark at which the points were compared last. */
  private compared = -1;
  private readonly post: HTMLElement;
  /** The letters that this flight can still answer. */
  private wishes: readonly Wish[] = [];
  private score = 0;
  /** The longest endless flight, until this one is longer. */
  private record = 0;
  /** The same, but it stays. */
  private best = 0;
  /** What nobody has to explain any more, also after a break of a year. */
  known: Known = { express: false, magpie: false, dares: false, crown: false, ghost: false, curtains: 0, drifts: 0, feasts: 0, snowmen: 0, jellies: 0, buoys: 0, daresTold: 0, expressTold: 0, opponents: 0 };
  /** The next rank of Endless Night on this flight. */
  private ahead: Rank | null = null;
  /** Seconds the hint about the train has been there on this flight. */
  private expressHint = 0;
  private dareHint = 0;
  /** Who flies along on this flight, as long as it is worth a word. */
  private opponent: Opponent | null = null;
  /** How far the curtains of lanterns have been counted on this flight. */
  private lastCurtain = 0;
  private lesson: { about: Lesson; id: number; shown: number } | null = null;
  /** Whoever flies along has been introduced on this flight. */
  private introduced = false;
  /** What is new on this flight, once somebody has looked. */
  private fresh: string | null = null;
  /** The words about the last present. */
  private gained: HTMLElement | null = null;
  /** Stars of a blue trail caught so far, and how long that is still worth a word. */
  private trail = { count: 0, left: 0 };
  /** The news in the middle: only one at a time, and the more important one stays. */
  private news: { item: HTMLElement; rank: number; at: number } | null = null;
  /** Two players on one sleigh. */
  pair = false;
  /** This night has no star yet. */
  isFirst = false;
  /** The player has moved the sleigh to the side on this flight. */
  private steered = false;

  constructor(
    onPause: () => void,
    onThrow: () => void,
  ) {
    this.element.className = 'hud';
    this.element.setAttribute('role', 'region');
    this.element.setAttribute('aria-label', 'Flight');
    this.element.innerHTML = `
      <div class="hud-left">
        <div class="hearts" data-slot="hearts" role="img"></div>
        <div class="score"><span class="sr">Score</span><b data-slot="score">0</b></div>
        <div class="lead-by" data-slot="lead"></div>
      </div>
      <div class="hud-middle">
        <div class="route" aria-hidden="true"><i data-slot="route"></i><span class="route-sleigh" data-slot="sleigh">${icons.sleigh}</span><span class="route-tree">${icons.tree}</span></div>
        <div class="distance" data-slot="distance"></div>
      </div>
      <div class="hud-right">
        <div class="tally">${icons.gift}<span class="sr">Delivered</span><b data-slot="gifts"></b></div>
        <div class="tally tally-star">${icons.star}<span class="sr">Stars</span><b data-slot="stars"></b></div>
        <button type="button" class="round" data-pause aria-label="Pause">${icons.pause}</button>
      </div>
      <div class="combo" data-slot="combo"></div>
      <div class="goals" data-slot="goals"></div>
      <div class="giant" data-slot="giant"></div>
      <div class="powers" data-slot="powers"></div>
      <div class="post" data-post></div>
      <div class="hint" data-slot="hint"></div>
      <div class="wanted" data-slot="wanted" aria-hidden="true"></div>
      <div class="ready" data-slot="ready"></div>
      <div class="hand" aria-hidden="true">${icons.hand}</div>
      <button type="button" class="throw" data-throw aria-label="Throw a present">${icons.gift}</button>
      <div class="floats" aria-hidden="true"></div>
      <div class="hurt" aria-hidden="true"></div>`;
    this.element.querySelector('[data-pause]')!.addEventListener('click', onPause);
    const button = this.element.querySelector<HTMLElement>('[data-throw]')!;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onThrow();
    });
    this.spoken.className = 'sr';
    this.spoken.setAttribute('aria-live', 'polite');
    this.spoken.dataset.spoken = '';
    this.post = this.element.querySelector('[data-post]')!;
  }

  /** `wishes`: letters to show for the first moments. `record`: metres of the longest endless flight. */
  reset(wishes: readonly Wish[] = [], knowsHow = false, record = 0, race = false): void {
    this.record = record;
    this.best = record;
    this.ahead = nextRank(0, race);
    this.warned = false;
    this.seconds = null;
    this.knowsHow = knowsHow;
    this.shown.clear();
    this.wishes = wishes;
    this.compared = -1;
    this.countdown = 11;
    this.multiplier = 1;
    this.lowered = null;
    this.set('lead', '');
    this.expressHint = 0;
    this.dareHint = 0;
    this.opponent = null;
    this.lastCurtain = 0;
    this.lesson = null;
    this.fresh = null;
    this.introduced = false;
    this.trail = { count: 0, left: 0 };
    this.news = null;
    this.steered = false;
    this.score = 0;
    this.floats.splice(0).forEach((item) => item.remove());
    this.element.classList.remove('is-hurt');
    this.post.innerHTML = wishes.length ? `<b>${wishes.length > 1 ? 'Letters for this night' : 'A letter for this night'}</b>${wishes.map(({ from, text, measure }) => `<span>${wishIcon(measure)}<span><i>${from}</i>${text}</span></span>`).join('')}` : '';
  }

  /** What is special about this flight; shown like the letters. */
  announce(title: string, text: string): void {
    this.post.innerHTML = `<b>${title}</b><span class="plain">${text}</span>`;
  }

  /** The first time that somebody flies against the own best flight. Letters and the news of the day go first. */
  introduceGhost(): void {
    if (this.known.ghost || this.post.innerHTML) return;
    this.known.ghost = true;
    this.announce('Your best flight so far', 'It flies beside you as a pale sleigh. Can you beat it?');
  }

  /** Somebody of the story flies along. */
  introduceOpponent(opponent: Opponent): void {
    if (this.known.opponents >= OPPONENT_HINTS) return;
    this.opponent = opponent;
  }

  /** A child gets what the letter asked for, and a new team may thank for it. */
  wish({ from }: Wish, team?: string): void {
    this.tell(`A wish came true: ${from}`);
    if (team) this.tell(`New in the stable: ${team}`);
  }

  /** Good news in a line of its own: below those that are still there. */
  private tell(text: string): void {
    this.float({ x: window.innerWidth / 2, y: this.newsLine() }, text, 'wish');
    this.say(text);
  }

  /** Height of the highest words over the scene: below the place for the magnet and the comet, which stand above one another on a narrow phone. */
  private firstLine(): number {
    const powers = this.element.querySelector('.powers')!.getBoundingClientRect();
    return Math.max(powers.top + this.line * (window.innerWidth <= 640 ? 2.9 : 1.75), window.innerHeight * 0.2);
  }

  /** The first free line below the wishes that came true, and below the place where the last seconds of the year appear. */
  private newsLine(): number {
    return this.firstLine() + this.line * (this.element.querySelectorAll('.float-wish').length + (this.countdown < 11 ? 3.1 : 0));
  }

  /** Words in the middle of the picture, where the way ahead is, one at a time. They rise a little, so they begin below the wishes. Whatever matters less waits for nobody and is left out. */
  private tellInTheMiddle(text: string, rank: 1 | 2 | 3, tone: 'good' | 'perfect' | 'bad' = 'perfect'): void {
    const now = performance.now();
    if (this.news?.item.isConnected && this.news.rank > rank && now - this.news.at < 900) return;
    this.news?.item.remove();
    const item = this.float({ x: window.innerWidth / 2, y: Math.max(window.innerHeight * 0.36, this.newsLine() + this.line) }, text, tone);
    this.news = item && { item, rank, at: now };
  }

  /** From one line of large words to the next. */
  private get line(): number {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.2;
  }

  /** How many presents a house where many live still wants, in large figures above it. */
  showWanted(flight: Flight, project: (x: number, y: number, s: number) => { x: number; y: number } | null): void {
    const target = flight.night.feasts && flight.phase === 'flying'
      ? flight.course.targetsUpTo(flight.s + 100).find(({ target }) => target!.feast && target!.s > flight.s + 8 && target!.s < flight.s + 100 && (flight.isFeasting(target!) || !flight.isServed(target!)) && flight.roomFor(target!) > 0)?.target
      : undefined;
    const at = target ? project(target.x, target.y + 8.5, target.s) : null;
    this.set('wanted', at ? `<b>${flight.roomFor(target!)}</b>` : '');
    if (at) this.style('wanted', 'transform', `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`);
  }

  /** For screen readers. What happens at the same moment is read together; a new text would cut off the last one. */
  private say(text: string): void {
    this.words.push(text.replace(/\.$/, ''));
  }

  /** Three, two, one: the flight goes on after a pause. Nothing at 0. */
  countIn(left: number): void {
    this.set('ready', left > 0 ? `<b>${left}</b>` : '');
  }

  /** The seconds of the night that are left, in place of the hearts. */
  private showDawn(left: number): void {
    const seconds = Math.ceil(left);
    this.set('hearts', `<span class="until-dawn${seconds <= DAWN_SOON ? ' is-soon' : ''}">${icons.sun}<b>${seconds}</b><i><u style="width:${Math.round((left / DAWN.most) * 50) * 2}%"></u></i></span>`, (slot) =>
      slot.setAttribute('aria-label', `${seconds} ${seconds === 1 ? 'second' : 'seconds'} until dawn`),
    );
    if (seconds > DAWN_SOON) this.warned = false;
    else if (!this.warned) {
      this.warned = true;
      this.say(`${seconds} ${seconds === 1 ? 'second' : 'seconds'} until dawn`);
    }
  }

  update(flight: Flight, device: Device, dt: number, rival: Rival | null = null): void {
    const { dawn } = flight;
    if (dawn) this.showDawn(dawn.left);
    else this.set('hearts', Array.from({ length: Math.max(flight.rules.hearts, flight.hearts) }, (_, i) => `<span class="${i < flight.hearts ? 'full' : 'empty'}">${icons.heart}</span>`).join(''), (slot) =>
      slot.setAttribute('aria-label', `${flight.hearts} of ${flight.rules.hearts} hearts`),
    );
    const gap = flight.score - this.score;
    this.score = Math.abs(gap) < 1 ? flight.score : this.score + gap * Math.min(1, dt * 9);
    this.set('score', number.format(Math.round(this.score)));
    this.compare(flight, rival);
    this.countDown(flight);
    this.set('stars', String(flight.stars));
    if (Number.isFinite(flight.night.length)) {
      this.set('gifts', `${flight.delivered}<small>/${flight.presentCount}</small>`);
      const percent = (flight.progress * 100).toFixed(1);
      this.style('route', 'width', `${percent}%`);
      this.style('sleigh', 'left', `${percent}%`);
      this.set('distance', '');
    } else {
      this.set('gifts', String(flight.delivered));
      this.set('distance', `${number.format(Math.floor(flight.s / 10) * 10)} m${this.record ? `<small>record ${number.format(this.record)} m</small>` : this.ahead ? `<small>${this.ahead.name} at ${number.format(this.ahead.metres)} m</small>` : ''}`);
      if (this.record && flight.s > this.record && flight.phase === 'flying') {
        this.record = 0;
        this.tellInTheMiddle('Further than ever before!', 3);
        this.say('Further than ever before');
      }
      if (this.ahead && flight.s >= this.ahead.metres && flight.phase === 'flying') {
        const { metres, name } = this.ahead;
        this.tell(`${number.format(metres / 1000)} km!${metres > this.best ? ` ${name}` : ''}`);
        this.ahead = nextRank(flight.s, dawn !== null);
      }
    }
    this.element.classList.toggle('is-endless', !Number.isFinite(flight.night.length));
    this.set('combo', `${flight.multiplier > 1 ? `<b>x${flight.multiplier}</b>` : ''}${flight.row.count > 1 ? `<span>${flight.row.count} in a row</span>` : ''}`);
    const { giant } = flight;
    this.set('giant', giant && !giant.warm ? `<span class="giant-name">Snow Giant</span><span class="warmth" role="img" aria-label="His heart: ${giant.warmth} of ${HEART_SIZE}">${Array.from({ length: HEART_SIZE }, (_, i) => `<i class="${i < giant.warmth ? 'on' : ''}"></i>`).join('')}</span>` : '');
    this.element.classList.toggle('is-giant', giant !== null && !giant.warm);
    this.trail.left -= dt;
    const powers = [
      this.trail.left > 0 && this.trail.count < DARE.count ? `<span class="trail">${icons.star}${this.trail.count}/${DARE.count}</span>` : '',
      flight.comet > 0 ? `<span>${icons.comet}Comet ${Math.ceil(flight.comet)}</span>` : '',
      flight.magnet > 0 ? `<span>${icons.magnet}Magnet ${Math.ceil(flight.magnet)}</span>` : '',
    ];
    this.set('powers', powers.join(''));
    // Three letters take a while to read. The first chimney comes after five seconds.
    const read = flight.time > READING;
    this.post.classList.toggle('is-read', read);
    this.set('goals', read && flight.phase === 'flying' ? this.wishes.map((wish) => this.goal(wish, flight)).join('') : '');
    this.steered ||= Math.abs(flight.x) > 2;
    this.element.classList.toggle('shows-hand', !this.steered && !this.knowsHow && device === 'touch' && flight.phase === 'flying' && flight.time > 1.2);
    this.set('hint', this.hint(flight, device, dt));
    this.element.dataset.device = device;
    this.element.classList.toggle('is-gentle', flight.rules.autoThrow);
    if (this.words.length) this.spoken.textContent = `${this.words.splice(0).join('. ')}.`;
  }

  /** On a course without chimneys for the last seconds of the year the clock counts them alone. Midnight is when the sleigh arrives. */
  private countDown(flight: Flight): void {
    if (flight.night.land !== 'newyear' || flight.night.countdown || flight.phase !== 'flying') return;
    const left = Math.ceil((flight.finish - flight.s) / flight.speed);
    if (left >= this.countdown || left < 1) return;
    // There are still chimneys to reach: only the last seconds stand in the way, beside the tree with its star.
    this.showSecond(left, left <= 3 ? { x: window.innerWidth * 0.2, y: window.innerHeight * 0.42 } : null);
  }

  /** One of the last seconds of the year: large in the sky, or small when it goes by quietly. */
  private showSecond(left: number, large: { x: number; y: number } | null): void {
    this.countdown = left;
    // With a comet the seconds run faster than a number fades.
    this.element.querySelectorAll('.float-count, .float-tick').forEach((item) => item.remove());
    this.float(large ?? { x: window.innerWidth / 2, y: this.firstLine() + this.line * 0.2 }, String(left), large ? 'count' : 'tick');
    if (left === 10) this.say('Ten seconds to midnight');
  }

  /** Who is ahead at this place of the course. Looks only once in a while: a number that jumps all the time tells nothing. */
  private compare(flight: Flight, rival: Rival | null): void {
    const mark = Math.floor(flight.s / MARK);
    if (!rival || mark === this.compared || mark % 2 || flight.phase !== 'flying') return;
    this.compared = mark;
    if (rival.metres !== undefined) {
      const further = Math.floor(flight.s) - rival.metres;
      return this.set('lead', `<span class="is-${further > 0 ? 'ahead' : 'behind'}">${further > 0 ? `▲ ${number.format(further)} m further than` : `▼ ${number.format(-further)} m to`} ${escape(rival.name)}</span>`);
    }
    const lead = flight.score - rival.trace.scoreAt(flight.s);
    if (!flight.score && !lead) return;
    // Nobody wants to read for a whole minute how hopeless it is.
    if (lead < -HOPELESS && -lead > flight.score) return this.set('lead', '');
    const [tone, words] = lead > 0 ? ['ahead', `▲ ${number.format(lead)} ahead of`] : lead < 0 ? ['behind', `▼ ${number.format(-lead)} behind`] : ['even', 'Level with'];
    this.set('lead', `<span class="is-${tone}">${words} ${escape(rival.name)}</span>`);
  }

  /** What something has brought: points, or seconds when nothing else counts. */
  private gain(points: number): string {
    const { seconds } = this;
    this.seconds = null;
    return seconds === null ? `+${number.format(points)}` : `+${seconds.toFixed(1).replace('.0', '')} s`;
  }

  /** Beside the multiplier: what it was, and why it is less now. */
  private fall(text: string): void {
    const { left, bottom } = this.element.querySelector('.combo')!.getBoundingClientRect();
    this.float({ x: left, y: bottom + 18 }, text, 'fall');
    this.say(text);
  }

  react(event: FlightEvent, project: (x: number, y: number, s: number) => { x: number; y: number } | null): void {
    if (event.type === 'delivered') {
      const at = project(event.x, event.target.y + 7, event.target.s);
      // Beside the chimney, so the way ahead stays free.
      if (at) at.x += at.x < window.innerWidth / 2 ? -95 : 95;
      const word = event.perfect ? 'Perfect!' : event.target.gold ? 'Golden!' : '';
      this.gained = this.float(at, `${word} ${this.gain(event.points)}`, event.perfect ? 'perfect' : 'good');
      this.say(`Delivered. ${event.combo} in a row.`);
    } else if (event.type === 'heart') {
      const at = project(event.x, event.y, event.s);
      // Beside him: above is the bar that shows how warm his heart is.
      if (at) at.x += at.x < window.innerWidth / 2 ? -120 : 120;
      this.float(at, `+${number.format(event.points)}`, 'perfect');
    } else if (event.type === 'warm') {
      this.tellInTheMiddle('His heart is warm!', 3);
      this.say('The heart of the Snow Giant is warm. The storm is over.');
    } else if (event.type === 'bounce') {
      this.known.jellies = LESSONS;
      this.tellInTheMiddle(`Boing! ${this.gain(event.points)}`, 2);
      this.say('The jelly throws you up to the stars.');
    } else if (event.type === 'lit') {
      this.known.buoys = LESSONS;
      const { count, all } = event;
      this.tellInTheMiddle(count === all ? `All ${all} buoys shine! ${this.gain(event.points)}` : `Buoy ${count}/${all} ${this.gain(event.points)}`, count === all ? 3 : 2);
      this.say(count === all ? 'All buoys shine, and the fog has gone.' : 'The buoy shines, and the fog lifts a little.');
    } else if (event.type === 'friend') {
      this.known.snowmen = LESSONS;
      const at = project(event.snowman.x, 8, event.snowman.s);
      if (at) at.x += at.x < window.innerWidth / 2 ? -95 : 95;
      this.float(at, `A friend! ${this.gain(event.points)}`, 'good');
      this.say('The snowman is happy.');
    } else if (event.type === 'feast') {
      if (event.isFull) {
        this.known.feasts = LESSONS;
        this.tellInTheMiddle(`All three! +${number.format(event.points)}`, 2);
        this.say('Three presents for the elves.');
      }
    } else if (event.type === 'loaded') {
      this.known.express = true;
      this.float(project(event.x, event.y + 5, event.s), `${event.count}/${WAGONS.length} +${number.format(event.points)}`, 'good');
      this.say(`${event.count} of ${WAGONS.length} cars of the express are full.`);
    } else if (event.type === 'express') {
      this.tellInTheMiddle(`Full steam! +${number.format(event.points)}`, 3);
    } else if (event.type === 'wreath') {
      this.tellInTheMiddle(`${event.streak > 1 ? `${event.streak} wreaths! ` : ''}+${event.points}`, 1, 'good');
    } else if (event.type === 'dared') {
      this.trail = { count: event.count, left: 1.2 };
    } else if (event.type === 'dare') {
      this.known.dares = true;
      this.trail.left = 0;
      this.tellInTheMiddle(`Daring! ${this.gain(event.points)}`, 3);
      this.say(`Daring! Every present counts ${event.multiplier} times.`);
    } else if (event.type === 'stroke') {
      this.showSecond(event.left, event.hit ? { x: window.innerWidth / 2, y: this.firstLine() + this.line } : null);
      // One thing at a time at midnight.
      if (event.points) this.gained?.remove();
      if (event.points) this.tellInTheMiddle(`Every second! +${number.format(event.points)}`, 3);
    } else if (event.type === 'crown') {
      if (event.hit) {
        this.known.crown = true;
        this.tellInTheMiddle(`The star shines! +${number.format(event.points)}`, 3);
        this.say('The last present has reached the star. It shines.');
      } else this.tellInTheMiddle('Just past the star', 2, 'bad');
    } else if (event.type === 'magpie') {
      this.say('A magpie has stolen presents. Fly through them to get them back.');
    } else if (event.type === 'caught') {
      this.known.magpie = true;
      const at = project(event.loot.x, event.loot.y + 3, event.loot.s);
      this.float(at, `${event.count} saved ${this.gain(event.points)}`, 'good');
      this.say(`${event.count} ${event.count === 1 ? 'present' : 'presents'} saved.`);
    } else if (event.type === 'magpie-gone') {
      if (event.points) this.tellInTheMiddle(`All ${event.all} presents saved! +${number.format(event.points)}`, 3);
      this.say(`The magpie is gone. ${event.count} of ${event.all} presents saved.`);
    } else if (event.type === 'arrived' && this.countdown < 11) {
      this.float({ x: window.innerWidth / 2, y: window.innerHeight * 0.3 }, 'Happy New Year!', 'midnight');
      this.say('Midnight. Happy New Year!');
    } else if (event.type === 'close') {
      this.tellInTheMiddle(`Close! +${event.points}`, 1, 'good');
    } else if (event.type === 'wasted') {
      this.lowered = null;
      const at = project(event.x, 1.5, event.s + 6);
      // Beside the sleigh: the next throw is aimed right in front of it.
      if (at) at.x += (event.fault === 'left' || (event.fault !== 'right' && at.x < window.innerWidth / 2) ? -1 : 1) * 115;
      this.float(at, event.fault ? FAULTS[event.fault] : 'Missed', 'bad');
    } else if (event.type === 'time') {
      this.seconds = event.seconds;
    } else if (event.type === 'multiplier') {
      // The event behind it tells why.
      this.lowered = event.up ? null : this.multiplier;
      this.multiplier = event.value;
    } else if (event.type === 'passed') {
      if (this.lowered) this.fall(`Missed one: x${this.multiplier}`);
      this.lowered = null;
    } else if (event.type === 'pickup') {
      const text = { magnet: 'Star magnet!', comet: 'Comet!', cocoa: `Hot cocoa: ${this.seconds !== null ? this.gain(0) : event.healed ? '+1 heart' : '+150'}` }[event.pickup.kind];
      this.tellInTheMiddle(text, 2);
    } else if (event.type === 'hit') {
      this.element.classList.remove('is-hurt');
      void this.element.offsetWidth; // Starts the flash again.
      this.element.classList.add('is-hurt');
      const cost = this.seconds === null ? '' : `${Math.round(-this.seconds)} seconds`;
      this.say(cost ? `Hit. ${cost} lost.` : `Hit. ${event.hearts} ${event.hearts === 1 ? 'heart' : 'hearts'} left.`);
      const lost = [this.lowered ? `x${this.lowered}` : '', cost].filter(Boolean).join(' and ');
      if (lost) this.fall(`${lost} lost`);
      this.seconds = null;
      this.lowered = null;
    }
  }

  /** One wish in short: its sign and how far this flight has come. */
  private goal(wish: Wish, flight: Flight): string {
    if (isSure(wish, flight)) return `<span class="is-done" role="img" aria-label="${wish.text} Granted.">${wishIcon(wish.measure)}${icons.check}</span>`;
    const lost = isLost(wish, flight);
    const progress = wish.goal > 1 ? `${progressOf(wish, flight)}/${wish.goal}` : '';
    return `<span class="${lost ? 'is-lost' : ''}" role="img" aria-label="${wish.text} ${lost ? 'Not on this flight.' : progress}">${wishIcon(wish.measure)}${progress}</span>`;
  }

  /** Beside somebody who steers with the mouse the other one has the keyboard. */
  private throwing(device: Device): string {
    return HINTS[this.pair && device === 'mouse' ? 'keys' : device].throw;
  }

  /** One line about something that is still new to the player. It counts as told when there was time to read it. */
  private teach(about: Lesson, id: number, canBegin: boolean, text: string, dt: number): string | null {
    if (this.lesson?.about !== about || this.lesson.id !== id) {
      if (!canBegin || this.known[about] >= LESSONS) return null;
      this.lesson = { about, id, shown: 0 };
    }
    const { shown } = this.lesson;
    this.lesson.shown += dt;
    if (shown < TIME_TO_READ && this.lesson.shown >= TIME_TO_READ) this.known[about]++;
    return text;
  }

  private snowmanAhead(flight: Flight): Hazard | undefined {
    return [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / CHUNK) + i).hazards).find(({ kind, s, id }) => kind === 'snowman' && s > flight.s + 28 && s < flight.s + 75 && !flight.friends.has(id));
  }

  /** No chimney is waiting in front of him. */
  private isWayFree(flight: Flight, { s }: { s: number }): boolean {
    return !flight.course.targetsUpTo(s + 8).some(({ target }) => target!.s > flight.s + 20 && target!.s < s + 8 && !flight.isServed(target!));
  }

  private get isExpressQuiet(): boolean {
    return this.expressHint === 0 || this.expressHint >= HINT_TIME;
  }

  /** What this night has that the player has never met. Told before the first chimney, while the hands have time. */
  private novelty({ night, course, rules, showsDares }: Flight): string {
    if (!this.knowsHow || !Number.isFinite(night.length)) return '';
    const { known } = this;
    if (!known.curtains && !rules.calm && course.curtains.length) return `New tonight: ${night.land === 'clouds' ? 'banks of cloud' : 'curtains of lanterns'} across the way. The arrows say over or under`;
    const { length } = night;
    if (!known.drifts && course.targetsUpTo(length).some(({ target }) => target!.drift)) return 'New tonight: some islands drift. The stars lead to where they will be';
    if (!known.jellies && night.jellies && course.spots.length) return 'New tonight: giant jellies. Dive onto one, and it throws you up to the stars';
    if (!known.buoys && night.buoys && course.spots.length) return 'New tonight: dark buoys on the ice. Swoop down to light them, and the fog lifts';
    if (!known.feasts && course.targetsUpTo(length).some(({ target }) => target!.feast)) return `New tonight: some houses want <b>three</b> presents${rules.autoThrow ? '' : '. Throw three times, quickly'}`;
    if (!known.snowmen && course.content.hazards.some(({ kind }) => kind === 'snowman')) return `New tonight: snowmen. Mind the snowballs, and ${rules.autoThrow ? 'fly over them with a present' : 'throw them a present'}`;
    if (!this.isFirst) return '';
    return night.id === 'harbour' && !showsDares ? 'New tonight: balloons in the fog' : (NEW_TONIGHT[night.id] ?? '');
  }

  private hint(flight: Flight, device: Device, dt: number): string {
    // Two people first have to know who does what.
    if (this.pair && flight.s < ROLES_UNTIL && flight.phase === 'flying') return ROLES[device];
    if (flight.s < NEWS_UNTIL && flight.phase === 'flying') {
      this.fresh ??= this.novelty(flight);
      if (this.fresh) return flight.s > 12 ? this.fresh : '';
    }
    const { giant } = flight;
    if (giant && !giant.warm && giant.warmth < 2) {
      return `He is only lonely. ${flight.rules.autoThrow ? 'Fly in front of' : 'Throw presents at'} his heart!`;
    }
    if (flight.crown?.state === 'open' && !this.known.crown) return flight.rules.autoThrow ? 'The last present is for the star! Fly towards it' : `The last present is for the star! ${flight.aim.crown ? `<b>Now!</b> ${this.throwing(device)}` : 'Steer until it is in the ring'}`;
    if (flight.s > flight.course.countFrom - 60 && flight.s < flight.course.countFrom + 40 && flight.phase === 'flying') return 'The last ten seconds of the year: a present for every one!';
    if (this.known.curtains < CURTAIN_HINTS && !flight.rules.calm && flight.phase === 'flying') {
      const next = flight.course.curtains.find(({ s }) => s > flight.s);
      if (next && next.s < flight.s + 75) return `<b>${next.high ? '▼' : '▲'}</b> ${flight.night.land === 'clouds' ? 'A bank of cloud! Fly' : 'Lanterns! Fly'} ${next.high ? 'under' : 'over'} ${flight.night.land === 'clouds' ? 'it' : 'them'}`;
      if (flight.course.curtains.some(({ s }) => s <= flight.s && s > this.lastCurtain)) {
        this.lastCurtain = flight.s;
        this.known.curtains++;
      }
    }
    const snowman = this.snowmanAhead(flight);
    if (flight.phase === 'flying') {
      // Only when the house before has its present: words that come while the hands are busy are not read.
      const next = flight.course.targetsUpTo(flight.s + 95).find(({ target }) => target!.s > flight.s + 12 && (!flight.isServed(target!) || (flight.isFeasting(target!) && flight.roomFor(target!) > 0)))?.target;
      const hasTime = next !== undefined && next.s > flight.s + 50 && next.s < flight.s + 95;
      const { jellies, buoys } = flight.night;
      const spot = flight.course.spots.find(({ id, s }) => s > flight.s + 12 && s < flight.s + 70 && !flight.bounced.has(id) && !flight.lit.has(id));
      const lesson = (spot && (jellies || buoys) && this.teach(jellies ? 'jellies' : 'buoys', spot.id, spot.s > flight.s + 35 && this.isWayFree(flight, spot), jellies ? 'A giant jelly! <b>▼</b> Dive onto it' : 'A dark buoy! <b>▼</b> Swoop down to light it', dt))
        || (next?.drift && this.teach('drifts', next.id, hasTime && !flight.presents.length, 'This island drifts! Follow its light', dt))
        || (next?.feast && this.teach('feasts', next.id, hasTime, flight.rules.autoThrow ? 'Many elves live here: three presents!' : 'Many elves live here! Throw <b>three</b> presents, quickly', dt))
        || (snowman && this.teach('snowmen', snowman.id, this.knowsHow && this.isExpressQuiet && this.isWayFree(flight, snowman), flight.rules.autoThrow ? 'Snowmen like presents too! Fly over him' : 'Snowmen like presents too! Throw him one', dt));
      if (lesson) return lesson;
    }
    const { theft } = flight;
    if (theft && !this.known.magpie && flight.s > theft.from + 15 && flight.s < theft.from + 190) return 'A thief! Catch the presents she loses';
    if (!this.known.dares && this.knowsHow && flight.showsDares && this.dareHint < HINT_TIME) {
      const near = [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / CHUNK) + i).dares).some(({ stars }) => stars[0]!.s > flight.s && stars[0]!.s < flight.s + 75);
      if (near && !this.dareHint && this.known.daresTold < DARE_HINTS) {
        this.known.daresTold++;
        this.dareHint = 1e-6;
      }
      // Once it is there it stays long enough to read, and does not come back on this flight.
      if (this.dareHint) {
        this.dareHint += dt;
        return 'Dare to catch all five blue stars: every present counts more!';
      }
    }
    const { express } = flight;
    if (express && !this.known.express && (this.expressHint || !snowman) && (this.expressHint || this.known.expressTold < EXPRESS_HINTS) && flight.delivered > 1 && this.expressHint < HINT_TIME && express.inView(flight.s) && Math.abs(express.s - 25 - flight.s) < 45) {
      if (!this.expressHint) this.known.expressTold++;
      this.expressHint += dt;
      return flight.rules.autoThrow ? 'The express! Fly right, over its open cars' : 'The express! Fly right and fill its open cars';
    }
    if (flight.dawn && !this.best && flight.s > 15 && flight.s < 160) return 'No hearts tonight. Every present pushes the dawn away!';
    if (this.opponent && !this.fresh && flight.s > 15 && flight.s < 125) {
      if (!this.introduced) this.known.opponents++;
      this.introduced = true;
      return `The pale sleigh is ${this.opponent.name}. Can you beat ${number.format(this.opponent.points)} points?`;
    }
    // Whoever has finished the first night knows how to throw.
    if (this.knowsHow || flight.delivered > 1 || flight.phase !== 'flying') return '';
    const hints = HINTS[device];
    const tap = flight.rules.autoThrow && device === 'touch';
    // Whoever has not steered yet has not found out how.
    if (flight.s < 75 || !this.steered) return tap ? `${hints.steer}, or tap a chimney` : hints.steer;
    if (flight.rules.autoThrow) return `Fly over the glowing chimneys${tap ? ', or tap them' : ''}`;
    return flight.aim.target ? `<b>Now!</b> ${this.throwing(device)}` : `Put the ring on a glowing chimney. ${this.throwing(device)}`;
  }

  private set(name: string, html: string, after?: (slot: HTMLElement) => void): void {
    if (this.shown.get(name) === html) return;
    this.shown.set(name, html);
    const slot = this.slot(name);
    slot.innerHTML = html;
    after?.(slot);
  }

  private style(name: string, property: string, value: string): void {
    const key = `${name}.${property}`;
    if (this.shown.get(key) === value) return;
    this.shown.set(key, value);
    this.slot(name).style.setProperty(property, value);
  }

  private slot(name: string): HTMLElement {
    return this.element.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
  }

  private float(at: { x: number; y: number } | null, text: string, tone: 'good' | 'perfect' | 'wish' | 'bad' | 'count' | 'tick' | 'midnight' | 'fall'): HTMLElement | null {
    if (!at) return null;
    const item = document.createElement('span');
    item.className = `float float-${tone}`;
    item.textContent = text.trim();
    item.style.top = `${Math.min(window.innerHeight - 60, Math.max(110, at.y))}px`;
    this.element.querySelector('.floats')!.append(item);
    // Whole words, also next to the edge.
    const half = item.offsetWidth / 2 + 8;
    item.style.left = `${Math.max(half, Math.min(window.innerWidth - half, at.x))}px`;
    this.floats.push(item);
    item.addEventListener('animationend', () => item.remove());
    if (this.floats.length > 6) this.floats.shift()!.remove();
    return item;
  }
}
