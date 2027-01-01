// Walking, swimming and paddling.
import * as THREE from '../lib/three.module.min.js';
import { U } from './glsl.js';
import { wake } from './water.js';
import { logTop, clearRoots } from './deadwood.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, wrap = a => { const T = Math.PI * 2; a = (a + Math.PI) % T; return a < 0 ? a + Math.PI : a - Math.PI; };
const EYE = 1.64, EDGE = 1850, RUN = 6.4, FLY = 40, CEILING = 450; // metres and metres per second

export class Player {
  constructor(world, engine) {
    this.w = world; this.e = engine; this.b = engine.built; this.p = new THREE.Vector3(900, 0, 20); this.v = new THREE.Vector3(); this.yaw = Math.PI / 2; this.pitch = 0; this.boat = true; this.ground = true; this.kayak = { x: 900, z: 20, yaw: Math.PI, y: 0, v: 0, roll: 0, pitch: 0 };
    this.stroke = 0; this.bob = 0; this.step = 0; this.eye = EYE; this.on = {}; this.stride = 0; this.surface = 'water'; this.speed = 0; this.deep = 0; this.travelled = 0; this.flying = false; this.height = 0; // height above the ground or sea
  }
  // yaw 0 looks north (towards -z); the kayak's yaw 0 points east, as its model does
  forward() { return [Math.sin(this.yaw), -Math.cos(this.yaw)]; }

  floor(x, z) { // ground, decks, and the tops of boulders and fallen logs
    let y = Math.max(this.w.ground(x, z), logTop(this.w, x, z)); const d = this.b.floorAt(x, z); if (d > y - .3) y = Math.max(y, d); const R = this.w.rocks;
    this.w.near(R, x, z, 2.6, (i, dx, dz) => { const s = R.size[i] * .62, r = s * 1.02, q = (dx * dx + dz * dz) / (r * r); if (q < 1) y = Math.max(y, R.y[i] + R.size[i] * .12 + s * .68 * Math.sqrt(1 - q)); }); return y;
  }
  collide(x, z, r = .32) { // push out of trunks, roots and walls
    const T = this.w.trees; this.w.near(T, x, z, 2.2, (i, dx, dz) => { if (T.h[i] < 2) return; const m = r + Math.min(.75, T.trunk[i] * 1.12), d = Math.hypot(dx, dz) || .001; if (d < m) { x -= dx / d * (m - d); z -= dz / d * (m - d); } });
    [x, z] = clearRoots(this.w, x, z, r);
    for (const [a, b, c, d] of this.b.walls) { const ex = c - a, ez = d - b, l = ex * ex + ez * ez, t = clamp(((x - a) * ex + (z - b) * ez) / l, 0, 1), qx = x - a - ex * t, qz = z - b - ez * t, k = Math.hypot(qx, qz), m = r + .1; if (k < m && k > .0001) { x += qx / k * (m - k); z += qz / k * (m - k); } }
    return [x, z];
  }

  update(dt, inp, env) {
    this.yaw += inp.look[0]; this.pitch = clamp(this.pitch - inp.look[1], -1.45, 1.5); this.events = this.events || [];
    if (this.boat) this.paddle(dt, inp, env); else if (this.flying) this.fly(dt, inp, env); else this.walk(dt, inp, env); this.height = this.boat ? 0 : this.above(env);
    const R = Math.hypot(this.p.x, this.p.z); if (R > EDGE) { const k = (R - EDGE) * dt * .9; this.p.x -= this.p.x / R * k; this.p.z -= this.p.z / R * k; if (this.boat) { this.kayak.x = this.p.x; this.kayak.z = this.p.z; } this.on.edge?.(); }
    this.place(dt, env);
  }

  walk(dt, inp, env) {
    const p = this.p, sea = env.sea, g0 = this.floor(p.x, p.z), deep = sea - g0, swim = deep > 1.22 && p.y < sea + .1; this.swimming = swim; this.deep = Math.max(0, sea - p.y);
    const wade = clamp(deep / 1.2, 0, 1), top = swim ? 2 : (inp.run ? RUN : 3.1) * (1 - wade * .55), [fx, fz] = this.forward(), rx = -fz, rz = fx, l = Math.hypot(inp.x, inp.y), k = l > 1 ? 1 / l : 1; let tx = (fx * -inp.y + rx * inp.x) * k * top, tz = (fz * -inp.y + rz * inp.x) * k * top;
    const n = this.w.normal(p.x, p.z, .7), steep = Math.sqrt(1 - n.y * n.y) / n.y * (1 - .55 * this.w.cover(p.x, p.z).trail), on = this.b.floorAt(p.x, p.z) > this.w.ground(p.x, p.z); // slow uphill, slide off anything too steep
    if (this.ground && !swim && !on) { const up = -(tx * n.x + tz * n.z) / (Math.hypot(n.x, n.z) || 1); if (steep > .25 && up > 0) { const f = clamp(1 - (steep - .25) * .62, .12, 1); tx *= f; tz *= f; } if (steep > 1.25) { const s = (steep - 1.25) * 5 + 1.2; tx = tx * .35 + n.x * s; tz = tz * .35 + n.z * s; } }
    const a = (this.ground || swim ? (swim ? 2.5 : 11) : 1.6) * dt; this.v.x += (tx - this.v.x) * Math.min(1, a); this.v.z += (tz - this.v.z) * Math.min(1, a);
    let nx = p.x + this.v.x * dt, nz = p.z + this.v.z * dt; [nx, nz] = this.collide(nx, nz); let g = this.floor(nx, nz);
    if (this.ground && !swim && g - p.y > .62) { const [ax] = this.collide(nx, p.z), [, bz] = this.collide(p.x, nz); if (this.floor(ax, p.z) - p.y < .5) nz = p.z; else if (this.floor(p.x, bz) - p.y < .5) nx = p.x; else { nx = p.x; nz = p.z; } g = this.floor(nx, nz); }
    const moved = Math.hypot(nx - p.x, nz - p.z); this.travelled += moved; p.x = nx; p.z = nz; this.speed = moved / Math.max(dt, 1e-4);
    if (swim) { if (!this.ground) this.events.push(['swim']); const y = this.e.waves(nx, nz) - 1.38; p.y = lerp(p.y, y, Math.min(1, dt * 5)); this.v.y = 0; this.ground = true; this.stride += moved; if (this.stride > 1.5) { this.stride = 0; this.events.push(['swim']); wake(nx + fx * .6, nz + fz * .6, .5); } }
    else {
      if (this.ground && inp.jump && !this.held) { this.v.y = 4.5; this.ground = false; this.events.push(['jump']); } this.held = inp.jump;
      if (this.ground) { if (p.y - g > .55) { this.ground = false; this.v.y = 0; } else p.y = lerp(p.y, g, Math.min(1, dt * 16)); }
      if (!this.ground) { this.v.y = Math.max(-45, this.v.y - 11.5 * dt); p.y += this.v.y * dt; if (p.y <= g) { const hit = this.v.y; p.y = g; this.ground = true; this.v.y = 0; if (hit < -3) { this.dip = Math.min(.35, -hit * .035); this.events.push(['land', this.under(nx, nz, sea)]); } } }
      this.stride += this.ground ? moved : 0; const L = this.speed > 4.3 ? 1.75 : 1.12; if (this.stride > L) { this.stride = 0; this.step ^= 1; const s = this.under(nx, nz, sea); this.surface = s; this.events.push(['step', s, this.speed > 4.3 ? 1 : .6]); if (sea - g > .02) wake(nx, nz, .35 + wade * .4); }
      this.bob += moved / L * Math.PI;
    }
  }
  // flying goes where you look, straight through trees and walls, but never into the ground or the sea
  fly(dt, inp, env) {
    const p = this.p, v = this.v, top = FLY * (inp.run ? 2 : 1), [fx, fz] = this.forward(), c = Math.cos(this.pitch), go = -inp.y, side = inp.x; let tx = fx * c * go - fz * side, ty = Math.sin(this.pitch) * go + (inp.jump ? 1 : 0) - (inp.down ? 1 : 0), tz = fz * c * go + fx * side;
    const l = Math.max(1, Math.hypot(tx, ty, tz)), a = Math.min(1, dt * 4); v.x += (tx / l * top - v.x) * a; v.y += (ty / l * top - v.y) * a; v.z += (tz / l * top - v.z) * a; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const low = Math.max(this.floor(p.x, p.z), env.sea) + .3; if (p.y < low) { p.y = lerp(p.y, low, Math.min(1, dt * 14)); v.y = Math.max(0, v.y); } if (p.y > CEILING) { p.y = CEILING; v.y = Math.min(0, v.y); }
    this.speed = v.length(); this.swimming = false; this.deep = 0;
  }
  above(env) { return this.p.y - Math.max(this.floor(this.p.x, this.p.z), env.sea); }
  get high() { return this.height > 3; } // too far up to touch or visit anything
  takeOff() { if (this.boat) this.kayak.v = 0; this.boat = false; this.flying = true; this.ground = false; this.v.set(0, 9, 0); }
  drop() { this.flying = false; this.ground = false; const s = Math.hypot(this.v.x, this.v.z), k = s > RUN ? RUN / s : 1; this.v.set(this.v.x * k, Math.min(0, this.v.y), this.v.z * k); }
  // arrive at a spot: in the air when flying, in the kayak on deep water, otherwise on the nearest good footing
  arrive(x, z, env) {
    const r = Math.hypot(x, z), k = r > EDGE ? EDGE / r : 1; x *= k; z *= k;
    if (this.flying) { const h = Math.max(.3, this.above(env)); this.p.set(x, Math.min(CEILING, Math.max(this.floor(x, z), env.sea) + h), z); this.v.set(0, 0, 0); this.height = h; return 'air'; }
    if (env.sea - this.w.ground(x, z) > .38) { Object.assign(this.kayak, { x, z, y: 0 }); this.board(env); this.p.set(this.kayak.x, env.sea, this.kayak.z); return 'kayak'; }
    this.moveTo(...this.footing(x, z, env)); return 'foot';
  }
  footing(x, z, env) {
    for (let r = 0; r < 14; r += .7) for (let i = 0, n = r ? Math.ceil(r * 5) : 1; i < n; i++) { const a = i / n * Math.PI * 2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, [cx, cz] = this.collide(X, Z); if (Math.hypot(cx - X, cz - Z) < .01 && this.w.ground(X, Z) > env.sea - .38 && this.w.slope(X, Z, .8) < .9) return [X, Z]; } return [x, z];
  }
  under(x, z, sea) { const g = this.w.ground(x, z); if (this.b.floorAt(x, z) > g - .1) return 'wood'; if (g < sea - .03) return 'water'; const c = this.w.cover(x, z), s = this.w.slope(x, z, 1); if (c.soft > .4 && g < 3.4) return 'gravel'; if (c.rock > .5 || s > .55) return 'rock'; if (c.trail > .45) return 'dirt'; return c.meadow > .4 || c.canopy < .3 ? 'grass' : 'duff'; }

  paddle(dt, inp, env) {
    const k = this.kayak, w = this.w, sea = env.sea, fx = Math.cos(k.yaw), fz = Math.sin(k.yaw), go = -inp.y, turn = inp.x, ahead = sea - w.ground(k.x + fx * 2.7 * Math.sign(k.v || go || 1), k.z + fz * 2.7 * Math.sign(k.v || go || 1)), here = sea - w.ground(k.x, k.z);
    const top = inp.run ? 6.6 : 5; if (Math.abs(go) > .05) { k.v += (go > 0 ? go * top : go * 2) * dt * .62; this.stroke += dt * (inp.run ? 1.25 : 1) * (go > 0 ? 1 : -.8); } else if (Math.abs(turn) > .05) this.stroke += dt * .8;
    k.v -= k.v * dt * (Math.abs(go) > .05 ? .62 : .32); k.w = lerp(k.w || 0, turn * (.62 + .10 * Math.min(4, Math.abs(k.v))) * (k.v < -.2 ? -1 : 1), Math.min(1, dt * 2.6)); const dy = k.w * dt; k.yaw = wrap(k.yaw + dy); this.yaw += dy;
    this.aground = false; if (ahead < .16) { if (Math.abs(k.v) > .8) this.events.push(['scrape']); k.v *= Math.max(0, 1 - dt * 9); this.aground = true; if (ahead < .08 && k.v * (go || 1) > 0) k.v = 0; }
    let nx = k.x + fx * k.v * dt, nz = k.z + fz * k.v * dt; if (here < .10) { const e = 2, gx = w.ground(k.x + e, k.z) - w.ground(k.x - e, k.z), gz = w.ground(k.x, k.z + e) - w.ground(k.x, k.z - e), l = Math.hypot(gx, gz) || 1; nx -= gx / l * dt * .9; nz -= gz / l * dt * .9; }
    if (sea - w.ground(nx, nz) < .05 && here > .05) { nx = k.x; nz = k.z; k.v = 0; } this.travelled += Math.hypot(nx - k.x, nz - k.z); k.x = nx; k.z = nz; this.speed = Math.abs(k.v); this.swimming = false;
    const s = Math.sin(this.stroke * 3.5), q = Math.floor(this.stroke * 3.5 / Math.PI); if (q !== this.lastQ) { this.lastQ = q; const side = q & 1 ? 1 : -1; if (Math.abs(go) + Math.abs(turn) > .05) { this.events.push(['paddle', side]); wake(k.x + fx * .7 - fz * side * .75, k.z + fz * .7 + fx * side * .75, .8); } }
    if (Math.abs(k.v) > 1.5 && (this.trail = (this.trail || 0) + dt) > .5) { this.trail = 0; wake(k.x - fx * 2.4, k.z - fz * 2.4, .28); } k.lean = lerp(k.lean || 0, s * .02 * (Math.abs(go) > .05 ? 1 : 0) + k.w * .035, Math.min(1, dt * 4)); this.p.set(k.x, sea, k.z); this.v.set(0, 0, 0);
  }

  // put the boat on the water, the paddle in hand, and the eyes in place
  place(dt, env) {
    const k = this.kayak, e = this.e, c = e.camera, m = this.b.kayak, W = e.waves, fx = Math.cos(k.yaw), fz = Math.sin(k.yaw), g = this.w.ground(k.x, k.z), sea = env.sea, afloat = sea - g > .1; let y, pt = 0, rl = 0;
    if (afloat) { const f = W(k.x + fx * 2, k.z + fz * 2), b = W(k.x - fx * 2, k.z - fz * 2), l = W(k.x - fz * .4, k.z + fx * .4), r = W(k.x + fz * .4, k.z - fx * .4); y = (f + b) / 2 + .03; pt = Math.atan2(f - b, 4) * .8; rl = Math.atan2(l - r, .8) * .35 + (this.boat ? k.lean || 0 : 0); } else { const f = this.w.ground(k.x + fx * 1.6, k.z + fz * 1.6), b = this.w.ground(k.x - fx * 1.6, k.z - fz * 1.6); y = Math.max((f + b) / 2, g) + .12; pt = Math.atan2(f - b, 3.2); rl = .10; }
    k.y = k.y ? lerp(k.y, y, Math.min(1, dt * 6)) : y; k.pitch = lerp(k.pitch, pt, Math.min(1, dt * 4)); k.roll = lerp(k.roll, rl, Math.min(1, dt * 4)); m.position.set(k.x, k.y, k.z); m.rotation.set(k.roll, -k.yaw, k.pitch, 'YZX');
    const pd = this.b.paddle; if (this.boat) { const s = this.stroke * 3.5, r = Math.sin(s), f = Math.cos(s), busy = this.busy = lerp(this.busy || 0, Math.abs(k.v) > .3 || Math.abs(k.w) > .05 ? 1 : 0, Math.min(1, dt * 3)); const ah = .66 + .08 * f * busy, up = .30 + .14 * busy; pd.position.set(k.x + fx * ah, k.y + up - .05 * Math.abs(r) * busy, k.z + fz * ah); pd.rotation.set(r * .55 * busy + .03, -k.yaw + f * .38 * busy, 0, 'YXZ'); } else { pd.position.set(k.x - fx * .1, k.y + .30, k.z - fz * .1); pd.rotation.set(0, -k.yaw + Math.PI / 2 - .06, k.pitch * 0, 'YXZ'); }
    this.dip = lerp(this.dip || 0, 0, Math.min(1, dt * 7)); const calm = e.calm ? .25 : 1, b = this.boat || this.swimming || this.flying ? 0 : Math.min(1, this.speed / 3) * calm;
    if (this.boat) c.position.set(k.x - fx * .22, k.y + .80, k.z - fz * .22); else c.position.set(this.p.x + Math.cos(this.bob) * .018 * b * Math.cos(this.yaw), this.p.y + EYE - (this.sitting || 0) - this.dip + Math.abs(Math.sin(this.bob)) * .045 * b - .02, this.p.z + Math.cos(this.bob) * .018 * b * Math.sin(this.yaw));
    const low = Math.max(this.w.ground(c.position.x, c.position.z) + .3, sea + .16); if (c.position.y < low) c.position.y = low;
    c.rotation.set(this.pitch, -this.yaw, this.boat ? -k.roll * .5 * calm * Math.cos(this.yaw - k.yaw - Math.PI / 2) : 0, 'YXZ'); const want = 1 + .9 * (this.boat ? 0 : this.w.cover(this.p.x, this.p.z).canopy * clamp(1.5 - this.height / 20, 0, 1)); env.adapt = lerp(env.adapt ?? want, want, Math.min(1, dt * .9));
  }

  // nearest dry spot to stand, or null
  shore(env) {
    const k = this.kayak, sea = env.sea; let best = null, bs = 1e9; for (let r = .8; r < 9.5; r += .7) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r, g = this.w.ground(x, z); if (g < sea - .22 || g > sea + 2.6 || this.w.slope(x, z, .8) > .95) continue; const s = r + (g < sea + .03 ? 1.2 : 0) + Math.abs(wrap(a - k.yaw)) * .35; if (s < bs) { bs = s; best = [x, z]; } } return best;
  }
  land(env) { const s = this.shore(env); if (!s) return false; const k = this.kayak; k.v = 0; this.boat = false; this.p.set(s[0], this.w.ground(s[0], s[1]), s[1]); this.v.set(0, 0, 0); this.ground = true; this.bobReset = 1; return true; }
  // water deep enough to float in, as close as possible
  slip(x, z, env, far = 60) { const sea = env.sea; let best = null, bs = 1e9; for (let r = 0; r <= far; r += r < 12 ? 1 : 3) { for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (sea - this.w.ground(X, Z) > .38 && r < bs) { bs = r; best = [X, Z, r]; } } if (best) break; } return best; }
  board(env) {
    const k = this.kayak, s = this.slip(k.x, k.z, env, 260); if (!s) return -1; if (s[2] > .5) { k.x = s[0]; k.z = s[1]; } let best = k.yaw, bd = -1; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; let d = 0; for (let r = 4; r < 34; r += 5) d += clamp(env.sea - this.w.ground(k.x + Math.cos(a) * r, k.z + Math.sin(a) * r), -1, 4); if (d > bd) { bd = d; best = a; } } if (s[2] > .5 || env.sea - this.w.ground(k.x + Math.cos(k.yaw) * 5, k.z + Math.sin(k.yaw) * 5) < .3) k.yaw = best; k.v = 0; this.boat = true; this.flying = false; this.height = 0; this.yaw = k.yaw + Math.PI / 2; this.pitch = -.06; return s[2];
  }
  moveTo(x, z, yaw) { this.boat = this.flying = false; this.height = 0; this.p.set(x, this.floor(x, z), z); this.v.set(0, 0, 0); this.ground = true; if (yaw !== undefined) this.yaw = yaw; this.pitch = 0; }
}
