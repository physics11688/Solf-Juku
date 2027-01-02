// ビートの伴奏を鳴らすバンド。音は最初に1度だけ計算で作って持っておき、鳴らすときは再生するだけにする（電池と処理を節約）。
// 16ビートのファンク／シティポップ風。残響・エコー・キックに合わせた音量の揺れもここで付ける。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const mod = (a, n) => ((a % n) + n) % n, TAU = Math.PI * 2, SCALE = [0, 2, 4, 5, 7, 9, 11];
  // ---------- 和音。home＝主音の音名（0〜11）、want＝進行の上で来てほしい根音（主音からの半音）
  const KINDS = [[0, 4, 7, 11, 2], [0, 3, 7, 10, 2], [0, 4, 7, 10, 2]], ROADS = [[5, 7, 4, 9], [9, 5, 7, 0], [2, 7, 0, 9], [5, 7, 4, 9]];
  // 答えの音 pc とも、和音の中どうしでも、半音でぶつからない和音を選ぶ。later は、このあと続けて答える音
  const rub = (a, b) => { const d = mod(a - b, 12); return d === 1 || d === 11; }, MOVE = [1, .3, -.2, .1, .1, -.6, .8, 0, .1, -.3, .3, .3]; // 前の根音からの進み方：4度上・2度上・3度下を好む
  function chordFor(pc, home, prev = null, want = null, rng = Math.random, later = []) {
    let best = null; const inKey = x => SCALE.includes(mod(x - home, 12));
    for (let root = 0; root < 12; root++) for (const k of KINDS) { const at = k.map(x => mod(root + x, 12)), i = at.indexOf(pc); if (i < 0) continue;
      const t = at.slice(0, 3); if (t.some(x => rub(x, pc))) continue; for (const x of at.slice(3)) if (x === pc || inKey(x) && !rub(x, pc) && !t.slice(1).some(y => rub(x, y))) t.push(x); if (!t.includes(pc) || t.slice(1).some(x => t.slice(1).some(y => rub(x, y)))) continue;
      const out = t.filter(x => !inKey(x)).length + (inKey(root) ? 0 : .6);
      const c = out * 2 + (want !== null && mod(root - home, 12) !== want ? 1.3 : 0) + (prev ? MOVE[mod(root - prev.root, 12)] : 0) + [0, 0, 0, .3, .6][i] + later.filter(x => t.some(y => rub(x, y))).length * .8 + rng() * .5; if (!best || c < best.c) best = { c, root, tones: t, third: k[1] }; }
    // 根音はベースに任せ、上の音は前の和音からいちばん動きの少ない並びにする。ベースとの平行5度・8度は避ける
    const set = best.tones.length > 3 ? best.tones.filter(x => x !== best.root) : best.tones, from = prev?.notes || [57, 60, 64, 67], bass = 33 + mod(best.root - 33, 12); let pick = null;
    for (let lo = 53; lo <= 65; lo++) { if (!set.includes(lo % 12)) continue; const v = [lo]; while (v.length < set.length) { let m = v.at(-1) + 1; while (!set.includes(m % 12)) m++; v.push(m); }
      const d = v.reduce((a, m, j) => a + Math.abs(m - (from[j] ?? from.at(-1))) + (prev && from[j] !== undefined && m !== from[j] && bass !== prev.bass && [0, 7].includes(mod(m - bass, 12)) && mod(m - bass, 12) === mod(from[j] - prev.bass, 12) ? 7 : 0), 0); if (!pick || d < pick.d) pick = { d, v }; }
    return { root: best.root, third: best.third, tones: best.tones, notes: pick.v, bass };
  }
  // ---------- 編曲。1小節を16に分けた n 番目で鳴らす音を返す：[楽器, 音量, 高さ, 長さ（16分いくつ分）]
  const KICK = ['x..x..x...x.....', 'x..x..x...x..x..'], GHOST = { 7: .16, 9: .2, 15: .14 };
  const BASS = [[[0, 0, 3], [3, 0, 2], [6, 12, 2], [8, 7, 2], [10, 0, 2], [13, 12, 1], [14, 7, 2]], [[0, 0, 2], [2, 12, 1], [3, 0, 3], [7, 7, 1], [8, 0, 2], [10, 12, 2], [12, 7, 2], [14, 12, 1], [15, 0, 1]]];
  const HOOKS = [[[0, 4, 3], [3, 3, 3], [6, 2, 4], [11, 3, 1], [12, 4, 4]], [[2, 2, 1], [3, 3, 3], [6, 4, 2], [8, 3, 6]], [[0, 5, 2], [2, 4, 1], [3, 3, 3], [8, 4, 2], [10, 3, 5]], [[4, 2, 2], [6, 3, 2], [8, 4, 3], [11, 5, 4]]];
  function part(n, seats, c, bar = 0, hook = 0) {
    const o = [], four = bar % 4, up = i => c.notes[mod(i, c.notes.length)] + 12 * (1 + Math.floor(i / c.notes.length)); if (seats < 1) return n % 4 ? o : [['hat', .5], ...(n % 8 === 4 ? [['rim', .5]] : [])];
    const fill = four === 3 && n >= 12; if (KICK[four === 1 || four === 3 ? 1 : 0][n] === 'x') o.push(['kick', n ? .8 : 1]); if (n === 4 || n === 12) o.push(['snare', .8], ['clap', .5]); else if (fill) o.push(n === 13 ? ['snare', .4] : ['tom', .6, n === 15 ? 41 : 46]); else if (GHOST[n]) o.push(['snare', GHOST[n]]);
    if (n === 14 && four % 2 === 1 && !fill) o.push(['open', .4]); else o.push(['hat', [.62, .22, .42, .26][n % 4]]);
    if (seats > 1) for (const [at, i, len] of BASS[four % 2]) if (at === n) o.push(['bass', n ? .72 : .9, c.bass + i, len]);
    if (seats > 2) { if (n === 0) for (const m of c.notes) o.push(['pad', .2, m, 16]); const h = { 0: [.5, 5], 6: [.38, 1.5], 10: [.45, 4] }[n]; if (h) for (const m of c.notes) o.push(['keys', h[0], m, h[1]]); }
    if (seats > 3 && ![5, 13].includes(n)) o.push(['pluck', [.34, .16, .26, .2][n % 4], up([0, 2, 1, 3, 2, 0, 3, 1][(n + four * 2) % 8]), 2]);
    if (seats > 4) for (const [at, i, len] of HOOKS[(hook + (four % 2)) % 4]) if (at === n) o.push(['lead', .42, up(i) - (up(i) > 86 ? 12 : 0), len]);
    return o;
  }
  // ---------- 音作り
  let bank = null; const LOW = ['bass', 'keys', 'pad', 'tom']; // 高い音を含まない楽器は、半分の細かさで作って時間を節約
  function voices() {
    const full = 48000; let sr = full; const rate = n => sr = LOW.includes(n) ? full / 2 : full; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
    const jobs = [], make = (...a) => jobs.push(() => render(...a)), render = (name, sec, ch, fill, base) => { const sr = rate(name), n = Math.ceil(sec * sr), data = Array.from({ length: ch }, () => new Float32Array(n)); data.forEach((d, c) => fill(d, c, n)); let pk = 0; for (const d of data) for (const v of d) pk = Math.max(pk, Math.abs(v)); for (const d of data) { for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (sr * .01)) / pk; } return { name, base, sr, data }; };
    const hz = m => 440 * 2 ** ((m - 69) / 12), hp = fc => { let x1 = 0, y = 0; const a = Math.exp(-TAU * fc / sr); return x => { y = a * (y + x - x1); x1 = x; return y; }; };
    // 共振つきの低域フィルター（音の明るさを時間で動かす）
    const svf = () => { let l = 0, b = 0; return (x, fc, q) => { const f = 2 * Math.sin(Math.PI * Math.min(fc, sr / 7) / sr); for (let k = 0; k < 2; k++) { l += f / 2 * b; const h = x - l - q * b; b += f / 2 * h; } return l; }; };
    const saw = p => { p -= Math.floor(p); return 2 * p - 1; }, soft = (p, dt) => { p -= Math.floor(p); let v = 2 * p - 1; if (p < dt) { const t = p / dt; v -= t + t - t * t - 1; } else if (p > 1 - dt) { const t = (p - 1) / dt; v -= t * t + t + t + 1; } return v; };
    make('kick', .34, 1, (d, c, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (47 + 120 * Math.exp(-t * 32) + 260 * Math.exp(-t * 190)) / sr; d[i] = Math.tanh(2.1 * Math.sin(TAU * p) * Math.exp(-t * 13)) + .32 * rnd() * Math.exp(-t * 420); } });
    make('snare', .26, 2, (d, c, n) => { const f = hp(1500), g = hp(300); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.tanh(.9 * Math.sin(TAU * (190 * t + 1.6 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 26) + .5 * Math.sin(TAU * 332 * t) * Math.exp(-t * 38) + .85 * f(rnd()) * Math.exp(-t * 17) + .25 * g(rnd()) * Math.exp(-t * 60)); } });
    make('clap', .3, 2, (d, c, n) => { const f = hp(900), l = svf(); for (let i = 0; i < n; i++) { const t = i / sr, k = [0, .011, .022].reduce((a, q) => a + (t >= q ? Math.exp(-(t - q) * 190) : 0), 0) + (t > .03 ? .75 * Math.exp(-(t - .03) * 19) : 0); d[i] = l(f(rnd()), 3600, .7) * k; } });
    for (const [name, sec, k] of [['hat', .09, 62], ['open', .36, 11], ['crash', 1.9, 2.3]]) make(name, sec, 2, (d, c, n) => { const f = hp(name === 'crash' ? 3800 : 7200), h = hp(6000); for (let i = 0; i < n; i++) { const t = i / sr; let m = 0; for (const q of [3187, 4231, 5417, 6789, 8123, 9371]) m += Math.sin(TAU * q * t + c) > 0 ? 1 : -1; d[i] = (f(rnd()) + .1 * h(m)) * Math.exp(-t * k); } });
    make('rim', .06, 1, (d, c, n) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(TAU * 1720 * t) + .6 * Math.sin(TAU * 830 * t)) * Math.exp(-t * 95); } });
    make('tom', .4, 1, (d, c, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += hz(46) * (1 + .7 * Math.exp(-t * 26)) / sr; d[i] = Math.tanh(1.6 * Math.sin(TAU * p) * Math.exp(-t * 9)) + .1 * rnd() * Math.exp(-t * 120); } }, 46);
    for (const m of [36, 44, 52]) make('bass', 1, 1, (d, c, n) => { const f = hz(m), l = svf(), dt = f / sr; for (let i = 0; i < n; i++) { const t = i / sr, a = Math.min(1, t / .004) * (.35 + .65 * Math.exp(-t * 3.2)); d[i] = Math.tanh(1.5 * (l(soft(f * t, dt) * .8 + soft(f * 1.004 * t + .3, dt) * .45, 420 + f * 3 + 3000 * Math.exp(-t * 17), .55) + .7 * Math.sin(TAU * f * t))) * a; } }, m);
    for (const m of [54, 60, 66, 72, 78]) make('keys', 2, 2, (d, c, n) => { const f = hz(m); for (let i = 0; i < n; i++) { const t = i / sr, a = Math.min(1, t / .003) * (.55 * Math.exp(-t * 1.5) + .45 * Math.exp(-t * 6)), w = TAU * f * (1 + (c ? .0012 : -.0012)) * t; d[i] = a * (Math.sin(w + (1.5 * Math.exp(-t * 4) + .35) * Math.sin(w)) + .17 * Math.exp(-t * 22) * Math.sin(w * 7.02) + .25 * Math.sin(2 * w) * Math.exp(-t * 3)) * (1 + .16 * Math.sin(TAU * 4.6 * t + c * Math.PI)); } }, m);
    for (const m of [56, 64, 72]) make('pad', 3.2, 2, (d, c, n) => { const f = hz(m), l = svf(), det = [-.011, -.006, -.002, .003, .007, .012].map((q, j) => [f * (1 + q), mod(j * .37 + c * .21, 1), j % 2 === c ? 1 : .45]); for (let i = 0; i < n; i++) { const t = i / sr; let s = 0; for (const [q, p, g] of det) s += g * soft(q * t + p, q / sr); d[i] = l(s, 1300 + 1100 * Math.sin(Math.min(1, t / 2.4) * Math.PI), .9) * Math.min(1, t / .22); } }, m);
    for (const m of [66, 74, 82]) make('pluck', .9, 1, (d, c, n) => { const N = Math.round(full / hz(m) + .45), r = new Float32Array(N); let q = 0; for (let i = 0; i < N; i++) r[i] = q = .45 * q + .55 * rnd(); let i = 0, p = 0; for (let k = 0; k < n; k++) { const v = r[i], w = r[(i + 1) % N]; r[i] = .996 * (.55 * v + .45 * w); i = (i + 1) % N; d[k] = v - .6 * p; p = v; } }, 69 + 12 * Math.log2(full / (Math.round(full / hz(m) + .45) - .45) / 440));
    for (const m of [70, 79, 86]) make('lead', 1.6, 2, (d, c, n) => { const f = hz(m), l = svf(); let p = c * .13, q = .4; for (let i = 0; i < n; i++) { const t = i / sr, v = 1 + .0055 * Math.min(1, Math.max(0, (t - .18) * 4)) * Math.sin(TAU * 5.4 * t); p += f * v * (c ? 1.0025 : .9975) / sr; q += f * v * 1.004 / sr; d[i] = l(soft(p, f / sr) + .6 * soft(q, f / sr) + .35 * (Math.sin(TAU * p / 1) > 0 ? 1 : -1), 1300 + f + 2600 * Math.exp(-t * 7), .6) * Math.min(1, t / .008) * (.7 + .3 * Math.exp(-t * 5)); } }, m);
    for (const m of [66, 72, 78]) make('bell', 1.4, 2, (d, c, n) => { const f = hz(m); for (let i = 0; i < n; i++) { const t = i / sr, w = TAU * f * t; d[i] = Math.min(1, t / .002) * (Math.sin(w + .9 * Math.exp(-t * 9) * Math.sin(w * 2)) * Math.exp(-t * 3.6) + .32 * Math.sin(w * 4) * Math.exp(-t * 11) + .2 * Math.sin(w * 2 + c * .6) * Math.exp(-t * 5) + .1 * Math.sin(w * 9.2) * Math.exp(-t * 34)); } }, m);
    make('room', .9, 2, (d, c, n) => { const l = svf(), f = hp(260); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = f(l(rnd(), 5200 - 2400 * t, 1)) * Math.exp(-t * 5) * Math.min(1, t / .006); } });
    return jobs;
  }
  // 音作りは別のスレッドに任せ、画面を止めない。使えないブラウザーでは、画面に譲りながら少しずつ作る
  if (typeof document === 'undefined' && typeof postMessage === 'function' && typeof importScripts === 'function') { for (const j of voices()) { const v = j(); postMessage(v, v.data.map(d => d.buffer)); } postMessage(null); close(); return; }
  function samples() {
    return bank ||= (async () => {
      let list = []; try { await new Promise((ok, no) => { const w = new Worker('js/band.js'), late = setTimeout(() => { w.terminate(); no(Error('遅い')); }, 15000); w.onerror = x => { clearTimeout(late); no(x); }; w.onmessage = x => x.data ? list.push(x.data) : (clearTimeout(late), ok()); }); }
      catch { list = []; for (const j of voices()) { list.push(j()); await new Promise(ok => setTimeout(ok)); } }
      const out = {}; for (const { name, base, sr, data } of list) { const b = new AudioBuffer({ numberOfChannels: data.length, length: data[0].length, sampleRate: sr }); data.forEach((d, c) => b.copyToChannel(d, c)); (out[name] ||= []).push({ b, base }); } return out;
    })();
  }
  // 残響の型は、出口と同じ細かさの入れ物に移しかえる必要がある
  const fit = (ctx, b) => { if (b.sampleRate === ctx.sampleRate) return b; const q = ctx.createBuffer(b.numberOfChannels, b.length, ctx.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) q.copyToChannel(b.getChannelData(c), c); return q; };
  // [音量, 左右, 残響へ送る量, エコーへ送る量, キックで下げるか]
  const MIX = { kick: [1, 0, 0, 0], snare: [.85, 0, .16, 0], clap: [.62, 0, .24, 0], hat: [.62, .22, .02, 0], open: [.6, .22, .06, 0], crash: [.5, -.1, .15, 0], rim: [.3, -.15, .2, 0], tom: [.55, -.15, .12, 0], bass: [.38, 0, 0, 0, 1], keys: [.25, 0, .2, 0, 1], pad: [.27, 0, .25, 0, 1], pluck: [.85, -.45, .18, .14, 1], lead: [.5, .12, .22, .14, 1], bell: [.75, 0, .22, 0] };
  class Band {
    // keep(node, done)：途中で止められるよう、鳴っている音を預ける先
    constructor(ctx, dest, set, { a4 = 442, keep = () => {}, gone = () => {} } = {}) {
      const g = v => { const x = ctx.createGain(); x.gain.value = v; return x; }; Object.assign(this, { ctx, a4, keep, gone, set, out: g(.27), pump: g(1), wet: g(1), echo: g(1) });
      const room = ctx.createConvolver(), back = g(.34), tone = ctx.createBiquadFilter(), ret = g(.5); this.delay = ctx.createDelay(1.5); tone.type = 'lowpass'; tone.frequency.value = 3200; room.normalize = true; room.buffer = fit(ctx, set.room[0].b);
      this.pump.connect(this.out); this.wet.connect(room); room.connect(ret); ret.connect(this.out); this.echo.connect(this.delay); this.delay.connect(tone); tone.connect(back); back.connect(this.delay); tone.connect(this.out); tone.connect(this.wet); this.out.connect(dest);
      // 楽器ごとの通り道（左右の位置と、残響・エコーへの分岐）は1度だけ作る
      this.ways = {}; for (const [k, [v, pan, w, e, duck]] of Object.entries(MIX)) { const i = g(v), p = ctx.createStereoPanner(); p.pan.value = pan; i.connect(p); p.connect(duck ? this.pump : this.out); if (w) { const s = g(w); p.connect(s); s.connect(this.wet); } if (e) { const s = g(e); p.connect(s); s.connect(this.echo); } this.ways[k] = i; }
    }
    tempo(beat, t) { this.delay.delayTime.setValueAtTime(beat * .75, t); }
    hit(name, t, vol = 1, midi = null, len = null) {
      const list = this.set[name], s = midi === null ? list[0] : list.reduce((a, b) => Math.abs(b.base - midi) < Math.abs(a.base - midi) ? b : a), o = this.ctx.createBufferSource(), g = this.ctx.createGain(); o.buffer = s.b; if (midi !== null) o.playbackRate.value = 2 ** ((midi - s.base) / 12) * this.a4 / 440;
      const end = t + (len === null ? s.b.duration / o.playbackRate.value : len); g.gain.setValueAtTime(vol, t); if (len !== null) g.gain.setTargetAtTime(0, end, name === 'pad' ? .09 : name === 'bell' ? .06 : .03); o.connect(g); g.connect(this.ways[name]); o.start(t); o.stop(end + (len === null ? 0 : .35)); this.keep(o, g);
      if (name === 'kick') { const p = this.pump.gain; p.setTargetAtTime(.55, t, .004); p.setTargetAtTime(1, t + .035, .075); }
    }
    play(list, t, six) { for (const [k, v, m, len] of list) this.hit(k, t, v, m ?? null, len ? len * six * .94 : null); }
    off(sec = .05) { const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(0, t, sec / 3); setTimeout(() => { this.out.disconnect(); this.gone(); }, sec * 1000 + 200); }
  }
  SJ.band = { Band, rub, chordFor, part, ROADS, HOOKS, samples };
})();
