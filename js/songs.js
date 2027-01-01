// はじめから入っている曲（いずれも著作権の切れた旋律）。[音階の番号, 拍数]、'|' は小節線、'r' は休符。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const S = [
    ['twinkle', 'きらきら星', 92, '0 1,0 1,4 1,4 1,|,5 1,5 1,4 2,|,3 1,3 1,2 1,2 1,|,1 1,1 1,0 2,|,4 1,4 1,3 1,3 1,|,2 1,2 1,1 2,|,4 1,4 1,3 1,3 1,|,2 1,2 1,1 2,|,0 1,0 1,4 1,4 1,|,5 1,5 1,4 2,|,3 1,3 1,2 1,2 1,|,1 1,1 1,0 2,|'],
    ['joy', 'よろこびの歌', 100, '2 1,2 1,3 1,4 1,|,4 1,3 1,2 1,1 1,|,0 1,0 1,1 1,2 1,|,2 1.5,1 .5,1 2,|,2 1,2 1,3 1,4 1,|,4 1,3 1,2 1,1 1,|,0 1,0 1,1 1,2 1,|,1 1.5,0 .5,0 2,|'],
    ['frog', 'かえるの合唱', 108, '0 1,1 1,2 1,3 1,|,2 1,1 1,0 1,r 1,|,2 1,3 1,4 1,5 1,|,4 1,3 1,2 1,r 1,|,0 1,r 1,0 1,r 1,|,0 1,r 1,0 1,r 1,|,0 .5,0 .5,1 .5,1 .5,2 .5,2 .5,3 .5,3 .5,|,2 1,1 1,0 1,r 1,|'],
    ['scale', '音階と分散和音', 72, '0 1,1 1,2 1,3 1,|,4 1,5 1,6 1,7 1,|,7 1,6 1,5 1,4 1,|,3 1,2 1,1 1,0 1,|,0 1,2 1,4 1,2 1,|,0 1,-3 1,0 2,|'],
  ];
  SJ.songScore = (id, inst, fifths) => {
    const [, title, tempo, text] = S.find(s => s[0] === id), tonic = SJ.tonicMidiNear(fifths, inst.base);
    const items = text.split(',').map(x => { if (x === '|') return { type: 'bar' }; const [a, b] = x.split(' '), beats = +b, dot = beats === 1.5 || beats === 3, dur = dot ? beats / 1.5 : beats;
      return a === 'r' ? { type: 'rest', dur, dot } : { type: 'note', d: SJ.degreeNote(tonic, fifths, +a).d, acc: null, dur, dot }; });
    return { id, title, tempo, clef: inst.clef, fifths, items, builtin: true };
  };
  SJ.SONGS = S.map(([id, title]) => ({ id, title }));
})();
