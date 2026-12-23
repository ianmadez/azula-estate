/* The rules of the land. The build check, the map and arrange mode all use this one file, so they can never disagree. No drawing here. */
(function (root) {
  const AZ = root.AZ, C = AZ.calc, R = AZ.rules = {};
  const SZ = { farmhouse: [30, 16, 6.4], garage: [9, 7, 4.6], kennel: [10, 5, 2.2], cottage: [9, 5.4, 4.2], stall: [6, 4, 3.9], play: [9, 7, 3.4], compost: [9, 4, 1.6], tank: [9.4, 5, 7.6], borehole: [3, 3, 2.6], pens: [44, 24, 1.6], trough: [12, 2, .9], tractor: [4, 2, 2.8], pickup: [5.2, 1.9, 1.8], light: [.6, .6, 5.8], hives: [7.4, .8, 1.1], solar: [14, 5, 2] };
  AZ.sizeOf = i => i.type === 'hut' ? (i.r ? [i.r * 2, i.r * 2, i.r + 2] : [i.w, i.d, 2.8]) : i.type === 'cattle' || i.type === 'goats' ? [i.r * 2, i.r * 2, 1.6] : i.type === 'gate' ? [i.w + 7, 1.2, 3.9] : i.type === 'greenhouse' ? [i.w, i.d, .8 + i.d * .36] : i.type === 'broiler' ? [i.w, i.d, 5.4] : i.type === 'shed' ? [i.w, i.d, i.h + i.d * .16] : i.type === 'pool' ? [i.w + 3.4, i.d + 3.2, .4] : i.type === 'windbreak' ? [i.w, 4, i.h] : i.r ? [i.r * 2, i.r * 2, { gazebo: 4.8, rondavel: 5.4, boma: 1, pond: .5 }[i.type] || 2] : SZ[i.type] || [2, 2, 2];
  /** the footprint of a thing on the ground, in plan metres */
  R.outline = (i, grow = 0) => { const [w, d] = AZ.sizeOf(i); if (i.r && !/hut/.test(i.type)) return Array.from({ length: 12 }, (_, k) => [i.x + (i.r + grow) * Math.cos(k * Math.PI / 6), i.y + (i.r + grow) * Math.sin(k * Math.PI / 6)]); const a = (i.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const u = p * (w / 2 + grow), v = q * (d / 2 + grow); return [i.x + u * c - v * n, i.y + u * n + v * c]; }); };
  R.samples = (p, st = 3, open) => { const o = []; p.forEach((a, i) => { if (open && i === p.length - 1) return o.push(a); const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(C.dist(a, b) / st)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); return o; };
  R.deep = (p, x, y, m) => C.inside(p, x, y) && C.edgeDist(p, x, y) > m;
  R.hit = (p, q, m) => R.samples(p).some(([x, y]) => R.deep(q, x, y, m)) || R.samples(q).some(([x, y]) => R.deep(p, x, y, m)) || R.deep(q, ...C.centroid(p), m);
  /** the closest point on a line: { x, y, d, a } where a is the direction of the line there, in degrees */
  R.onto = (p, x, y) => { let b = { d: 1e9 }; for (let i = 1; i < p.length; i++) { const [q, r] = [p[i - 1], p[i]], dx = r[0] - q[0], dy = r[1] - q[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / l)) : 0, X = q[0] + dx * t, Y = q[1] + dy * t, d = Math.hypot(x - X, y - Y); if (d < b.d) b = { x: X, y: Y, d, a: Math.atan2(dy, dx) * 180 / Math.PI, i }; } return b; };
  /** every point where two lines cross */
  R.cross = (p, q) => { const o = []; for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) { const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (!k) continue; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) o.push([a[0] + r[0] * t, a[1] + r[1] * t]); } return o; };
  R.LOOSE = /cattle|goats|treeline|windbreak|trough|gate|light|pickup|tractor/;
  /** the boundary fence, with an opening at the entrance and wherever a public road passes through */
  R.boundaryFence = (plan, site, existing) => { const B = [...site.boundary, site.boundary[0]]; return { id: 'f-bound', name: 'Boundary fence', kind: 'boundary', p: B, gates: [...plan.items.filter(i => i.type === 'gate').map(i => [i.x, i.y]), ...existing.roads.flatMap(r => R.cross(r.p, B))] }; };
  /** everything wrong with the fences and gates of a plan, in plain words */
  R.fences = (plan, site, existing) => {
    const bad = [], F = [...plan.fences, ...(plan.fenceBoundary ? [R.boundaryFence(plan, site, existing)] : [])], roads = [...plan.roads, ...existing.roads], items = [...plan.items, ...plan.extras.flatMap(e => e.items)];
    for (const f of F) {
      for (const r of plan.roads) for (const x of R.cross(r.p, f.p)) if (!(f.gates || []).some(g => C.dist(g, x) < 3)) bad.push(`${r.name} goes through the ${f.name.toLowerCase()} with no gate, near ${x.map(Math.round)}`);
      for (const g of f.gates || []) { const o = R.onto(f.p, ...g); if (o.d > .6) bad.push(`A gate of the ${f.name.toLowerCase()} stands ${o.d.toFixed(1)} m off its fence, near ${g.map(Math.round)}`); const d = Math.min(...roads.map(r => C.lineDist(r.p, ...g))); if (d > 9) bad.push(`A gate of the ${f.name.toLowerCase()} is ${Math.round(d)} m from any road or lane, near ${g.map(Math.round)}`); }
      for (const i of items) if (!/cattle|goats|treeline|gate|light|trough/.test(i.type)) { const o = R.outline(i, .3); if (R.cross([...o, o[0]], f.p).length) bad.push(`${i.name} cuts through the ${f.name.toLowerCase()}`); }
    }
    return bad;
  };
})(typeof window !== 'undefined' ? window : globalThis);
