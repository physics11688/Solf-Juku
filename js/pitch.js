// 声・楽器の高さの検出と、音あての判定。DOMに触らない。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let work = null;
  // YIN（差分関数＋累積平均正規化）。約22〜24kHzに落として計算を軽くし、
  // 最後に元の細かさの信号で周期を詰め直して高い音の誤差を減らす。
  function detect(buf, sr, minHz = 50, maxHz = 2100) {
    const k = Math.max(1, Math.floor(sr / 22000)), rate = sr / k, n = Math.floor(buf.length / k);
    if (!work || work.x.length !== n) work = { x: new Float32Array(n), d: new Float64Array(n) };
    const { x, d } = work; let mean = 0;
    for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < k; j++) v += buf[i * k + j]; x[i] = v / k; mean += x[i]; }
    mean /= n; let e = 0; for (let i = 0; i < n; i++) { x[i] -= mean; e += x[i] * x[i]; }
    const rms = Math.sqrt(e / n); if (rms < 1e-4) return { f: 0, conf: 0, rms };
    const hi = Math.min(Math.floor(rate / minHz), Math.floor(n * .6)), lo = Math.max(2, Math.floor(rate / maxHz)), W = n - hi - 2;
    let sum = 0, tau = -1, best = 1, bestTau = -1; d[0] = 1;
    for (let t = 1; t <= hi + 1; t++) {
      let s = 0; for (let j = 0; j < W; j++) { const v = x[j] - x[j + t]; s += v * v; }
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
  function refine(buf, lag) {
    // 何周期も離れた点どうしを比べると、1周期あたりの誤差が小さくなる。
    for (const m of [2, 4, 8]) {
      const c = lag * m, W = buf.length - Math.ceil(c) - 4; if (W < Math.max(600, lag * 2)) break;
      const r0 = Math.round(c), span = Math.max(2, Math.min(6, Math.ceil(lag * .05))), v = [];
      for (let t = r0 - span; t <= r0 + span; t++) { let s = 0; for (let j = 0; j < W; j++) { const q = buf[j] - buf[j + t]; s += q * q; } v.push(s); }
      let b = 0; for (let i = 1; i < v.length; i++) if (v[i] < v[b]) b = i;
      if (b === 0 || b === v.length - 1) break;
      const den = v[b - 1] - 2 * v[b] + v[b + 1];
      lag = (r0 - span + b + (den > 0 ? .5 * (v[b - 1] - v[b + 1]) / den : 0)) / m;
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
  function scorePerformance(rows, frames, { fold = true, latency = 0, onset = .25, onsetMax = .12 } = {}) {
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
  Object.assign(SJ, { Duck, detect, toMidi, toHz, centsFrom, median, GRADES, MISS, gradeOf, rank, HoldJudge, scorePerformance, clamp });
})();
