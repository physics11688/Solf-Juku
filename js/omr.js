// 楽譜写真の読み取り（印刷された単旋律の五線譜用）。端末内だけで動き、画像は外へ送らない。
// 手順：二値化 → 傾き補正 → 五線を追跡 → 1段ずつまっすぐに伸ばす（ここまで自作） → 学習済みモデル homr が記号の列に直す（omr/）
// → 調号・タイ・三連符・長い休みを整理して楽譜データにする。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const W = 1280, H = 256; // モデルに渡す1段の画像の大きさ。五線の真ん中が y=128
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

  function binarize(g, w, h, win, ratio = .14, floor = 10, strict = 0) {
    const I = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), r = win >> 1;
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    if (strict) { // インクの濃さを測り、紙との中間あたりで切る。ぼけた写真で白い符頭の穴を残すため。
      const H = new Int32Array(256); let n = 0; for (let y = 2; y < h; y += 3) for (let x = 2; x < w; x += 3) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); H[clamp(Math.round(g[y * w + x] / m * 128), 0, 255)]++; n++; }
      let k = 0, c = 0; while (k < 128 && (c += H[k]) < n * .015) k++; ratio = Math.max(ratio, (1 - k / 128) * strict);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      if (g[y * w + x] < m - Math.max(floor, m * ratio)) out[y * w + x] = 1;
    }
    return out;
  }
  // 縦の「黒の長さ＋白の長さ」で一番多い組が、線の太さと間隔。
  function staffMetrics(b, w, h) {
    const H = new Map(), lim = Math.min(120, h >> 2);
    for (let x = 0; x < w; x += 2) {
      let y = 0, black = 0;
      while (y < h) { let n = 0; const v = b[y * w + x]; while (y < h && b[y * w + x] === v) { n++; y++; }
        if (v) black = n; else if (black && y < h && n < lim && n > black * 1.3 && black < 14 && n + black >= 6) { const k = n + black; if (!H.has(k)) H.set(k, [0, []]); const e = H.get(k); e[0]++; e[1].push(black); } }
    }
    let best = 0, sp = 0, thick = 1;
    for (const [k] of H) { let s = 0; const t = []; for (const q of [k - 1, k, k + 1]) if (H.has(q)) { s += H.get(q)[0] * (q === k ? 1 : .6); t.push(...H.get(q)[1]); } if (s > best) { best = s; sp = k; thick = med(t); } }
    return best > w / 20 ? { space: sp, thick } : null;
  }
  function thinMask(b, w, h, maxRun) {
    const out = new Uint8Array(w * h);
    for (let x = 0; x < w; x++) for (let y = 0; y < h;) { if (!b[y * w + x]) { y++; continue; } const s = y; while (y < h && b[y * w + x]) y++; if (y - s <= maxRun) for (let q = s; q < y; q++) out[q * w + x] = 1; }
    return out;
  }
  function findSkew(thin, w, h) {
    const px = []; for (let y = 0; y < h; y++) for (let x = (y * 3) % 5; x < w; x += 5) if (thin[y * w + x]) px.push(x - w / 2, y);
    const score = a => { const t = Math.tan(a * Math.PI / 180), H = new Float64Array(h * 2); for (let i = 0; i < px.length; i += 2) { const y = Math.round(px[i + 1] - px[i] * t + h / 2); if (y >= 0 && y < 2 * h) H[y]++; } let s = 0; for (const v of H) s += v * v; return s; };
    let best = 0, bs = -1; const scan = (a, b, st) => { for (let q = a; q <= b + 1e-9; q += st) { const s = score(q); if (s > bs) { bs = s; best = q; } } };
    scan(-12, 12, .5); const c = best; scan(c - .5, c + .5, .1); return best;
  }
  function rotate(g, w, h, deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), out = new Uint8Array(w * h), cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = clamp(cx + (x - cx) * c - (y - cy) * s, 0, w - 1.01), Y = clamp(cy + (x - cx) * s + (y - cy) * c, 0, h - 1.01); out[y * w + x] = sample(g, w, X, Y); }
    return out;
  }
  function sample(g, w, X, Y) { const x = X | 0, y = Y | 0, fx = X - x, fy = Y - y, i = y * w + x; return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy; }

  // 細い横線らしさ。上下の少し離れた所より暗いぶんを、紙の明るさで割る。白黒に切り分けないので薄い五線も残る
  function ridge(g, w, h, space) {
    const k = Math.max(2, Math.round(space * .36)), R = new Float32Array(w * h);
    for (let i = k * w; i < (h - k) * w; i++) { const a = g[i - k * w], b = g[i + k * w], m = a < b ? a : b; if (g[i] < m) R[i] = (m - g[i]) / (a > b ? a : b); }
    return R;
  }
  // 縦に細長く区切った帯ごとに5本線を探し、隣の帯へつなぐ。紙の反りに追従できる。
  function findStaves(thin, w, h, space) { // thin は ridge の結果
    const sw = Math.max(16, Math.round(space * 3)), strips = [];
    // 帯ごとの横の平均。いちばん濃い線たちの強さを1とする
    const mean = (x0, n) => { const P = new Float32Array(h); for (let y = 0; y < h; y++) { let s = 0; for (let x = x0; x < x0 + n; x++) s += thin[y * w + x]; P[y] = s / n; } return P; };
    const tops = []; for (let x0 = 0; x0 + sw <= w; x0 += sw) { const P = mean(x0, sw).sort(); tops.push(P[Math.floor(h * .97)], P[Math.floor(h * .985)]); } const unit = Math.max(.012, tops.sort((a, b) => a - b)[Math.floor(tops.length * .6)]);
    const strong = (x0, n) => mean(x0, n).map(v => Math.min(1, v / unit));
    for (let x0 = 0; x0 + sw <= w; x0 += sw) {
      const P = strong(x0, sw);
      const M = P.map((v, y) => Math.min(1, v + .5 * Math.max(P[y - 1] || 0, P[y + 1] || 0)));
      const hits = [];
      for (let y = 2; y < h - space * 4 - 2; y++) for (let sc = .92; sc <= 1.081; sc += .02) {
        const sp = space * sc, v = [0, 1, 2, 3, 4].map(k => M[Math.round(y + k * sp)] || 0), lo = Math.min(...v); if (lo < .35) continue;
        const gap = [.5, 1.5, 2.5, 3.5].reduce((a, k) => a + (P[Math.round(y + k * sp)] || 0), 0) / 4;
        hits.push({ x: x0 + sw / 2, y, sp, v: v.reduce((a, b) => a + b) / 5 + lo * .5 - gap });
      }
      hits.sort((a, b) => b.v - a.v); const keep = []; for (const q of hits) if (q.v > .5 && !keep.some(k => Math.abs(k.y - q.y) < space * 3)) keep.push(q);
      strips.push(keep);
    }
    const chains = [];
    strips.forEach((row, i) => { const used = new Set();
      for (const q of [...row].sort((a, b) => b.v - a.v)) {
        let b = null, bd = 1e9; for (const c of chains) { const e = c.at(-1), gap = i - e.i; if (gap > 7 || gap < 1 || used.has(c)) continue; const prev = c.length > 3 ? (e.y - c.at(-4).y) / (e.i - c.at(-4).i) * gap : 0, dd = Math.abs(q.y - e.y - prev); if (dd < space * (.3 + .1 * gap) && dd < bd) { bd = dd; b = c; } }
        q.i = i; if (b) { b.push(q); used.add(b); } else { const c = [q]; chains.push(c); used.add(c); }
      } });
    // 1本ずれて重なったものは、よく合うほうだけ残す
    const total = c => c.reduce((a, q) => a + q.v, 0), good = chains.filter(c => c.length >= 5 && (c.at(-1).i - c[0].i) * sw > w * .12 && c.length > (c.at(-1).i - c[0].i) * .5).sort((a, b) => total(b) - total(a)), only = [];
    for (const c of good) if (!only.some(o => c.some(q => o.some(p => Math.abs(p.i - q.i) < 2 && Math.abs(p.y - q.y) < space * 3)))) only.push(c);
    return only.map(c => {
      // 1本だけ外れた帯をならす。
      const pts = c.map((q, i) => { const n = c.slice(Math.max(0, i - 2), i + 3); return { x: q.x, y: med(n.map(v => v.y)) * .5 + clamp(q.y, med(n.map(v => v.y)) - 1.5, med(n.map(v => v.y)) + 1.5) * .5, sp: med(n.map(v => v.sp)) }; });
      // 音部記号のあたりは線が途切れて見えるので、両端は条件をゆるめて外へたどる
      const cover = (x, y, s5) => { const a = Math.round(x - sw / 4), b = Math.round(x + sw / 4); if (a < 0 || b >= w) return 0; let n = 0; for (let k = 0; k < 5; k++) { const Y = Math.round(y + k * s5); if (Y < 1 || Y > h - 2) return 0; let c = 0; for (let X = a; X < b; X++) c += Math.max(thin[Y * w + X], thin[(Y - 1) * w + X], thin[(Y + 1) * w + X]); if (c > (b - a) * unit * .75) n++; } return n; };
      const walk = (dir, to) => { const e = dir < 0 ? pts[0] : pts.at(-1), q = dir < 0 ? pts[Math.min(3, pts.length - 1)] : pts[Math.max(0, pts.length - 4)], slope = (e.y - q.y) / (e.x - q.x || 1); let y = e.y, far = e.x, miss = 0; const add = [];
        for (let x = e.x + dir * sw / 2; x > 0 && x < w && (to === undefined ? miss < 4 : x > to - sw / 4); x += dir * sw / 2) { y += slope * dir * sw / 2; let bn = 0, bd = 0; for (let d = 0; d <= space * .35; d++) for (const t of d ? [d, -d] : [0]) { const n = cover(x, y + t, e.sp); if (n > bn) { bn = n; bd = t; } } if (bn >= 3) { y += bd; miss = 0; far = x; add.push({ x, y, sp: e.sp }); } else { miss++; if (to !== undefined) add.push({ x, y, sp: e.sp }); } } dir < 0 ? pts.unshift(...add.reverse()) : pts.push(...add); return far; };
      const x0 = walk(-1), x1 = walk(1); return { pts, walk, x0: Math.max(0, x0 - sw / 2), x1: Math.min(w - 1, x1 + sw / 2) };
    }).map((s, _, all) => { const L = Math.min(...all.map(q => q.x0)); if (s.x0 > L + 1) { s.walk(-1, L); s.x0 = L; } return s; }) // 左端は、いちばん左まで追えた段にそろえる
    .sort((a, b) => a.pts[a.pts.length >> 1].y - b.pts[b.pts.length >> 1].y);
  }
  function at(st, x) { const p = st.pts; let i = 1; while (i < p.length - 1 && p[i].x < x) i++; const a = p[i - 1], b = p[i], t = (x - a.x) / (b.x - a.x); return { y: a.y + (b.y - a.y) * t, sp: a.sp + (b.sp - a.sp) * clamp(t, 0, 1) }; }

  // gray: Uint8Array（明るさ）
  function prepare(gray, w, h) {
    let b = binarize(gray, w, h, Math.max(31, Math.round(w / 24) | 1)), m = staffMetrics(b, w, h);
    if (!m) return { error: 'staff' };
    let thin = thinMask(b, w, h, m.thick * 2 + 1); const skew = findSkew(thin, w, h);
    if (Math.abs(skew) > .15) { gray = rotate(gray, w, h, skew); b = binarize(gray, w, h, Math.max(31, m.space * 6 | 1)); m = staffMetrics(b, w, h) || m; thin = thinMask(b, w, h, m.thick * 2 + 1); }
    const staves = findStaves(ridge(gray, w, h, m.space), w, h, m.space);
    if (!staves.length) return { error: 'staff' };
    return { gray, w, h, m, staves, skew };
  }
  // 1段をまっすぐに伸ばし、紙の明るさでならして 1280×256 に収める。at(x, y) は元の画像での位置
  function strip(P, st) {
    const { gray, w, h } = P, sp = med(st.pts.map(p => p.sp)), wide = (st.x1 - st.x0) / sp + 2, X0 = st.x0 - sp, u = Math.min(W / wide, H / 12), n = Math.min(W, Math.round(wide * u)), raw = new Float32Array(W * H).fill(-1);
    for (let x = 0; x < n; x++) { const X = clamp(X0 + x * sp / u, 0, w - 1.01), q = at(st, X); for (let y = 0; y < H; y++) { const r = (y - H / 2) / u + 2; if (r < -4 || r > 8) continue; const Y = q.y + r * q.sp; if (Y >= 0 && Y <= h - 1.01) raw[y * W + x] = sample(gray, w, X, Y); } }
    const B = 40, bw = Math.ceil(W / B), bh = Math.ceil(H / B), M = new Float32Array(bw * bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const v = []; for (let y = j * B; y < Math.min(H, j * B + B); y += 2) for (let x = i * B; x < Math.min(W, i * B + B); x += 2) if (raw[y * W + x] >= 0) v.push(raw[y * W + x]); v.sort((a, b) => a - b); M[j * bw + i] = v.length ? v[Math.floor(v.length * .8)] : 0; }
    const mid = med([...M].filter(v => v > 0)) || 255, out = new Float32Array(W * H); for (let i = 0; i < M.length; i++) M[i] ||= mid;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = raw[y * W + x]; if (v < 0) v = 255; else { const fx = clamp(x / B - .5, 0, bw - 1.001), fy = clamp(y / B - .5, 0, bh - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, m = (M[j * bw + i] * (1 - a) + M[j * bw + i + 1] * a) * (1 - b) + (M[(j + 1) * bw + i] * (1 - a) + M[(j + 1) * bw + i + 1] * a) * b; v = Math.min(255, v / m * 235); } out[y * W + x] = (Math.floor(v) / 255 - .7931) / .1738; }
    return { data: out, at: (x, y) => { const X = X0 + x * sp / u, q = at(st, X); return { x: X, y: q.y + ((y - H / 2) / u + 2) * q.sp }; } };
  }

  // ---------- 記号の列 → 楽譜データ
  const SH = [3, 0, 4, 1, 5, 2, 6], keyed = f => { const a = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < Math.abs(f); i++) a[f > 0 ? SH[i] : SH[6 - i]] = Math.sign(f); return a; };
  const LIFT = { '#': 1, '##': 1, b: -1, bb: -1 }; // 実際の音の変化（調号のぶんも含む）
  const beats = n => n.type === 'note' || n.type === 'rest' ? n.full || n.dur * (n.dot ? 1.5 : 1) * (n.tri ? 2 / 3 : 1) : 0;
  function length(t) { // note_8. → 付点八分。12 や 6 は三連符
    const m = /_(\d+)(G?)(\.*)$/.exec(t); if (!m || m[2]) return null; const k = +m[1]; if (!k) return { dur: 4, dot: false }; const tri = k % 3 === 0, p = 2 ** Math.round(Math.log2(tri ? k * 2 / 3 : k)), dur = clamp(4 / p, .25, 4); return { dur, dot: !!m[3], ...(tri ? { tri: true } : {}) };
  }
  // rows：段ごとの [{rhythm, pitch, lift, slur, x, y}]。返り値は段ごとの {clef, fifths, items}
  function compose(rows) {
    let clef = null, key = null, open = null; const all = [], out = [];
    for (const row of rows) {
      const items = []; let start = null, state = new Map(), skip = false, head = true;
      const bar = () => { state.clear(); if (items.length && !['bar', 'key'].includes(items.at(-1).type)) items.push({ type: 'bar' }); };
      row.forEach((t, j) => { const r = t.rhythm, img = t.img;
        if (r.startsWith('clef_')) { const c = r.startsWith('clef_G') ? 'treble' : 'bass'; if (!clef) clef = c; t.clef = c; return; }
        if (r.startsWith('keySignature_')) { const f = +r.slice(13); state.clear(); if (head) { start = key = f; return; } if (f === key) return; key = f; bar(); if (items.at(-1)?.type === 'key') items.at(-1).fifths = f; else items.push({ type: 'key', fifths: f, img }); return; }
        if (r.startsWith('timeSignature')) { const m = { type: 'meter' }; all.push(m); return; }
        if (r === 'chord') { skip = true; return; }
        if (/^(barline|doublebarline|bolddoublebarline|repeat)/.test(r)) { if (items.length) { const was = items.length; bar(); if (items.length > was) { items.at(-1).edge = r !== 'barline'; all.push(items.at(-1)); } } return; }
        const note = r.startsWith('note_'); if (!note && !r.startsWith('rest_')) return; if (start === null) start = key ?? (key = 0); head = false;
        if (skip) { skip = false; return; } if (/^rest_\d+m$/.test(r)) { const n = { type: 'rest', dur: 4, dot: false, many: true, img }; items.push(n); all.push(n); open = null; return; }
        const len = length(r); if (!len) return; if (!note) { const n = { type: 'rest', ...len, img }; items.push(n); all.push(n); open = null; return; }
        const d = 'CDEFGAB'.indexOf(t.pitch[0]) + 7 * +t.pitch.slice(1); if (!(d >= 0)) return; const alter = LIFT[t.lift] || 0, tied = open && /slurStop/.test(t.slur) && open.d === d && open.alter === alter;
        const now = state.has(d) ? state.get(d) : keyed(key)[d % 7], n = { type: 'note', d, acc: null, ...len, img }; if (tied) open.n.tie = true; else { if (now !== alter) n.acc = alter; state.set(d, alter); }
        items.push(n); all.push(n); open = /slurStart/.test(t.slur) ? { n, d, alter } : null; });
      out.push({ clef: clef || 'treble', fifths: start ?? key ?? 0, items });
    }
    // 1小節の拍数：拍子記号の分子は読めないので、いちばん多い小節の長さで決める
    const part = []; let cur = { bars: [[]] }; part.push(cur); for (const n of all) { if (n.type === 'meter') part.push(cur = { bars: [[]] }); else if (n.type === 'bar') { cur.bars.at(-1).end = n; cur.bars.push([]); } else cur.bars.at(-1).push(n); }
    let last = 4; for (const p of part) { const H = new Map(), sum = b => b.reduce((a, n) => a + beats(n), 0), blank = b => b.length === 1 && b[0].type === 'rest' && b[0].dur === 4; for (const b of p.bars) if (b.length && b.end && !blank(b)) { const v = Math.round(sum(b) * 12) / 12; H.set(v, (H.get(v) || 0) + 1); }
      let L = last, top = 1; for (const [v, c] of H) if (c > top && v >= 1) { top = c; L = v; } last = L; p.bars.forEach((b, i) => { if (blank(b)) { if (L !== 4) b[0].full = L; } else if (b.length && b.end && i && !b.end.edge && Math.abs(sum(b) - L) > .02) b.end.odd = true; }); }
    for (const s of out) for (const n of s.items) delete n.edge;
    return out;
  }

  // ---------- 学習済みモデル（homr）。最初に読むときだけ取ってきて、あとは端末に残す
  const am = (o, k) => { const v = o[k].data, n = o[k].dims.at(-1), b = v.length - n; let m = 0; for (let i = 1; i < n; i++) if (v[b + i] > v[b + m]) m = i; return m; };
  async function loadModel(dir, tell) {
    const SIZE = { 'enc.onnx': 17201252, 'dec.onnx': 47357593, 'ort-wasm-simd-threaded.wasm': 14848852 }, all = Object.values(SIZE).reduce((a, b) => a + b); let got = 0;
    const grab = async f => { const r = await fetch(dir + f); if (!r.ok) throw Error('model'); const buf = []; let n = 0; for (const q = r.body.getReader(); ;) { const { done, value } = await q.read(); if (done) break; buf.push(value); n += value.length; got += value.length; tell(Math.min(1, got / all)); } const out = new Uint8Array(n); n = 0; for (const b of buf) { out.set(b, n); n += b.length; } return out; };
    try { const [enc, dec, wasm, vocab] = await Promise.all([...Object.keys(SIZE).map(grab), fetch(dir + 'vocab.json').then(r => r.json())]); importScripts(dir + 'ort.wasm.min.js');
      ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.wasm.wasmPaths = dir; return { vocab, enc: await ort.InferenceSession.create(enc), dec: await ort.InferenceSession.create(dec) }; } catch (e) { throw Error(e.message === 'model' || e instanceof TypeError || e.name === 'NetworkError' ? 'model' : e.message); }
  }
  async function readStrip(m, s) {
    const T = (t, v, d) => new ort.Tensor(t, v, d), I = v => T('int64', BigInt64Array.of(BigInt(v)), [1, 1]), ctx = (await m.enc.run({ input: T('float32', s.data, [1, 1, H, W]) })).output, first = T('float32', ctx.data.slice(0, 512), [1, 1, 512]), out = [], V = m.vocab;
    let k = [1, 0, 0, 0, 0], cache = Array.from({ length: 32 }, () => T('float32', new Float32Array(0), [1, 8, 0, 64]));
    for (let n = 0; n < 400; n++) {
      const f = { rhythms: I(k[0]), pitchs: I(k[1]), lifts: I(k[2]), articulations: I(k[3]), slurs: I(k[4]), context: n ? first : ctx, cache_len: T('int64', BigInt64Array.of(BigInt(n)), [1]) }; cache.forEach((c, i) => f['cache_in' + i] = c);
      const o = await m.dec.run(f); k = ['out_rhythms', 'out_pitchs', 'out_lifts', 'out_articulations', 'out_slurs'].map(x => am(o, x)); if (k[0] === 2) break; cache = cache.map((_, i) => o['cache_out' + i]);
      const [x, y] = o.attention.data; out.push({ rhythm: V.rhythm[k[0]], pitch: V.pitch[k[1]], lift: V.lift[k[2]], slur: V.slur[k[4]], img: s.at(+x, +y) });
    } return out;
  }
  async function read(P, model, tell = () => {}) {
    const rows = []; for (const st of P.staves) { tell(rows.length, P.staves.length); rows.push(await readStrip(model, strip(P, st))); }
    return { staves: compose(rows).map((s, i) => { const st = P.staves[i], y = st.pts.map(p => p.y), sp = med(st.pts.map(p => p.sp)); return { ...s, box: { x0: st.x0, x1: st.x1, y0: Math.min(...y) - sp * 2, y1: Math.max(...y) + sp * 6 } }; }), skew: P.skew, space: P.m.space };
  }
  Object.assign(SJ, { omr: { prepare, strip, compose, readStrip, read } });
  // ワーカーとして動くとき
  if (typeof importScripts === 'function') { onmessage = async ({ data: q }) => { const say = o => postMessage({ id: q.id, ...o }); try {
    const P = prepare(q.gray, q.w, q.h); if (P.error) return say({ error: P.error }); say({ found: P.staves.length });
    const m = await loadModel(new URL('../omr/', location.href).href, load => say({ load })), result = await read(P, m, (now, of) => say({ now, of })); say({ result, image: { gray: P.gray, w: P.w, h: P.h } });
  } catch (e) { say({ error: String(e && e.message || e) }); } }; }
})();
