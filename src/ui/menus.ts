import type { Level } from '../game/rules';
import type { Luggage } from '../journey';
import type { Gift } from '../game/gift';
import type { Duel } from '../game/duel';
import type { Night } from '../game/nights';
import { FEWEST_PLAYERS, MOST_PLAYERS, type Party, type Player } from '../game/party';
import type { Result } from '../game/rating';
import type { Triumph } from '../progress';
import type { Saved, Settings } from '../store';
import type { Device } from '../input';
import * as inFlight from './panels/flight';
import type { ResultDetails } from './panels/flight';
import { gift, landsFor, wrap, type Parcel } from './panels/gift';
import * as journey from './panels/journey';
import { levelText, LOUDNESS, PICTURE, VOLUMES, type WishState } from './panels/parts';
import * as begin from './panels/start';
import * as together from './panels/together';
import * as shop from './panels/workshop';
import { escape } from './text';

type Switch = 'music' | 'effects';

export type Action = 'play' | 'resume' | 'retry' | 'title' | 'map' | 'next' | 'fly' | 'workshop' | 'stable' | 'tree' | 'calendar' | 'month' | 'sleigh' | 'team' | 'picture' | 'postcard' | 'greeting' | 'save' | 'share' | 'challenge' | 'accept' | 'result' | 'gather' | 'gentle' | 'child' | 'dare' | 'usual' | 'home' | 'pair' | 'single' | 'two' | 'duel' | 'duo' | 'party' | 'ready' | 'continue' | 'give-up' | 'end-party' | 'leave-turn' | 'level' | 'camera' | 'look' | 'snap' | 'paused' | 'carry' | 'screen' | 'unpack' | 'wrap' | 'give' | 'try' | 'unwrap' | Switch;

/** Milliseconds without a press until the result listens, and the longest it waits for them. */
const QUIET = 700;
const PATIENCE = 3000;
const TURN_PATIENCE = 12_000;

/** The panels over the scene. One is open at a time. */
export class Menus {
  readonly element = document.createElement('div');
  /** What the players of an evening have typed and chosen so far. */
  private gathering: { players: Player[]; courses: number } = { players: [], courses: 1 };
  /** An evening that can go on. */
  private unfinished: Party | null = null;
  /** The flight that is being wrapped for a friend. It stays until the page is closed. */
  readonly parcel: Parcel = { land: '', surprise: 0, gentle: false, words: '', seed: 1 + (Date.now() % 999_999) };
  private quiet: { since: number; last: number } | null = null;

  constructor(onAction: (action: Action, id?: string) => void, onName: (name: string) => void) {
    this.element.className = 'menus';
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-arrange], [data-wrap]');
      if (button && !this.quiet && !this.arrange(button) && !this.choose(button)) onAction(button.dataset.action as Action, button.dataset.id);
    });
    this.element.addEventListener('input', ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.readOnly) return;
      const { player, words } = target.dataset;
      // A link that is already there holds the old words.
      target.closest('.wrap')?.querySelector('.link')!.replaceChildren();
      if (words !== undefined) {
        this.parcel.words = target.value;
        return;
      }
      if (player === undefined) onName(target.value);
      else this.gathering.players[Number(player)]!.name = target.value;
    });
    // The head of the map gets a ground of its own as soon as cards go below it.
    this.element.addEventListener('scroll', () => this.markHead());
    // A list inside a panel tells that it goes on. Its scrolling does not bubble.
    this.element.addEventListener('scroll', () => this.markMore(), { capture: true });
    window.addEventListener('resize', () => this.markMore());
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
  private waitForQuiet(patience = PATIENCE): void {
    const now = performance.now();
    const quiet = { since: now, last: now };
    this.quiet = quiet;
    const buttons = [...this.element.querySelectorAll('button')];
    for (const button of buttons) button.setAttribute('aria-disabled', 'true');
    const look = () => {
      if (this.quiet !== quiet) return;
      const time = performance.now();
      if (time - quiet.last < QUIET && time - quiet.since < patience) return void setTimeout(look, 60);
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
    if (text) text.textContent = levelText(settings);
    for (const key of ['pair', 'single'] as const) {
      const button = this.element.querySelector<HTMLElement>(`[data-action="${key}"]`);
      if (button) button.hidden = settings.level !== 'gentle';
      button?.setAttribute('aria-pressed', String(settings[key]));
    }
    for (const key of ['music', 'effects'] as const) {
      const button = this.element.querySelector(`[data-action="${key}"]`);
      button?.setAttribute('aria-label', `${LOUDNESS[key]}: ${VOLUMES[settings[key]]}`);
      button?.querySelector('.bars')?.setAttribute('data-level', String(settings[key]));
    }
    const picture = this.element.querySelector('[data-picture]');
    if (picture) picture.textContent = PICTURE[settings.picture];
  }

  /** The browser has given the whole screen, or taken it back. */
  showScreen(full: boolean): void {
    this.element.querySelector('[data-action="screen"]')?.setAttribute('aria-pressed', String(full));
  }

  map(saved: Saved, today: string, here: string, focus: string): void {
    this.open('map', journey.map(saved, today, here, focus));
  }

  /** Another level has other results. The buttons for it stay, and so does the focus. */
  showCards(saved: Saved, today: string, here: string): void {
    const cards = this.element.querySelector('.cards');
    if (cards) cards.innerHTML = journey.cards(saved, today, here);
    const total = this.element.querySelector('.stars-total');
    if (total) total.innerHTML = journey.total(saved.nights, saved.settings.level);
  }

  /** The flights of a month. */
  calendar(saved: Saved, today: string, month: string, focus = today): void {
    this.open('calendar', journey.calendar(saved, today, month, focus));
  }

  /** Another month. The hand stays on the arrow while there is one more. Returns the words for a screen reader. */
  turnMonth(saved: Saved, today: string, month: string): string {
    const arrow = month < (this.element.querySelector<HTMLElement>('.window[data-id]')?.dataset.id ?? '') ? 'before' : 'after';
    this.calendar(saved, today, month);
    const arrows = [arrow, arrow === 'before' ? 'after' : 'before'].map((to) => this.element.querySelector<HTMLButtonElement>(`[aria-label="The month ${to}"]`)!);
    // At the end of the calendar the way back is under the hand, not a day that would take off.
    arrows.find(({ disabled }) => !disabled)?.focus();
    return this.element.querySelector('.month h3')!.textContent!.replace(/\s+/g, ' ').trim();
  }

  /** Santa's workshop. The sleigh itself is shown by the scene. */
  workshop(saved: Saved): void {
    this.open('workshop', shop.workshop(saved));
  }

  /** The animals that pull the sleigh. */
  stable(saved: Saved): void {
    this.open('workshop', shop.stable(saved));
  }

  /** What the player has brought home. The tree itself is shown by the scene. */
  tree(saved: Saved): void {
    this.open('workshop', shop.tree(saved));
  }

  /** A large part of the journey is complete. The tree itself is shown by the scene. */
  triumph(saved: Saved, kind: Triumph, flown: string | null): void {
    this.open('workshop', shop.triumph(saved, kind, flown));
  }

  /** What is missing for a sleigh or a team that is only shown; nothing brings the usual words back. */
  showNeed(text: string): void {
    const place = this.element.querySelector<HTMLElement>('[data-needs]');
    if (!place) return;
    place.dataset.usual ??= place.textContent ?? '';
    place.textContent = text || place.dataset.usual;
  }

  /** Marks another choice without rebuilding the list. */
  showChoice(action: 'sleigh' | 'team', id: string): void {
    this.showNeed('');
    for (const button of this.element.querySelectorAll(`[data-action="${action}"]`)) button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.id === id));
  }

  title(saved: Saved, today: string): void {
    this.open('title', begin.title(saved, today));
  }

  /** A friend has sent a flight. */
  challenge(night: Night, rival: { name: string; score: number; metres: number | null; level: Level }): void {
    this.open('challenge', begin.challenge(night, rival));
  }

  /** A friend has sent a present. */
  gift(night: Night, sent: Gift): void {
    this.open('challenge', gift(night, sent));
  }

  /** A flight for a friend. */
  wrap(saved: Saved): void {
    const { parcel } = this;
    const lands = landsFor(saved.nights);
    // The furthest land that the player knows, until another one is chosen.
    if (!lands.some(({ id }) => id === parcel.land)) parcel.land = lands.at(-1)!.id;
    this.open('gather', wrap(saved.nights, parcel, saved.signature));
  }

  /** A choice for the present stays in this panel. */
  private choose(button: HTMLElement): boolean {
    const { wrap: what, id } = button.dataset;
    if (!what) return false;
    const { parcel } = this;
    if (what === 'gentle') parcel.gentle = !parcel.gentle;
    if (what === 'land') parcel.land = id!;
    if (what === 'surprise') parcel.surprise = Number(id);
    for (const other of this.element.querySelectorAll<HTMLElement>(`[data-wrap="${what}"]`)) other.setAttribute('aria-pressed', String(what === 'gentle' ? parcel.gentle : other === button));
    // A link that is shown already leads to what was chosen before.
    this.element.querySelector('.link')!.textContent = '';
    return true;
  }

  /** The player's own journey has come from another device. */
  arrival(there: Luggage, here: Luggage, after: Luggage): void {
    this.open('challenge', begin.arrival(there, here, after));
  }

  /** Players and courses for an evening together. A name that is missing gets a number. */
  get evening(): { players: Player[]; courses: number } {
    const { players, courses } = this.gathering;
    return { players: players.map(({ name, gentle }) => ({ name: name.trim(), gentle })), courses };
  }

  /** The players of the evening that could go on, with what was changed about them here. */
  get seats(): (Player & { seat?: number })[] {
    return this.gathering.players.map((player) => ({ ...player, name: player.name.trim() }));
  }

  /** Who plays? */
  gather(players: readonly Player[], courses: number, open: Party | null): void {
    this.gathering.courses = courses;
    this.unfinished = open;
    // An evening that could go on is about its own players, whoever stands on the list since.
    this.gathering.players = open ? open.players.map(({ name, gentle }, seat) => ({ name: name === `Player ${seat + 1}` ? '' : name, gentle, seat })) : players.length ? players.map((player) => ({ ...player })) : Array.from({ length: FEWEST_PLAYERS }, () => ({ name: '', gentle: false }));
    this.showGathering();
  }

  private showGathering(): void {
    const { players, courses } = this.gathering;
    this.open('gather', together.gather(players, courses, this.unfinished));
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
    this.open('result', together.turn(party));
    // The sleigh changes hands. An excited child that goes on pressing must not start the flight of the next one.
    this.waitForQuiet(TURN_PATIENCE);
  }

  /** A race of two is over. */
  duel(duel: Duel, wins: readonly [number, number], colors: readonly [string, string], furthest: number): void {
    this.open('result', duel.aim === 'against' ? together.duel(duel, wins, colors) : together.duo(duel, colors, furthest));
    this.waitForQuiet(TURN_PATIENCE);
  }

  pause(night: Night, settings: Settings, wishes: readonly WishState[], player?: string, roles?: string): void {
    this.open('pause', inFlight.pause(night, settings, wishes, player, roles));
  }

  /** Buttons for a look around the sleigh. The rest of the window belongs to the picture. */
  camera(canShare: boolean, device: Device): void {
    this.open('camera', inFlight.camera(canShare, device));
  }

  /** The click of the camera: a flash, and what has become of the picture. */
  snapped(text: string): void {
    const finder = this.element.querySelector<HTMLElement>('.viewfinder');
    if (!finder) return;
    if (text) finder.querySelector('p')!.textContent = text;
    finder.classList.remove('is-snapped');
    void finder.offsetWidth; // Starts the flash again.
    finder.classList.add('is-snapped');
  }

  result(night: Night, result: Result, details: ResultDetails): void {
    this.open('result', inFlight.result(night, result, details));
    // A small hand goes on pressing for long.
    this.waitForQuiet(details.single ? TURN_PATIENCE : PATIENCE);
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

  postcard(canShare: boolean, from: string, rival: string | null, picture: boolean): void {
    this.open('postcard', inFlight.postcard(canShare, from, rival, picture));
  }

  /** A link to copy by hand when the browser does not let the game do it. */
  showLink(link: string, copied: boolean, name: string, use: string): void {
    const place = this.element.querySelector('.link');
    if (!place) return;
    place.innerHTML = `${copied ? 'The link is copied.' : 'Copy this link.'} ${use} <input type="text" readonly aria-label="${name}" value="${escape(link)}" />`;
    // Next to a short list there is no room for both: the link takes the place of its button, and the focus.
    if (!copied || place.previousElementSibling?.classList.contains('carry')) place.querySelector('input')!.select();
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
    this.markMore();
    this.markHead();
  }

  private markMore(): void {
    const list = this.element.querySelector('.sleighs');
    list?.classList.toggle('has-more', list.scrollHeight - list.clientHeight - list.scrollTop > 8);
  }

  private markHead(): void {
    this.element.querySelector('.map')?.classList.toggle('is-scrolled', this.element.scrollTop > 8);
  }

  private focusFirst(): HTMLElement | null {
    const first = this.element.querySelector<HTMLElement>('[data-focus]');
    first?.focus({ preventScroll: true });
    return first;
  }
}
