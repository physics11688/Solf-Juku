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
  function head(clef, fifths, x, base, s) {
    let o = g(clef === 'bass' ? 'fClef' : 'gClef', x, yOf(clef === 'bass' ? 24 : 32, clef, base, s), s, 'ink'); x += s * 3.3;
    const list = (fifths > 0 ? SHARPS : FLATS).slice(0, Math.abs(fifths));
    for (const d of list) { o += g(fifths > 0 ? 'accidentalSharp' : 'accidentalFlat', x, yOf(d - (clef === 'bass' ? 14 : 0), clef, base, s), s, 'ink'); x += s * (fifths > 0 ? 1 : .9); }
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
    const items = withAlters(score), rows = []; let row = null;
    const start = head(score.clef, score.fifths, s, 0, s).x;
    const wid = n => n.type === 'bar' ? s * 1.6 : s * (2.5 + 1.5 * Math.sqrt(beatsOf(n))) + (n.acc !== null && n.acc !== undefined ? s * 1.1 : 0);
    // 小節の途中で折り返さないよう、小節ごとにまとめて置く。
    const groups = []; let cur = []; items.forEach((n, i) => { cur.push([n, i]); if (n.type === 'bar') { groups.push(cur); cur = []; } }); if (cur.length) groups.push(cur);
    const avail = width - start - s;
    for (const gr of groups) { const w = gr.reduce((a, [n]) => a + wid(n), 0);
      if (!row || (row.w + w > avail && row.w)) rows.push(row = { w: 0, list: [] });
      for (const q of gr) { const v = wid(q[0]); if (row.w + v > avail && row.w && w > avail) rows.push(row = { w: 0, list: [] }); row.list.push(q); row.w += v; } }
    if (!rows.length) rows.push({ w: 0, list: [] });
    let y = 0, o = '', hit = ''; const pos = [];
    for (const r of rows) {
      const ds = r.list.filter(q => q[0].type === 'note').map(q => q[0].d), b = BOTTOM[score.clef];
      const over = Math.max(2.5, ...ds.map(d => (d - b - 8) / 2 + 1.8)), under = Math.max(names ? 3.4 : 2.4, ...ds.map(d => (b - d) / 2 + (names ? 3 : 1.6)));
      const base = y + (over + 4) * s, top = y; o += lines(s * .5, width - s * .5, base, s) + head(score.clef, score.fifths, s, base, s).svg;
      const k = r.w > avail * .72 ? avail / r.w : Math.min(1.25, avail / Math.max(1, r.w)); let x = start;
      for (const [n, i] of r.list) {
        const w = wid(n) * k, acc = n.acc !== null && n.acc !== undefined ? s * 1.1 : 0, cls = (marks[i] || 'ink') + (i === selected ? ' sel' : '');
        if (n.type === 'bar') { const bx = x + w * .35; o += `<line class="st" x1="${bx}" x2="${bx}" y1="${base}" y2="${base - 4 * s}"/>`; pos[i] = { x: bx, top, bottom: base + under * s }; }
        else { const nx = x + acc + s * .3; o += n.type === 'rest' ? rest(n, nx, base, s, cls) : note(n, score.clef, nx, base, s, cls);
          if (names && n.type === 'note') o += `<text class="nm ${marks[i] || ''}" x="${nx + s * .6}" y="${base + (under - .7) * s}" font-size="${s * 1.25}">${labels ? labels[i] : solfa(n)}</text>`;
          pos[i] = { x: nx + s * .6, top, bottom: base + under * s }; }
        hit += `<rect class="hit" data-i="${i}" x="${x.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${((over + 4 + under) * s).toFixed(1)}"/>`;
        x += w;
      }
      y = base + under * s;
    }
    return { svg: `<svg viewBox="0 0 ${width} ${y.toFixed(0)}" width="${width}" height="${y.toFixed(0)}" role="img" aria-label="楽譜">${o}<line id="cursor" class="cursor" x1="-9" x2="-9" y1="0" y2="0"/>${hit}</svg>`, pos };
  }
  // 1音だけの板書。右側は声の軌跡を描く場所。
  function drawQuestion(n, clef, fifths, width, { hide = false, also = null, s = 15, H = SJ.clamp(Math.round((globalThis.innerHeight || 600) * .38), 260, 340) } = {}) {
    const base = H / 2 + 2 * s, h = head(clef, fifths, s, base, s), x = h.x + s * (also ? 5.4 : 1.4);
    let o = lines(s * .5, width - s * .5, base, s) + h.svg; const y = yOf(n.d, clef, base, s);
    if (!hide) for (const q of also ? [n, also] : [n]) o += note({ ...q, dur: 4, acc: q.alter === keyAlters(fifths)[mod(q.d, 7)] ? null : q.alter }, clef, x, base, s, 'target');
    return { inner: o, y, x0: x + s * 3.2, H };
  }
  // 同じ音名のもう1つの音。ふつうはオクターブ上、上の加線が2本以上になるなら下（左上の音名に重なるため）。
  const octave = (n, clef) => { const c = n.d + 7 > BOTTOM[clef] + 11 ? -1 : 1; return { ...n, d: n.d + 7 * c, midi: n.midi + 12 * c }; };
  Object.assign(SJ, { drawScore, drawQuestion, octave });
})();
