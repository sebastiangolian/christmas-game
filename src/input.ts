import { clamp } from './core/math';
import { HALF_WIDTH, MAX_Y, MIN_Y } from './game/course';
import type { Controls } from './game/flight';
import { allPads, heldPads } from './pads';

const KEYS: Record<string, 'left' | 'right' | 'up' | 'down' | 'throw'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'throw', Enter: 'throw',
};

const TAP_TIME = 220;
const TAP_MOVE = 14;

/** A, B, X or the right trigger. */
const isThrowing = ({ buttons }: Gamepad): boolean => [0, 1, 2, 7].some((index) => buttons[index]?.pressed);

export type Device = 'keys' | 'mouse' | 'touch' | 'pad';

/** Turns keys, mouse, fingers and gamepads into controls for the flight. */
export class Input {
  /** What the player used last. */
  device: Device = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  private readonly held = new Set<string>();
  private wantsThrow = false;
  private goal: { x: number; y: number } | null = null;
  private drag: { id: number; x: number; y: number; from: { x: number; y: number }; at: number; moved: number } | null = null;
  /** Gamepads whose throwing button is down since the last look. */
  private readonly padsThrowing = new Set<number>();

  constructor(
    private readonly surface: HTMLElement,
    /** Where the sleigh is, so a finger moves it from its place. */
    private readonly position: () => { x: number; y: number },
    private readonly onPause: () => void,
  ) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => this.held.clear());
    surface.addEventListener('pointerdown', this.onDown);
    surface.addEventListener('pointermove', this.onMove);
    surface.addEventListener('pointerup', this.onUp);
    surface.addEventListener('pointercancel', this.onUp);
    surface.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Forgets everything pressed, for the start of a flight. */
  reset(): void {
    this.held.clear();
    this.goal = null;
    this.drag = null;
    this.wantsThrow = false;
    // The press that started the flight is not a throw.
    for (const [i, pad] of allPads()) if (isThrowing(pad)) this.padsThrowing.add(i);
  }

  throwNow(): void {
    this.wantsThrow = true;
  }

  /** Controls for this frame. A throw is handed out once. */
  read(): Controls {
    const pad = this.readPad();
    const throwing = this.wantsThrow || pad.throwing;
    this.wantsThrow = false;
    const on = (action: string): number => Number([...this.held].some((code) => KEYS[code] === action));
    const x = on('right') - on('left') + pad.x;
    const y = on('up') - on('down') + pad.y;
    if (x || y) this.goal = null;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), goal: this.goal, throwing };
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    // Letters in a text field are letters.
    if (event.target instanceof HTMLInputElement && event.code !== 'Escape') return;
    // Together with Ctrl or Cmd the keys belong to the browser.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) this.onPause();
      return;
    }
    const action = KEYS[event.code];
    if (!action) return;
    // Menus keep the usual meaning of the keys.
    if (this.surface.dataset.active !== 'true') return;
    event.preventDefault();
    this.device = 'keys';
    if (action === 'throw') {
      if (!event.repeat) this.wantsThrow = true;
    } else {
      this.held.add(event.code);
    }
  };

  private readonly onKeyUp = ({ code }: KeyboardEvent): void => {
    this.held.delete(code);
    // A Mac does not tell about keys that are let go while Cmd is down. Those still held repeat soon.
    if (code.startsWith('Meta')) this.held.clear();
  };

  private readonly onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      this.device = 'mouse';
      this.wantsThrow = true;
      return;
    }
    this.device = 'touch';
    if (this.drag) {
      // A second finger anywhere throws.
      this.wantsThrow = true;
      return;
    }
    this.surface.setPointerCapture(event.pointerId);
    this.startDrag(event, event.timeStamp);
  };

  private startDrag(event: PointerEvent, at: number): void {
    const { x, y } = this.position();
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: { x, y }, at, moved: 0 };
  }

  private readonly onMove = (event: PointerEvent): void => {
    const { clientWidth: width, clientHeight: height } = this.surface;
    if (event.pointerType === 'mouse') {
      if (Math.abs(event.movementX) + Math.abs(event.movementY) === 0) return;
      this.device = 'mouse';
      const x = (event.clientX / width) * 2 - 1;
      const y = 1 - (event.clientY / height) * 2;
      this.goal = {
        x: clamp(x * HALF_WIDTH * 1.35, -HALF_WIDTH, HALF_WIDTH),
        y: clamp((MIN_Y + MAX_Y) / 2 + y * (MAX_Y - MIN_Y) * 0.8, MIN_Y, MAX_Y),
      };
      return;
    }
    // The steering finger has left and another one is still there, or the finger was down all through a pause.
    // A pen in the air moves too, but presses nothing.
    if (!this.drag && event.buttons === 0) return;
    if (!this.drag) this.startDrag(event, -Infinity);
    const drag = this.drag!;
    if (drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    // About a third of the short side of the screen crosses the valley.
    const reach = (HALF_WIDTH * 2) / (Math.min(width, height) * 0.62);
    const x = drag.from.x + dx * reach;
    const y = drag.from.y - dy * reach * 0.75;
    this.goal = { x: clamp(x, -HALF_WIDTH, HALF_WIDTH), y: clamp(y, MIN_Y, MAX_Y) };
    // A finger that went too far has nothing to take back: the way back counts at once.
    drag.from.x += this.goal.x - x;
    drag.from.y += this.goal.y - y;
  };

  private readonly onUp = (event: PointerEvent): void => {
    const { drag } = this;
    if (!drag || drag.id !== event.pointerId) return;
    if (event.timeStamp - drag.at < TAP_TIME && drag.moved < TAP_MOVE) this.wantsThrow = true;
    this.drag = null;
  };

  private readPad(): { x: number; y: number; throwing: boolean } {
    let throwing = false;
    // Before the others: this press may be the first that tells of a second player.
    for (const [i, pad] of allPads()) {
      const down = isThrowing(pad);
      if (down && !this.padsThrowing.has(i)) throwing = true;
      if (down) this.padsThrowing.add(i);
      else this.padsThrowing.delete(i);
    }
    let x = 0;
    let y = 0;
    for (const { axes, buttons } of heldPads()) {
      const stick = (value = 0): number => (Math.abs(value) < 0.18 ? 0 : value);
      const pressed = (index: number): number => Number(buttons[index]?.pressed ?? false);
      x += stick(axes[0]) + pressed(15) - pressed(14);
      y += -stick(axes[1]) + pressed(12) - pressed(13);
    }
    if (x || y || throwing) this.device = 'pad';
    return { x, y, throwing };
  }
}
