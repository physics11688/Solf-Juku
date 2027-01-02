// かけあいライブ：仲間が1小節歌い、音符を飛ばす。4拍後に自分のところへ届いたら、同じ高さで歌い返す。
// 伴奏は Beat Paradise の音源。声だけを聴き取るためイヤホンを勧め、使わないときは音を返さない処理を頼む。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, T = Math.PI * 2, LEAD = 4, HEAT = .85;
  let cache = null;
  const backing = async v => { if (cache?.id === v.id) return cache.buf; const q = await fetch(v.file).catch(() => null); if (!q?.ok) throw Error('伴奏を読み込めませんでした。通信を確かめてください。'); const buf = await A.ctx.decodeAudioData(await q.arrayBuffer()); cache = { id: v.id, buf }; return buf; };
  const stage = v => {
    const i = U.inst(), f = SJ.transposeKey(v.fifths, i.shift), t0 = SJ.tonicMidiNear(f, i.base), ns = v.phrases.flatMap(([bar, q], k) => { let b = bar * 4; return q.map(([deg, len]) => { const n = SJ.degreeNote(t0, f, deg), x = { ...n, label: SJ.solfa(n), b0: b, b1: b + len, phrase: k }; b += len; return x; }); });
    const up = U.voiceShift(ns.map(n => n.midi - i.shift)), notes = ns.map(n => ({ ...n, concert: n.midi - i.shift + up })), mode = U.st.mode, cues = notes.filter((n, k) => mode === 'echo' || (mode === 'tonic' && (!k || notes[k - 1].phrase !== n.phrase))).map(n => ({ midi: n.concert, b0: n.b0 - LEAD, b1: n.b1 - LEAD }));
    if (mode === 'cold') cues.push({ midi: t0 - i.shift + up, b0: 2, b1: 4 });
    return show({ mon: v.id - 1, title: v.title, venue: v.venue, notes, cues, bpm: v.bpm, a4: v.a4, audio: v, clef: i.clef, fifths: f, key: 'live-' + mode + '-' + v.id, live: v, retry: () => stage(v), play: stage });
  };
  // 和音の前奏：歌い出しの前の beats 拍に最初の和音を置く。この間に回り込みの大きさも測る
  const intro = (cs, beats) => cs.length ? [{ ...cs[0], b0: 0, b1: beats }, ...cs.map(c => ({ ...c, b0: c.b0 + beats, b1: c.b1 + beats }))] : null;
  // 楽譜（内蔵曲・写真）をそのままステージにする
  const song = score => {
    const i = U.inst(), alt = SJ.withAlters(score), rows = SJ.timeline(score, i.shift).filter(r => r.type === 'note'), up = U.voiceShift(rows.map(r => r.concert));
    if (!rows.length) return U.toast('音符がありません。「音を直す」から足してください。');
    const notes = rows.map(r => ({ d: alt[r.i].d, alter: alt[r.i].alter, midi: r.written, concert: r.concert + up, label: r.label, b0: r.start + LEAD, b1: r.start + r.beats + LEAD, phrase: Math.floor(r.start / 8) }));
    return show({ mon: [...score.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 8, title: score.title, notes, chords: U.st.chord ? intro(SJ.harmonize(score, i.shift), LEAD) : null, cues: [{ midi: notes[0].concert, b0: 0, b1: 2, tonic: true }], bpm: score.tempo, clef: score.clef, fifths: score.fifths, key: 'live-song-' + score.id, retry: () => song(score), back: () => SJ.scorePage(score) });
  };

  const show = U.guard(async o => {
    const r = U.begin(), ears = !!U.st.ears; U.frame('<p class="say loading">会場を準備中…</p><div class="row"><button data-go="home">やめる</button></div>', 'play'); await A.mic(!ears); const song = o.audio && await backing(o.audio); if (r.dead) throw U.STOP; await document.fonts.load('20px "SJ Hand"', 'PERFECT').catch(() => {}); if (r.dead) throw U.STOP;
    Object.assign(r, { sheet: { fifths: o.fifths, notes: o.notes }, log: [], points: 0, combo: 0, maxCombo: 0 }); if (o.a4) A.a4 = o.a4; const u = 60 / o.bpm, full = o.notes.length * 1000;
    U.frame(`<div class="hud"><button class="quit" data-go="home">やめる</button><div class="heat"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div></div>
      <div class="arena"><canvas id="game" role="img" aria-label="かけあいライブ"></canvas></div><p class="sub center part">${U.inst().name}の${U.inst().shift % 12 ? '移調譜' : '譜面'}・${U.keyName(o.fifths)}</p><div class="under"><p id="say" class="say" aria-live="polite">${o.cues.length > 1 ? `パートナーの歌を聴いて、歌い返す` : '楽譜どおりに歌う'}</p>
      <div class="stats"><span>コンボ <b id="cb">0</b></span><span>スコア <b id="sc">0</b></span></div></div>`, 'play fight');
    const $ = U.$, cv = $('#game'), g = cv.getContext('2d'), W = cv.parentNode.clientWidth, H = Math.round(SJ.clamp(innerHeight * .56, 300, 500)), size = () => { const K = SJ.fine(); cv.width = W * K; cv.height = H * K; g.setTransform(K, 0, 0, K, 0, 0); }, turn = SJ.pacer(size); cv.style.width = W + 'px'; size();
    const end = Math.max(...o.notes.map(n => n.b1)) + 1, zero = A.ctx.currentTime + .25 + 4 * u;
    // ---- 音の予約
    for (let b = -4; b < (o.audio ? 0 : end); b++) { const t = zero + b * u; if (b < 0) { A.click(t, b === -4); continue; } A.drum(t, b % 2 ? 'snare' : 'kick'); A.drum(t + u / 2, 'hat'); }
    const duck = new SJ.Duck(); let own = [], volume = null;
    if (song) { own = ears ? [] : [...new Set(o.notes.map(n => n.phrase))].map(p => { const q = o.notes.filter(n => n.phrase === p); return [q[0].b0 * u, q.at(-1).b1 * u]; });
      volume = A.track(song, zero, (end + 1.5) * u, ears ? .75 : .6); for (const [a, b] of own) for (let t = a; t < b - .05; t += u) A.drum(zero + t, 'hat'); }
    if (o.chords) { own = ears ? [] : [[o.notes[0].b0 * u, o.notes.at(-1).b1 * u]]; volume = A.chords(o.chords.map(c => ({ ...c, t0: c.b0 * u, t1: c.b1 * u })), zero, A.CHORD); }
    for (const c of o.cues) A.tone(c.midi, zero + c.b0 * u, (c.b1 - c.b0) * u * .86, song ? .62 : .5);
    // ---- 画面の座標
    const s = Math.min(SJ.clamp(H / 24, 13, 19), W / (17 + Math.abs(o.fifths))), base = H * .5 + 2 * s, low = o.clef === 'bass' ? 18 : 30, yOf = d => base - (d - low) * s / 2, headW = s * (4.2 + Math.abs(o.fifths)), hx = headW + s * 4, mx = W - s * 2.9, ppb = (mx - hx) / LEAD;
    // 白い帯は、調号と加線の音がはみ出さない高さにする
    const ds = o.notes.map(n => n.d), bandTop = Math.min(base - 6.3 * s, yOf(Math.max(...ds)) - s * 1.3), bandEnd = Math.max(base + 2.3 * s, yOf(Math.min(...ds)) + s * 2.5);
    const ks = SJ.keyAlters(o.fifths), glyph = {}; for (const k in SJ.GLYPHS) glyph[k] = new Path2D(SJ.GLYPHS[k]);
    const put = (k, x, y, c, z = s) => { g.save(); g.translate(x, y); g.scale(z / 360, -z / 360); g.fillStyle = c; g.fill(glyph[k]); g.restore(); };
    const SH = [38, 35, 39, 36, 33, 37, 34], FL = [34, 37, 33, 36, 32, 35, 31];
    const frames = [], fx = [], trail = [];
    const S = { y: yOf(o.notes[0].d), tilt: 0, oops: 0, joy: 0, msg: null, heat: 0, hue: null, by: yOf(o.notes[0].d), tong: 0 }, boom = (x, y, c, n = 12) => { for (let i = 0; i < n; i++) { const a = Math.random() * T, v = 60 + Math.random() * 190; fx.push({ k: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, life: .6, r: 3 + Math.random() * 4 }); } };
    // 音が合うと、音符が下の電線へ飛び、鳥が集まってくる。盛り上がるほど鳥が増える
    const [INK1] = SJ.INKS[o.mon], waves = [], FW = Math.max(26, s * 1.9), flock = Array.from({ length: Math.ceil(W / FW) }, (_, i) => ({ x: (i + .5) * FW, k: (o.mon + 1 + i * 3) % 8, on: 0 })), order = flock.map((_, i) => i).sort((a, b) => a * 7 % 11 - b * 7 % 11);
    const rungs = Array.from({ length: 29 }, (_, q) => SJ.degreeNote(SJ.tonicMidiNear(o.fifths, U.inst().base), o.fifths, q - 11)), posOf = m => { let q = 1; while (q < rungs.length - 1 && rungs[q].midi < m) q++; const a = rungs[q - 1], b = rungs[q]; return a.d + (m - a.midi) / (b.midi - a.midi) * (b.d - a.d); };
    const WORD = { hana: ['PERFECT', '#ffef5c'], double: ['GREAT', '#37ecf0'], maru: ['GOOD', '#ffffff'], miss: ['MISS', '#a79bbd'] };
    function judge(n) {
      const q = SJ.scorePerformance([{ type: 'note', concert: n.concert, t0: n.b0 * u, t1: n.b1 * u }], frames, { onset: .35, onsetMax: .3, late: SJ.LATE })[0], ok = q.grade.points > 0, x = n.b0 * u; n.done = true; n.ok = ok;
      r.log.push({ grade: q.grade, cents: q.cents, label: n.label }); r.points += q.grade.points; r.combo = ok ? r.combo + 1 : 0; r.maxCombo = Math.max(r.maxCombo, r.combo); U.remember(n.midi, q.cents !== null && ok ? q.cents : null); if (q.grade.id === 'hana') U.st.hana++;
      for (const f of fx) if (f.k === 'word') f.life = Math.min(f.life, .12);
      const y = yOf(n.d), [w, c] = WORD[q.grade.id]; fx.push({ k: 'word', x: hx + s, y: Math.max(40, y - s * 3), text: w, c, life: .9, z: q.grade.id === 'hana' ? 30 : 24 });
      if (ok) { S.joy = .5; fx.push({ k: 'shot', x0: hx, y0: y, to: W * (.08 + .84 * Math.random()), ty: H - 46, life: .42, full: .42, c: SJ.tone(n.d)[0], z: s * { hana: 2.2, double: 1.8, maru: 1.4 }[q.grade.id] }); boom(hx + s, y, SJ.tone(n.d)[0], q.grade.id === 'hana' ? 16 : 8); if (r.combo === 8) S.msg = { t: 1.4, text: '最高潮！' }; }
      else { S.oops = .5; $('#say').textContent = q.cents === null ? `${n.label}：声を検出できませんでした` : `${n.label}：${Math.abs(q.cents) >= 75 ? `半音${Math.round(Math.abs(q.cents) / 100)}つ分` : '少し'}${q.cents > 0 ? '高かった' : '低かった'}`; }
      const before = S.heat; S.heat = Math.min(1, r.points / full / HEAT); $('#heat').style.transform = `scaleX(${S.heat})`; if (before < .5 && S.heat >= .5) S.msg = { t: 1.6, text: 'クリアライン到達' };
      const same = o.notes.filter(z => z.phrase === n.phrase); if (same.length > 1 && same.at(-1) === n && same.every(z => z.ok)) fx.push({ k: 'word', x: mx - s, y: H * .2, text: 'フレーズ完成', c: '#fff', life: 1.1, z: 22 });
      $('#cb').textContent = r.combo; $('#sc').textContent = r.points.toLocaleString(); U.save();
    }
    const bendY = c => Math.sign(c) * (Math.abs(c) <= 50 ? Math.abs(c) / 50 * s * .8 : s * .8 + (Math.min(700, Math.abs(c)) - 50) / 100 * s * .5);
    let last = performance.now(), vol = 1;
    await new Promise((ok, no) => { const loop = at => { if (r.dead) return no(U.STOP); if (!turn(at)) return requestAnimationFrame(loop); const nowMs = performance.now(), dt = Math.min(.05, (nowMs - last) / 1000), t = nowMs / 1000; last = nowMs; const now = A.heard() - zero, beat = now / u;
      const L = A.listen();
      // スピーカーのとき：仲間の番に回り込みの大きさを測り、自分の番は声の大きさに合わせて伴奏を残す
      const c0 = A.ctx.currentTime - zero + .07, mine = own.some(([a, b]) => c0 > a && c0 < b);
      if (volume && !ears && !mine && beat > 1 && !o.notes.some(n => beat > n.b0 - .5 && beat < n.b1 + .5)) duck.partner(now, L.rms);
      if (volume && !ears) { const want = mine ? duck.own(now, L.rms) : 1; if (want !== vol) { volume(vol = want); } duck.set(now, vol); A.floor = duck.floor; r.dip = mine ? vol : r.dip; } frames.push({ t: L.t - zero - (A.ctx.currentTime - A.heard()) - .02, midi: L.midi }); if (frames.length > 900) frames.splice(0, 300);
      for (const n of o.notes) if (!n.done && now > n.b1 * u + SJ.LATE + .02) judge(n);
      const cur = o.notes.find(n => beat >= n.b0 && beat < n.b1), ref = cur || o.notes.find(n => !n.done) || o.notes.at(-1), call = o.cues.some(c => beat >= c.b0 && beat < c.b1); r.target = cur ? cur.concert : null;
      // 声の高さ → 主人公の高さ。仲間の番に鳴っている音には反応させない。
      let c = null; if (L.midi !== null && (cur || !call || ears)) c = SJ.centsFrom(ref.concert, L.midi); const goal = c === null ? (cur ? S.y + 26 * dt * 3 : yOf(ref.d) + Math.sin(t * 3) * 4) : yOf(ref.d) - bendY(c), py = S.y; S.y += (SJ.clamp(goal, s * 2, H - s * 2) - S.y) * Math.min(1, dt * (c === null ? 3 : 20)); S.tilt += ((S.y - py) * .05 - S.tilt) * .2;
      const inTune = cur && c !== null && Math.abs(c) <= 50, hue = c === null ? (S.joy > 0 ? S.hue : null) : Math.abs(c) <= 50 ? ref.d : posOf(ref.midi + c / 100); S.hue = hue === null || S.hue === null || Math.abs(hue - S.hue) > 3 || Math.abs(hue - S.hue) < .03 ? hue : S.hue + (hue - S.hue) * Math.min(1, dt * 16); S.tong += ((inTune ? 1 : 0) - S.tong) * Math.min(1, dt * 16); if (cur) { cur.seen = (cur.seen || 0) + dt; if (inTune) { cur.lit = (cur.lit || 0) + dt; if (Math.random() < .35) fx.push({ k: 'bit', x: hx + s, y: S.y, vx: 60 + Math.random() * 90, vy: (Math.random() - .5) * 120, c: SJ.tone(cur.d)[0], life: .35, r: 3 }); } }
      trail.unshift({ y: S.y, on: c !== null }); if (trail.length > 26) trail.pop(); for (const k of ['oops', 'joy']) S[k] = Math.max(0, S[k] - dt); if (S.msg && (S.msg.t -= dt) <= 0) S.msg = null;
      const fever = r.combo >= 8;
      // ---- 背景
      g.save();
      SJ.sky(g, W, H, o.mon); for (const w of waves) { w.r += dt * 260; g.globalAlpha = Math.max(0, 1 - w.r / 90); g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(w.x, w.y, w.r, 0, T); g.stroke(); } g.globalAlpha = 1; while (waves.length && waves[0].r > 90) waves.shift();
      if (fever) { g.save(); g.translate(W * .32, H * .62); g.rotate(t * .3); for (let i = 0; i < 12; i++) { g.rotate(T / 12); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 1.2, -W * .16); g.lineTo(W * 1.2, W * .16); g.fill(); } g.restore(); }
      g.lineWidth = 3; g.strokeStyle = SJ.INK; g.beginPath(); g.moveTo(0, H - 14); g.lineTo(W, H - 14); g.stroke();
      const want = Math.round(1 + S.heat * (flock.length - 1)); order.forEach((z, i) => { const k = flock[z], r = FW * .56; k.on = SJ.clamp(k.on + (i < want ? dt * 2 : -dt), 0, 1); if (!k.on) return; const j = Math.abs(Math.sin(beat * Math.PI + (S.heat < .5 ? z : 0))) * (1 + S.heat * 8); SJ.monster(g, k.k, k.x + (1 - k.on) * 60, H - 14 - r * .97 - j - (1 - k.on) * H * .4, r, { t: t + z, sing: call || S.joy > 0 || fever }); });
      // ---- 五線
      const pulse = Math.max(0, 1 - (SJ.mod(beat, 1)) * 3); SJ.wires(g, W, bandTop, bandEnd, base, s);
      put(o.clef === 'bass' ? 'fClef' : 'gClef', 12, yOf(o.clef === 'bass' ? 24 : 32), SJ.INK); (o.fifths > 0 ? SH : FL).slice(0, Math.abs(o.fifths)).forEach((d, i) => put(o.fifths > 0 ? 'accidentalSharp' : 'accidentalFlat', 12 + s * (3.1 + i), yOf(d - (o.clef === 'bass' ? 14 : 0)), SJ.INK));
      g.fillStyle = INK1; g.globalAlpha = .3 + .4 * pulse; g.beginPath(); g.roundRect(hx - s * .9, base - 4 * s - s, s * 1.8, 6 * s, 9); g.fill(); g.globalAlpha = 1;
      // ---- 音符（長さのぶんだけ尾を引く）
      for (const n of o.notes) { if (n.done) continue; const x = hx + (n.b0 - beat) * ppb, len = (n.b1 - n.b0) * ppb - s * .9; if (x > mx + 4 || x + len < -20) continue; const pop = SJ.clamp((mx - x) / 24, .2, 1), y = yOf(n.d), a = Math.max(x, hx), on = n === cur, e = Math.min(x + len, mx), col = SJ.tone(n.d)[0];
        if (e > a) { g.fillStyle = col; g.globalAlpha = on && inTune ? 1 : .45; g.beginPath(); g.roundRect(a, y - s * .34, e - a, s * .68, s * .34); g.fill(); g.globalAlpha = 1; if (on && inTune) { g.lineWidth = 2; g.strokeStyle = SJ.INK; g.stroke(); } }
        g.strokeStyle = '#2b1248'; g.lineWidth = 1.5; for (let q = low - 2; q >= n.d; q -= 2) { g.beginPath(); g.moveTo(a - s, yOf(q)); g.lineTo(a + s, yOf(q)); g.stroke(); } for (let q = low + 10; q <= n.d; q += 2) { g.beginPath(); g.moveTo(a - s, yOf(q)); g.lineTo(a + s, yOf(q)); g.stroke(); }
        g.save(); g.translate(a, y); g.scale(pop, pop); g.beginPath(); g.ellipse(0, 0, s * .82, s * .6, -.3, 0, T); g.fillStyle = col; g.fill(); g.lineWidth = 2.5; g.stroke(); g.beginPath(); g.ellipse(-s * .22, -s * .2, s * .22, s * .11, -.4, 0, T); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.restore();
        if (n.alter !== ks[SJ.mod(n.d, 7)]) put({ '-1': 'accidentalFlat', 0: 'accidentalNatural', 1: 'accidentalSharp' }[n.alter], a - s * 1.9, y, SJ.INK);
        g.font = `${s * 1.05}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.fillStyle = SJ.INK; const ly = n.d < low ? y + s * 1.9 : base + s * 1.75; g.strokeText(n.label, a, ly); g.fillText(n.label, a, ly); }
      // ---- キャラクター
      trail.forEach((p, i) => { if (!p.on || !i) return; g.globalAlpha = (1 - i / 26) * .7; g.fillStyle = fever ? `hsl(${(i * 24 + t * 400) % 360} 95% 65%)` : S.hue === null ? INK1 : SJ.tone(S.hue)[0]; g.beginPath(); g.arc(hx - s * 4 - i * 4, p.y, s * .5 * (1 - i / 30), 0, T); g.fill(); }); g.globalAlpha = 1;
      SJ.hero(g, hx - s * 1.1, S.y, s * .9, { t, tilt: S.tilt, hue: S.hue, sing: c !== null, happy: S.joy > .1 && c === null, tongue: [hx - s * .4, cur ? yOf(cur.d) : S.y, S.tong] }); g.globalAlpha = 1;
      // パートナーは、いま送り出す音の高さへ飛び移る
      const from = o.notes.findLast(n => n.b0 - LEAD <= beat + .15) || o.notes[0]; S.by += (yOf(from.d) - S.by) * Math.min(1, dt * 12); SJ.monster(g, o.mon, mx + s * 1.1, S.by - s * .5 - Math.abs(Math.sin(beat * Math.PI)) * s * (.15 + S.joy), s * 1.95, { t, sing: call });
      // ---- 効果
      for (const f of fx) { f.life -= dt; if (f.k === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; g.globalAlpha = SJ.clamp(f.life * 3, 0, 1); g.fillStyle = f.c; g.save(); g.translate(f.x, f.y); g.rotate(f.life * 9); g.fillRect(-f.r, -f.r, f.r * 2, f.r * 2); g.restore(); }
        else if (f.k === 'word') { f.y -= 34 * dt; g.globalAlpha = SJ.clamp(f.life * 3, 0, 1); g.font = `${f.z}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#2b1248'; g.strokeText(f.text, f.x, f.y); g.fillStyle = f.c; g.fillText(f.text, f.x, f.y); }
        else { const p = 1 - Math.max(0, f.life) / f.full; put('noteheadBlack', f.x0 + (f.to - f.x0) * p, f.y0 + (f.ty - f.y0) * p - Math.sin(p * Math.PI) * 70, '#fff', f.z * 1.25); put('noteheadBlack', f.x0 + (f.to - f.x0) * p + 1.5, f.y0 + (f.ty - f.y0) * p - Math.sin(p * Math.PI) * 70, f.c, f.z); if (f.life <= 0) { waves.push({ x: f.to, y: f.ty, r: 0 }); boom(f.to, f.ty, f.c, 9); } }
        g.globalAlpha = 1; } for (let i = fx.length; i--;) if (fx[i].life <= 0) fx.splice(i, 1);
      const big = beat < 0 ? String(Math.min(4, Math.ceil(-beat))) : S.msg?.text; if (big) { const z = beat < 0 ? 84 : Math.min(48, W / 7); g.font = `${z}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#2b1248'; g.strokeText(big, W / 2, H * .3); g.fillStyle = '#ffef5c'; g.fillText(big, W / 2, H * .3); }
      g.restore();
      beat > end + 1 ? ok() : requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    A.silence(); A.micOff(); A.a4 = U.st.a4; const win = S.heat >= .5; A.sfx(win ? 'hana' : 'miss');
    U.result(r, { ...o, win, title: o.live ? `${o.title}（${U.MODES[U.st.mode][0]}）` : o.title, total: o.notes.length });
  });
  SJ.live = { stage, song, backing };
})();
