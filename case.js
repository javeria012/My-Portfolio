// Case study: highlight the current section in the sticky table of contents
{
  const links = [...document.querySelectorAll('.cs-toc a')];
  const secs = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  secs.forEach(s => spy.observe(s));
}

// Image stacks: click, swipe, arrow keys or buttons to swap cards
document.querySelectorAll('[data-stack]').forEach(st => {
  const deck = st.querySelector('.stack-deck');
  const cards = [...st.querySelectorAll('.stack-card')];
  const cap = st.querySelector('.stack-cap'), count = st.querySelector('.stack-count');
  let order = cards.map((_, i) => i), busy = false;
  const hint = document.createElement('span');
  hint.className = 'stack-hint'; hint.textContent = 'Click or swipe to see more';
  deck.appendChild(hint);
  const layout = () => {
    order.forEach((ci, pos) => { cards[ci].dataset.pos = Math.min(pos, 3); cards[ci].setAttribute('aria-hidden', pos ? 'true' : 'false'); });
    cap.textContent = cards[order[0]].dataset.cap || '';
    count.textContent = `${order[0] + 1} / ${cards.length}`;
  };
  const snap = (el, fn) => { el.classList.add('nt'); fn(); void el.offsetWidth; el.classList.remove('nt'); };
  const go = dir => {
    if (busy || cards.length < 2) return;
    busy = true; hint.style.opacity = 0;
    if (dir > 0) {
      const top = cards[order[0]];
      top.classList.add('out');
      setTimeout(() => { snap(top, () => { top.classList.remove('out'); order.push(order.shift()); layout(); }); busy = false; }, 420);
    } else {
      order.unshift(order.pop());
      const c = cards[order[0]];
      snap(c, () => c.classList.add('in-l'));
      layout();
      requestAnimationFrame(() => c.classList.remove('in-l'));
      setTimeout(() => { busy = false; }, 480);
    }
  };
  let x0 = null;
  deck.addEventListener('pointerdown', e => { x0 = e.clientX; });
  deck.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    go(Math.abs(dx) > 40 ? (dx < 0 ? 1 : -1) : 1);
  });
  st.querySelectorAll('.stack-btn').forEach(b => b.addEventListener('click', () => go(+b.dataset.dir)));
  st.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  layout();
});

// Boxes and stat cards: stagger in when visible, count numbers up
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const groups = document.querySelectorAll('.fx');
  groups.forEach(g => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  const countUp = el => {
    const to = +el.dataset.to, pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    const t0 = performance.now(), dur = 1200;
    const tick = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(to * e).toLocaleString('en-US') + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (still || !('IntersectionObserver' in window)) { groups.forEach(g => g.classList.add('go')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('go');
    e.target.querySelectorAll('.cnt').forEach(countUp);
    io.unobserve(e.target);
  }), { threshold: 0.25 });
  groups.forEach(g => io.observe(g));
})();

/* ===== Arriving from the archive box: fade out of the card's colour ===== */
(function () {
  var pd = null;
  try { pd = sessionStorage.getItem('pcWipe'); sessionStorage.removeItem('pcWipe'); } catch (e) {}
  if (!pd || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var v = document.createElement('div');
  v.className = 'pc-veil';
  v.style.setProperty('--pd', pd);
  document.body.appendChild(v);
  v.addEventListener('animationend', function () { v.remove(); });
})();
