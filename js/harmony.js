// 旋律に合う和音をつける。写真の楽譜にも使えるよう、音符だけを見て決める。DOMに触らない。
globalThis.SJ = globalThis.SJ || {};
(() => {
  // [主音からの半音, 長3度か, 長調での使いにくさ, 短調（ラで終わる曲）での使いにくさ]
  const CHORDS = [[0, 4, 0, .9], [7, 4, .2, 1], [5, 4, .3, 1], [2, 3, .8, .4], [9, 3, .8, 0], [4, 3, 1.5, 1.8], [2, 4, 2, 2.4], [4, 4, 2, .2], [9, 4, 2.2, 2.4], [5, 3, 2.3, 2.6], [10, 4, 2.6, 2.4]]
    .map(([root, third, major, minor]) => ({ root, third, major, minor, tones: [root, (root + third) % 12, (root + 7) % 12] }));
  // 小節を2拍ずつ（3拍子は1小節、6拍は3拍ずつ）に区切る
  function spans(score) {
    const out = []; let t = 0, from = 0;
    const close = () => { const len = t - from; if (len < .01) return; const step = len === 3 || len === 6 ? 3 : 2; let a = from; while (t - a > .01) { const b = t - a - step < 1 ? t : a + step; out.push({ b0: a, b1: b, head: a === from, key: SJ.mod(SJ.tonicMidiNear(fifths, 60), 12) }); a = b; } from = t; };
    let fifths = score.fifths; for (const n of score.items) { if (n.type === 'key') { close(); fifths = n.fifths; } else if (n.type === 'bar') close(); else t += SJ.beatsOf(n); } close(); return out;
  }
  // 返り値は実音。b0/b1 は曲頭からの拍、bass と notes は MIDI 番号。
  function harmonize(score, shift) {
    const rows = SJ.timeline(score, 0).filter(r => r.type === 'note'), bits = spans(score); if (!rows.length) return [];
    const pc = (r, key) => SJ.mod(r.written - key, 12), home = pc(rows.at(-1), bits.at(-1).key) === 9 ? 9 : 0, cost = c => home ? c.minor : c.major;
    const fit = (c, s) => { let v = 0; for (const r of rows) { const w = Math.min(s.b1, r.start + r.beats) - Math.max(s.b0, r.start); if (w <= 0) continue; const p = pc(r, s.key), k = Math.abs(r.start - s.b0) < .01 ? 1.4 : 1;
      v += w * k * (c.tones.includes(p) ? 1 + (p === c.root ? .08 : 0) : c.root === home + 7 - (home ? 12 : 0) && p === (home + 5) % 12 ? .35 : w <= .5 ? -.5 : -1.2); } return v * 2 / (s.b1 - s.b0); };
    const isHome = c => c.root === home && c.third === (home ? 3 : 4), five = c => c.root === (home + 7) % 12 && c.third === 4;
    const move = (a, b, s) => a === b ? (s.head ? 0 : .25) : five(a) && isHome(b) ? .5 : five(a) ? -.5 : five(b) && !isHome(a) ? .3 : 0;
    let best = CHORDS.map(c => ({ v: fit(c, bits[0]) - cost(c) + (isHome(c) ? .8 : 0), path: [c] }));
    bits.slice(1).forEach((s, i) => { const last = i === bits.length - 2; best = CHORDS.map(c => { let top = null; for (const b of best) { const v = b.v + move(b.path.at(-1), c, s); if (!top || v > top.v) top = { v, path: b.path }; } return { v: top.v + fit(c, s) - cost(c) + (last && isHome(c) ? 2 : 0), path: [...top.path, c] }; }); });
    const path = best.reduce((a, b) => b.v > a.v ? b : a).path, out = []; let prev = [57, 60, 64];
    bits.forEach((s, i) => { const c = path[i]; if (!s.head && path[i - 1] === c && bits[i - 1].key === s.key) { out.at(-1).b1 = s.b1; return; }
      // 前の和音からいちばん動きの少ない並びを選ぶ
      const pcs = c.tones.map(x => SJ.mod(x + s.key - shift, 12)); let pick = null;
      for (let lo = 53; lo <= 62; lo++) { const k = pcs.indexOf(lo % 12); if (k < 0) continue; const v = [lo]; while (v.length < 3) { let m = v.at(-1) + 1; while (!pcs.includes(m % 12)) m++; v.push(m); } const d = v.reduce((a, m, j) => a + Math.abs(m - prev[j]), 0); if (!pick || d < pick.d) pick = { d, v }; }
      prev = pick.v; out.push({ b0: s.b0, b1: s.b1, root: c.root, third: c.third, bass: 41 + SJ.mod(pcs[0] - 41, 12), notes: pick.v }); });
    return out;
  }
  Object.assign(SJ, { harmonize });
})();
