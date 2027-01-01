// キャラクターの絵。canvas に直接描く（地図でもライブでも同じ絵を使う）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const INK = '#2b1248', T = Math.PI * 2;
  const MON = [
    { c: '#3fd6a8', d: '#1fae86', sky: ['#7fe0ff', '#dff9e6'], hill: '#7bdc8a' },
    { c: '#ffdd3c', d: '#f0b400', sky: ['#ffd27a', '#fff3c9'], hill: '#ffb35c' },
    { c: '#c98d5e', d: '#9c6238', sky: ['#ff9f7a', '#ffe0b8'], hill: '#d9773f' },
    { c: '#ffffff', d: '#c9d6f5', sky: ['#4a5fc1', '#a9c4ff'], hill: '#3c4a9c' },
    { c: '#8fd14a', d: '#5fa324', sky: ['#9be7ff', '#f2ffd6'], hill: '#58b368' },
    { c: '#ff9ec4', d: '#ee6a9f', sky: ['#ffc1dc', '#fff0f6'], hill: '#ff86b6' },
    { c: '#ff6a5e', d: '#d33c35', sky: ['#ff8a5c', '#ffd9a0'], hill: '#c2432f' },
    { c: '#6d4bc9', d: '#4b2fa0', sky: ['#33206b', '#c24f8f'], hill: '#24134f' },
  ];
  const ell = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, T); };
  const paint = (g, fill, w = .07) => { g.fillStyle = fill; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  function face(g, o, { ex = .3, ey = -.1, er = .13, my = .25 } = {}) {
    for (const s of [-1, 1]) {
      if (o.ko || o.hurt) { g.lineWidth = .08; g.strokeStyle = INK; g.beginPath(); g.moveTo(s * ex - .1, ey - .1); g.lineTo(s * ex + .1, ey + .1); g.moveTo(s * ex + .1, ey - .1); g.lineTo(s * ex - .1, ey + .1); g.stroke(); continue; }
      const blink = (o.t % 3.1) < .12 ? .15 : 1; ell(g, s * ex, ey, er, er * 1.6 * blink); g.fillStyle = INK; g.fill(); }
    if (o.sing) { ell(g, 0, my + .04, .15, .19); paint(g, '#c8244e', .06); } else { g.beginPath(); g.lineWidth = .07; g.strokeStyle = INK; if (o.ko || o.hurt) g.arc(0, my + .16, .14, Math.PI * 1.15, Math.PI * 1.85); else g.arc(0, my - .08, .16, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
  }
  const BODY = [
    (g, m) => { g.beginPath(); g.moveTo(0, -1.05); g.bezierCurveTo(.25, -.5, .95, -.3, .95, .35); g.bezierCurveTo(.95, .95, -.95, .95, -.95, .35); g.bezierCurveTo(-.95, -.3, -.25, -.5, 0, -1.05); paint(g, m.c); return { ey: .05, my: .4 }; },
    (g, m) => { g.beginPath(); g.moveTo(.1, -.8); g.quadraticCurveTo(.5, -1.25, .85, -.85); g.quadraticCurveTo(.5, -.6, .1, -.8); paint(g, '#4fc06a'); g.beginPath(); g.moveTo(-1.12, .05); g.bezierCurveTo(-.8, -.95, .8, -.95, 1.12, .05); g.bezierCurveTo(.8, 1, -.8, 1, -1.12, .05); paint(g, m.c); return {}; },
    (g, m) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * .2, -.75); g.lineTo(s * .8, -1.2); g.lineTo(s * .85, -.3); paint(g, m.d); } ell(g, 0, 0, .9, .92); paint(g, m.c); ell(g, 0, .38, .55, .48); paint(g, '#ffe7c4', 0); for (const s of [-1, 1]) { ell(g, s * .36, -.18, .33, .33); paint(g, '#fff', .06); } g.beginPath(); g.moveTo(-.1, .05); g.lineTo(.1, .05); g.lineTo(0, .22); g.closePath(); paint(g, '#ffb72e', .05); return { ex: .36, ey: -.18, my: .45 }; },
    (g, m, t) => { g.beginPath(); g.moveTo(-.85, .85); g.lineTo(-.85, -.1); g.bezierCurveTo(-.85, -1.25, .85, -1.25, .85, -.1); g.lineTo(.85, .85); for (let i = 0; i < 3; i++) { const x = .85 - i * .567; g.quadraticCurveTo(x - .14, .55 + .1 * Math.sin(t * 5 + i), x - .283, .78); g.quadraticCurveTo(x - .42, 1.05, x - .567, .8); } g.closePath(); paint(g, m.c); return { ey: -.25, my: .12 }; },
    (g, m) => { g.beginPath(); g.moveTo(0, -.85); g.quadraticCurveTo(-.1, -1.2, -.5, -1.2); g.moveTo(0, -.85); g.quadraticCurveTo(.05, -1.25, .45, -1.3); g.lineWidth = .13; g.strokeStyle = '#3f8a1b'; g.stroke(); g.beginPath(); g.moveTo(-.3, -.9); g.bezierCurveTo(.7, -1.15, 1.15, -.3, .95, .3); g.bezierCurveTo(.7, 1.1, -.5, 1.05, -.85, .6); g.bezierCurveTo(-1.05, .25, -.7, .1, -.75, -.2); g.bezierCurveTo(-.8, -.6, -.6, -.85, -.3, -.9); paint(g, m.c); return {}; },
    (g, m, t) => { for (const s of [-1, 1]) { ell(g, s * .38, -1.02, .2, .55, s * .14 + .06 * Math.sin(t * 4)); paint(g, m.c); ell(g, s * .38, -1, .09, .36, s * .14); paint(g, '#fff', 0); } ell(g, 0, .08, .9, .82); paint(g, m.c); return { ey: -.02, my: .32 }; },
    (g, m, t) => { g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * T + .1 * Math.sin(t * 2), r = i % 2 ? .78 : 1.14; g.lineTo(r * Math.cos(a), r * Math.sin(a)); } g.closePath(); g.lineJoin = 'round'; paint(g, m.c); return { ey: -.12 }; },
    (g, m, t) => { g.beginPath(); g.moveTo(-.9, -.2); g.quadraticCurveTo(-1.5, .6 + .06 * Math.sin(t * 3), -1.15, 1); g.lineTo(1.15, 1); g.quadraticCurveTo(1.5, .6, .9, -.2); paint(g, '#ff4f8b'); ell(g, 0, .1, .98, .9); paint(g, m.c); g.beginPath(); g.moveTo(-.62, -.62); g.lineTo(-.72, -1.25); g.lineTo(-.3, -.95); g.lineTo(0, -1.38); g.lineTo(.3, -.95); g.lineTo(.72, -1.25); g.lineTo(.62, -.62); g.closePath(); g.lineJoin = 'round'; paint(g, '#ffd84a'); for (const s of [-1, 1]) { ell(g, s * .33, -.08, .25, .29); paint(g, '#fff', .05); } return { ex: .33, ey: -.05, my: .5 }; },
  ];
  function monster(g, i, x, y, r, o = {}) {
    const m = MON[i % MON.length], t = o.t || 0; g.save(); g.translate(x, y); const b = o.ko ? 0 : Math.sin(t * 4) * .05; g.rotate(o.ko ? .5 : o.hurt ? .18 : 0); g.scale(r * (1 - b + (o.sing ? .08 : 0)), r * (1 + b + (o.sing ? .08 : 0))); g.lineCap = 'round';
    const f = BODY[i % BODY.length](g, m, t); face(g, { ...o, t }, f); g.restore();
  }
  // 主人公ソル：ヘッドホンをつけた8分音符。線と色面だけのポップアート調
  function hero(g, x, y, r, o = {}) {
    const t = o.t || 0, P = Math.PI, base = o.fever ? `hsl(${t * 300 % 360} 95% 64%)` : '#ffd91f', line = (w, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    g.save(); g.translate(x, y); g.rotate(SJ.clamp(o.tilt || 0, -.5, .5) - .08); g.scale(r, r); g.lineCap = 'round'; g.lineJoin = 'round';
    const f = .06 * Math.sin(t * 9); g.beginPath(); g.moveTo(.62, -.5); g.lineTo(.62, -1.75); g.lineTo(1.28, -1.42 + f); g.lineTo(1.28, -1.02 + f); g.lineTo(.62, -1.35); line(.3); line(.1, '#ff2e7e'); g.fillStyle = '#ff2e7e'; g.fill();
    ell(g, 0, 0, 1.06, .88, -.16); paint(g, base, .13); g.save(); ell(g, 0, 0, 1, .82, -.16); g.clip(); g.beginPath(); g.rect(-2, -2, 4, 4); g.ellipse(-.16, -.14, 1.02, .84, -.16, 0, T, true); g.fillStyle = 'rgba(255,90,0,.5)'; g.fill('evenodd'); g.restore();
    g.beginPath(); g.ellipse(0, -.06, 1.0, .98, 0, P * 1.04, P * 1.96); line(.3); line(.12, '#fff');
    for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 1.02 - .2, -.32, .4, .72, .17); paint(g, '#ff2e7e', .12); }
    const blink = (t % 3.1) < .12 && !o.sing;
    for (const s of [-1, 1]) { g.beginPath(); if (o.happy || blink) { g.arc(s * .33, -.06, .15, P * 1.05, P * 1.95); line(.11); } else { g.ellipse(s * .33, -.12, .11, .2, 0, 0, T); g.fillStyle = INK; g.fill(); } }
    g.beginPath(); if (o.sing || o.happy) { g.moveTo(-.38, .2); g.quadraticCurveTo(0, .28, .38, .2); g.bezierCurveTo(.34, .72, -.34, .72, -.38, .2); paint(g, '#c4103f', .09); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(-.4, .15, .8, .15); g.restore(); } else { g.moveTo(-.26, .28); g.quadraticCurveTo(.06, .48, .32, .22); line(.1); }
    g.restore();
  }
  // 画面に置いた <canvas data-mon="0"> などを1枚絵で描く
  function paintAll(root) { root.querySelectorAll('canvas[data-mon],canvas[data-hero]').forEach(c => { const w = c.clientWidth || 64, h = c.clientHeight || 64, k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); if (c.dataset.hero !== undefined) hero(g, w * .5, h * .62, Math.min(w, h) * .33, { t: 1, sing: c.dataset.sing === '1', happy: c.dataset.happy === '1' }); else { monster(g, +c.dataset.mon, w / 2, h * .57, Math.min(w, h) * .34, { t: 1, ko: c.dataset.ko === '1', sing: c.dataset.sing === '1' }); if (c.dataset.lock === '1') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#5b4a78'; g.fillRect(0, 0, w, h); } } }); }
  Object.assign(SJ, { MON, monster, hero, paintAll, INK });
})();
