import { DuelInput } from './duelInput';
import { Duel, DUEL_LANDS, duelNight, HASTIEST, MATCH, type Aim, type Racer } from './game/duel';
import type { FlightEvent } from './game/events';
import type { Controls, Flight } from './game/flight';
import type { Night } from './game/nights';
import { autopilot } from './game/pilot';
import type { Player } from './game/party';
import { DuelHud, howTo } from './ui/duelHud';
import { escape } from './ui/text';

/** The autopilot sees the right half. The first player sees everything in a mirror. */
const pilot = (flight: Flight, turn: 1 | -1): Controls => {
  const { goal, ...rest } = autopilot(flight);
  return { ...rest, goal: goal && { x: goal.x * turn, y: goal.y } };
};

const namesOf = (racers: readonly Racer[]): string => racers.map(({ name }) => name).join('\n');

/** Everything that only exists while two fly side by side: their hands, their display, and who has won how often. */
export class Race {
  duel: Duel | null = null;
  private readonly input: DuelInput;
  private readonly hud: DuelHud;
  /** Races of this match won by the two on the left and on the right, as long as they are the same two. */
  private wins: { who: string; count: [number, number] } = { who: '', count: [0, 0] };
  /** How much faster the next valley of these two is. */
  private haste: { who: string; steps: number } = { who: '', steps: 0 };

  constructor(surface: HTMLElement, isFlying: () => boolean, onPause: () => void) {
    this.input = new DuelInput(surface, (player) => this.duel?.placeOf(player) ?? { x: 0, y: 14 }, () => this.duel !== null && isFlying());
    this.hud = new DuelHud(onPause);
  }

  /** The first two of the list, over another land than the one they have just seen. For friends all lands are open, as in an evening of turns. */
  plan(players: readonly Player[], aim: Aim, furthest: number): { night: Night; racers: [Racer, Racer] } {
    const racer = (i: number): Racer => ({ name: players[i]?.name || `Player ${i + 1}`, gentle: players[i]?.gentle ?? false });
    const lands = DUEL_LANDS.filter(({ land }) => land !== this.duel?.night.land);
    const seed = 1 + (Date.now() % 999_999);
    const racers: [Racer, Racer] = [racer(0), racer(1)];
    // Whoever has come far before does not begin with the slowest valley.
    if (this.haste.who !== namesOf(racers)) this.haste = { who: namesOf(racers), steps: Math.max(0, furthest - 4) };
    return { night: duelNight(lands[seed % lands.length]!.land, seed, aim === 'together' ? this.haste.steps : 0), racers };
  }

  /** Of the two sleighs, for the result. */
  colors: readonly [string, string] = ['', ''];

  /** `colors`: of the two sleighs. */
  begin(night: Night, racers: Duel['racers'], colors: readonly [string, string], aim: Aim): Duel {
    this.duel = new Duel(night, racers, aim);
    this.colors = colors;
    this.hud.begin(this.duel, colors);
    this.input.begin();
    return this.duel;
  }

  /** After a pause. */
  resume(): void {
    this.input.reset();
  }

  /** Puts the display behind the usual one. It is only there during a race. */
  show(beside: HTMLElement, isVisible: boolean, isFlying: boolean): void {
    const { element } = this.hud;
    if (!this.duel) return element.remove();
    if (!element.isConnected) beside.after(element);
    element.inert = !isFlying;
    element.hidden = !isVisible;
  }

  /** Who does what, for the pause. */
  get roles(): string {
    return (this.duel?.racers ?? []).map(({ name, gentle }, i) => `${escape(name)}: ${howTo(this.input.hands[i]!, i as 0 | 1, gentle)}`).join('<br />');
  }

  /** Somebody steers with this gamepad. */
  isUsed(gamepad: Gamepad): boolean {
    return this.input.isUsed(gamepad.index);
  }

  /** What a player has in the hands, and which gamepad if it is one. */
  handsOf(player: 0 | 1): { device: DuelInput['hands'][number]; pad: Gamepad | undefined } {
    return { device: this.input.hands[player], pad: this.input.padOf(player) };
  }

  /** Before the start: whoever steers already keeps steering, a throw would come too early. */
  wait(): void {
    this.input.read();
  }

  /** `auto`: both fly by themselves. */
  step(auto: boolean, dt: number): { player: 0 | 1; event: FlightEvent }[] {
    const { duel } = this;
    if (!duel) return [];
    duel.step(auto ? [pilot(duel.flights[0], -1), pilot(duel.flights[1], 1)] : this.input.read(), dt);
    return duel.drainEvents();
  }

  react(player: 0 | 1, event: FlightEvent, project: Parameters<DuelHud['react']>[3]): void {
    if (this.duel) this.hud.react(this.duel, player, event, project);
  }

  /** `count`: seconds to the start as they are said, 0 during the flight. */
  update(count: number, dt: number): void {
    if (!this.duel || this.hud.element.hidden) return;
    this.hud.countIn(count);
    this.hud.update(this.duel, this.input.hands, dt);
  }

  /** It is over: who has won it? */
  finish(): void {
    if (!this.duel) return;
    const { racers, winner, aim, pair } = this.duel;
    const who = namesOf(racers);
    if (aim === 'together') {
      if (pair.rating === 3) this.haste.steps = Math.min(HASTIEST, this.haste.steps + 1);
      if (!pair.rating) this.haste.steps = Math.max(0, this.haste.steps - 1);
      return;
    }
    // A match that is over makes room for the next one.
    if (this.wins.who !== who || this.wins.count.includes(MATCH)) this.wins = { who, count: [0, 0] };
    if (winner !== null) this.wins.count[winner]++;
  }

  get won(): readonly [number, number] {
    return this.wins.count;
  }
}
