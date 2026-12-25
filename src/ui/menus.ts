import { keepsakeName, keepsakes } from '../game/keepsakes';
import { ENDLESS, NIGHTS, type Night } from '../game/nights';
import { LEVELS, type Level } from '../game/flight';
import { RATING_STEPS, type Result } from '../game/rating';
import { dailyFlight, streakOn } from '../game/daily';
import { FEWEST_PLAYERS, MOST_PLAYERS, PLAYER_NAME, type Party, type Player } from '../game/party';
import { SLEIGHS } from '../game/sleighs';
import { TEAMS } from '../game/teams';
import { NAME_LENGTH } from '../game/challenge';
import { WISH_COUNT, wishesOf } from '../game/wishes';
import { currentSleigh, currentTeam, ENDLESS_STARS, hasTeam, isOpen, isUnlocked, nextNight, totalStars, totalWishes } from '../progress';
import type { Saved, Settings, Volume } from '../store';
import { icons } from './icons';
import type { OrbitStep } from './orbit';
import { escape } from './text';

const number = new Intl.NumberFormat('en-US');

const VOLUMES = ['off', 'quiet', 'medium', 'loud'] as const;
const LOUDNESS = { music: 'Music', effects: 'Sounds' } as const;

type Switch = 'music' | 'effects';

export type Action = 'play' | 'resume' | 'retry' | 'title' | 'map' | 'next' | 'fly' | 'workshop' | 'stable' | 'tree' | 'sleigh' | 'team' | 'picture' | 'postcard' | 'greeting' | 'save' | 'share' | 'challenge' | 'accept' | 'result' | 'gather' | 'gentle' | 'party' | 'ready' | 'continue' | 'give-up' | 'end-party' | 'level' | 'camera' | 'look' | 'snap' | 'paused' | Switch;

const PICTURE = { auto: 'Automatic', low: 'Simple', medium: 'Rich', high: 'Full' } as const;

const LEVEL_TEXTS: Record<Level, { name: string; text: string }> = {
  gentle: { name: 'Gentle', text: 'Five hearts, and Santa throws the presents by himself.' },
  classic: { name: 'Classic', text: 'Three hearts, and you throw.' },
  daring: { name: 'Daring', text: 'Two hearts, faster, with a course of its own. Three stars earn the crown of a night.' },
};

const levels = (chosen: Level): string => `
  <div class="levels"><div class="choice" role="group" aria-label="How to fly">${LEVELS.map((level) => `<button type="button" data-action="level" data-id="${level}" aria-pressed="${level === chosen}">${level === 'daring' ? icons.crown : level === 'gentle' ? icons.gentle : ''}${LEVEL_TEXTS[level].name}</button>`).join('')}</div>
  <p aria-live="polite" data-level-text>${LEVEL_TEXTS[chosen].text}</p></div>`;

const loudness = (action: keyof typeof LOUDNESS, volume: Volume): string =>
  `<button type="button" class="toggle" data-action="${action}" aria-label="${LOUDNESS[action]}: ${VOLUMES[volume]}">${icons[action]}<span>${LOUDNESS[action]}</span><span class="bars" data-level="${volume}"><u></u><u></u><u></u></span></button>`;

const switches = ({ music, effects, picture }: Settings): string =>
  `<div class="toggles">${loudness('music', music)}${loudness('effects', effects)}
    <button type="button" class="toggle" data-action="picture">${icons.picture}<span>Picture: <b data-picture>${PICTURE[picture]}</b></span></button></div>`;

const rating = (stars: number, label = `${stars} of 3 stars`): string => `
  <span class="rating" role="img" aria-label="${label}">
    ${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}" style="--n:${n}">${icons.star}</span>`).join('')}
  </span>`;

/** What the letters of a night say about this flight or the best so far. */
export interface WishState {
  /** Granted on an earlier flight or on this one. */
  done: boolean;
  /** Came true just now. */
  fresh?: boolean;
  /** How far this flight has got. */
  progress?: string;
}

const letters = (nightId: string, states: readonly WishState[]): string => {
  const wishes = wishesOf(nightId);
  // A flight that is only for fun has no letters.
  if (!wishes.length || !states.length) return '';
  return `<ul class="letters" aria-label="Wishes">${wishes
    .map(({ from, text }, i) => {
      const { done, fresh, progress } = states[i]!;
      return `<li class="${done ? 'is-done' : ''}${fresh ? ' is-fresh' : ''}">${done ? icons.check : icons.letter}<span><b>${from}</b>${text}</span><span class="${done ? 'sr' : 'letters-count'}">${done ? 'Granted' : (progress ?? '')}</span></li>`;
    })
    .join('')}</ul>`;
};

export interface ResultDetails {
  wishes: readonly WishState[];
  /** Caught, and all there are on a night that ends. */
  wreaths: [caught: number, all: number | null];
  bestCombo: number;
  perfects: number;
  lost: boolean;
  newBest: boolean;
  /** What this flight has opened: nights and sleighs. */
  news: string[];
  /** Metres of an endless flight, and whether nobody has flown further. */
  distance: number | null;
  /** Flown with two hearts on the course for experts. */
  daring: boolean;
  /** How a challenge has ended. */
  race: { headline: string; message: string; won: boolean } | null;
  /** There is a lit tree to take a picture of. */
  postcard: boolean;
  /** There is a next night and it is open. */
  canGoOn: boolean;
  /** No star on a usual flight: a gentle one may be the better choice. */
  offerGentle: boolean;
}

const tabs = (open: 'workshop' | 'stable' | 'tree'): string => `
  <div class="tabs">${([['workshop', 'Sleighs'], ['stable', 'Team'], ['tree', 'Tree']] as const)
    .map(([action, label]) => `<button type="button" data-action="${action}" ${action === open ? 'aria-current="true"' : ''}>${label}</button>`)
    .join('')}</div>`;

/** One line for each piece of news. A great flight brings so many that they share lines, so the buttons stay on the screen. */
const newsLines = (news: readonly string[]): string =>
  (news.length > 3 ? [news.join(' ')] : news).map((item) => `<p class="news">${item}</p>`).join('');

/** Milliseconds without a press until the result listens, and the longest it waits for them. */
const QUIET = 700;
const PATIENCE = 3000;

/** The panels over the scene. One is open at a time. */
export class Menus {
  readonly element = document.createElement('div');
  /** What the players of an evening have typed and chosen so far. */
  private gathering: { players: Player[]; courses: number } = { players: [], courses: 1 };
  /** An evening that can go on. */
  private unfinished: Party | null = null;
  private quiet: { since: number; last: number } | null = null;

  constructor(onAction: (action: Action, id?: string) => void, onName: (name: string) => void) {
    this.element.className = 'menus';
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-arrange]');
      if (button && !this.quiet && !this.arrange(button)) onAction(button.dataset.action as Action, button.dataset.id);
    });
    this.element.addEventListener('input', ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.readOnly) return;
      const { player } = target.dataset;
      if (player === undefined) onName(target.value);
      else this.gathering.players[Number(player)]!.name = target.value;
    });
    for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => this.pressed(), { capture: true });
  }

  /** The result does not listen yet. */
  get waiting(): boolean {
    return this.quiet !== null;
  }

  /** Something was pressed, on a gamepad too. */
  pressed(): void {
    if (this.quiet) this.quiet.last = performance.now();
  }

  /**
   * The result comes while many players are still throwing. Its buttons wait until the hands are quiet,
   * otherwise a throw would start the next night before anybody has seen the result.
   */
  private waitForQuiet(): void {
    const now = performance.now();
    const quiet = { since: now, last: now };
    this.quiet = quiet;
    const buttons = [...this.element.querySelectorAll('button')];
    for (const button of buttons) button.setAttribute('aria-disabled', 'true');
    const look = () => {
      if (this.quiet !== quiet) return;
      const time = performance.now();
      if (time - quiet.last < QUIET && time - quiet.since < PATIENCE) return void setTimeout(look, 60);
      this.quiet = null;
      for (const button of buttons) button.removeAttribute('aria-disabled');
      // Whoever has chosen a button in the meantime keeps it.
      if (!this.element.contains(document.activeElement)) this.focusFirst();
    };
    look();
  }

  hide(): void {
    this.quiet = null;
    this.element.innerHTML = '';
    this.element.dataset.open = '';
  }

  /** Updates the switches without rebuilding the panel, so the focus stays. */
  showSettings(settings: Settings): void {
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-action="level"]')) button.setAttribute('aria-pressed', String(button.dataset.id === settings.level));
    const text = this.element.querySelector('[data-level-text]');
    if (text) text.textContent = LEVEL_TEXTS[settings.level].text;
    for (const key of ['music', 'effects'] as const) {
      const button = this.element.querySelector(`[data-action="${key}"]`);
      button?.setAttribute('aria-label', `${LOUDNESS[key]}: ${VOLUMES[settings[key]]}`);
      button?.querySelector('.bars')?.setAttribute('data-level', String(settings[key]));
    }
    const picture = this.element.querySelector('[data-picture]');
    if (picture) picture.textContent = PICTURE[settings.picture];
  }

  map({ nights: progress, settings, distance, daily }: Saved, today: string): void {
    const next = nextNight(progress);
    const cards = NIGHTS.map((night, i) => {
      const best = progress[night.id];
      const open = isOpen(progress, night);
      const inner = `
        <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
        <span class="card-text">
          <span class="card-name">${i + 1}. ${night.name}</span>
          <span class="card-hint">${open ? night.hint : `Earn a star in ${NIGHTS[i - 1]!.name} to come here.`}</span>
          ${open ? `<span class="card-best">${rating(best?.rating ?? 0)}${best?.wreaths ? `<span class="medal" role="img" aria-label="All wreaths caught">${icons.wreath}</span>` : ''}${best?.crown ? `<span class="medal" role="img" aria-label="Crown of a daring flight">${icons.crown}</span>` : ''}${best?.wishes ? `<span class="wish-count">${icons.letter}<span aria-hidden="true">${best.wishes.length}/3</span><span class="sr">${best.wishes.length} of 3 wishes granted</span></span>` : ''}${best?.score ? `<b>${number.format(best.score)}</b>` : ''}</span>` : ''}
        </span>`;
      return open
        ? `<li><button type="button" class="card${night === next ? ' is-next' : ''}" data-action="fly" data-id="${night.id}" ${night === next ? 'data-focus' : ''}>${inner}</button></li>`
        : `<li><div class="card is-locked">${inner}<span class="lock">${icons.lock}</span></div></li>`;
    });
    const stars = totalStars(progress);
    const wide = `
      <img src="./lands/endless.jpg" alt="" width="960" height="270" />
      <span class="card-text">
        <span class="card-name">${ENDLESS.name}</span>
        <span class="card-hint">${stars >= ENDLESS_STARS ? ENDLESS.hint : `Earn ${ENDLESS_STARS} stars on the journey to open it.`}</span>
        ${distance ? `<span class="card-best"><span>Longest flight</span><b>${number.format(distance)} m</b></span>` : ''}
      </span>`;
    const { night: flight, twist } = dailyFlight(today);
    const flown = daily?.day === today ? daily : null;
    const streak = streakOn(daily, today);
    const dailyInner = `
      <img src="./lands/${flight.land}.jpg" alt="" width="480" height="270" />
      <span class="card-text">
        <span class="card-name">${flight.name}</span>
        <span class="card-hint">${stars ? `<b>${twist.name}</b>` : `Earn a star in ${NIGHTS[0]!.name} to open it.`}</span>
        ${flown || streak ? `<span class="card-best">${flown ? rating(flown.rating) : ''}${streak ? `<span class="streak">${icons.flame}${streak} ${streak === 1 ? 'day' : 'days'} in a row</span>` : ''}${flown ? `<b>${number.format(flown.score)}</b>` : ''}</span>` : ''}
      </span>`;
    cards.push(
      stars
        ? `<li class="daily"><button type="button" class="card" data-action="fly" data-id="${flight.id}">${dailyInner}</button></li>`
        : `<li class="daily"><div class="card is-locked">${dailyInner}<span class="lock">${icons.lock}</span></div></li>`,
      stars >= ENDLESS_STARS
        ? `<li class="wide"><button type="button" class="card" data-action="fly" data-id="${ENDLESS.id}">${wide}</button></li>`
        : `<li class="wide"><div class="card is-locked">${wide}<span class="lock">${icons.lock}</span></div></li>`,
    );
    this.open('map', `
      <section class="map" aria-labelledby="map-title">
        <header>
          <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
          <h2 id="map-title">The journey</h2>
          <button type="button" data-action="workshop">${icons.sleigh}<span class="label">Workshop</span></button>
          <p class="stars-total">${icons.star}<b>${stars}</b>/${NIGHTS.length * 3}<span class="sr">stars</span></p>
        </header>
        ${levels(settings.level)}
        <ol class="cards">${cards.join('')}</ol>
      </section>`);
  }

  /** Santa's workshop. The sleigh itself is shown by the scene. */
  workshop({ nights: progress, sleigh }: Saved): void {
    const current = currentSleigh(progress, sleigh);
    const items = SLEIGHS.map((look) => {
      const open = isUnlocked(progress, look);
      const swatch = `<i class="swatch" style="--body:${look.body};--dark:${look.dark};--trim:${look.trim};--dust:${look.dust}"></i>`;
      return open
        ? `<li><button type="button" class="sleigh" data-action="sleigh" data-id="${look.id}" aria-pressed="${look === current}" ${look === current ? 'data-focus' : ''}>${swatch}<span>${look.name}</span></button></li>`
        : `<li><div class="sleigh is-locked">${swatch}<span>${look.name}<small>${look.wreaths ? `${icons.wreath}Wreaths of ${look.wreaths} nights` : look.crowns ? `${icons.crown}${look.crowns} crowns` : `${icons.star}${look.stars} stars`}</small></span></div></li>`;
    });
    this.open('workshop', `
      <section class="panel" aria-labelledby="panel-title">
        <header>
          <button type="button" class="round" data-action="map" aria-label="Back to the journey">${icons.back}</button>
          <h2 id="panel-title">Santa's workshop</h2>
        </header>
        ${tabs('workshop')}
        <p>${totalStars(progress) === NIGHTS.length * 3 ? `You have all ${NIGHTS.length * 3} stars. Santa is proud of you!` : `You have ${totalStars(progress)} of ${NIGHTS.length * 3} stars. More stars bring more sleighs.`}</p>
        <ul class="sleighs">${items.join('')}</ul>
      </section>`);
  }

  /** The animals that pull the sleigh. */
  stable({ nights: progress, team }: Saved): void {
    const current = currentTeam(progress, team);
    const items = TEAMS.map((item) => {
      const swatch = `<i class="swatch swatch-${item.id}"></i>`;
      return hasTeam(progress, item)
        ? `<li><button type="button" class="sleigh" data-action="team" data-id="${item.id}" aria-pressed="${item === current}" ${item === current ? 'data-focus' : ''}>${swatch}<span>${item.name}</span></button></li>`
        : `<li><div class="sleigh is-locked">${swatch}<span>${item.name}<small>${icons.letter}${item.wishes} wishes</small></span></div></li>`;
    });
    this.open('workshop', `
      <section class="panel" aria-labelledby="panel-title">
        <header>
          <button type="button" class="round" data-action="map" aria-label="Back to the journey">${icons.back}</button>
          <h2 id="panel-title">Santa's workshop</h2>
        </header>
        ${tabs('stable')}
        <p>${totalWishes(progress) === WISH_COUNT ? `You have granted all ${WISH_COUNT} wishes. No child was forgotten!` : `You have granted ${totalWishes(progress)} of ${WISH_COUNT} wishes. Every night has letters from three children.`}</p>
        <ul class="sleighs">${items.join('')}</ul>
      </section>`);
  }

  /** What the player has brought home. The tree itself is shown by the scene. */
  tree({ nights: progress }: Saved): void {
    const pieces = keepsakes(progress);
    const items = NIGHTS.map(({ id, name, land }) => {
      const piece = pieces.find((item) => item.id === id);
      return `<li><div class="sleigh ${piece ? 'is-hung' : 'is-locked'}"><img class="swatch" src="./lands/${land}.jpg" alt="" width="48" height="48" /><span>${piece ? keepsakeName(id) : 'Still missing'}<small>${piece?.golden ? `${icons.crown}<span class="sr">In a golden ring, </span>` : ''}${name}</small></span></div></li>`;
    });
    this.open('workshop', `
      <section class="panel" aria-labelledby="panel-title">
        <header>
          <button type="button" class="round" data-action="map" aria-label="Back to the journey" data-focus>${icons.back}</button>
          <h2 id="panel-title">Santa's workshop</h2>
        </header>
        ${tabs('tree')}
        <p>${pieces.length === NIGHTS.length ? 'A keepsake from every night! Now the whole tree shines.' : `Every night with a star gives your tree a keepsake and more light. You have ${pieces.length} of ${NIGHTS.length}.`} A crown adds a golden ring.</p>
        <ul class="sleighs" tabindex="0" aria-label="Keepsakes">${items.join('')}</ul>
      </section>`);
  }

  /** Marks another choice without rebuilding the list. */
  showChoice(action: 'sleigh' | 'team', id: string): void {
    for (const button of this.element.querySelectorAll(`[data-action="${action}"]`)) button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.id === id));
  }

  title(settings: Settings): void {
    this.open('title', `
      <main class="title">
        <p class="eyebrow">Christmas Eve, one hour before dawn</p>
        <h1><span>Starlight</span> <span>Sleigh</span></h1>
        <p class="lead">Fly low, line up the ring and drop every present down its chimney.</p>
        <button type="button" class="main-button" data-action="play" data-focus>${icons.play} Start flying</button>
        <button type="button" data-action="gather">${icons.people} Play together</button>
        ${switches(settings)}
      </main>`);
  }

  /** A friend has sent a flight. */
  challenge(night: Night, { name, score, level }: { name: string; score: number; level: Level }): void {
    const who = escape(name);
    const course = night.id === 'daily' ? `a daily flight: ${night.hint}` : `${night.name}.`;
    this.open('challenge', `
      <section class="panel challenge" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">Starlight Sleigh</p>
        <h2 id="panel-title">${who ? `${who} challenges you!` : 'A friend challenges you!'}</h2>
        <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
        <p class="challenge-score"><b>${number.format(score)}</b> points</p>
        <p>The course is ${course} The other sleigh flies beside you, made of light. Drop more presents down the chimneys and beat it!</p>
        ${level === 'gentle' ? '<p>A gentle flight: five hearts, and Santa throws the presents by himself.</p>' : level === 'daring' ? '<p>A daring flight: two hearts, and faster than any other.</p>' : ''}
        <div class="buttons">
          <button type="button" class="main-button" data-action="accept" data-focus>${icons.play} Take off</button>
          <button type="button" data-action="title">Not now</button>
        </div>
      </section>`);
  }

  /** Players and courses for an evening together. A name that is missing gets a number. */
  get evening(): { players: Player[]; courses: number } {
    const { players, courses } = this.gathering;
    return { players: players.map(({ name, gentle }) => ({ name: name.trim(), gentle })), courses };
  }

  /** Who plays? */
  gather(players: readonly Player[], courses: number, open: Party | null): void {
    this.gathering.courses = courses;
    this.unfinished = open;
    this.gathering.players = players.length ? players.map((player) => ({ ...player })) : Array.from({ length: FEWEST_PLAYERS }, () => ({ name: '', gentle: false }));
    this.showGathering();
  }

  private showGathering(): void {
    const { players, courses } = this.gathering;
    const rows = players.map(({ name, gentle }, i) => `
      <li>
        <input type="text" maxlength="${PLAYER_NAME}" autocomplete="off" data-player="${i}" value="${escape(name)}" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" />
        <button type="button" class="toggle" data-arrange="gentle" data-id="${i}" role="switch" aria-checked="${gentle}" aria-label="Gentle flight for player ${i + 1}">${icons.gentle}<i></i></button>
        <button type="button" class="round" data-arrange="remove" data-id="${i}" aria-label="Remove player ${i + 1}" ${players.length <= FEWEST_PLAYERS ? 'disabled' : ''}>${icons.cross}</button>
      </li>`);
    const { unfinished } = this;
    this.open('gather', `
      <section class="panel gather" aria-labelledby="panel-title">
        <header>
          <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
          <h2 id="panel-title">Play together</h2>
        </header>
        <p>One sleigh for everybody: you fly the same course one after another, each beside the ghost of the leader.</p>
        ${unfinished ? `<button type="button" class="resume main-button" data-action="continue" data-focus>${icons.play} Go on: it is ${escape(unfinished.players[unfinished.turn]!.name)}'s turn</button>` : ''}
        <ul class="players">${rows.join('')}</ul>
        <p class="small">${icons.gentle} Gentle flight for children: five hearts, and Santa throws.</p>
        <div class="card-choices">
          <button type="button" data-arrange="add" ${players.length >= MOST_PLAYERS ? 'disabled' : ''}>Add a player</button>
          <button type="button" data-arrange="courses">Courses to fly: <b>${courses}</b></button>
        </div>
        <div class="buttons"><button type="button" ${unfinished ? '' : 'class="main-button" data-focus'} data-action="party">${unfinished ? 'Begin a new game' : `${icons.play} Begin`}</button></div>
      </section>`);
  }

  /** The evening that could go on is over by now. */
  forgetEvening(): void {
    if (!this.unfinished) return;
    this.unfinished = null;
    this.showGathering();
  }

  /** Changes to the list of players stay in this panel. */
  private arrange(button: HTMLElement): boolean {
    const { arrange, id } = button.dataset;
    if (!arrange) return false;
    const { gathering } = this;
    const { players } = gathering;
    const player = players[Number(id)];
    if (arrange === 'gentle' && player) {
      player.gentle = !player.gentle;
      button.setAttribute('aria-checked', String(player.gentle));
      return true;
    }
    if (arrange === 'remove' && players.length > FEWEST_PLAYERS) players.splice(Number(id), 1);
    if (arrange === 'add' && players.length < MOST_PLAYERS) players.push({ name: '', gentle: false });
    if (arrange === 'courses') gathering.courses = (gathering.courses % 3) + 1;
    this.showGathering();
    // The list is new; the hand stays where it was.
    const back = arrange === 'add' ? `[data-player="${players.length - 1}"]` : arrange === 'remove' ? `[data-player="${Math.min(Number(id), players.length - 1)}"]` : `[data-arrange="${arrange}"]`;
    this.element.querySelector<HTMLElement>(back)?.focus();
    return true;
  }

  /** Between two flights of an evening together, and at its end. */
  turn(party: Party): void {
    const { players, last, standings, over, winners, nights } = party;
    const name = (player: number): string => escape(players[player]!.name);
    const points = (value: number): string => number.format(value);
    const list = `<ol class="standings" aria-label="Standings">${standings
      .map(({ player, place, points: sum }) => `<li class="${last?.player === player ? 'is-last' : ''}"><i>${party.hasFlown(player) ? `${place}.` : ''}</i><span>${name(player)}</span><b>${party.hasFlown(player) ? points(sum) : '–'}</b></li>`)
      .join('')}</ol>`;
    if (over) {
      // The first in the middle, the second on the left.
      const podium = [1, 0, 2].flatMap((i) => standings[i] ?? []);
      const both = winners.map(name).join(' and ');
      this.open('result', `
        <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
          <p class="eyebrow">Play together</p>
          <h2 id="panel-title">${both} ${winners.length > 1 ? 'win' : 'wins'}!</h2>
          <div class="podium" aria-hidden="true">${podium.map(({ player, place }) => `<div data-place="${place}">${place === 1 ? icons.star : ''}<span>${name(player)}</span><b>${place}</b></div>`).join('')}</div>
          ${list}
          ${party.cut ? '<p>The last course does not count, because not everybody has flown it.</p>' : ''}
          <div class="buttons">
            <button type="button" class="main-button" data-action="party" data-focus>${icons.play} Once more</button>
            <button type="button" data-action="end-party">Finish</button>
          </div>
        </section>`);
    } else {
      const next = name(party.turn);
      const fresh = party.turn === 0;
      // The points are still about the course before.
      const shown = last && fresh ? party.round - 1 : party.round;
      this.open('result', `
        <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
          <p class="eyebrow">${nights.length > 1 ? `Course ${shown + 1} of ${nights.length}: ` : ''}${nights[shown]!.name}</p>
          <h2 id="panel-title">${last ? `${name(last.player)}: ${points(last.points)} points` : `${next} begins`}</h2>
          ${last ? list : `<p>${party.night.hint}</p>`}
          <p>${last ? `Now pass it on to <strong>${next}</strong>. ${fresh ? `The next course is ${party.night.name}.` : party.leader ? `${name(party.leader.player)} leads here with ${points(party.leader.trace.total)}.` : ''}` : 'Nobody has flown this course before.'}</p>
          <div class="buttons">
            <button type="button" class="main-button" data-action="ready" data-focus>${icons.play} ${next} is ready</button>
            <button type="button" data-action="end-party">End the game</button>
          </div>
        </section>`);
    }
    this.waitForQuiet();
  }

  pause(night: Night, settings: Settings, wishes: readonly WishState[], player?: string): void {
    this.open('pause', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <h2 id="panel-title">Paused</h2>
        ${player === undefined ? letters(night.id, wishes) || '<p>The team is catching its breath.</p>' : `<p>${escape(player)} is flying.</p>`}
        <div class="buttons">
          <button type="button" class="main-button" data-action="resume" data-focus>${icons.play} Resume</button>
          ${player === undefined
            ? '<button type="button" data-action="retry">Start again</button><button type="button" data-action="map">Leave the flight</button>'
            : '<button type="button" data-action="give-up">Land here</button><button type="button" data-action="end-party">End the game</button>'}
          <button type="button" data-action="camera">${icons.camera} Take a picture</button>
        </div>
        ${switches(settings)}
      </section>`);
  }

  /** Buttons for a look around the sleigh. The rest of the window belongs to the picture. */
  camera(canShare: boolean): void {
    const look = (step: OrbitStep, label: string, icon: string): string => `<button type="button" class="round" data-action="look" data-id="${step}" aria-label="${label}">${icon}</button>`;
    this.open('camera', `
      <section class="viewfinder" aria-label="Take a picture">
        <p>Drag to look around. Scroll or pinch to come closer.</p>
        <div>
          <button type="button" class="round" data-action="paused" aria-label="Back to the pause">${icons.back}</button>
          ${look('left', 'Turn left', icons.left)}${look('right', 'Turn right', icons.right)}${look('up', 'Higher', icons.plus.replace('M12 5v14M5 12h14', 'm6 14 6-6 6 6'))}${look('down', 'Lower', icons.plus.replace('M12 5v14M5 12h14', 'm6 10 6 6 6-6'))}${look('closer', 'Closer', icons.plus)}${look('further', 'Further away', icons.minus)}
          <button type="button" class="main-button" data-action="snap" data-focus>${icons.camera} ${canShare ? 'Send' : 'Save'}</button>
        </div>
      </section>`);
  }

  result(night: Night, result: Result, details: ResultDetails): void {
    const percent = Math.round(result.share * 100);
    const next = RATING_STEPS[result.rating as 0 | 1 | 2];
    const endless = details.distance !== null;
    const { race } = details;
    const headline = race && !details.lost
      ? escape(race.headline)
      : endless
      ? `${number.format(details.distance!)} metres`
      : details.lost
      ? 'The sleigh needs a rest'
      : night.ending && result.rating > 0
        ? night.ending
        : [night.land === 'newyear' ? 'Midnight came too soon' : 'Dawn came too soon', 'The tree is glowing', 'A bright Christmas', 'Every window is singing'][result.rating]!;
    const message = race
      ? race.message
      : endless
      ? 'The sleigh lands on a quiet roof. Time for a rest and a carrot.'
      : details.lost
      ? `You lost your last heart after ${percent}% of the presents.`
      : next
        ? `${percent}% delivered. ${Math.ceil(next * result.targets) - result.delivered} more for the next star.`
        : `${percent}% delivered. The whole valley is awake and waving${night.giantAt ? ', and so is a giant' : ''}.`;
    // After a lost flight most people want to try the same night again.
    const goOn = details.canGoOn && !details.lost;
    const nextNight = details.canGoOn ? `<button type="button" ${goOn ? 'class="main-button" data-focus' : ''} data-action="next">${goOn ? icons.play : ''} Next night</button>` : '';
    const again = `<button type="button" ${goOn ? '' : 'class="main-button" data-focus'} data-action="retry">Fly again</button>`;
    this.open('result', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">${night.name}${details.daring ? ', daring flight' : ''}</p>
        <h2 id="panel-title">${headline}</h2>
        ${endless ? '' : rating(result.rating)}
        <p>${message}</p>
        ${details.offerGentle ? '<p>A gentle flight has five hearts, and Santa throws by himself.</p>' : ''}
        ${newsLines(details.news.length ? details.news : details.newBest ? [details.distance === null ? 'A new best score!' : 'Your longest flight so far!'] : [])}
        <dl class="numbers">
          <div><dt>Score</dt><dd>${number.format(result.score)}</dd></div>
          <div><dt>Presents</dt><dd>${result.delivered}/${result.targets}</dd></div>
          <div><dt>Perfect</dt><dd>${details.perfects}</dd></div>
          <div><dt>Best row</dt><dd>${details.bestCombo}</dd></div>
          <div><dt>Wreaths</dt><dd>${details.wreaths[0]}${details.wreaths[1] === null ? '' : `/${details.wreaths[1]}`}</dd></div>
        </dl>
        ${letters(night.id, details.wishes)}
        <div class="buttons">
          ${goOn ? `${nextNight}${again}` : `${again}${nextNight}`}
          ${details.offerGentle ? `<button type="button" data-action="gentle">${icons.gentle} Gentle flight</button>` : ''}
          <button type="button" data-action="map">Journey</button>
          ${details.postcard && !details.offerGentle ? `<button type="button" data-action="postcard">${icons.letter}<span class="label">${race ? 'Send it back' : 'Send to a friend'}</span></button>` : ''}
        </div>
      </section>`);
    this.waitForQuiet();
  }

  /** Where the scene can be seen beside or above the panel, in shares of the window. */
  freeArea(): { x: number; y: number; width: number; height: number } {
    const box = this.element.querySelector('.panel')?.getBoundingClientRect();
    const { innerWidth: width, innerHeight: height } = window;
    if (!box) return { x: 0, y: 0, width: 1, height: 1 };
    return box.left > width * 0.3 ? { x: 0, y: 0, width: box.left / width, height: 1 } : { x: 0, y: 0, width: 1, height: Math.max(0.2, box.top / height) };
  }

  /** Back from the postcard; nothing has changed in the meantime. */
  resultAgain(): void {
    this.open('result', this.lastResult);
    this.focusFirst();
  }

  postcard(canShare: boolean, from: string, rival: string | null = null): void {
    const main = 'class="main-button" data-focus';
    const challenge = `<button type="button" ${rival ? main : ''} data-action="challenge">${icons.sleigh} Send a challenge</button>`;
    this.open('postcard', `
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <header>
          <button type="button" class="round" data-action="result" aria-label="Back to the result">${icons.back}</button>
          <h2 id="panel-title">${rival ? `Send it back to ${escape(rival)}` : 'Send to a friend'}</h2>
        </header>
        <img class="card-picture" alt="Your postcard: the lit tree of this night with a greeting" />
        <div class="card-choices">
          <button type="button" data-action="greeting">Another greeting</button>
          <label>From <input type="text" maxlength="${NAME_LENGTH}" autocomplete="off" value="${escape(from)}" placeholder="Your name" /></label>
        </div>
        <div class="buttons">
          ${rival ? challenge : ''}
          ${canShare ? `<button type="button" ${rival ? '' : main} data-action="share">Send the postcard</button>` : ''}
          <button type="button" ${canShare || rival ? '' : main} data-action="save">Save the postcard</button>
          ${rival ? '' : challenge}
        </div>
        <p class="link" aria-live="polite">A challenge is a link. Your friend flies the same course beside your sleigh.</p>
      </section>`);
  }

  /** The link to a challenge, to copy by hand when the browser does not let the game do it. */
  showLink(link: string, copied: boolean): void {
    const place = this.element.querySelector('.link');
    if (!place) return;
    place.innerHTML = `${copied ? 'The link is copied. Paste it into a message.' : 'Copy this link into a message.'} <input type="text" readonly aria-label="Link to the challenge" value="${escape(link)}" />`;
    if (!copied) place.querySelector('input')!.select();
    place.scrollIntoView({ block: 'nearest' });
  }

  /** Something went wrong before the title. */
  notice(text: string): void {
    const item = document.createElement('p');
    item.className = 'notice';
    item.setAttribute('role', 'alert');
    item.textContent = text;
    this.element.querySelector('.title')?.append(item);
  }

  showCard(address: string): void {
    const picture = this.element.querySelector<HTMLImageElement>('.card-picture');
    if (picture) picture.src = address;
  }

  private lastResult = '';

  private open(name: string, html: string): void {
    if (name === 'result') this.lastResult = html;
    this.quiet = null;
    this.element.dataset.open = name;
    this.element.innerHTML = html;
    // The result gets the focus when the hands are quiet.
    const first = name === 'result' ? null : this.focusFirst();
    // On a phone the next night may be further down the list.
    if (name === 'map') first?.scrollIntoView({ block: 'nearest' });
  }

  private focusFirst(): HTMLElement | null {
    const first = this.element.querySelector<HTMLElement>('[data-focus]');
    first?.focus({ preventScroll: true });
    return first;
  }
}
