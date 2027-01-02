// 移調クイズ：ほかの楽器の譜面（ヘ音記号の実音譜など）を見て、自分の楽器のドレミで読む練習。
// ここだけは、出題の譜面が自分の移調譜ではない。答え合わせのときに、自分の移調譜を並べて見せる。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, $ = U.$, CLEF = { treble: 'ト音記号', bass: 'ヘ音記号' };
  const LEVELS = { 1: ['1音ずつ', '音を見て、自分のドレミを押す', 10, 1], 2: ['4音続けて', '4つの音を、順番に読んで押す', 6, 4], 3: ['吹く・歌う', '譜面を見て、そのまま自分の楽器で吹く。歌ってもよい', 5, 4] };
  const sources = () => SJ.SOURCES.filter(s => s.clef !== U.inst().clef || SJ.mod(s.shift - U.inst().shift, 12)), src = () => sources().find(s => s.id === U.st.readFrom) || sources()[0];
  const key = lv => `read-${src().id}-${lv}`, sharp = n => `${n > 0 ? '♯' : '♭'}${Math.abs(n)}つ`;
  // 調：ふだんの調か、吹奏楽でよく出る調（実音のD♭〜G）から選ぶ
  const concertKey = () => U.st.readKeys ? Math.floor(Math.random() * 7) - 5 : SJ.transposeKey(U.fifths(), -U.inst().shift);
  const sheet = (score, o = {}) => SJ.drawScore(score, Math.min(720, $('#app').clientWidth - 14), { s: 11, names: false, ...o }).svg;
  function make(len, from = src(), cf = concertKey()) {
    const f = SJ.transposeKey(cf, from.shift), t0 = SJ.tonicMidiNear(f, from.base), degs = Array.from({ length: 12 }, (_, i) => i - 3), start = 1 + Math.floor(Math.random() * 6);
    let d = start; const pick = Array.from({ length: len }, (_, k) => { if (k) { const near = degs.filter(x => x !== d && Math.abs(x - d) <= (Math.random() < .7 ? 2 : 4)); d = near[Math.floor(Math.random() * near.length)]; } return d; });
    return SJ.readAs({ clef: from.clef, fifths: f, items: (len === 1 ? [degs[Math.floor(Math.random() * degs.length)]] : pick).map(x => ({ type: 'note', d: SJ.degreeNote(t0, f, x).d, acc: null, dur: 1 })) }, from, U.inst());
  }

  const keys = ks => `<div class="opts keys">${SJ.SOLFA.map((_, h) => [SJ.letterOf(h), h]).map(([l, h]) => `<button data-l="${l}" data-v="${l}" style="--h:${h};--c:${SJ.tone(l)[0]}"><b>${SJ.solfa({ d: l, alter: ks[l] })}</b></button>`).join('')}</div>`;

  SJ.readDesk = el => { SJ.warmBand();
    const i = U.inst(), s = src(), tip = SJ.readTip(s, i), f = SJ.transposeKey(SJ.transposeKey(U.fifths(), -i.shift), s.shift), t0 = SJ.tonicMidiNear(f, s.base), scale = SJ.readAs({ clef: s.clef, fifths: f, items: Array.from({ length: 8 }, (_, x) => ({ type: 'note', d: SJ.degreeNote(t0, f, x).d, acc: null, dur: 1 })) }, s, i);
    el.innerHTML = `${U.drills()}<p class="lead">ほかの楽器の譜面が出ます。${i.name.split('／')[0]}で同じ音を出すなら何の音か、自分のドレミで答えます。</p>
      <h3>読む譜面</h3><div class="from" role="radiogroup" aria-label="読む譜面">${sources().map(x => `<button role="radio" aria-checked="${x === s}" data-from="${x.id}"><b>${x.name}</b><small>${x.who}</small></button>`).join('')}</div>
      <div class="tip"><b>読みかたのコツ</b><p>${tip.step ? `いつもの${CLEF[i.clef]}のつもりで読み、<em>${Math.abs(tip.step) + 1}度${tip.step > 0 ? '上' : '下'}</em>の音にする。` : `いつもの${CLEF[i.clef]}のつもりで、<em>同じ位置のまま</em>読める。`}${tip.keys ? `調号は、${tip.keys > 0 ? `♯を${tip.keys}つ増やす（♭なら${tip.keys}つ減らす）` : `♭を${-tip.keys}つ増やす（♯なら${-tip.keys}つ減らす）`}。` : ''}</p><div class="sheet">${sheet(scale.from, { names: true, labels: scale.labels, s: 8 })}</div><p class="sub">音符の下は、自分の楽譜での読みです。</p></div>
      <h3>練習する</h3>${U.pace()}<div class="levels">${Object.entries(LEVELS).map(([n, [t, d]]) => `<button data-read="${n}"><em>${n}</em><span><b>${t}</b><small>${d}</small>${U.st.reads?.[key(n)] ? `<small class="fast">最速 1音${U.st.reads[key(n)].toFixed(1)}秒</small>` : ''}</span>${U.stars(U.starOf(key(n)))}</button>`).join('')}</div>
      <h3>調</h3><div class="seg" role="radiogroup" aria-label="出てくる調">${[[0, 'ふだんの調'], [1, 'いろいろな調']].map(([v, t]) => `<button role="radio" aria-checked="${!!U.st.readKeys === !!v}" data-rkeys="${v}">${t}</button>`).join('')}</div>`;
  };

  const go = U.guard(async lv => {
    const [title, , total, len] = LEVELS[lv], s = src(), i = U.inst(), k0 = key(lv), voice = +lv === 3, mon = 6, r = U.begin();
    await (voice ? A.mic(!U.st.ears) : A.ready()); if (r.dead) throw U.STOP; Object.assign(r, { log: [], points: 0, combo: 0, maxCombo: 0, mon, heat: 0, need: total * 850, mute: 1 }); const secs = []; let prev = '';
    for (let k = 0; k < total; k++) {
      let q; do q = make(len, s); while (q.labels.join() === prev); prev = q.labels.join(); const ks = SJ.keyAlters(q.to.fifths), up = U.voiceShift(q.concert), marks = {};
      U.frame(`${U.scoreBar(r, k, total)}${U.duel(r)}<p class="sub part"><b>${s.name}</b></p><div class="board read"><div id="from"></div><div id="stamp"></div></div><p id="say" class="say talk up"></p><div id="ans">${voice ? '<div class="row"><button id="skip">飛ばす</button></div>' : keys(ks)}</div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll($('#app'));
      const draw = () => $('#from').innerHTML = sheet(q.from, { marks, labels: q.labels }); let miss = 0, t = performance.now(), skip = false; r.answer = null;
      const ask = n => { marks[n] = 'target'; draw(); };
      if (voice) { $('#skip').onclick = () => skip = true; const tonic = SJ.tonicMidiNear(q.to.fifths, i.base); ask(0); $('#say').textContent = `主音の「${SJ.solfa(SJ.spell(tonic, q.to.fifths))}」を鳴らします`; A.tone(tonic - i.shift + up, A.ctx.currentTime + .05, .8); await U.sleep(1150, r); }
      $('#say').textContent = voice ? '自分の楽器で吹く（歌う）' : len > 1 ? '左から順に、自分の楽譜では？' : '自分の楽譜では、どの音？'; t = performance.now();
      for (let n = 0; n < len && !skip; n++) { ask(n);
        if (voice) { const J = new SJ.HoldJudge({ hold: 260, gap: 120, wrongHold: 700 }), t1 = performance.now(); let told = false; r.target = q.concert[n] + up; r.mute = 0;
          while (!skip) { await new Promise(requestAnimationFrame); if (r.dead) throw U.STOP; const now = performance.now(), L = A.listen(), j = J.push(now, L.midi === null ? null : SJ.centsFrom(q.concert[n], L.midi)); if (j.done) break;
            if (j.wrong) { miss++; const m = Math.round(q.concert[n] + SJ.centsFrom(q.concert[n], L.midi) / 100) + i.shift; $('#say').textContent = `今の音は「${SJ.solfa(SJ.spell(m, q.to.fifths))}」`; }
            if (!told && now - t1 > 7000) { told = true; miss++; $('#say').textContent = `ここは「${q.labels[n]}」`; } if (now - t1 > 16000) skip = true; } }
        else { const want = SJ.mod(q.to.items[n].d, 7); r.answer = want; await new Promise((ok, no) => { const stop = setInterval(() => { if (r.dead) { clearInterval(stop); no(U.STOP); } }, 50);
          document.querySelectorAll('#ans [data-l]').forEach(b => b.onclick = () => { if (+b.dataset.l === want) { clearInterval(stop); document.querySelectorAll('#ans .ng').forEach(x => { x.classList.remove('ng'); x.disabled = false; }); ok(); } else { miss++; b.classList.add('ng'); b.disabled = true; $('#say').textContent = miss > 1 ? `正解は「${q.labels[n]}」` : 'もう一度'; } }); }); A.tone(q.concert[n] + up, A.ctx.currentTime + .01, .3, .4); }
        if (!skip) marks[n] = 'hana'; }
      r.mute = 1; r.target = r.answer = null; draw(); const sec = (performance.now() - t) / 1000 / len, lim = voice ? [2, 4] : [2.5, 5], grade = skip || miss > 1 ? SJ.MISS : miss ? SJ.GRADES[2] : SJ.GRADES[sec <= lim[0] ? 0 : sec <= lim[1] ? 1 : 2]; if (!skip) secs.push(sec);
      $('#ans').innerHTML = `<p class="sub center">自分の楽譜だと、こう書いてある音です</p><div class="sheet mine">${sheet(q.to, { names: true, s: 10 })}</div>`; $('#say').textContent = `${q.labels.join('・')}${skip ? '' : `　${len > 1 ? '1音' : ''}${sec.toFixed(1)}秒`}`;
      await U.settle(r, { grade, label: q.labels.join(' ') }); await U.sleep(grade.points >= 800 ? (len > 1 ? 1700 : 1100) : 3000, r);
    }
    const mean = secs.length ? secs.reduce((a, b) => a + b, 0) / secs.length : null, good = r.log.filter(x => x.grade.points).length >= total * .8, st = U.st; let fresh = false; st.reads ||= {}; if (good && mean !== null && !(st.reads[k0] <= mean)) { fresh = true; st.reads[k0] = mean; } A.micOff();
    U.result(r, { mon, win: r.heat >= .5, total, key: k0, title: `移調クイズ　${s.name}・${title}`, retry: () => go(lv), note: `${mean === null ? '' : `平均は1音${mean.toFixed(1)}秒${fresh ? '（最速を更新）' : ''}。`}PERFECTは1音${voice ? 2 : 2.5}秒以内、GREATは${voice ? 4 : 5}秒以内です。` });
  });
  // 伴奏に乗って読む（1音ずつ・4音続けて）
  const beat = lv => { const s = src(), i = U.inst(); let prev = ''; const home = SJ.mod(SJ.tonicMidiNear(U.fifths(), 60) - i.shift, 12);
    SJ.groove.play(U)({ mon: 6, key: key(lv), title: `移調クイズ　${s.name}・${LEVELS[lv][0]}`, home, retry: () => beat(lv), ask: () => {
      let q; do q = make(LEVELS[lv][3], s); while (q.labels.join() === prev); prev = q.labels.join(); const ks = SJ.keyAlters(q.to.fifths), marks = { 0: 'target' }, draw = () => sheet(q.from, { marks, labels: q.labels });
      return { rights: q.to.items.map(n => String(SJ.mod(n.d, 7))), pcs: q.concert, label: q.labels.join(' '), say: lv > 1 ? '左から順に、自分の楽譜では？' : '自分の楽譜では、どの音？', tell: q.labels.join('・'), board: `<div class="board read"><div id="from">${draw()}</div><div id="stamp"></div></div>`, ops: keys(ks),
        at2: n => { marks[n - 1] = 'hana'; if (n < q.labels.length) marks[n] = 'target'; $('#from').innerHTML = draw(); }, reveal: won => { if (!won) $('#from').innerHTML = sheet(q.from, { marks, names: true, labels: q.labels }); } }; } }); };
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.from) { U.st.readFrom = d.from; U.save(); U.home('read'); } else if (d.rkeys) { U.st.readKeys = d.rkeys === '1'; U.save(); document.querySelectorAll('[data-rkeys]').forEach(x => x.setAttribute('aria-checked', x === b)); } else if (d.read) U.st.calm || d.read === '3' ? go(d.read) : beat(+d.read); });
  SJ.reading = { make, sources, LEVELS };
})();
