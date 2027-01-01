// Made things: the homestead, the barn, cabins, camps, boats, the kayak, and small objects to find.
// Buildings stand on their real footprints. The house is modelled on a photograph in the 2000 park plan.
import * as THREE from '../lib/three.module.min.js';
import { solid, solidUniforms, material, U } from './glsl.js';
import { rng } from './forest.js';

const TAU = Math.PI * 2, rad = Math.PI / 180;
const lin = h => { const c = new THREE.Color().setHex(h, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };
// surface kinds understood by the shader below
export const T = { plain: 0, lap: 1, board: 2, shingle: 3, metal: 4, cloth: 5, glass: 6, gloss: 7, stone: 8, wood: 9, glow: 10, cedar: 11 } /* 11 to 13: grain runs along x, y or z */;

export class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.m = new THREE.Matrix4(); this.st = []; }
  at(x, y, z, ry = 0, rx = 0, rz = 0, s = 1, fn) {
    this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); fn(this); this.m = this.st.pop(); return this;
  }
  tri(a, b, c, col, tex = 0, na, nb, nc) {
    const v = [a, b, c].map(q => new THREE.Vector3(...q).applyMatrix4(this.m)), f = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0])).normalize(), k = typeof col === 'number' ? lin(col) : col;
    [na, nb, nc].forEach((n, i) => { const w = n ? new THREE.Vector3(...n).transformDirection(this.m) : f, kk = Array.isArray(k[0]) ? k[i] : k; this.p.push(v[i].x, v[i].y, v[i].z); this.n.push(w.x, w.y, w.z); this.c.push(...kk); this.t.push(tex); });
  }
  quad(a, b, c, d, col, tex) { this.tri(a, b, c, col, tex); this.tri(a, c, d, col, tex); }
  box(x, y, z, w, h, d, col, tex) { // centred on x and z, standing on y
    const X = w / 2, Z = d / 2, a = [x - X, y, z - Z], b = [x + X, y, z - Z], c = [x + X, y, z + Z], e = [x - X, y, z + Z], u = q => [q[0], y + h, q[2]];
    this.quad(e, c, u(c), u(e), col, tex); this.quad(b, a, u(a), u(b), col, tex); this.quad(c, b, u(b), u(c), col, tex); this.quad(a, e, u(e), u(a), col, tex); this.quad(u(e), u(c), u(b), u(a), col, tex); this.quad(a, b, c, e, col, tex);
  }
  tube(pts, r, sides, col, tex, closed) {
    const R = i => Array.isArray(r) ? r[i] : r, ring = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > .85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), w = new THREE.Vector3().crossVectors(s, t);
      return Array.from({ length: sides }, (_, j) => { const q = j / sides * TAU, n = s.clone().multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); return { p: [p[0] + n.x * R(i), p[1] + n.y * R(i), p[2] + n.z * R(i)], n: [n.x, n.y, n.z] }; });
    });
    for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides, a = ring[i][j], b = ring[i][k], c = ring[i + 1][k], d = ring[i + 1][j]; this.tri(a.p, b.p, c.p, col, tex, a.n, b.n, c.n); this.tri(a.p, c.p, d.p, col, tex, a.n, c.n, d.n); }
    if (!closed) for (const [i, s] of [[0, 1], [ring.length - 1, -1]]) if (R(i) > .004) for (let j = 1; j + 1 < sides; j++) { const a = ring[i][0].p, b = ring[i][j].p, c = ring[i][j + 1].p; s > 0 ? this.tri(a, c, b, col, tex) : this.tri(a, b, c, col, tex); }
  }
  ball(x, y, z, rx, ry, rz, col, tex, seg = 10, wob = 0, seed = 1) {
    const r = rng(seed), k = [r() * 6, r() * 6, r() * 6], P = (i, j) => { const a = i / seg * TAU, b = (j / (seg / 2) - .5) * Math.PI, n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], w = 1 + wob * (Math.sin(n[0] * 3 + k[0]) + Math.sin(n[1] * 4 + k[1]) + Math.sin(n[2] * 3.4 + k[2])) / 3; return { p: [x + n[0] * rx * w, y + n[1] * ry * w, z + n[2] * rz * w], n: [n[0] / rx, n[1] / ry, n[2] / rz] }; };
    for (let j = 0; j < seg / 2; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j) this.tri(a.p, c.p, b.p, col, tex, a.n, c.n, b.n); if (j < seg / 2 - 1) this.tri(a.p, d.p, c.p, col, tex, a.n, d.n, c.n); }
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('tex', new THREE.Float32BufferAttribute(this.t, 1)); return g; }
}

export function madeMaterial(extra = {}) {
  return solid({
    side: THREE.DoubleSide, uniforms: { ...solidUniforms(), ...extra }, vertPre: 'attribute float tex;varying float vT;varying vec3 vLN;', vertMain: 'vT=tex;vLN=normal;', fragPre: 'varying float vT;varying vec3 vLN;',
    fragMain: /* glsl */`
      float k=floor(vT+.5);vec3 q=vL;float al=dot(q.xz,normalize(vec2(abs(vLN.z),abs(vLN.x))+1e-4));
      float g1=texture(uNoise,vec2(al*.11+q.y*.013,q.y*.9)).r,g2=texture(uNoise,q.xz*.31+q.y*.27).g,g3=texture(uNoise,vec2(al*.9,q.y*.05)).r,px=length(fwidth(q))*1.;
      if(k==1.){float r=q.y/.135,f=fract(r),b=floor(r);float line=smoothstep(.0,.16+px*4.,f);base*=(.70+.55*texture(uNoise,vec2(al*.06+b*.37,b*.11+q.y*.4)).r)*mix(.42,1.,line)*(.86+.28*hash(vec2(b,floor(al/2.4))));base=mix(base,base*vec3(.66,.60,.54),smoothstep(.55,.7,g2));}
      if(k==2.){float r=al/.19,f=fract(r),b=floor(r);base*=mix(.30,1.,smoothstep(.0,.07+px*4.,f)*smoothstep(1.,.93-px*4.,f))*(.72+.5*hash(vec2(b,3.)))*(.74+.5*g3);}
      if(k==3.){float r=q.y/.15,b=floor(r),f=fract(r),c=(al+hash(vec2(b,1.))*.3)/.17;base*=mix(.5,1.,smoothstep(0.,.2+px*5.,f))*(.66+.6*hash(vec2(b,floor(c))))*mix(.7,1.,smoothstep(0.,.1+px*4.,fract(c)));base=mix(base,vec3(.055,.075,.02),smoothstep(.52,.68,g2)*.7);}
      if(k==4.){float c=sin(al*TAU_/.09);n=normalize(n+vec3(vLN.z,0.,vLN.x)*c*.25*smoothstep(.03,.0,px));base=mix(base,vec3(.16,.055,.022)*(.6+.8*g2),smoothstep(.42,.66,g1*.6+g2*.5));gloss=.15;}
      if(k==5.){base*=.9+.2*g2;}
      if(k==6.){gloss=.9;base*=.5;}
      if(k==7.){gloss=.45;}
      if(k==8.){base*=.6+.8*g2*(.6+.8*texture(uNoise,q.xy*.9+q.z*.7).r);base=mix(base,vec3(.06,.08,.02),smoothstep(.4,.9,n.y+g2-.5)*.6*step(3.,vP.y));}
      if(k==9.){float w1=texture(uNoise,vec2((q.x+q.z)*.35,q.y*2.2)).r,w2=texture(uNoise,vec2((q.x+q.z)*.55,(q.y+(q.x-q.z)*.31)*6.5)).g;base*=.40+.62*w1+mix(.25,.62*w2,smoothstep(.02,.004,px))-.12*smoothstep(.60,.72,w2);}
      if(k==10.){base*=0.;}
      if(k>10.5){vec2 r=k==11.?vec2(q.x,q.y+q.z*.8):k==12.?vec2(q.y,q.z+q.x*.8):vec2(q.z,q.y+q.x*.8);float w1=texture(uNoise,vec2(r.x*.12,r.y*1.7)).r,w2=texture(uNoise,vec2(r.x*.35,r.y*9.)).g,kn=texture(uNoise,vec2(r.x*.62,r.y*2.3)+.37).g;
        base*=.62+.5*w1+mix(.17,.34*w2,smoothstep(.012,.002,px));base=mix(base,base*vec3(.50,.40,.34),smoothstep(.70,.80,kn)*.8);}
    `.replace(/TAU_/g, '6.2831853'),
  });
}
const made = (shape, mat) => { const m = new THREE.Mesh(shape.geometry(), mat); m.matrixAutoUpdate = true; return m; };

// ---------- buildings ----------
const WOOD = 0x8d8a83, WHITE = 0xd9d6cc, DARK = 0x16181a, SHINGLE = 0x5a5650;
function gable(s, w, d, h, rise, over, wall, wt, roof, rt, y0 = 0) { // ridge runs along x
  const X = w / 2, Z = d / 2, o = over, k = rise / Z;
  s.quad([-X, y0, Z], [X, y0, Z], [X, h, Z], [-X, h, Z], wall, wt); s.quad([X, y0, -Z], [-X, y0, -Z], [-X, h, -Z], [X, h, -Z], wall, wt);
  for (const e of [-1, 1]) { const x = e * X, a = [x, y0, e * Z], b = [x, y0, -e * Z]; s.quad(a, b, [x, h, -e * Z], [x, h, e * Z], wall, wt); s.tri([x, h, e * Z], [x, h, -e * Z], [x, h + rise, 0], wall, wt); }
  for (const e of [-1, 1]) for (const t of [.0, .09]) { const yb = h - o * k + t, a = [-X - o, yb, e * (Z + o)], b = [X + o, yb, e * (Z + o)], c = [X + o, h + rise + t, 0], f = [-X - o, h + rise + t, 0]; e > 0 ? s.quad(a, b, c, f, t ? roof : WOOD, t ? rt : T.wood) : s.quad(b, a, f, c, t ? roof : WOOD, t ? rt : T.wood); }
  for (const e of [-1, 1]) for (const g of [-1, 1]) s.tube([[g * (X + o), h - o * k + .04, e * (Z + o)], [g * (X + o), h + rise + .04, 0]], .07, 4, WHITE, T.wood);
  for (const e of [-1, 1]) s.box(0, h - o * k - .08, e * (Z + o), w + o * 2, .15, .06, WHITE, T.wood);
}
function windowAt(s, x, y, z, w, h, face, frame = WHITE) { // face: 0 +z, 1 -z, 2 +x, 3 -x
  s.at(x, y, z, [0, Math.PI, Math.PI / 2, -Math.PI / 2][face], 0, 0, 1, q => {
    q.quad([-w / 2, 0, .03], [w / 2, 0, .03], [w / 2, h, .03], [-w / 2, h, .03], 0x2b3338, T.glass);
    for (const e of [-1, 1]) q.box(e * (w / 2 + .05), -.08, .03, .12, h + .2, .07, frame, T.wood); q.box(0, h, .03, w + .26, .14, .09, frame, T.wood); q.box(0, -.12, .05, w + .3, .1, .14, frame, T.wood); q.box(0, h / 2 - .025, .04, w, .05, .05, frame, T.wood);
  });
}
function house() {
  const s = new Shape(), W = 12.6, D = 8.8, H = 2.9;
  gable(s, W, D, H, 3.9, .45, WOOD, T.lap, SHINGLE, T.shingle, -2.6);
  // the dormer looks over the bay
  s.at(.4, 0, 0, 0, 0, 0, 1, q => {
    const z = 3.1, w = 1.25, y1 = H + 1.15, y2 = H + 2.75, pk = H + 3.75; q.quad([-w, y1 - .3, z], [w, y1 - .3, z], [w, y2, z], [-w, y2, z], WOOD, T.lap); q.tri([-w, y2, z], [w, y2, z], [0, pk, z], WOOD, T.lap);
    for (const e of [-1, 1]) { const a = [e * w, y1 - .3, z], b = [e * w, y2, z], c = [e * w, y2, .95]; q.tri(a, e > 0 ? c : b, e > 0 ? b : c, WOOD, T.lap); const r1 = [e * (w + .28), y2 - .24, z + .3], r2 = [0, pk + .06, z + .3], r3 = [0, pk + .06, .1], r4 = [e * (w + .28), y2 - .24, 1.1]; e > 0 ? q.quad(r1, r4, r3, r2, SHINGLE, T.shingle) : q.quad(r1, r2, r3, r4, SHINGLE, T.shingle); q.tube([[e * (w + .28), y2 - .22, z + .3], [0, pk + .08, z + .3]], .06, 4, WHITE, T.wood); }
    windowAt(q, 0, y1 + .45, z, .85, 1.25, 0);
  });
  const z = D / 2; windowAt(s, -4.7, .75, z, .85, 1.55, 0); windowAt(s, -3.7, .75, z, .85, 1.55, 0); s.box(-1.2, .55, z + .04, 1.5, 1.9, .06, 0xcfcabb, T.board); windowAt(s, 2.4, .6, z, .8, 1.85, 0);
  windowAt(s, -W / 2, .7, -1.8, .8, 1.6, 3); windowAt(s, -W / 2, .7, 1.7, .8, 1.6, 3); windowAt(s, -W / 2, 3.6, 0, .8, 1.3, 3); windowAt(s, W / 2, .8, 1.4, .9, 1.4, 2); windowAt(s, W / 2, 3.6, 0, .8, 1.3, 2);
  // small porch with steps on the right
  s.box(4.3, -.16, z + 1, 3, .14, 2, 0xb9b3a5, T.wood); for (const [x, q] of [[3, .3], [5.6, .3], [3, 1.8], [5.6, 1.8]]) s.tube([[x, -2.6, z + q], [x, -.1, z + q]], .07, 6, WHITE, T.wood); s.box(4.3, 0, z + .04, .95, 2.05, .07, 0x4d5a53, T.board);
  for (let i = 0; i < 6; i++) s.box(6 + i * .3, -.42 - i * .24, z + 1, .32, .07, 1.3, 0xb9b3a5, T.wood);
  s.box(-1.8, H + 2.9, -.5, .7, 1.9, .7, 0x7a4a3a, T.stone); s.tube([[-W / 2 - .3, 0, z - 2.2], [-W / 2 - .3, 8.8, z - 2.2]], .025, 5, 0xc9c5b8, 0);
  s.at(-1.5, 0, -D / 2 - 1.6, 0, 0, 0, 1, q => { q.quad([-3, -2.4, -1.6], [-3, 2.1, -1.6], [3, 2.1, -1.6], [3, -2.4, -1.6], WOOD, T.lap); for (const e of [-1, 1]) { const a = [e * 3, -2.4, 1.6], b = [e * 3, -2.4, -1.6], c = [e * 3, 2.1, -1.6], d = [e * 3, 2.9, 1.6]; e > 0 ? q.quad(a, b, c, d, WOOD, T.lap) : q.quad(b, a, d, c, WOOD, T.lap); } q.quad([-3.3, 2.05, -2], [-3.3, 3.05, 1.6], [3.3, 3.05, 1.6], [3.3, 2.05, -2], SHINGLE, T.shingle); });
  return s;
}
function barn() {
  const s = new Shape(), W = 11.8, D = 6.6, H = 3, X = W / 2, Z = D / 2, c = 0x7f776b;
  // front wall in two parts leaves the doorway open
  for (const [a, b] of [[-X, -1.7], [1.7, X]]) { s.quad([a, 0, Z], [b, 0, Z], [b, H, Z], [a, H, Z], c, T.board); s.quad([b, 0, Z - .06], [a, 0, Z - .06], [a, H, Z - .06], [b, H, Z - .06], c, T.board); }
  s.quad([-1.7, 2.5, Z], [1.7, 2.5, Z], [1.7, H, Z], [-1.7, H, Z], c, T.board);
  s.quad([X, 0, -Z], [-X, 0, -Z], [-X, H, -Z], [X, H, -Z], c, T.board); for (const e of [-1, 1]) { const x = e * X; s.quad([x, 0, e * Z], [x, 0, -e * Z], [x, H, -e * Z], [x, H, e * Z], c, T.board); s.tri([x, H, e * Z], [x, H, -e * Z], [x, H + 2.6, 0], c, T.board); }
  for (const e of [-1, 1]) { const a = [-X - .5, H - .35, e * (Z + .45)], b = [X + .5, H - .35, e * (Z + .45)], f = [X + .5, H + 2.65, 0], g = [-X - .5, H + 2.65, 0]; e > 0 ? s.quad(a, b, f, g, 0x6f6a63, T.shingle) : s.quad(b, a, g, f, 0x6f6a63, T.shingle); }
  for (const x of [-X + .1, -1.8, 1.8, X - .1]) for (const z of [-Z + .1, Z - .1]) s.box(x, 0, z, .18, H, .18, 0x6a5f50, T.wood); for (const x of [-X, -1.8, 1.8, X]) s.box(x, H - .1, 0, .16, .18, D, 0x6a5f50, T.wood);
  s.at(-1.75, .05, Z + .05, 1.9, 0, 0, 1, q => q.box(.85, 0, 0, 1.65, 2.4, .06, 0x857c6e, T.board)); s.at(1.75, .05, Z + .05, .5, 0, .05, 1, q => q.box(.85, 0, 0, 1.65, 2.4, .06, 0x857c6e, T.board));
  // a horse-drawn hay rake: two spoked wheels, a seat and a row of curved tines
  s.at(2.9, 0, -.6, .35, 0, 0, 1, q => {
    for (const e of [-1, 1]) { const x = e * 1.35, ring = Array.from({ length: 21 }, (_, i) => [x, .68 + Math.sin(i / 20 * TAU) * .66, Math.cos(i / 20 * TAU) * .66]); q.tube(ring, .028, 5, 0x6b3a22, T.stone, true); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; q.tube([[x, .68, 0], [x, .68 + Math.sin(a) * .65, Math.cos(a) * .65]], .012, 4, 0x6b3a22, T.stone); } q.tube([[x - .08, .68, 0], [x + .08, .68, 0]], .07, 8, 0x55301f, T.stone); }
    q.tube([[-1.35, .68, 0], [1.35, .68, 0]], .035, 6, 0x5c3320, T.stone); for (let i = 0; i < 15; i++) { const x = -1.15 + i * .164; q.tube(Array.from({ length: 7 }, (_, k) => { const a = .3 + k / 6 * 2.3; return [x, .68 - Math.sin(a) * .58, -.55 + Math.cos(a) * .56]; }), .011, 4, 0x6e4128, T.stone); }
    q.tube([[0, .7, 0], [0, 1.15, -.5]], .025, 5, 0x5c3320, T.stone); q.ball(0, 1.18, -.52, .2, .04, .18, 0x6b3a22, T.stone); for (const e of [-1, 1]) q.tube([[e * .45, .68, 0], [e * .4, .35, 2.1]], .04, 5, 0x776a58, T.wood);
  });
  s.at(-3.6, 0, -1.4, 0, 0, 0, 1, q => { q.ball(0, .1, 0, 1.7, .95, 1.2, 0x9a8450, T.wood, 14, .25, 4); }); s.at(-X + .3, .62, 1.6, Math.PI / 2, -.16, 0, 1, q => { const ring = Array.from({ length: 19 }, (_, i) => [Math.cos(i / 18 * TAU) * .6, Math.sin(i / 18 * TAU) * .6, 0]); q.tube(ring, .04, 6, 0x77694f, T.wood, true); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; q.tube([[0, 0, 0], [Math.cos(a) * .58, Math.sin(a) * .58, 0]], .022, 5, 0x77694f, T.wood); } });
  return s;
}
function newHouse() {
  const s = new Shape(), W = 11.4, D = 7; gable(s, W, D, 3, 2.7, .7, 0x6a5a48, T.board, 0x49625a, T.metal, -1.6);
  const z = D / 2; for (const x of [-4, -2.3, 2.6, 4.2]) windowAt(s, x, .8, z, 1.1, 1.35, 0, 0xc8bda5); s.box(.2, 0, z + .04, 1, 2.1, .07, 0x55402c, T.board); windowAt(s, -W / 2, .8, 0, 1.3, 1.3, 3, 0xc8bda5); windowAt(s, W / 2, .8, 0, 1.3, 1.3, 2, 0xc8bda5); windowAt(s, -W / 2, 3.4, 0, .9, 1, 3, 0xc8bda5);
  s.box(0, -.16, z + 1.35, W, .14, 2.7, 0x8f7f68, T.wood); for (let i = 0; i < 6; i++) { const x = -W / 2 + .2 + i * (W - .4) / 5; s.tube([[x, -2, z + 2.6], [x, .95, z + 2.6]], .06, 5, 0x7d6c55, T.wood); } for (const y of [.5, .92]) { s.box(-3.4, y, z + 2.6, 4.4, .06, .06, 0x8f7f68, T.wood); s.box(3.4, y, z + 2.6, 4.4, .06, .06, 0x8f7f68, T.wood); } for (let i = 0; i < 4; i++) s.box(0, -.4 - i * .22, z + 2.85 + i * .3, 1.7, .07, .32, 0x8f7f68, T.wood);
  return s;
}
function privy() { const s = new Shape(); gable(s, 1.35, 1.5, 2.1, .5, .22, 0x6d5c46, T.board, 0x55584f, T.shingle, -.4); s.box(0, 0, .77, .75, 1.85, .05, 0x7d6a50, T.board); s.tube([[.12, 1.5, .8], [.2, 1.5, .8]], .05, 6, DARK, 0); return s; }
function cabin(w, d, col, roof) { const s = new Shape(); gable(s, w, d, 2.8, d * .3, .5, col, T.board, roof, T.metal, -2.5); for (const x of [-w * .28, w * .28]) windowAt(s, x, .9, d / 2, 1.3, 1.2, 0, 0xd0c7b2); s.box(0, -.1, d / 2 + .04, 1, 2.1, .06, 0x4c3a2a, T.board); return s; }

// ---------- camps, signs and boats ----------
function tent(col = 0xb5532f) {
  const s = new Shape(), n = 12, m = 7, P = (i, j) => { const a = i / n * TAU, b = j / m * Math.PI / 2, r = Math.cos(b) ** .8; return [Math.cos(a) * r * 1.45, Math.sin(b) ** .9 * 1.2, Math.sin(a) * r * 1.1]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const door = (i === 0 || i === n - 1) && j < 4, c = door ? 0x3b3f3c : j < 2 ? 0x55605a : col; s.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), c, T.cloth); }
  for (const f of [0, 1]) s.tube(Array.from({ length: 17 }, (_, i) => { const t = i / 16 * Math.PI, a = f ? .785 : -.785, c = Math.cos(t), r = Math.sign(c) * Math.abs(c) ** .8; return [r * 1.46 * Math.cos(a), Math.max(0, Math.sin(t)) ** .9 * 1.212, r * 1.11 * Math.sin(a)]; }), .011, 5, 0x2b2e30, 0);
  return s;
}
// a pile of broken stones, as walkers have built on both summits; the one on Gibraltar has dead branches stuck in it
function cairn(size, sticks) {
  const s = new Shape(), r = rng(sticks ? 21 : 17), col = [0x5e5243, 0x514840, 0x685a42, 0x463c36, 0x57534d];
  const I = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const stone = (x, y, z, k, a) => s.at(x, y, z, a, (r() - .5) * .9, (r() - .5) * .9, k, q => {
    const w = {}, v = i => { const c = [I.getX(i), I.getY(i), I.getZ(i)], h = w[c.map(e => e.toFixed(1))] ??= .62 + .5 * r(); return [c[0] * h * .8, c[1] * h * .58, c[2] * h * .66]; }, t = col[r() * col.length | 0];
    for (let i = 0; i < I.count; i += 3) q.tri(v(i), v(i + 1), v(i + 2), t, 5);
  });
  for (const [n, d, y, k] of [[9, .31, .04, .17], [7, .2, .19, .15], [4, .1, .33, .13], [1, 0, .46, .12]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5; stone(Math.cos(a) * d * size, y * size, Math.sin(a) * d * size, k * size * (.85 + .3 * r()), a); }
  for (let i = 0; i < sticks; i++) { const a = i * 1.9 + r(), L = .55 + .75 * r(), up = .5 + .7 * r(), p = [[Math.cos(a) * .12, .22, Math.sin(a) * .12]]; for (let k = 1; k < 5; k++) p.push([Math.cos(a) * (.12 + L * Math.cos(up) * k / 4) + (r() - .5) * .12, .22 + L * Math.sin(up) * k / 4, Math.sin(a) * (.12 + L * Math.cos(up) * k / 4) + (r() - .5) * .12]); s.tube(p, [.038, .034, .027, .019, .008], 6, 0x8f867a, T.wood); }
  return s;
}
function hearth() { const s = new Shape(), r = rng(8); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + r() * .2; s.ball(Math.cos(a) * .55, .05, Math.sin(a) * .55, .16 + .05 * r(), .12 + .04 * r(), .15, 0x77736a, T.stone, 8, .3, i + 1); } s.ball(0, 0, 0, .45, .05, .45, 0x1d1b19, 0, 10); for (let i = 0; i < 4; i++) { const a = i * .8 + .3; s.tube([[Math.cos(a) * .36, .05, Math.sin(a) * .36], [-Math.cos(a) * .2, .2, -Math.sin(a) * .2]], .035, 6, 0x2a221c, T.wood); } s.at(.2, 0, 1.5, .14, 0, 0, 1, q => q.tube([[-1.15, .14, 0], [-.45, .16, .03], [.4, .17, -.02], [1.1, .17, .02]], [.17, .2, .19, .16], 12, 0x6b6054, T.wood)); return s; }
function sign(lines, w, h, posts = true) {
  const g = new THREE.Group(), s = new Shape(); if (posts) for (const e of [-1, 1]) s.box(e * (w / 2 - .12), -.6, -.07, .12, 1.95, .12, 0x6b5a45, T.wood); s.box(0, posts ? .72 : 0, 0, w, h, .05, 0x6f5138, T.wood); g.add(made(s, mat()));
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'); x.fillStyle = '#5c4430'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = .25; for (let i = 0; i < 90; i++) { x.fillStyle = i & 1 ? '#3b2a1c' : '#7d6043'; x.fillRect(0, Math.random() * c.height, c.width, 1 + Math.random() * 2); } x.globalAlpha = 1; x.fillStyle = '#efe6d0'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let y = c.height / 2 - lines.reduce((a, l) => a + l[1], 0) / 2; for (const [t, z] of lines) { x.font = `600 ${z * .78}px "National Park", "Helvetica Neue", Arial, sans-serif`; x.fillText(t, 256, y + z / 2, 480); y += z; }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; const m = material({ uniforms: { uT: { value: t } }, vert: 'varying vec2 vUv;varying vec3 vP,vN;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}', frag: 'uniform sampler2D uT;varying vec2 vUv;varying vec3 vP,vN;void main(){vec3 n=normalize(vN),b=toLin(texture(uT,vUv).rgb);float can=texture(uCover1,tileUv(vP.xz)).r;vec3 c=b*(uKeyCol*keyVis(vP,can)*sat(dot(n,uKeyDir))+ambient(n,mix(1.,.6,can))+lamp(vP,n));gl_FragColor=vec4(finish(haze(c,vP)),1.);}' });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .97, h * .94), m); p.position.set(0, (posts ? .72 : 0) + h / 2, .027); g.add(p); return g;
}

// The 2x4 bench near the high point, built board by board from its building plans (Construct101) and checked against photos of the real one.
// Sizes are in inches, as on the plans. Side outlines are [forward, up] from the middle of the feet, stretched across the bench from a to b.
export const BENCH = { x: 714.3, z: 976.7, facing: 125 }; // 49.4902, -124.1896; facing in degrees clockwise from north
function bench() {
  const s = new Shape(), IN = .0254, TAN = Math.tan(15 * rad), C = Math.cos(15 * rad), S = Math.sin(15 * rad), CEDAR = [0xc39570, 0xb98660, 0xcba07b, 0xbe8d68, 0xc69872, 0xb3805c], SCREW = 0x2e2118; let n = 0;
  const board = (a, b, side, grain = 0) => { const col = CEDAR[n++ % CEDAR.length], P = (q, x) => [x * IN, q[1] * IN, q[0] * IN], k = side.length, t = T.cedar + grain; for (let i = 1; i + 1 < k; i++) { s.tri(P(side[0], b), P(side[i], b), P(side[i + 1], b), col, t); s.tri(P(side[0], a), P(side[i + 1], a), P(side[i], a), col, t); } for (let i = 0; i < k; i++) { const p = side[i], q = side[(i + 1) % k]; s.quad(P(p, a), P(q, a), P(q, b), P(p, b), col, t); } };
  const box = (u0, u1, y0, y1) => [[u1, y0], [u0, y0], [u0, y1], [u1, y1]], screw = (x, u, y, dx, du, dy) => { const m = new THREE.Vector3(dx, dy, du), a = new THREE.Vector3(du || dy ? 1 : 0, 0, du || dy ? 0 : 1), b = new THREE.Vector3().crossVectors(m, a), Q = i => [0, 1, 2].map(k => ([x, y, u][k] + m.getComponent(k) * .02 + (a.getComponent(k) * Math.cos(i * TAU / 6) + b.getComponent(k) * Math.sin(i * TAU / 6)) * .16) * IN); for (let i = 1; i < 5; i++) s.tri(Q(0), Q(i), Q(i + 1), SCREW, 0); };
  const FOOT = 12.656, W = 3.5 / C, leg = y => FOOT - y * TAN, back = (y, d = 0) => -8.95 - (y - 13) * TAN + d / C; // outer edge of a leg; the leaning line of the backrest, d in front of its rear edge
  for (const e of [-1, 1]) {
    const across = (a, b) => e > 0 ? [a, b] : [-b, -a];
    for (const f of [1, -1]) { const q = [[f * FOOT, 0], [f * (FOOT - W), 0], [f * (leg(22.5) - W), 22.5], [f * leg(22.5), 22.5]]; board(...across(24, 25.5), f > 0 ? q : q.reverse(), 1); for (const y of [13.9, 15.6]) screw(e * 25.5, f * (leg(y) - (y > 15 ? 1.2 : 2.4)), y, e, 0, 0); } // A, legs
    board(...across(22.5, 24), [[leg(21), 21], [-11.47, 21], [-11.47, 22.5], [leg(22.5), 22.5]], 2); // B, under the armrest
    board(...across(22.5, 24), [[leg(13), 13], [back(13), 13], [back(16.5), 16.5], [leg(16.5), 16.5]], 2); for (const y of [13.9, 15.6]) screw(e * 24, 1.95, y, e, 0, 0); // C, seat rail
    board(...across(22.5, 26), box(-11.47, 8.655, 22.5, 24), 2); for (const u of [-8, -5.5, 3.2, 5.7]) screw(e * 24.7, u, 24, 0, 0, 1); // D, armrest
    const top = 13 + 23.125 * C, u = back(13, 3.5) - 23.125 * S; board(...across(21, 22.5), [[back(13, 3.5), 13], [back(13), 13], [u - 3.5 * C, top - 3.5 * S], [u, top]], 1); // E, backrest upright
  }
  const lean = (d, up) => [back(13, 3.5) - up * S + d * C, 13 + up * C + d * S], f = 3.5 / C; // d in front of the uprights, up along them
  board(-22.5, 22.5, [lean(1.5, f - 3.5 - 1.5 * TAN), lean(0, f - 3.5 - 1.5 * TAN), lean(0, f), lean(1.5, f - 1.5 * TAN)]); // F, bevelled along the top
  board(-22.5, 22.5, box(1.2, 2.7, 13, 16.5)); // G
  for (let i = 0; i < 4; i++) { const u = -6.3 + i * 3.875; board(-24, 24, box(u, u + 3.5, 16.5, 18)); for (const e of [-1, 1]) for (const k of [.9, 2.6]) screw(e * 23.25, u + k, 18, 0, 0, 1); } // H, seat
  for (let i = 0; i < 4; i++) { const up = 23.125 - 3.5 - i * 4.12, w = i < 3 ? 24 : 22.5; board(-w, w, [lean(1.5, up), lean(0, up), lean(0, up + 3.5), lean(1.5, up + 3.5)]); for (const e of [-1, 1]) for (const k of [.9, 2.6]) screw(e * 21.75, ...lean(1.5, up + k), 0, C, S); } // I, and J between the armrests
  return s;
}

function hull(s, L, B, D, o) { // boat body from cross sections; bow points to +x
  const n = 26, m = 12, P = (i, j) => { const t = i / n * 2 - 1, u = Math.abs(t), w = B / 2 * Math.pow(1 - Math.pow(u, t > 0 ? o.bow : o.stern), o.full), sheer = o.deck + o.sheer * t * t * (t > 0 ? 1 : .7), keel = -D * (1 - Math.pow(u, 3.4)) + o.rocker * Math.pow(u, 4), a = j / m * Math.PI, c = Math.cos(a), q = Math.sin(a); return [t * L / 2, lerp(sheer, keel, Math.pow(q, .72)), w * c]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const f = Math.sin((j + .5) / m * Math.PI), col = f > .86 ? o.bottom : o.side; s.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), col, T.gloss); }
  return P;
}
const lerp = (a, b, t) => a + (b - a) * t;
export function kayakShape() {
  const s = new Shape(), L = 5.1, o = { bow: 1.9, stern: 2.1, full: .95, deck: .12, sheer: .16, rocker: .10, bottom: 0xd8d5cb, side: 0xb4411f }, P = hull(s, L, .6, .13, o), n = 26;
  // crowned deck with a cockpit opening
  for (let i = 0; i < n; i++) { const t = i / n * 2 - 1, t1 = (i + 1) / n * 2 - 1, h = q => .085 * (1 - q * q) * (1 + (q > 0 ? .5 * Math.exp(-((q - .16) ** 2) * 30) : 0)); for (const e of [0, 1]) { const a = P(i, e ? 12 : 0), b = P(i + 1, e ? 12 : 0); const steps = 4; for (let k = 0; k < steps; k++) { const z0 = 1 - k / steps, z1 = 1 - (k + 1) / steps, y = (p, z, q) => [p[0], p[1] + h(q) * (1 - z * z), p[2] * z]; const x = (t + t1) / 2 * L / 2, zc = Math.abs(a[2]) * (z0 + z1) / 2; if (((x + .12) / .43) ** 2 + (zc / .23) ** 2 < 1) continue; const A = y(a, z0, t), Bq = y(b, z0, t1), C = y(b, z1, t1), D = y(a, z1, t); e ? s.quad(A, D, C, Bq, 0xc4491f, T.gloss) : s.quad(A, Bq, C, D, 0xc4491f, T.gloss); } } }
  const rim = (rx, rz, y) => Array.from({ length: 29 }, (_, i) => { const a = i / 28 * TAU; return [-.12 + Math.cos(a) * rx, y + .02 * Math.cos(a), Math.sin(a) * rz]; }); s.tube(rim(.46, .235, .235), .022, 6, 0x1b1c1e, T.gloss, true); s.tube(rim(.44, .22, .19), .03, 5, 0x1b1c1e, 0, true); s.ball(-.12, .0, 0, .42, .05, .2, 0x101112, 0, 12);
  for (const [x0, x1] of [[.55, .95], [.95, 1.35]]) for (const e of [-1, 1]) s.tube([[x0, .235, e * .2], [(x0 + x1) / 2, .262, 0], [x1, .235, -e * .17]], .0055, 4, 0x1b1c1e, 0); s.tube([[.55, .238, .2], [.75, .265, 0], [.55, .238, -.2]], .0055, 4, 0x1b1c1e, 0);
  s.tube([[2.48, .28, 0], [2.52, .22, 0]], .02, 5, 0x1b1c1e, 0); s.at(.98, .25, 0, 0, 0, .05, 1, q => { q.box(0, 0, 0, .34, .012, .24, 0xe9e4d3, 0); q.box(-.02, .0121, .02, .15, .001, .13, 0x7e9a6d, 0); }); return s;
}
export function paddleShape() { const s = new Shape(); s.tube([[0, 0, -1.08], [0, 0, 1.08]], .0155, 8, 0x22252a, T.gloss); for (const e of [-1, 1]) s.at(0, 0, e * 1.06, e > 0 ? 0 : Math.PI, 0, 0, 1, q => { const n = 7, P = (i, k) => { const t = i / n, w = .092 * Math.pow(Math.sin(Math.min(1, t * .86 + .14) * Math.PI), .6); return [Math.cos(k) * .012 * Math.sin(t * 3.1), w * k, t * .46]; }; for (let i = 0; i < n; i++) for (const [a, b] of [[-1, 0], [0, 1]]) { const c = 0xe8e3d4; q.quad(P(i, a), P(i, b), P(i + 1, b), P(i + 1, a), c, T.gloss); } }); return s; }
function sloop(col) {
  const s = new Shape(), P = hull(s, 10.4, 3.2, .55, { bow: 1.7, stern: 5, full: .8, deck: 1.0, sheer: .28, rocker: .3, bottom: 0x7c2f2a, side: col }); for (let i = 0; i < 26; i++) { const a = P(i, 0), b = P(i + 1, 0), c = P(i + 1, 12), d = P(i, 12); s.quad(a, b, c, d, 0xe4e0d2, 0); }
  s.box(.4, 1.02, 0, 4.2, .5, 1.7, 0xe9e6db, T.gloss); for (const e of [-1, 1]) s.box(.4, 1.18, e * .86, 3.4, .2, .02, 0x20282c, T.glass); s.box(-2.9, 1, 0, 2, .32, 2, 0xb89a6a, T.wood);
  s.tube([[1.4, 1, 0], [1.4, 13.4, 0]], [.075, .05], 7, 0xc9ccce, T.gloss); s.tube([[1.35, 2.2, 0], [-3.4, 2.25, 0]], .06, 6, 0xc9ccce, T.gloss); s.tube([[1.2, 2.42, 0], [-1, 2.5, 0], [-3.2, 2.36, 0]], [.16, .19, .1], 8, 0x2f4f6b, T.cloth); for (const q of [[5.1, 1.3, 0], [-5, 1.2, 0], [1.2, 1.05, 1.5], [1.2, 1.05, -1.5]]) s.tube([[1.4, 13.2, 0], q], .008, 3, 0x8e9396, 0); s.tube([[.9, 8.6, -.75], [.9, 8.6, .75]], .03, 4, 0xc9ccce, 0);
  return s;
}
function boom() { const s = new Shape(), r = rng(5); for (let i = 0; i < 46; i++) { const x = (r() - .5) * 26, z = (i / 46 - .5) * 17, l = 9 + r() * 6; s.tube([[x - l / 2, .05 + r() * .1, z + (r() - .5) * .5], [x + l / 2, .05 + r() * .1, z + (r() - .5) * .5]], [.27 + r() * .1, .19], 8, [0x6d5a45, 0x7b6a55, 0x5a4a39][i % 3], T.wood); } for (const e of [-1, 1]) s.tube([[-21, .12, e * 9.6], [21, .12, e * 9.6]], .33, 8, 0x5a4a39, T.wood); return s; }

// ---------- small finds ----------
const FINDS = {
  oyster(s) { for (const [x, z, a, k] of [[0, 0, 0, 1], [.13, .06, 1.2, .8], [-.1, .1, 2.6, .9]]) s.at(x, .015, z, a, .15, .1, k, q => { q.ball(0, 0, 0, .085, .022, .055, 0xb9b4a8, T.stone, 12, .5, 3); q.ball(.004, .012, 0, .066, .014, .041, 0xe8e6e4, T.gloss, 10, .3, 5); }); },
  dollar(s) { s.ball(0, .012, 0, .048, .012, .048, 0x8b7f93, 0, 16); s.ball(.14, .012, .06, .042, .011, .042, 0xd9d4c8, 0, 16); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.ball(.14 + Math.cos(a) * .018, .022, .06 + Math.sin(a) * .018, .012, .003, .006, 0xa39c90, 0, 6); } },
  star(s) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; s.tube([[0, .035, 0], [Math.cos(a) * .09, .032, Math.sin(a) * .09], [Math.cos(a + .12) * .18, .014, Math.sin(a + .12) * .18]], [.052, .036, .008], 8, 0x7a3f78, 0); for (let k = 1; k < 7; k++) s.ball(Math.cos(a + k * .018) * k * .024, .064 - k * .006, Math.sin(a + k * .018) * k * .024, .0045, .0045, .0045, 0xe3cfd9, 0, 5); } s.at(.34, 0, .2, 1, 0, 0, .8, q => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; q.tube([[0, .035, 0], [Math.cos(a) * .09, .032, Math.sin(a) * .09], [Math.cos(a - .15) * .17, .014, Math.sin(a - .15) * .17]], [.052, .036, .008], 8, 0xb5602a, 0); } }); },
  bark(s) { for (const [x, z, a, L] of [[0, 0, .3, .26], [.12, .15, 1.6, .2], [-.16, .08, 2.4, .17]]) s.at(x, .04, z, a, 0, 0, 1, q => { const n = 14, P = (i, y) => { const t = i / n * 5.2, r = .02 + t * .0062; return [Math.cos(t) * r, Math.sin(t) * r, y]; }; for (let i = 0; i < n; i++) q.quad(P(i, -L / 2), P(i + 1, -L / 2), P(i + 1, L / 2), P(i, L / 2), i < 6 ? 0xc06a3c : 0x9c4326, T.wood); }); },
  cone(s) { for (const [x, z, a] of [[0, 0, .4], [.17, .05, 2.1], [.05, -.16, 4]]) s.at(x, .032, z, a, 0, 0, 1, q => { q.ball(0, 0, 0, .046, .025, .025, 0x6d4a30, T.wood, 10); for (let i = 0; i < 44; i++) { const t = i / 44, b = i * 2.4, r = .029 * Math.sin((t * .86 + .1) * Math.PI); q.at(-.044 + t * .088, Math.cos(b) * r, Math.sin(b) * r, 0, b, 0, 1, w => { w.tri([-.004, 0, -.008], [.013, .006, 0], [-.004, 0, .008], 0x94683f, 0); if (i % 2) w.tri([-.002, .001, -.0035], [.024, .010, 0], [-.002, .001, .0035], 0xc7a26d, 0); }); } }); },
  antler(s) { const c = 0xb49b76; s.at(0, .03, 0, .5, 0, 0, 1, q => { q.tube([[0, .02, 0], [.1, .05, .02], [.24, .12, .05], [.36, .22, .03], [.42, .33, -.02]], [.021, .017, .014, .010, .003], 7, c, T.wood); q.tube([[.24, .12, .05], [.33, .1, .13], [.40, .16, .19]], [.013, .009, .002], 6, c, T.wood); q.tube([[.08, .045, .02], [.09, .1, .05]], [.009, .002], 5, c, T.wood); q.tube([[.36, .22, .03], [.44, .24, .06], [.49, .29, .06]], [.009, .006, .002], 5, c, T.wood); q.ball(0, .02, 0, .02, .026, .026, 0x8d7452, T.stone, 8); }); },
  feather(s) { s.at(0, .02, 0, .7, 0, .06, 1, q => { q.tube([[-.24, 0, 0], [0, .015, 0], [.24, .004, .01]], [.0035, .003, .001], 5, 0xd8cfbd, 0); const n = 14; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const f = t => [-.13 + t * .36, .012 - Math.abs(t - .4) * .012, e * .034 * Math.pow(Math.sin(Math.min(1, t * .9 + .08) * Math.PI), .5)], c = t => [-.15 + t * .37, .014 - Math.abs(t - .4) * .012, 0]; q.quad(c(i / n), f(i / n), f((i + 1) / n), c((i + 1) / n), i % 5 === 4 ? 0x453528 : i < 3 ? 0xb8a98f : 0x35281e, 0); } }); },
  float(s) { s.ball(0, .13, 0, .15, .15, .15, 0x4f8f86, T.glass, 18); s.tube([[.1, .02, .16], [.3, .015, .22], [.5, .02, .05], [.62, .015, .2]], .011, 6, 0x4a7f9a, 0); s.ball(.0, .285, 0, .03, .012, .03, 0x3d766e, T.gloss, 8); for (let k = 0; k < 3; k++) { const a = k * 1.05; s.tube(Array.from({ length: 17 }, (_, i) => { const t = i / 16 * TAU; return [Math.cos(t) * Math.cos(a) * .155, .13 + Math.sin(t) * .155, Math.cos(t) * Math.sin(a) * .155]; }), .005, 4, 0x6d6247, 0, true); } },
  shoe(s) { const p = Array.from({ length: 15 }, (_, i) => { const a = -2.35 + i / 14 * 4.7; return [Math.cos(a) * .066 - .0, .0, Math.sin(a) * .056]; }); s.tube(p, .0105, 5, 0x5e4030, T.stone); },
  blossom(s) { s.tube([[0, .02, 0], [.14, .05, .05], [.3, .03, .02]], [.011, .008, .004], 6, 0x5f564b, T.wood); const r = rng(3); for (let i = 0; i < 9; i++) { const t = r(), x = t * .3, z = (r() - .5) * .1; s.at(x, .055 + r() * .02, z, r() * 6, .3, 0, 1, q => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; q.ball(Math.cos(a) * .013, 0, Math.sin(a) * .013, .011, .003, .009, 0xf3dfe2, 0, 7); } q.ball(0, .003, 0, .005, .004, .005, 0xd9b451, 0, 6); }); } },
  daffodil(s) { const r = rng(9); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.5, x = Math.cos(a) * d * 1.7, z = Math.sin(a) * d, h = .22 + .14 * r(), c = r() < .3 ? 0xeee6c4 : 0xe3c02c; for (let k = 0; k < 4; k++) { const b = r() * TAU, l = .07 * r() + .03; s.tri([x - .006, 0, z], [x + .006, 0, z], [x + Math.cos(b) * l * 2, h * (.8 + .4 * r()), z + Math.sin(b) * l * 2], 0x54703a, 0); } if (r() < .62) { const f = r() * TAU; s.tube([[x, 0, z], [x, h, z]], .003, 3, 0x64803f, 0); s.at(x, h, z, f, 0, 0, 1, q => { for (let k = 0; k < 6; k++) { const b = k / 6 * TAU, w = (b + .5); q.tri([0, 0, .004], [.0, Math.sin(b - .3) * .03, Math.cos(b - .3) * .03].map((v, j) => j ? v : .008), [.004, Math.sin(w - .2) * .046, Math.cos(w - .2) * .046], c, 0); q.tri([0, 0, .004], [.004, Math.sin(b) * .046, Math.cos(b) * .046], [.008, Math.sin(b + .35) * .028, Math.cos(b + .35) * .028], c, 0); } q.tube([[0, 0, 0], [.03, 0, 0]], [.010, .015], 8, 0xe09a1e, 0); }); } } },
  bolt(s) { s.tube([[0, -.1, 0], [0, .06, 0]], .018, 7, 0x6e4a35, T.stone); s.tube(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * TAU) * .075, .055 + Math.sin(i / 16 * TAU) * .02 - .02, .06 + Math.sin(i / 16 * TAU) * .07]), .012, 6, 0x7a4c33, T.stone, true); s.tube([[.05, .04, .12], [.5, .03, .5], [1.2, -.1, 1.1]], .013, 6, 0x3f7f8f, 0); },
};
export const makeFind = kind => { const s = new Shape(); FINDS[kind](s); return made(s, mat()); };

let shared; const mat = () => (shared ??= madeMaterial());

export const CAMPS = [
  { id: 'sand', name: 'Sand Beach camp', x: 384, z: 223, ang: 2.6 }, { id: 'long', name: 'Long Bay camp', x: -557, z: 132, ang: .8 },
  { id: 'boom', name: 'Boom Bay camp', x: -638, z: -410, ang: 2.2 }, { id: 'home', name: 'Homestead camp', x: 188, z: -110, ang: 4.6 }, { id: 'sunset', name: 'Sunset Cove camp', x: -752, z: 246, ang: 3.4 },
];
const STAND = [[341, 247, 2.2], [-545, 153, .5], [-814, -563, 1], [124, -42, -.4]];

export class Built {
  constructor(world) {
    this.group = new THREE.Group(); this.world = world; this.walls = []; /* each wall: x0, z0, x1, z1 */ this.floors = []; this.floating = []; this.campAt = [];
    const g = (x, z) => world.ground(x, z), add = (shape, x, y, z, ry) => { const m = shape.isObject3D ? shape : made(shape, mat()); m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrixWorld(true); m.matrixAutoUpdate = false; this.group.add(m); return m; };
    // wall outlines in building space become line segments the player cannot cross
    const wall = (x, z, ry, segs) => { const c = Math.cos(ry), s = Math.sin(ry), f = (a, b) => [x + a * c + b * s, z - a * s + b * c]; for (const [a, b, d, e] of segs) this.walls.push([...f(a, b), ...f(d, e)]); };
    const rect = (w, d) => [[-w / 2, -d / 2, w / 2, -d / 2], [w / 2, -d / 2, w / 2, d / 2], [w / 2, d / 2, -w / 2, d / 2], [-w / 2, d / 2, -w / 2, -d / 2]];
    const hy = 10.95, hr = -44 * rad; add(house(), 267.5, hy, 2.5, hr); wall(267.5, 2.5, hr, [...rect(12.6, 8.8), [-4.5, -7.6, 1.5, -7.6], [-4.5, -7.6, -4.5, -4.4], [1.5, -7.6, 1.5, -4.4]]);
    this.floors.push({ x: 267.5, z: 2.5, ry: hr, a0: 2.8, a1: 5.8, b0: 4.4, b1: 6.5, y: hy - .02 }, { x: 267.5, z: 2.5, ry: hr, a0: 5.8, a1: 7.8, b0: 4.7, b1: 6.1, y: hy - .15, y1: hy - 1.7 });
    const by = g(155.6, -66.3) - .02; add(barn(), 155.6, by, -66.3, 0); wall(155.6, -66.3, 0, [[-5.9, -3.3, 5.9, -3.3], [-5.9, -3.3, -5.9, 3.3], [5.9, -3.3, 5.9, 3.3], [-5.9, 3.3, -1.75, 3.3], [1.75, 3.3, 5.9, 3.3], [1.5, -1.5, 4.4, -.2]]);
    const lr = -55.7 * rad; add(newHouse(), -585.1, 9.35, 165.7, lr); wall(-585.1, 165.7, lr, rect(11.4, 7)); this.floors.push({ x: -585.1, z: 165.7, ry: lr, a0: -5.7, a1: 5.7, b0: 3.5, b1: 6.2, y: 9.33 }, { x: -585.1, z: 165.7, ry: lr, a0: -.9, a1: .9, b0: 6.1, b1: 7.6, y: 9.2, y1: 8.2, along: 1 });
    for (const [x, z, a] of STAND) { add(privy(), x, g(x, z) + .1, z, a); wall(x, z, a, rect(1.4, 1.5)); }
    for (const [x, z, w, d, a, c, r] of [[-1960.5, 24.7, 7.3, 5.6, 163, 0x6e5a44, 0x55605a], [-2001.3, -18.7, 7.6, 4, 28.7, 0x77705f, 0x5f4a3d], [-1961.9, 14.4, 6.5, 5.8, 118, 0x7b6b55, 0x4f5c55], [-1939.7, 27.7, 16, 10, 149, 0x5f5140, 0x47554f], [-1464.6, 1816.6, 15, 10, 2, 0x6b5b48, 0x586259], [-1450.8, 1839.9, 6.9, 5.1, 47, 0x77705f, 0x5a5550]]) add(cabin(w, d, c, r), x, g(x, z) + .5, z, -a * rad);
    // camps
    for (const c of CAMPS) { const y = g(c.x, c.z), fx = c.x + Math.cos(c.ang) * 3.4, fz = c.z + Math.sin(c.ang) * 3.4, fy = g(fx, fz); add(tent(c.id === 'long' ? 0x3f6f73 : c.id === 'home' ? 0x8a7a34 : 0xb5532f), c.x, y - .02, c.z, -c.ang); add(hearth(), fx, fy, fz, -c.ang); wall(c.x, c.z, -c.ang, rect(2.1, 1.4)); wall(fx, fz, 0, rect(.5, .5)); this.campAt.push({ ...c, y, fire: new THREE.Vector3(fx, fy, fz) }); }
    const s1 = sign([['Jedediah Island', 92], ['Marine Park', 58]], 1.7, .62); add(s1, -541, g(-541, 177.5), 177.5, 2.6 + Math.PI); const s2 = sign([['Home Bay', 86], ['Gibraltar  ·  Long Bay', 46]], 1.5, .52); add(s2, 226, g(226, -4.5), -4.5, .6);
    // the grave of Will the horse, by the trail. The exact spot is not on any map, so this one is a guess
    const wx = this.grave = { x: 18, z: 91 }; { const s = new Shape(), r = rng(12); for (let i = 0; i < 38; i++) { const a = r() * TAU, d = Math.sqrt(r()), k = .13 + .13 * r(); s.ball(Math.cos(a) * d * 1.25, .04 + (1 - d) * .30, Math.sin(a) * d * .75, k * 1.3, k * .8, k, [0x7f7b72, 0x8b867b, 0x6d6a63][i % 3], T.stone, 8, .35, i + 3); } for (let i = 0; i < 7; i++) s.ball((r() - .5) * 1.4, .33 - r() * .12, (r() - .5) * .8, .035, .014, .03, [0xe9e3d6, 0xc9b9a0, 0x9fb7b3][i % 3], T.gloss, 8, .3, i); add(s, wx.x, g(wx.x, wx.z), wx.z, .5); const b = sign([['Will', 150]], .62, .34, false); b.rotation.x = -.12; add(b, wx.x - .3, g(wx.x - .3, wx.z - .95) + .16, wx.z - .95, .35); this.walls.push([wx.x - .8, wx.z + .4, wx.x + .8, wx.z - .4]); }
    // the bench by the high point, on the ledge east of the summit
    { const { x, z, facing } = BENCH, ry = (180 - facing) * rad; add(bench(), x, g(x, z), z, ry); wall(x, z, ry, rect(1.3, .6)); }
    for (const [x, z, size, sticks] of [[654.1, 968.4, 1.1, 0], [392.4, 783.1, 1.5, 7]]) { add(cairn(size, sticks), x, g(x, z), z, 0); wall(x, z, 0, rect(size * .55, size * .55)); }
    // picket pens round young fruit trees
    for (const [x, z] of [[176, -98], [204, -78], [226, -58]]) { const s = new Shape(), n = 26; for (let i = 0; i < n; i++) { const a = i / n * TAU; s.box(Math.cos(a) * 1.25, -.2, Math.sin(a) * 1.25, .085, 1.25, .03, 0xa39c8e, T.wood); } for (const y of [.3, .8]) s.tube(Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * TAU) * 1.23, y, Math.sin(i / 24 * TAU) * 1.23]), .02, 4, 0x8b8476, T.wood, true); add(s, x, g(x, z), z, 0); this.walls.push([x - 1.1, z, x + 1.1, z], [x, z - 1.1, x, z + 1.1]); }
    // boats at anchor in Deep Bay, and a log boom sheltering behind Paul Island
    const boat = (s, x, z, ry, bob) => { const m = made(s, mat()); m.position.set(x, 0, z); m.rotation.y = ry; m.rotation.order = 'YXZ'; this.group.add(m); this.floating.push({ m, x, z, ry, bob }); return m; };
    boat(sloop(0xe6e3d8), -985, -705, .5, 1); boat(sloop(0x2e4a5c), -1012, -690, .62, 1); boat(boom(), -1196, -978, 1.25, .25);
    this.kayak = boat(kayakShape(), 0, 0, 0, 0); this.floating.pop(); this.paddle = made(paddleShape(), mat()); this.group.add(this.paddle);
    this.fire = this.flame(); this.group.add(this.fire); this.fire.visible = false;
  }
  flame() {
    const g = new THREE.PlaneGeometry(.9, 1.1, 1, 1); g.translate(0, .55, 0);
    const m = material({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blend: { blending: THREE.AdditiveBlending }, vert: 'varying vec2 vUv;void main(){vUv=uv;vec3 r=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);vec3 p=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+normalize(r)*position.x+vec3(0.,position.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', frag: 'varying vec2 vUv;void main(){vec2 q=vUv-vec2(.5,0.);float n=texture(uNoise,vec2(q.x*.35,q.y*.28-uTime*.55)).r+.5*texture(uNoise,vec2(q.x*.8+.3,q.y*.5-uTime*.9)).g;q.x+=(n-.75)*.35*q.y;float w=.24*(1.-q.y)*smoothstep(0.,.12,q.y);float f=(1.-smoothstep(w*.2,w+.001,abs(q.x)))*step(.004,w)*(1.-smoothstep(.25,1.,q.y+(.75-n)*.9));gl_FragColor=vec4(mix(vec3(1.,.28,.05),vec3(1.,.82,.42),f*f)*f*1.1,1.);}' });
    return new THREE.Mesh(g, m);
  }
  lightFire(camp) { if (!camp) { this.fire.visible = false; U.uLamp.value.w = 0; return; } this.fire.visible = true; this.fire.position.copy(camp.fire); this.fire.position.y += .06; U.uLamp.value.set(camp.fire.x, camp.fire.y + .7, camp.fire.z, 1); }
  floorAt(x, z) { // decks and steps
    for (const f of this.floors) { const c = Math.cos(f.ry), s = Math.sin(f.ry), dx = x - f.x, dz = z - f.z, a = dx * c - dz * s, b = dx * s + dz * c; if (a > f.a0 && a < f.a1 && b > f.b0 && b < f.b1) return f.y1 === undefined ? f.y : f.along ? lerp(f.y, f.y1, (b - f.b0) / (f.b1 - f.b0)) : lerp(f.y, f.y1, (a - f.a0) / (f.a1 - f.a0)); } return -1e9;
  }
  update(t, sea, waves) {
    for (const f of this.floating) { const y = waves(f.x, f.z), a = waves(f.x + 3, f.z) - waves(f.x - 3, f.z), b = waves(f.x, f.z + 1.5) - waves(f.x, f.z - 1.5); f.m.position.y = lerp(sea, y, f.bob); f.m.rotation.set(b * .12 * f.bob + Math.sin(t * .7 + f.x) * .012 * f.bob, f.ry + Math.sin(t * .05 + f.x) * .16 * f.bob, a * .08 * f.bob); }
    if (this.fire.visible) U.uLamp.value.w = 2.1 + .5 * Math.sin(t * 9) + .35 * Math.sin(t * 23.7);
  }
}
