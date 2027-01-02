// ゲーム：声で操作する4種と、早押しの実音ラッシュ。譜面はすべて、選んだ楽器の移調譜。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const U = SJ.ui, A = SJ.audio, T = Math.PI * 2, P = SJ.play;
  const GAMES = {
    tap: { name: 'ドレミビート', mon: 5, unit: '曲クリア', text: '曲に乗って、音符をタップで演奏', aim: '譜面を速く読む', silent: true },
    run: { name: 'ボイスラン', mon: 0, unit: '個', text: '声の高さで上下に動き、輪をくぐる', aim: '音程を合わせる', how: ['手本の音が鳴る（手本なしなら、楽譜だけを見る）', '輪が届くまでに、同じ高さで声を伸ばす', 'だんだん速くなる。3回外すと終わり'], guide: true },
    rush: { name: '音取りラッシュ', mon: 5, unit: '音', text: '楽譜だけを見て、60秒で何音歌えるか', aim: '初見で歌う', how: ['最初に主音だけが鳴る', '楽譜に出た音を、手本なしで歌う。合えばすぐ次の音へ', '3音続けて合うと2秒増える。時間がなくなると終わり'] },
    relay: { name: 'メロディーリレー', mon: 2, unit: '音', text: '聴いただけで何音覚えられるか', aim: '耳と記憶', how: ['パートナーの歌を聴いて覚える。見えるのは最初の音だけ', '同じ順番で歌い返す。1音ごとに待つので、急がなくてよい', '成功すると1音増える。2回間違えると終わり'] },
    long: { name: 'ロングトーン', mon: 6, unit: '秒', text: '1つの音を何秒まっすぐ保てるか', aim: '音の安定', how: ['表示された音を歌う。自分の楽器で吹いてもよい', '声の線が光の帯から出ないように伸ばす', '帯はだんだん狭くなる。最長30秒'] },
    fast: { name: '実音ラッシュ', mon: 3, unit: '問', text: '実音クイズを、60秒で何問解けるか', aim: '実音の読み替え', how: ['実音か、自分の楽譜の音が出る', '対応する音を4つから選ぶ（歌わない）', '正解で時間が増え（最初は1秒、30問から0.4秒）、間違えると4秒減る'] },
  };
  const best = k => U.st.best['game-' + k]?.score || 0, show = v => Number.isInteger(v) ? v : v.toFixed(1);

  // ---------- 一覧
  // 今日の課題とコイン（ホームに置く）
  SJ.todayHTML = () => {
    const st = U.st, ms = P.missions(st), run = P.streak(st);
    return `<div class="purse"><b class="coin">${st.coins}</b>${run ? `<span>${run}日連続</span>` : ''}<button data-closet="1">着せ替え</button></div><h2>今日の課題</h2><ul>${ms.map(m => `<li class="${m.done ? 'done' : ''}"><span>${m.text}</span><i style="--r:${m.n / m.need}"></i><small>${m.done ? '達成' : `${m.n} / ${m.need}`}</small></li>`).join('')}</ul>`;
  };
  SJ.gameDesk = el => {
    el.innerHTML = `<h2 class="title">ゲーム</h2><div class="menu">${Object.entries(GAMES).map(([k, g]) => `<button data-game="${k}" style="--c:${SJ.INKS[g.mon][1]}"><canvas data-mon="${g.mon}" data-sing="1"></canvas><span><b>${g.name}</b><small>${g.text}</small><small class="aim">${g.aim}</small></span><em>${best(k) ? `<small>${k === 'tap' ? '' : '最高'}</small>${show(best(k))}<small>${g.unit}</small>` : ''}</em></button>`).join('')}</div>`;
  };
  function card(k) {
    if (k === 'tap') return SJ.doremi.page();
    const g = GAMES[k];
    U.frame(`<button class="back" data-tab="game">‹ ゲームの一覧</button><div class="intro" style="${SJ.wall(g.mon)}"><canvas data-mon="${g.mon}" data-sing="1"></canvas></div><div class="card center"><h1>${g.name}</h1><p class="lead center"><b>${U.inst().name}の${U.inst().shift % 12 ? '移調譜' : '譜面'}</b><br>${k === 'fast' ? '実音と楽譜の音' : U.keyName(U.fifths())}</p>${SJ.steps(g.how)}
      ${g.guide ? `<div class="seg" role="radiogroup" aria-label="手本">${[[1, '手本あり'], [0, '手本なし']].map(([v, t]) => `<button role="radio" aria-checked="${!!U.st.guide === !!v}" data-guide="${v}">${t}</button>`).join('')}</div><p class="sub">手本なしは、コインが1.5倍になります。</p>` : ''}
      <button class="go" data-start="${k}">始める</button><p class="sub center">${best(k) ? `最高 ${show(best(k))}${g.unit}` : 'まだ記録なし'}</p></div>`, 'stage'); SJ.paintAll(U.$('#app'));
  }
  function closet(part = 'hair') {
    const st = U.st, [, items] = P.ITEMS[part];
    U.frame(`<button class="back" data-tab="home">‹ ホーム</button><header class="top"><h1>着せ替え</h1><b class="coin">${st.coins}</b></header><div class="intro mirror" style="${SJ.wall(4)}"><canvas data-hero data-sing="1"></canvas></div><div class="card"><div class="seg" role="radiogroup" aria-label="着せ替える場所">${Object.entries(P.ITEMS).map(([k, v]) => `<button role="radio" aria-checked="${k === part}" data-closet="${k}">${v[0]}</button>`).join('')}</div>
      <div class="wear">${items.map(([id, name, color, price]) => `<button data-wear="${part}:${id}" aria-pressed="${(st.look[part] || items[0][0]) === id}">${color ? `<i style="background:${color}"></i>` : ''}<b>${name}</b><small>${P.owns(st, part, id) ? ((st.look[part] || items[0][0]) === id ? '着用中' : '持っている') : `<span class="coin">${price}</span>`}</small></button>`).join('')}</div>
      <p class="sub center">コインは、ライブ・ゲーム・練習と今日の課題で増えます。</p></div>`, 'stage'); SJ.paintAll(U.$('#app'));
  }

  // ---------- 声で操作するゲームの共通部分
  async function begin(k, lives, o = {}) {
    const r = U.begin(); await A.mic(!U.st.ears); if (r.dead) throw U.STOP; const gm = o.gm || GAMES[k], i = U.inst(), f = U.fifths(), t0 = SJ.tonicMidiNear(f, i.base), note = d => { const n = SJ.degreeNote(t0, f, d); return { ...n, deg: d, label: SJ.solfa(n) }; };
    const up = U.voiceShift((o.midis || [-1, 0, 2, 4, 7].map(d => note(d).midi)).map(m => m - i.shift)); Object.assign(r, { k, log: [], points: 0, combo: 0, maxCombo: 0, score: 0, lives, hush: 0, toC: n => n.midi - i.shift + up, note });
    U.frame(`${o.hud || `<div class="hud"><button class="quit" data-tab="game">やめる</button><div class="count"><b id="sc">0</b><small>${gm.unit}</small></div><div id="lv" class="lives" aria-label="残り"></div></div>`}<div class="arena"><canvas id="game" role="img" aria-label="${gm.name}"></canvas><div id="stamp"></div></div><p class="sub center part">${i.name}の${i.shift % 12 ? '移調譜' : '譜面'}・${U.keyName(f)}</p><div class="under"><p id="say" class="say" aria-live="polite"></p><div class="row" id="more"></div></div>`, 'play fight');
    const cv = U.$('#game'), g = cv.getContext('2d'), W = cv.parentNode.clientWidth, H = Math.round(SJ.clamp(innerHeight * (o.tall || .56), 300, 500)), size = () => { const K = SJ.fine(); cv.width = W * K; cv.height = H * K; g.setTransform(K, 0, 0, K, 0, 0); }, turn = SJ.pacer(size); cv.style.width = W + 'px'; size();
    const s = Math.min(SJ.clamp(H / 21, 15, 22), W / (15 + Math.abs(f))), base = H * .5 + 2 * s, low = i.clef === 'bass' ? 18 : 30, yOf = d => base - (d - low) * s / 2, hx = s * (7 + Math.abs(f)), nx = Math.max(W * .66, hx + s * 4), glyph = {}; for (const q in SJ.GLYPHS) glyph[q] = new Path2D(SJ.GLYPHS[q]);
    // 声の高さ（楽譜の音）→ 五線の上の位置。音階の音どうしの間は、まっすぐつなぐ
    const rungs = Array.from({ length: 29 }, (_, q) => note(q - 11)), posOf = m => { let q = 1; while (q < rungs.length - 1 && rungs[q].midi < m) q++; const a = rungs[q - 1], b = rungs[q]; return a.d + (m - a.midi) / (b.midi - a.midi) * (b.d - a.d); };
    const keys = SJ.keyAlters(f), [C1, C2] = SJ.INKS[gm.mon], fx = [], trail = [], S = { hue: null, tong: 0, y: H * .45, tilt: 0, heat: .1, joy: 0, oops: 0, cents: null, voice: false };
    const put = (q, x, y, c, z = s) => { g.save(); g.translate(x, y); g.scale(z / 360, -z / 360); g.fillStyle = c; g.fill(glyph[q]); g.restore(); };
    const word = (text, x, y, z, c = '#ffef5c', alpha = 1) => { g.globalAlpha = alpha; g.font = `${z}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = z / 4; g.strokeStyle = '#2b1248'; g.strokeText(text, x, y); g.fillStyle = c; g.fillText(text, x, y); g.globalAlpha = 1; };
    const boom = (x, y, c, n = 16) => { for (let q = 0; q < n; q++) { const a = Math.random() * T, v = 70 + Math.random() * 220; fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, life: .6, r: 3 + Math.random() * 4 }); } };
    const rays = t => { g.save(); g.translate(W * .32, H * .62); g.rotate(t * .3); g.fillStyle = 'rgba(255,255,255,.35)'; for (let q = 0; q < 12; q++) { g.rotate(T / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 1.5, -W * .14); g.lineTo(W * 1.5, W * .14); g.fill(); } g.restore(); };
    const pop = (text, c, x = hx + s * 2, y = S.y - s * 3.2) => fx.push({ text, c, x, y, life: .8, z: s * 1.3 });
    const SH = [38, 35, 39, 36, 33, 37, 34], FL = [34, 37, 33, 36, 32, 35, 31];
    const G = { r, g, W, H, s, hx, nx, S, base, low, yOf, posOf, put, word, boom, pop, C1, C2, note, trail,
      lives(n = r.lives) { if (U.$('#lv')) U.$('#lv').innerHTML = Array.from({ length: lives || 0 }, (_, q) => `<i class="${q < n ? 'on' : ''}"></i>`).join(''); }, say: t => U.$('#say').textContent = t, score(v) { r.score = v; U.$('#sc').textContent = show(v); },
      cue(n, dur = .55, at = 0) { const t = A.ctx.currentTime + .03 + at; A.tone(r.toC(n), t, dur, .55); r.hush = Math.max(r.hush, performance.now() + (at + dur + .22) * 1000); r.mute = 1; },
      hit(c, x = hx, y = S.y) { const gr = SJ.gradeOf(c); S.joy = .5; S.heat = Math.min(1, S.heat + .07); r.combo++; r.maxCombo = Math.max(r.maxCombo, r.combo); if (gr.id === 'hana') U.st.hana++; r.log.push({ grade: gr, cents: c }); boom(x, y, S.hue === null ? C1 : SJ.tone(S.hue)[0], gr.id === 'hana' ? 26 : 14); pop(gr.id === 'hana' ? 'PERFECT' : gr.id === 'double' ? 'GREAT' : 'GOOD', gr.id === 'hana' ? '#ffef5c' : gr.id === 'double' ? '#37ecf0' : '#fff'); A.sfx(gr.id); r.hush = Math.max(r.hush, performance.now() + 430); },
      miss() { S.oops = .6; S.heat = Math.max(.05, S.heat - .2); r.combo = 0; r.log.push({ grade: SJ.MISS, cents: null }); pop('MISS', '#a79bbd'); A.sfx('miss'); r.hush = Math.max(r.hush, performance.now() + 380); },
      noteAt(n, x, { label = true, color = SJ.tone(n.d)[0], ring = 0, under = 2.4 } = {}) { const y = yOf(n.d); g.strokeStyle = SJ.INK; g.lineWidth = 1.5; for (let q = low - 2; q >= n.d; q -= 2) { g.beginPath(); g.moveTo(x - s, yOf(q)); g.lineTo(x + s, yOf(q)); g.stroke(); } for (let q = low + 10; q <= n.d; q += 2) { g.beginPath(); g.moveTo(x - s, yOf(q)); g.lineTo(x + s, yOf(q)); g.stroke(); }
        if (ring) { g.beginPath(); g.ellipse(x, y, s * 1.05, s * 1.5 * ring, 0, 0, T); g.lineWidth = 9; g.strokeStyle = SJ.INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = C1; g.stroke(); }
        if (n.alter !== keys[SJ.mod(n.d, 7)]) put({ '-1': 'accidentalFlat', 0: 'accidentalNatural', 1: 'accidentalSharp' }[n.alter], x - s * 1.75, y, SJ.INK);
        g.beginPath(); g.ellipse(x, y, s * .66, s * .47, -.3, 0, T); g.fillStyle = color; g.fill(); g.lineWidth = 2.2; g.strokeStyle = SJ.INK; g.stroke(); if (label) { g.font = `${s * 1.05}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.fillStyle = SJ.INK; const ly = Math.max(base + s * 2, y + s * under); g.strokeText(n.label, x, ly); g.fillText(n.label, x, ly); } },
      staff() { SJ.wires(g, W, base - 7.4 * s, base + 3.7 * s, base, s); SJ.palette(g, 8, H - s * 1.5, W - 16 - s * 4.6, s * .62, S.hue); put(i.clef === 'bass' ? 'fClef' : 'gClef', 12, yOf(i.clef === 'bass' ? 24 : 32), SJ.INK); (f > 0 ? SH : FL).slice(0, Math.abs(f)).forEach((d, q) => put(f > 0 ? 'accidentalSharp' : 'accidentalFlat', 12 + s * (3.1 + q), yOf(d - (i.clef === 'bass' ? 14 : 0)), SJ.INK)); },
      hero(x = hx, size = s * .95, tongue = null) { trail.forEach((p, q) => { if (!p.on || !q) return; g.globalAlpha = (1 - q / 26) * .7; g.fillStyle = r.combo >= 8 ? `hsl(${(q * 24 + performance.now() * .4) % 360} 95% 65%)` : S.hue === null ? C1 : SJ.tone(S.hue)[0]; g.beginPath(); g.arc(x - s * 2.6 - q * 4, p.y, s * .5 * (1 - q / 30), 0, T); g.fill(); }); g.globalAlpha = S.oops > 0 && Math.floor(S.oops * 16) % 2 ? .4 : 1; SJ.hero(g, x, S.y, size, { t: performance.now() / 1000, tilt: S.tilt, hue: S.hue, sing: S.voice, tongue, happy: S.joy > .1 && !S.voice }); g.globalAlpha = 1; },
    };
    G.lives();
    // 1コマごとに tick(dt, 声) を呼ぶ。声は { midi, cents, on }。tick が true を返したら終わり
    G.play = (ref, tick, draw) => new Promise((ok, no) => { let last = performance.now(); const loop = at => { if (r.dead) return no(U.STOP); if (!turn(at)) return requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
      const L = A.listen(), n = ref(), quiet = now < r.hush; r.mute = quiet ? 1 : 0; r.target = n && !quiet ? r.toC(n) : null; const on = !quiet && L.midi !== null, cents = on && n ? SJ.centsFrom(r.toC(n), L.midi) : null; S.voice = on; S.cents = cents; { const p = on && n ? Math.abs(cents) <= 50 ? n.d : posOf(n.midi + cents / 100) : S.joy > 0 ? S.hue : null; S.hue = p === null || S.hue === null || Math.abs(p - S.hue) > 3 ? p : S.hue + (p - S.hue) * Math.min(1, dt * 16); if (p !== null && Math.abs(p - S.hue) < .03) S.hue = p; }
      const goal = on && n ? yOf(posOf(n.midi + cents / 100)) + yOf(n.d) - yOf(posOf(n.midi)) : n ? S.y + (yOf(n.d) + Math.sin(t * 3) * 5 - S.y) * (quiet ? .1 : 0) + 16 * dt * 10 * (quiet ? 0 : .2) : S.y, py = S.y; S.y += (SJ.clamp(goal, s * 2, H - s * 2) - S.y) * Math.min(1, dt * (on ? 18 : 6)); S.tilt += ((S.y - py) * .05 - S.tilt) * .2; trail.unshift({ y: S.y, on }); if (trail.length > 26) trail.pop(); for (const q of ['oops', 'joy']) S[q] = Math.max(0, S[q] - dt);
      let end; try { end = tick(dt, { on, cents, quiet, t }); } catch (e) { return no(e); }
      g.save(); if (S.oops > .35) g.translate((Math.random() - .5) * 9, 0); SJ.sky(g, W, H, gm.mon); if (r.combo >= 8) rays(t); g.fillStyle = `rgba(255,255,255,${.25 * S.joy})`; g.fillRect(0, 0, W, H);
      draw(t, { on, cents, quiet });
      for (const q of fx) { q.life -= dt; if (q.text) { q.y -= 40 * dt; word(q.text, SJ.clamp(q.x, W * .18, W * .82), q.y, q.z, q.c, SJ.clamp(q.life * 3, 0, 1)); } else { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 420 * dt; g.globalAlpha = SJ.clamp(q.life * 3, 0, 1); g.fillStyle = q.c; g.save(); g.translate(q.x, q.y); g.rotate(q.life * 9); g.fillRect(-q.r, -q.r, q.r * 2, q.r * 2); g.restore(); } } g.globalAlpha = 1; for (let q = fx.length; q--;) if (fx[q].life <= 0) fx.splice(q, 1);
      g.restore(); end ? ok() : requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    G.ready = async n => { let left = 3.0, seen = 4; G.cue(n, 1.1); G.say(`主音の「${n.label}」から始めます`); await G.play(() => n, dt => { left -= dt; r.hush = performance.now() + 60; const c = Math.ceil(left); if (c < seen && c > 0) { seen = c; A.click(A.ctx.currentTime + .01, c === 1); } return left <= 0; }, () => { G.staff(); G.noteAt(n, nx); G.hero(); word(String(Math.max(1, Math.ceil(left))), W / 2, H * .24, 76); }); };
    return G;
  }
  // 次の音：前の音から level に応じた幅だけ動かす。同じ音は続けない
  const step = (prev, level, lo = -3, hi = 7) => { const w = Math.min(5, 1 + Math.floor(level / 5)); let d; do d = prev + (Math.random() < .5 ? -1 : 1) * (1 + Math.floor(Math.random() * w)); while (d < lo || d > hi); return d; };

  // ---------- ボイスラン
  const run = U.guard(async () => {
    const G = await begin('run', 3), { r, g, W, s, hx } = G, guide = U.st.guide; await G.ready(G.note(0));
    const gates = [], dots = []; r.bits = 0; let time = 0, deg = 0, made = 0, beatAt = 0; const add = at => { deg = made ? step(deg, made) : 0; const n = { ...G.note(deg), at, ear: false, c: [], frames: 0 }, p = gates.at(-1); if (p) for (let q = 1; q < 7; q++) { const z = q / 7, e = z * z * (3 - 2 * z); dots.push({ at: p.at + (at - p.at) * z, y: G.yOf(p.d) + (G.yOf(n.d) - G.yOf(p.d)) * e }); } gates.push(n); made++; }; add(3.2);
    const gap = () => Math.max(2.15, 3.3 - made * .045), speed = () => Math.min(112, 64 + made * 1.3); G.say(guide ? '手本と同じ高さで、輪が届くまで伸ばす' : '楽譜を見て、輪が届くまでに歌う');
    const cur = () => gates.find(n => !n.done);
    await G.play(cur, (dt, v) => { time += dt; if (gates.at(-1).at - time < 4.5) add(gates.at(-1).at + gap()); const n = cur(), left = n.at - time;
      if (time > beatAt) { A.drum(A.ctx.currentTime + .01, 'hat'); beatAt = time + Math.max(.26, .42 - made * .004); }
      if (!n.ear && left < 2) { n.ear = true; if (guide) G.cue(n, .5); }
      if (left < .55 && !v.quiet) { n.frames++; if (v.cents !== null) n.c.push(v.cents); }
      if (left <= 0) { n.done = true; const c = n.c.length > n.frames * .3 ? SJ.median(n.c) : null, ok = c !== null && Math.abs(c) <= 50; U.remember(n.midi, ok ? c : null);
        if (ok) { G.hit(c); G.score(r.score + 1); if (r.score % 5 === 0) G.pop('スピードアップ', '#fff', W / 2, s * 4); } else { r.lives--; G.miss(); G.lives(); G.say(c === null ? `${n.label}：声を検出できませんでした` : `${n.label}：${U.tell(c)}`); } }
      for (const q of dots) if (!q.gone && q.at <= time) { q.gone = true; if (v.on && Math.abs(q.y - G.S.y) < s * 1.1) { r.bits++; G.boom(hx, q.y, '#ffc400', 4); } } while (dots[0]?.gone) dots.shift();
      return r.lives <= 0; },
    () => { G.staff(); for (const q of dots) { const x = hx + (q.at - time) * speed(); if (x > W + 10) break; g.beginPath(); g.arc(x, q.y, s * .24, 0, T); g.fillStyle = '#ffc400'; g.fill(); g.lineWidth = 2; g.strokeStyle = SJ.INK; g.stroke(); } for (const n of gates) { const x = hx + (n.at - time) * speed(); if (x < -40 || x > W + 40 || n.done) continue; G.noteAt(n, x, { ring: 1 }); } G.hero(); if (r.combo > 1) G.word(`${r.combo}連続`, W - s * 3.4, s * 2, s * 1.2); });
    r.extra = `光の粒を${r.bits}個拾いました。`; finish(r, guide ? 1 : 1.5, 3);
  });

  // ---------- 音取りラッシュ
  const rush = U.guard(async () => {
    const G = await begin('rush', 0), { r, W, H, s } = G, tonic = G.note(0); await G.ready(tonic);
    let left = 60, n = G.note(2), deg = 2, good = [], held = 0, x = W; U.$('#more').innerHTML = '<button id="hint">この音を聴く（3秒減る）</button>'; U.$('#hint').onclick = () => { left -= 3; G.cue(n, .6); G.pop('−3秒', '#a79bbd'); }; G.say('楽譜の音を歌う');
    await G.play(() => n, (dt, v) => { left -= dt; x += (G.nx - x) * Math.min(1, dt * 9);
      if (v.cents !== null && Math.abs(v.cents) <= 40) { held += dt; good.push(v.cents); } else if (!v.quiet) held = Math.max(0, held - dt * 1.5);
      if (held >= .4) { const c = SJ.median(good.slice(good.length >> 2)); G.hit(c, x, G.yOf(n.d)); U.remember(n.midi, c); G.score(r.score + 1); if (r.combo % 3 === 0) { left += 2; G.pop('+2秒', '#37ecf0', W * .7, H * .3); } deg = step(deg, r.score + 4); n = G.note(deg); held = 0; good = []; x = W + 30; }
      return left <= 0; },
    () => { G.staff(); G.noteAt(n, x); const g = G.g; G.hero(undefined, undefined, [x - s * .7, G.yOf(n.d), Math.min(1, held / .4)]); G.word(Math.max(0, left).toFixed(0), W - s * 2.2, s * 2.3, s * 1.9, left < 10 ? '#ff6b9d' : '#fff'); });
    finish(r, 1, 3);
  });

  // ---------- メロディーリレー
  const relay = U.guard(async () => {
    const G = await begin('relay', 2), { r, g, W, H, s } = G, seq = [G.note(0)]; let deg = 0; await G.ready(seq[0]);
    while (r.lives > 0 && seq.length < 16) {
      if (!r.again) { deg = step(deg, seq.length * 1.5, -2, 7); seq.push(G.note(deg)); } r.again = false;
      const xs = q => G.hx + (W - G.hx - s * 2.4) * (seq.length > 1 ? q / (seq.length - 1) : 0), D = Math.max(.42, .62 - seq.length * .015); let t = 0, sung = 0, bad = 0, good = [], held = 0, since = 0, lit = -1, fail = false;
      for (const [q, n] of seq.entries()) G.cue(n, D * .88, .35 + q * D); const callEnd = .35 + seq.length * D + .1; G.say('聴いて覚える');
      await G.play(() => t > callEnd ? seq[sung] : null, (dt, v) => { const was = t <= callEnd; t += dt; if (t <= callEnd) { lit = Math.floor((t - .38) / D); return; } if (was) { lit = -1; G.say('歌い返す'); } since += dt; const c = v.cents;
        if (c !== null && Math.abs(c) <= 50) { held += dt; good.push(c); bad = 0; } else { held = Math.max(0, held - dt); if (c !== null && since > .7) bad += dt; }
        if (held >= .28) { const m = SJ.median(good); U.remember(seq[sung].midi, m); S_hit(m, sung); sung++; held = bad = since = 0; good = []; }
        if (bad > 1.1 || since > 8) { fail = true; return true; } return sung >= seq.length; },
      () => { G.staff(); seq.forEach((n, q) => { const open = q < sung || q === 0; if (open) G.noteAt(n, xs(q), { label: seq.length < 9 || q === sung }); else { g.beginPath(); g.arc(xs(q), G.base - 2 * s, s * .8, 0, T); g.fillStyle = q === lit ? G.C2 : '#e9e3f5'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = SJ.INK; g.stroke(); g.font = `${s}px "SJ Hand",sans-serif`; g.textAlign = 'center'; g.fillStyle = SJ.INK; g.fillText('？', xs(q), G.base - 1.65 * s); } });
        SJ.monster(g, 2, W - s * 2.4, H - s * 2.1, s * 2, { t: performance.now() / 1000, sing: t < callEnd }); if (t > callEnd) G.hero(xs(Math.min(sung, seq.length - 1)) - s * 1.2, s * .8); });
      if (fail) { r.lives--; r.again = true; G.miss(); G.lives(); G.say(`答えは ${seq.slice(0, 8).map(n => n.label).join('・')}${seq.length > 8 ? '…' : ''}`); await U.sleep(1700, r); } else { G.score(seq.length); G.pop(`${seq.length}音クリア`, '#ffef5c', W / 2, H * .3); await U.sleep(350, r); }
      function S_hit(m, q) { G.hit(m, xs(q), G.yOf(seq[q].d)); r.hush = performance.now() + 120; }
    }
    finish(r, 1, 5);
  });

  // ---------- ロングトーン
  const long = U.guard(async () => {
    const G = await begin('long', 0), { r, g, W, H, s } = G, n = G.note([0, 1, 2, 4][Math.random() * 4 | 0]); G.cue(n, 1.5); G.say(`「${n.label}」を長く保つ`);
    let life = 1, sec = 0, on = 0, going = false, idle = 0; const hist = [], all = [], wide = () => Math.max(15, 40 - sec * 1.25), mid = H * .56, yc = c => mid - SJ.clamp(c, -110, 110) / 110 * H * .33;
    await G.play(() => n, (dt, v) => { if (v.quiet && !going) return false; const ok = v.cents !== null && Math.abs(v.cents) <= wide(); hist.push(v.cents); if (hist.length > 150) hist.shift();
      if (!going) { idle += dt; on = ok ? on + dt : 0; if (on > .25) going = true; return idle > 25; }
      if (ok) { all.push(v.cents); life = Math.min(1, life + dt * .25); } else life -= dt / 1.1; sec += dt; G.S.heat = Math.min(1, sec / 20); if (Math.floor(sec / 5) > Math.floor((sec - dt) / 5)) { G.pop(`${Math.floor(sec)}秒`, '#ffef5c', W / 2, H * .3); G.boom(W * .7, yc(v.cents || 0), G.C1); } G.score(Math.floor(Math.min(30, sec) * 10) / 10); return life <= 0 || sec >= 30; },
    (t, v) => { const b = H * .33 * wide() / 110; g.fillStyle = 'rgba(43,18,72,.82)'; g.fillRect(0, H * .2, W, H * .72); g.fillStyle = G.C1; g.globalAlpha = .35; g.fillRect(0, mid - b, W, b * 2); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke(); g.setLineDash([]);
      const X = q => W * .7 - (hist.length - 1 - q) * 3; g.lineWidth = 6; g.lineJoin = g.lineCap = 'round'; for (let q = 1; q < hist.length; q++) { if (hist[q] === null || hist[q - 1] === null) continue; g.strokeStyle = Math.abs(hist[q]) <= wide() ? '#ffef5c' : '#ff6b9d'; g.beginPath(); g.moveTo(X(q - 1), yc(hist[q - 1])); g.lineTo(X(q), yc(hist[q])); g.stroke(); }
      SJ.hero(g, Math.min(W - s * .8, W * .7 + s * 3.7), v.cents === null ? mid + Math.sin(t * 3) * 6 : yc(v.cents), s * 1.05, { t, hue: G.S.hue, sing: v.on, tilt: 0 }); G.word(n.label, W * .5, s * 2.6, s * 2, '#fff'); g.fillStyle = SJ.INK; g.fillRect(W * .1, H - s * 1.5, W * .8, s * .8); g.fillStyle = life > .4 ? G.C2 : '#ff3b6b'; g.fillRect(W * .1 + 2, H - s * 1.5 + 2, (W * .8 - 4) * Math.max(0, life), s * .8 - 4); });
    const m = SJ.median(all); if (m !== null) { r.log.push({ grade: SJ.gradeOf(m), cents: m }); U.remember(n.midi, m); } r.extra = m === null ? '音が検出できませんでした。' : `音の中心は ${U.tell(m)} でした。`; finish(r, 1, 2);
  });

  // ---------- 実音ラッシュ
  const fast = U.guard(async () => {
    const r = U.begin(); await A.ready(); if (r.dead) throw U.STOP; Object.assign(r, { k: 'fast', log: [], points: 0, combo: 0, maxCombo: 0, score: 0 }); const mine = U.inst(); let left = 60, last = performance.now(), make = U.makers.quiz(mine);
    U.frame(`<div class="hud"><button class="quit" data-tab="game">やめる</button><div class="count"><b id="sc">0</b><small>問</small></div><div class="clock"><b id="left">60</b><small>秒</small></div></div><div class="duel" style="${SJ.wall(3)}"><canvas id="dh" data-hero></canvas><b id="ask" class="ask"></b><canvas data-mon="3" data-sing="1"></canvas></div><div class="fuse"><i id="fuse"></i></div><p id="say" class="say"></p><div class="opts four" id="ops"></div><p class="combo" id="combo"></p>`, 'play'); SJ.paintAll(U.$('#app'));
    const count = () => { const n = performance.now(); left -= (n - last) / 1000; last = n; U.$('#left').textContent = Math.max(0, Math.ceil(left)); U.$('#fuse').style.transform = `scaleX(${SJ.clamp(left / 60, 0, 1)})`; };
    while (left > 0) { const q = make(); r.answer = q.right; U.$('#ask').textContent = q.head; U.$('#say').textContent = q.ask; U.$('#ops').innerHTML = U.shuffle([q.right, ...q.wrong]).map(v => `<button data-v="${v}"><b>${v}</b>${SJ.concertRead(v) ? `<small>${SJ.concertRead(v)}</small>` : ''}</button>`).join('');
      let pick = null; document.querySelectorAll('#ops button').forEach(b => b.onclick = () => pick ??= b); while (!pick && left > 0) { await U.sleep(40, r); count(); } if (!pick) break;
      const ok = pick.dataset.v === q.right; pick.classList.add(ok ? 'ok' : 'ng'); document.querySelector(`#ops [data-v="${q.right}"]`).classList.add('ok'); r.log.push({ grade: ok ? SJ.GRADES[0] : SJ.MISS, cents: null }); r.combo = ok ? r.combo + 1 : 0; r.maxCombo = Math.max(r.maxCombo, r.combo); left = Math.min(60, left + (ok ? (r.score < 30 ? 1 : .4) : -4)); if (ok) { r.score++; U.$('#sc').textContent = r.score; } else U.$('#say').textContent = q.tell; A.sfx(ok ? 'maru' : 'miss'); U.$('#combo').textContent = r.combo > 1 ? r.combo + '連続' : ''; const h = U.$('#dh'); h.classList.remove('hop', 'oops'); void h.offsetWidth; h.classList.add(ok ? 'hop' : 'oops'); await U.sleep(ok ? 260 : 1100, r); count(); }
    finish(r, 1, 1);
  });
  // ---------- 練習：歌唱。輪が光りきるまで、楽譜の音を伸ばす（10問）
  const sing = U.guard(async lesson => {
    const i = U.inst(), f = U.fifths(), t0 = SJ.tonicMidiNear(f, i.base), qs = SJ.makeQuestions(lesson, t0, f, 10, Math.random, U.weakness).map(q => ({ ...q, label: SJ.solfa(q) })), mode = U.st.mode, mon = lesson.id - 1;
    const G = await begin('sing', 0, { gm: { name: lesson.title, mon }, midis: qs.map(q => q.midi), hud: '<div class="hud"><button class="quit" data-go="home">やめる</button><div class="dots" id="dots"></div><b id="pt" class="pt">0</b></div><div class="heat wide"><b>会場の盛り上がり</b><i><em id="heat" style="transform:scaleX(0)"></em></i></div>' }), { r, g, W, H, s, hx } = G, tonic = G.note(0), nx = G.nx;
    r.heat = 0; U.$('#more').innerHTML = '<button id="again">もう一度聴く</button><button id="skip">飛ばす</button>'; let beatAt = 0;
    for (const [k, q] of qs.entries()) {
      U.$('#stamp').innerHTML = ''; U.$('#dots').innerHTML = qs.map((_, x) => `<i class="${r.log[x]?.grade.id || (x === k ? 'now' : '')}"></i>`).join('');
      const J = new SJ.HoldJudge(); let fill = 0, used = 0, lastSay = 0, skip = false, helped = false, res = null, inT = 0, told = false;
      const listen = answer => { const n = answer || mode === 'echo' ? q : mode === 'tonic' || !k ? tonic : null; if (n) { G.cue(n, .9); G.say(n === q ? 'よく聴いて' : `これが主音の${tonic.label}`); } told = false; return n; }; listen(false);
      U.$('#skip').onclick = () => skip = true; U.$('#again').onclick = () => { if (performance.now() < r.hush) return; if (mode !== 'echo') helped = true; listen(true); };
      const scene = (t, v, done) => { G.staff(); const y = G.yOf(q.d), x = nx + Math.max(0, 1 - inT * 5) * 60;
        if (!done) { g.fillStyle = SJ.tone(q.d)[0]; g.globalAlpha = .25; g.fillRect(hx, y - s * .45, x - hx, s * .9); g.globalAlpha = 1; }
        G.noteAt(q, x, { under: 2.95, }); const won = done && res.grade.points > 0;
        SJ.monster(g, mon, W - s * 2.4, H - s * 2.1, s * 2, { t, sing: v.quiet || (done && res.grade.points > 0) }); G.hero(hx, undefined, [x - s * .7, y, won ? 1 : done ? 0 : fill]); G.word(`${k + 1} / 10`, s * 2.6, s * 1.9, s * 1.05, '#fff'); if (r.combo > 1) G.word(`${r.combo}連続`, W - s * 3.4, s * 2, s * 1.25); };
      const rhythm = t => { if (r.combo >= 3 && t > beatAt) { beatAt = t + .36; A.drum(A.ctx.currentTime + .01, 'hat'); } };
      await G.play(() => q, (dt, v) => { inT += dt; G.S.heat = .08 + r.heat * .9; if (v.quiet) { J.reset(); fill = 0; return false; } if (!told) { told = true; G.say(`${q.label} を歌って`); lastSay = used; } used += dt; rhythm(v.t);
        if (skip || used > 12) { res = { grade: SJ.MISS, cents: null }; return true; } const j = J.push(performance.now(), v.cents); fill = j.progress ?? 1;
        if (j.done) { let gr = SJ.gradeOf(j.cents); if ((J.slips || helped) && gr.points > 500) gr = SJ.GRADES[2]; res = { grade: gr, cents: j.cents }; return true; }
        if (j.wrong) { const n = Math.abs(j.wrong); G.say(`${n >= 2 ? (n % 2 ? `全音${n >> 1}つと半音` : `全音${n / 2}つ`) : '半音'}分${j.wrong > 0 ? '高い' : '低い'}`); lastSay = used; } else if (v.cents !== null && used - lastSay > .9) { G.say(Math.abs(v.cents) <= 50 ? 'そのまま伸ばして' : v.cents < 0 ? 'もっと高く ↑' : 'もっと低く ↓'); lastSay = used - .5; }
        return false; }, (t, v) => scene(t, v, false));
      r.heat = Math.min(1, r.heat + res.grade.points / 8500); await U.settle(r, { ...res, label: q.label, midi: q.midi }); U.$('#pt').textContent = r.points.toLocaleString(); U.$('#heat').style.transform = `scaleX(${r.heat})`;
      const ok = res.grade.points > 0; if (ok) { G.S.joy = .8; G.boom(nx, G.yOf(q.d), G.C1, 26); G.boom(nx, G.yOf(q.d), G.C2, 14); if (r.combo === 3 || r.combo === 8) G.pop(r.combo === 3 ? '調子が出てきた' : 'フィーバー', '#fff', W / 2, H * .82); G.say(U.tell(res.cents)); } else { G.S.oops = .5; G.say('正解はこの音'); A.tone(r.toC(q), A.ctx.currentTime + .25, .9); }
      let rest = ok ? .95 : 1.5; await G.play(() => q, dt => { r.hush = performance.now() + 60; G.S.heat += (.08 + r.heat * .9 - G.S.heat) * dt * 4; return (rest -= dt) <= 0; }, (t, v) => scene(t, { quiet: !ok }, true));
    }
    A.micOff(); U.result(r, { mon, win: r.heat >= .5, total: 10, key: 'sing-' + mode + '-' + lesson.id, title: `${lesson.id}. ${lesson.title}（${U.MODES[mode][0]}）`, retry: () => sing(lesson), lesson, play: sing });
  });
  const START = { run, rush, relay, long, fast };

  // ---------- 結果
  function finish(r, bonus, per) {
    const k = r.k, gm = GAMES[k], st = U.st, old = best(k), fresh = r.score > old, c = r.log.map(x => x.cents).filter(x => x !== null), mean = c.length ? c.reduce((a, b) => a + Math.abs(b), 0) / c.length : null, coins = Math.round((r.score * per + (r.bits || 0) / 5) * bonus) + (fresh && old ? 10 : 0);
    U.end(); A.micOff(); if (fresh) st.best['game-' + k] = { score: r.score }; st.coins += coins; const got = U.gain([[k, r.score], ['perfect', k === 'fast' ? 0 : r.log.filter(x => x.grade.id === 'hana').length], ['combo', r.maxCombo], ...(k === 'fast' ? [['quiz', r.score]] : [])]); A.sfx(fresh ? 'hana' : 'double');
    U.frame(`<div class="banner win" style="${SJ.wall(gm.mon)}">${fresh ? '<div class="confetti">' + Array.from({ length: 24 }, (_, i) => `<i style="--x:${i * 4.2}%;--d:${(i * 7 % 10) / 8}s;--c:${[...SJ.INKS[gm.mon], '#fff'][i % 3]}"></i>`).join('') + '</div>' : ''}<h1>${fresh ? '新記録！' : '終了'}</h1><div class="perch"><canvas data-hero data-happy="${r.score ? 1 : 0}"></canvas><canvas data-mon="${gm.mon}" data-sing="1"></canvas></div></div>
      <div class="card report"><p class="sub">${gm.name}</p><p class="big"><b>${show(r.score)}</b>${gm.unit}</p><p class="sub">${old ? `これまでの最高 ${show(old)}${gm.unit}` : '初めての記録です'}${r.maxCombo > 1 ? `　最大${r.maxCombo}連続` : ''}</p>${mean !== null && k !== 'long' ? `<p class="sub">平均のずれ ${Math.round(mean)}セント</p>` : ''}${r.extra ? `<p class="lead center">${r.extra}</p>` : ''}<p class="earn"><span class="coin">+${coins}</span></p>${got.map(t => `<p class="new">${t}</p>`).join('')}
      <button class="go" data-start="${k}">もう一度</button><div class="row"><button data-tab="game">ゲームの一覧へ</button></div></div>`); SJ.paintAll(U.$('#app'));
  }
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.game) card(d.game); else if (d.start) START[d.start](); else if (d.closet) closet(d.closet === '1' ? 'hair' : d.closet); else if (d.guide) { U.st.guide = d.guide === '1'; U.save(); document.querySelectorAll('[data-guide]').forEach(x => x.setAttribute('aria-checked', x === b)); }
    else if (d.wear) { const [p, id] = d.wear.split(':'); if (P.wear(U.st, p, id)) { SJ.look = P.look(U.st); U.save(); closet(p); } else U.toast('コインが足りません。ゲームや今日の課題で集めましょう。'); } });
  SJ.arcade = { GAMES, step, sing, begin };
})();
