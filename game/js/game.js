// The game itself: moves the player, notices what they find, and remembers it.
import * as THREE from '../lib/three.module.min.js';
import { loadWorld } from './data.js';
import { Engine, U } from './engine.js';
import { material } from './glsl.js';
import { Player } from './player.js';
import { MapView } from './map.js';
import { degrees } from './geo.js';
import { underWood } from './deadwood.js';
import { CAMPS, makeFind } from './build.js';
import { PLACES, WILDLIFE, FINDS, SKY, TOTAL, START } from './content.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const far = m => m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} metres` : `${(m / 1000).toFixed(1)} km`;
const clock = h => { const m = Math.round((((h % 24) + 24) % 24) * 12) * 5, H = Math.floor(m / 60) % 24, M = m % 60; return `${(H + 11) % 12 + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const LISTS = { places: PLACES, wildlife: WILDLIFE, finds: FINDS, sky: SKY }, FOV = 62;

export class Game {
  constructor({ ui, input, sound, store }) {
    Object.assign(this, { ui, input, sound, store }); this.settings = { quality: 'auto', volume: .8, sens: 1, invert: false, coords: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...store.read('settings', {}) };
    this.mode = 'load'; this.timers = {}; this.v = new THREE.Vector3(); this.fwd = new THREE.Vector3(); this.tt = 0; this.blank(); this.wire();
  }
  blank() { this.found = { places: {}, wildlife: {}, finds: {}, sky: {} }; this.camps = {}; this.photos = {}; this.album = []; this.told = {}; this.finished = false; this.shots = 0; }
  every(k, s, dt) { const t = (this.timers[k] ?? 0) - dt; this.timers[k] = t <= 0 ? s : t; return t <= 0; }
  get count() { return Object.values(this.found).reduce((n, o) => n + Object.keys(o).length, 0); }

  // ---------- starting up ----------
  async load(kept) {
    const { ui } = this; this.world = await loadWorld((f, l) => ui.progress(f * .7, l)); this.map = ui.map = new MapView(this.world);
    const s = this.settings, auto = s.quality === 'auto', name = auto ? s.measured || (ui.touch ? 'low' : 'medium') : s.quality;
    await this.graphics(name, (n, l) => ui.progress(.74 + n * .05, l)); if (auto && !s.measured) await this.measure(name);
    this.saved = kept || this.store.read('save', null); this.mode = 'title'; ui.progress(1, 'Ready'); this.engine.env.setTime(6.72); this.tick(0); this.engine.frame(0); ui.ready(this.saved); this.last = performance.now(); requestAnimationFrame(this.loop);
  }
  async graphics(name, report = () => { }) {
    const stage = document.getElementById('stage'), c = document.createElement('canvas'), old = this.engine; if (old) { this.engine = null; old.dispose(); } stage.replaceChildren(c);
    c.addEventListener('webglcontextlost', e => { if (this.engine?.canvas !== c) return; e.preventDefault(); this.save(); this.engine = null; this.ui.title(true); this.ui.trouble('The graphics stopped working. Your progress is saved. Reload the page to carry on.'); });
    const e = new Engine(c, name); let n = 0; await e.build(this.world, l => report(n++, l)); this.engine = e; e.calm = this.settings.calm; this.player = new Player(this.world, e); this.player.on.edge = () => this.player.flying ? this.tell('gust', 'The wind is strong out here. It carries you back toward the island.') : this.tell('edge', 'The current is strong out here. It carries you back toward the island.'); this.layFinds();
  }
  async measure(name) { // time a few frames to choose a level of detail this machine can keep up with
    const e = this.engine, gl = e.renderer.getContext(), px = new Uint8Array(4), t = []; e.env.setTime(6.72); this.drift(0);
    for (let i = 0; i < 9; i++) { const a = performance.now(); e.frame(.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 2) t.push(performance.now() - a); if (t.length > 1 && t.reduce((p, q) => p + q, 0) > 700) break; await new Promise(r => setTimeout(r)); }
    const ms = t.sort((a, b) => a - b)[t.length >> 1], next = name === 'medium' ? (ms < 8 ? 'high' : ms > 38 ? 'low' : name) : name === 'low' && ms < 7 ? 'medium' : name;
    this.settings.measured = next; this.store.write('settings', this.settings); if (next !== name) { this.ui.progress(.95, 'Adjusting the detail'); await this.graphics(next); }
  }

  begin(saved) {
    this.sound.start(); if (this.sound.ctx?.state === 'suspended') for (const g of ['pointerdown', 'keydown']) addEventListener(g, () => this.sound.start(), { once: true }); // started from a gamepad
    this.sound.setVolume(this.settings.volume); this.input.capture(); this.input.sens = this.settings.sens; this.input.invert = this.settings.invert;
    return this.ui.veil(true).then(() => {
      this.ui.title(false); if (saved) this.restore(saved); else this.fresh(); this.mode = 'play'; this.paused = false; this.input.enabled = true; this.timers = {}; this.tick(0); this.ui.veil(false);
      const env = this.engine.env; if (saved) this.ui.banner(`Day ${env.day}, ${env.clock()}`, `${this.count} of ${TOTAL} in your journal`); else { this.ui.banner('Good morning', 'It is the middle of May. Home Bay is through the gap ahead.', 7); setTimeout(() => this.tell('paddle', 'W to paddle, A and D to turn. Move the mouse to look around.', 'Your left thumb paddles and steers. Your right thumb looks around.', 10), 7600); }
    });
  }
  fresh() {
    this.blank(); this.map.clear(); const e = this.engine, p = this.player; e.env.day = 1; e.env.setTime(START.hours); Object.assign(p.kayak, { x: START.x, z: START.z, yaw: START.yaw, v: 0, y: 0 }); p.boat = true; p.flying = false; p.yaw = START.yaw + Math.PI / 2; p.pitch = .02; p.travelled = 0; p.p.set(START.x, 0, START.z); this.store.drop('photos'); this.save();
  }
  snapshot() {
    const p = this.player, k = p.kayak, env = this.engine.env, r = v => Math.round(v * 100) / 100;
    return { v: 1, day: env.day, hours: r(env.hours), x: r(p.p.x), z: r(p.p.z), yaw: r(p.yaw), boat: p.boat, fly: p.flying ? r(p.p.y) : 0, kayak: [r(k.x), r(k.z), r(k.yaw)], found: this.found, camps: this.camps, told: this.told, map: this.map.save(), pin: this.map.pin, points: this.map.points, travelled: Math.round(p.travelled), shots: this.shots, finished: this.finished };
  }
  restore(s) {
    this.blank(); const e = this.engine, p = this.player; for (const k in this.found) Object.assign(this.found[k], s.found?.[k]); Object.assign(this.camps, s.camps); Object.assign(this.told, s.told); this.finished = !!s.finished; this.shots = s.shots || 0; const ph = this.store.read('photos', {}); this.photos = ph.best || {}; this.album = ph.album || [];
    e.env.day = s.day || 1; e.env.setTime(s.hours ?? 7); e.env.update(0, e.camera); [p.kayak.x, p.kayak.z, p.kayak.yaw] = s.kayak || [START.x, START.z, START.yaw]; p.kayak.y = p.kayak.v = 0; p.travelled = s.travelled || 0; if (s.boat) { p.boat = true; p.p.set(p.kayak.x, 0, p.kayak.z); p.yaw = s.yaw; p.flying = false; } else { p.moveTo(s.x, s.z, s.yaw); if (s.fly) { p.takeOff(); p.v.set(0, 0, 0); p.p.y = s.fly; } }
    this.map.clear(); this.map.load(s.map || ''); this.map.pin = s.pin || null; this.map.points = (s.points || []).map(q => ({ ...q })); for (const q of PLACES) if (this.found.places[q.id] !== undefined) this.unveil(q);
  }
  save() { if (this.mode !== 'play' || !this.engine) return; const ok = this.store.write('save', this.snapshot()); if (!ok && !this.warned) { this.warned = true; this.ui.note('Progress can’t be saved', 'This browser window does not allow it. Everything else works.'); } }
  savePhotos() { while (!this.store.write('photos', { best: this.photos, album: this.album }) && this.album.length) this.album.shift(); }

  // ---------- small things to find ----------
  layFinds() {
    const w = this.world, e = this.engine; this.things = FINDS.map(f => {
      let [x, z] = f.fixed ? [f.x, f.z] : this.lieDown(f); const y = w.ground(x, z), t = { f, x, z, y: f.fixed ? y + .5 : y };
      if (!f.fixed) { const m = makeFind(f.id), n = w.normal(x, z, .3); m.position.set(x, y + (f.id === 'daffodil' ? -.02 : .005), z); if (f.id !== 'daffodil') m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n.x, n.y, n.z)); m.scale.setScalar(f.scale || 1); e.scene.add(m); t.mesh = m; if (f.id !== 'daffodil') e.ground.clearing(x, z, f.id === 'antler' ? .9 : .6); } return t;
    });
    // a brief glint, like sun on a wet shell, so they can be noticed at all
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = this.glintA = new THREE.InstancedBufferAttribute(new Float32Array(this.things.length * 4), 4); g.setAttribute('iA', A); g.instanceCount = this.things.length;
    const m = new THREE.Mesh(g, material({ transparent: true, depthWrite: false, blend: { blending: THREE.AdditiveBlending }, vert: `attribute vec4 iA;varying vec2 vQ;varying float vK;void main(){vQ=position.xy;float d=distance(uCam,iA.xyz),t=pow(max(0.,sin(uTime*1.9+iA.x)),14.)+.5*pow(max(0.,sin(uTime*2.7+iA.z)),30.);vK=t*smoothstep(24.,12.,d)*smoothstep(1.2,2.2,d)*step(uSea-iA.y,.45)*iA.w;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 p=iA.xyz+vec3(0.,.16,0.)+normalize(uCam-iA.xyz)*.35+(r*position.x+u*position.y)*(.05+d*.012);gl_Position=vK<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`, frag: 'varying vec2 vQ;varying float vK;void main(){vec2 q=abs(vQ);float r=length(q),s=max(0.,1.-r)*(.012/(q.x*q.y*2.+.012))*.8+pow(max(0.,1.-r*1.6),4.)*1.4;gl_FragColor=vec4(vec3(1.,.95,.82)*s*vK,1.);}' })); m.frustumCulled = false; m.renderOrder = 20; e.scene.add(m); this.glints();
  }
  glints() { this.things.forEach((t, i) => this.glintA.array.set([t.x, t.y, t.z, this.found.finds[t.f.id] === undefined && !t.f.fixed ? 1 : 0], i * 4)); this.glintA.needsUpdate = true; }
  lieDown(f) { // the nearest sensible spot: right height above the sea, not too steep, clear of trunks and boulders
    const w = this.world, T = w.trees, R = w.rocks, [lo, hi] = f.band || [1.95, 999]; for (const steep of [.45, .8, 1.6]) for (let r = 0; r < 26; r += .6) for (let i = 0, n = r ? Math.ceil(r * 5) : 1; i < n; i++) { const a = i / n * 6.2832, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, g = w.ground(x, z); if (g < lo || g > hi || w.slope(x, z, .5) > steep) continue; let ok = true; w.near(T, x, z, 2, (k, dx, dz) => { if (T.h[k] > 1 && Math.hypot(dx, dz) < T.trunk[k] + .55) ok = false; }); w.near(R, x, z, 2.5, (k, dx, dz) => { if (Math.hypot(dx, dz) < R.size[k] * .8 + .3) ok = false; }); if (f.id !== 'float') w.near(w.logs, x, z, 5, (k, dx, dz) => { const c = Math.cos(w.logs.ang[k]), s = Math.sin(w.logs.ang[k]); if (Math.abs(dx * c + dz * s) < w.logs.len[k] / 2 + .3 && Math.abs(-dx * s + dz * c) < .7) ok = false; }); if (underWood(w, x, z)) ok = false; if (ok) return [x, z]; } return [f.x, f.z];
  }
  look(t) { // bend down to it
    const f = t.f, cam = this.engine.camera, fresh = this.found.finds[f.id] === undefined, d = f.size ?? .62; if (!f.fixed) { const dx = cam.position.x - t.x, dz = cam.position.z - t.z, l = Math.hypot(dx, dz) || 1, eye = new THREE.Vector3(t.x + dx / l * d * .82, t.y + d * .72, t.z + dz / l * d * .82); eye.y = Math.max(eye.y, this.world.ground(eye.x, eye.z) + .22, this.engine.env.sea + .2); this.closeUp = { eye, at: new THREE.Vector3(t.x, t.y + (f.rise || .02), t.z), t: 0 }; } else this.closeUp = { t: 0 };
    this.input.enabled = false; this.input.release(); this.ui.use(null); this.ui.tip(null); this.ui.dim(true); this.ui.card(f); if (fresh) this.discover('finds', f.id); this.glints();
  }
  leave() { if (!this.closeUp || this.closeUp.out) return; this.closeUp.out = true; this.ui.card(null); this.ui.dim(false); this.input.enabled = true; this.input.capture(); this.tellJournal(); }
  bend(dt) {
    const c = this.closeUp, cam = this.engine.camera; c.t = clamp(c.t + (this.settings.calm ? 9 : c.out ? -dt * 2.4 : dt * 1.5) * (this.settings.calm && c.out ? -1 : 1), 0, 1); if (c.out && c.t <= 0) { this.closeUp = null; return; } if (!c.eye) return;
    const s = ease(c.t), q = cam.quaternion.clone(), wide = innerWidth > 640; cam.position.lerp(c.eye, s); const p = cam.position.clone(); cam.position.copy(c.eye); cam.lookAt(c.at); cam.rotateY(wide ? -.20 : 0); cam.rotateX(wide ? 0 : -.16); const to = cam.quaternion.clone(); cam.position.copy(p); cam.quaternion.copy(q).slerp(to, s);
  }

  // ---------- discoveries ----------
  discover(kind, id) { if (this.found[kind][id] !== undefined) return false; this.found[kind][id] = Math.round(this.engine.env.absHours * 100) / 100; this.sound.chime(kind === 'places' || kind === 'sky'); if (this.count >= TOTAL && !this.finished) { this.finished = true; this.finale = 9; } this.save(); return true; }
  unveil(q) { this.map.reveal(q.x, q.z, q.summit ? 980 : Math.min(420, q.r + 130)); }
  near(q) { const p = this.player, d = Math.hypot(p.p.x - q.x, p.p.z - q.z); return d < q.r && !p.high && !((q.land || q.summit) && (p.boat || p.swimming || this.world.ground(p.p.x, p.p.z) < this.engine.env.sea)) && (!q.where || q.where(p.p.x, p.p.z)); }
  tell(key, keys, touch = keys, secs = 9) { if (this.told[key]) return; this.told[key] = 1; this.ui.tip(this.ui.touch ? touch : keys, secs); }
  tellJournal() { this.tell('journal', 'J opens your journal, with hints for what is still out there. M opens the map.', 'Your journal is at the top right, with hints for what is still out there. The map is beside it.', 9); }

  notice(dt) {
    const p = this.player, env = this.engine.env, x = p.p.x, z = p.p.z; this.quiet = (this.quiet ?? 0) - dt;
    if (this.every('place', .35, dt)) {
      this.map.reveal(x, z, 170); if (this.quiet < 0 && !this.shooting && !this.closeUp && !this.lapse) for (const q of PLACES) if (this.found.places[q.id] === undefined && this.near(q)) { this.discover('places', q.id); this.unveil(q); this.ui.banner(q.name, q.line); this.quiet = 6.5; break; }
      if (this.quiet < 3) for (const c of CAMPS) if (!this.camps[c.id] && !p.boat && !p.high && !this.shooting && Math.hypot(c.x - x, c.z - z) < 24) { this.camps[c.id] = 1; this.ui.note(c.name, 'Rest here to pass the time. You can also walk back to it from the map.'); this.save(); }
      if (!p.boat) this.told.paddle = 1; const Q = this.quiet < 1.5;
      if (Q && p.boat && this.target) this.tell('ashore', 'Press E to step ashore. The kayak will wait here.', 'Tap the button to step ashore. The kayak will wait here.');
      else if (Q && !p.boat && (this.dry ??= p.travelled) + 14 < p.travelled && !this.told.run) this.tell('run', 'Hold Shift to run. Tides move about two metres here, so the beaches keep changing.', 'Push your thumb further to run. Tides move about two metres here, so the beaches keep changing.');
      else if (Q && p.swimming) this.tell('swim', 'You can swim, but it is slow and cold. The kayak is faster.');
      else if (Q && !this.told.camera && this.engine.fauna.list.some(a => a.d < 55 && a.sp !== 'orca' && a.state !== 'hide' && a.y > env.sea - .9)) this.tell('camera', 'There is an animal nearby. Press C to raise the camera, and walk slowly.', 'There is an animal nearby. Tap the camera button, and walk slowly.');
      else if (Q && env.sunAlt < -9 && !p.boat) this.tell('night', 'F turns on your headlamp. On a clear night, look up and hold still.', 'The lamp button lights your way. On a clear night, look up and hold still.');
    }
    if (this.finale > 0 && !this.ui.open && !this.closeUp && !this.shooting && (this.finale -= dt) <= 0) { const n = Object.keys(this.photos).length + this.album.length; this.ui.end(`Every place, animal, small thing and constellation is in your journal. It took ${env.day === 1 ? 'one day' : `${env.day} days`} and ${far(p.travelled)} of walking and paddling${n ? `, and you took ${this.shots} photos` : ''}.`); }
    if (this.every('save', 15, dt)) this.save();
  }

  // what the action button would do right now
  aim() {
    const p = this.player, e = this.engine, env = e.env, x = p.p.x, z = p.p.z; let t = null;
    if (this.closeUp || this.lapse || this.shooting || p.high) { this.target = null; this.ui.use(null); return; }
    if (p.boat) { if (Math.abs(p.kayak.v) < 4 && p.shore(env)) t = ['Step ashore', () => { if (p.land(env)) { this.sound.step('gravel', 1); this.sound.splash(.35); this.told.ashore = 1; this.save(); } }]; }
    else {
      let bd = 1e9; e.camera.getWorldDirection(this.fwd); for (const g of this.things) { const dx = g.x - x, dz = g.z - z, d = Math.hypot(dx, dz), R = g.f.fixed ? 3.4 : g.f.id === 'daffodil' ? 3.2 : 2.5; if (d > R || d > bd || env.sea - g.y > .5) continue; if (d > .8 && (dx * this.fwd.x + dz * this.fwd.z) / d < .35 * Math.hypot(this.fwd.x, this.fwd.z)) continue; bd = d; t = [this.found.finds[g.f.id] === undefined ? 'Look closer' : `Look at the ${g.f.name.toLowerCase().replace('douglas', 'Douglas')} again`, () => this.look(g)]; }
      const k = Math.hypot(p.kayak.x - x, p.kayak.z - z); if (!t && k < 4.2) t = ['Get in the kayak', () => { const r = p.board(env); if (r < 0) this.ui.tip('The water is too far away. Wait for the tide to come back.'); else { this.sound.splash(.5); if (r > 3) this.ui.tip(`You carry the kayak ${far(r)} down to the water.`, 5); this.save(); } }];
      if (!t) for (const c of e.built.campAt) if (Math.hypot(c.x - x, c.z - z) < 4.4 || Math.hypot(c.fire.x - x, c.fire.z - z) < 3) t = ['Rest at this camp', () => this.rest(c)];
    }
    this.target = t; this.ui.use(t && t[0]);
  }

  // ---------- resting and travelling ----------
  rest(c) {
    const env = this.engine.env, now = env.absHours, day = Math.floor(now / 24), at = (label, h) => { let to = day * 24 + h; while (to < now + .6) to += 24; return { label, to, camp: c, when: `${clock(h)}${Math.floor(to / 24) > day ? ', tomorrow' : ''}` }; };
    this.ui.rest(`It is ${env.clock()} on day ${env.day}. Sleep, or sit and watch the light change until:`, [at('Dawn', 5.2), at('Midday', 13), at('Dusk', 20.7), at('Night, for the stars', 23.2), at('The next low tide', env.tideInfo().nextLow)].sort((a, b) => a.to - b.to));
  }
  async until(o) {
    const e = this.engine, env = e.env, p = this.player, c = o.camp, f = c.fire, end = () => { this.lapse = null; p.sitting = 0; this.input.enabled = true; this.ui.dim(false); const h = env.hours; this.ui.banner(`Day ${env.day}, ${env.clock()}`, env.tideInfo().low ? 'The tide is out' : h < 4.5 || h > 21.8 ? 'The stars are out' : h < 7 ? 'First light' : h > 19.5 ? 'The light is going' : ''); this.lampOn = false; this.save(); };
    let best = 0, low = 1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; let s = 0; for (const r of [14, 30, 60, 110]) s += Math.max(this.world.ground(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r), env.sea) + this.world.cover(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r).canopy * 9; if (s < low) { low = s; best = a; } } // face the open water
    p.moveTo(f.x - Math.cos(best) * 2.3, f.z - Math.sin(best) * 2.3, best + Math.PI / 2); p.pitch = .10; p.sitting = .72; this.input.enabled = false; this.ui.use(null); this.ui.dim(true); const H = o.to % 24; this.campfire = H > 18.5 || H < 6.5 || env.hours > 18.5 || o.to - env.absHours > 9 ? c : null; e.built.lightFire(this.campfire);
    if (this.settings.calm) { await this.ui.veil(true); env.day = Math.floor(o.to / 24) + 1; env.setTime(o.to % 24); this.ui.veil(false); end(); } else this.lapse = { from: env.absHours, to: o.to, t: 0, secs: clamp(3 + (o.to - env.absHours) * .45, 4, 9), end };
  }
  pass(dt) { const L = this.lapse, env = this.engine.env; L.t = Math.min(1, L.t + dt / L.secs); const a = lerp(L.from, L.to, ease(L.t)); env.day = Math.floor(a / 24) + 1; env.hours = a % 24; env.lutAge = 9; if (L.t >= 1) L.end(); }
  ashoreElsewhere() { const p = this.player; return ['bull', 'paul', 'circle'].some(id => { const q = PLACES.find(a => a.id === id); return Math.hypot(p.p.x - q.x, p.p.z - q.z) < q.r + 90; }); }
  trip(s) { const p = this.player, d = Math.hypot(p.p.x - s.wx, p.p.z - s.wz), mins = Math.max(5, Math.round(d * 1.3 / 55 / 5) * 5); if (d < 30) return { text: 'You are here.' }; if (p.boat) return { text: `${far(d)} away. Step ashore first if you want to walk there.` }; if (s.kind === 'camp' && this.ashoreElsewhere()) return { text: 'Across the water. You need the kayak to get there.' }; return { text: `${far(d)} away, about ${mins} minutes on foot.`, button: 'Walk there' }; }
  async walk(s) {
    const p = this.player, env = this.engine.env, d = Math.hypot(p.p.x - s.wx, p.p.z - s.wz); this.input.enabled = false; await this.ui.veil(true); env.setTime(env.hours + d * 1.3 / 3300); env.update(0, this.engine.camera);
    if (s.kind === 'kayak') { const q = p.shore(env); if (q) p.moveTo(q[0], q[1], Math.atan2(p.kayak.x - q[0], -(p.kayak.z - q[1]))); else p.board(env); } else { const c = this.engine.built.campAt.find(a => a.id === s.c.id), dx = c.fire.x - c.x, dz = c.fire.z - c.z; p.moveTo(c.fire.x + dx * .6, c.fire.z + dz * .6, Math.atan2(-dx, dz)); }
    this.input.enabled = true; this.tick(0); this.ui.veil(false); this.save();
  }

  async teleport(q) {
    if (this.moving) return; this.moving = true; const p = this.player, env = this.engine.env; this.input.enabled = false; await this.ui.veil(true); const was = p.boat, how = p.arrive(q.x, q.z, env); this.settle(); if (how === 'kayak' && !was) this.ui.tip('This spot is on the water, so your kayak came with you.', 6);
  }
  settle() { this.input.enabled = true; this.timers = {}; this.tick(0); this.ui.veil(false); this.moving = false; this.save(); }
  async fly() {
    const p = this.player; if (this.closeUp || this.lapse || this.moving) return; this.sound.tick();
    if (!p.flying) { p.takeOff(); this.tell('fly', 'You fly where you look. Space goes up, Q goes down, and Shift is faster. Double-tap Shift again to land.', 'You fly where you look. Push your thumb further to go faster. Tap the wings again to land.'); return; }
    if (!this.settings.calm || p.height < 6) { p.drop(); return; }
    this.moving = true; this.input.enabled = false; await this.ui.veil(true); p.moveTo(p.p.x, p.p.z, p.yaw); this.settle(); // less motion: no long fall
  }

  // ---------- camera ----------
  raise(on) { if (this.mode !== 'play' || this.closeUp || this.lapse || on === this.shooting) return; this.shooting = on; this.told.camera = 1; this.zoomTo = 40; this.ui.finder(on); this.sound.tick(); if (on) this.box = this.ui.frame(); else this.subject = null; }
  hidden = (c, x, y, z, d) => { const w = this.world, n = Math.min(60, Math.ceil(d / 2.5)); let leaf = 0; for (let i = 1; i < n; i++) { const t = i / n, X = lerp(c.x, x, t), Z = lerp(c.z, z, t), Y = lerp(c.y, y, t), g = w.ground(X, Z); if (g > Y + .2) return true; if (Y < g + 9 && w.cover(X, Z).canopy > .55) leaf += d / n;
    let trunk = false; w.near(w.trees, X, Z, 2, (k, dx, dz) => { const T = w.trees, up = (Y - T.y[k]) / T.h[k], ux = (x - c.x) / d, uz = (z - c.z) / d; if (up < 1 && Math.abs(dx * uz - dz * ux) < T.trunk[k] * (1 - up) * .9 && Math.hypot(T.x[k] - x, T.z[k] - z) > .8) trunk = true; }); if (trunk) return true; } return leaf > 55; };
  viewfinder(dt) {
    if (!this.every('subject', .14, dt)) return; const e = this.engine, s = this.subject = e.fauna.inFrame(e.camera, e.frustum, this.hidden)[0]; if (!s) { this.ui.subject('', ''); return; }
    const known = this.found.wildlife[s.sp] !== undefined; this.ui.subject(s.name, s.size < .06 ? 'Too far away. Zoom in or get closer' : known ? `${far(s.d)} away`.replace(/^10 metres/, 'A few metres') : 'New for your journal');
  }
  capture(w = 480) { const e = this.engine, src = e.canvas, [fw, fh] = this.box, sw = src.width * fw, sh = src.height * fh, c = document.createElement('canvas'); c.width = w; c.height = Math.round(w / 1.5); e.frame(0); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .76); }
  whereabouts() { const p = this.player; let best = null, bd = 1e9; for (const q of PLACES) if (this.found.places[q.id] !== undefined) { const d = Math.hypot(q.x - p.p.x, q.z - p.p.z) - q.r; if (d < bd) { bd = d; best = q; } } return best && bd < 60 ? best.name : best && bd < 420 ? `Near ${best.name.replace(/^The /, 'the ')}` : p.boat ? 'On the water' : 'Jedediah Island'; }
  when(abs) { return `Day ${Math.floor(abs / 24) + 1}, ${clock(abs % 24)}`; }
  shoot() {
    if (!this.shooting || (this.cool ?? 0) > 0) return; this.cool = .5; const e = this.engine; e.fauna.me = e.me; const s = e.fauna.inFrame(e.camera, e.frustum, this.hidden)[0], img = this.capture(), ok = s && s.size >= .06; this.sound.shutter(); this.ui.flash(); this.shots++;
    const shot = { img, what: ok ? s.name : '', where: this.whereabouts(), when: this.when(e.env.absHours) }; this.album.push(shot); while (this.album.length > 24) this.album.shift();
    if (ok) { const old = this.photos[s.sp]; if (!old || s.size > old.size * .9) this.photos[s.sp] = { img, size: Math.min(.7, s.size) }; const w = WILDLIFE.find(q => q.id === s.sp); if (this.discover('wildlife', s.sp)) this.ui.note(w.name, `${w.line}. ${Object.keys(this.found.wildlife).length} of ${WILDLIFE.length} animals`, img); else this.ui.note(w.name, 'Photo added', img); } else this.ui.note(s ? 'Too far away' : 'Photo added', s ? 'It is in your photos, but not clear enough for the journal' : shot.where, img); this.savePhotos();
  }

  // ---------- night sky ----------
  stars(dt) {
    const e = this.engine, env = e.env, p = this.player, dark = env.sunAlt < -9 && env.cloud < .66 && !this.closeUp && !this.shooting; let best = null, bd = .27; if (!dark && !this.wasDark) return; this.wasDark = dark; e.camera.getWorldDirection(this.fwd);
    if (dark) for (const s of SKY) { const d = e.sky.figureDir(s.id, this.v), a = Math.acos(clamp(d.dot(this.fwd), -1, 1)); if (d.y > .16 && a < bd) { bd = a; best = s; } }
    if (best && this.leafy(best)) { if (p.pitch > .45) this.tell('open', 'Branches hide the stars here. Try a beach or the meadow.'); best = null; }
    if (best !== this.star) { this.star = best; this.gaze = 0; if (best && this.found.sky[best.id] !== undefined) this.ui.tip(best.name, 3); } const known = best && this.found.sky[best.id] !== undefined; if (best && !known) { this.gaze = clamp(this.gaze + (this.turning < .5 && p.speed < 1.5 ? dt / 1.7 : -dt), 0, 1); if (this.gaze >= 1) { this.discover('sky', best.id); this.ui.banner(best.name, best.text, 7.5); this.quiet = 8; } }
    for (const s of SKY) { const f = e.sky.figures[s.id], to = s === best ? (known ? 1 : this.gaze * .8) : 0; f.show.value = lerp(f.show.value, to, Math.min(1, dt * 2.4)); }
  }

  leafy(s) { if (this.player.height > 30) return false; const p = this.player.p, d = this.engine.sky.figureDir(s.id, this.v), y = Math.max(d.y, .2), w = this.world, at = h => w.cover(p.x + d.x / y * h, p.z + d.z / y * h).canopy; return (at(4) + at(9) + at(16)) / 3 > .72; }

  // ---------- one step ----------
  drift(dt) { this.tt += this.settings.calm ? 0 : dt; const c = this.engine.camera, a = Math.sin(this.tt * .035); this.engine.setFov(48); c.position.set(742 - 26 * a, 9.5 + 1.2 * Math.sin(this.tt * .05), 398 + 34 * a); c.rotation.order = 'YXZ'; c.lookAt(330 + 24 * a, 34, 250); this.engine.env.adapt = 1; }
  tick(dt) {
    const { engine: e, player: p, input, ui } = this, env = e.env; if (this.mode !== 'play') { this.drift(dt); return; }
    const inp = input.read(dt), z = e.fov / FOV, busy = this.closeUp || this.lapse; this.turning = lerp(this.turning ?? 0, Math.hypot(...inp.look) / Math.max(dt, .004), Math.min(1, dt * 6)); if (busy) { inp.x = inp.y = 0; inp.look = [0, 0]; inp.jump = inp.down = inp.run = false; }
    if (this.shooting) { inp.look = [inp.look[0] * z, inp.look[1] * z]; if (!p.boat) { inp.x *= .45; inp.y *= .45; } inp.run = inp.jump = inp.down = false; if (inp.zoom) this.zoomTo = clamp(this.zoomTo * Math.exp(inp.zoom * .13), 7, FOV); } const want = this.shooting ? this.zoomTo : FOV; if (Math.abs(e.fov - want) > .02) e.setFov(this.settings.calm || dt === 0 ? want : lerp(e.fov, want, Math.min(1, dt * 9))); this.cool = (this.cool ?? 0) - dt;
    if (this.lapse) this.pass(dt); p.update(dt, inp, env); Object.assign(e.me, { x: p.p.x, z: p.p.z, speed: p.speed, boat: p.boat, up: p.height }); if (this.closeUp) this.bend(dt);
    if (p.flying !== this.aloft) ui.flying(this.aloft = p.flying); for (const v of p.events) this.heard(v); p.events.length = 0; this.light(); this.hear(dt); this.notice(dt); this.stars(dt); if (this.every('aim', .12, dt)) this.aim(); if (this.shooting) this.viewfinder(dt); this.readouts(dt);
  }
  light() {
    const c = this.engine.camera, B = this.engine.built, p = this.player.p; if (this.campfire && Math.hypot(this.campfire.x - p.x, this.campfire.z - p.z) > 70) { this.campfire = null; B.lightFire(null); } if (this.campfire) { U.uLampCol.value.set(1, .62, .28); return; }
    if (this.lampOn) { c.getWorldDirection(this.fwd); U.uLamp.value.set(c.position.x + this.fwd.x * 1.2, c.position.y + .25, c.position.z + this.fwd.z * 1.2, 1.5); U.uLampCol.value.set(1, .9, .74); } else U.uLamp.value.w = 0;
  }
  heard([k, a, b]) { const s = this.sound; if (k === 'step') s.step(a, b); else if (k === 'land') s.step(a, 1.6); else if (k === 'paddle') s.paddle(a); else if (k === 'scrape') { if (!((this.scr ?? 0) > performance.now() - 900)) { this.scr = performance.now(); s.scrape(); } } else if (k === 'swim') s.splash(.3); }
  hear(dt) {
    const e = this.engine, s = this.sound, p = this.player, env = e.env, c = Math.cos(p.yaw), q = Math.sin(p.yaw); if (!s.ready) return; for (const [k, a] of e.fauna.calls) { const dx = a.x - p.p.x, dz = a.z - p.p.z, d = Math.hypot(dx, dz) || 1; s.call(k, (dx * c + dz * q) / d * .85, d); } e.fauna.calls.length = 0;
    const v = this.world.cover(p.p.x, p.p.z); if (this.every('bed', .25, dt)) { const low = 1 / (1 + p.height / 40); let near = 90; for (const r of [2, 8, 18, 36, 64]) { for (let i = 0; i < 8; i++) { const a = i * .785, g = this.world.ground(p.p.x + Math.cos(a) * r, p.p.z + Math.sin(a) * r); if (p.boat ? g > env.sea : g < env.sea) { near = r; break; } } if (near < 90) break; } s.ambience({ shore: Math.max(p.boat ? .30 : 0, 1 / (1 + near * near / 420)) * (near > 80 && !p.boat ? .25 : 1) * low, wind: env.wind, canopy: v.canopy * low, height: Math.max(0, p.p.y), t: env.t, fire: this.campfire ? clamp(1 - Math.hypot(this.campfire.x - p.p.x, this.campfire.z - p.p.z) / 16, 0, 1) : 0 }); }
    s.update(dt, { hours: env.hours, canopy: v.canopy, wet: v.meadow > .3 && v.lush > .42, sea: p.boat });
  }
  readouts(dt) {
    const p = this.player, env = this.engine.env, ui = this.ui; if (this.every('clock', .5, dt)) { const t = env.tideInfo(); ui.time(env.clock(), t.low ? `Low tide, ${t.rising ? 'rising' : 'falling'}` : t.rising ? (t.high ? 'High tide' : 'Tide rising') : `Tide falling, low at ${clock(t.nextLow)}`); ui.lamp(env.sunAlt < -4, !!this.lampOn); }
    if (this.settings.coords && this.every('coords', .25, dt)) ui.coords(degrees(p.p.x, p.p.z));
    if (!this.every('compass', .033, dt)) return; const m = [], to = (x, z) => Math.atan2(x - p.p.x, -(z - p.p.z)); for (const q of PLACES) if (this.found.places[q.id] === undefined) { const d = Math.hypot(q.x - p.p.x, q.z - p.p.z); if (d < 450) m.push({ kind: 'place', dir: to(q.x, q.z), near: 1 - d / 450 }); }
    for (const q of this.map.points) m.push({ kind: 'point', dir: to(q.x, q.z) }); if (this.map.pin) m.push({ kind: 'pin', dir: to(this.map.pin.x, this.map.pin.z) }); if (!p.boat && Math.hypot(p.kayak.x - p.p.x, p.kayak.z - p.p.z) > 6) m.push({ kind: 'kayak', dir: to(p.kayak.x, p.kayak.z) }); ui.compass(p.yaw, m);
  }

  loop = now => {
    requestAnimationFrame(this.loop); const ms = now - this.last; this.last = now; if (this.engine && !document.hidden) this.input.pads(); if (!this.engine || this.paused || document.hidden || this.building) return; const dt = clamp(ms / 1000, .001, .1); this.tick(dt); this.engine.frame(dt); this.pace(ms, now);
  };
  pace(ms, now) { // keep things smooth by drawing fewer pixels when the graphics card is behind
    if (ms > 400 || ms < 1) return; const e = this.engine; this.ft = lerp(this.ft ?? ms, ms, .06); if (now - (this.paced ?? 0) < 1600) return; this.paced = now; const cap = this.cap ?? 1;
    if (this.ft > 25 && e.scale > .52) { if (now - (this.raised ?? -1e9) < 6000) this.cap = Math.max(.5, e.scale * .9); e.scale = Math.max(.5, e.scale * (this.ft > 40 ? .74 : .88)); e.resize(); this.lowered = now; this.slow = 0; } else if (this.ft < 18.5 && e.scale < cap - .01 && now - (this.lowered ?? 0) > 9000) { e.scale = Math.min(cap, e.scale * 1.1); e.resize(); this.raised = now; }
    else if (this.ft > 42 && e.scale <= .52 && this.settings.quality === 'auto' && e.name !== 'low' && this.mode === 'play' && ++this.slow > 4) { this.settings.measured = 'low'; this.store.write('settings', this.settings); this.rebuild('low'); }
  }
  async rebuild(name) { if (this.building) return; const s = this.mode === 'play' ? this.snapshot() : null, ph = { best: this.photos, album: this.album }; this.building = true; await this.ui.veil(true); await this.graphics(name); this.cap = 1; this.ft = undefined; this.slow = 0; if (s) { this.restore(s); this.photos = ph.best; this.album = ph.album; this.glints(); } else this.engine.env.setTime(6.72); this.tick(0); this.engine.frame(0); this.building = false; this.last = performance.now(); this.ui.veil(false); }

  // ---------- buttons and keys ----------
  wire() {
    const { ui, input } = this, S = this.settings, on = ui.on, play = f => (...a) => { if (this.mode === 'play' && !this.paused) f(...a); };
    on.play = () => { if (this.mode === 'title') { this.mode = 'starting'; this.begin(this.saved); } }; on.again = () => { ui.show('menu'); document.getElementById('danger').hidden = false; document.getElementById('sure').hidden = false; document.getElementById('reset-no').focus(); };
    on.reset = () => { this.store.drop('save'); this.store.drop('photos'); ui.back = null; ui.close(); this.mode = 'starting'; this.begin(null); }; on.resume = () => ui.close();
    on.open = id => { this.paused = this.mode === 'play'; input.enabled = false; input.release(); if (this.shooting) this.raise(false); if (id === 'journal' || id === 'map') this.sound.page(); this.save(); }; on.close = was => { if (this.mode !== 'play') return; this.paused = false; this.last = performance.now(); if (!this.closeUp) { input.enabled = true; input.capture(); } if (was === 'journal') this.told.journal = 1; };
    on.use = play(() => this.target?.[1]()); on.camera = play(() => this.raise(!this.shooting)); on.shoot = play(() => this.shoot()); on.zoom = play(v => { this.zoomTo = clamp(this.zoomTo * Math.exp(v * .13), 7, FOV); }); on.lamp = play(() => { this.lampOn = !this.lampOn; this.sound.tick(); }); on.fly = play(() => this.fly()); on.teleport = q => this.teleport(q); on.leave = () => this.leave(); on.tick = () => this.sound.tick();
    on.rest = o => this.until(o); on.trip = s => this.trip(s); on.walk = s => this.walk(s); on.away = q => far(Math.hypot(q.x - this.player.p.x, q.z - this.player.p.z)); on.pin = () => this.save();
    on.state = () => { const p = this.player; return { player: p.p, yaw: p.yaw, boat: p.boat, kayak: p.kayak, found: this.found.places, camps: this.camps }; }; on.book = () => ({ found: this.found, photos: this.photos, album: this.album, when: a => this.when(a) });
    for (const k of ['quality', 'volume', 'sens', 'invert', 'calm', 'coords']) ui.set[k](S[k]);
    on.setting = (k, v) => { S[k] = v; if (k === 'volume') { this.sound.setVolume(v); this.sound.tick(); } if (k === 'sens' || k === 'invert') input[k] = v; if (k === 'coords') ui.coords(v && this.player ? degrees(this.player.p.x, this.player.p.z) : ''); if (k === 'calm' && this.engine) this.engine.calm = v; if (k === 'quality') { S.measured = undefined; this.rebuild(v === 'auto' ? (ui.touch ? 'low' : 'medium') : v); } this.store.write('settings', S); };
    Object.assign(input.on, { use: on.use, click: play(() => this.shooting ? this.shoot() : this.target?.[1]()), tap: play(() => { if (!this.shooting) this.target?.[1](); }), camera: play(v => this.raise(v ?? !this.shooting)), map: play(() => { if (!this.closeUp && !this.lapse) ui.show('map'); }), points: play(() => { if (!this.closeUp && !this.lapse) ui.show('points'); }), journal: play(() => { if (!this.closeUp && !this.lapse) ui.show('journal'); }), pause: play(() => { if (this.shooting) this.raise(false); else ui.show('menu'); }), unlock: play(() => { if (this.shooting) this.raise(false); ui.show('menu'); }), back: () => this.leave(), lamp: on.lamp, fly: on.fly, help: play(() => ui.show('menu')) });
    addEventListener('resize', () => { if (!this.engine) return; this.engine.resize(); if (this.shooting) this.box = ui.frame(); if (this.paused || this.mode === 'title') this.engine.frame(0); if (ui.open === 'map') ui.redraw(); }); const away = () => { if (document.hidden) { this.save(); this.sound.hush(true); } else { this.sound.hush(false); this.last = performance.now(); } }; document.addEventListener('visibilitychange', away); addEventListener('pagehide', () => this.save());
  }
}
