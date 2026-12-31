import { UI } from './ui.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Engine } from './engine.js';
import { Game } from './game.js';
import { store } from './store.js';

const ui = new UI(), hot = window.claude?.hot;

async function start(kept) {
  if (!Engine.supported()) { ui.trouble('This game draws in 3D and needs WebGL 2, which is switched off or missing in this browser. Try another browser or device.'); return; }
  const game = new Game({ ui, input: new Input(document.getElementById('stage'), ui), sound: new Sound(), store });
  hot?.snapshot?.(() => ({ save: game.mode === 'play' && game.engine ? game.snapshot() : null }));
  try { await game.load(kept?.save); } catch (err) { console.error(err); ui.trouble(/answered|fetch|network|load/i.test(String(err?.message)) ? 'The island could not be downloaded. Check your connection, then reload the page.' : 'Something went wrong while building the island. Reload the page to try again.'); }
}
if (hot?.ready) hot.ready(start); else start(hot?.data);
