// 合奏の音程：ハモり練習（純正律の三和音に、第3音か第5音を重ねる）と、音程チェック（2つの音のずれを聴き分ける）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, $ = U.$, NAME = { major: 'メジャー', minor: 'マイナー' }, GREY = '#cfc6dd';
  // 第3音・第5音が、平均律（チューナーの真ん中）からどれだけずれるか
  const where = c => Math.abs(c) < 5 ? '平均律とほぼ同じ高さ' : `平均律より${Math.round(Math.abs(c))}セント${c > 0 ? '高い' : '低い'}所`;
  // 三和音の音の高さ（実音）。根音は48〜59に置く。parts は鳴らす音、pure=false なら平均律
  const chord = (root, kind, parts = [3, 5], pure = true) => { const b = 48 + SJ.mod(root, 12); return { bass: b, notes: parts.map(p => { const [n, c] = SJ.TRIAD[kind][p]; return b + n + (pure ? c / 100 : 0); }) }; };
  const ring = (c, t, dur, vol = .3) => A.chords([{ ...c, t0: 0, t1: dur }], t, vol);

  // ---------- ハモり練習
  const ASK = [['major', 3], ['major', 3], ['major', 3], ['minor', 3], ['minor', 3], ['minor', 3], ['major', 5], ['major', 5], ['minor', 5], ['minor', 5]], ROOTS = { major: [0, -4, -3], minor: [1, 2, -2] };
  // 出題：ふだんの調の中の三和音だけを使うので、譜面に余計な臨時記号が付かない
  function asks(note) {
    for (;;) { const list = U.shuffle(ASK), qs = []; for (const [kind, part] of list) { const roots = U.shuffle(ROOTS[kind]), root = roots.find(d => d !== qs.at(-1)?.root) ?? roots[0], [, off] = SJ.TRIAD[kind][part], n = note(root + part - 1); qs.push({ kind, part, root, off, n: { ...n, midi: n.midi + off / 100 }, trio: [note(root), note(root + 2), note(root + 4)] }); }
      if (qs.every((q, k) => !k || q.root !== qs[k - 1].root)) return qs; }
  }
  const SAMPLES = [['major', 3, 'メジャーの第3音'], ['minor', 3, 'マイナーの第3音'], ['major', 5, '第5音']];
  function blendDesk(el) {
    const guide = U.st.blendGuide !== false;
    el.innerHTML = `${U.drills()}${U.coach(1, '三和音の足りない1音を、歌うか楽器で吹いて重ねよう。純正律で溶けこむ高さを探すよ。')}
      <button class="go" data-blend="1">始める</button><div class="center">${U.stars(U.starOf('blend'))}</div>
      <h3>手本</h3><div class="seg" role="radiogroup" aria-label="手本">${[[1, '手本あり'], ['', '手本なし']].map(([v, t]) => `<button role="radio" aria-checked="${guide === !!v}" data-bguide="${v}">${t}</button>`).join('')}</div><p class="sub" id="bNote">${GUIDE[+guide]}</p>
      ${U.earsPick()}
      <h3>溶けこむ高さ（純正律）</h3><div class="just">${SAMPLES.map(([kind, part, name]) => `<div><p><b>${name}</b><small>${where(SJ.TRIAD[kind][part][1])}</small></p><button data-just="${kind}-${part}-0">平均律</button><button data-just="${kind}-${part}-1">純正律</button></div>`).join('')}</div><p class="sub">聴き比べると、純正律のほうが「ワンワン」といううなりが少なく、澄んで聞こえます。平均律は、チューナーの真ん中の高さです。</p>`;
  }
  const GUIDE = ['2つの音だけが鳴る。足りない音を自分で考えて出す', '先に3つの音を全部聴いてから、自分の音だけ抜けた和音に重ねる'];
  const listen = async id => { const [kind, part, pure] = id.split('-'); await A.ready(); A.silence(); ring(chord(10, kind, +part === 3 ? [3, 5] : [5], pure === '1'), A.ctx.currentTime + .05, 3.2, .34); };

  const blend = U.guard(async () => {
    const G = await SJ.arcade.begin('blend', 0, { gm: { name: 'ハモり練習', mon: 1 }, midis: [-2, 0, 2, 4, 6].map(d => SJ.degreeNote(SJ.tonicMidiNear(U.fifths(), U.inst().base), U.fifths(), d).midi), hud: '<div class="hud"><button class="quit" data-go="home">やめる</button><div class="dots" id="dots"></div><b id="pt" class="pt">0</b></div><div class="heat wide"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div>' }), { r, g, W, H, s, hx, nx } = G, qs = asks(G.note), ears = !!U.st.ears, guide = U.st.blendGuide !== false, duck = new SJ.Duck();
    r.heat = 0; U.$('#more').innerHTML = '<button id="again">もう一度聴く</button><button id="skip">飛ばす</button>';
    // 上の目盛り：緑が溶けこむ高さ、細い線がチューナーの真ん中
    const meter = (q, c) => { const x0 = W * .1, w = W * .8, y = s * 1.1, h = s * 1.05, X = v => x0 + w * (.5 + SJ.clamp(v, -50, 50) / 100); g.fillStyle = '#fff'; g.strokeStyle = SJ.INK; g.lineWidth = 3; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.fill(); g.stroke(); g.fillStyle = '#7fe36a'; g.fillRect(X(-10), y + 2, X(10) - X(-10), h - 4);
      g.textAlign = 'center'; g.fillStyle = SJ.INK; g.font = `${s * .8}px "SJ Hand",sans-serif`; if (Math.abs(q.off) > 5) { const x = X(-q.off); g.fillRect(x - 1, y - 3, 2, h + 6); g.fillText('平均律', x + (q.off < 0 ? s * 1.3 : -s * 1.3), y + h + s); } g.fillText('低い', x0 + s * 1.5, y + h * .75); g.fillText('高い', x0 + w - s * 1.5, y + h * .75);
      if (c !== null) { g.beginPath(); g.arc(X(c), y + h / 2, h * .62, 0, Math.PI * 2); g.fillStyle = Math.abs(c) <= 10 ? '#ffef5c' : '#ff6b9d'; g.fill(); g.stroke(); } };
    for (const [k, q] of qs.entries()) {
      U.$('#stamp').innerHTML = ''; U.$('#dots').innerHTML = qs.map((_, x) => `<i class="${r.log[x]?.grade.id || (x === k ? 'now' : '')}"></i>`).join('');
      const rootPc = SJ.mod(q.trio[0].midi - U.inst().shift, 12), name = `実音${SJ.concertName(60 + rootPc)}${NAME[q.kind]}`, others = [3, 5].filter(p => p !== q.part), J = new SJ.BlendJudge();
      let volume = null, singAt = 0, used = 0, said = 0, told = false, skip = false, res = null, sounding = 0, prog = 0;
      const fade = () => { volume?.(0); volume = null; };
      const start = full => { fade(); const t = A.ctx.currentTime + .08, lead = full ? 2 : 1.3, now = performance.now(); let parts;
        if (full) { const a = ring(chord(rootPc, q.kind), t, lead), b = ring(chord(rootPc, q.kind, others), t + lead, 20); parts = [a, b]; } else parts = [ring(chord(rootPc, q.kind, others), t, 20 + lead)];
        volume = v => parts.forEach(f => f(v)); sounding = now + (full ? lead * 1000 : 0) + 450; if (!ears) { const c = chord(rootPc, q.kind, others), sr = A.ctx.sampleRate, F = new SJ.ChordFilter([c.bass, ...c.notes].flatMap(m => A.PAD.slice(1).map((_, h) => SJ.toHz(m, A.a4) * (h + 1))), sr, 4096); A.filter = b => { const t = performance.now(); if (t < sounding) return; if (t < singAt) F.learn(b); F.clean(b, Math.max(...duck.past.map(x => x[1]))); }; } singAt = now + lead * 1000 + (full ? 1100 : 0); r.hush = singAt; told = false; G.say(full ? `${name}。3つの音を聴いて` : `${name}。足りないのは第${q.part}音`); };
      start(guide); U.$('#skip').onclick = () => skip = true; U.$('#again').onclick = () => { if (performance.now() > singAt) start(true); };
      const scene = (v, done) => { G.staff(); for (const [i, n] of q.trio.entries()) if (i !== (q.part - 1) / 2) G.noteAt(n, nx, { label: false, color: GREY }); G.noteAt(q.n, nx, { under: 2.95 }); SJ.monster(g, 1, W - s * 2.4, H - s * 2.1, s * 2, { t: performance.now() / 1000, sing: true }); G.hero(hx, undefined, [nx - s * .7, G.yOf(q.n.d), done ? +(res.grade.points > 0) : prog]); meter(q, done ? res.cents : J.now); };
      await G.play(() => q.n, (dt, v) => { const now = performance.now(), t = A.ctx.currentTime, L = A.listen();
        // スピーカーのとき：聴く番に回り込みの大きさを測り、自分の番は和音を小さくする
        if (!ears) { const mine = now > singAt; if (!mine && now > sounding) duck.partner(t, L.rms); const want = mine ? duck.own(t, L.rms) : 1; volume?.(want); duck.set(t, want); A.floor = duck.floor; r.dip = want; }
        if (skip) { res = { grade: SJ.MISS, cents: null }; return true; } if (v.quiet) return false;
        if (!told) { told = true; said = 0; G.say(`${NAME[q.kind]}の第${q.part}音「${q.n.label}」を重ねて伸ばす`); } used += dt; said += dt; const j = J.push(dt, v.cents); prog = j.progress ?? 1; if (j.done) { res = j; return true; }
        if (used > 16) { res = { grade: SJ.MISS, cents: null }; return true; }
        if (said > .8 && v.cents !== null) { const c = J.now; said = 0; G.say(c === null ? (v.cents < 0 ? 'もっと高い音 ↑' : 'もっと低い音 ↓') : Math.abs(c) <= 10 ? '溶けこんでいる。そのまま' : c > 0 ? 'ほんの少し低く ↓' : 'ほんの少し高く ↑'); }
        return false; }, (t, v) => scene(v, false));
      fade(); A.floor = 0; A.filter = null; const ok = res.grade.points > 0; r.heat = Math.min(1, r.heat + res.grade.points / 8500);
      await U.settle(r, { grade: res.grade, cents: res.cents, label: `${q.n.label}(${q.part})`, pc: SJ.mod(rootPc + (q.kind === 'minor' ? 3 : 0), 12) }); U.$('#pt').textContent = r.points.toLocaleString(); U.$('#heat').style.transform = `scaleX(${r.heat})`;
      if (ok) { G.S.joy = .8; G.boom(nx, G.yOf(q.n.d), G.C1, 26); } else G.S.oops = .5; G.say(`${ok ? `${U.tell(res.cents)}。` : ''}${NAME[q.kind]}の第${q.part}音は、${where(q.off)}`);
      ring(chord(rootPc, q.kind), A.ctx.currentTime + .3, 1.5); let rest = ok ? 2.1 : 2.5; await G.play(() => q.n, dt => { r.hush = performance.now() + 60; return (rest -= dt) <= 0; }, (t, v) => scene(v, true));
    }
    A.micOff(); U.result(r, { mon: 1, win: r.heat >= .5, total: 10, key: 'blend', title: `ハモり練習（${guide ? '手本あり' : '手本なし'}）`, retry: blend, note: 'ずれは、純正律で溶けこむ高さから測っています。' });
  });

  // ---------- 音程チェック。10問のうち3問は同じ高さ
  const LEVELS = { 1: ['はっきりしたずれ', 40, 20], 2: ['合奏で気になるずれ', 20, 10], 3: ['わずかなずれ', 10, 5] }, WORD = { low: '低い', same: '同じ', high: '高い' };
  function gaps(lv, rng = Math.random) { const [, a, b] = LEVELS[lv], flat = new Set(); while (flat.size < 3) flat.add(1 + Math.floor(rng() * 9)); let n = 0; const ways = U.shuffle([1, 1, 1, -1, -1, -1, rng() < .5 ? 1 : -1]); return Array.from({ length: 10 }, (_, k) => flat.has(k) ? 0 : ways[n] * Math.round(a + (b - a) * n++ / 6)); }
  function tuneDesk(el) {
    el.innerHTML = `${U.drills()}${U.coach(5, '同じ音が2回鳴るよ。2つ目は、1つ目より高い？ 低い？ それとも同じ？')}
      <div class="levels">${Object.entries(LEVELS).map(([n, [t, a, b]]) => `<button data-tune="${n}"><em>${n}</em><span><b>${t}</b><small>${a}〜${b}セントの違い</small></span>${U.stars(U.starOf('tune-' + n))}</button>`).join('')}</div>
      <p class="sub">100セントが半音です。2つの音を重ねたとき、ずれていると「ワンワン」とうなります。</p>`;
  }
  const tune = U.guard(async lv => {
    const r = U.begin(); await A.ready(); if (r.dead) throw U.STOP; Object.assign(r, { log: [], points: 0, combo: 0, maxCombo: 0 }); U.startDuel(r, 5);
    const i = U.inst(), f = U.fifths(), t0 = SJ.tonicMidiNear(f, i.base), list = gaps(lv), up = 12 * Math.round((65 - (t0 + 4 - i.shift)) / 12); let deg = 2, best = null;
    for (const [k, gap] of list.entries()) {
      deg = SJ.arcade.step(deg, 20, -2, 7); const n = SJ.degreeNote(t0, f, deg), m = n.midi - i.shift + up, right = gap > 0 ? 'high' : gap < 0 ? 'low' : 'same', width = Math.min(720, $('#app').clientWidth - 8), B = SJ.drawQuestion(n, i.clef, f, width, { H: 130, s: 11 });
      U.frame(`${U.scoreBar(r, k, 10)}${U.duel(r)}<div class="board small"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div></div><p id="say" class="say" aria-live="polite">2つ目の音は？</p>
        <div class="opts three">${Object.entries(WORD).map(([v, t]) => `<button data-v="${v}"><b>${t}</b></button>`).join('')}</div><div class="row"><button id="again">もう一度聴く</button><button id="both">2つを重ねて聴く</button></div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll($('#app'));
      let heard = 0, pick = null; const both = (t = A.ctx.currentTime + .05) => { A.silence(); A.tone(m, t, 2, .35); A.tone(m + gap / 100, t, 2, .35); }, ask = () => { A.silence(); const t = A.ctx.currentTime + .08; A.tone(m, t, .9); A.tone(m + gap / 100, t + 1.1, .9); };
      $('#again').onclick = () => { heard++; ask(); }; $('#both').onclick = () => { heard++; both(); }; document.querySelectorAll('.opts button').forEach(b => b.onclick = () => pick ??= b); ask(); r.answer = right; r.gap = gap; while (!pick) await U.sleep(40, r);
      const ok = pick.dataset.v === right; A.silence(); r.answer = null; pick.classList.add(ok ? 'ok' : 'ng'); document.querySelector(`.opts [data-v="${right}"]`).classList.add('ok'); document.querySelectorAll('.row button').forEach(b => b.disabled = true); if (ok && gap) best = Math.min(best ?? 99, Math.abs(gap));
      await U.settle(r, { grade: ok ? SJ.GRADES[heard ? 1 : 0] : SJ.MISS, label: gap ? `${gap > 0 ? '+' : '−'}${Math.abs(gap)}` : '同じ', pc: SJ.mod(m, 12) }); $('#say').textContent = gap ? `2つ目は${Math.abs(gap)}セント${gap > 0 ? '高い' : '低い'}。重ねると、うなりが聞こえる` : '同じ高さ。重ねても、うなりがない'; both(A.ctx.currentTime + .45); await U.sleep(2500, r);
    }
    U.result(r, { mon: 5, win: r.heat >= .5, total: 10, key: 'tune-' + lv, title: `音程チェック　${LEVELS[lv][0]}`, retry: () => tune(lv), note: `${best ? `聴き分けたいちばん小さなずれは${best}セント。` : ''}1回で答えるとPERFECT、聴き直して答えるとGREATです。` });
  });

  document.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
    if (d.blend) blend(); else if (d.tune) tune(+d.tune); else if (d.just) listen(d.just).catch(x => U.toast(x.message)); else if (d.bguide !== undefined) { U.st.blendGuide = !!d.bguide; U.save(); document.querySelectorAll('[data-bguide]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#bNote').textContent = GUIDE[+U.st.blendGuide]; } });
  SJ.tuning = { blendDesk, tuneDesk, chord, asks, gaps };
})();
