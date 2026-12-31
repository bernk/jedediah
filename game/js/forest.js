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
// Twelve cells, 4 across and 3 down: fir, hemlock, cedar, pine, arbutus, maple, fruit blossom, twigs, fern, salal, rush, kelp
export const CELLS = { fir: 0, hemlock: 1, cedar: 2, pine: 3, arbutus: 4, maple: 5, fruit: 6, twigs: 7, fern: 8, salal: 9, rush: 10, kelp: 11 };
function paintLeaves() {
  const mk = () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1536; const g = c.getContext('2d'); g.lineCap = 'round'; g.save(); return g; };
  const C = mk(), M = mk(), r = rng(11); M.fillStyle = '#000'; M.fillRect(0, 0, 2048, 1536);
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
  cell(0, '#38442a'); spray({ gap: 5, len: 14, w: 2.1, ang: .95, bend: 1.1, stem: 2.6, sub: .15, fork: .9, n: 1, hue: 100, sat: 22, lo: 13, hi: 29, tip: .86 }, 40, 236);
  cell(1, '#404e2f'); spray({ gap: 4.6, len: 9, w: 2.2, ang: 1.15, bend: 1.2, stem: 2, sub: .17, fork: .95, n: 1, hue: 96, sat: 23, lo: 16, hi: 31, tip: .9 }, 42, 236);
  cell(2, '#475430'); spray({ gap: 5, len: 10, w: 3.3, ang: .55, bend: 1.3, stem: 2.2, sub: .19, fork: .8, n: 1, hue: 86, sat: 27, lo: 17, hi: 32, tip: .93 }, 34, 232);
  cell(3, '#424d28');
  for (let i = 0; i < 26; i++) { const t = i / 26, s = i & 1 ? 1 : -1, x = 20 + t * 380, a = s * (.75 - t * .4), L = (120 + 90 * r()) * (1 - t * .55), ex = x + Math.cos(a) * L, ey = 256 + Math.sin(a) * L; line(x, 256, ex, ey, 3.4, hsl(26, 20, 24)); for (let k = 0; k < 95; k++) { const u = .5 + .5 * r(), q = a + (r() - .5) * 2.5, l = 24 + 20 * r(), bx = lerp(x, ex, u), by = lerp(256, ey, u); line(bx, by, bx + Math.cos(q) * l, by + Math.sin(q) * l, 1.7, hsl(84 + r() * 12, 30, 17 + 20 * r())); } }
  line(0, 256, 420, 256, 6, hsl(26, 18, 24));
  const rosette = (n, R, l, w, col) => { const L = []; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; L.push([256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - .5) * 1.6, d]); } L.sort((p, q) => q[3] - p[3]); L.forEach((p, i) => { const [h, s, li] = col(r(), i / n); leaf(p[0], p[1], p[2], l * (.7 + .5 * r()), w * (.8 + .4 * r()), h, s, li); }); };
  cell(4, '#4c5a30'); for (let i = 0; i < 9; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 170, 256 + Math.sin(a) * 170, 5, hsl(16, 48, 36)); }
  rosette(320, 208, 40, 11.5, (q, t) => q > .978 ? [34, 46, 40] : [94 + q * 14, 19 + q * 6, 12 + 12 * t + q * 8]);
  cell(5, '#5a7030'); for (let i = 0; i < 8; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180, 3, hsl(30, 14, 30)); }
  rosette(360, 210, 34, 15, (q, t) => [84 + q * 14, 26 + q * 8, 15 + 11 * t + q * 7]);
  cell(6, '#69784a'); for (let i = 0; i < 11; i++) { const a = r() * TAU; line(256, 256, 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 4, hsl(26, 10, 32)); }
  rosette(110, 200, 34, 11, q => [80 + q * 12, 34, 27 + q * 14]);
  for (let i = 0; i < 62; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 200, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, s = 8 + 5 * r(); both((g, m) => { for (let k = 0; k < 5; k++) { g.fillStyle = m ? '#fff' : hsl(345, 40, 86 + (k * 7 % 5) * 2); g.beginPath(); g.arc(x + Math.cos(k * TAU / 5) * s * .7, y + Math.sin(k * TAU / 5) * s * .7, s * .62, 0, TAU); g.fill(); } if (!m) { g.fillStyle = '#d9b451'; g.beginPath(); g.arc(x, y, s * .28, 0, TAU); g.fill(); } }); }
  cell(7, '#4d463f'); const bare = (x, y, a, L, w, d) => { let px = x, py = y, b = a; const n = 7; for (let i = 0; i < n; i++) { b += (r() - .5) * .4; const nx = px + Math.cos(b) * L / n, ny = py + Math.sin(b) * L / n; line(px, py, nx, ny, w * (1 - i / n * .6), hsl(28, 9, 20 + 15 * r())); if (d && r() < .75) bare(nx, ny, b + (r() < .5 ? -1 : 1) * (.5 + .5 * r()), L * (.7 - i / n * .5), w * .55, d - 1); px = nx; py = ny; } };
  bare(4, 256, 0, 480, 9, 3); bare(4, 256, .12, 380, 6, 3); bare(4, 256, -.16, 400, 6, 3);
  cell(8, '#4e6428'); for (let i = 0; i < 62; i++) { const t = i / 62, x = 20 + t * 475, l = 150 * Math.pow(Math.sin(Math.min(1, t * 1.05 + .10) * Math.PI), .72) * (.92 + .1 * r()); for (const s of [-1, 1]) leaf(x, 256, s * (1.36 - t * .35), l, 6.2, 86 + 10 * r(), 29, 17 + 12 * r()); } line(2, 256, 500, 256, 4, hsl(58, 30, 34));
  cell(9, '#40522a'); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (r() - .5) * 1.9; line(256, 505, 256 + Math.cos(a) * 330, 505 + Math.sin(a) * 330, 4, hsl(8, 30, 30)); }
  for (let i = 0; i < 125; i++) { const a = -Math.PI / 2 + (r() - .5) * 2.2, d = 120 + 330 * Math.sqrt(r()); leaf(256 + Math.cos(a) * d * .72, 500 + Math.sin(a) * d, r() * TAU, 62 + 22 * r(), 25, 92 + r() * 14, 32, 15 + 17 * r()); }
  cell(10, '#6c7040'); for (let i = 0; i < 95; i++) { const x = 256 + (r() - .5) * 250, a = -Math.PI / 2 + (x - 256) / 520 + (r() - .5) * .35, L = 220 + 250 * r(); let px = x * .5 + 128, py = 508, b = a; for (let k = 0; k < 6; k++) { b += (a + Math.PI / 2) * .13; const nx = px + Math.cos(b) * L / 6, ny = py + Math.sin(b) * L / 6; line(px, py, nx, ny, 5.4 * (1 - k / 7), hsl(62 + 22 * r(), 26, 26 + 22 * r())); px = nx; py = ny; } }
  cell(11, '#4b3d18'); for (let i = 0; i < 26; i++) { let px = 256 + (r() - .5) * 110, py = 505, b = -Math.PI / 2 + (r() - .5) * .9; for (let k = 0; k < 9; k++) { b += (r() - .5) * .5; const nx = px + Math.cos(b) * 50, ny = py + Math.sin(b) * 50; line(px, py, nx, ny, 17 - k, hsl(42 + 10 * r(), 46, 14 + 13 * r())); px = nx; py = ny; } }
  return [C.canvas, M.canvas];
}

export function bakeLeaves(renderer, q) {
  const [c, m] = paintLeaves().map(cv => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
  const out = target(q.leaf, q.leaf * .75, { mips: true, aniso: Math.min(4, q.aniso) });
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
    const cu = (cell & 3) / 4, cv = (cell >> 2) / 3, base = this.k;
    for (let i = 0; i <= segs; i++) for (let j = 0; j < 2; j++) {
      const s = i / segs, c = (j - .5) * W, p = [o[0] + d[0] * L * s + side[0] * c, o[1] + d[1] * L * s + side[1] * c - droop * L * s * s, o[2] + d[2] * L * s + side[2] * c];
      this.v(p, normal(p), cu + (.008 + .984 * s) / 4, cv + (.008 + .984 * j) / 3, 10 + cell, flex * s, lerp(ao0, ao1, s), rnd);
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
  const r = rng(seed), b = new Build(), H = o.H, lx = (r() - .5) * .05, lz = (r() - .5) * .05;
  const axis = y => [lx * y * y / H + Math.sin(y * .21 + seed) * .006 * y * (o.wob || 1), y, lz * y * y / H + Math.cos(y * .17 + seed) * .006 * y * (o.wob || 1)];
  const ys = lod ? [-.7, .5, H * .35, H * .7, H] : [-.7, .15, .9, H * .1, H * .22, H * .36, H * .5, H * .64, H * .78, H * .9, H];
  b.tube(ys.map(axis), ys.map(y => o.r0 * (Math.pow(Math.max(0, 1 - y / H), .82) * .95 + .02) * (1 + (o.flare || .5) * Math.exp(-Math.max(y, 0) * 1.5))), lod ? 5 : 10, o.bark, .1, .9);
  const step = o.step * (lod ? 2.05 : 1), wide = lod ? 1.42 : 1; let y = o.cs * H, k = 0;
  while (y < H * .975) {
    const t = (y / H - o.cs) / (1 - o.cs), n = o.n + (r() < .5 ? 1 : 0), c = axis(y);
    for (let j = 0; j < n; j++) {
      if (r() < o.gap * (1 - t * .7)) continue;
      const a = (j + r() * .75) / n * TAU + k * 2.4, L = Math.max(.4, o.R * o.shape(t) * (.52 + .62 * r())), pt = lerp(o.p0, o.p1, Math.pow(t, 1.35)) + (r() - .5) * .24;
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

const fir = { cell: 0, bark: 0, n: 4, w: .56 }, V = [
  // kind, smallest and largest height it is used for, recipe
  { kind: 0, lo: 25, hi: 99, seed: 3, make: conifer, o: { ...fir, H: 36, R: 5, r0: .47, cs: .36, step: .92, gap: .26, p0: -.3, p1: .6, droop: .17, wmax: 2.7, dead: 1, shape: t => (.62 + .38 * Math.min(1, t * 4)) * Math.pow(1 - t, .6) } },
  { kind: 0, lo: 25, hi: 99, seed: 14, make: conifer, o: { ...fir, H: 36, R: 5.6, r0: .5, cs: .28, step: 1.05, gap: .34, p0: -.22, p1: .5, droop: .2, wmax: 3, dead: 1, wob: 1.6, shape: t => (.7 + .3 * Math.sin(t * 17)) * Math.pow(1 - t, .5) } },
  { kind: 0, lo: 25, hi: 99, seed: 27, make: conifer, o: { ...fir, H: 36, R: 4.3, r0: .42, cs: .46, step: .82, gap: .2, p0: -.34, p1: .65, droop: .15, wmax: 2.5, dead: 1, shape: t => (.6 + .4 * Math.min(1, t * 3)) * Math.pow(1 - t, .66) } },
  { kind: 0, lo: 13, hi: 25, seed: 5, make: conifer, o: { ...fir, H: 19, R: 3.3, r0: .21, cs: .2, step: .6, gap: .18, p0: -.15, p1: .65, droop: .14, wmax: 1.9, dead: 1, shape: t => (.7 + .3 * Math.min(1, t * 4)) * Math.pow(1 - t, .78) } },
  { kind: 0, lo: 13, hi: 25, seed: 9, make: conifer, o: { ...fir, H: 19, R: 2.8, r0: .19, cs: .32, step: .58, gap: .2, p0: -.2, p1: .6, droop: .16, wmax: 1.8, dead: 1, shape: t => Math.pow(1 - t, .7) } },
  { kind: 0, lo: 0, hi: 13, seed: 6, make: conifer, o: { ...fir, H: 8, R: 1.95, r0: .1, cs: .05, step: .33, gap: .06, p0: .05, p1: .85, droop: .08, wmax: 1.1, shape: t => Math.pow(1 - t, .9) } },
  { kind: 1, lo: 0, hi: 99, seed: 21, make: conifer, o: { cell: 1, bark: 1, n: 4, w: .6, H: 20, R: 3.4, r0: .22, cs: .13, step: .6, gap: .12, p0: -.05, p1: .42, droop: .36, wmax: 2, shape: t => Math.pow(1 - t, .74) } },
  { kind: 2, lo: 0, hi: 99, seed: 31, make: conifer, o: { cell: 2, bark: 2, n: 4, w: .62, H: 20, R: 3.5, r0: .36, flare: 1.1, cs: .1, step: .58, gap: .1, p0: -.12, p1: .5, droop: .30, wmax: 2.1, shape: t => (.8 + .2 * Math.sin(t * 13)) * Math.pow(1 - t, .7) } },
  { kind: 3, lo: 0, hi: 99, seed: 41, make: conifer, o: { cell: 3, bark: 3, n: 3, w: .85, H: 12, R: 2.9, r0: .17, cs: .28, step: .62, gap: .24, p0: .12, p1: .75, droop: .02, wmax: 2.2, wob: 5, shape: t => Math.sqrt(Math.max(.05, 1 - t * t)) } },
  { kind: 3, lo: 0, hi: 99, seed: 47, make: conifer, o: { cell: 3, bark: 3, n: 3, w: .85, H: 12, R: 2.4, r0: .16, cs: .4, step: .55, gap: .3, p0: .2, p1: .8, droop: 0, wmax: 2, wob: 7, dead: 1, shape: t => Math.sqrt(Math.max(.08, 1 - t * t * .9)) } },
  { kind: 4, lo: 0, hi: 99, seed: 53, make: broadleaf, o: { cell: 4, bark: 4, H: 11, trunk: 2.6, r0: .21, depth: 4, first: 2, twist: .55, up: .06, spread: .62, lean: 1.1, along: .35, leaf: 1.75, cards: 5 } },
  { kind: 4, lo: 0, hi: 99, seed: 61, make: broadleaf, o: { cell: 4, bark: 4, H: 11, trunk: 1.7, r0: .23, depth: 4, first: 3, twist: .6, up: .08, spread: .55, lean: .7, along: .3, leaf: 1.7, cards: 5 } },
  { kind: 5, lo: 0, hi: 99, seed: 71, make: broadleaf, o: { cell: 5, bark: 5, H: 17, trunk: 4.2, r0: .24, depth: 4, first: 3, twist: .3, up: .1, spread: .5, lean: .2, along: .7, leaf: 2.6, cards: 6 } },
  { kind: 6, lo: 0, hi: 99, seed: 83, make: broadleaf, o: { cell: 6, bark: 6, H: 5, trunk: 1.1, r0: .13, depth: 4, first: 3, twist: .6, up: .03, spread: .75, lean: .5, along: .5, leaf: .95, cards: 4 } },
  { kind: 7, lo: 0, hi: 99, seed: 91, make: snag, o: { bark: 7, H: 15, r0: .25 } },
];

// ---------- light on leaves and bark ----------
const TREELIGHT = /* glsl */`
uniform sampler2D uLeaf;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 treeLight(vec3 base,vec3 n,vec3 P,float ao,float thin){
  vec2 s=shadowAt(P.xz);float under=s.x-P.y;
  float v=exp(-max(under-.9,0.)*mix(1.1,.34,thin))*smoothstep(-.3,.6,uKeyDir.y+.36);
  if(thin<.5){v=smoothstep(-s.y,s.y,-under);if(v<.9){float k=textureLod(uNoise,(P.xz+P.y*vec2(.8,.6))*.045+uTime*.0015,0.).r;v=max(v,smoothstep(.60,.70,k)*.75*(1.-smoothstep(8.,40.,under)));}}
  float top=textureLod(uSurf,tileUv(P.xz),3.).g,occ=mix(.42,1.,exp(-max(top-P.y,0.)*.07));
  vec3 V=normalize(uCam-P);float ndl=dot(n,uKeyDir),back=pow(sat(dot(-V,uKeyDir)),4.);
  vec3 lit=uKeyCol*v*(mix(sat(ndl),sat(ndl*.66+.34),thin)*mix(.55,1.,ao)+thin*back*1.15*ao);
  vec3 c=base*(lit+ambient(n,ao*occ)+lamp(P,n));
  return c;
}
vec3 bark(float k,vec2 uv,vec3 P,vec3 n,float girth){
  float a=texture(uNoise,vec2(uv.x*girth,uv.y*.09)).r,b=texture(uNoise,vec2(uv.x*girth*2.7,uv.y*.35)).g,f=texture(uNoise,vec2(uv.x*girth*1.3,uv.y*.022)).g;
  float ridge=smoothstep(.36,.62,a*.6+b*.4);vec3 c;
  if(k<.5)c=mix(vec3(.11,.085,.07),vec3(.40,.345,.30),ridge)*(.8+.4*b);
  else if(k<1.5)c=mix(vec3(.17,.14,.12),vec3(.38,.335,.29),ridge);
  else if(k<2.5)c=mix(vec3(.24,.16,.115),vec3(.47,.36,.285),smoothstep(.35,.65,f*.7+b*.3));
  else if(k<3.5)c=mix(vec3(.13,.115,.105),vec3(.34,.305,.275),ridge);
  else if(k<4.5){ // arbutus: papery bark curling off smooth orange and green wood
    float q=texture(uNoise,vec2(uv.x*1.0,uv.y*.23)+.3).r,pe=smoothstep(.50,.56,q+.10*(b-.5));c=mix(vec3(.58,.315,.19),vec3(.52,.42,.235),smoothstep(.40,.66,texture(uNoise,vec2(uv.x,uv.y*.17)).g));c=mix(c,vec3(.36,.185,.125)*(.75+.5*b),pe*.8);}
  else if(k<6.5)c=mix(vec3(.25,.235,.21),vec3(.46,.44,.40),b);
  else c=mix(vec3(.36,.345,.33),vec3(.66,.64,.61),smoothstep(.3,.7,texture(uNoise,vec2(uv.x*girth*2.,uv.y*.03)).g));
  // moss on the shaded side near the ground
  float mo=smoothstep(.45,.62,texture(uNoise,P.xz*.4+P.y*.21).r+.18*(-n.z))*smoothstep(5.,.4,uv.y)*(k>3.5&&k<4.5||k>6.5?.25:.85);
  return mix(c,vec3(.24,.29,.10)*(.7+.6*b),mo);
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
  vec3 n=normalize(vN),base;float a=1.,thin=0.;
  if(vA.x>9.){
    vec4 t=texture(uLeaf,vUv);vec2 dx=dFdx(vUv)*uTexel,dy=dFdy(vUv)*uTexel;float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
    a=t.a*(1.+mip*.28);a=(a-.45)/max(fwidth(a),.001)+.5;if(a<.35)discard;
    base=toLin(t.rgb);thin=vA.x>16.5&&vA.x<17.5?0.:1.;
    base*=mix(vec3(1.10,1.0,.80),vec3(.84,.98,1.02),fract(vF.z*7.3))*(.80+.4*fract(vF.z*3.7))*(.86+.28*vA.w);
  }else base=toLin(bark(vA.x,vUv,vP,n,3.));
  #ifdef BAKE
    // pictures are small, so give each crown the light and dark clumps that single leaves would make
    if(thin>.5){float k=smoothstep(.33,.66,texture(uNoise,vP.xz*.10+vP.y*.12).r*.45+texture(uNoise,vP.xy*.33+vP.z*.29).g*.58),wide=step(12.5,vA.x);base*=mix(mix(.72,.40,wide),mix(1.22,1.50,wide),k)*(.84+.26*n.y);}
    if(uMode<.5)gl_FragColor=vec4(sqrt(base*mix(.55,1.,vA.z)),1.);
    else{vec3 v=(viewMatrix*vec4(n,0.)).xyz;gl_FragColor=vec4(v*.5+.5,thin);}
  #else
    vec3 c=treeLight(base,n,vP,vA.z,thin);
    if(thin>.5&&vA.x>13.5&&vA.x<14.5){vec3 V=normalize(uCam-vP);c+=uKeyCol*pow(sat(dot(n,normalize(V+uKeyDir))),18.)*.035*exp(-max(shadowAt(vP.xz).x-vP.y,0.));}
    gl_FragColor=vec4(finish(haze(c,vP)),a);
  #endif
}`;

const EL = [0, .72]; // looking level, and looking down

export class Forest {
  constructor(renderer, world, leaf, q) {
    this.world = world; this.q = q; const T = this.trees = world.trees, n = T.n;
    T.y = new Float32Array(n); T.r = new Float32Array(n); T.v = new Uint8Array(n); T.wide = new Float32Array(n); T.trunk = new Float32Array(n);
    const byKind = Array.from({ length: 8 }, (_, k) => V.map((v, i) => [v, i]).filter(([v]) => v.kind === k));
    // LOD0 and LOD1 meshes
    this.var = V.map(v => { const a = v.make(v.seed, v.o, 0), b = v.make(v.seed, v.o, 1); return { H: a.H, R: a.R, r0: v.o.r0, geo: [a.geometry(), b.geometry()] }; });
    for (let i = 0; i < n; i++) {
      const h = T.h[i], c = byKind[T.kind[i]].filter(([v]) => h >= v.lo && h < v.hi), vi = c[Math.floor(frac(i, 1) * c.length)][1], S = this.var[vi], w = .86 + .3 * frac(i, 2);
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

  // take four pictures of every tree: two sides, level and from above
  paint(renderer, uni) {
    const size = this.q.imp, cols = 10, rows = Math.ceil(V.length * 4 / cols), cw = Math.floor(size / cols), ch = Math.floor(size / rows);
    const mk = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const col = mk(), nor = mk(), mat = material({ fragPre: TREELIGHT, vert: TREE_VERT, frag: TREE_FRAG, side: THREE.DoubleSide, uniforms: { ...uni, uMode: { value: 0 } }, defines: { BAKE: 1 } });
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(this.var[0].geo[0], mat); mesh.frustumCulled = false; scene.add(mesh); this.table = [];
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400), old = renderer.getRenderTarget(), ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.autoClear = false;
    [col, nor].forEach((t, mode) => {
      mat.uniforms.uMode.value = mode; mat.uniformsNeedUpdate = true; t.viewport.set(0, 0, size, size); renderer.setRenderTarget(t); renderer.setClearColor(0x000000, 0); renderer.clear();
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
    renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(cc, ca); this.pics = { col: col.texture, nor: nor.texture, cols, cw: cw / size, ch: ch / size, size };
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
          vec4 t=texture(uCol,vUv);vec2 dx=dFdx(vUv)*uCell.w,dy=dFdy(vUv)*uCell.w;float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
          float a=t.a*(1.+mip*.22);a=(a-.42)/max(fwidth(a),.001)+.5;if(a<.35)discard;
          // colours fade to black at the cut-out edge, so divide by coverage to get the leaf colour back
          float cov=max(t.a,.12);t.rgb=min(t.rgb/cov,1.);vec4 m=texture(uNor,vUv);vec3 n=min(m.xyz/cov,1.)*2.-1.;m.a=sat(m.a/cov);
          n.xy+=(texture(uNoise,vUv*uCell.x*1.7+vA.y).rg-.5)*1.5*m.a;n=normalize(vR*n.x+vU*n.y+vF3*n.z);
          vec3 base=t.rgb*t.rgb*mix(vec3(1.10,1.0,.80),vec3(.84,.98,1.02),fract(vA.y*7.3))*(.80+.4*fract(vA.y*3.7));
          vec3 P=vP+vF3*vA.z*.045+n*vA.z*.05+vec3(0.,vA.z*.02,0.);vec3 c=treeLight(base,n,P,.95,max(m.a,.5));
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
    const put = (e, i) => { if (e.n >= e.cap) return; const o = e.n++ * 4, A = e.A.array, B = e.B.array, S = this.var[T.v[i]], a = frac(i, 4) * TAU; A[o] = T.x[i]; A[o + 1] = T.y[i]; A[o + 2] = T.z[i]; A[o + 3] = T.h[i] / S.H; B[o] = Math.cos(a); B[o + 1] = Math.sin(a); B[o + 2] = T.wide[i]; B[o + 3] = frac(i, 3); };
    this.world.near(T, cam.x, cam.z, f.w, (i, dx, dz) => {
      const h = T.h[i]; s.center.set(T.x[i], T.y[i] + h / 2, T.z[i]); s.radius = h * .55 + T.r[i] * .5; if (!frustum.intersectsSphere(s)) return;
      const d = Math.hypot(dx, dz); if (d < f.y) put(L0[T.v[i]], i); if (d > f.x) put(L1[T.v[i]], i);
    });
    for (const l of this.lists) for (const e of l) { e.g.instanceCount = e.n; e.m.visible = e.n > 0; if (e.n) { for (const a of [e.A, e.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, e.n * 4); a.needsUpdate = true; } } }
  }
}
export { TREELIGHT, COMMON };
