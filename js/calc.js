/* The sums: areas, water, pipes, costs. No drawing here, so the build checks use the same file. */
(function (root) {
  const AZ = root.AZ = root.AZ || {};
  const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  // ---------- shapes ----------
  const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const length = p => p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0);
  function inside(p, x, y) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
    return c;
  }
  function segDist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }
  const lineDist = (p, x, y) => { let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, segDist(x, y, p[i - 1], p[i])); return d; };
  const edgeDist = (p, x, y) => Math.min(lineDist(p, x, y), segDist(x, y, p[p.length - 1], p[0]));
  function centroid(p) {
    let a = 0, x = 0, y = 0;
    p.forEach((q, i) => { const r = p[(i + 1) % p.length], k = q[0] * r[1] - r[0] * q[1]; a += k; x += (q[0] + r[0]) * k; y += (q[1] + r[1]) * k; });
    return [x / (3 * a), y / (3 * a)];
  }
  function clip(p, nx, ny, c) {                                   // keep the part where nx*x + ny*y <= c
    const o = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) o.push(a); if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    return o;
  }
  /** the part of p that lies inside a convex shape */
  const clipTo = (p, box) => { const c = centroid(box); let o = p; box.forEach((a, i) => { const b = box[(i + 1) % box.length]; let nx = b[1] - a[1], ny = a[0] - b[0]; if (nx * (c[0] - a[0]) + ny * (c[1] - a[1]) > 0) { nx = -nx; ny = -ny; } if (o.length) o = clip(o, nx, ny, nx * a[0] + ny * a[1]); }); return o; };
  /** the area a spot belongs to. One that stands inside a field comes before the field */
  const zoneAt = (plan, x, y) => plan.zones.find(z => z.within && inside(z.poly, x, y)) || plan.zones.find(z => inside(z.poly, x, y));
  /** farmable part of an area: its size less any yards standing in it */
  const land = z => Math.max(0, area(z.poly) - (z.less || 0));
  /** split a field into n blocks of equal area, cutting across the crop rows */
  function split(p, n, angle) {
    const r = angle * Math.PI / 180, nx = Math.cos(r), ny = Math.sin(r), v = p.map(q => nx * q[0] + ny * q[1]), lo = Math.min(...v), hi = Math.max(...v), A = area(p), out = [];
    let prev = lo;
    for (let i = 1; i <= n; i++) {
      let a = prev, b = hi;
      if (i < n) { for (let k = 0; k < 40; k++) { const m = (a + b) / 2; area(clip(p, nx, ny, m)) < A * i / n ? a = m : b = m; } } else a = hi + 1;
      out.push(clip(clip(p, nx, ny, a), -nx, -ny, -prev)); prev = a;
    }
    return out.filter(q => q.length > 2);
  }

  // ---------- putting a plan together ----------
  function assemble(plan, packs) {
    const pack = plan.pack ? packs[plan.pack] : null, drop = new Set(plan.drop || []), own = new Set(plan.items.map(i => i.id));
    return { ...plan, items: [...(pack ? pack.items.filter(i => !drop.has(i.id) && !own.has(i.id)) : []), ...plan.items], fenceBoundary: pack ? pack.fenceBoundary : false, extras: plan.extras.map(e => ({ ...e, items: e.items.map((i, n) => ({ id: `${e.id}-${n}`, ...i })) })) };
  }
  const cropOf = (z, over = {}) => over[z.id]?.crop ?? z.crop;
  const isWatered = (z, crops, over = {}) => { const c = crops[cropOf(z, over)]; return !!c && (over[z.id]?.water ?? z.water ?? c.watered) && Math.max(...c.kc) > 0; };

  // ---------- water ----------
  /** daily water need of short grass, mm. Makkink-type estimate from sunshine and temperature */
  function et0(cl) {
    return cl.sun.map((s, m) => { const t = (cl.tmin[m] + cl.tmax[m]) / 2, e = .6108 * Math.exp(17.27 * t / (t + 237.3)), d = 4098 * e / (t + 237.3) ** 2; return .8 * d / (d + .066) * s / 2.45; });
  }
  const FIXED = { farmhouse: 2, cottage: .5, broiler: 3, cattle: .05, goats: .01 };        // m3 a day: house and garden, each cottage, each broiler house, per head
  function water(plan, ctx, over = {}) {
    const E = et0(ctx.climate), zones = {}, month = Array(12).fill(0), tap = new Set(plan.pipes.filter(p => p.tap).map(p => p.tap)); let glass = null;
    for (const z of plan.zones) {
      const c = ctx.crops[cropOf(z, over)], ha = land(z) / 1e4; let m = Array(12).fill(0);
      if (c && isWatered(z, ctx.crops, over)) m = c.kc.map((k, i) => k ? Math.max(0, k * E[i] * DAYS[i] - (c.indoor ? 0 : ctx.climate.rain[i] * .75)) / c.eff * 10 * ha * (c.cover || 1) : 0);
      if (z.use === 'greenhouse') { const G = plan.items.filter(i => i.type === 'greenhouse'), inn = G.filter(i => zoneAt(plan, i.x, i.y) === z); glass = { crop: m, n: G.length }; if (G.length) m = m.map(v => v * inn.length / G.length); }
      for (const i of plan.items) if (FIXED[i.type] && !tap.has(i.id) && zoneAt(plan, i.x, i.y) === z) m = m.map((v, k) => v + DAYS[k] * (i.count || 1) * FIXED[i.type]);
      zones[z.id] = m; m.forEach((v, i) => month[i] += v);
    }
    for (const i of plan.items) if (tap.has(i.id) && (FIXED[i.type] || i.type === 'greenhouse')) { const m = zones['tap:' + i.id] = i.type === 'greenhouse' ? (glass ? glass.crop.map(v => v / Math.max(1, glass.n)) : Array(12).fill(0)) : DAYS.map(d => d * FIXED[i.type]); m.forEach((v, k) => month[k] += v); }
    const day = month.map((v, i) => v / DAYS[i]), peak = Math.max(...day), at = day.indexOf(peak);
    return { zones, month, day, peak, at, year: month.reduce((a, b) => a + b, 0), hours: 10, need: peak * 1000 / (10 * 3600), et0: E };
  }

  const SIZES = [25, 32, 40, 50, 63, 75, 90, 110, 140, 160];
  /** size every pipe: flow, diameter, friction and the pressure left at the end */
  function pipes(plan, ctx, height, over = {}, yields = 1) {
    const w = water(plan, ctx, over), by = Object.fromEntries(plan.pipes.map(p => [p.id, p])), tank = plan.items.find(i => i.type === 'tank'), out = {};
    const own = p => (p.serves || []).reduce((s, id) => s + Math.max(...(w.zones[id] || [0]).map((v, i) => v / DAYS[i])), 0);
    const flow = p => own(p) + plan.pipes.filter(q => q.from === p.id && (!q.later || own(q))).reduce((s, q) => s + flow(q), 0);
    const loss = (q, d, l) => q ? 10.67 * (q / 1000) ** 1.852 / (150 ** 1.852 * (d * .9 / 1000) ** 4.87) * l : 0;
    const size = q => { for (const d of SIZES) if (loss(q, d, 100) <= .7) return d; return 200; };                       // at most 0.7 m lost to friction every 100 m
    const top = tank ? height(tank.x, tank.y) + tank.stand + 1 : 0;
    const lossTo = p => { const o = out[p.id] ||= {}; if (o.total != null) return o.total; o.q = Math.max(.1, flow(p) * 1000 / (w.hours * 3600)); o.len = length(p.p); o.d = size(o.q); o.loss = loss(o.q, o.d, o.len); return o.total = o.loss + (by[p.from] ? lossTo(by[p.from]) : 0); };
    for (const p of plan.pipes) {
      if (p.kind === 'rise') { const b = plan.items.find(i => i.id === p.source), len = length(p.p), d = size(yields), up = top - height(b.x, b.y); out[p.id] = { q: yields, len, d, loss: loss(yields, d, len), lift: b.depth * .8 + up + loss(yields, d, len) }; }
      else { lossTo(p); const o = out[p.id]; let worst = 1e9; for (const q of p.p) worst = Math.min(worst, top - height(q[0], q[1]) - o.total); o.head = worst; o.bar = worst / 10.2; }
    }
    return { w, out };
  }

  // ---------- totals for one plan ----------
  function totals(plan, ctx, height, over = {}) {
    const by = {}; let used = 0;
    for (const z of plan.zones) { const a = land(z) / 1e4; by[z.use] = (by[z.use] || 0) + a; used += a; } for (const y of plan.yards || []) { by[y.use] = (by[y.use] || 0) + y.area / 1e4; used += y.area / 1e4; }
    const plot = area(ctx.boundary) / 1e4, keep = plan.zones.filter(z => z.use === 'woodland');
    let cleared = 0, trees = 0; for (const t of ctx.trees) if (inside(ctx.boundary, t[0], t[1])) { trees++; if (plan.zones.length && !keep.some(z => inside(z.poly, t[0], t[1]))) cleared++; }
    const per = 13.0 / Math.max(1, trees), on = plan.extras.filter(e => over.$extras?.[e.id] ?? e.on), items = [...plan.items, ...on.flatMap(e => e.items)];
    const P = pipes(plan, ctx, height, over), len = plan.pipes.filter(p => !p.later || isWatered(plan.zones.find(z => z.id === p.serves?.[0]) || {}, ctx.crops, over)).reduce((s, p) => s + length(p.p), 0);
    const road = plan.roads.reduce((s, r) => s + length(r.p), 0), fence = plan.fences.reduce((s, f) => s + length(f.p), 0) + (plan.fenceBoundary ? length([...ctx.boundary, ctx.boundary[0]]) : 0);
    const watered = plan.zones.filter(z => isWatered(z, ctx.crops, over)).reduce((s, z) => s + land(z) / 1e4, 0), sum = (t, f) => items.filter(i => t.includes(i.type)).reduce((s, i) => s + f(i), 0);
    const fruit = plan.zones.filter(z => z.use === 'orchard').reduce((s, z) => s + land(z) / ctx.crops[cropOf(z, over)].spacing ** 2 * .93, 0);
    const q = { clearing: cleared * per, road, fence, borehole: sum(['borehole'], i => i.depth), pump: sum(['borehole'], () => 1), tank: sum(['tank'], i => i.volume), pipe: len, cable: plan.power?.len || 0, infield: watered, greenhouse: sum(['greenhouse'], i => i.w * i.d), house: sum(['farmhouse'], () => 330) + sum(['rondavel'], i => Math.PI * i.r ** 2), cottage: sum(['cottage'], () => 45), shed: sum(['shed', 'broiler', 'garage'], i => (i.w || 9) * (i.d || 7)), trees: fruit };
    const cost = Object.entries(q).filter(([, v]) => v > 0).map(([k, v]) => ({ k, name: ctx.rates[k].name, unit: ctx.rates[k].unit, n: v, lo: v * ctx.rates[k].range[0], hi: v * ctx.rates[k].range[1] }));
    return { by, used, plot, other: plot - used, cleared: cleared * per, woodland: (trees - cleared) * per, power: plan.power, road, fence, pipe: len, watered, fruit: Math.round(fruit), water: P.w, pipes: P.out, cost, lo: cost.reduce((s, c) => s + c.lo, 0), hi: cost.reduce((s, c) => s + c.hi, 0), buildings: items.filter(i => /house|shed|cottage|broiler|garage|rondavel/.test(i.type)).length };
  }

  // ---------- height lookup ----------
  function heights(buf, half, step) {
    const n = 2 * half / step, a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = buf[i] / 100 + 1100;
    const g = (r, c) => a[Math.max(0, Math.min(n - 1, r)) * n + Math.max(0, Math.min(n - 1, c))];
    const B = (p, q, r, s, t) => q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));      // smooth curve through four heights
    return (x, y) => { const c = (x + half) / step - .5, r = (half - y) / step - .5, i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = d => B(g(j + d, i - 1), g(j + d, i), g(j + d, i + 1), g(j + d, i + 2), u); return B(k(-1), k(0), k(1), k(2), v); };
  }

  AZ.calc = { DAYS, area, dist, length, inside, segDist, lineDist, edgeDist, centroid, clip, clipTo, land, zoneAt, split, assemble, cropOf, isWatered, et0, water, pipes, totals, heights };
})(typeof window !== 'undefined' ? window : globalThis);
