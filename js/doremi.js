// ドレミビート：曲に乗って流れてくる音符を、同じ名前のボタンでたたく。たたいた音がそのまま鳴り、曲のメロディになる。マイクは使わない。
// 伴奏は Beat Paradise の音源。譜面は js/tapdata.js（scripts/make_taps.py が作る）
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, $ = U.$, T = Math.PI * 2, INK = '#2b1248';
  const LV = [['やさしい', 3, '3つの音'], ['ふつう', 5, '5つの音'], ['むずかしい', 7, '7つの音・広い音域']], HINT = ['色と名前', '色だけ', 'なし'];
  // 曲の並び：乗りやすい順。自分の譜面で調号が2つ以上になる曲は後ろへ回す
  const ORDER = [5, 7, 8, 6, 4, 3, 2, 1], GENRE = { 1: 'しっとり', 2: 'レゲエ', 3: 'バラード', 4: 'ヒップホップ', 5: 'マーチ風', 6: 'ポップ', 7: '南国', 8: 'サンバ' };
  // 判定の幅（秒）。タップは耳と指のずれがあるので、ゆるめにする
  const WIN = [.075, .12, .17], POINT = [1000, 800, 500], WORD = [['PERFECT', '#ffef5c'], ['GREAT', '#37ecf0'], ['GOOD', '#ffffff'], ['MISS', '#a79bbd']];
  const song = id => SJ.LIVES.find(v => v.id === id), key = (id, lv) => `tap-${id}-${lv + 1}`, cleared = () => ORDER.filter(id => LV.some((_, l) => U.st.best[key(id, l)])).length;
  const songs = () => { const hard = id => +(Math.abs(keyOf(song(id))) > 1); return [...ORDER].sort((a, b) => hard(a) - hard(b) || ORDER.indexOf(a) - ORDER.indexOf(b)); }, sign = f => f ? `${f > 0 ? '♯' : '♭'}${Math.abs(f)}つ` : '調号なし';
  const keyOf = v => SJ.transposeKey(v.fifths, U.inst().shift), choice = () => ({ lv: 0, hint: 0, ...U.st.tap });

  function page() {
    U.end(); A.micOff(); const c = choice(), seg = (name, list, k) => `<div class="seg" role="radiogroup" aria-label="${name}">${list.map((t, n) => `<button role="radio" aria-checked="${c[k] === n}" data-tapset="${k}:${n}">${t}</button>`).join('')}</div>`;
    U.frame(`<div class="head"><button class="back" data-tab="game">‹ 戻る</button><h2 class="title">ドレミビート</h2></div>${U.coach(5, '音符が線に重なったら、同じ名前をタップ！ 君の音が曲のメロディになるよ。')}
      <h3>難しさ</h3>${seg('難しさ', LV.map(x => x[0]), 'lv')}<p class="sub" id="tLv">${LV[c.lv][2]}</p><h3>音符の手がかり</h3>${seg('音符の手がかり', HINT, 'hint')}
      <h3>曲</h3><div class="levels">${songs().map(id => { const v = song(id), b = U.st.best[key(id, c.lv)]; return `<button data-tap="${id}"><em>${b ? b.rank : '♪'}</em><span><b>${v.title}</b><small>${GENRE[id]}・♩=${Math.round(v.bpm)}・${sign(keyOf(v))}</small></span>${U.stars(U.starOf(key(id, c.lv)))}</button>`; }).join('')}</div>`, 'tappage'); SJ.paintAll($('#app'));
  }

  // 譜面。自分の楽器の移調譜にし、鳴らす音は実音にする
  function chart(v, lv) {
    const d = SJ.TAPS.find(x => x.id === v.id), i = U.inst(), f = keyOf(v), t0 = SJ.tonicMidiNear(f, i.base), u = 60 / v.bpm, list = d.levels[lv], notes = list.map(([b, deg], k) => { const n = SJ.degreeNote(t0, f, deg); return { ...n, deg, name: SJ.mod(n.d, 7), label: SJ.solfa(n), b, t: b * u, dur: Math.min(1.5, (list[k + 1]?.[0] ?? b + 2) - b) * u }; });
    const mean = notes.reduce((a, n) => a + n.midi - i.shift, 0) / notes.length; let up = 0; while (mean + up < 58) up += 12; while (mean + up > 80) up -= 12; for (const n of notes) n.concert = n.midi - i.shift + up;
    // ボタン：3つ・5つのときは主音から順に、7つのときはいつも ド〜シ の順
    const at = p => SJ.SOLFA.indexOf(p.label.replace(/[♭♯♮]/g, '')), pads = Array.from({ length: LV[lv][1] }, (_, k) => SJ.degreeNote(t0, f, k)).map(n => ({ name: SJ.mod(n.d, 7), label: SJ.solfa(n), d: n.d })); if (pads.length === 7) pads.sort((a, b) => at(a) - at(b));
    return { notes, pads, f, u, clef: i.clef, hot: d.hot, end: d.end };
  }

  const play = U.guard(async (id, lv) => {
    const v = song(id), c = choice(), C = chart(v, lv), { notes, u } = C, r = U.begin(); U.frame('<p class="say loading">曲を準備中…</p><div class="row"><button data-tappage="1">やめる</button></div>', 'play');
    await A.ready(); const [buf, horn] = await Promise.all([SJ.live.backing(v), A.horn(U.inst().id).catch(() => null)]); if (r.dead) throw U.STOP; await document.fonts.load('20px "SJ Hand"', 'PERFECT').catch(() => {}); if (r.dead) throw U.STOP;
    Object.assign(r, { notes, pads: C.pads, log: [], points: 0, score: 0, combo: 0, maxCombo: 0, errs: [], all: [] }); A.a4 = v.a4;
    U.frame(`<div class="hud"><button class="quit" data-tappage="1">やめる</button><div class="heat"><b>${v.title}</b><i><em id="prog" style="transform:scaleX(0)"></em></i></div><b class="pt" id="sc">0</b></div>
      <div class="arena"><canvas id="game" role="img" aria-label="ドレミビート"></canvas></div><div class="pads" id="pads">${C.pads.map((p, k) => `<button data-pad="${p.name}" style="--c:${SJ.tone(p.d)[0]}"><b>${p.label}</b></button>`).join('')}</div>`, 'play tapplay');
    const cv = $('#game'), g = cv.getContext('2d'), W = cv.parentNode.clientWidth, H = Math.round(SJ.clamp(innerHeight - 90 - SJ.clamp(innerHeight * .25, 140, 210), 215, 540)), turn = SJ.pacer(() => { const K = SJ.fine(); cv.width = W * K; cv.height = H * K; g.setTransform(K, 0, 0, K, 0, 0); }); { const K = SJ.fine(); cv.width = W * K; cv.height = H * K; g.setTransform(K, 0, 0, K, 0, 0); } cv.style.width = W + 'px';
    // ---- 音
    const zero = A.ctx.currentTime + .3 + 4 * u; for (let b = -4; b < 0; b++) A.click(zero + b * u, b === -4); const volume = A.track(buf, zero, (C.end + 5) * u, .62); let lag = U.st.tapLag || 0, vol = 1;
    const ring = n => { const t = A.ctx.currentTime + .002, d = Math.max(.16, n.dur * .96); if (horn) horn(n.concert, t, d, .95); else A.tone(n.concert, t, d, .42); if (r.combo >= 16) A.tone(n.concert + 12, t, Math.min(d, .3), .07); };
    // ---- 座標
    const s = Math.min(SJ.clamp(H / 23, 11.5, 17), W / (17 + Math.abs(C.f))), low = C.clef === 'bass' ? 18 : 30, ds = notes.map(n => n.d), high = Math.max(low + 8, ...ds), deep = Math.min(low, ...ds), base = H * .47 + (4 + (high - low - 8) / 4 - (low - deep) / 4) * s / 2 + s * .6, yOf = d => base - (d - low) * s / 2, hx = s * (7.4 + Math.abs(C.f)), ppb = (W - hx) / (lv === 2 ? 2.9 : 3.5), top = Math.min(base - 5.6 * s, yOf(high) - s * 1.3), under = Math.max(base + 2.2 * s, yOf(deep) + s * 2.4);
    const glyph = {}; for (const k in SJ.GLYPHS) glyph[k] = new Path2D(SJ.GLYPHS[k]); const put = (k, x, y, col) => { g.save(); g.translate(x, y); g.scale(s / 360, -s / 360); g.fillStyle = col; g.fill(glyph[k]); g.restore(); }, SH = [38, 35, 39, 36, 33, 37, 34], FL = [34, 37, 33, 36, 32, 35, 31];
    const mon = v.id - 1, fx = [], FW = Math.max(28, s * 2.1), flock = Array.from({ length: Math.ceil(W / FW) }, (_, i) => ({ x: (i + .5) * FW, k: (mon + 1 + i * 3) % 8, on: 0 })), order = flock.map((_, i) => i).sort((a, b) => a * 7 % 11 - b * 7 % 11), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BX = W * .24, S = { y: yOf(notes[0].d), joy: 0, oops: 0, tong: 0, aim: null, flash: 0, msg: null, hue: null, kick: 0 };
    const hotAt = b => b >= C.hot[1] && b < C.hot[2], burst = (x, y, col, n) => { for (let i = 0; i < n && fx.length < 160; i++) { const a = Math.random() * T, q = 70 + Math.random() * 230; fx.push({ k: i % 3 ? 'bit' : 'star', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 60, c: i % 2 ? col : '#ffef5c', life: .65, r: 3 + Math.random() * 4 }); } };
    const word = k => { for (const f of fx) if (f.k === 'word') f.life = Math.min(f.life, .06); fx.push({ k: 'word', x: hx + s * 1.5, y: Math.max(66, top - 8), text: WORD[k][0], c: WORD[k][1], life: .6, z: k ? 24 : 31 }); };
    // clock＝画面の時刻。判定のときだけ、音の遅れ lag を引く（画面までずらすと、目で合わせる人がどんどんずれる）
    const clock = () => A.heard() - zero, now = stamp => clock() - Math.max(0, performance.now() - (stamp ?? performance.now())) / 1000 - lag; r.now = now; r.clock = clock;
    function done(n, k, err = null) {
      n.done = true; n.k = k; const hit = k < 3, hot = hotAt(n.b); r.combo = hit ? r.combo + 1 : 0; r.maxCombo = Math.max(r.maxCombo, r.combo); r.log.push({ k, name: n.label, err }); if (hit) { r.points += POINT[k]; r.score += POINT[k] * (hot ? 2 : 1); $('#sc').textContent = r.score.toLocaleString(); }
      if (hit) { S.joy = .35; S.tong = 1; S.aim = yOf(n.d); S.hue = n.d; S.kick = 1; word(k); fx.push({ k: 'ring', x: hx, y: yOf(n.d), c: SJ.tone(n.d)[0], life: .3, full: .3 }); burst(hx, yOf(n.d), SJ.tone(n.d)[0], still ? 0 : (hot ? 16 : 8) - k * 2); if (r.combo % 25 === 0) S.msg = { t: 1.1, text: `${r.combo}コンボ！` }; } else { S.oops = .4; word(3); }
    }
    // ---- タップ。同じ名前で近い音符を先に探し、なければいちばん近い音符の「間違い」にする
    const tap = (name, stamp) => {
      if (r.dead) return; const t = now(stamp), near = notes.filter(n => !n.done && Math.abs(n.t - t) <= WIN[2]), n = near.find(x => x.name === name), el = $(`[data-pad="${name}"]`);
      el?.animate([{ transform: 'translateY(5px) scale(.97)', filter: 'brightness(1.35)' }, { transform: 'none', filter: 'none' }], { duration: 160, easing: 'ease-out' });
      if (n) { const err = t - n.t, k = Math.max(n.bad ? 2 : 0, WIN.findIndex(w => Math.abs(err) <= w)); ring(n); done(n, k, err); r.all.push(err); r.errs.push(err);
        // いつも同じ向きにずれるのは、機械の音の遅れ。少しずつ直して覚えておく
        if (r.errs.length >= 8) { const m = SJ.median(r.errs); lag = SJ.clamp(lag + m * .6, -.15, .25); r.errs.length = 0; U.st.tapLag = lag; } }
      else if (near.length) { const w = near.reduce((a, b) => Math.abs(a.t - t) <= Math.abs(b.t - t) ? a : b); A.wood(A.ctx.currentTime, false); w.bad = (w.bad || 0) + 1; S.oops = .25; r.wrong = [...(r.wrong || []), w.label]; if (w.bad >= 2) done(w, 3); } };
    $('#pads').addEventListener('pointerdown', e => { const b = e.target.closest('[data-pad]'); if (b) { e.preventDefault(); tap(+b.dataset.pad, e.timeStamp > 0 && e.timeStamp <= performance.now() ? e.timeStamp : undefined); } });
    const keys = e => { const k = '1234567'.indexOf(e.key); if (r.dead) return document.removeEventListener('keydown', keys); if (k >= 0 && k < C.pads.length && !e.repeat) tap(C.pads[k].name, e.timeStamp); }; document.addEventListener('keydown', keys);

    let last = performance.now(), wasHot = false, flat = false;
    await new Promise((ok, no) => { const loop = at => { if (r.dead) { document.removeEventListener('keydown', keys); return no(U.STOP); } if (!turn(at)) return requestAnimationFrame(loop); const ms = performance.now(), dt = Math.min(.05, (ms - last) / 1000), t = ms / 1000; last = ms; const sec = clock(), heard = sec - lag, beat = sec / u, hot = hotAt(beat), fever = r.combo >= 16 || hot;
      for (const n of notes) { if (n.t > heard) break; if (!n.done && heard - n.t > WIN[2]) done(n, 3); }
      // 続けて外すと伴奏が遠くなり、つながると元に戻る
      const want = r.log.length > 4 && r.log.slice(-4).every(x => x.k === 3) ? .55 : 1; if (want !== vol) volume(vol = want);
      if (hot && !wasHot) { S.msg = { t: 1.5, text: 'サビ！ 2倍！' }; S.flash = 1; burst(W / 2, H * .3, '#ff4fa0', still ? 0 : 40); } wasHot = hot;
      const left = Math.ceil((C.hot[1] - beat) / 4); for (const k of ['joy', 'oops', 'tong', 'flash', 'kick']) S[k] = Math.max(0, S[k] - dt * (k === 'tong' ? 6 : k === 'flash' ? 1.6 : k === 'kick' ? 5 : 1)); if (S.msg && (S.msg.t -= dt) <= 0) S.msg = null;
      const pulse = Math.max(0, 1 - SJ.mod(beat, 1) * 2.6);
      // ---- 背景。サビは暗いステージに光の筋
      g.save(); SJ.sky(g, W, H, mon); if (hot) { g.fillStyle = 'rgba(28,8,60,.8)'; g.fillRect(0, 0, W, H); }
      if (fever) { g.save(); g.translate(hot ? BX : W / 2, hot ? 26 : H * .8); g.rotate(still ? 0 : t * (hot ? .5 : .25)); for (let i = 0; i < 14; i++) { g.rotate(T / 14); g.globalAlpha = hot ? .3 + .25 * pulse : .28; g.fillStyle = hot ? `hsl(${i * 51 + Math.floor(beat) * 40} 95% 65%)` : '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 1.5, -W * .13); g.lineTo(W * 1.5, W * .13); g.fill(); } g.restore();
        if (hot) { const R = 17 + pulse * 3; g.beginPath(); g.arc(BX, 26, R, 0, T); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) { g.fillStyle = `hsl(${(x * 47 + y * 83 + Math.floor(t * 5) * 60) % 360} 90% ${70 + (x + y & 1) * 14}%)`; g.fillRect(BX + x * 7 + 1, 26 + y * 7 + 1, 5.5, 5.5); } g.restore(); g.lineWidth = 2.5; g.strokeStyle = INK; g.beginPath(); g.arc(BX, 26, R, 0, T); g.stroke(); } }
      // ---- 観客の鳥。コンボで集まり、拍に合わせてはねる
      const full = Math.round(1 + Math.min(1, r.combo / 24 + (hot ? .6 : 0)) * (flock.length - 1)); order.forEach((z, i) => { const k = flock[z], q = FW * .58; k.on = SJ.clamp(k.on + (i < full ? dt * 3 : -dt), 0, 1); if (!k.on) return; const j = still ? 0 : Math.abs(Math.sin(beat * Math.PI + (fever ? 0 : z))) * (fever ? 15 : 7); SJ.monster(g, k.k, k.x, H - 6 - q * .97 - j + (1 - k.on) * 70, q, { t: t + z, sing: fever || S.joy > 0 }); });
      // ---- 五線と判定の線
      SJ.wires(g, W, top, under, base, s); put(C.clef === 'bass' ? 'fClef' : 'gClef', 10, yOf(C.clef === 'bass' ? 24 : 32), INK); (C.f > 0 ? SH : FL).slice(0, Math.abs(C.f)).forEach((d, i) => put(C.f > 0 ? 'accidentalSharp' : 'accidentalFlat', 10 + s * (3 + i), yOf(d - (C.clef === 'bass' ? 14 : 0)), INK));
      g.fillStyle = '#ff2fa0'; g.globalAlpha = .28 + .3 * pulse; g.beginPath(); g.roundRect(hx - s, top + 3, s * 2, under - top - 6, 10); g.fill(); g.globalAlpha = 1; g.fillRect(hx - 1.5, top + 3, 3, under - top - 6);
      for (let b = Math.ceil(beat / 4) * 4; b < beat + 4; b += 4) { const x = hx + (b - beat) * ppb - s * 1.3; if (x > hx + s) { g.lineWidth = 1.5; g.strokeStyle = INK; g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - 4 * s); g.stroke(); } }
      // ---- 音符
      for (let i = notes.length; i--;) { const n = notes[i], x = hx + (n.b - beat) * ppb; if (x > W + s || n.done || x < -s * 2) continue; const y = yOf(n.d), late = n.t < heard - WIN[1]; g.globalAlpha = late ? .5 : 1; g.strokeStyle = INK; g.lineWidth = 1.5; for (let q = low - 2; q >= n.d; q -= 2) { g.beginPath(); g.moveTo(x - s * 1.1, yOf(q)); g.lineTo(x + s * 1.1, yOf(q)); g.stroke(); } for (let q = low + 10; q <= n.d; q += 2) { g.beginPath(); g.moveTo(x - s * 1.1, yOf(q)); g.lineTo(x + s * 1.1, yOf(q)); g.stroke(); }
        g.save(); g.translate(x, y); const z = Math.abs(x - hx) < s ? 1.15 : 1; g.scale(z, z); g.beginPath(); g.ellipse(0, 0, s * .84, s * .62, -.3, 0, T); g.fillStyle = c.hint < 2 ? SJ.tone(n.d)[0] : INK; g.fill(); g.lineWidth = 2.5; g.stroke(); g.restore();
        if (c.hint === 0) { g.font = `${s * 1.15}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = INK; const ly = n.d < low ? y + s * 1.9 : base + s * 1.7; g.strokeText(n.label, x, ly); g.fillText(n.label, x, ly); } g.globalAlpha = 1; }
      // ---- 主人公は、次の音の高さへ跳ぶ。当たると舌で食べる
      const next = notes.find(n => !n.done) || notes.at(-1); S.y += ((S.tong > .4 ? S.aim : yOf(next.d)) - S.y) * Math.min(1, dt * 12); SJ.hero(g, hx - s * 2.1, S.y - (still ? 0 : pulse * 4), s * 1.02, { t, tilt: 0, hue: S.joy > 0 ? S.hue : null, sing: S.joy > 0, happy: S.joy > 0 || fever, tongue: [hx, S.aim ?? S.y, S.tong] });
      // ---- 効果
      for (const f of fx) { f.life -= dt; const a = SJ.clamp(f.life * 3.5, 0, 1); g.globalAlpha = a; if (f.k === 'word') { f.y -= 30 * dt; const z = f.z * (1 + Math.max(0, f.life - .5) * 2.4); g.font = `${z}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(f.text, Math.max(f.x, z * 2.5), f.y); g.fillStyle = f.c; g.fillText(f.text, Math.max(f.x, z * 2.5), f.y); }
        else if (f.k === 'ring') { const p = 1 - Math.max(0, f.life) / f.full; g.lineWidth = 6 * (1 - p) + 1; g.strokeStyle = f.c; g.beginPath(); g.arc(f.x, f.y, s * (1 + p * 2.6), 0, T); g.stroke(); }
        else { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 460 * dt; g.fillStyle = f.c; g.save(); g.translate(f.x, f.y); g.rotate(f.life * 8); if (f.k === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const q = f.r * (i % 2 ? .9 : 2); g.lineTo(Math.cos(i * T / 10) * q, Math.sin(i * T / 10) * q); } g.fill(); } else g.fillRect(-f.r, -f.r, f.r * 2, f.r * 2); g.restore(); } g.globalAlpha = 1; } for (let i = fx.length; i--;) if (fx[i].life <= 0) fx.splice(i, 1);
      const say = (text, y, z, col = '#ffef5c') => { g.font = `${z}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = z * .28; g.strokeStyle = INK; g.strokeText(text, W / 2, y); g.fillStyle = col; g.fillText(text, W / 2, y); };
      if (r.combo >= 5) { const z = 25 + S.kick * 9; g.font = `${z}px "SJ Hand",sans-serif`; g.textAlign = 'right'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = INK; const tx = `${r.combo} COMBO`; g.strokeText(tx, W - 12, 34); g.fillStyle = fever ? '#ff8ac6' : '#fff'; g.fillText(tx, W - 12, 34); }
      if (beat < 0) say(String(Math.min(4, Math.ceil(-beat))), H * .24, 80); else if (S.msg) say(S.msg.text, 78, Math.min(38, W / 10)); else if (left > 0 && left <= 4) say(`サビまで ${left}`, 34 + (r.combo >= 5 ? 26 : 0), 20, '#fff');
      if (S.flash > 0 && !still) { g.globalAlpha = S.flash * .7; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } if (S.oops > 0) { g.globalAlpha = S.oops * .5; g.fillStyle = '#3a2a5c'; g.fillRect(0, 0, W, H); } g.restore();
      $('#prog').style.transform = `scaleX(${SJ.clamp(beat / C.end, 0, 1)})`; if (hot !== flat) { flat = hot; $('#app').classList.toggle('hot', hot); }
      beat > C.end + 3 ? ok() : requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    document.removeEventListener('keydown', keys); result(r, v, lv, c);
  });

  function result(r, v, lv, c) {
    U.end(); const st = U.st, n = r.notes.length, rate = r.points / (n * 1000), rank = SJ.rank(rate), k = key(v.id, lv), old = st.best[k], fresh = !old || r.score > (old.score || 0), cnt = [0, 1, 2, 3].map(x => r.log.filter(q => q.k === x).length), fc = !cnt[3], pass = rate >= .45;
    if (pass && (!old || rate > old.rate || fresh)) st.best[k] = { rate: Math.max(rate, old?.rate || 0), rank: SJ.rank(Math.max(rate, old?.rate || 0)), score: Math.max(r.score, old?.score || 0) }; if (cleared()) st.best['game-tap'] = { score: cleared() };
    const coins = Math.round((Math.round(rate * 12) + lv * 4 + (fc ? 10 : 0)) * (c.hint === 2 ? 1.5 : 1)); st.coins += coins; U.save(); const got = U.gain([['tap', 1]]);
    // いちばん迷った音と、タイミングのくせ
    const bad = new Map(); for (const q of r.log) if (q.k === 3) bad.set(q.name, (bad.get(q.name) || 0) + 1); for (const w of r.wrong || []) bad.set(w, (bad.get(w) || 0) + 1); const worst = [...bad].sort((a, b) => b[1] - a[1])[0], list = songs(), next = list[(list.indexOf(v.id) + 1) % list.length], up = rate >= .8 && lv < 2;
    A.sfx(pass ? 'hana' : 'double'); U.frame(`<div class="banner ${pass ? 'win' : 'lose'}" style="${SJ.wall(v.id - 1)}">${pass ? '<div class="confetti">' + Array.from({ length: 24 }, (_, q) => `<i style="--x:${q * 4.2}%;--d:${(q * 7 % 10) / 8}s;--c:${[...SJ.INKS[v.id - 1], '#fff'][q % 3]}"></i>`).join('') + '</div>' : ''}<h1>${fc ? 'フルコンボ！' : pass ? 'クリア！' : 'あと一歩'}</h1><div class="perch"><canvas data-hero data-happy="${+pass}"></canvas><canvas data-mon="${v.id - 1}" data-sing="1"></canvas></div></div>
      <div class="card report"><p class="sub">${v.title}（${LV[lv][0]}）</p><div class="taprank"><b>${rank}</b><span><strong>${r.score.toLocaleString()}点</strong><small>${fresh && old ? '自己ベスト！' : old ? `これまでの最高 ${old.score.toLocaleString()}点` : '初めての記録'}</small></span></div>
      <div class="tally">${['PERFECT', 'GREAT', 'GOOD', 'MISS'].map((w, q) => `<span><small>${w}</small><b>${cnt[q]}</b></span>`).join('')}<span><small>最大コンボ</small><b>${r.maxCombo}</b></span></div><p class="lead center">${worst ? `迷った音は「${worst[0]}」。次はそこをねらおう` : 'すべての音を読み切った！'}</p><p class="earn"><span class="coin">+${coins}</span></p>${got.map(t => `<p class="new">${t}</p>`).join('')}
      <button class="go" ${up ? `data-tapup="${v.id}"` : pass ? `data-tap="${next}"` : `data-tap="${v.id}"`}>${up ? `${LV[lv + 1][0]}に挑戦` : pass ? '次の曲へ' : 'もう一度'}</button><div class="row">${pass ? `<button data-tap="${v.id}">もう一度</button>` : ''}${up ? `<button data-tap="${next}">次の曲へ</button>` : ''}<button data-tappage="1">曲を選ぶ</button></div></div>`); SJ.paintAll($('#app'));
  }

  const set = (k, n) => { U.st.tap = { ...choice(), [k]: n }; U.save(); };
  document.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.tap) play(+d.tap, choice().lv); else if (d.tapup) { set('lv', Math.min(2, choice().lv + 1)); play(+d.tapup, choice().lv); } else if (d.tappage) page(); else if (d.tapset) { const [k, n] = d.tapset.split(':'), y = scrollY; set(k, +n); page(); scrollTo(0, y); } });
  SJ.doremi = { page, chart, LV, ORDER };
})();
