/* Collects many simple shapes and turns them into one mesh for each material, which is what keeps the scene fast. */
(function (AZ) {
  const T = THREE, col = {}, C = c => col[c] ||= new T.Color(c), p = new T.Vector3(), n = new T.Vector3();
  AZ.Batch = class {
    constructor() { this.m = {}; this.M = new T.Matrix4(); this.N = new T.Matrix3(); this.tris = 0; }
    /** stand at a place on the ground, facing a direction, and build there */
    at(x, y, rot, f, up, tilt) {
      const old = this.M.clone(), g = up ?? AZ.Y(x, y); this.M.makeRotationY((rot || 0) * Math.PI / 180); if (tilt) this.M.premultiply(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-tilt[0], 1, tilt[1]).normalize()))); this.M.setPosition(x, g, -y); this.N.getNormalMatrix(this.M); f(this); this.M.copy(old); this.N.getNormalMatrix(this.M); return this;
    }
    move(x, y, z, r, f, axis = 'Y') { const old = this.M.clone(), q = new T.Matrix4()['makeRotation' + axis]((r || 0) * Math.PI / 180); q.setPosition(x, y, z); this.M.multiply(q); this.N.getNormalMatrix(this.M); f(this); this.M.copy(old); this.N.getNormalMatrix(this.M); return this; }
    /** a flat shape from corner points in order; uv in metres */
    face(mat, pts, color, uv, shade = 1) {
      const g = this.m[mat] ||= { p: [], n: [], u: [], c: [], i: [] }, b = g.p.length / 3, c = C(color), s = 1 / (AZ.MATSIZE[mat] || 2), [a, q, r] = pts;
      const ux = q[0] - a[0], uy = q[1] - a[1], uz = q[2] - a[2], vx = r[0] - a[0], vy = r[1] - a[1], vz = r[2] - a[2]; n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
      const l = Math.hypot(ux, uy, uz) || 1, e = [ux / l, uy / l, uz / l], w = [n.y * e[2] - n.z * e[1], n.z * e[0] - n.x * e[2], n.x * e[1] - n.y * e[0]]; n.applyMatrix3(this.N).normalize();
      pts.forEach((t, k) => { p.set(...t).applyMatrix4(this.M); g.p.push(p.x, p.y, p.z); g.n.push(n.x, n.y, n.z); const z = Array.isArray(shade) ? shade[k] : shade; g.c.push(c.r * z, c.g * z, c.b * z); const d = [t[0] - a[0], t[1] - a[1], t[2] - a[2]]; g.u.push(...(uv ? uv[k] : [(d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) * s, (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) * s])); });
      for (let k = 2; k < pts.length; k++) g.i.push(b, b + k - 1, b + k); this.tris += pts.length - 2; return this;
    }
    /** box from a corner at x,y,z (y is up) with width, height, depth. Lower walls are darker, like real contact shade */
    box(mat, x, y, z, w, h, d, color, o = {}) {
      const X = x + w, Y = y + h, Z = z + d, k = o.flat ? 1 : .8, v = [k, k, 1, 1];
      this.face(mat, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], color, null, v).face(mat, [[X, y, z], [x, y, z], [x, Y, z], [X, Y, z]], color, null, v).face(mat, [[X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z]], color, null, v).face(mat, [[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], color, null, v);
      if (!o.open) this.face(mat, [[x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z]], color); if (o.under) this.face(mat, [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], color, null, .6); return this;
    }
    mid(mat, x, y, z, w, h, d, color, o) { return this.box(mat, x - w / 2, y, z - d / 2, w, h, d, color, o); }
    /** round shapes: r0 at the bottom, r1 at the top */
    cyl(mat, x, y, z, r0, r1, h, color, k = 12, cap = true) {
      const q = Array.from({ length: k + 1 }, (_, i) => { const a = i / k * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; }), s = 1 / (AZ.MATSIZE[mat] || 2), big = Math.max(r0, r1);
      const g = this.m[mat] ||= { p: [], n: [], u: [], c: [], i: [] }, b = g.p.length / 3, c = C(color), slope = (r0 - r1) / Math.hypot(h, r0 - r1);
      q.forEach(([a, e], i) => { for (const t of [0, 1]) { const r = t ? r1 : r0; p.set(x + a * r, y + h * t, z + e * r).applyMatrix4(this.M); n.set(a, slope, e).normalize().applyMatrix3(this.N).normalize(); g.p.push(p.x, p.y, p.z); g.n.push(n.x, n.y, n.z); g.u.push(i / k * Math.max(1, Math.round(2 * Math.PI * big * s)), t * h * s); const v = t ? 1 : .8; g.c.push(c.r * v, c.g * v, c.b * v); } if (i) { const v = b + i * 2; g.i.push(v - 2, v - 1, v, v - 1, v + 1, v); this.tris += 2; } });
      if (cap && r1 > .01) this.face(mat, q.slice(0, k).reverse().map(([a, e]) => [x + a * r1, y + h, z + e * r1]), color); return this;
    }
    /** a round bar between two points */
    bar(mat, a, b, r, color, k = 6) {
      const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), l = d.length(); if (l < .001) return this; const old = this.M.clone(), q = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); q.setPosition(A); this.M.multiply(q); this.N.getNormalMatrix(this.M); this.cyl(mat, 0, 0, 0, r, r, l, color, k, false); this.M.copy(old); this.N.getNormalMatrix(this.M); return this;
    }
    /** two-sided pitched roof, ridge along x, with an overhang. Gable walls included */
    gable(x, z, w, d, y, rise, o = {}) {
      const e = o.over ?? .5, X = w / 2 + e, D = d / 2 + e, dy = rise * e / (d / 2), t = .1, R = o.roof || 'iron', c = o.color || '#5b6a62';
      const P = (u, v, s) => [x + u, y + v, z + s], rd = o.edge || '#f4f1ea';
      this.face(R, [P(X, -dy, D), P(X, rise, 0), P(-X, rise, 0), P(-X, -dy, D)], c, this.roofUV(X * 2, Math.hypot(D, rise + dy), R, 1)).face(R, [P(-X, -dy, -D), P(-X, rise, 0), P(X, rise, 0), P(X, -dy, -D)], c, this.roofUV(X * 2, Math.hypot(D, rise + dy), R));
      for (const s of [1, -1]) { this.bar('plain', P(-X, -dy, s * D), P(X, -dy, s * D), .07, rd, 4); this.bar('plain', P(s * X, -dy, D), P(s * X, rise, 0), .07, rd, 4); this.bar('plain', P(s * X, -dy, -D), P(s * X, rise, 0), .07, rd, 4); }
      this.bar(R === 'thatch' ? 'thatch' : 'plain', P(-X, rise + .02, 0), P(X, rise + .02, 0), R === 'thatch' ? .2 : .1, R === 'thatch' ? '#8a7148' : c, 5);
      if (o.wall) { const W = w / 2; this.face(o.wall, [P(W, 0, d / 2), P(W, 0, -d / 2), P(W, rise, 0)], o.wallColor); this.face(o.wall, [P(-W, 0, -d / 2), P(-W, 0, d / 2), P(-W, rise, 0)], o.wallColor); } return this;
    }
    roofUV(l, s, m, flip) { const k = 1 / (AZ.MATSIZE[m] || 1), a = [[l * k, 0], [l * k, s * k], [0, s * k], [0, 0]]; return flip ? a : [a[3], a[2], a[1], a[0]]; }
    /** how full each material is now, and what was added since */
    mark() { const o = {}; for (const k in this.m) o[k] = this.m[k].p.length; return o; }
    since(o) { const l = []; for (const k in this.m) if (this.m[k].p.length > (o[k] || 0)) l.push([k, o[k] || 0, this.m[k].p.length]); return l; }
    build(o = {}) {
      const g = new T.Group();
      for (const k in this.m) { const q = this.m[k], b = new T.BufferGeometry(), f = a => a instanceof Float32Array ? a : new Float32Array(a); b.setAttribute('position', new T.BufferAttribute(f(q.p), 3)); b.setAttribute('normal', new T.BufferAttribute(f(q.n), 3)); b.setAttribute('uv', new T.BufferAttribute(f(q.u), 2)); b.setAttribute('color', new T.BufferAttribute(f(q.c), 3)); b.setIndex(q.i instanceof Uint32Array ? new T.BufferAttribute(q.i, 1) : q.i); b.computeBoundingSphere(); const m = new T.Mesh(b, AZ.mat(k)); m.castShadow = o.cast !== false && !/clear|water|glow/.test(k); m.receiveShadow = !/glow|clear/.test(k); if (/clear|water/.test(k)) m.renderOrder = 3; m.userData.mat = k; g.add(m); }
      this.m = {}; return g;
    }
  };
  /** buildings already shaped once are kept, so moving one does not mean making all of them again */
  const made = new Map();
  AZ.Pile = class {
    constructor() { this.l = {}; this.n = {}; }
    add(key, f) {
      let q = made.get(key); if (!q) { const b = new AZ.Batch(); f(b); q = {}; for (const k in b.m) { const m = b.m[k]; q[k] = { p: new Float32Array(m.p), n: new Float32Array(m.n), u: new Float32Array(m.u), c: new Float32Array(m.c), i: new Uint32Array(m.i) }; } if (made.size > 500) made.clear(); made.set(key, q); }
      const parts = []; for (const k in q) { const a = this.n[k] || 0; (this.l[k] ||= []).push(q[k]); parts.push([k, a, this.n[k] = a + q[k].p.length]); } return parts;
    }
    build(o) { const b = new AZ.Batch(); for (const k in this.l) { const l = this.l[k], g = b.m[k] = {}; for (const a of ['p', 'n', 'u', 'c']) { const t = g[a] = new Float32Array(l.reduce((s, q) => s + q[a].length, 0)); let at = 0; for (const q of l) { t.set(q[a], at); at += q[a].length; } } const t = g.i = new Uint32Array(l.reduce((s, q) => s + q.i.length, 0)); let at = 0, base = 0; for (const q of l) { for (let i = 0; i < q.i.length; i++) t[at++] = q.i[i] + base; base += q.p.length / 3; } } return b.build(o); }
  };
  /** how a thing sits on the ground: always level, on its terrace, unless told to lean (gates in a fence line) */
  AZ.stand = (i, w, d, lean) => {
    const a = (i.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), P = []; let m = 0, su = 0, sv = 0, uu = 0, vv = 0; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const u = w * j / 4, v = d * k / 4, h = AZ.Y(i.x + u * c - v * s, i.y + u * s + v * c); P.push([u, v, h]); m += h / 25; } for (const [u, v, h] of P) { su += u * (h - m); sv += v * (h - m); uu += u * u; vv += v * v; }
    const f = lean ? 1 : 0, gu = su / uu * f, gv = sv / vv * f, r = P.map(([u, v, h]) => h - gu * u - gv * v), hi = Math.max(...r), lo = Math.min(...r); return { up: lean ? m : hi, drop: lean ? 0 : hi - lo, tilt: lean && [gu * c - gv * s, gu * s + gv * c] };
  };
  /** take one thing out of the picture, or put it back */
  AZ.lift = (t, out) => { if (!t.parts || !t.group || !!t.kept === out) return; const kept = []; for (const [k, a, b] of t.parts) { const m = t.group.children.find(m => m.userData.mat === k), p = m?.geometry.attributes.position; if (!p) continue; if (out) { kept.push(p.array.slice(a, b)); for (let i = a; i < b; i += 3) { p.array[i] = p.array[a]; p.array[i + 1] = p.array[a + 1]; p.array[i + 2] = p.array[a + 2]; } } else p.array.set(t.kept.shift(), a); p.needsUpdate = true; } t.kept = out ? kept : null; };
  /** the small random details of a building stay the same wherever it stands */
  AZ.seedOf = i => { let h = 5; for (const c of String(i.id || i.name || i.type)) h = (h * 31 + c.charCodeAt(0)) % 2147483; return h + 5; };
  AZ.MATSIZE = { iron: 1.2, thatch: 1.6, brick: 1.9, plaster: 3, wood: 1.4, concrete: 3, stone: 2, plain: 2, solar: 2, bark: 1, earth: 6 };
  AZ.free = g => g.traverse(m => { if (m.isMesh || m.isLine || m.isLineSegments) { if (!m.userData.shared) m.geometry.dispose(); m.dispose?.(); } });
})(window.AZ);
