/* Joins the parts together: opens the data, builds the scene, and reacts to every setting. */
(function (AZ) {
  const T = THREE, C = AZ.calc, S = AZ.S, E = AZ.engine, G = AZ.ground, V = AZ.view, $ = AZ.$; AZ.yield = 1;
  const pause = () => new Promise(r => setTimeout(r, 20)), img = b => createImageBitmap(new Blob([b]));

  /** make the data ready for every page. d = { json, files } from the unlocked bundle */
  let D; AZ.prepare = d => {
    D = d; const j = AZ.json = d.json, u16 = b => new Uint16Array(b.slice().buffer); Object.assign(AZ, { site: j.site, existing: j.existing, uses: j.uses, crops: j.crops, rates: j.rates }); AZ.assets = j.assets; AZ.base = j.plans.map(p => C.assemble(p, j.packs)); AZ.Hs = { survey: C.heights(u16(d.files['height-survey']), j.site.half, 10), satellite: C.heights(u16(d.files['height-satellite']), j.site.half, 10) };
    const t = new Int16Array(d.files.trees.slice().buffer); AZ.trees = []; for (let i = 0; i < t.length; i += 3) AZ.trees.push([t[i] / 10, t[i + 1] / 10, t[i + 2] / 10]); AZ.ctx = { boundary: j.site.boundary, climate: j.site.climate, crops: j.crops, rates: j.rates, trees: AZ.trees };
    const saved = AZ.store.get('settings', {}); for (const k in saved) if (k in S && typeof saved[k] === typeof S[k]) S[k] = saved[k]; if (!/^#v=/.test(location.hash)) { const f = AZ.looks.first(); if (f) Object.assign(S, AZ.S0, f.S); } S.spread = +S.spread || 0; AZ.heightSource();
    AZ.env = { site: j.site, existing: j.existing, assets: j.assets, trees: AZ.trees, height: AZ.Hs.survey }; AZ.ideas.start(); AZ.plans = AZ.base.map(p => AZ.wire.arrange(p, AZ.ideas.on(p.id), AZ.env));
  };
  /** swap in a rearranged plan and rebuild what is on screen */
  AZ.replan = p => { const i = AZ.plans.findIndex(q => q.id === p.id); p.rev = (AZ.plans[i].rev || 0) + 1; AZ.plans[i] = p; if (!AZ.ready || AZ.plan.id !== p.id) { delete AZ.worlds?.[p.id]; return; } AZ.salvage(AZ.worlds[p.id]); dropWorld(p.id); AZ.plan = p; if (AZ.terrace(AZ.swipe.on ? [p.id, AZ.swipe.other] : [p.id])) reland(); AZ.world = AZ.need(p.id); AZ.discard(); after(); };
  /** build the 3D scene, the first time the map is opened. tick(share, words) moves the loading bar */
  AZ.open = async tick => {
    const d = D, step = async (n, t) => { tick(n, t); await pause(); }; await step(.2, 'Reading the survey'); const link = /^#v=(.+)/.exec(location.hash), sh = link && AZ.readShare(link[1]); if (sh) { Object.assign(S, sh.S); AZ.over = sh.o; AZ.heightSource(); }
    const [photo, around, water] = await Promise.all([img(d.files.photo), img(d.files.around), img(d.files.water)]);
    await step(.35, 'Shaping the land'); const first = AZ.plans.find(p => p.id === (sh?.p || AZ.store.get('plan'))) || AZ.plans.find(p => p.zones.length) || AZ.plans[0]; AZ.terrace([first.id]); E.start(); E.light(); G.start(photo, around, water); await step(.5, 'Marking the boundary'); AZ.makeSite(); V.start(); V.siteLabels();
     AZ.plan = first; await step(.65, 'Planting trees and crops'); AZ.carpet = new AZ.Carpet(E.r && S.quality === 'fast' ? { tall: 900, low: 2200, grass: 3500 } : { tall: 3200, low: 8000, grass: 9000 }); AZ.carpet.g.visible = false; E.scene.add(AZ.carpet.g);
    AZ.need(first.id); await step(.85, 'Opening the gate'); AZ.startUI(); AZ.usePlan(first.id, true); AZ.ready = true; if (sh) V.set(Object.fromEntries(['th', 'ph', 'x', 'y', 'z', 'span'].map((k, i) => [k, sh.v[i]]))); else { V.set(V.frame(AZ.site.boundary, -.25, .78, 1.6)); const f = AZ.looks.first(); if (f) AZ.looks.look(f, 2200); else V.view('iso', 2200); } await step(1, 'Ready');
  };
  AZ.heightSource = () => { AZ.shift = null; AZ.H = AZ.Hs[S.height] || AZ.Hs.survey; AZ.regrade(); };

  // ---------- plans ----------
  AZ.need = id => AZ.worlds[id] || AZ.makeWorld(AZ.plans.find(p => p.id === id));
  AZ.show = id => { for (const k in AZ.worlds) AZ.worlds[k].groups.visible = k === id; const W = AZ.worlds[id]; if (W) G.use(W); };
  AZ.usePlan = (id, first) => { if (!first && AZ.world?.id === id) return; if (!first) { AZ.over = {}; if (AZ.world && AZ.world.plan.zones.length) dropWorld(AZ.world.id); } AZ.sel = null; $('#card').hidden = true; V.mark(null); if (AZ.terrace(AZ.swipe.on && id !== AZ.swipe.other ? [id, AZ.swipe.other] : [id])) reland(); AZ.world = AZ.need(id); AZ.plan = AZ.world.plan; AZ.store.set('plan', id); if (AZ.swipe.on && id === AZ.swipe.other) AZ.setSwipe(false); after(); };
  function after() { AZ.show(AZ.plan.id); AZ.apply(AZ.world); V.worldLabels(AZ.world); AZ.refresh(); AZ.drawNotes(); G.stale('s-use'); G.sheet(AZ.world); G.cutout(); if (AZ.carpet) AZ.carpet.at = null; V.lod(true); V.walk.dirty = true; E.redraw(); }
  function dropWorld(id) { const W = AZ.worlds[id]; if (!W) return; E.scene.remove(W.groups); AZ.free(W.groups); if (W.map && !G.spare) G.spare = { canvas: W.canvas, map: W.map }; else W.map?.dispose(); delete AZ.worlds[id]; }
  /** build the current plan again, after trying a different crop */
  AZ.rebuild = () => { const s = AZ.sel; dropWorld(AZ.plan.id); AZ.world = AZ.need(AZ.plan.id); after(); if (s) AZ.select(AZ.world.things.find(t => t.kind === s.kind && t.data.id === s.data.id && t.data.name === s.data.name) || null); };
  function reland() { if (AZ.shift && AZ.siteG) { G.reshape(); if (!AZ.shift.none) for (const k in AZ.siteG) if (!/around|powerFar/.test(k)) AZ.follow(AZ.siteG[k]); if (!AZ.shift.none) AZ.settleSpare(); G.stale('s-use'); AZ.shift = null; for (const k in AZ.worlds) dropWorld(k); if (AZ.swipe.on) AZ.need(AZ.swipe.other); return; }
    AZ.discard(); G.shape(); G.paintAround(); for (const k in AZ.siteG) { E.scene.remove(AZ.siteG[k]); AZ.free(AZ.siteG[k]); } AZ.makeSite(); G.stale(); for (const k in AZ.worlds) dropWorld(k); if (AZ.swipe.on) AZ.need(AZ.swipe.other); }
  /** the swipe view shows two plans on one ground, so both sets of buildings need their terraces */
  AZ.reterrace = () => { if (AZ.terrace(AZ.swipe.on ? [AZ.plan.id, AZ.swipe.other] : [AZ.plan.id])) AZ.rebuildAll(); };
  AZ.rebuildAll = () => { const s = AZ.sel; AZ.select(null); reland(); E.light(); V.sky(); AZ.world = AZ.need(AZ.plan.id); after(); if (s) AZ.select(AZ.world.things.find(t => t.kind === s.kind && t.data.id === s.data.id) || null); };
  AZ.extraOn = (W, id) => AZ.over.$extras?.[id] ?? W.plan.extras.find(e => e.id === id)?.on ?? false;
  /** show or hide each layer */
  AZ.apply = W => {
    if (!W) return; for (const k in W.layers) W.layers[k].visible = k === 'deep' ? S.deep && !AZ.walking : (k === 'water' || k === 'cables') && AZ.arr?.on ? true : k === 'crops' ? S.crops && S.ground === 'natural' && (!AZ.walking || AZ.aloft) : S[k] !== false;
    for (const k of ['buildings', 'animals', 'trees', 'cables']) for (const g of W.layers[k]?.children || []) { const s = g.userData.set; g.visible = !s || s === 'base' || (s === 'out' ? S.around : AZ.extraOn(W, s.slice(2))); }
    for (const k in AZ.siteG) AZ.siteG[k].visible = k === 'powerFar' ? S.power && S.around : k === 'aroundFar' ? S.around && !!AZ.walking : S[k]; const see = S.deep && !AZ.walking; for (const m of [G.core, G.skirt]) if (m.material.transparent !== see) { m.material.transparent = see; m.material.opacity = see ? .5 : 1; m.material.depthWrite = !see; m.material.needsUpdate = true; } G.outer.material.opacity = see ? .4 : 1; G.outer.material.depthWrite = !see;
    AZ.siteG.boundary.children.forEach((m, i) => { if (i) m.visible = !AZ.walking; }); G.cutout(); E.reshadow?.();
  };

  // ---------- one place that reacts to every setting ----------
  AZ.set = (k, v, force) => {
    if (S[k] === v && !force) return; S[k] = v; const keep = {}; for (const q in S) if (S[q] !== AZ.S0[q]) keep[q] = S[q]; AZ.store.set('settings', keep);
    if (k === 'ground' || k === 'roads') { for (const w of Object.values(AZ.worlds)) G.paint(w, S.ground); for (const w of Object.values(AZ.worlds)) AZ.apply(w); if (AZ.carpet) AZ.carpet.at = null; V.lod(true); } else if (k === 'month') { G.paintAround(); for (const q in AZ.worlds) dropWorld(q); if (AZ.swipe.on) AZ.need(AZ.swipe.other); AZ.world = AZ.need(AZ.plan.id); E.light(); V.sky(); const s = AZ.sel; after(); if (s) AZ.select(AZ.world.things.find(t => t.kind === s.kind && t.data.id === s.data.id) || null); }
    else if (k === 'hour' || k === 'shadows') { E.light(); V.sky(); V.lod(true); } else if (k === 'tall' || k === 'height') { AZ.heightSource(); AZ.rebuildAll(); } else if (k === 'unit') { AZ.refresh(); if (AZ.sel) AZ.select(AZ.sel); } else if (k === 'quality') { E.quality(); if (AZ.carpet) AZ.carpet.at = null; V.lod(true); } else if (k.startsWith('s-') || k === 'spread') G.sheet(AZ.world);
    else { for (const w of Object.values(AZ.worlds)) AZ.apply(w); if (k === 'crops' && v && S.ground !== 'natural') AZ.say('Crops show on the Natural ground.'); if (k === 'lots') AZ.refresh(); if (k === 'strip' && v) AZ.say('Nothing may be built in this strip.'); if (k === 'deep' && v) AZ.say('The land is see-through now. Neither borehole has been drilled; depths are the survey\'s suggestions.', 7000); }
    AZ.tell('set', k); document.querySelectorAll(`#c-${k}`).forEach(i => { i.checked = v; }); document.querySelectorAll(`[data-seg="${k}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); if (k === 'month') $('#month').value = v; AZ.legend(); E.redraw();
  };
  /** change many settings at once, rebuilding the picture only once */
  AZ.setMany = t => {
    const d = Object.keys(AZ.S0).filter(k => k in t && typeof t[k] === typeof S[k] && t[k] !== S[k]); if (!d.length) return; if (!d.some(k => /^(ground|roads|month|tall|height|quality|hour|unit)$/.test(k))) { d.forEach(k => AZ.set(k, t[k])); return; }
    for (const k of d) S[k] = t[k]; const keep = {}; for (const q in S) if (S[q] !== AZ.S0[q]) keep[q] = S[q]; AZ.store.set('settings', keep); AZ.heightSource(); if (d.includes('quality')) E.quality(); AZ.rebuildAll(); AZ.marks(); d.forEach(k => AZ.tell('set', k)); E.redraw();
  };
  AZ.lock = () => { AZ.store.drop('key'); history.replaceState(null, '', location.pathname); location.reload(); };
})(window.AZ);
