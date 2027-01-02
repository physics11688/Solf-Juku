// お手本モード：楽譜を手本で鳴らす。「通して聴く」と、2小節ずつ交互に歌う「まねして歌う」。
// 速さ・小節の範囲・くり返しを選べる。今の音の名前（自分の譜面の音と実音）を大きく出す。
globalThis.SJ = globalThis.SJ || {};
(() => {
  // ---------- 小節の区切り。bars[m] = { m, rows, b0, b1 }（拍で数える）
  function measures(score, shift) {
    const at = []; let m = 0; score.items.forEach((n, i) => { at[i] = m; if (n.type === 'bar') m++; });
    const out = []; for (const x of SJ.timeline(score, shift)) { const k = at[x.i]; (out[k] ||= { m: k, rows: [], b0: x.start, b1: 0 }).rows.push(x); out[k].b1 = x.start + x.beats; }
    return { bars: out.filter(Boolean), at };
  }
  // 選んだ範囲を順番（ターン）に分ける。echo は size 小節ごとに、手本 → 自分。音のない区切りは歌う番を作らない
  function turns(bars, echo, size = 2) {
    if (!bars.length) return []; const join = q => ({ rows: q.flatMap(b => b.rows), b0: q[0].b0, b1: q.at(-1).b1 });
    if (!echo) return [{ ...join(bars), mine: false }]; const out = [];
    for (let k = 0; k < bars.length; k += size) { const t = join(bars.slice(k, k + size)); out.push({ ...t, mine: false }); if (t.rows.some(x => x.type === 'note')) out.push({ ...t, mine: true }); } return out;
  }
  const RATES = [[.5, '半分'], [.75, 'ゆっくり'], [1, 'そのまま']];
  let loop = false, echo = false; const rates = {}; // 次に開いたときも同じ設定で始める。速さは曲ごとに覚える
  function page(score) {
    const U = SJ.ui, A = SJ.audio, { $, esc } = U, shift = U.inst().shift, { bars, at } = measures(score, shift), notes = bars.flatMap(b => b.rows).filter(x => x.type === 'note');
    if (!notes.length) return U.toast('音符がありません。「音を直す」から足してください。');
    U.end(); A.micOff(); const unit = score.unit || 1, voice = SJ.VOICES[U.inst().id], horn = () => !!voice && U.st.horn !== false, low = Math.ceil(20 / unit), high = Math.floor(240 / unit);
    let bpm = SJ.clamp(Math.round(score.tempo * (rates[score.id] || 1) / unit), low, high), wait = 0;
    // 楽器の音で聴くときは楽器の実際の高さで、まねするときは声の高さで鳴らす
    const sungUp = U.voiceShift(notes.map(x => x.concert)), up = () => horn() && !echo ? 0 : sungUp, chords = SJ.harmonize(score, shift); let marks = {}, range = null, drawn, me = null, wide = 0, hush = [];
    const seg = (name, list, now) => `<div class="seg" role="radiogroup" aria-label="${name}">${list.map(([v, t]) => `<button role="radio" aria-checked="${v === now}" data-set="${v}">${t}</button>`).join('')}</div>`;
    U.frame(`<button class="back" id="dBack">‹ 楽譜に戻る</button><header class="top"><h1>お手本</h1><p class="sub">${esc(score.title)}</p></header>
      <div class="card flat"><div id="dWay">${seg('聴きかた', [[false, '通して聴く'], [true, 'まねして歌う']], echo)}</div><div id="dRate"><div class="pace"><span>速さ</span><button data-by="-1" aria-label="1遅くする">−</button><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" id="dBpm" aria-label="1分間の拍の数"><button data-by="1" aria-label="1速くする">＋</button><input type="range" id="dSlide" aria-label="速さ" min="${low}" max="${high}"></div>${seg('速さの目安', RATES, 0)}</div>
      <div class="pair"><label class="check"><input type="checkbox" id="dLoop" ${loop ? 'checked' : ''}>くり返す</label><label class="check" ${voice ? '' : 'hidden'}><input type="checkbox" id="dHorn" ${horn() ? 'checked' : ''}>楽器の音</label><label class="check"><input type="checkbox" id="dChord" ${U.st.chord ? 'checked' : ''}>和音</label></div><p class="sub" id="dRange"></p></div>
      <div class="sheet" id="sheet"></div><div class="deck"><div class="now"><b id="dNow"></b><small id="say" aria-live="polite"></small></div><button class="go" id="dGo">始める</button></div>`, 'scorepage demo');
    const inside = m => !range || m >= range[0] && m <= range[1];
    const draw = () => { wide = $('#app').clientWidth; drawn = SJ.drawScore(score, Math.min(720, wide - 8), { marks }); $('#sheet').innerHTML = drawn.svg;
      $('#sheet').querySelectorAll('.hit').forEach(h => { const m = at[+h.dataset.i]; if (range && inside(m)) h.classList.add('in'); h.onclick = () => choose(m); });
      $('#dRange').innerHTML = range ? `${range[0] + 1}${range[1] > range[0] ? `〜${range[1] + 1}` : ''}小節目だけ。<button class="link" id="dAll">全部に戻す</button>` : '楽譜の小節を押すと、そこだけ練習できます。'; if (range) $('#dAll').onclick = () => { range = null; again(); }; };
    // 1回目に押した小節が始まり、その後ろを押すとそこまで広がる
    const choose = m => { range = range && range[0] === range[1] && m > range[0] ? [range[0], m] : [m, m]; if (!bars.some(b => inside(b.m))) range = null; again(); };
    const stop = () => { clearTimeout(wait); if (me) { U.end(); A.micOff(); me = null; } if (!$('#dGo')) return; $('#dGo').textContent = '始める'; $('#dGo').classList.remove('on'); $('#dNow').textContent = ''; $('#say').textContent = ''; for (const k of ['x1', 'x2']) $('#cursor')?.setAttribute(k, -9); };
    // 鳴っている途中でも、その場で和音だけを消したり戻したりできる
    $('#dChord').onchange = e => { U.st.chord = e.target.checked; U.save(); hush.forEach(v => v(+U.st.chord)); };
    const again = () => { const on = !!me; stop(); marks = {}; draw(); if (on) start(); };
    const start = U.guard(async () => {
      const r = me = U.begin(), list = turns(bars.filter(b => inside(b.m)), echo), u = 60 / (bpm * unit), high8 = up(); marks = {}; draw(); $('#dGo').textContent = '止める'; $('#dGo').classList.add('on'); r.target = null; r.demo = true;
      try { await (echo ? A.mic(!U.st.ears) : A.ready()); } catch (e) { if (me === r) stop(); throw e; } if (r.dead) throw U.STOP;
      let play = null; if (horn()) try { play = await A.horn(U.inst().id); } catch { if (!r.dead) U.toast('楽器の音を読み込めませんでした。電子音で鳴らします。'); } if (r.dead) throw U.STOP; r.horn = !!play;
      // 4つ数えてから始め、あとは少し先のターンだけを予約していく
      let zero = A.ctx.currentTime + .15 + 4 * u, next = 0, frames = [], shown = null; const live = []; for (let b = 0; b < 4; b++) A.wood(zero - (4 - b) * u, b === 0);
      const add = () => { const t = list[next % list.length], len = (t.b1 - t.b0) * u, q = { ...t, zero, end: zero + len, rows: t.rows.map(x => ({ ...x, concert: x.concert === undefined ? undefined : x.concert + high8, t0: (x.start - t.b0) * u, t1: (x.start - t.b0 + x.beats) * u })) }; live.push(q);
        if (t.mine) for (let b = 0; b < t.b1 - t.b0 - .01; b++) A.wood(zero + b * u, b === 0);
        else { for (const x of q.rows) if (x.type === 'note') play ? play(x.concert, zero + x.t0, (x.t1 - x.t0) * .96, 1.3) : A.tone(x.concert, zero + x.t0, (x.t1 - x.t0) * .94); { const cs = chords.filter(c => c.b1 > t.b0 && c.b0 < t.b1).map(c => ({ ...c, t0: (Math.max(c.b0, t.b0) - t.b0) * u, t1: (Math.min(c.b1, t.b1) - t.b0) * u })); if (cs.length) { const v = A.chords(cs, zero, A.CHORD); if (!U.st.chord) v(0); hush = [...hush.slice(-3), v]; } } }
        zero = q.end; if (++next % list.length === 0 && loop && !echo) zero += u; };
      const judge = q => { for (const x of SJ.scorePerformance(q.rows, frames.map(f => ({ ...f, t: f.t - q.zero })), { onset: .35, onsetMax: .3, late: SJ.LATE })) { marks[x.i] = x.grade.id; r.sung = (r.sung || 0) + 1; } frames = frames.slice(-20); draw(); };
      add(); await new Promise((ok, no) => { const tick = () => { if (r.dead) return no(U.STOP); const now = A.heard();
        if (A.ctx.currentTime > zero - .5 && (loop || next < list.length)) add();
        if (echo) { const L = A.listen(); frames.push({ t: L.t - (A.ctx.currentTime - now) - .02, midi: L.midi }); if (frames.length > 3000) frames.splice(0, 1000); }
        while (live.length && now > live[0].end + (live[0].mine ? SJ.LATE + .02 : 0)) { const q = live.shift(); if (q.mine) judge(q); if (!q.mine && !echo) r.rounds = (r.rounds || 0) + 1; }
        const q = live.find(x => now >= x.zero && now < x.end), t = q ? now - q.zero : 0, k = q ? q.rows.findIndex(x => t >= x.t0 && t < x.t1) : -1, x = k >= 0 ? q.rows[k] : null, note = x?.type === 'note'; r.target = q?.mine && note ? x.concert : null; r.mine = !!q?.mine;
        if (x) { const p = drawn.pos[x.i], y = q.rows[k + 1] && drawn.pos[q.rows[k + 1].i], to = y && y.top === p.top ? y.x : p.x + 14, cx = p.x + (to - p.x) * (t - x.t0) / (x.t1 - x.t0), c = $('#cursor'); for (const [a, v] of [['x1', cx], ['x2', cx], ['y1', p.top + 6], ['y2', p.bottom - 6]]) c.setAttribute(a, v);
          const id = next + ':' + k + q.mine; if (shown !== id) { shown = id; const n = note ? SJ.concertName(x.concert) : ''; $('#dNow').innerHTML = note ? `${x.label}<small>${shift % 12 ? `実音 ${n}（${SJ.concertRead(n) || n}）` : ''}</small>` : '休み'; const b = $('#sheet').getBoundingClientRect(), top = b.top + p.top; if (top < 0 || b.top + p.bottom > $('.deck').getBoundingClientRect().top) window.scrollBy({ top: top - 60, behavior: 'smooth' }); }
          const f = frames.at(-1); $('#say').textContent = !echo ? '' : !q.mine ? 'お手本を聴く' : note && f?.midi != null ? `あなたの番　${U.tell(SJ.centsFrom(x.concert, f.midi))}` : 'あなたの番'; }
        else if (now < (live[0]?.zero ?? 0) && !shown) $('#say').textContent = `${Math.min(4, Math.max(1, 5 - Math.ceil((live[0].zero - now) / u)))}`;
        !live.length && next >= list.length && !loop && now > zero + .3 ? ok() : requestAnimationFrame(tick); }; tick(); }); if (me !== r) return; stop();
      if (echo) { const all = Object.values(marks), good = all.filter(x => x !== 'miss').length; $('#say').textContent = `${all.length}音のうち${good}音が合いました`; }
    });
    $('#dGo').onclick = () => me ? stop() : start(); $('#dBack').onclick = () => { stop(); SJ.scorePage(score); };
    const pick = (box, set) => $(box).querySelectorAll('.seg button').forEach(b => b.onclick = () => set(b));
    pick('#dWay', b => { $('#dWay').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b)); echo = b.dataset.set === 'true'; again(); });
    // 速さ：数字・＋−（長押しで続けて）・スライダー・目安。鳴っている間に変えたら、決まってから頭に戻って鳴らし直す
    const of = k => SJ.clamp(Math.round(score.tempo * k / unit), low, high), face = typing => { if (!typing) $('#dBpm').value = bpm; $('#dSlide').value = bpm; $('#dRate').querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-checked', of(+b.dataset.set) === bpm)); };
    const pace = (v, typing) => { v = SJ.clamp(Math.round(v), low, high); if (v !== bpm) { bpm = v; rates[score.id] = bpm * unit / score.tempo; clearTimeout(wait); if (me) wait = setTimeout(again, 500); } face(typing); };
    pick('#dRate', b => pace(of(+b.dataset.set))); $('#dSlide').oninput = e => pace(+e.target.value);
    $('#dBpm').oninput = e => { const v = +e.target.value; if (v >= low && v <= high) pace(v, true); }; $('#dBpm').onchange = e => pace(+e.target.value || bpm); $('#dBpm').onfocus = e => e.target.select();
    $('#dRate').querySelectorAll('[data-by]').forEach(b => U.hold(b, () => pace(bpm + +b.dataset.by)));
    $('#dLoop').onchange = e => loop = e.target.checked; $('#dHorn').onchange = e => { U.st.horn = e.target.checked; U.save(); again(); }; face();
    if (horn()) fetch(`assets/tones/${voice[0]}.mp3`).catch(() => {}); // 始める前に取っておく
    draw(); const own = $('#sheet'), fit = () => { if (!own.isConnected) return removeEventListener('resize', fit); if ($('#app').clientWidth !== wide) draw(); }; addEventListener('resize', fit);
  }
  SJ.demo = { page, measures, turns };
})();
