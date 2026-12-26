import type { Hands } from '../duelInput';
import type { Duel } from '../game/duel';
import type { Fault, FlightEvent } from '../game/events';
import { icons } from './icons';
import { escape } from './text';

const number = new Intl.NumberFormat('en-US');
/** Metres during which both read how to steer. */
const TOLD_UNTIL = 95;
/** Whoever has not delivered anything until here has read enough. */
const TAUGHT_UNTIL = 500;
const FAULTS: Record<Fault, string> = { early: 'Too early', late: 'Too late', left: 'Too far left', right: 'Too far right' };
/** Milliseconds for the name of whoever was first in the middle. */
const FIRST_TIME = 1600;
/** Then for a while what the chimneys in the middle are. */
const MIDDLE_UNTIL = 330;

const STEER: Record<Hands, readonly [string, string]> = {
  keys: ['<kbd>A</kbd> <kbd>D</kbd> <kbd>W</kbd> <kbd>S</kbd> steer', '<kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> steer'],
  pad: ['The left stick steers', 'The left stick steers'],
  touch: ['Drag on this half to steer', 'Drag on this half to steer'],
};
const THROW: Record<Hands, readonly [string, string]> = {
  keys: ['<kbd>Space</kbd> throws', '<kbd>Enter</kbd> throws'],
  pad: ['A throws', 'A throws'],
  touch: ['tap to throw', 'tap to throw'],
};

/** Who does what, for the pause and for the start. */
export const howTo = (hands: Hands, player: 0 | 1, gentle: boolean): string => `${STEER[hands][player]}, ${gentle ? 'Santa throws' : THROW[hands][player]}`;

type Project = (x: number, y: number, s: number) => { x: number; y: number } | null;

/** The display of a race of two: points for each on the own side. */
export class DuelHud {
  readonly element = document.createElement('div');
  private readonly shown = new Map<string, string>();
  private readonly scores = [0, 0];
  private readonly missed: [HTMLElement | null, HTMLElement | null] = [null, null];
  private first: { text: string; at: number } | null = null;

  constructor(onPause: () => void) {
    this.element.className = 'duel';
    this.element.setAttribute('role', 'region');
    this.element.setAttribute('aria-label', 'Side by side');
    const side = (player: 0 | 1): string => `
      <div class="racer" data-player="${player}">
        <div class="racer-name"><i></i><span data-slot="name${player}"></span></div>
        <b data-slot="score${player}">0</b>
        <span class="racer-more"><em data-slot="combo${player}"></em><span class="tally">${icons.gift}<span class="sr">Delivered</span><span data-slot="gifts${player}"></span></span></span>
        <p data-slot="hint${player}"></p>
      </div>`;
    this.element.innerHTML = `
      ${side(0)}
      <div class="duel-middle">
        <div class="route" aria-hidden="true"><i data-slot="route"></i><span class="route-sleigh" data-slot="sleigh">${icons.sleigh}</span><span class="route-tree">${icons.tree}</span></div>
        <b class="pair-count" data-slot="pair"></b>
        <button type="button" class="round" data-pause aria-label="Pause">${icons.pause}</button>
        <p data-slot="lead"></p>
      </div>
      ${side(1)}
      <div class="ready" data-slot="ready"></div>
      <div class="floats" aria-hidden="true"></div>`;
    this.element.querySelector('[data-pause]')!.addEventListener('click', onPause);
    this.element.hidden = true;
  }

  /** `colors`: of the two sleighs. */
  begin({ racers, aim }: Duel, colors: readonly [string, string]): void {
    this.element.classList.toggle('is-pair', aim === 'together');
    this.shown.clear();
    this.scores.fill(0);
    this.first = null;
    this.element.querySelector('.floats')!.replaceChildren();
    racers.forEach(({ name }, player) => {
      this.set(`name${player}`, escape(name));
      this.element.querySelector<HTMLElement>(`[data-player="${player}"]`)!.style.setProperty('--own', colors[player]!);
    });
  }

  /** Three, two, one. Nothing at 0. */
  countIn(left: number): void {
    this.set('ready', left > 0 ? `<b>${left}</b>` : '');
  }

  update(duel: Duel, hands: readonly [Hands, Hands], dt: number): void {
    const { flights, racers } = duel;
    const { s, progress } = flights[1];
    const isPair = duel.aim === 'together';
    const { rating, delivered, targets } = duel.pair;
    this.set('pair', isPair ? `<span class="stars" role="img" aria-label="${rating} of 3 stars">${[1, 2, 3].map((n) => `<i class="${n <= rating ? 'is-on' : ''}">${icons.star}</i>`).join('')}</span>${delivered}<small>/${targets}</small>` : '');
    const gold = flights[1].course.targetsUpTo(s + 200).some(({ target }) => target!.gold && target!.s > s && target!.s < s + 130 && !duel.middles.has(target!.id));
    flights.forEach((flight, i) => {
      const player = i as 0 | 1;
      // Together only the presents count.
      const points = isPair ? flight.delivered : flight.score;
      const gap = points - this.scores[player]!;
      this.scores[player] = Math.abs(gap) < 1 ? points : this.scores[player]! + gap * Math.min(1, dt * 9);
      this.set(`score${player}`, number.format(Math.round(this.scores[player]!)));
      this.set(`combo${player}`, flight.multiplier > 1 ? `x${flight.multiplier}` : '');
      this.set(`gifts${player}`, String(flight.delivered));
      this.set(`hint${player}`, flight.phase !== 'flying' ? '' : s < TOLD_UNTIL ? howTo(hands[player], player, racers[player].gentle) : !flight.delivered && s < TAUGHT_UNTIL ? `Bring the ring over a glowing chimney${racers[player].gentle ? '' : `. ${flight.aim.target ? '<b>Now!</b> ' : ''}${THROW[hands[player]][player]}`}` : gold && duel.isBehind(player) ? '<b>Gold counts double for you!</b>' : '');
    });
    const percent = `${(progress * 100).toFixed(1)}%`;
    this.style('route', 'width', percent);
    this.style('sleigh', 'left', percent);
    const isNarrow = window.innerWidth < 560 && window.innerWidth < window.innerHeight;
    const first = this.first && performance.now() - this.first.at < FIRST_TIME ? this.first.text : '';
    this.set('lead', first || (s < MIDDLE_UNTIL && gold && !duel.middles.size ? (isPair ? 'The golden one in the middle needs you both' : 'The golden one in the middle: who is first?') : isNarrow && s < TOLD_UNTIL ? 'Turn the phone on its side: more room for both' : ''));
  }

  react(duel: Duel, player: 0 | 1, event: FlightEvent, project: Project): void {
    const isPair = duel.aim === 'together';
    if (event.type === 'delivered') {
      const at = project(event.x, event.target.y + 7, event.target.s);
      const first = event.target.gold;
      const name = (who: 0 | 1): string => `<b>${escape(duel.racers[who].name)}</b>`;
      if (first) this.first = { text: !isPair ? `${name(player)} was first!` : duel.shared.has(event.target.id) ? '<b>Both of you!</b>' : `${name(player)} is there. Now ${name((1 - player) as 0 | 1)}!`, at: performance.now() };
      if (at) at.x += (player ? 1 : -1) * 70;
      // Together the line in the middle says it.
      if (!isPair || !first) this.float(at, isPair ? (event.perfect ? 'Perfect!' : 'Delivered!') : `${event.perfect ? 'Perfect! ' : ''}+${number.format(event.points)}`, first || event.perfect ? 'perfect' : 'good');
    } else if (event.type === 'wasted') {
      // One word on each side: whoever throws all the time would fill the picture.
      this.missed[player]?.remove();
      this.missed[player] = this.float(project(event.x, 2, event.s + 6), event.fault ? FAULTS[event.fault] : 'Missed', 'bad');
    } else if (event.type === 'hit') {
      this.float(project(event.x, event.y + 3, event.s + 4), 'Ouch!', 'bad');
    } else if (event.type === 'wreath' || event.type === 'close' || event.type === 'friend') {
      const place = event.type === 'wreath' ? event.wreath : event.type === 'friend' ? { ...event.snowman, y: 8 } : null;
      this.float(place ? project(place.x, place.y + 2, place.s + 8) : null, isPair ? 'Great!' : `+${number.format(event.points)}`, 'good');
    }
  }

  private float(at: { x: number; y: number } | null, text: string, tone: 'good' | 'perfect' | 'bad'): HTMLElement | null {
    if (!at) return null;
    const item = document.createElement('span');
    item.className = `float float-${tone}`;
    item.textContent = text;
    const place = this.element.querySelector('.floats')!;
    place.append(item);
    const half = item.offsetWidth / 2 + 8;
    item.style.left = `${Math.max(half, Math.min(window.innerWidth - half, at.x))}px`;
    item.style.top = `${Math.min(window.innerHeight - 40, Math.max(130, at.y))}px`;
    item.addEventListener('animationend', () => item.remove());
    while (place.childElementCount > 8) place.firstElementChild!.remove();
    return item;
  }

  private set(name: string, html: string): void {
    if (this.shown.get(name) === html) return;
    this.shown.set(name, html);
    this.element.querySelector(`[data-slot="${name}"]`)!.innerHTML = html;
  }

  private style(name: string, property: string, value: string): void {
    const key = `${name}.${property}`;
    if (this.shown.get(key) === value) return;
    this.shown.set(key, value);
    this.element.querySelector<HTMLElement>(`[data-slot="${name}"]`)!.style.setProperty(property, value);
  }
}
