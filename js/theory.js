// 音楽理論：移調、音名、調号、出題。DOMに触らない純粋な関数だけを置く。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const NAT = [0, 2, 4, 5, 7, 9, 11];
  const SOLFA = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
  const mod = (a, n) => ((a % n) + n) % n;

  // shift = 記譜音 − 実音（半音）。音あわ音 (Otoawane) の移調表と同じ値。
  // doB = 譜面は実音のままで、ドレミはB♭をドと読む楽器（ヘ音記号の低音金管）。設定で変えられる。
  // steps = 同じ移調を音名の段数で数えたもの。base = 練習の主音を置くあたりの記譜音。
  const INSTRUMENTS = [
    { id: 'piccolo', name: 'ピッコロ', shift: -12, steps: -7, clef: 'treble', base: 72, fifths: -2 },
    { id: 'flute', name: 'フルート', shift: 0, steps: 0, clef: 'treble', base: 70, fifths: -2 },
    { id: 'oboe', name: 'オーボエ', shift: 0, steps: 0, clef: 'treble', base: 65, fifths: -2 },
    { id: 'bassoon', name: 'ファゴット', shift: 0, steps: 0, clef: 'bass', base: 46, fifths: -2 },
    { id: 'eb-clarinet', name: 'E♭クラリネット', shift: -3, steps: -2, clef: 'treble', base: 65, fifths: 0 },
    { id: 'bb-clarinet', name: 'B♭クラリネット', shift: 2, steps: 1, clef: 'treble', base: 60, fifths: 0 },
    { id: 'bass-clarinet', name: 'バスクラリネット', shift: 14, steps: 8, clef: 'treble', base: 60, fifths: 0 },
    { id: 'soprano-sax', name: 'ソプラノサックス', shift: 2, steps: 1, clef: 'treble', base: 65, fifths: 0 },
    { id: 'alto-sax', name: 'アルトサックス', shift: 9, steps: 5, clef: 'treble', base: 65, fifths: 0 },
    { id: 'tenor-sax', name: 'テナーサックス', shift: 14, steps: 8, clef: 'treble', base: 65, fifths: 0 },
    { id: 'baritone-sax', name: 'バリトンサックス', shift: 21, steps: 12, clef: 'treble', base: 65, fifths: 0 },
    { id: 'bb-trumpet', name: 'B♭トランペット／コルネット', shift: 2, steps: 1, clef: 'treble', base: 60, fifths: 0 },
    { id: 'f-horn', name: 'Fホルン', shift: 7, steps: 4, clef: 'treble', base: 60, fifths: 0 },
    { id: 'trombone', name: 'トロンボーン', shift: 0, steps: 0, clef: 'bass', base: 46, fifths: -2, doB: true },
    { id: 'euphonium', name: 'ユーフォニアム（ヘ音記号）', shift: 0, steps: 0, clef: 'bass', base: 46, fifths: -2, doB: true },
    { id: 'euphonium-tc', name: 'ユーフォニアム（ト音記号）', shift: 14, steps: 8, clef: 'treble', base: 60, fifths: 0 },
    { id: 'tuba', name: 'チューバ', shift: 0, steps: 0, clef: 'bass', base: 41, fifths: -2, doB: true },
    { id: 'double-bass', name: 'コントラバス', shift: 12, steps: 7, clef: 'bass', base: 46, fifths: -2 },
    { id: 'concert', name: '打楽器・その他（実音）', shift: 0, steps: 0, clef: 'treble', base: 60, fifths: 0 },
  ];
  const instrument = id => INSTRUMENTS.find(i => i.id === id) || INSTRUMENTS.find(i => i.id === 'bb-trumpet');

  // d = 音名の通し番号（C4 = 28）。alter = −1/0/+1。
  const midiOf = (d, alter = 0) => 12 * (Math.floor(d / 7) + 1) + NAT[mod(d, 7)] + alter;
  function keyAlters(fifths) {
    const out = Array(7).fill(0);
    for (let i = 0; i < Math.min(7, Math.abs(fifths)); i++) {
      if (fifths > 0) out[SHARP_ORDER[i]] = 1; else out[SHARP_ORDER[6 - i]] = -1;
    }
    return out;
  }
  // 主音の音名（0 = ド）。五度圏を1つ進むごとに音名は4つ進む。
  const tonicLetter = fifths => mod(fifths * 4, 7);
  function tonicMidiNear(fifths, base) {
    const l = tonicLetter(fifths), pc = mod(NAT[l] + keyAlters(fifths)[l], 12);
    return base + mod(pc - base + 6, 12) - 6;
  }
  // MIDI番号をその調で自然な綴りにする。
  function spell(midi, fifths = 0) {
    const ks = keyAlters(fifths), pc = mod(midi, 12);
    let l = [0, 1, 2, 3, 4, 5, 6].find(i => mod(NAT[i] + ks[i], 12) === pc), alter;
    if (l !== undefined) alter = ks[l];
    else {
      const prefer = fifths < 0 ? [0, -1, 1] : [0, 1, -1];
      for (const a of prefer) { l = NAT.findIndex(n => mod(n + a, 12) === pc); if (l >= 0) { alter = a; break; } }
    }
    const d = 7 * Math.round((midi - alter - NAT[l]) / 12 - 1) + l;
    return { d, alter };
  }
  const mark = a => ({ '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' })[a] ?? '';
  // ドレミの読み。B♭＝ドで読む人には、譜面の音を長2度上の名前で呼ぶ（譜面と鳴る音は変わらない）。
  const reader = { steps: 0, semis: 0 };
  const readInB = on => Object.assign(reader, on ? { steps: 1, semis: 2 } : { steps: 0, semis: 0 });
  // このとき B♭・E♭ が何も付かない「ド」「ファ」なので、♮の付いた B・E（H・E）は「ド♮」「ファ♮」と呼ぶ（ド♯とは言わない）。
  // 純正律の三和音：根音からの比（長3度5:4、短3度6:5、完全5度3:2）。[半音の数, 平均律とのずれ（セント）]
  const just = (n, r) => [n, 1200 * Math.log2(r) - n * 100], TRIAD = { major: { 3: just(4, 5 / 4), 5: just(7, 3 / 2) }, minor: { 3: just(3, 6 / 5), 5: just(7, 3 / 2) } };
  const askKey = () => reader.steps ? -2 : 0; // クイズの譜面の調号。B♭をドと読む楽器は、ド（B♭）の長音階の♭2つ
  const solfa = n => { const d = n.d + reader.steps, a = midiOf(n.d, n.alter) + reader.semis - midiOf(d); return SOLFA[mod(d, 7)] + (reader.steps && a > 0 && [0, 3].includes(mod(d, 7)) ? n.alter ? mark(n.alter) : '♮' : mark(a)); };
  // ドレミの l 番目（0 = ド）にあたる、譜面の音名（0 = C）
  const letterOf = l => mod(l - reader.steps, 7);
  // 実音は合奏で使う言い方（英語音名）で示す。
  const english = n => LETTERS[mod(n.d, 7)] + mark(n.alter);
  const concertName = midi => english(spell(midi, -2));

  // 吹奏楽の慣例：実音はアルファベットで書き（B♭, F♯）、ドイツ音名で読む（ベー, フィス）。だからBはハー。[表記, 読み, 音名(0=C), 変化]
  const GERMAN = [['C', 'ツェー', 0, 0], ['D', 'デー', 1, 0], ['E', 'エー', 2, 0], ['F', 'エフ', 3, 0], ['G', 'ゲー', 4, 0], ['A', 'アー', 5, 0], ['B', 'ハー', 6, 0], ['B♭', 'ベー', 6, -1], ['E♭', 'エス', 2, -1], ['A♭', 'アス', 5, -1], ['D♭', 'デス', 1, -1], ['G♭', 'ゲス', 4, -1], ['F♯', 'フィス', 3, 1], ['C♯', 'ツィス', 0, 1], ['G♯', 'ギス', 4, 1]];
  const concertRead = name => GERMAN.find(g => g[0] === name)?.[1] || '';
  // ドイツ音名（実音）を、その楽器の楽譜の音にする。綴りも音名の段数どおりに移す（F♯ → アルトサックスではレ♯）。
  function germanFor(ins) {
    return GERMAN.map(([name, read, l, a]) => { let d = 28 + l + ins.steps, midi = midiOf(28 + l, a) + ins.shift; const o = Math.round((ins.base + 4 - midi) / 12); d += 7 * o; midi += 12 * o; return { name, read, d, midi, alter: midi - midiOf(d), concert: midi - ins.shift }; })
      .filter(n => Math.abs(n.alter) <= 1 && !(n.alter === 1 && [2, 6].includes(mod(n.d, 7))) && !(n.alter === -1 && [0, 3].includes(mod(n.d, 7))));
  }
  // 同じ高さの別の書きかた（レ♯ → ミ♭）。なければ null。
  function twin(n) { if (!n.alter) return null; const d = n.d + n.alter, t = { d, midi: n.midi, alter: n.midi - midiOf(d) }; return Math.abs(t.alter) === 1 ? t : null; }

  // 調号・音名ごと移調する（半音 semis、音名 steps 段）。
  function transposeKey(fifths, semis) {
    const raw = fifths + mod(semis * 7, 12);
    return [raw, raw - 12, raw - 24].reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a);
  }
  function transposeScore(score, semis, steps) {
    // 異名同音の調へ回り込んだときは、音名の段数もそろえる。途中で転調したら、そこから計算し直す
    let fifths, adj, ks; const enter = from => { fifths = transposeKey(from, semis); adj = mod(tonicLetter(fifths) - mod(tonicLetter(from) + steps, 7), 7); if (adj > 3) adj -= 7; ks = keyAlters(fifths); };
    enter(score.fifths); const top = fifths;
    const items = withAlters(score).map(n => {
      if (n.type === 'key') { enter(n.fifths); return { ...n, fifths }; }
      if (n.type !== 'note') return { ...n };
      const midi = midiOf(n.d, n.alter) + semis;
      let d = n.d + steps + adj, alter = midi - midiOf(d, 0);
      if (Math.abs(alter) > 1) { const s = spell(midi, fifths); d = s.d; alter = s.alter; }
      const { alter: _a, tied: _t, ...rest } = n;
      return { ...rest, d, acc: alter === ks[mod(d, 7)] ? null : alter };
    });
    // 小節内の臨時記号の効き方が変わるので、必要な記号をすべて書き直す。
    const state = new Map(); ks = keyAlters(top); let held = null;
    for (const n of items) {
      if (n.type === 'bar') { state.clear(); continue; } if (n.type === 'key') { state.clear(); ks = keyAlters(n.fifths); continue; }
      if (n.type !== 'note') { held = null; continue; }
      const old = held; held = null; if (old && old.d === n.d) { n.acc = null; if (n.tie) held = old; continue; } // タイの続きには記号をつけない
      const natural = ks[mod(n.d, 7)], actual = n.acc === null ? natural : n.acc;
      const current = state.has(n.d) ? state.get(n.d) : natural;
      n.acc = actual === current ? null : actual; state.set(n.d, actual); if (n.tie) held = n;
    }
    return { ...score, fifths: top, items };
  }
  // 調号と小節内の臨時記号から、各音の実際の変化を求める。
  function withAlters(score) {
    let ks = keyAlters(score.fifths), held = null; const state = new Map();
    return score.items.map(n => {
      if (n.type === 'bar') { state.clear(); return n; } if (n.type === 'key') { state.clear(); ks = keyAlters(n.fifths); return n; }
      if (n.type !== 'note') { held = null; return n; }
      // タイの続き：小節をまたいでも前の音のまま
      if (held && held.d === n.d && (n.acc === null || n.acc === undefined || n.acc === held.alter)) { const q = { ...n, alter: held.alter, tied: true }; if (!n.tie) held = null; return q; }
      held = null; if (n.acc !== null && n.acc !== undefined) state.set(n.d, n.acc);
      const q = { ...n, alter: state.has(n.d) ? state.get(n.d) : ks[mod(n.d, 7)] }; if (n.tie) held = q; return q;
    });
  }
  // full＝1小節まるごとの休み（4拍でない拍子）、tri＝三連符
  const beatsOf = n => n.type === 'bar' || n.type === 'key' ? 0 : n.full || n.dur * (n.dot ? 1.5 : 1) * (n.tri ? 2 / 3 : 1);
  function timeline(score, shift) {
    let t = 0, last = null;
    return withAlters(score).map((n, i) => {
      const b = beatsOf(n); if (n.tied && last) { last.beats += b; t += b; return null; } // タイでつながる音は、1つの長い音
      const row = { i, type: n.type, start: t, beats: b };
      if (n.type === 'note') { row.written = midiOf(n.d, n.alter); row.concert = row.written - shift; row.label = solfa(n); }
      if (b) last = row; t += b; return row;
    }).filter(r => r && r.type !== 'bar' && r.type !== 'key');
  }

  // ---------- 移調クイズ。ほかの楽器の譜面の種類
  const SOURCES = [
    { id: 'bass', name: 'ヘ音記号の実音譜', who: 'トロンボーン・ユーフォニアム・チューバ', shift: 0, steps: 0, clef: 'bass', base: 48 },
    { id: 'treble', name: 'ト音記号の実音譜', who: 'フルート・オーボエ', shift: 0, steps: 0, clef: 'treble', base: 67 },
    { id: 'bb', name: 'B♭管の譜面', who: 'クラリネット・トランペット・テナーサックス', shift: 2, steps: 1, clef: 'treble', base: 67 },
    { id: 'eb', name: 'E♭管の譜面', who: 'アルトサックス・バリトンサックス', shift: 9, steps: 5, clef: 'treble', base: 67 },
    { id: 'f', name: 'F管の譜面', who: 'ホルン', shift: 7, steps: 4, clef: 'treble', base: 67 },
  ];
  // from の譜面を、自分の楽器 ins の移調譜にする。オクターブは自分の音域に近いところへ、全体をまとめて移す。
  function readAs(score, from, ins) {
    const to = transposeScore(score, ins.shift - from.shift, ins.steps - from.steps); to.clef = ins.clef; const notes = withAlters(to).filter(n => n.type === 'note'), mean = notes.reduce((a, n) => a + midiOf(n.d, n.alter), 0) / notes.length, o = 7 * Math.round((ins.base + 5 - mean) / 12);
    for (const n of to.items) if (n.type === 'note') n.d += o;
    return { from: score, to, labels: notes.map(solfa), concert: notes.map(n => midiOf(n.d + o, n.alter) - ins.shift) };
  }
  // コツ：自分の音部記号のつもりで読んだ音から何段ずらすか（−3〜3）と、調号の増減（＋は♯の数）
  function readTip(from, ins) { const B = { treble: 30, bass: 18 }, v = mod(ins.steps - from.steps + B[from.clef] - B[ins.clef], 7); return { step: v > 3 ? v - 7 : v, keys: transposeKey(0, ins.shift - from.shift) }; }

  // 授業の内容。deg = 音階の何番目か（0 = 主音）、c = 半音の変化。
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const LESSONS = [
    { id: 1, title: '最初の3音', note: '主音から3つを順番に', degs: range(0, 2), leap: 2 },
    { id: 2, title: '5つの音', note: '主音から5つを順番に', degs: range(0, 4), leap: 2 },
    { id: 3, title: '主和音', note: '和音の形で飛ぶ', degs: [0, 2, 4, 7], leap: 9 },
    { id: 4, title: '音階', note: '1オクターブを順番に', degs: range(0, 7), leap: 2 },
    { id: 5, title: '跳躍', note: '2つ以上離れた音へ飛ぶ', degs: range(0, 7), leap: 9, min: 2 },
    { id: 6, title: '主音より下', note: '主音の下の音も使う', degs: range(-3, 4), leap: 9 },
    { id: 7, title: '♯と♭', note: '臨時記号つきの音', degs: range(0, 7), leap: 4, chroma: .45 },
    { id: 8, title: '卒業試験', note: '全範囲の総合問題', degs: range(-3, 9), leap: 9, chroma: .3 },
  ];
  function degreeNote(tonic, fifths, deg, c = 0) {
    const root = spell(tonic, fifths), d = root.d + deg, alter = keyAlters(fifths)[mod(d, 7)] + c;
    return { d, alter, deg, c, midi: midiOf(d, alter) };
  }
  // weakness(midi) が大きい音ほど出やすくする。
  function makeQuestions(lesson, tonic, fifths, count = 10, rng = Math.random, weakness = () => 0) {
    const out = []; let prev = 0;
    for (let i = 0; i < count; i++) {
      let pool = [];
      for (const deg of lesson.degs) {
        const gap = Math.abs(deg - prev);
        if (gap > lesson.leap || (i && gap === 0) || (lesson.min && gap < lesson.min)) continue;
        const x = degreeNote(tonic, fifths, deg); if (i && x.midi === out.at(-1).midi) continue; pool.push(x);
      }
      if (lesson.chroma && i && rng() < lesson.chroma) {
        const chromatic = [];
        for (const n of pool) for (const c of [-1, 1]) {
          const x = degreeNote(tonic, fifths, n.deg, c);
          const inScale = keyAlters(fifths).some((a, l) => mod(NAT[l] + a, 12) === mod(x.midi, 12));
          if (!inScale && Math.abs(x.alter) <= 1 && x.midi !== out.at(-1).midi) chromatic.push(x);
        }
        if (chromatic.length) pool = chromatic;
      }
      if (!pool.length) pool = lesson.degs.filter(x => x !== prev).map(x => degreeNote(tonic, fifths, x));
      const weights = pool.map(n => 1 + Math.min(3, Math.max(0, weakness(n.midi))));
      let r = rng() * weights.reduce((a, b) => a + b, 0), k = 0;
      while (k < pool.length - 1 && (r -= weights[k]) >= 0) k++;
      out.push(pool[k]); prev = pool[k].deg;
    }
    return out;
  }

  Object.assign(SJ, { NAT, SOLFA, reader, readInB, letterOf, INSTRUMENTS, LESSONS, mod, instrument, midiOf, keyAlters, tonicLetter, tonicMidiNear, spell, solfa, askKey, TRIAD, english,
    concertName, concertRead, germanFor, twin, transposeKey, transposeScore, withAlters, beatsOf, timeline, degreeNote, makeQuestions, mark, SOURCES, readAs, readTip });
})();
