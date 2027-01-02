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
    // 和音の音と半音でぶつかる旋律（長い音・出だしの音ほど重い）を避ける
    const table = CHORDS(), hit = table.map(c => Array.from({ length: 12 }, (_, p) => +(!c.tones.includes(p) && (c.tones.includes((p + 1) % 12) || c.tones.includes((p + 11) % 12)))));
    E = E.map((e, i) => e.map((v, c) => { for (let p = 0; p < 12; p++) if (hit[c][p]) v -= (X[i][p] + X[i][12 + p] + X[i][24 + p] + X[i][36 + p]) / 4 * (1 + X[i][60 + p]); return v; }));
    // 前からと後ろからの流れを合わせ、場所ごとにいちばん確かな和音を選ぶ。CALM は、同じ和音に居すわる分の割り引き
    const CALM = .3, step = (i, p, c) => T[(bits[i].head ? K * K : 0) + p * K + c] - (p === c ? CALM : 0), lse = a => { const m = Math.max(...a); let v = 0; for (const x of a) v += Math.exp(x - m); return m + Math.log(v); }, ids = table.map((_, c) => c);
    const front = [Array.from(E[0])], rear = [ids.map(() => 0)]; for (let i = 1; i < n; i++) front.push(ids.map(c => lse(ids.map(p => front[i - 1][p] + step(i, p, c))) + E[i][c]));
    for (let i = n - 1; i > 0; i--) rear.unshift(ids.map(p => lse(ids.map(c => step(i, p, c) + E[i][c] + rear[0][c]))));
    return front.map((f, i) => { const odds = f.map((v, c) => v + rear[i][c]); return odds.indexOf(Math.max(...odds)); });
  }
  // 和声の決まりで4つの声部（低音と上の3声）を並べる。1か所ずつではなく、曲を通していちばん無理のない並びを選ぶ。
  // c は { root, third, seventh, same, from, to }（root は実音の音名の番号。same は前と同じ和音、from と to は替わり目の前後の主旋律）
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
    if (b.from !== undefined && b.from !== b.to) for (let i = 0; i < 4; i++) { const g = pcOf(b.from - x[i]); if (d[i] && g === pcOf(b.to - y[i]) && (g === 0 || g === 7)) cost += i ? .5 : 2.5; } // 主旋律との平行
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
  // 2拍ごとの場所と、そこに付く和音
  function plan(score) {
    const rows = SJ.timeline(score, 0).filter(r => r.type === 'note'), bits = spans(score); if (!rows.length) return [];
    const table = CHORDS(), out = []; for (let i = 0; i < bits.length;) { let j = i; while (j < bits.length && bits[j].key === bits[i].key) j++; const part = bits.slice(i, j); choose(part, rows).forEach((o, k) => out.push({ ...part[k], pick: o, chord: table[o] })); i = j; }
    // 次へ進む力を足す：ii→V の ii と、V→I の V に第7音を加える（旋律とぶつかるときはそのまま）
    const next = i => { for (let j = i + 1; j < out.length && out[j].key === out[i].key; j++) if (out[j].pick !== out[i].pick) return out[j].chord; };
    const clear = (s, p) => !rows.some(r => { const q = pcOf(r.written - s.key - p); return (q === 1 || q === 11) && Math.min(s.b1, r.start + r.beats) - Math.max(s.b0, r.start) > .4; });
    const rich = out.map((s, i) => { const c = s.chord, to = next(i); if (c.seventh || !to || pcOf(to.root - c.root) !== 5) return c; const five = c.third === 4 && c.root === (to.third === 3 ? to.root + 7 : 7) % 12, two = c.third === 3 && to.third === 4 && c.root === 2; return (five || two) && clear(s, pcOf(c.root + 10)) ? { ...c, seventh: true } : c; });
    // 第7音を一度出したら、次へ進むまで引っこめない（引っこめないとぶつかるなら、はじめから出さない）
    for (let i = out.length - 2; i >= 0; i--) { const a = rich[i], b = rich[i + 1]; if (out[i].key !== out[i + 1].key || a.root !== b.root || a.third !== b.third || !a.seventh || b.seventh) continue; if (clear(out[i + 1], pcOf(a.root + 10))) for (let j = i + 1; j < out.length && rich[j].root === a.root && rich[j].third === a.third && !rich[j].seventh && out[j].key === out[i].key && clear(out[j], pcOf(a.root + 10)); j++) rich[j] = { ...rich[j], seventh: true }; else rich[i] = { ...a, seventh: false }; }
    return out.map((s, i) => ({ ...s, chord: rich[i] }));
  }
  // 返り値は実音。b0/b1 は曲頭からの拍、bass と notes は MIDI 番号。
  function harmonize(score, shift) {
    const rows = SJ.timeline(score, 0).filter(r => r.type === 'note'), out = [], is = (a, b) => a.root === b.root && a.third === b.third && a.seventh === b.seventh; let old = null;
    for (const s of plan(score)) { const c = s.chord, same = !!old && is(old.chord, c) && old.key === s.key; old = s; if (same && !s.head) { out.at(-1).b1 = s.b1; continue; }
      const from = rows.findLast(r => r.start < s.b0 - .01), to = rows.find(r => r.start <= s.b0 + .01 && r.start + r.beats > s.b0 + .01);
      out.push({ b0: s.b0, b1: s.b1, root: c.root, third: c.third, seventh: c.seventh, same, pc: pcOf(c.root + s.key - shift), ...(from && to && from !== to ? { from: from.written - shift, to: to.written - shift } : {}) }); }
    voices(out.map(c => ({ root: c.pc, third: c.third, seventh: c.seventh, same: c.same, from: c.from, to: c.to }))).forEach(([bass, ...notes], i) => Object.assign(out[i], { bass, notes }));
    return out;
  }
  Object.assign(SJ, { harmonize });
})();
