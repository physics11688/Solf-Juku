// 合奏の音程：ハモり練習（純正律の三和音に、足りない1音を重ねる。クイズと、自分で選ぶ「自由に合わせる」）と、音程チェック（2つの音のずれを聴き分ける）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, $ = U.$, NAME = { major: 'メジャー', minor: 'マイナー' }, GREY = '#cfc6dd';
  // 第3音・第5音が、平均律（チューナーの真ん中）からどれだけずれるか
  const where = c => Math.abs(c) < 5 ? '平均律とほぼ同じ高さ' : `平均律より${Math.round(Math.abs(c))}セント${c > 0 ? '高い' : '低い'}所`;
  // 三和音の音の高さ（実音）。根音は48〜59に置く。parts は鳴らす音（1＝根音）、pure=false なら平均律
  const chord = (root, kind, parts = [1, 3, 5], pure = true) => { const b = 48 + SJ.mod(root, 12), [bass, ...notes] = parts.map(p => { const [n, c] = p === 1 ? [0, 0] : SJ.TRIAD[kind][p]; return b + n + (pure ? c / 100 : 0); }); return { bass, notes }; };
  const band = () => U.st.strict ? 10 : 20; // 合っていると認める幅
  const level = () => `<h3>合格の幅</h3><div class="seg" role="radiogroup" aria-label="合格の幅">${[['', 'ふつう（±20セント）'], ['1', '上級（±10セント）']].map(([v, t]) => `<button role="radio" aria-checked="${!!U.st.strict === !!v}" data-strict="${v}">${t}</button>`).join('')}</div>`;
  const rest = part => [1, 3, 5].filter(p => p !== part);
  const ring = (c, t, dur, vol = .3) => A.chords([{ ...c, t0: 0, t1: dur }], t, vol);

  // 自分の音だけ抜けた和音を鳴らし続ける。full＝先に、3つの音の和音と、自分が出す音だけを順に聴かせる。
  // スピーカーのときは、聴く番に回り込みの大きさと和音の倍音を覚え、自分の番はその分をマイクの音から引いて、和音も小さくする
  function backing(ears) {
    const duck = new SJ.Duck(); let volume = null, sounding = 0, singAt = 0, from = 0, whole = false;
    const X = { dip: 1, get singAt() { return singAt; },
      // いま何を鳴らしているか
      phase(now = performance.now()) { return now >= singAt ? 'sing' : !whole ? 'ready' : now < from + 1700 ? 'chord' : now < from + 2900 ? 'solo' : 'ready'; },
      stop() { volume?.(0); volume = null; A.floor = 0; A.filter = null; },
      start(root, kind, part, full, dur = 20) { X.stop(); const t = A.ctx.currentTime + .08, lead = full ? 2.9 : 1.3, now = performance.now(), c = chord(root, kind, rest(part)), parts = full ? [ring(chord(root, kind), t, 1.7), ring(chord(root, kind, [part]), t + 1.7, 1.15, .42), ring(c, t + lead, dur)] : [ring(c, t, dur + lead)];
        from = now + 80; whole = full; volume = v => parts.forEach(f => f(v)); sounding = now + (full ? lead * 1000 : 0) + 450; singAt = now + lead * 1000 + (full ? 1100 : 0);
        if (!ears) { const F = new SJ.ChordFilter([c.bass, ...c.notes].flatMap(m => A.PAD.slice(1).map((_, h) => SJ.toHz(m, A.a4) * (h + 1))), A.ctx.sampleRate, 4096); A.filter = b => { const t = performance.now(); if (t < sounding) return; if (t < singAt) F.learn(b); F.clean(b, Math.max(...duck.past.map(x => x[1]))); }; } return singAt; },
      tick() { if (ears || !volume) return; const now = performance.now(), t = A.ctx.currentTime, rms = A.listen().rms, mine = now > singAt; if (!mine && now > sounding) duck.partner(t, rms); const want = mine ? duck.own(t, rms) : 1; volume(want); duck.set(t, want); A.floor = duck.floor; X.dip = want; } };
    return X;
  }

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
      <button class="go" data-blend="1">クイズを始める</button><div class="center">${U.stars(U.starOf('blend'))}</div><button class="wide" data-free="1">自由に合わせる<small>ルートと和音を自分で選ぶ。好きなだけ鳴らせる</small></button>
      <h3>クイズの手本</h3><div class="seg" role="radiogroup" aria-label="手本">${[[1, '手本あり'], ['', '手本なし']].map(([v, t]) => `<button role="radio" aria-checked="${guide === !!v}" data-bguide="${v}">${t}</button>`).join('')}</div><p class="sub" id="bNote">${GUIDE[+guide]}</p>
      ${level()}${U.earsPick()}
      <h3>溶けこむ高さ（純正律）</h3><div class="just">${SAMPLES.map(([kind, part, name]) => `<div><p><b>${name}</b><small>${where(SJ.TRIAD[kind][part][1])}</small></p><button data-just="${kind}-${part}-0">平均律</button><button data-just="${kind}-${part}-1">純正律</button></div>`).join('')}</div><p class="sub">聴き比べると、純正律のほうが「ワンワン」といううなりが少なく、澄んで聞こえます。平均律は、チューナーの真ん中の高さです。</p>`;
  }
  const GUIDE = ['2つの音だけが鳴る。足りない音を自分で考えて出す', '3つの音の和音と、自分が出す音を先に聴く。そのあと、自分の音だけ抜けた和音に重ねる'];
  const listen = async id => { const [kind, part, pure] = id.split('-'); await A.ready(); A.silence(); ring(chord(10, kind, +part === 3 ? [1, 3, 5] : [1, 5], pure === '1'), A.ctx.currentTime + .05, 3.2, .34); };

  const blend = U.guard(async () => {
    const G = await SJ.arcade.begin('blend', 0, { tall: .51, gm: { name: 'ハモり練習', mon: 1 }, midis: [-2, 0, 2, 4, 6].map(d => SJ.degreeNote(SJ.tonicMidiNear(U.fifths(), U.inst().base), U.fifths(), d).midi), hud: '<div class="hud"><button class="quit" data-go="home">やめる</button><div class="dots" id="dots"></div><b id="pt" class="pt">0</b></div><div class="heat wide"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div>' }), { r, g, W, H, s, hx, nx } = G, qs = asks(G.note), ears = !!U.st.ears, guide = U.st.blendGuide !== false, back = backing(ears);
    r.heat = 0; U.$('#more').innerHTML = '<button id="again">もう一度聴く</button><button id="skip">飛ばす</button>';
    // 上の目盛り：緑が溶けこむ高さ、細い線がチューナーの真ん中
    const meter = (q, c) => { const x0 = W * .1, w = W * .8, y = s * 1.1, h = s * 1.05, X = v => x0 + w * (.5 + SJ.clamp(v, -50, 50) / 100); g.fillStyle = '#fff'; g.strokeStyle = SJ.INK; g.lineWidth = 3; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.fill(); g.stroke(); g.fillStyle = '#7fe36a'; g.fillRect(X(-band()), y + 2, X(band()) - X(-band()), h - 4);
      g.textAlign = 'center'; g.fillStyle = SJ.INK; g.font = `${s * .8}px "SJ Hand",sans-serif`; if (Math.abs(q.off) > 5) { const x = X(-q.off); g.fillRect(x - 1, y - 3, 2, h + 6); g.fillText('平均律', x + (q.off < 0 ? s * 1.3 : -s * 1.3), y + h + s); } g.fillText('低い', x0 + s * 1.5, y + h * .75); g.fillText('高い', x0 + w - s * 1.5, y + h * .75);
      if (c !== null) { g.beginPath(); g.arc(X(c), y + h / 2, h * .62, 0, Math.PI * 2); g.fillStyle = Math.abs(c) <= band() ? '#ffef5c' : '#ff6b9d'; g.fill(); g.stroke(); } };
    for (const [k, q] of qs.entries()) {
      U.$('#stamp').innerHTML = ''; U.$('#dots').innerHTML = qs.map((_, x) => `<i class="${r.log[x]?.grade.id || (x === k ? 'now' : '')}"></i>`).join('');
      const rootPc = SJ.mod(q.trio[0].midi - U.inst().shift, 12), name = `実音${SJ.concertName(60 + rootPc)}${NAME[q.kind]}`, J = new SJ.BlendJudge(band());
      let used = 0, said = 0, told = false, skip = false, res = null, prog = 0;
      const start = full => { r.hush = back.start(rootPc, q.kind, q.part, full); told = false; G.say(full ? `${name}。3つの音を聴いて` : `${name}。足りないのは第${q.part}音`); };
      start(guide); U.$('#skip').onclick = () => skip = true; U.$('#again').onclick = () => { if (performance.now() > back.singAt) start(true); };
      const scene = (v, done) => { G.staff(); for (const [i, n] of q.trio.entries()) if (i !== (q.part - 1) / 2) G.noteAt(n, nx, { label: false, color: GREY }); G.noteAt(q.n, nx, { under: 2.95 }); SJ.monster(g, 1, W - s * 2.4, H - s * 2.1, s * 2, { t: performance.now() / 1000, sing: true }); G.hero(hx, undefined, [nx - s * .7, G.yOf(q.n.d), done ? +(res.grade.points > 0) : prog]); meter(q, done ? res.cents : J.now); };
      await G.play(() => q.n, (dt, v) => { back.tick(); r.dip = back.dip;
        if (skip) { res = { grade: SJ.MISS, cents: null }; return true; } if (v.quiet) { if (back.phase() === 'solo') G.say(`自分が出すのは、この音「${q.n.label}」`); else if (used === 0 && guide && back.phase() === 'ready') G.say('準備…'); return false; }
        if (!told) { told = true; said = 0; G.say(`${NAME[q.kind]}の第${q.part}音「${q.n.label}」を重ねて伸ばす`); } used += dt; said += dt; const j = J.push(dt, v.cents); prog = j.progress ?? 1; if (j.done) { res = j; return true; }
        if (used > 20) { res = { grade: SJ.MISS, cents: null }; return true; }
        if (said > .8 && v.cents !== null) { const c = J.now; said = 0; G.say(c === null ? (v.cents < 0 ? 'もっと高い音 ↑' : 'もっと低い音 ↓') : Math.abs(c) <= band() ? 'いい感じ。そのまま伸ばす' : c > 0 ? 'ほんの少し低く ↓' : 'ほんの少し高く ↑'); }
        return false; }, (t, v) => scene(v, false));
      back.stop(); const ok = res.grade.points > 0; r.heat = Math.min(1, r.heat + res.grade.points / 8500);
      await U.settle(r, { grade: res.grade, cents: res.cents, label: `${q.n.label}(${q.part})`, pc: SJ.mod(rootPc + (q.kind === 'minor' ? 3 : 0), 12) }); U.$('#pt').textContent = r.points.toLocaleString(); U.$('#heat').style.transform = `scaleX(${r.heat})`;
      if (ok) { G.S.joy = .8; G.boom(nx, G.yOf(q.n.d), G.C1, 26); } else G.S.oops = .5; G.say(`${ok ? `${U.tell(res.cents)}。` : ''}${NAME[q.kind]}の第${q.part}音は、${where(q.off)}`);
      ring(chord(rootPc, q.kind), A.ctx.currentTime + .3, 1.5); let rest = ok ? 2.1 : 2.5; await G.play(() => q.n, dt => { r.hush = performance.now() + 60; return (rest -= dt) <= 0; }, (t, v) => scene(v, true));
    }
    A.micOff(); U.result(r, { mon: 1, win: r.heat >= .5, total: 10, key: 'blend', title: `ハモり練習（${guide ? '手本あり' : '手本なし'}・${U.st.strict ? '上級' : 'ふつう'}）`, retry: blend, note: 'ずれは、純正律で溶けこむ高さから測っています。' });
  });

  // ---------- 自由に合わせる：ルート・和音・自分の担当を選び、鳴らしたまま合わせる
  // 楽譜の音の綴り：変化記号がいちばん少なく、どの音も♯♭1つまでになる書きかたを選ぶ
  function spellTriad(root, kind) {
    const all = []; for (let d = 0; d < 63; d++) { const alter = root - SJ.midiOf(d, 0); if (Math.abs(alter) > 1) continue; const t = [[0, 0], [2, kind === 'major' ? 4 : 3], [4, 7]].map(([s, n]) => ({ d: d + s, midi: root + n, alter: root + n - SJ.midiOf(d + s, 0) })); if (t.every(n => Math.abs(n.alter) <= 1)) all.push(t); }
    const cost = t => t.reduce((s, n) => s + Math.abs(n.alter), 0) + (new Set(t.map(n => Math.sign(n.alter)).filter(Boolean)).size > 1 ? 2 : 0); return all.reduce((a, b) => cost(b) < cost(a) ? b : a);
  }
  const PART = { 1: 'ルート', 3: '第3音', 5: '第5音' };
  function free() {
    U.end(); A.micOff(); const i = U.inst(), home = SJ.mod(i.base - i.shift, 12), c = { root: home, kind: 'major', part: 3, ...U.st.free }; let r = null, back = null, J, held = 0, best = 0, last = 0, width, shown = '';
    const trio = () => { let m = c.root + i.shift; m += 12 * Math.round((i.base + 2 - m) / 12); return spellTriad(m, c.kind); }, off = () => c.part === 1 ? 0 : SJ.TRIAD[c.kind][c.part][1], mine = () => trio()[(c.part - 1) / 2];
    U.frame(`<div class="head"><button class="back" data-tab="blend">‹ 戻る</button><h2 class="title">自由に合わせる</h2></div><div class="board small" id="fNote"></div>
      <div class="tuner" id="tuner"><span>低い</span><i class="zone"></i><i class="et" id="fEt"><small>平均律</small></i><i class="dot" id="fDot" hidden></i><span>高い</span></div><p id="say" class="say" aria-live="polite"></p>
      <div class="row main"><button class="go" id="fGo"></button><button id="fAll">手本を聴く</button></div>
      <h3>ルート<small>（上は実音、下は自分の楽譜の音）</small></h3><div class="roots" role="radiogroup" aria-label="ルート"></div>
      <div class="seg kind" role="radiogroup" aria-label="和音">${Object.entries(NAME).map(([k, t]) => `<button role="radio" data-set="kind:${k}">${t}</button>`).join('')}</div>
      <h3>自分が出す音</h3><div class="seg parts" role="radiogroup" aria-label="自分が出す音"></div>${level()}${U.earsPick()}`, 'free');
    const say = t => { if (t !== shown) $('#say').textContent = shown = t; }, on = () => !!r && !r.dead;
    const draw = () => { const t = trio(), n = mine(), f = SJ.askKey(); width = 150; const B = SJ.drawQuestion(n, i.clef, f, width, { H: 112, s: 10 }); $('#fNote').innerHTML = `<svg viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div class="mine"><small>自分が出す音</small><b>${SJ.solfa(n)}</b><small>実音${SJ.concertName(60 + c.root)}${NAME[c.kind]}の${PART[c.part]}</small></div>`;
      $('.roots').innerHTML = Array.from({ length: 12 }, (_, k) => SJ.mod(home + k, 12)).map(p => `<button role="radio" aria-checked="${p === c.root}" data-set="root:${p}"><b>${SJ.concertName(60 + p)}</b><small>${SJ.solfa(SJ.spell(60 + p + i.shift, SJ.reader.steps ? -3 : -1))}</small></button>`).join('');
      $('.parts').innerHTML = [1, 3, 5].map((p, k) => `<button role="radio" data-set="part:${p}">${PART[p]}<small>${SJ.solfa(t[k])}</small></button>`).join(''); document.querySelectorAll('[data-set]').forEach(b => { const [k, v] = b.dataset.set.split(':'); b.setAttribute('aria-checked', String(c[k]) === v); b.onclick = () => { c[k] = k === 'kind' ? v : +v; U.st.free = { ...c }; U.save(); draw(); if (on()) again(false); }; });
      $('.tuner .zone').style.cssText = `left:${50 - band()}%;width:${band() * 2}%`; $('#fEt').hidden = Math.abs(off()) < 5; $('#fEt').style.left = `${50 - off()}%`; $('#fGo').textContent = on() ? '止める' : '鳴らす'; if (!on()) { $('#fDot').hidden = true; say(c.part === 1 ? '鳴らして、ルートを重ねる' : `${NAME[c.kind]}の${PART[c.part]}は、${where(off())}`); } };
    // 和音は10分まで鳴らし続ける。3分間声がなければ止める
    const again = full => { A.silence(); J = new SJ.BlendJudge(band()); held = 0; last = performance.now(); r.hush = back.start(c.root, c.kind, c.part, full, 600); };
    const stop = () => { if (r) U.end(); r = null; back?.stop(); back = null; A.micOff(); if ($('#fGo')) draw(); };
    const go = U.guard(async () => {
      const me = r = U.begin(); best = 0; await A.mic(!U.st.ears); if (me.dead) throw U.STOP; back = backing(!!U.st.ears); again(true); draw(); let at = performance.now();
      const loop = () => { if (me.dead || !$('#fGo')) { if (r === me) stop(); return; } const now = performance.now(), dt = Math.min(.05, (now - at) / 1000); at = now; back.tick(); const quiet = now < me.hush, L = A.listen(), goal = 60 + c.root + (c.part === 1 ? 0 : SJ.TRIAD[c.kind][c.part][0]) + off() / 100; me.target = quiet ? null : goal; me.mute = +quiet;
        if (quiet) { $('#fDot').hidden = true; say({ chord: '3つの音の和音を聴いて', solo: `自分が出すのは、この音「${SJ.solfa(mine())}」` }[back.phase()] || '自分の音を重ねる準備'); } else { const raw = L.midi === null ? null : SJ.centsFrom(goal, L.midi); J.push(dt, raw); const v = J.now; me.cents = v; if (raw !== null) last = now; $('#fDot').hidden = v === null;
          if (v !== null) { $('#fDot').style.left = `${50 + v}%`; const ok = Math.abs(v) <= band(); $('#fDot').classList.toggle('ok', ok); held = ok ? held + dt : 0; best = Math.max(best, held); me.best = best; say(ok ? `${Math.abs(v) <= 10 ? '溶けこんでいる' : `合っている（あと少し${v > 0 ? '低く' : '高く'}）`}　${held.toFixed(1)}秒` : `${Math.round(Math.abs(v))}セント${v > 0 ? '高い ↓' : '低い ↑'}`); }
          else { held = 0; say(raw === null ? `${SJ.solfa(mine())}を重ねて伸ばす` : raw < 0 ? 'もっと高い音 ↑' : 'もっと低い音 ↓'); } }
        if (now - last > 180000) return stop(); requestAnimationFrame(loop); }; loop();
    });
    draw(); $('#fGo').onclick = () => on() ? stop() : go(); $('#fAll').onclick = U.guard(async () => { if (on()) return again(true); await A.ready(); A.silence(); const t = A.ctx.currentTime + .05; ring(chord(c.root, c.kind), t, 1.7); ring(chord(c.root, c.kind, [c.part]), t + 1.7, 1.6, .42); }); document.querySelectorAll('[data-ears]').forEach(b => b.addEventListener('click', () => { if (on()) stop(); })); document.querySelectorAll('[data-strict]').forEach(b => b.addEventListener('click', () => setTimeout(draw)));
  }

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
    if (d.blend) blend(); else if (d.free) free(); else if (d.tune) tune(+d.tune); else if (d.just) listen(d.just).catch(x => U.toast(x.message)); else if (d.strict !== undefined) { U.st.strict = !!d.strict; U.save(); document.querySelectorAll('[data-strict]').forEach(x => x.setAttribute('aria-checked', x === b)); } else if (d.bguide !== undefined) { U.st.blendGuide = !!d.bguide; U.save(); document.querySelectorAll('[data-bguide]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#bNote').textContent = GUIDE[+U.st.blendGuide]; } });
  SJ.tuning = { blendDesk, tuneDesk, chord, asks, gaps, spellTriad };
})();
