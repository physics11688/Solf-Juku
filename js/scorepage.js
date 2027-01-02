// 楽譜：内蔵の曲、写真の読み取り、修正、手本再生、通して歌って採点。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, { $, esc } = U;
  // 読み取りは別のスレッドで。終わったらモデルの使うメモリ（約200MB）ごと片づける
  function omr(msg, transfer, tell) { const w = new Worker('js/omr.js'); return { stop: () => w.terminate(), done: new Promise((ok, no) => { w.onmessage = ({ data }) => { if (data.error) { w.terminate(); no(Error(data.error)); } else if (data.result) { w.terminate(); ok(data); } else tell(data); }; w.onerror = () => { w.terminate(); no(Error('read')); }; w.postMessage({ ...msg, id: 1 }, transfer); }) }; }
  const keyOpts = v => [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${k ? (k > 0 ? '♯' : '♭') + Math.abs(k) + 'つ' : 'なし'}</option>`).join('');

  const SING = '歌って採点<small>楽譜を見て通して歌う</small>';
  SJ.scoreDesk = el => {
    const s = U.st.scores;
    el.innerHTML = `<h2 class="title">楽譜</h2><p class="lead">曲を選ぶか、写真で読み取ると、手本を聴く・まねして歌う・通して歌って採点する、ができます。</p>
      <label class="go file">楽譜の写真を読み取る<input type="file" accept="image/*" id="photo"></label><p class="sub center">印刷された、1声部の五線譜に対応。写真は端末の中だけで処理し、どこにも送りません。最初の1回だけ、読み取り用のデータ（約70MB）を受け取るので、Wi-Fiがおすすめです。</p>
      ${s.length ? `<h2>読み取った楽譜</h2><ul class="songs">${s.map((x, i) => `<li><button data-mine="${i}"><b>${esc(x.title)}</b><small>${x.items.filter(n => n.type === 'note').length}音</small></button></li>`).join('')}</ul>` : ''}
      <h2>収録曲</h2><ul class="songs">${SJ.SONGS.map(x => `<li><button data-song="${x.id}"><b>${x.title}</b>${U.st.best['song-' + x.id] ? `<span class="best r${U.st.best['song-' + x.id].rank}">${U.st.best['song-' + x.id].rank}</span>` : ''}</button></li>`).join('')}</ul><p class="sub center">写真の読み取りには homr のモデルを使っています（CC BY-SA 4.0）。<br>Uses homr (<a href="https://github.com/liebharc/homr" target="_blank" rel="noopener">https://github.com/liebharc/homr</a>), licensed under AGPL-3.0</p>`;
    el.querySelectorAll('[data-song]').forEach(b => b.onclick = () => page(SJ.songScore(b.dataset.song, U.inst(), U.fifths())));
    el.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => page(mine(+b.dataset.mine)));
    $('#photo').onchange = e => { const f = e.target.files[0]; if (f) load(f); };
  };

  // ---------- 写真の読み取り
  const load = U.guard(async file => {
    U.end(); let job = null; const run = U.begin(); U.frame('<header class="top"><h1>読み取り中</h1></header><div class="card"><p class="say" id="omrSay" aria-live="polite">五線を探しています…</p><div class="load"><i id="omrBar"></i></div><p class="sub" id="omrNote"></p><div class="row"><button id="omrStop">やめる</button></div></div>'); $('#omrStop').onclick = () => { job?.stop(); U.home('score'); };
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { U.home('score'); throw Error('この画像は開けませんでした。JPEGかPNGの写真を選んでください。'); }
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const d = x.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h); for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    if (run.dead) return; let res; const bar = v => { const b = $('#omrBar'); if (b) b.style.transform = `scaleX(${v})`; }, say = (t, n) => { if ($('#omrSay')) { $('#omrSay').textContent = t; if (n !== undefined) $('#omrNote').textContent = n; } };
    job = omr({ gray, w, h }, [gray.buffer], m => { if (run.dead) return job.stop(); if (m.found) say(`${m.found}段の五線が見つかりました`); if (m.load !== undefined) { bar(m.load); say(m.load < 1 ? `読み取りの準備 ${Math.floor(m.load * 100)}%` : '読み取りを始めます…', '準備に時間がかかるのは最初の1回だけです。'); } if (m.of) { bar(m.now / m.of); say(`${m.of}段のうち ${m.now + 1}段目を読んでいます`, ''); } });
    try { res = await job.done; } catch (e) { if (run.dead) return; U.home('score'); if (e.message === 'model') throw Error('読み取り用のデータを受け取れませんでした。通信できる場所で、もう一度試してください。'); throw Error(e.message === 'staff' ? '五線が見つかりませんでした。楽譜の正面から、明るい場所で大きく写してください。' : '読み取り中に問題が起きました。別の写真で試してください。'); }
    if (!run.dead) review(res);
  });
  // 段ごとの結果をつなげて1曲にする。使わない段を飛ばしても、調号が合うように補う
  function join(staves, clef, fifths) {
    const items = [], from = staves[0]?.fifths ?? 0, key = f => f === from ? fifths : f, lift = clef === staves[0]?.clef ? 0 : clef === 'bass' ? -12 : 12; let now = fifths;
    for (const s of staves) { if (key(s.fifths) !== now) items.push({ type: 'key', fifths: now = key(s.fifths) });
      for (const n of s.items) if (n.type === 'key') { if (key(n.fifths) !== now) items.push({ type: 'key', fifths: now = key(n.fifths) }); } else if (n.type === 'bar') { if (items.length && items.at(-1).type !== 'bar') items.push({ type: 'bar' }); } else if (n.type === 'rest') items.push({ type: 'rest', dur: n.dur, dot: !!n.dot, ...(n.tri && { tri: true }), ...(n.full && { full: n.full }) }); else items.push({ type: 'note', d: n.d + lift, acc: n.acc, dur: n.dur, dot: !!n.dot, ...(n.tri && { tri: true }), ...(n.tie && { tie: true }) });
      if (items.length && !['bar', 'key'].includes(items.at(-1).type)) items.push({ type: 'bar' }); }
    while (items.at(-1)?.type === 'key') items.pop(); return items;
  }
  function review(res) {
    const { gray, w, h } = res.image; const R = res.result, opt = { clef: R.staves[0].clef, fifths: R.staves[0].fifths }; let use = R.staves.map(() => true), src = U.inst().id; const pace = { tempo: 80, unit: 1 };
    U.frame(`<header class="top"><h1>読み取りの確認</h1></header><div class="card"><p class="lead" id="found"></p>
      <div class="two"><label>音部記号<select id="oClef"><option value="treble">ト音記号</option><option value="bass">ヘ音記号</option></select></label><label>調号<select id="oKey">${keyOpts(opt.fifths)}</select></label></div>
      <label>どの楽器の楽譜？<select id="oInst">${SJ.INSTRUMENTS.map(i => `<option value="${i.id}" ${i.id === src ? 'selected' : ''}>${i.name}${i.id === src ? '（自分）' : ''}</option>`).join('')}</select></label><p class="sub" id="conv"></p>
      <div class="photo"><canvas id="pic" width="${w}" height="${h}"></canvas></div><p class="sub">青い印が読み取った音、黄色が休符、赤が拍の数の合わない小節です。写真の段を押すと、その段を使う・使わないを切り替えます。</p>
      ${tempoBox(pace)}
      <button class="go" id="oOk">この内容で楽譜にする</button><div class="row"><button data-go="home">やめる</button></div></div>`);
    const base = document.createElement('canvas'); base.width = w; base.height = h; const bx = base.getContext('2d'), im = bx.createImageData(w, h); for (let i = 0; i < gray.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = gray[i]; im.data[i * 4 + 3] = 255; } bx.putImageData(im, 0, 0);
    const draw = () => { const c = $('#pic').getContext('2d'); c.drawImage(base, 0, 0); const sp = R.space; R.staves.forEach((s, i) => { const b = s.box; c.lineWidth = Math.max(2, sp * .15); c.strokeStyle = use[i] ? '#1f7a5c' : '#999'; c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); if (!use[i]) { c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); return; }
      for (const n of s.items) if (n.odd) { const k = s.items.indexOf(n), a = s.items.slice(0, k).reverse().find(q => q.img); if (a) { c.fillStyle = 'rgba(230,40,60,.75)'; c.beginPath(); c.arc(a.img.x + sp * 1.6, b.y0 + sp * .8, sp * .6, 0, 7); c.fill(); } } else if (n.img) { c.beginPath(); c.arc(n.img.x, n.img.y, sp * .75, 0, 7); c.fillStyle = n.type === 'rest' ? 'rgba(240,190,20,.55)' : 'rgba(20,120,230,.5)'; c.fill(); } });
      const on = R.staves.filter((_, i) => use[i]).flatMap(s => s.items), n = on.filter(x => x.type === 'note').length, odd = on.filter(x => x.odd).length; $('#found').textContent = `${R.staves.length}段、${n}音を読み取りました。${odd ? `拍の数が合わない小節が${odd}か所あります。楽譜にしたあと「音を直す」で直せます。` : '最初の音部記号と調号が、楽譜と同じか確かめてください。'}`; $('#oOk').disabled = !n; };
    const conv = () => { const a = SJ.instrument($('#oInst').value), b = U.inst(); $('#conv').textContent = a.id === b.id ? '' : a.shift === b.shift && a.clef === b.clef ? '移調は不要です。' : `${b.name}用に書き換えます。`; };
    const again = () => { opt.clef = $('#oClef').value; opt.fifths = +$('#oKey').value; };
    $('#oClef').value = opt.clef; $('#oClef').onchange = $('#oKey').onchange = again; $('#oInst').onchange = conv;
    $('#pic').onclick = e => { const b = $('#pic').getBoundingClientRect(), y = (e.clientY - b.top) * h / b.height, i = R.staves.findIndex(s => y >= s.box.y0 && y <= s.box.y1); if (i >= 0) { use[i] = !use[i]; draw(); } };
    bindTempo(pace);
    $('#oOk').onclick = () => { const items = join(R.staves.filter((_, i) => use[i]), opt.clef, opt.fifths);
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
    <div class="bpm"><button data-step="-1" aria-label="遅くする">−</button><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" id="tempo" aria-label="1分間の拍の数" value="${bpmOf(s)}"><button data-step="1" aria-label="速くする">＋</button></div>
    <div class="row"><button id="tapBeat">たたいて決める</button><button id="hearBeat">速さを聴く</button></div><p class="sub" id="tempoNote" aria-live="polite">楽譜に「♩=92」とあれば、四分音符の92です。</p></div>`;
  function bindTempo(s, save = () => {}) {
    const n = $('#tempo'), unit = () => s.unit || 1, show = () => { n.value = bpmOf(s); };
    const set = v => { s.tempo = SJ.clamp(Math.round(v) * unit(), LOW, HIGH); save(); };
    n.oninput = () => { const v = +n.value; if (v * unit() >= LOW && v * unit() <= HIGH) set(v); }; n.onchange = () => { if (+n.value) set(+n.value); show(); }; n.onfocus = () => n.select();
    document.querySelectorAll('.tempo [data-step]').forEach(b => U.hold(b, () => { set(bpmOf(s) + +b.dataset.step); show(); }));
    document.querySelectorAll('.tempo [data-unit]').forEach(b => b.onclick = () => { const v = bpmOf(s); s.unit = +b.dataset.unit; set(v); show(); document.querySelectorAll('.tempo [data-unit]').forEach(x => x.setAttribute('aria-checked', x === b)); });
    let taps = []; const tap = $('#tapBeat'); tap.onpointerdown = () => { tap.dataset.at = performance.now(); beat(); }; tap.onclick = () => { if (!(performance.now() - tap.dataset.at < 900)) beat(); };
    const beat = () => { const t = performance.now(); if (t - taps.at(-1) > 2200) taps = []; taps.push(t); taps = taps.slice(-6); if (taps.length < 3) { $('#tempoNote').textContent = '拍に合わせて、続けてたたいてください。'; return; } const gaps = taps.slice(1).map((x, i) => x - taps[i]); set(6e4 / SJ.median(gaps)); show(); $('#tempoNote').textContent = `たたいた速さは ${bpmOf(s)} です。`; };
    $('#hearBeat').onclick = U.guard(async () => { await A.ready(); if (!n.isConnected) return; A.silence(); const t = A.ctx.currentTime + .08, q = 60 / bpmOf(s); for (let k = 0; k < 8; k++) A.click(t + k * q, k % 4 === 0); });
  }
  function page(score, editing = false) {
    U.end(); A.micOff(); let sel = -1, marks = {}, undo = [], drawn, names = true, guide = false, r = null;
    U.frame(`<button class="back" data-tab="score">‹ 楽譜の一覧</button><header class="top"><h1>${esc(score.title)}</h1></header><p class="sub part">${U.inst().name}用${U.inst().shift % 12 ? 'の移調譜' : 'の譜面'}・${U.keyName(score.fifths)}</p><div id="acts"><button class="go" id="pPlay">お手本<small>聴く・2小節ずつまねして歌う</small></button><div class="row main"><button id="pSing">${SING}</button><button id="pFight">この曲でライブ<small>流れてくる音符を歌う</small></button></div><label class="check chord"><input type="checkbox" id="chord" ${U.st.chord ? 'checked' : ''}>和音を鳴らす</label><p id="say" class="say" aria-live="polite"></p></div><div class="sheet" id="sheet"></div>
      <div id="tools"></div>
      <div class="card flat">${tempoBox(score)}
      <label class="check"><input type="checkbox" id="names" checked>階名を書く</label>
      <label class="check" id="guideRow" ${U.st.ears ? '' : 'hidden'}><input type="checkbox" id="guide">歌うときも手本を鳴らす</label>${U.earsPick()}
      ${score.builtin ? '' : '<div class="row"><button id="pEdit">音を直す</button><button id="pName">名前を変える</button><button id="pDel">楽譜を消す</button></div>'}</div>`, 'scorepage');
    const width = () => Math.min(720, $('#app').clientWidth - 8);
    const draw = () => { drawn = SJ.drawScore(score, width(), { marks, selected: editing ? sel : -1, names }); $('#sheet').innerHTML = drawn.svg; if (editing) $('#sheet').querySelectorAll('.hit').forEach(h => h.onclick = () => { sel = +h.dataset.i; tools(); draw(); reveal(); const n = score.items[sel]; if (n.type === 'note') blip(sel); }); };
    const blip = U.guard(async i => { await A.ready(); const row = SJ.timeline(score, U.inst().shift).find(x => x.i === i); A.silence(); if (row) A.tone(row.concert, A.ctx.currentTime + .02, .4); });
    const change = fn => { undo.push(JSON.stringify(score.items)); if (undo.length > 40) undo.shift(); fn(score.items); sel = SJ.clamp(sel, -1, score.items.length - 1); if (!U.save()) U.toast('変更を保存できませんでした。'); marks = {}; tools(); draw(); };
    // 選んだ所が、下に固定した操作部に隠れていたら見える位置へ動かす
    const reveal = () => { const p = $('#sheet .hit[data-i="' + sel + '"]')?.getBoundingClientRect(), t = $('.tools')?.getBoundingClientRect(); if (p && t && (p.top < 0 || p.bottom > t.top)) scrollBy({ top: p.top - 90, behavior: 'smooth' }); };
    function tools() {
      if (!editing) { $('#tools').innerHTML = ''; return; } const n = score.items[sel], note = n?.type === 'note', key = n?.type === 'key', bar = key || n?.type === 'bar';
      $('#tools').innerHTML = `<div class="tools">${n ? `<div>${note ? '<button data-e="up">高く</button><button data-e="down">低く</button>' + [[-1, '♭'], [0, '♮'], [1, '♯']].map(([v, t]) => `<button data-acc="${v}" aria-pressed="${n.acc === v}">${t}</button>`).join('') : ''}</div><div>${bar ? '' : [[4, '全'], [2, '2分'], [1, '4分'], [.5, '8分'], [.25, '16分']].map(([v, t]) => `<button data-dur="${v}" aria-pressed="${n.dur === v}">${t}</button>`).join('') + `<button data-e="dot" aria-pressed="${!!n.dot}">付点</button><button data-e="tri" aria-pressed="${!!n.tri}">3連</button>${note ? `<button data-e="tie" aria-pressed="${!!n.tie}">次とタイ</button>` : ''}`}${key ? `<label>ここからの調号<select id="eKey">${keyOpts(n.fifths)}</select></label>` : ''}</div>
        <div>${bar ? '' : `<button data-e="kind">${note ? '休符にする' : '音符にする'}</button>`}<button data-e="add">右に足す</button><button data-e="bar">右に小節線</button><button data-e="key">右から転調</button><button data-e="del">消す</button></div>` : score.items.length ? '<p class="sub">直したい音を楽譜の上で押してください。</p>' : '<div><button data-e="first">音を足す</button></div>'}<div><button data-e="undo" ${undo.length ? '' : 'disabled'}>元に戻す</button><button data-e="done">修正を終える</button></div></div>`;
      if (key) $('#eKey').onchange = e => { const v = +e.target.value; change(a => { a[sel].fifths = v; }); };
      $('#tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = sel;
        if (d.e === 'done') { editing = false; sel = -1; tools(); draw(); return; } if (d.e === 'undo') { score.items = JSON.parse(undo.pop()); sel = Math.min(sel, score.items.length - 1); U.save(); tools(); draw(); return; }
        change(a => { const n = a[k]; if (d.e === 'first') { a.push({ type: 'note', d: score.clef === 'bass' ? 22 : 34, acc: null, dur: 1, dot: false }); sel = 0; } else if (d.acc) n.acc = n.acc === +d.acc ? null : +d.acc; else if (d.dur) { n.dur = +d.dur; delete n.full; } else if (d.e === 'tri') { n.tri = !n.tri; delete n.full; } else if (d.e === 'tie') n.tie = !n.tie; else if (d.e === 'key') { a.splice(k + 1, 0, { type: 'key', fifths: a.slice(0, k + 1).reverse().find(x => x.type === 'key')?.fifths ?? score.fifths }); sel++; } else if (d.e === 'up') { n.d++; n.acc = null; } else if (d.e === 'down') { n.d--; n.acc = null; } else if (d.e === 'dot') { n.dot = !n.dot; delete n.full; }
          else if (d.e === 'kind') a[k] = n.type === 'note' ? { type: 'rest', dur: n.dur, dot: n.dot } : { type: 'note', d: a.slice(0, k).reverse().find(x => x.type === 'note')?.d ?? (score.clef === 'bass' ? 22 : 34), acc: null, dur: n.dur, dot: n.dot };
          else if (d.e === 'add') { a.splice(k + 1, 0, n.type === 'bar' || n.type === 'key' ? { type: 'rest', dur: 1, dot: false } : { ...n, acc: null, tie: false }); sel++; } else if (d.e === 'bar') a.splice(k + 1, 0, { type: 'bar' }); else if (d.e === 'del') a.splice(k, 1); });
        if (d.e === 'up' || d.e === 'down' || d.acc) blip(sel); };
    }
    const rows = () => { const t = SJ.timeline(score, U.inst().shift), u = 60 / score.tempo, up = U.voiceShift(t.filter(x => x.type === 'note').map(x => x.concert)); return t.map(x => ({ ...x, concert: x.concert === undefined ? undefined : x.concert + up, t0: x.start * u, t1: (x.start + x.beats) * u })); };
    const busy = on => { $('#pSing').innerHTML = on ? '止める' : SING; $('#pPlay').hidden = $('#pFight').hidden = on; $('#acts').classList.toggle('deck', on); document.querySelectorAll('.tempo input,.tempo button').forEach(x => x.disabled = on); };
    const stop = () => { U.end(); A.micOff(); r = null; busy(false); $('#say').textContent = ''; const c = $('#cursor'); c?.setAttribute('x1', -9); c?.setAttribute('x2', -9); };
    const perform = U.guard(async () => {
      const list = rows(); if (!list.some(x => x.type === 'note')) throw Error('音符がありません。「音を直す」から足してください。');
      if (editing) { editing = false; sel = -1; tools(); } const ears = !!U.st.ears, me = r = U.begin(); marks = {}; draw(); busy(true);
      try { await A.mic(!ears); } catch (e) { if (r === me) stop(); throw e; } if (me.dead) throw U.STOP;
      const u = 60 / score.tempo, first = list.find(x => x.type === 'note'), lead = 1.1, zero = A.ctx.currentTime + .15 + lead + 4 * u, end = list.at(-1).t1, frames = []; me.target = null;
      // 和音。歌う前の4拍は最初の和音を鳴らし、その間にマイクへの回り込みを測る
      const cs = U.st.chord ? SJ.harmonize(score, U.inst().shift).map(c => ({ ...c, t0: c.b0 * u, t1: c.b1 * u })) : [], duck = new SJ.Duck(); let volume = null, vol = 1;
      if (cs.length) volume = A.chords([{ ...cs[0], t0: -4 * u, t1: 0 }, ...cs], zero, A.CHORD); me.chords = cs.length;
      A.tone(first.concert, zero - 4 * u - lead, .8); for (let b = 0; b < 4; b++) A.click(zero - (4 - b) * u, b === 0); $('#say').textContent = '最初の音です。4つ数えたら歌います'; if (guide && ears) for (const x of list) if (x.type === 'note') A.tone(x.concert, zero + x.t0, (x.t1 - x.t0) * .94, .35);
      let shown = -1; await new Promise((ok, no) => { const loop = () => { if (me.dead) return no(U.STOP); const now = A.heard() - zero;
        const L = A.listen();
          if (volume && !ears) { const mine = A.ctx.currentTime + .07 > zero + first.t0; if (!mine && now > -4 * u + .35) duck.partner(now, L.rms); const want = mine ? duck.own(now, L.rms) : 1; if (want !== vol) volume(vol = want); duck.set(now, vol); A.floor = duck.floor; me.dip = mine ? vol : undefined; }
          frames.push({ t: L.t - zero - (A.ctx.currentTime - A.heard()) - .02, midi: L.midi });
        let k = list.findIndex(x => now >= x.t0 && now < x.t1); me.target = k >= 0 ? list[k].concert : null; if (k >= 0) { const x = list[k], p = drawn.pos[x.i], nx = list[k + 1] && drawn.pos[list[k + 1].i], q = nx && nx.top === p.top ? nx.x : p.x + 14, cx = p.x + (q - p.x) * (now - x.t0) / (x.t1 - x.t0), c = $('#cursor'); c.setAttribute('x1', cx); c.setAttribute('x2', cx); c.setAttribute('y1', p.top + 6); c.setAttribute('y2', p.bottom - 6);
          if (shown !== k) { shown = k; const b = $('#sheet').getBoundingClientRect(), y = b.top + p.top, H = p.bottom - p.top; if (y < 0 || y + H > innerHeight - 130) window.scrollBy({ top: y - 90, behavior: 'smooth' }); }
          if (x.type === 'note') { const c = frames.at(-1).midi; $('#say').textContent = x.label + (c === null ? '' : `　${U.tell(SJ.centsFrom(x.concert, c))}`); } }
        else if (now < 0 && now > -4 * u) $('#say').textContent = String(Math.min(4, Math.floor(now / u) + 5));
        now > end + .35 ? ok() : requestAnimationFrame(loop); }; loop(); }).catch(e => { if (r === me && $('#pSing')) { r = null; busy(false); $('#say').textContent = ''; } throw e; });
      const log = SJ.scorePerformance(list, frames, { late: SJ.LATE }); const res = { log: [], points: 0, combo: 0, maxCombo: 0 }; for (const x of log) { res.log.push({ grade: x.grade, cents: x.cents, label: x.label }); res.points += x.grade.points; res.combo = x.grade.points ? res.combo + 1 : 0; res.maxCombo = Math.max(res.maxCombo, res.combo); marks[x.i] = x.grade.id; if (x.grade.id === 'hana') U.st.hana++; }
      stop(); U.save(); const again = () => { page(score); }; U.result(res, { key: 'song-' + score.id, title: `${score.title}（速さ ${UNITS.find(x => x[0] === (score.unit || 1))[1]}=${bpmOf(score)}）`, retry: again }); const sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.innerHTML = SJ.drawScore(score, width() - 32, { marks }).svg; $('.report .lead').after(sheet);
    });
    $('#pFight').onclick = () => { stop(); SJ.live.song(score); }; $('#pSing').onclick = () => r ? stop() : perform(); $('#pPlay').onclick = () => { stop(); SJ.demo.page(score); }; bindTempo(score, () => U.save());
    $('#names').onchange = e => { names = e.target.checked; draw(); }; $('#guide').onchange = e => guide = e.target.checked; $('#chord').onchange = e => { U.st.chord = e.target.checked; U.save(); };
    document.querySelectorAll('.scorepage [data-ears]').forEach(b => b.addEventListener('click', () => { if (r) stop(); $('#guideRow').hidden = b.dataset.ears !== '1'; }));
    if (!score.builtin) { $('#pEdit').onclick = () => { if (r) stop(); editing = !editing; sel = -1; marks = {}; tools(); draw(); if (editing) scrollTo(0, $('#sheet').getBoundingClientRect().top + scrollY - 12); };
      $('#pName').onclick = () => { const v = prompt('楽譜の名前', score.title)?.trim(); if (v) { score.title = v.slice(0, 40); U.save(); $('h1').textContent = score.title; } };
      $('#pDel').onclick = () => { if (confirm(`「${score.title}」を消しますか？`)) { U.st.scores.splice(U.st.scores.indexOf(score), 1); delete U.st.best['song-' + score.id]; U.save(); U.home('score'); } }; }
    tools(); draw();
    let wide = width(); const fit = () => { if (!$('#sheet') || !$('#sheet').isConnected || $('#sheet') !== own) return removeEventListener('resize', fit); if (width() !== wide) { wide = width(); draw(); } }, own = $('#sheet'); addEventListener('resize', fit);
  }
  SJ.scorePage = page;
})();
