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
    let E = h.map(x => dense(x, 'out', K)); const T = W.tr.v, back = [];
    // 同じ節のくり返しには同じ和音が付くように、同じ旋律の区間どうしで点を分けあう
    const same = new Map(), sign = X.map(x => Array.from(x.subarray(0, 72), v => Math.round(v * 20)).join()); sign.forEach((k, i) => { k += '/' + sign[i + 1]; same.has(k) ? same.get(k).push(i) : same.set(k, [i]); });
    for (const at of same.values()) if (at.length > 1) { const mean = E[0].map((_, c) => at.reduce((v, i) => v + E[i][c], 0) / at.length); for (const i of at) E[i] = mean; }
    let a = E[0];
    for (let i = 1; i < n; i++) { const o = bits[i].head ? K * K : 0, from = [], next = new Float32Array(K); for (let c = 0; c < K; c++) { let top = -1e9, k = 0; for (let p = 0; p < K; p++) { const v = a[p] + T[o + p * K + c]; if (v > top) { top = v; k = p; } } next[c] = top + E[i][c]; from.push(k); } back.push(from); a = next; }
    const path = [a.indexOf(Math.max(...a))]; for (const from of back.reverse()) path.unshift(from[path[0]]); return path;
  }
  // 和声の決まりで4つの声部（低音と上の3声）を並べる。1か所ずつではなく、曲を通していちばん無理のない並びを選ぶ。
  // c は { root, third, seventh, same }（root は実音の音名の番号。same は前と同じ和音）
  const pcOf = x => SJ.mod(x, 12), forms = new Map();
  function layouts(c) {
    const id = [c.root, c.third, c.seventh].join(); if (forms.has(id)) return forms.get(id);
    const r = c.root, t = pcOf(r + c.third), f = pcOf(r + 7), v = pcOf(r + 10), out = [];
    // [低音, 上の3声に入れる音, 使いにくさ]。導音になりうる長3度と第7音は重ねない
    const kinds = c.seventh ? [[r, [r, t, v], 0], [r, [t, f, v], .2], [t, [r, f, v], .7], [f, [r, t, v], 1.6], [v, [r, t, f], 1.8]] : [[r, [r, t, f], 0], [t, [r, r, f], .8], [t, [r, f, f], .9], [f, [r, t, f], 2.4]];
    for (const [b, set, cost] of kinds) for (let low = 41; low <= 55; low++) { if (low % 12 !== b) continue;
      for (let x = Math.max(53, low + 3); x <= 64; x++) for (let y = x + 1; y <= x + 9; y++) for (let z = y + 1; z <= Math.min(x + 12, 71); z++) if ([x % 12, y % 12, z % 12].sort().join() === [...set].sort().join()) out.push({ v: [low, x, y, z], root: b === r, cost: cost + Math.abs(x + y + z - 183) * .03 + Math.max(0, low - 50) * .08 }); }
    forms.set(id, out); return out;
  }
  function lead(a, x, b, y) { // 和音 a の並び x から、和音 b の並び y へ移る無理の大きさ
    let cost = 0; const d = y.map((v, i) => v - x[i]), leap = Math.abs(d[0]);
    cost += leap <= 2 ? 0 : leap <= 7 ? leap === 6 ? .8 : .35 : leap === 12 ? .8 : 1.3; for (let i = 1; i < 4; i++) cost += Math.abs(d[i]) * .12 + (Math.abs(d[i]) > 4 ? .5 : 0);
    if (b.same) return cost + (leap ? .3 : 0);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const g = (x[j] - x[i]) % 12; if (d[i] && g === (y[j] - y[i]) % 12 && (g === 0 || g === 7)) cost += 3; } // 平行5度・8度
    const home = a.third === 4 && pcOf(b.root - a.root) === 5;
    for (let i = 0; i < 4; i++) { const p = pcOf(x[i] - a.root); if (home && p === 4 && d[i] !== 1 && !(b.seventh && d[i] === -1)) cost += 2.5; if (a.seventh && p === 10 && !(d[i] <= 0 && d[i] >= -2)) cost += 3; } // 導音は上へ、第7音は下へ
    return cost;
  }
  function voices(cs) {
    if (!cs.length) return []; const L = cs.map(layouts), n = cs.length; let sum = L[0].map(o => o.cost + (o.root ? 0 : 9)); const back = [];
    for (let i = 1; i < n; i++) { const end = i === n - 1, from = [], next = L[i].map(o => { let top = 1e9, k = 0; for (let j = 0; j < sum.length; j++) { if (sum[j] >= top) continue; const v = sum[j] + lead(cs[i - 1], L[i - 1][j].v, cs[i], o.v); if (v < top) { top = v; k = j; } } from.push(k); return top + o.cost + (end && !o.root ? 9 : 0); }); back.push(from); sum = next; }
    let k = sum.indexOf(Math.min(...sum)); const out = [L[n - 1][k].v]; for (let i = n - 2; i >= 0; i--) { k = back[i][k]; out.unshift(L[i][k].v); } return out;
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
    const table = CHORDS(), path = [], out = [];
    for (let i = 0; i < bits.length;) { let j = i; while (j < bits.length && bits[j].key === bits[i].key) j++; path.push(...choose(bits.slice(i, j), rows).map(k => table[k])); i = j; }
    bits.forEach((s, i) => { const c = path[i], same = i > 0 && path[i - 1] === c && bits[i - 1].key === s.key; if (same && !s.head) { out.at(-1).b1 = s.b1; return; }
      out.push({ b0: s.b0, b1: s.b1, root: c.root, third: c.third, seventh: c.seventh, same, pc: pcOf(c.root + s.key - shift) }); });
    voices(out.map(c => ({ root: c.pc, third: c.third, seventh: c.seventh, same: c.same }))).forEach(([bass, ...notes], i) => Object.assign(out[i], { bass, notes }));
    return out;
  }
  Object.assign(SJ, { harmonize });
})();
