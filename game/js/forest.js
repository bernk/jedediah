// 67,730 trees, one for every crown found in the lidar.
// Each species is grown from a small recipe. Close trees are full meshes, middling ones are simpler,
// and everything beyond is a picture of the same mesh, painted once at start-up.
import * as THREE from '../lib/three.module.min.js';
import { material, U, SWAY, COMMON } from './glsl.js';
import { pass, run, target } from './bake.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const frac = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---------- leaf pictures, painted with a few thousand strokes ----------
// Sixteen cells, 4 across and 4 down: fir, hemlock, cedar, pine, arbutus, alder and maple, fruit blossom, twigs, fern, salal, rush, kelp, bracken, grass in seed, and bunches of pine and fir needles for the bent trees of the bluffs
export const CELLS = { fir: 0, hemlock: 1, cedar: 2, pine: 3, arbutus: 4, maple: 5, fruit: 6, twigs: 7, fern: 8, salal: 9, rush: 10, kelp: 11, bracken: 12, seed: 13, pines: 14, firs: 15 };
function paintLeaves() {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'); g.lineCap = 'round'; g.save(); return g; };
  const C = mk(), M = mk(), r = rng(11); M.fillStyle = '#000'; M.fillRect(0, 0, 2048, 2048);
  const both = f => { f(C, 0); f(M, 1); };
  const cell = (i, bg) => { both(g => { g.restore(); g.save(); g.beginPath(); g.rect((i & 3) * 512 + 4, (i >> 2) * 512 + 4, 504, 504); }); C.fillStyle = bg; C.fillRect((i & 3) * 512, (i >> 2) * 512, 512, 512); both(g => { g.clip(); g.translate((i & 3) * 512, (i >> 2) * 512); }); };
  const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
  const line = (x0, y0, x1, y1, w, col) => both((g, m) => { g.strokeStyle = m ? '#fff' : col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); });
  const leaf = (x, y, a, l, w, h, s, li) => both((g, m) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = m ? '#fff' : hsl(h, s, li);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .35, -w, l, 0); g.quadraticCurveTo(l * .35, w, 0, 0); g.fill();
    if (!m) { g.fillStyle = hsl(h, s, li * 1.22); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .35, -w * .9, l, 0); g.closePath(); g.fill(); g.strokeStyle = hsl(h - 12, s, li * 1.55); g.lineWidth = Math.max(1, w * .09); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .92, 0); g.stroke(); }
    g.restore();
  });
  const twig = (x, y, a, L, o, depth) => {
    const n = Math.max(3, L / o.gap | 0), bend = (r() - .5) * o.bend; let px = x, py = y;
    for (let i = 0; i < n; i++) {
      const t = i / n, b = a + bend * t, nx = px + Math.cos(b) * o.gap, ny = py + Math.sin(b) * o.gap;
      line(px, py, nx, ny, o.stem * (1 - t * .7), hsl(28, 24, 20 + 8 * r()));
      if (depth > 0 && t > .08 && t < .86 && r() < o.sub) twig(px, py, b + (r() < .5 ? -1 : 1) * (o.fork + r() * .3), L * (1 - t) * (.34 + .3 * r()), o, depth - 1);
      for (const s of [-1, 1]) for (let k = 0; k < o.n; k++) {
        const q = b + s * (o.ang + (r() - .5) * .5), l = o.len * (.65 + .5 * r()) * Math.min(1, 1.5 - t), fresh = t > o.tip && r() < .8;
        line(px, py, px + Math.cos(q) * l, py + Math.sin(q) * l, o.w, fresh ? hsl(o.hue - 14, o.sat + 5, 31 + 9 * r()) : hsl(o.hue + (r() - .5) * 14, o.sat, lerp(o.lo, o.hi, r() * .7 + t * .3)));
      }
      px = nx; py = ny;
    }
  };
  const spray = (o, count, wide) => { for (let i = 0; i < count; i++) { const t = Math.min(.97, (i + r() * 1.6) / count), s = r() < .5 ? 1 : -1; twig(8 + t * 420, 256 + Math.sin(t * 4) * 8, s * (o.fork * (.62 + .6 * r())) * (1 - t * .35), wide * Math.min(1, .5 + t * 2.4) * Math.pow(1 - t, .55) * (.38 + .72 * r()), o, 2); } twig(6, 256, 0, 478, { ...o, bend: .05, stem: o.stem * 1.8 }, 0); };
  cell(0, '#33361f'); spray({ gap: 5, len: 14, w: 2.1, ang: .95, bend: 1.1, stem: 2.6, sub: .15, fork: .9, n: 1, hue: 92, sat: 22, lo: 11, hi: 26, tip: .9 }, 46, 236);
  cell(1, '#3a4227'); spray({ gap: 4.6, len: 9, w: 2.2, ang: 1.15, bend: 1.2, stem: 2, sub: .17, fork: .95, n: 1, hue: 84, sat: 22, lo: 14, hi: 27, tip: .92 }, 42, 236);
  cell(2, '#475430'); spray({ gap: 5, len: 10, w: 3.3, ang: .55, bend: 1.3, stem: 2.2, sub: .19, fork: .8, n: 1, hue: 76, sat: 29, lo: 15, hi: 30, tip: .93 }, 34, 232);
  cell(3, '#3b4020');
  for (let i = 0; i < 26; i++) { const t = i / 26, s = i & 1 ? 1 : -1, x = 20 + t * 380, a = s * (.75 - t * .4), L = (120 + 90 * r()) * (1 - t * .55), ex = x + Math.cos(a) * L, ey = 256 + Math.sin(a) * L; line(x, 256, ex, ey, 3.4, hsl(26, 20, 24)); for (let k = 0; k < 95; k++) { const u = .5 + .5 * r(), q = a + (r() - .5) * 2.5, l = 24 + 20 * r(), bx = lerp(x, ex, u), by = lerp(256, ey, u); line(bx, by, bx + Math.cos(q) * l, by + Math.sin(q) * l, 1.7, hsl(86 + r() * 12, 24, 11 + 15 * r())); } }
  line(0, 256, 420, 256, 6, hsl(26, 18, 24));
  const rosette = (n, R, l, w, col) => { const L = []; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; L.push([256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - .5) * 1.6, d]); } L.sort((p, q) => q[3] - p[3]); L.forEach((p, i) => { const [h, s, li] = col(r(), i / n); leaf(p[0], p[1], p[2], l * (.7 + .5 * r()), w * (.8 + .4 * r()), h, s, li); }); };
  cell(4, '#3f4a28'); for (let i = 0; i < 9; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 170, 256 + Math.sin(a) * 170, 4, hsl(14, 36, 25)); }
  for (let k = 0; k < 11; k++) { const a = k * 2.4 + r(), d = 60 + 130 * Math.sqrt(k / 11), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, n = 17; for (let i = 0; i < n; i++) { const b = i / n * TAU * 2 + r() * .5, q = r(), t = i / n, old = q > .93; leaf(x, y, b, (58 - 20 * t) * (.8 + .4 * r()), 11.5, old ? 18 + 24 * r() : 84 + q * 14, old ? 50 : 22 + q * 8, old ? 32 : 11 + 11 * t + q * 7); } }
  cell(5, '#475630'); for (let i = 0; i < 8; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180, 3, hsl(30, 14, 30)); }
  rosette(330, 210, 34, 14, (q, t) => [86 + q * 14, 23 + q * 7, 11 + 10 * t + q * 7]);
  cell(6, '#69784a'); for (let i = 0; i < 11; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 4, hsl(26, 10, 32)); }
  rosette(110, 200, 34, 11, q => [80 + q * 12, 34, 27 + q * 14]);
  for (let i = 0; i < 62; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 200, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, s = 8 + 5 * r(); both((g, m) => { for (let k = 0; k < 5; k++) { g.fillStyle = m ? '#fff' : hsl(345, 40, 86 + (k * 7 % 5) * 2); g.beginPath(); g.arc(x + Math.cos(k * TAU / 5) * s * .7, y + Math.sin(k * TAU / 5) * s * .7, s * .62, 0, TAU); g.fill(); } if (!m) { g.fillStyle = '#d9b451'; g.beginPath(); g.arc(x, y, s * .28, 0, TAU); g.fill(); } }); }
  cell(7, '#4d463f'); const bare = (x, y, a, L, w, d) => { let px = x, py = y, b = a; const n = 7; for (let i = 0; i < n; i++) { b += (r() - .5) * .4; const nx = px + Math.cos(b) * L / n, ny = py + Math.sin(b) * L / n; line(px, py, nx, ny, w * (1 - i / n * .6), hsl(28, 9, 20 + 15 * r())); if (d && r() < .75) bare(nx, ny, b + (r() < .5 ? -1 : 1) * (.5 + .5 * r()), L * (.7 - i / n * .5), w * .55, d - 1); px = nx; py = ny; } };
  bare(4, 256, 0, 480, 9, 3); bare(4, 256, .12, 380, 6, 3); bare(4, 256, -.16, 400, 6, 3);
  cell(8, '#4e6428'); for (let i = 0; i < 62; i++) { const t = i / 62, x = 20 + t * 475, l = 150 * Math.pow(Math.sin(Math.min(1, t * 1.05 + .10) * Math.PI), .72) * (.92 + .1 * r()); for (const s of [-1, 1]) leaf(x, 256, s * (1.36 - t * .35), l, 6.2, 86 + 10 * r(), 29, 17 + 12 * r()); } line(2, 256, 500, 256, 4, hsl(58, 30, 34));
  // bracken: one flat triangle of side fronds, each cut into leaflets
  cell(12, '#4c5a2a'); for (let i = 0; i < 12; i++) { const t = i / 12, x = 70 + t * 400, L = 225 * Math.pow(1 - t, .8) + 12; for (const s of [-1, 1]) { const a = s * (1.25 - t * .35), n = Math.max(3, L / 9 | 0); line(x, 256, x + Math.cos(a) * L, 256 + Math.sin(a) * L, 2.4, hsl(64, 30, 34)); for (let k = 0; k < n; k++) { const u = (k + .6) / n, bx = x + Math.cos(a) * L * u, by = 256 + Math.sin(a) * L * u, l = Math.min(21, L * .2) * Math.pow(1 - u, .5) * (.85 + .3 * r()) + 3; for (const m of [-1, 1]) leaf(bx, by, a + m * 1.15, l, 3.9, 78 + 12 * r(), 30, 17 + 13 * r()); } } } line(2, 256, 490, 256, 5, hsl(52, 32, 36));
  // loose bunches of needles on forking twigs, with sky between them
  for (const [c, bg, n, len, w, hue, sat, lo, hi] of [[14, '#30351d', 34, 38, 1.9, 86, 23, 9, 14], [15, '#2b3019', 56, 24, 2, 92, 20, 9, 14]]) {
    cell(c, bg); const ends = []; const fork = (x, y, a, L, d) => { const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L; line(x, y, nx, ny, 1.6 + d * 1.3, hsl(26, 18, 17 + 7 * r())); ends.push([nx, ny, a]); if (d) for (let k = 0; k < 3; k++) fork(nx, ny, a + (k - 1) * .62 + (r() - .5) * .5, L * (.62 + .3 * r()), d - 1); }; fork(20, 256, 0, 120, 3); fork(90, 256, .8, 90, 2); fork(90, 256, -.8, 90, 2);
    for (let i = 0; i < n * 2.3; i++) { const [x, y, a] = ends[r() * ends.length | 0], ox = x + (r() - .5) * 66, oy = y + (r() - .5) * 66; if (ox < 30 || ox > 478 || oy < 34 || oy > 478) continue; const li = lo + hi * r(); for (let k = 0; k < 17; k++) { const q = a + (r() - .5) * 2.7, l = len * (.6 + .6 * r()), s = r() * 22; line(ox - Math.cos(a) * s, oy - Math.sin(a) * s, ox + Math.cos(q) * l, oy + Math.sin(q) * l, w, hsl(hue + (r() - .5) * 14, sat, li * (.75 + .6 * r()))); } }
  }
  // grass gone to seed: thin stems with narrow heads
  cell(13, '#5f5b3a'); for (let i = 0; i < 30; i++) { const o = r() + r() - 1; let px = 256 + o * 150, py = 508, b = -Math.PI / 2 + o * .5 + (r() - .5) * .3; const L = 170 + 310 * r() * (1 - Math.abs(o) * .5), tan = r(); for (let k = 0; k < 7; k++) { b += (r() - .5) * .16; const nx = px + Math.cos(b) * L / 7, ny = py + Math.sin(b) * L / 7; line(512 - py, px, 512 - ny, nx, k < 5 ? 2.6 : 2, hsl(lerp(74, 48, tan), 26, 23 + 15 * r())); px = nx; py = ny; } if (r() < .62) for (let k = 0; k < 9; k++) leaf(512 - py + Math.sin(b) * k * 6, px - Math.cos(b) * k * 6, b + Math.PI / 2 + (k & 1 ? .35 : -.35), 15, 3, 44 + 14 * r(), 27, 30 + 17 * r()); }
  cell(9, '#40522a'); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (r() - .5) * 1.9; line(7, 256, 7 - Math.sin(a) * 330, 256 + Math.cos(a) * 330, 4, hsl(8, 30, 30)); } // up is to the right in every cell
  for (let i = 0; i < 125; i++) { const a = -Math.PI / 2 + (r() - .5) * 2.2, d = 120 + 330 * Math.sqrt(r()); leaf(12 - Math.sin(a) * d, 256 + Math.cos(a) * d * .72, r() * TAU, 62 + 22 * r(), 25, 90 + r() * 16, 28, 13 + 18 * r()); }
  cell(10, '#6c7040'); for (let i = 0; i < 95; i++) { const x = 256 + (r() - .5) * 250, a = -Math.PI / 2 + (x - 256) / 520 + (r() - .5) * .35, L = 220 + 250 * r(); let px = x * .5 + 128, py = 508, b = a; for (let k = 0; k < 6; k++) { b += (a + Math.PI / 2) * .13; const nx = px + Math.cos(b) * L / 6, ny = py + Math.sin(b) * L / 6; line(px, py, nx, ny, 5.4 * (1 - k / 7), hsl(62 + 22 * r(), 26, 26 + 22 * r())); px = nx; py = ny; } }
  cell(11, '#4b3d18'); for (let i = 0; i < 26; i++) { let px = 256 + (r() - .5) * 110, py = 505, b = -Math.PI / 2 + (r() - .5) * .9; for (let k = 0; k < 9; k++) { b += (r() - .5) * .5; const nx = px + Math.cos(b) * 50, ny = py + Math.sin(b) * 50; line(px, py, nx, ny, 17 - k, hsl(42 + 10 * r(), 46, 14 + 13 * r())); px = nx; py = ny; } }
  return [C.canvas, M.canvas];
}

export function bakeLeaves(renderer, q) {
  const [c, m] = paintLeaves().map(cv => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
  const out = target(q.leaf, q.leaf, { mips: true, aniso: Math.min(4, q.aniso) });
  run(renderer, pass('uniform sampler2D uC,uM;void main(){gl_FragColor=vec4(texture(uC,vUv).rgb,texture(uM,vUv).r);}', { uC: { value: c }, uM: { value: m } }), out);
  c.dispose(); m.dispose(); return out.texture;
}

// ---------- growing meshes ----------
export class Build {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; this.k = 0; }
  v(p, n, u, v, m, f, ao, r) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.a.push(m, f, ao, r); return this.k++; }
  tube(pts, rad, sides, mat, flex = 0, ao = 1) {
    let len = 0; const base = this.k;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const s = unit(cross(t, Math.abs(t[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), w = cross(s, t); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      for (let j = 0; j <= sides; j++) { const q = j / sides * TAU, c = Math.cos(q), d = Math.sin(q), n = [s[0] * c + w[0] * d, s[1] * c + w[1] * d, s[2] * c + w[2] * d]; this.v([p[0] + n[0] * rad[i], p[1] + n[1] * rad[i], p[2] + n[2] * rad[i]], n, j / sides, len, mat, flex * i / pts.length, ao, 0); }
    });
    for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // a flat leaf picture, optionally curved along its length
  card(o, d, side, L, W, segs, droop, cell, flex, ao0, ao1, normal, rnd) {
    const cu = (cell & 3) / 4, cv = (cell >> 2) / 4, base = this.k;
    for (let i = 0; i <= segs; i++) for (let j = 0; j < 2; j++) {
      const s = i / segs, c = (j - .5) * W, p = [o[0] + d[0] * L * s + side[0] * c, o[1] + d[1] * L * s + side[1] * c - droop * L * s * s, o[2] + d[2] * L * s + side[2] * c];
      this.v(p, normal(p), cu + (.008 + .984 * s) / 4, cv + (.008 + .984 * j) / 4, 10 + cell, flex * s, lerp(ao0, ao1, s), rnd);
    }
    for (let i = 0; i < segs; i++) { const a = base + i * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); return g;
  }
}
export const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

function conifer(seed, o, lod) {
  const r = rng(seed), b = new Build(), H = o.H, lx = (r() - .5) * .05 + (o.lean || 0), lz = (r() - .5) * .05, rag = o.rag ?? .22;
  const axis = y => [lx * y * y / H + Math.sin(y * .21 + seed) * .006 * y * (o.wob || 1), y, lz * y * y / H + Math.cos(y * .17 + seed) * .006 * y * (o.wob || 1)];
  const ys = lod ? [-.7, .5, H * .35, H * .7, H] : [-.7, .15, .9, H * .1, H * .22, H * .36, H * .5, H * .64, H * .78, H * .9, H];
  b.tube(ys.map(axis), ys.map(y => o.r0 * (Math.pow(Math.max(0, 1 - y / H), .82) * .95 + .02) * (1 + (o.flare || .5) * Math.exp(-Math.max(y, 0) * 1.5))), lod ? 5 : 10, o.bark, .1, .9);
  const step = o.step * (lod ? 2.05 : 1), wide = lod ? 1.42 : 1; let y = o.cs * H, k = 0;
  while (y < H * .975) {
    const t = (y / H - o.cs) / (1 - o.cs), n = o.n + (r() < .5 ? 1 : 0), c = axis(y);
    for (let j = 0; j < n; j++) {
      if (r() < o.gap * (1 - t * .7)) continue;
      const a = (j + r() * .75) / n * TAU + k * 2.4, L = Math.max(.4, o.R * o.shape(t) * (.56 + .6 * r()) * (1 + rag * Math.sin(a * 2 + seed + y * .4) + rag * .7 * Math.sin(a + seed * 3 + y * 1.1))), pt = lerp(o.p0, o.p1, Math.pow(t, 1.35)) + (r() - .5) * .24;
      const rad = [Math.cos(a), 0, Math.sin(a)], d = [rad[0] * Math.cos(pt), Math.sin(pt), rad[2] * Math.cos(pt)], s0 = [-rad[2], 0, rad[0]], up = cross(s0, d), W = Math.min(L * o.w, o.wmax) * wide;
      const hue = r(), dr = o.droop * (1 - t * .6), sides = lod ? 2 : L > 1.3 ? 6 : 3;
      for (let k = 0; k < sides; k++) {
        const s = lod ? .3 + .42 * k + .1 * r() : .16 + .74 * (k + r() * .7) / sides, sg = k & 1 ? 1 : -1, sw = sg * (.55 + .5 * r()), fall = -.10 - .55 * r() * (1 - t);
        const at = [c[0] + d[0] * L * s, c[1] + d[1] * L * s - dr * L * s * s, c[2] + d[2] * L * s], e = unit([d[0] * Math.cos(sw) + s0[0] * Math.sin(sw), d[1] + fall, d[2] * Math.cos(sw) + s0[2] * Math.sin(sw)]);
        const l = Math.max(.35, L * (.62 - .34 * s) * (.7 + .5 * r())), q = unit(cross(e, [0, 1, 0])), v = cross(q, e), rl = (r() - .5) * 2.2, sd = [q[0] * Math.cos(rl) + v[0] * Math.sin(rl), q[1] * Math.cos(rl) + v[1] * Math.sin(rl), q[2] * Math.cos(rl) + v[2] * Math.sin(rl)];
        const ao = .40 + .34 * s + .2 * t; b.card(at, e, sd, l, Math.min(l * .72, o.wmax * .8) * wide, 1, .10, o.cell, .5 + L * .16, ao, Math.min(1, ao + .3), p => unit([rad[0] * .7 + e[0] * .3, .62 + .25 * (r() - .5), rad[2] * .7 + e[2] * .3]), r());
      }
      for (const roll of [r() < .5 ? .5 : -.5]) {
        const sd = mix3([s0[0] * Math.cos(roll), s0[1] * Math.cos(roll), s0[2] * Math.cos(roll)], up, Math.sin(roll)), nn = cross(sd, d), sg = nn[1] < 0 ? -1 : 1;
        b.card(c, d, sd, L, W, lod ? 1 : 3, dr, o.cell, .5 + L * .16, .34 + .2 * t, .82 + .18 * t, p => unit([rad[0] * .75 + nn[0] * .4 * sg, .62 + nn[1] * .3 * sg, rad[2] * .75 + nn[2] * .4 * sg]), hue);
      }
    }
    y += step * (.75 + .5 * r()) * (1 - t * .45); k++;
  }
  const top = axis(H * .955); for (let j = 0; j < (lod ? 2 : 3); j++) { const a = j * 1.05, sd = [Math.cos(a), 0, Math.sin(a)]; b.card(top, [0, 1, 0], sd, H * .058 + .3, o.R * .22 + .25, 1, 0, o.cell, .5, .8, 1, p => unit([p[0] - top[0], .8, p[2] - top[2]]), .5); }
  if (o.dead) for (let j = 0; j < (lod ? 3 : 11); j++) { const y0 = H * lerp(.1, o.cs + .06, r()), a = r() * TAU, d = [Math.cos(a) * .97, -.2 + r() * .3, Math.sin(a) * .97], c = axis(y0); b.card(c, unit(d), [0, 1, 0], .7 + 1.5 * r(), .35 + .5 * r(), 1, .06, 7, .3, .7, .9, () => unit([d[0], .4, d[2]]), .5); }
  b.R = o.R * 1.08; b.H = H; return b;
}

function broadleaf(seed, o, lod) {
  const r = rng(seed), b = new Build(), tips = [];
  const grow = (p, d, L, R, depth) => {
    const n = lod ? 2 : 5, pts = [p], rad = [R * (depth === o.depth ? 1.25 : 1)]; let q = p, e = d;
    for (let i = 1; i <= n; i++) { e = unit([e[0] + (r() - .5) * o.twist, e[1] + (r() - .5) * o.twist * .6 + o.up, e[2] + (r() - .5) * o.twist]); q = mix3(q, e, L / n); pts.push(q); rad.push(R * (1 - .4 * i / n)); }
    b.tube(pts, rad, lod ? 4 : depth > 1 ? 9 : 5, o.bark, .3 * (o.depth - depth), .85);
    if (depth === 0) { tips.push([q, 1]); return; }
    if (depth < o.depth && r() < o.along) tips.push([pts[Math.ceil(n * .6)], .8]);
    const kids = depth === o.depth ? o.first : 2 + (r() < .4 ? 1 : 0), a0 = r() * TAU;
    for (let k = 0; k < kids; k++) { const a = a0 + k / kids * TAU + (r() - .5) * .6, sp = o.spread * (.7 + .6 * r()), s = unit(cross(e, Math.abs(e[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = cross(s, e); const nd = unit([e[0] * Math.cos(sp) + (s[0] * Math.cos(a) + w[0] * Math.sin(a)) * Math.sin(sp), e[1] * Math.cos(sp) + (s[1] * Math.cos(a) + w[1] * Math.sin(a)) * Math.sin(sp), e[2] * Math.cos(sp) + (s[2] * Math.cos(a) + w[2] * Math.sin(a)) * Math.sin(sp)]); grow(q, nd, L * (.6 + .25 * r()), R * .6 * (kids > 2 ? .92 : 1), depth - 1); }
  };
  grow([0, -.4, 0], unit([(r() - .5) * o.lean, 1, (r() - .5) * o.lean]), o.trunk, o.r0, o.depth);
  const mid = tips.reduce((s, t) => mix3(s, t[0], 1 / tips.length), [0, 0, 0]);
  for (const [t, k] of tips) for (let j = 0; j < (lod ? 2 : o.cards); j++) {
    const S = o.leaf * k * (.75 + .5 * r()) * (lod ? 1.35 : 1), n = unit([r() - .5, r() * .8 + .1, r() - .5]), s = unit(cross(n, [r() - .5, r() - .5, r() - .5])), d = cross(n, s), c = mix3(t, unit([r() - .5, r() - .35, r() - .5]), S * .28), o0 = mix3(c, d, -S / 2);
    const low = Math.max(0, Math.min(1, (t[1] - mid[1]) / (o.H * .3) * .5 + .6));
    b.card(o0, d, s, S, S, 1, 0, o.cell, .5, .55 + .4 * low, .55 + .4 * low, p => unit([(p[0] - mid[0]) * .5 + (p[0] - t[0]), (p[1] - mid[1]) * .5 + (p[1] - t[1]) + S * .35, (p[2] - mid[2]) * .5 + (p[2] - t[2])]), r());
  }
  let top = 0, wide = 0; for (let i = 0; i < b.p.length; i += 3) top = Math.max(top, b.p[i + 1]);
  const s = o.H / top; for (let i = 0; i < b.p.length; i++) b.p[i] *= s; for (let i = 0; i < b.p.length; i += 3) wide = Math.max(wide, Math.hypot(b.p[i], b.p[i + 2]));
  b.R = wide; b.H = o.H; return b;
}

function snag(seed, o, lod) {
  const r = rng(seed), b = new Build(), H = o.H, ax = y => [Math.sin(y * .2 + seed) * .012 * y, y, Math.cos(y * .23) * .012 * y];
  const ys = lod ? [-.6, H * .5, H] : [-.6, .2, 1, H * .25, H * .5, H * .75, H * .93, H]; b.tube(ys.map(ax), ys.map((y, i) => i === ys.length - 1 ? .02 : o.r0 * (1 - .72 * y / H) * (1 + .5 * Math.exp(-Math.max(y, 0) * 1.4))), lod ? 5 : 9, o.bark, 0, 1);
  for (let j = 0; j < (lod ? 6 : 18); j++) { const y = H * (.22 + .72 * r()), a = r() * TAU, c = ax(y), L = (.5 + 2 * r()) * (1.15 - y / H), e = mix3(c, [Math.cos(a), .05 + .5 * r(), Math.sin(a)], L); b.tube([c, e], [.055, .012], 4, o.bark, .1, 1); if (r() < .35) b.card(e, unit([Math.cos(a), .2, Math.sin(a)]), [0, 1, 0], .8 + L * .5, .9, 1, 0, 7, .3, 1, 1, () => unit([Math.cos(a), .5, Math.sin(a)]), .5); }
  b.R = 2.4; b.H = H; return b;
}

// Trees on open rock: a bent trunk, a few heavy crooked limbs and flat pads of needles, longest away from the south-east
// winter wind. Without pads the same shape is a silver snag. Both levels of detail grow the same tree.
function gnarl(seed, o, lod) {
  const r = rng(seed), q = rng(seed + 500), b = new Build(), thin = p => lod ? [p[0], p[p.length >> 1], p[p.length - 1]] : p;
  const crawl = (p, d, L, n, kink, up) => { const P = [p]; let e = d; for (let i = 0; i < n; i++) { e = unit([e[0] + (r() - .5) * kink, e[1] + (r() - .5) * kink * .7 + up, e[2] + (r() - .5) * kink]); p = mix3(p, e, L / n); P.push(p); } return P; };
  const at = (P, t) => { const f = Math.min(P.length - 1.001, t * (P.length - 1)), i = f | 0; return mix3(P[i], [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]], f - i); };
  const pad = (c, d, S, k) => { for (let j = 0; j < (lod ? 1 : k); j++) {
    const a = (q() - .5) * 3, e = unit([d[0] * Math.cos(a) - d[2] * Math.sin(a), .12 + (q() - .5) * 1.1, d[0] * Math.sin(a) + d[2] * Math.cos(a)]), s0 = unit(cross(e, [0, 1, 0])), u = cross(s0, e), w = (q() - .5) * 2.4, sd = mix3([s0[0] * Math.cos(w), s0[1] * Math.cos(w), s0[2] * Math.cos(w)], u, Math.sin(w)), l = S * (.6 + .7 * q()) * (lod ? 1.7 : 1), c1 = [c[0] + (q() - .5) * S * .6, c[1] + (q() - .5) * S * .35, c[2] + (q() - .5) * S * .6];
    b.card(mix3(c1, e, -l * .4), e, sd, l, l * .85, 1, .06, o.cell, .5, .55, .95, p => unit([(p[0] - c[0]) * .6 + d[0] * .3, .85, (p[2] - c[2]) * .6 + d[2] * .3]), q());
  } };
  const T = crawl([0, -.5, 0], unit([o.lean, 1, (r() - .5) * o.lean]), o.H, 9, o.twist, o.up), fat = t => o.r0 * (Math.pow(1 - t, .75) * .93 + .05);
  if (lod) b.tube([0, 2, 4, 6, 9].map(i => T[i]), [0, 2, 4, 6, 9].map(i => fat(i / 9)), 5, o.bark, .1, .9); else b.tube(T, T.map((_, i) => fat(i / 9) * (i < 2 ? 1.25 - i * .2 : 1)), 9, o.bark, .1, .9);
  for (let j = 0; j < o.limbs; j++) {
    const t = lerp(o.cs, .97, (j + r() * .8) / o.limbs), a = j * 2.4 + r() * .9, k = 1 + o.wind * Math.cos(a), L = o.R * o.shape(t) * (.7 + .5 * r()) * k, p = lerp(o.p0, o.p1, t) + (r() - .5) * .3, d = [Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)], P = crawl(at(T, t), d, L, 5, o.kink, o.lift), dead = r() > 1 - o.dead * (1.2 - t), f = Math.min(fat(t) * .62, .03 + L * .028);
    b.tube(thin(P), thin(P.map((_, i) => f * (1 - i / 5.6))), lod ? 3 : 6, dead ? 7 : o.bark, .4, .85);
    const m = Math.max(2, Math.min(5, Math.round(L * 1.5)));
    for (let i = 0; i < m; i++) {
      const u = lerp(.38, 1, (i + r() * .7) / m), sg = i & 1 ? 1 : -1, w = sg * (.5 + .7 * r()), v = unit([d[0] * Math.cos(w) - d[2] * Math.sin(w), .12 + .3 * r(), d[0] * Math.sin(w) + d[2] * Math.cos(w)]), l = L * (.42 - .2 * u) * (.7 + .7 * r()), Q = crawl(at(P, u), v, l, 3, o.kink, o.lift);
      if (!lod) b.tube(Q, Q.map((_, i) => f * .42 * (1 - i / 3.4)), 4, dead ? 7 : o.bark, .6, .9);
      if (dead) { if (!lod && i & 1) b.card(at(Q, .4), v, unit([0, 1, .3]), .3 + l * .7, .2 + l * .3, 1, 0, 7, .5, .9, 1, () => unit([v[0], .5, v[2]]), q()); }
      else { pad(Q[3], v, o.pad, o.cards); if (l > .7 && !lod) pad(at(Q, .4), v, o.pad * .85, 1); }
    }
    if (!dead) pad(P[5], d, o.pad, o.cards);
  }
  if (o.dead < 1) for (let i = 0; i < 3; i++) pad(T[9], unit([r() - .5, .3, r() - .5]), o.pad, o.cards);
  let top = 0, wide = 0; for (let i = 1; i < b.p.length; i += 3) top = Math.max(top, b.p[i]);
  const s = o.H / top; for (let i = 0; i < b.p.length; i++) b.p[i] *= s; for (let i = 0; i < b.p.length; i += 3) wide = Math.max(wide, Math.hypot(b.p[i], b.p[i + 2]));
  b.R = wide; b.H = o.H; return b;
}

const fir = { cell: 0, bark: 0, n: 5, w: .62 }, flat = t => .55 + .45 * Math.sin(Math.min(1, t * 1.15) * 2.4), V = [
  // kind, smallest and largest height it is used for, where it grows, recipe.
  // out: only on open rock. in: never on open rock. edge: from this height up it no longer grows deep in the forest, where shade kills the low branches
  { kind: 0, lo: 25, hi: 99, seed: 3, make: conifer, o: { ...fir, H: 36, R: 5.9, r0: .47, cs: .33, step: .86, gap: .22, p0: -.3, p1: .6, droop: .2, wmax: 3.1, dead: 1, shape: t => (.62 + .38 * Math.min(1, t * 4)) * Math.pow(1 - t, .55) } },
  { kind: 0, lo: 25, hi: 99, seed: 14, make: conifer, o: { ...fir, H: 36, R: 6.4, r0: .52, cs: .26, step: .98, gap: .3, p0: -.22, p1: .5, droop: .22, wmax: 3.4, dead: 1, wob: 1.6, rag: .32, shape: t => (.7 + .3 * Math.sin(t * 17)) * Math.pow(1 - t, .45) } },
  { kind: 0, lo: 25, hi: 99, seed: 27, make: conifer, o: { ...fir, H: 36, R: 5.2, r0: .42, cs: .44, step: .8, gap: .2, p0: -.34, p1: .65, droop: .17, wmax: 2.9, dead: 1, shape: t => (.6 + .4 * Math.min(1, t * 3)) * Math.pow(1 - t, .6) } },
  { kind: 0, lo: 13, hi: 25, seed: 5, edge: 6, make: conifer, o: { ...fir, H: 19, R: 4.1, r0: .23, cs: .14, step: .56, gap: .14, p0: -.2, p1: .65, droop: .18, wmax: 2.3, dead: 1, shape: t => (.7 + .3 * Math.min(1, t * 4)) * Math.pow(1 - t, .68) } },
  { kind: 0, lo: 6, hi: 25, seed: 9, in: 1, make: conifer, o: { ...fir, H: 19, R: 3.5, r0: .19, cs: .42, step: .55, gap: .2, p0: -.2, p1: .6, droop: .18, wmax: 2.1, dead: 1, rag: .3, shape: t => Math.pow(1 - t, .6) } },
  { kind: 0, lo: 6, hi: 25, seed: 17, in: 1, make: conifer, o: { ...fir, H: 19, R: 3.3, r0: .24, cs: .5, step: .56, gap: .24, p0: -.1, p1: .6, droop: .15, wmax: 2.1, dead: 1, wob: 4, rag: .4, lean: .2, shape: t => (.75 + .25 * Math.sin(t * 11)) * Math.pow(1 - t, .45) } },
  { kind: 0, lo: 0, hi: 13, seed: 6, in: 1, edge: 6, make: conifer, o: { ...fir, H: 8, R: 2.3, r0: .1, cs: .05, step: .33, gap: .06, p0: .05, p1: .85, droop: .1, wmax: 1.3, shape: t => Math.pow(1 - t, .85) } },
  { kind: 0, lo: 0, hi: 22, seed: 112, out: 1, make: gnarl, o: { cell: 15, bark: 0, H: 10, R: 3.6, r0: .3, cs: .2, limbs: 17, lean: .10, twist: .22, up: .10, kink: .5, lift: .04, wind: .3, p0: -.15, p1: .45, dead: .16, pad: 1.15, cards: 6, shape: t => flat(t) * (1 - t * .25) } },
  { kind: 0, lo: 0, hi: 22, seed: 125, out: 1, make: gnarl, o: { cell: 15, bark: 0, H: 11, R: 3.4, r0: .27, cs: .12, limbs: 21, lean: .06, twist: .16, up: .12, kink: .42, lift: .05, wind: .2, p0: -.2, p1: .5, dead: .2, pad: 1.1, cards: 6, shape: t => Math.pow(1 - t, .42) } },
  { kind: 0, lo: 0, hi: 9, seed: 131, out: 1, make: conifer, o: { ...fir, H: 7, R: 2.5, r0: .14, cs: .04, step: .32, gap: .16, p0: .02, p1: .7, droop: .08, wmax: 1.4, wob: 3, rag: .4, shape: t => Math.pow(1 - t, .6) } },
  { kind: 1, lo: 0, hi: 99, seed: 21, edge: 6, make: conifer, o: { cell: 1, bark: 1, n: 5, w: .62, H: 20, R: 3.8, r0: .22, cs: .11, step: .58, gap: .12, p0: -.05, p1: .42, droop: .38, wmax: 2.2, shape: t => Math.pow(1 - t, .7) } },
  { kind: 1, lo: 6, hi: 99, seed: 23, in: 1, make: conifer, o: { cell: 1, bark: 1, n: 5, w: .62, H: 21, R: 3.6, r0: .2, cs: .4, step: .6, gap: .16, p0: -.05, p1: .42, droop: .34, wmax: 2.1, dead: 1, rag: .28, shape: t => Math.pow(1 - t, .62) } },
  { kind: 2, lo: 0, hi: 99, seed: 31, edge: 6, make: conifer, o: { cell: 2, bark: 2, n: 5, w: .66, H: 20, R: 4.5, r0: .38, flare: 1.1, cs: .03, step: .55, gap: .08, p0: -.15, p1: .55, droop: .36, wmax: 2.5, rag: .16, shape: t => (.85 + .15 * Math.sin(t * 13)) * Math.pow(1 - t, .62) } },
  { kind: 2, lo: 6, hi: 99, seed: 37, in: 1, make: conifer, o: { cell: 2, bark: 2, n: 5, w: .66, H: 21, R: 4.1, r0: .36, flare: 1.1, cs: .3, step: .6, gap: .14, p0: -.2, p1: .5, droop: .4, wmax: 2.4, dead: 1, rag: .26, shape: t => Math.pow(1 - t, .55) } },
  { kind: 3, lo: 0, hi: 99, seed: 41, in: 1, make: conifer, o: { cell: 3, bark: 3, n: 4, w: .9, H: 14, R: 2.7, r0: .16, cs: .42, step: .6, gap: .24, p0: .12, p1: .75, droop: .02, wmax: 2.1, wob: 4, dead: 1, rag: .3, shape: t => Math.sqrt(Math.max(.05, 1 - t * t)) } },
  { kind: 3, lo: 0, hi: 99, seed: 147, out: 1, make: gnarl, o: { cell: 14, bark: 3, H: 8, R: 3.7, r0: .24, cs: .3, limbs: 13, lean: .38, twist: .5, up: .11, kink: .75, lift: .09, wind: .35, p0: -.1, p1: .7, dead: .3, pad: .95, cards: 5, shape: flat } },
  { kind: 3, lo: 0, hi: 99, seed: 153, out: 1, make: gnarl, o: { cell: 14, bark: 3, H: 9, R: 3.2, r0: .22, cs: .22, limbs: 16, lean: .16, twist: .42, up: .12, kink: .65, lift: .10, wind: .25, p0: 0, p1: .8, dead: .24, pad: .92, cards: 5, shape: t => .7 + .4 * Math.sin(t * 9) } },
  { kind: 4, lo: 6, hi: 99, seed: 53, make: broadleaf, o: { cell: 4, bark: 4, H: 11, trunk: 2.9, r0: .2, depth: 4, first: 2, twist: .85, up: .07, spread: .62, lean: 1.3, along: .15, leaf: 1.35, cards: 4 } },
  { kind: 4, lo: 6, hi: 99, seed: 61, make: broadleaf, o: { cell: 4, bark: 4, H: 11, trunk: 2.1, r0: .2, depth: 4, first: 3, twist: .8, up: .10, spread: .5, lean: .8, along: .15, leaf: 1.35, cards: 4 } },
  { kind: 4, lo: 0, hi: 6, seed: 67, make: broadleaf, o: { cell: 4, bark: 4, H: 4.5, trunk: .5, r0: .075, depth: 4, first: 3, twist: .8, up: .06, spread: .6, lean: .8, along: .6, leaf: .85, cards: 4 } },
  { kind: 5, lo: 0, hi: 99, seed: 71, make: broadleaf, o: { cell: 5, bark: 5, H: 17, trunk: 3.6, r0: .24, depth: 4, first: 3, twist: .3, up: .09, spread: .52, lean: .3, along: .7, leaf: 2.3, cards: 6 } },
  { kind: 6, lo: 0, hi: 99, seed: 83, make: broadleaf, o: { cell: 6, bark: 6, H: 5, trunk: 1.1, r0: .13, depth: 4, first: 3, twist: .6, up: .03, spread: .75, lean: .5, along: .5, leaf: .95, cards: 4 } },
  { kind: 7, lo: 13, hi: 99, seed: 91, make: snag, o: { bark: 7, H: 15, r0: .25 } },
  { kind: 7, lo: 0, hi: 13, seed: 197, make: gnarl, o: { cell: 7, bark: 7, H: 7, R: 2.6, r0: .19, cs: .2, limbs: 15, lean: .25, twist: .4, up: .1, kink: .8, lift: .06, wind: .3, p0: 0, p1: .8, dead: 9, pad: 1, cards: 0, shape: flat } },
];
export { V, gnarl };

// Particular trees in photographs taken on the island in 2022, 2023 and 2025: x, z, recipe seed, height, and the way it leans (degrees from
// north). The nearest surveyed tree takes the shape. Phone positions are good to about five metres, so these are close but not exact.
const PORTRAITS = [
  [-1020.6, -1247.2, 147, 6.5, 330], // the crooked pine over the water at the north-west point
  [499, 958.5, 153, 8.5, 250], // pine leaning off a boulder, above fallen silver branches
  [712.2, 970.2, 147, 5.5, 330], [709.2, 978.6, 147, 6, 60], [708.6, 981.6, 153, 6.5, 80], [712.8, 981.2, 153, 6, 100], // the pines round the bench
  [716.5, 975, 153, 7, 200], [719.5, 975.6, 197, 5, 160], // the pine and the dead tree left of the view over Texada
  [379, 793, 153, 8, 260], [374, 797, 61, 4.5, 20], // the pine and arbutus below Gibraltar
  [583, 970.5, 112, 9, 60], [589.5, 971, 125, 10, 40], [595, 968, 112, 7, 90], // three firs along the skyline west of the high point
  [-1021, -1225, 17, 17, 150], [-1022.4, -1223.8, 53, 9, 330], [-1023.2, -1228.5, 9, 17, 0], // leaning fir, red arbutus and straight fir at the north-west shore
  [-1039.5, -811, 17, 18, 0], [-1039.6, -809.6, 17, 18, 180], // twin firs growing apart from one root
];

// ---------- light on leaves and bark ----------
const TREELIGHT = /* glsl */`
uniform sampler2D uLeaf;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 treeLight(vec3 base,vec3 n,vec3 P,float ao,float thin){
  vec2 s=shadowAt(P.xz);float under=s.x-P.y;
  float v=exp(-max(under-.9,0.)*mix(1.1,.34,thin))*smoothstep(-.3,.6,uKeyDir.y+.36);
  if(thin<.5){v=smoothstep(-s.y,s.y,-under);if(v<.9){float k=textureLod(uNoise,(P.xz+P.y*vec2(.8,.6))*.045+uTime*.0015,0.).r;v=max(v,smoothstep(.60,.70,k)*.75*(1.-smoothstep(8.,40.,under)));}}
  float top=textureLod(uSurf,tileUv(P.xz),3.).g,occ=mix(.54,1.,exp(-max(top-P.y,0.)*.07));
  vec3 V=normalize(uCam-P);float ndl=dot(n,uKeyDir),back=pow(sat(dot(-V,uKeyDir)),4.);
  vec3 lit=uKeyCol*v*(mix(sat(ndl),sat(ndl*.66+.34),thin)*mix(.55,1.,ao)+thin*back*.8*ao);
  vec3 c=base*(lit+ambient(n,ao*occ)+lamp(P,n));
  return c;
}
vec3 bark(float k,vec2 uv,vec3 P,vec3 n,float girth){
  float a=texture(uNoise,vec2(uv.x*girth,uv.y*.26)).r,b=texture(uNoise,vec2(uv.x*girth*2.7,uv.y*.95)).g,f=texture(uNoise,vec2(uv.x*girth*1.3,uv.y*.022)).g;
  float ridge=smoothstep(.36,.62,a*.6+b*.4);vec3 c;
  if(k<.5){float pl=texture(uNoise,vec2(uv.x*girth*1.6,uv.y*.62)).g;ridge*=smoothstep(.34,.5,pl);c=mix(vec3(.15,.12,.105),mix(vec3(.37,.32,.28),vec3(.45,.405,.36),pl),ridge)*(.8+.4*b);}
  else if(k<1.5)c=mix(vec3(.17,.14,.12),vec3(.38,.335,.29),ridge);
  else if(k<2.5)c=mix(vec3(.24,.16,.115),vec3(.47,.36,.285),smoothstep(.35,.65,f*.7+b*.3));
  else if(k<3.5)c=mix(vec3(.13,.115,.105),vec3(.34,.305,.275),ridge);
  else if(k<4.5){ // arbutus: papery bark curling off smooth orange and green wood
    float q=texture(uNoise,vec2(uv.x*1.0,uv.y*.23)+.3).r,pe=smoothstep(.50,.56,q+.10*(b-.5));c=mix(vec3(.415,.215,.15),vec3(.45,.34,.21),smoothstep(.46,.70,texture(uNoise,vec2(uv.x,uv.y*.17)).g));c=mix(c,vec3(.27,.155,.125)*(.75+.5*b),pe*.85);}
  else if(k<5.5){c=mix(vec3(.33,.32,.30),vec3(.58,.57,.545),smoothstep(.3,.62,b));c=mix(c,vec3(.17,.165,.16),smoothstep(.60,.68,texture(uNoise,vec2(uv.x*2.,uv.y*.7)).g));}
  else if(k<6.5)c=mix(vec3(.25,.235,.21),vec3(.46,.44,.40),b);
  else if(k>8.5){c=mix(vec3(.115,.085,.065),vec3(.33,.255,.19),smoothstep(.3,.7,texture(uNoise,vec2(P.x+P.z,P.y*1.1)*.8).g));}
  else if(k>7.5)c=mix(vec3(.62,.54,.46),vec3(.80,.75,.68),b);
  else c=mix(vec3(.31,.285,.26),vec3(.62,.585,.54),smoothstep(.3,.7,texture(uNoise,vec2(uv.x*girth*1.5,uv.y*.075)).g*.62+b*.38))*(.72+.5*texture(uNoise,vec2(uv.x*girth*.5,uv.y*.23)).r);
  // moss on the shaded side near the ground
  float mo=smoothstep(.45,.62,texture(uNoise,P.xz*.4+P.y*.21).r+.18*(-n.z))*smoothstep(5.,.4,uv.y)*(k>3.5&&k<4.5||k>6.5?.25:.85);
  #ifdef DOWN
  mo=smoothstep(.40,.60,texture(uNoise,P.xz*.35+P.y*.21).r+.22*(n.y-.55))*texture(uCover1,tileUv(P.xz)).r*(k>7.5?0.:k>6.5?.3:1.);
  #endif

  return mix(c,vec3(.36,.335,.175)*(.6+.8*b),mo*.7);
}`;

const TREE_VERT = /* glsl */`
attribute vec4 aux;varying vec3 vP,vN;varying vec2 vUv;varying vec4 vA;varying vec4 vF;
#ifndef BAKE
attribute vec4 iA,iB;uniform vec4 uFade;
#endif
void main(){
  vUv=uv;vA=aux;
  #ifdef BAKE
    vP=position;vN=normal;vF=vec4(0.,1.,.5,0.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  #else
    float s=iA.w;vec3 p=position*vec3(s*iB.z,s,s*iB.z),n=normal/vec3(iB.z,1.,iB.z);
    p.xz=vec2(p.x*iB.x-p.z*iB.y,p.x*iB.y+p.z*iB.x);n.xz=vec2(n.x*iB.x-n.z*iB.y,n.x*iB.y+n.z*iB.x);
    float d=distance(uCam.xz,iA.xz),w0=1.-smoothstep(uFade.x,uFade.y,d),w1=1.-smoothstep(uFade.z,uFade.w,d);
    #ifdef LOD1
      vF=vec4(w0,w1,iB.w,0.);
    #else
      vF=vec4(-1.,w0,iB.w,0.);
    #endif
    p=sway(p,iA.xz,p.y*p.y*.00065+aux.y*.05);
    p+=aux.y*uWind*.045*sin(uTime*vec3(2.1,3.3,2.6)+position.yzx*1.9+iB.w*40.);
    vP=p+iA.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #endif
}`;

const TREE_FRAG = /* glsl */`
varying vec3 vP,vN;varying vec2 vUv;varying vec4 vA;varying vec4 vF;uniform float uMode,uTexel;
void main(){
  #ifndef BAKE
    float g=ign(gl_FragCoord.xy);if(g<vF.x||g>=vF.y)discard;
  #endif
  vec3 n=normalize(vN),base;float a=1.,thin=0.,needle=0.;
  if(vA.x>9.){
    vec4 t=texture(uLeaf,vUv);vec2 dx=dFdx(vUv)*uTexel,dy=dFdy(vUv)*uTexel;float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
    // needles smaller than a pixel would close up into solid shapes, so break them with noise as they shrink
    needle=(vA.x<13.5||vA.x>23.5)?sat(mip*.6):0.;a=t.a*(1.+mip*(vA.x>23.5?.16:.28))+(texture(uNoise,vUv*9.+vF.z).g-.5+(texture(uNoise,vUv*31.+vF.z).r-.5)*.8)*1.9*needle*step(.02,t.a);a=(a-.45)/max(fwidth(a),.001)+.5;if(a<.35)discard;
    base=toLin(t.rgb);if(vA.x<13.5||vA.x>23.5)base=mix(base,dot(base,vec3(.3,.6,.1))*vec3(1.08,1.,.66),.32);thin=vA.x>16.5&&vA.x<17.5?0.:1.;
    base*=mix(vec3(1.12,1.0,.82),vec3(.88,.97,1.0),fract(vF.z*7.3))*(.80+.4*fract(vF.z*3.7))*(.86+.28*vA.w);if(vA.x>23.5)base*=.55+.7*vA.w;
  }else base=toLin(bark(vA.x,vUv,vP,n,3.));
  #ifdef BAKE
    // pictures are small, so give each crown the light and dark clumps that single leaves would make
    if(thin>.5){float k=smoothstep(.33,.66,texture(uNoise,vP.xz*.10+vP.y*.12).r*.45+texture(uNoise,vP.xy*.33+vP.z*.29).g*.58),wide=step(12.5,vA.x);base*=mix(mix(.72,.40,wide),mix(1.22,1.50,wide),k)*(.84+.26*n.y);}
    if(uMode<.5)gl_FragColor=vec4(sqrt(base*mix(.55,1.,vA.z)),1.);
    else{vec3 v=(viewMatrix*vec4(n,0.)).xyz;gl_FragColor=vec4(v*.5+.5,thin*(vA.x<13.5||vA.x>23.5?.55:1.));}
  #else
    #ifdef DOWN
    if(!gl_FrontFacing)n=-n;float can=texture(uCover1,tileUv(vP.xz)).r;vec3 c=base*(uKeyCol*keyVis(vP+n*.2,can)*sat(dot(n,uKeyDir))+ambient(n,mix(1.,.8,can)*vA.z*(.55+.45*smoothstep(-.5,.5,n.y)))+lamp(vP,n));
    #else
    vec3 c=treeLight(base,n,vP,vA.z,thin*(vA.x<13.5||vA.x>23.5?.55:1.));
    #endif
    if(thin>.5&&vA.x>13.5&&vA.x<14.5){vec3 V=normalize(uCam-vP);c+=uKeyCol*pow(sat(dot(n,normalize(V+uKeyDir))),18.)*.035*exp(-max(shadowAt(vP.xz).x-vP.y,0.));}
    gl_FragColor=vec4(finish(haze(c,vP)),a);
  #endif
}`;

const PICK = Array.from({ length: 8 }, (_, k) => V.map((v, i) => [v, i]).filter(([v]) => v.kind === k));
const EL = [0, .72]; // looking level, and looking down

export class Forest {
  constructor(renderer, world, leaf, q) {
    this.world = world; this.q = q; const T = this.trees = world.trees, n = T.n;
    T.y = new Float32Array(n); T.r = new Float32Array(n); T.v = new Uint8Array(n); T.wide = new Float32Array(n); T.trunk = new Float32Array(n);
    T.turn = new Float32Array(n); T.open = new Uint8Array(n); this.settle();
    // LOD0 and LOD1 meshes
    this.var = V.map(v => { const a = v.make(v.seed, v.o, 0), b = v.make(v.seed, v.o, 1); return { H: a.H, R: a.R, r0: v.o.r0, geo: [a.geometry(), b.geometry()] }; });
    for (let i = 0; i < n; i++) {
      const h = T.h[i], site = T.open[i], c = PICK[T.kind[i]].filter(([v]) => h >= v.lo && h < v.hi && !(site === 1 ? v.in : v.out || site === 2 && h >= v.edge)), vi = T.shape?.get(i) ?? c[Math.floor(frac(i, 1) * c.length)][1], S = this.var[vi], w = .82 + .36 * frac(i, 2);
      T.v[i] = vi; T.y[i] = world.ground(T.x[i], T.z[i]) - .08; T.wide[i] = w; T.r[i] = S.R / S.H * h * w * (T.kind[i] === 7 ? .25 : .92); T.trunk[i] = S.r0 / S.H * h * w;
    }
    this.fade = { value: new THREE.Vector4(q.tree0 * .93, q.tree0, q.tree1 * .94, q.tree1) };
    const uni = { uLeaf: { value: leaf }, uFade: this.fade, uTexel: { value: q.leaf }, uMode: { value: 0 } };
    const mk = d => material({ vertPre: SWAY, fragPre: TREELIGHT, vert: TREE_VERT, frag: TREE_FRAG, side: THREE.DoubleSide, uniforms: uni, defines: d, a2c: q.msaa });
    this.group = new THREE.Group(); const mats = [mk({}), mk({ LOD1: 1 })];
    this.lists = [0, 1].map(l => this.var.map(S => {
      const cap = l ? 900 : 260, g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'aux']) g.setAttribute(k, S.geo[l].getAttribute(k)); g.setIndex(S.geo[l].index);
      const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
      const m = new THREE.Mesh(g, mats[l]); m.frustumCulled = false; m.renderOrder = l ? 2 : 1; this.group.add(m); return { A, B, g, m, n: 0, cap };
    }));
    this.paint(renderer, uni); this.billboards(leaf);
    this.sphere = new THREE.Sphere();
  }

  // The map data says roughly which species grow where. Photographs add the rest: bent trees and dead ones on open rock,
  // cedar and alder instead of arbutus round the field, and arbutus that stays small under tall firs.
  settle() {
    const T = this.trees, w = this.world, K = T.kind; if (T.mapped) K.set(T.mapped); else T.mapped = K.slice(); // runs again when the graphics level changes
    for (let i = 0; i < T.n; i++) {
      const x = T.x[i], z = T.z[i], h = T.h[i]; let can = 0, rock = 0, mead = 0; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) { const c = w.cover(x + a, z + b); can += c.canopy / 5; rock += c.rock / 5; mead += c.meadow / 5; }
      const a = frac(i, 11), high = w.ground(x, z) > 98 && h < 15, open = mead < .25 && h < 22 && (can < .55 || rock > .34 || high); T.turn[i] = frac(i, 4) * TAU;
      if (K[i] === 4) { if (mead > .2) K[i] = a < .5 ? 2 : 5; else if (h > 13 && a < .75) K[i] = 0; }
      else if (open && K[i] < 3 && h < 14) K[i] = a < .06 ? 7 : a < .32 ? 3 : 0;
      else if (K[i] === 3 && h > 18) K[i] = 0;
      if (!open && can > .72) T.open[i] = 2; if (open) { T.open[i] = 1; T.turn[i] = -2.36 + (frac(i, 4) - .5) * 2.4; }
    }
    T.shape = new Map(); for (const [x, z, seed, h, lean] of PORTRAITS) { const c = q => Math.floor((q + 2048) / 64); let best = -1, d = 24; w.near(T, x, z, 24, (i, dx, dz) => { const l = Math.hypot(dx, dz); if (l < d && !T.shape.has(i) && T.h[i] > 1 && c(x) === c(T.x[i]) && c(z) === c(T.z[i])) { d = l; best = i; } }); if (best < 0) continue; // a tree has to stay in its own 64 m square
      const v = V.findIndex(v => v.seed === seed); T.shape.set(best, v); K[best] = V[v].kind; T.h[best] = h; T.turn[best] = (lean - 90) * Math.PI / 180; T.x[best] = x; T.z[best] = z; }
  }

  // take four pictures of every tree: two sides, level and from above
  paint(renderer, uni) {
    const size = this.q.imp, tall = size * 1.5, cols = 12, rows = Math.ceil(V.length * 4 / cols), cw = Math.floor(size / cols), ch = Math.floor(tall / rows);
    const mk = () => new THREE.WebGLRenderTarget(size, tall, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const col = mk(), nor = mk(), mat = material({ fragPre: TREELIGHT, vert: TREE_VERT, frag: TREE_FRAG, side: THREE.DoubleSide, uniforms: { ...uni, uMode: { value: 0 } }, defines: { BAKE: 1 } });
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(this.var[0].geo[0], mat); mesh.frustumCulled = false; scene.add(mesh); this.table = [];
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400), old = renderer.getRenderTarget(), ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.autoClear = false;
    [col, nor].forEach((t, mode) => {
      mat.uniforms.uMode.value = mode; mat.uniformsNeedUpdate = true; t.viewport.set(0, 0, size, tall); renderer.setRenderTarget(t); renderer.setClearColor(0x000000, 0); renderer.clear();
      this.var.forEach((S, v) => {
        const hh = Math.max(S.H * .525, S.H * .5 * Math.cos(EL[1]) + S.R * Math.sin(EL[1]) + .3), hw = S.R * 1.12 + .2; if (!mode) this.table.push(new THREE.Vector4(hw / S.H, hh / S.H, v * 4, 0));
        mesh.geometry = S.geo[0];
        for (let k = 0; k < 4; k++) {
          const e = EL[k >> 1], a = (k & 1) * 1.9 + .3, i = v * 4 + k, x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
          cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix(); cam.position.set(Math.cos(a) * Math.cos(e) * 150, S.H / 2 + Math.sin(e) * 150, Math.sin(a) * Math.cos(e) * 150); cam.lookAt(0, S.H / 2, 0); cam.updateMatrixWorld();
          t.viewport.set(x + 1, y + 1, cw - 2, ch - 2); renderer.setRenderTarget(t); renderer.render(scene, cam);
        }
      });
    });
    renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(cc, ca); this.pics = { col: col.texture, nor: nor.texture, cols, cw: cw / size, ch: ch / tall, size };
  }

  billboards() {
    const T = this.trees, P = this.pics, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.bA = new THREE.InstancedBufferAttribute(new Float32Array(T.n * 4), 4); this.bB = new THREE.InstancedBufferAttribute(new Float32Array(T.n * 3), 3); this.bA.setUsage(THREE.DynamicDrawUsage); this.bB.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.bA); g.setAttribute('iB', this.bB);
    const m = material({
      uniforms: { uCol: { value: P.col }, uNor: { value: P.nor }, uTab: { value: this.table }, uCell: { value: new THREE.Vector4(P.cols, P.cw, P.ch, P.size) }, uFade: this.fade, uLeaf: { value: null } }, fragPre: TREELIGHT, a2c: this.q.msaa, side: THREE.DoubleSide,
      vert: /* glsl */`
        attribute vec4 iA;attribute vec3 iB;uniform vec4 uTab[${V.length}];uniform vec4 uCell,uFade;varying vec3 vP,vR,vU,vF3;varying vec2 vUv;varying vec4 vA;
        void main(){
          vec4 t=uTab[int(iB.x+.5)];float h=iA.w;vec3 c=iA.xyz+vec3(0.,h*.5,0.),to=uCam-c;float d=length(to.xz),el=atan(max(to.y,0.),d);
          vA.x=1.-smoothstep(uFade.z,uFade.w,distance(uCam.xz,iA.xz));if(vA.x>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float pic=floor(fract(iB.z*5.3)*2.),above=step(.36+.12*fract(iB.z*9.1),el),flip=fract(iB.z*3.1)<.5?-1.:1.;
          vec3 F=normalize(vec3(to.x,above>.5?to.y:0.,to.z)),R=normalize(cross(vec3(0.,1.,0.),F)),Up=cross(F,R);
          float sw=uWind*h*h*.0004*(.6+.4*sin(uTime*1.3+iA.x*.21+iA.z*.13))*step(0.,position.y);
          vP=c+R*position.x*t.x*h*iB.y+Up*position.y*t.y*h+vec3(sw,0.,sw*.55);vR=R*flip;vU=Up;vF3=F;vA.yzw=vec3(iB.z,h,iB.y);
          float i=t.z+above*2.+pic;vec2 o=vec2(mod(i,uCell.x),floor(i/uCell.x));vec2 q=vec2(position.x*flip,position.y)*.5+.5;vUv=(o+mix(vec2(.012),vec2(.988),q))*uCell.yz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        }`,
      frag: /* glsl */`
        varying vec3 vP,vR,vU,vF3;varying vec2 vUv;varying vec4 vA;uniform sampler2D uCol,uNor;uniform vec4 uCell;
        void main(){
          if(ign(gl_FragCoord.xy)<vA.x)discard;
          vec4 t=texture(uCol,vUv);vec2 dx=dFdx(vUv)*uCell.w*vec2(1.,1.5),dy=dFdy(vUv)*uCell.w*vec2(1.,1.5);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
          float a=t.a*(1.+mip*.22);a=(a-.42)/max(fwidth(a),.001)+.5;if(a<.35)discard;
          // colours fade to black at the cut-out edge, so divide by coverage to get the leaf colour back
          float cov=max(t.a,.12);t.rgb=min(t.rgb/cov,1.);vec4 m=texture(uNor,vUv);vec3 n=min(m.xyz/cov,1.)*2.-1.;m.a=sat(m.a/cov);
          float far=smoothstep(150.,900.,distance(uCam,vP));n.xy+=(texture(uNoise,vUv*uCell.x*1.7+vA.y).rg-.5)*1.5*sat(m.a*1.8)*(1.-.6*far);n=normalize(vR*n.x+vU*n.y+vF3*n.z);
          // from far away a forest shows its shaded side when the sun is behind it
          vec3 base=t.rgb*t.rgb*mix(.90,.52*mix(.42,1.,smoothstep(-.75,.35,dot(normalize(uCam-vP),uKeyDir))),far)*mix(vec3(1.12,1.0,.82),vec3(.88,.97,1.0),fract(vA.y*7.3))*(.80+.4*fract(vA.y*3.7));
          vec3 P=vP+vF3*vA.z*.045+n*vA.z*.05+vec3(0.,vA.z*.02,0.);vec3 c=treeLight(base,n,P,.95,max(m.a,.5)*(1.-.88*far));
          gl_FragColor=vec4(finish(haze(wet(c,vP),vP)),a);
        }`,
    });
    this.far = new THREE.Mesh(g, m); this.far.frustumCulled = false; this.far.renderOrder = 4; this.group.add(this.far); this.at = new THREE.Vector2(1e9, 0);
  }

  // nearest first, so hidden trees cost little
  order(x, z) {
    this.at.set(x, z); const T = this.trees, c = [], A = this.bA.array, B = this.bB.array;
    for (let k = 0; k < 4096; k++) if (T.start[k + 1] > T.start[k]) c.push([(((k & 63) + .5) * 64 - 2048 - x) ** 2 + (((k >> 6) + .5) * 64 - 2048 - z) ** 2, k]);
    c.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [, k] of c) for (let i = T.start[k]; i < T.start[k + 1]; i++) { const a = n * 4, b = n * 3; A[a] = T.x[i]; A[a + 1] = T.y[i]; A[a + 2] = T.z[i]; A[a + 3] = T.h[i]; B[b] = T.v[i]; B[b + 1] = T.wide[i]; B[b + 2] = frac(i, 3); n++; }
    this.bA.needsUpdate = this.bB.needsUpdate = true; this.far.geometry.instanceCount = n;
  }

  update(cam, frustum) {
    if ((cam.x - this.at.x) ** 2 + (cam.z - this.at.y) ** 2 > 3600) this.order(cam.x, cam.z);
    const T = this.trees, f = this.fade.value, s = this.sphere, [L0, L1] = this.lists; for (const l of this.lists) for (const e of l) e.n = 0;
    const put = (e, i) => { if (e.n >= e.cap) return; const o = e.n++ * 4, A = e.A.array, B = e.B.array, S = this.var[T.v[i]], a = T.turn[i]; A[o] = T.x[i]; A[o + 1] = T.y[i]; A[o + 2] = T.z[i]; A[o + 3] = T.h[i] / S.H; B[o] = Math.cos(a); B[o + 1] = Math.sin(a); B[o + 2] = T.wide[i]; B[o + 3] = frac(i, 3); };
    this.world.near(T, cam.x, cam.z, f.w, (i, dx, dz) => {
      const h = T.h[i]; s.center.set(T.x[i], T.y[i] + h / 2, T.z[i]); s.radius = h * .55 + T.r[i] * .5; if (!frustum.intersectsSphere(s)) return;
      const d = Math.hypot(dx, dz); if (d < f.y) put(L0[T.v[i]], i); if (d > f.x) put(L1[T.v[i]], i);
    });
    for (const l of this.lists) for (const e of l) { e.g.instanceCount = e.n; e.m.visible = e.n > 0; if (e.n) { for (const a of [e.A, e.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, e.n * 4); a.needsUpdate = true; } } }
  }
}
export { TREELIGHT, TREE_FRAG, COMMON };
