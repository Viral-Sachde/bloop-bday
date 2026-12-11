/* Bloop art kit: the cast, props and grain filters as SVG strings.
   Bodies go through #spray (speckled airbrush edge); faces stay crisp on top.
   Usage: <span data-art="mikan" data-hat="1"></span>, then Bloop.paint(). */
(function () {
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <filter id="spray" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="b"/>
    <feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 0" result="c"/>
    <feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>
    <feTurbulence type="fractalNoise" baseFrequency=".95" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.4 0 0 0 0" result="na"/>
    <feComposite in="a" in2="na" operator="arithmetic" k2="1" k3=".9" k4="-.62" result="m"/>
    <feComponentTransfer in="m" result="mt"><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer>
    <feComposite in="c" in2="mt" operator="in"/>
  </filter>
  <filter id="fuzz" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/>
    <feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 0" result="c"/>
    <feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>
    <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 0 0 0 0" result="na"/>
    <feComposite in="a" in2="na" operator="arithmetic" k2="1" k3="1" k4="-.72" result="m"/>
    <feComponentTransfer in="m" result="mt"><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer>
    <feComposite in="c" in2="mt" operator="in"/>
  </filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
  <radialGradient id="gOrange" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFC56B"/><stop offset=".42" stop-color="#F7821F"/><stop offset=".8" stop-color="#E0560F"/><stop offset="1" stop-color="#B53D09"/></radialGradient>
  <radialGradient id="gLeaf" cx=".3" cy=".3" r=".9"><stop offset="0" stop-color="#7FE07A"/><stop offset="1" stop-color="#1F8A3B"/></radialGradient>
  <linearGradient id="gWax" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#EEEAFB"/><stop offset="1" stop-color="#B8ADE3"/></linearGradient>
  <linearGradient id="gFlame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF2A8"/><stop offset=".5" stop-color="#FFC43D"/><stop offset="1" stop-color="#FF7A1A"/></linearGradient>
  <radialGradient id="gPink" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFC2DC"/><stop offset=".55" stop-color="#FF7DB4"/><stop offset="1" stop-color="#D93A86"/></radialGradient>
  <radialGradient id="gGreen" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#B8F59A"/><stop offset=".55" stop-color="#5BD26A"/><stop offset="1" stop-color="#249B45"/></radialGradient>
  <radialGradient id="gMilk" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#F4EEE3"/><stop offset="1" stop-color="#CFC4D8"/></radialGradient>
  <radialGradient id="gBlue" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#8EC0FF"/><stop offset=".5" stop-color="#3B7BEA"/><stop offset="1" stop-color="#1B43A6"/></radialGradient>
  <radialGradient id="gStar" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#FFF3A6"/><stop offset=".55" stop-color="#FFD23F"/><stop offset="1" stop-color="#F09A14"/></radialGradient>
  <radialGradient id="gPeachy" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFD9A8"/><stop offset=".5" stop-color="#FFA552"/><stop offset="1" stop-color="#E06A1A"/></radialGradient>
  <linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F1E6F5"/></linearGradient>
  <linearGradient id="gTree" x1="0" x2="1"><stop offset="0" stop-color="#3CC062"/><stop offset=".6" stop-color="#1E8E45"/><stop offset="1" stop-color="#14663A"/></linearGradient>
  <linearGradient id="gBurst" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF4FA6"/><stop offset="1" stop-color="#FF7A1A"/></linearGradient>
  </defs></svg>`;

  const blush = (x, y, rx = 7, ry = 4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FF6FA0" opacity=".55" filter="url(#soft)"/>`;
  const dotEyes = (x1, x2, y, r = 2.6) => `<ellipse cx="${x1}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="#2A1712"/><ellipse cx="${x2}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="#2A1712"/><circle cx="${x1 + .8}" cy="${y - 1}" r=".9" fill="#fff"/><circle cx="${x2 + .8}" cy="${y - 1}" r=".9" fill="#fff"/>`;
  const svg = (vb, body, label) => `<svg viewBox="${vb}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} preserveAspectRatio="xMidYMid meet">${body}</svg>`;

  /* seeded random for repeated texture */
  const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const art = {
    /* Mikan, the host: a tangerine. Optional party hat. */
    mikan(o = {}) {
      const r = rng(11);
      let pores = '';
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, d = 10 + r() * 30;
        pores += `<circle cx="${(60 + Math.cos(a) * d).toFixed(1)}" cy="${(72 + Math.sin(a) * d).toFixed(1)}" r="${(.7 + r() * .7).toFixed(2)}" fill="#C2470B" opacity=".5"/>`;
      }
      const hat = o.hat ? `<g filter="url(#spray)"><path d="M40 36 L56 -6 L74 34 Q57 41 40 36Z" fill="#EE4FA8"/><path d="M44 25 L68 18 L70 24 L45 31Z M50 11 L63 7 L65 13 L48 17Z" fill="#FFD23F"/><circle cx="56" cy="-7" r="7" fill="#FFD23F"/></g>` : '';
      const leaf = `<g filter="url(#spray)"><path d="M62 30 C68 16 84 13 92 18 C86 28 74 33 62 30Z" fill="url(#gLeaf)"/><path d="M58 31 C59 26 61 23 63 21" stroke="#4A2A10" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
      return svg(o.hat ? '0 -16 120 136' : '0 0 120 120',
        `<g filter="url(#spray)"><circle cx="60" cy="72" r="45" fill="url(#gOrange)"/></g>${pores}
        <ellipse cx="42" cy="52" rx="10" ry="6" fill="#fff" opacity=".35" filter="url(#soft)" transform="rotate(-30 42 52)"/>
        ${leaf}${hat}${dotEyes(51, 70, 74, 2.8)}${blush(41, 82)}${blush(80, 82)}
        <path d="M57 81 Q60.5 84.5 64 81" stroke="#2A1712" stroke-width="1.8" fill="none" stroke-linecap="round"/>`, 'Mikan the tangerine');
    },

    /* Wick, the candle who panics about midnight. */
    wick(o = {}) {
      return svg('0 0 120 170',
        `<defs><clipPath id="wkc"><rect x="28" y="44" width="64" height="140" rx="14"/></clipPath></defs>
        <g filter="url(#spray)"><rect x="28" y="44" width="64" height="140" rx="14" fill="url(#gWax)"/>
        <g clip-path="url(#wkc)" fill="#FF8CC0" opacity=".55"><path d="M10 150 L110 112 L110 124 L10 162Z M10 182 L110 144 L110 156 L10 194Z"/></g></g>
        <path d="M60 44 L60 32" stroke="#2A1712" stroke-width="3" stroke-linecap="round"/>
        <g filter="url(#spray)"><path d="M60 2 C70 16 72 26 60 34 C48 26 50 16 60 2Z" fill="url(#gFlame)"/></g>
        <path d="M45 18 L44 10 M52 14 L52 6" stroke="#2A1712" stroke-width="2.2" stroke-linecap="round" opacity="${o.calm ? 0 : 1}"/>
        <path d="M98 22 C102 28 103 32 99 34 C95 33 95 29 98 22Z M106 44 C109 49 110 52 107 54 C104 53 104 50 106 44Z" fill="#8FD0FF" opacity="${o.calm ? 0 : 1}"/>
        ${o.calm ? `<ellipse cx="50" cy="82" rx="3.2" ry="3.9" fill="#2A1712"/><ellipse cx="70" cy="82" rx="3.2" ry="3.9" fill="#2A1712"/><circle cx="51" cy="80.6" r="1.1" fill="#fff"/><circle cx="71" cy="80.6" r="1.1" fill="#fff"/>` :
        `<path d="M37 64 L52 68 M68 66 L84 60" stroke="#2A1712" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="47" cy="81" rx="11" ry="12" fill="#fff" stroke="#2A1712" stroke-width="2.6"/>
        <ellipse cx="73" cy="80" rx="11" ry="12" fill="#fff" stroke="#2A1712" stroke-width="2.6"/>
        <circle cx="53" cy="83" r="4.6" fill="#2A1712"/><circle cx="79" cy="82" r="4.6" fill="#2A1712"/>`}
        ${blush(37, 98, 7, 4)}${blush(84, 97, 7, 4)}
        ${o.calm ? `<path d="M54 94 Q60 99 66 94" stroke="#2A1712" stroke-width="2.4" fill="none" stroke-linecap="round"/>` :
          `<path d="M49 101 Q60 96 72 101 L70 116 Q60 123 51 116Z" fill="#5B1236" stroke="#2A1712" stroke-width="2.2" stroke-linejoin="round"/><path d="M53 115 Q60 109 68 115 Q60 121 53 115Z" fill="#FF6FA0"/>`}`, 'Wick the candle');
    },

    /* The gang: three balloons, always celebrating. */
    gang() {
      const b = (x, y, r, g, rot) => `<path d="M${x} ${y + r} q-4 14 3 24 q6 10 -2 22" stroke="#2A1712" stroke-width="1.4" fill="none" opacity=".7"/>
        <g filter="url(#spray)"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.1}" fill="url(#${g})" transform="rotate(${rot} ${x} ${y})"/><path d="M${x - 3} ${y + r * 1.1 + 3} L${x + 3} ${y + r * 1.1 + 3} L${x} ${y + r * 1.1 - 1}Z" fill="#2A1712" opacity=".5"/></g>
        <ellipse cx="${x - r * .4}" cy="${y - r * .45}" rx="${r * .22}" ry="${r * .14}" fill="#fff" opacity=".6" transform="rotate(-35 ${x} ${y})"/>
        ${dotEyes(x - 6, x + 6, y + 2, 2.2)}${blush(x - 11, y + 8, 4.5, 2.8)}${blush(x + 11, y + 8, 4.5, 2.8)}`;
      return svg('0 0 120 120', b(36, 40, 22, 'gPink', -12) + b(84, 36, 21, 'gGreen', 10) + b(60, 66, 20, 'gMilk', 0), 'The gang, three balloons');
    },

    /* Mumble, the blob who forgets. Used for empty and error states. */
    mumble() {
      return svg('0 0 120 120',
        `<g filter="url(#fuzz)"><path d="M16 58 C6 50 6 40 14 36 C22 42 26 48 26 56Z M104 58 C114 50 114 40 106 36 C98 42 94 48 94 56Z" fill="#3DB45A"/>
        <ellipse cx="60" cy="72" rx="42" ry="36" fill="url(#gBlue)"/></g>
        <path d="M45 70 Q49 74 53 70 M67 70 Q71 74 75 70" stroke="#0F1E4A" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        ${blush(40, 80, 6, 3.5)}${blush(80, 80, 6, 3.5)}<ellipse cx="60" cy="82" rx="2.6" ry="2" fill="#0F1E4A"/>`, 'Mumble the blob');
    },

    cloud(o = {}) {
      return svg('0 0 300 130', `<g filter="url(#fuzz)" fill="url(#gCloud)"><ellipse cx="90" cy="82" rx="70" ry="34"/><ellipse cx="150" cy="58" rx="62" ry="44"/><ellipse cx="214" cy="84" rx="66" ry="30"/><rect x="40" y="80" width="220" height="34" rx="17"/></g>`, '');
    },
    tree() {
      return svg('0 0 100 260', `<g filter="url(#fuzz)"><path d="M50 6 C58 60 84 120 92 220 L8 220 C16 120 42 60 50 6Z" fill="url(#gTree)"/><rect x="44" y="214" width="12" height="40" fill="#5A3A1E"/></g>`, '');
    },
    flower() {
      let p = '';
      for (let i = 0; i < 6; i++) p += `<ellipse cx="20" cy="9" rx="6" ry="9" fill="#FFD23F" transform="rotate(${i * 60} 20 20)"/>`;
      return svg('0 0 40 40', `<g filter="url(#spray)">${p}<circle cx="20" cy="20" r="6" fill="#F26B1D"/></g>`, '');
    },
    sparkle(o = {}) {
      return svg('0 0 40 40', `<path d="M20 2 C22 16 24 18 38 20 C24 22 22 24 20 38 C18 24 16 22 2 20 C16 18 18 16 20 2Z" fill="${o.color || '#FFD23F'}"/>`, '');
    },
    burst(o = {}) {
      const n = 16, pts = [];
      for (let i = 0; i < n * 2; i++) {
        const a = i / (n * 2) * Math.PI * 2, d = i % 2 ? 78 : 96;
        pts.push((100 + Math.cos(a) * d).toFixed(1) + ',' + (100 + Math.sin(a) * d).toFixed(1));
      }
      return svg('0 0 200 200', `<g filter="url(#spray)"><polygon points="${pts.join(' ')}" fill="url(#gBurst)"/></g>
        <text x="100" y="${o.l2 ? 92 : 110}" text-anchor="middle" font-family="Geist,system-ui,sans-serif" font-weight="800" font-size="34" fill="#FFF8EE" letter-spacing="-1">${o.l1 || ''}</text>
        ${o.l2 ? `<text x="100" y="128" text-anchor="middle" font-family="Geist,system-ui,sans-serif" font-weight="800" font-size="34" fill="#FFF8EE" letter-spacing="-1">${o.l2}</text>` : ''}`, (o.l1 || '') + ' ' + (o.l2 || ''));
    },
  };

  /* Brand mark: a pink balloon whose face is a clock stuck at 12:00. Transparent, sits on a .t-go tile. */
  art.mark = () => svg('0 0 120 120', `
    <path d="M60 94 q-7 7 1 13 q8 6 -1 14" stroke="#231B1B" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g filter="url(#spray)"><ellipse cx="60" cy="50" rx="35" ry="39" fill="url(#gPink)"/><path d="M53 95 L67 95 L60 86Z" fill="#C92F86"/></g>
    <ellipse cx="44" cy="30" rx="8" ry="5" fill="#fff" opacity=".55" transform="rotate(-35 44 30)"/>
    <circle cx="60" cy="52" r="22" fill="#FBF8F2"/>
    <g fill="#231B1B"><rect x="58.5" y="32" width="3" height="5" rx="1"/><rect x="78" y="50.5" width="5" height="3" rx="1"/><rect x="58.5" y="67" width="3" height="5" rx="1"/><rect x="37" y="50.5" width="5" height="3" rx="1"/></g>
    <path d="M60 52 V36" stroke="#231B1B" stroke-width="3.4" stroke-linecap="round"/><path d="M60 52 V42" stroke="#231B1B" stroke-width="6" stroke-linecap="round"/>
    <circle cx="60" cy="52" r="3.4" fill="#EE4FA8"/>
    <path d="M98 10 C99.4 18 100 18.6 108 20 C100 21.4 99.4 22 98 30 C96.6 22 96 21.4 88 20 C96 18.6 96.6 18 98 10Z" fill="#FFD23F"/>`, 'Bloop');
  art.wordmark = () => `<span class="wm" aria-label="bloop">blo<i class="clk">o</i>p</span>`;

  /* Avatars mean the occasion: candle = birthday, pair = anniversary, star = a day you name. */
  art.pair = () => svg('0 0 120 120', `
    <g filter="url(#spray)"><circle cx="42" cy="74" r="27" fill="url(#gOrange)"/><circle cx="80" cy="74" r="27" fill="url(#gPeachy)"/>
    <path d="M44 48 C47 40 55 38 60 41 C56 47 50 49 44 48Z M80 48 C77 40 69 38 64 41 C68 47 74 49 80 48Z" fill="url(#gLeaf)"/>
    <path d="M60 30 C60 22 50 20 49 28 C48 35 60 40 60 44 C60 40 72 35 71 28 C70 20 60 22 60 30Z" fill="#EE4FA8"/></g>
    <path d="M33 74 q3 3 6 0 M45 74 q3 3 6 0 M71 74 q3 3 6 0 M83 74 q3 3 6 0" stroke="#2A1712" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${blush(34, 82, 5, 3)}${blush(89, 82, 5, 3)}`, 'Anniversary pair');
  art.star = () => svg('0 0 120 120', `
    <g filter="url(#spray)"><path d="M60 12 C64 12 66 34 72 40 C78 46 106 44 107 50 C108 56 84 66 82 74 C80 82 92 104 87 108 C82 112 66 94 60 94 C54 94 38 112 33 108 C28 104 40 82 38 74 C36 66 12 56 13 50 C14 44 42 46 48 40 C54 34 56 12 60 12Z" fill="url(#gStar)"/></g>
    ${dotEyes(52, 68, 62, 2.6)}${blush(45, 72, 5, 3)}${blush(75, 72, 5, 3)}
    <path d="M56 71 Q60 75 64 71" stroke="#2A1712" stroke-width="1.8" fill="none" stroke-linecap="round"/>`, 'Custom day star');


  /* --- toy-box cast: each one animates through class hooks styled in site.css --- */
  /* Snap: a phone that takes a screenshot. .a-flash pops, .a-pic slides out */
  art.snap = () => svg('0 0 120 130', `
    <g class="a-pic"><g filter="url(#spray)"><rect x="70" y="58" width="40" height="48" rx="3" fill="#FBF8F2"/><rect x="74" y="62" width="32" height="30" fill="#5A55DA"/><circle cx="84" cy="74" r="5" fill="#FFD23F"/><path d="M74 92 L86 80 L94 87 L100 82 L106 92Z" fill="#22D36B"/></g></g>
    <g class="a-body"><g filter="url(#spray)"><rect x="24" y="14" width="56" height="100" rx="12" fill="#231B1B"/><rect x="30" y="24" width="44" height="80" rx="6" fill="url(#gBlue)"/></g>
    ${dotEyes(45, 59, 56, 3)}${blush(40, 64, 5, 3)}${blush(64, 64, 5, 3)}
    <path d="M47 66 Q52 72 57 66" stroke="#2A1712" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <rect x="44" y="18" width="16" height="3" rx="1.5" fill="#3A302E"/></g>
    <g class="a-flash"><circle cx="52" cy="60" r="44" fill="#FFF8D8" opacity=".9" filter="url(#soft)"/><path d="M52 6 L56 22 L52 18 L48 22Z M96 60 L80 64 L84 60 L80 56Z M8 60 L24 56 L20 60 L24 64Z" fill="#FFD23F"/></g>`, 'Snap, a phone taking a screenshot');

  /* Boomy: a speaker that throws notes. .a-cone thumps, .a-note floats */
  art.boomy = () => svg('0 0 130 130', `
    <g class="a-note n1"><path d="M96 40 v-22 l14 -4 v20" stroke="#231B1B" stroke-width="3" fill="none"/><ellipse cx="93" cy="41" rx="5" ry="4" fill="#EE4FA8"/><ellipse cx="107" cy="35" rx="5" ry="4" fill="#EE4FA8"/></g>
    <g class="a-note n2"><path d="M18 34 v-18" stroke="#231B1B" stroke-width="3"/><path d="M18 16 q8 4 6 12" stroke="#231B1B" stroke-width="3" fill="none"/><ellipse cx="15" cy="35" rx="5" ry="4" fill="#22D36B"/></g>
    <g class="a-note n3"><path d="M110 76 v-16" stroke="#231B1B" stroke-width="3"/><ellipse cx="107" cy="77" rx="5" ry="4" fill="#FFD23F"/></g>
    <g filter="url(#spray)"><rect x="30" y="30" width="64" height="88" rx="16" fill="url(#gPink)"/></g>
    <g class="a-cone"><g filter="url(#spray)"><circle cx="62" cy="88" r="20" fill="#231B1B"/><circle cx="62" cy="88" r="9" fill="#3A302E"/></g></g>
    ${dotEyes(53, 71, 50, 2.8)}${blush(46, 58, 5, 3)}${blush(78, 58, 5, 3)}
    <path d="M56 58 Q62 64 68 58" stroke="#2A1712" stroke-width="2.2" fill="none" stroke-linecap="round"/>`, 'Boomy, a speaker playing a tune');

  /* Scrolly: a paper scroll that keeps unrolling. .a-paper grows, .a-lines draw */
  art.scrolly = () => svg('0 0 120 140', `
    <g class="a-paper"><g filter="url(#spray)"><rect x="30" y="34" width="60" height="96" fill="#FBF8F2"/></g>
    <g class="a-lines" stroke-linecap="round" stroke-width="5"><path d="M40 92 h40" stroke="#FFD23F"/><path d="M40 104 h30" stroke="#EE4FA8"/><path d="M40 116 h36" stroke="#22D36B"/></g></g>
    <g filter="url(#spray)"><rect x="22" y="22" width="76" height="30" rx="15" fill="#F2E6CF"/><circle cx="24" cy="37" r="9" fill="#E0C79C"/><circle cx="96" cy="37" r="9" fill="#E0C79C"/></g>
    <g class="a-face">${dotEyes(52, 68, 64, 2.6)}${blush(46, 72, 5, 3)}${blush(74, 72, 5, 3)}<path d="M55 72 Q60 77 65 72" stroke="#2A1712" stroke-width="2" fill="none" stroke-linecap="round"/></g>`, 'Scrolly, an unrolling scroll');

  /* Goldie: a goldfish in a bowl, the original forgetter. .a-fish swims, .a-bub rises, .a-q blinks */
  art.goldie = () => svg('0 0 130 130', `
    <g class="a-q"><g filter="url(#spray)"><circle cx="104" cy="22" r="15" fill="#FBF8F2"/><circle cx="90" cy="40" r="4" fill="#FBF8F2"/></g><text x="104" y="29" text-anchor="middle" font-family="Geist, sans-serif" font-weight="800" font-size="20" fill="#231B1B">?</text></g>
    <g filter="url(#spray)"><path d="M22 46 Q14 70 24 94 Q40 120 64 120 Q88 120 104 94 Q114 70 106 46Z" fill="#BFD6FF" opacity=".75"/><path d="M26 66 Q64 58 102 66 Q110 80 102 96 Q88 116 64 116 Q40 116 26 96 Q18 80 26 66Z" fill="#6FA4F2" opacity=".55"/><rect x="18" y="40" width="92" height="9" rx="4.5" fill="#E8F0FF"/></g>
    <g class="a-fish"><g filter="url(#spray)"><ellipse cx="64" cy="86" rx="17" ry="12" fill="url(#gOrange)"/><path d="M78 86 L94 76 L90 86 L94 96Z" fill="#F7821F"/><path d="M60 75 Q66 68 72 76Z" fill="#E0560F"/></g>
    ${dotEyes(54, 54, 83, 2.4).split('</ellipse>')[0]}</g>
    <g class="a-bub"><circle cx="50" cy="72" r="3" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="44" cy="62" r="2" fill="none" stroke="#fff" stroke-width="1.4"/></g>`, 'Goldie, a goldfish who forgot');

  /* Champ: a trophy with a waving flag. .a-flag waves, .a-spark twinkles */
  art.champ = () => svg('0 0 130 130', `
    <g class="a-flag"><path d="M96 20 v66" stroke="#231B1B" stroke-width="3.5" stroke-linecap="round"/>
    <g filter="url(#spray)"><path d="M98 20 Q110 16 122 22 L122 44 Q110 38 98 42Z" fill="#FBF8F2"/></g>
    <path d="M98 20 h6 v6 h-6z M110 18 h6 v6 h-6z M104 26 h6 v6 h-6z M116 24 h6 v6 h-6z M98 32 h6 v6 h-6z M110 30 h6 v6 h-6z" fill="#231B1B"/></g>
    <g filter="url(#spray)"><path d="M24 30 Q8 32 12 50 Q16 64 34 64" stroke="#F09A14" stroke-width="7" fill="none"/><path d="M84 30 Q100 32 96 50 Q92 64 74 64" stroke="#F09A14" stroke-width="7" fill="none"/>
    <path d="M24 22 H84 Q86 66 54 76 Q22 66 24 22Z" fill="url(#gStar)"/><rect x="48" y="74" width="12" height="16" fill="#F09A14"/><rect x="32" y="88" width="44" height="14" rx="3" fill="#231B1B"/></g>
    <text x="54" y="99" text-anchor="middle" font-family="Geist, sans-serif" font-weight="800" font-size="11" fill="#FFD23F">12:00</text>
    ${dotEyes(46, 62, 42, 2.6)}${blush(40, 50, 5, 3)}${blush(68, 50, 5, 3)}
    <path d="M47 50 Q54 58 61 50" stroke="#2A1712" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path class="a-spark s1" d="M14 10 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#FFD23F"/>
    <path class="a-spark s2" d="M88 96 l1.6 5 5 1.6 -5 1.6 -1.6 5 -1.6 -5 -5 -1.6 5 -1.6z" fill="#22D36B"/>
    <path class="a-spark s3" d="M6 78 l1.4 4 4 1.4 -4 1.4 -1.4 4 -1.4 -4 -4 -1.4 4 -1.4z" fill="#EE4FA8"/>`, 'Champ, a trophy for the first wish');

  function paint(root = document) {
    if (!document.getElementById('bloop-defs')) {
      const d = document.createElement('div');
      d.id = 'bloop-defs';
      d.innerHTML = DEFS;
      document.body.prepend(d);
    }
    root.querySelectorAll('[data-art]').forEach(el => {
      const f = art[el.dataset.art];
      if (f) el.innerHTML = f({ ...el.dataset });
    });
  }
  /* give about a fifth of the lit dots in a matrix their own random twinkle */
  function twinkle(el, share = .22) {
    el.querySelectorAll('i.on, i.go').forEach(d => {
      d.classList.remove('tw');
      if (Math.random() > share) return;
      d.classList.add('tw');
      d.style.setProperty('--tw', (.5 + Math.random() * .9).toFixed(2) + 's');
      d.style.setProperty('--td', (-Math.random() * 1.4).toFixed(2) + 's');
    });
  }
  window.Bloop = { art, paint, twinkle };
})();
