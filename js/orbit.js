/* Moving the overview camera. The point of ground under the cursor stays under the cursor, whether you drag, zoom or turn. */
(function (AZ) {
  AZ.orbit = (cv, view) => {
    const O = { enabled: true, flat: false, s: { th: 0, ph: 1, x: 0, y: 0, z: 0, span: 900 }, turnMode: false }, MIN = 7, MAX = 3600, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); let goal = null, vel = null, hold = null, touch = null; const P = new Map();
    const axes = (th, ph) => { const d = [Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)], r = [Math.cos(th), 0, -Math.sin(th)]; return [r, [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]], d]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    /** slide the centre along the line of sight until it sits on the ground. The picture does not change */
    const settle = s => { const d = axes(s.th, s.ph)[2]; if (d[1] < .12) return s; const persp = view.persp(), k = 2 * Math.tan(16 * Math.PI / 180); for (let i = 0; i < 3; i++) { const t = (AZ.Y(clamp(s.x, -1900, 1900), clamp(-s.z, -1900, 1900)) - s.y) / d[1]; if (persp && s.span - t * k < MIN * .5) break; s.x += d[0] * t; s.y += d[1] * t; s.z += d[2] * t; if (persp) s.span -= t * k; } return s; };
    const put = s => { s.x = clamp(s.x, -1300, 1300); s.z = clamp(s.z, -1300, 1300); view.set(O.s = s); };
    const grab = (x, y) => { const g = view.land(view.aim(x, y)); return g ? [g.x, AZ.Y(g.x, g.y), -g.y] : [O.s.x, O.s.y, O.s.z]; };
    const scaled = (s, p, f) => { f = clamp(s.span * f, MIN, MAX) / s.span; return { ...s, span: s.span * f, x: p[0] + (s.x - p[0]) * f, y: p[1] + (s.y - p[1]) * f, z: p[2] + (s.z - p[2]) * f }; };
    const turned = (s, p, dth, dph) => { const v = [s.x - p[0], s.y - p[1], s.z - p[2]], a = axes(s.th, s.ph).map(e => dot(v, e)), th = s.th + dth, ph = clamp(s.ph + dph, .0002, 1.5), n = axes(th, ph); return { ...s, th, ph, x: p[0] + a[0] * n[0][0] + a[1] * n[1][0] + a[2] * n[2][0], y: p[1] + a[0] * n[0][1] + a[1] * n[1][1] + a[2] * n[2][1], z: p[2] + a[0] * n[0][2] + a[1] * n[1][2] + a[2] * n[2][2] }; };
    /** put the grabbed ground point back under the cursor */
    const drag = (p, x, y, px, py) => { const s = { ...O.s }, r = view.aim(x, y), d = r.direction, o = r.origin; if (d.y < -.16) { const t = (p[1] - o.y) / d.y; s.x += p[0] - (o.x + d.x * t); s.z += p[2] - (o.z + d.z * t); } else { const m = s.span / innerHeight, dx = (px - x) * m, dy = (py - y) * m * 2; s.x += Math.cos(s.th) * dx + Math.sin(s.th) * dy; s.z += -Math.sin(s.th) * dx + Math.cos(s.th) * dy; } return s; };
    const go = s => { goal = null; put(settle(s)); };
    O.stop = () => { goal = vel = null; }; O.set = s => { O.s = { ...s }; }; O.busy = () => !!(goal || vel || hold || touch);
    O.zoomAt = (x, y, f) => { const p = grab(x, y), want = (goal ? goal.span : O.s.span) * f / O.s.span; vel = null; goal = settle(scaled(O.s, p, want)); if (AZ.calm) go(goal); }; O.zoomTo = v => { go(scaled(O.s, [O.s.x, O.s.y, O.s.z], v / O.s.span)); }; O.turnBy = (a, b) => { vel = null; go(turned(O.s, [O.s.x, O.s.y, O.s.z], a, b)); };
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { if (!O.enabled) return; e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 120 : 1), -160, 160); O.zoomAt(e.clientX, e.clientY, Math.exp(d * (e.ctrlKey ? .011 : .0024))); }, { passive: false });
    const pair = () => { const [a, b] = [...P.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    cv.addEventListener('pointerdown', e => { if (!O.enabled) return; O.stop(); P.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (x) { } if (P.size === 2) { hold = null; touch = pair(); touch.p = grab(touch.x, touch.y); return; } hold = { p: grab(e.clientX, e.clientY), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, turn: !O.flat && (O.turnMode || e.button > 0 || e.shiftKey || e.ctrlKey || e.altKey), t: performance.now(), v: [0, 0] }; });
    cv.addEventListener('pointermove', e => {
      if (!O.enabled || !P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch && P.size === 2) { const n = pair(); let da = n.a - touch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); let s = scaled(O.s, touch.p, touch.d / n.d); touch.tw = (touch.tw || 0) + da; if (Math.abs(touch.tw) > .2) touch.on = true;   // a pinch is never perfectly straight, so only a clear twist turns the map
        if (O.flat) { put(s); go(drag(touch.p, n.x, n.y, touch.x, touch.y)); } else go(turned(s, touch.p, touch.on ? da : 0, (touch.y - n.y) * .005)); Object.assign(touch, n); return; }
      if (!hold) return; if (!hold.on && Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) < 4) return; hold.on = true; const now = performance.now(), dt = Math.max(4, now - hold.t) / 1000, b = O.s;
      if (hold.turn) { const a = -(e.clientX - hold.x) * .0056, c = -(e.clientY - hold.y) * .0046; go(turned(b, hold.p, a, c)); hold.v = [hold.v[0] * .6 + a / dt * .4, hold.v[1] * .6 + c / dt * .4]; } else { const s = drag(hold.p, e.clientX, e.clientY, hold.x, hold.y), a = [(s.x - b.x) / dt, (s.z - b.z) / dt]; goal = null; put(s); hold.v = [hold.v[0] * .6 + a[0] * .4, hold.v[1] * .6 + a[1] * .4]; }
      hold.x = e.clientX; hold.y = e.clientY; hold.t = now;
    });
    const up = e => { if (!P.delete(e.pointerId)) return; if (touch) { touch = null; hold = null; return; } if (hold?.on && !AZ.calm && performance.now() - hold.t < 70) vel = { turn: hold.turn, p: hold.p, v: hold.v }; if (hold) O.s = settle({ ...O.s }); hold = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    /** easing after a wheel step or a flick */
    O.step = dt => {
      if (goal) { const k = 1 - Math.exp(-dt * 13), s = { ...O.s }; for (const q of ['x', 'y', 'z', 'span']) s[q] += (goal[q] - s[q]) * k; if (Math.abs(s.span / goal.span - 1) < .0006) { Object.assign(s, goal); goal = null; } put(s); return true; }
      if (vel) { const f = Math.exp(-dt * (vel.turn ? 8 : 6)); go(vel.turn ? turned(O.s, vel.p, vel.v[0] * dt, vel.v[1] * dt) : { ...O.s, x: O.s.x + vel.v[0] * dt, z: O.s.z + vel.v[1] * dt }); vel.v = vel.v.map(q => q * f); if (Math.hypot(...vel.v) < (vel.turn ? .02 : O.s.span * .004)) vel = null; return true; } return false;
    };
    return O;
  };
})(window.AZ);
