import type { Night } from '../game/nights';
import { RATING_STEPS, type Result } from '../game/rating';
import type { Settings } from '../store';
import { icons } from './icons';

const number = new Intl.NumberFormat('en-US');

export type Action = 'play' | 'resume' | 'retry' | 'title' | 'music' | 'effects' | 'picture';

const PICTURE = { auto: 'Automatic', low: 'Simple', medium: 'Rich', high: 'Full' } as const;

const toggle = (action: 'music' | 'effects', label: string, on: boolean): string =>
  `<button type="button" class="toggle" data-action="${action}" role="switch" aria-checked="${on}">${icons[action]}<span>${label}</span><i></i></button>`;

const switches = ({ music, effects, picture }: Settings): string =>
  `<div class="toggles">${toggle('music', 'Music', music)}${toggle('effects', 'Sounds', effects)}
    <button type="button" class="toggle" data-action="picture">${icons.picture}<span>Picture: <b data-picture>${PICTURE[picture]}</b></span></button></div>`;

/** The panels over the scene. One is open at a time. */
export class Menus {
  readonly element = document.createElement('div');

  constructor(onAction: (action: Action) => void) {
    this.element.className = 'menus';
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (button) onAction(button.dataset.action as Action);
    });
  }

  hide(): void {
    this.element.innerHTML = '';
    this.element.dataset.open = '';
  }

  /** Updates the switches without rebuilding the panel, so the focus stays. */
  showSettings(settings: Settings): void {
    for (const key of ['music', 'effects'] as const) {
      this.element.querySelector(`[data-action="${key}"]`)?.setAttribute('aria-checked', String(settings[key]));
    }
    const picture = this.element.querySelector('[data-picture]');
    if (picture) picture.textContent = PICTURE[settings.picture];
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
          <button type="button" data-action="title">Leave the flight</button>
        </div>
        ${switches(settings)}
      </section>`);
  }

  result(night: Night, result: Result, details: { stars: number; bestCombo: number; perfects: number; lost: boolean }): void {
    const percent = Math.round(result.share * 100);
    const next = RATING_STEPS[result.rating as 0 | 1 | 2];
    const headline = details.lost
      ? 'The sleigh needs a rest'
      : ['Dawn came too soon', 'The tree is glowing', 'A bright Christmas', 'Every window is singing'][result.rating]!;
    const message = details.lost
      ? `You lost your last heart after ${percent}% of the presents.`
      : next
        ? `${percent}% delivered. ${Math.ceil(next * result.targets) - result.delivered} more for the next star.`
        : `${percent}% delivered. The whole valley is awake and waving.`;
    this.open('result', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">${night.name}</p>
        <h2 id="panel-title">${headline}</h2>
        <div class="rating" role="img" aria-label="${result.rating} of 3 stars">
          ${[1, 2, 3].map((n) => `<span class="${n <= result.rating ? 'on' : ''}" style="--n:${n}">${icons.star}</span>`).join('')}
        </div>
        <p>${message}</p>
        <dl class="numbers">
          <div><dt>Score</dt><dd>${number.format(result.score)}</dd></div>
          <div><dt>Presents</dt><dd>${result.delivered}/${result.targets}</dd></div>
          <div><dt>Perfect</dt><dd>${details.perfects}</dd></div>
          <div><dt>Best row</dt><dd>${details.bestCombo}</dd></div>
          <div><dt>Stars</dt><dd>${details.stars}</dd></div>
        </dl>
        <div class="buttons">
          <button type="button" class="main-button" data-action="retry" data-focus>Fly again</button>
          <button type="button" data-action="title">Back to the start</button>
        </div>
      </section>`);
  }

  private open(name: string, html: string): void {
    this.element.dataset.open = name;
    this.element.innerHTML = html;
    this.element.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
  }
}
