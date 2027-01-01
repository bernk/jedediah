// Keyboard, mouse, touch and gamepad, reduced to one small set of numbers and events.
export class Input {
  // switched off while a panel is open; held keys are forgotten so nobody keeps walking
  get enabled() { return !!this._on; }
  set enabled(v) { this._on = v; this.keys.clear(); this.stick = [0, 0]; this.look = [0, 0]; this.zoom = 0; this.fingers?.clear(); this.ui?.stick(null); }
  get touch() { return this.ui.touch; }
  constructor(canvas, ui) {
    this.canvas = canvas; this.keys = new Set(); this.look = [0, 0]; this.stick = [0, 0]; this.zoom = 0; this.on = {}; this.sens = 1; this.invert = false; this.pad = null; this.runLock = false; this.tapped = this.shiftAt = -1e9;
    const fire = (e, ...a) => this.on[e]?.(...a), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    addEventListener('keydown', e => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code; this.last = 'keys';
      if (!this.enabled) { if (k === 'Escape' || k === 'KeyE') fire('back'); return; }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'KeyT'].includes(k)) e.preventDefault(); if (e.repeat) return; this.keys.add(k);
      const m = { KeyE: 'use', Enter: 'use', KeyC: 'camera', KeyF: 'lamp', KeyM: 'map', KeyT: 'points', KeyJ: 'journal', Tab: 'journal', Escape: 'pause', KeyP: 'pause', Space: 'jump', KeyH: 'help' }[k]; if (m) fire(m);
      if (/^Shift/.test(k)) { const t = performance.now(), two = t - this.tapped < 300; this.tapped = -1e9; this.shiftAt = t; if (two) { this.shiftAt = -1e9; fire('fly'); } }
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (/^Shift/.test(e.code)) { const t = performance.now(); this.tapped = t - this.shiftAt < 250 ? t : -1e9; } }); // a quick press, not a held run addEventListener('blur', () => { this.keys.clear(); this.stick = [0, 0]; });
    // mouse: captured when the browser allows it, otherwise drag to look
    let drag = null, moved = 0;
    canvas.addEventListener('pointerdown', e => {
      if (!this.enabled) return; canvas.focus?.({ preventScroll: true }); if (e.pointerType === 'touch') { if (!this.ui.touch) this.ui.setTouch(true); return this.fingerDown(e); } if (this.ui.touch && e.pointerType === 'mouse') this.ui.setTouch(false);
      if (e.button === 2) { fire('camera', true); return; } if (e.button !== 0) return;
      if (this.locked) { fire('click'); return; } drag = e.pointerId; moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch { } this.capture();
    });
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return this.fingerMove(e); if (!this.enabled) return; if (this.locked) { this.turn(e.movementX, e.movementY); } else if (drag === e.pointerId) { moved += Math.abs(e.movementX) + Math.abs(e.movementY); this.turn(e.movementX * 1.6, e.movementY * 1.6); } });
    const up = e => { if (e.pointerType === 'touch') return this.fingerUp(e); if (e.button === 2) fire('camera', false); if (drag === e.pointerId) { drag = null; if (moved < 5 && !this.locked) fire('click'); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { if (this.enabled) { e.preventDefault(); this.zoom += Math.sign(e.deltaY); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; const mine = this.letting; this.letting = false; if (this.locked) { this.hadLock = true; if (!this.enabled) this.release(); } else if (was && this.enabled && !mine) fire('unlock'); }); // only a lock the player broke, with Esc, means pause
    document.addEventListener('pointerlockerror', () => { this.noLock = !this.hadLock; }); this.fingers = new Map(); this.ui = ui;
  }
  turn(x, y) { this.look[0] += x * .0022 * this.sens; this.look[1] += y * .0022 * this.sens * (this.invert ? -1 : 1); }
  capture() { if (this.touch || this.noLock) return; try { const p = this.canvas.requestPointerLock(); p?.catch?.(() => { this.noLock = !this.hadLock; }); } catch { this.noLock = true; } }
  release() { if (this.locked) { this.letting = true; document.exitPointerLock(); } }

  // left thumb walks, right thumb looks
  fingerDown(e) { this.last = 'touch'; const left = e.clientX < innerWidth * .42 && e.clientY > innerHeight * .3 && ![...this.fingers.values()].some(f => f.left); try { this.canvas.setPointerCapture(e.pointerId); } catch { } this.fingers.set(e.pointerId, { left, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }); if (left) this.ui.stick(e.clientX, e.clientY, 0, 0); }
  fingerMove(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far += Math.abs(dx) + Math.abs(dy);
    if (f.left) { let x = (f.x - f.x0) / 52, y = (f.y - f.y0) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick = [x, y]; this.ui.stick(f.x0, f.y0, x, y); }
    else if ([...this.fingers.values()].filter(q => !q.left).length > 1) { const o = [...this.fingers.values()].filter(q => !q.left), d = Math.hypot(o[0].x - o[1].x, o[0].y - o[1].y); if (this.pinch) this.zoom -= (d - this.pinch) * .04; this.pinch = d; } else this.turn(dx * 2.3, dy * 2.3);
  }
  fingerUp(e) { const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId); this.pinch = 0; if (f.left) { this.stick = [0, 0]; this.ui.stick(null); } else if (f.far < 12 && performance.now() - f.t < 300) this.on.tap?.(); }

  // gamepad buttons, checked every frame; with a panel open they move through it instead
  pads() {
    const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard'), o = this.pad || {}, n = this.pad = {}; if (!g) return;
    for (const i of [0, 1, 2, 3, 4, 5, 6, 8, 9, 12, 13, 14, 15]) n[i] = !!g.buttons[i]?.pressed; const hit = i => n[i] && o[i] === false, fire = e => this.on[e]?.();
    if (this.enabled) { for (const [i, e] of [[2, 'use'], [3, 'journal'], [4, 'fly'], [6, 'camera'], [5, 'click'], [8, 'map'], [9, 'pause'], [12, 'lamp']]) if (hit(i)) { this.last = 'pad'; fire(e); return; } if (hit(14)) this.zoom += 2; if (hit(15)) this.zoom -= 2; return; }
    if (this.ui.digits && (hit(1) || hit(9))) this.ui.press(); else if (hit(1) || hit(9) || (hit(3) && this.ui.open === 'journal') || (hit(8) && this.ui.open === 'map')) { if (this.ui.open) this.ui.close(); else fire('back'); } else if (hit(2)) fire('back'); else if (hit(0)) this.ui.press(); else for (const [i, d, side] of [[12, -1, 0], [13, 1, 0], [14, -1, 1], [15, 1, 1]]) if (hit(i)) this.ui.step(d, side);
    if (Math.abs(g.axes[3]) > .2) this.ui.scroll(g.axes[3] * 12);
  }

  read(dt) {
    const k = this.keys, h = (...c) => c.some(q => k.has(q)) ? 1 : 0; let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'), run = !!h('ShiftLeft', 'ShiftRight'), jump = !!h('Space'), down = !!h('KeyQ');
    if (this.stick[0] || this.stick[1]) { x = this.stick[0]; y = this.stick[1]; run = Math.hypot(x, y) > .93; }
    const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard');
    if (g && this.enabled) { const d = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, a = g.axes, b = i => g.buttons[i]?.pressed; if (d(a[0]) || d(a[1])) { x = d(a[0]); y = d(a[1]); this.last = 'pad'; } this.look[0] += d(a[2]) * 2.6 * dt; this.look[1] += d(a[3]) * 1.9 * dt; run ||= b(10) || b(7); jump ||= b(0); down ||= b(1); }
    const r = { x, y, run, jump, down, look: this.look, zoom: this.zoom }; this.look = [0, 0]; this.zoom = 0; return r;
  }
}
