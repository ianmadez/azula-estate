/* Every texture is painted here in code: light grey patterns that each building tints with its own colour. */
(function (AZ) {
  const T = THREE, made = {};
  function paint(n, f, o = {}) {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); f(x, n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!o.data) t.colorSpace = T.SRGBColorSpace; t.userData = { size: o.size || 1 }; return t;
  }
  const R = () => AZ.rnd(), specks = (x, n, k, a, s = 3, dark = '30,26,18') => { for (let i = 0; i < k; i++) { x.fillStyle = `rgba(${R() < .5 ? dark : '255,255,250'},${R() * a})`; const q = 1 + R() * s; x.fillRect(R() * n, R() * n, q, q); } };
  const base = (x, n, c) => { x.fillStyle = c; x.fillRect(0, 0, n, n); };
  const RECIPE = {
    iron: [256, 1.2, (x, n) => { for (let i = 0; i < n; i++) { const v = 205 + 50 * Math.sin(i / n * 2 * Math.PI * 12); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 1, n); } for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(120,70,40,${R() * .1})`; x.fillRect(R() * n, R() * n, 3 + R() * 10, 20 + R() * 90); } x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, n, 2); }],
    thatch: [256, 1.6, (x, n) => { base(x, n, '#e9e2cf'); for (let i = 0; i < 2600; i++) { const a = R() * n, b = R() * n, l = 12 + R() * 40; x.strokeStyle = `rgba(${R() < .6 ? '70,52,26' : '255,248,220'},${.1 + R() * .3})`; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 6 - 3, b + l); x.stroke(); } for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,28,12,.28)'; x.fillRect(0, i * n / 4, n, 5); } }],
    brick: [512, 1.9, (x, n) => { base(x, n, '#cfc8bd'); const h = n / 16, w = n / 8; for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const v = 200 + R() * 55; x.fillStyle = `rgb(${v},${v * .93},${v * .88})`; x.fillRect((i + (j % 2) / 2) * w + 2, j * h + 2, w - 4, h - 4); } specks(x, n, 3000, .12); }],
    plaster: [256, 3, (x, n) => { base(x, n, '#f7f5f0'); specks(x, n, 5000, .06, 5); for (let i = 0; i < 20; i++) { x.fillStyle = `rgba(110,90,60,${R() * .04})`; x.fillRect(R() * n, n * .7, 10 + R() * 40, n * .3); } }],
    wood: [256, 1.4, (x, n) => { for (let i = 0; i < 6; i++) { const v = 205 + R() * 40; x.fillStyle = `rgb(${v},${v * .96},${v * .9})`; x.fillRect(i * n / 6, 0, n / 6, n); x.fillStyle = 'rgba(30,18,8,.45)'; x.fillRect(i * n / 6, 0, 2, n); } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(60,35,12,${R() * .16})`; x.fillRect(R() * n, R() * n, 1, 30 + R() * 120); } }],
    concrete: [256, 3, (x, n) => { base(x, n, '#e6e4de'); specks(x, n, 9000, .12, 2); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, n, 2); x.fillRect(0, 0, 2, n); }],
    stone: [256, 2, (x, n) => { base(x, n, '#8f887c'); for (let i = 0; i < 90; i++) { const v = 170 + R() * 80; x.fillStyle = `rgb(${v},${v * .97},${v * .9})`; x.beginPath(); x.ellipse(R() * n, R() * n, 14 + R() * 18, 10 + R() * 12, R() * 3, 0, 7); x.fill(); } specks(x, n, 1500, .15); }],
    plain: [64, 2, (x, n) => { base(x, n, '#fff'); specks(x, n, 120, .05); }],
    solar: [256, 2, (x, n) => { base(x, n, '#1a2c48'); x.strokeStyle = '#6f88aa'; x.lineWidth = 1; for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * n / 12, 0); x.lineTo(i * n / 12, n); x.moveTo(0, i * n / 12); x.lineTo(n, i * n / 12); x.stroke(); } x.strokeStyle = '#dfe6ee'; x.lineWidth = 5; x.strokeRect(0, 0, n, n); }],
    bark: [128, 1, (x, n) => { base(x, n, '#cbbfae'); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${R() < .6 ? '40,28,16' : '255,240,215'},${R() * .4})`; x.fillRect(R() * n, R() * n, 2 + R() * 3, 8 + R() * 26); } }],
    earth: [512, 6, (x, n) => { base(x, n, '#d9c9b4'); specks(x, n, 9000, .2, 5, '90,48,22'); for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(70,40,20,${R() * .2})`; x.beginPath(); x.ellipse(R() * n, R() * n, 6 + R() * 22, 3 + R() * 6, 0, 0, 7); x.fill(); } }],
    detail: [512, 1, (x, n) => { base(x, n, '#808080'); for (let i = 0; i < 26000; i++) { const v = R() < .5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${R() * .22})`; const q = 1 + R() * R() * 9; x.beginPath(); x.ellipse(R() * n, R() * n, q, q * .5, R() * 3, 0, 7); x.fill(); } }, 1],
    leaves: [256, 1, (x, n) => { x.clearRect(0, 0, n, n); for (let i = 0; i < 120; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * n * .43, v = 165 + R() * 90; x.save(); x.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); x.rotate(R() * 6.28); x.fillStyle = `rgb(${v * .95},${v},${v * .82})`; x.beginPath(); x.ellipse(0, 0, 13 + R() * 6, 5.5 + R() * 3, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(40,60,20,.35)'; x.beginPath(); x.moveTo(-12, 0); x.lineTo(12, 0); x.stroke(); x.restore(); } }]
  };
  AZ.tex = k => { if (!made[k]) { const [n, size, f, data] = RECIPE[k]; made[k] = paint(n, f, { size, data }); if (k === 'leaves') made[k].wrapS = made[k].wrapT = T.ClampToEdgeWrapping; } return made[k]; };
  AZ.paint = paint;

  const mats = {}, V = { vertexColors: true };
  /** building materials by name; colour comes from the shape itself */
  AZ.mat = k => mats[k] ||= ({
    glass: () => new T.MeshPhongMaterial({ ...V, shininess: 90, specular: '#cfe3ee' }),
    clear: () => new T.MeshPhongMaterial({ ...V, transparent: true, opacity: .42, shininess: 80, specular: '#ffffff', side: T.DoubleSide, depthWrite: false }),
    water: () => new T.MeshPhongMaterial({ ...V, transparent: true, opacity: .88, shininess: 120, specular: '#ffffff' }),
    glow: () => new T.MeshBasicMaterial(V),
    iron: () => new T.MeshPhongMaterial({ ...V, map: AZ.tex('iron'), bumpMap: AZ.tex('iron'), bumpScale: 1.5, shininess: 34, specular: '#667', side: T.DoubleSide }),
    solar: () => new T.MeshPhongMaterial({ ...V, map: AZ.tex('solar'), shininess: 110, specular: '#9fb8dd' })
  }[k] || (() => new T.MeshLambertMaterial({ ...V, map: AZ.tex(k) })))();
})(window.AZ);
