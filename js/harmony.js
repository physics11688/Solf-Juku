// 旋律に合う和音をつける。写真の楽譜にも使えるよう、音符だけを見て決める。DOMに触らない。
globalThis.SJ = globalThis.SJ || {};
(() => {
  // モデルの重み（1値1バイト）を最初に使うときだけ開く
  let net;
  const open = () => net ||= Object.fromEntries(SJ.chordNet.w.map(([name, shape, k, text]) => { const b = atob(text), v = new Float32Array(b.length); for (let i = 0; i < v.length; i++) v[i] = (b.charCodeAt(i) << 24 >> 24) * k; return [name, { shape, v }]; }));
  const CHORDS = () => SJ.chordNet.chords.map(([root, q]) => { const third = q[0] === 'm' ? 3 : 4, seventh = q.endsWith('7'); return { root, third, seventh, tones: [0, third, 7, ...(seventh ? [10] : [])].map(x => (root + x) % 12) }; });
  // ひとつの調の区間に付く和音の番号。前後の旋律・拍の位置・和音の進み方を合わせて、いちばん自然な並びを選ぶ。
  function choose(bits, rows) {
    const W = open(), n = bits.length, H = W['inp.bias'].shape[0], K = W['out.bias'].shape[0], F = 78, STEP = [1, 2, 4, 8, 1, 2], X = bits.map(() => new Float32Array(F + 24)), all = new Float32Array(24);
    let sum = 0, last = null;
    // 区間を4つに割った音の長さ、音の出だし、頭の音、拍の位置
    bits.forEach((s, i) => { const x = X[i], len = s.b1 - s.b0, w = len / 4;
      for (const r of rows) { const end = r.start + r.beats, got = Math.min(s.b1, end) - Math.max(s.b0, r.start); if (got <= .001) continue; const p = SJ.mod(r.written - s.key, 12);
        for (let k = 0; k < 4; k++) x[k * 12 + p] += Math.max(0, Math.min(s.b0 + k * w + w, end) - Math.max(s.b0 + k * w, r.start)) / w;
        if (r.start >= s.b0 - .01) x[48 + p] += .5; if (Math.abs(r.start - s.b0) < .01) x[60 + p] = 1; all[p] += got; sum += got; last = p; }
      x[72] = +s.head; x[73] = +(Math.abs(len - 3) < .01); x[74] = +!i; x[75] = +(i === n - 1); x[76] = +(len < 1.5); x[77] = +(s.bar <= 2.01); });
    if (!sum) return bits.map(() => 0);
    for (let p = 0; p < 12; p++) all[p] /= sum; all[12 + last] = 1; X.forEach(x => x.set(all, F));
    const dense = (x, name, out) => { const w = W[name + '.weight'].v, b = W[name + '.bias'].v, m = x.length, y = new Float32Array(out); for (let o = 0; o < out; o++) { let v = b[o]; for (let j = 0; j < m; j++) v += w[o * m + j] * x[j]; y[o] = v; } return y; };
    let h = X.map(x => dense(x, 'inp', H).map(v => Math.max(0, v)));
    STEP.forEach((step, q) => { const { shape, v: w } = W[`c.${q}.weight`], b = W[`c.${q}.bias`].v, size = shape[2], half = size >> 1;
      h = h.map((me, i) => me.map((old, o) => { let v = b[o]; for (let k = 0; k < size; k++) { const from = h[i + (k - half) * step]; if (from) for (let j = 0; j < H; j++) v += w[(o * H + j) * size + k] * from[j]; } return old + Math.max(0, v); })); });
    const E = h.map(x => dense(x, 'out', K)), T = W.tr.v, back = []; let a = E[0];
    for (let i = 1; i < n; i++) { const o = bits[i].head ? K * K : 0, from = [], next = new Float32Array(K); for (let c = 0; c < K; c++) { let top = -1e9, k = 0; for (let p = 0; p < K; p++) { const v = a[p] + T[o + p * K + c]; if (v > top) { top = v; k = p; } } next[c] = top + E[i][c]; from.push(k); } back.push(from); a = next; }
    const path = [a.indexOf(Math.max(...a))]; for (const from of back.reverse()) path.unshift(from[path[0]]); return path;
  }
  // 小節を2拍ずつ（3拍子は1小節、6拍は3拍ずつ）に区切る
  function spans(score) {
    const out = []; let t = 0, from = 0;
    const close = () => { const len = t - from; if (len < .01) return; const step = len === 3 || len === 6 ? 3 : 2; let a = from; while (t - a > .01) { const b = t - a - step < 1 ? t : a + step; out.push({ b0: a, b1: b, head: a === from, bar: len, key: SJ.mod(SJ.tonicMidiNear(fifths, 60), 12) }); a = b; } from = t; };
    let fifths = score.fifths; for (const n of score.items) { if (n.type === 'key') { close(); fifths = n.fifths; } else if (n.type === 'bar') close(); else t += SJ.beatsOf(n); } close(); return out;
  }
  // 返り値は実音。b0/b1 は曲頭からの拍、bass と notes は MIDI 番号。
  function harmonize(score, shift) {
    const rows = SJ.timeline(score, 0).filter(r => r.type === 'note'), bits = spans(score); if (!rows.length) return [];
    const table = CHORDS(), path = [], out = []; let prev = [57, 60, 64];
    for (let i = 0; i < bits.length;) { let j = i; while (j < bits.length && bits[j].key === bits[i].key) j++; path.push(...choose(bits.slice(i, j), rows).map(k => table[k])); i = j; }
    bits.forEach((s, i) => { const c = path[i]; if (!s.head && path[i - 1] === c && bits[i - 1].key === s.key) { out.at(-1).b1 = s.b1; return; }
      // 7の和音の根音は低音だけが受け持つ。前の和音からいちばん動きの少ない並びを選ぶ
      const pcs = (c.seventh ? c.tones.slice(1) : c.tones).map(x => SJ.mod(x + s.key - shift, 12)), root = SJ.mod(c.root + s.key - shift, 12); let pick = null;
      for (let lo = 53; lo <= 62; lo++) { const k = pcs.indexOf(lo % 12); if (k < 0) continue; const v = [lo]; while (v.length < 3) { let m = v.at(-1) + 1; while (!pcs.includes(m % 12)) m++; v.push(m); } const d = v.reduce((a, m, j) => a + Math.abs(m - prev[j]), 0); if (!pick || d < pick.d) pick = { d, v }; }
      prev = pick.v; out.push({ b0: s.b0, b1: s.b1, root: c.root, third: c.third, seventh: c.seventh, bass: 41 + SJ.mod(root - 41, 12), notes: pick.v }); });
    return out;
  }
  Object.assign(SJ, { harmonize });
})();
