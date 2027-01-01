// Everything made of words and buttons: title, readouts, map, journal, settings.
import { PLACES, WILDLIFE, FINDS, SKY } from './content.js';
import { degrees, fromLatLon, readDegrees, EDGE } from './geo.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined) continue; if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n) n[k] = v; else n.setAttribute(k, v); } n.append(...kids.filter(k => k !== null && k !== undefined)); return n; };
const HEADINGS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], PANELS = ['map', 'points', 'journal', 'menu', 'about', 'rest', 'end'];

export class UI {
  constructor() {
    this.on = {}; this.open = null; this.tab = 'places'; this.tipT = 0; this.setTouch(matchMedia('(pointer: coarse)').matches);
    document.addEventListener('pointerdown', () => document.body.classList.remove('pad'), true);
    document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) { this.show(b.dataset.open); this.on.tick?.(); } else if (e.target.closest('.shut')) this.close(); });
    document.addEventListener('keydown', e => {
      if (!this.open) { if (e.key === 'Enter' && document.activeElement === document.body && !$('choices').hidden && !$('title').inert) $('play').click(); return; } const swap = { KeyM: 'map', KeyJ: 'journal' }[e.code], stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.key === 'Escape') { stop(); if (performance.now() - this.openedAt > 250) this.close(); return; }
      if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey && ['map', 'journal', 'points'].includes(this.open) && document.activeElement !== $('point-name')) { stop(); if (e.repeat) return; if (this.open === 'points') this.close(); else this.show('points'); return; } // coordinates have no T in them, but names do
      if (swap && !e.ctrlKey && !e.metaKey && (this.open === 'map' || this.open === 'journal')) { stop(); if (this.open === swap) this.close(); else this.show(swap); return; }
      if (e.key !== 'Tab') return; const f = [...$(this.open).querySelectorAll('button, input, select, [tabindex="0"]')].filter(n => n.offsetParent !== null); if (!f.length) return; const a = document.activeElement, last = f[f.length - 1];
      if (e.shiftKey && (a === f[0] || !f.includes(a))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && (a === last || !f.includes(a))) { e.preventDefault(); f[0].focus(); }
    });
    for (const [id, name] of [['play', 'play'], ['again', 'again'], ['resume', 'resume'], ['use', 'use'], ['raise', 'camera'], ['lower', 'camera'], ['shoot', 'shoot'], ['lamp', 'lamp'], ['wings', 'fly']]) $(id).addEventListener('click', () => this.on[name]?.());
    $('wide').addEventListener('click', () => this.on.zoom?.(2)); $('tele').addEventListener('click', () => this.on.zoom?.(-2));
    $('reset').addEventListener('click', () => { $('sure').hidden = false; $('reset-no').focus(); }); $('reset-no').addEventListener('click', () => { $('sure').hidden = true; }); $('reset-yes').addEventListener('click', () => { $('sure').hidden = true; this.on.reset?.(); });
    $('card').querySelector('button').addEventListener('click', () => this.on.leave?.()); this.settings(); this.chart(); this.points();
  }
  setTouch(on) { this.touch = on; document.body.classList.toggle('touch', on); const c = $('controls'); c.replaceChildren(); const rows = on ? [['Left thumb', 'Walk or paddle. Push further to run'], ['Right thumb', 'Look around'], ['Tap the button', 'Whatever it says'], ['Camera button', 'Photograph animals'], ['Wings button', 'Fly where you look, or land'], ['Pinch', 'Zoom the camera or the map']] : [['W A S D', 'Walk, or paddle and turn'], ['Mouse', 'Look around'], ['Shift', 'Run, or paddle hard'], ['Shift twice', 'Fly where you look, or land. Space goes up, Q down, Shift faster'], ['Space', 'Jump'], ['E', 'Step ashore, look closer, rest'], ['C', 'Raise the camera. Click to take a photo, scroll to zoom'], ['F', 'Headlamp'], ['M and J', 'Map and journal'], ['T', 'Waypoints'], ['Esc', 'Pause'], ['Gamepad', 'Sticks to move and look, X to use, LT for the camera, B to go back. LB to fly, then A up and B down']]; for (const [a, b] of rows) c.append(el('dt', {}, a), el('dd', {}, b)); }

  // ---------- title ----------
  progress(f, label) { document.documentElement.style.setProperty('--p', f.toFixed(3)); if (label && $('stage-name').textContent !== label) $('stage-name').textContent = label; }
  ready(saved) { this.title(true); $('title').classList.add('ready'); $('loading').hidden = true; $('choices').hidden = false; $('play').textContent = saved ? `Continue, day ${saved.day}` : 'Start exploring'; $('again').hidden = !saved; }
  trouble(t) { $('loading').hidden = true; $('trouble').hidden = false; $('trouble').textContent = t; }
  title(on) { if (!on && this.open) { this.back = null; this.close(); } $('title').classList.toggle('gone', !on); $('title').inert = !on; $('hud').hidden = on; if (on) $('menu-h').textContent = 'Settings'; else $('menu-h').textContent = 'Paused'; $('resume').hidden = on; $('danger').hidden = on; }
  veil(on) { $('veil').classList.toggle('on', on); return new Promise(r => setTimeout(r, on ? 600 : 100)); }

  // ---------- readouts ----------
  time(clock, tide) { if (this.lastClock !== clock) $('clock').textContent = this.lastClock = clock; if (this.lastTide !== tide) $('tide').textContent = this.lastTide = tide; }
  coords(t) { if (this.lastCoords !== t) $('coords').textContent = this.lastCoords = t; }
  dim(on) { $('hud').classList.toggle('dim', on); }
  use(label) { if (label === this.useLabel) return; this.useLabel = label; $('use').hidden = !label; if (label) $('use').lastElementChild.textContent = label; }
  lamp(show, lit) { $('lamp').hidden = !show; $('lamp').classList.toggle('lit', lit); }
  flying(on) { $('wings').classList.toggle('lit', on); $('wings').setAttribute('aria-pressed', String(on)); }
  banner(title, line, secs = 5.5) { const b = $('banner'); clearTimeout(this.bT); b.children[0].textContent = title; b.children[1].textContent = line || ''; b.classList.add('on'); this.bT = setTimeout(() => b.classList.remove('on'), secs * 1000); }
  tip(text, secs = 8) { const t = $('tip'); clearTimeout(this.tT); if (!text) { t.classList.remove('on'); return; } t.textContent = text; t.classList.add('on'); this.tT = setTimeout(() => t.classList.remove('on'), secs * 1000); }
  note(title, line, img) { const box = $('notes'), n = el('div', { class: img ? 'note' : 'note plain' }, img ? el('img', { src: img, alt: '' }) : null, el('div', {}, el('strong', {}, title), line || null)); box.append(n); while (box.children.length > (innerWidth <= 640 ? 1 : 3)) box.firstChild.remove(); setTimeout(() => { n.classList.add('off'); setTimeout(() => n.remove(), 600); }, 5200); }
  stick(x, y, dx, dy) { const t = $('thumb'); if (x === null) { t.hidden = true; return; } t.hidden = false; t.style.left = `${x}px`; t.style.top = `${y}px`; t.style.setProperty('--x', `${dx * 44}px`); t.style.setProperty('--y', `${dy * 44}px`); }

  compass(yaw, marks) { // a strip of the horizon, 130 degrees wide
    const c = $('compass'), dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); const span = 130, k = w / span, deg = yaw * 180 / Math.PI, rel = a => { let d = (a - deg) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }, fade = d => clamp((span / 2 - Math.abs(d)) / 16, 0, 1);
    g.textAlign = 'center'; g.shadowColor = 'rgba(5,20,16,.8)'; g.shadowBlur = 4; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    for (let a = 0; a < 360; a += 15) { const d = rel(a); if (Math.abs(d) > span / 2) continue; g.globalAlpha = fade(d); const x = w / 2 + d * k; if (a % 45 === 0) { g.font = `${a % 90 ? 500 : 700} ${a % 90 ? 14 : 17}px "National Park", Arial, sans-serif`; g.fillText(HEADINGS[a / 45], x, 17); } else { g.globalAlpha *= .7; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 15); g.stroke(); } }
    const taken = []; marks.sort((a, b) => (b.near || 9) - (a.near || 9)); for (const m of marks) { const d = rel(m.dir * 180 / Math.PI), e = clamp(d, -span / 2 + 5, span / 2 - 5), off = e !== d; if (off && (m.kind === 'place' || m.kind === 'point')) continue; const x = w / 2 + e * k; if (m.kind === 'place') { if (taken.some(t => Math.abs(t - x) < 13)) continue; taken.push(x); } g.globalAlpha = off ? .75 : 1; g.fillStyle = m.kind === 'kayak' ? '#ef7b57' : '#fff'; g.beginPath();
      if (m.kind === 'kayak') { g.moveTo(x - 9, 32); g.quadraticCurveTo(x, 25, x + 9, 32); g.quadraticCurveTo(x, 39, x - 9, 32); g.fill(); } else if (m.kind === 'point') { g.globalAlpha = fade(d); g.fillStyle = '#f3b75c'; g.moveTo(x, 24); g.lineTo(x + 7, 32); g.lineTo(x, 40); g.lineTo(x - 7, 32); g.fill(); } else if (m.kind === 'pin') { g.moveTo(x, 40); g.bezierCurveTo(x - 8, 32, x - 6, 24, x, 24); g.bezierCurveTo(x + 6, 24, x + 8, 32, x, 40); g.fill(); } else { g.font = '800 17px "National Park", Arial, sans-serif'; g.globalAlpha = fade(d) * (.55 + .45 * m.near); g.fillText('?', x, 38); } }
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 4, 0); g.lineTo(w / 2 + 4, 0); g.lineTo(w / 2, 5); g.fill();
  }

  // ---------- viewfinder ----------
  finder(on) { $('finder').hidden = !on; this.dim(on); if (on) this.frame(); }
  frame() { const w = innerWidth, h = innerHeight, tall = this.touch && h > 480 ? 190 : 120, fw = Math.min(w * .94, (h - tall) * 1.5), fh = fw / 1.5; const f = $('finder').style; f.setProperty('--fw', `${fw}px`); f.setProperty('--fh', `${fh}px`); return [fw / w, fh / h]; }
  subject(name, line) { const s = $('subject'), k = name + line; if (k === this.subjK) return; this.subjK = k; s.children[0].textContent = name; s.children[1].textContent = line; }
  flash() { const f = $('finder'); f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); }

  // moving through buttons and settings with a gamepad
  step(d, side) {
    const root = this.open ? $(this.open) : $('title').inert ? null : $('title'), a = document.activeElement; if (!root) return; document.body.classList.add('pad'); if (this.digits) { this.dial(d, side); return; }
    if (side && a?.type === 'range') { d > 0 ? a.stepUp() : a.stepDown(); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const f = [...root.querySelectorAll('button, input, select')].filter(n => n.offsetParent !== null && !n.disabled), i = f.indexOf(a); f[i < 0 ? 0 : (i + d + f.length) % f.length]?.focus();
  }
  press() { const a = document.activeElement; if (a?.id === 'point-at') this.edit(!this.digits); else if (a && a !== document.body && a.offsetParent !== null && a.id !== 'stage') a.click(); else if (!$('title').inert && !$('choices').hidden) $('play').click(); }
  scroll(v) { const s = this.open && $(this.open).querySelector('.scroll, #pages'); if (s) s.scrollTop += v; }

  // ---------- panels ----------
  show(id) {
    if (this.open === id) return; if (this.open) { $(this.open).hidden = true; this.back = id === 'about' || id === 'points' ? this.open : null; } else { this.back = null; this.from = document.activeElement; }
    this.open = id; this.openedAt = performance.now(); $(id).hidden = false; document.body.classList.add('busy'); $('sure').hidden = true; this.on.open?.(id); if (id === 'journal') this.journal(); if (id === 'map') this.redraw(true); if (id === 'points') { this.listPoints(true); $('points').querySelector('.shut').ariaLabel = this.back ? `Back to the ${this.back}` : 'Close'; } ($(id).querySelector(id === 'map' ? '#chart' : id === 'points' && !this.touch ? '#point-at' : '.go:not([hidden]), .shut') || $(id)).focus({ preventScroll: true }); const s = $(id).querySelector('.scroll, #pages'); if (s) s.scrollTop = 0;
  }
  close() { if (!this.open) return; const was = this.open; $(was).hidden = true; this.open = null; if (this.back) { const b = this.back; this.back = null; this.show(b); return; } document.body.classList.remove('busy'); this.on.close?.(was); this.from?.focus?.({ preventScroll: true }); }

  rest(now, options) { $('rest-now').textContent = now; $('rest-until').replaceChildren(...options.map(o => el('button', { type: 'button', onclick: () => { this.close(); this.on.rest?.(o); } }, o.label, el('span', {}, o.when)))); this.show('rest'); }
  card(f) { const c = $('card'); c.hidden = !f; if (!f) return; c.children[0].textContent = f.name; c.children[1].textContent = f.text; c.querySelector('button').textContent = f.leave || 'Leave it where it is'; c.querySelector('button').focus({ preventScroll: true }); }
  end(text) { $('end-text').textContent = text; this.show('end'); }

  settings() {
    const s = this.set = {}; for (const [id, k] of [['set-volume', 'volume'], ['set-sens', 'sens'], ['set-quality', 'quality'], ['set-invert', 'invert'], ['set-calm', 'calm'], ['set-coords', 'coords']]) { const n = $(id), box = n.type === 'checkbox'; n.addEventListener(n.type === 'range' ? 'input' : 'change', () => this.on.setting?.(k, box ? n.checked : n.type === 'range' ? +n.value : n.value)); s[k] = v => { if (box) n.checked = v; else n.value = v; }; }
  }

  // ---------- map ----------
  chart() {
    const c = $('chart'), P = new Map(); let moved = 0, span = 0; const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => { P.set(e.pointerId, at(e)); try { c.setPointerCapture(e.pointerId); } catch { } if (P.size === 1) moved = 0; span = 0; });
    c.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; const n = at(e); P.set(e.pointerId, n); const v = [...P.values()]; if (v.length > 1) { const d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); if (span) this.map.zoomAt(d / span, (v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2, c.clientWidth, c.clientHeight); span = d; moved = 99; } else { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); this.map.pan(n[0] - o[0], n[1] - o[1]); } this.redraw(); });
    const up = e => { const o = P.get(e.pointerId); P.delete(e.pointerId); if (o && moved < 7 && e.type === 'pointerup') this.pick(...o); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && this.map) this.here(...this.map.toWorld(...at(e), c.clientWidth, c.clientHeight)); }); c.addEventListener('pointerleave', () => this.here());
    c.addEventListener('wheel', e => { e.preventDefault(); this.map.zoomAt(Math.exp(-e.deltaY * .0016), ...at(e), c.clientWidth, c.clientHeight); this.redraw(); }, { passive: false });
    const z = f => { this.map.zoomAt(f, c.clientWidth / 2, c.clientHeight / 2, c.clientWidth, c.clientHeight); this.redraw(); }; $('map-in').addEventListener('click', () => z(1.5)); $('map-out').addEventListener('click', () => z(1 / 1.5));
    c.addEventListener('keydown', e => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { this.map.pan(...m); this.redraw(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') z(1.3); else if (e.key === '-') z(1 / 1.3); });
  }
  redraw(fresh) { if (!this.map) return; const st = this.on.state?.(); if (fresh) { const c = $('chart'); if (this.map.shape !== c.clientWidth + 'x' + c.clientHeight) { this.map.shape = c.clientWidth + 'x' + c.clientHeight; this.map.fit(c.clientWidth, c.clientHeight); } this.spot('Tap the map to drop a pin', 'It shows on your compass. A red ? marks something you have seen from a distance but not visited.'); if (!this.touch) $('spot').querySelector('strong').textContent = 'Click the map to drop a pin'; if (this.map.pin) this.showPin('Your pin'); } this.map.draw($('chart'), st); if (fresh) this.here(); }
  here(x, z) { const p = this.on.state?.().player; if (p) $('here').textContent = x === undefined ? `You are at ${degrees(p.x, p.z)}` : `Pointer at ${degrees(x, z)}`; }
  spot(title, text, button, fn, at, go) { const s = $('spot'), b = $('spot-do'), t = $('spot-go'); t.hidden = !go; t.onclick = () => this.teleport(go); b.className = go ? 'quiet' : 'go'; s.querySelector('.deg').textContent = at ? degrees(at.x, at.z) : ''; s.querySelector('strong').textContent = title; s.querySelector('p').textContent = text; b.hidden = !button; if (button) { b.textContent = button; b.onclick = fn; } }
  showPin(title) { const q = this.map.pin; this.spot(title, `${this.on.away(q)} from you. It shows on your compass.`, 'Remove the pin', () => { this.map.pin = null; this.on.pin?.(); this.redraw(true); }, q, q); }
  teleport(q) { this.back = null; this.close(); this.on.teleport?.({ x: q.x, z: q.z }); }
  pick(x, y) {
    const c = $('chart'), w = c.clientWidth, h = c.clientHeight, st = this.on.state(), m = this.map; let best = null, bd = 26;
    for (const s of m.spots) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } } for (const p of PLACES) { const [px, py] = m.toScreen(p.x, p.z, w, h), d = Math.hypot(px - x, py - y) + 2; if (d < bd && (st.found[p.id] || m.seen(p.x, p.z))) { bd = d; best = { place: p, wx: p.x, wz: p.z }; } }
    if (best?.place) { const p = best.place, f = st.found[p.id]; m.pin = f ? m.pin : { x: p.x, z: p.z }; this.spot(f ? p.name : 'Not visited yet', f ? p.text : `${p.hint}.`, f ? 'Put the pin here' : 'Remove the pin', () => { m.pin = f ? { x: p.x, z: p.z } : null; this.on.pin?.(); this.redraw(!f); if (f) this.spot(p.name, 'The pin shows on your compass.', null, null, p, p); }, p, f ? null : p); }
    else if (best?.kind === 'point') this.showPoint(best.p);
    else if (best) { const t = this.on.trip(best); this.spot(best.name, t.text, t.button, () => { this.close(); this.on.walk?.(best); }, { x: best.wx, z: best.wz }); }
    else { const [a, b] = m.toWorld(x, y, w, h); m.pin = { x: clamp(a, -EDGE, EDGE), z: clamp(b, -EDGE, EDGE) }; this.showPin('Pin placed'); }
    this.on.pin?.(); this.redraw();
  }

  // ---------- waypoints ----------
  points() {
    const at = $('point-at'), name = $('point-name'), fill = q => { at.value = degrees(q.x, q.z); $('point-error').textContent = ''; };
    $('point-me').addEventListener('click', () => fill(this.on.state().player)); $('point-pin').addEventListener('click', () => fill(this.map.pin)); $('point-add').addEventListener('click', () => this.addPoint());
    for (const n of [at, name]) n.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addPoint(); } }); at.addEventListener('input', () => { $('point-error').textContent = ''; }); at.addEventListener('blur', () => this.edit(false)); this.fillPoint = fill;
  }
  addPoint() {
    const at = $('point-at'), name = $('point-name'), v = readDegrees(at.value), q = v && fromLatLon(...v), P = this.map.points;
    if (!q) { $('point-error').textContent = v ? 'That is off this map, which covers about 49.481 to 49.517 north and 124.172 to 124.228 west.' : 'Type two decimal numbers, latitude first, like 49.49950, -124.19752.'; at.focus(); return; }
    let i = P.length + 1; while (P.some(p => p.name === `Waypoint ${i}`)) i++; P.push({ name: name.value.trim() || `Waypoint ${i}`, x: Math.round(q[0] * 100) / 100, z: Math.round(q[1] * 100) / 100 }); at.value = name.value = ''; $('point-error').textContent = ''; this.on.tick?.(); this.on.pin?.(); this.listPoints(); this.lead(P[P.length - 1]);
  }
  listPoints(fresh) {
    if (fresh) $('point-error').textContent = ''; $('point-pin').hidden = !this.map.pin;
    $('point-list').replaceChildren(...this.map.points.map(p => el('div', { class: 'point' }, el('div', {}, el('strong', {}, p.name), el('span', { class: 'deg' }, degrees(p.x, p.z)), el('span', {}, `${this.on.away(p)} away`)), el('button', { type: 'button', class: 'quiet', 'aria-label': `Show ${p.name} on the map`, onclick: () => this.lead(p) }, 'Show'), el('button', { type: 'button', class: 'quiet', 'aria-label': `Teleport to ${p.name}`, onclick: () => this.teleport(p) }, 'Teleport'), el('button', { type: 'button', class: 'quiet', 'aria-label': `Remove ${p.name}`, onclick: () => { this.dropPoint(p); this.listPoints(); $('point-add').focus(); } }, 'Remove'))));
  }
  dropPoint(p) { this.map.points = this.map.points.filter(q => q !== p); this.on.pin?.(); }
  lead(p) { this.back = 'map'; this.close(); const m = this.map; m.cx = p.x; m.cz = p.z; m.clip(); this.showPoint(p); this.redraw(); } // back to the map, centred on it
  showPoint(p) { this.spot(p.name, `${this.on.away(p)} from you. It shows on your compass as a yellow diamond.`, 'Remove this waypoint', () => { this.dropPoint(p); this.redraw(true); }, p, p); }
  // typing numbers without a keyboard: a gamepad picks a digit and turns it up or down
  edit(on) { const a = $('point-at'); this.digits = on; if (!on) return; if (!/\d/.test(a.value)) this.fillPoint(this.on.state().player); this.dig = a.value.indexOf('.') + 1; this.dial(0, 1); }
  dial(d, side) {
    const a = $('point-at'), at = [...a.value.matchAll(/\d/g)].map(m => m.index); if (!at.length) return; let i = Math.max(0, at.indexOf(this.dig)); if (side) i = (i + d + at.length) % at.length; else { const k = at[i]; a.value = a.value.slice(0, k) + (+a.value[k] - d + 10) % 10 + a.value.slice(k + 1); $('point-error').textContent = ''; }
    this.dig = at[i]; a.setSelectionRange(this.dig, this.dig + 1);
  }

  // ---------- journal ----------
  journal() {
    const j = this.on.book(), tabs = [['places', 'Places', PLACES], ['wildlife', 'Wildlife', WILDLIFE], ['finds', 'Finds', FINDS], ['sky', 'Night sky', SKY], ['photos', 'Photos', null]];
    $('tabs').replaceChildren(...tabs.map(([id, name, list]) => el('button', { type: 'button', role: 'tab', id: `tab-${id}`, 'aria-selected': String(this.tab === id), 'aria-controls': 'pages', tabIndex: this.tab === id ? 0 : -1, onclick: () => { this.tab = id; this.on.tick?.(); this.journal(); $('pages').scrollTop = 0; $(`tab-${id}`).focus(); }, onkeydown: e => { const i = tabs.findIndex(t => t[0] === this.tab), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9; if (n > -9) { this.tab = tabs[(n + tabs.length) % tabs.length][0]; this.journal(); $(`tab-${this.tab}`).focus(); } } }, name, el('span', {}, list ? `${list.filter(x => j.found[id][x.id]).length} of ${list.length}` : String(j.album.length)))));
    $('pages').setAttribute('aria-labelledby', `tab-${this.tab}`); const page = $('pages'), t = tabs.find(q => q[0] === this.tab);
    if (!t[2]) { page.replaceChildren(j.album.length ? el('div', { class: 'album' }, ...[...j.album].reverse().map(p => el('figure', {}, el('img', { src: p.img, alt: p.what || p.where, loading: 'lazy' }), el('figcaption', {}, p.what || p.where, el('span', {}, p.what ? `${p.where}, ${p.when}` : p.when))))) : el('p', { class: 'blank' }, this.touch ? 'No photos yet. The camera button is at the lower right while you explore.' : 'No photos yet. Press C while you explore to raise the camera, and click to take a photo.')); return; }
    const known = t[2].filter(x => j.found[this.tab][x.id]), rest = t[2].filter(x => !j.found[this.tab][x.id]);
    page.replaceChildren(el('div', { class: 'entries' }, ...known.map(x => el('article', { class: 'entry' }, this.tab === 'wildlife' && j.photos[x.id] ? el('img', { src: j.photos[x.id].img, alt: `Your photo: ${x.name}` }) : null, el('h3', {}, x.name), el('p', {}, x.text), el('p', { class: 'seen' }, j.when(j.found[this.tab][x.id])))), ...rest.map(x => el('article', { class: 'entry unknown' }, el('p', {}, x.hint)))));
  }
}
export { PANELS };
