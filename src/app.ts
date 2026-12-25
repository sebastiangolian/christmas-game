import { clamp } from './core/math';
import { adviceFor, richerWith } from './game/advice';
import { silentNight, SONGS } from './audio/songs';
import { Sound } from './audio/sound';
import { endlessCourse, isDay, metresOf, nightOf, verdict, writeChallenge, type Challenge } from './game/challenge';
import { dayName, monthOf, openCount, starsOn } from './game/calendar';
import { dailyFlight, dayOf, isNewYear } from './game/daily';
import { Duel, DUEL_LANDS, duelNight } from './game/duel';
import { giftCourse, giftNight, isGift, writeGift, type Gift } from './game/gift';
import { HALF_WIDTH, xOf, type Target } from './game/course';
import { Flight, STEP, type Controls } from './game/flight';
import { DAWN_RULES, ONE_BUTTON_RULES, RULES, type Level } from './game/rules';
import { HANGING, KEEPSAKES, keepsakes, newKeepsakes, type Keepsake } from './game/keepsakes';
import { enter, milestone } from './game/logbook';
import { courseId, daringNight, ENDLESS, endlessNight, isSameDaring, landAt, NIGHTS, type Night } from './game/nights';
import { Party, partyNights } from './game/party';
import { autopilot, Errands, steered } from './game/pilot';
import { rate, RATING_STEPS } from './game/rating';
import { firstAbove, flightOf, opponentsOver } from './game/rivals';
import { otherSleigh, sleighById } from './game/sleighs';
import { teamById } from './game/teams';
import { Trace, type Rival } from './game/trace';
import { courseOf, keep, longestKey } from './homecoming';
import { Inbox } from './inbox';
import { DuelInput } from './duelInput';
import { Input } from './input';
import { joined, writeJourney, type Luggage } from './journey';
import { arrowOf, moveFocus, PadMenu } from './menuKeys';
import { Pace } from './pace';
import { rumble } from './pads';
import { PLACES, type State } from './places';
import { granted, isLost, isSure, progressOf, wishesOf } from './game/wishes';
import { currentSleigh, currentTeam, hasTeam, isComplete, isOpen, isUnlocked, needOf, needOfTeam, nextNight, nightAfter, newTeams, grant, record, suggested, totalStars, triumphOf, type Progress, type Triumph } from './progress';
import { QUALITY, Stage, type QualityName } from './render/stage';
import { load, onSavedElsewhere, PICTURES, save, type Saved, type Settings, type Volume } from './store';
import { DuelHud, howTo } from './ui/duelHud';
import { PRESS, ROLES } from './ui/hints';
import { Hud } from './ui/hud';
import { CARD, drawCard, GREETINGS, PHOTO } from './ui/postcard';
import { Orbit, type OrbitStep } from './ui/orbit';
import { Menus, type Action } from './ui/menus';
import type { WishState } from './ui/panels/parts';
import { escape } from './ui/text';
import { canFill, isFull, toggleFull } from './ui/screen';
import { canShareFiles, sendLink, sendPicture, sendsPictures } from './ui/sending';

/** Seconds between the end of a flight and the result. */
const ENDING = { arrived: 6.4, lost: 1.8 };
/** Seconds from the end of a pause until the sleigh flies on. */
const READY = 1.8;
/** What is left of that time when a new keepsake is hung on the tree. */
const HUNG = ENDING.arrived - HANGING;

/** Connects the rules, the picture and the menus, and runs the clock. */
export class Game {
  state: State = 'title';
  flight: Flight;
  night: Night = NIGHTS[0]!;
  /** Tests can let the autopilot fly. */
  auto = false;
  private readonly stage: Stage;
  private readonly hud: Hud;
  private readonly menus: Menus;
  private readonly input: Input;
  private readonly surface: HTMLCanvasElement;
  private readonly sound = new Sound();
  private readonly saved = load();
  private pace: Pace;
  private readonly padMenu = new PadMenu();
  private awake: WakeLockSentinel | null = null;
  private time = 0;
  private last = 0;
  private wait = 0;
  /** What the player had when the flight began. */
  private before: Progress = {};
  /** The day on which the flight began. It counts for that day, even when it ends after midnight. */
  private day = '';
  /** The day from the calendar when it is not today. */
  private past: string | null = null;
  /** The chimneys that a small child has tapped on this flight. */
  private errands: Errands | null = null;
  /** What the last flight has completed. */
  private triumph: Triumph | null = null;
  /** The month on the calendar. */
  private month = '';
  /** The day that the open panel is about. */
  private shownDay = '';
  private trace = new Trace();
  /** The best flight so far on this course. */
  private rival: Rival | null = null;
  /** A friend has sent this flight. */
  private challenge: Challenge | null = null;
  /** A flight that somebody has wrapped. `own`: the player tries it before it goes away. */
  private gift: (Gift & { own?: true }) | null = null;
  /** The player's own journey, sent from another device. */
  private luggage: Luggage | null = null;
  private readonly inbox = new Inbox();
  private level: Level = 'classic';
  /** How to fly until the player comes back to the title: an offer that was taken once does not change the player's own choice. */
  private visit: Partial<Pick<Settings, 'level' | 'pair' | 'single'>> = {};
  /** Seconds until a flight goes on after a pause. Until then everything stands still. */
  private hold = 0;
  /** Whether this flight is a part of the journey: it can earn stars, wishes and days in a row. */
  private counts = true;
  /** The flight that the result or the panel between two turns is about. */
  private landed: Flight | null = null;
  /** Several players take turns. */
  private party: Party | null = null;
  /** Two sleighs at once. `flight` is the one on the right. */
  duel: Duel | null = null;
  /** Races won today by the two on the left and on the right, as long as they are the same two. */
  private wins: { who: string; count: [number, number] } = { who: '', count: [0, 0] };
  private readonly duelInput: DuelInput;
  private readonly duelHud: DuelHud;
  /** Pieces for the tree that this flight has brought. */
  private fresh: Keepsake[] = [];
  private readonly orbit: Orbit;
  /** Metres of the longest endless flight before this one. */
  private record = 0;
  /** The land in which the last endless flight began. */
  private home = '';
  /** The flight that is in the logbook already. */
  private logged: Flight | null = null;
  /** The last flight of this visit that was not with friends. */
  private flown: string | null = null;
  /** The scene shows a sleigh or a team that is not there yet. */
  private previewing = false;
  private photo: HTMLCanvasElement | null = null;
  private greeting = 0;
  private card: HTMLCanvasElement | null = null;

  constructor(
    root: HTMLElement,
    /** Overrides the saved choice. */
    private readonly forced?: QualityName,
  ) {
    this.pace = new Pace(this.startQuality());
    this.surface = document.createElement('canvas');
    this.surface.className = 'scene';
    // The scene is a picture; everything it tells is also in the display and the panels.
    this.surface.setAttribute('aria-hidden', 'true');
    root.replaceChildren(this.surface);
    this.stage = new Stage(this.surface, QUALITY[this.pace.quality], currentSleigh(this.saved.nights, this.saved.sleigh, openCount(this.saved.windows)), currentTeam(this.saved.nights, this.saved.team));
    this.stage.onWhistle = () => this.state === 'flying' && this.sound.whistle();
    this.hud = new Hud(() => this.pause(), () => this.input.throwNow());
    this.menus = new Menus((action, night) => this.act(action, night), (name) => this.sign(name));
    this.input = new Input(this.surface, () => this.flight, () => this.back(), (x, y) => this.flyTo(x, y));
    this.duelInput = new DuelInput(this.surface, (player) => this.duel?.placeOf(player) ?? { x: 0, y: 14 }, () => this.duel !== null && this.state === 'flying');
    this.duelHud = new DuelHud(() => this.pause());
    this.orbit = new Orbit(this.surface);
    root.append(this.hud.element, this.hud.spoken, this.menus.element);
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => this.sound.unlock(), { capture: true });
    this.sound.set(this.saved.settings.music, this.saved.settings.effects);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const follow = () => (this.stage.still = calm.matches);
    calm.addEventListener('change', follow);
    follow();
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyF' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey && !(event.target instanceof HTMLInputElement) && canFill()) void toggleFull();
      const arrow = arrowOf(event.code);
      // Left and right belong to a text, up and down to a list that scrolls.
      if (!arrow || (event.target instanceof HTMLInputElement && arrow[0]) || (event.target instanceof HTMLUListElement && arrow[1])) return;
      // A click beside the buttons takes the focus away; the arrows bring it back, but not from somebody who still steers.
      if (this.state === 'flying' || this.state === 'ending' || (this.menus.waiting && !this.menus.element.contains(document.activeElement))) return;
      event.preventDefault();
      // The camera follows the arrows; the buttons are reached with Tab.
      if (this.state === 'camera') this.orbit.step(arrow[0] ? (arrow[0] < 0 ? 'left' : 'right') : arrow[1] < 0 ? 'up' : 'down');
      else moveFocus(this.menus.element, ...arrow);
    });
    // The browser took the graphics card away, usually while the page was in the background.
    this.surface.addEventListener('webglcontextlost', () => this.pause());
    // Another window took the keyboard, so nobody steers the sleigh.
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('fullscreenchange', () => {
      this.menus.showScreen(isFull());
      // Escape has closed the full screen instead of stopping the flight.
      if (!isFull()) this.pause();
    });
    window.addEventListener('gamepaddisconnected', ({ gamepad }) => {
      if (this.duel ? this.duelInput.isUsed(gamepad.index) : this.input.device === 'pad') this.pause();
    });
    window.addEventListener('resize', () => {
      this.stage.resize();
      this.frameSleigh();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else this.turnDay();
      // Whoever closes the game while the tree lights up keeps the night: the result is what saves it.
      if (document.hidden && this.state === 'ending') {
        if (this.flight.phase === 'arrived') this.stage.skipCelebration();
        this.enter('result');
      }
      this.sound.hold(document.hidden);
    });
    setInterval(() => this.turnDay(), 60_000);
    onSavedElsewhere((saved) => this.adopt(saved));
    window.addEventListener('hashchange', () => {
      // Said on the title, at once when nothing else is going on.
      if (!this.receive() && this.inbox.damage && this.idle && !this.party && this.state !== 'gather') this.enter('title');
    });
    this.flight = this.demo();
    if (!this.receive()) this.enter('title');
    this.stage.renderer.setAnimationLoop((now) => this.frame(now));
  }

  /** An app that was left open for days still shows the flight and the row of that day. */
  private turnDay(): void {
    if (PLACES[this.state].dated && this.shownDay !== dayOf(new Date())) this.enter(this.state);
  }

  /** Another tab went on; this one must not write over it with what it remembers. */
  private adopt(saved: Saved): void {
    const { sleigh, team, settings } = this.saved;
    Object.assign(this.saved, saved);
    this.hud.hints.known = this.saved.known;
    this.sound.set(saved.settings.music, saved.settings.effects);
    if (saved.settings.picture !== settings.picture) this.applyPicture();
    // In a race both keep the colours that stand beside their names.
    if (!this.duel && (saved.sleigh !== sleigh || saved.team !== team)) this.stage.changeSleigh(currentSleigh(saved.nights, saved.sleigh, openCount(saved.windows)), currentTeam(saved.nights, saved.team));
    if (this.state === 'gather' && !saved.party) this.menus.forgetEvening();
    // Names and words that somebody is typing stay.
    if ((this.idle && this.state !== 'gather' && this.state !== 'home' && this.state !== 'wrap') || this.state === 'paused') this.enter(this.state);
  }

  /** Opens the challenge, the present or the journey in the address, if there is one. `leaving`: the flight or the evening is over because the player goes away. */
  private receive(leaving = false): boolean {
    const letter = this.inbox.look();
    if (!letter) return false;
    // The night that has just ended is saved by its result.
    if (this.state === 'ending') this.enter('result');
    // A link opened in the middle of a flight or of an evening together waits until the player leaves it.
    if (!leaving && (this.party || this.state === 'flying' || this.still)) {
      this.pause();
      return false;
    }
    this.endRace();
    this.challenge = letter.challenge;
    this.luggage = letter.luggage;
    this.gift = letter.gift;
    this.inbox.open();
    this.flight = this.demo();
    this.enter(letter.challenge ? 'challenge' : letter.gift ? 'gift' : 'arrival');
    return true;
  }

  /** The challenge or the journey is over. The address forgets it too, so the next visit begins with the title. */
  private dropLink(): void {
    this.challenge = null;
    this.luggage = null;
    this.gift = null;
    this.inbox.close();
  }

  /** Starts a night; tests may name one. */
  start(choice: Night | string = this.past ?? this.night): void {
    this.endRace();
    const { challenge, party } = this;
    const now = dayOf(new Date());
    this.past = typeof choice === 'string' && isDay(choice) && choice < now ? choice : null;
    const wanted = typeof choice !== 'string' ? choice.id : isDay(choice) ? 'daily' : choice;
    // Another try at a challenge is the same flight, whatever the day.
    const day = challenge && wanted === 'daily' ? challenge.course : (this.past ?? now);
    const today = dailyFlight(day);
    // Another try after midnight is already the flight of the new day.
    const night = wanted === 'daily' ? { ...today.night, ...(day === now ? {} : { name: `The flight of ${dayName(day)}` }) } : wanted === 'endless' ? ENDLESS : (NIGHTS.find(({ id }) => id === wanted) ?? (choice as Night));
    this.day = day;
    this.night = night;
    const { level } = this.settings;
    // Today's flight is the same for everybody.
    const wantedLevel = level === 'daring' && night.id === 'daily' ? 'classic' : level;
    const isPresent = isGift(night.id);
    this.level = challenge?.level ?? (this.gift && isPresent ? (this.gift.gentle ? 'gentle' : 'classic') : party ? (party.players[party.turn]!.gentle ? 'gentle' : 'classic') : wantedLevel);
    // The first flight without an end begins at home.
    const edition = challenge && wanted !== 'daily' ? nightOf(challenge.course)! : night === ENDLESS ? this.nextEndless() : night;
    const course = this.level === 'daring' && night !== ENDLESS ? daringNight(edition) : edition;
    this.flight = new Flight(course, course.seed, party && this.level === 'gentle' ? { ...RULES.gentle, noBonus: true } : this.pair ? { ...RULES.gentle, autoThrow: false } : this.single ? ONE_BUTTON_RULES : this.racing ? DAWN_RULES : RULES[this.level]);
    this.hud.hints.pair = this.pair;
    this.hold = 0;
    this.trace = new Trace();
    // A challenge may lead to a night that is not open yet, to the flight of another day or to houses that have moved since. Those are only for fun.
    this.counts = !party && !isPresent && (this.level === 'daring' ? isSameDaring(course, daringNight(night)) : course.edition === night.edition) && (!challenge || (night.id === 'daily' ? totalStars(this.saved.nights) > 0 && day === now : isOpen(this.saved.nights, night)));
    const best = Trace.read(this.saved.traces[courseOf(night, day, this.level)]);
    const team = currentTeam(this.saved.nights, this.saved.team);
    // Somebody of the story flies along until all three are beaten. A night without a star has enough to look at.
    const { daily } = this.saved;
    const known = night.id === 'daily' ? !this.late : Boolean(this.saved.nights[night.id]?.rating);
    const opponent = this.counts && !challenge && this.level === 'classic' && night !== ENDLESS && known ? firstAbove(opponentsOver(night), night.id !== 'daily' ? this.saved.nights[night.id]!.classic : daily?.day === day ? daily.classic : 0) : null;
    this.rival = party
      ? party.leader && { name: party.players[party.leader.player]!.name, trace: party.leader.trace, team }
      : challenge ? { ...challenge, name: challenge.name || 'your friend', metres: metresOf(challenge.course) ?? undefined } : opponent ? { name: opponent.name, trace: flightOf(night, opponent), team: opponent.team } : best && { name: 'your best', trace: best, team };
    if (!party && !isPresent) this.flown = night.id;
    this.fresh = [];
    this.stage.keepsakes = keepsakes(this.saved.nights);
    this.stage.friends = this.saved.logbook.friends;
    this.stage.show(this.flight, this.rival);
    this.before = structuredClone(this.saved.nights);
    this.record = this.saved[longestKey(this.level)];
    this.hud.hints.known = this.saved.known;
    this.hud.hints.isFirst = NIGHTS.includes(night) && !this.saved.nights[night.id]?.rating;
    // New players have enough to read on their first night.
    // Whoever cannot steer has no need to read what the children ask for.
    this.hud.reset(this.lettersHere && !this.single && this.saved.nights.hollow?.rating ? wishesOf(night.id).filter((_, i) => !this.before[night.id]?.wishes?.includes(i)) : [], (this.saved.nights.hollow?.rating ?? 0) > 0, night === ENDLESS ? this.record : 0, this.racing);
    if (night.id === 'daily') this.hud.announce(day === now ? today.twist.name : `${dayName(day)}: ${today.twist.name}`, today.twist.text);
    if (isPresent && this.gift) this.hud.announce(this.gift.name ? `A present from ${escape(this.gift.name)}` : 'A present for you', escape(this.gift.words || 'Merry Christmas!'));
    if (opponent) this.hud.hints.introduceOpponent(opponent);
    else if (this.rival && !party && !challenge) this.hud.introduceGhost();
    this.input.begin(this.pair, this.single);
    this.enter('flying');
  }

  /** Whatever comes now is flown by one. */
  private endRace(): void {
    if (!this.duel) return;
    this.duel = null;
    // Another tab may have chosen another sleigh meanwhile.
    this.dress();
  }

  /** Two sleighs side by side, over a course that nobody knows. */
  private race(night: Night, racers: Duel['racers']): void {
    this.dress();
    this.duel = new Duel(night, racers);
    this.night = night;
    this.flight = this.duel.flights[1];
    this.level = 'classic';
    [this.past, this.rival, this.party, this.counts, this.fresh] = [null, null, null, false, []];
    this.trace = new Trace();
    const own = currentSleigh(this.saved.nights, this.saved.sleigh, openCount(this.saved.windows));
    this.duelHud.begin(this.duel, [otherSleigh(own).body, own.body]);
    this.stage.keepsakes = keepsakes(this.saved.nights);
    this.stage.friends = this.saved.logbook.friends;
    this.stage.show(this.flight, null, this.duel);
    this.input.begin(false);
    this.duelInput.begin();
    // Both need a moment to find their keys.
    this.hold = READY;
    this.enter('flying');
  }

  /** A new race for the first two of the list, over a land that is open. */
  private challengeEachOther(): void {
    const { saved } = this;
    if (this.state === 'gather') {
      saved.players = this.menus.evening.players;
      // An evening that can still go on is about the same people.
      const party = Party.read(saved.party);
      party?.rename(this.menus.seats);
      if (party) saved.party = party.toSaved();
      save(saved);
    }
    const racers = ([0, 1] as const).map((i) => ({ name: saved.players[i]?.name || `Player ${i + 1}`, gentle: saved.players[i]?.gentle ?? false }));
    const known = DUEL_LANDS.filter((night, i) => i < 2 || isOpen(saved.nights, night));
    // Another land than the last time.
    const others = known.filter(({ land }) => land !== this.duel?.night.land);
    const seed = 1 + (Date.now() % 999_999);
    this.race(duelNight(others[seed % others.length]!.land, seed), racers as [Duel['racers'][0], Duel['racers'][1]]);
  }

  /** The player's settings, with what is meant only for now. */
  private get settings(): Settings {
    return { ...this.saved.settings, ...this.visit };
  }

  /** Two on one sleigh: the second one throws. */
  private get pair(): boolean {
    // Whoever sends a gentle challenge or a present for a child tells the friend that Santa throws.
    return this.settings.pair && this.isGentleAtHome;
  }

  /** One button: Santa steers, and the player only throws. */
  private get single(): boolean {
    return this.settings.single && this.isGentleAtHome;
  }

  private get isGentleAtHome(): boolean {
    return this.level === 'gentle' && !this.party && !this.challenge && !isGift(this.night.id);
  }

  /** The daring kind of Endless Night. */
  private get racing(): boolean {
    return this.night === ENDLESS && this.level === 'daring';
  }

  /** This is the flight of a day that was missed. */
  private get late(): boolean {
    return this.past !== null && this.night.id === 'daily';
  }

  /** Where Santa throws by himself, a tap has another meaning: fly there. A chimney near the finger is meant. */
  private flyTo(px: number, py: number): (() => { x: number; y: number } | null) | null {
    const { flight, stage } = this;
    // At the end a tap means that somebody has seen enough.
    if (!flight.rules.autoThrow || this.state === 'ending') return null;
    if (this.errands?.flight !== flight) this.errands = new Errands(flight);
    const { errands } = this;
    const { s, y } = flight;
    let nearest = Math.max(70, Math.min(window.innerWidth, window.innerHeight) * 0.14);
    let meant: Target | null = null;
    for (const { target } of flight.course.targetsUpTo(s + 190)) {
      const at = target!.s > s + 12 && target!.s < s + 190 && !flight.isServed(target!) && stage.project(xOf(target!, s), target!.y + 3, target!.s);
      const away = at ? Math.hypot(at.x - px, at.y - py) : Infinity;
      if (away < nearest) [nearest, meant] = [away, target!];
    }
    if (meant) errands.visit(meant);
    else {
      // Somewhere else: as far to the side as the finger is, a little ahead of the sleigh.
      const [left, right] = [-HALF_WIDTH, HALF_WIDTH].map((edge) => stage.project(edge, y, s + 25)?.x ?? 0) as [number, number];
      errands.go(clamp(((px - left) / (right - left)) * 2 - 1, -1, 1) * HALF_WIDTH);
    }
    return () => errands.goal();
  }

  /** The night that has brought no star yet, and how many flights in a row. */
  private failed = { id: '', times: 0 };

  /** Another land to begin in than last time. The first flight without an end begins at home. */
  private nextEndless(): Night {
    if (!this.saved.distance && !this.saved.dawn) return endlessNight(0);
    let seed = Date.now() % 1e6;
    if (landAt(endlessNight(seed), 0).land === this.home) seed++;
    const night = endlessNight(seed);
    this.home = landAt(night, 0).land;
    return night;
  }

  /** The letters are about the courses that the children know. */
  private get lettersHere(): boolean {
    return this.counts && this.level !== 'daring';
  }

  pause(): void {
    if (this.state !== 'flying') return;
    // A record stays one, even when the player leaves now.
    if (this.counts && this.night === ENDLESS && this.flight.s > this.saved[longestKey(this.level)]) {
      this.saved[longestKey(this.level)] = Math.floor(this.flight.s);
      save(this.saved);
    }
    this.enter('paused');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.input.reset();
    this.duelInput.reset();
    // A moment to see where the sleigh is and to take the hands to the controls.
    this.hold = READY;
    this.enter('flying');
  }

  /** Where the camera is; for tests. */
  get camera(): { x: number; y: number; z: number } {
    const { x, y, z } = this.stage.camera.position;
    return { x, y, z };
  }

  /** Shader programs in use; for tests. A new one during a flight makes the picture stop for a moment. */
  get programs(): number {
    return this.stage.renderer.info.programs!.length;
  }

  /** Runs the rules without drawing; for tests. */
  skip(seconds: number): void {
    for (let t = 0; t < seconds; t += STEP) this.step(STEP);
  }

  /** The flight stands still and can go on. */
  private get still(): boolean {
    return this.state === 'paused' || this.state === 'camera';
  }

  /** A menu is open and the autopilot flies behind it. */
  private get idle(): boolean {
    return PLACES[this.state].idle ?? (this.state === 'turn' && this.flight !== this.landed);
  }

  /** Escape: one step back from wherever the player is. */
  private back(): void {
    const { back } = PLACES[this.state];
    if (this.state === 'flying') this.pause();
    else if (back) this.act(this.state === 'result' && this.late ? 'calendar' : back);
  }

  private act(action: Action, id?: string): void {
    if (action === 'music' || action === 'effects' || action === 'level' || action === 'pair' || action === 'single') {
      const { settings } = this.saved;
      // Whoever chooses here chooses for good. Another level is no word about the two on one sleigh of this visit.
      if (action === 'pair' || action === 'single' || (action === 'level' && id === 'gentle')) Object.assign(settings, this.visit);
      if (action === 'level' || action === 'pair' || action === 'single') this.visit = {};
      if (action === 'level') settings.level = id as Level;
      // Either two share the work, or Santa does a part of it.
      else if (action === 'pair') Object.assign(settings, { pair: !settings.pair, single: false });
      else if (action === 'single') Object.assign(settings, { single: !settings.single, pair: false });
      // One step quieter with every press, and from silence back to loud.
      else settings[action] = ((settings[action] + 3) % 4) as Volume;
      this.sound.set(settings.music, settings.effects);
      this.menus.showSettings(settings);
      if (action === 'level') this.menus.showCards(this.saved, dayOf(new Date()), suggested(this.saved.nights, settings.level, this.flown));
      save(this.saved);
      this.sound.click();
      return;
    }
    this.sound.click();
    if (action === 'postcard' || action === 'greeting' || action === 'save' || action === 'share' || action === 'challenge' || action === 'result') return this.post(action);
    if (action === 'carry') return void this.carry();
    if (action === 'give') return void this.give();
    if (action === 'screen') return void toggleFull();
    if (action === 'picture') {
      const { settings } = this.saved;
      settings.picture = PICTURES[(PICTURES.indexOf(settings.picture) + 1) % PICTURES.length]!;
      save(this.saved);
      this.applyPicture();
      this.menus.showSettings(settings);
      return;
    }
    const { nights } = this.saved;
    if (action === 'sleigh' || action === 'team') {
      const look = action === 'sleigh' ? sleighById(id!) : null;
      const team = action === 'team' ? teamById(id!) : null;
      if ((look && !isUnlocked(nights, look, openCount(this.saved.windows))) || (team && !hasTeam(nights, team))) {
        // Not there yet, but worth a look.
        this.previewing = true;
        this.stage.changeSleigh(look ?? currentSleigh(nights, this.saved.sleigh, openCount(this.saved.windows)), team ?? currentTeam(nights, this.saved.team));
        this.menus.showNeed(look ? `${look.name}: only to look at. ${needOf(nights, look, openCount(this.saved.windows))}` : `${team!.name}: only to look at. ${needOfTeam(nights, team!)}`);
        return;
      }
      this.saved[action] = id!;
      save(this.saved);
      this.dress();
      this.menus.showChoice(action, this.saved[action]);
      return;
    }
    if (action === 'month') {
      this.month = id!;
      this.hud.spoken.textContent = this.menus.turnMonth(this.saved, dayOf(new Date()), id!);
      return;
    }
    // Everything up to here goes on with the same challenge or party.
    if (action === 'camera' || action === 'paused') return this.enter(action);
    if (action === 'look') return this.orbit.step(id as OrbitStep);
    if (action === 'snap') return this.snap();
    if (action === 'resume') return this.resume();
    // Whatever comes now, this flight is over.
    if (this.still) this.log();
    if (action === 'dare') this.visit = { level: 'daring' };
    if (action === 'usual' && this.settings.level === 'daring') this.visit = { level: 'classic' };
    if (action === 'two') this.visit = { level: 'gentle', pair: true, single: false };
    // The present stays the same, only Santa helps with it.
    if (action === 'gentle' && this.gift) this.gift = { ...this.gift, gentle: true };
    else if (action === 'gentle' || action === 'child') {
      this.visit = {};
      Object.assign(this.saved.settings, { level: 'gentle', pair: false, single: false });
      save(this.saved);
    }
    if (action === 'retry' && this.duel) return this.race(this.duel.night, this.duel.racers);
    if (action === 'child') return this.start(NIGHTS[0]);
    if (action === 'retry' || action === 'gentle') return this.start();
    if (action === 'accept') return this.start(nightOf(this.challenge!.course)!);
    if (action === 'unwrap') return this.start(giftNight(this.gift!.course)!);
    if (action === 'try') {
      this.gift = { ...this.wrapped, own: true };
      return this.start(giftNight(this.gift.course)!);
    }
    if (action === 'ready') return this.start(this.party!.night);
    if (action === 'give-up') return this.enter('result');
    if (action === 'end-party' && this.party?.flown && !this.party.over) {
      this.party.stop();
      return this.enter('turn');
    }
    // Nothing is lost: whoever flew is on turn again.
    if (action === 'leave-turn') {
      this.flight = this.demo();
      return this.enter('turn');
    }
    if (action === 'end-party' && this.party?.over) {
      this.saved.party = null;
      save(this.saved);
    }
    // Whoever has tried the own present goes on wrapping.
    if (action === 'map' && this.gift?.own) action = 'wrap';
    if (action === 'unpack' && this.luggage) this.unpack(this.luggage);
    this.dropLink();
    if (action === 'duel') return this.challengeEachOther();
    this.endRace();
    if (action === 'party' || action === 'continue') return this.gatherParty(action === 'continue');
    this.party = null;
    if (action === 'fly' || action === 'dare' || action === 'usual') this.start(id);
    else if (action === 'next') this.start(nightAfter(this.night));
    // New players go straight to the first night; the map would only be in the way.
    else if ((action === 'play' || action === 'two') && !Object.keys(nights).length) this.start(NIGHTS[0]);
    else {
      if (this.receive(true)) return;
      if (!this.idle || PLACES[this.state].tree) this.flight = this.demo();
      this.enter(action === 'end-party' ? 'title' : action === 'title' || action === 'gather' || action === 'wrap' || action === 'workshop' || action === 'stable' || action === 'tree' || action === 'calendar' || action === 'home' ? action : 'map');
    }
  }

  /** Puts what the player has reached elsewhere to what is here. */
  private unpack(luggage: Luggage): void {
    Object.assign(this.saved, joined(this.saved, luggage));
    save(this.saved);
    this.dress();
  }

  /** The sleigh and the team that the player has chosen. */
  private dress(): void {
    const { nights, sleigh, team, windows } = this.saved;
    this.previewing = false;
    this.stage.changeSleigh(currentSleigh(nights, sleigh, openCount(windows)), currentTeam(nights, team));
  }

  /** A new evening with the players of the panel, or once more with the same ones. */
  private gatherParty(again: boolean): void {
    const { saved } = this;
    if (again) {
      this.party = Party.read(saved.party);
      // Finished in another tab in the meantime.
      if (!this.party) return this.enter('gather');
      // Names and gentle flights that were changed meanwhile.
      if (this.state === 'gather') {
        const { players } = this.menus.evening;
        this.party.rename(this.menus.seats);
        saved.party = this.party.toSaved();
        saved.players = players;
        save(saved);
      }
      this.flight = this.demo();
      return this.enter('turn');
    }
    // Once more: as many courses as before, also after a break.
    const courses = this.state === 'gather' ? this.menus.evening.courses : this.party!.nights.length;
    saved.party = null;
    if (this.state === 'gather') {
      saved.players = this.menus.evening.players;
      saved.courses = courses;
      save(saved);
    }
    const open = NIGHTS.filter((night) => isOpen(saved.nights, night));
    this.party = new Party(saved.players.map(({ name, gentle }, i) => ({ name: name || `Player ${i + 1}`, gentle })), partyNights(open, courses, Date.now() % 1e6));
    this.flight = this.demo();
    this.enter('turn');
  }

  /** Everything about the postcard. The flight and its result stay as they are. */
  private post(action: 'postcard' | 'greeting' | 'save' | 'share' | 'challenge' | 'result'): void {
    if (action === 'result') {
      this.state = 'result';
      document.body.dataset.state = 'result';
      this.menus.resultAgain();
    } else if (action === 'postcard') {
      this.state = 'postcard';
      document.body.dataset.state = 'postcard';
      this.greeting = GREETINGS.indexOf(this.night.land === 'newyear' || isNewYear(dayOf(new Date())) ? 'Happy New Year!' : 'Merry Christmas!');
      // Without a lit tree there is no picture to send, only the challenge.
      this.photo = this.night === ENDLESS ? null : this.stage.photo(PHOTO.width, PHOTO.height);
      this.menus.postcard(canShareFiles(), this.saved.signature, this.sender, !!this.photo);
      this.showCard();
    } else if (action === 'challenge') {
      void this.sendChallenge();
    } else if (action === 'greeting') {
      this.greeting = (this.greeting + 1) % GREETINGS.length;
      this.showCard();
    } else {
      if (this.card) sendPicture(this.card, action, `starlight-sleigh-${this.night.id}.jpg`, GREETINGS[this.greeting]);
    }
  }

  /** The scene as it is seen now, without buttons, large enough for a wallpaper. */
  private snap(): void {
    const { innerWidth, innerHeight } = window;
    const scale = 2160 / Math.max(innerWidth, innerHeight);
    const picture = this.stage.photo(Math.round(innerWidth * scale), Math.round(innerHeight * scale));
    const file = `starlight-sleigh-${this.night.id}-${Math.floor(this.flight.s)}.jpg`;
    this.menus.snapped(sendsPictures() ? '' : `Saved: ${file}`);
    sendPicture(picture, sendsPictures() ? 'share' : 'save', file, 'Starlight Sleigh');
  }

  /** The link to fly against this flight: to the apps of the phone, or into the clipboard. */
  private async sendChallenge(): Promise<void> {
    const { flight, saved, trace } = this;
    const metres = Math.floor(flight.s);
    const course = this.night === ENDLESS ? endlessCourse(flight.night, metres) : this.night.id === 'daily' ? this.day : courseId(flight.night);
    const link = writeChallenge({ course, level: this.level, team: currentTeam(saved.nights, saved.team), name: saved.signature, trace });
    const points = `${flight.score.toLocaleString('en-US')} points`;
    const text = this.night.id === 'daily' ? `Starlight Sleigh, ${dayName(this.day)}, ${dailyFlight(this.day).twist.name}: ${points}${this.beatenToday}. Everybody gets the same flight. Can you beat that?` : this.night === ENDLESS ? `I have flown ${metres.toLocaleString('en-US')} metres ${this.racing ? 'before the dawn came' : 'through Endless Night'}. Can you fly further?` : `I have ${points} in ${this.night.name.replace(/^The /, 'the ')}. Can you beat that?`;
    await this.send(link, text, 'Link to the challenge', 'Paste it into a message.', true);
  }

  /** For the first line of the news in a chat. */
  private get beatenToday(): string {
    const beaten = this.level === 'classic' && !this.late ? opponentsOver(this.night).filter(({ points }) => points < this.flight.score).at(-1) : null;
    return beaten ? `, ahead of ${beaten.name}` : '';
  }

  /** The flight that the player has chosen for a friend. */
  private get wrapped(): Gift {
    const { land, surprise, gentle, words, seed } = this.menus.parcel;
    return { course: giftCourse(land, surprise, seed), gentle, name: this.saved.signature, words };
  }

  private async give(): Promise<void> {
    await this.send(writeGift(this.wrapped), `${this.wrapped.words || 'Merry Christmas!'}\nI have wrapped a flight for you:`, 'Link to the present', 'Paste it into a message.', true);
  }

  /** The whole journey as a link, for the other device of the same player. */
  private async carry(): Promise<void> {
    await this.send(writeJourney(this.saved, dayOf(new Date())), 'My journey in Starlight Sleigh', 'Link to your journey', 'Send it to yourself and open it on the other device.');
  }

  /** `together`: the words go into the clipboard too, for a message to somebody else. */
  private async send(content: string, text: string, name: string, use: string, together = false): Promise<void> {
    const link = `${location.origin}${location.pathname}#${content}`;
    const done = await sendLink(link, text, together);
    if (done !== 'shared') this.menus.showLink(link, done === 'copied', name, use);
  }

  /** Who has sent this flight: a challenge or a present. */
  private get sender(): string | null {
    const letter = this.challenge ?? (this.gift?.own ? null : this.gift);
    return letter && (letter.name || 'your friend');
  }

  private sign(name: string): void {
    this.saved.signature = name;
    save(this.saved);
    this.showCard();
  }

  private showCard(): void {
    if (!this.photo) return;
    const { night, flight } = this;
    this.card = drawCard(this.photo!, {
      greeting: GREETINGS[this.greeting]!, from: this.saved.signature.trim(), place: `${night.land === 'pole' ? 'at' : night.land === 'newyear' ? 'on' : 'in'} ${NIGHTS.find(({ land }) => land === night.land)!.name.replace(/^The /, 'the ')}`,
      delivered: flight.delivered, rating: rate(flight).rating, date: new Date(),
    });
    // Half the size is enough on the screen and quick to make while somebody types.
    const small = document.createElement('canvas');
    small.width = CARD.width / 2;
    small.height = CARD.height / 2;
    small.getContext('2d')!.drawImage(this.card, 0, 0, small.width, small.height);
    this.menus.showCard(small.toDataURL('image/jpeg', 0.88));
  }

  private applyPicture(): void {
    this.pace = new Pace(this.startQuality());
    this.stage.setQuality(QUALITY[this.pace.quality]);
  }

  private startQuality(): QualityName {
    if (this.forced) return this.forced;
    const { picture } = this.saved.settings;
    if (picture !== 'auto') return picture;
    // Phones have many pixels and get warm; they start in the middle.
    return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  }

  /** The flight behind the title: the autopilot shows how it is done. */
  private demo(): Flight {
    const night = this.challenge ? nightOf(this.challenge.course)! : this.party ? this.party.night : nextNight(this.saved.nights);
    const flight = new Flight(night, 7);
    flight.s = 260;
    this.stage.keepsakes = keepsakes(this.saved.nights);
    this.stage.friends = this.saved.logbook.friends;
    this.stage.show(flight);
    return flight;
  }

  /** The player's own tree at home. It gets its lights piece by piece. */
  private showTree(quiet = true): void {
    const flight = new Flight(NIGHTS[0], 7);
    flight.s = flight.finish;
    const pieces = keepsakes(this.saved.nights);
    this.stage.keepsakes = pieces;
    this.stage.friends = this.saved.logbook.friends;
    this.stage.show(flight);
    this.stage.celebrate(pieces.length / KEEPSAKES.length, pieces.length === KEEPSAKES.length ? 3 : 0);
    if (quiet) this.stage.skipCelebration();
    this.flight = flight;
  }

  /** Lights the tree at the end of a flight and hangs up what the night has brought. */
  private celebrate(): void {
    const result = rate(this.flight);
    if (this.counts && NIGHTS.includes(this.night)) {
      const now = structuredClone(this.saved.nights);
      record(now, this.night, result, this.level);
      this.fresh = newKeepsakes(this.saved.nights, now);
      this.stage.keepsakes = keepsakes(now);
    }
    // Those of this flight are already on their way to the tree.
    this.stage.friends = this.saved.logbook.friends + (this.logged === this.flight ? 0 : this.flight.friends.size);
    this.stage.celebrate(result.rating ? Math.max(result.share, RATING_STEPS[0]) : result.share, result.rating, this.fresh);
  }

  private enter(state: State): void {
    const from = this.state;
    this.state = state;
    this.shownDay = dayOf(new Date());
    if (this.previewing) this.dress();
    if (state === 'camera') this.orbit.start();
    else this.orbit.stop();
    const { surface, hud, menus } = this;
    surface.dataset.active = String(state === 'flying' || state === 'ending');
    // Behind an open panel nothing can be focused.
    hud.element.inert = state !== 'flying';
    void this.keepAwake(state === 'flying');
    this.sound.hush(this.still);
    // It is only there during a race.
    if (!this.duel) this.duelHud.element.remove();
    else if (!this.duelHud.element.isConnected) hud.element.after(this.duelHud.element);
    this.duelHud.element.inert = state !== 'flying';
    this.duelHud.element.hidden = !this.duel || this.idle || state === 'camera' || state === 'duel';
    hud.element.hidden = this.duel !== null || this.idle || state === 'camera' || state === 'result' || state === 'turn';
    document.body.dataset.state = state;
    if (state === 'title') {
      this.visit = {};
      menus.title(this.saved, dayOf(new Date()));
      const { damage } = this.inbox;
      if (damage) {
        menus.notice(damage);
        this.inbox.clear();
      }
      this.sound.play(silentNight);
    } else if (state === 'challenge') {
      const { course, name, trace, level } = this.challenge!;
      menus.challenge(nightOf(course)!, { name, score: trace.total, metres: metresOf(course), level });
      this.sound.play(silentNight);
    } else if (state === 'gift') {
      menus.gift(giftNight(this.gift!.course)!, this.gift!);
      this.sound.play(silentNight);
    } else if (state === 'wrap') {
      menus.wrap(this.saved);
    } else if (state === 'arrival') {
      menus.arrival(this.luggage!, this.saved, joined(this.saved, this.luggage!));
      this.sound.play(silentNight);
    } else if (state === 'map') {
      const here = suggested(this.saved.nights, this.settings.level, this.flown);
      menus.map({ ...this.saved, settings: this.settings }, dayOf(new Date()), here, from === 'workshop' || from === 'stable' || from === 'tree' ? 'workshop' : from === 'calendar' ? 'calendar' : here);
      this.sound.play(silentNight);
    } else if (state === 'workshop') {
      menus.workshop(this.saved);
    } else if (state === 'stable') {
      menus.stable(this.saved);
    } else if (state === 'tree') {
      this.showTree();
      menus.tree(this.saved);
    } else if (state === 'home') {
      this.showTree(false);
      const triumph = this.triumph ?? 'stars';
      menus.triumph(this.saved, triumph, this.flown);
      if (!this.saved.told.includes(triumph)) this.saved.told.push(triumph);
      save(this.saved);
      for (let n = 1; n <= 3; n++) this.sound.award(n);
    } else if (state === 'calendar') {
      const today = dayOf(new Date());
      // Whoever leafs through it stays there, whatever another tab saves.
      if (from !== 'calendar') this.month = monthOf(this.past ?? today);
      menus.calendar(this.saved, today, this.month, this.past ?? today);
    } else if (state === 'gather') {
      menus.gather(this.saved.players, this.saved.courses, Party.read(this.saved.party));
    } else if (state === 'turn') {
      menus.turn(this.party!);
    } else if (state === 'duel') {
      menus.duel(this.duel!, this.wins.count);
    } else if (state === 'paused' && this.duel) {
      const { racers } = this.duel;
      menus.pause(this.night, this.saved.settings, [], undefined, racers.map(({ name, gentle }, i) => `${escape(name)}: ${howTo(this.duelInput.hands[i]!, i as 0 | 1, gentle)}`).join('<br />'));
    } else if (state === 'paused') menus.pause(this.night, this.saved.settings, this.wishStates(), this.party?.players[this.party.turn]?.name, this.pair ? ROLES[this.input.device] : this.single ? `Santa steers. ${PRESS[this.input.device]} to throw` : undefined);
    else if (state === 'camera') menus.camera(sendsPictures(), this.input.device);
    else if (state === 'result') this.finish();
    else menus.hide();
    this.frameSleigh();
  }

  /** Every flight is written into the logbook once, also one that is left before its end. */
  private log(): void {
    if (this.logged === this.flight) return;
    this.logged = this.flight;
    for (const flight of this.duel?.flights ?? [this.flight]) this.saved.logbook = enter(this.saved.logbook, flight);
    save(this.saved);
  }

  /** Writes down what the flight has brought and shows it. */
  private finish(): void {
    const { flight, night, before, menus, challenge, party } = this;
    const result = rate(flight);
    this.trace.close(flight);
    this.landed = flight;
    this.log();
    if (this.duel) {
      const { racers, winner } = this.duel;
      const who = racers.map(({ name }) => name).join('\n');
      if (this.wins.who !== who) this.wins = { who, count: [0, 0] };
      if (winner !== null) this.wins.count[winner]++;
      return this.enter('duel');
    }
    if (party) {
      party.land(this.trace);
      this.saved.party = party.over ? null : party.toSaved();
      save(this.saved);
      return this.enter('turn');
    }
    // The own present was only tried: back to the paper and the ribbon.
    if (this.gift?.own) {
      this.gift = null;
      this.flight = this.demo();
      return this.enter('wrap');
    }
    const metres = challenge && metresOf(challenge.course);
    const race = challenge && this.rival ? (metres ? verdict(Math.floor(flight.s), this.rival.name, metres, 'metres') : verdict(flight.score, this.rival.name, this.rival.trace.total)) : null;
    const wishes = this.lettersHere ? granted(night.id, flight) : [];
    const { newBest, news, behind } = this.counts ? keep(this.saved, { night, day: this.day, late: this.late, level: this.level, flight, trace: this.trace, result, wishes, before, record: this.record }) : { newBest: false, behind: null, news: isGift(night.id) ? [] : [night.id === 'daily' && totalStars(before) ? 'Only for fun: this was the flight of another day.' : isOpen(this.saved.nights, night) && night.id !== 'daily' ? 'Only for fun: the houses of this night have moved since.' : 'Only for fun: your journey has not come to this flight yet.'] };
    this.triumph = this.counts ? triumphOf(this.saved.nights, this.saved.told) : null;
    const near = this.counts && this.level !== 'daring' && NIGHTS.includes(night) && isComplete(this.saved.nights) ? suggested(this.saved.nights, this.level, night.id) : night.id;
    const missing = near !== night.id && this.saved.nights[near]?.missing;
    const round = milestone(this.saved.logbook);
    if (round) {
      news.push(`${round.toLocaleString('en-US')} presents are in your logbook!`);
      this.saved.logbook.told = round;
    }
    // A flight for fun is in the logbook too.
    save(this.saved);
    const distance = night === ENDLESS ? Math.floor(flight.s) : null;
    // Whoever wins a challenge goes on with the journey, if the flight was a part of it.
    const next = challenge && !(race?.won && this.counts) ? undefined : nightAfter(night);
    const stars = night.id === 'daily' ? starsOn(this.saved.windows, this.day) : this.saved.nights[night.id]?.rating;
    const offerGentle = !challenge && this.level === 'classic' && night !== ENDLESS && result.rating === 0 && !stars;
    this.failed = offerGentle ? { id: night.id, times: this.failed.id === night.id ? this.failed.times + 1 : 1 } : { id: '', times: 0 };
    menus.result(night, result, {
      // Whoever is happy to have found the way is not asked for ten in a row.
      wishes: (this.lettersHere && !(result.kind && !wishes.length) ? wishesOf(night.id) : []).map((wish, i) => ({
        done: this.saved.nights[night.id]?.wishes?.includes(i) ?? false,
        fresh: wishes.includes(i) && !before[night.id]?.wishes?.includes(i),
        progress: wish.goal > 1 ? `${progressOf(wish, flight)}/${wish.goal}` : '',
      })),
      wreaths: [flight.wreaths, distance === null ? flight.course.wreathCount : null], bestCombo: flight.row.best, perfects: flight.perfects, lost: flight.phase === 'lost',
      advice: race ? null : result.rating < 3 ? flight.rules.steered ? 'A present lands best when the ring is green.' : adviceFor(flight.mishaps, flight.phase === 'lost', flight.rules.autoThrow)
        : flight.rules.autoThrow || flight.rules.steered ? null : richerWith(flight.mishaps, flight.rules.calm ? 0 : flight.course.content.dares.length - flight.dares, flight.perfects, flight.delivered),
      newBest, news, behind, distance, record: this.record, race, sender: this.sender, level: this.level, pair: this.pair, single: this.single, postcard: flight.phase === 'arrived' || distance !== null, canGoOn: next !== undefined && isOpen(this.saved.nights, next),
      before: { rating: before[night.id]?.rating ?? 0, score: (this.level === 'daring' ? before[night.id]?.daring : before[night.id]?.score) ?? 0 },
      // After the last night nothing else says where to go.
      near: missing ? { id: near, name: NIGHTS.find(({ id }) => id === near)!.name, missing } : null,
      late: this.late,
      triumph: this.triumph !== null,
      offerGentle,
      gentleFirst: this.failed.times > 1,
      opensNext: next !== undefined && !isOpen(this.saved.nights, next),
    });
    for (let n = 1; n <= result.rating; n++) this.sound.award(n);
  }

  /** In the workshop the camera looks closely at the sleigh or the tree, in the part of the window that is free. */
  private frameSleigh(): void {
    const { state, menus, stage } = this;
    stage.portrait = state === 'workshop' || state === 'stable' ? { ...menus.freeArea(), team: state === 'stable' } : null;
    stage.treeFrame = PLACES[state].tree ? menus.freeArea() : null;
  }

  /** The letters of this night while the flight goes on. */
  private wishStates(): WishState[] {
    return (this.lettersHere ? wishesOf(this.night.id) : []).map((wish, i) => ({
      done: (this.saved.nights[this.night.id]?.wishes?.includes(i) ?? false) || isSure(wish, this.flight),
      lost: isLost(wish, this.flight),
      progress: wish.goal > 1 ? `${progressOf(wish, this.flight)}/${wish.goal}` : '',
    }));
  }

  /** Tells the player once when a wish comes true, and keeps it, however the flight ends. */
  private grantWishes(): void {
    if (!this.lettersHere) return;
    wishesOf(this.night.id).forEach((wish, i) => {
      if (!isSure(wish, this.flight) || this.saved.nights[this.night.id]?.wishes?.includes(i)) return;
      const before = structuredClone(this.saved.nights);
      grant(this.saved.nights, this.night, [i]);
      save(this.saved);
      const team = newTeams(before, this.saved.nights)[0]?.name;
      // On the very first night nobody has heard of the letters; the result shows them.
      if (!this.before.hollow?.rating && !team) return;
      this.hud.wish(wish, team);
      this.sound.wish();
    });
  }

  /** Keeps the screen of a phone on during a flight. */
  private async keepAwake(on: boolean): Promise<void> {
    try {
      if (!on) {
        const lock = this.awake;
        this.awake = null;
        await lock?.release();
      } else if (!this.awake && 'wakeLock' in navigator) this.awake = await navigator.wakeLock.request('screen');
    } catch {
      // Not allowed, for example with a low battery.
    }
  }

  /** A hit or something good is felt in the hands too: in a phone and in a gamepad. */
  private buzz(hit: boolean, player?: 0 | 1): void {
    if (!this.saved.settings.effects) return;
    const device = player === undefined ? this.input.device : this.duelInput.hands[player];
    const own = player === undefined ? undefined : this.duelInput.padOf(player);
    if (device === 'touch') navigator.vibrate?.(hit ? [60, 40, 90] : 18);
    if (device === 'pad') rumble(hit ? 260 : 70, hit ? 0.8 : 0, hit ? 0.5 : 0.35, own && [own]);
  }

  private readPadMenu(dt: number): void {
    const looks = this.state === 'camera';
    const { move, press, back, start } = this.padMenu.read(!looks);
    if (looks) {
      const { x, y, closer } = this.padMenu.sticks();
      this.orbit.push(x, -y, closer, dt);
    }
    if (press || back || start) this.sound.unlock();
    if (move || press || back || start) this.input.use('pad');
    // A present can be thrown with this button too, so it is no way back from a result that has just come.
    const early = back && this.menus.waiting;
    if (press || back) this.menus.pressed();
    if (this.state === 'flying') {
      if (start) this.pause();
      return;
    }
    if (move) moveFocus(this.menus.element, ...move);
    const focused = document.activeElement;
    if (press && focused instanceof HTMLButtonElement && this.menus.element.contains(focused)) focused.click();
    if ((back && !early) || (start && this.state === 'paused')) this.back();
  }

  private frame(now: number): void {
    // A slow frame slows the game down instead of making the sleigh jump.
    const elapsed = now - this.last;
    const dt = Math.min(0.05, elapsed / 1000 || 0);
    this.readPadMenu(dt);
    if (!this.forced && this.saved.settings.picture === 'auto' && this.state === 'flying') {
      const simpler = this.pace.frame(elapsed);
      if (simpler) this.stage.setQuality(QUALITY[simpler]);
    }
    this.last = now;
    const waits = this.state === 'flying' && this.hold > 0;
    if (waits) {
      this.hold -= dt;
      // Whoever steers already keeps steering; a throw would come too early.
      this.input.read();
      this.duelInput.read();
    } else if (!this.still) {
      this.time += dt;
      // The rules follow the display exactly. Fixed steps would sometimes give a frame two of them and
      // sometimes none, which shows as trembling, most of all on displays with 120 or 144 Hz.
      const steps = Math.max(1, Math.ceil(dt / STEP - 0.05));
      for (let i = 0; i < steps; i++) this.step(dt / steps);
    }
    const playing = this.state === 'flying' || this.state === 'paused';
    this.stage.view = this.orbit.follow(dt);
    this.stage.render(this.time, this.still || waits ? 0 : dt, playing);
    const flying = this.state === 'flying';
    if (flying) this.sound.play(SONGS[landAt(this.flight.night, this.flight.s).land]);
    this.sound.air(flying ? this.flight.speed : 0, flying ? this.flight.gust : 0, flying ? this.stage.storm : 0);
    this.sound.energy = !flying ? 0 : this.flight.giant ? 1 : (this.flight.multiplier - 1) / 4;
    this.hud.countIn(flying ? Math.ceil((this.hold / READY) * 3) : 0);
    if (this.duel && !this.duelHud.element.hidden) {
      this.duelHud.countIn(flying ? Math.ceil((this.hold / READY) * 3) : 0);
      this.duelHud.update(this.duel, this.duelInput.hands, dt);
    }
    if (!this.hud.element.hidden) {
      this.hud.update(this.flight, this.input.device, dt, this.rival);
      this.hud.showWanted(this.flight, (x, y, s) => this.stage.project(x, y, s));
    }
  }

  private stepDuel(duel: Duel, dt: number): void {
    const [left, right] = duel.flights;
    const pilot = (flight: Flight, turn: number): Controls => {
      const { goal, ...rest } = autopilot(flight);
      return { ...rest, goal: goal && { x: goal.x * turn, y: goal.y } };
    };
    duel.step(this.auto ? [pilot(left, -1), pilot(right, 1)] : this.duelInput.read(), dt);
    for (const { player, event } of duel.drainEvents()) {
      if (event.type === 'arrived') continue;
      this.stage.react(event, player === 0);
      this.sound.react(event);
      if (event.type === 'hit') this.buzz(true, player);
      if (event.type === 'delivered' && event.target.gold) {
        const [a, b] = duel.racers.map(({ name }, i) => `${name} ${duel.flights[i]!.golds}`);
        this.hud.spoken.textContent = `${duel.racers[player].name} was first. ${a}, ${b}.`;
      }
      this.duelHud.react(player, event, (x, y, s) => this.stage.project(x, y, s));
    }
    if (!duel.isOver) return;
    this.sound.react({ type: 'arrived' });
    this.wait = ENDING.arrived;
    this.stage.celebrate(1, 3);
    this.enter('ending');
  }

  private step(dt: number): void {
    const { flight } = this;
    if (PLACES[this.state].tree) return;
    if (this.idle) {
      flight.step(autopilot(flight), dt);
      for (const event of flight.drainEvents()) this.stage.react(event);
      if (flight.phase !== 'flying') this.flight = this.demo();
      return;
    }
    if (this.state === 'flying' && this.duel) return this.stepDuel(this.duel, dt);
    if (this.state === 'flying') {
      const controls: Controls = this.auto ? autopilot(flight) : flight.rules.steered ? steered(flight, this.input.read().throwing) : this.input.read();
      flight.step(controls, dt);
      this.trace.follow(flight);
      if (flight.events.length) this.grantWishes();
      for (const event of flight.drainEvents()) {
        this.stage.react(event);
        this.sound.react(event);
        if (event.type === 'hit') this.buzz(true);
        else if (event.type === 'delivered' || event.type === 'feast' || event.type === 'friend' || event.type === 'bounce' || event.type === 'lit' || event.type === 'heart' || event.type === 'loaded' || event.type === 'caught' || (event.type === 'crown' && event.hit)) this.buzz(false);
        this.hud.react(event, (x, y, s) => this.stage.project(x, y, s));
        if (event.type === 'arrived' || event.type === 'lost') {
          this.wait = ENDING[event.type];
          if (event.type === 'arrived') this.celebrate();
          this.enter('ending');
        }
      }
    } else if (this.state === 'ending') {
      if (this.fresh.length && this.wait > HUNG && this.wait - dt <= HUNG) this.sound.wish();
      this.wait -= dt;
      // Whoever has seen the tree light up need not wait for the end.
      if (this.input.read().throwing && this.flight.phase === 'arrived' && this.wait < (this.fresh.length ? HUNG - 1 : ENDING.arrived - 3)) this.wait = 0;
      if (this.wait <= 0) this.enter('result');
    }
  }
}
