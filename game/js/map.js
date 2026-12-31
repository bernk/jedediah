// The paper map. The coastline is known from the start; detail fills in where you have been.
import { PLACES } from './content.js';
import { CAMPS } from './build.js';

const S = 1024, M = 4; // map pixels and metres per pixel
const hex = h => [h >> 16, h >> 8 & 255, h & 255], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const NEIGHBOURS = [['Lasqueti Island', -1560, 1010, 0, 1], ['Texada Island', 1530, -1400, .62, 1], ['Sabine Channel', 1180, -560, .62, 0]];

export class MapView {
  constructor(world) {
    this.world = world; this.cells = new Uint8Array(512); const mk = s => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
    this.plain = mk(S); this.full = mk(S); this.mask = mk(256); this.mix = mk(S); this.out = mk(S); this.mask.getContext('2d', { willReadFrequently: true }); this.paint(); this.dirty = true; this.cx = 60; this.cz = 60; this.k = 0; this.pin = null; this.points = [];
  }
  paint() {
    const w = this.world, h = new Float32Array(S * S), a = this.plain.getContext('2d'), b = this.full.getContext('2d'), A = a.createImageData(S, S), B = b.createImageData(S, S), c1 = w.c1, c2 = w.c2;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) h[j * S + i] = w.ground((i + .5) * M - 2048, (j + .5) * M - 2048);
    const deep = hex(0x3c7686), mid = hex(0x6aa5a9), shal = hex(0xa9cdc3), sand = hex(0xe6dfc6), wood = hex(0x6f8f62), open = hex(0xc3c683), rock = hex(0xbfbaab), blank = hex(0x9fb0a0), ink = hex(0x33524a);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const o = j * S + i, q = o * 4, y = h[o], l = h[o - (i ? 1 : 0)], r = h[o + (i < S - 1 ? 1 : 0)], u = h[o - (j ? S : 0)], d = h[o + (j < S - 1 ? S : 0)], sea = y < .5; let c, p;
      if (sea) { c = y > -3 ? mix(shal, mid, (.5 - y) / 3.5) : mix(mid, deep, clamp((-3 - y) / 22, 0, 1)); p = c; } else { const can = c1[q] / 255, md = c1[q + 1] / 255, rk = c1[q + 2] / 255; c = mix(mix(open, wood, clamp(can * 1.5, 0, 1)), rock, clamp(rk * 1.2 - can * .5, 0, 1)); if (md > .4) c = mix(c, open, .7); if (y < 2 && c2[q + 1] > 90) c = sand; const s = clamp(1 + ((l - r) * .8 + (u - d) * .9) / (M * 2) * .85, .58, 1.32); c = c.map(v => v * s); if (Math.floor(y / 20) !== Math.floor(r / 20) || Math.floor(y / 20) !== Math.floor(d / 20)) c = mix(c, ink, .30); p = blank; }
      if (sea !== (r < .5) || sea !== (d < .5)) { c = ink; p = mix(ink, blank, .15); }
      // the survey stops at a straight line, so let the neighbouring islands fade out before it
      const rim = clamp(Math.min(i, j, S - 1 - i, S - 1 - j) / 74, 0, 1), f = rim * rim * (3 - 2 * rim); if (f < 1) { c = mix(deep, c, f); p = mix(deep, p, f); }
      for (let k = 0; k < 3; k++) { A.data[q + k] = p[k]; B.data[q + k] = c[k]; } A.data[q + 3] = B.data[q + 3] = 255;
    }
    a.putImageData(A, 0, 0); b.putImageData(B, 0, 0); b.strokeStyle = '#7a4a2c'; b.lineWidth = 1.5; b.setLineDash([5, 3]); b.lineJoin = 'round'; for (const t of w.trails) { b.beginPath(); t.pts.forEach(([x, z], i) => b[i ? 'lineTo' : 'moveTo']((x + 2048) / M, (z + 2048) / M)); b.stroke(); }
  }
  reveal(x, z, r) {
    const g = this.mask.getContext('2d'), k = 256 / 4096, X = (x + 2048) * k, Z = (z + 2048) * k, R = r * k, s = g.createRadialGradient(X, Z, R * .45, X, Z, R); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(X - R, Z - R, R * 2, R * 2);
    const c = clamp(Math.floor((x + 2048) / 64), 0, 63), d = clamp(Math.floor((z + 2048) / 64), 0, 63), n = d * 64 + c; const fresh = !(this.cells[n >> 3] & (1 << (n & 7))); this.cells[n >> 3] |= 1 << (n & 7); this.dirty = true; return fresh;
  }
  seen(x, z) { const p = this.mask.getContext('2d', { willReadFrequently: true }).getImageData(clamp((x + 2048) / 16, 0, 255) | 0, clamp((z + 2048) / 16, 0, 255) | 0, 1, 1).data; return p[3] > 60; }
  clear() { this.mask.getContext('2d').clearRect(0, 0, 256, 256); this.cells.fill(0); this.pin = null; this.points = []; this.dirty = true; }
  save() { return btoa(String.fromCharCode(...this.cells)); }
  load(s) { try { const b = atob(s); for (let i = 0; i < 512; i++) { const v = b.charCodeAt(i) || 0; for (let k = 0; k < 8; k++) if (v & (1 << k)) { const n = i * 8 + k; this.reveal((n % 64) * 64 - 2016, Math.floor(n / 64) * 64 - 2016, 150); } } } catch { } }
  compose() {
    if (!this.dirty) return; this.dirty = false; const m = this.mix.getContext('2d'), o = this.out.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, S, S); m.imageSmoothingQuality = 'high'; m.drawImage(this.mask, 0, 0, S, S); m.globalCompositeOperation = 'source-in'; m.drawImage(this.full, 0, 0); o.drawImage(this.plain, 0, 0); o.drawImage(this.mix, 0, 0);
  }
  fit(w, h) { this.k = Math.min(w / 3300, h / 3450); this.cx = -20; this.cz = 260; }
  toScreen(x, z, w, h) { return [(x - this.cx) * this.k + w / 2, (z - this.cz) * this.k + h / 2]; }
  toWorld(px, py, w, h) { return [(px - w / 2) / this.k + this.cx, (py - h / 2) / this.k + this.cz]; }
  draw(cv, st) { // st: player, kayak, found(id), camps(id)
    const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } if (!this.k) this.fit(w, h); this.compose();
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#3c7686'; g.fillRect(0, 0, w, h); const [x0, y0] = this.toScreen(-2048, -2048, w, h), s = 4096 * this.k; g.imageSmoothingQuality = 'high'; g.drawImage(this.out, x0, y0, s, s);
    const boxes = [], font = (z, b = 600) => { g.font = `${b} ${z}px "National Park", "Helvetica Neue", Arial, sans-serif`; };
    const label = (t, x, y, z, col = '#12302a') => { font(z); const tw = g.measureText(t).width; for (const [ax, ay] of [[0, -13], [0, z + 9], [tw / 2 + 11, 4], [-tw / 2 - 11, 4], [0, -28], [0, z + 24]]) { const b = [x + ax - tw / 2 - 2, y + ay - z, tw + 4, z + 4]; if (boxes.some(q => b[0] < q[0] + q[2] && b[0] + b[2] > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1])) continue; boxes.push(b); g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(243,247,240,.92)'; g.lineJoin = 'round'; g.strokeText(t, x + ax, y + ay); g.fillStyle = col; g.fillText(t, x + ax, y + ay); return; } };
    this.spots = []; const P = (x, z) => this.toScreen(x, z, w, h);
    for (const [t, x, z, a, land] of NEIGHBOURS) { let [X, Y] = P(x, z); g.save(); font(w < 520 ? 13 : 16, 500); g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = '2px'; const run = g.measureText(t).width / 2, half = run * Math.cos(a) + 10, tall = run * Math.sin(a) + 16; if (X > -half && X < w + half) X = clamp(X, half, w - half); if (Y > -tall && Y < h + tall) Y = clamp(Y, tall, h - tall); g.translate(X, Y); g.rotate(a); g.fillStyle = land ? 'rgba(18,48,42,.72)' : 'rgba(243,246,239,.80)'; g.fillText(t, 0, 0); g.restore(); }
    const [px, py] = P(st.player.x, st.player.z); boxes.push([px - 11, py - 11, 22, 22]);
    for (const c of CAMPS) if (st.camps[c.id]) { const [x, y] = P(c.x, c.z); g.fillStyle = '#c4512d'; g.strokeStyle = '#f5f8f1'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y + 6); g.lineTo(x - 9, y + 6); g.closePath(); g.fill(); g.stroke(); boxes.push([x - 10, y - 10, 20, 18]); this.spots.push({ kind: 'camp', c, x, y, name: c.name, wx: c.x, wz: c.z }); }
    if (!st.boat) { const [x, y] = P(st.kayak.x, st.kayak.z); g.save(); g.translate(x, y); g.rotate(st.kayak.yaw); g.fillStyle = '#c4512d'; g.strokeStyle = '#f5f8f1'; g.lineWidth = 2; g.beginPath(); g.moveTo(-13, 0); g.quadraticCurveTo(0, -8, 13, 0); g.quadraticCurveTo(0, 8, -13, 0); g.fill(); g.stroke(); g.restore(); boxes.push([x - 13, y - 8, 26, 16]); this.spots.push({ kind: 'kayak', x, y, name: 'Your kayak', wx: st.kayak.x, wz: st.kayak.z }); }
    for (const p of PLACES) { const [x, y] = P(p.x, p.z), f = st.found[p.id]; if (f) { g.fillStyle = '#12302a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } else if (this.seen(p.x, p.z)) { font(17, 800); g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(243,247,240,.92)'; g.strokeText('?', x, y + 6); g.fillStyle = '#c4512d'; g.fillText('?', x, y + 6); boxes.push([x - 7, y - 9, 14, 18]); } }
    for (const p of this.points) { const [x, y] = P(p.x, p.z); g.fillStyle = '#e9a13b'; g.strokeStyle = '#12302a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y); g.lineTo(x, y + 9); g.lineTo(x - 8, y); g.closePath(); g.fill(); g.stroke(); boxes.push([x - 9, y - 10, 18, 20]); this.spots.push({ kind: 'point', p, x, y, name: p.name, wx: p.x, wz: p.z }); }
    for (const p of this.points) { const [x, y] = P(p.x, p.z); label(p.name, x, y, w < 520 ? 13 : 14); }
    for (const p of PLACES) if (st.found[p.id]) { const [x, y] = P(p.x, p.z); label(p.name, x, y, w < 520 ? 13 : 14); }
    if (this.pin) { const [x, y] = P(this.pin.x, this.pin.z); g.fillStyle = '#f5f8f1'; g.strokeStyle = '#12302a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 12, y - 14, x - 8, y - 26, x, y - 26); g.bezierCurveTo(x + 8, y - 26, x + 12, y - 14, x, y); g.fill(); g.stroke(); g.fillStyle = '#12302a'; g.beginPath(); g.arc(x, y - 17, 3, 0, 7); g.fill(); }
    g.save(); g.translate(px, py); g.rotate(st.yaw); g.fillStyle = '#f5f8f1'; g.strokeStyle = '#12302a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    // scale bar and north
    const bar = [100, 200, 500, 1000].find(m => m * this.k > 54) || 1000, bx = 18, by = h - 22; g.strokeStyle = '#f5f8f1'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + bar * this.k, by); g.lineTo(bx + bar * this.k, by - 5); g.stroke(); font(13, 500); g.textAlign = 'left'; g.fillStyle = '#f5f8f1'; g.fillText(bar < 1000 ? `${bar} m` : '1 km', bx + 4, by - 8);
  }
  zoomAt(f, px, py, w, h) { const [x, z] = this.toWorld(px, py, w, h), lo = Math.min(w / 4096, h / 4096) * .9; this.k = clamp(this.k * f, lo, 1.6); this.cx = x - (px - w / 2) / this.k; this.cz = z - (py - h / 2) / this.k; this.clip(); }
  pan(dx, dy) { this.cx -= dx / this.k; this.cz -= dy / this.k; this.clip(); }
  clip() { this.cx = clamp(this.cx, -1900, 1900); this.cz = clamp(this.cz, -1900, 1900); }
}
