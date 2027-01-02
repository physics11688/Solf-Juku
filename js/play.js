// 遊びの記録：今日の課題、連続日数、コイン、着せ替え。
globalThis.SJ = globalThis.SJ || {};
(() => {
  // [id, 文, 数え方の種類, 目標, 1回の最高記録で数えるか]
  const MISSIONS = [
    [['live', 'ライブを1回成功させる', 'live', 1], ['perfect', 'PERFECTを20回出す', 'perfect', 20], ['combo', '8コンボをつなぐ', 'combo', 8, true]],
    [['run', 'ボイスランで10個くぐる', 'run', 10, true], ['relay', 'メロディーリレーで5音つなぐ', 'relay', 5, true], ['rush', '音取りラッシュで8音取る', 'rush', 8, true]],
    [['fast', '実音ラッシュで12問正解する', 'fast', 12, true], ['long', 'ロングトーンを10秒保つ', 'long', 10, true], ['quiz', 'クイズで8問正解する', 'quiz', 8]],
  ];
  const ITEMS = {
    hair: ['体の色', [['leaf', 'リーフ', '#c8f02a', 0], ['pink', 'ピンク', '#ff2d9b', 0], ['aqua', 'アクア', '#12c8e6', 80], ['violet', 'バイオレット', '#9a3bff', 80], ['orange', 'オレンジ', '#ff7a00', 120], ['lime', 'ライム', '#7fdc1f', 120], ['silver', 'シルバー', '#c9cfe0', 200], ['black', 'ブラック', '#3a3158', 200]]],
    top: ['もよう', [['match', '体に合わせる', '', 0], ['violet', 'バイオレット', '#6a4bff', 0], ['white', 'ホワイト', '#ffffff', 60], ['yellow', 'イエロー', '#ffd000', 60], ['red', 'レッド', '#ff3b4b', 100], ['green', 'グリーン', '#22c97a', 100], ['black', 'ブラック', '#2c2444', 160]]],
    phones: ['ヘッドホン', [['none', 'なし', '', 0], ['lime', 'ライム', '#e6ff2e', 0], ['white', 'ホワイト', '#ffffff', 60], ['aqua', 'アクア', '#12e0e6', 100], ['pink', 'ピンク', '#ff6bb8', 100], ['gold', 'ゴールド', '#ffb800', 260]]],
    extra: ['小物', [['none', 'なし', '', 0], ['round', '丸メガネ', '', 200], ['shade', 'サングラス', '', 300], ['star', '星のペイント', '', 240]]],
  };
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pickOf = date => { const n = Math.round(Date.UTC(...date.split('-').map((v, i) => +v - (i === 1 ? 1 : 0))) / 864e5); return MISSIONS.map((g, i) => g[SJ.mod(n + i, g.length)]); };
  const PRIZE = 40, ALL = 60;
  // 保存データ st を受け取り、中身だけを書き換える（画面には触れない）
  const today = (st, date = day()) => { if (st.day?.date !== date) st.day = { date, n: {}, done: [] }; return st.day; };
  function event(st, kind, n = 1, date = day()) {
    const d = today(st, date), got = [];
    if (st.streak?.last !== date) { const y = day(new Date(+new Date(date + 'T12:00:00') - 864e5)); st.streak = { n: st.streak?.last === y ? st.streak.n + 1 : 1, last: date }; }
    for (const [id, text, k, need, best] of pickOf(date)) { if (k !== kind || d.done.includes(id)) continue; d.n[id] = best ? Math.max(d.n[id] || 0, n) : (d.n[id] || 0) + n;
      if (d.n[id] >= need) { d.done.push(id); st.coins += PRIZE; got.push(`課題達成「${text}」 +${PRIZE}コイン`); if (d.done.length === 3) { st.coins += ALL; got.push(`今日の課題をすべて達成！ +${ALL}コイン`); } } }
    return got;
  }
  const missions = (st, date = day()) => { const d = today(st, date); return pickOf(date).map(([id, text, , need]) => ({ id, text, need, n: Math.min(need, Math.floor(d.n[id] || 0)), done: d.done.includes(id) })); };
  const streak = (st, date = day()) => { const y = day(new Date(+new Date(date + 'T12:00:00') - 864e5)); return st.streak && [date, y].includes(st.streak.last) ? st.streak.n : 0; };
  const item = (part, id) => ITEMS[part][1].find(x => x[0] === id);
  const owns = (st, part, id) => item(part, id)[3] === 0 || st.own.includes(part + ':' + id);
  function wear(st, part, id) { const it = item(part, id); if (!owns(st, part, id)) { if (st.coins < it[3]) return false; st.coins -= it[3]; st.own.push(part + ':' + id); } st.look[part] = id; return true; }
  const look = st => ({ ...Object.fromEntries(['hair', 'top', 'phones'].map(k => [k, item(k, st.look[k] || ITEMS[k][1][0][0])[2]])), extra: st.look.extra || 'none' });
  SJ.play = { MISSIONS, ITEMS, event, missions, streak, owns, wear, look, pickOf };
})();
