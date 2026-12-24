import './style.css';
import { Game } from './app';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const game = new Game(app);
  // Lets the browser tests start at a chosen place. Not used by the game itself.
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { sleigh: game });
} catch (error) {
  console.error(error);
  app.innerHTML = `
    <main class="title no-graphics">
      <h1>Starlight Sleigh</h1>
      <p>This game needs WebGL 2, and this browser could not start it. Try a current version of Chrome, Firefox, Safari or Edge with hardware acceleration switched on.</p>
    </main>`;
}
