// キャラクターの絵。canvas に直接描く（地図でもライブでも同じ絵を使う）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const INK = '#2b1248', T = Math.PI * 2;
  const MON = [
    { name: 'ドロリン', c: '#3fd6a8', d: '#1fae86', sky: ['#7fe0ff', '#dff9e6'], hill: '#7bdc8a' },
    { name: 'レモンド', c: '#ffdd3c', d: '#f0b400', sky: ['#ffd27a', '#fff3c9'], hill: '#ffb35c' },
    { name: 'ミミズク', c: '#c98d5e', d: '#9c6238', sky: ['#ff9f7a', '#ffe0b8'], hill: '#d9773f' },
    { name: 'ファントム', c: '#ffffff', d: '#c9d6f5', sky: ['#4a5fc1', '#a9c4ff'], hill: '#3c4a9c' },
    { name: 'ソラマメン', c: '#8fd14a', d: '#5fa324', sky: ['#9be7ff', '#f2ffd6'], hill: '#58b368' },
    { name: 'ラビドン', c: '#ff9ec4', d: '#ee6a9f', sky: ['#ffc1dc', '#fff0f6'], hill: '#ff86b6' },
    { name: 'シャープン', c: '#ff6a5e', d: '#d33c35', sky: ['#ff8a5c', '#ffd9a0'], hill: '#c2432f' },
    { name: 'キング', c: '#6d4bc9', d: '#4b2fa0', sky: ['#33206b', '#c24f8f'], hill: '#24134f' },
  ];
  const ell = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, T); };
  const paint = (g, fill, w = .07) => { g.fillStyle = fill; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  function face(g, o, { ex = .3, ey = -.1, er = .15, my = .25 } = {}) {
    for (const s of [-1, 1]) {
      if (o.ko || o.hurt) { g.lineWidth = .08; g.strokeStyle = INK; g.beginPath(); g.moveTo(s * ex - .1, ey - .1); g.lineTo(s * ex + .1, ey + .1); g.moveTo(s * ex + .1, ey - .1); g.lineTo(s * ex - .1, ey + .1); g.stroke(); continue; }
      const blink = (o.t % 3.1) < .12 ? .15 : 1; ell(g, s * ex, ey, er, er * 1.25 * blink); g.fillStyle = INK; g.fill(); if (blink === 1) { ell(g, s * ex + .05, ey - .07, er * .36, er * .36); g.fillStyle = '#fff'; g.fill(); }
    }
    if (o.sing) { ell(g, 0, my + .04, .15, .19); paint(g, '#c8244e', .06); } else { g.beginPath(); g.lineWidth = .07; g.strokeStyle = INK; if (o.ko || o.hurt) g.arc(0, my + .16, .14, Math.PI * 1.15, Math.PI * 1.85); else g.arc(0, my - .08, .16, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
    g.fillStyle = 'rgba(255,90,130,.35)'; for (const s of [-1, 1]) { ell(g, s * (ex + .22), my - .05, .11, .07); g.fill(); }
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
  // 主人公ソル：頭に旗のついた8分音符
  function hero(g, x, y, r, o = {}) {
    const t = o.t || 0; g.save(); g.translate(x, y); g.rotate(SJ.clamp(o.tilt || 0, -.5, .5)); g.scale(r, r); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-.55, -.1); g.quadraticCurveTo(-1.5, -.2 + .15 * Math.sin(t * 12), -1.75, .35 + .2 * Math.sin(t * 12)); g.quadraticCurveTo(-1.1, .6, -.5, .5); paint(g, '#ff5f9e');
    g.beginPath(); g.moveTo(.35, -.7); g.lineTo(.35, -1.75); g.quadraticCurveTo(.95, -1.5, .85, -1.0 + .08 * Math.sin(t * 9)); g.lineWidth = .17; g.strokeStyle = INK; g.stroke();
    ell(g, 0, 0, 1, .86, -.12); paint(g, o.fever ? `hsl(${t * 300 % 360} 95% 68%)` : '#ffe347', .1); g.translate(.18, 0); face(g, { ...o, t }, { ex: .34, ey: -.12, er: .14, my: .28 }); g.restore();
  }
  // 画面に置いた <canvas data-mon="0"> などを1枚絵で描く
  function paintAll(root) { root.querySelectorAll('canvas[data-mon],canvas[data-hero]').forEach(c => { const w = c.clientWidth || 64, h = c.clientHeight || 64, k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); if (c.dataset.hero !== undefined) hero(g, w * .55, h * .62, h * .28, { t: 1 }); else { monster(g, +c.dataset.mon, w / 2, h * .57, Math.min(w, h) * .34, { t: 1, ko: c.dataset.ko === '1', sing: c.dataset.sing === '1' }); if (c.dataset.lock === '1') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#5b4a78'; g.fillRect(0, 0, w, h); } } }); }
  Object.assign(SJ, { MON, monster, hero, paintAll, INK });
})();
