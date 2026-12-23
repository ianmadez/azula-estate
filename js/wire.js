/* Takes a plan plus someone's changes and works out everything that follows: tracks, pipes, cables, gates, yards. No drawing here. */
(function (root) {
  const AZ = root.AZ, C = AZ.calc, R = AZ.rules, W = AZ.wire = {}, clone = o => JSON.parse(JSON.stringify(o)), r1 = v => Math.round(v * 100) / 100, ring = p => [...p, p[0]];
  const ST = 3, X0 = -384, Y0 = -396, NX = 252, NY = 264, N = NX * NY, IN = 1, STRIP = 2, CROSS = 4, FENCE = 16, ROAD = 32, CROP = 64, PAD = 128, GOAL = 256;
  const cell = (x, y) => Math.max(0, Math.min(NY - 1, Math.floor((y - Y0) / ST))) * NX + Math.max(0, Math.min(NX - 1, Math.floor((x - X0) / ST))), mid = k => [X0 + (k % NX + .5) * ST, Y0 + (Math.floor(k / NX) + .5) * ST];
  const inPoly = (p, f) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), a = Math.max(0, Math.floor((Math.min(...xs) - X0) / ST)), b = Math.min(NX - 1, Math.floor((Math.max(...xs) - X0) / ST)), c = Math.max(0, Math.floor((Math.min(...ys) - Y0) / ST)), d = Math.min(NY - 1, Math.floor((Math.max(...ys) - Y0) / ST)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (C.inside(p, X0 + (i + .5) * ST, Y0 + (j + .5) * ST)) f(j * NX + i); };
  const onLine = (p, f) => { for (const q of R.samples(p, 1.4, true)) f(cell(...q)); };

  // ---------- the map used for finding routes ----------
  let still = null;
  function grid(plan, env, room = 2) {
    if (still?.site !== env.site) { const a = new Uint16Array(N); inPoly(env.site.boundary, k => { if (C.edgeDist(env.site.boundary, ...mid(k)) > 1) a[k] |= IN; }); inPoly(env.site.strip, k => { a[k] |= STRIP; }); still = { site: env.site, a }; }
    const a = still.a.slice(), own = new Int16Array(N).fill(-1), items = W.items(plan).filter(i => env.assets.types[i.type] && !/cattle|goats|tractor|pickup/.test(i.type));
    for (const p of plan.pipes) if (p.crossing) onLine(p.p, k => { for (const d of [0, 1, -1, NX, -NX]) if (a[k + d] & STRIP) a[k + d] |= CROSS; });
    for (const z of plan.zones) { const f = /crop|veg|orchard/.test(z.use) ? CROP : z.use === 'paddock' ? PAD : 0; if (f) inPoly(z.poly, k => { a[k] |= f; }); }
    for (const f of plan.fences) onLine(f.p, k => { a[k] |= FENCE; }); for (const f of plan.fences) for (const g of f.gates || []) for (let x = -3; x <= 3; x += 1.5) for (let y = -3; y <= 3; y += 1.5) a[cell(g[0] + x, g[1] + y)] &= ~FENCE; for (const r of plan.roads) onLine(r.p, k => { a[k] |= ROAD; });
    items.forEach((i, n) => { if (!/trough|light|borehole/.test(i.type)) inPoly(R.outline(i, room), k => { own[k] = n; }); own[cell(i.x, i.y)] = n; }); items.forEach((i, n) => { if (!/trough|light|borehole/.test(i.type)) inPoly(R.outline(i, .7), k => { own[k] = n; }); }); return { a, own, items };
  }
  const COST = {
    road: f => !(f & IN) || f & STRIP && !(f & (CROSS | ROAD)) ? 0 : (f & ROAD ? .35 : f & CROP ? 2.6 : f & PAD ? 1.4 : 1.2) + (f & FENCE ? 7 : 0),
    entry: f => !(f & IN) ? 0 : (f & ROAD ? .35 : f & STRIP ? 4 : 1.2) + (f & FENCE ? 7 : 0),   // the drive in has to cross the strip, as it does today
    run: f => !(f & IN) || f & STRIP && !(f & CROSS) ? 0 : (f & ROAD ? .5 : f & CROP ? 1.5 : f & PAD ? 1.1 : 1) + (f & FENCE ? .2 : 0)
  };
  /** cheapest way from a set of cells to the first cell that counts as arrived */
  function search(G, kind, from, done) {
    const cost = COST[kind], g = new Float64Array(N).fill(Infinity), up = new Int32Array(N).fill(-1), shut = new Uint8Array(N), H = [], K = []; let n = 0;
    const push = (k, v) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (K[p] <= v) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = k; K[i] = v; }, pop = () => { const t = H[0], k = H[--n], v = K[n]; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= v) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = k; K[i] = v; return t; };
    const start = new Set(from); for (const k of start) { g[k] = 0; push(k, 0); }
    while (n) { const k = pop(); if (shut[k]) continue; shut[k] = 1; if (!start.has(k) && done(k) || start.has(k) && done(k, true)) { const o = []; for (let q = k; q >= 0; q = up[q]) o.push(q); return o; } if (G.own[k] >= 0 && !start.has(k)) continue; const i = k % NX, j = (k / NX) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const q = y * NX + x; if (shut[q] || G.own[q] >= 0 && !start.has(q) && !done(q)) continue; const c = cost(G.a[q]); if (!c) continue; const v = g[k] + c * (a && b ? 1.4142 : 1); if (v < g[q]) { g[q] = v; up[q] = k; push(q, v); } } }
    return null;
  }
  /** pull the string tight, without taking a dearer way */
  function tidy(G, kind, cells) {
    const p = cells.map(mid), cost = COST[kind], ends = new Set([cells[0], cells.at(-1)]), leg = (a, b) => { const l = C.dist(a, b), n = Math.max(1, Math.ceil(l / 1.5)); let s = 0; for (let i = 0; i <= n; i++) { const k = cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), c = cost(G.a[k]); if (!c || G.own[k] >= 0 && !ends.has(k)) return 1e9; s += c; } return s * l / (n + 1); };
    const run = [0]; for (let i = 1; i < p.length; i++) run.push(run[i - 1] + Math.min(leg(p[i - 1], p[i]), 99)); const o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 60); while (j > i + 1) { const l = leg(p[i], p[j]); if (l < 1e9 && l <= (run[j] - run[i]) * 1.03 + .5) break; j--; } o.push(p[j]); i = j; } return o;
  }
  const near = (lines, q) => { let b = null; for (const l of lines) { const o = R.onto(l.p, ...q); if (!b || o.d < b.d) b = { ...o, l }; } return b; };
  /** a route from an item, or a spot, to the closest of some lines. Returns { p, to } */
  function link(G, kind, from, lines) {
    const goal = new Uint8Array(N); for (const l of lines) onLine(l.p, k => { goal[k] = 1; }); let start; if (Array.isArray(from)) start = [cell(...from)]; else { const n = G.items.findIndex(i => i.id === from.id); start = []; for (let k = 0; k < N; k++) if (G.own[k] === n) start.push(k); }
    const c = search(G, kind, start, k => goal[k]); if (!c) return null; const p = tidy(G, kind, c.reverse()); const end = near(lines, p.at(-1)), O = Array.isArray(from) ? null : ring(R.outline(from)), hits = O ? R.cross([p[0], p[1] || [end.x, end.y]], O) : [], at = !O ? from : hits.length ? hits.sort((a, b) => C.dist(a, p[1] || [end.x, end.y]) - C.dist(b, p[1] || [end.x, end.y]))[0] : (o => [o.x, o.y])(R.onto(O, ...p[0]));
    const q = [at, ...(O && !hits.length && p.length > 1 ? [p[0]] : []), ...p.slice(1, -1), [end.x, end.y]].map(v => v.map(r1)); return { p: q.filter((v, i) => !i || C.dist(v, q[i - 1]) > .4), to: end.l };
  }

  // ---------- applying someone's changes ----------
  W.items = plan => [...plan.items, ...plan.extras.flatMap(e => e.items)];
  W.empty = () => ({ items: {}, zones: {}, fences: {}, gates: {}, add: [], gone: [] });
  const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 2000, pts = p => Array.isArray(p) && p.length > 1 && p.length < 200 && p.every(q => Array.isArray(q) && q.length === 2 && q.every(num));
  /** keep only changes that make sense for this plan, so a damaged or tampered file can never break anything */
  W.clean = (d, base, assets) => {
    const o = W.empty(); if (!d || typeof d !== 'object') return o; const I = new Map(W.items(base).map(i => [i.id, i])), T = assets.types;
    for (const [id, m] of Object.entries(d.items || {})) { const i = I.get(id); if (!i || T[i.type]?.move === false || !m) continue; if (i.p) { if (pts(m.p) && m.p.length === i.p.length) o.items[id] = { p: m.p.map(q => q.map(r1)) }; } else if (num(m.x) && num(m.y)) o.items[id] = { x: r1(m.x), y: r1(m.y), ...(num(m.rot) ? { rot: r1(m.rot) } : {}) }; }
    for (const [id, p] of Object.entries(d.zones || {})) if (base.zones.some(z => z.id === id) && pts(p) && p.length > 2) o.zones[id] = p.map(q => q.map(r1)); for (const [id, p] of Object.entries(d.fences || {})) { const f = base.fences.find(f => f.id === id); if (f && pts(p) && p.length === f.p.length) o.fences[id] = p.map(q => q.map(r1)); }
    for (const [id, g] of Object.entries(d.gates || {})) { const [f, n] = id.split(':'); if (base.fences.find(q => q.id === f)?.gates?.[+n] && pts([g, g])) o.gates[id] = g.map(r1); }
    for (const a of (Array.isArray(d.add) ? d.add : []).slice(0, 80)) if (a && T[a.type]?.add && num(a.x) && num(a.y) && /^new-[a-z0-9]{1,16}$/.test(a.id)) o.add.push({ id: a.id, type: a.type, name: T[a.type].name, ...T[a.type].add, x: r1(a.x), y: r1(a.y), rot: num(a.rot) ? r1(a.rot) : 0 });
    o.gone = (Array.isArray(d.gone) ? d.gone : []).filter(id => I.has(id) && T[I.get(id).type]?.move !== false && !/tank|solar|gate/.test(I.get(id).type)); return o;
  };
  /** the plan with the changes in it, before any rewiring */
  W.apply = (base, d) => {
    const p = clone(base), gone = new Set(d.gone), put = l => l.filter(i => !gone.has(i.id)).map(i => ({ ...i, ...d.items[i.id] })); p.items = [...put(p.items), ...clone(d.add)]; p.extras.forEach(e => { e.items = put(e.items); });
    for (const z of p.zones) if (d.zones[z.id]) { z.poly = clone(d.zones[z.id]); z.changed = true; } for (const f of p.fences) { if (d.fences[f.id]) f.p = clone(d.fences[f.id]); f.gates = (f.gates || []).map((g, n) => { const q = d.gates[`${f.id}:${n}`] || g, o = R.onto(f.p, ...q); return [r1(o.x), r1(o.y)]; }); } return p;
  };
  const zoneAt = (plan, i) => C.zoneAt(plan, i.x, i.y), FIELD = /^(crop|veg|orchard|paddock|woodland)$/, holds = (big, small) => FIELD.test(big.use) && !FIELD.test(small.use) && R.samples(small.poly, 2).every(q => C.inside(big.poly, ...q) && C.edgeDist(big.poly, ...q) > 2);
  W.settled = (plan, i, assets) => { const h = assets.types[i.type]?.home, z = zoneAt(plan, i); return !h || !!z && h.includes(z.use); };

  /** base plan + changes -> a finished plan with every track, pipe, cable and gate it needs */
  W.arrange = (base, d, env) => {
    const p = W.apply(base, d || W.empty()), A = env.assets.types; p.auto = { track: 0, pipe: 0, stuck: [] }; p.yards = []; if (!p.zones.length) { p.power = { runs: [], kw: 0, len: 0, solar: 0 }; return p; }
    const stuck = (what, i) => p.auto.stuck.push({ what, id: i.id, name: i.name });
    // the entrance: straight to the public road outside, and a lane inside
    const g0 = p.items.find(i => i.type === 'gate'), gb = base.items.find(i => i.type === 'gate'), entry = p.roads.find(r => r.id === 'r-entry');
    if (g0 && gb && entry && C.dist([g0.x, g0.y], [gb.x, gb.y]) > .5) { const o = R.onto(ring(env.site.boundary), g0.x, g0.y); Object.assign(g0, { x: r1(o.x), y: r1(o.y), rot: r1((o.a + 270) % 180 - 90) }); const pub = near(env.existing.roads, [g0.x, g0.y]); p.roads = p.roads.filter(r => r !== entry); const c = C.centroid(env.site.boundary), l = C.dist(c, [g0.x, g0.y]), inn = [g0.x + (c[0] - g0.x) / l * 6, g0.y + (c[1] - g0.y) / l * 6], G = grid(p, env, 3.7), t = link(G, 'entry', inn, p.roads.filter(r => r.id !== 'r-west')); if (t) p.roads.unshift({ ...entry, p: [[r1(pub.x), r1(pub.y)], [g0.x, g0.y], ...t.p] }); else { p.roads.unshift(entry); stuck('road', g0); } }
    // a whole yard moved into a field takes that land from it, and is drawn on top
    for (const z of p.zones) if (z.changed) { const f = p.zones.find(f => f !== z && holds(f, z)); if (f) { z.within = f.id; f.less = (f.less || 0) + C.area(z.poly); } } p.zones = [...p.zones.filter(z => !z.within), ...p.zones.filter(z => z.within)];
    // buildings standing in farmland get a yard of their own
    for (const i of W.items(p)) { const z = zoneAt(p, i), t = A[i.type]; if (!t?.yard || !z || !/crop|veg|orchard|paddock|woodland/.test(z.use) || W.settled(p, i, env.assets)) continue; const y = R.outline({ ...i, ...(i.r ? { r: i.r } : {}) }, i.type === 'farmhouse' ? 7 : 4), cut = C.clipTo(z.poly, y); if (cut.length < 3) continue; const a = C.area(cut); z.less = (z.less || 0) + a; p.yards.push({ id: i.id, zone: z.id, use: t.yard, poly: cut, area: a }); }
    // farm lanes go round a building that now stands on them
    const firm = W.items(p).filter(i => !R.LOOSE.test(i.type) && i.type !== 'borehole');
    for (const r of p.roads) if (r.id !== 'r-entry') for (let turn = 0; turn < 4; turn++) {
      const s = R.samples(r.p, 1.5, true), bad = s.map(q => firm.some(i => Math.hypot(i.x - q[0], i.y - q[1]) < 60 && (o => C.inside(o, ...q) || C.edgeDist(o, ...q) < r.w / 2 - .2)(R.outline(i)))), a = bad.indexOf(true); if (a < 0) break; let b = a; while (b + 1 < s.length && bad.slice(b + 1, b + 8).includes(true)) b++;
      const G = grid(p, env, r.w / 2 + 2.2), clear = k => G.own[cell(...s[k])] < 0 && COST.road(G.a[cell(...s[k])]); let i = a, j = b; while (i > 0 && !clear(i)) i--; while (j < s.length - 1 && !clear(j)) j++; const hit = firm.find(q => q.type && C.inside(R.outline(q, r.w / 2), ...s[a])) || firm[0]; if (!clear(i) || !clear(j)) { stuck('road', { id: r.id, name: r.name }); break; } i = Math.max(0, i - 2); j = Math.min(s.length - 1, j + 2); if (!clear(i)) i += 2; if (!clear(j)) j -= 2;
      const to = cell(...s[j]), c = search(G, 'road', [cell(...s[i])], k => k === to); if (!c) { stuck('road', { id: r.id, name: r.name }); break; } r.p = [...s.slice(0, i + 1), ...tidy(G, 'road', c.reverse()).slice(1, -1), ...s.slice(j)].map(q => q.map(r1)); r.moved = true;
    }
    // tracks
    const track = (from, i, name) => { const t = link(grid(p, env, 3.7), 'road', from, p.roads); if (!t) return stuck('road', i); const l = C.length(t.p); if (l < 1.5) return; p.roads.push({ id: 'auto-' + i.id, name, w: 3, auto: true, p: t.p }); p.auto.track += l; };
    const roadGap = o => Math.min(...p.roads.map(r => Math.min(...R.samples(o, 2).map(q => C.lineDist(r.p, ...q))) - r.w / 2));
    for (const z of p.zones) if (z.changed && roadGap(z.poly) > 8) { const f = p.fences.find(f => f.gates?.length && f.p.every(q => C.edgeDist(z.poly, ...q) < 4)); const at = f ? f.gates[0] : near(p.roads.map(r => ({ p: ring(z.poly) })), C.centroid(z.poly)); track(f ? at : [at.x, at.y], z, `Track to the ${z.name.toLowerCase()}`); }
    for (const i of W.items(p)) if (A[i.type]?.road && !W.settled(p, i, env.assets) && roadGap(R.outline(i)) > 6) track(i, i, `Track to the ${i.name.toLowerCase()}`);
    for (const f of p.fences) f.gates.forEach((g, n) => { if (Math.min(...p.roads.map(r => C.lineDist(r.p, ...g)), ...env.existing.roads.map(r => C.lineDist(r.p, ...g))) > 9) track(g, { id: `${f.id}-${n}`, name: 'gate' }, 'Track to a gate'); });
    for (const r of p.roads) for (const f of p.fences) for (const x of R.cross(r.p, f.p)) if (!f.gates.some(g => C.dist(g, x) < 3)) { f.gates.push(x.map(r1)); (f.autoGates ||= []).push(f.gates.length - 1); }
    // the tanks: every pipe that starts or ends there follows them
    const tank = p.items.find(i => i.type === 'tank'), tb = base.items.find(i => i.type === 'tank');
    if (tank && tb && C.dist([tank.x, tank.y], [tb.x, tb.y]) > .5) for (const q of p.pipes) { const rise = q.kind === 'rise'; if (!rise && q.from !== 'tank') continue; let l = rise ? [...q.p].reverse() : [...q.p]; const kids = rise ? [] : p.pipes.filter(c => c.from === q.id).map(c => C.length(l.slice(0, 1 + R.onto(l, ...c.p[0]).i))), lim = kids.length ? Math.min(...kids) : 1e9; let keep = l.length - 1, run = 0; for (let i = 1; i < l.length; i++) { run += C.dist(l[i - 1], l[i]); if (i >= 3 || run >= lim - 1) { keep = i; break; } } const t = link(grid(p, env), 'run', tank, [{ p: [l[keep], [l[keep][0] + .1, l[keep][1]]] }]); if (!t) { stuck('water', tank); continue; } l = [...t.p.slice(0, -1), ...l.slice(keep)]; q.p = rise ? l.reverse() : l; q.moved = true; if (R.samples(q.p, 1.5, true).some(v => C.inside(env.site.strip, ...v))) q.crossing = true; }
    // pipes that a building now stands on go round it
    const solid = W.items(p).filter(i => !R.LOOSE.test(i.type) && !/tank|borehole/.test(i.type)).map(i => ({ i, o: R.outline(i, .7) }));
    for (const q of p.pipes) for (let turn = 0; turn < 4; turn++) { const s = R.samples(q.p, 1.5, true), bad = s.map(v => solid.some(k => C.inside(k.o, ...v))); const a = bad.indexOf(true); if (a < 0) break; const b = bad.lastIndexOf(true), i = Math.max(0, a - 4), j = Math.min(s.length - 1, b + 4); if (i >= a || j <= b) { stuck('water', q); break; } const G = grid(p, env), c = search(G, 'run', [cell(...s[i])], k => k === cell(...s[j])); if (!c) { stuck('water', q); break; } q.p = [...s.slice(0, i + 1), ...tidy(G, 'run', c.reverse()).slice(1, -1), ...s.slice(j)].map(v => v.map(r1)); q.moved = true; }
    for (const q of p.pipes) { const s = p.pipes.find(s => s.id === q.from); if (!s) continue; const o = R.onto(s.p, ...q.p[0]); if (o.d > .4) q.p = [[r1(o.x), r1(o.y)], ...q.p]; }
    // new branches for buildings, troughs and areas that have left their pipe
    const mains = () => p.pipes.filter(q => q.kind !== 'rise' && !q.later && !q.tap), branch = (from, i, serves, name) => { const t = link(grid(p, env), 'run', from, mains()); if (!t) return stuck('water', i); t.p.reverse(); p.pipes.push({ id: 'tap-' + i.id, name, ...(R.samples(t.p, 1.5, true).some(q => C.inside(env.site.strip, ...q)) ? { crossing: true } : {}), from: t.to.id, tap: i.id, auto: true, serves, p: t.p }); p.auto.pipe += C.length(t.p); };
    for (const z of p.zones) { const q = p.pipes.find(q => q.serves?.includes(z.id)); if (!z.changed && !q?.moved) continue; if (!q || Math.min(...R.samples(z.poly).map(v => C.lineDist(q.p, ...v))) <= 12) continue; q.serves = q.serves.filter(s => s !== z.id); const n = near([{ p: ring(z.poly) }], C.centroid(p.zones.find(k => k.use === 'service')?.poly || z.poly)); branch([n.x, n.y], z, [z.id], `Branch to the ${z.name.toLowerCase()}`); }
    for (const i of p.items) { const t = A[i.type]; if ((t?.water || t?.crop) && !W.settled(p, i, env.assets)) branch(i, i, ['tap:' + i.id], `Branch to the ${i.name.toLowerCase()}`); else if (i.type === 'trough' && Math.min(...mains().map(q => C.lineDist(q.p, i.x, i.y))) > 14 && !base.items.some(b => b.id === i.id && C.dist([b.x, b.y], [i.x, i.y]) < .5)) branch(i, i, [], 'Branch to a trough'); }
    p.power = W.power(p, env); return p;
  };
  /** one cable tree from the solar panels to everything that uses electricity */
  W.power = (p, env) => {
    const A = env.assets.types, G = grid(p, env), src = p.items.filter(i => i.type === 'solar'), base = new Set(p.items.map(i => i.id)), setOf = {}; for (const e of p.extras) for (const i of e.items) setOf[i.id] = 'x:' + e.id; if (!src.length) return { runs: [], kw: 0, len: 0, solar: 0 };
    const n = G.items.length, todo = new Set(), net = []; let len = 0, kw = 0; G.items.forEach((i, k) => { if (A[i.type].kw) { if (base.has(i.id)) kw += A[i.type].kw; todo.add(k); } }); for (let k = 0; k < N; k++) if (G.own[k] >= 0 && src.includes(G.items[G.own[k]])) net.push(k);
    const runs = []; for (const pass of [k => base.has(G.items[k].id), k => !base.has(G.items[k].id)]) { let left = [...todo].filter(pass); const tree = net.slice(); while (left.length) { const L = new Set(left), c = search(G, 'run', tree, k => G.own[k] >= 0 && L.has(G.own[k])); if (!c) { for (const k of left) p.auto.stuck.push({ what: 'power', id: G.items[k].id, name: G.items[k].name }); break; } const hit = G.own[c[0]], i = G.items[hit], q = tidy(G, 'run', c), l = C.length(q); runs.push({ p: q.map(v => v.map(r1)), id: i.id, name: i.name, kw: A[i.type].kw, set: setOf[i.id] || 'base' }); if (!setOf[i.id]) { len += l; } tree.push(...c); if (pass === undefined || base.has(i.id)) net.push(...c); left = left.filter(k => k !== hit); } }
    return { runs, kw: Math.round(kw * 10) / 10, len, solar: src.reduce((s, i) => s + (i.w || 14) * (i.d || 5) * .2, 0) };
  };

  // ---------- may it stand here? ----------
  const side = (dx, dy) => ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][Math.round((Math.atan2(dy, dx) / Math.PI * 4 + 8)) % 8];
  /** rules for one thing at one spot. plan = everything else. Returns { red: [], orange: [] }, each { t: words, by: where the rule comes from } */
  W.place = (plan, i, env, skip = new Set()) => {
    const red = [], orange = [], t = env.assets.types[i.type] || {}, no = (w, by) => red.push({ t: w, by }), hm = (w, by) => orange.push({ t: w, by }), B = env.site.boundary, herd = /cattle|goats/.test(i.type), o = herd ? [[i.x, i.y]] : R.outline(i), sm = herd ? o : R.samples(o, 2), other = W.items(plan).filter(q => q.id !== i.id && !skip.has(q.id) && !q.p);
    if (i.type === 'gate') { const pub = near(env.existing.roads, [i.x, i.y]); if (pub.d > 45) no(`No public road reaches this side. The nearest is ${Math.round(pub.d)} m away.`, 'photo'); if (C.inside(env.site.strip, i.x, i.y)) hm('The entrance is in the power line strip. Ask the power company first.', 'surveyed'); return { red, orange }; }
    if ((herd || t.loose ? sm : R.samples(R.outline(i, .5), 2)).some(q => !C.inside(B, ...q))) no('That is outside the surveyed boundary.', 'surveyed');
    if (!herd && !/tractor|pickup/.test(i.type) && sm.some(q => R.deep(env.site.strip, ...q, .5) || C.inside(env.site.strip, i.x, i.y))) no('Nothing may stand in the 30 m power line strip.', 'surveyed');
    if (t.in && !red.length) { const z = zoneAt(plan, i); if (!z || !t.in.includes(z.use)) hm(`${i.name} would be outside the paddocks here, with no fence to hold them.`, 'rule of thumb'); }
    if (!herd) { for (const q of other) if (!/cattle|goats/.test(q.type) && (q.type !== 'gate' || !t.loose) && (Math.hypot(q.x - i.x, q.y - i.y) < 80) && (R.hit(o, R.outline(q), .05) || !t.loose && !R.LOOSE.test(q.type) && q.type !== 'gate' && R.hit(R.outline(i, .6), R.outline(q), .05))) { no(R.hit(o, R.outline(q), .05) ? `That is on top of: ${q.name}.` : `Too tight against: ${q.name}. Leave a gap to walk through.`, 'plan'); break; }
      if (!red.length && !t.loose) { const q = other.find(q => !R.LOOSE.test(q.type) && Math.hypot(q.x - i.x, q.y - i.y) < 80 && R.hit(R.outline(i, 1.5), R.outline(q), .05)); if (q) hm(`Very close to: ${q.name}. There is just room to walk between them.`, 'plan'); }
       if (!t.loose || i.type === 'trough' || i.type === 'light') for (const r of [...plan.roads.filter(r => !r.auto), ...env.existing.roads]) if (sm.some(q => C.lineDist(r.p, ...q) < r.w / 2) || R.cross(ring(o), r.p).length) { if (t.loose || r.id === 'r-entry' || env.existing.roads.includes(r)) { no(`That blocks the ${r.name.toLowerCase()}.`, 'plan'); break; } hm(`The ${r.name.toLowerCase()} will go round it.`, 'plan'); }
      if (!/trough|light/.test(i.type)) { const g = R.outline(i, .3); for (const f of plan.fences) if (R.cross(ring(g), f.p).length) { no(`That cuts through the ${f.name.toLowerCase()}.`, 'plan'); break; } } }
    if (red.length || t.loose) return { red, orange };
    for (const g of env.assets.gaps) for (const [me, it] of [[g.a, g.b], [g.b, g.a]]) if (me.split('|').includes(i.type)) { const q = other.filter(q => it.split('|').includes(q.type)).map(q => ({ q, d: Math.min(...R.outline(q).map(v => C.edgeDist(o, ...v)), ...o.map(v => C.edgeDist(R.outline(q), ...v))) })).sort((a, b) => a.d - b.d)[0]; if (q && q.d < g.m) hm(`${Math.round(q.d)} m from ${q.q.name}. ${g.why}`, 'rule of thumb'); }
    const h = [...sm, [i.x, i.y]].map(q => env.height(...q)), [w, d] = AZ.sizeOf(i), s = (Math.max(...h) - Math.min(...h)) / Math.hypot(w, d) * 100; if (s > 8) hm(`The ground is steep here, about ${Math.round(s)}%. Building costs more.`, 'public data');
    for (const q of env.existing.homes) if (q.huts.some(u => R.hit(o, R.outline({ ...u, type: 'hut' }, 2), 0))) { hm('An existing home stands here today.', 'photo'); break; }
    if (!zoneAt(plan, i) || zoneAt(plan, i).use === 'woodland') { const n = env.trees.filter(q => C.inside(R.outline(i, 4), q[0], q[1])).length; if (n) hm(`About ${n} tree${n > 1 ? 's' : ''} would have to go.`, 'photo'); }
    return { red, orange };
  };
  /** the closest spot nearby where nothing is wrong: { x, y, d, dir } */
  W.nearest = (plan, i, env, max = 60, skip) => { for (let r = 1.5; r <= max; r += r < 12 ? 1.5 : 4) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = i.x + Math.cos(a) * r, y = i.y + Math.sin(a) * r; if (!W.place(plan, { ...i, x, y }, env, skip).red.length) return { x: r1(x), y: r1(y), d: Math.max(1, Math.round(r)), dir: side(Math.cos(a), Math.sin(a)) }; } return null; };
  /** rules for the outline of an area */
  W.placeZone = (plan, id, poly, env) => {
    const red = [], orange = [], no = (t, by) => red.push({ t, by }), s = R.samples(poly), was = plan.zones.find(z => z.id === id), all = ring(poly); for (let i = 1; i < all.length; i++) for (let j = i + 2; j < all.length; j++) if (!(i === 1 && j === all.length - 1) && R.cross([all[i - 1], all[i]], [all[j - 1], all[j]]).length) return { red: [{ t: 'The edges would cross each other.', by: 'plan' }], orange: [] };
    if (s.some(q => !C.inside(env.site.boundary, ...q) && C.edgeDist(env.site.boundary, ...q) > 1.5)) no('That goes over the surveyed boundary.', 'surveyed'); if (s.some(q => R.deep(env.site.strip, ...q, 2))) no('That goes into the 30 m power line strip.', 'surveyed');
    for (const z of plan.zones) if (z.id !== id && z.within !== id && R.hit(poly, z.poly, 1.5)) { if (holds(z, { ...was, poly })) { orange.push({ t: `This takes ${(C.area(poly) / 4046.86).toFixed(1)} acres from ${z.name}.`, by: 'plan' }); continue; } no(`That runs into ${z.name}.`, 'plan'); break; }
    for (const r of plan.roads) if (!r.auto) { const inn = p => R.samples(r.p, 3, true).filter(q => R.deep(p, ...q, 1.5)).length; if (inn(poly) > inn(was.poly) + 1) { no(`That covers the ${r.name.toLowerCase()}.`, 'plan'); break; } } const whole = poly.length === was.poly.length && poly.every((q, n) => Math.hypot(q[0] - was.poly[n][0] - poly[0][0] + was.poly[0][0], q[1] - was.poly[n][1] - poly[0][1] + was.poly[0][1]) < .1); if (!whole && !red.length) for (const i of W.items(plan)) if (!i.p && !R.LOOSE.test(i.type) && i.type !== 'gate') { const o = ring(R.outline(i, .5)); if (R.cross(o, all).length && !R.cross(o, ring(was.poly)).length) { no(`The edge would cut through: ${i.name}.`, 'plan'); break; } }
    if (C.area(poly) < 400) no('That is too small to be useful.', 'rule of thumb'); return { red, orange };
  };
  /** does a dragged corner want to stick to something? Returns { x, y, t: what it stuck to } */
  W.snap = (plan, id, x, y, lim, env, o = {}) => {
    const others = plan.zones.filter(z => z.id !== id), B = env.site.boundary, away = o.from && Math.hypot(x - o.from[0], y - o.from[1]) > 1.5, best = l => l.filter(q => q.d < lim && !(away && Math.hypot(q.x - o.from[0], q.y - o.from[1]) < 1.5)).sort((a, b) => a.d - b.d)[0], at = (q, t) => ({ x: q[0], y: q[1], t, d: Math.hypot(q[0] - x, q[1] - y) }), line = (p, t) => { const q = R.onto(p, x, y); return { x: q.x, y: q.y, t, d: q.d }; };
    const corner = best([...others.flatMap(z => z.poly.map(q => at(q, `corner of ${z.name}`))), ...B.map(q => at(q, 'surveyed corner'))]); if (corner) return corner;
    const lanes = plan.roads.filter(r => !r.auto).map(r => { const q = R.onto(r.p, x, y), k = (r.w / 2 + .6) / (q.d || 1); return at([q.x + (x - q.x) * k, q.y + (y - q.y) * k], `edge of the ${r.name.toLowerCase()}`); }), side = best([...lanes, ...others.map(z => line(ring(z.poly), `side of ${z.name}`)), line(ring(B), 'boundary'), line(ring(env.site.strip), 'power line strip')]); if (side) return side;
    if (o.prev) { const m = [(o.prev[0] + o.next[0]) / 2, (o.prev[1] + o.next[1]) / 2], r = C.dist(o.prev, o.next) / 2, d = Math.hypot(x - m[0], y - m[1]) || 1, q = at([m[0] + (x - m[0]) * r / d, m[1] + (y - m[1]) * r / d], 'square corner'); if (best([q]) && q.d < lim * .7) return q; }
    if (o.grid) { const q = at([Math.round(x / 50) * 50, Math.round(y / 50) * 50], 'grid point'); if (best([q])) return q; const gx = at([Math.round(x / 50) * 50, y], 'grid line'), gy = at([x, Math.round(y / 50) * 50], 'grid line'); return best([gx, gy]) || null; } return null;
  };
  /** how far a whole side should slide: t metres outwards along its normal n, stuck to whatever it nearly meets */
  W.snapSide = (plan, id, a, b, n, t, lim, env, o = {}) => {
    const L = C.dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = [], see = (q, w, extra = 0) => { const s = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1], v = (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1] + extra; if (s > -.15 * L && s < 1.15 * L) c.push({ t: v, w, d: Math.abs(v - t) }); };
    for (const z of plan.zones) if (z.id !== id) z.poly.forEach(q => see(q, `corner of ${z.name}`)); env.site.boundary.forEach(q => see(q, 'surveyed corner')); for (const f of [0, .5, 1]) { const p = [a[0] + (b[0] - a[0]) * f + n[0] * t, a[1] + (b[1] - a[1]) * f + n[1] * t], s = W.snap(plan, id, ...p, lim, env, o); if (s && !/corner|grid/.test(s.t)) { const v = (s.x - a[0]) * n[0] + (s.y - a[1]) * n[1]; c.push({ t: v, w: s.t, d: Math.abs(v - t) }); } }
    const q = c.filter(q => q.d < lim && !(Math.abs(t) > 1.5 && Math.abs(q.t) < 1.5)).sort((p, q) => p.d - q.d)[0];   // never stick to where it started
    return q ? { t: q.t, w: q.w } : { t: Math.round(t * 2) / 2, w: null };
  };
  /** where a gate lands when someone slides it along its fence */
  W.slide = (f, x, y) => { let o = R.onto(f.p, x, y); const L = f.p, a = L[o.i - 1], b = L[o.i], l = C.dist(a, b), m = Math.min(2.6, l / 2), t = Math.max(m, Math.min(l - m, C.dist(a, [o.x, o.y]))); return { x: r1(a[0] + (b[0] - a[0]) * t / l), y: r1(a[1] + (b[1] - a[1]) * t / l), rot: o.a, tight: l < 5 }; };
  /** may a gate stand here on its fence? */
  W.placeGate = (plan, fid, n, x, y, env) => { const red = [], f = plan.fences.find(f => f.id === fid); if (C.inside(env.site.strip, x, y)) red.push({ t: 'A gate here would open into the power line strip.', by: 'surveyed' }); if (f.gates.some((g, k) => k !== n && !(f.autoGates || []).includes(k) && C.dist(g, [x, y]) < 5)) red.push({ t: 'Another gate is already here.', by: 'plan' }); const hit = W.items(plan).find(i => !i.p && !R.LOOSE.test(i.type) && i.type !== 'gate' && C.inside(R.outline(i, 3.5), x, y)); if (hit) red.push({ t: `That gate would open into: ${hit.name}.`, by: 'plan' }); return { red, orange: [] }; };
  /** what is different, one short line each */
  W.words = (b, d) => { const all = new Map(W.items(b).map(q => [q.id, q])), P = W.apply(b, d), zone = q => P.zones.find(z => C.inside(z.poly, q.x, q.y))?.name, o = []; for (const id in d.items) { const q = all.get(id), m = d.items[id]; if (!q || d.gone.includes(id)) continue; if (m.p) { o.push(`${q.name} moved`); continue; } const l = Math.round(C.dist([q.x, q.y], [m.x, m.y])), z = zone(m); o.push(l ? `${q.name} moved ${l} m${z ? `, now in ${z}` : ''}` : `${q.name} turned`); } for (const id in d.zones) o.push(`${b.zones.find(z => z.id === id).name} reshaped`); for (const id in d.gates) o.push(`${b.fences.find(f => f.id === id.split(':')[0]).name.replace(/ fence$/, '')} gate moved`); for (const a of d.add) o.push(`${a.name} added${zone(a) ? ` in ${zone(a)}` : ''}`); for (const id of d.gone) o.push(`${all.get(id).name} removed`); return o; };
  /** what went wrong while working out the rest of the plan: things no route reaches, and fences through buildings */
  W.faults = (p, env) => [...p.auto.stuck.map(s => ({ key: s.id + s.what, t: p.roads.some(r => r.id === s.id) ? `The ${s.name.toLowerCase()} cannot get round it here.` : `There is no way to bring ${s.what === 'road' ? 'a track' : s.what === 'power' ? 'electricity' : 'water'} to: ${s.name}.` })), ...R.fences(p, env.site, env.existing).filter(t => !/from any road/.test(t)).map(t => ({ key: t, t: t + '.' })), ...p.roads.filter(r => r.auto).flatMap(r => { const l = R.samples(r.p, 1, true), i = W.items(p).find(i => !i.p && !R.LOOSE.test(i.type) && i.type !== 'gate' && r.id !== 'auto-' + i.id && l.some(q => C.inside(R.outline(i, 1.1), ...q))); return i ? [{ key: r.id + i.id, t: `The track there would run into: ${i.name}.` }] : []; })];
  /** every broken rule in a finished plan, for the build and for checking what people send */
  W.audit = (p, d, env) => { const o = [], I = W.items(p); for (const i of I) if (d.items[i.id] && !i.p || d.add.some(a => a.id === i.id)) for (const r of W.place(p, i, env).red) o.push(`${i.name}: ${r.t}`); for (const id in d.zones) for (const r of W.placeZone(p, id, d.zones[id], env).red) o.push(`${p.zones.find(z => z.id === id).name}: ${r.t}`); o.push(...W.faults(p, env).map(f => f.t)); return o; };
})(typeof window !== 'undefined' ? window : globalThis);
