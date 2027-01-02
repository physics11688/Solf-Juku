// ビートに乗って答える：伴奏を止めずに出題する。正解で奏者が1羽ずつ加わり、間違えると1羽減る。
// 伴奏はその場で組み立てる。問題の音が必ず和音に入り、半音でぶつからないように和音を選ぶので、正しく答えた音は曲に溶けこむ。
// 間違いの合図は、調とぶつからないよう音の高さのない打楽器で鳴らす。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const mod = (a, n) => ((a % n) + n) % n;
  const SEATS = ['ドラム', 'ベース', '和音', 'アルペジオ', 'メロディー'], TOTAL = 16, TEMPO = [96, 102, 108, 116];
  // 和音と編曲、音色は js/band.js
  const { chordFor, part, ROADS, rub } = SJ.band;
  const near = pc => 65 + mod(pc - 65, 12); // 答えた音を鳴らす高さ

  // src = { mon, key, title, home 主音の音名(0〜11), retry, ask(k)→{ rights, pcs, board, ops, say, tell, label, reveal(n), at?(n) } }
  const play = U => U.guard(async src => {
    const A = SJ.audio, $ = U.$, r = U.begin(); await A.ready(); if (r.dead) throw U.STOP;
    U.frame('<div class="bar"><button class="quit" data-go="home">やめる</button></div><p class="say talk up">バンドが準備しています…</p>', 'play');
    const B = await A.band(); if (r.dead) { B.off(); throw U.STOP; }
    Object.assign(r, { log: [], points: 0, combo: 0, maxCombo: 0, mon: src.mon, heat: 0, quiet: true, groove: { bars: 0, seats: 1 } }); const need = TOTAL * 850; let band = 1, most = 1;
    U.frame(`<div class="bar"><button class="quit" data-go="home">やめる</button><div class="dots" id="dots"></div><b id="pt">0</b></div>
      <div class="bandstand" id="band" style="${SJ.wall(src.mon)}"><div class="heat"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div><div class="seats"><div class="seat on me1"><canvas data-hero></canvas><small>自分</small></div>${SEATS.map((n, k) => `<div class="seat"><canvas data-mon="${k}" data-sing="1"></canvas><small>${n}</small></div>`).join('')}</div><div id="join"></div></div>
      <div id="q0"></div><div class="pips" id="pips" aria-hidden="true"></div><p id="say" class="say talk up">問題が出たら、拍に乗って答えを押す</p><div id="ops0"></div><p class="combo" id="combo"></p>`, 'play groove'); SJ.paintAll($('#app'));
    const seats = [...document.querySelectorAll('.seat')].slice(1), heat = $('#heat'), bandEl = $('#band');
    const join = t => { $('#join').innerHTML = `<b>${t}</b>`; }, sit = () => { const n = Math.floor(band); r.groove.seats = n; most = Math.max(most, n); seats.forEach((x, k) => x.classList.toggle('on', k < n)); }; sit();
    // ---- 伴奏：少し先まで予約し続ける。問題は、用意ができたあとの最初の小節の頭に割り当てる
    let step = 0, at = A.ctx.currentTime + .15, beat = 60 / TEMPO[0], chord = chordFor(src.home, src.home), road = ROADS[0], hook = 0, next = null, cur = null, count = true, ended = false; const beats = [], past = [], bar = () => Math.max(0, r.groove.bars - 1);
    const fill = () => { while (!ended && at < A.ctx.currentTime + .16) { if (at < A.ctx.currentTime - .02) at = A.ctx.currentTime + .02;
      if (step === 0) { if (!count && next && at >= next.after) { cur = next; next = null; beat = 60 / TEMPO[Math.min(3, cur.k >> 2)]; cur.at = at; cur.beat = beat; cur.bar = 0; } else if (cur) cur.bar++;
        const q = cur && cur.at !== undefined ? cur : null; chord = chordFor(q ? mod(q.pcs[Math.min(q.pos, q.pcs.length - 1)], 12) : src.home, src.home, chord, road[bar() % 4], Math.random, q ? q.pcs.slice(q.pos + 1) : []); past.push({ at, chord }); if (past.length > 6) past.shift(); if (!count) r.groove.bars++; if (bar() % 4 === 0) { road = ROADS[(bar() >> 2) % 4]; hook = bar() >> 2; if (!count && Math.floor(band) > 1) B.hit('crash', at, .8); } B.tempo(beat, at); }
      if (step % 4 === 0) { beats.push(at); if (beats.length > 40) beats.shift(); }
      // 裏の16分はほんの少し遅らせて、はねた感じを出す
      if (count) { if (step % 4 === 0) A.click(at, step === 0); } else B.play(part(step, Math.floor(band), chord, bar(), hook), at + (step % 2 ? beat * .03 : 0), beat / 4);
      at += beat / 4; if (++step === 16) { step = 0; count = false; } } };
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
            if (ok) { const off = Math.min(...[...beats, beats.at(-1) + q.beat].map(x => Math.abs(x - t))); if (off <= .2) on++; hits.push(t); const m = near(q.pcs[q.pos]), c = A.ctx.currentTime + .005, now = past.findLast(x => x.at <= c) || past[0];
                // 余韻は、次に和音が替わるところで止める。続けて答えた音が今の和音と半音でぶつかるときは短く
                let turn = past.find(x => x.at > c)?.at ?? q.at + (Math.floor((c - q.at) / (4 * q.beat)) + 1) * 4 * q.beat; if (turn - c < .05) turn = c + .05; const clash = now.chord.notes.some(x => rub(x, m)); B.hit('bell', c, clash ? .5 : 1, m, Math.min(1.4, clash ? .16 : turn - c)); btns.forEach(x => { x.classList.remove('ng'); x.disabled = false; }); q.pos++; q.at2?.(q.pos);
              if (q.pos === q.rights.length) { b.classList.add('ok'); const bar1 = t < q.at + (bars - 1) * 4 * q.beat, all = on === q.rights.length; grade = wrong ? SJ.GRADES[2] : all && bar1 ? SJ.GRADES[0] : all || bar1 ? SJ.GRADES[1] : SJ.GRADES[2];
                now.chord.notes.forEach((x, j) => { const t = c + (j + 1) * q.beat / 4; if (t < turn - .1) B.hit('bell', t, .3, x + 24, turn - t); }); break; } r.answer = q.rights[q.pos]; }
            else { wrong++; b.classList.add('ng'); { const c = A.ctx.currentTime + .005; B.hit('rim', c, 1.6); B.hit('rim', c + .09, 1.1); } if (wrong >= (q.rights.length > 1 ? 2 : 1)) { grade = SJ.MISS; break; } b.disabled = true; $('#say').textContent = 'もう一度'; } }
          if (!grade && now > last - .05) { grade = SJ.MISS; when = now; q.late = true; } if (!grade) await frame(r); }
        // ---- 結果：伴奏は続いたまま。正解なら次の小節、間違いは正解を見る時間をとる
        r.answer = null; const won = grade.points > 0, was = Math.floor(band); band = Math.max(0, Math.min(5.9, band + (won ? .5 : -1))); sit(); const is = Math.floor(band);
        btns.forEach(b => { b.disabled = true; if (!won && b.dataset.v === q.rights[q.pos]) b.classList.add('ok'); }); q.reveal(won); await U.settle(r, { grade, label: q.label }); $('#pt').textContent = r.points.toLocaleString(); r.heat = Math.min(1, r.heat + grade.points / need); heat.style.transform = `scaleX(${r.heat})`; $('#say').textContent = (q.late ? '時間切れ。' : '') + q.tell;
        join(is > was ? `${SEATS[is - 1]}が入った！` : is < was ? `${SEATS[was - 1]}が抜けた` : won && r.combo >= 3 ? `${r.combo}連続！` : ''); const me = document.querySelector('.me1'); me.classList.remove('hop', 'oops'); void me.offsetWidth; me.classList.add(won ? 'hop' : 'oops');
        r.ready = when + q.beat * (won ? (q.rights.length > 1 ? 2.5 : .9) : 3.5);
      }
      // ---- 締め：次の小節の頭で全員の和音
      next = null; while (step !== 0 || at < r.ready) await frame(r); ended = true; const t = at, home = chordFor(src.home, src.home, chord, 0, () => 0), n = Math.max(1, Math.floor(band)); B.hit('kick', t); B.hit('crash', t); if (n > 1) B.hit('bass', t, 1, home.bass, 1.7); if (n > 2) for (const m of home.notes) { B.hit('keys', t, .6, m); B.hit('pad', t, .24, m, 1.5); } if (n > 4) B.hit('lead', t, .5, near(src.home) + 12, 1.5); while (A.heard() < t + 1.9) await frame(r);
    } finally { clearInterval(timer); B.off(r.dead ? .05 : .3); }
    U.result(r, { mon: src.mon, win: r.heat >= .5, total: TOTAL, key: src.key, title: src.title, retry: src.retry, note: `奏者は最高${Math.min(5, most)}人。PERFECTは、早めの小節のうちに、だいたい拍に合わせて正解したときです。` });
  });
  const frame = r => new Promise((ok, no) => { let t = 0; const go = () => { clearTimeout(t); cancelAnimationFrame(f); r.dead ? no(SJ.ui.STOP) : ok(); }, f = requestAnimationFrame(go); t = setTimeout(go, 200); });

  // 実音クイズ・ドイツ音名クイズを、ビートの出題にする
  const quiz = (key, title, mon) => { const U = SJ.ui; let make = null; const go = () => play(U)({ mon, key, title, home: mod(SJ.tonicMidiNear(U.fifths(), 60) - U.inst().shift, 12), retry: () => { make = null; go(); }, ask: k => { if (!make || (key === 'german' && k % 10 === 0)) make = U.makers[key](U.inst());
    const q = make(key === 'german' ? k % 10 : k), width = Math.min(720, $w() - 8), draw = hide => SJ.drawQuestion(q.n, q.ins.clef, SJ.askKey(), width, { hide, also: q.also, ...(innerHeight <= 760 ? { H: 142, s: 8 } : { H: 172, s: 11 }) }), B = draw(q.hide);
    return { rights: [q.right], pcs: [q.concert], label: q.label, say: q.ask, tell: q.tell, board: `<div class="board small ask"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div><div class="name"><b>${q.head}</b><small>${q.sub}</small></div></div>`,
      ops: `<div class="opts four">${U.shuffle([q.right, ...q.wrong]).map(v => `<button data-v="${v}"><b>${v}</b>${SJ.concertRead(v) ? `<small>${SJ.concertRead(v)}</small>` : ''}</button>`).join('')}</div>`, reveal: () => { U.$('#q').innerHTML = draw(false).inner; } }; } }); go(); };
  const $w = () => SJ.ui.$('#app').clientWidth;
  SJ.groove = { play, quiz, SEATS, TOTAL };
})();
