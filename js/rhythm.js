// リズム聞き取り：カウントのあとに2小節のリズムを鳴らし、合う楽譜を4つから選ぶ。テンポはいつも100
globalThis.SJ = globalThis.SJ || {};
(() => {
  const A = SJ.audio, U = SJ.ui, $ = U.$, BEAT = 60 / 100;
  // 1拍か2拍のまとまり。[音の長さ（4分音符＝1）, 記号]。記号は . 付点、r 休符。tri は三連符
  const CELLS = {
    q: ['四分音符', 1, [[1]]], R: ['四分休符', 1, [[1, 'r']]], ee: ['八分音符2つ', 1, [[.5], [.5]]], rE: ['八分休符＋八分音符', 1, [[.5, 'r'], [.5]]],
    ssss: ['16分音符4つ', 1, [[.25], [.25], [.25], [.25]]], ess: ['八分＋16分2つ', 1, [[.5], [.25], [.25]]], sse: ['16分2つ＋八分', 1, [[.25], [.25], [.5]]], ses: ['16分＋八分＋16分', 1, [[.25], [.5], [.25]]],
    rsss: ['16分休符＋16分3つ', 1, [[.25, 'r'], [.25], [.25], [.25]]], ress: ['八分休符＋16分2つ', 1, [[.5, 'r'], [.25], [.25]]], rse: ['16分休符＋16分＋八分', 1, [[.25, 'r'], [.25], [.5]]], rer: ['16分休符＋八分＋16分', 1, [[.25, 'r'], [.5], [.25]]],
    des: ['付点八分＋16分', 1, [[.5, '.'], [.25]]], sde: ['16分＋付点八分', 1, [[.25], [.5, '.']]],
    t3: ['三連符', 1, [[.5], [.5], [.5]], true], tr: ['三連符の中抜き', 1, [[.5], [.5, 'r'], [.5]], true], tle: ['三連符の最後抜き', 1, [[.5], [.5], [.5, 'r']], true], tre: ['三連符の頭抜き', 1, [[.5, 'r'], [.5], [.5]], true],
    h: ['二分音符', 2, [[2]]], de: ['付点四分＋八分', 2, [[1, '.'], [.5]]], eqe: ['八分＋四分＋八分', 2, [[.5], [1], [.5]]], T2: ['2拍三連', 2, [[1], [1], [1]], true],
  };
  // 名前のあとの ~ は、最後の音を次の拍の頭へタイでつなぐ印
  const cell = c => CELLS[c.replace('~', '')], nameOf = c => cell(c)[0] + (c.endsWith('~') ? '（次の拍へタイ）' : '');
  const len = ([v, m], tri) => v * (m === '.' ? 1.5 : 1) * (tri ? 2 / 3 : 1);
  // 段階。番号は記録用で、並べる順は ORDER。at は2拍の組を置ける拍（0から）。one・two は、聞き違えやすいものどうしの組（空白でつなぐと1拍ずつ並べる）。fill はほかの拍を埋めるもの
  const LEVELS = {
    1: ['基本', '四分音符・八分音符・休符', { one: [['q', 'ee', 'R']], two: [['h', 'q q', 'q ee', 'ee q']], fill: ['q', 'q', 'ee'] }],
    2: ['付点四分と裏拍', '付点四分・八分休符', { one: [['q', 'ee', 'rE', 'R']], two: [['de', 'q ee', 'eqe', 'ee q']], fill: ['q', 'q', 'ee'] }],
    3: ['16分音符', '16分の並びかた・付点八分', { one: [['ssss', 'ess', 'sse', 'ee'], ['ses', 'ess', 'sse', 'des'], ['sde', 'des', 'ee', 'ses']], two: [], fill: ['q', 'ee', 'q'] }],
    4: ['三連符', '三連符と、一部が休みの形', { one: [['t3', 'ee', 'tr', 'tre'], ['t3', 'tr', 'tle', 'tre']], two: [], fill: ['q', 'q', 'ee'] }],
    6: ['タイ', '拍の頭や小節の頭をまたぐ音', { one: [], two: [['ee~ ee', 'ee ee', 'q~ ee', 'q ee'], ['ee~ q', 'ee q', 'q~ ee', 'q ee'], ['q~ sse', 'q sse', 'q~ ess', 'q ess'], ['ess~ ee', 'ess ee', 'ee~ ee', 'ee ee']], fill: ['q', 'q', 'ee'], at: [1, 3, 3, 5] }],
    7: ['16分休符', '16分休符・八分休符＋16分', { one: [['rsss', 'ssss', 'ress', 'tre'], ['rse', 'sse', 'rsss', 'ress'], ['rer', 'ses', 'rsss', 'rE']], two: [], fill: ['q', 'q', 'ee'] }],
    5: ['迷いやすいリズム', '中抜きの三連符と付点八分', { one: [['tr', 'des', 'ee', 'ses'], ['tr', 'des', 't3', 'ess'], ['t3', 'ses', 'sse', 'ess']], two: [['T2', 'eqe', 'de', 'q ee']], fill: ['q', 'q', 'ee'] }],
  };
  const ORDER = [1, 2, 3, 7, 4, 6, 5], blind = lv => !U.st.rhythmOpen && ORDER.indexOf(lv) >= 3; // blind：4つ目の段階からは、鳴り終わるまで楽譜を見せない（設定で変えられる）
  // まとまりの並び → 音の一覧 { t 始まり（拍）, d 長さ, rest, tied 前の音からタイでつながる }
  const notes = cells => { let t = 0; return cells.flatMap((c, k) => { const [, , ns, tri] = cell(c); return ns.map((n, i) => { const o = { t, d: len(n, tri), v: n[0], dot: n[1] === '.', rest: n[1] === 'r', tri: !!tri, k, tied: !i && !!k && cells[k - 1].endsWith('~') }; t += o.d; return o; }); }); };
  const onsets = cells => notes(cells).filter(n => !n.rest && !n.tied).map(n => n.t.toFixed(3)).join();

  // 4択を作る。変える場所が2か所なら「両方・片方・片方・どちらも違う」、1か所なら4通り。どれも対等なので、見くらべるだけでは答えが分からない
  function ask(lv, rng = Math.random) {
    const { one, two, fill, at = [0, 2, 4, 6] } = LEVELS[lv][2], any = a => a[Math.floor(rng() * a.length)], mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    for (let n = 0; n < 500; n++) {
      // 8拍を fill で埋め、そのうち1か所か2か所（p 拍目から size 拍）を問題のリズムに替える
      const base = Array.from({ length: 8 }, () => any(fill)), twice = rng() < .6, spots = Array.from({ length: twice ? 2 : 1 }, () => { const big = two.length && (!one.length || rng() < .4); return { p: big ? any(at) : Math.floor(rng() * 8), size: big ? 2 : 1, set: mix(any(big ? two : one)) }; }).sort((a, b) => a.p - b.p);
      if (twice && spots[0].p + spots[0].size > spots[1].p) continue;
      const make = picks => { const q = base.map(c => [c]); spots.forEach(({ p, size }, i) => { q[p] = picks[i].split(' '); if (size === 2) q[p + 1] = []; }); return q.flat(); };
      const opts = twice ? [0, 1].flatMap(a => [0, 1].map(b => make([spots[0].set[a], spots[1].set[b]]))) : spots[0].set.length < 4 ? null : spots[0].set.slice(0, 4).map(c => make([c]));
      // 曲の頭は必ず音から始める。聴いて区別できる（音の出る所が違う）ものだけを出す
      if (!opts || opts.some(o => notes(o)[0].rest) || new Set(opts.map(onsets)).size < 4) continue;
      return { opts: mix(opts), right: Math.floor(rng() * 4) };
    }
    throw Error('問題を作れませんでした。');
  }
  // 選んだものと正解の違い：[何小節目, 何拍目, 正解の名前, 選んだものの名前]
  function diff(right, pick) { const at = cells => { let t = 0; return cells.map(c => { const o = [t, c]; t += cell(c)[1]; return o; }); }, a = at(right), b = at(pick), over = (list, t0, t1) => list.filter(([t, c]) => t < t1 && t + cell(c)[1] > t0).map(x => nameOf(x[1])).join('・');
    for (let t = 0; t < 8; t++) { const x = a.find(q => q[0] === t), y = b.find(q => q[0] === t); if (x && y && x[1] !== y[1]) { const w = Math.max(cell(x[1])[1], cell(y[1])[1]); return [(t >> 2) + 1, t % 4 + 1, over(a, t, t + w), over(b, t, t + w)]; } } return null; }

  // ---------- 楽譜：1本線。同じ拍は、4つの選択肢で横の位置をそろえる
  const WIDE = n => n.v >= 1 ? 2.6 : n.v === .25 ? 1.5 : n.dot ? 2.2 : n.tri ? 1.65 : 1.9;
  function widths(list) { const w = []; for (const cells of list) { let t = 0; for (const c of cells) { const [, b, ns, tri] = cell(c), need = c === 'eqe' ? 4.6 : c === 'de' ? 3.8 : b === 2 ? 3 : ns.reduce((a, [v, m]) => a + WIDE({ v, dot: m === '.', tri }), 0) + (c === 'rE' ? 1.2 : .7); for (let k = 0; k < b; k++, t++) w[t] = Math.max(w[t] || 0, need); } } return w; }
  function draw(cells, wid, width) {
    const bars = Math.ceil(wid.length / 4), unit = (width - 6) / (wid.reduce((a, b) => a + b, 0) + bars * .9), s = Math.min(8.5, unit), H = Math.round(s * 6.6), y = H - s * 1.45, g = (name, x, yy = y) => `<path transform="translate(${x.toFixed(1)} ${yy.toFixed(1)}) scale(${(s / 360).toFixed(5)} ${(-s / 360).toFixed(5)})" d="${SJ.GLYPHS[name]}"/>`;
    const start = []; let x = 3; wid.forEach((w, k) => { if (k % 4 === 0) x += unit * .6; start.push(x); x += w * unit; if (k % 4 === 3) x += unit * .3; }); start.push(x);
    const edge = [3, ...Array.from({ length: bars }, (_, b) => b === bars - 1 ? width - 3 : start[b * 4 + 4] - unit * .6)], line = (x0, y0, x1, y1, w, c = 'currentColor') => `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${c}" stroke-width="${w.toFixed(1)}"/>`;
    let o = line(3, y, width - 3, y, 1, '#8d80a5') + edge.map(e => line(e, y - 2 * s, e, y + s * .9, 1.4)).join(''), t = 0; const top = y - 3.3 * s, all = notes(cells); let i = 0, from = 0;
    for (const c of cells) { const [, b, ns, tri] = cell(c), x0 = start[t], x1 = start[t + b] - (t + b < wid.length && (t + b) % 4 === 0 ? unit * .9 : 0), sum = ns.reduce((a, [v, m]) => a + WIDE({ v, dot: m === '.', tri }), 0); let run = 0; const q = ns.map(([v, m]) => { const n = all[i++], px = x0 + (b === 2 ? (n.t - t) / 2 : run / sum) * (x1 - x0); run += WIDE(n); return { ...n, x: px, sx: px + s * 1.1 }; });
      if (q[0].tied) { const a = from + s * .9, z = q[0].x + s * .3, m = (a + z) / 2, ty = y + s * .65; o += `<path class="tie" d="M${a.toFixed(1)} ${ty.toFixed(1)}Q${m.toFixed(1)} ${(ty + s * 1.25).toFixed(1)} ${z.toFixed(1)} ${ty.toFixed(1)}Q${m.toFixed(1)} ${(ty + s * .5).toFixed(1)} ${a.toFixed(1)} ${ty.toFixed(1)}Z"/>`; } from = q.at(-1).x;
      for (const n of q) { let p = ''; if (n.rest) p = g(n.v === 1 ? 'restQuarter' : n.v === .5 ? 'rest8th' : 'rest16th', n.x); else { p = g(n.v === 2 ? 'noteheadHalf' : 'noteheadBlack', n.x) + line(n.sx, y - s * .15, n.sx, top, 1.3); if (n.dot) p += `<circle cx="${(n.x + s * 1.65).toFixed(1)}" cy="${(y - s * .5).toFixed(1)}" r="${(s * .2).toFixed(1)}"/>`; } o += `<g class="rn" data-t="${n.t.toFixed(3)}" data-d="${n.d.toFixed(3)}">${p}</g>`; }
      // 連桁（つなぐ音が1つだけなら旗）
      const fl = b === 1 ? q.filter(n => !n.rest && n.v < 1) : []; if (fl.length > 1) { const th = s * .5, lv2 = top + s * .8; o += line(fl[0].sx - .6, top + th / 2, fl.at(-1).sx + .6, top + th / 2, th); fl.forEach((n, k) => { if (n.v !== .25) return; if (fl[k + 1]?.v === .25) o += line(n.sx - .6, lv2 + th / 2, fl[k + 1].sx + .6, lv2 + th / 2, th); else if (fl[k - 1]?.v !== .25) { const d = k ? -1 : 1; o += line(n.sx, lv2 + th / 2, n.sx + d * s * .9, lv2 + th / 2, th); } }); }
      else for (const n of q) if (!n.rest && n.v < 1) o += g(n.v === .25 ? 'flag16thUp' : 'flag8thUp', n.sx - .5, top);
      if (tri) { const l = q[0].x, r = q.at(-1).sx + 1, mid = (l + r) / 2, ty = top - s * .55; o += `<text x="${mid.toFixed(1)}" y="${(ty + s * .25).toFixed(1)}" font-size="${(s * 1.5).toFixed(1)}" text-anchor="middle">3</text>`; if (b === 2 || q.some(n => n.rest)) o += line(l, ty - s * .2, mid - s * .7, ty - s * .2, 1.1) + line(mid + s * .7, ty - s * .2, r, ty - s * .2, 1.1) + line(l, ty - s * .2, l, ty + s * .25, 1.1) + line(r, ty - s * .2, r, ty + s * .25, 1.1); }
      t += b; }
    return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" aria-hidden="true">${o}</svg>`;
  }

  // ---------- 音。カウント4つ → リズム。戻り値はリズムの頭の時刻
  function play(cells, { beat = false, count = 4 } = {}) {
    A.silence(); const t = A.ctx.currentTime + .1, go = t + count * BEAT, i = U.inst(), m0 = SJ.tonicMidiNear(U.fifths(), i.base) - i.shift, m = m0 + 12 * Math.round((67 - m0) / 12), total = cells.reduce((a, c) => a + cell(c)[1], 0);
    for (let k = 0; k < count + (beat ? total : 0); k++) A.wood(t + k * BEAT, k % 4 === 0);
    // 休符や同じ高さの続く音が聞き分けられるよう、音と音のあいだを少しあける
    const sung = []; for (const n of notes(cells)) if (n.tied) sung.at(-1).d += n.d; else if (!n.rest) sung.push({ ...n });
    for (const n of sung) A.tone(m, go + n.t * BEAT, Math.min(n.d * BEAT * .82, n.d * BEAT - .035), .5);
    return go;
  }
  const light = (svg, t) => svg?.querySelectorAll('.rn').forEach(n => n.classList.toggle('on', t >= +n.dataset.t && t < +n.dataset.t + +n.dataset.d));

  const PAIR = ['tr', 'des', 'ee'], BEATS = ['カウントだけ', '拍も鳴らす'];
  function desk(el) {
    el.innerHTML = `${U.drills()}${U.coach(3, 'カウントのあとに2小節のリズムが鳴るよ。同じ楽譜を選ぼう。')}
      <div class="levels">${ORDER.map((n, k) => [n, k, ...LEVELS[n]]).map(([n, k, t, d]) => `<button data-rhythm="${n}"><em>${k + 1}</em><span><b>${t}</b><small>${d}</small></span>${U.stars(U.starOf('rhythm-' + n))}</button>`).join('')}</div>
      <h3>4〜7の楽譜を出すとき</h3><div class="seg" role="radiogroup" aria-label="4〜7の楽譜を出すとき">${['鳴り終わってから', '最初から'].map((t, k) => `<button role="radio" aria-checked="${+!!U.st.rhythmOpen === k}" data-ropen="${k}">${t}</button>`).join('')}</div>
      <h3>リズムが鳴っているあいだ</h3><div class="seg" role="radiogroup" aria-label="リズムが鳴っているあいだ">${BEATS.map((t, k) => `<button role="radio" aria-checked="${+!!U.st.rhythmBeat === k}" data-rbeat="${k}">${t}</button>`).join('')}</div><p class="sub">難しいときは「拍も鳴らす」にすると、拍の頭が分かります。</p>
      <h3>迷いやすい形の聴き比べ</h3><div class="just rcomp">${PAIR.map(c => `<div><p><b>${cell(c)[0]}</b></p>${draw([c, c], widths([[c, c]]), 112)}<button data-rhear="${c}">聴く</button></div>`).join('')}</div><p class="sub">四分音符＝100、4分の4拍子です。</p>`;
  }
  const hear = async c => { await A.ready(); play([c, c, c, c], { beat: true, count: 0 }); };

  const quiz = U.guard(async lv => {
    const r = U.begin(); await A.ready(); if (r.dead) throw U.STOP; Object.assign(r, { log: [], points: 0, combo: 0, maxCombo: 0 }); U.startDuel(r, 3); const mixed = new Map(); let last = '';
    for (let k = 0; k < 10; k++) {
      let q; do q = ask(lv); while (q.opts[q.right].join() === last); last = q.opts[q.right].join(); const width = Math.min(560, $('#app').clientWidth - 36), wid = widths(q.opts), beat = !!U.st.rhythmBeat;
      U.frame(`${U.scoreBar(r, k, 10)}${U.duel(r)}<div class="rsay"><p id="say" class="say" aria-live="polite"></p><div id="stamp"></div></div>
        <div class="opts rhythm${blind(lv) ? ' wait' : ''}">${q.opts.map((o, n) => `<button ${blind(lv) ? 'disabled ' : ''}data-v="${n}" aria-label="${n + 1}番の楽譜">${draw(o, wid, width)}</button>`).join('')}</div><div class="row" id="rRow"><button id="again">もう一度聴く</button></div><p class="combo" id="combo"></p>`, 'play rplay'); SJ.paintAll($('#app'));
      const btn = n => document.querySelector(`.opts [data-v="${n}"]`), say = t => { if ($('#say') && $('#say').textContent !== t) $('#say').textContent = t; };
      let heard = 0, pick = null, go = play(q.opts[q.right], { beat }); $('#again').onclick = () => { heard++; go = play(q.opts[q.right], { beat }); }; document.querySelectorAll('.opts button').forEach(b => b.onclick = () => pick ??= b);
      r.answer = String(q.right); r.cells = q.opts[q.right];
      let hidden = blind(lv); while (!pick) { const b = (A.ctx.currentTime - go) / BEAT; if (hidden && b >= 8) { hidden = false; $('.opts').classList.remove('wait'); document.querySelectorAll('.opts button').forEach(x => x.disabled = false); } say(b < 0 ? `カウント ${Math.max(1, Math.floor(b) + 5)}` : b < 4 ? '1小節目' : b < 8 ? '2小節目' : 'どの楽譜？'); await U.sleep(30, r); }
      const n = +pick.dataset.v, ok = n === q.right; A.silence(); r.answer = null; document.querySelectorAll('.opts button').forEach(b => { b.onclick = null; b.classList.add(b === pick || b === btn(q.right) ? 'keep' : 'off'); }); if (!ok) pick.classList.add('ng'); btn(q.right).classList.add('ok'); $('#again').disabled = true;
      const d = ok ? null : diff(q.opts[q.right], q.opts[n]); if (d) { const key = [d[2], d[3]].sort().join('」と「'); mixed.set(key, (mixed.get(key) || 0) + 1); }
      await U.settle(r, { grade: ok ? SJ.GRADES[heard ? 1 : 0] : SJ.MISS, label: String(k + 1), pc: 0 });
      if (ok) { say('正解！'); await U.sleep(1100, r); continue; }
      // 間違えたら、どこが違ったかを示し、正解と選んだほうを聴き比べられる
      say(`${d[0]}小節目の${d[1]}拍目からは「${d[2]}」。選んだのは「${d[3]}」`); let now = null, next = false; const show = v => { light(btn(now?.v), -1); now = { v, go: play(q.opts[v], { beat: true, count: 0 }) }; };
      $('#rRow').innerHTML = '<button id="hRight">正解を聴く</button><button id="hPick">選んだほうを聴く</button><button id="next" class="go">次へ</button>'; $('#hRight').onclick = () => show(q.right); $('#hPick').onclick = () => show(n); $('#next').onclick = () => next = true; await U.sleep(600, r); if (!now && !next) show(q.right);
      while (!next) { if (now) light(btn(now.v), (A.ctx.currentTime - now.go) / BEAT); await U.sleep(30, r); } A.silence();
    }
    const top = [...mixed].sort((a, b) => b[1] - a[1])[0];
    U.result(r, { mon: 3, win: r.heat >= .5, total: 10, key: 'rhythm-' + lv, title: `リズム聞き取り　${LEVELS[lv][0]}`, retry: () => quiz(lv), note: `${top ? `聞き違えたのは「${top[0]}」。練習の画面で聴き比べられます。` : ''}1回で答えるとPERFECT、聴き直して答えるとGREATです。` });
  });

  document.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
    if (d.ropen) { U.st.rhythmOpen = d.ropen === '1'; U.save(); document.querySelectorAll('[data-ropen]').forEach(x => x.setAttribute('aria-checked', x === b)); } else if (d.rhythm) quiz(+d.rhythm); else if (d.rhear) hear(d.rhear).catch(x => U.toast(x.message)); else if (d.rbeat) { U.st.rhythmBeat = d.rbeat === '1'; U.save(); document.querySelectorAll('[data-rbeat]').forEach(x => x.setAttribute('aria-checked', x === b)); } });
  SJ.rhythm = { desk, ask, notes, onsets, diff, draw, widths, cell, CELLS, LEVELS, ORDER };
})();
