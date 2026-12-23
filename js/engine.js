/* Renderer, light, cameras and the drawing loop. Only draws when something changed, so a still picture costs nothing. */
(function (AZ) {
  const T = THREE, $ = s => document.querySelector(s);
  AZ.$ = $; AZ.on = {}; AZ.listen = (k, f) => (AZ.on[k] ||= []).push(f); AZ.tell = (k, ...a) => (AZ.on[k] || []).forEach(f => f(...a));
  AZ.phone = matchMedia('(pointer:coarse)').matches || innerWidth < 820; AZ.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('azula-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('azula-' + k, JSON.stringify(v)); } catch (e) { } }, drop(k) { try { localStorage.removeItem('azula-' + k); } catch (e) { } } };
  AZ.store = store;

  // settings: every layer and option is one key here, and the panel, keyboard and share links all read the same list
  AZ.S = { ground: 'natural', height: 'survey', tall: 1, month: 1, hour: 9, unit: 'ha', quality: AZ.phone ? 'fast' : 'best', spread: 0, sheetAlpha: .8,
    names: true, sizes: false, homes: true, around: true, trees: true, crops: true, buildings: true, animals: true, fences: true, roads: true, power: true, strip: false, boundary: true, beacons: false, dims: false, contours: false, surveyor: false, water: false, cables: false, boreholes: true, lots: false, grid: false, shadows: true, deep: false, notes: true,
    's-use': false, 's-water': false, 's-slope': false, 's-height': false, 's-runoff': false, 's-diff': false };
  AZ.S0 = { ...AZ.S };

  const E = AZ.engine = {
    start() {
      let r; try { r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { throw new Error('This browser could not start 3D graphics. Try Chrome, Edge or Safari, updated to the latest version.'); }
      Object.assign(E, { r, cv: r.domElement, scene: new T.Scene(), dirty: true }); r.setClearColor(0xffffff, 0); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping;
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; $('#stage').append(E.cv);
      E.sky = new T.HemisphereLight('#f4f8ff', '#8d8a62', 1.5); E.sun = new T.DirectionalLight('#fff1d8', 2.4); E.sun.castShadow = true; E.sun.shadow.bias = -.0004; E.sun.shadow.normalBias = .35; E.scene.add(E.sky, E.sun, E.sun.target);
      E.ortho = new T.OrthographicCamera(-1, 1, 1, -1, -3000, 9000); E.persp = new T.PerspectiveCamera(32, 1, 2, 9000); E.walkCam = new T.PerspectiveCamera(66, 1, .12, 6000); E.walkCam.rotation.order = 'YXZ'; E.cam = E.ortho;
      E.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); AZ.say?.('The 3D view was paused by your device. Reload the page to continue.', 1e5); });
      E.quality(); addEventListener('resize', E.size); E.size(); requestAnimationFrame(E.loop);
    },
    redraw: () => { E.dirty = true; }, reshadow: () => { E.r.shadowMap.needsUpdate = true; E.dirty = true; },
    ratio: 1,
    quality() {
      const q = AZ.S.quality; E.top = Math.min(devicePixelRatio || 1, q === 'best' ? 2 : q === 'good' ? 1.5 : 1.25); E.ratio = E.top; E.r?.setPixelRatio(E.ratio);
      const m = q === 'best' ? 4096 : q === 'good' ? 3072 : 1536; if (E.sun && E.sun.shadow.mapSize.x !== m) { E.sun.shadow.mapSize.set(m, m); E.sun.shadow.map?.dispose(); E.sun.shadow.map = null; }
      E.size?.(); E.reshadow?.call && E.r && E.reshadow();
    },
    size() {
      const w = innerWidth, h = innerHeight; if (!E.r) return; E.r.setSize(w, h); E.W = w; E.HH = h; const a = w / h;
      Object.assign(E.ortho, { left: -a * 500, right: a * 500, top: 500, bottom: -500 }); for (const c of [E.persp, E.walkCam]) c.aspect = a; for (const c of [E.ortho, E.persp, E.walkCam]) c.updateProjectionMatrix(); AZ.tell('size'); E.redraw();
    },
    /** real sun position over the plot for the chosen month and hour (solar time) */
    light() {
      const day = AZ.S.month * 30.4 + 15, dec = -23.44 * Math.cos((day + 10) / 365 * 2 * Math.PI) * Math.PI / 180, lat = AZ.site.lat * Math.PI / 180, h = (AZ.S.hour - 12) * 15 * Math.PI / 180;
      const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h), east = -Math.cos(dec) * Math.sin(h), north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(h);
      E.dir = new T.Vector3(east, Math.max(up, .1), -north).normalize(); E.up = up; const k = Math.min(1, Math.max(0, up * 2.2)), warm = 1 - k;
      E.sun.color.setRGB(1, .93 - warm * .28, .82 - warm * .5); E.sun.intensity = up < 0 ? .25 : .9 + k * 1.75; E.sky.intensity = (up < 0 ? .7 : 1.15 + k * .35); E.sun.castShadow = AZ.S.shadows && up > .03; E.focus();
    },
    /** point the shadow map at the part being looked at */
    focus(x = 0, y = 0, z = 0, r = 640) {
      const c = E.sun.shadow.camera; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 2600 }); c.updateProjectionMatrix();
      E.sun.target.position.set(x, y, z); E.sun.position.set(x, y, z).addScaledVector(E.dir, 1300); E.sun.shadow.normalBias = r > 200 ? .5 : .06; E.sun.target.updateMatrixWorld(); E.shadowAt = [x, z, r]; E.reshadow();
    },
    steps: [], last: 0, slow: 0,
    loop(now) {
      requestAnimationFrame(E.loop); if (!AZ.ready || E.paused) { E.last = now; return; } const dt = Math.min(.05, (now - E.last) / 1000 || 0); E.last = now; for (const f of E.steps) if (f(now, dt)) E.dirty = true;
      if (!E.dirty || document.hidden) return; E.dirty = false; E.draw(); AZ.tell('drawn');
      if (AZ.walking && dt) { E.slow = E.slow * .95 + dt * .05; if (E.slow > .03 && E.ratio > .8) { E.ratio = Math.max(.8, E.ratio - .15); E.r.setPixelRatio(E.ratio); E.slow = .02; } }    // keep walking smooth on weak devices
    },
    draw() {
      const s = AZ.swipe; if (!s?.on) { E.r.setScissorTest(false); return E.r.render(E.scene, E.cam); }
      const x = Math.round(E.W * s.at); E.r.setScissorTest(true); const sh = E.r.shadowMap;
      sh.needsUpdate = true; AZ.show(s.other); E.r.setScissor(0, 0, x, E.HH); E.r.render(E.scene, E.cam); sh.needsUpdate = true; AZ.show(AZ.plan.id); E.r.setScissor(x, 0, E.W - x, E.HH); E.r.render(E.scene, E.cam); E.r.setScissorTest(false);
    }
  };
  // plan metres (east, north) -> 3D
  AZ.BASE = 1168; 
  // The land near the plot is drawn as 4 m triangles. Everything stands on those exact triangles. Each building gets a level terrace cut into them,
  // so it is never tilted or buried, however much the hills are exaggerated. AZ.H, the measured height, is never changed.
  const ST = 4, NW = 241, FLAT = 5.8, BANK = 30; let mesh = null, soft = null, padKey = '', pads = [];
  const edge = (a, b) => { const v = Math.abs(a) >= 480, t = v ? b : a, k = Math.floor(t / 30) * 30, f = (t - k) / 30, q = s => { const [x, y] = v ? [a, s] : [s, b]; return node(Math.round((x + 1980) / 30), Math.round((1980 - y) / 30)); }; return q(k) * (1 - f) + q(k + 30) * f; };
  /** satellite heights carry a metre or two of noise, which turns into spikes when the hills are drawn taller. This evens it out for drawing only */
  const soften = (h, n, r, times, keepEdge) => { let a = h, b = new Float64Array(h.length); for (let t = 0; t < times * 2; t++) { const s = t % 2 ? n : 1, o = t % 2 ? 1 : n; for (let j = 0; j < n; j++) { let sum = 0; const at = i => a[j * o + Math.max(0, Math.min(n - 1, i)) * s]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { b[j * o + i * s] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } [a, b] = [b, a]; } if (keepEdge) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.min(i, j, n - 1 - i, n - 1 - j); if (d < keepEdge) { const k = j * n + i, w = d / keepEdge; a[k] = h[k] * (1 - w) + a[k] * w; } } return a; };
  let wide = null; const node = (i, j) => { if (!wide) { const h = new Float64Array(133 * 133); for (let q = 0; q < 133; q++) for (let p = 0; p < 133; p++) h[q * 133 + p] = AZ.H(p * 30 - 1980, 1980 - q * 30); wide = soften(h, 133, 1, 2); } return wide[j * 133 + i]; };
  const level = () => {
    let h; const at = new Map(), up = pads.map((_, i) => i), root = i => up[i] === i ? i : up[i] = root(up[i]);
    if (!soft) { const w = new Float64Array(NW * NW); for (let j = 0; j < NW; j++) for (let i = 0; i < NW; i++) { const a = i * ST - 480, b = 480 - j * ST; w[j * NW + i] = i && j && i < NW - 1 && j < NW - 1 ? AZ.H(a, b) : edge(a, b); } soft = soften(w, NW, 4, 3, 10); } h = mesh = soft.slice();
    pads.forEach((p, n) => { const a = p.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r = Math.hypot(p.w, p.d) / 2 + FLAT + BANK, lim = v => Math.max(1, Math.min(NW - 2, v)); for (let j = lim(Math.floor((480 - p.y - r) / ST)); j <= lim(Math.ceil((480 - p.y + r) / ST)); j++) for (let i = lim(Math.floor((p.x + 480 - r) / ST)); i <= lim(Math.ceil((p.x + 480 + r) / ST)); i++) { const x = i * ST - 480 - p.x, y = 480 - j * ST - p.y, d = Math.hypot(Math.max(0, Math.abs(x * c + y * s) - p.w / 2), Math.max(0, Math.abs(y * c - x * s) - p.d / 2)) - FLAT; if (d >= BANK) continue; const k = j * NW + i, l = at.get(k); l ? l.push([n, d]) : at.set(k, [[n, d]]); } });
    for (const l of at.values()) { const f = l.filter(q => q[1] <= 0); for (const q of f) up[root(q[0])] = root(f[0][0]); }   // buildings that share ground share one terrace
    const sum = {}; for (const [k, l] of at) for (const g of new Set(l.filter(q => q[1] <= 0).map(q => root(q[0])))) { const s = sum[g] ||= [0, 0]; s[0] += h[k]; s[1]++; } const lv = n => { const s = sum[root(n)]; return s[0] / s[1]; };
    for (const [k, l] of at) { const f = l.find(q => q[1] <= 0); if (f) { h[k] = lv(f[0]); continue; } let keep = 1, a = 0, b = 0; for (const [n, d] of l) { const t = 1 - d / BANK, w = t * t * (3 - 2 * t); keep *= 1 - w; a += w / d * lv(n); b += w / d; } if (b) h[k] = h[k] * keep + a / b * (1 - keep); }
  };
  AZ.regrade = () => { mesh = wide = soft = null; };
  /** choose which plans' buildings get a terrace. Returns true if the land changed */
  AZ.terrace = ids => {
    const key = [...ids].sort().map(id => id + ':' + (AZ.plans.find(p => p.id === id)?.rev || 0)).join(); if (key === padKey) return false; padKey = key; pads = []; const add = (i, w, d) => pads.push({ x: i.x, y: i.y, rot: i.rot || 0, w, d });
    for (const p of AZ.plans.filter(p => ids.includes(p.id))) for (const i of [...p.items, ...p.extras.flatMap(e => e.items)]) if (!/treeline|windbreak|cattle|goats|light/.test(i.type)) { const s = AZ.sizeOf(i); add(i, s[0], s[1]); }
    for (const q of AZ.existing.homes) for (const i of q.huts) add(i, i.w || i.r * 2, i.d || i.r * 2); const old = mesh; mesh = null; AZ.shift = null; if (!old) return true;
    // the same hills with some terraces moved: note where, so only that part has to be redrawn
    level(); let a = NW, b = -1, c = NW, d = -1; for (let j = 0; j < NW; j++) for (let i = 0; i < NW; i++) if (Math.abs(mesh[j * NW + i] - old[j * NW + i]) > 1e-6) { if (i < a) a = i; if (i > b) b = i; if (j < c) c = j; if (j > d) d = j; }
    const now = mesh, x0 = (a - 1) * ST - 480, x1 = (b + 1) * ST - 480, y0 = 480 - (d + 1) * ST, y1 = 480 - (c - 1) * ST; AZ.shift = { none: b < 0, x0, x1, y0, y1, by: (x, y) => x <= x0 || x >= x1 || y <= y0 || y >= y1 ? 0 : (on(now, x, y) - on(old, x, y)) * AZ.S.tall }; return true;
  };
  /** move everything lying on the ground up or down with it */
  AZ.follow = g => { const s = AZ.shift; g.traverse(m => { const p = !m.isInstancedMesh && m.geometry?.attributes.position; if (!p) return; const a = p.array; let hit = false; for (let i = 0; i < a.length; i += 3) { const d = s.by(a[i], -a[i + 2]); if (d) { a[i + 1] += d; hit = true; } } if (hit) p.needsUpdate = true; }); };
  const on = (mesh, x, y) => { const a = Math.min(NW - 1.001, (x + 480) / ST), b = Math.min(NW - 1.001, (480 - y) / ST), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * NW + i, p = mesh[k + 1], q = mesh[k + NW]; if (u + v <= 1) { const o = mesh[k]; return o + (p - o) * u + (q - o) * v; } const o = mesh[k + NW + 1]; return o + (q - o) * (1 - u) + (p - o) * (1 - v); };
  const core = (x, y) => { if (!mesh) level(); return on(mesh, x, y); };
  // outside the plot the land is drawn as 30 m triangles, so things there stand on those triangles and never hover
  const far = (x, y) => { const a = Math.max(0, Math.min(131.999, (x + 1980) / 30)), b = Math.max(0, Math.min(131.999, (1980 - y) / 30)), i = a | 0, j = b | 0, u = a - i, v = b - j, p = node(i + 1, j), q = node(i, j + 1); if (u + v <= 1) { const o = node(i, j); return o + (p - o) * u + (q - o) * v; } const o = node(i + 1, j + 1); return o + (q - o) * (1 - u) + (p - o) * (1 - v); };
  AZ.Y = (x, y) => ((Math.abs(x) >= 480 || Math.abs(y) >= 480 ? far(x, y) : core(x, y)) - AZ.BASE) * AZ.S.tall; AZ.v = (x, y, up = 0) => new T.Vector3(x, AZ.Y(x, y) + up, -y);
  let seed = 11; AZ.rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; AZ.reseed = s => { seed = s; };
  AZ.hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
})(window.AZ = window.AZ || {});
