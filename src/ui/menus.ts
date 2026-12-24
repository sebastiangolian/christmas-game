import { NIGHTS, type Night } from '../game/nights';
import { RATING_STEPS, type Result } from '../game/rating';
import { isOpen, nextNight, totalStars, type Progress } from '../progress';
import type { Settings } from '../store';
import { icons } from './icons';

const number = new Intl.NumberFormat('en-US');

type Switch = 'music' | 'effects' | 'gentle';

export type Action = 'play' | 'resume' | 'retry' | 'title' | 'map' | 'next' | 'fly' | 'picture' | Switch;

const PICTURE = { auto: 'Automatic', low: 'Simple', medium: 'Rich', high: 'Full' } as const;

const toggle = (action: Switch, label: string, on: boolean): string =>
  `<button type="button" class="toggle" data-action="${action}" role="switch" aria-checked="${on}">${icons[action]}<span>${label}</span><i></i></button>`;

const switches = ({ music, effects, picture }: Settings): string =>
  `<div class="toggles">${toggle('music', 'Music', music)}${toggle('effects', 'Sounds', effects)}
    <button type="button" class="toggle" data-action="picture">${icons.picture}<span>Picture: <b data-picture>${PICTURE[picture]}</b></span></button></div>`;

const rating = (stars: number, label = `${stars} of 3 stars`): string => `
  <span class="rating" role="img" aria-label="${label}">
    ${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}" style="--n:${n}">${icons.star}</span>`).join('')}
  </span>`;

export interface ResultDetails {
  stars: number;
  bestCombo: number;
  perfects: number;
  lost: boolean;
  newBest: boolean;
  /** Name of the night this flight has opened. */
  opened: string | null;
  /** There is a next night and it is open. */
  canGoOn: boolean;
}

/** The panels over the scene. One is open at a time. */
export class Menus {
  readonly element = document.createElement('div');

  constructor(onAction: (action: Action, night?: string) => void) {
    this.element.className = 'menus';
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (button) onAction(button.dataset.action as Action, button.dataset.night);
    });
  }

  hide(): void {
    this.element.innerHTML = '';
    this.element.dataset.open = '';
  }

  /** Updates the switches without rebuilding the panel, so the focus stays. */
  showSettings(settings: Settings): void {
    for (const key of ['music', 'effects', 'gentle'] as const) {
      this.element.querySelector(`[data-action="${key}"]`)?.setAttribute('aria-checked', String(settings[key]));
    }
    const picture = this.element.querySelector('[data-picture]');
    if (picture) picture.textContent = PICTURE[settings.picture];
  }

  map(progress: Progress, settings: Settings): void {
    const next = nextNight(progress);
    const cards = NIGHTS.map((night, i) => {
      const best = progress[night.id];
      const open = isOpen(progress, night);
      const inner = `
        <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
        <span class="card-text">
          <span class="card-name">${i + 1}. ${night.name}</span>
          <span class="card-hint">${open ? night.hint : `Earn a star in ${NIGHTS[i - 1]!.name} to come here.`}</span>
          ${open ? `<span class="card-best">${rating(best?.rating ?? 0)}${best?.score ? `<b>${number.format(best.score)}</b>` : ''}</span>` : ''}
        </span>`;
      return open
        ? `<li><button type="button" class="card${night === next ? ' is-next' : ''}" data-action="fly" data-night="${night.id}" ${night === next ? 'data-focus' : ''}>${inner}</button></li>`
        : `<li><div class="card is-locked">${inner}<span class="lock">${icons.lock}</span></div></li>`;
    });
    this.open('map', `
      <section class="map" aria-labelledby="map-title">
        <header>
          <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
          <h2 id="map-title">The journey</h2>
          <p class="stars-total">${icons.star}<b>${totalStars(progress)}</b>/${NIGHTS.length * 3}<span class="sr">stars</span></p>
        </header>
        <ol class="cards">${cards.join('')}</ol>
        <div class="toggles">${toggle('gentle', 'Gentle flight', settings.gentle)}<p>Five hearts, and Santa throws the presents by himself.</p></div>
      </section>`);
  }

  title(settings: Settings): void {
    this.open('title', `
      <main class="title">
        <p class="eyebrow">Christmas Eve, one hour before dawn</p>
        <h1><span>Starlight</span> <span>Sleigh</span></h1>
        <p class="lead">Fly low, line up the ring and drop every present down its chimney.</p>
        <button type="button" class="main-button" data-action="play" data-focus>${icons.play} Start flying</button>
        ${switches(settings)}
      </main>`);
  }

  pause(settings: Settings): void {
    this.open('pause', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <h2 id="panel-title">Paused</h2>
        <p>The reindeer are catching their breath.</p>
        <div class="buttons">
          <button type="button" class="main-button" data-action="resume" data-focus>${icons.play} Resume</button>
          <button type="button" data-action="retry">Start again</button>
          <button type="button" data-action="map">Leave the flight</button>
        </div>
        ${switches(settings)}
      </section>`);
  }

  result(night: Night, result: Result, details: ResultDetails): void {
    const percent = Math.round(result.share * 100);
    const next = RATING_STEPS[result.rating as 0 | 1 | 2];
    const headline = details.lost
      ? 'The sleigh needs a rest'
      : night.giantAt && result.rating > 0
        ? 'Christmas morning'
        : ['Dawn came too soon', 'The tree is glowing', 'A bright Christmas', 'Every window is singing'][result.rating]!;
    const message = details.lost
      ? `You lost your last heart after ${percent}% of the presents.`
      : next
        ? `${percent}% delivered. ${Math.ceil(next * result.targets) - result.delivered} more for the next star.`
        : `${percent}% delivered. The whole valley is awake and waving${night.giantAt ? ', and so is a giant' : ''}.`;
    this.open('result', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">${night.name}</p>
        <h2 id="panel-title">${headline}</h2>
        ${rating(result.rating)}
        <p>${message}</p>
        ${details.opened ? `<p class="news">${details.opened} is open now.</p>` : details.newBest ? '<p class="news">A new best score!</p>' : ''}
        <dl class="numbers">
          <div><dt>Score</dt><dd>${number.format(result.score)}</dd></div>
          <div><dt>Presents</dt><dd>${result.delivered}/${result.targets}</dd></div>
          <div><dt>Perfect</dt><dd>${details.perfects}</dd></div>
          <div><dt>Best row</dt><dd>${details.bestCombo}</dd></div>
          <div><dt>Stars</dt><dd>${details.stars}</dd></div>
        </dl>
        <div class="buttons">
          ${details.canGoOn ? `<button type="button" class="main-button" data-action="next" data-focus>${icons.play} Next night</button>` : ''}
          <button type="button" ${details.canGoOn ? '' : 'class="main-button" data-focus'} data-action="retry">Fly again</button>
          <button type="button" data-action="map">Journey</button>
        </div>
      </section>`);
  }

  private open(name: string, html: string): void {
    this.element.dataset.open = name;
    this.element.innerHTML = html;
    const first = this.element.querySelector<HTMLElement>('[data-focus]');
    first?.focus({ preventScroll: true });
    // On a phone the next night may be further down the list.
    if (name === 'map') first?.scrollIntoView({ block: 'nearest' });
  }
}
