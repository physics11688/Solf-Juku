// 画面と授業の進行。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const A = SJ.audio, $ = s => document.querySelector(s), app = () => $('#app');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const KEY = 'solfejuku-v1', DEF = { inst: null, fifths: null, a4: 442, voice: 'high', mode: 'echo', hana: 0, best: {}, clear: {}, ears: false, notes: {}, scores: [], coins: 0, own: [], look: {}, guide: true };
  let st; try { st = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { st = { ...DEF }; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch { return false; } };
  const inst = () => SJ.instrument(st.inst), fifths = () => st.fifths ?? inst().fifths, tonic = () => SJ.tonicMidiNear(fifths(), inst().base);
  const keyName = f => SJ.solfa(SJ.spell(SJ.tonicMidiNear(f, 60), f)) + 'の長音階';
  let run = null;
  const STOP = Symbol('stop');
  function begin() { end(); return run = { dead: false, mute: 0 }; }
  function end() { if (run) run.dead = true; run = null; A.silence(); A.a4 = st.a4; }
  const sleep = (ms, r) => new Promise((ok, no) => setTimeout(() => r.dead ? no(STOP) : ok(), ms));
  const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { if (e !== STOP) { end(); toast(e.message || String(e)); } } };
  let toastTimer; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5200); }

  const LEVELS = [[0, '入塾'], [5, '10級'], [15, '9級'], [30, '8級'], [50, '7級'], [75, '6級'], [105, '5級'], [140, '4級'], [180, '3級'], [230, '2級'], [290, '1級'], [360, '初段'], [480, '二段'], [640, '三段'], [850, '師範']];
  function level() { let i = 0; while (LEVELS[i + 1] && st.hana >= LEVELS[i + 1][0]) i++; const nx = LEVELS[i + 1]; return { name: LEVELS[i][1], next: nx ? nx[0] - st.hana : 0, ratio: nx ? (st.hana - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) : 1 }; }
  const WORD = { hana: 'PERFECT', double: 'GREAT', maru: 'GOOD', miss: 'MISS' };
  const stamp = id => `<b class="word ${id}">${WORD[id]}</b>`;

  // ---------- 時間割（ホーム）
  const MODES = { echo: ['模唱', '手本を聴いてから歌う'], tonic: ['主音だけ', '毎回、主音だけを聴いて歌う'], cold: ['自力', '主音は最初の1回だけ'] };
  const SUBJECTS = { sing: 'ライブ', game: 'ゲーム', lesson: '練習', score: '楽譜' };
  const DRILLS = { lesson: '歌唱', ear: '聴音', quiz: '移調', german: 'ドイツ音名' }; // 「練習」の中で切り替える
  let subject = 'sing';
  const frame = (body, cls = '') => { app().className = cls; app().innerHTML = body; window.scrollTo(0, 0); };
  function home(s = subject) {
    end(); A.micOff(); subject = s; if (!st.inst) return setup(true);
    const L = level(), i = inst();
    frame(`<header class="top"><canvas class="solo" data-hero></canvas><h1>ソルフェー塾</h1><div class="lv"><b>${L.name}</b><span>${L.next ? `あと${L.next}で昇級` : ''}</span><i style="--r:${L.ratio}"></i></div></header>
      <button class="me" data-go="setup"><span><b>${i.name}</b><small>${i.shift ? `楽譜のド ＝ 実音の${SJ.concertName(60 - i.shift)}` : '楽譜と実音が同じ楽器'}・${keyName(fifths())}</small></span><em>変更</em></button>
      <nav class="tabs" role="tablist">${Object.entries(SUBJECTS).map(([k, v]) => `<button role="tab" aria-selected="${k === (DRILLS[s] ? 'lesson' : s)}" data-tab="${k}">${v}</button>`).join('')}</nav><section id="desk"></section>`, 'home');
    ({ sing: deskSing, lesson: deskLesson, ear: deskEar, quiz: deskQuiz, german: deskGerman, game: () => SJ.gameDesk($('#desk')), score: () => SJ.scoreDesk($('#desk')) })[s](); SJ.paintAll(app());
  }
  const bestMark = k => { const b = st.best[k]; return b ? `<span class="best r${b.rank}">${b.rank}</span>` : '<span class="best none">未</span>'; };
  const lessonList = kind => `<ol class="lessons">${SJ.LESSONS.map(l => `<li><button data-lesson="${l.id}"><span class="no">${l.id}</span><span><b>${l.title}</b><small>${l.note}</small></span>${bestMark(kind + l.id)}</button></li>`).join('')}</ol>`;
  const open = id => id === 1 || st.clear[id - 1] || st.clear[id];
  const stars = n => `<span class="stars" aria-label="星${n}つ">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>`).join('')}</span>`;
  // 会場の地図
  function deskSing() {
    const L = SJ.LIVES, now = L.findLast(l => open(l.id)).id;
    $('#desk').innerHTML = `<p class="lead">パートナーが1小節歌ったら、次の1小節で歌い返します。会場が盛り上がると、次の会場へ進めます。</p><ol class="map">${L.map(l => `<li class="${open(l.id) ? '' : 'lock'} ${l.id === now ? 'here' : ''}"><button data-stage="${l.id}" ${open(l.id) ? '' : 'disabled'}><canvas data-mon="${l.id - 1}" data-lock="${open(l.id) ? 0 : 1}"></canvas><span><small>${l.venue}</small><b>${open(l.id) ? l.title : '？？？'}</b>${open(l.id) ? stars(st.clear[l.id] || 0) : '<small>前のライブを成功させると開く</small>'}</span></button></li>`).join('')}</ol>`;
  }
  const modes = note => `<div class="seg" role="radiogroup" aria-label="ヒントの量">${Object.entries(MODES).map(([k, v]) => `<button role="radio" aria-checked="${st.mode === k}" data-mode="${k}">${v[0]}</button>`).join('')}</div><p class="sub" id="modeNote">${note[st.mode]}</p>`;
  const MODE_LESSON = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [k, v[1]]));
  const drills = () => `<div class="seg drills" role="radiogroup" aria-label="練習の種類">${Object.entries(DRILLS).map(([k, v]) => `<button role="radio" aria-checked="${k === subject}" data-drill="${k}">${v}</button>`).join('')}</div>`;
  function deskLesson() { $('#desk').innerHTML = `${drills()}<p class="lead">1音ずつ、時間を気にせずに高さを確かめます。</p>${modes(MODE_LESSON)}${lessonList('sing-' + st.mode + '-')}`; }
  const earsPick = () => `<div class="seg" role="radiogroup" aria-label="音の聴きかた">${[[1, 'イヤホン'], [0, 'スピーカー']].map(([v, t]) => `<button role="radio" aria-checked="${!!st.ears === !!v}" data-ears="${v}">${t}</button>`).join('')}</div><p class="sub" id="earsNote">${EARS[+!!st.ears]}</p>`;
  const EARS = ['自分の番だけ伴奏が小さくなります。マイクに向かって、はっきり歌いましょう。', '伴奏がずっと鳴ります。有線だと音のずれが少なくなります。'];
  function stageCard(id) {
    const l = SJ.LIVES[id - 1], f = SJ.transposeKey(l.fifths, inst().shift);
    frame(`<div class="intro" style="${SJ.wall(id - 1)}"><canvas data-mon="${id - 1}" data-sing="1"></canvas></div><div class="card center"><small>${l.venue}　♩=${Math.round(l.bpm)}</small><h1>${l.title}</h1><p class="lead center"><b>${inst().name}の${inst().shift % 12 ? '移調譜' : '譜面'}</b><br>${keyName(f)}（実音 ${SJ.concertName(SJ.tonicMidiNear(l.fifths, 60))}）</p>
      ${modes(MODE_GAME)}${earsPick()}<button class="go" data-live="${id}">ライブを始める</button><div class="row"><button data-go="home">地図へ</button></div>
      <p class="sub how">高い声で上、低い声で下に動きます。音符が自分のところに来たら、その高さで声を伸ばします。</p></div>`, 'stage'); SJ.paintAll(app());
  }
  const MODE_GAME = { echo: 'パートナーが全部歌ってくれる', tonic: 'パートナーが歌うのは、各フレーズの最初の音だけ', cold: '楽譜だけを見て歌う' };
  function deskEar() { $('#desk').innerHTML = `${drills()}<p class="lead">主音のあとに鳴る音を、自分の楽器の楽譜の音名で答えます。マイクは使いません。</p>${lessonList('ear-')}`; }
  function deskQuiz() {
    $('#desk').innerHTML = `${drills()}<p class="lead">「実音B♭（ベー）ください」と言われて、すぐ自分の音が出せますか。楽譜の音と実音を行き来する10問です。</p>
      <button class="go" data-quiz="1">10問始める</button><div class="sub center">自己ベスト ${bestMark('quiz')}</div>
      <table class="conv"><caption>${inst().name}の早見表</caption><tr><th>楽譜</th>${[0, 1, 2, 3, 4, 5, 6].map(l => `<td>${SJ.SOLFA[l]}</td>`).join('')}</tr><tr><th>実音</th>${SJ.NAT.map(n => SJ.concertName(60 + n - inst().shift)).map(n => `<td>${n}<small>${SJ.concertRead(n)}</small></td>`).join('')}</tr></table>`;
  }

  function deskGerman() {
    $('#desk').innerHTML = `${drills()}<p class="lead">合奏で「フィス」「エス」と言われたとき、自分の楽譜のドレミに置き換える10問です。表記はアルファベット、読みはドイツ音名です。</p>
      <button class="go" data-german="1">10問始める</button><div class="sub center">自己ベスト ${bestMark('german')}</div>
      <h2>${inst().name}の早見表</h2><div class="names">${SJ.germanFor(inst()).map(n => `<div><b>${n.name}</b><small>${n.read}</small><em>${SJ.solfa(n)}</em></div>`).join('')}</div>`;
  }

  // ---------- 楽器と声の設定
  function setup(first = false) {
    end(); const cur = st.inst || 'bb-trumpet';
    frame(`<header class="top"><h1>${first ? 'ソルフェー塾' : '設定'}</h1></header><div class="card">${first ? '<p class="lead">自分の楽器の楽譜で、音程の感覚を鍛える塾です。まず楽器を選んでください。</p>' : ''}
      <label>楽器<select id="sInst">${SJ.INSTRUMENTS.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${i.name}</option>`).join('')}</select></label><p class="sub" id="sNote"></p>
      <label>練習する調（楽譜の調）<select id="sKey"></select></label>
      <fieldset><legend>歌いやすい高さ</legend><div class="seg" role="radiogroup">${[['high', '高めの声'], ['low', '低めの声'], ['real', '楽器と同じ高さ']].map(([k, v]) => `<button role="radio" aria-checked="${st.voice === k}" data-voice="${k}">${v}</button>`).join('')}</div></fieldset>
      <label>基準の高さ（ラ）<select id="sA4">${[440, 441, 442, 443, 444].map(v => `<option ${v === st.a4 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <button class="go" id="sOk">${first ? '入塾する' : '決定'}</button></div>`);
    let f = st.fifths; const sync = () => { const i = SJ.instrument($('#sInst').value), k = f ?? i.fifths; $('#sNote').textContent = i.shift ? `楽譜のドを吹くと、実音の${SJ.concertName(60 - i.shift)}が鳴ります。` : '楽譜に書かれた音が、そのまま実音です。';
      $('#sKey').innerHTML = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(v => `<option value="${v}" ${v === k ? 'selected' : ''}>${keyName(v)}${i.shift ? `（実音 ${SJ.concertName(SJ.tonicMidiNear(v, 60) - i.shift)}）` : ''}</option>`).join(''); };
    sync(); $('#sInst').onchange = () => { f = null; sync(); }; $('#sKey').onchange = e => f = +e.target.value;
    $('#sOk').onclick = () => { st.inst = $('#sInst').value; const v = +$('#sKey').value; st.fifths = v === inst().fifths ? null : v; st.a4 = A.a4 = +$('#sA4').value; save(); home(); };
  }

  // 歌いやすい高さへ、フレーズごとまとめてオクターブ移す。
  function voiceShift(midis) { if (st.voice === 'real' || !midis.length) return 0; const m = midis.reduce((a, b) => a + b, 0) / midis.length; return 12 * Math.round(((st.voice === 'low' ? 53 : 65) - m) / 12); }
  const weakness = m => { const n = st.notes[inst().id + m]; return n ? n.miss * 1.5 / n.n + Math.max(0, n.abs / n.n - 15) / 15 : 0; };
  function remember(m, cents) { const k = inst().id + m, n = st.notes[k] ||= { n: 0, abs: 0, sum: 0, miss: 0 }; if (n.n > 30) for (const q in n) n[q] *= .7; n.n++; if (cents === null) n.miss++; else { n.abs += Math.abs(cents); n.sum += cents; } }

  // ---------- うたう
  // 声のずれを板書の上の高さに直す。狙いの前後50セントは拡大して見せる。
  const bend = c => SJ.clamp(innerHeight * .38, 260, 340) / 260 * Math.sign(c) * (Math.abs(c) <= 50 ? Math.abs(c) * .5 : 25 + (Math.min(600, Math.abs(c)) - 50) * .09);
  const scoreBar = (r, i, n) => `<div class="bar"><button class="quit" data-go="home" aria-label="やめる">やめる</button><div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${r.log[k]?.grade.id || (k === i ? 'now' : '')}"></i>`).join('')}</div><b>${r.points.toLocaleString()}</b></div>`;
  const sing = guard(async lesson => {
    const r = begin(); await A.mic(); if (r.dead) throw STOP; r.log = []; r.points = 0; r.combo = r.maxCombo = 0;
    const i = inst(), f = fifths(), qs = SJ.makeQuestions(lesson, tonic(), f, 10, Math.random, weakness), up = voiceShift(qs.map(q => q.midi - i.shift)), toC = m => m - i.shift + up, t0 = tonic();
    for (let k = 0; k < qs.length; k++) {
      const q = qs[k], width = Math.min(720, app().clientWidth - 8), B = SJ.drawQuestion(q, i.clef, f, width), target = toC(q.midi); r.target = target;
      frame(`${scoreBar(r, k, 10)}<div class="board"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}" role="img" aria-label="${SJ.solfa(q)}">${B.inner}<rect class="band" x="${B.x0}" y="${B.y - bend(50)}" width="${width - B.x0 - 8}" height="${2 * bend(50)}"/><rect class="band in" x="${B.x0}" y="${B.y - bend(15)}" width="${width - B.x0 - 8}" height="${2 * bend(15)}"/><polyline id="trace" points=""/><circle id="dot" r="7" cx="-20" cy="0"/></svg><div id="stamp"></div><div class="name"><b>${SJ.solfa(q)}</b><small>実音 ${SJ.concertName(q.midi - i.shift)}</small></div></div>
        <p id="say" class="say" aria-live="polite">よく聴いて</p><div class="hold"><i id="hold"></i></div><div class="row"><button id="again">もう一度聴く</button><button id="skip">飛ばす</button></div><p class="combo" id="combo">${r.combo >= 2 ? r.combo + '連続' : ''}</p>`, 'play');
      const cue = async answer => { r.mute = Infinity; const t = A.ctx.currentTime + .06; let d = 0; if (answer || st.mode === 'echo') { A.tone(target, t, .9); d = .9; } else if (st.mode === 'tonic' || k === 0) { A.tone(toC(t0), t, .9); d = .9; }
        $('#say').textContent = d ? (answer || st.mode === 'echo' ? 'よく聴いて' : `これが主音の${SJ.solfa(SJ.spell(t0, f))}`) : ''; await sleep(d * 1000 + (d ? 260 : 60), r); r.mute = 0; $('#say').textContent = `${SJ.solfa(q)} を歌って`; };
      let skip = false, helped = false; $('#skip').onclick = () => skip = true; await cue(false);
      $('#again').onclick = guard(async () => { if (r.mute) return; if (st.mode !== 'echo') helped = true; await cue(true); });
      const res = await new Promise((ok, no) => {
        const J = new SJ.HoldJudge(), pts = []; let used = 0, last = performance.now(), lastSay = 0;
        const loop = now => { if (r.dead) return no(STOP); requestAnimationFrame(loop.done ? () => {} : loop); if (loop.done) return; const dt = Math.min(80, now - last); last = now;
          if (r.mute) { J.reset(); return; } used += dt;
          if (skip) { loop.done = true; return ok({ grade: SJ.MISS, cents: null }); }
          const L = A.listen(), c = L.midi === null ? null : SJ.centsFrom(target, L.midi), j = J.push(now, c), x = B.x0 + 8 + used / 12000 * (width - B.x0 - 24);
          if (c !== null) { const y = B.y - bend(c); pts.push(x.toFixed(1) + ',' + y.toFixed(1)); $('#trace').setAttribute('points', pts.join(' ')); $('#dot').setAttribute('cx', x); $('#dot').setAttribute('cy', y); $('#dot').setAttribute('class', Math.abs(c) <= 15 ? 'g1' : Math.abs(c) <= 50 ? 'g2' : ''); }
          $('#hold').style.transform = `scaleX(${j.progress ?? 1})`;
          if (j.done) { loop.done = true; let g = SJ.gradeOf(j.cents); if ((J.slips || helped) && g.points > 500) g = SJ.GRADES[2]; return ok({ grade: g, cents: j.cents }); }
          if (j.wrong) { const n = Math.abs(j.wrong); $('#say').textContent = `${n >= 2 ? (n % 2 ? `全音${n >> 1}つと半音` : `全音${n / 2}つ`) : '半音'}分${j.wrong > 0 ? '高い' : '低い'}`; lastSay = now; }
          else if (c !== null && now - lastSay > 900) { $('#say').textContent = Math.abs(c) <= 50 ? 'そのまま伸ばして' : c < 0 ? 'もっと高く ↑' : 'もっと低く ↓'; lastSay = now - 500; }
          if (used > 12000) { loop.done = true; ok({ grade: SJ.MISS, cents: null }); } };
        requestAnimationFrame(loop);
      });
      await settle(r, { ...res, label: SJ.solfa(q), midi: q.midi });
      if (res.cents === null) { $('#say').textContent = '正解はこの音'; A.tone(target, A.ctx.currentTime + .25, .9); await sleep(1500, r); } else { $('#say').textContent = tell(res.cents); await sleep(950, r); }
    }
    A.micOff(); result(r, { key: 'sing-' + st.mode + '-' + lesson.id, title: `${lesson.id}. ${lesson.title}（${MODES[st.mode][0]}）`, retry: () => sing(lesson), lesson, play: sing });
  });
  const tell = c => Math.abs(c) <= 5 ? '±5セント以内' : `${Math.round(Math.abs(c))}セント${c > 0 ? '高め' : '低め'}`;
  async function settle(r, x) {
    r.log.push(x); r.points += x.grade.points; r.combo = x.grade.points ? r.combo + 1 : 0; r.maxCombo = Math.max(r.maxCombo, r.combo); if (x.midi !== undefined && x.cents !== undefined) remember(x.midi, x.cents);
    if (x.grade.id === 'hana') st.hana++; save(); const s = $('#stamp'); if (s) s.innerHTML = stamp(x.grade.id); if ($('#combo')) $('#combo').textContent = r.combo >= 2 ? r.combo + '連続' : ''; A.sfx(x.grade.id); duelHit(r, x.grade);
  }
  // 聴音・クイズのステージ：正解するほど会場が盛り上がる
  const duel = r => `<div class="duel" style="${SJ.wall(r.mon)}"><canvas id="dh" data-hero></canvas><div class="heat"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(${r.heat})"></em></i></div><canvas id="dm" data-mon="${r.mon}" data-sing="1"></canvas></div>`;
  const startDuel = (r, mon) => Object.assign(r, { mon, heat: 0 });
  function duelHit(r, grade) {
    if (r.mon === undefined || !$('.duel')) return; const ok = grade.points > 0; r.heat = Math.min(1, r.heat + grade.points / 8500); $('#heat').style.transform = `scaleX(${r.heat})`; $('#dh').classList.add(ok ? 'hop' : 'oops'); if (ok) $('#dm').classList.add('hop');
    const p = document.createElement('b'); p.className = 'dmg'; p.textContent = ok ? '+' + grade.points : 'MISS'; $('.duel').append(p);
  }

  // ---------- 聴音
  const inKey = m => SJ.keyAlters(fifths()).some((a, l) => SJ.mod(SJ.NAT[l] + a - m, 12) === 0);
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ear = guard(async lesson => {
    const r = begin(); await A.ready(); r.log = []; r.points = 0; r.combo = r.maxCombo = 0; startDuel(r, lesson.id - 1); const i = inst(), f = fifths(), t0 = tonic(), qs = SJ.makeQuestions(lesson, t0, f, 10), up = voiceShift(qs.map(q => q.midi - i.shift));
    for (let k = 0; k < qs.length; k++) {
      const q = qs[k]; let opts = lesson.degs.map(d => SJ.degreeNote(t0, f, d));
      if (lesson.chroma) { const near = [...opts, ...opts.flatMap(n => [-1, 1].map(c => SJ.degreeNote(t0, f, n.deg, c))).filter(n => !inKey(n.midi))].filter(n => n.midi !== q.midi && Math.abs(n.alter) <= 1 && Math.abs(n.midi - q.midi) <= 4); const pick = []; for (const n of shuffle(near)) if (pick.length < 3 && !pick.some(p => p.midi === n.midi)) pick.push(n); opts = [...pick, q].sort((a, b) => a.midi - b.midi); }
      const width = Math.min(720, app().clientWidth - 8), B = SJ.drawQuestion(q, i.clef, f, width, { hide: true, H: 150, s: 12 });
      frame(`${scoreBar(r, k, 10)}${duel(r)}<div class="board small"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div></div><p id="say" class="say" aria-live="polite">主音、次の音…</p>
        <div class="opts">${opts.map(n => `<button data-m="${n.midi}"><b>${SJ.solfa(n)}</b>${opts.filter(o => SJ.solfa(o) === SJ.solfa(n)).length > 1 ? `<small>${n.midi === Math.max(...opts.filter(o => SJ.solfa(o) === SJ.solfa(n)).map(o => o.midi)) ? '上' : '下'}</small>` : ''}</button>`).join('')}</div><div class="row"><button id="again">もう一度聴く</button></div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll(app());
      const ask = () => { A.silence(); const t = A.ctx.currentTime + .08; A.tone(t0 - i.shift + up, t, .6); A.tone(q.midi - i.shift + up, t + .8, .9); }; $('#again').onclick = ask; ask(); r.answer = q.midi;
      let tries = 0, done = false; await new Promise((ok, no) => { const poll = setInterval(() => { if (r.dead) { clearInterval(poll); no(STOP); } else if (done) { clearInterval(poll); ok(); } }, 50);
        document.querySelectorAll('.opts button').forEach(b => b.onclick = () => { if (done || b.disabled) return; if (+b.dataset.m === q.midi) { b.classList.add('ok'); done = true; } else { tries++; b.disabled = true; A.silence(); A.tone(+b.dataset.m - i.shift + up, A.ctx.currentTime + .05, .5); $('#say').textContent = `今のが${b.querySelector('b').textContent}。もう一度聴いてください`; if (tries >= 2) done = true; else setTimeout(() => { if (!r.dead && !done) ask(); }, 800); } }); });
      document.querySelector(`.opts [data-m="${q.midi}"]`).classList.add('ok'); $('#q').innerHTML = SJ.drawQuestion(q, i.clef, f, width, { H: 150, s: 12 }).inner;
      await settle(r, { grade: [SJ.GRADES[0], SJ.GRADES[2], SJ.MISS][tries], label: SJ.solfa(q) }); $('#say').textContent = tries >= 2 ? `正解は ${SJ.solfa(q)}` : SJ.solfa(q); if (tries >= 2) A.tone(q.midi - i.shift + up, A.ctx.currentTime + .2, .9); await sleep(tries >= 2 ? 1700 : 950, r);
    }
    result(r, { mon: r.mon, win: r.heat >= .5, total: 10, key: 'ear-' + lesson.id, title: `聴音 ${lesson.id}. ${lesson.title}`, retry: () => ear(lesson), lesson, play: ear });
  });

  // ---------- 移調・ドイツ音名のクイズ（4択10問）
  // next(k) が1問を返す：{ ins, n 楽譜の音, hide, head, sub, ask, right, wrong, label, tell, concert }
  const makers = {};
  const quizzes = (key, title, mon, make) => { makers[key] = make; const go = guard(async () => {
    const r = begin(); await A.ready(); r.log = []; r.points = 0; r.combo = r.maxCombo = 0; startDuel(r, mon); const next = make(inst());
    for (let k = 0; k < 10; k++) {
      const q = next(k), width = Math.min(720, app().clientWidth - 8), draw = hide => SJ.drawQuestion(q.n, q.ins.clef, 0, width, { hide, H: 185, s: 12 }), B = draw(q.hide);
      frame(`${scoreBar(r, k, 10)}${duel(r)}<div class="board small"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div><div class="name"><b>${q.head}</b><small>${q.sub}</small></div></div>
        <div class="timer"><i></i></div><p id="say" class="say">${q.ask}</p><div class="opts four">${shuffle([q.right, ...q.wrong]).map(v => `<button data-v="${v}"><b>${v}</b>${SJ.concertRead(v) ? `<small>${SJ.concertRead(v)}</small>` : ''}</button>`).join('')}</div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll(app());
      r.answer = q.right; let pick = null; const t = performance.now(); document.querySelectorAll('.opts button').forEach(b => b.onclick = () => pick ??= b);
      while (!pick) await sleep(50, r); $('.timer').classList.add('stop'); const ok = pick.dataset.v === q.right, sec = (performance.now() - t) / 1000; pick.classList.add(ok ? 'ok' : 'ng'); document.querySelector(`.opts [data-v="${q.right}"]`).classList.add('ok');
      $('#q').innerHTML = draw(false).inner; await settle(r, { grade: ok ? sec < 5 ? SJ.GRADES[0] : sec < 10 ? SJ.GRADES[1] : SJ.GRADES[2] : SJ.MISS, label: q.label });
      $('#say').textContent = q.tell; A.tone(q.concert + 12 * Math.round((62 - q.concert) / 12), A.ctx.currentTime + .35, .7); await sleep(ok ? 1300 : 2400, r);
    }
    result(r, { mon, win: r.heat >= .5, total: 10, key, title, retry: go, note: 'PERFECTは5秒以内、GREATは10秒以内の正解です。' });
  }); return go; };
  const quiz = quizzes('quiz', '移調クイズ', 1, mine => { const others = SJ.INSTRUMENTS.filter(i => SJ.mod(i.shift, 12)); let prev = ''; return k => {
    let i, toConcert, m, id; do { i = SJ.mod(mine.shift, 12) && Math.random() < .8 ? mine : others[Math.random() * others.length | 0]; toConcert = Math.random() < .5; m = i.base - 5 + (Math.random() * 13 | 0); id = i.id + toConcert + SJ.mod(m, 12); } while (id === prev || (k < 5 && SJ.spell(m, i.fifths).alter && Math.random() < .8)); prev = id;
    const W = x => SJ.solfa(SJ.spell(x, -1)), C = x => SJ.concertName(x), CR = x => `${C(x)}（${SJ.concertRead(C(x))}）`, name = x => toConcert ? C(x - i.shift) : W(x), right = name(m), wrong = [];
    for (const d of shuffle([i.shift, -i.shift, 1, -1, 2, -2, 5, 7, 3, -3])) { const v = name(m + d); if (v !== right && !wrong.includes(v) && wrong.length < 3) wrong.push(v); }
    return { ins: i, n: SJ.spell(m, -1), hide: !toConcert, head: toConcert ? W(m) : C(m - i.shift), sub: toConcert ? '楽譜の音' : `${SJ.concertRead(C(m - i.shift))}（実音）`, ask: `${i.name}の${toConcert ? `楽譜の「${W(m)}」。実音は？` : `人へ「実音${CR(m - i.shift)}ください」。楽譜ではどの音？`}`, right, wrong, label: W(m), tell: `楽譜の${W(m)} ＝ 実音の${CR(m - i.shift)}`, concert: m - i.shift };
  }; });
  const german = quizzes('german', 'ドイツ音名クイズ', 4, i => {
    const EASY = ['C', 'D', 'F', 'G', 'A', 'B♭'], all = SJ.germanFor(i), easy = shuffle(all.filter(n => EASY.includes(n.name))).slice(0, 3), list = [...easy, ...shuffle(all.filter(n => !EASY.includes(n.name))).slice(0, 7)]; while (list.length < 10) list.push(all.find(n => !list.includes(n)));
    return k => { const n = list[k], sp = m => ({ ...SJ.spell(m, n.alter > 0 ? 3 : -3), midi: m }), pc = m => SJ.mod(m, 12), right = SJ.solfa(n), wrong = [], used = [pc(n.midi)];
      // 誤答：移調を忘れた音、逆向きに移調した音、半音違い、隣の音名
      const near = shuffle([-1, 1].flatMap(c => [sp(n.midi + c), sp(n.midi + 2 * c), sp(n.midi + 3 * c)]));
      for (const x of [sp(n.concert), sp(n.concert - i.shift), ...near]) if (wrong.length < 3 && !used.includes(pc(x.midi)) && !wrong.includes(SJ.solfa(x))) { wrong.push(SJ.solfa(x)); used.push(pc(x.midi)); }
      const t = SJ.twin(n); return { ins: i, n, hide: true, head: n.name, sub: n.read, ask: `「${n.read}」。${i.name}の楽譜では？`, right, wrong, label: right, tell: `${n.name}（${n.read}） ＝ 楽譜の${right}${t ? `（${SJ.solfa(t)}と同じ高さ）` : ''}`, concert: n.concert }; };
  });

  // 課題の進みを記録し、達成した分の文を返す
  const gain = list => { const got = list.flatMap(([k, n]) => n ? SJ.play.event(st, k, n) : []); save(); return got; };
  // ---------- 成績表
  function advice(log) {
    const c = log.filter(x => x.cents !== null && x.cents !== undefined).map(x => x.cents); if (c.length < 3) return log.some(x => !x.grade.points) ? '間違えた音だけ、もう一度ゆっくり聴いてみましょう。' : '';
    const m = c.reduce((a, b) => a + b, 0) / c.length; if (Math.abs(m) > 60) return `目標の音より${m > 0 ? '高い' : '低い'}音を歌っています。「練習」の模唱で、1音ずつ確かめましょう。`; if (m > 12) return `全体に${Math.round(m)}セント高めです。力を抜いて、音の真ん中を狙ってみましょう。`; if (m < -12) return `全体に${Math.round(-m)}セント低めです。息をしっかり流して、少し上を狙ってみましょう。`;
    const w = [...log].filter(x => x.cents !== null).sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents))[0]; return Math.abs(w.cents) > 20 ? `${w.label}が${Math.round(Math.abs(w.cents))}セント${w.cents > 0 ? '高め' : '低め'}でした。この音だけ伸ばして確かめると安定します。` : '高さの偏りがなく、とても安定しています。';
  }
  function result(r, o) {
    run = null; const game = o.win !== undefined, max = (o.total || r.log.length) * 1000, rate = max ? r.points / max : 0, rk = SJ.rank(rate), old = st.best[o.key], better = (!game || o.win) && (!old || rate > old.rate); if (better) st.best[o.key] = { rank: rk, rate };
    const star = rate >= .9 ? 3 : rate >= .75 ? 2 : 1, good = game ? o.win : rate >= .65, opened = game && o.win && o.live && !st.clear[o.live.id]; if (o.live && o.win) st.clear[o.live.id] = Math.max(star, st.clear[o.live.id] || 0);
    const hits = r.log.filter(x => x.grade.points).length, coins = Math.round(r.points / 1500) + (o.win && o.live ? 10 : 0), got = (st.coins += coins, gain([['perfect', r.log.filter(x => x.grade.id === 'hana').length], ['combo', r.maxCombo || 0], ...(o.live && o.win ? [['live', 1]] : []), ...(/^(quiz|german)$/.test(o.key) ? [['quiz', hits]] : [])]));
    const next = o.live ? SJ.LIVES[o.live.id] : o.lesson && SJ.LESSONS.find(l => l.id === o.lesson.id + 1), hasC = r.log.some(x => x.cents !== undefined && x.cents !== null);
    frame(`${game ? `<div class="banner ${o.win ? 'win' : 'lose'}"${o.win ? ` style="${SJ.wall(o.mon)}"` : ''}>${o.win ? '<div class="confetti">' + Array.from({ length: 24 }, (_, i) => `<i style="--x:${i * 4.2}%;--d:${(i * 7 % 10) / 8}s;--c:${[...SJ.INKS[o.mon], '#fff', SJ.INKS[o.mon][0]][i % 4]}"></i>`).join('') + '</div>' : ''}<h1>${o.win ? 'ライブ大成功！' : 'あと一歩'}</h1><div><canvas data-hero data-happy="${o.win ? 1 : 0}"></canvas><canvas data-mon="${o.mon}" data-sing="${o.win ? 1 : 0}"></canvas></div>${o.win ? stars(star) : '<p>盛り上がりが半分に届きませんでした。</p>'}</div>` : '<header class="top"><h1>成績表</h1></header>'}<div class="card report"><p class="sub">${esc(o.title)}</p><div class="rk r${rk}"><b>${rk}</b></div><p class="pts">${r.points.toLocaleString()}<small> / ${max.toLocaleString()}点${old && better ? '　自己ベスト' : ''}</small></p>
      <p class="sub">PERFECT ${r.log.filter(x => x.grade.id === 'hana').length}　最大${r.maxCombo || 0}コンボ</p><p class="earn"><span class="coin">+${coins}</span></p>${got.map(t => `<p class="new">${t}</p>`).join('')}${opened && next ? `<p class="new">新しい会場「${next.venue}」に進めます</p>` : ''}
      ${hasC ? `<div class="chart" aria-label="音ごとのずれ">${r.log.map(x => `<div><i class="${x.grade.id}" style="--y:${x.cents === null || x.cents === undefined ? 0 : SJ.clamp(x.cents, -50, 50)}">${x.cents === null || x.cents === undefined ? '×' : ''}</i><span>${esc(x.label)}</span></div>`).join('')}</div><p class="sub">点が中央の線より上なら高め、下なら低め。上下の端は50セントです。</p>` : `<div class="marks">${r.log.map(x => `<span class="${x.grade.id}">${esc(x.label)}</span>`).join('')}</div>`}
      <p class="lead">${advice(r.log)}</p>${o.note ? `<p class="sub">${o.note}</p>` : ''}
      <button class="go" id="rNext">${next && good ? `次${o.live ? 'の会場' : 'の授業'}へ` : 'もう一度'}</button><div class="row">${next && good ? '<button id="rRetry">もう一度</button>' : ''}<button id="rBack">戻る</button></div></div>`); $('#rBack').onclick = () => o.back ? o.back() : home();
    SJ.paintAll(app()); $('#rNext').onclick = () => next && good ? (o.live ? stageCard(next.id) : o.play(next)) : o.retry(); if ($('#rRetry')) $('#rRetry').onclick = o.retry;
  }

  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.stage) stageCard(+d.stage); else if (d.live) SJ.live.stage(SJ.LIVES[d.live - 1]); else if (d.ears) { st.ears = d.ears === '1'; save(); document.querySelectorAll('[data-ears]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#earsNote').textContent = EARS[+d.ears]; } else if (d.go === 'home') home(); else if (d.go === 'setup') setup(); else if (d.tab || d.drill) home(d.tab || d.drill);
    else if (d.mode) { st.mode = d.mode; save(); if (subject === 'lesson') { deskLesson(); return; } document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#modeNote').textContent = MODE_GAME[d.mode]; } else if (d.voice) { st.voice = d.voice; save(); document.querySelectorAll('[data-voice]').forEach(x => x.setAttribute('aria-checked', x === b)); }
    else if (d.lesson) (subject === 'ear' ? ear : sing)(SJ.LESSONS[d.lesson - 1]); else if (d.quiz) quiz(); else if (d.german) german(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && run) { end(); A.micOff(); if (run === null && app().classList.contains('play')) { home(); toast('画面を離れたので、練習を止めました。'); } } });
  Object.assign(SJ, { boot: () => { A.a4 = st.a4; SJ.look = SJ.play.look(st); SJ.page(); home(); }, ui: { $, esc, frame, home, toast, remember, weakness, MODES, begin, end, sleep, guard, STOP, save, voiceShift, inst, fifths, settle, result, tell, stamp, keyName, makers, shuffle, gain, get st() { return st; }, get run() { return run; } } });
})();
