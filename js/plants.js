/* Trees, crops and grass. Thousands of plants, but only the ones near you use the detailed shape. */
(function (AZ) {
  const T = THREE, M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), S3 = new T.Vector3(), P3 = new T.Vector3(), COL = new T.Color();
  const pack = q => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); g.setIndex(q.i); return g; };
  const empty = () => ({ p: [], n: [], u: [], c: [], i: [] });
  // shapes are one unit tall: [centre x, height, z, radius, squash]
  const KIND = {
    bush: { blobs: [[0, .68, 0, .34, .72], [.24, .56, .1, .25, .7], [-.22, .6, -.12, .27, .7], [.02, .52, -.26, .24, .7], [-.08, .55, .26, .24, .7]], trunk: [.05, .55], cards: 74, size: .2 },
    fruit: { blobs: [[0, .56, 0, .42, .95]], trunk: [.045, .35], cards: 60, size: .2 },
    gum: { blobs: [[0, .74, 0, .17, 1.5], [.05, .52, .04, .15, 1.3], [-.05, .9, -.02, .1, 1.2]], trunk: [.022, .75], cards: 52, size: .13 },
    jaca: { blobs: [[0, .72, 0, .3, .62], [.26, .64, .08, .22, .6], [-.25, .66, -.06, .23, .6], [.03, .63, -.27, .22, .6]], trunk: [.04, .58], cards: 70, size: .18 }
  };
  function blob(o, [x, y, z, r, s], k, dark) {                     // rough ball, shaded dark underneath
    const g = new T.IcosahedronGeometry(1, k), a = g.attributes.position, b = o.p.length / 3; for (let i = 0; i < a.count; i++) { const X = a.getX(i), Y = a.getY(i), Z = a.getZ(i), w = r * (.88 + .24 * AZ.hash(X * 3.1 + x, Y * 2.3 + Z * 4.7)); o.p.push(x + X * w, y + Y * w * s, z + Z * w); const l = Math.hypot(X, Y / s, Z); o.n.push(X / l, Y / s / l, Z / l); o.u.push(0, 0); const c = (.5 + .5 * Math.min(1, Math.max(0, (y + Y * w * s - .3) / .6))) * dark; o.c.push(c, c, c); o.i.push(b + i); } g.dispose();
  }
  function shapes(k) {
    const K = KIND[k], lo = empty(), leaf = empty(), wood = empty(); AZ.reseed(77); K.blobs.forEach(b => blob(lo, b, K.blobs.length > 1 ? 0 : 1, 1));
    const cyl = (o, r, h, n, c) => { const b = o.p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 6.283; for (const t of [0, 1]) { const q = r * (t ? .55 : 1.2); o.p.push(Math.cos(a) * q, t ? h : -.05, Math.sin(a) * q); o.n.push(Math.cos(a), 0, Math.sin(a)); o.u.push(i / n * 2, t * 3); o.c.push(...c); } if (i) { const v = b + i * 2; o.i.push(v - 2, v - 1, v, v - 1, v + 1, v); } } };
    cyl(lo, K.trunk[0], K.trunk[1], 4, [.5, .36, .26]); cyl(wood, K.trunk[0], K.trunk[1], 8, [.62, .5, .4]);
    for (const [x, y, z, r] of K.blobs.slice(1)) { const b = wood.p.length / 3, h = K.trunk[1] * .62; for (const [a, q, w] of [[0, h, .02], [1, y - r * .2, .008]]) for (const s of [[-1, 0], [1, 0], [0, 1]]) { wood.p.push(x * a + s[0] * w, q, z * a + s[1] * w); wood.n.push(s[0], 0, s[1]); wood.u.push(s[0], a * 2); wood.c.push(.6, .48, .38); } for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) wood.i.push(b + i, b + j, b + i + 3, b + j, b + j + 3, b + i + 3); }
    K.blobs.forEach(b => blob(leaf, [b[0], b[1], b[2], b[3] * .74, b[4]], 1, .68)); for (let i = 0; i < leaf.u.length; i += 2) { leaf.u[i] = .5; leaf.u[i + 1] = .5; }
    for (let i = 0; i < K.cards; i++) {                           // leafy cards around the outside; their light comes from the whole crown, not each card
      const [x, y, z, r, s] = K.blobs[i % K.blobs.length], a = i * 2.4, v = 1 - 1.75 * ((i + .5) / K.cards), h = Math.sqrt(1 - v * v), d = [Math.cos(a) * h, v, Math.sin(a) * h], c = [x + d[0] * r * .9, y + d[1] * r * s * .9, z + d[2] * r * .9], w = K.size * (.75 + AZ.rnd() * .6), t = new T.Vector3(...d).applyAxisAngle(UP, AZ.rnd() - .5).normalize(), u = new T.Vector3().crossVectors(t, Math.abs(t.y) > .9 ? new T.Vector3(1, 0, 0) : UP).normalize(), e = new T.Vector3().crossVectors(t, u); u.applyAxisAngle(t, AZ.rnd() * 6); e.applyAxisAngle(t, AZ.rnd() * 6);
      const b = leaf.p.length / 3, sh = .62 + .5 * Math.max(0, (c[1] - .35) / .6); for (const [m, n] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { leaf.p.push(c[0] + (u.x * m + e.x * n) * w * .6, c[1] + (u.y * m + e.y * n) * w * .6, c[2] + (u.z * m + e.z * n) * w * .6); leaf.n.push(d[0] * .8, d[1] * .6 + .45, d[2] * .8); leaf.u.push((m + 1) / 2, (n + 1) / 2); leaf.c.push(sh, sh, sh); } leaf.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return { lo: pack(lo), leaf: pack(leaf), wood: pack(wood) };
  }
  const cache = {}, shape = k => cache[k] ||= shapes(k); let LM, LO;
  const mats = () => { LM ||= AZ.ground.paleTrees(new T.MeshLambertMaterial({ map: AZ.tex('leaves'), vertexColors: true, alphaTest: .45, side: T.DoubleSide })); LO ||= AZ.ground.paleTrees(new T.MeshLambertMaterial({ vertexColors: true })); };
  /** a stand of one kind of tree. list: {x, y, h, c} */
  AZ.Trees = class {
    constructor(kind, list) {
      mats(); const s = shape(kind), n = list.length; this.list = list; this.g = new T.Group(); const mk = (g, m) => { const i = new T.InstancedMesh(g, m, Math.max(1, n)); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.userData.shared = true; i.count = 0; this.g.add(i); return i; };
      this.lo = mk(s.lo, LO); this.leaf = mk(s.leaf, LM); this.wood = mk(s.wood, AZ.mat('bark')); this.far(0, 0, 0);
    }
    /** detailed trees within r of x,y; simple ones beyond */
    far(x, y, r) {
      let a = 0, b = 0; const R = r * r, L = (this.lim || 1e5) ** 2;
      for (const t of this.list) { if (t.x * t.x + t.y * t.y > L) continue; const near = (t.x - x) ** 2 + (t.y - y) ** 2 < R; M4.compose(P3.set(t.x, AZ.Y(t.x, t.y) - .1, -t.y), Q.setFromAxisAngle(UP, AZ.hash(t.x, t.y) * 6.28), S3.set(t.h * (t.w || 1), t.h, t.h * (t.w || 1))); COL.set(t.c || '#4c7a35').multiplyScalar(.82 + AZ.hash(t.y, t.x) * .4); if (near) { this.leaf.setMatrixAt(a, M4); this.leaf.setColorAt(a, COL); this.wood.setMatrixAt(a++, M4); } else { this.lo.setMatrixAt(b, M4); this.lo.setColorAt(b++, COL); } }
      this.lo.count = b; this.leaf.count = this.wood.count = a; for (const m of [this.lo, this.leaf, this.wood]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; }
    }
  };

  // ---------- plants you walk through ----------
  const blade = (o, a, r, h, bend, w, lean = 0) => { const b = o.p.length / 3, c = Math.cos(a), s = Math.sin(a); [[0, 0], [.55, .75], [1, 1]].forEach(([u, v], k) => { const R = r + bend * u * u + lean * u, y = h * (v - bend * u * u * .6), q = w * (1 - u * .85); for (const m of [-1, 1]) { o.p.push(c * R - s * q * m, y, s * R + c * q * m); o.n.push(c * .3, .9, s * .3); o.u.push(.5, .5); const z = .78 + .4 * v; o.c.push(z, z, z); } if (k) { const v2 = b + k * 2; o.i.push(v2 - 2, v2 - 1, v2, v2 - 1, v2 + 1, v2); } }); };
  const NEAR = {
    tall: () => { const o = empty(); for (let k = 0; k < 7; k++) { const h = .28 + k * .1, b = o.p.length / 3, a = k * 2.75, c = Math.cos(a), s = Math.sin(a); [[.02, h, .02], [.16, h + .16, .035], [.34, h + .06, .012]].forEach(([r, y, w], j) => { for (const m of [-1, 1]) { o.p.push(c * r - s * w * m, y, s * r + c * w * m); o.n.push(0, 1, 0); o.u.push(.5, .5); const z = .6 + y * .5; o.c.push(z, z, z); } if (j) { const v = b + j * 2; o.i.push(v - 2, v - 1, v, v - 1, v + 1, v); } }); } blade(o, 0, 0, 1, 0, .018); blade(o, 1.57, 0, 1, 0, .018); return pack(o); },
    low: () => {                                                    // a loose mound of broad leaves
      const o = empty(), n = 26; for (let k = 0; k < n; k++) { const f = k / (n - 1), a = k * 2.4, c = Math.cos(a), s = Math.sin(a), y = .2 + .72 * f, r = .5 * Math.sqrt(1 - (f * .92) ** 2) * (.7 + .3 * AZ.hash(k, 3)), w = .13 + .05 * AZ.hash(k, 7), b = o.p.length / 3, z = .5 + .62 * f;
        for (const [q, m, h] of [[r * .25, 0, y - .06], [r * .75, -w, y + .05], [r * .75, w, y + .05], [r * 1.25, 0, y - .07]]) { o.p.push(c * q - s * m, h, s * q + c * m); o.n.push(c * .45 - s * m * 2, .85, s * .45 + c * m * 2); o.u.push(.5, .5); const g = z * (m ? 1 : .9); o.c.push(g, g, g * .92); } o.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      return pack(o);
    },
    grass: () => { const o = empty(); for (let k = 0; k < 7; k++) blade(o, k * .9 + .3, .03, .7 + (k % 3) * .16, .28, .022, .06); return pack(o); }
  };
  AZ.Carpet = class {                                              // refills itself around the walker
    constructor(max) { mats(); const m = AZ.ground.leafy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); this.g = new T.Group(); this.k = {}; for (const k in NEAR) { const i = new T.InstancedMesh(NEAR[k](), m, max[k]); i.max = max[k]; i.count = 0; i.frustumCulled = false; i.receiveShadow = true; i.castShadow = k === 'tall'; this.k[k] = i; this.g.add(i); } this.at = null; }
    fill(x, y, W) {
      if (this.at && Math.hypot(x - this.at[0], y - this.at[1]) < 7) return false; this.at = [x, y]; const n = { tall: 0, low: 0, grass: 0 };
      const put = (k, u, v, h, w, c, dim) => { const m = this.k[k]; if (n[k] >= m.max) return; M4.compose(P3.set(u, AZ.Y(u, v) - .02, -v), Q.setFromAxisAngle(UP, AZ.hash(u, v) * 6.28), S3.set(w, h, w)); m.setMatrixAt(n[k], M4); m.setColorAt(n[k]++, COL.set(c).multiplyScalar(dim)); };
      for (const f of [...W.rows].sort((p, q) => AZ.calc.inside(q.poly, x, y) - AZ.calc.inside(p.poly, x, y))) { const near = AZ.calc.inside(f.poly, x, y) || AZ.calc.edgeDist(f.poly, x, y) < 34; if (!near || !(f.grow > .08)) continue; const a = f.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), sp = f.space, st = f.h > 1 ? .42 : Math.max(.55, sp * .62), R = Math.min(32, Math.sqrt(this.k[f.h > 1 ? 'tall' : 'low'].max * .8 * sp * st / Math.PI)), u0 = x * c + y * s, v0 = -x * s + y * c; for (let i = Math.ceil((v0 - R) / sp); i * sp < v0 + R; i++) for (let j = Math.ceil((u0 - R) / st); j * st < u0 + R; j++) { const v = i * sp, u = j * st, X = u * c - v * s, Y = u * s + v * c; if ((X - x) ** 2 + (Y - y) ** 2 > R * R || !AZ.calc.inside(f.poly, X, Y) || W.bare?.(X, Y)) continue; const k = AZ.hash(i, j); put(f.h > 1 ? 'tall' : 'low', X, Y, f.h * f.grow * (.85 + k * .3), f.h > 1 ? f.h * .5 : Math.min(sp * .9, f.h * 1.5 * f.grow), f.mix ? f.mix[Math.abs(Math.floor(i / 6)) % f.mix.length] : f.c, .85 + k * .3); } }
      const R = 30, st = AZ.S.quality === 'fast' ? .95 : .62; for (let i = Math.ceil((x - R) / st); i * st < x + R; i++) for (let j = Math.ceil((y - R) / st); j * st < y + R; j++) { const k = AZ.hash(i, j), X = (i + k * .9) * st, Y = (j + AZ.hash(j, i) * .9) * st, d = Math.hypot(X - x, Y - y); if (d > R || k > 1.15 - d / R) continue; const g = W.grass(X, Y); if (!g) continue; put('grass', X, Y, g.h * (.6 + k * .8), .8 + k * .6, g.c, .75 + k * .5); }
      for (const k in n) { const m = this.k[k]; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } return true;
    }
  };
})(window.AZ);
