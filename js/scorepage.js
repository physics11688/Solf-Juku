// 楽譜：内蔵の曲、写真の読み取り、修正、手本再生、通して歌って採点。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, { $, esc } = U;
  let worker = null, jobs = new Map(), seq = 0;
  function omr(msg, transfer) { if (!worker) { worker = new Worker('js/omr.js'); worker.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); data.error ? j.no(Error(data.error)) : j.ok(data); }; worker.onerror = () => { for (const j of jobs.values()) j.no(Error('read')); jobs.clear(); worker = null; }; } return new Promise((ok, no) => { const id = ++seq; jobs.set(id, { ok, no }); worker.postMessage({ ...msg, id }, transfer || []); }); }
  const keyOpts = v => [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${k ? (k > 0 ? '♯' : '♭') + Math.abs(k) + 'つ' : 'なし'}</option>`).join('');

  SJ.scoreDesk = el => {
    const s = U.st.scores;
    el.innerHTML = `<h2 class="title">楽譜</h2><p class="lead">曲を選ぶと、手本を聴いたり、歌って採点したりできます。</p>
      <label class="go file">楽譜の写真を読み取る<input type="file" accept="image/*" id="photo"></label><p class="sub center">印刷された、1声部の五線譜に対応。写真は端末の中だけで処理し、どこにも送りません。</p>
      ${s.length ? `<h2>読み取った楽譜</h2><ul class="songs">${s.map((x, i) => `<li><button data-mine="${i}"><b>${esc(x.title)}</b><small>${x.items.filter(n => n.type === 'note').length}音</small></button></li>`).join('')}</ul>` : ''}
      <h2>収録曲</h2><ul class="songs">${SJ.SONGS.map(x => `<li><button data-song="${x.id}"><b>${x.title}</b>${U.st.best['song-' + x.id] ? `<span class="best r${U.st.best['song-' + x.id].rank}">${U.st.best['song-' + x.id].rank}</span>` : ''}</button></li>`).join('')}</ul>`;
    el.querySelectorAll('[data-song]').forEach(b => b.onclick = () => page(SJ.songScore(b.dataset.song, U.inst(), U.fifths())));
    el.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => page(mine(+b.dataset.mine)));
    $('#photo').onchange = e => { const f = e.target.files[0]; if (f) load(f); };
  };

  // ---------- 写真の読み取り
  const load = U.guard(async file => {
    U.end(); U.frame('<header class="top"><h1>読み取り中</h1></header><p class="say">五線を探しています…</p>');
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { U.home('score'); throw Error('この画像は開けませんでした。JPEGかPNGの写真を選んでください。'); }
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const d = x.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h); for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    const opt = { clef: U.inst().clef, fifths: 0 }; let res;
    try { res = await omr({ gray, w, h, opt }, [gray.buffer]); } catch (e) { U.home('score'); throw Error(e.message === 'staff' ? '五線が見つかりませんでした。楽譜の正面から、明るい場所で大きく写してください。' : '読み取り中に問題が起きました。別の写真で試してください。'); }
    review(res, opt);
  });
  function review(res, opt) {
    const { gray, w, h } = res.image; let R = res.result, use = R.staves.map(() => true), src = U.inst().id; const pace = { tempo: 80, unit: 1 };
    U.frame(`<header class="top"><h1>読み取りの確認</h1></header><div class="card"><p class="lead" id="found"></p>
      <div class="two"><label>音部記号<select id="oClef"><option value="treble">ト音記号</option><option value="bass">ヘ音記号</option></select></label><label>調号<select id="oKey">${keyOpts(0)}</select></label></div>
      <label>どの楽器の楽譜？<select id="oInst">${SJ.INSTRUMENTS.map(i => `<option value="${i.id}" ${i.id === src ? 'selected' : ''}>${i.name}${i.id === src ? '（自分）' : ''}</option>`).join('')}</select></label><p class="sub" id="conv"></p>
      <div class="photo"><canvas id="pic" width="${w}" height="${h}"></canvas></div><p class="sub">青い印が読み取った音、黄色が休符です。写真の段を押すと、その段を使う・使わないを切り替えます。</p>
      ${tempoBox(pace)}
      <button class="go" id="oOk">この内容で楽譜にする</button><div class="row"><button data-go="home">やめる</button></div></div>`);
    const base = document.createElement('canvas'); base.width = w; base.height = h; const bx = base.getContext('2d'), im = bx.createImageData(w, h); for (let i = 0; i < gray.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = gray[i]; im.data[i * 4 + 3] = 255; } bx.putImageData(im, 0, 0);
    const draw = () => { const c = $('#pic').getContext('2d'); c.drawImage(base, 0, 0); const sp = R.space; R.staves.forEach((s, i) => { const b = s.box; c.lineWidth = Math.max(2, sp * .15); c.strokeStyle = use[i] ? '#1f7a5c' : '#999'; c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); if (!use[i]) { c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); return; }
      for (const n of s.items) if (n.img) { c.beginPath(); c.arc(n.img.x, n.img.y, sp * .75, 0, 7); c.fillStyle = n.type === 'rest' ? 'rgba(240,190,20,.55)' : 'rgba(20,120,230,.5)'; c.fill(); } });
      const n = R.staves.filter((_, i) => use[i]).flatMap(s => s.items).filter(x => x.type === 'note').length; $('#found').textContent = `${R.staves.length}段、${n}音を読み取りました。音部記号と調号を楽譜に合わせてください。`; $('#oOk').disabled = !n; };
    const conv = () => { const a = SJ.instrument($('#oInst').value), b = U.inst(); $('#conv').textContent = a.id === b.id ? '' : a.shift === b.shift && a.clef === b.clef ? '移調は不要です。' : `${b.name}用に書き換えます。`; };
    let turn = 0; const again = U.guard(async () => { const me = ++turn; $('#oOk').disabled = true; opt = { clef: $('#oClef').value, fifths: +$('#oKey').value }; const r = await omr({ opt }).catch(() => { throw Error('読み直しに失敗しました。写真を選び直してください。'); }); if (me !== turn || !$('#pic')) return; R = r.result; draw(); });
    $('#oClef').value = opt.clef; $('#oClef').onchange = $('#oKey').onchange = again; $('#oInst').onchange = () => { $('#oClef').value = SJ.instrument($('#oInst').value).clef; conv(); again(); };
    $('#pic').onclick = e => { const b = $('#pic').getBoundingClientRect(), y = (e.clientY - b.top) * h / b.height, i = R.staves.findIndex(s => y >= s.box.y0 && y <= s.box.y1); if (i >= 0) { use[i] = !use[i]; draw(); } };
    bindTempo(pace);
    $('#oOk').onclick = () => { const items = R.staves.filter((_, i) => use[i]).flatMap(s => s.items.at(-1)?.type === 'bar' ? s.items : [...s.items, { type: 'bar' }]).map(n => n.type === 'bar' ? { type: 'bar' } : n.type === 'rest' ? { type: 'rest', dur: n.dur, dot: !!n.dot } : { type: 'note', d: n.d, acc: n.acc, dur: n.dur, dot: !!n.dot });
      let s = { id: 'm' + Date.now(), title: `写真の楽譜 ${new Date().getMonth() + 1}/${new Date().getDate()}`, tempo: pace.tempo, unit: pace.unit, clef: opt.clef, fifths: opt.fifths, items }; s = convert(s, SJ.instrument($('#oInst').value), U.inst()); s.inst = U.inst().id;
      U.st.scores.unshift(s); if (!U.save()) { U.st.scores.shift(); U.toast('端末の保存場所がいっぱいです。古い楽譜を消してください。'); return; } page(s, true); };
    draw();
  }
  // 他の楽器の楽譜を自分用に。読みやすいよう、オクターブは五線の中へ寄せる。
  function convert(s, from, to) {
    if (from.shift === to.shift && s.clef === to.clef) return s; let r = SJ.transposeScore(s, to.shift - from.shift, to.steps - from.steps); const ds = r.items.filter(n => n.type === 'note').map(n => n.d); if (!ds.length) return { ...r, clef: to.clef };
    const mid = to.clef === 'bass' ? 22 : 34, o = 7 * Math.round((mid - ds.reduce((a, b) => a + b, 0) / ds.length) / 7); return { ...r, clef: to.clef, items: r.items.map(n => n.type === 'note' ? { ...n, d: n.d + o } : n) };
  }

  // 保存した楽譜は、必ずいまの楽器の移調譜にして開く（取り込んだあとに楽器を変えた場合も）。
  function mine(k) {
    const s = U.st.scores[k], to = U.inst(); if (s.inst && s.inst !== to.id) { U.st.scores[k] = { ...convert(s, SJ.instrument(s.inst), to), inst: to.id }; U.save(); } else s.inst = to.id;
    return U.st.scores[k];
  }

  // ---------- 楽譜のページ
  // ---------- 速さ。楽譜の「♩=92」をそのまま入れる。分からなければ、たたいた間隔から決める
  // score.tempo は四分音符で数えた速さ、score.unit は何の音符で数えるか（1＝四分、1.5＝付点四分、2＝二分）
  const UNITS = [[1, '四分音符'], [1.5, '付点四分'], [2, '二分音符']], LOW = 30, HIGH = 240, bpmOf = s => Math.round(s.tempo / (s.unit || 1));
  const tempoBox = s => `<div class="tempo"><h3>速さ</h3><div class="seg" role="radiogroup" aria-label="数える音符">${UNITS.map(([v, t]) => `<button role="radio" aria-checked="${(s.unit || 1) === v}" data-unit="${v}">${t}</button>`).join('')}</div>
    <div class="bpm"><button data-step="-2" aria-label="遅くする">−</button><input type="number" inputmode="numeric" id="tempo" aria-label="1分間の拍の数" value="${bpmOf(s)}"><button data-step="2" aria-label="速くする">＋</button></div>
    <div class="row"><button id="tapBeat">たたいて決める</button><button id="hearBeat">速さを聴く</button></div><p class="sub" id="tempoNote" aria-live="polite">楽譜に「♩=92」とあれば、四分音符の92です。</p></div>`;
  function bindTempo(s, save = () => {}) {
    const n = $('#tempo'), unit = () => s.unit || 1, show = () => { n.value = bpmOf(s); };
    const set = v => { s.tempo = SJ.clamp(Math.round(v) * unit(), LOW, HIGH); save(); };
    n.oninput = () => { const v = +n.value; if (v * unit() >= LOW && v * unit() <= HIGH) set(v); }; n.onchange = () => { if (+n.value) set(+n.value); show(); }; n.onfocus = () => n.select();
    document.querySelectorAll('.tempo [data-step]').forEach(b => b.onclick = () => { set(bpmOf(s) + +b.dataset.step); show(); });
    document.querySelectorAll('.tempo [data-unit]').forEach(b => b.onclick = () => { const v = bpmOf(s); s.unit = +b.dataset.unit; set(v); show(); document.querySelectorAll('.tempo [data-unit]').forEach(x => x.setAttribute('aria-checked', x === b)); });
    let taps = []; const tap = $('#tapBeat'); tap.onpointerdown = () => { tap.dataset.at = performance.now(); beat(); }; tap.onclick = () => { if (!(performance.now() - tap.dataset.at < 900)) beat(); };
    const beat = () => { const t = performance.now(); if (t - taps.at(-1) > 2200) taps = []; taps.push(t); taps = taps.slice(-6); if (taps.length < 3) { $('#tempoNote').textContent = '拍に合わせて、続けてたたいてください。'; return; } const gaps = taps.slice(1).map((x, i) => x - taps[i]); set(6e4 / SJ.median(gaps)); show(); $('#tempoNote').textContent = `たたいた速さは ${bpmOf(s)} です。`; };
    $('#hearBeat').onclick = U.guard(async () => { await A.ready(); if (!n.isConnected) return; A.silence(); const t = A.ctx.currentTime + .08, q = 60 / bpmOf(s); for (let k = 0; k < 8; k++) A.click(t + k * q, k % 4 === 0); });
  }
  function page(score, editing = false) {
    U.end(); A.micOff(); let sel = -1, marks = {}, undo = [], drawn, names = true, guide = false, r = null;
    U.frame(`<button class="back" data-tab="score">‹ 楽譜の一覧</button><header class="top"><h1>${esc(score.title)}</h1></header><p class="sub part">${U.inst().name}用${U.inst().shift % 12 ? 'の移調譜' : 'の譜面'}・${U.keyName(score.fifths)}</p><div class="sheet" id="sheet"></div>
      <div id="tools"></div><p id="say" class="say" aria-live="polite"></p>
      <button class="go" id="pFight">この曲でライブ</button><div class="row main"><button id="pPlay">手本を聴く</button><button id="pSing">歌って採点</button></div>
      <div class="card flat">${tempoBox(score)}
      <label class="check"><input type="checkbox" id="names" checked>階名を書く</label><label class="check"><input type="checkbox" id="chord" ${U.st.chord ? 'checked' : ''}>和音の伴奏をつける</label>
      <label class="check" id="guideRow" ${U.st.ears ? '' : 'hidden'}><input type="checkbox" id="guide">歌うときも手本を鳴らす</label>${U.earsPick()}
      ${score.builtin ? '' : '<div class="row"><button id="pEdit">音を直す</button><button id="pName">名前を変える</button><button id="pDel">楽譜を消す</button></div>'}</div>`, 'scorepage');
    const width = () => Math.min(720, $('#app').clientWidth - 8);
    const draw = () => { drawn = SJ.drawScore(score, width(), { marks, selected: editing ? sel : -1, names }); $('#sheet').innerHTML = drawn.svg; if (editing) $('#sheet').querySelectorAll('.hit').forEach(h => h.onclick = () => { sel = +h.dataset.i; tools(); draw(); const n = score.items[sel]; if (n.type === 'note') blip(sel); }); };
    const blip = U.guard(async i => { await A.ready(); const row = SJ.timeline(score, U.inst().shift).find(x => x.i === i); A.silence(); if (row) A.tone(row.concert, A.ctx.currentTime + .02, .4); });
    const change = fn => { undo.push(JSON.stringify(score.items)); if (undo.length > 40) undo.shift(); fn(score.items); sel = SJ.clamp(sel, -1, score.items.length - 1); if (!U.save()) U.toast('変更を保存できませんでした。'); marks = {}; tools(); draw(); };
    function tools() {
      if (!editing) { $('#tools').innerHTML = ''; return; } const n = score.items[sel], note = n?.type === 'note', bar = n?.type === 'bar';
      $('#tools').innerHTML = `<div class="tools">${n ? `<div>${note ? '<button data-e="up">高く</button><button data-e="down">低く</button>' + [[-1, '♭'], [0, '♮'], [1, '♯']].map(([v, t]) => `<button data-acc="${v}" aria-pressed="${n.acc === v}">${t}</button>`).join('') : ''}</div><div>${bar ? '' : [[4, '全'], [2, '2分'], [1, '4分'], [.5, '8分'], [.25, '16分']].map(([v, t]) => `<button data-dur="${v}" aria-pressed="${n.dur === v}">${t}</button>`).join('') + `<button data-e="dot" aria-pressed="${!!n.dot}">付点</button>`}</div>
        <div>${bar ? '' : `<button data-e="kind">${note ? '休符にする' : '音符にする'}</button>`}<button data-e="add">右に足す</button><button data-e="bar">右に小節線</button><button data-e="del">消す</button></div>` : score.items.length ? '<p class="sub">直したい音を楽譜の上で押してください。</p>' : '<div><button data-e="first">音を足す</button></div>'}<div><button data-e="undo" ${undo.length ? '' : 'disabled'}>元に戻す</button><button data-e="done">修正を終える</button></div></div>`;
      $('#tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = sel;
        if (d.e === 'done') { editing = false; sel = -1; tools(); draw(); return; } if (d.e === 'undo') { score.items = JSON.parse(undo.pop()); sel = Math.min(sel, score.items.length - 1); U.save(); tools(); draw(); return; }
        change(a => { const n = a[k]; if (d.e === 'first') { a.push({ type: 'note', d: score.clef === 'bass' ? 22 : 34, acc: null, dur: 1, dot: false }); sel = 0; } else if (d.acc) n.acc = n.acc === +d.acc ? null : +d.acc; else if (d.dur) n.dur = +d.dur; else if (d.e === 'up') { n.d++; n.acc = null; } else if (d.e === 'down') { n.d--; n.acc = null; } else if (d.e === 'dot') n.dot = !n.dot;
          else if (d.e === 'kind') a[k] = n.type === 'note' ? { type: 'rest', dur: n.dur, dot: n.dot } : { type: 'note', d: a.slice(0, k).reverse().find(x => x.type === 'note')?.d ?? (score.clef === 'bass' ? 22 : 34), acc: null, dur: n.dur, dot: n.dot };
          else if (d.e === 'add') { a.splice(k + 1, 0, n.type === 'bar' ? { type: 'rest', dur: 1, dot: false } : { ...n, acc: null }); sel++; } else if (d.e === 'bar') a.splice(k + 1, 0, { type: 'bar' }); else if (d.e === 'del') a.splice(k, 1); });
        if (d.e === 'up' || d.e === 'down' || d.acc) blip(sel); };
    }
    const rows = () => { const t = SJ.timeline(score, U.inst().shift), u = 60 / score.tempo, up = U.voiceShift(t.filter(x => x.type === 'note').map(x => x.concert)); return t.map(x => ({ ...x, concert: x.concert === undefined ? undefined : x.concert + up, t0: x.start * u, t1: (x.start + x.beats) * u })); };
    const busy = on => { $('#pSing').textContent = on ? '止める' : '歌って採点'; $('#pPlay').hidden = $('#pFight').hidden = on; document.querySelectorAll('.tempo input,.tempo button').forEach(x => x.disabled = on); };
    const stop = () => { U.end(); A.micOff(); r = null; busy(false); $('#say').textContent = ''; const c = $('#cursor'); c?.setAttribute('x1', -9); c?.setAttribute('x2', -9); };
    const perform = U.guard(async voice => {
      const list = rows(); if (!list.some(x => x.type === 'note')) throw Error('音符がありません。「音を直す」から足してください。');
      if (editing) { editing = false; sel = -1; tools(); } const ears = !!U.st.ears, me = r = U.begin(); marks = {}; draw(); busy(true);
      try { await (voice ? A.mic(!ears) : A.ready()); } catch (e) { if (r === me) stop(); throw e; } if (me.dead) throw U.STOP;
      const u = 60 / score.tempo, first = list.find(x => x.type === 'note'), lead = voice ? 1.1 : 0, zero = A.ctx.currentTime + .15 + lead + (voice ? 4 * u : .1), end = list.at(-1).t1, frames = []; me.target = null;
      // 和音。歌う前の4拍は最初の和音を鳴らし、その間にマイクへの回り込みを測る
      const cs = U.st.chord ? SJ.harmonize(score, U.inst().shift).map(c => ({ ...c, t0: c.b0 * u, t1: c.b1 * u })) : [], duck = new SJ.Duck(); let volume = null, vol = 1;
      if (cs.length) volume = A.chords(voice ? [{ ...cs[0], t0: -4 * u, t1: 0 }, ...cs] : cs, zero, A.CHORD); me.chords = cs.length;
      if (voice) { A.tone(first.concert, zero - 4 * u - lead, .8); for (let b = 0; b < 4; b++) A.click(zero - (4 - b) * u, b === 0); $('#say').textContent = '最初の音です。4つ数えたら歌います'; if (guide && ears) for (const x of list) if (x.type === 'note') A.tone(x.concert, zero + x.t0, (x.t1 - x.t0) * .94, .35); }
      else for (const x of list) if (x.type === 'note') A.tone(x.concert, zero + x.t0, (x.t1 - x.t0) * .94);
      let shown = -1; await new Promise((ok, no) => { const loop = () => { if (me.dead) return no(U.STOP); const now = A.heard() - zero;
        if (voice) { const L = A.listen();
          if (volume && !ears) { const mine = A.ctx.currentTime + .07 > zero + first.t0; if (!mine && now > -4 * u + .35) duck.partner(now, L.rms); const want = mine ? duck.own(now, L.rms) : 1; if (want !== vol) volume(vol = want); duck.set(now, vol); A.floor = duck.floor; me.dip = mine ? vol : undefined; }
          frames.push({ t: L.t - zero - (A.ctx.currentTime - A.heard()) - .02, midi: L.midi }); }
        let k = list.findIndex(x => now >= x.t0 && now < x.t1); me.target = k >= 0 ? list[k].concert : null; if (k >= 0) { const x = list[k], p = drawn.pos[x.i], nx = list[k + 1] && drawn.pos[list[k + 1].i], q = nx && nx.top === p.top ? nx.x : p.x + 14, cx = p.x + (q - p.x) * (now - x.t0) / (x.t1 - x.t0), c = $('#cursor'); c.setAttribute('x1', cx); c.setAttribute('x2', cx); c.setAttribute('y1', p.top + 6); c.setAttribute('y2', p.bottom - 6);
          if (shown !== k) { shown = k; const b = $('#sheet').getBoundingClientRect(), y = b.top + p.top, H = p.bottom - p.top; if (y < 0 || y + H > innerHeight - 130) window.scrollBy({ top: y - 90, behavior: 'smooth' }); }
          if (voice && x.type === 'note') { const c = frames.at(-1).midi; $('#say').textContent = x.label + (c === null ? '' : `　${U.tell(SJ.centsFrom(x.concert, c))}`); } }
        else if (voice && now < 0 && now > -4 * u) $('#say').textContent = String(Math.min(4, Math.floor(now / u) + 5));
        now > end + .35 ? ok() : requestAnimationFrame(loop); }; loop(); }).catch(e => { if (r === me && $('#pSing')) { r = null; busy(false); $('#say').textContent = ''; } throw e; });
      if (!voice) return stop();
      const log = SJ.scorePerformance(list, frames, { late: SJ.LATE }); const res = { log: [], points: 0, combo: 0, maxCombo: 0 }; for (const x of log) { res.log.push({ grade: x.grade, cents: x.cents, label: x.label }); res.points += x.grade.points; res.combo = x.grade.points ? res.combo + 1 : 0; res.maxCombo = Math.max(res.maxCombo, res.combo); marks[x.i] = x.grade.id; if (x.grade.id === 'hana') U.st.hana++; }
      stop(); U.save(); const again = () => { page(score); }; U.result(res, { key: 'song-' + score.id, title: `${score.title}（速さ ${UNITS.find(x => x[0] === (score.unit || 1))[1]}=${bpmOf(score)}）`, retry: again }); const sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.innerHTML = SJ.drawScore(score, width() - 32, { marks }).svg; $('.report .lead').after(sheet);
    });
    $('#pFight').onclick = () => { stop(); SJ.live.song(score); }; $('#pSing').onclick = () => r ? stop() : perform(true); $('#pPlay').onclick = () => perform(false); bindTempo(score, () => U.save());
    $('#names').onchange = e => { names = e.target.checked; draw(); }; $('#guide').onchange = e => guide = e.target.checked; $('#chord').onchange = e => { U.st.chord = e.target.checked; U.save(); };
    document.querySelectorAll('.scorepage [data-ears]').forEach(b => b.addEventListener('click', () => { if (r) stop(); $('#guideRow').hidden = b.dataset.ears !== '1'; }));
    if (!score.builtin) { $('#pEdit').onclick = () => { if (r) stop(); editing = !editing; sel = -1; marks = {}; tools(); draw(); $('#sheet').scrollIntoView({ block: 'nearest' }); };
      $('#pName').onclick = () => { const v = prompt('楽譜の名前', score.title)?.trim(); if (v) { score.title = v.slice(0, 40); U.save(); $('h1').textContent = score.title; } };
      $('#pDel').onclick = () => { if (confirm(`「${score.title}」を消しますか？`)) { U.st.scores.splice(U.st.scores.indexOf(score), 1); delete U.st.best['song-' + score.id]; U.save(); U.home('score'); } }; }
    tools(); draw();
    let wide = width(); const fit = () => { if (!$('#sheet') || !$('#sheet').isConnected || $('#sheet') !== own) return removeEventListener('resize', fit); if (width() !== wide) { wide = width(); draw(); } }, own = $('#sheet'); addEventListener('resize', fit);
  }
  SJ.scorePage = page;
})();
