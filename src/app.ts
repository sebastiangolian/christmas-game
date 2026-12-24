import { Flight, STEP, type Controls } from './game/flight';
import { NIGHTS, type Night } from './game/nights';
import { autopilot } from './game/pilot';
import { rate } from './game/rating';
import { Input } from './input';
import { QUALITY, Stage } from './render/stage';
import { Hud } from './ui/hud';
import { Menus, type Action } from './ui/menus';

type State = 'title' | 'flying' | 'paused' | 'ending' | 'result';

/** A night always has the same course, so a retry is a chance to learn it. */
const seedOf = (night: Night): number => 1000 + NIGHTS.indexOf(night) * 37;

/** Seconds between the end of a flight and the result. */
const ENDING = 2.2;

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
  private time = 0;
  private last = 0;
  private rest = 0;
  private wait = 0;

  constructor(
    root: HTMLElement,
    quality: keyof typeof QUALITY = 'high',
  ) {
    this.surface = document.createElement('canvas');
    this.surface.className = 'scene';
    root.replaceChildren(this.surface);
    this.stage = new Stage(this.surface, QUALITY[quality]);
    this.hud = new Hud(() => this.pause(), () => this.input.throwNow());
    this.menus = new Menus((action) => this.act(action));
    this.input = new Input(this.surface, () => this.flight, () => (this.state === 'paused' ? this.resume() : this.pause()));
    root.append(this.hud.element, this.menus.element);
    window.addEventListener('resize', () => this.stage.resize());
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
    this.flight = this.demo();
    this.enter('title');
    this.stage.renderer.setAnimationLoop((now) => this.frame(now));
  }

  start(night: Night = this.night): void {
    this.night = night;
    this.flight = new Flight(night, seedOf(night));
    this.stage.show(this.flight);
    this.hud.reset();
    this.input.reset();
    this.enter('flying');
  }

  pause(): void {
    if (this.state === 'flying') this.enter('paused');
  }

  resume(): void {
    if (this.state === 'paused') this.enter('flying');
  }

  /** Runs the rules without drawing; for tests. */
  skip(seconds: number): void {
    for (let t = 0; t < seconds; t += STEP) this.step(STEP);
  }

  private act(action: Action): void {
    if (action === 'play' || action === 'retry') this.start();
    else if (action === 'resume') this.resume();
    else {
      this.flight = this.demo();
      this.enter('title');
    }
  }

  /** The flight behind the title: the autopilot shows how it is done. */
  private demo(): Flight {
    const flight = new Flight(NIGHTS[0]!, 7);
    flight.s = 260;
    this.stage.show(flight);
    return flight;
  }

  private enter(state: State): void {
    this.state = state;
    const { surface, hud, menus } = this;
    surface.dataset.active = String(state === 'flying');
    hud.element.hidden = state === 'title' || state === 'result';
    document.body.dataset.state = state;
    if (state === 'title') menus.title();
    else if (state === 'paused') menus.pause();
    else if (state === 'result') {
      const { flight } = this;
      menus.result(this.night, rate(flight), {
        stars: flight.stars, bestCombo: flight.bestCombo, perfects: flight.perfects, lost: flight.phase === 'lost',
      });
    } else menus.hide();
  }

  private frame(now: number): void {
    // A slow frame slows the game down instead of making the sleigh jump.
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    if (this.state !== 'paused') {
      this.time += dt;
      this.rest += dt;
      for (; this.rest >= STEP; this.rest -= STEP) this.step(STEP);
    }
    const playing = this.state === 'flying' || this.state === 'paused';
    this.stage.render(this.time, this.state === 'paused' ? 0 : dt, playing);
    if (!this.hud.element.hidden) this.hud.update(this.flight, this.input.device, dt);
  }

  private step(dt: number): void {
    const { flight } = this;
    if (this.state === 'title') {
      flight.step(autopilot(flight), dt);
      for (const event of flight.drainEvents()) this.stage.react(event);
      if (flight.phase !== 'flying') this.flight = this.demo();
      return;
    }
    if (this.state === 'flying') {
      const controls: Controls = this.auto ? autopilot(flight) : this.input.read();
      flight.step(controls, dt);
      for (const event of flight.drainEvents()) {
        this.stage.react(event);
        this.hud.react(event, (x, y, s) => this.stage.project(x, y, s));
        if (event.type === 'arrived' || event.type === 'lost') {
          this.wait = ENDING;
          this.enter('ending');
        }
      }
    } else if (this.state === 'ending') {
      this.wait -= dt;
      if (this.wait <= 0) this.enter('result');
    }
  }
}
