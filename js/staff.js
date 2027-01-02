// 五線譜の描画（SVG文字列を返す）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const { keyAlters, withAlters, solfa, mod, beatsOf } = SJ;
  const BOTTOM = { treble: 30, bass: 18 };
  const SHARPS = [38, 35, 39, 36, 33, 37, 34], FLATS = [34, 37, 33, 36, 32, 35, 31];
  const g = (name, x, y, s, cls = '') => `<path class="${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s / 360).toFixed(5)} ${(-s / 360).toFixed(5)})" d="${SJ.GLYPHS[name]}"/>`;
  const ACC = { '-1': 'accidentalFlat', 0: 'accidentalNatural', 1: 'accidentalSharp' };
  const yOf = (d, clef, base, s) => base - (d - BOTTOM[clef]) * s / 2;

  function lines(x0, x1, base, s) { let o = ''; for (let i = 0; i < 5; i++) o += `<line class="st" x1="${x0}" x2="${x1}" y1="${base - i * s}" y2="${base - i * s}"/>`; return o; }
  function head(clef, fifths, x, base, s) { const k = keys(clef, fifths, x + s * 3.3, base, s); return { svg: g(clef === 'bass' ? 'fClef' : 'gClef', x, yOf(clef === 'bass' ? 24 : 32, clef, base, s), s, 'ink') + k.svg, x: k.x }; }
  // 調号だけ。was を渡すと、消える記号をナチュラルで先に書く（転調）
  function keys(clef, fifths, x, base, s, was = 0, cls = 'ink') {
    let o = ''; const low = clef === 'bass' ? 14 : 0, gone = fifths ? 0 : Math.abs(was); for (const d of (was > 0 ? SHARPS : FLATS).slice(0, gone)) { o += g('accidentalNatural', x, yOf(d - low, clef, base, s), s, cls); x += s * .9; }
    const list = (fifths > 0 ? SHARPS : FLATS).slice(0, Math.abs(fifths));
    for (const d of list) { o += g(fifths > 0 ? 'accidentalSharp' : 'accidentalFlat', x, yOf(d - low, clef, base, s), s, cls); x += s * (fifths > 0 ? 1 : .9); }
    return { svg: o, x: x + s * .6 };
  }
  function ledgers(d, clef, x, base, s, w = 1.18) { let o = ''; const b = BOTTOM[clef]; for (let q = b - 2; q >= d; q -= 2) o += led(q); for (let q = b + 10; q <= d; q += 2) o += led(q); return o;
    function led(q) { const y = yOf(q, clef, base, s); return `<line class="st" x1="${x - s * .4}" x2="${x + s * (w + .4)}" y1="${y}" y2="${y}"/>`; } }
  // x は符頭の左端
  function note(n, clef, x, base, s, cls) {
    const y = yOf(n.d, clef, base, s), w = n.dur >= 4 ? 1.69 : 1.18; let o = ledgers(n.d, clef, x, base, s, w);
    if (n.acc !== null && n.acc !== undefined) o += g(ACC[n.acc], x - s * 1.25, y, s, cls);
    o += g(n.dur >= 4 ? 'noteheadWhole' : n.dur === 2 ? 'noteheadHalf' : 'noteheadBlack', x, y, s, cls);
    if (n.dur < 4) {
      const up = n.d < BOTTOM[clef] + 4, sx = up ? x + s * 1.13 : x + s * .06, len = s * (n.dur <= .25 ? 3.9 : 3.5), ty = up ? y - len : y + len;
      o += `<line class="stem ${cls}" x1="${sx}" x2="${sx}" y1="${y + (up ? -.15 : .15) * s}" y2="${ty}"/>`;
      if (n.dur <= .5) o += g((n.dur <= .25 ? 'flag16th' : 'flag8th') + (up ? 'Up' : 'Down'), sx - s * .06, ty, s, cls);
    }
    if (n.dot) o += `<circle class="${cls}" cx="${x + s * (w + .5)}" cy="${y - (mod(n.d - BOTTOM[clef], 2) ? 0 : s / 2)}" r="${s * .2}"/>`;
    return o;
  }
  function rest(n, x, base, s, cls) {
    const name = n.dur >= 4 ? 'restWhole' : n.dur === 2 ? 'restHalf' : n.dur === 1 ? 'restQuarter' : n.dur === .5 ? 'rest8th' : 'rest16th';
    return g(name, x, base - s * (n.dur >= 4 ? 3 : 2), s, cls) + (n.dot ? `<circle class="${cls}" cx="${x + s * 1.6}" cy="${base - s * 2.5}" r="${s * .2}"/>` : '');
  }
  // 楽譜全体。marks[i] は色分け用のクラス、names は階名を書くかどうか。
  function drawScore(score, width, { s = 9, marks = {}, selected = -1, names = true, labels = null } = {}) {
    const items = withAlters(score).map(n => n.type === 'key' ? { ...n } : n), rows = []; let row = null;
    let now = score.fifths; for (const n of items) if (n.type === 'key') { n.was = now; now = n.fifths; } now = score.fifths;
    const wid = n => n.type === 'bar' ? s * 1.6 : n.type === 'key' ? s * (Math.abs(n.fifths || n.was) + 1) : s * (2.5 + 1.5 * Math.sqrt(beatsOf(n))) + (n.acc !== null && n.acc !== undefined ? s * 1.1 : 0);
    // 小節の途中で折り返さないよう、小節ごとにまとめて置く。
    const groups = []; let cur = []; items.forEach((n, i) => { cur.push([n, i]); if (n.type === 'bar') { groups.push(cur); cur = []; } }); if (cur.length) groups.push(cur);
    // 行の頭には、そこでの調号を書く。行の頭で転調するなら新しい調号だけ
    const fresh = gr => { const q = gr[0]?.[0], f = q?.type === 'key' ? q.fifths : now, start = head(score.clef, f, s, 0, s).x; rows.push(row = { w: 0, list: [], fifths: f, start, avail: width - start - s }); };
    for (const gr of groups) { const w = gr.reduce((a, [n]) => a + wid(n), 0);
      if (!row || (row.w + w > row.avail && row.w)) fresh(gr);
      for (const q of gr) { const v = wid(q[0]); if (row.w + v > row.avail && row.w && w > row.avail && q[0].type !== 'bar') fresh([q]); if (q[0].type === 'key') { now = q[0].fifths; if (!row.list.length) { q[0].head = true; row.list.push(q); continue; } } row.list.push(q); row.w += v; } }
    if (!rows.length) fresh([]);
    // 三連符の「3」を書く音の組と、タイでつながる音の色
    const trio = new Map(); { let run = [], sum = 0; items.forEach((n, i) => { if (n.type === 'bar' || n.type === 'key') return; if (!n.tri) { run = []; sum = 0; return; } run.push(i); sum += beatsOf(n); if (run.length > 1 && Math.abs(sum * 2 - Math.round(sum * 2)) < .02) { trio.set(run[0], run); run = []; sum = 0; } }); }
    const tint = []; { let p = -1; items.forEach((n, i) => { if (n.type !== 'note') return; tint[i] = marks[i] || (n.tied ? tint[p] : ''); p = i; }); }
    let y = 0, o = '', hit = '', from = null; const pos = [];
    for (const r of rows) {
      const ds = r.list.filter(q => q[0].type === 'note').map(q => q[0].d), b = BOTTOM[score.clef];
      const triple = r.list.some(q => q[0].tri) ? 1.6 : 0, over = triple + Math.max(2.5, ...ds.map(d => (d - b - 8) / 2 + 1.8)), under = Math.max(names ? 3.4 : 2.4, ...ds.map(d => (b - d) / 2 + (names ? 3 : 1.6)));
      const base = y + (over + 4) * s, top = y; o += lines(s * .5, width - s * .5, base, s) + head(score.clef, r.fifths, s, base, s).svg;
      const { avail } = r, k = r.w > avail * .72 ? avail / r.w : Math.min(1.25, avail / Math.max(1, r.w)); let x = r.start; const at = new Map(); if (from) from.x = r.start - s * 1.2;
      const arc = (x0, x1, d, down) => { const y0 = yOf(d, score.clef, base, s) + (down ? 1 : -1) * s * .75, h = (down ? 1 : -1) * Math.min(s * 1.1, Math.max(s * .5, (x1 - x0) * .18)); o += `<path class="tie" d="M${x0.toFixed(1)} ${y0.toFixed(1)}Q${((x0 + x1) / 2).toFixed(1)} ${(y0 + h * 2).toFixed(1)} ${x1.toFixed(1)} ${y0.toFixed(1)}Q${((x0 + x1) / 2).toFixed(1)} ${(y0 + h * 1.5).toFixed(1)} ${x0.toFixed(1)} ${y0.toFixed(1)}Z"/>`; };
      for (const [n, i] of r.list) {
        if (n.head) { const l = s * 3.8; pos[i] = { x: l, top, bottom: base + under * s }; if (i === selected) o += `<rect class="pick" x="${l}" y="${base - 5.6 * s}" width="${(r.start - l).toFixed(1)}" height="${7 * s}"/>`; hit += `<rect class="hit" data-i="${i}" x="${l}" y="${top}" width="${(r.start - l).toFixed(1)}" height="${((over + 4 + under) * s).toFixed(1)}"/>`; continue; }
        const w = wid(n) * k, acc = n.acc !== null && n.acc !== undefined ? s * 1.1 : 0, cls = (tint[i] || marks[i] || 'ink') + (i === selected ? ' sel' : '');
        if (n.type === 'bar') { const bx = x + w * .35; o += `<line class="st" x1="${bx}" x2="${bx}" y1="${base}" y2="${base - 4 * s}"/>`; pos[i] = { x: bx, top, bottom: base + under * s }; }
        else if (n.type === 'key') { o += keys(score.clef, n.fifths, x + s * .2, base, s, n.was, cls).svg; pos[i] = { x, top, bottom: base + under * s }; }
        else { const nx = x + acc + s * .3; o += n.type === 'rest' ? rest(n, nx, base, s, cls) : note(n, score.clef, nx, base, s, cls);
          at.set(i, { x: nx + s * .6, d: n.d ?? null }); if (n.tied && from) arc(from.x + s * .3, nx + s * .3, n.d, n.d < BOTTOM[score.clef] + 4); from = n.type === 'note' && n.tie ? { x: nx + s * .7, d: n.d } : null;
          if (names && n.type === 'note' && !n.tied) o += `<text class="nm ${tint[i] || ''}" x="${nx + s * .6}" y="${base + (under - .7) * s}" font-size="${s * 1.25}">${labels ? labels[i] : solfa(n)}</text>`;
          pos[i] = { x: nx + s * .6, top, bottom: base + under * s }; }
        hit += `<rect class="hit" data-i="${i}" x="${x.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${((over + 4 + under) * s).toFixed(1)}"/>`;
        x += w;
      }
      if (from) arc(from.x + s * .3, Math.min(width - s * .6, from.x + s * 3), from.d, from.d < BOTTOM[score.clef] + 4);
      for (const run of trio.values()) { const q = run.map(i => at.get(i)).filter(Boolean); if (q.length !== run.length) continue; const top3 = Math.min(base - 4 * s, ...q.map(p => p.d === null ? 1e9 : yOf(p.d, score.clef, base, s) - (p.d < BOTTOM[score.clef] + 4 ? 3.6 : .6) * s)) - s * .5; o += `<text class="tri" x="${((q[0].x + q.at(-1).x) / 2).toFixed(1)}" y="${top3.toFixed(1)}" font-size="${s * 1.4}">3</text>`; }
      y = base + under * s;
    }
    return { svg: `<svg viewBox="0 0 ${width} ${y.toFixed(0)}" width="${width}" height="${y.toFixed(0)}" role="img" aria-label="楽譜">${o}<line id="cursor" class="cursor" x1="-9" x2="-9" y1="0" y2="0"/>${hit}</svg>`, pos };
  }
  // 1音だけの板書。右側は声の軌跡を描く場所。
  function drawQuestion(n, clef, fifths, width, { hide = false, also = null, s = 15, H = SJ.clamp(Math.round((globalThis.innerHeight || 600) * .38), 260, 340) } = {}) {
    const base = H / 2 + 2 * s, h = head(clef, fifths, s, base, s), x = h.x + s * (also ? 6.4 : 1.4);
    let o = lines(s * .5, width - s * .5, base, s) + h.svg; const y = yOf(n.d, clef, base, s);
    if (!hide) for (const q of also ? [n, also] : [n]) o += note({ ...q, dur: 4, acc: q.alter === keyAlters(fifths)[mod(q.d, 7)] ? null : q.alter }, clef, x, base, s, 'target');
    return { inner: o, y, x0: x + s * 3.2, H };
  }
  // 同じ音名のもう1つの音。ふつうはオクターブ上、上の加線が2本以上になるなら下（左上の音名に重なるため）。
  const octave = (n, clef) => { const c = n.d + 7 > BOTTOM[clef] + 11 ? -1 : 1; return { ...n, d: n.d + 7 * c, midi: n.midi + 12 * c }; };
  Object.assign(SJ, { drawScore, drawQuestion, octave });
})();
