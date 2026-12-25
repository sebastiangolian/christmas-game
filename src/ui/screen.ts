/** The whole screen for the game. An installed game has it already, and an iPhone does not give it to a page. */

/** Chrome lets a page keep the Escape key, so it still pauses the flight. A long press leaves the full screen. */
type Keyboard = { lock?: (keys: string[]) => Promise<void> };

const root = document.documentElement;

export const isFull = (): boolean => document.fullscreenElement !== null;

/** Asked once: a browser that is just leaving the full screen says for a moment that it is still there. */
const hasAll = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

export const canFill = (): boolean => document.fullscreenEnabled === true && (isFull() || !hasAll);

export const toggleFull = async (): Promise<void> => {
  try {
    if (isFull()) return await document.exitFullscreen();
    await root.requestFullscreen({ navigationUI: 'hide' });
    await (navigator as { keyboard?: Keyboard }).keyboard?.lock?.(['Escape']);
  } catch {
    // Not allowed here, for example inside another page, or asked for with a gamepad.
  }
};
