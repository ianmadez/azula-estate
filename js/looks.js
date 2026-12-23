/* My views: named ways of looking at the map. Settings and camera only, never the plan itself. Saved on this device. */
(function (AZ) {
  const $ = AZ.$, el = AZ.el, S = AZ.S, L = AZ.looks = {}, CAM = ['th', 'ph', 'x', 'y', 'z', 'span'], V = () => AZ.view, clean = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 40);
  const READY = [{ id: 'r-show', name: 'Showpiece', S: {}, view: 'iso' }, { id: 'r-plan', name: 'Planning', S: { ground: 'coded', grid: true, sizes: true }, view: 'top' }, { id: 'r-run', name: 'Water and power', S: { water: true, cables: true }, view: 'iso' }];
  const good = l => { if (!l || typeof l !== 'object' || !l.id) return null; const s = {}; for (const k in l.S || {}) if (k in AZ.S0 && typeof l.S[k] === typeof AZ.S0[k]) s[k] = l.S[k]; return { id: String(l.id), name: clean(l.name) || 'My view', S: s, v: Array.isArray(l.v) && l.v.length === 6 && l.v.every(Number.isFinite) ? l.v : null, persp: !!l.persp }; };
  let mine = (AZ.store.get('looks', []) || []).map(good).filter(Boolean), on = null, naming = null; const all = () => [...mine, ...READY], keep = () => AZ.store.set('looks', mine);
  const now = () => { const d = {}; for (const k in S) if (k in AZ.S0 && S[k] !== AZ.S0[k]) d[k] = S[k]; const c = AZ.walking ? V().walk.keep || V().state() : V().state(); return { S: d, v: CAM.map(k => +c[k].toFixed(3)), persp: AZ.engine.cam === AZ.engine.persp }; };
  L.first = () => all().find(l => l.id === AZ.store.get('look-first')) || null;
  /** point the camera the way a saved view had it */
  L.look = (l, ms = 900) => { V().persp(!!l.persp); if (l.v) V().go(Object.fromEntries(CAM.map((k, i) => [k, l.v[i]])), ms); else V().view(l.view, ms); };
  L.use = l => { if (AZ.walking) V().setWalk(false); if (V().touring()) V().tour(false); AZ.setMany({ ...AZ.S0, quality: S.quality, unit: S.unit, ...l.S }); L.look(l); on = l.id; draw(); };
  L.save = () => { if (mine.length >= 20) return AZ.say('That is 20 views. Delete one first.'); const l = { id: 'v' + Date.now().toString(36), name: `View ${mine.length + 1}`, ...now() }; mine.push(l); on = naming = l.id; keep(); draw(); AZ.say('View saved. Give it a name.'); };
  function draw() {
    $('#looks').replaceChildren(...all().map(l => { const own = mine.includes(l), first = AZ.store.get('look-first') === l.id, b = (text, f) => el('button', { text, onclick: f });
      if (naming === l.id) { const i = el('input', { value: l.name, maxlength: 40, 'aria-label': 'Name of this view' }), done = () => { if (naming !== l.id) return; naming = null; l.name = clean(i.value) || l.name; keep(); draw(); }; i.onblur = done; i.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); done(); } }; setTimeout(() => { i.focus(); i.select(); }, 0); return el('li', { class: 'on' }, i); }
      return el('li', { class: on === l.id ? 'on' : '' }, el('button', { class: 'go', onclick: () => L.use(l) }, el('span', { text: l.name }), el('small', { text: first ? 'opens first' : own ? '' : 'ready-made' })), ...(on !== l.id ? [] : [el('div', { class: 'btns' }, b(first ? 'Stop opening first' : 'Open with this', () => { AZ.store.set('look-first', first ? null : l.id); draw(); }), ...(own ? [b('Update', () => { Object.assign(l, now()); keep(); AZ.say(`"${l.name}" now matches what you see.`); }), b('Rename', () => { naming = l.id; draw(); }), b('Delete', e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Really delete?'; return; } mine = mine.filter(q => q !== l); if (first) AZ.store.set('look-first', null); on = null; keep(); draw(); })] : []))])); }));
  }
  L.start = () => { const f = L.first(); if (f && !/^#v=/.test(location.hash)) on = f.id; $('#look-save').onclick = L.save; draw(); };
})(window.AZ);
