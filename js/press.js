/* Small shared pieces for every page: the click bounce, smooth folding panels, and a helper for making elements. */
(function (AZ) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, HIT = 'button,a[href],summary,.t,select,[data-press]';
  AZ.el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const n in a) n === 'text' ? e.textContent = a[n] : n.startsWith('on') ? e[n] = a[n] : a[n] != null && e.setAttribute(n, a[n]); e.append(...k.filter(q => q != null)); return e; };
  /** a light bounce. Uses "scale" on its own, so it never fights an element's position */
  AZ.press = e => { if (calm || !e?.animate) return; const d = Math.min(.09, 9 / Math.max(60, e.offsetWidth)); e.animate([{ scale: 1 }, { scale: 1 - d, offset: .28 }, { scale: 1 + d * .55, offset: .6 }, { scale: 1 - d * .15, offset: .82 }, { scale: 1 }], { duration: 380, easing: 'ease-out' }); };
  const on = e => { const h = e.target.closest?.(HIT); if (h && !h.disabled) AZ.press(h); };
  document.addEventListener('pointerdown', e => { if (!e.button) on(e); }, { passive: true }); document.addEventListener('click', e => { if (!e.detail) on(e); });
  /** open and close <details> smoothly */
  document.addEventListener('click', e => {
    const s = e.target.closest?.('summary'), d = s?.parentElement; if (!d || calm || !d.animate) return; e.preventDefault(); const from = d.offsetHeight, open = d._to ?? d.open; d._run?.cancel(); d._to = !open; d.classList.toggle('shut', open); if (!open) d.open = true;
    const to = open ? s.offsetHeight + (d.offsetHeight - d.clientHeight) + parseFloat(getComputedStyle(d).paddingTop) * 2 : d.offsetHeight; d.style.overflow = 'hidden'; d._run = d.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
    d._run.onfinish = () => { d.open = d._to; d._to = d._run = null; d.style.overflow = ''; d.classList.remove('shut'); };
  });
})(window.AZ = window.AZ || {});
