// the real page with a game the test can hold on to; ?q= picks the quality, nothing is drawn unless asked
import { UI } from '/js/ui.js'; import { Input } from '/js/input.js'; import { Sound } from '/js/sound.js'; import { Engine } from '/js/engine.js'; import { Game } from '/js/game.js'; import { store } from '/js/store.js';
import { PLACES as PL } from '/js/content.js'; window.PL = PL;
const q = new URLSearchParams(location.search), ui = new UI(); if (q.get('q')) store.write('settings', { quality: q.get('q'), volume: .8, sens: 1, invert: false, calm: q.get('calm') === '1' });
const G = window.G = new Game({ ui, input: new Input(document.getElementById('stage'), ui), sound: new Sound(), store }); const loop = G.loop; if (!q.get('live')) { G.loop = () => {}; }
// run the game for some seconds without drawing; env and animals still move on
window.run = (secs, inp = {}, dt = 1 / 30, each) => { const real = G.input.read.bind(G.input), e = G.engine; G.input.read = () => ({ x: 0, y: 0, run: false, jump: false, zoom: 0, ...inp, look: inp.look ? [...inp.look] : [0, 0] }); for (let t = 0; t < secs; t += dt) { G.tick(dt); e.camera.updateMatrixWorld(); e.env.update(dt, e.camera); e.fauna.me = e.me; e.fauna.update(dt, e.me, e.env); if (each && each(t) === false) break; } G.input.read = real; };
window.draw = () => { G.tick(0); G.engine.frame(0); G.engine.frame(0); };
G.load().then(() => { window.ready = 1; }).catch(e => { console.error(e.stack); window.ready = 2; });
