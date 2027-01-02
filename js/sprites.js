// キャラクターと背景の絵。canvas に直接描く（一覧でもゲームでも同じ絵を使う）。
// 主人公＝声の高さで体の色が変わるカメレオン。パートナー＝電線の鳥。五線は電線。
globalThis.SJ = globalThis.SJ || {};
(() => {
  // 絵の細かさ。コマ落ちが続く端末では自動で下げ、下げても変わらなければ元に戻す
  const STEPS = [2, 1.5, 1]; let fineAt = 0, stuck = false;
  const fine = () => Math.min(STEPS[fineAt], globalThis.devicePixelRatio || 1);
  // ゲーム画面の繰り返し。draw は1秒に約60回まで（120Hzの画面で2倍描かない）。resize は細かさを変えたときに呼ぶ
  function pacer(resize) {
    let last = -999, n = -60, sum = 0, before = 0, slow = 0; // 始まりの1秒は準備で遅れるので数えない
    return now => { const d = now - last; if (d < 11) return false; last = now; if (stuck || d > 250) return true; if (++n <= 0) return true; sum += d; if (n < 60) return true; const avg = sum / n; n = sum = 0;
      if (before) { if (avg > before * .88) { fineAt--; stuck = true; resize(); } before = 0; } else if ((slow = avg > 22 ? slow + 1 : 0) > 1 && fineAt < STEPS.length - 1 && STEPS[fineAt + 1] < (globalThis.devicePixelRatio || 1)) { before = avg; slow = 0; fineAt++; resize(); }
      return true; };
  }
  const INK = '#2b1248', T = Math.PI * 2, paths = new Map();
  const P = d => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
  const shape = (g, d, fill, w = 8) => { const p = P(d); g.fillStyle = fill; g.fill(p); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(p); } };
  const line = (g, d, w, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(P(d)); };
  const disc = (g, x, y, r, c, w = 0) => { g.beginPath(); g.arc(x, y, r, 0, T); g.fillStyle = c; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  // ---- 音名の色：ドレミファソラシ。[体, もよう, おなか]
  const TONES = [['#ff4a3d', '#c01f35'], ['#ff9a1f', '#d85f00'], ['#ffd42e', '#ef9a00'], ['#36c96b', '#15894a'], ['#1fb6ff', '#2f6bff'], ['#4a5bff', '#2a2fb5'], ['#a04dff', '#6a1fc4']].map(([a, b]) => [a, b, mix(a, '#ffffff', .72)]);
  // 楽譜上の位置（音名の通し番号。間は小数）→ 色。間の高さは隣の色と混ざる
  const tone = at => { const d = at + SJ.reader.steps, i = Math.floor(d), k = d - i, a = TONES[SJ.mod(i, 7)], b = TONES[SJ.mod(i + 1, 7)]; return k < .02 ? a : a.map((c, n) => mix(c, b[n], k)); };

  const eye = (g, x, y, r, o) => { if (o.shut) { g.lineWidth = r * .32; g.strokeStyle = INK; g.beginPath(); g.moveTo(x - r * .8, y + r * .25); g.quadraticCurveTo(x, y - r * .75, x + r * .8, y + r * .25); g.stroke(); return; }
    disc(g, x, y, r, '#fff', Math.max(6, r * .15)); const px = x + r * .24, py = y + r * (o.up ? -.18 : .02); disc(g, px, py, r * .56, INK); disc(g, px - r * .2, py - r * .22, r * .2, '#fff'); disc(g, px + r * .18, py + r * .22, r * .09, '#fff');
    if (o.lid) { g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.closePath(); g.save(); g.clip(); g.fillStyle = o.lid; g.fillRect(x - r, y - r, r * 2, r * .8); g.restore(); g.lineWidth = r * .2; g.strokeStyle = INK; g.beginPath(); g.moveTo(x - r, y - r * .2); g.lineTo(x + r, y - r * .2); g.stroke(); } };

  // ---- カメレオン。口の先が (498,352)、全体は約 490×560
  const BODY = 'M70 540Q60 380 190 330Q240 250 330 236Q470 226 500 330Q512 400 440 432Q440 560 300 590Q130 610 70 540Z', TAIL = 'M118 505Q-4 540 24 664Q60 746 142 702Q194 658 146 608Q106 582 88 620Q82 646 106 650';
  const SPOTS = [[130, 430, 26], [200, 390, 18], [190, 470, 32], [270, 430, 22], [280, 500, 26], [360, 480, 19], [110, 500, 17], [350, 262, 13], [300, 290, 12]];
  const EXTRA = {
    round(g) { g.beginPath(); g.arc(384, 318, 70, 0, T); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); line(g, 'M316 304Q270 292 226 318', 12); line(g, 'M454 318Q474 306 494 312', 12); },
    shade(g) { line(g, 'M322 292Q270 282 222 314', 14); shape(g, 'M312 272L500 282Q500 350 452 352Q436 350 430 326Q420 374 372 376Q314 372 312 272Z', INK, 8); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill(P('M334 290L362 292L338 342Q328 320 334 290ZM450 296L470 297L452 330Z')); },
    star(g) { shape(g, 'M300 392L310 416L336 418L316 434L323 460L300 446L277 460L284 434L264 418L290 416Z', '#ffd42e', 7); },
  };
  function chameleon(g, [a, b, c], o) {
    const t = o.t || 0, sway = Math.sin(t * 3) * .05, step = Math.sin(t * 5) * 7, open = o.sing || o.tongue;
    g.save(); g.translate(118, 510); g.rotate(sway); g.translate(-118, -510); line(g, TAIL, 62); line(g, TAIL, 46, a); g.restore();
    for (const d of [`M180 560L160 ${640 - step}L190 ${668 - step}`, `M330 560L352 ${640 + step}L318 ${668 + step}`]) { const p = new Path2D(d); g.lineWidth = 48; g.strokeStyle = INK; g.stroke(p); g.lineWidth = 32; g.strokeStyle = b; g.stroke(p); }
    shape(g, 'M196 330Q190 262 226 240Q246 262 262 254Q270 214 306 204Q318 226 340 234L250 300Z', b); shape(g, BODY, a, 0);
    g.save(); g.clip(P(BODY)); g.fillStyle = c; g.fill(P('M60 570Q220 500 450 540V620H60Z')); for (const s of SPOTS) disc(g, ...s, b); g.restore(); line(g, BODY, 8);
    if (open) { shape(g, 'M352 398Q430 420 494 352Q500 384 474 408Q440 442 396 438Q356 430 352 398Z', '#9c1840'); g.fillStyle = '#ff8095'; g.fill(P('M390 432Q420 406 462 414Q440 438 400 436Z')); } else line(g, 'M350 408Q440 430 492 366', 8);
    eye(g, 384, 318, 52, { shut: o.happy || (!o.sing && t % 3.7 < .12) }); disc(g, 482, 322, 5, INK);
    const k = SJ.look || {}; EXTRA[k.extra]?.(g); if (k.phones) { line(g, 'M262 372Q226 214 372 196', 30); line(g, 'M262 372Q226 214 372 196', 15, k.phones); g.save(); g.translate(268, 368); g.rotate(-.12); g.beginPath(); g.roundRect(-30, -40, 60, 80, 22); g.fillStyle = k.phones; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.roundRect(-10, -20, 20, 40, 8); g.fillStyle = INK; g.fill(); g.restore(); }
  }
  // (x,y)＝口もとの位置、r＝五線の間隔くらいの大きさ。hue＝声の高さ（楽譜上の位置）、tongue＝[先のx, 先のy, のび 0〜1]
  function hero(g, x, y, r, o = {}) {
    const k = SJ.look || {}, base = k.hair || '#c8f02a', dark = base === '#c8f02a' ? '#36c96b' : mix(base, INK, .3), c = o.hue === undefined || o.hue === null ? [base, k.top || dark, mix(base, '#ffffff', .72)] : tone(o.hue), z = r * .0072;
    g.save(); g.lineCap = g.lineJoin = 'round'; g.translate(x, y); g.rotate(SJ.clamp(o.tilt || 0, -.35, .35)); g.scale(z, z); g.translate(-498, -366); chameleon(g, k.top && o.hue !== undefined && o.hue !== null ? [c[0], k.top, c[2]] : c, o); g.restore();
    if (o.tongue && o.tongue[2] > .02) { const [tx, ty, e] = o.tongue, x0 = x - r * .25, y0 = y + r * .1, x1 = x0 + (tx - x0) * e, y1 = y0 + (ty - y0) * e; g.save(); g.lineCap = 'round'; for (const [w, q] of [[.5, INK], [.3, '#ff5fa2']]) { g.lineWidth = r * w; g.strokeStyle = q; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + r * .25, x1, y1); g.stroke(); } disc(g, x1, y1, r * .3, '#ff5fa2', r * .11); g.restore(); }
  }

  // ---- 電線の鳥8羽。c=体、b=羽、k=くちばし
  const MON = [
    { c: '#ff6fb0', b: '#d93a84', crest: 'tuft' }, { c: '#2fb8ff', b: '#1877d8', crest: 'punk', tail: 'fork', mark: 'bib' },
    { c: '#4fd07a', b: '#1f9a52', crest: 'cap', beak: 'hook', mark: 'cheek', p: '#ffd42e' }, { c: '#ff9a3d', b: '#d8560f', crest: 'curl', tail: 'long', lid: 1 },
    { c: '#ffd42e', b: '#ef9a00', crest: 'tall', mark: 'cheek', p: '#ff6b4a', k: '#ff7a5c' }, { c: '#a983ff', b: '#6a3fd8', crest: 'ears', beak: 'tiny', mark: 'owl', k: '#ffc400' },
    { c: '#ff5a4f', b: '#c0263a', crest: 'spike', mark: 'mask', k: '#ffc400' }, { c: '#22d3c5', b: '#0b8f97', crest: 'fan', tail: 'long', mark: 'bib', p: '#ffef5c' },
  ];
  const CREST = {
    tuft: (g, m) => shape(g, 'M-10 -64Q-20 -98 4 -104Q6 -88 18 -96Q24 -80 10 -64', m.b, 7), punk: (g, m) => shape(g, 'M-44 -52L-58 -92L-30 -80L-22 -116L0 -86L22 -112L26 -60Z', m.b, 7),
    cap: (g, m) => { g.save(); g.beginPath(); g.ellipse(0, 0, 74, 68, 0, 0, T); g.clip(); shape(g, 'M-80 -80H80V-44Q10 -46 -30 -24Q-60 -8 -80 -20Z', m.p, 7); g.restore(); }, curl: (g, m) => { line(g, 'M2 -64Q-10 -112 28 -114', 9); disc(g, 32, -112, 13, m.b, 7); },
    tall: (g, m) => shape(g, 'M-30 -60Q-74 -104 -66 -142Q-38 -126 -26 -102Q-30 -132 -12 -148Q8 -112 14 -64Z', m.b, 7), ears: (g, m) => { shape(g, 'M-52 -44L-56 -104L-14 -66Z', m.b, 7); shape(g, 'M52 -44L60 -100L16 -66Z', m.b, 7); },
    spike: (g, m) => shape(g, 'M-44 -52Q-50 -116 -12 -140Q0 -100 40 -58Q0 -70 -44 -52Z', m.b, 7), fan: (g, m) => { for (const [x, y] of [[-38, -108], [0, -122], [38, -108]]) { g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, -62); g.lineTo(x, y); g.stroke(); disc(g, x, y, 12, m.p, 6); } },
  };
  const WIRE = 80; // 足もと（電線の上）の y
  // (0,0)＝体の中心、右向き
  function bird(g, m, o = {}) {
    const t = o.t || 0, flap = o.sing ? Math.sin(t * 14) * .28 - .15 : 0, shut = o.happy || (!o.sing && (t + m.b.charCodeAt(2)) % 4.1 < .14), bk = m.k || '#ff8a1f'; g.lineCap = g.lineJoin = 'round';
    shape(g, { fork: 'M-50 26L-128 30L-96 48L-124 74L-52 62Z', long: 'M-46 22L-140 74L-120 96L-40 62Z' }[m.tail] || 'M-52 34L-112 66L-58 64Z', m.b, 7); line(g, 'M-14 64V80M16 64V80', 9, bk); if (m.crest !== 'cap') CREST[m.crest](g, m);
    g.beginPath(); g.ellipse(0, 0, 74, 68, 0, 0, T); g.fillStyle = m.c; g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; g.globalAlpha = .55; g.fill(P('M-36 50Q20 72 58 26Q50 62 0 74Q-22 74 -36 50Z')); g.globalAlpha = 1;
    if (m.mark === 'bib') { g.fillStyle = mix(m.c, '#ffffff', .8); g.beginPath(); g.ellipse(50, 40, 46, 40, -.5, 0, T); g.fill(); } if (m.mark === 'owl') { g.fillStyle = mix(m.c, '#ffffff', .75); g.beginPath(); g.ellipse(30, -14, 52, 36, 0, 0, T); g.fill(); g.lineWidth = 5; g.strokeStyle = m.b; for (const [x, y] of [[-2, 42], [22, 48], [46, 40]]) { g.beginPath(); g.arc(x, y, 9, .2, Math.PI - .2); g.stroke(); } } if (m.mark === 'mask') { g.fillStyle = INK; g.beginPath(); g.ellipse(66, 2, 28, 30, 0, 0, T); g.fill(); } g.restore();
    g.beginPath(); g.ellipse(0, 0, 74, 68, 0, 0, T); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); if (m.crest === 'cap') CREST.cap(g, m); if (m.mark === 'cheek') disc(g, 32, 20, 11, m.p === '#ffd42e' ? '#ff8f6b' : m.p);
    g.save(); g.translate(-8, 2); g.rotate(flap); g.translate(8, -2); shape(g, 'M-60 -4Q-30 -26 2 6Q-10 42 -52 30Z', m.b, 7); g.restore();
    const e = { shut, lid: m.lid && !o.sing && m.b }; if (m.mark === 'owl') { eye(g, 8, -16, 23, e); eye(g, 54, -16, 20, e); } else eye(g, 32, -18, 21, e);
    if (m.beak === 'hook') o.sing ? (shape(g, 'M64 -24Q106 -34 104 8Q84 -6 66 0Z', bk, 7), shape(g, 'M66 10L92 24Q78 36 62 28Z', bk, 7)) : shape(g, 'M66 -24Q108 -26 98 28Q86 14 66 18Z', bk, 7);
    else if (m.beak === 'tiny') o.sing ? shape(g, 'M22 0L48 0L36 -6ZM24 8L46 8L35 30Z', bk, 6) : shape(g, 'M24 0L46 0L35 22Z', bk, 6);
    else o.sing ? shape(g, 'M66 -26L122 -44L84 -6ZM70 0L112 20L66 20Z', bk, 7) : shape(g, 'M66 -18L112 0L66 16Z', bk, 7);
  }
  // 左向き。(x,y)＝全身の中心、r＝高さの半分
  function monster(g, i, x, y, r, o = {}) { const t = o.t || 0, k = r / 116, hop = o.sing ? Math.abs(Math.sin(t * 6)) * 10 : 0, q = Math.sin(t * 4) * .02; g.save(); g.translate(x, y + r * .28); g.scale(-k, k); g.translate(0, WIRE - hop); g.rotate(o.sing ? Math.sin(t * 6) * .05 : 0); g.scale(1 + q, 1 - q); g.translate(0, -WIRE); bird(g, MON[i % 8], o); g.restore(); }

  // ---- 会場の空。[上, 下, 遠くの影, 近くの影, 太陽や月, 形]
  const SKIES = [['#ffb13d', '#ffe98a', '#ff9340', '#f4752f', '#fff3b0', 'town'], ['#4fc3ff', '#d6f6ff', '#3aa0ea', '#2276c9', '#fff6a8', 'sea'], ['#2f2a8c', '#8a6be8', '#4a3cb0', '#2c2374', '#fff0a0', 'night'], ['#41297f', '#ff7fb6', '#6b3aa6', '#3b2173', '#ffe27a', 'night'], ['#7fd8ff', '#ffe9f2', '#9bd66b', '#54b552', '#ffd42e', 'hill'], ['#ff7fa8', '#ffd98a', '#d9528f', '#8f3a8c', '#fff1a0', 'town'], ['#22c9e8', '#c9fff0', '#2fb87c', '#128a5c', '#ffe23d', 'hill'], ['#ff5fa2', '#ffef5c', '#e8408c', '#a62a86', '#fff6b0', 'town']];
  // [自分の色, パートナーの背景の色]
  const INKS = [['#ff6fb0', '#ffe066'], ['#2fb8ff', '#ffc0dc'], ['#4fd07a', '#b9a8ff'], ['#ff9a3d', '#9fe4ff'], ['#ffd42e', '#8fd6ff'], ['#a983ff', '#ffe680'], ['#ff5a4f', '#a8f0d4'], ['#22d3c5', '#ffb3d1']], WALL = '#7fd8ff';
  // 絵の部品：[パス, 色, 不透明度]。svg と canvas の両方で使う
  const scene = (i, w, h) => { const [, , far, near, sun, kind] = SKIES[i % 8], out = [], n = v => Math.round(v), circ = (x, y, r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${-n(2 * r)} 0Z`, R = k => { const v = Math.sin((i + 1) * 91.7 + k * 47.3) * 9999; return v - Math.floor(v); };
    if (kind === 'night') { for (let k = 0; k < 26; k++) out.push([circ(R(k) * w, R(k + 40) * h * .7, 1 + R(k + 80) * 2), '#fff', .8]); out.push([circ(w * .72, h * .26, h * .13), sun, 1], [circ(w * .72 + h * .05, h * .23, h * .11), SKIES[i % 8][0], 1]); } else out.push([circ(w * .32, h * .62, h * .42), sun, .55], [circ(w * .32, h * .62, h * .3), sun, .7]);
    if (kind !== 'night') for (const [x, y, z] of [[.78, .16, .07], [.16, .1, .05], [.55, .27, .04]]) { const r = h * z; out.push([circ(w * x, h * y, r) + circ(w * x + r * 1.1, h * y + r * .25, r * .75) + circ(w * x - r * 1.1, h * y + r * .3, r * .7), '#fff', .75]); }
    const town = (top, step, c, s) => { let d = `M0 ${h}`; for (let x = 0, k = 0; x < w; x += step, k++) { const y = n(h * (top + .16 * R(k + s))); d += `L${n(x)} ${y}L${n(x + step)} ${y}`; } out.push([d + `L${n(w + step)} ${h}Z`, c, 1]); }, hill = (top, c, p) => { let d = `M0 ${h}L0 ${n(h * top)}`; for (let x = 0; x < w; x += h * .6) d += `Q${n(x + h * .3)} ${n(h * (top - p))} ${n(x + h * .6)} ${n(h * top)}`; out.push([d + `L${n(w + h)} ${h}Z`, c, 1]); };
    if (kind === 'hill') { hill(.78, far, .2); hill(.9, near, .14); } else if (kind === 'sea') { out.push([`M0 ${n(h * .74)}H${w}V${h}H0Z`, far, 1], [`M0 ${n(h * .87)}H${w}V${h}H0Z`, near, 1]); for (let k = 0; k < 9; k++) out.push([`M${n(R(k) * w)} ${n(h * (.78 + .2 * R(k + 9)))}h${n(h * .12)}v3h-${n(h * .12)}Z`, '#fff', .6]); } else { town(.62, h * .13, far, 0); town(.76, h * .19, near, 20); if (kind === 'night') for (let k = 0; k < 16; k++) out.push([`M${n(R(k + 120) * w)} ${n(h * (.9 + .08 * R(k + 140)))}h5v6h-5Z`, '#ffe27a', .9]); }
    return out; };
  const sheets = new Map(); // 描いた空を1枚の絵として使い回す
  function sky(g, w, h, i, zoom = SJ.fine()) { const id = [w, h, i, zoom].join(); let c = sheets.get(id); if (!c) { if (sheets.size > 6) sheets.clear(); c = document.createElement('canvas'); c.width = w * zoom; c.height = h * zoom; const q = c.getContext('2d'), v = q.createLinearGradient(0, 0, 0, h); q.scale(zoom, zoom); v.addColorStop(0, SKIES[i % 8][0]); v.addColorStop(1, SKIES[i % 8][1]); q.fillStyle = v; q.fillRect(0, 0, w, h); for (const [d, f, a] of scene(i, w, h)) { q.globalAlpha = a; q.fillStyle = f; q.fill(new Path2D(d)); } sheets.set(id, c); } g.drawImage(c, 0, 0, w, h); }
  // 五線＝電線。白い帯の上にまっすぐ張り、右端の電柱に留める
  function wires(g, w, top, bottom, base, s) { g.fillStyle = 'rgba(255,255,255,.86)'; g.fillRect(0, top, w, bottom - top); g.lineWidth = 2.5; g.strokeStyle = INK; g.beginPath(); g.roundRect(w - s * .95, -20, s * .62, 9999, 3); g.fillStyle = '#a8683c'; g.fill(); g.stroke(); g.beginPath(); g.lineWidth = 1.8; for (let q = 0; q < 5; q++) { g.moveTo(0, base - q * s); g.lineTo(w, base - q * s); } g.stroke(); for (let q = 0; q < 5; q++) disc(g, w - s * .64, base - q * s, s * .17, '#fff', 1.8); }
  // ゲーム画面の下に並べる、音名の色見本。now の音を大きくする
  function palette(g, x, y, w, r, now) { const step = w / 7; for (let q = 0; q < 7; q++) { const on = now !== null && now !== undefined && SJ.mod(Math.round(now) + SJ.reader.steps, 7) === q, z = on ? r * 1.35 : r; disc(g, x + step * (q + .5), y, z, TONES[q][0], on ? 4 : 2.5); g.font = `${z * .95}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = z * .35; g.strokeStyle = INK; const t = SJ.SOLFA[q], ty = y + z * .34; g.strokeText(t, x + step * (q + .5), ty); g.fillStyle = '#fff'; g.fillText(t, x + step * (q + .5), ty); } }

  const svg = (w, h, bg, body) => `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax slice"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`)}')`;
  const parts = (i, w, h) => `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${SKIES[i % 8][0]}"/><stop offset="1" stop-color="${SKIES[i % 8][1]}"/></linearGradient><rect width="${w}" height="${h}" fill="url(#g)"/>${scene(i, w, h).map(([d, f, a]) => `<path d="${d}" fill="${f}" opacity="${a}"/>`).join('')}`;
  const wall = i => `background:${svg(400, 200, WALL, parts(i, 400, 200))} center bottom/cover`;
  const page = () => { const q = document.documentElement.style; q.setProperty('--page', svg(160, 160, '#ffef5c', '<path fill="#ffe94a" d="M0 160L160 0H80L0 80ZM160 160V80L80 160Z"/>')); q.setProperty('--head', svg(728, 78, '#7fd8ff', `<linearGradient id="h" x2="0" y2="1"><stop stop-color="#5cc8ff"/><stop offset="1" stop-color="#d9f4ff"/></linearGradient><rect width="728" height="78" fill="url(#h)"/><g fill="#fff"><circle cx="420" cy="26" r="13"/><circle cx="438" cy="30" r="10"/><circle cx="403" cy="31" r="9"/><circle cx="640" cy="22" r="11"/><circle cx="655" cy="26" r="8"/></g><g fill="none" stroke="${INK}" stroke-width="2" opacity=".55">${[0, 1, 2, 3, 4].map(k => `<path d="M0 ${16 + k * 12}Q364 ${24 + k * 12} 728 ${14 + k * 12}"/>`).join('')}</g>`)); };

  // 画面に置いた <canvas data-mon="0"> などを1枚絵で描く。足もとは必ず高さの86%（電線の位置）
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function paintOne(c, t = 1) { const w = c.clientWidth || 64, h = c.clientHeight || 64, k = SJ.fine(); const pw = Math.floor(w * k), ph = Math.floor(h * k), g = c.getContext('2d'); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } else g.clearRect(0, 0, pw, ph); g.save(); const d = c.dataset, o = { t, sing: d.sing === '1', happy: d.happy === '1' }, foot = h * .86; g.scale(k, k);
    if (!c.closest('.duel,.intro,.perch,.top')) { g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, foot); g.lineTo(w, foot); g.stroke(); }
    if (d.hero !== undefined) { const small = h < 80, z = Math.min(w / 545, h / (small ? 560 : 640)), r = z / .0072; hero(g, w / 2 + z * 232, (small ? h * .8 : foot) - z * 318, r, o); }
    else { const r = Math.min(h * .41, w * .46); monster(g, +d.mon, w * .53, foot - r * .97, r, o); if (d.lock === '1') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#6d5f86'; g.fillRect(0, 0, w, h); } } g.restore(); }
  const seen = c => { const b = c.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; }; // 画面の外の絵は動かさない
  let clock = null; // 動く絵は1つの時計でまとめて描く。描き直すたびに増えないよう、前の時計は止める
  function paintAll(root) { const all = [...root.querySelectorAll('canvas[data-mon],canvas[data-hero]')]; all.forEach(c => paintOne(c)); clearTimeout(clock); if (still) return;
    const tick = () => { const live = document.querySelectorAll(['.intro', '.banner', '.duel', '.top'].map(q => `${q} canvas[data-mon],${q} canvas[data-hero]`).join()); if (!live.length) return; if (!document.hidden) live.forEach((c, i) => seen(c) && paintOne(c, performance.now() / 1000 + i * .35)); clock = setTimeout(tick, 50); }; tick(); }
  Object.assign(SJ, { fine, pacer, INKS, WALL, TONES, tone, wall, sky, wires, palette, page, MON, monster, hero, paintAll, INK });
})();
