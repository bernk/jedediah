// Fallen trunks, silver branches, root plates and stumps, as seen all over the island in photographs from 2022 to 2025.
// Which log lies where is made up, apart from the few in KNOWN, which stand where a photograph shows them.
import * as THREE from '../lib/three.module.min.js';
import { material } from './glsl.js';
import { TREELIGHT, TREE_FRAG, Build, gnarl, rng, unit } from './forest.js';

const TAU = Math.PI * 2, BARK = { fir: 0, alder: 5, silver: 7, cap: 8, soil: 8.8 };

// Models lie along x with their thick end at the origin. top: how high a walker steps onto it, r: half its width, plate: radius of upturned roots
function roots(b, r, R, x = 0, bark = BARK.silver, n = 26) { // the underside of a tree that has blown over: a wall of earth and roots
  const rim = 17, mid = b.v([x - .05, R * .35, 0], [-1, 0, 0], .5, 1, BARK.soil, 0, .7, 0), edge = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i <= rim; i++) { const a = i / rim * TAU, k = s ? 1 : .55, w = R * k * (.88 + .10 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5)); edge.push(b.v([x + (s ? .22 : -.16) + .1 * Math.sin(a * 5), R * .35 + Math.sin(a) * w * .85, Math.cos(a) * w], [s ? -.5 : -1, Math.sin(a) * .5, Math.cos(a) * .5], i / rim, k * 2, BARK.soil, 0, s ? .55 : .8, 0)); }
  for (let i = 0; i < rim; i++) { b.i.push(mid, edge[i], edge[i + 1]); const a = edge[i], c = edge[i + rim + 1]; b.i.push(a, c, a + 1, a + 1, c, c + 1); }
  for (let j = 0; j < n; j++) {
    const a = j / n * TAU * 2.4 + r() * .4, near = R * .62 * Math.sqrt(r()) * (j % 5 ? 1 : 0), L = R * (.5 + .8 * r()), P = [[x - .1, R * .35 + Math.sin(a) * near * .85, Math.cos(a) * near]]; let e = unit([-.55 - .5 * r(), Math.sin(a + (r() - .5) * 2.2), Math.cos(a + (r() - .5) * 2.2)]), p = P[0]; const f = (.018 + .055 * r() * r() * r()) * R;
    for (let i = 0; i < 8; i++) { e = unit([e[0] * .8 + (p[0] < x - .5 ? .25 : 0) + (r() - .5) * 1.1, e[1] + (r() - .5) * 1.1, e[2] + (r() - .5) * 1.1]); p = [p[0] + e[0] * L / 7, p[1] + e[1] * L / 7, p[2] + e[2] * L / 7]; P.push(p); }
    b.tube(P, [1, .95, .85, .74, .62, .5, .37, .24, .06].map(k => k * f), 5, r() < .62 ? bark : BARK.soil, 0, .95);
  }
}
function trunk(b, r, L, r0, r1, bark, sag = .1, stubs = 9) {
  const P = [], R = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([t * L, r0 * .62 + sag * Math.sin(t * 5 + 1) * t, .16 * Math.sin(t * 4.1) * L * .06]); R.push((r0 + (r1 - r0) * t) * (i ? 1 : 1.12)); }
  b.tube([[-.02, P[0][1], 0], ...P, [L + .04, P[8][1], P[8][2]]], [.01, ...R, .01], 9, bark, 0, 1);
  for (let j = 0; j < stubs; j++) { const t = .25 + .72 * r(), i = Math.min(7, t * 8 | 0), c = P[i], a = .3 + r() * 2.5, l = .3 + 1.1 * r() * r(), d = [.35 + .3 * r(), Math.sin(a), Math.cos(a)]; b.tube([[t * L, c[1], c[2]], [t * L + d[0] * l * .5, c[1] + d[1] * l * .5, c[2] + d[2] * l * .5], [t * L + d[0] * l, c[1] + d[1] * l * .8, c[2] + d[2] * l]], [.05, .035, .008], 4, r() < .6 ? BARK.silver : bark, 0, 1); }
}
function laid(seed, o, flat = .55) { // a dead standing tree tipped on its side; whatever points down goes into the ground
  const b = gnarl(seed, { cell: 7, bark: BARK.silver, cs: .12, lean: .2, twist: .35, up: .08, kink: .85, lift: .05, wind: 0, p0: .1, p1: .9, dead: 9, pad: 1, cards: 0, shape: t => 1 - t * .35, ...o }, 0);
  for (let i = 0; i < b.p.length; i += 3) { const [x, y, z] = [b.p[i], b.p[i + 1], b.p[i + 2]], [u, v, w] = [b.n[i], b.n[i + 1], b.n[i + 2]]; b.p[i] = y; b.p[i + 1] = x * flat + .1; b.p[i + 2] = -z; b.n[i] = v; b.n[i + 1] = u; b.n[i + 2] = -w; } return b;
}
const model = (seed, L, r, top, plate, make) => ({ L, r, top, plate, make: () => { const b = new Build(), q = rng(seed); return make(b, q) || b; } });
const MODELS = {
  windfall: model(1, 13, .3, .42, .85, (b, q) => { trunk(b, q, 13, .29, .1, BARK.fir, .12, 14); roots(b, q, 1.0); }),
  log: model(2, 7, .27, .38, 0, (b, q) => trunk(b, q, 7, .27, .17, BARK.fir, .05, 5)),
  bough: model(3, 4.5, .1, .12, 0, () => laid(311, { H: 4.5, R: 1.9, r0: .1, limbs: 11 }, .4)),
  silver: model(4, 7.5, .2, .24, 0, () => laid(322, { H: 7.5, R: 2.6, r0: .2, limbs: 14 })),
  stump: model(5, .1, .3, .7, 0, (b, q) => { b.tube([[0, -.4, 0], [0, .05, 0], [.02, .4, 0], [.03, .72, .02]], [.42, .36, .29, .26], 9, BARK.silver, 0, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = .72 + .35 * q(); b.tube([[Math.cos(a) * .2, .5, Math.sin(a) * .2], [Math.cos(a) * .22, h, Math.sin(a) * .22]], [.08, .02], 4, BARK.silver, 0, 1); } }),
  plate: model(6, 9, .36, .55, 1.7, (b, q) => { trunk(b, q, 9, .36, .2, BARK.fir, .05, 6); roots(b, q, 1.75, 0, BARK.silver, 90); }),
  oysters: model(7, 8, .24, .36, 0, (b, q) => { // a fallen alder with oyster mushrooms on it
    trunk(b, q, 8, .24, .13, BARK.alder, .05, 3);
    for (let i = 0; i < 24; i++) { const x = 1.5 + 1.7 * q(), a = -.1 + 1.0 * q(), s = q() < .5 ? 1 : -1, c = [x, .15 + Math.sin(a) * .22, s * Math.cos(a) * .23], w = .05 + .07 * q(), k = b.v([c[0], c[1] + .015, c[2] + s * w * .8], [0, 1, 0], .5, .5, BARK.cap, 0, 1, 0), first = b.k; for (let j = 0; j <= 9; j++) { const u = j / 9 * TAU; b.v([c[0] + Math.cos(u) * w, c[1] + .008 * Math.sin(u * 3), c[2] + s * w * .8 + Math.sin(u) * w * .85], [Math.cos(u) * .5, .8, Math.sin(u) * .5], 0, 0, BARK.cap, 0, .8, 0); } for (let j = 0; j < 9; j++) b.i.push(k, first + j, first + j + 1); }
  }),
};
const NAMES = Object.keys(MODELS), LIST = Object.values(MODELS);

// name, x, z, heading the thin end points to (degrees from north), size
const KNOWN = [
  ['plate', -904.6, -675.2, 104, 1], // the root plate above Deep Bay
  ['windfall', -729.5, -1100, 322, 1.15], ['log', -733, -1095, 70, 1], // windfall on the mossy slope in the north
  ['log', -667, -882, 5, 1.25], ['bough', -662, -876, 200, 1.1], ['bough', -665, -887, 110, 1.2], // where the goats stood
  ['silver', 499.5, 960.5, 215, .8], ['plate', 502.5, 957.5, 350, .55], ['bough', 497.5, 963, 160, 1], // under the leaning pine
  ['silver', 588.5, 961.5, 60, .9], ['bough', 577, 963, 250, .8], // by the three firs
  ['silver', 376.5, 786, 330, .9], ['bough', 374.5, 788.5, 300, 1.1], // below Gibraltar
  ['silver', 846.8, 1065.2, 260, .75], ['bough', 977, 989, 200, .8], ['silver', 719, 966, 280, .8],
  ['log', -1020.5, -1226, 280, .85], ['oysters', -551, -361.2, 62, 1],
  ['stump', -628, -383, 0, 1.2], ['stump', -629.6, -385.4, 90, 1.1], ['log', -624, -387, 215, .5], ['log', -632, -381, 300, .8],
];

export class Deadwood {
  constructor(world, leaf, q, avoid) {
    this.world = world; this.reach = Math.min(130, q.tree1 * 1.35); const W = this.place(avoid); world.dead = W;
    const mat = material({ vertPre: '', fragPre: TREELIGHT, frag: TREE_FRAG, side: THREE.DoubleSide, a2c: q.msaa, uniforms: { uLeaf: { value: leaf }, uTexel: { value: q.leaf }, uMode: { value: 0 }, uReach: { value: this.reach } }, defines: { DOWN: 1 },
      vert: `attribute vec4 aux,iA,iB;varying vec3 vP,vN;varying vec2 vUv;varying vec4 vA,vF;uniform float uReach;void main(){vUv=uv;vA=aux;
        vec3 p=position*iA.w,n=normal;float c=cos(iB.z),s=sin(iB.z);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);p.xz=vec2(p.x*iB.x-p.z*iB.y,p.x*iB.y+p.z*iB.x);n.xz=vec2(n.x*iB.x-n.z*iB.y,n.x*iB.y+n.z*iB.x);
        vF=vec4(-1.,1.-smoothstep(uReach*.8,uReach,distance(uCam.xz,iA.xz)),iB.w,0.);vP=p+iA.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}` });
    this.group = new THREE.Group(); this.sets = LIST.map(M => {
      const src = M.make().geometry(), g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); const cap = 160, A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m); return { g, A, B, m, cap, n: 0 };
    });
    this.at = [1e9, 0];
  }

  place(avoid) {
    const w = this.world, r = rng(77), out = []; // each: kind, x and z of the thick end, direction, size, y, tilt
    const put = (k, x, z, a, s) => { // rest it on the ground at both ends; returns how badly it would float or sink between them
      const L = Math.max(1, LIST[k].L * s), dx = Math.cos(a), dz = Math.sin(a), y0 = w.ground(x, z), y1 = w.ground(x + dx * L, z + dz * L), h = t => w.ground(x + dx * L * t, z + dz * L * t) - (y0 + (y1 - y0) * t), hump = Math.max(h(.25), h(.5), h(.75)), dip = Math.min(h(.25), h(.5), h(.75));
      return { k, x, z, a, s, y: y0 + Math.max(0, hump) * .7, tilt: LIST[k].L < 1 ? 0 : Math.atan2(y1 - y0, L), miss: Math.max(hump, -dip) / L };
    };
    for (const [n, x, z, to, s] of KNOWN) out.push(put(NAMES.indexOf(n), x, z, (to - 90) * Math.PI / 180, s));
    const known = out.length;
    for (let i = 0; i < 30000 && out.length < 5200; i++) {
      const x = (r() - .5) * 3960, z = (r() - .5) * 3960, p = r(), q = r(), a0 = r() * TAU, s = .65 + .55 * r(), y = w.ground(x, z); if (y < 3.6) continue;
      const c = w.cover(x, z); if (c.trail > .04 || c.meadow > .25 || c.soft > .3) continue;
      const open = c.canopy < .5, k = open ? (c.rock < .15 && p > .4 ? -1 : q < .62 ? 2 : q < .92 ? 3 : 4) : p > .62 ? -1 : q < .2 ? 0 : q < .62 ? 1 : q < .88 ? 2 : 4; if (k < 0) continue;
      if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar + 9) || out.slice(0, known).some(o => Math.hypot(x - o.x, z - o.z) < 9)) continue;
      let best = null; for (let j = 0; j < 7; j++) { const o = put(k, x, z, a0 + j * .9, s); if (Math.abs(o.tilt) > .75) continue; if (!best || o.miss < best.miss) best = o; } if (!best || best.miss > .09) continue;
      const L = LIST[k].L * s; let clear = true; for (let t = 0; t <= 1 && clear; t += .25) { const X = x + Math.cos(best.a) * L * t, Z = z + Math.sin(best.a) * L * t; if (w.ground(X, Z) < 3 || w.cover(X, Z).trail > .04) clear = false; if (L > 1) w.near(w.trees, X, Z, .9, (j, dx, dz) => { if (w.trees.h[j] > 2 && Math.hypot(dx, dz) < w.trees.trunk[j] + .3) clear = false; }); } if (clear) out.push(best);
    }
    // the same 64 m squares as the trees, filed by the middle of the log
    const mid = o => [o.x + Math.cos(o.a) * LIST[o.k].L * o.s / 2, o.z + Math.sin(o.a) * LIST[o.k].L * o.s / 2], cell = o => { const [x, z] = mid(o), f = v => Math.max(0, Math.min(63, Math.floor((v + 2048) / 64))); return f(z) * 64 + f(x); };
    out.forEach(o => { o.c = cell(o); }); out.sort((a, b) => a.c - b.c); const start = new Uint32Array(4097); for (const o of out) start[o.c + 1]++; for (let i = 0; i < 4096; i++) start[i + 1] += start[i];
    return { n: out.length, start, x: Float32Array.from(out, o => mid(o)[0]), z: Float32Array.from(out, o => mid(o)[1]), list: out };
  }

  update(cam) {
    if ((cam.x - this.at[0]) ** 2 + (cam.z - this.at[1]) ** 2 < 36) return; this.at = [cam.x, cam.z]; for (const s of this.sets) s.n = 0; const D = this.world.dead;
    this.world.near(D, cam.x, cam.z, this.reach + 12, i => { const o = D.list[i], e = this.sets[o.k]; if (e.n >= e.cap) return; const j = e.n++ * 4; e.A.array.set([o.x, o.y, o.z, o.s], j); e.B.array.set([Math.cos(o.a), Math.sin(o.a), o.tilt, (i * .618) % 1], j); });
    for (const s of this.sets) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; s.A.needsUpdate = s.B.needsUpdate = true; }
  }
}

// How high the wood under a point is above everything else, so that logs can be stepped onto. Never more than a step up.
export function logTop(world, x, z) {
  const D = world.dead; let y = -1e9; if (!D) return y;
  world.near(D, x, z, 8.5, i => { const o = D.list[i], M = LIST[o.k], dx = x - o.x, dz = z - o.z, c = Math.cos(o.a), s = Math.sin(o.a), t = dx * c + dz * s, v = Math.abs(dz * c - dx * s), R = M.r * o.s * 1.15; if (t < -R || t > M.L * o.s + (M.L < 1 ? R : 0) || v > R) return;
    y = Math.max(y, Math.min(world.ground(x, z) + .5, o.y + Math.tan(o.tilt) * Math.max(0, t) + M.top * o.s * Math.sqrt(1 - (v / R) ** 2 * .75))); }); return y;
}
// Upturned roots are too big to climb. Pushes a walker out of them.
export function clearRoots(world, x, z, r) {
  const D = world.dead; if (!D) return [x, z];
  world.near(D, x, z, 9, i => { const o = D.list[i], P = LIST[o.k].plate * o.s; if (!P) return; const c = Math.cos(o.a), s = Math.sin(o.a), u = Math.max(-P, Math.min(P, (z - o.z) * c - (x - o.x) * s)), dx = x - (o.x - s * u), dz = z - (o.z + c * u), d = Math.hypot(dx, dz) || .001, m = r + .22; if (d < m) { x += dx / d * (m - d); z += dz / d * (m - d); } }); return [x, z];
}
// Is there wood on this spot? Small finds should not lie under it.
export function underWood(world, x, z) { let hit = false; world.near(world.dead, x, z, 9, i => { const o = world.dead.list[i], M = LIST[o.k], c = Math.cos(o.a), s = Math.sin(o.a), t = (x - o.x) * c + (z - o.z) * s, v = Math.abs((z - o.z) * c - (x - o.x) * s); if (t > -1 && t < M.L * o.s + .5 && v < (M.L > 4 && o.k !== 1 ? 1.4 : .7)) hit = true; }); return hit; }
