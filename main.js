// ---------------------------------------------------------------------
// One shared sound engine for the whole site. Phones (iPhone especially) only allow sound that
// starts inside a tap, limit how many sound engines a page may have, and mute web sound while the
// ring/silent switch is on. So: one engine, woken on every tap, and told it's "playback" audio.
// ---------------------------------------------------------------------
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ctx = null, keep = null;
  var iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isOn() { try { return localStorage.getItem('boxSound') !== 'off'; } catch (e) { return true; } }
  function session(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {} }
  window.sfxCtx = function () {
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  };
  // older iPhones (no audioSession): a silent looping <audio> moves the page to "media" audio,
  // which plays even with the silent switch on
  function silentLoop() {
    if (keep) return keep;
    var n = 4410, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function (o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    keep = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
    keep.loop = true; keep.setAttribute('playsinline', ''); keep.setAttribute('x-webkit-airplay', 'deny');
    return keep;
  }
  function wake() {
    if (!isOn()) return;
    session(true);
    var c = window.sfxCtx();
    try { var s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } catch (e) {}
    if (iOS && !navigator.audioSession) { var a = silentLoop(); if (a.paused) a.play().catch(function () {}); }
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(function (t) { document.addEventListener(t, wake, { capture: true, passive: true }); });
  document.addEventListener('sfxchange', function (e) { if (e.detail) wake(); else { session(false); if (keep) keep.pause(); } });
  window.addEventListener('pageshow', function () { if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} } });
})();

// Signature logo writes itself only on the first page of a visit, then stays put
try { if (sessionStorage.getItem('sigDone')) document.documentElement.classList.add('sig-seen'); else sessionStorage.setItem('sigDone', '1'); } catch (e) {}

// Nav: sticky; gets its blurred backdrop once the page scrolls
const nav = document.querySelector('.tn');
const navWrap = document.querySelector('.tn-wrap');
let lastY = window.scrollY;
const onScroll = () => {
  if (!nav) return;
  const y = window.scrollY;
  nav.classList.toggle('is-scrolled', y > 24);
  if (navWrap) {
    const hide = y > 140 && y > lastY + 2 && !nav.classList.contains('open') && !(navWrap.contains(document.activeElement) && !document.activeElement.closest('.tn-sound'));
    if (hide && false) navWrap.classList.add('is-hidden');   // sticky: never hide
    else if (y < lastY - 2 || y <= 140) navWrap.classList.remove('is-hidden');
  }
  lastY = y;
};
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
if (navWrap) navWrap.addEventListener('focusin', e => { if (!e.target.closest('.tn-sound')) navWrap.classList.remove('is-hidden'); });
// The sound button stays on screen when the nav hides: slide it to the right edge
(function () {
  const snd = document.querySelector('.tn-sound');
  if (!nav || !snd) return;
  const measure = () => {
    if (navWrap && navWrap.classList.contains('is-hidden')) return;
    nav.style.setProperty('--snd-shift', Math.max(0, nav.getBoundingClientRect().right - snd.getBoundingClientRect().right) + 'px');
  };
  measure();
  window.addEventListener('resize', measure);
  if (document.fonts) document.fonts.ready.then(measure);
})();

// Mobile menu
const toggle = document.querySelector('.tn-toggle');
if (toggle) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  document.querySelectorAll('.tn-links a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
  }));
}

// Sliding highlight behind the nav links: rests on the current page, follows the pointer
(function () {
  const list = document.querySelector('.tn-links'), hl = list && list.querySelector('.tn-hl');
  if (!hl) return;
  const links = [...list.querySelectorAll('li:not(.tn-hl):not(.tn-m-cta) a')];
  const cur = list.querySelector('a.is-current');
  const moveTo = a => {
    if (!a) { hl.style.opacity = '0'; return; }
    hl.style.opacity = '1';
    hl.style.width = a.offsetWidth + 'px';
    hl.style.transform = 'translateX(' + a.offsetLeft + 'px)';
  };
  const rest = () => moveTo(cur);
  links.forEach(a => { a.addEventListener('pointerenter', () => moveTo(a)); a.addEventListener('focus', () => moveTo(a)); });
  list.addEventListener('pointerleave', rest);
  list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) rest(); });
  hl.style.transition = 'none'; rest(); requestAnimationFrame(() => { hl.style.transition = ''; });
  window.addEventListener('resize', rest);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { hl.style.transition = 'none'; rest(); requestAnimationFrame(() => { hl.style.transition = ''; }); });
})();

// Staggered blur-in reveal
const els = [...document.querySelectorAll('.reveal')];
els.forEach((el, i) => { if (el.closest('.hero')) el.style.setProperty('--d', `${i * 90}ms`); });
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.15 });
els.forEach(el => io.observe(el));

// Show / hide earlier roles
const more = document.querySelector('.exp-more');
if (more) more.addEventListener('click', () => {
  const open = more.getAttribute('aria-expanded') !== 'true';
  document.querySelectorAll('[data-earlier]').forEach(r => r.hidden = !open);
  more.setAttribute('aria-expanded', open);
  more.querySelector('.exp-more-label').textContent = open ? 'Show fewer' : 'Show 4 earlier roles';
});

// Collage: stickers drift with the mouse (parallax), each by its own depth
const collage = document.querySelector('.collage');
const layers = collage ? [...collage.querySelectorAll('[data-depth]')] : [];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (collage && !still && matchMedia('(pointer: fine)').matches) {
  let raf = 0;
  window.addEventListener('mousemove', e => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      layers.forEach(el => {
        const d = +el.dataset.depth;
        el.style.translate = `${(-x * d).toFixed(1)}px ${(-y * d).toFixed(1)}px`;
      });
    });
  });
}

// Custom cursor: brown dot + trailing ring (mouse / trackpad only)
if (false && matchMedia('(hover: hover) and (pointer: fine)').matches) { // replaced by the native glowing arrow cursor (styles.css)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dot = document.createElement('div'), ring = document.createElement('div');
  dot.className = 'cur-dot'; ring.className = 'cur-ring';
  ring.innerHTML = '<span class="cur-label"></span>';
  dot.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
  document.body.append(ring, dot);
  document.documentElement.classList.add('has-cursor');
  const label = ring.firstChild;
  let mx = -100, my = -100, rx = -100, ry = -100, shown = false;
  const LINK = 'a, button, [role="button"], label, summary, .stack-btn';
  const tick = () => {
    const k = reduce ? 1 : 0.18;
    rx += (mx - rx) * k; ry += (my - ry) * k;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    if (!shown) { shown = true; rx = mx; ry = my; document.documentElement.classList.add('cur-on'); }
    const t = e.target.closest ? e.target : null;
    const card = t && t.closest('.card:not(.card-soon)');
    const deck = t && t.closest('.stack-deck');
    const text = card ? 'View' : deck ? 'Next' : '';
    label.textContent = text;
    ring.classList.toggle('is-label', !!text);
    ring.classList.toggle('is-link', !text && !!(t && t.closest(LINK)));
    dot.classList.toggle('is-hidden', !!text);
    dot.classList.toggle('is-small', ring.classList.contains('is-link'));
  }, { passive: true });
  document.addEventListener('mouseleave', () => { shown = false; document.documentElement.classList.remove('cur-on'); });
  window.addEventListener('mousedown', () => ring.classList.add('is-down'));
  window.addEventListener('mouseup', () => ring.classList.remove('is-down'));
}

// Case study tiles: staggered entrance + 3D tilt and light sheen on hover
const cards = [...document.querySelectorAll('.grid .card')];
cards.forEach((card, i) => {
  card.style.setProperty('--d', `${(i % 2) * 140}ms`);
  const cover = card.querySelector('.card-cover');
  if (!cover) return;
  const sheen = document.createElement('span');
  sheen.className = 'card-sheen'; sheen.setAttribute('aria-hidden', 'true');
  cover.append(sheen);
});
if (!still && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  cards.forEach(card => {
    const cover = card.querySelector('.card-cover');
    if (!cover) return;
    let raf = 0;
    card.addEventListener('mousemove', e => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = cover.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        cover.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`);
        cover.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
        cover.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        cover.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      });
    });
    card.addEventListener('mouseleave', () => {
      cancelAnimationFrame(raf);
      ['--rx', '--ry'].forEach(p => cover.style.setProperty(p, '0deg'));
    });
  });
}

// Tile videos: play only while visible, and stay still for reduced motion
document.querySelectorAll('.card-cover-vid video').forEach(v => {
  if (still) { v.removeAttribute('autoplay'); v.pause(); return; }
  new IntersectionObserver(([e]) => { e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: 0.2 }).observe(v);
});

/* ===== Archive box: hover label + colour wipe into the case study ===== */
(function () {
  var arch = document.querySelector('.arch');
  if (!arch) return;
  var label = arch.querySelector('.arch-label');
  var pickN = label && label.querySelector('.arch-pick b');
  var pickT = label && label.querySelector('.arch-pick span');
  var lidL = arch.querySelector('.lid-label');
  function show(card) {
    if (!label) return;
    pickN.textContent = card.dataset.n;
    var desc = card.classList.contains('ac-off') && !card.classList.contains('ac-nda') ? 'Coming soon' : card.dataset.title;
    pickT.textContent = card.dataset.name + ' \u2014 ' + desc;
    if (lidL) {
      lidL.querySelector('.ll-n').textContent = card.dataset.n;
      lidL.querySelector('.ll-name').textContent = card.dataset.name;
      lidL.querySelector('.ll-t').textContent = desc;
      lidL.querySelector('.ll-go').textContent = card.classList.contains('ac-nda') ? 'Under NDA \u00b7 can\u2019t be opened' : card.classList.contains('ac-off') ? 'Case study on the way' : 'Click the card to open \u2197';
      lidL.style.setProperty('--lc', card.style.getPropertyValue('--pc'));
      lidL.classList.remove('swap'); void lidL.offsetWidth; lidL.classList.add('swap', 'on');
    }
    label.style.setProperty('--lc', card.style.getPropertyValue('--pc'));
    label.classList.add('on');
    label.classList.toggle('off', card.classList.contains('ac-off'));
    var idx = card.style.getPropertyValue('--i').trim();
    arch.querySelectorAll('.av').forEach(function (v) { v.classList.toggle('on', v.dataset.i === idx); });
    arch.querySelector('.arch-view') && arch.querySelector('.arch-view').classList.add('on');
  }
  function hide() {
    if (label) label.classList.remove('on');
    if (lidL) lidL.classList.remove('on', 'swap');
    var view = arch.querySelector('.arch-view');
    if (view) view.classList.remove('on');
  }
  var touchedAt = 0;
  arch.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') touchedAt = performance.now(); }, true);
  arch.querySelectorAll('.ac').forEach(function (c) {
    // real mouse only: on phones a tap fakes a hover first, and changing the page then makes Safari drop the tap
    c.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(c); });
    c.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
    c.addEventListener('focus', function () { if (!touchedAt || performance.now() - touchedAt > 800) show(c); });
    c.addEventListener('blur', function () { if (!touchedAt || performance.now() - touchedAt > 800) hide(); });
  });

  // Phones: the box is shown smaller, so a first tap previews a card (details below the box)
  // and a second tap on the same card opens it
  var stageEl = arch.querySelector('.arch-stage');
  function fit() {
    if (!stageEl) return;
    if (window.matchMedia('(max-width: 860px)').matches) stageEl.style.setProperty('--as', Math.min(.86, (document.documentElement.clientWidth - 8) / 720).toFixed(3));
    else stageEl.style.removeProperty('--as');
  }
  fit(); window.addEventListener('resize', fit);
  var small = window.matchMedia('(max-width: 860px), (hover: none)');
  var mob = arch.querySelector('.arch-mob'), amCard = mob && mob.querySelector('.am-card');
  function pick(card) {
    arch.querySelectorAll('.ac.is-on').forEach(function (o) { if (o !== card) o.classList.remove('is-on'); });
    card.classList.add('is-on');
    show(card);
    if (!amCard) return;
    var off = card.classList.contains('ac-off'), nda = card.classList.contains('ac-nda'), go = amCard.querySelector('.am-go');
    amCard.style.setProperty('--pc', card.style.getPropertyValue('--pc'));
    amCard.querySelector('.am-n').textContent = card.dataset.n;
    amCard.querySelector('.am-name').textContent = card.dataset.name;
    amCard.querySelector('.am-t').textContent = (off && !nda) ? 'Case study coming soon' : card.dataset.title;
    go.hidden = off; if (!off) { go.href = card.getAttribute('href'); go.firstChild.textContent = card.getAttribute('href') === 'index.html' ? 'Back to the top ' : 'Open case study '; }
    amCard.querySelector('.am-off').textContent = nda ? 'Under NDA \u00b7 can\u2019t be opened' : off ? 'Case study on the way' : '';
    amCard.hidden = false; mob.classList.add('has-pick');
    amCard.classList.remove('swap'); void amCard.offsetWidth; amCard.classList.add('swap');
    var r = amCard.getBoundingClientRect();
    if (r.bottom > innerHeight - 12) window.scrollBy({ top: r.bottom - innerHeight + 24, behavior: reduce ? 'auto' : 'smooth' });
  }
  arch.querySelectorAll('.ac').forEach(function (c) {
    c.addEventListener('click', function (e) {
      if (!small.matches || c.classList.contains('is-on')) return;   // second tap: let it open as usual
      e.preventDefault(); e.stopImmediatePropagation();
      pick(c);
    });
  });
  // Touch screens: the cards themselves ignore touch (CSS), so iPhone Safari can never give one a stuck
  // "hover" glow. The box works out which card was tapped and selects it; a moved finger is a scroll.
  var stageT = arch.querySelector('.arch-stage'), sx = 0, sy = 0, st = 0;
  if (stageT) {
    stageT.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    stageT.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0];
      if (e.touches.length || stageT.classList.contains('is-closed')) return;
      if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10 || Date.now() - st > 700) return;
      stageT.classList.add('hit');
      var el = document.elementFromPoint(t.clientX, t.clientY);
      stageT.classList.remove('hit');
      var c = el && el.closest('.ac');
      if (!c) return;
      e.preventDefault();                                   // no fake hover, no delayed click
      if (c.classList.contains('is-on')) c.click();         // second tap: open (or the NDA shake)
      else { pick(c); document.dispatchEvent(new CustomEvent('boxtap', { detail: [].indexOf.call(stageT.querySelectorAll('.ac'), c) })); }
    }, { passive: false });
  }
  if (amCard) amCard.querySelector('.am-go').addEventListener('click', function (e) {
    var on = arch.querySelector('.ac.is-on');
    if (on && on.tagName === 'A') { e.preventDefault(); on.click(); }
  });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  arch.querySelectorAll('a.ac, a.al').forEach(function (a) {
    a.addEventListener('click', function (e) {
      // "This portfolio" points at this same page: glide up to the hero instead of reloading
      if (a.getAttribute('href') === 'index.html') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        return;
      }
      if (reduce || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      var w = document.createElement('div');
      w.className = 'pc-wipe';
      w.style.setProperty('--pc', a.style.getPropertyValue('--pc'));
      w.style.setProperty('--pd', a.style.getPropertyValue('--pd'));
      w.style.setProperty('--cx', (e.clientX || innerWidth / 2) + 'px');
      w.style.setProperty('--cy', (e.clientY || innerHeight / 2) + 'px');
      document.body.appendChild(w);
      try { sessionStorage.setItem('pcWipe', a.style.getPropertyValue('--pd')); sessionStorage.setItem('archBack', '1'); } catch (err) {}
      requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.add('go'); }); });
      setTimeout(function () { location.href = a.href; }, 560);
    });
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) document.querySelectorAll('.pc-wipe').forEach(function (w) { w.remove(); });
  });
})();

/* Nav turns to dark glass while it sits over a dark band (archive box, case study hero) */
(function () {
  var navEl = document.querySelector('.nav');
  var darks = document.querySelectorAll('.arch, .pc-hero');
  if (!navEl || !darks.length) return;
  var check = function () {
    var r = navEl.getBoundingClientRect(), y = r.top + r.height / 2, on = false;
    darks.forEach(function (d) { var b = d.getBoundingClientRect(); if (y >= b.top && y <= b.bottom) on = true; });
    navEl.classList.toggle('on-dark', on);
  };
  check();
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
})();

/* ===== Archive box: starts closed with a lock; open it to reveal the work ===== */
(function () {
  var stage = document.querySelector('.arch-stage');
  if (!stage) return;
  var lock = stage.querySelector('.ab-lock');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var opened = false;
  // stay open only when coming straight back from a case study; a fresh visit always starts closed
  try { opened = sessionStorage.getItem('archBack') === '1'; sessionStorage.removeItem('archBack'); } catch (e) {}
  // lift the lock out of the 3D wall so it is a clear, flat button over the box front
  var front = stage.querySelector('.ab-front');
  if (lock && front) {
    stage.appendChild(lock);
    var place = function () {
      var s = stage.getBoundingClientRect(), f = front.getBoundingClientRect();
      var k = s.width / stage.offsetWidth || 1;
      stage.style.setProperty('--lx', ((f.left + f.width * 0.5 - s.left) / k) + 'px');
      stage.style.setProperty('--ly', ((f.top - s.top) / k) + 'px');
    };
    place(); setTimeout(place, 300);
    window.addEventListener('resize', place);
  }
  var still = stage.querySelectorAll('.arch-iso, .ab-lid, .ab-floor');
  if (!opened) {
    // start closed without playing the closing animation on load
    still.forEach(function (el) { el.style.transition = 'none'; });
    stage.classList.add('is-closed', 'is-armed');
    void stage.offsetWidth;
    if (lock && front) place();
    requestAnimationFrame(function () { still.forEach(function (el) { el.style.transition = ''; }); });
  } else {
    // coming back from a case study: stays open, cards already in place (no entrance replay)
    stage.classList.add('is-armed', 'is-back', 'in');
  }
  var open = function () {
    if (!stage.classList.contains('is-closed') || stage.classList.contains('unlocking')) return;
    stage.classList.add('unlocking');
    setTimeout(function () {
      stage.classList.remove('is-closed', 'unlocking');
      var first = stage.querySelector('a.ac');
      if (first && document.activeElement === lock && lock.matches(':focus-visible')) setTimeout(function () { first.focus({ preventScroll: true }); }, 1400);
    }, reduce ? 0 : 380);
  };
  // tap the lid (or press Escape) to close the box again
  var close = function () {
    if (stage.classList.contains('is-closed')) return;
    stage.classList.remove('is-back');
    stage.classList.add('closing', 'is-closed');
    if (lock && front) { setTimeout(place, 50); setTimeout(place, reduce ? 0 : 1900); }
    setTimeout(function () { stage.classList.remove('closing'); }, reduce ? 0 : 1950);
    if (lock && stage.contains(document.activeElement)) lock.focus({ preventScroll: true });
  };
  if (lock) lock.addEventListener('click', function (e) { e.stopPropagation(); open(); });
  stage.querySelector('.arch-scene').addEventListener('click', function (e) {
    if (stage.classList.contains('is-closed')) { open(); return; }
    // phones: the box is small, so a tap that misses a card must not shut the lid
    if (e.target.closest('.ab-lid') && !window.matchMedia('(max-width: 860px), (hover: none)').matches) close();
  });
  stage.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();

// footer: copy email
document.querySelectorAll('.sf-copy').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var label = btn.querySelector('span');
    var done = function () { btn.classList.add('is-done'); label.textContent = 'Copied'; setTimeout(function () { btn.classList.remove('is-done'); label.textContent = 'Copy'; }, 1800); };
    var text = btn.getAttribute('data-copy');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { window.location.href = 'mailto:' + text; });
    else window.location.href = 'mailto:' + text;
  });
});

// ---------------------------------------------------------------------
// Box sounds: made with the Web Audio API (no files). Quiet by design,
// only after a click (browser rule), with an on/off switch that is remembered.
// ---------------------------------------------------------------------
(function () {
  var stage = document.querySelector('.arch-stage');
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!stage || !AC) return;
  var ctx = null, master = null, unlocked = false;
  var on = true;
  try { on = localStorage.getItem('boxSound') !== 'off'; } catch (e) {}

  function audio() {
    if (!ctx) { ctx = window.sfxCtx(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noise(dur) {
    var c = audio(), len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var s = c.createBufferSource(); s.buffer = buf; return s;
  }
  function env(g, t, peak, a, dcy) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  }
  function tone(freq, t, peak, a, dcy, type) {
    var c = audio(), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    env(g, t, peak, a, dcy); o.connect(g); g.connect(master);
    o.start(t); o.stop(t + a + dcy + 0.05);
  }
  // metallic latch click
  function latch(t) {
    var c = audio(), n = noise(0.05), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 6;
    env(g, t, 0.35, 0.002, 0.045); n.connect(bp); bp.connect(g); g.connect(master); n.start(t); n.stop(t + 0.06);
    var o = c.createOscillator(), g2 = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(2100, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    env(g2, t, 0.12, 0.002, 0.06); o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.08);
  }
  // soft whoosh of the lid
  function whoosh(t, dur) {
    var c = audio(), n = noise(dur), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1400, t + dur * 0.6); bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(master); n.start(t); n.stop(t + dur + 0.02);
  }
  function chime(freq, t, vol) {
    tone(freq, t, vol, 0.012, 1.4, 'sine');
    tone(freq * 2.01, t, vol * 0.28, 0.008, 0.6, 'sine');
  }

  // Minimal pack: tiny, quiet taps with no melody
  function blip(f, t, peak, a, dcy, f2) {
    var c = audio(), o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + dcy);
    env(g, t, peak, a, dcy); o.connect(g); g.connect(master); o.start(t); o.stop(t + a + dcy + 0.05);
  }
  function hiss(t, dur, type, from, to, vol) {
    var c = audio(), n = noise(dur), f = c.createBiquadFilter(), g = c.createGain();
    f.type = type; f.Q.value = type === 'bandpass' ? 0.9 : 0.7; f.frequency.setValueAtTime(from, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (to ? dur * 0.45 : 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + 0.02);
  }
  function playOpen() {
    if (!on) return;
    var t = audio().currentTime + 0.02;
    hiss(t, 0.02, 'highpass', 3000, 0, 0.08);           // latch tap
    hiss(t + 0.1, 0.5, 'bandpass', 600, 2400, 0.04);    // soft swoosh up
    blip(880, t + 0.55, 0.035, 0.004, 0.12);            // settle
  }
  var lastCard = -1, lastAt = 0;
  function playHover(i) {
    if (!on || !unlocked) return;
    var now = performance.now();
    if (i === lastCard && now - lastAt < 400) return;
    lastCard = i; lastAt = now;
    blip(1900 + i * 40, audio().currentTime + 0.005, 0.025, 0.002, 0.03, 1500);
  }

  // open: listen in the capture phase, before the box's own handler removes the closed state
  stage.addEventListener('click', function () {
    unlocked = true;
    if (stage.classList.contains('is-closed') && !stage.classList.contains('unlocking')) playOpen();
  }, true);
  // a click anywhere also counts as permission for sound (e.g. coming back with the box already open)
  document.addEventListener('pointerdown', function () { unlocked = true; if (on) audio(); }, { once: true });
  document.addEventListener('keydown', function () { unlocked = true; }, { once: true });

  stage.querySelectorAll('.ac').forEach(function (card, i) {
    card.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') playHover(i); });
    card.addEventListener('focus', function () { playHover(i); });
  });

  // phones: a tap on a card plays the card's note plus the soft click
  document.addEventListener('boxtap', function (e) { unlocked = true; lastCard = -1; playHover(e.detail); tapTick(); });
  function tapTick() {
    if (!on) return;
    var t = audio().currentTime + 0.003;
    blip(1200, t, 0.05, 0.001, 0.025, 700); hiss(t, 0.008, 'highpass', 4000, 0, 0.04);
  }
  document.addEventListener('sfxchange', function (e) { on = e.detail; });
})();

// ---------------------------------------------------------------------
// A soft tick on every click, on every page, with a sound switch in the footer.
// Shares the on/off setting with the box sounds.
// ---------------------------------------------------------------------
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ctx = null, out = null, on = true;
  try { on = localStorage.getItem('boxSound') !== 'off'; } catch (e) {}
  function audio() {
    if (!ctx) { ctx = window.sfxCtx(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tick(soft) {   // Minimal pack: a crisp little tap
    var c = audio(), t = c.currentTime + 0.003, k = soft ? 0.6 : 1;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1200, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.026);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * k, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
    var len = Math.floor(c.sampleRate * 0.008), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var n = c.createBufferSource(), hp = c.createBiquadFilter(), g2 = c.createGain();
    n.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 4000; g2.gain.value = 0.04 * k;
    n.connect(hp); hp.connect(g2); g2.connect(out); n.start(t);
  }
  document.addEventListener('click', function (e) {
    if (!on) return;
    var el = e.target.closest ? e.target : e.target.parentElement;
    if (el && el.closest('[data-sfx-self], .arch-stage.is-closed')) return;   // these play their own sound
    var interactive = el && el.closest('a, button, [role="button"], summary, label, input, select, textarea, .ac, [tabindex]');
    tick(!interactive);
  }, true);

  // the sound switch lives in the nav on every page
  var btn = document.querySelector('.tn-sound');
  if (!btn) return;
  var paint = function () {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on');
    btn.title = on ? 'Sound on' : 'Sound off';
    btn.classList.toggle('is-off', !on);
  };
  paint();
  btn.addEventListener('click', function () {
    on = !on;
    try { localStorage.setItem('boxSound', on ? 'on' : 'off'); } catch (e) {}
    paint();
    document.dispatchEvent(new CustomEvent('sfxchange', { detail: on }));
    if (on) tick(false);
  });
  document.addEventListener('sfxchange', function (e) { if (e.detail !== on) { on = e.detail; paint(); } });
})();

// NDA padlock: tap/click toggles the note (hover and focus also show it)
document.querySelectorAll('.nda-lock').forEach(function (btn) {
  var wrap = btn.parentElement;
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    var open = wrap.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
  });
  document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) { wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
});

// NDA card in the box: not openable, a short "locked" shake and thud on click
document.querySelectorAll('.ac-nda, .al-nda').forEach(function (c) {
  var no = function () {
    c.classList.remove('nda-no'); void c.offsetWidth; c.classList.add('nda-no');
    var AC = window.AudioContext || window.webkitAudioContext, on = true;
    try { on = localStorage.getItem('boxSound') !== 'off'; } catch (e) {}
    if (!AC || !on) return;
    var x = window.sfxCtx(); if (x.state === 'suspended') x.resume();
    [0, .1].forEach(function (dt) {   // Minimal pack: two soft low taps, "locked"
      var t = x.currentTime + dt, o = x.createOscillator(), g = x.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(260, t + .06);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .07);
      o.connect(g); g.connect(x.destination); o.start(t); o.stop(t + .1);
    });
  };
  c.setAttribute('data-sfx-self', '');
  c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); no(); });
  c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); no(); } });
});

// ---------------------------------------------------------------------
// Soothing cursor sound: a soft breeze that follows how fast the mouse moves.
// Mouse only, follows the sound switch, and starts after the first click (browser rule).
// ---------------------------------------------------------------------
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var on = true, ready = false, ctx = null, out, breeze, lp, lastX = 0, lastY = 0, lastT = 0, travel = 0, lastBell = 0, level = 0, raf = 0;
  try { on = localStorage.getItem('boxSound') !== 'off'; } catch (e) {}
  document.addEventListener('sfxchange', function (e) { on = e.detail; if (!on && breeze) breeze.gain.setTargetAtTime(0, ctx.currentTime, .05); });
  var notes = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];   // G major pentatonic, always in tune together
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = window.sfxCtx(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
    // looping soft noise -> low-pass = gentle air
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), b = 0;
    for (var i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }   // brown-ish noise, no hiss
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = .4;
    breeze = ctx.createGain(); breeze.gain.value = 0;
    src.connect(lp); lp.connect(breeze); breeze.connect(out); src.start();
  }
  function settle() {   // let the breeze fade out smoothly when the mouse stops
    level *= .9;
    if (breeze) { breeze.gain.setTargetAtTime(on ? level * .05 : 0, ctx.currentTime, .08); lp.frequency.setTargetAtTime(380 + level * 700, ctx.currentTime, .1); }
    raf = level > .01 ? requestAnimationFrame(settle) : 0;
  }
  // Browsers only allow sound after a click or key press. Try straight away (works once the visitor
  // has interacted with the site), and on every click/key until the audio is actually running.
  var unlock = function () { ready = true; if (on) start(); };
  ['pointerdown', 'keydown', 'touchend', 'click'].forEach(function (t) { document.addEventListener(t, unlock, { capture: true, passive: true }); });
  window.addEventListener('pageshow', function () { if (ctx && ctx.state !== 'running') ctx.resume(); });
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var now = performance.now(), dt = Math.max(16, now - lastT), dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX; lastY = e.clientY; lastT = now;
    if (!on || dist > 400) return;
    if (!ctx) { try { start(); } catch (err) { return; } }
    if (ctx.state !== 'running') { ctx.resume(); if (!ready && !(navigator.userActivation && navigator.userActivation.hasBeenActive)) return; }
    level = Math.min(1, Math.max(level, dist / dt / 2.5));   // speed in px/ms -> 0..1
    if (!raf) raf = requestAnimationFrame(settle);
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) breeze.gain.setTargetAtTime(0, ctx.currentTime, .05); else if (ctx.state !== 'running') ctx.resume();
  });
})();

// ---------------------------------------------------------------------
// Loader: first page of a visit. Shows load progress, then asks
// "Enter with sound" / "Enter quietly". That click is what lets the browser play sound.
// ---------------------------------------------------------------------
(function () {
  var ld = document.querySelector('.ld');
  if (!ld) return;
  if (!document.documentElement.classList.contains('needs-enter')) { ld.remove(); return; }
  var bar = ld.querySelector('.ld-prog i'), pct = ld.querySelector('.ld-prog span');
  var t0 = performance.now(), MIN = 1900, shown = 0, loaded = document.readyState === 'complete';
  window.addEventListener('load', function () { loaded = true; });
  function real() {
    var imgs = [].slice.call(document.images), done = imgs.filter(function (i) { return i.complete; }).length;
    return loaded ? 1 : imgs.length ? done / imgs.length * .9 : .5;
  }
  (function tick() {
    var el = performance.now() - t0, target = Math.min(real(), el / MIN);
    if (el > 6000) target = 1;                       // never keep people waiting
    shown += (target - shown) * .12; if (target === 1 && shown > .985) shown = 1;
    bar.style.setProperty('--p', shown); pct.textContent = Math.round(shown * 100) + '%';
    if (shown < 1) requestAnimationFrame(tick);
    else setTimeout(function () { ld.classList.add('is-ready'); ld.querySelector('.ld-sound').focus({ preventScroll: true }); }, 250);
  })();
  function chime() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    var c = window.sfxCtx(), t = c.currentTime + .03;
    [[880, .1], [1318.51, .18]].forEach(function (n, k) {   // Minimal pack: a two-note "ready"
      var o = c.createOscillator(), g = c.createGain(), tt = t + k * .09;
      o.type = 'sine'; o.frequency.value = n[0];
      g.gain.setValueAtTime(.0001, tt); g.gain.exponentialRampToValueAtTime(.045, tt + .004); g.gain.exponentialRampToValueAtTime(.0001, tt + n[1]);
      o.connect(g); g.connect(c.destination); o.start(tt); o.stop(tt + n[1] + .05);
    });
  }
  function enter(withSound) {
    try { sessionStorage.setItem('entered', '1'); localStorage.setItem('boxSound', withSound ? 'on' : 'off'); } catch (e) {}
    document.dispatchEvent(new CustomEvent('sfxchange', { detail: withSound }));
    if (withSound) chime();
    ld.classList.add('is-out');
    setTimeout(function () { document.documentElement.classList.remove('needs-enter'); ld.remove(); }, 950);
  }
  ld.querySelector('.ld-sound').addEventListener('click', function () { enter(true); });
  ld.querySelector('.ld-quiet').addEventListener('click', function () { enter(false); });
})();

/* Smooth wheel scrolling (desktop mouse/trackpad). Uses the real page scroll, so sticky bits,
   reveals and anchors all keep working. Phones and reduced-motion keep native scrolling. */
(function () {
  if (!window.requestAnimationFrame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var root = document.documentElement, cur = scrollY, tgt = scrollY, raf = 0, last = 0;
  var maxY = function () { return root.scrollHeight - innerHeight; };
  var go = function (y) { try { window.scrollTo({ top: y, behavior: 'instant' }); } catch (e) { window.scrollTo(0, y); } };
  function loop(now) {
    var dt = Math.min(64, now - (last || now - 16)); last = now;
    cur += (tgt - cur) * (1 - Math.exp(-dt / 95));      // eased glide, same feel at 60 and 120 Hz
    if (Math.abs(tgt - cur) < 0.4) { cur = tgt; go(cur); raf = 0; last = 0; return; }
    go(cur); raf = requestAnimationFrame(loop);
  }
  // let inner scroll areas (menus, code blocks, side lists) scroll on their own
  function innerScroller(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      var oy = getComputedStyle(el).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
    }
    return false;
  }
  window.addEventListener('wheel', function (e) {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (getComputedStyle(document.body).overflowY === 'hidden' || getComputedStyle(root).overflowY === 'hidden') return;
    var dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
    if (innerScroller(e.target, dy)) return;
    e.preventDefault();
    if (!raf) cur = tgt = scrollY;
    tgt = Math.max(0, Math.min(maxY(), tgt + dy));
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: false });
  // keyboard, scrollbar drag, anchor jumps: follow whatever the page did
  window.addEventListener('scroll', function () { if (!raf) cur = tgt = scrollY; }, { passive: true });
  window.addEventListener('resize', function () { tgt = Math.min(tgt, maxY()); });
})();
