import { activePad, allPads } from './pads';

/** Moves the focus to the nearest button in a direction, for arrow keys and gamepads. */
export const moveFocus = (root: HTMLElement, dx: number, dy: number): void => {
  const buttons = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input')];
  const current = document.activeElement as HTMLElement | null;
  if (!current || !buttons.includes(current)) {
    (root.querySelector<HTMLElement>('[data-focus]') ?? buttons[0])?.focus();
    return;
  }
  const middle = (item: HTMLElement) => {
    const box = item.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };
  const from = middle(current);
  // It stays in view above a list that has scrolled, but it is not the next thing on the way up.
  const head = root.querySelector('.is-scrolled header');
  let best: HTMLElement | null = null;
  let bestCost = Infinity;
  for (const button of buttons) {
    if (button === current) continue;
    const to = middle(button);
    const along = (to.x - from.x) * dx + (to.y - from.y) * dy;
    const aside = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx);
    if (along < 8) continue;
    // Things that really lie in this direction come before those far to the side.
    const cost = along + aside * 2 + (aside > along * 1.5 ? 10_000 : 0) + (head?.contains(button) && !head.contains(current) ? 20_000 : 0);
    if (cost < bestCost) [best, bestCost] = [button, cost];
  }
  best?.focus();
};

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export const arrowOf = (code: string): readonly [number, number] | undefined => ARROWS[code];

/** Reads a gamepad as menu commands, once per press. */
export class PadMenu {
  private held = '';

  /** Both sticks and the triggers, for somebody who looks around. */
  sticks(): { x: number; y: number; closer: number } {
    const pad = activePad();
    const push = (axis: number): number => {
      const value = pad?.axes[axis] ?? 0;
      // A stick at rest is never exactly in the middle.
      return Math.abs(value) < 0.18 ? 0 : value;
    };
    const either = (a: number, b: number): number => (Math.abs(a) > Math.abs(b) ? a : b);
    return { x: either(push(0), push(2)), y: either(push(1), push(3)), closer: (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0) };
  }

  /** `sticks`: whether the left stick moves through the menu too. */
  read(sticks = true): { move: readonly [number, number] | null; press: boolean; back: boolean; start: boolean } {
    const nothing = { move: null, press: false, back: false, start: false };
    const pad = activePad();
    if (!pad) return nothing;
    const down = (index: number): boolean => pad.buttons[index]?.pressed ?? false;
    const [x = 0, y = 0] = sticks ? pad.axes : [];
    // Anybody may pause, also while somebody else holds a direction.
    const starts = allPads().some(([, { buttons }]) => buttons[9]?.pressed);
    const now = starts ? 'start' : down(0) ? 'press' : down(1) ? 'back'
      : down(14) || x < -0.6 ? 'left' : down(15) || x > 0.6 ? 'right' : down(12) || y < -0.6 ? 'up' : down(13) || y > 0.6 ? 'down' : '';
    if (now === this.held) return nothing;
    this.held = now;
    const move = ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const)[now as 'left'] ?? null;
    return { move, press: now === 'press', back: now === 'back', start: now === 'start' };
  }
}
