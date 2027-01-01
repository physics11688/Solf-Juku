// 楽譜写真の読み取り（印刷された単旋律の五線譜用）。端末内だけで動き、画像は外へ送らない。
// 手順：二値化 → 傾き補正 → 五線を追跡 → 1段ずつまっすぐに伸ばす → 符頭・符幹・旗・臨時記号・休符・小節線。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const STRICT = .46, S = 16, TOP = 6 * S, ROWS = 16 * S; // 伸ばした画像では五線の間隔=16px、第5線=TOP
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

  // 縦に細長く区切った帯ごとに5本線を探し、隣の帯へつなぐ。紙の反りに追従できる。
  function findStaves(thin, w, h, space) {
    const sw = Math.max(16, Math.round(space * 3)), strips = [];
    for (let x0 = 0; x0 + sw <= w; x0 += sw) {
      const P = new Float32Array(h); for (let y = 0; y < h; y++) { let s = 0; for (let x = x0; x < x0 + sw; x++) s += thin[y * w + x]; P[y] = s / sw; }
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
    return chains.filter(c => c.length >= 5 && (c.at(-1).i - c[0].i) * sw > w * .22 && c.length > (c.at(-1).i - c[0].i) * .5).map(c => {
      // 1本だけ外れた帯をならす。
      const pts = c.map((q, i) => { const n = c.slice(Math.max(0, i - 2), i + 3); return { x: q.x, y: med(n.map(v => v.y)) * .5 + clamp(q.y, med(n.map(v => v.y)) - 1.5, med(n.map(v => v.y)) + 1.5) * .5, sp: med(n.map(v => v.sp)) }; });
      return { pts, x0: Math.max(0, pts[0].x - sw), x1: Math.min(w - 1, pts.at(-1).x + sw) };
    }).sort((a, b) => a.pts[a.pts.length >> 1].y - b.pts[b.pts.length >> 1].y);
  }
  function at(st, x) { const p = st.pts; let i = 1; while (i < p.length - 1 && p[i].x < x) i++; const a = p[i - 1], b = p[i], t = (x - a.x) / (b.x - a.x); return { y: a.y + (b.y - a.y) * t, sp: a.sp + (b.sp - a.sp) * clamp(t, 0, 1) }; }

  function rectify(g, w, h, st, thickIn) {
    const sp = med(st.pts.map(p => p.sp)), W = Math.round((st.x1 - st.x0) * S / sp), img = new Uint8Array(W * ROWS);
    for (let x = 0; x < W; x++) { const X = clamp(st.x0 + x * sp / S, 0, w - 1.01), q = at(st, X); for (let y = 0; y < ROWS; y++) { const Y = q.y + (y - TOP) * q.sp / S; img[y * W + x] = Y < 0 || Y > h - 1.01 ? 255 : sample(g, w, X, Y); } }
    const b = binarize(img, W, ROWS, S * 7, .13, 9);
    // 伸ばしたあとに、5本の線の位置を列ごとに微調整する。
    const near = Math.max(4, Math.round(S * .3)), prof = new Int32Array(W), step = S * 2;
    const shifts = []; for (let c = 0; c < W; c += step) { let bv = -1, bs = 0; for (let d = -near; d <= near; d++) { let v = 0; for (let k = 0; k < 5; k++) for (let x = Math.max(0, c - step); x < Math.min(W, c + step); x++) v += b[(TOP + k * S + d) * W + x]; v -= Math.abs(d) * .5; if (v > bv) { bv = v; bs = d; } } shifts.push(bs); }
    for (let x = 0; x < W; x++) { const f = x / step, i = Math.min(shifts.length - 1, f | 0), j = Math.min(shifts.length - 1, i + 1), m = q => med(shifts.slice(Math.max(0, q - 1), q + 2)); prof[x] = Math.round(m(i) + (m(j) - m(i)) * (f - i)); }
    const b2 = binarize(img, W, ROWS, S * 7, .13, 9, STRICT), B = new Uint8Array(W * ROWS), N = new Uint8Array(W * ROWS);
    for (let x = 0; x < W; x++) for (let y = 0; y < ROWS; y++) { const q = y + prof[x]; if (q >= 0 && q < ROWS) { B[y * W + x] = b[q * W + x]; N[y * W + x] = b2[q * W + x] & b[q * W + x]; } }
    // 線の太さ
    const T = []; for (let x = 0; x < W; x += 3) for (let k = 0; k < 5; k++) { let y = TOP + k * S, n = 0; if (!B[y * W + x]) continue; let a = y, c = y; while (a > 0 && B[(a - 1) * W + x]) a--; while (c < ROWS - 1 && B[(c + 1) * W + x]) c++; n = c - a + 1; if (n < S * .6) T.push(n); }
    const thick = T.length ? med(T) : Math.max(2, Math.round(thickIn * S / sp));
    for (let x = 0; x < W; x++) for (let k = 0; k < 5; k++) { let y = TOP + k * S, f = -1; for (const d of [0, 1, -1, 2, -2]) if (N[(y + d) * W + x]) { f = y + d; break; } if (f < 0) continue; let a = f, c = f; while (N[(a - 1) * W + x]) a--; while (N[(c + 1) * W + x]) c++; if (c - a + 1 <= thick + 2) for (let q = a; q <= c; q++) N[q * W + x] = 0; }
    // 加線も同じように消す。白い符頭の穴をふさがないため。
    for (const k of [-5, -4, -3, -2, -1, 5, 6, 7, 8]) { const y0 = TOP + k * S; if (y0 < 4 || y0 > ROWS - 5) continue;
      const on = new Uint8Array(W); for (let x = 0; x < W; x++) for (let d = -2; d <= 2; d++) if (B[(y0 + d) * W + x]) on[x] = 1;
      for (let x = 0; x < W;) { if (!on[x]) { x++; continue; } const s = x; while (x < W && on[x]) x++; if (x - s < S * 1.25 || x - s > S * 4) continue;
        for (let q = s; q < x; q++) { let f = -1; for (const d of [0, 1, -1, 2, -2]) if (N[(y0 + d) * W + q]) { f = y0 + d; break; } if (f < 0) continue; let a = f, c = f; while (a > 0 && N[(a - 1) * W + q]) a--; while (c < ROWS - 1 && N[(c + 1) * W + q]) c++; if (c - a + 1 <= thick + 3) for (let t = a; t <= c; t++) N[t * W + q] = 0; } } }
    return { B, N, W, thick, sp, toImage: (x, y) => { const X = st.x0 + x * sp / S, q = at(st, X); return { x: X, y: q.y + (y + prof[clamp(Math.round(x), 0, W - 1)] - TOP) * q.sp / S }; } };
  }

  const core = [], ring = [];
  for (let y = -6; y <= 6; y++) for (let x = -9; x <= 9; x++) { const a = -.42, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), r = (u / 8.2) ** 2 + (v / 5.4) ** 2; if (r <= 1) core.push([x, y]); }
  for (let i = 0; i < 24; i++) ring.push([Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]);

  function readStaff(R, opt) {
    const { B, N, W } = R, px = (M, x, y) => x < 0 || y < 0 || x >= W || y >= ROWS ? 0 : M[y * W + x];
    // ---- 縦線
    const colRuns = x => { const out = []; let s = -1, gap = 0, last = 0; for (let y = 0; y <= ROWS; y++) { const v = y < ROWS && (px(B, x, y)); if (v) { if (s < 0) s = y; last = y; gap = 0; } else if (s >= 0 && (++gap > 2 || y === ROWS)) { out.push([s, last]); s = -1; gap = 0; } } return out; };
    const runs = Array.from({ length: W }, (_, x) => colRuns(x));
    const strokes = []; // 長い縦の線（符幹・小節線・臨時記号）
    for (let x = 0; x < W; x++) for (const [a, b] of runs[x]) { if (b - a < S * 1.5) continue; const p = strokes.find(q => q.x1 >= x - 1 && Math.min(q.b, b) - Math.max(q.a, a) > Math.min(q.b - q.a, b - a) * .6 && x - q.x0 < S * .6); if (p) { p.x1 = x; if (b - a > p.b - p.a) { p.a = a; p.b = b; } } else strokes.push({ x0: x, x1: x, a, b }); }
    for (const s of strokes) { s.x = (s.x0 + s.x1) / 2; s.len = (s.b - s.a) / S; }
    // ---- 小節線
    const bars = strokes.filter(s => Math.abs(s.a - TOP) < S * .45 && Math.abs(s.b - TOP - 4 * S) < S * .45 && s.x1 - s.x0 < S * .8);

    // ---- 読み始め：音部記号と調号のぶんを飛ばす
    let start = S * 1.2, seen = false; // 左端の余白
    for (let x = 0, n = 0; x < S * 8; x++) { let ink = 0; for (let y = TOP; y < TOP + 4 * S; y++) ink += px(N, x, y); if (ink > S * .5 && !bars.some(b => Math.abs(b.x - x) < S * .5)) { if (++n > 2) { start = x; seen = true; break; } } else n = 0; }
    const nk = Math.abs(opt.fifths || 0);
    let skip = start + (seen ? S * (opt.clef === 'bass' ? 3.1 : 3) : S * 3) + nk * S * (opt.fifths > 0 ? 1.02 : .92) + (nk ? S * .6 : 0);

    // 拍子記号：五線の高さいっぱいに並ぶ、2つ重なった数字
    const early = components(N, W).filter(c => c.cx > skip - S && c.x0 < skip + S * 3 && c.w > S * .7 && c.w < S * 2.3 && c.y0 > TOP - S * .4 && c.y1 < TOP + S * 4.4);
    const full = early.find(c => c.h > S * 3.4) || early.find(c => c.h > S * 1.5 && c.h < S * 2.3 && c.cy < TOP + S * 2 && early.some(e => e !== c && e.h > S * 1.5 && e.h < S * 2.3 && e.cy > TOP + S * 2 && Math.abs(e.cx - c.cx) < S * .7));
    if (full && !strokes.some(s => s.x > full.x0 - 2 && s.x < full.x1 + 2 && s.x1 - s.x0 < S * .35 && s.len > 2.6 && !bars.includes(s))) skip = full.x1 + 3;

    // ---- 塗りつぶしの符頭
    const cand = [];
    for (let y = S; y < ROWS - S; y++) for (let x = Math.round(skip); x < W - 8; x++) {
      if (!B[y * W + x] || !px(B, x - 4, y + 1) || !px(B, x + 4, y - 1)) continue;
      let v = 0; for (const [a, b] of core) v += px(N, x + a, y + b); v /= core.length; if (v < .86) continue;
      let l = x, r = x; for (const yy of [y - 3, y + 3]) { let a = x, c = x; while (x - a < S * 2 && px(N, a - 1, yy)) a--; while (c - x < S * 2 && px(N, c + 1, yy)) c++; l = Math.min(l, a); r = Math.max(r, c); }
      if (r - l > S * 1.95) continue;
      // 上下に黒が続くもの（太い縦棒など）は符頭ではない。
      let up = 0, dn = 0; for (let d = -4; d <= 4; d++) { up += px(N, x + d, y - 12); dn += px(N, x + d, y + 12); } if (up > 6 || dn > 6) continue;
      // 両脇にも黒が続いていれば、斜めの連桁の一部。
      const side = k => { for (let d = -11; d <= 11; d++) if (px(N, x + k, y + d)) return 1; return 0; }; if (side(-15) && side(15)) continue;
      cand.push({ x, y, v });
    }
    cand.sort((a, b) => b.v - a.v);
    const heads = [];
    for (const c of cand) { const g = heads.find(q => Math.abs(q.x - c.x) < S * .95 && Math.abs(q.y - c.y) < S * .8); if (g) { if (c.v > g.v - .03) { g.sx += c.x; g.sy += c.y; g.n++; } } else heads.push({ ...c, sx: c.x, sy: c.y, n: 1, fill: true }); }
    for (const q of heads) { q.x = q.sx / q.n; q.y = q.sy / q.n; }

    // ---- 白い符頭：中心から放射状に見て、輪で囲まれているか
    const hollow = [];
    for (let y = S; y < ROWS - S; y++) for (let x = Math.round(skip); x < W - 8; x++) {
      if (N[y * W + x] || px(N, x - 2, y) || px(N, x + 2, y)) continue;
      // まず真横だけを見て、明らかに違う場所を早く捨てる。
      let qa = 2, qb = 2; while (qa < 20 && !N[y * W + Math.min(W - 1, x + qa)]) qa++; if (qa > 17) continue; while (qb < 20 && !N[y * W + Math.max(0, x - qb)]) qb++; if (qb > 17 || Math.abs(qa - qb) > S * .35) continue;
      const ds = []; let miss = 0, viaLine = 0;
      for (const [c, s] of ring) { let d = 2, hit = 0; for (; d < S * 1.15; d++) { const X = Math.round(x + c * d), Y = Math.round(y + s * d); if (px(N, X, Y)) { hit = 1; break; } if (Math.abs(s) > .5 && d > 3 && isLine(X, Y)) { hit = 1; viaLine++; break; } } if (hit) ds.push(d); else { ds.push(S); miss++; } }
      if (miss > 3) continue;
      const wid = ds[0] + ds[12], hei = ds[6] + ds[18];
      if (wid < S * .38 || wid > S * 1.45 || hei > S * 1.05 || hei < S * .3) continue;
      if (Math.abs(ds[0] - ds[12]) > S * .35 || Math.abs(ds[6] - ds[18]) > S * .3) continue;
      // 輪の外側は白いはず
      let l = x + ds[0], r = x - ds[12]; while (l < x + S * 1.6 && px(N, Math.round(l), y)) l++; while (r > x - S * 1.6 && px(N, Math.round(r), y)) r--;
      const outer = l - r; if (outer < S * 1.02 || outer > S * 2.4) continue;
      if (wid < S * .55 && outer < S * 1.4) continue;
      // 五線に重なって輪の上下が消えている場合は、左右の壁が縦に長く続かないことを確かめる。
      if (viaLine) { let tall = 0; for (const X of [x + ds[0] + 1, x - ds[12] - 1]) for (const d of [-14, 14]) tall += px(N, Math.round(X), y + d); if (tall > 1 || viaLine > 14) continue; miss += viaLine * .1; }
      hollow.push({ x: (l + r) / 2, y, v: 24 - miss - Math.abs(ds[0] - ds[12]) * .3 - Math.abs(ds[6] - ds[18]) * .5, outer, via: viaLine });
    }
    function isLine(X, Y) { const k = Math.round((Y - TOP) / S); return k >= 0 && k <= 4 && Math.abs(Y - TOP - k * S) <= 1 && px(B, X, Y); }
    hollow.sort((a, b) => b.v - a.v); const white = [];
    for (const c of hollow) { const g = white.find(q => Math.abs(q.x - c.x) < S && Math.abs(q.y - c.y) < S * .8); if (g) { if (c.v > g.v - 2) { g.sx += c.x; g.sy += c.y; g.so += c.outer; g.n++; } } else if (!heads.some(q => Math.abs(q.x - c.x) < S * .9 && Math.abs(q.y - c.y) < S * .8)) white.push({ ...c, sx: c.x, sy: c.y, so: c.outer, n: 1 }); }
    for (const q of white) { q.x = q.sx / q.n; q.y = q.sy / q.n; q.outer = q.so / q.n; }

    // ---- 符幹
    const stemOf = h => {
      let best = null;
      for (const s of strokes) { if (s.x1 - s.x0 > S * .55 || (h.via > 9 && bars.includes(s))) continue; const dx = s.x - h.x;
        const up = h.y - s.a, dn = s.b - h.y; // 頭から上下へどれだけ伸びるか
        let c = null;
        if (dx > S * .3 && dx < S * .95 && up > S * 2 && dn < S * .9) c = { dir: 1, tip: s.a, len: up };
        else if (dx < -S * .3 && dx > -S * .95 && dn > S * 2 && up < S * .9) c = { dir: -1, tip: s.b, len: dn };
        if (c && (!best || c.len > best.len)) best = { ...c, x: s.x, s };
      }
      return best;
    };
    const notes = [];
    for (const h of heads) { const st = stemOf(h); if (st) notes.push({ ...h, stem: st }); }
    for (const h of white) { const st = stemOf(h); if (st) { if (h.outer < S * 1.75) notes.push({ ...h, stem: st, half: true }); } else if (h.outer > S * (h.via ? 1.5 : 1.3) && !(h.via && heads.some(q => Math.abs(q.x - h.x) < S * 2.2)) && !strokes.some(s => Math.abs(s.x - h.x) < S * 1.05 && s.a < h.y + 4 && s.b > h.y - 4)) notes.push({ ...h, whole: true }); }
    // 同じ符幹の両端に符頭があるときは、片方が連桁の端。
    for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; if (!n.stem) continue; const m = notes.find(q => q !== n && q.stem && Math.abs(q.stem.x - n.stem.x) < 3 && Math.abs(q.y - n.y) > S * 1.8); if (!m) continue;
      // 連桁は旗つきの黒い音符にしか付かないので白い側が偽物。両方黒なら、縦に厚いほうが符頭。
      const body = q => { let c = 0; for (let k = -4; k <= 4; k++) for (let d = -9; d <= 9; d++) c += px(N, Math.round(q.x) + k, Math.round(q.y) + d); return q.half ? 0 : c; };
      if (body(n) <= body(m)) notes.splice(i, 1); else notes.splice(notes.indexOf(m), 1), i = Math.min(i, notes.length); }
    // 和音は一番上の音だけ読む
    notes.sort((a, b) => a.x - b.x || a.y - b.y);
    for (let i = 0; i < notes.length; i++) for (let j = i + 1; j < notes.length && notes[j].x - notes[i].x < S * .8;) { const keep = notes[i].y <= notes[j].y ? i : j; notes.splice(keep === i ? j : i, 1); if (keep === j) j = i + 1; }

    // ---- 旗・連桁の数
    for (const n of notes) {
      n.dur = n.whole ? 4 : n.half ? 2 : 1; if (n.whole || n.half) continue;
      const { dir, tip, x } = n.stem, far = n.y - dir * S * 1.25; let count = 0;
      for (const side of [-1, 1]) for (const off of [.38, .55]) {
        const X = Math.round(x + side * off * S); let c = 0, run = 0;
        for (let y = tip - dir * S * .35; dir > 0 ? y < far : y > far; y += dir) { if (px(N, X, Math.round(y))) run++; else { if (run >= S * .22 && run < S * 1.6) c += run > S * 1.15 ? 2 : 1; run = 0; } }
        if (run >= S * .22 && run < S * 1.6) c++;
        count = Math.max(count, c);
      }
      n.beams = Math.min(2, count); n.dur = n.beams === 2 ? .25 : n.beams === 1 ? .5 : 1;
    }

    // ---- 残りの形：付点・臨時記号・休符
    const C = N.slice(), wipe = (x0, x1, y0, y1) => { for (let y = Math.max(0, Math.round(y0)); y <= Math.min(ROWS - 1, y1); y++) for (let x = Math.max(0, Math.round(x0)); x <= Math.min(W - 1, x1); x++) C[y * W + x] = 0; };
    for (const n of notes) { const o = n.whole ? S * .95 : S * .78; wipe(n.x - o, n.x + o, n.y - S * .62, n.y + S * .62); if (n.stem) { const s = n.stem, a = Math.min(s.tip, n.y), b = Math.max(s.tip, n.y); wipe(s.x - 3, s.x + 3, a - 2, b); } }
    for (const b of bars) wipe(b.x0 - 1, b.x1 + 1, b.a - 2, b.b + 2);
    wipe(0, skip - S * .3, 0, ROWS);
    const comps = components(C, W);
    const timeEnd = skip;
    const used = new Set();
    for (const n of notes) {
      // 付点：符頭の右、同じ間か半間隔上
      n.dot = comps.some(c => { if (used.has(c)) return false; const ok = c.w >= S * .2 && c.w <= S * .62 && c.h >= S * .2 && c.h <= S * .62 && c.area > c.w * c.h * .55 && c.cx - n.x > S * .75 && c.cx - n.x < S * (n.whole ? 2.2 : 1.95) && c.cy - n.y > -S * .8 && c.cy - n.y < S * .35; if (ok) used.add(c); return ok; });
      // 臨時記号：符頭の左の縦線の数と高さのずれで見分ける
      const z = comps.filter(c => !used.has(c) && c.cx > timeEnd && c.x1 < n.x - S * .4 && c.cx > n.x - S * 2.1 && c.y0 < n.y + S * .3 && c.y1 > n.y - S * .3 && c.h > S * .9);
      const zone = strokes.filter(s => s.x < n.x - S * .75 && s.x > n.x - S * 2.2 && s.x > timeEnd && s.len > 1.5 && s.len < 3.4 && s.a < n.y && s.b > n.y - S * .1 && !notes.some(m => m.stem && Math.abs(m.stem.x - s.x) < 3) && !bars.includes(s));
      if (zone.length || z.length) {
        const L = zone.sort((a, b) => a.x - b.x); let acc = null;
        if (L.length >= 2 && L.at(-1).x - L[0].x > S * .28 && L.at(-1).x - L[0].x < S * .95) { const a = L[0], b = L.at(-1), d = (b.b - a.b + b.a - a.a) / 2; acc = d > S * .33 ? 0 : 1; }
        else if (L.length === 1 && n.y - L[0].a > S * 1.05 && L[0].b - n.y < S * 1.05) { let bowl = 0; for (let x = Math.round(L[0].x + S * .25); x < L[0].x + S * .95; x++) for (let y = Math.round(n.y - S * .7); y < n.y + S * .8; y++) bowl += px(N, x, y); if (bowl > S * S * .1) acc = -1; }
        if (acc !== null) { n.acc = acc; for (const c of comps) if (c.cx > n.x - S * 2.3 && c.cx < n.x - S * .5 && Math.abs(c.cy - n.y) < S * 1.7) used.add(c); }
      }
    }
    const rests = [];
    for (const c of comps) {
      if (used.has(c) || c.x0 < skip || c.cx < timeEnd || c.cx > W - S * .4) continue;
      if (notes.some(n => Math.abs(n.x - c.cx) < S * (n.stem ? 1.05 : 1.2) || (n.stem && c.cx > Math.min(n.x, n.stem.x) - S * .9 && c.cx < Math.max(n.x, n.stem.x) + S * 1.15 && c.y0 < Math.max(n.y, n.stem.tip) && c.y1 > Math.min(n.y, n.stem.tip)))) continue;
      const w = c.w / S, h = c.h / S, mid = (c.cy - TOP) / S; if (mid < .6 || mid > 3.4) continue;
      const fillr = c.area / (c.w * c.h);
      if (h > 2.1 && h < 3.5 && w > .55 && w < 1.5 && fillr > .25) rests.push({ c, dur: 1 });
      else if (h > 1.3 && h <= 2.1 && w > .6 && w < 1.5 && fillr > .2 && fillr < .75) rests.push({ c, dur: .5 });
      else if (w > .85 && w < 1.7 && h > .25 && h < .75 && fillr > .75) rests.push({ c, dur: c.y0 - TOP < S * 1.35 ? 4 : 2, block: true });
    }
    // 出力
    const bottom = ({ treble: 30, bass: 18 })[opt.clef] ?? 30, items = [];
    for (const n of notes) { const pos = Math.round((TOP + 4 * S - n.y) / (S / 2)); const p = R.toImage(n.x, n.y); items.push({ type: 'note', d: bottom + pos, acc: n.acc ?? null, dur: n.dur, dot: n.dot, x: n.x, img: p }); }
    for (const r of rests) { const p = R.toImage(r.c.cx, r.c.cy); items.push({ type: 'rest', dur: r.dur, dot: false, x: r.c.cx, img: p }); }
    for (const b of bars) if (b.x > skip - S * .5 && !notes.some(n => n.stem && Math.abs(n.stem.x - b.x) < S * .4)) items.push({ type: 'bar', x: b.x });
    items.sort((a, b) => a.x - b.x);
    return items.filter((n, i) => !(n.type === 'bar' && (i === 0 || items[i - 1].type === 'bar')));
  }
  function components(M, W) {
    const seen = new Uint8Array(M.length), out = [], st = [];
    for (let i = 0; i < M.length; i++) { if (!M[i] || seen[i]) continue; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, n = 0; st.push(i); seen[i] = 1;
      while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        // 五線を消した跡の細い切れ目はまたぐ
        for (let dy = -4; dy <= 4; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || X >= W || Y < 0 || Y * W + X >= M.length) continue; const q = Y * W + X; if (M[q] && !seen[q]) { seen[q] = 1; st.push(q); } } }
      if (n >= 8) out.push({ x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, area: n, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }); }
    return out;
  }

  // gray: Uint8Array（明るさ）。opt: {clef, fifths}
  function prepare(gray, w, h) {
    let b = binarize(gray, w, h, Math.max(31, Math.round(w / 24) | 1)), m = staffMetrics(b, w, h);
    if (!m) return { error: 'staff' };
    let thin = thinMask(b, w, h, m.thick * 2 + 1); const skew = findSkew(thin, w, h);
    if (Math.abs(skew) > .15) { gray = rotate(gray, w, h, skew); b = binarize(gray, w, h, Math.max(31, m.space * 6 | 1)); m = staffMetrics(b, w, h) || m; thin = thinMask(b, w, h, m.thick * 2 + 1); }
    const staves = findStaves(thin, w, h, m.space);
    if (!staves.length) return { error: 'staff' };
    return { gray, w, h, m, staves, skew };
  }
  function read(P, opt) {
    const staves = P.staves.map(st => { const R = rectify(P.gray, P.w, P.h, st, P.m.thick), y = st.pts.map(p => p.y), sp = med(st.pts.map(p => p.sp)); return { items: readStaff(R, opt), box: { x0: st.x0, x1: st.x1, y0: Math.min(...y) - sp * 2, y1: Math.max(...y) + sp * 6 } }; });
    return { staves, skew: P.skew, space: P.m.space };
  }
  Object.assign(SJ, { omr: { prepare, read } });
  // ワーカーとして動くとき
  if (typeof importScripts === 'function') { let P = null; onmessage = ({ data }) => { try {
    if (data.gray) { P = prepare(data.gray, data.w, data.h); if (P.error) return postMessage({ id: data.id, error: P.error }); }
    postMessage({ id: data.id, result: read(P, data.opt), image: data.gray ? { gray: P.gray, w: P.w, h: P.h } : null });
  } catch (e) { postMessage({ id: data.id, error: String(e && e.message || e) }); } }; }
})();
