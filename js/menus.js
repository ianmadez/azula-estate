/* The toolbar menus. One open at a time. A click outside or Escape closes, arrow keys move between choices. */
(function (AZ) {
  AZ.menus = () => {
    const $ = AZ.$, bar = $('#top'), all = [...bar.querySelectorAll('.menu')].map(m => ({ m, b: m.querySelector('.open'), d: m.querySelector('.drop') })); let now = null;
    const shut = back => { if (!now) return; now.d.hidden = true; now.b.setAttribute('aria-expanded', false); if (back) now.b.focus(); now = null; };
    const place = o => { o.d.style.translate = ''; const r = o.d.getBoundingClientRect(), over = Math.max(0, r.right - innerWidth + 8) || Math.min(0, r.left - 8); if (over) o.d.style.translate = `${-over}px 0`; };
    const show = (o, key) => { shut(); now = o; o.d.hidden = false; o.b.setAttribute('aria-expanded', true); place(o); if (key) o.d.querySelector('button')?.focus(); };
    for (const o of all) {
      o.b.onclick = e => now === o ? shut() : show(o, e.detail === 0);
      o.m.onpointerenter = e => { if (now && now !== o && e.pointerType === 'mouse') show(o); };
      o.d.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('.seg') && b.id !== 'b-persp') setTimeout(shut, 90); });   // angle and turning stay open, so you can try a few
      o.m.addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; const l = [...o.d.querySelectorAll('button,select')], i = l.indexOf(document.activeElement), n = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!n) return; if (now !== o) { if (e.key !== 'ArrowDown') return; show(o, true); } else l[(i + n + l.length) % l.length].focus(); e.preventDefault(); e.stopPropagation(); });
      o.m.addEventListener('focusout', e => { if (now === o && e.relatedTarget && !o.m.contains(e.relatedTarget)) shut(); });
    }
    addEventListener('pointerdown', e => { if (now && !now.m.contains(e.target)) shut(); }, true); addEventListener('resize', () => shut());
    addEventListener('keydown', e => { if (e.key === 'Escape' && now) { shut(true); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    $('#mode').addEventListener('change', () => shut());
    // a menu shows what is switched on inside it, so nothing is hidden by being tucked away
    const mark = () => { for (const { b, d } of all) { if (b.id === 'm-view') continue; const on = d.querySelector('[aria-pressed=true] span')?.firstChild.textContent || (b.id === 'm-more' && $('#mode').value !== 'all' ? 'Clicking picks ' + $('#mode').selectedOptions[0].text.toLowerCase() : ''); b.classList.toggle('busy', !!on); b.title = on ? 'On: ' + on : ''; } };
    new MutationObserver(mark).observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }); $('#mode').addEventListener('change', mark); mark(); AZ.menus.close = shut;
  };
})(window.AZ);
