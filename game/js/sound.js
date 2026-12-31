// All sound is made here from noise and simple tones. No recordings.
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

export class Sound {
  constructor() { this.volume = .8; this.next = 0; this.ready = false; }
  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => { }); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.volume; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.out.connect(comp).connect(c.destination);
      const n = c.sampleRate * 4, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const p = this.pink = c.createBuffer(1, n, c.sampleRate), e = p.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q = q * .985 + d[i] * .15; e[i] = q; }
      // a small outdoor echo
      const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const v = ir.getChannelData(ch); for (let i = 0; i < v.length; i++) { const t = i / v.length; v[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i % 1700 < 900 ? 1 : .55); } } this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .5; this.verb.connect(vg).connect(this.out);
      const bed = (buf, type, f, Q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0; s.playbackRate.value = rnd(.9, 1.1); const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = Q; const g = c.createGain(); g.gain.value = 0; s.connect(l).connect(g).connect(this.out); s.start(0, rnd(0, 3)); return { g: g.gain, f: l.frequency }; };
      this.wash = bed(this.pink, 'lowpass', 900, .3); this.lap = bed(this.noise, 'bandpass', 2300, .6); this.deep = bed(this.pink, 'lowpass', 240, .2); this.air = bed(this.pink, 'bandpass', 420, .5); this.leaves = bed(this.noise, 'bandpass', 3600, .35); this.fire = bed(this.noise, 'bandpass', 1400, .5); this.ready = true;
    } catch { this.ctx = null; }
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  hush(on) { if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : this.volume, this.ctx.currentTime, .2); }

  // slow bed of waves and wind, updated a few times a second
  ambience(o) { // shore 0..1, wind 0..1, canopy 0..1, height, t, fire
    if (!this.ready) return; const n = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v * (v > 40 ? 1 : .24), n, .35), // quiet enough to hear a footstep over
       sw = .5 + .5 * Math.sin(o.t * .62) * Math.sin(o.t * .23 + 1);
    set(this.wash.g, o.shore * (.10 + .30 * sw)); set(this.wash.f, 420 + 900 * sw); set(this.lap.g, o.shore * o.shore * (.006 + .022 * Math.max(0, Math.sin(o.t * .62 - .6)))); set(this.deep.g, .10 + o.shore * .10);
    const w = o.wind * (.45 + .55 * Math.sin(o.t * .19) ** 2) + Math.min(.5, o.height / 220); set(this.air.g, w * .16); set(this.air.f, 260 + w * 480); set(this.leaves.g, o.canopy * w * .020); set(this.fire.g, o.fire * (.05 + .06 * Math.random())); if (o.fire > .05 && Math.random() < .55) this.puff(n + rnd(0, .2), rnd(1100, 3600), 2.2, .001, rnd(.012, .045), .5 * o.fire * rnd(.3, 1), this.dest(rnd(-.3, .3), .06));
  }

  env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  dest(pan = 0, wet = .3, far = 0) { const c = this.ctx, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = 1 / (1 + far * .035); let last = g; if (far > 12) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.max(900, 9000 - far * 55); g.connect(l); last = l; } if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); last.connect(p); last = p; } last.connect(this.out); const w = c.createGain(); w.gain.value = wet; last.connect(w).connect(this.verb); return g; }
  puff(t, f, Q, a, d, v, to, type = 'bandpass') { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const l = c.createBiquadFilter(); l.type = type; l.frequency.setValueAtTime(f, t); l.Q.value = Q; const g = c.createGain(); this.env(g, t, a, d, v); s.connect(l).connect(g).connect(to); s.start(t, rnd(0, 3)); s.stop(t + a + d + .05); return l.frequency; }
  tone(t, pts, v, to, type = 'sine', vib = 0, vf = 0, am = 0, af = 0) { // pts: [time, freq, level]
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; const end = pts[pts.length - 1][0]; o.frequency.setValueAtTime(pts[0][1], t); g.gain.setValueAtTime(.0001, t); for (const [q, f, l] of pts) { o.frequency.linearRampToValueAtTime(f, t + q); g.gain.linearRampToValueAtTime(Math.max(.0001, l * v), t + q); }
    if (vib) { const w = c.createOscillator(), k = c.createGain(); w.frequency.value = vf; k.gain.value = vib; w.connect(k).connect(o.frequency); w.start(t); w.stop(t + end); } let last = g; if (am) { const w = c.createOscillator(), k = c.createGain(), m = c.createGain(); w.frequency.value = af; k.gain.value = am; m.gain.value = 1 - am; w.connect(k).connect(m.gain); g.connect(m); last = m; w.start(t); w.stop(t + end); } o.connect(g); last.connect(to); o.start(t); o.stop(t + end + .03);
  }
  voice(t, f0, f1, d, v, forms, to, am = 0, af = 0) { // buzzy source through a few resonances: bleats and croaks
    const c = this.ctx, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + d); const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .15); g.gain.setValueAtTime(v, t + d * .6); g.gain.linearRampToValueAtTime(.0001, t + d); let src = o; if (am) { const m = c.createGain(), w = c.createOscillator(), k = c.createGain(); w.frequency.value = af; w.type = 'triangle'; k.gain.value = am; m.gain.value = 1 - am; w.connect(k).connect(m.gain); o.connect(m); src = m; w.start(t); w.stop(t + d); } for (const [f, q, l] of forms) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const h = c.createGain(); h.gain.value = l; src.connect(b).connect(h).connect(g); } g.connect(to); o.start(t); o.stop(t + d + .03);
  }

  step(s, k) {
    if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(rnd(-.15, .15), s === 'rock' ? .12 : .05), v = k * rnd(.75, 1.1); to.gain.value = { water: 7, gravel: 5, rock: 13, wood: 13 }[s] || 15;
    if (s === 'water') { this.puff(t, 900, .7, .02, .22, .16 * v, to); this.puff(t + .06, 2400, 1, .02, .16, .06 * v, to); } else if (s === 'gravel') for (let i = 0; i < 5; i++) this.puff(t + i * rnd(.012, .03), rnd(1500, 4200), 1.6, .002, .05, .10 * v, to); else if (s === 'rock') { this.puff(t, 1300, 1.2, .002, .05, .12 * v, to); this.puff(t, 240, 1, .003, .06, .20 * v, to); } else if (s === 'wood') { this.puff(t, 210, 3, .002, .11, .5 * v, to); this.puff(t, 900, 1.4, .002, .04, .08 * v, to); }
    else { const g = s === 'grass'; this.puff(t, g ? 2600 : 1100, .8, .012, g ? .10 : .12, (g ? .035 : .055) * v, to); this.puff(t, 150, .9, .004, .09, .22 * v, to); if (s === 'duff' && Math.random() < .22) this.puff(t + .03, rnd(2600, 4200), 5, .001, .03, .10 * v, to); }
  }
  paddle(side) { if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(side * .45, .12); to.gain.value = 2.6; const f = this.puff(t, 520, .9, .07, .42, .20, to); f.linearRampToValueAtTime(1500, t + .4); this.puff(t + .34, 2600, 1.4, .02, .28, .035, to); for (let i = 0; i < 4; i++) { const q = t + .42 + i * rnd(.05, .10), a = rnd(900, 1700); this.tone(q, [[.004, a, .5], [.05, a * 1.5, .001]], .03, to); } }
  splash(v = 1) { if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(0, .25); this.puff(t, 700, .5, .02, .5, .4 * v, to); this.puff(t + .05, 2600, .7, .03, .4, .16 * v, to); }
  scrape() { if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(0, .1); to.gain.value = 2.2; this.puff(t, 700, 1.4, .03, .4, .3, to); this.puff(t, 2600, 2, .02, .3, .08, to); }
  shutter() { if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(0, .02); to.gain.value = 1.8; this.puff(t, 3200, 1.2, .001, .028, .3, to); this.puff(t + .07, 2100, 1.4, .001, .04, .25, to); }
  tick() { if (!this.ready) return; const t = this.ctx.currentTime; this.puff(t, 1900, 2.4, .001, .03, .22, this.dest(0, .02)); }
  page() { if (!this.ready) return; const t = this.ctx.currentTime, to = this.dest(.1, .03), f = this.puff(t, 1800, .6, .06, .18, .16, to); f.linearRampToValueAtTime(4200, t + .2); }

  // a few plucked notes when something is found; big moments get a longer phrase
  pluck(t, f, v, to) { this.tone(t, [[.006, f, 1], [.09, f, .55], [1.7, f, .0002]], v, to, 'triangle'); this.tone(t, [[.004, f * 2, 1], [.35, f * 2, .0002]], v * .28, to); this.tone(t, [[.003, f * 5.02, 1], [.07, f * 5.02, .0002]], v * .10, to); }
  chime(big) { if (!this.ready) return; const t = this.ctx.currentTime + .03, to = this.dest(0, .8), base = pick([196, 220, 246.94]), S = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3], P = big ? pick([[0, 3, 4, 5, 7], [0, 2, 3, 6, 5], [3, 2, 5, 4, 7]]) : pick([[2, 5], [3, 5], [4, 6]]); P.forEach((n, i) => this.pluck(t + i * (big ? .30 : .15), base * S[n] * (big ? 1 : 2), big ? .16 : .10, to)); if (big) { this.pluck(t, base / 2, .16, to); this.pluck(t + 1.5, base * 2, .06, to); } }

  // ---------- voices of the island ----------
  call(sp, pan, far) {
    if (!this.ready || far > 420) return; const t = this.ctx.currentTime + rnd(.02, .2), to = this.dest(pan, .55, far), T = this; to.gain.value *= { goat: 1.7, sheep: 1.6, deer: 1.7, raccoon: 3, seal: 1.4 }[sp] || 1.2;
    ({
      goat() { const f = rnd(270, 360), d = rnd(.45, .8); T.voice(t, f, f * .86, d, .5, [[750, 5, 1], [1500, 6, .6], [2900, 7, .22]], to, .45, rnd(9, 12)); },
      sheep() { const f = rnd(150, 205), d = rnd(.6, 1); T.voice(t, f * 1.04, f * .88, d, .6, [[620, 4, 1], [1150, 6, .6], [2500, 8, .18]], to, .40, rnd(6.5, 8.5)); },
      deer() { T.puff(t, 1500, 1.2, .01, .22, .5, to); T.puff(t + .5, 1400, 1.2, .01, .2, .35, to); }, raccoon() { for (let i = 0; i < 7; i++) T.voice(t + i * .07, rnd(420, 560), 380, .05, .16, [[1100, 4, 1], [2300, 5, .5]], to); }, otter() { for (let i = 0; i < 3; i++) { const q = t + i * .2; T.tone(q, [[.02, 2100, .8], [.08, 2900, 1], [.14, 2300, .001]], .10, to); } },
      eagle() { let q = t; const n = 6 + Math.floor(rnd(0, 4)); for (let i = 0; i < n; i++) { const f = 2700 + 500 * Math.sin(i / n * 3) - i * 45; T.tone(q, [[.012, f * .85, .6], [.05, f, 1], [.095, f * .8, .001]], .15, to); q += i < 2 ? .22 : .115; } }, heron() { T.voice(t, 230, 150, .42, .7, [[900, 3, 1], [1700, 4, .7]], to, .5, 46); T.voice(t + .6, 210, 140, .3, .5, [[900, 3, 1], [1700, 4, .7]], to, .5, 44); },
      oystercatcher() { let q = t; for (let i = 0; i < 7; i++) { T.tone(q, [[.02, 1900, .7], [.06, 3000, 1], [.11, 2500, .001]], .15, to); q += .20 - i * .012; } }, gull() { let q = t; for (const f of [[900, 1300], [1000, 1350], [980, 1250], [900, 1100]].slice(0, 2 + Math.floor(rnd(0, 3)))) { T.voice(q, f[0] * .8, f[1] * .62, .28, .34, [[1500, 4, 1], [2700, 5, .7]], to, .15, 60); q += .34; } },
      raven() { if (Math.random() < .3) { for (let i = 0; i < 2; i++) T.tone(t + i * .24, [[.006, 620, 1], [.03, 1150, .7], [.08, 900, .001]], .22, to); return; } let q = t; for (let i = 0; i < pick([1, 2, 3]); i++) { T.voice(q, 175, 140, .3, .8, [[1100, 4, 1], [1900, 5, .7], [700, 3, .5]], to, .55, 72); q += .42; } }, seal() { T.voice(t, 95, 80, .6, .5, [[420, 3, 1], [900, 4, .4]], to, .4, 24); }, splash() { T.puff(t, 700, .5, .02, .6, .5, to); }, blow() { T.puff(t, 620, .5, .05, .95, 1.6, to); T.puff(t, 1800, .6, .04, .7, .5, to); },
    })[sp]?.();
  }
  songbird(o) { // hours, canopy, wet
    if (!this.ready) return; const t = this.ctx.currentTime + .05, h = o.hours, far = rnd(15, 90), to = this.dest(rnd(-1, 1), .9, far), T = this, night = h > 21.6 || h < 4.3; to.gain.value *= night && o.wet ? 3 : 1.5;
    if (night) { if (o.wet && Math.random() < .75) { for (let i = 0; i < 3 + rnd(0, 4); i++) { const q = t + i * rnd(.5, .75); T.voice(q, 105, 125, .13, .34, [[1700, 7, 1], [2600, 8, .6]], to, .5, 38); T.voice(q + .16, 125, 150, .10, .34, [[2100, 7, 1], [3000, 8, .6]], to, .5, 42); } } else if (o.canopy > .3 && Math.random() < .35) { [[0, .16], [.24, .13], [.42, .42], [1.05, .30], [1.5, .34]].forEach(([q, d]) => T.tone(t + q, [[.04, 300, 1], [d, 288, .8], [d + .08, 280, .001]], .22, to)); } return; }
    const dawn = h < 8.5 || h > 19, k = Math.random();
    if (o.canopy > .25 && (dawn ? k < .36 : k < .12)) { const f = pick([2850, 3300, 3700, 4250]); T.tone(t, [[.35, f, .7], [1.2, f, 1], [1.75, f, .001]], .055, to, 'sine', 38, 62); T.tone(t, [[.35, f * 1.012, .5], [1.2, f * 1.012, .7], [1.75, f * 1.012, .001]], .035, to, 'sine', 30, 71); } // varied thrush
    else if (o.canopy > .25 && (dawn ? k < .62 : k < .25)) { let q = t; const b = rnd(1500, 1750); [1, 1.12, 1.26, 1.48, 1.74, 2.0, 2.35].forEach((m, i) => { T.tone(q, [[.02, b * m, .8], [.07, b * m * 1.22, 1], [.13, b * m * 1.05, .001]], .055 * (1 - i * .07), to, 'sine', 110, 26); q += .125; }); } // Swainson's thrush spiralling up
    else if (k < .74) { let q = t; const f = rnd(5200, 6400); for (let i = 0; i < 26; i++) { const g = f * (1 + .16 * Math.sin(i * 1.9)) * (i > 15 ? .82 : 1); T.tone(q, [[.008, g, 1], [.03, g * .8, .001]], .022, to); q += i > 15 ? .042 : .07; } } // Pacific wren
    else if (k < .9) { T.tone(t, [[.02, 7200, 1], [.09, 5600, .001]], .03, to); for (let i = 0; i < 3; i++) T.voice(t + .16 + i * .13, 520, 480, .09, .06, [[3600, 6, 1], [4600, 7, .7]], to, .3, 90); } // chickadee
    else { let q = t; const f = rnd(3000, 3600); for (let i = 0; i < 5; i++) { T.tone(q, [[.02, f * (i & 1 ? 1.2 : 1), 1], [.09, f * (i & 1 ? 1.05 : 1.1), .001]], .035, to); q += .13; } }
  }
  update(dt, o) { this.next -= dt; if (this.next < 0) { const dawn = o.hours > 4.4 && o.hours < 8.5; this.next = rnd(dawn ? 1.2 : 3, dawn ? 4.5 : 10) * (o.sea ? 2.4 : 1); this.songbird(o); } }
}
