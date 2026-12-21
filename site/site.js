/* Shared page script: paints the cast, the logo and wordmark, reveals stickers on
   scroll, and plays the reminder sounds. Load after art.js. */
(function () {
  const B = window.Bloop;
  B.paint();
  document.querySelectorAll('.js-mark').forEach(e => (e.innerHTML = B.art.mark()));
  document.querySelectorAll('.js-wm').forEach(e => (e.innerHTML = B.art.wordmark()));

  /* stickers land as they scroll in */
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  B.reveal = (root = document) => root.querySelectorAll('[data-reveal]').forEach(el => (io ? io.observe(el) : el.classList.add('in')));
  B.reveal();

  /* Reminder sounds, synthesised with the same notes as scripts/make-sounds.py in the app. */
  let ctx = null;
  const G5 = 783.99, A5 = 880, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98;
  const bell = [[1, 1], [2.76, .25], [5.4, .08]];
  const mar = [[1, 1], [4, .18], [10, .04]];
  const note = (t0, f, dur, vol, decay, harm = [[1, 1], [2, .35], [3, .12]], attack = .005) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.setTargetAtTime(0, t0 + attack, 1 / decay);
    g.connect(ctx.destination);
    harm.forEach(([k, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = f * k;
      og.gain.value = a;
      o.connect(og).connect(g);
      o.start(t0);
      o.stop(t0 + dur);
    });
  };
  const SOUNDS = {
    default: t => { note(t, 880, .5, .22, 7); note(t + .16, 1320, .6, .22, 6); },
    chime: t => { note(t, C6, 1.4, .18, 3.2, bell); note(t + .18, E6, 1.4, .18, 3.2, bell); note(t + .36, G6, 1.6, .18, 2.6, bell); },
    pop: t => { [0, .16].forEach((s, i) => { for (let k = 0; k < 6; k++) note(t + s + k * .006, (i ? 1250 : 900) * (1 - .03 * k), .07, .1, 30, [[1, 1], [2, .2]], .001); }); note(t + .32, G6, .5, .12, 8); },
    twinkle: t => [C6, E6, G6, C6 * 2, G6, C6 * 2].forEach((f, i) => note(t + i * .09, f, .7, .14, 7, bell)),
    party: t => [[G5, 0], [G5, .14], [A5, .28], [C6, .42], [E6, .7], [D6, .84], [C6, .98]].forEach(([f, s]) => note(t + s, f, .6, .2, 6.5, mar)),
    ring: t => [0, .9].forEach(b => { for (let k = 0; k < 10; k++) note(t + b + k * .045, k % 2 ? C6 * 1.12 : E6, .05, .12, 4, [[1, 1], [3, .3]], .002); }),
  };
  B.sound = id => {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      (SOUNDS[id] || SOUNDS.default)(ctx.currentTime + .02);
    } catch (e) { /* no audio here, the pads still animate */ }
  };
  B.soundLength = { default: 900, chime: 2000, pop: 850, twinkle: 1300, party: 1800, ring: 1700 };

  /* sound pads: <div class="pads js-pads"></div> */
  const PADS = [['default', 'phone default', 'whatever your phone plays'], ['chime', 'chime', 'soft, three bells'], ['pop', 'pop', 'two bubbles, gone'], ['twinkle', 'twinkle', 'sparkly, rising'], ['party', 'party', 'da-da-da-daa'], ['ring', 'ring ring', 'for deep sleepers']];
  document.querySelectorAll('.js-pads').forEach(wrap => {
    wrap.innerHTML = PADS.map(([id, l, s], i) => `<button class="pad" type="button" data-s="${id}" aria-pressed="${i === 0}"><span>${l}<br><small>${s}</small></span><span class="wave" aria-hidden="true">${'<i></i>'.repeat(9)}</span></button>`).join('');
    wrap.addEventListener('click', e => {
      const b = e.target.closest('.pad'); if (!b) return;
      wrap.querySelectorAll('.pad').forEach(x => x.setAttribute('aria-pressed', x === b));
      b.classList.add('playing');
      B.sound(b.dataset.s);
      clearTimeout(b._t);
      b._t = setTimeout(() => b.classList.remove('playing'), B.soundLength[b.dataset.s] || 1200);
      wrap.dispatchEvent(new CustomEvent('pick', { detail: b.dataset.s }));
    });
  });

  /* Nothing on the page may jump when a toy is used. A box whose content swaps reserves room for its tallest state:
     each state is laid out once in a hidden copy, and the tallest becomes the box's min-height.
     states: array (or a function returning one) of html strings, or functions that edit the copy. sel: the part that swaps. */
  const steadies = [];
  const measure = ({ host, states, sel }) => {
    const cs = getComputedStyle(host), c = host.cloneNode(true);
    if (!parseFloat(cs.width)) return;
    c.style.cssText += `;position:absolute;inset:0 auto auto 0;visibility:hidden;pointer-events:none;min-height:0;height:auto;width:${cs.width}`;
    host.after(c);
    const t = sel ? c.querySelector(sel) : c;
    let h = 0;
    (typeof states === 'function' ? states() : states).forEach(s => { if (typeof s === 'function') s(t); else t.innerHTML = s; h = Math.max(h, parseFloat(getComputedStyle(c).height)); });
    c.remove();
    host.style.minHeight = Math.ceil(h) + 'px';
  };
  B.steady = (host, states, sel) => { const s = { host, states, sel }; steadies.push(s); measure(s); if (B.fit) B.fit(); return () => measure(s); };

  B.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* screenshot reader toy: <div class="js-shot"></div> */
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  document.querySelectorAll('.js-shot').forEach(host => {
    host.innerHTML = `<div class="shot">
      <div class="ss" aria-label="A screenshot of a birthday list"><div class="hd">birthdays</div>
        <div class="r"><i style="background:#FFB8D6"></i>aman<span>today</span></div>
        <div class="r"><i style="background:#BFD6FF"></i>riya kapoor<span>tomorrow</span></div>
        <div class="r"><i style="background:#FFE58A"></i>dev<span>sunday</span></div>
        <div class="r"><i style="background:#CDEFD9"></i>neha s<span>dec 20</span></div>
        <div class="r"><i style="background:#C9C0F2"></i>zoe<span>jan 3</span></div>
        <span class="scan"></span></div>
      <div class="out" aria-live="polite"><p class="empty">press <b>read it</b> and watch the names come across.</p></div>
    </div><button class="btn small cream" type="button" style="margin-top:12px">read it</button>`;
    const shot = host.querySelector('.shot'), out = host.querySelector('.out');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const plus = d => { const x = new Date(today); x.setDate(x.getDate() + d); return `${x.getDate()} ${MON[x.getMonth()]}`; };
    const toSun = (7 - today.getDay()) % 7;
    const found = [['aman', plus(0), 'today'], ['riya kapoor', plus(1), 'tomorrow'], ['dev', plus(toSun), toSun ? `in ${toSun} days` : 'today'], ['neha s', '20 dec', 'birthday'], ['zoe', '3 jan', 'birthday']];
    const result = () => found.map(([n, d, s], i) => `<div class="row" style="--i:${i}"><span class="tile t-pink">${B.art.wick({ calm: 1 })}</span><div class="who"><b>${n}</b><span>${s}</span></div><div class="when"><b>${d}</b></div></div>`).join('') + '<p class="small" style="padding:8px 0;font-weight:700">5 found. add 5 people</p>';
    B.steady(out, () => [result()]);
    host.querySelector('button').addEventListener('click', () => {
      shot.classList.remove('reading', 'done'); void shot.offsetWidth; shot.classList.add('reading');
      out.innerHTML = '<p class="empty">reading…</p>';
      const rows = [...shot.querySelectorAll('.ss .r')];
      rows.forEach((r, i) => setTimeout(() => { rows.forEach(x => x.classList.remove('hl')); r.classList.add('hl'); }, 200 + i * 230));
      setTimeout(() => {
        rows.forEach(x => x.classList.remove('hl'));
        out.innerHTML = result(); shot.classList.add('done');
        if (B.sound) B.sound('pop');
      }, 1450);
    });
  });

  /* Fit each section to the screen. A section slightly taller than the window is scaled down (CSS zoom
     on its .wrap) until it fits. Mouse-driven laptops and desktops only, and never below 88%: past that
     the text gets too small to read, so the section keeps its full size and scrolls as usual.
     A section opts out with data-nofit. */
  const FIT_MIN = .88;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const fitAll = () => {
    steadies.forEach(measure);
    const W = innerWidth, H = innerHeight;
    document.querySelectorAll('body > header.band, main > section.band, body > section.band, body > section.duel, main > section.duel').forEach(sec => {
      if (sec.hasAttribute('data-nofit')) return;
      // Sections without a .wrap (a full-bleed split) scale as a whole.
      // An opening section scales only its content, so the nav is the same size on every page.
      const full = sec.querySelector(':scope > .wrap') || sec;
      const nav = full.querySelector(':scope > .nav');
      const wrap = (nav && full.querySelector(':scope > .ph-grid')) || full;
      wrap.style.zoom = '';
      wrap.setAttribute('data-fit-wrap', '');
      if (W < 900 || !mouse.matches) return;
      const cs = getComputedStyle(sec);
      const room = wrap === sec ? H : H - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (wrap === full || !nav ? 0 : nav.offsetHeight);
      let h = wrap.getBoundingClientRect().height;
      if (h <= room + 1) return;
      let z = room / h;
      if (z < FIT_MIN) return;
      wrap.style.zoom = z;
      // Zoom lets text reflow into wider lines, so measure once more and settle.
      h = wrap.getBoundingClientRect().height;
      if (h > room + 1) { z *= room / h; wrap.style.zoom = z < FIT_MIN ? '' : z; }
    });
  };
  let fitT = 0;
  B.fit = () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 60); };
  fitAll();
  addEventListener('resize', B.fit);
  addEventListener('load', B.fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(B.fit);
  // Only the window's own size triggers a refit. Never a click: rescaling a section under someone's finger makes the page jump.

  /* Counters. Downloads and installs: unique people, counted by this site (/api/stats). Visitors: one
     anonymous +1 per browser, live site only. A number shows only once it has really loaded. */
  const COUNTER = 'https://abacus.jasoncameron.dev', KEY = 'b7f20c9e41/visitors';
  const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
  const json = u => fetch(u, { referrerPolicy: 'no-referrer' }).then(r => (r.ok ? r.json() : Promise.reject(r.status)));
  const show = (name, n) => {
    const el = document.querySelector(`#tally [data-n="${name}"]`);
    if (!el || !Number.isFinite(n) || n < 1) return;
    el.textContent = n.toLocaleString('en');
    el.parentElement.hidden = false;
    el.closest('#tally').hidden = false;
  };
  const board = document.getElementById('tally');
  /* a browser that cannot remember it was counted is not counted, so nobody counts twice */
  const fresh = location.hostname === 'bloop-bday.vercel.app' && !keep.get('bloop-counted') && keep.set('bloop-counted', '1');
  if (fresh || board) json(`${COUNTER}/${fresh ? 'hit' : 'get'}/${KEY}`).then(d => show('visitors', d.value)).catch(() => {});
  if (board) json('/api/stats').then(d => { show('downloads', d.downloads); show('installs', d.installs); }).catch(() => {});

  /* Download buttons carry this browser's random id, so downloading again (or for every update)
     still counts once. Without storage the server falls back to address + browser. */
  let dl = keep.get('bloop-dl');
  if (!dl) {
    dl = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    if (!keep.set('bloop-dl', dl)) dl = '';
  }
  if (dl) document.querySelectorAll('a[href="/download"]').forEach(a => { a.href = `/download?v=${dl}`; });
})();
