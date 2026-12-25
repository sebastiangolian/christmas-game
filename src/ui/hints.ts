import { CHUNK, type Hazard } from '../game/course';
import type { Flight } from '../game/flight';
import type { Opponent } from '../game/rivals';
import type { Device } from '../input';
import type { Known } from '../store';

/** Who does what on one sleigh. The device is the one that steers. */
export const ROLES: Record<Device, string> = {
  keys: 'One steers with the arrows, the other throws with Space or the mouse',
  mouse: 'One steers with the mouse, the other throws with Space',
  touch: 'One drags to steer, the other taps to throw',
  pad: 'One steers with the stick, the other throws with A',
};

/** Santa steers. */
export const PRESS: Record<Device, string> = {
  keys: 'Press any key',
  mouse: 'Press any key or click',
  touch: 'Tap anywhere',
  pad: 'Press any button',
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
/** Somebody of the story flies along: said on the first flights. */
const OPPONENT_HINTS = 3;
/** Curtains of lanterns until everybody knows what the arrows mean. */
const CURTAIN_HINTS = 4;
/** What is explained during a flight, how often, and the seconds somebody needs to read it. */
type Lesson = 'drifts' | 'feasts' | 'snowmen' | 'jellies' | 'buoys';
export const LESSONS = 3;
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
/** Whoever has not delivered anything until here has read it. */
const TAUGHT_UNTIL = 260;

const number = new Intl.NumberFormat('en-US');

/** Decides which line of help stands under the scene. Knows what the player has met before, and what this flight has explained. */
export class Hints {
  /** What nobody has to explain any more, also after a break of a year. */
  known: Known = { express: false, magpie: false, dares: false, crown: false, ghost: false, curtains: 0, drifts: 0, feasts: 0, snowmen: 0, jellies: 0, buoys: 0, daresTold: 0, expressTold: 0, opponents: 0 };
  /** Two players on one sleigh. */
  pair = false;
  /** This night has no star yet. */
  isFirst = false;
  /** Whoever has finished the first night knows how to throw. */
  private knowsHow = false;
  /** Metres of the longest endless flight. */
  private best = 0;
  /** Seconds the hint about the train has been there on this flight. */
  private expressHint = 0;
  private dareHint = 0;
  /** Who flies along on this flight, as long as it is worth a word. */
  private opponent: Opponent | null = null;
  /** Whoever flies along has been introduced on this flight. */
  private introduced = false;
  /** How far the curtains of lanterns have been counted on this flight. */
  private lastCurtain = 0;
  private lesson: { about: Lesson; id: number; shown: number } | null = null;
  /** What is new on this flight, once somebody has looked. */
  private fresh: string | null = null;
  /** The player has moved the sleigh to the side on this flight. */
  private steered = false;

  /** A new flight. */
  reset(knowsHow: boolean, best: number): void {
    [this.knowsHow, this.best] = [knowsHow, best];
    [this.expressHint, this.dareHint, this.lastCurtain] = [0, 0, 0];
    [this.opponent, this.lesson, this.fresh] = [null, null, null];
    [this.introduced, this.steered] = [false, false];
  }

  /** Somebody of the story flies along. */
  introduceOpponent(opponent: Opponent): void {
    if (this.known.opponents < OPPONENT_HINTS) this.opponent = opponent;
  }

  /** A new player on a phone sees a hand that shows how to steer, until they do. */
  showsHand({ phase, time, rules }: Flight, device: Device): boolean {
    return !rules.steered && !this.steered && !this.knowsHow && device === 'touch' && phase === 'flying' && time > 1.2;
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

  /** Santa steers: one short line, always about the same thing. */
  private single({ s, phase, giant, crown, aim, delivered }: Flight, device: Device): string {
    if (phase !== 'flying') return '';
    if (giant && !giant.warm && giant.warmth < 2) return `He is only lonely. ${PRESS[device]}: presents for his heart!`;
    if (crown?.state === 'open') return `The last present is for the star!${aim.crown ? ` <b>Now!</b> ${PRESS[device]}` : ''}`;
    if (s < ROLES_UNTIL) return `Santa steers. ${PRESS[device]} to throw a present`;
    return delivered < 6 && aim.target ? `<b>Now!</b> ${PRESS[device]}` : '';
  }

  /** The line for this moment, or nothing. */
  text(flight: Flight, device: Device, dt: number): string {
    if (flight.rules.steered) return this.single(flight, device);
    this.steered ||= Math.abs(flight.x) > 2;
    // Two people first have to know who does what.
    if (this.pair && flight.s < ROLES_UNTIL && flight.phase === 'flying') return ROLES[device];
    if (flight.s < NEWS_UNTIL && flight.phase === 'flying') {
      this.fresh ??= this.novelty(flight);
      if (this.fresh) return flight.s > 12 ? this.fresh : '';
    }
    // Until both have found out how: their first present.
    if (this.pair && !flight.delivered && flight.s < TAUGHT_UNTIL && flight.phase === 'flying') return ROLES[device];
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
      const spot = flight.course.spotsAt(flight.s).find(({ id, s }) => s > flight.s + 12 && s < flight.s + 70 && !flight.bounced.has(id) && !flight.lit.has(id));
      const lesson = (spot && this.teach(spot.kind === 'jelly' ? 'jellies' : 'buoys', spot.id, spot.s > flight.s + 35 && this.isWayFree(flight, spot), spot.kind === 'jelly' ? 'A giant jelly! <b>▼</b> Dive onto it' : 'A dark buoy! <b>▼</b> Swoop down to light it', dt))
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
}
