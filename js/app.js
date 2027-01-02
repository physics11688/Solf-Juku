// 画面と授業の進行。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const A = SJ.audio, $ = s => document.querySelector(s), app = () => $('#app');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const KEY = 'solfejuku-v1', DEF = { inst: null, fifths: null, doB: null, a4: 442, voice: 'high', mode: 'echo', hana: 0, best: {}, clear: {}, ears: false, notes: {}, scores: [], coins: 0, own: [], look: {}, guide: true, chord: true };
  let st; try { st = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { st = { ...DEF }; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch { return false; } };
  const inst = () => SJ.instrument(st.inst), fifths = () => st.fifths ?? inst().fifths, tonic = () => SJ.tonicMidiNear(fifths(), inst().base);
  const inB = () => st.doB ?? !!inst().doB; // ドレミの読み：B♭をドと読むか
  const keyName = f => SJ.solfa(SJ.spell(SJ.tonicMidiNear(f, 60), f)) + 'の長音階';
  let run = null;
  const STOP = Symbol('stop');
  function begin() { end(); return run = { dead: false, mute: 0 }; }
  A.held = () => !!run;
  function end() { if (run) run.dead = true; run = null; A.silence(); A.a4 = st.a4; }
  const sleep = (ms, r) => new Promise((ok, no) => setTimeout(() => r.dead ? no(STOP) : ok(), ms));
  const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { if (e !== STOP) { end(); A.micOff(); if ($('.loading') || $('#game') || app().classList.contains('play')) home(); toast(e.message || String(e)); } } };
  let toastTimer; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5200); }

  const LEVELS = [[0, '入塾'], [5, '10級'], [15, '9級'], [30, '8級'], [50, '7級'], [75, '6級'], [105, '5級'], [140, '4級'], [180, '3級'], [230, '2級'], [290, '1級'], [360, '初段'], [480, '二段'], [640, '三段'], [850, '師範']];
  function level() { let i = 0; while (LEVELS[i + 1] && st.hana >= LEVELS[i + 1][0]) i++; const nx = LEVELS[i + 1]; return { name: LEVELS[i][1], next: nx ? nx[0] - st.hana : 0, ratio: nx ? (st.hana - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) : 1 }; }
  const WORD = { hana: 'PERFECT', double: 'GREAT', maru: 'GOOD', miss: 'MISS' };
  const stamp = id => `<b class="word ${id}">${WORD[id]}</b>`;

  // ---------- 入口。下のタブで5つに分け、ホームには次にやることを1つだけ大きく出す
  const MODES = { echo: ['手本あり', '毎回、手本を聴いてから歌う'], tonic: ['主音だけ', '毎回、主音だけを聴いて歌う'], cold: ['手本なし', '主音が鳴るのは最初の1回だけ'] };
  const TABS = { home: ['ホーム', 'M3 11L12 3l9 8M6 9v11h12V9'], practice: ['練習', 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8'], sing: ['ライブ', 'M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z'], game: ['ゲーム', 'M7 8h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 8M8 11v4M6 13h4M16 13h.01'], score: ['楽譜', 'M9 18V5l10-2v13M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0M19 16a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0'] };
  // 練習の種類：[名前, 何をするか（1行）, マイクを使うか]
  const DRILLS = { lesson: ['歌う練習', '楽譜の音を声に出す', true], ear: ['聴きとり', '鳴った音を当てる', false], quiz: ['実音クイズ', '実音を自分の音に直す', false], german: ['ドイツ音名クイズ', '合奏で使う音の呼び名', false], read: ['移調クイズ', '他の楽器の譜面を読む', false] };
  // 一覧の左に置く「出されるもの → 答えるもの」。言葉で説明するより、問題の形を見せる
  const icon = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`, SPEAKER = 'M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', NOTE = 'M9 18V5l8-2v4l-8 2M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0';
  const sample = k => { const g = SJ.germanFor(inst()).find(n => n.read === 'エス') || SJ.germanFor(inst())[0], from = SJ.reading.sources()[0];
    const [q, a] = { lesson: [icon(NOTE), icon(TABS.practice[1])], ear: [icon(SPEAKER), '<b>ド？</b>'], quiz: [`<b>${SJ.concertName(60 - inst().shift - SJ.reader.semis)}</b>`, '<b>ド</b>'], german: [`<b>${g.read}</b>`, `<b>${SJ.solfa(g)}</b>`], read: [`<svg class="clef" viewBox="0 0 24 24"><path transform="translate(${from.clef === 'bass' ? '4 9' : '5 16.500'}) scale(.0108 -.0108)" d="${SJ.GLYPHS[from.clef === 'bass' ? 'fClef' : 'gClef']}"/></svg>`, '<b>ド</b>'] }[k];
    return `<span class="qa" aria-hidden="true"><i>${q}</i><i>${a}</i></span>`; };
  let subject = 'home';
  const frame = (body, cls = '') => { app().className = cls; app().innerHTML = body; window.scrollTo(0, 0); };
  const back = (to, label) => `<button class="back" ${to}>‹ ${label}</button>`;
  function home(s = subject) {
    end(); A.micOff(); subject = s; if (!st.inst) return setup(true); SJ.readInB(inB()); const now = DRILLS[s] ? 'practice' : s;
    frame(`<header class="top"><canvas class="solo" data-hero></canvas><h1>ソルフェー塾</h1><button class="me" data-go="setup" aria-label="楽器と声の設定（${inst().name}）"><small>楽器</small><b>${inst().name.split('／')[0]}</b></button></header><section id="desk"></section>
      <nav class="tabs">${Object.entries(TABS).map(([k, [v, d]]) => `<button ${k === now ? 'aria-current="page"' : ''} data-tab="${k}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${v}</button>`).join('')}</nav>`, 'home');
    ({ home: deskHome, practice: deskPractice, sing: deskSing, lesson: deskLesson, ear: deskEar, quiz: deskQuiz, german: deskGerman, read: () => SJ.readDesk($('#desk')), game: () => SJ.gameDesk($('#desk')), score: () => SJ.scoreDesk($('#desk')) })[s](); SJ.paintAll(app());
  }
  // ホーム：歌う・クイズ・ゲーム・ライブから1つずつ、同じ大きさで並べる。どれか1つだけを推さない
  function deskHome() {
    const L = level(), day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), got = id => Math.max(...Object.keys(MODES).map(m => starOf(`sing-${m}-${id}`)));
    const least = (list, f) => list.reduce((a, b) => f(b) < f(a) ? b : a), les = least(SJ.LESSONS, l => got(l.id)), liv = SJ.LIVES.find(l => !st.clear[l.id]) || least(SJ.LIVES, l => st.clear[l.id]);
    // クイズとゲームは日替わり。まだやっていないものを先に出す
    const pick = (keys, done) => { const left = keys.filter(k => !done(k)), q = left.length ? left : keys; return q[day % q.length]; }, quizOf = pick(['quiz', 'german', 'read', 'ear'], k => starSum(k)), G = SJ.arcade.GAMES, game = pick(Object.keys(G), k => st.best['game-' + k]);
    const row = (at, pic, kind, name, note, mic) => `<button ${at}>${pic}<span><small>${kind}</small><b>${name}</b><small>${note}</small></span>${mic ? `<em class="mic" role="img" aria-label="マイクを使う">${icon(TABS.practice[1])}</em>` : ''}</button>`, bird = (n, c = n) => `<canvas data-mon="${n}" data-sing="1" style="--c:${SJ.INKS[c][1]}"></canvas>`;
    $('#desk').innerHTML = `<h2 class="title">今日は何をする？</h2><div class="menu today4">${row(`data-lesson="${les.id}"`, sample('lesson'), '歌う練習', les.title, les.note, true)}${row(`data-tab="${quizOf}"`, sample(quizOf), '練習', DRILLS[quizOf][0], DRILLS[quizOf][1])}${row(`data-game="${game}"`, bird(G[game].mon), 'ゲーム', G[game].name, G[game].text, game !== 'fast')}${row(`data-stage="${liv.id}"`, bird(liv.id - 1), 'ライブ', liv.title, `${liv.venue}で歌う`, true)}</div>
      <h2>自分の記録</h2><div class="today"><div class="lv"><b>${L.name}</b><span>${L.next ? `PERFECTをあと${L.next}回で昇級` : '最高位です'}</span><i style="--r:${L.ratio}"></i></div>${SJ.todayHTML()}</div>`;
  }
  // 練習ごとの、集めた星の数と満点
  const KINDS = { lesson: Object.keys(MODES).map(m => 'sing-' + m + '-'), ear: ['ear-'] };
  const starSum = k => KINDS[k] ? SJ.LESSONS.reduce((a, l) => a + Math.max(...KINDS[k].map(q => starOf(q + l.id))), 0) : k === 'read' ? SJ.reading.sources().reduce((a, s) => a + [1, 2, 3].reduce((b, n) => b + starOf(`read-${s.id}-${n}`), 0), 0) : starOf(k), starFull = k => KINDS[k] ? 24 : k === 'read' ? SJ.reading.sources().length * 9 : 3;
  function deskPractice() {
    const row = k => { const [name, text] = DRILLS[k], n = starSum(k); return `<button data-tab="${k}">${sample(k)}<span><b>${name}</b><small>${text}</small></span>${k === 'lesson' && !n ? '<em class="first">まずここ</em>' : `<em>★${n}<small>/${starFull(k)}</small></em>`}</button>`; };
    $('#desk').innerHTML = `<h2 class="title">練習</h2><div class="menu">${row('lesson')}</div><h3>マイクなしでできる練習</h3><div class="menu">${Object.keys(DRILLS).slice(1).map(row).join('')}</div>`;
  }
  const starOf = k => { const b = st.best[k]; return b ? b.rate >= .9 ? 3 : b.rate >= .75 ? 2 : 1 : 0; };
  const lessonList = kind => { const got = SJ.LESSONS.map(l => starOf(kind + l.id)), next = got.findIndex(n => !n), sum = got.reduce((a, b) => a + b, 0); return `<p class="total"><svg viewBox="0 0 24 24"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg><b>${sum}</b> / 24${sum === 24 ? '　完全制覇' : ''}</p><ol class="stages">${SJ.LESSONS.map((l, k) => `<li><button data-lesson="${l.id}" class="${k === next ? 'next' : ''}" style="--c:${SJ.INKS[k][1]}"><em>${l.id}</em><canvas data-mon="${k}" data-sing="${got[k] ? 1 : 0}"></canvas><b>${l.title}</b><small>${l.note}</small>${stars(got[k])}</button></li>`).join('')}</ol>`; };
  // パートナーが吹き出しで説明する
  const coach = (mon, text) => `<div class="duel coach" style="${SJ.wall(mon)}"><canvas data-mon="${mon}" data-sing="1"></canvas><p class="talk">${text}</p></div>`;
  const open = id => id === 1 || st.clear[id - 1] || st.clear[id];
  const stars = n => `<span class="stars" aria-label="星${n}つ">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>`).join('')}</span>`;
  // 会場の地図
  function deskSing() {
    const L = SJ.LIVES, now = L.findLast(l => open(l.id)).id;
    const wall = L.find(l => !open(l.id))?.id; $('#desk').innerHTML = `<h2 class="title">ライブ</h2><p class="lead">パートナーが歌った1小節を、そのまま歌い返します。成功すると次の会場が開きます。</p><ol class="map">${L.map(l => `<li class="${open(l.id) ? '' : 'lock'} ${l.id === now ? 'here' : ''}"><button data-stage="${l.id}" ${open(l.id) ? '' : 'disabled'}><canvas data-mon="${l.id - 1}" data-lock="${open(l.id) ? 0 : 1}"></canvas><span><small>${l.venue}</small><b>${open(l.id) ? l.title : '？？？'}</b>${open(l.id) ? stars(st.clear[l.id] || 0) : l.id === wall ? '<small>前のライブを成功させると開く</small>' : ''}</span></button></li>`).join('')}</ol>`;
  }
  const modes = note => `<h3>手本</h3><div class="seg" role="radiogroup" aria-label="手本の量">${Object.entries(MODES).map(([k, v]) => `<button role="radio" aria-checked="${st.mode === k}" data-mode="${k}">${v[0]}</button>`).join('')}</div><p class="sub" id="modeNote">${note[st.mode]}</p>`;
  const MODE_LESSON = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [k, v[1]]));
  const drills = () => `${back('data-tab="practice"', '練習の一覧')}<h2 class="title">${DRILLS[subject][0]}</h2>`;
  function deskLesson() { $('#desk').innerHTML = `${drills()}${coach(0, 'カメレオンの色が音符と同じになったら、そのまま伸ばそう。舌が届けば成功。')}${modes(MODE_LESSON)}${lessonList('sing-' + st.mode + '-')}`; SJ.paintAll($('#desk')); }
  const earsPick = () => `<h3>音の聴きかた</h3><div class="seg" role="radiogroup" aria-label="音の聴きかた">${[[1, 'イヤホン'], [0, 'スピーカー']].map(([v, t]) => `<button role="radio" aria-checked="${!!st.ears === !!v}" data-ears="${v}">${t}</button>`).join('')}</div><p class="sub" id="earsNote">${EARS[+!!st.ears]}</p>`;
  const EARS = ['歌うあいだだけ伴奏が小さくなります。マイクに向かって、はっきり歌いましょう。', '伴奏がずっと鳴ります。有線だと音のずれが少なくなります。'];
  function stageCard(id) {
    const l = SJ.LIVES[id - 1], f = SJ.transposeKey(l.fifths, inst().shift);
    frame(`${back('data-tab="sing"', '会場の一覧')}<div class="intro" style="${SJ.wall(id - 1)}"><canvas data-mon="${id - 1}" data-sing="1"></canvas></div><div class="card center"><small>${l.venue}　♩=${Math.round(l.bpm)}</small><h1>${l.title}</h1><p class="lead center"><b>${inst().name}の${inst().shift % 12 ? '移調譜' : '譜面'}</b><br>${keyName(f)}（実音 ${SJ.concertName(SJ.tonicMidiNear(l.fifths, 60))}）</p><p class="sub how">音符がカメレオンに届いたら、その高さで声を伸ばします。高い声で上、低い声で下に動きます。</p>
      <button class="go" data-live="${id}">ライブを始める</button>${modes(MODE_GAME)}${earsPick()}</div>`, 'stage'); SJ.paintAll(app());
  }
  const MODE_GAME = { echo: 'パートナーが全部歌ってくれる', tonic: 'パートナーが歌うのは、各フレーズの最初の音だけ', cold: '楽譜だけを見て歌う' };
  function deskEar() { $('#desk').innerHTML = `${drills()}${coach(5, '主音の次に鳴る音は、自分の楽譜でどの音？ マイクは使わないよ。')}${lessonList('ear-')}`; }
  // 伴奏の音作りは、選んでいるあいだに裏で済ませておく
  const warm = SJ.warmBand = () => { if (!st.calm) SJ.band?.samples().catch(() => {}); };
  function deskQuiz() { warm();
    $('#desk').innerHTML = `${drills()}${coach(1, '「実音B♭（ベー）ください」。すぐ自分の音が出せる？ 実音と楽譜を行き来するクイズ。')}
      ${pace()}<button class="go" data-quiz="1">始める</button><div class="center">${stars(starOf('quiz'))}</div>
      <table class="conv"><caption>${inst().name}の早見表</caption><tr><th>楽譜</th>${[0, 1, 2, 3, 4, 5, 6].map(l => `<td>${SJ.SOLFA[l]}</td>`).join('')}</tr><tr><th>実音</th>${SJ.NAT.map(n => SJ.concertName(60 + n - inst().shift - SJ.reader.semis)).map(n => `<td>${n}<small>${SJ.concertRead(n)}</small></td>`).join('')}</tr></table>`;
  }

  function deskGerman() { warm();
    $('#desk').innerHTML = `${drills()}${coach(4, '合奏で「フィス」「エス」と言われたら？ 自分の楽譜のドレミに置き換えるクイズ。')}
      ${pace()}<button class="go" data-german="1">始める</button><div class="center">${stars(starOf('german'))}</div>
      <h2>${inst().name}の早見表</h2><div class="names">${SJ.germanFor(inst()).map(n => `<div><b>${n.name}</b><small>${n.read}</small><em>${SJ.solfa(n)}</em></div>`).join('')}</div>`;
  }

  // ---------- 楽器と声の設定
  function setup(first = false) {
    end(); const cur = st.inst || 'bb-trumpet';
    frame(`${first ? '' : back('data-go="home"', '戻る')}<header class="top"><h1>${first ? 'ソルフェー塾' : '設定'}</h1></header><div class="card">${first ? '<p class="lead">自分の楽器の楽譜で、音程の感覚を鍛える塾です。まず楽器を選んでください。</p>' : ''}
      <label>楽器<select id="sInst">${SJ.INSTRUMENTS.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${i.name}</option>`).join('')}</select></label><p class="sub" id="sNote"></p>
      <fieldset><legend>歌いやすい高さ</legend><div class="seg" role="radiogroup">${[['high', '高めの声'], ['low', '低めの声'], ['real', '楽器と同じ高さ']].map(([k, v]) => `<button role="radio" aria-checked="${st.voice === k}" data-voice="${k}">${v}</button>`).join('')}</div></fieldset>
      <details ${first ? '' : 'open'}><summary>細かい設定${first ? '（あとで変えられます）' : ''}</summary><fieldset id="sRead"><legend>ドレミの読みかた</legend><div class="seg" role="radiogroup"><button role="radio" data-dob="1">B♭をドと読む</button><button role="radio" data-dob="">Cをドと読む</button></div></fieldset><label>練習する調（楽譜の調）<select id="sKey"></select></label>
      <label>基準の高さ（実音A）<select id="sA4">${[440, 441, 442, 443, 444].map(v => `<option ${v === st.a4 ? 'selected' : ''}>${v}</option>`).join('')}</select></label></details>
      <button class="go" id="sOk">${first ? '入塾する' : '決定'}</button></div>`);
    let f = st.fifths, b = st.doB; const sync = () => { const i = SJ.instrument($('#sInst').value), k = f ?? i.fifths, on = i.clef === 'bass' && (b ?? !!i.doB); SJ.readInB(on); $('#sRead').hidden = i.clef !== 'bass'; document.querySelectorAll('[data-dob]').forEach(x => x.setAttribute('aria-checked', !!x.dataset.dob === on)); $('#sNote').textContent = on ? '譜面は実音のヘ音記号、ドレミはB♭をドと読みます。' : i.shift ? `楽譜のドを吹くと、実音の${SJ.concertName(60 - i.shift)}が鳴ります。` : '楽譜に書かれた音が、そのまま実音です。';
      $('#sKey').innerHTML = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(v => `<option value="${v}" ${v === k ? 'selected' : ''}>${keyName(v)}${i.shift || on ? `（実音 ${SJ.concertName(SJ.tonicMidiNear(v, 60) - i.shift)}）` : ''}</option>`).join(''); };
    sync(); $('#sInst').onchange = () => { f = b = null; sync(); }; document.querySelectorAll('[data-dob]').forEach(x => x.onclick = () => { b = !!x.dataset.dob; sync(); }); $('#sKey').onchange = e => f = +e.target.value;
    $('#sOk').onclick = () => { st.inst = $('#sInst').value; st.doB = b === null || b === !!inst().doB ? null : b; const v = +$('#sKey').value; st.fifths = v === inst().fifths ? null : v; st.a4 = A.a4 = +$('#sA4').value; save(); home(); };
  }

  // 歌いやすい高さへ、フレーズごとまとめてオクターブ移す。
  // ＋−のボタン：押すと1回、押し続けると続けて動く
  function hold(b, fn) { let t = 0, held = false; const off = () => clearTimeout(t); b.onpointerdown = () => { held = false; off(); const go = () => { if (!b.isConnected || b.disabled) return; held = true; fn(); t = setTimeout(go, 70); }; t = setTimeout(go, 450); }; b.onpointerup = b.onpointerleave = b.onpointercancel = off; b.oncontextmenu = e => e.preventDefault(); b.onclick = () => { off(); if (held) held = false; else fn(); }; }
  // ホーム画面から開いたアプリは、閉じたつもりでも前の画面が残る。戻ってきたら新しい版を確かめ、ホームにいるときだけ開き直す
  function keepFresh() {
    let asked = false, fresh = false; const swap = () => { if (fresh && !document.hidden && !run && $('.today4')) location.reload(); };
    const reg = navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null), had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked && had) { fresh = true; swap(); } });
    document.addEventListener('visibilitychange', async () => { if (document.hidden) return; swap(); asked = true; (await reg)?.update().catch(() => {}); });
  }
  function voiceShift(midis) { if (st.voice === 'real' || !midis.length) return 0; const m = midis.reduce((a, b) => a + b, 0) / midis.length; return 12 * Math.round(((st.voice === 'low' ? 53 : 65) - m) / 12); }
  const weakness = m => { const n = st.notes[inst().id + m]; return n ? n.miss * 1.5 / n.n + Math.max(0, n.abs / n.n - 15) / 15 : 0; };
  function remember(m, cents) { const k = inst().id + m, n = st.notes[k] ||= { n: 0, abs: 0, sum: 0, miss: 0 }; if (n.n > 30) for (const q in n) n[q] *= .7; n.n++; if (cents === null) n.miss++; else { n.abs += Math.abs(cents); n.sum += cents; } }

  // ---------- 練習の共通部分
  const scoreBar = (r, i, n) => `<div class="bar"><button class="quit" data-go="home" aria-label="やめる">やめる</button><div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${r.log[k]?.grade.id || (k === i ? 'now' : '')}"></i>`).join('')}</div><b>${r.points.toLocaleString()}</b></div>`;
  const tell = c => Math.abs(c) <= 5 ? '±5セント以内' : `${Math.round(Math.abs(c))}セント${c > 0 ? '高め' : '低め'}`;
  async function settle(r, x) {
    r.log.push(x); r.points += x.grade.points; r.combo = x.grade.points ? r.combo + 1 : 0; r.maxCombo = Math.max(r.maxCombo, r.combo); if (x.midi !== undefined && x.cents !== undefined) remember(x.midi, x.cents);
    if (x.grade.id === 'hana') st.hana++; save(); const s = $('#stamp'); if (s) s.innerHTML = stamp(x.grade.id); if ($('#combo')) $('#combo').textContent = r.combo >= 2 ? r.combo + '連続' : ''; if (!r.quiet) A.sfx(x.grade.id, x.pc); duelHit(r, x.grade);
  }
  // 聴音・クイズのステージ：正解するほど会場が盛り上がる
  const duel = r => `<div class="duel${r.combo >= 3 ? ' fever' : ''}" style="${SJ.wall(r.mon)}"><canvas id="dh" data-hero></canvas><div class="heat"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(${r.heat})"></em></i></div><canvas id="dm" data-mon="${r.mon}" data-sing="1"></canvas></div>`;
  const startDuel = (r, mon) => Object.assign(r, { mon, heat: 0 });
  function duelHit(r, grade) {
    if (r.mon === undefined || !$('.duel')) return; const ok = grade.points > 0; r.heat = Math.min(1, r.heat + grade.points / (r.need || 8500)); $('#heat').style.transform = `scaleX(${r.heat})`; $('#dh').classList.add(ok ? 'hop' : 'oops'); if (ok) $('#dm').classList.add('hop');
    $('.duel').classList.toggle('fever', r.combo >= 3);
    const p = document.createElement('b'); p.className = 'dmg'; p.textContent = !ok ? 'MISS' : r.combo >= 3 ? `${r.combo}連続！` : '+' + grade.points; $('.duel').append(p);
  }

  // ---------- 聴音
  const inKey = m => SJ.keyAlters(fifths()).some((a, l) => SJ.mod(SJ.NAT[l] + a - m, 12) === 0);
  // クイズの進めかた：伴奏に乗って答えるか、自分のペースで答えるか
  const pace = () => `<div class="seg" role="radiogroup" aria-label="進めかた">${[['', 'ビートに乗って'], ['1', 'じっくり']].map(([v, t]) => `<button role="radio" aria-checked="${!!st.calm === !!v}" data-calm="${v}">${t}</button>`).join('')}</div><p class="sub" id="paceNote">${PACE[+!!st.calm]}</p>`;
  const PACE = ['伴奏に合わせて16問。正解すると奏者が増え、間違えると減ります。', '伴奏なしで10問。自分のペースで考えられます。'];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ear = guard(async lesson => {
    const r = begin(); await A.ready(); if (r.dead) throw STOP; r.log = []; r.points = 0; r.combo = r.maxCombo = 0; startDuel(r, lesson.id - 1); const i = inst(), f = fifths(), t0 = tonic(), qs = SJ.makeQuestions(lesson, t0, f, 10), up = voiceShift(qs.map(q => q.midi - i.shift));
    for (let k = 0; k < qs.length; k++) {
      const q = qs[k]; let opts = lesson.degs.map(d => SJ.degreeNote(t0, f, d));
      if (lesson.chroma) { const near = [...opts, ...opts.flatMap(n => [-1, 1].map(c => SJ.degreeNote(t0, f, n.deg, c))).filter(n => !inKey(n.midi))].filter(n => n.midi !== q.midi && Math.abs(n.alter) <= 1 && Math.abs(n.midi - q.midi) <= 4); const pick = []; for (const n of shuffle(near)) if (pick.length < 3 && !pick.some(p => p.midi === n.midi)) pick.push(n); opts = [...pick, q].sort((a, b) => a.midi - b.midi); }
      const width = Math.min(720, app().clientWidth - 8), B = SJ.drawQuestion(q, i.clef, f, width, { hide: true, H: 150, s: 12 });
      frame(`${scoreBar(r, k, 10)}${duel(r)}<div class="board small"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div></div><p id="say" class="say" aria-live="polite">主音、次の音…</p>
        <div class="opts keys" style="--n:${opts.length}">${opts.map((n, x) => `<button data-m="${n.midi}" style="--h:${x};--c:${SJ.tone(n.d)[0]}"><b>${SJ.solfa(n)}</b>${opts.filter(o => SJ.solfa(o) === SJ.solfa(n)).length > 1 ? `<small>${n.midi === Math.max(...opts.filter(o => SJ.solfa(o) === SJ.solfa(n)).map(o => o.midi)) ? '上' : '下'}</small>` : ''}</button>`).join('')}</div><div class="row"><button id="again">もう一度聴く</button></div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll(app());
      const ask = () => { A.silence(); const t = A.ctx.currentTime + .08; A.tone(t0 - i.shift + up, t, .6); A.tone(q.midi - i.shift + up, t + .8, .9); }; $('#again').onclick = ask; ask(); r.answer = q.midi;
      let tries = 0, done = false; await new Promise((ok, no) => { const poll = setInterval(() => { if (r.dead) { clearInterval(poll); no(STOP); } else if (done) { clearInterval(poll); ok(); } }, 50);
        document.querySelectorAll('.opts button').forEach(b => b.onclick = () => { if (done || b.disabled) return; if (+b.dataset.m === q.midi) { b.classList.add('ok'); done = true; } else { tries++; b.disabled = true; A.silence(); A.tone(+b.dataset.m - i.shift + up, A.ctx.currentTime + .05, .5); $('#say').textContent = `今のが${b.querySelector('b').textContent}。もう一度聴いてください`; if (tries >= 2) done = true; else setTimeout(() => { if (!r.dead && !done) ask(); }, 800); } }); });
      document.querySelector(`.opts [data-m="${q.midi}"]`).classList.add('ok'); $('#q').innerHTML = SJ.drawQuestion(q, i.clef, f, width, { H: 150, s: 12 }).inner;
      await settle(r, { grade: [SJ.GRADES[0], SJ.GRADES[2], SJ.MISS][tries], label: SJ.solfa(q) }); $('#say').textContent = tries >= 2 ? `正解は ${SJ.solfa(q)}` : SJ.solfa(q); if (tries >= 2) A.tone(q.midi - i.shift + up, A.ctx.currentTime + .2, .9); await sleep(tries >= 2 ? 1700 : 950, r);
    }
    result(r, { mon: r.mon, win: r.heat >= .5, total: 10, key: 'ear-' + lesson.id, title: `聴きとり ${lesson.id}. ${lesson.title}`, retry: () => ear(lesson), lesson, play: ear });
  });

  // ---------- 移調・ドイツ音名のクイズ（4択10問）
  // next(k) が1問を返す：{ ins, n 楽譜の音, hide, head, sub, ask, right, wrong, label, tell, concert }
  const makers = {};
  const quizzes = (key, title, mon, make) => { makers[key] = make; const go = guard(async () => {
    const r = begin(); await A.ready(); if (r.dead) throw STOP; r.log = []; r.points = 0; r.combo = r.maxCombo = 0; startDuel(r, mon); const next = make(inst());
    for (let k = 0; k < 10; k++) {
      const q = next(k), width = Math.min(720, app().clientWidth - 8), draw = hide => SJ.drawQuestion(q.n, q.ins.clef, SJ.askKey(), width, { hide, also: q.also, H: 185, s: 12 }), B = draw(q.hide);
      frame(`${scoreBar(r, k, 10)}${duel(r)}<div class="board small ask"><svg id="q" viewBox="0 0 ${width} ${B.H}" width="${width}" height="${B.H}">${B.inner}</svg><div id="stamp"></div><div class="name"><b>${q.head}</b><small>${q.sub}</small></div></div>
        <div class="timer"><i></i></div><p id="say" class="say talk up">${q.ask}</p><div class="opts four">${shuffle([q.right, ...q.wrong]).map(v => `<button data-v="${v}"><b>${v}</b>${SJ.concertRead(v) ? `<small>${SJ.concertRead(v)}</small>` : ''}</button>`).join('')}</div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll(app());
      r.answer = q.right; let pick = null; const t = performance.now(); document.querySelectorAll('.opts button').forEach(b => b.onclick = () => pick ??= b);
      while (!pick) await sleep(50, r); $('.timer').classList.add('stop'); const ok = pick.dataset.v === q.right, sec = (performance.now() - t) / 1000; pick.classList.add(ok ? 'ok' : 'ng'); document.querySelector(`.opts [data-v="${q.right}"]`).classList.add('ok');
      $('#q').innerHTML = draw(false).inner; await settle(r, { grade: ok ? sec < 5 ? SJ.GRADES[0] : sec < 10 ? SJ.GRADES[1] : SJ.GRADES[2] : SJ.MISS, label: q.label, pc: SJ.mod(q.concert, 12) });
      $('#say').textContent = q.tell; A.tone(q.concert + 12 * Math.round((62 - q.concert) / 12), A.ctx.currentTime + .35, .7); await sleep(ok ? 1300 : 2400, r);
    }
    result(r, { mon, win: r.heat >= .5, total: 10, key, title, retry: go, note: 'PERFECTは5秒以内、GREATは10秒以内の正解です。' });
  }); return go; };
  const quiz = quizzes('quiz', '実音クイズ', 1, i => { const used = new Set(); return k => {
    if (used.size > 15) used.clear(); let toConcert, m, id; do { toConcert = Math.random() < .5; m = i.base - 5 + (Math.random() * 13 | 0); id = toConcert + '' + SJ.mod(m, 12); } while (used.has(id) || (k < 5 && /[♭♯♮]/.test(SJ.solfa(SJ.spell(m, -1))) && Math.random() < .8)); used.add(id);
    const W = x => SJ.solfa(SJ.spell(x, -1)), C = x => SJ.concertName(x), CR = x => `${C(x)}（${SJ.concertRead(C(x))}）`, name = x => toConcert ? C(x - i.shift) : W(x), right = name(m), wrong = [];
    for (const d of shuffle([i.shift, -i.shift, 1, -1, 2, -2, 5, 7, 3, -3])) { const v = name(m + d); if (v !== right && !wrong.includes(v) && wrong.length < 3) wrong.push(v); }
    const n = { ...SJ.spell(m, -1), midi: m }; return { ins: i, n, also: SJ.octave(n, i.clef), hide: !toConcert, head: toConcert ? W(m) : C(m - i.shift), sub: toConcert ? '楽譜の音' : `${SJ.concertRead(C(m - i.shift))}（実音）`, ask: toConcert ? `自分の楽譜の「${W(m)}」。実音は？` : `「実音${CR(m - i.shift)}ください」。自分の楽譜ではどの音？`, right, wrong, label: W(m), tell: `楽譜の${W(m)} ＝ 実音の${CR(m - i.shift)}`, concert: m - i.shift };
  }; });
  const german = quizzes('german', 'ドイツ音名クイズ', 4, i => {
    const EASY = ['C', 'D', 'F', 'G', 'A', 'B♭'], all = SJ.germanFor(i), easy = shuffle(all.filter(n => EASY.includes(n.name))).slice(0, 3), list = [...easy, ...shuffle(all.filter(n => !EASY.includes(n.name))).slice(0, 7)]; while (list.length < 10) list.push(all.find(n => !list.includes(n)));
    return k => { const n = list[k], sp = m => ({ ...SJ.spell(m, n.alter > 0 ? 3 : -3), midi: m }), pc = m => SJ.mod(m, 12), right = SJ.solfa(n), wrong = [], used = [pc(n.midi)];
      // 誤答：移調を忘れた音、逆向きに移調した音、半音違い、隣の音名
      const near = shuffle([-1, 1].flatMap(c => [sp(n.midi + c), sp(n.midi + 2 * c), sp(n.midi + 3 * c)]));
      for (const x of [sp(n.concert), sp(n.concert - i.shift), ...near]) if (wrong.length < 3 && !used.includes(pc(x.midi)) && !wrong.includes(SJ.solfa(x))) { wrong.push(SJ.solfa(x)); used.push(pc(x.midi)); }
      const t = SJ.twin(n); return { ins: i, n, also: SJ.octave(n, i.clef), hide: true, head: n.name, sub: n.read, ask: `「${n.read}」。${i.name}の楽譜では？`, right, wrong, label: right, tell: `${n.name}（${n.read}） ＝ 楽譜の${right}${t ? `（${SJ.solfa(t)}と同じ高さ）` : ''}`, concert: n.concert }; };
  });

  // 課題の進みを記録し、達成した分の文を返す
  const gain = list => { const got = list.flatMap(([k, n]) => n ? SJ.play.event(st, k, n) : []); save(); return got; };
  // ---------- 成績表
  function advice(log) {
    const c = log.filter(x => x.cents !== null && x.cents !== undefined).map(x => x.cents); if (c.length < 3) return log.some(x => !x.grade.points) ? '間違えた音だけ、もう一度ゆっくり聴いてみましょう。' : '';
    const m = c.reduce((a, b) => a + b, 0) / c.length; if (Math.abs(m) > 60) return `目標の音より${m > 0 ? '高い' : '低い'}音を歌っています。「歌う練習」の手本ありで、1音ずつ確かめましょう。`; if (m > 12) return `全体に${Math.round(m)}セント高めです。力を抜いて、音の真ん中を狙ってみましょう。`; if (m < -12) return `全体に${Math.round(-m)}セント低めです。息をしっかり流して、少し上を狙ってみましょう。`;
    const w = [...log].filter(x => x.cents !== null).sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents))[0]; return Math.abs(w.cents) > 20 ? `${w.label}が${Math.round(Math.abs(w.cents))}セント${w.cents > 0 ? '高め' : '低め'}でした。この音だけ伸ばして確かめると安定します。` : '高さの偏りがなく、とても安定しています。';
  }
  function result(r, o) {
    run = null; const game = o.win !== undefined, max = (o.total || r.log.length) * 1000, rate = max ? r.points / max : 0, rk = SJ.rank(rate), old = st.best[o.key], better = (!game || o.win) && (!old || rate > old.rate); if (better) st.best[o.key] = { rank: rk, rate };
    const star = rate >= .9 ? 3 : rate >= .75 ? 2 : 1, good = game ? o.win : rate >= .65, opened = game && o.win && o.live && !st.clear[o.live.id]; if (o.live && o.win) st.clear[o.live.id] = Math.max(star, st.clear[o.live.id] || 0);
    const hits = r.log.filter(x => x.grade.points).length, clean = r.log.length >= 10 && hits === r.log.length, coins = Math.round(r.points / 1500) + (o.win && o.live ? 10 : 0) + (clean ? 10 : 0), got = (st.coins += coins, gain([['perfect', r.log.filter(x => x.grade.id === 'hana').length], ['combo', r.maxCombo || 0], ...(o.live && o.win ? [['live', 1]] : []), ...(/^(quiz$|german$|read-)/.test(o.key) ? [['quiz', hits]] : [])]));
    const next = o.live ? SJ.LIVES[o.live.id] : o.lesson && SJ.LESSONS.find(l => l.id === o.lesson.id + 1), hasC = r.log.some(x => x.cents !== undefined && x.cents !== null);
    // ホームから始めたときは、練習→ライブ→次の章の順に案内する
    const guide = subject === 'home' && good && (o.lesson && /^sing/.test(o.key) && !st.clear[o.lesson.id] ? ['ライブへ進む', () => stageCard(o.lesson.id)] : o.live ? [next ? '次の章へ' : 'ホームへ', () => home()] : null);
    frame(`${game ? `<div class="banner ${o.win ? 'win' : 'lose'}"${o.win ? ` style="${SJ.wall(o.mon)}"` : ''}>${o.win ? '<div class="confetti">' + Array.from({ length: 24 }, (_, i) => `<i style="--x:${i * 4.2}%;--d:${(i * 7 % 10) / 8}s;--c:${[...SJ.INKS[o.mon], '#fff', SJ.INKS[o.mon][0]][i % 4]}"></i>`).join('') + '</div>' : ''}<h1>${!o.win ? 'あと一歩' : o.live || /^live/.test(o.key) ? 'ライブ大成功！' : clean ? 'ノーミス！' : 'クリア！'}</h1><div class="perch"><canvas data-hero data-happy="${o.win ? 1 : 0}"></canvas><canvas data-mon="${o.mon}" data-sing="${o.win ? 1 : 0}"></canvas></div>${o.win ? stars(star) : '<p>盛り上がりが半分に届きませんでした。</p>'}</div>` : '<header class="top"><h1>成績表</h1></header>'}<div class="card report"><p class="sub">${esc(o.title)}</p><div class="rk r${rk}"><b>${rk}</b></div><p class="pts">${r.points.toLocaleString()}<small> / ${max.toLocaleString()}点${old && better ? '　自己ベスト' : ''}</small></p>
      <p class="sub">PERFECT ${r.log.filter(x => x.grade.id === 'hana').length}　最大${r.maxCombo || 0}コンボ</p><p class="earn"><span class="coin">+${coins}</span>${clean ? '<small>ノーミスボーナス +10を含む</small>' : ''}</p>${got.map(t => `<p class="new">${t}</p>`).join('')}${opened && next ? `<p class="new">新しい会場「${next.venue}」に進めます</p>` : ''}
      ${hasC ? `<div class="chart" aria-label="音ごとのずれ">${r.log.map(x => `<div><i class="${x.grade.id}" style="--y:${x.cents === null || x.cents === undefined ? 0 : SJ.clamp(x.cents, -50, 50)}">${x.cents === null || x.cents === undefined ? '×' : ''}</i><span>${esc(x.label)}</span></div>`).join('')}</div><p class="sub">点が中央の線より上なら高め、下なら低め。上下の端は50セントです。</p>` : `<div class="marks">${r.log.map(x => `<span class="${x.grade.id}">${esc(x.label)}</span>`).join('')}</div>`}
      <p class="lead">${advice(r.log)}</p>${o.note ? `<p class="sub">${o.note}</p>` : ''}
      <button class="go" id="rNext">${guide ? guide[0] : next && good ? `次${o.live ? 'の会場' : 'の練習'}へ` : 'もう一度'}</button><div class="row">${guide || next && good ? '<button id="rRetry">もう一度</button>' : ''}<button id="rBack">戻る</button></div></div>`); $('#rBack').onclick = () => o.back ? o.back() : home();
    SJ.paintAll(app()); $('#rNext').onclick = () => guide ? guide[1]() : next && good ? (o.live ? stageCard(next.id) : o.play(next)) : o.retry(); if ($('#rRetry')) $('#rRetry').onclick = o.retry;
  }

  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.stage) stageCard(+d.stage); else if (d.live) SJ.live.stage(SJ.LIVES[d.live - 1]); else if (d.ears) { st.ears = d.ears === '1'; save(); document.querySelectorAll('[data-ears]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#earsNote').textContent = EARS[+d.ears]; } else if (d.go === 'home') home(); else if (d.go === 'setup') setup(); else if (d.tab) home(d.tab);
    else if (d.mode) { st.mode = d.mode; save(); if (subject === 'lesson') { deskLesson(); return; } document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#modeNote').textContent = MODE_GAME[d.mode]; } else if (d.voice) { st.voice = d.voice; save(); document.querySelectorAll('[data-voice]').forEach(x => x.setAttribute('aria-checked', x === b)); }
    else if (d.lesson) (subject === 'ear' ? ear : SJ.arcade.sing)(SJ.LESSONS[d.lesson - 1]); else if (d.calm !== undefined) { st.calm = !!d.calm; save(); document.querySelectorAll('[data-calm]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#paceNote').textContent = PACE[+st.calm]; } else if (d.quiz) st.calm ? quiz() : SJ.groove.quiz('quiz', '実音クイズ', 1); else if (d.german) st.calm ? german() : SJ.groove.quiz('german', 'ドイツ音名クイズ', 4); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && run) { end(); A.micOff(); if (run === null && app().classList.contains('play')) { home(); toast('画面を離れたので、練習を止めました。'); } } });
  Object.assign(SJ, { keepFresh, boot: () => { A.a4 = st.a4; SJ.look = SJ.play.look(st); SJ.page(); home(); }, ui: { $, esc, frame, home, toast, remember, weakness, MODES, begin, end, sleep, guard, STOP, save, voiceShift, hold, inst, fifths, settle, result, tell, stamp, keyName, makers, pace, earsPick, drills, duel, scoreBar, stars, starOf, shuffle, gain, get st() { return st; }, get run() { return run; } } });
})();
