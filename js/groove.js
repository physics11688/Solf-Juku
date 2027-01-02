// ビートに乗って答える：伴奏を止めずに出題する。正解で奏者が1羽ずつ加わり、間違えると1羽減る。
// 伴奏はその場で組み立てる。問題の音が必ず和音に入るように和音を選ぶので、正しく答えた音は曲に溶けこむ。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const mod = (a, n) => ((a % n) + n) % n;
  const SEATS = ['ドラム', 'ベース', '和音', 'アルペジオ', 'メロディー'], TOTAL = 16, TEMPO = [96, 102, 108, 116];
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  // 実音 pc（0〜11）を含む和音を1つ選ぶ。調 home の音でできた和音を優先し、前と同じ和音は避ける。
  function chordFor(pc, home, prev = null, rng = Math.random) {
    let best = null;
    for (let root = 0; root < 12; root++) for (const third of [4, 3]) { const t = [root, mod(root + third, 12), mod(root + 7, 12)]; if (!t.includes(pc)) continue;
      const out = t.filter(x => !SCALE.includes(mod(x - home, 12))).length, c = out * 2 + (prev && prev.root === root && prev.third === third ? 1.5 : 0) + (mod(root - home, 12) === 4 ? .5 : 0) + rng() * 1.2; if (!best || c < best.c) best = { c, root, third, tones: t }; }
    // 前の和音からいちばん動きの少ない並び
    const from = prev?.notes || [57, 60, 64]; let pick = null;
    for (let lo = 54; lo <= 63; lo++) { if (!best.tones.includes(lo % 12)) continue; const v = [lo]; while (v.length < 3) { let m = v.at(-1) + 1; while (!best.tones.includes(m % 12)) m++; v.push(m); } const d = v.reduce((a, m, j) => a + Math.abs(m - from[j]), 0); if (!pick || d < pick.d) pick = { d, v }; }
    return { root: best.root, third: best.third, tones: best.tones, notes: pick.v, bass: 36 + mod(best.root - 36, 12) };
  }
  // 1小節を8分音符8つに分けたときの、n 番目に鳴らす音：[何を, 拍の中の遅れ(0〜1), 高さ, 長さ(拍), 音量]
  const MOTIFS = [[0, null, 2, 1, null, 2, 3, null], [2, 2, null, 3, null, 1, 2, null], [null, 0, 1, 2, 3, null, 2, null], [3, null, 2, null, 1, 2, null, 0]];
  function part(n, seats, c, motif) {
    const o = [], up = i => c.notes[i % 3] + 12 * (1 + Math.floor(i / 3)); if (seats < 1) return n % 2 ? o : [['hat']];
    o.push(['hat']); if ([0, 3, 4].includes(n)) o.push(['kick']); if (n === 2 || n === 6) o.push(['snare']);
    if (seats > 1) { const b = { 0: 0, 3: 0, 4: 7, 6: 12, 7: 7 }[n]; if (b !== undefined) o.push(['tone', 0, c.bass + b, n === 0 ? 1.2 : .45, .3]); }
    if (seats > 2 && [0, 3, 6].includes(n)) for (const m of c.notes) o.push(['tone', 0, m, n ? .4 : 1.2, .12]);
    if (seats > 3) for (const k of [0, 1]) o.push(['tone', k / 4, up([0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 1][n * 2 + k]), .2, .07]);
    if (seats > 4 && motif[n] !== null) o.push(['tone', 0, up(motif[n]) + (up(motif[n]) < 74 ? 12 : 0), .42, .17]);
    return o;
  }
  const near = pc => 65 + mod(pc - 65, 12); // 答えた音を鳴らす高さ

  // src = { mon, key, title, home 主音の音名(0〜11), retry, ask(k)→{ rights, pcs, board, ops, say, tell, label, reveal(n), at?(n) } }
  const play = U => U.guard(async src => {
    const A = SJ.audio, $ = U.$, r = U.begin(); await A.ready(); if (r.dead) throw U.STOP;
    Object.assign(r, { log: [], points: 0, combo: 0, maxCombo: 0, mon: src.mon, heat: 0, quiet: true, groove: { bars: 0, seats: 1 } }); const need = TOTAL * 850; let band = 1, most = 1;
    U.frame(`<div class="bar"><button class="quit" data-go="home">やめる</button><div class="dots" id="dots"></div><b id="pt">0</b></div>
      <div class="bandstand" id="band" style="${SJ.wall(src.mon)}"><div class="heat"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div><div class="seats"><div class="seat on me1"><canvas data-hero></canvas><small>自分</small></div>${SEATS.map((n, k) => `<div class="seat"><canvas data-mon="${k}" data-sing="1"></canvas><small>${n}</small></div>`).join('')}</div><div id="join"></div></div>
      <div id="q0"></div><div class="pips" id="pips" aria-hidden="true"></div><p id="say" class="say talk up">問題が出たら、拍に乗って答えを押す</p><div id="ops0"></div><p class="combo" id="combo"></p>`, 'play groove'); SJ.paintAll($('#app'));
    const seats = [...document.querySelectorAll('.seat')].slice(1), heat = $('#heat'), bandEl = $('#band');
    const join = t => { $('#join').innerHTML = `<b>${t}</b>`; }, sit = () => { const n = Math.floor(band); r.groove.seats = n; most = Math.max(most, n); seats.forEach((x, k) => x.classList.toggle('on', k < n)); }; sit();
    // ---- 伴奏：少し先まで予約し続ける。問題は、用意ができたあとの最初の小節の頭に割り当てる
    let step = 0, at = A.ctx.currentTime + .15, beat = 60 / TEMPO[0], chord = chordFor(src.home, src.home), motif = MOTIFS[0], next = null, cur = null, count = true, ended = false; const beats = [];
    const fill = () => { while (!ended && at < A.ctx.currentTime + .16) { if (at < A.ctx.currentTime - .02) at = A.ctx.currentTime + .02;
      if (step === 0) { if (!count && next && at >= next.after) { cur = next; next = null; beat = 60 / TEMPO[Math.min(3, cur.k >> 2)]; cur.at = at; cur.beat = beat; cur.bar = 0; } else if (cur) cur.bar++;
        const q = cur && cur.at !== undefined ? cur : null; chord = chordFor(q ? mod(q.pcs[Math.min(q.pos, q.pcs.length - 1)], 12) : src.home, src.home, chord); if (++r.groove.bars % 4 === 0) motif = MOTIFS[Math.floor(Math.random() * 4)]; }
      if (step % 2 === 0) { beats.push(at); if (beats.length > 40) beats.shift(); }
      if (count) { if (step % 2 === 0) A.click(at, step === 0); } else for (const [what, late, m, len, vol] of part(step, Math.floor(band), chord, motif)) if (what === 'tone') A.tone(m, at + late * beat, len * beat, vol); else A.drum(at, what);
      at += beat / 2; if (++step === 8) { step = 0; count = false; } } };
    const timer = setInterval(() => { if (r.dead) return clearInterval(timer); fill(); }, 25); fill();
    try {
      let shown = -1, pips = []; const draw = now => { let n = -1; for (const t of beats) if (t <= now) n++; const t = beats[n]; if (t !== undefined && t !== shown) { shown = t; bandEl.classList.toggle('beat'); } if (cur) { const p = Math.floor((now - cur.at) / cur.beat + .02); pips.forEach((x, k) => x.className = k < p ? 'past' : k === p ? 'now' : ''); } };
      for (let k = 0; k < TOTAL; k++) {
        const q = { ...src.ask(k), k, pos: 0, after: r.ready || 0 }; next = q; const bars = 1 + q.rights.length, span = bars * 4;
        while (q.at === undefined || A.heard() < q.at) { draw(A.heard()); await frame(r); }
        // ---- 出題
        $('#dots').innerHTML = Array.from({ length: TOTAL }, (_, x) => `<i class="${r.log[x]?.grade.id || (x === k ? 'now' : '')}"></i>`).join(''); $('#q0').innerHTML = q.board; $('#say').textContent = q.say; $('#ops0').innerHTML = q.ops; $('#join').innerHTML = k && k % 4 === 0 ? `<b>${k === 12 ? 'ラストスパート！' : 'テンポアップ！'}</b>` : '';
        $('#pips').innerHTML = '<i></i>'.repeat(span); pips = [...$('#pips').children]; const btns = [...document.querySelectorAll('#ops0 [data-v]')]; let taps = [], wrong = 0, on = 0; const hits = [];
        const tap = b => { if (r.dead || b.disabled) return; taps.push([b, A.heard()]); }; btns.forEach(b => { b.onpointerdown = () => { b.dataset.hit = performance.now(); tap(b); }; b.onclick = () => { if (!(performance.now() - b.dataset.hit < 900)) tap(b); }; });
        r.answer = q.rights[0]; const last = q.at + span * q.beat; let grade = null, when = 0;
        while (!grade) { const now = A.heard(); draw(now);
          for (const [b, t] of taps.splice(0)) { const want = q.rights[q.pos], ok = b.dataset.v === want; when = t;
            if (ok) { const off = Math.min(...[...beats, beats.at(-1) + q.beat].map(x => Math.abs(x - t))); if (off <= .2) on++; hits.push(t); const m = near(q.pcs[q.pos]), c = A.ctx.currentTime + .005; A.tone(m, c, .34, .42); btns.forEach(x => { x.classList.remove('ng'); x.disabled = false; }); q.pos++; q.at2?.(q.pos);
              if (q.pos === q.rights.length) { b.classList.add('ok'); const bar1 = t < q.at + (bars - 1) * 4 * q.beat, all = on === q.rights.length; grade = wrong ? SJ.GRADES[2] : all && bar1 ? SJ.GRADES[0] : all || bar1 ? SJ.GRADES[1] : SJ.GRADES[2];
                chord.notes.forEach((x, j) => A.tone(x + 24, c + (j + 1) * q.beat / 4, .16, .1)); break; } r.answer = q.rights[q.pos]; }
            else { wrong++; b.classList.add('ng'); A.tone(43, A.ctx.currentTime + .005, .12, .2); if (wrong >= (q.rights.length > 1 ? 2 : 1)) { grade = SJ.MISS; break; } b.disabled = true; $('#say').textContent = 'もう一度'; } }
          if (!grade && now > last - .05) { grade = SJ.MISS; when = now; q.late = true; } if (!grade) await frame(r); }
        // ---- 結果：伴奏は続いたまま。正解なら次の小節、間違いは正解を見る時間をとる
        r.answer = null; const won = grade.points > 0, was = Math.floor(band); band = Math.max(0, Math.min(5.9, band + (won ? .5 : -1))); sit(); const is = Math.floor(band);
        btns.forEach(b => { b.disabled = true; if (!won && b.dataset.v === q.rights[q.pos]) b.classList.add('ok'); }); q.reveal(won); await U.settle(r, { grade, label: q.label }); $('#pt').textContent = r.points.toLocaleString(); r.heat = Math.min(1, r.heat + grade.points / need); heat.style.transform = `scaleX(${r.heat})`; $('#say').textContent = (q.late ? '時間切れ。' : '') + q.tell;
        join(is > was ? `${SEATS[is - 1]}が入った！` : is < was ? `${SEATS[was - 1]}が抜けた` : won && r.combo >= 3 ? `${r.combo}連続！` : ''); const me = document.querySelector('.me1'); me.classList.remove('hop', 'oops'); void me.offsetWidth; me.classList.add(won ? 'hop' : 'oops');
        r.ready = when + q.beat * (won ? (q.rights.length > 1 ? 2.5 : .9) : 3.5);
      }
      // ---- 締め：次の小節の頭で全員の和音
      next = null; while (step !== 0 || at < r.ready) await frame(r); ended = true; const t = at, home = chordFor(src.home, src.home, chord, () => 0), n = Math.max(1, Math.floor(band)); A.drum(t, 'kick'); A.drum(t, 'snare'); A.tone(36 + mod(src.home, 12), t, 1.7, .4); if (n > 1) for (const m of [...home.notes, home.notes[0] + 12]) A.tone(m, t, 1.7, .14); while (A.heard() < t + 1.9) await frame(r);
    } finally { clearInterval(timer); }
    U.result(r, { mon: src.mon, win: r.heat >= .5, total: TOTAL, key: src.key, title: src.title, retry: src.retry, note: `奏者は最高${Math.min(5, most)}人。PERFECTは、早めの小節のうちに、だいたい拍に合わせて正解したときです。` });
  });
  const frame = r => new Promise((ok, no) => { let t = 0; const go = () => { clearTimeout(t); cancelAnimationFrame(f); r.dead ? no(SJ.ui.STOP) : ok(); }, f = requestAnimationFrame(go); t = setTimeout(go, 200); });

  // 移調クイズ・ドイツ音名クイズを、ビートの出題にする
  const quiz = (key, title, mon) => { const U = SJ.ui; let make = null; const go = () => play(U)({ mon, key, title, home: mod(SJ.tonicMidiNear(U.fifths(), 60) - U.inst().shift, 12), retry: () => { make = null; go(); }, ask: k => { if (!make || (key === 'german' && k % 10 === 0)) make = U.makers[key](U.inst());
    const q = make(key === 'german' ? k % 10 : k), width = Math.min(720, $w() - 8), draw = hide => SJ.drawQuestion(q.n, q.ins.clef, 0, width, { hide, also: q.also, ...(innerHeight <= 760 ? { H: 128, s: 8 } : { H: 172, s: 11 }) }), B = draw(q.hide);
    return { rights: [q.right], pcs: [q.concert], label: q.label, say: q.ask, tell: q.tell, board: `<div class="board small ask"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div><div class="name"><b>${q.head}</b><small>${q.sub}</small></div></div>`,
      ops: `<div class="opts four">${U.shuffle([q.right, ...q.wrong]).map(v => `<button data-v="${v}"><b>${v}</b>${SJ.concertRead(v) ? `<small>${SJ.concertRead(v)}</small>` : ''}</button>`).join('')}</div>`, reveal: () => { U.$('#q').innerHTML = draw(false).inner; } }; } }); go(); };
  const $w = () => SJ.ui.$('#app').clientWidth;
  SJ.groove = { play, quiz, chordFor, part, MOTIFS, SEATS, TOTAL };
})();
