import './style.css';
import { Game } from './app';
import { QUALITY } from './render/stage';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const options = new URLSearchParams(location.search);
  const quality = options.get('quality') as keyof typeof QUALITY;
  const game = new Game(app, quality in QUALITY ? quality : undefined);
  // Lets the browser tests start at a chosen place. Not used by the game itself.
  if (options.has('test')) Object.assign(window, { sleigh: game });
} catch (error) {
  console.error(error);
  app.innerHTML = `
    <main class="title no-graphics">
      <h1>Starlight Sleigh</h1>
      <p>This game needs WebGL 2, and this browser could not start it. Try a current version of Chrome, Firefox, Safari or Edge with hardware acceleration switched on.</p>
    </main>`;
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Offline play is a bonus; without it the game works all the same.
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
