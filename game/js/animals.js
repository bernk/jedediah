// Wildlife: bodies built from simple sections, moved in the vertex shader, with small habits of their own.
import * as THREE from '../lib/three.module.min.js';
import { solid, solidUniforms, U } from './glsl.js';
import { rng } from './forest.js';
import { waveHeight, wake } from './water.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lin = h => { const c = new THREE.Color().setHex(h, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- bodies ----------
// part numbers: 0 body, 1-4 legs, 5 head and neck, 6 and 7 wings, 8 tail
class Body {
  constructor() { this.p = []; this.c = []; this.k = []; this.v = []; this.i = []; this.n = 0; }
  vert(p, c, part, piv) { this.p.push(...p); this.c.push(...c); this.k.push(part); this.v.push(...piv); return this.n++; }
  // sections: [x, y, vertical radius, side radius, z offset]; colour: hex or fn(t, angle) where angle 0 is the back
  loft(sec, col, part = 0, piv = [0, 0, 0], sides = 12, sub = 3) {
    const S = []; for (let i = 0; i + 1 < sec.length; i++) for (let k = 0; k < sub; k++) S.push(hermite(sec, i, k / sub)); S.push(sec[sec.length - 1].concat(sec[sec.length - 1].length < 5 ? [0] : []));
    const base = this.n, f = typeof col === 'function' ? col : (() => { const c = Array.isArray(col) ? col : lin(col); return () => c; })();
    S.forEach((s, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, g = nx * 0 + ny < 0 && Math.abs(dy) < Math.abs(dx) ? -1 : 1;
      for (let j = 0; j <= sides; j++) { const q = j / sides * TAU, u = Math.cos(q) * s[2] * g, w = Math.sin(q) * s[3]; this.vert([s[0] + nx * u, s[1] + ny * u, (s[4] || 0) + w], f(i / (S.length - 1), Math.abs(j / sides * 2 - 1) * -1 + 1), part, piv); } });
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  leg(x, y, z, len, r, col, part, hoof = 0x1d1a17, back = 0, foot = 1.15) { const j = len * .52; this.loft([[x, y, r * 1.7, r * 1.5, z], [x + back, y - j * .5, r * 1.15, r * 1.1, z], [x - back * .9, y - j, r * .72, r * .7, z], [x - back * .3, y - len * .9, r * .52, r * .52, z], [x, y - len, r * .8, r * .7, z]], (t, a) => t > .93 ? lin(hoof) : typeof col === 'function' ? col(t, a) : lin(col), part, [x, y, z], 7, 2); if (foot > 1.3) this.loft([[x - r, y - len + r * .4, r * .4, r * .6, z], [x + r * foot, y - len + r * .3, r * .3, r * .8, z]], hoof, part, [x, y, z], 6, 1); }
  // thin two sided sheet; f(u,v) gives a point, u along the span
  sheet(f, col, part, piv, nu = 8, nv = 3) { const b = this.n; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) this.vert(f(i / nu, j / nv), typeof col === 'function' ? col(i / nu, j / nv) : lin(col), part, piv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j; this.i.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } }
  ball(x, y, z, r, col, part = 0, piv = [0, 0, 0], ry = r, rz = r) { this.loft([[x - r, y, .001, .001, z], [x - r * .7, y, ry * .7, rz * .7, z], [x, y, ry, rz, z], [x + r * .7, y, ry * .7, rz * .7, z], [x + r, y, .001, .001, z]], col, part, piv, 8, 1); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute('pivot', new THREE.Float32BufferAttribute(this.v, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
function hermite(s, i, t) { const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)], o = []; for (let k = 0; k < 5; k++) { const p = b[k] || 0, q = c[k] || 0, m = (q - (a[k] || 0)) * .5, n = ((d[k] || 0) - p) * .5, t2 = t * t, t3 = t2 * t; let v = (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * m + (-2 * t3 + 3 * t2) * q + (t3 - t2) * n; if (k === 2 || k === 3) v = Math.max(.001, v); o.push(v); } return o; }
const eyes = (b, x, y, z, r, piv, c = 0x0c0a09) => { for (const e of [-1, 1]) b.ball(x, y, e * z, r, c, 5, piv); };

const MODELS = {
  goat() {
    const b = new Body(), coat = (t, a) => mixc(lin(0xcfc7b6), lin(0x9b8f7c), clamp((a - .55) * 2.4, 0, 1)), H = [.40, .80, 0];
    b.loft([[-.52, .70, .06, .05], [-.46, .72, .19, .14], [-.2, .69, .235, .19], [.12, .68, .225, .18], [.34, .72, .20, .145], [.46, .76, .10, .08]], coat, 0, [0, 0, 0], 14);
    b.loft([[.30, .74, .15, .10], [.44, .88, .115, .075], [.54, 1.00, .085, .062], [.60, 1.06, .05, .045]], coat, 5, H, 10); b.loft([[.52, 1.07, .06, .05], [.60, 1.08, .078, .062], [.70, 1.03, .058, .047], [.80, .965, .042, .036], [.83, .945, .018, .02]], (t, a) => t > .9 ? lin(0x4a403a) : coat(t, a * .5), 5, H, 10);
    for (const e of [-1, 1]) { b.loft([[.58, 1.12, .022, .02, e * .03], [.53, 1.22, .02, .017, e * .055], [.44, 1.29, .015, .012, e * .085], [.35, 1.29, .004, .004, e * .12]], 0x5d5346, 5, H, 6); b.sheet((u, v) => [.55 - v * .05, 1.09 - u * .035, e * (.05 + u * .13)], 0xa79b87, 5, H, 3, 1); b.leg(.30, .60, e * .09, .60, .042, 0xa89c88, e > 0 ? 1 : 2); b.leg(-.38, .62, e * .10, .62, .050, 0xa89c88, e > 0 ? 3 : 4, 0x1d1a17, -.045); }
    b.sheet((u, v) => [.74 - v * .05, .955 - u * .14, (v - .5) * .02], 0xd8d0c0, 5, H, 3, 1); b.loft([[-.50, .80, .03, .035], [-.57, .88, .03, .03], [-.60, .95, .006, .006]], 0xd8d0c0, 8, [-.5, .78, 0], 6); eyes(b, .635, 1.085, .055, .011, H, 0x33260f); return b;
  },
  sheep() {
    const b = new Body(), r = rng(3), wool = (t, a) => mixc(lin(0xd2c8b4), lin(0x9d907b), clamp((a - .5) * 1.8, 0, 1)).map(function (v) { return v * this.k; }, { k: .88 + .24 * r() }), H = [.42, .72, 0];
    b.loft([[-.60, .64, .05, .05], [-.52, .66, .25, .21], [-.22, .64, .305, .265], [.12, .64, .30, .265], [.36, .68, .26, .21], [.50, .74, .12, .10]], wool, 0, [0, 0, 0], 16, 4); for (let i = 0; i < b.p.length; i += 3) { const k = 1 + .05 * Math.sin(b.p[i] * 23 + b.p[i + 1] * 17) * Math.sin(b.p[i + 2] * 26 + 1); b.p[i + 1] = .64 + (b.p[i + 1] - .64) * k; b.p[i + 2] *= k; }
    b.loft([[.34, .74, .18, .15], [.48, .86, .145, .12], [.55, .93, .09, .08]], wool, 5, H, 10); b.loft([[.49, .97, .07, .062], [.57, .96, .083, .064], [.68, .89, .062, .05], [.77, .82, .045, .042], [.80, .80, .018, .02]], (t) => lin(t < .22 ? 0xc9bfab : t > .9 ? 0x54483e : 0xb5a78f), 5, H, 10);
    for (const e of [-1, 1]) { b.sheet((u, v) => [.52 - v * .05, .97 - u * .03, e * (.055 + u * .11)], 0xb0a28b, 5, H, 3, 1); b.leg(.30, .46, e * .12, .46, .036, 0xa39680, e > 0 ? 1 : 2); b.leg(-.40, .47, e * .13, .47, .040, 0xa39680, e > 0 ? 3 : 4, 0x1d1a17, -.03); } b.loft([[-.58, .74, .05, .055], [-.64, .62, .045, .05], [-.66, .52, .02, .02]], wool, 8, [-.58, .74, 0], 6); eyes(b, .60, .955, .058, .010, H, 0x2c2110); return b;
  },
  deer() {
    const b = new Body(), coat = (t, a) => mixc(lin(0x8a6a4c), lin(0xb9a68c), clamp((a - .62) * 3, 0, 1)), H = [.46, .98, 0];
    b.loft([[-.62, .86, .05, .05], [-.55, .88, .17, .13], [-.25, .86, .185, .15], [.10, .84, .185, .15], [.38, .87, .19, .13], [.52, .92, .09, .07]], coat, 0, [0, 0, 0], 14);
    b.loft([[.34, .93, .15, .095], [.50, 1.12, .10, .065], [.60, 1.30, .072, .052], [.64, 1.39, .05, .045]], (t, a) => t > .55 && a > .7 ? lin(0xd4c8b2) : coat(t, a * .6), 5, H, 10); b.loft([[.57, 1.41, .055, .05], [.64, 1.42, .07, .058], [.76, 1.37, .05, .042], [.87, 1.31, .034, .031], [.90, 1.295, .016, .018]], t => lin(t > .88 ? 0x1a1613 : t > .7 ? 0xb3a084 : 0x86684b), 5, H, 10);
    for (const e of [-1, 1]) { b.sheet((u, v) => [.60 - (v - .5) * .085 * Math.sin((u * .85 + .12) * Math.PI), 1.45 + u * .115, e * (.045 + u * .115)], (u, v) => lin(u > .85 ? 0x3a2d22 : 0xa58b6d), 5, H, 5, 2); b.leg(.34, .76, e * .085, .76, .036, 0x86694c, e > 0 ? 1 : 2); b.leg(-.44, .80, e * .09, .80, .046, 0x86694c, e > 0 ? 3 : 4, 0x1d1a17, -.07); } b.loft([[-.61, .94, .035, .04], [-.69, .87, .035, .045], [-.73, .77, .012, .02]], (t, a) => lin(a > .5 ? 0xe6e0d2 : 0x1e1a18), 8, [-.6, .94, 0], 7); eyes(b, .675, 1.425, .052, .012, H); return b;
  },
  raccoon() {
    const b = new Body(), coat = (t, a) => mixc(lin(0x5f5a53), lin(0x8d857a), clamp((a - .4) * 2, 0, 1)), H = [.17, .22, 0];
    b.loft([[-.27, .20, .04, .04], [-.21, .23, .115, .10], [-.05, .24, .135, .115], [.10, .215, .105, .09], [.18, .21, .07, .065]], coat, 0, [0, 0, 0], 12);
    b.loft([[.14, .235, .06, .06], [.20, .24, .075, .078], [.27, .215, .05, .05], [.33, .19, .022, .022], [.345, .188, .012, .012]], (t, a) => t > .93 ? lin(0x111010) : t > .5 && t < .78 && a < .62 && a > .18 ? lin(0x191717) : t > .38 && t < .52 ? lin(0xd6d0c4) : lin(0x77716a), 5, H, 12);
    for (const e of [-1, 1]) { b.ball(.19, .315, e * .052, .024, 0x6b655d, 5, H, .03, .014); b.leg(.12, .16, e * .06, .16, .026, 0x3b3733, e > 0 ? 1 : 2, 0x1a1817, 0, 1.6); b.leg(-.16, .17, e * .07, .17, .034, 0x4a4540, e > 0 ? 3 : 4, 0x1a1817, -.02, 1.6); } b.loft([[-.25, .22, .05, .05], [-.36, .19, .058, .058], [-.48, .15, .052, .052], [-.58, .13, .02, .02]], t => lin(Math.floor(t * 9) % 2 ? 0x1f1c1a : 0x8a8276), 8, [-.25, .22, 0], 9); eyes(b, .285, .238, .036, .009, H); return b;
  },
  otter() {
    const b = new Body(), coat = (t, a) => mixc(lin(0x4b4035), lin(0x8a7b69), clamp((a - .62) * 3, 0, 1)), H = [.26, .17, 0];
    b.loft([[-.98, .035, .008, .008], [-.80, .05, .028, .03], [-.58, .085, .05, .055], [-.40, .13, .095, .09], [-.18, .155, .105, .098], [.08, .15, .088, .082], [.26, .165, .074, .07], [.32, .18, .06, .06]], coat, 0, [0, 0, 0], 12); b.loft([[.24, .175, .068, .066], [.33, .205, .064, .07], [.41, .20, .048, .058], [.465, .185, .022, .03]], (t, a) => t > .92 ? lin(0x15110f) : coat(t, a * 1.15), 5, H, 11);
    for (const e of [-1, 1]) { b.ball(.31, .255, e * .055, .013, 0x3c2d21, 5, H); b.leg(.18, .11, e * .065, .11, .026, 0x46352a, e > 0 ? 1 : 2, 0x241b15, 0, 1.6); b.leg(-.36, .12, e * .075, .12, .032, 0x46352a, e > 0 ? 3 : 4, 0x241b15, -.02, 1.6); } eyes(b, .405, .228, .040, .008, H); return b;
  },
  seal() {
    const b = new Body(), r = rng(5), spot = (t, a) => mixc(lin(0x777b7c), lin(0xb7b5ab), clamp((a - .45) * 2, 0, 1)).map(function (v) { return v * this.k; }, { k: r() < .3 ? .45 + .2 * r() : .85 + .3 * r() }), H = [.42, .28, 0];
    b.loft([[-.86, .30, .03, .10], [-.74, .23, .08, .10], [-.45, .22, .19, .21], [-.05, .25, .25, .28], [.30, .29, .20, .22], [.48, .36, .14, .15]], spot, 0, [0, 0, 0], 18, 5); b.loft([[.40, .33, .15, .15], [.55, .42, .125, .13], [.68, .46, .105, .112], [.79, .43, .062, .072], [.83, .42, .03, .035]], (t, a) => t > .95 ? lin(0x1b1a1a) : spot(t, a), 5, H, 14, 4);
    for (const e of [-1, 1]) { b.sheet((u, v) => [.26 - u * .10 - v * .13, .17 - u * .13, e * (.19 + u * .15)], 0x6a6d6d, 0, [0, 0, 0], 4, 2); b.sheet((u, v) => [-.80 - u * .24, .30 + u * .07 + v * .02, e * (.03 + v * .13 * (.5 + u))], 0x626565, 8, [-.8, .3, 0], 4, 2); } eyes(b, .735, .50, .066, .020, H, 0x070707); return b;
  },
  orca() {
    const b = new Body(), skin = (t, a) => { if (a > .74 && t > .28) return lin(0xe8e8e4); if (t > .24 && t < .40 && a > .58) return lin(0xe8e8e4); if (t > .815 && t < .885 && a > .33 && a < .52) return lin(0xeceae4); if (t > .40 && t < .52 && a < .22) return lin(0x5b6164); return lin(0x0d0f11); };
    b.loft([[-3.3, .0, .06, .10], [-2.8, .0, .22, .16], [-1.8, .02, .55, .45], [-.4, .05, .82, .76], [.9, .05, .86, .80], [2.0, .02, .70, .66], [2.9, -.05, .42, .42], [3.25, -.1, .12, .14]], skin, 0, [0, 0, 0], 26, 7);
    b.sheet((u, v) => [.25 - v * (1 - u) * 1.05 - u * .52 + u * u * .02, .78 + u * 1.25, (v - .5) * .02 * (1 - u)], 0x0d0f11, 0, [0, 0, 0], 8, 4); for (const e of [-1, 1]) { b.sheet((u, v) => [1.55 - v * .75 * Math.sin((u * .8 + .2) * Math.PI) - u * .3, -.38 - u * .45, e * (.55 + u * 1.05)], 0x0d0f11, 0, [0, 0, 0], 6, 3); b.sheet((u, v) => [-3.05 - v * .55 * (1 - u * .8) - u * .42, .0, e * u * 1.05], 0x0d0f11, 8, [-2.9, 0, 0], 6, 3); } return b;
  },
};
// birds share one recipe: standing with folded wings, or spread for flight
function bird(o, fly) {
  const b = new Body(), k = o.k, B = lin(o.back), W = lin(o.belly), H = [.20 * k, o.leg + .13 * k, 0], y0 = fly ? 0 : o.leg + .10 * k, tilt = fly ? 0 : o.tilt, R = (x, y) => [x * Math.cos(tilt) - y * Math.sin(tilt), y0 + x * Math.sin(tilt) + y * Math.cos(tilt)];
  const body = [[-.30, .02, .02, .03], [-.20, .01, .075, .075], [0, 0, .115, .105], [.16, .015, .10, .09], [.25, .035, .06, .055]].map(s => { const [x, y] = R(s[0] * k, s[1] * k); return [x, y, s[2] * k * o.fat, s[3] * k * o.fat]; });
  b.loft(body, (t, a) => mixc(B, W, clamp((a - .52) * 7, 0, 1)), 0, [0, 0, 0], 12);
  const N = R(.21 * k, .03 * k), nl = fly ? o.neck * (o.tuck ? .25 : 1) : o.neck, up = fly ? .22 : 1.15, hx = N[0] + Math.cos(up) * nl + .02 * k, hy = N[1] + Math.sin(up) * nl + .02 * k, hc = lin(o.head), piv = [N[0], N[1], 0], q = o.hr;
  b.loft([[N[0] - .05 * k, N[1] - .03 * k, .085 * k * o.fat, .075 * k * o.fat], [lerp(N[0], hx, .5) + (o.tuck && !fly ? -.05 : 0), lerp(N[1], hy, .5), q * (o.slim || .95), q * (o.slim || .95)], [hx, hy, q, q * .9]], t => mixc(o.neckc ? lin(o.neckc) : hc, hc, t), 5, piv, 9); b.loft([[hx - q * 1.25, hy, q * .3, q * .3], [hx - q * .4, hy + q * .15, q, q * .86], [hx + q * .6, hy, q * .74, q * .66], [hx + q * 1.15, hy - q * .08, q * .34, q * .3]], hc, 5, piv, 9);
  b.loft([[hx + q * .8, hy - q * .05, q * .34, q * .24], [hx + q * .8 + o.bill * .6, hy - q * .08, q * .24, q * .15], [hx + q * .8 + o.bill, hy - q * (o.hook ? .42 : .14), q * .05, q * .04]], o.billc, 5, piv, 6, 2); for (const e of [-1, 1]) b.ball(hx + q * .45, hy + q * .18, e * q * .60, q * .17, o.eye || 0x0b0a09, 5, piv);
  if (o.crest) b.loft([[hx + q * .3, hy + q * .8, q * .2, q * .1], [hx - q * 1.4, hy + q * .5, q * .2, q * .1], [hx - q * 3.2, hy - q * .1, .002, .002]], 0x15181c, 5, piv, 5);
  const tl = o.tail * k, T0 = R(-.25 * k, .02 * k), tc = lin(o.tailc); b.sheet((u, v) => { const x = -.25 * k - u * tl, z = (v - .5) * (fly ? .10 + u * .30 : .09 + u * .05) * k, [a, c] = R(x, .02 * k - u * .02); return [a, c, z]; }, tc, 8, [T0[0], T0[1], 0], 3, 4);
  const w1 = lin(o.wing), w2 = lin(o.tip);
  for (const e of [-1, 1]) {
    if (fly) { const S = o.span / 2, c0 = o.chord * k; b.sheet((u, v) => { const ch = c0 * (u < .55 ? 1 - u * .12 : (1 - (u - .55) * (o.fingers ? .55 : 1.75))), sweep = u < .45 ? u * .10 : .045 - (u - .45) * .55; const slot = o.fingers && u > .8 ? .55 + .45 * Math.abs(Math.sin(v * 12.5)) : 1; return [.16 * k + sweep * S - v * ch * slot, .04 * k + .03 * k * Math.sin(v * 3), e * (.06 * k + u * S)]; }, (u, v) => mixc(w1, w2, clamp((u - .62) * 4 + (v - .72) * 2.4, 0, 1)), e > 0 ? 6 : 7, [0, .04 * k, e * .06 * k], 14, 5); }
    else { b.loft([[.17, .045, .03, .012], [.05, .05, .085, .03], [-.12, .045, .075, .028], [-.28, .035, .035, .02], [-.40, .03, .006, .006]].map(s => { const [x, y] = R(s[0] * k, s[1] * k); return [x, y, s[2] * k * o.fat, s[3] * k * o.fat, e * .088 * k * o.fat]; }), t => mixc(w1, w2, clamp((t - .7) * 5, 0, 1)), 0, [0, 0, 0], 8); const L = [0, o.leg + .03 * k]; b.loft([[L[0], L[1], .028 * k, .028 * k, e * .04 * k], [L[0] - .01 * k, L[1] * .5, o.lr, o.lr, e * .04 * k], [L[0], .01, o.lr, o.lr, e * .04 * k]], t => t < .2 ? W : lin(o.legc), e > 0 ? 1 : 2, [L[0], L[1], e * .04 * k], 5, 2); b.loft([[-.02 * k, .008, .004, .012 * k, e * .04 * k], [.07 * k + o.lr * 3, .006, .004, .022 * k, e * .04 * k]], o.legc, e > 0 ? 1 : 2, [L[0], L[1], e * .04 * k], 5, 1); }
  }
  if (fly && o.trail) for (const e of [-1, 1]) b.loft([[-.2 * k, -.02, o.lr, o.lr, e * .03], [-.2 * k - o.leg, .0, o.lr, o.lr, e * .03]], o.legc, 0, [0, 0, 0], 5, 1);
  return b;
}
const BIRDS = {
  eagle: { k: 1.75, back: 0x3d2f24, belly: 0x43342a, head: 0xf0ede6, wing: 0x3a2d23, tip: 0x241c17, tailc: 0xf0ede6, billc: 0xe2ac22, eye: 0xd8b23a, legc: 0xd9a526, leg: .16, lr: .022, tilt: .95, fat: 1.0, neck: .10, hr: .072, bill: .075, hook: 1, tail: .24, span: 2.15, chord: .30, fingers: 1 },
  heron: { k: 1.15, back: 0x66758a, belly: 0x8d95a0, head: 0xe3e2de, neckc: 0x9a96a2, wing: 0x64748a, tip: 0x2c323c, tailc: 0x5b697c, billc: 0xc9a347, legc: 0x6b6450, leg: .56, lr: .010, tilt: .50, fat: .95, neck: .48, slim: .72, hr: .044, bill: .15, tail: .12, span: 1.75, chord: .34, fingers: 1, tuck: 1, crest: 1, trail: 1 },
  oystercatcher: { k: .78, back: 0x1b1614, belly: 0x1d1816, head: 0x0f0d0d, wing: 0x1f1916, tip: 0x110f0e, tailc: 0x151211, billc: 0xd6401f, eye: 0xe8b51d, legc: 0xc99a92, leg: .12, lr: .008, tilt: .08, fat: 1.1, neck: .05, hr: .038, bill: .085, tail: .12, span: .84, chord: .24 },
  gull: { k: 1.02, back: 0x9aa3ac, belly: 0xf2f1ed, head: 0xf4f3ef, wing: 0x9aa3ac, tip: 0x7c858d, tailc: 0xf2f1ed, billc: 0xe0b73a, legc: 0xc79a96, leg: .13, lr: .009, tilt: .12, fat: 1.08, neck: .07, hr: .052, bill: .055, tail: .13, span: 1.35, chord: .20 },
  raven: { k: 1.05, back: 0x0f1014, belly: 0x121318, head: 0x0e0f12, wing: 0x101116, tip: 0x0b0c0f, tailc: 0x0d0e12, billc: 0x17181b, legc: 0x15161a, leg: .11, lr: .009, tilt: .22, fat: .98, neck: .06, hr: .050, bill: .07, tail: .22, span: 1.22, chord: .27, fingers: 1 },
};

const VERT = /* glsl */`
  float part_=floor(part+.5),sw=sin(iB.w)*iC.x;
  vec3 pp=position,nn=normal;
  if(part_>.5&&part_<4.5){float a=((part_<1.5||part_>3.5)?1.:-1.)*sw*.62;rz(pp,nn,pivot,a);}
  else if(part_>4.5&&part_<5.5){float nod=iC.y+.03*sin(iB.w*2.)*iC.x;rz(pp,nn,pivot,nod);ry(pp,nn,pivot,iC.w);}
  else if(part_>5.5&&part_<7.5){float e=part_<6.5?1.:-1.,d=abs(pp.z-pivot.z);float a=iC.z*(1.+d*.35)-iC.z*.25;rx(pp,nn,pivot,-e*a);}
  else if(part_>7.5){float a=.12*sin(iB.w*.5+uTime*2.)*(.4+iC.x);ry(pp,nn,pivot,a);}
  pp.y+=abs(sw)*.018;
  float c_=cos(iB.z),s_=sin(iB.z);pp.yz=vec2(pp.y*c_-pp.z*s_,pp.y*s_+pp.z*c_);nn.yz=vec2(nn.y*c_-nn.z*s_,nn.y*s_+nn.z*c_);
  c_=cos(iB.y);s_=sin(iB.y);pp.xy=vec2(pp.x*c_-pp.y*s_,pp.x*s_+pp.y*c_);nn.xy=vec2(nn.x*c_-nn.y*s_,nn.x*s_+nn.y*c_);
  c_=cos(iB.x);s_=sin(iB.x);pp.xz=vec2(pp.x*c_-pp.z*s_,pp.x*s_+pp.z*c_);nn.xz=vec2(nn.x*c_-nn.z*s_,nn.x*s_+nn.z*c_);
  p=vec4(pp*iA.w+iA.xyz,1.);n=nn;vTint=iD;
`;
const PRE = /* glsl */`
attribute float part;attribute vec3 pivot;attribute vec4 iA,iB,iC;attribute vec3 iD;varying vec3 vTint;
void rz(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);p+=o;n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
void ry(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c);p+=o;n.xz=vec2(n.x*c-n.z*s,n.x*s+n.z*c);}
void rx(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);p+=o;n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
`;

class Herd { // one draw call for all animals of a shape
  constructor(geo, cap, fur) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    this.A = {}; for (const [k, s] of [['iA', 4], ['iB', 4], ['iC', 4], ['iD', 3]]) { this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); this.A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.A[k]); } g.instanceCount = 0;
    this.m = new THREE.Mesh(g, solid({ side: THREE.DoubleSide, uniforms: solidUniforms(), vertPre: PRE, vertMain: VERT, fragPre: 'varying vec3 vTint;', fragMain: `base*=vTint;${fur ? `base*=.80+.42*texture(uNoise,vL.xy*${fur.toFixed(2)}+vL.z*1.7).r;` : ''}gloss=${fur ? '.03' : '.12'};` })); this.m.frustumCulled = false; this.n = 0; this.cap = cap;
  }
  begin() { this.n = 0; }
  put(a) { if (this.n >= this.cap) return; const i = this.n++; this.A.iA.array.set([a.x, a.y, a.z, a.size], i * 4); this.A.iB.array.set([a.yaw, a.pitch || 0, a.roll || 0, a.phase || 0], i * 4); this.A.iC.array.set([a.gait || 0, a.head || 0, a.flap || 0, a.look || 0], i * 4); this.A.iD.array.set(a.tint || [1, 1, 1], i * 3); }
  end() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; for (const k in this.A) this.A[k].needsUpdate = true; }
}

// ---------- who lives where ----------
export const SPECIES = {
  goat: { name: 'Feral goat', len: 1.2, alert: 24, flee: 11, walk: .9, run: 6.5, graze: 1 }, sheep: { name: 'Feral sheep', len: 1.2, alert: 20, flee: 9, walk: .7, run: 5.5, graze: 1 },
  deer: { name: 'Black-tailed deer', len: 1.5, alert: 34, flee: 17, walk: 1, run: 9, graze: 1 }, raccoon: { name: 'Raccoon', len: .7, alert: 16, flee: 7, walk: .8, run: 4.5, graze: 1 },
  otter: { name: 'River otter', len: 1, alert: 22, flee: 9, walk: 1.2, run: 4 }, seal: { name: 'Harbour seal', len: 1.7, alert: 40, flee: 16 }, eagle: { name: 'Bald eagle', len: 2, alert: 30, flee: 14 },
  heron: { name: 'Great blue heron', len: 1.2, alert: 34, flee: 17 }, oystercatcher: { name: 'Black oystercatcher', len: .45, alert: 22, flee: 9 }, gull: { name: 'Glaucous-winged gull', len: .7, alert: 14, flee: 6 }, raven: { name: 'Common raven', len: 1.1, alert: 18, flee: 8 }, orca: { name: 'Orca', len: 7, alert: 0, flee: 0 },
};
const HOMES = { // [x, z, how many, how far they roam]
  goat: [[470, 640, 7, 45], [360, 742, 5, 30], [-700, -540, 5, 40], [640, 880, 4, 35]], sheep: [[-70, -110, 13, 60], [215, -55, 6, 32], [-395, 325, 5, 35]], deer: [[-230, 40, 2, 40], [430, 335, 2, 30], [120, 420, 2, 50], [-520, -120, 2, 40]],
  raccoon: [[215, 60, 2, 28], [-470, 285, 2, 24], [-650, -372, 1, 20]], otter: [[-812, 128, 3, 20], [505, 452, 2, 18]], seal: [[-1127, -553, 6, 13], [413, -178, 4, 9], [341, -527, 4, 8]],
  heron: [[300, 100, 1, 90], [-990, -690, 1, 60], [-560, 230, 1, 80]], oystercatcher: [[464, 143, 3, 40], [-1127, -553, 3, 14], [413, -178, 2, 10]], gull: [[330, 110, 6, 80], [-610, 200, 5, 80], [470, 372, 4, 40]], raven: [[60, 260, 2, 90], [500, 800, 2, 90]], eagle: [[-505, 95, 1, 0], [560, 110, 1, 0], [-900, -520, 1, 0]],
};

export class Fauna {
  constructor(world, scene) {
    this.world = world; this.list = []; this.calls = []; const r = this.r = rng(77); this.herds = {};
    const herd = (k, geo, cap, fur) => { this.herds[k] = new Herd(geo, cap, fur); scene.add(this.herds[k].m); };
    for (const k in MODELS) herd(k, MODELS[k]().geometry(), 28, k === 'orca' ? 0 : k === 'seal' ? 0 : k === 'sheep' ? 3.4 : 2.1); for (const k in BIRDS) { herd(k, bird(BIRDS[k], false).geometry(), 18, 1.5); herd(k + 'Fly', bird(BIRDS[k], true).geometry(), 18, 1.5); }
    const goatc = [[1, 1, 1], [.34, .30, .28], [1.05, 1.02, .95], [.62, .50, .40], [.22, .21, .22]], sheepc = [[.84, .82, .78], [.88, .86, .81], [.76, .73, .68], [.30, .26, .23]];
    for (const [sp, homes] of Object.entries(HOMES)) for (const [hx, hz, n, roam] of homes) for (let i = 0; i < n; i++) {
      const young = (sp === 'goat' || sp === 'sheep') && i >= n - 2 && n > 4, a = { sp, hx, hz, roam, i, x: hx, z: hz, y: 0, yaw: r() * TAU, phase: r() * 9, gait: 0, head: 0, flap: 0, look: 0, roll: 0, pitch: 0, state: 'idle', t: r() * 6, size: (young ? .52 : .9 + .2 * r()) * 1, seed: r(), tint: sp === 'goat' ? goatc[Math.floor(r() * 5)] : sp === 'sheep' ? sheepc[r() < .16 ? 3 : Math.floor(r() * 3)] : [1, 1, 1].map(() => .92 + .16 * r()) };
      this.settle(a); this.list.push(a);
    }
    this.orcas = Array.from({ length: 5 }, (_, i) => ({ sp: 'orca', i, size: [1.08, .9, .88, .84, .5][i], off: [i * 9 - 14, [0, 7, -8, 13, 3][i]], yaw: 0, phase: 0, x: 0, y: -9, z: 0, tint: [1, 1, 1], gait: 0, head: 0, look: 0, flap: 0 })); this.list.push(...this.orcas);
  }

  // choose a sensible place to stand: seals and oystercatchers on rock by the water, herons in the shallows, the rest on dry land
  spot(a, sea, tries = a.sp in BIRDS || a.sp === 'seal' ? 70 : 24) {
    const w = this.world, r = this.r; let best = null, bs = 1e9;
    for (let k = 0; k < tries; k++) {
      const q = r() * TAU, d = Math.sqrt(r()) * (a.roam || 26), x = a.hx + Math.cos(q) * d, z = a.hz + Math.sin(q) * d, g = w.ground(x, z), s = w.slope(x, z, 1), c = w.cover(x, z); let e = s * 3;
      if (a.sp === 'seal') e += Math.abs(g - (sea + .35)) * 3; else if (a.sp === 'heron') e += Math.abs(g - (sea - .14)) * 7; else if (a.sp === 'oystercatcher' || a.sp === 'gull') e += g < sea + .1 ? 9 : Math.abs(g - (sea + .5)) * 1.2; else if (a.sp === 'otter') e += g < sea + .05 ? 9 : Math.abs(g - (sea + .5)) * 2; else if (a.sp === 'raccoon') e += g < sea + .1 ? 9 : 0; else e += (g < Math.max(sea + .3, 1.9) ? 20 : 0) + (a.sp === 'deer' ? 0 : c.canopy * 2.5) + (s > .75 ? 9 : 0);
      if (e < bs) { bs = e; best = [x, z, g]; }
    }
    return best;
  }
  settle(a) {
    if (a.sp === 'eagle' || a.sp === 'raven') { if (a.sp === 'raven' && a.i) { a.state = 'soar'; a.t = 1e9; return; } let top = -1, hi = 0; const T = this.world.trees; this.world.near(T, a.hx, a.hz, 60, i => { const v = T.y[i] + T.h[i]; if (v > hi && T.kind[i] !== 4) { hi = v; top = i; } }); if (top >= 0) { a.px = T.x[top] + .25; a.pz = T.z[top]; a.py = hi - .5; } else { a.px = a.hx; a.pz = a.hz; a.py = this.world.ground(a.hx, a.hz) + 20; } a.x = a.px; a.z = a.pz; a.y = a.py; a.state = a.sp === 'eagle' && a.i === 0 && a.hx > 0 ? 'soar' : 'perch'; a.t = 30 + a.seed * 60; return; }
    const s = this.spot(a, U.uSea.value); a.x = s[0]; a.z = s[1]; a.y = s[2]; if (a.sp === 'gull' && a.i % 3 === 0) { a.state = 'soar'; a.t = 1e9; }
  }

  update(dt, me, env) {
    const w = this.world, sea = env.sea, r = this.r; this.calls.length = 0; for (const k in this.herds) this.herds[k].begin();
    const noise = me.boat ? .85 : me.speed > 4.2 ? 1.7 : me.speed > .5 ? 1 : .62, dark = env.hours > 21.4 || env.hours < 4.9;
    for (const a of this.list) {
      if (a.sp === 'orca') continue;
      const S = SPECIES[a.sp], dx = me.x - a.x, dz = me.z - a.z, d = Math.hypot(dx, dz, me.up || 0); a.d = d; if (d > 900) continue; a.t -= dt; a.phase += dt * (a.fly ? 1 : .6);
      if (a.sp === 'raccoon' && !(dark || env.hours > 19 || env.hours < 7.5) && a.state !== 'hide') { if (d > 45) { a.state = 'hide'; } } if (a.state === 'hide') { if (dark || env.hours > 19 || env.hours < 7.5) { if (d > 35) this.settle(a), a.state = 'idle'; } if (a.state === 'hide') continue; }
      a.fly = a.state === 'soar' || a.state === 'flee' && (a.sp in BIRDS) || a.state === 'back';
      if (a.fly) this.flight(a, dt, me, d, sea); else if (a.state === 'perch') { a.x = a.px; a.z = a.pz; a.y = a.py; a.yaw += Math.sin(env.t * .13 + a.seed * 9) * dt * .05; a.look = .6 * Math.sin(env.t * .5 + a.seed * 20); a.head = .1 * Math.sin(env.t * .37 + a.seed); if (a.t < 0) { a.state = 'soar'; a.t = 50 + 50 * r(); a.sy = a.y; } if (r() < dt * .02) this.calls.push([a.sp, a]); }
      else if (a.sp === 'seal') this.seal(a, dt, d, sea, noise, env); else this.ground(a, S, dt, me, d, dx, dz, sea, noise, env);
      const kind = a.fly ? a.sp + 'Fly' : a.sp; if (d < 700 && !(a.y < sea - 1.5)) this.herds[kind].put(a);
    }
    this.pod(dt, env, me); for (const k in this.herds) this.herds[k].end();
  }

  ground(a, S, dt, me, d, dx, dz, sea, noise, env) {
    const w = this.world, r = this.r, swim = a.sp === 'otter' && w.ground(a.x, a.z) < sea - .12; let speed = 0;
    if (d < S.flee * noise && a.state !== 'flee') { a.state = 'flee'; a.t = 2.6 + r() * 2; if (a.sp in BIRDS) { a.t = 9 + r() * 5; a.away = Math.atan2(-dz, -dx) + (r() - .5); a.sy = a.y; } a.dir = Math.atan2(-dz, -dx) + (r() - .5) * .9; if (r() < .7) this.calls.push([a.sp, a]); }
    else if (d < S.alert * noise && a.state !== 'flee' && a.state !== 'alert') { a.state = 'alert'; a.t = 2.5 + r() * 3; }
    if (a.state === 'flee' && !(a.sp in BIRDS)) {
      speed = S.run * (a.t > .8 ? 1 : a.t / .8); const nx = a.x + Math.cos(a.dir) * 4, nz = a.z + Math.sin(a.dir) * 4, g = w.ground(nx, nz), bad = a.sp !== 'otter' && g < Math.max(sea + .2, 1.2) || w.slope(nx, nz, 1.5) > 1.2 || Math.hypot(a.x - a.hx, a.z - a.hz) > a.roam + 55; if (bad) a.dir += (a.seed > .5 ? 1 : -1) * dt * 5; a.yaw = turn(a.yaw, a.dir, dt * 7); a.head = lerp(a.head, .12, dt * 6); a.look = lerp(a.look, 0, dt * 5); if (a.t < 0) { a.state = 'idle'; a.t = 2 + r() * 4; }
    } else if (a.state === 'alert') { const to = Math.atan2(dz, dx), rel = wrap(to - a.yaw); if (Math.abs(rel) > 1.2) a.yaw = turn(a.yaw, to, dt * 1.6); a.look = lerp(a.look, clamp(rel, -1.1, 1.1), dt * 4); a.head = lerp(a.head, .05, dt * 5); if (a.t < 0) { a.state = d < S.alert * noise * .8 && r() < .5 ? 'alert' : 'idle'; a.t = 2 + r() * 4; } }
    else if (a.state === 'walk') { const tx = a.tx - a.x, tz = a.tz - a.z, l = Math.hypot(tx, tz); speed = S.walk || .6; a.yaw = turn(a.yaw, Math.atan2(tz, tx), dt * 2.2); a.head = lerp(a.head, S.graze ? -.25 : 0, dt * 2); a.look = lerp(a.look, 0, dt * 3); if (l < .6 || a.t < 0) { a.state = 'idle'; a.t = 3 + r() * 9; } }
    else { const down = S.graze ? (Math.sin(env.t * .23 + a.seed * 40) > -.35 ? (a.sp === 'deer' ? -1.5 : a.sp === 'raccoon' ? -.5 : -1.15) : .02) : a.sp === 'heron' ? -.12 : a.sp === 'oystercatcher' ? (Math.sin(env.t * 1.1 + a.seed * 20) > .3 ? -.9 : 0) : 0; a.head = lerp(a.head, down + .05 * Math.sin(env.t * 3.2 + a.seed * 9), dt * 1.8); a.look = lerp(a.look, .5 * Math.sin(env.t * .31 + a.seed * 30) * (down > -.3 ? 1 : .2), dt * 1.5); if (a.t < 0) { const s = this.spot(a, sea, 8); a.tx = s[0]; a.tz = s[1]; a.state = 'walk'; a.t = 5 + r() * 9; if (a.sp === 'heron' && r() < .5) a.state = 'idle'; } if (r() < dt * .012) this.calls.push([a.sp, a]); }
    if (speed) { const k = speed * dt; a.x += Math.cos(a.yaw) * k; a.z += Math.sin(a.yaw) * k; a.phase += dt * speed * (S.len < .8 ? 9 : 5.2) / Math.max(.6, S.len); }
    a.gait = lerp(a.gait, speed ? (speed > 3 ? 1.35 : .8) : 0, dt * 6);
    const g = w.ground(a.x, a.z), h = .5 * S.len * a.size, f = w.ground(a.x + Math.cos(a.yaw) * h, a.z + Math.sin(a.yaw) * h), b = w.ground(a.x - Math.cos(a.yaw) * h, a.z - Math.sin(a.yaw) * h);
    if (swim) { a.y = lerp(a.y, waveHeight(w, a.x, a.z) - .13, dt * 8); a.pitch = .12; if (r() < dt * 3) wake(a.x, a.z, .25); } else { a.y = lerp(a.y, a.sp in BIRDS && !(a.sp === 'heron') ? g : (g + (f + b) / 2) / 2, Math.min(1, dt * 14)); a.pitch = a.sp in BIRDS ? 0 : lerp(a.pitch, Math.atan2(f - b, 2 * h), dt * 8); }
    if (a.sp in BIRDS && g < sea - (a.sp === 'heron' ? .42 : .05) && a.state !== 'flee' && a.t < 100) { a.state = 'flee'; a.t = 5; a.sy = a.y; a.away = r() * TAU; }
  }

  flight(a, dt, me, d, sea) {
    const r = this.r, w = this.world; a.head = 0; a.look = 0;
    if (a.state === 'soar') { // lazy circles
      const big = a.sp === 'eagle' ? 70 : a.sp === 'raven' ? 60 : 26 + a.seed * 24, v = a.sp === 'gull' ? 7.5 : 9, cx = a.hx + Math.sin(a.phase * .021 + a.seed * 9) * big, cz = a.hz + Math.cos(a.phase * .017 + a.seed * 5) * big, to = Math.atan2(cz - a.z, cx - a.x), l = Math.hypot(cx - a.x, cz - a.z), want = l > big ? to : to + 1.45 * (a.seed > .5 ? 1 : -1); const old = a.yaw; a.yaw = turn(a.yaw, want, dt * .55);
      a.roll = lerp(a.roll, clamp(wrap(a.yaw - old) / Math.max(dt, .001) * .9, -.6, .6), dt * 2); a.x += Math.cos(a.yaw) * v * dt; a.z += Math.sin(a.yaw) * v * dt; const top = Math.max(w.ground(a.x, a.z) + (w.cover(a.x, a.z).canopy > .3 ? 26 : 0), sea) + (a.sp === 'eagle' ? 34 : a.sp === 'raven' ? 14 : 9 + a.seed * 9); a.y = lerp(a.y || top, top + Math.sin(a.phase * .3 + a.seed * 9) * 4, dt * .35);
      const beat = Math.sin(a.phase * .45 + a.seed * 20) > (a.sp === 'eagle' ? .72 : .1); a.fl = lerp(a.fl || 0, beat ? 1 : 0, dt * 3); a.flap = .10 + a.fl * .55 * Math.sin(a.phase * (a.sp === 'eagle' ? 9 : 14)); a.pitch = .02; if (r() < dt * .035) this.calls.push([a.sp, a]);
      if (a.t < 0 && a.sp === 'eagle') { a.state = 'back'; a.t = 60; }
    } else { // startled birds fly a loop and settle again; eagles return to their tree
      const ex = a.sp === 'eagle' ? a.px : a.lx ?? ([a.lx, a.lz] = this.spot(a, sea), a.lx), ez = a.sp === 'eagle' ? a.pz : a.lz, back = a.state === 'back' || a.t < 4.5, l = Math.hypot(ex - a.x, ez - a.z);
      const want = back ? Math.atan2(ez - a.z, ex - a.x) : a.away, v = a.sp === 'heron' ? 7.5 : a.sp === 'eagle' ? 9 : 9.5, k = back ? clamp(l / 9, .28, 1) : 1; a.yaw = turn(a.yaw, want, dt * (back ? 2.2 : 3)); a.x += Math.cos(a.yaw) * v * k * dt; a.z += Math.sin(a.yaw) * v * k * dt;
      const g = Math.max(w.ground(a.x, a.z), sea), gy = back ? (a.sp === 'eagle' ? a.py : g + clamp(l * .35, .02, 9)) : Math.max(a.sy ?? g, g) + 7; a.y = lerp(a.y, gy, dt * (back ? 1.6 : 1.1)); a.flap = .62 * Math.sin(a.phase * (a.sp === 'heron' ? 8.5 : a.sp === 'eagle' ? 9 : 19)) + .1; a.roll = 0; a.pitch = back ? -.05 : .16;
      if (back && l < 1.3 || a.t < -25) { a.lx = a.lz = undefined; if (a.sp === 'eagle') { a.state = 'perch'; a.t = 40 + r() * 60; } else { a.y = w.ground(a.x, a.z); a.state = 'idle'; a.t = 5 + r() * 6; } a.flap = 0; a.pitch = 0; a.roll = 0; }
    }
  }

  seal(a, dt, d, sea, noise, env) {
    const w = this.world, r = this.r, g = w.ground(a.x, a.z); a.gait = 0;
    if (a.state !== 'swim' && (d < 16 * noise || g < sea - .28)) { a.state = 'swim'; a.t = 45 + r() * 40; a.dir = r() * TAU; if (d < 60) this.calls.push(['splash', a]); }
    if (a.state === 'swim') { // curious heads that follow the kayak
      const deep = sea - g, tgt = d < 70 && d > 13 ? Math.atan2(-(a.z - this.me.z), -(a.x - this.me.x)) + .5 * Math.sin(env.t * .2 + a.seed * 9) : deep < 1.2 ? Math.atan2(w.ground(a.x, a.z - 6) - w.ground(a.x, a.z + 6), w.ground(a.x - 6, a.z) - w.ground(a.x + 6, a.z)) : a.dir; a.dir += (r() - .5) * dt; a.yaw = turn(a.yaw, tgt, dt * .9); const v = d < 13 ? .1 : .9; a.x += Math.cos(a.yaw) * v * dt; a.z += Math.sin(a.yaw) * v * dt;
      const up = Math.sin(env.t * .17 + a.seed * 30) > -.45; a.y = lerp(a.y, waveHeight(w, a.x, a.z) - (up ? .40 : 1.7), dt * 1.8); a.pitch = lerp(a.pitch, .42, dt * 2); a.look = lerp(a.look, clamp(wrap(Math.atan2(this.me.z - a.z, this.me.x - a.x) - a.yaw), -1, 1), dt * 2); if (up && r() < dt * .8) wake(a.x + Math.cos(a.yaw) * .4, a.z + Math.sin(a.yaw) * .4, .22);
      if (a.t < 0 && Math.hypot(this.me.x - a.hx, this.me.z - a.hz) > 60) { this.settle(a); a.state = 'idle'; }
    } else { a.y = g - .02; a.pitch = Math.sin(env.t * .2 + a.seed * 20) * .02; a.head = .12 * Math.sin(env.t * .4 + a.seed * 12) + (d < 45 ? .28 : 0); a.look = .6 * Math.sin(env.t * .23 + a.seed * 7); }
  }

  // a family of orcas travels north up Sabine Channel on most afternoons
  pod(dt, env, me) {
    const h = env.hours, on = h > 15 && h < 18.6, u = (h - 15) / 3.6, H = this.herds.orca; this.podAt = null; if (!on) { for (const a of this.orcas) a.y = -20; return; }
    const cx = lerp(1250, 900, u) + 90 * Math.sin(u * 9), cz = lerp(1500, -1500, u), hd = Math.atan2(-3000, -350 + 810 * Math.cos(u * 9)); this.podAt = { x: cx, z: cz };
    for (const a of this.orcas) { const x = cx + a.off[0] * Math.cos(hd) - a.off[1] * Math.sin(hd), z = cz + a.off[0] * Math.sin(hd) + a.off[1] * Math.cos(hd), c = (env.t * .115 + a.i * .17) % 1, up = c < .30 ? Math.sin(c / .30 * Math.PI) : 0; a.x = x; a.z = z; a.d = Math.hypot(me.x - x, me.z - z); a.yaw = hd; a.y = env.sea - 2.3 + up * 1.85 * (.6 + .4 * a.size); a.pitch = c < .30 ? Math.cos(c / .30 * Math.PI) * .30 : 0; a.up = up; if (up > .1 && !a.was) { this.calls.push(['blow', a]); wake(x, z, 1); } a.was = up > .1; if (up > 0 && a.d < 1600) H.put(a); }
  }

  // animals in the camera frame, best subject first
  inFrame(camera, frustum, hidden) {
    const c = camera.position, dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), tan = Math.tan(camera.fov * Math.PI / 360), out = [];
    for (const a of this.list) {
      const S = SPECIES[a.sp]; if (a.sp === 'orca' ? !(a.up > .35) : a.state === 'hide' || a.y < U.uSea.value - .9) continue;
      const hy = a.sp === 'orca' ? 1 : (a.sp in BIRDS ? .3 : S.len * .55) * a.size, vx = a.x - c.x, vy = a.y + hy - c.y, vz = a.z - c.z, d = Math.hypot(vx, vy, vz), k = (vx * dir.x + vy * dir.y + vz * dir.z) / d; if (k < .5) continue;
      const size = S.len * a.size * (a.fly ? 1.2 : 1) / (d * tan * 2), off = Math.acos(clamp(k, -1, 1)) / (camera.fov * Math.PI / 360); if (size < .035 || off > .85) continue; if (hidden(c, a.x, a.y + hy, a.z, d)) continue; out.push({ a, sp: a.sp, name: S.name, size, d, score: size * (1.2 - off) });
    }
    return out.sort((p, q) => q.score - p.score);
  }
}
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const turn = (a, b, k) => { const d = wrap(b - a); return a + clamp(d, -k, k); };
