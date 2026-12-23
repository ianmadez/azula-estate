/* Landing page, PIN and unlocking. The land data is encrypted; without the PIN there is nothing here to read. */
(function (AZ) {
  const $ = s => document.querySelector(s), cv = $('#lines'), x = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; if (location.protocol === 'http:' && !/^(localhost|127\.|\[)/.test(location.host)) location.replace('https:' + location.href.slice(5));   // unlocking only works on a secure address
  let live = true, mx = .5, my = .5, born = 0;
  const store = { get: () => { try { return JSON.parse(localStorage.getItem('azula-key')); } catch (e) { return null; } }, set: v => { try { localStorage.setItem('azula-key', JSON.stringify(v)); } catch (e) { } }, drop: () => { try { localStorage.removeItem('azula-key'); } catch (e) { } } };

  // ---------- drifting contour lines (invented shapes, not the real land) ----------
  function lines(now) {
    if (!live) return; born ||= now; const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h);
    const t = calm ? 3 : now / 9000, s = w < 700 ? 13 : 16, nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, H = new Float32Array(nx * ny), cx = w * (w < 900 ? .5 : .7) + (mx - .5) * 26, cy = h * (w < 900 ? .3 : .5) + (my - .5) * 20, q = Math.min(w, h * 1.3);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = i * s, Y = j * s, a = (X - cx) / q, b = (Y - cy) / q; H[j * nx + i] = 9.5 * Math.exp(-(a * a * 3.6 + b * b * 5.4)) + 1.25 * Math.sin(a * 5.1 + t + b * 2.2) + 1.05 * Math.cos(b * 6.3 - t * .8 + a * 3.1) + .5 * Math.sin((a + b) * 11 + t * .6); }
    const grow = calm ? 1 : Math.min(1, (now - born) / 1700), top = 11 * (1 - (1 - grow) ** 3); for (let l = -2; l < 11; l += .75) { if (l > top - 1.5) break; const main = Math.abs(l - 4) < .01; x.strokeStyle = main ? '#c8551b' : l % 3 === 1 ? 'rgba(31,74,44,.5)' : 'rgba(31,74,44,.2)'; x.lineWidth = main ? 1.8 : l % 3 === 1 ? 1.2 : .9; x.beginPath();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, A = H[k], B = H[k + 1], D = H[k + nx + 1], F = H[k + nx], c = (A > l) | (B > l) << 1 | (D > l) << 2 | (F > l) << 3; if (!c || c === 15) continue; const X = i * s, Y = j * s, p = []; if ((A > l) !== (B > l)) p.push(X + s * (l - A) / (B - A), Y); if ((B > l) !== (D > l)) p.push(X + s, Y + s * (l - B) / (D - B)); if ((D > l) !== (F > l)) p.push(X + s * (l - F) / (D - F), Y + s); if ((F > l) !== (A > l)) p.push(X, Y + s * (l - A) / (F - A)); for (let m = 0; m + 3 < p.length; m += 4) { x.moveTo(p[m], p[m + 1]); x.lineTo(p[m + 2], p[m + 3]); } } x.stroke(); }
    if (!calm) requestAnimationFrame(lines);
  }
  requestAnimationFrame(lines); addEventListener('pointermove', e => { mx += (e.clientX / innerWidth - mx) * .08; my += (e.clientY / innerHeight - my) * .08; }, { passive: true }); addEventListener('resize', () => { if (live && calm) requestAnimationFrame(lines); });

  // ---------- unlock ----------
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), to64 = b => btoa(String.fromCharCode(...b));
  const derive = pin => hashwasm.argon2id({ password: pin, salt: un64(AZ_DATA.salt), parallelism: 1, iterations: AZ_DATA.t, memorySize: AZ_DATA.m, hashLength: 32, outputType: 'binary' });
  async function unlock(raw) {
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(AZ_DATA.iv) }, k, un64(AZ_DATA.box));
    const b = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), files = {}; let at = 4 + n; for (const [f, l] of head.files) { files[f] = b.slice(at, at + l); at += l; } return { json: head.json, files };
  }
  const say = (t, bad) => { const m = $('#pin-msg'); m.textContent = t; m.classList.toggle('bad', !!bad); }, dlg = $('#pin-box'), pin = $('#pin'), go = $('#pin-go');
  const ready = () => { if (typeof AZ_DATA === 'undefined') return 'The estate data is missing. Run "npm run build" in the project folder, then reload.'; if (!window.crypto?.subtle) return 'This page has to be opened over https to unlock.'; if (typeof DecompressionStream === 'undefined') return 'This browser is too old. Update it, then try again.'; return ''; };
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  async function enter(d) { dlg.close(); AZ.prepare(d); AZ.startHub(); await wait(120); await AZ.route(); setTimeout(() => { live = false; }, 700); }
  /** the loading screen, shown only the first time the map is opened */
  AZ.loadMap = async () => {
    const tick = (n, t) => { $('#load').style.setProperty('--p', n); $('#load-t').textContent = t; $('#load-bar').setAttribute('aria-valuenow', Math.round(n * 100)); }; tick(.08, 'Opening the map'); AZ.page('loading'); await wait(450);
    try { await AZ.open(tick); await wait(350); if (innerWidth <= 900) document.body.classList.add('noside'); if (!AZ.store.get('seen')) { AZ.store.set('seen', true); setTimeout(() => AZ.say('Drag to move, scroll to zoom, right-drag to turn. Click anything to read about it. Press ? for help.', 9000), 2400); } return true; } catch (e) { console.error(e); $('#load').classList.add('bad'); $('#load-t').textContent = e.message || 'Something went wrong while opening the map.'; $('#load-again').hidden = false; return false; }
  };
  $('#cta').onclick = async () => { const r = ready(), k = store.get(); if (!r && k) try { return enter(await unlock(un64(k))); } catch (e) { store.drop(); } say(r || 'Ask the family for the PIN if you do not have it.', !!r); go.disabled = !!r; dlg.showModal(); pin.focus(); };
  $('#pin-form').onsubmit = async e => { e.preventDefault(); const p = pin.value.replace(/[\s-]/g, ''); if (!p) return say('Type the PIN first.', true); go.disabled = true; say('Checking…'); await new Promise(r => setTimeout(r, 60)); let d, raw; try { raw = await derive(p); d = await unlock(raw); } catch (x) { go.disabled = false; pin.select(); return say(x?.name === 'OperationError' ? 'That PIN did not work. Check it and try again.' : 'Could not unlock on this browser: ' + x.message, true); } if ($('#keep').checked) store.set(to64(raw)); pin.value = ''; go.disabled = false; enter(d); };
  $('#hub-lock').onclick = () => AZ.lock(); $('#pin-x').onclick = () => dlg.close(); $('#pin-eye').onclick = () => { const on = pin.type === 'password'; pin.type = on ? 'text' : 'password'; $('#pin-eye').textContent = on ? 'Hide' : 'Show'; $('#pin-eye').setAttribute('aria-pressed', on); }; $('#load-again').onclick = () => location.reload();
})(window.AZ);
