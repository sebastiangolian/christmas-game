import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HALF_WIDTH } from '../src/game/course';
import { Input } from '../src/input';
import { PadMenu } from '../src/menuKeys';
import { activePad } from '../src/pads';

type Handler = (event: unknown) => void;

const setup = (onTap?: (x: number, y: number) => (() => { x: number; y: number }) | null) => {
  const page: Record<string, Handler> = {};
  const scene: Record<string, Handler> = {};
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }), addEventListener: (type: string, handler: Handler) => (page[type] = handler) });
  vi.stubGlobal('HTMLInputElement', class {});
  const surface = { dataset: { active: 'true' }, clientWidth: 390, clientHeight: 844, addEventListener: (type: string, handler: Handler) => (scene[type] = handler), setPointerCapture: () => undefined };
  const onPause = vi.fn();
  const input = new Input(surface as unknown as HTMLElement, () => ({ x: 0, y: 14 }), onPause, onTap);
  const finger = (type: 'down' | 'move' | 'up', pointerId: number, clientX: number, timeStamp: number) =>
    scene[`pointer${type}`]!({ pointerType: 'touch', pointerId, clientX, clientY: 400, timeStamp });
  const key = (type: 'down' | 'up', code: string, more = {}) =>
    page[`key${type}`]!({ code, timeStamp: 0, target: {}, preventDefault: () => undefined, metaKey: false, ctrlKey: false, altKey: false, repeat: false, ...more });
  const mouse = (type: 'down' | 'move', clientX = 100) => {
    const event = { pointerType: 'mouse', clientX, clientY: 400, movementX: 5, movementY: 0 };
    if (type === 'down') page.pointerdown!(event);
    scene[`pointer${type}`]!(event);
  };
  return { input, finger, key, mouse, onPause };
};

const pad = (over: { axes?: number[]; button?: number } = {}) => ({
  connected: true, axes: over.axes ?? [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === over.button })),
});
const plugIn = (...pads: unknown[]) => vi.stubGlobal('navigator', { getGamepads: () => pads });

beforeEach(() => {
  plugIn();
  // Whoever held a gamepad in the last test has gone.
  activePad();
});

describe('one button', () => {
  it('any key throws at once, but only once while it is held', () => {
    const { input, key, onPause } = setup();
    input.begin(false, true);
    for (const code of ['KeyG', 'ArrowLeft', 'KeyP', 'Digit4', 'Space']) {
      key('down', code);
      key('down', code, { repeat: true });
      expect(input.read(), code).toMatchObject({ throwing: true });
      expect(input.read().throwing).toBe(false);
    }
    expect(onPause).not.toHaveBeenCalled();
    // These have another meaning, and the browser keeps its own.
    for (const [code, more] of [['Tab'], ['F5'], ['ShiftLeft'], ['KeyR', { metaKey: true }]] as [string, object?][]) {
      key('down', code, more);
      expect(input.read().throwing, code).toBe(false);
    }
    key('down', 'Escape');
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('a finger throws when it comes down, however long it stays', () => {
    const { input, finger } = setup();
    input.begin(false, true);
    finger('down', 1, 100, 0);
    expect(input.read().throwing).toBe(true);
    finger('down', 2, 300, 50);
    expect(input.read().throwing).toBe(true);
    finger('up', 1, 100, 900);
    finger('up', 2, 300, 910);
    expect(input.read().throwing).toBe(false);
  });

  it('so does every button of a gamepad, but not the one that stops', () => {
    const { input } = setup();
    input.begin(false, true);
    for (const [button, throws] of [[3, true], [5, true], [13, true], [9, false]] as const) {
      plugIn(pad());
      input.read();
      plugIn(pad({ button }));
      expect(input.read().throwing, String(button)).toBe(throws);
    }
  });
});

describe('two on one sleigh', () => {
  it('with the mouse and Space: each hand has one task', () => {
    const { input, key, mouse } = setup();
    input.begin(true);
    mouse('move', 300);
    expect(input.read().goal!.x).toBeGreaterThan(4);
    key('down', 'Space');
    expect(input.device).toBe('mouse');
    expect(input.read().throwing).toBe(true);
    // A click out of habit wastes no present.
    mouse('down', 300);
    expect(input.read().throwing).toBe(false);
  });

  it('with the arrows and the mouse: a hand that throws does not steer', () => {
    const { input, key, mouse } = setup();
    input.begin(true);
    key('down', 'ArrowLeft');
    input.read();
    key('up', 'ArrowLeft');
    mouse('move', 380);
    mouse('down', 380);
    expect(input.device).toBe('keys');
    expect(input.read()).toEqual({ x: 0, y: 0, goal: null, throwing: true });
    // Also after a long pause that ends with a click.
    input.reset();
    mouse('down', 380);
    mouse('move', 380);
    expect(input.device).toBe('keys');
    expect(input.read()).toMatchObject({ goal: null, throwing: true });
    // On the next flight somebody else may steer, right from the start.
    input.begin(true);
    mouse('move', 380);
    expect(input.device).toBe('mouse');
    expect(input.read().goal!.x).toBeGreaterThan(4);
    // An arrow pressed by mistake beside the space bar takes the mouse away only for some seconds.
    key('down', 'ArrowUp', { timeStamp: 1000 });
    key('up', 'ArrowUp');
    key('down', 'Space', { timeStamp: 7000 });
    mouse('move', 10);
    expect(input.read().goal!.x).toBeLessThan(-4);
  });

  it('with the arrows and Space: a hand on the mouse takes nothing away', () => {
    const { input, key, mouse } = setup();
    input.begin(true);
    key('down', 'ArrowLeft', { timeStamp: 1000 });
    key('up', 'ArrowLeft');
    key('down', 'Space', { timeStamp: 2500 });
    mouse('move', 380);
    expect(input.device).toBe('keys');
    expect(input.read()).toMatchObject({ goal: null, throwing: true });
  });

  it('with the arrows and a gamepad that only throws: the arrows still steer', () => {
    const { input, key } = setup();
    input.begin(true);
    key('down', 'ArrowLeft');
    plugIn(pad({ button: 0 }));
    expect(input.read()).toMatchObject({ x: -1, throwing: true });
    expect(input.device).toBe('keys');
    plugIn(pad({ axes: [0.9, 0] }));
    input.read();
    expect(input.device).toBe('pad');
  });
});

describe('fingers', () => {
  it('hand the steering over to the one that stays', () => {
    const { input, finger } = setup();
    finger('down', 1, 200, 0);
    finger('move', 1, 230, 300);
    finger('down', 2, 100, 400);
    expect(input.read().throwing).toBe(true);
    finger('up', 1, 230, 500);
    finger('move', 2, 100, 600);
    finger('move', 2, 150, 700);
    expect(input.read().goal!.x).toBeGreaterThan(4);
    finger('up', 2, 150, 710);
    expect(input.read().throwing).toBe(false);
  });

  it('steer when they move, whatever rests on the glass', () => {
    const { input, finger } = setup();
    // The thumb that holds the tablet.
    finger('down', 1, 14, 0);
    finger('down', 2, 200, 3000);
    expect(input.read().throwing).toBe(false);
    finger('move', 2, 240, 3100);
    expect(input.read().goal!.x).toBeGreaterThan(4);
    finger('up', 2, 240, 3200);
    // It trembles a little.
    finger('move', 1, 17, 3300);
    finger('down', 2, 300, 3400);
    finger('move', 2, 260, 3500);
    expect(input.read().goal!.x).toBeLessThan(-4);
  });

  it('give the steering back to a child who lets go for a moment, while the parent throws', () => {
    const { input, finger } = setup();
    finger('down', 1, 200, 0);
    finger('move', 1, 230, 300);
    finger('down', 2, 350, 400);
    expect(input.read().throwing).toBe(true);
    finger('up', 1, 230, 500);
    finger('move', 2, 352, 600);
    finger('down', 1, 200, 700);
    expect(input.read().throwing).toBe(false);
    finger('move', 1, 150, 800);
    expect(input.read().goal!.x).toBeLessThan(-4);
    // A throw that slips a little steers nothing.
    finger('up', 2, 352, 900);
    finger('down', 2, 350, 1000);
    const { x } = input.read().goal!;
    finger('move', 2, 380, 1900);
    expect(input.read().goal!.x).toBe(x);
  });

  it('throw with a slow tap beside a finger that rests', () => {
    const { input, finger } = setup();
    finger('down', 1, 200, 0);
    finger('down', 2, 300, 1000);
    finger('up', 2, 300, 1300);
    expect(input.read().throwing).toBe(true);
    // Alone such a press is no tap.
    finger('up', 1, 200, 2000);
    finger('down', 1, 200, 3000);
    finger('up', 1, 200, 3300);
    expect(input.read().throwing).toBe(false);
  });

  it('send the sleigh somewhere with a tap where Santa throws', () => {
    const { input, finger } = setup((x) => (x > 100 ? () => ({ x: 7, y: 14 }) : null));
    finger('down', 1, 200, 0);
    finger('up', 1, 203, 90);
    expect(input.read()).toMatchObject({ goal: { x: 7, y: 14 }, throwing: false });
    finger('down', 1, 50, 200);
    finger('up', 1, 50, 290);
    expect(input.read().throwing).toBe(true);
  });

  it('turn back at once after going past the edge', () => {
    const { input, finger } = setup();
    finger('down', 1, 100, 0);
    finger('move', 1, 300, 300);
    expect(input.read().goal!.x).toBe(HALF_WIDTH);
    finger('move', 1, 260, 400);
    expect(input.read().goal!.x).toBeLessThan(HALF_WIDTH - 4);
  });

  it('go on steering when they stayed down during a pause', () => {
    const { input, finger } = setup();
    finger('down', 1, 100, 0);
    input.reset();
    finger('move', 1, 100, 300);
    finger('move', 1, 150, 350);
    expect(input.read().goal!.x).toBeGreaterThan(4);
  });
});

describe('keys', () => {
  it('are let go together with Cmd, because a Mac keeps quiet about them', () => {
    const { input, key } = setup();
    key('down', 'ArrowLeft');
    expect(input.read().x).toBe(-1);
    key('down', 'MetaLeft', { metaKey: true });
    key('up', 'MetaLeft');
    expect(input.read().x).toBe(0);
  });

  it('leave Ctrl+P to the browser', () => {
    const { key, onPause } = setup();
    key('down', 'KeyP', { ctrlKey: true });
    key('down', 'KeyP', { metaKey: true });
    expect(onPause).not.toHaveBeenCalled();
    key('down', 'KeyP');
    expect(onPause).toHaveBeenCalledOnce();
  });
});

describe('gamepads', () => {
  it('listens to the one that is used, not to the first one', () => {
    const { input } = setup();
    // The first one is no gamepad at all and always at its end.
    plugIn(pad({ axes: [-1, 0] }), null, pad());
    input.read();
    plugIn(pad({ axes: [-1, 0] }), null, pad({ axes: [1, 0] }));
    expect(input.read().x).toBe(1);
    plugIn(pad({ axes: [-1, 0] }), null, pad({ button: 0 }));
    expect(input.read().throwing).toBe(true);
    // Its button is up again; it stays the one in the hands.
    plugIn(pad({ axes: [-1, 0] }), null, pad({ axes: [0.5, 0] }));
    expect(input.read().x).toBe(0.5);
    plugIn(pad({ axes: [-1, 0] }));
    expect(input.read().x).toBe(-1);
  });

  it('lets one steer and another one throw', () => {
    const { input } = setup();
    plugIn(pad({ button: 1 }), pad());
    input.read();
    input.reset();
    // Still down from the menu.
    expect(input.read().throwing).toBe(false);
    plugIn(pad({ axes: [-1, 0] }), pad({ button: 0 }));
    expect(input.read()).toMatchObject({ x: -1, throwing: true });
    expect(input.read()).toMatchObject({ x: -1, throwing: false });
    // The first one throws too while the second one still presses.
    plugIn(pad({ axes: [-1, 0], button: 0 }), pad({ button: 0 }));
    expect(input.read().throwing).toBe(true);
    plugIn(pad({ axes: [-1, 0] }), pad());
    expect(input.read()).toMatchObject({ x: -1, throwing: false });
  });

  it('knows somebody who has only moved the stick, whoever has begun the flight', () => {
    const { input } = setup();
    plugIn(pad(), pad({ button: 0 }));
    input.read();
    input.reset();
    plugIn(pad({ axes: [-1, 0] }), pad());
    expect(input.read().x).toBe(-1);
    plugIn(pad({ axes: [-1, 0] }), pad({ button: 0 }));
    expect(input.read()).toMatchObject({ x: -1, throwing: true });
  });

  it('lets anybody pause while another one steers', () => {
    plugIn(pad({ button: 14 }), pad());
    const menu = new PadMenu();
    menu.read();
    plugIn(pad({ button: 14 }), pad({ button: 9 }));
    expect(menu.read().start).toBe(true);
    expect(menu.read().start).toBe(false);
  });
});
