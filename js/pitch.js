// 声・楽器の高さの検出と、音あての判定。DOMに触らない。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let work = null, turn = null;
  // FFT。並べ替えを省くため、行きは結果が逆順のまま、帰りは逆順から元へ戻す。
  const turns = n => { if (turn?.n !== n) { turn = { n, c: new Float64Array(n / 2), s: new Float64Array(n / 2) }; for (let i = 0; i < n / 2; i++) { turn.c[i] = Math.cos(2 * Math.PI * i / n); turn.s[i] = Math.sin(2 * Math.PI * i / n); } } return turn; };
  function forward(re, im, n) { const { c, s } = turns(n);
    for (let h = n >> 1, st = 1; h; h >>= 1, st <<= 1) for (let i = 0; i < n; i += 2 * h) for (let k = 0, w = 0; k < h; k++, w += st) { const a = i + k, b = a + h, x = re[a] - re[b], y = im[a] - im[b]; re[a] += re[b]; im[a] += im[b]; re[b] = x * c[w] + y * s[w]; im[b] = y * c[w] - x * s[w]; } }
  function backward(re, im, n) { const { c, s } = turns(n);
    for (let h = 1, st = n >> 1; h < n; h <<= 1, st >>= 1) for (let i = 0; i < n; i += 2 * h) for (let k = 0, w = 0; k < h; k++, w += st) { const a = i + k, b = a + h, x = re[b] * c[w] - im[b] * s[w], y = re[b] * s[w] + im[b] * c[w]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  // 差分関数 Σ(x[j]−x[j+t])² を、ずらす t ごとに足し上げず FFT でまとめて求める（答えは同じ）。
  // 前半だけの信号と全体の信号を、実部と虚部に入れて1回で変換する。
  function differences({ x, diff, re, im }, n, W, hi) {
    const N = re.length; re.fill(0); im.fill(0); for (let i = 0; i < W; i++) re[i] = x[i]; for (let i = 0; i < n; i++) im[i] = x[i]; forward(re, im, N);
    for (let lo = 0, up = 1; lo < N; lo = up, up *= 2) for (let i = lo, j = up - 1; i <= j; i++, j--) { // j は i の負の周波数
      const ar = (re[i] + re[j]) / 2, ai = (im[i] - im[j]) / 2, br = (im[i] + im[j]) / 2, bi = (re[j] - re[i]) / 2, pr = (ar * br + ai * bi) / N, pi = (ar * bi - ai * br) / N; re[i] = re[j] = pr; im[i] = pi; im[j] = i === j ? pi : -pi; }
    backward(re, im, N); let e0 = 0; for (let j = 0; j < W; j++) e0 += x[j] * x[j];
    for (let t = 1, e = e0; t <= hi + 1; t++) { e += x[t + W - 1] * x[t + W - 1] - x[t - 1] * x[t - 1]; diff[t] = Math.max(0, e0 + e - 2 * re[t]); }
  }
  // YIN（差分関数＋累積平均正規化）。約22〜24kHzに落として計算を軽くし、
  // 最後に元の細かさの信号で周期を詰め直して高い音の誤差を減らす。
  function detect(buf, sr, minHz = 38, maxHz = 2100, gate = 0) {
    const k = Math.max(1, Math.floor(sr / 22000)), rate = sr / k, n = Math.floor(buf.length / k);
    if (!work || work.x.length !== n) { const N = 2 ** Math.ceil(Math.log2(n)); work = { x: new Float32Array(n), d: new Float64Array(n), diff: new Float64Array(n), re: new Float64Array(N), im: new Float64Array(N) }; }
    const { x, d, diff } = work; let mean = 0;
    for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < k; j++) v += buf[i * k + j]; x[i] = v / k; mean += x[i]; }
    mean /= n; let e = 0; for (let i = 0; i < n; i++) { x[i] -= mean; e += x[i] * x[i]; }
    const rms = Math.sqrt(e / n); if (rms < 1e-4 || rms <= gate) return { f: 0, conf: 0, rms };
    const hi = Math.min(Math.floor(rate / minHz), Math.floor(n * .6)), lo = Math.max(2, Math.floor(rate / maxHz)), W = n - hi - 2;
    let sum = 0, tau = -1, best = 1, bestTau = -1; d[0] = 1; differences(work, n, W, hi);
    for (let t = 1; t <= hi + 1; t++) {
      const s = diff[t];
      sum += s; d[t] = sum ? s * t / sum : 1;
      if (t > lo && t <= hi && d[t - 1] < best) { best = d[t - 1]; bestTau = t - 1; }
      // 高い音は谷が標本の間に落ちるので、補間した谷の深さで比べる。
      if (t > lo && d[t] >= d[t - 1] && d[t - 1] <= d[t - 2]) {
        const l = d[t - 2], c = d[t - 1], q = l - 2 * c + d[t];
        if (c - (q > 0 ? (l - d[t]) ** 2 / (8 * q) : 0) < .13) { tau = t - 1; break; }
      }
    }
    if (tau < 0) { if (bestTau < 2 || best > .35) return { f: 0, conf: clamp(1 - best, 0, 1), rms }; tau = bestTau; }
    const l = d[tau - 1], c = d[tau], r = d[tau + 1], den = l - 2 * c + r;
    const conf = clamp(1 - Math.max(0, c - (den > 0 ? (l - r) ** 2 / (8 * den) : 0)), 0, 1);
    let lag = (tau + (den > 0 ? clamp(.5 * (l - r) / den, -.5, .5) : 0)) * k;
    lag = refine(buf, lag);
    return { f: sr / lag, conf, rms };
  }
  // 何周期も離れた点どうしを比べると、1周期あたりの誤差が小さくなる。
  // 中央から外へ順に調べ、途中で今の最小を超えたら打ち切る（全部足した場合と答えは同じ）。
  function refine(buf, lag) {
    for (const m of [2, 4, 8]) {
      const c = lag * m, W = buf.length - Math.ceil(c) - 4; if (W < Math.max(600, lag * 2)) break;
      const r0 = Math.round(c), span = Math.max(2, Math.min(6, Math.ceil(lag * .05)));
      const at = (t, top) => { let s = 0, j = 0; while (j < W && s <= top) for (const end = Math.min(W, j + 256); j < end; j++) { const q = buf[j] - buf[j + t]; s += q * q; } return s; };
      let b = r0, v = at(r0, Infinity);
      for (let i = 1; i <= span; i++) for (const t of [r0 - i, r0 + i]) { const s = at(t, v); if (s < v || s === v && t < b) { v = s; b = t; } }
      if (Math.abs(b - r0) === span) break;
      const l = at(b - 1, Infinity), r = at(b + 1, Infinity), den = l - 2 * v + r;
      lag = (b + (den > 0 ? .5 * (l - r) / den : 0)) / m;
    }
    return lag;
  }
  const toMidi = (f, a4) => 69 + 12 * Math.log2(f / a4);
  const toHz = (m, a4) => a4 * 2 ** ((m - 69) / 12);
  // fold=true ならオクターブ違いを同じ音とみなす。
  function centsFrom(target, midi, fold = true) { const c = (midi - target) * 100; return fold ? c - 1200 * Math.round(c / 1200) : c; }
  const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  const GRADES = [
    { id: 'hana', label: 'PERFECT', max: 15, points: 1000 },
    { id: 'double', label: 'GREAT', max: 30, points: 800 },
    { id: 'maru', label: 'GOOD', max: 50, points: 500 },
  ];
  const MISS = { id: 'miss', label: 'MISS', points: 0 };
  const gradeOf = cents => cents === null ? MISS : GRADES.find(g => Math.abs(cents) <= g.max) || MISS;
  const rank = v => v >= .95 ? 'S' : v >= .8 ? 'A' : v >= .65 ? 'B' : v >= .45 ? 'C' : 'D';

  // 狙った音を一定時間保てたかを見る。短い途切れは許し、違う音で安定したら知らせる。
  class HoldJudge {
    constructor({ hold = 700, gap = 180, wrongHold = 800, window = 50 } = {}) { Object.assign(this, { hold, gap, wrongHold, window }); this.slips = 0; this.reset(); }
    reset() { this.good = []; this.goodTime = 0; this.last = null; this.lastGood = null; this.wrong = null; }
    push(t, cents) {
      const dt = this.last === null ? 0 : Math.min(60, t - this.last); this.last = t;
      if (cents !== null && Math.abs(cents) <= this.window) {
        this.wrong = null; this.goodTime += dt; this.lastGood = t; this.good.push(cents);
        if (this.goodTime >= this.hold) return { done: true, cents: median(this.good.slice(Math.floor(this.good.length * .25))) };
      } else {
        if (this.lastGood !== null && t - this.lastGood > this.gap) { this.good = []; this.goodTime = 0; this.lastGood = null; }
        if (cents !== null) {
          const semi = Math.round(cents / 100);
          if (semi !== 0) {
            if (!this.wrong || this.wrong.semi !== semi) this.wrong = { semi, start: t, last: t, told: false };
            this.wrong.last = t;
            if (!this.wrong.told && t - this.wrong.start >= this.wrongHold) { this.wrong.told = true; this.slips++; return { done: false, progress: 0, wrong: semi }; }
          }
        } else if (this.wrong && t - this.wrong.last > this.gap) this.wrong = null;
      }
      return { done: false, progress: clamp(this.goodTime / this.hold, 0, 1) };
    }
  }
  // 楽譜を通して歌ったときの、1音ごとの採点。出だしのしゃくりは少し見逃す。
  // late 秒までの歌い遅れは減点しない：区切りを少しずつ後ろへずらし、いちばん良い結果を採る
  function scorePerformance(rows, frames, { fold = true, latency = 0, onset = .25, onsetMax = .12, late = 0 } = {}) {
    const score = d => scoreAt(rows, frames, fold, latency + d, onset, onsetMax); let best = score(0);
    for (let d = .1; d <= late + .001; d += .1) best = score(d).map((x, i) => { const y = best[i]; return x.grade.points > y.grade.points || x.grade.points === y.grade.points && x.cents !== null && (y.cents === null || Math.abs(x.cents) < Math.abs(y.cents)) ? x : y; });
    return best;
  }
  function scoreAt(rows, frames, fold, latency, onset, onsetMax) {
    return rows.filter(r => r.type === 'note').map(r => {
      const len = r.t1 - r.t0, a = r.t0 + Math.min(onsetMax, len * onset) + latency, b = r.t1 - Math.min(.05, len * .1) + latency;
      const inside = frames.filter(f => f.t >= a && f.t <= b), voiced = inside.filter(f => f.midi !== null);
      if (!inside.length || voiced.length < Math.max(2, inside.length * .3)) return { ...r, cents: null, sung: null, grade: MISS, silent: true };
      const all = voiced.map(f => centsFrom(r.concert, f.midi, fold)), c = median(all);
      const hit = all.filter(v => Math.abs(v - c) <= 60).length / all.length;
      let grade = gradeOf(c); if (hit < .6 && grade.points > 500) grade = GRADES[2];
      return { ...r, cents: c, sung: r.concert + c / 100, grade, silent: false };
    });
  }
  // スピーカーで歌うときの伴奏の大きさ。回り込みの大きさと声の大きさを比べ、声を聴き分けられる範囲でできるだけ残す。
  // floor より小さい音は、回り込みとみなして声に数えない。
  class Duck {
    constructor() { this.dip = .3; this.leak = []; this.sung = []; this.past = [[-9, 1]]; this.level = 0; }
    partner(t, rms) { this.leak.push(rms); if (this.leak.length > 400) this.leak.shift(); this.level = median(this.leak); }
    set(t, v) { if (v !== this.past.at(-1)[1]) this.past.push([t, v]); while (this.past.length > 1 && this.past[1][0] < t - .25) this.past.shift(); } // 実際に指示した音量
    get floor() { return this.level * Math.max(...this.past.map(x => x[1])) * 2.5; }
    own(t, rms) { const on = this.past.at(-1), g = on[1]; if (this.leak.length > 20 && this.level < .003) return this.dip = .6; if (!this.level || on[0] > t - .25) return this.dip; this.sung.push(Math.sqrt(Math.max(0, rms * rms - (this.level * g) ** 2))); if (this.sung.length > 12) this.sung.shift();
      const v = median(this.sung); if (this.sung.length > 5 && v > this.level * g * .8) { const want = clamp(v / this.level / 4, .1, .6); if (Math.abs(want - this.dip) > .04) this.dip = want; } return this.dip; }
  }
  // ハモりの採点：合う高さを探す時間をとり、合った状態が続いた長さで決める。ふるえは0.25秒の中央値でならす。少し外れても、ためた時間はゆっくり減る
  class BlendJudge {
    // band＝PERFECT の幅（±セント）
    constructor(band = 10) { this.band = band; this.near = []; this.kept = []; this.time = [0, 0, 0]; this.now = null; }
    push(dt, cents) {
      if (cents === null || Math.abs(cents) > 50) { this.near = []; this.now = null; this.time[0] = Math.max(0, this.time[0] - dt / 2); return { done: false, progress: this.time[0] }; }
      this.near.push([dt, cents]); let sum = 0, k = this.near.length; while (k > 0 && sum < .25) sum += this.near[--k][0]; this.near = this.near.slice(k); const c = this.now = median(this.near.map(x => x[1])), a = Math.abs(c);
      this.kept.push(c); if (this.kept.length > 60) this.kept.shift(); this.time[0] = a <= this.band ? this.time[0] + dt : Math.max(0, this.time[0] - dt / 2); if (a <= this.band + 15) this.time[1] += dt; this.time[2] += dt;
      const q = [1, 2.5, 4].findIndex((need, i) => this.time[i] >= need); return q < 0 ? { done: false, progress: clamp(this.time[0], 0, 1) } : { done: true, grade: GRADES[q], cents: median(this.kept) };
    }
  }
  // 鳴らしている和音がマイクに回り込んだ分を引く。高さは分かっているので、倍音ごとの強さを最小二乗で求める。
  // 声の倍音と重なる所まで消さないよう、和音だけのときに覚えた強さ（learn）までしか引かない
  class ChordFilter {
    constructor(list, sr, n) {
      const fs = []; for (const f of list.sort((a, b) => a - b)) if (f < sr / 2.5 && !fs.some(x => Math.abs(x - f) < 4)) fs.push(f); this.k = fs.length; this.n = n; this.seen = fs.map(() => []); this.top = fs.map(() => Infinity);
      this.atoms = fs.flatMap(f => [Math.cos, Math.sin].map(w => Float32Array.from({ length: n }, (_, i) => w(2 * Math.PI * f / sr * i)))); const m = this.atoms.length, G = this.atoms.map((a, r) => Float64Array.from({ length: 2 * m }, (_, c) => { if (c >= m) return +(c - m === r); const b = this.atoms[c]; let s = 0; for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; }));
      for (let p = 0; p < m; p++) { let q = p; for (let r = p; r < m; r++) if (Math.abs(G[r][p]) > Math.abs(G[q][p])) q = r; [G[p], G[q]] = [G[q], G[p]]; const d = G[p][p]; for (let c = 0; c < 2 * m; c++) G[p][c] /= d; for (let r = 0; r < m; r++) if (r !== p) { const v = G[r][p]; for (let c = 0; c < 2 * m; c++) G[r][c] -= v * G[p][c]; } } this.inv = G.map(r => r.slice(m));
    }
    parts(x) { const b = this.atoms.map(a => { let s = 0; for (let i = 0; i < this.n; i++) s += a[i] * x[i]; return s; }); return this.inv.map(r => r.reduce((s, v, i) => s + v * b[i], 0)); }
    learn(x) { const c = this.parts(x); this.seen.forEach((s, k) => { s.push(Math.hypot(c[2 * k], c[2 * k + 1])); if (s.length > 60) s.shift(); this.top[k] = median(s) * 1.15; }); }
    clean(x, vol = 1) { const c = this.parts(x); for (let k = 0; k < this.k; k++) { const v = Math.hypot(c[2 * k], c[2 * k + 1]), g = v ? Math.min(1, this.top[k] * vol / v) : 0, a = this.atoms[2 * k], b = this.atoms[2 * k + 1], p = g * c[2 * k], q = g * c[2 * k + 1]; for (let i = 0; i < this.n; i++) x[i] -= p * a[i] + q * b[i]; } return x; }
  }
  Object.assign(SJ, { ChordFilter, BlendJudge, Duck, detect, toMidi, toHz, centsFrom, median, GRADES, MISS, gradeOf, rank, HoldJudge, LATE: .2, scorePerformance, clamp });
})();
