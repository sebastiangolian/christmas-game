/** Small drawings for the interface. All are decorative; the text next to them carries the meaning. */
const svg = (body: string, viewBox = '0 0 24 24'): string => `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  heart: svg('<path fill="currentColor" d="M12 21S2.5 14.8 2.5 8.4A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.4C21.5 14.8 12 21 12 21z"/>'),
  star: svg('<path fill="currentColor" d="m12 1.8 3.1 6.6 7.1.9-5.2 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.2-5 7.1-.9z"/>'),
  gift: svg('<path fill="#e2304a" d="M3 10h18v11H3z"/><path fill="#ff5a6e" d="M2 6h20v5H2z"/><path fill="#ffd45c" d="M10.2 6h3.6v15h-3.6z"/><path fill="none" stroke="#ffd45c" stroke-width="2" d="M12 6C10 1 4.5 1.5 5.5 4.5 6 6 12 6 12 6zm0 0c2-5 7.5-4.5 6.5-1.5C18 6 12 6 12 6z"/>'),
  sleigh: svg('<path fill="#e2304a" d="M4 7c3 0 3 3 6 3h5c2 0 2-5 5-5 1.5 0 2 1 2 2 0 5-2 9-6 9H8c-3 0-4-3-4-9z"/><path fill="none" stroke="#ffd45c" stroke-width="1.8" stroke-linecap="round" d="M7 16v3m9-3v3M2 19h16c2 0 4-1 4-3"/>'),
  tree: svg('<path fill="#2f9f62" d="m12 2 5 6h-2.5l4 5H15l5 6H4l5-6H5.5l4-5H7z"/><path fill="#8a5636" d="M10.5 19h3v3h-3z"/><circle cx="12" cy="3" r="1.8" fill="#ffd45c"/>'),
  pause: svg('<path fill="currentColor" d="M6 4h4v16H6zm8 0h4v16h-4z"/>'),
  play: svg('<path fill="currentColor" d="M7 3.5v17l14-8.5z"/>'),
  wreath: svg('<circle cx="12" cy="12" r="7.5" fill="none" stroke="#3fa864" stroke-width="5" stroke-dasharray="4.2 0.5"/><circle cx="6" cy="8" r="1.4" fill="#ffd45c"/><circle cx="18" cy="9" r="1.4" fill="#ff5a6e"/><circle cx="8" cy="18" r="1.4" fill="#ff5a6e"/><path fill="#e2304a" d="m12 19-5 3.5v-7zm0 0 5 3.5v-7z"/>'),
  flame: svg('<path fill="#ff8a3c" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-7 1.500 1 2.200 2 2.500 3.500C12.500 8.500 13 5 12 2z"/><path fill="#ffe27a" d="M12 12c.5 2 2.500 2.800 2.500 5a2.500 2.500 0 0 1-5 0c0-2 1.800-2.800 2.500-5z"/>'),
  bullseye: svg('<circle cx="12" cy="12" r="8.500" fill="none" stroke="#58e07c" stroke-width="2.600"/><circle cx="12" cy="12" r="3.400" fill="#58e07c"/>'),
  chimney: svg('<path fill="#ffc93f" d="M6 10h12v11H6z"/><path fill="#fff0b8" d="M4.500 6.500h15v4h-15z"/><path fill="none" stroke="#b0700f" stroke-width="1.200" d="M6 14h12M6 17.500h12M12 10.500V14M9 14v3.500M15 14v3.500M12 17.500V21"/>'),
  train: svg('<path fill="#e2304a" d="M3 8h9v8H3z"/><path fill="#c01d38" d="M12 10h8v6h-8z"/><path fill="#ffd45c" d="M16 5h3v5h-3zM5 10h4v3H5z"/><g fill="#1a2350" stroke="#cdd8ff" stroke-width="1.300"><circle cx="6.500" cy="18" r="2.200"/><circle cx="12" cy="18" r="2.200"/><circle cx="17.500" cy="18" r="2.200"/></g>'),
  near: svg('<path fill="none" stroke="#9fd8ff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" d="M2.500 12h6M6 8.500 9.500 12 6 15.500M21.500 12h-6M18 8.500 14.500 12l3.500 3.500M12 4v16"/>'),
  letter: svg('<path fill="#fff1de" d="M2.5 5.5h19v13.5h-19z"/><path fill="none" stroke="#d9a46a" stroke-width="1.6" stroke-linejoin="round" d="m2.8 6 9.2 7.2L21.2 6"/><circle cx="12" cy="13" r="2.6" fill="#e2304a"/>'),
  check: svg('<path fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.5 5 5 10-11"/>'),
  lock: svg('<path fill="currentColor" d="M5 10h14v11H5z"/><path fill="none" stroke="currentColor" stroke-width="2.4" d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  cross: svg('<path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" d="m6 6 12 12M18 6 6 18"/>'),
  back: svg('<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M15 4 7 12l8 8"/>'),
  people: svg('<circle cx="8" cy="7.5" r="3.6" fill="#ffd45c"/><path fill="#e2304a" d="M1.5 20c0-5 2.500-7.500 6.500-7.500s6.500 2.500 6.500 7.500z"/><circle cx="17" cy="9.500" r="2.900" fill="#fff1de"/><path fill="#2f9f62" d="M15.800 20c0-2.800-.6-4.700-1.700-6.200 5-1.800 8.400.7 8.400 6.200z"/>'),
  crown: svg('<path fill="#ffc93f" stroke="#b0700f" stroke-width="1.200" stroke-linejoin="round" d="M3 19 1.800 7.500l5.700 4L12 4l4.500 7.500 5.700-4L21 19z"/><circle cx="12" cy="14.500" r="1.700" fill="#e2304a"/>'),
  gentle: svg('<path fill="currentColor" d="M20 3C9 3 4 9 4 15l-2 6 2 .5 1.5-4C14 18 20 13 20 3z"/>'),
  music: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="3" fill="currentColor"/><circle cx="17.5" cy="16" r="3" fill="currentColor"/>'),
  effects: svg('<path fill="currentColor" d="M3 9v6h4l6 5V4L7 9z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M16.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/>'),
  camera: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" d="M3 7.500h4.500L9 5h6l1.500 2.500H21V19H3z"/><circle cx="12" cy="13" r="3.400" fill="none" stroke="currentColor" stroke-width="2.2"/>'),
  left: svg('<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M9 5 4 9.500 9 14M4.500 9.500H14a5 5 0 0 1 0 10h-3"/>'),
  right: svg('<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m15 5 5 4.500L15 14m4.500-4.500H10a5 5 0 0 0 0 10h3"/>'),
  plus: svg('<path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" d="M12 5v14M5 12h14"/>'),
  minus: svg('<path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" d="M5 12h14"/>'),
  screen: svg('<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  picture: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" d="M3 5h18v14H3z"/><path fill="currentColor" d="m5 17 5-6 3.5 4 2.5-2.5L19 17z"/><circle cx="15.5" cy="9" r="1.6" fill="currentColor"/>'),
  magnet: svg('<path fill="none" stroke="#ff5a6e" stroke-width="4.5" d="M6 4v8a6 6 0 0 0 12 0V4"/><path fill="#fff" d="M3.7 2h4.6v4H3.7zm12 0h4.6v4h-4.6z"/>'),
  comet: svg('<circle cx="16" cy="8" r="4.5" fill="#fff3b0"/><path fill="none" stroke="#ffb13c" stroke-width="2.2" stroke-linecap="round" d="M11 9 3 17m9-5-6 9m9-8-2 8"/>'),
};

export type IconName = keyof typeof icons;
