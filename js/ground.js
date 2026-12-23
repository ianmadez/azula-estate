/* The land itself: one shaped surface, with everything flat (soil, crops, roads, shade) painted onto it. */
(function (AZ) {
  const T = THREE, C = AZ.calc, G = AZ.ground = { sheets: {}, uni: { uDetail: { value: null }, uMask: { value: null }, uCut: { value: 0 }, uPale: { value: .86 }, uFade: { value: new T.Vector2(430, 1080) }, uNear: { value: 1 }, uClose: { value: 0 } } };
  // the plot stays vivid while the land around it turns pale, like a printed survey sheet
  const PALE = `vec2 pUv = vec2( vW.x / 960.0 + 0.5, 0.5 - vW.z / 960.0 ); float pNear = max( abs( vW.x ), abs( vW.z ) ) > 478.0 ? 0.0 : texture2D( uMask, pUv ).g; diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), diffuseColor.rgb, 0.55 ) * 0.35 + vec3( 0.58, 0.62, 0.54 ), uPale * ( 1.0 - pNear ) );\n`;
  /** the same pale treatment for trees outside the plot */
  G.paleTrees = m => { m.onBeforeCompile = s => { s.uniforms.uMask = G.uni.uMask; s.uniforms.uPale = G.uni.uPale; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 pW = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n pW = instanceMatrix * pW;\n#endif\n vW = ( modelMatrix * pW ).xyz;'); s.fragmentShader = 'varying vec3 vW; uniform sampler2D uMask; uniform float uPale;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + PALE).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; m.userData.leafy = true; return m; };
  /** leaves and grass are lit the same from both sides */
  G.leafy = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; m.userData.leafy = true; return m; };
  const HEAD = 'varying vec3 vW;\n', FRAG = HEAD + 'uniform sampler2D uDetail; uniform sampler2D uMask; uniform float uCut; uniform float uNear; uniform float uPale; uniform float uClose; uniform vec2 uFade;\n';
  function land(o) {                                               // adds close-up grain, the cut-out edge and the fade into white
    const m = new T.MeshLambertMaterial(o); m.onBeforeCompile = s => { Object.assign(s.uniforms, G.uni); s.vertexShader = HEAD + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      s.fragmentShader = FRAG + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 if ( uCut > 0.5 && ( max( abs( vW.x ), abs( vW.z ) ) > 480.0 || texture2D( uMask, vec2( vW.x / 960.0 + 0.5, 0.5 - vW.z / 960.0 ) ).r < 0.5 ) ) discard;
 float dNear = texture2D( uDetail, vW.xz / 3.3 ).r; float dFar = texture2D( uDetail, vW.zx / 41.0 ).r;
 float close = uNear * max( uClose, 1.0 - smoothstep( 12.0, 150.0, length( vW - cameraPosition ) ) );
 diffuseColor.rgb *= mix( 1.0, 0.45 + dNear * 1.1, close ) * ( 0.8 + dFar * 0.4 );
 ${PALE}`).replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), smoothstep( uFade.x, uFade.y, length( vW.xz ) ) );'); }; return m;
  }
  const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const texOf = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  G.start = (photo, around, water) => {
    G.photo = photo; G.aroundImg = around; G.uni.uDetail.value = AZ.tex('detail'); G.n = AZ.S.quality === 'best' ? 3072 : 2048; G.k = G.n / 960;
    const m = canvas(1024), x = m.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.lineJoin = 'round'; for (let w = 110; w > 0; w -= 3) { path(x, AZ.site.boundary, 1024 / 960); x.lineWidth = w * 2 * 1024 / 960; x.strokeStyle = `rgb(0,${Math.round(255 * (1 - w / 110) ** .8)},0)`; x.stroke(); } x.fillStyle = '#ffff00'; path(x, AZ.site.boundary, 1024 / 960); x.fill(); const mt = new T.CanvasTexture(m); mt.colorSpace = T.NoColorSpace; G.uni.uMask.value = mt;
    G.core = new T.Mesh(new T.BufferGeometry(), land({ map: null })); G.core.receiveShadow = true; G.outer = new T.Mesh(new T.BufferGeometry(), land({ transparent: true })); G.outer.receiveShadow = false; G.outer.renderOrder = -2; G.skirt = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ map: AZ.tex('earth'), vertexColors: true, side: T.DoubleSide }));
    AZ.engine.scene.add(G.core, G.outer, G.skirt); G.shape(); G.paintAround(); G.waterImg = water;
  };
  const path = (x, p, k, close = true) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + 480) * k, (480 - b) * k)); if (close) x.closePath(); };
  function grid(x0, x1, y0, y1, st, skip, hy) {
    const w = Math.round((x1 - x0) / st), h = Math.round((y1 - y0) / st), p = new Float32Array((w + 1) * (h + 1) * 3), n = new Float32Array(p.length), u = new Float32Array((w + 1) * (h + 1) * 2), ix = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = x0 + i * st, b = y1 - j * st, k = j * (w + 1) + i, e = Math.max(4, st / 2); p.set([a, (hy || AZ.Y)(a, b), -b], k * 3); const dx = (AZ.Y(a + e, b) - AZ.Y(a - e, b)) / (2 * e), dy = (AZ.Y(a, b + e) - AZ.Y(a, b - e)) / (2 * e), l = Math.hypot(dx, 1, dy); n.set([-dx / l, 1 / l, dy / l], k * 3); u.set([(a - x0) / (x1 - x0), (b - y0) / (y1 - y0)], k * 2); if (i < w && j < h && !(skip && skip(a, b))) ix.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  /** rebuild the surface after the height source or height scale changes */
  G.shape = () => {
    const edge = (a, b) => { if (Math.abs(a) < 480 && Math.abs(b) < 480) return AZ.Y(a, b); const v = Math.abs(a) >= 480, t = v ? b : a, k = Math.floor(t / 30) * 30, f = (t - k) / 30, q = s => v ? AZ.Y(a, s) : AZ.Y(s, b); return q(k) * (1 - f) + q(k + 30) * f; };   // match the coarser land outside, so there is no gap
    G.core.geometry.dispose(); G.core.geometry = grid(-480, 480, -480, 480, 4, null, edge); G.outer.geometry.dispose(); G.outer.geometry = grid(-1980, 1980, -1980, 1980, 30, (a, b) => a >= -480 && a < 480 && b <= 480 && b > -480); skirt();
    G.sheetGeo?.dispose(); G.sheetGeo = grid(-384, 366, -390, 390, 10); for (const k in G.sheets) G.sheets[k].geometry = G.sheetGeo;
  };
  /** a building moved: reshape only the ground around it */
  G.reshape = () => {
    const s = AZ.shift; if (s.none) return; const g = G.core.geometry, p = g.attributes.position, n = g.attributes.normal, a = p.array; for (let i = 0; i < a.length; i += 3) { const x = a[i], y = -a[i + 2]; if (x < s.x0 - 4 || x > s.x1 + 4 || y < s.y0 - 4 || y > s.y1 + 4) continue; a[i + 1] += s.by(x, y); const dx = (AZ.Y(x + 4, y) - AZ.Y(x - 4, y)) / 8, dy = (AZ.Y(x, y + 4) - AZ.Y(x, y - 4)) / 8, l = Math.hypot(dx, 1, dy); n.array.set([-dx / l, 1 / l, dy / l], i); } p.needsUpdate = n.needsUpdate = true; skirt(); AZ.follow({ traverse: f => f({ geometry: G.sheetGeo }) });
  };
  /** the cut edge of the land, seen when the neighbours are hidden */
  const skirt = () => {
    const B = [...AZ.site.boundary, AZ.site.boundary[0]], q = { p: [], u: [], c: [], i: [] }, LV = [[0, '#6d5a3a'], [.6, '#8c5a38'], [2.5, '#a8623a'], [7, '#b98d64'], [15, '#a59a8a']]; let run = 0; G.floor = Math.min(...B.map(b => AZ.Y(...b))) - 15;
    B.slice(1).forEach((b, s) => { const a = B[s], n = Math.ceil(C.dist(a, b) / 6), L = C.dist(a, b); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, top = AZ.Y(x, y) + .02, k = q.p.length / 3; LV.forEach(([d, c], j) => { const Y = j === LV.length - 1 ? G.floor : top - d - (j ? AZ.hash(Math.round(x), j) * .5 : 0), col = new T.Color(c); q.p.push(x, Y, -y); q.u.push((run + L * i / n) / 14, Y / 7); q.c.push(col.r, col.g, col.b); if (i && j) { const m = LV.length; q.i.push(k + j - 1, k + j, k + j - m, k + j - 1, k + j - m, k + j - m - 1); } }); } run += L; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); g.setIndex(q.i); g.computeVertexNormals(); G.skirt.geometry.dispose(); G.skirt.geometry = g;
  };
  G.paintAround = () => {
    const n = 2048, c = canvas(n), x = c.getContext('2d'), k = n / 3960, P = p => [(p[0] + 1980) * k, (1980 - p[1]) * k], s = G.aroundImg.width / 4200; x.drawImage(G.aroundImg, 120 * s, 120 * s, 3960 * s, 3960 * s, 0, 0, n, n); dryTint(x, n, .8);
    const W = { rail: 5, residential: 6, tertiary: 9, unclassified: 6, service: 4, track: 3, construction: 6 }; x.lineCap = x.lineJoin = 'round'; for (const r of AZ.site.osm.roads) { x.strokeStyle = r.k === 'rail' ? '#6b6660' : r.k === 'tertiary' ? '#8d877c' : '#b5926a'; x.lineWidth = Math.max(1.4, (W[r.k] || 4) * k); x.globalAlpha = .85; x.beginPath(); r.p.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(p))); x.stroke(); } x.globalAlpha = 1;
    G.outer.material.map?.dispose(); G.outer.material.map = texOf(c); G.outer.material.needsUpdate = true;
  };
  /** how dry the land looks: 0 in the rains, 1 in September */
  G.dry = () => [.05, 0, .1, .28, .5, .68, .82, .94, 1, .85, .4, .12][AZ.S.month];
  function dryTint(x, n, k = 1) { const d = G.dry() * k; if (d < .03) return; x.save(); x.globalCompositeOperation = 'color'; x.globalAlpha = d * .62; x.fillStyle = '#b3935a'; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'screen'; x.globalAlpha = d * .16; x.fillStyle = '#d8b77e'; x.fillRect(0, 0, n, n); x.restore(); }

  const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const tile = (n, f) => { const c = canvas(n), x = c.getContext('2d'); f(x, n); return c; };
  function soil(x, n, c, k = 5000) { x.fillStyle = c; x.fillRect(0, 0, n, n); for (let i = 0; i < k; i++) { const v = AZ.rnd() < .55; x.fillStyle = v ? `rgba(40,20,8,${AZ.rnd() * .16})` : `rgba(255,232,196,${AZ.rnd() * .13})`; const s = 1 + AZ.rnd() * 3; x.fillRect(AZ.rnd() * n, AZ.rnd() * n, s, s); } }
  function lawn(x, n, c, k = 5200) { x.fillStyle = c; x.fillRect(0, 0, n, n); for (let i = 0; i < k; i++) { x.fillStyle = `rgba(${AZ.rnd() < .5 ? '28,44,12' : '236,232,160'},${AZ.rnd() * .16})`; const s = 1 + AZ.rnd() * 4; x.beginPath(); x.ellipse(AZ.rnd() * n, AZ.rnd() * n, s, s * .6, AZ.rnd() * 3, 0, 7); x.fill(); } }
  const tiles = new Map(), kept = (f, c, k) => { const q = f.name + c + k; if (!tiles.has(q)) { if (tiles.size > 30) tiles.clear(); AZ.reseed(9 + tiles.size); tiles.set(q, tile(512, (x, n) => f(x, n, c, k))); } return tiles.get(q); }, lawnT = (c, k) => kept(lawn, c, k), soilT = (c, k) => kept(soil, c, k);
  let blob; const shadeDot = () => { if (!blob) { blob = canvas(64); const x = blob.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(22,24,8,.46)'); g.addColorStop(.55, 'rgba(22,24,8,.26)'); g.addColorStop(1, 'rgba(22,24,8,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } return blob; };
  /** paint one plan: photo underneath, then land uses, roads, and soft shade under trees and buildings */
  G.paint = (W, mode) => {
    const n = G.n, k = G.k, plan = W.plan, zones = plan.zones, code = mode === 'coded', d = G.dry(), site = AZ.site; if (!W.canvas) { Object.assign(W, G.spare || { canvas: canvas(n) }); G.spare = null; if (W.canvas.width !== n) { W.map?.dispose(); W.map = null; W.canvas = canvas(n); } }
    const x = W.canvas.getContext('2d'), key = JSON.stringify([mode, n, AZ.S.month, zones.map(z => [z.id, z.use, z.poly, z.rowAngle, C.cropOf(z, AZ.over), AZ.over[z.id]])]); if (G.fieldsKey !== key) { fields(W, mode, n, k, d); G.fieldsKey = key; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(G.fields, 0, 0); AZ.reseed(10);
    if (mode !== 'photo' && zones.length && plan.yards?.length) { x.save(); path(x, site.boundary, k); x.clip(); for (const y of plan.yards || []) { path(x, y.poly, k); x.fillStyle = code ? AZ.uses[y.use].color : x.createPattern(y.use === 'home' ? lawnT(mix('#7a9a50', '#949a55', d * .4), 3000) : soilT(y.use === 'housing' ? '#b99a6d' : '#c1a27c'), 'repeat'); x.fill(); if (code) { x.strokeStyle = '#fff'; x.lineWidth = 1.2 * k; x.stroke(); } } x.restore(); }
    if (mode !== 'photo') { x.save(); x.lineCap = x.lineJoin = 'round'; const R = zones.length ? [...AZ.existing.roads, ...plan.roads] : []; if (AZ.S.roads) for (const [w, col, a] of code ? [[1, '#fff', 1]] : [[1.55, '#8f7a4e', .35], [1.15, '#a5764b', .75], [1, '#bd8f62', 1]]) for (const r of R) { path(x, r.p, k, false); x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = r.w * w * k; x.stroke(); }
      if (AZ.S.roads && !code) for (const r of R) for (const s of [-1, 1]) { x.beginPath(); r.p.forEach((p, i) => { const q = r.p[Math.min(i + 1, r.p.length - 1)], o = r.p[Math.max(i - 1, 0)], l = C.dist(o, q) || 1, nx = -(q[1] - o[1]) / l * .75 * s, ny = (q[0] - o[0]) / l * .75 * s; x[i ? 'lineTo' : 'moveTo']((p[0] + nx + 480) * k, (480 - p[1] - ny) * k); }); x.globalAlpha = .5; x.strokeStyle = '#dcb88a'; x.lineWidth = .55 * k; x.stroke(); } x.restore(); }
    if (!code && mode !== 'photo') {                             // soft contact shade, baked in so it costs nothing while moving
      for (const o of W.shade) { if (o.set && !AZ.extraOn(W, o.set)) continue; const X = (o.x + 480) * k, Y = (480 - o.y) * k; if (o.r) { const r = o.r * k; x.drawImage(shadeDot(), X - r, Y - r, r * 2, r * 2); } else { x.save(); x.translate(X, Y); x.rotate(-(o.rot || 0) * Math.PI / 180); for (let i = 4; i > 0; i--) { const e = i * .55 * k; x.fillStyle = 'rgba(24,20,10,.12)'; x.beginPath(); x.roundRect(-o.w * k / 2 - e, -o.d * k / 2 - e, o.w * k + e * 2, o.d * k + e * 2, e); x.fill(); } x.restore(); } }
    }
    W.map ||= texOf(W.canvas); W.map.needsUpdate = true; AZ.tell('painted'); return W.map;
  };
  /** the part of the picture that only changes when a block, a crop or the season does */
  function fields(W, mode, n, k, d) {
    const c = G.fields?.width === n ? G.fields : G.fields = canvas(n), x = c.getContext('2d'), site = AZ.site; AZ.reseed(9); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(G.photo, 0, 0, n, n); dryTint(x, n);
    const plan = W.plan, zones = plan.zones, code = mode === 'coded';
    if (mode !== 'photo' && zones.length) {
      x.save(); path(x, site.boundary, k); x.clip(); const green = mix('#6f8a3c', '#b79a5c', d), gt = lawnT(green), fill = t => x.createPattern(t, 'repeat');
      x.fillStyle = code ? '#e9ebdf' : fill(gt); x.fillRect(0, 0, n, n); for (const z of zones.filter(z => z.use === 'woodland')) { x.save(); path(x, z.poly, k); x.clip(); x.drawImage(G.photo, 0, 0, n, n); x.restore(); }
      if (!code) for (let i = 0; i < 260; i++) { const r = 20 + AZ.rnd() * 90, a = AZ.rnd() * n, b = AZ.rnd() * n, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, AZ.rnd() < .5 ? 'rgba(60,80,20,.13)' : 'rgba(214,184,120,.15)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
      for (const z of zones) {
        if (z.use === 'woodland') continue; path(x, z.poly, k); if (code) { x.fillStyle = AZ.uses[z.use].color; x.fill(); x.lineWidth = 2.4 * k / 2; x.strokeStyle = '#fff'; x.stroke(); continue; }
        const f = W.rows.find(r => r.id === z.id), cr = AZ.crops[C.cropOf(z, AZ.over)]; x.save(); x.clip(); const [bx, by, bw] = box(z.poly, k);
        if (z.use === 'crop' || z.use === 'veg') {
          x.fillStyle = fill(soilT('#96603c')); x.fillRect(bx, by, bw, bw); const a = f.angle * Math.PI / 180, sp = Math.max(f.space, 1.1) * k, [cx, cy] = C.centroid(z.poly); x.translate((cx + 480) * k, (480 - cy) * k); x.rotate(-a);
          for (let i = -Math.ceil(300 * k / sp); i < 300 * k / sp; i++) { x.fillStyle = 'rgba(50,24,10,.28)'; x.fillRect(-400 * k, i * sp + sp * .58, 800 * k, sp * .3); if (f.grow > .08) { x.globalAlpha = Math.min(1, .35 + f.grow * .7); x.fillStyle = mix(f.mix ? f.mix[Math.abs(Math.floor(i / 6)) % f.mix.length] : f.c, '#2f3d14', AZ.rnd() * .25); x.fillRect(-400 * k, i * sp, 800 * k, sp * (.3 + f.grow * .34)); x.globalAlpha = 1; } else { x.fillStyle = `rgba(214,180,110,${.1 + AZ.rnd() * .22})`; x.fillRect(-400 * k, i * sp, 800 * k, sp * .3); } }
          if (f.grow > .08) for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${AZ.rnd() < .5 ? '20,34,8' : '240,240,170'},${AZ.rnd() * .16})`; x.fillRect((AZ.rnd() - .5) * 600 * k, (AZ.rnd() - .5) * 600 * k, 2 + AZ.rnd() * 5, 2); }
        } else if (z.use === 'orchard') { x.fillStyle = fill(lawnT(mix('#7f9a45', '#a8984f', d * .55))); x.fillRect(bx, by, bw, bw); }
        else if (z.use === 'paddock') { x.fillStyle = fill(lawnT(cr?.watered || AZ.over[z.id]?.water ? '#6f9a3f' : mix('#84973f', '#c2a566', d))); x.fillRect(bx, by, bw, bw); for (let i = 0; i < 26; i++) { const a = bx + AZ.rnd() * bw, b = by + AZ.rnd() * bw, r = (4 + AZ.rnd() * 11) * k, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(158,112,70,.4)'); g.addColorStop(1, 'rgba(158,112,70,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); } }
        else if (z.use === 'home') { x.fillStyle = fill(lawnT(mix('#7a9a50', '#949a55', d * .4), 3000)); x.fillRect(bx, by, bw, bw); }
        else { x.fillStyle = fill(soilT(z.use === 'greenhouse' ? '#a9a27c' : z.use === 'housing' ? '#b99a6d' : '#c1a27c')); x.globalAlpha = .9; x.fillRect(bx, by, bw, bw); x.globalAlpha = 1; }
        x.restore();
      }
      if (!code) { x.save(); x.fillStyle = 'rgba(0,0,0,0)'; path(x, site.strip, k); x.clip(); x.fillStyle = fill(lawnT(mix('#93a052', '#c4a96e', d))); x.fillRect(0, 0, n, n); x.restore(); }
      x.restore();
    }
  }
  const box = (p, k) => { const X = p.map(q => (q[0] + 480) * k), Y = p.map(q => (480 - q[1]) * k), a = Math.min(...X), b = Math.min(...Y); return [a - 2, b - 2, Math.max(Math.max(...X) - a, Math.max(...Y) - b) + 4]; };
  G.use = W => { if (G.core.material.map !== W.map) { const had = !!G.core.material.map; G.core.material.map = W.map; if (!had) G.core.material.needsUpdate = true; } };
  G.cutout = () => { const on = !AZ.S.around; G.uni.uCut.value = on ? 1 : 0; G.outer.visible = !on; G.skirt.visible = on; };

  // ---------- see-through information sheets ----------
  const ramp = (stops, t) => { t = Math.max(0, Math.min(.9999, t)) * (stops.length - 1); const i = Math.floor(t), a = new T.Color(stops[i]).lerp(new T.Color(stops[i + 1]), t - i); return [a.r, a.g, a.b].map(v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))); };
  const RAMP = G.RAMP = { height: ['#1f6b5a', '#8fb86a', '#f0dc9a', '#d98a3d', '#8a3b1f'], slope: ['#f4f7ee', '#b9d08a', '#e7a13d', '#b5321d'], runoff: ['#ffffff', '#bfe0ee', '#3f93c8', '#123f7a'], diff: ['#2c5fa8', '#f5f5f0', '#b5321d'], water: ['#ba1414', '#d75836', '#ea9666', '#fad9a0', '#dff0a8', '#a2d173', '#6bb049', '#338f1f'] };
  function field(f) { const n = 240, c = canvas(n), x = c.getContext('2d'), im = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = -384 + (i + .5) / n * 750, Y = 390 - (j + .5) / n * 780, q = f(X, Y); if (q) im.data.set([...q, 255], (j * n + i) * 4); } x.putImageData(im, 0, 0); const o = canvas(1024), y = o.getContext('2d'); y.save(); y.beginPath(); AZ.site.boundary.forEach(([a, b], i) => y[i ? 'lineTo' : 'moveTo']((a + 384) / 750 * 1024, (390 - b) / 780 * 1024)); y.closePath(); y.clip(); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 1024, 1024); y.restore(); y.lineWidth = 3; y.strokeStyle = '#173a22'; y.stroke(); return o; }
  function runoff() {                                              // follow every raindrop downhill and count what passes through
    const s = 6, w = 170, n = w * w, h = new Float32Array(n), a = new Float32Array(n).fill(1); for (let i = 0; i < n; i++) h[i] = AZ.H(-510 + (i % w) * s, 510 - Math.floor(i / w) * s); const o = Array.from({ length: n }, (_, i) => i).sort((p, q) => h[q] - h[p]);
    for (const i of o) { const X = i % w, Y = (i / w) | 0; let t = 0; const g = []; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if ((u || v) && X + u >= 0 && X + u < w && Y + v >= 0 && Y + v < w) { const j = i + u + v * w, e = (h[i] - h[j]) / Math.hypot(u, v); if (e > 0) { const q = e ** 1.3; g.push([j, q]); t += q; } } for (const [j, q] of g) a[j] += a[i] * q / t; }
    return (x, y) => { const c = Math.max(0, Math.min(w - 2, (x + 510) / s)), r = Math.max(0, Math.min(w - 2, (510 - y) / s)), i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * w + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v; };
  }
  G.slope = (x, y) => Math.hypot(AZ.H(x + 6, y) - AZ.H(x - 6, y), AZ.H(x, y + 6) - AZ.H(x, y - 6)) / 12 * 100;
  const MAKE = {
    's-use': W => { const o = canvas(1024), y = o.getContext('2d'); for (const z of W.plan.zones.length ? W.plan.zones : AZ.existing.fields.map(f => ({ poly: f.poly, use: 'crop' }))) { y.beginPath(); z.poly.forEach(([a, b], i) => y[i ? 'lineTo' : 'moveTo']((a + 384) / 750 * 1024, (390 - b) / 780 * 1024)); y.closePath(); y.fillStyle = AZ.uses[z.use].color; y.fill(); y.lineWidth = 4; y.strokeStyle = '#fff'; y.stroke(); } return o; },
    's-water': () => { const s = canvas(480), q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(G.waterImg, 0, 0); const d = q.getImageData(0, 0, 480, 480).data; G.waterAt = (x, y) => { const i = Math.floor((x + 480) / 2), j = Math.floor((480 - y) / 2); return i < 0 || j < 0 || i > 479 || j > 479 ? 0 : d[(j * 480 + i) * 4]; }; const R = RAMP.water.map(c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16))); return field((x, y) => { const v = G.waterAt(x, y); return v ? R[v - 1] : null; }); },
    's-slope': () => field((x, y) => ramp(RAMP.slope, G.slope(x, y) / 9)), 's-height': () => field((x, y) => ramp(RAMP.height, (AZ.H(x, y) - 1172) / 22)),
    's-runoff': () => { const f = runoff(); return field((x, y) => ramp(RAMP.runoff, (Math.log(f(x, y)) - 1) / 5)); }, 's-diff': () => field((x, y) => ramp(RAMP.diff, (AZ.Hs.satellite(x, y) - AZ.Hs.survey(x, y)) / 8 + .5))
  };
  G.order = ['s-use', 's-water', 's-slope', 's-height', 's-runoff', 's-diff'];
  G.stale = (...k) => { for (const q of k.length ? k : G.order) if (G.sheets[q]) { AZ.engine.scene.remove(G.sheets[q]); G.sheets[q].material.map.dispose(); G.sheets[q].material.dispose(); delete G.sheets[q]; } };
  /** show, stack and pull apart the information sheets */
  G.sheet = W => {
    let i = 0; const S = AZ.S; for (const k of G.order) { if (S[k] && !G.sheets[k]) { const m = new T.Mesh(G.sheetGeo, new T.MeshBasicMaterial({ map: texOf(MAKE[k](W)), transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); G.sheets[k] = m; AZ.engine.scene.add(m); } const m = G.sheets[k]; if (!m) continue; m.visible = S[k] && !AZ.walking; if (S[k]) { i++; m.position.y = .5 + i * .15 + S.spread * i; m.renderOrder = 4 + i; m.material.opacity = S.spread > 4 ? Math.max(.9, S.sheetAlpha) : S.sheetAlpha; } } AZ.engine.redraw();
  };
})(window.AZ);
