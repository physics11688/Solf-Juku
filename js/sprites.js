// キャラクターの絵。canvas に直接描く（地図でもライブでも同じ絵を使う）。
globalThis.SJ = globalThis.SJ || {};
(() => {
  const INK = '#2b1248', T = Math.PI * 2;
  const ell = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, T); };
  const paint = (g, fill, w = .07) => { g.fillStyle = fill; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  const shape = (g, d, fill, w) => { const p = new Path2D(d); g.fillStyle = fill; g.fill(p); if (w !== 0) { g.lineWidth = w || .08; g.strokeStyle = INK; g.stroke(p); } };
  // パートナー8人。hair=髪型、skin=肌、eye=瞳、top=服、tip=毛先の色
  const MON = [
    { hair: 'buns', e: [-.02, 0, .05], skin: '#ffd9bd', eye: '#ff2d9b', top: '#ffffff', tip: '#ffffff' },
    { hair: 'spikes', e: [.1, .02, 0], skin: '#c98a5e', eye: '#ffd000', top: '#ff7a00', tip: '#12e0e6' },
    { hair: 'pony', e: [.06, .07, 0], skin: '#ffe0c8', eye: '#39c46a', top: '#ffffff', tip: '#d9ff1f' },
    { hair: 'beanie', e: [0, .05, .02], skin: '#f2bd94', eye: '#12a8d8', top: '#12e0e6', tip: '#ffd000' },
    { hair: 'afro', e: [.03, 0, .05], skin: '#8d5a3b', eye: '#ffb000', top: '#ffd000', tip: '#ff7ac4' },
    { hair: 'twin', e: [-.03, 0, .06], skin: '#ffd9bd', eye: '#12a06a', top: '#39f07a', tip: '#ffffff' },
    { hair: 'cap', e: [.08, .05, 0], skin: '#e0a679', eye: '#ff5a1f', top: '#ff5a1f', tip: '#ffffff' },
    { hair: 'crown', e: [.09, 0, .03], skin: '#ffe0c8', eye: '#9a3bff', top: '#12e0e6', tip: '#d9ff1f' },
  ];
  // 髪の後ろ側（顔と服より奥）
  const BACK = {
    note(g, c, m, w) { shape(g, `M-.95 -.2C-1.25 .2 -1.2 .6 -1.35 .85C-1 .85 -.85 .7 -.7 .55L.7 .55C.85 .75 1 .8 1.25 .75C1.1 .5 1.15 .1 .95 -.2Z`, c); shape(g, `M-.5 -.95C-.35 -1.75 .2 -2.15 1.15 -${(2.12 + w).toFixed(3)}C.75 -1.85 .7 -1.65 .8 -1.45C1.1 -1.62 1.5 -1.6 1.85 -${(1.35 + w).toFixed(3)}C1.4 -1.3 1.2 -1.05 1 -.6Z`, c); shape(g, `M.5 -2.02C.75 -2.12 .95 -2.14 1.15 -${(2.12 + w).toFixed(3)}C.9 -1.97 .78 -1.8 .77 -1.66C.7 -1.8 .6 -1.9 .5 -2.02Z`, m.tip, .05); },
    buns(g, c, m) { for (const s of [-1, 1]) { ell(g, s * .82, -.98, .46, .44); paint(g, c, .08); g.beginPath(); g.arc(s * .82, -.98, .22, 0, T * .8); g.lineWidth = .07; g.strokeStyle = INK; g.stroke(); } shape(g, 'M-.95 -.2L-1.02 .55L-.6 .7L.6 .7L1.02 .55L.95 -.2Z', c); },
    spikes(g, c, m) { shape(g, 'M-.95 -.1L-1.35 -.55L-1.02 -.72L-1.15 -1.3L-.62 -1.12L-.45 -1.8L0 -1.25L.5 -1.9L.66 -1.12L1.25 -1.3L1.05 -.7L1.4 -.5L.95 -.1Z', c); shape(g, 'M-.53 -1.5L-.45 -1.8L-.25 -1.55ZM.34 -1.66L.5 -1.9L.57 -1.57Z', m.tip, .05); },
    pony(g, c, m, w) { shape(g, `M.5 -1C1.2 -1.55 2 -1.15 1.95 -.3C1.95 .4 1.55 .75 1.75 ${(1.35 + w).toFixed(3)}C1.2 1.2 1.05 .7 1.2 .2C1.3 -.2 1.2 -.5 .8 -.6Z`, c); shape(g, `M1.28 .78C1.35 .6 1.62 .55 1.66 .72C1.6 .95 1.65 1.15 1.75 ${(1.35 + w).toFixed(3)}C1.5 1.28 1.34 1.05 1.28 .78Z`, m.tip, .05); shape(g, 'M-.95 -.2L-1 .45L-.6 .6L.6 .6L.95 -.2Z', c); },
    beanie(g, c) { shape(g, 'M-.95 -.2C-1.2 .2 -1.05 .45 -1.25 .75L-.85 .72L-.75 .95L.75 .95L.85 .72L1.25 .75C1.05 .45 1.2 .2 .95 -.2Z', c); },
    afro(g, c, m) { g.beginPath(); for (let i = 0; i < 11; i++) { const a = Math.PI * .86 + i / 10 * Math.PI * 1.28, x = 1.12 * Math.cos(a), y = -.35 + 1.12 * Math.sin(a); g.moveTo(x + .42, y); g.arc(x, y, .42, 0, T); } g.lineWidth = .16; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); ell(g, 0, -.35, 1.2, 1.15); g.fill(); g.fillStyle = m.tip; for (const [x, y] of [[-.9, -.9], [-.2, -1.35], [.75, -1.1]]) { ell(g, x, y, .1, .06, -.5); g.fill(); } },
    twin(g, c, m, w) { for (const s of [-1, 1]) { shape(g, `M${s * .75} -.85C${s * 1.5} -1.25 ${s * 1.85} -.5 ${s * 1.6} .2C${s * 1.5} .6 ${s * 1.75} .9 ${s * 1.95} ${(1.1 + w).toFixed(3)}C${s * 1.35} 1.25 ${s * 1.1} .7 ${s * 1.15} .1C${s * 1.15} -.25 ${s} -.4 ${s * .8} -.45Z`, c); shape(g, `M${s * 1.22} .62C${s * 1.3} .5 ${s * 1.5} .48 ${s * 1.56} .62C${s * 1.62} .85 ${s * 1.8} 1 ${s * 1.95} ${(1.1 + w).toFixed(3)}C${s * 1.55} 1.18 ${s * 1.3} .95 ${s * 1.22} .62Z`, m.tip, .05); } },
    cap(g, c) { shape(g, 'M-.95 -.2C-1.15 .1 -1.1 .5 -1 .8L-.5 .9L.5 .9L1 .8C1.1 .5 1.15 .1 .95 -.2Z', c); },
    crown(g, c, m, w) { shape(g, `M-.9 -.6C-1.5 -.1 -1.15 .5 -1.5 .95C-1.35 1.35 -1.05 1.4 -.85 1.65L.85 1.65C1.05 1.4 1.35 1.35 1.5 ${(.95 + w).toFixed(3)}C1.15 .5 1.5 -.1 .9 -.6Z`, c); shape(g, 'M-1.34 1.18C-1.2 1.38 -1 1.45 -.85 1.65L-.6 1.65L-.75 1.2ZM1.34 1.18C1.2 1.38 1 1.45 .85 1.65L.6 1.65L.75 1.2Z', m.tip, .05); },
  };
  // 前髪
  const BANGS = {
    note: 'M-.98 .12C-1.1 -.75 -.6 -1.28 .05 -1.28C.7 -1.28 1.1 -.75 .98 .1L.8 -.22L.68 .0L.42 -.45C.2 -.12 -.15 .02 -.5 .04C-.4 -.08 -.34 -.18 -.32 -.3C-.5 -.12 -.7 -.05 -.84 -.1Z',
    buns: 'M-.98 .4C-1.1 -.75 -.6 -1.2 0 -1.2C.6 -1.2 1.1 -.75 .98 .4L.78 .1L.76 -.2L-.76 -.2L-.78 .1Z',
    spikes: 'M-.97 .05C-1.05 -.7 -.6 -1.2 0 -1.2C.6 -1.2 1.05 -.7 .97 .05L.74 -.32L.5 -.1L.34 -.45L.02 -.12L-.18 -.48L-.48 -.1L-.7 -.34Z',
    pony: 'M-.98 .5C-1.1 -.75 -.6 -1.2 0 -1.2C.6 -1.2 1.08 -.75 .97 .1C.8 -.2 .5 -.5 .2 -.62C-.1 -.25 -.5 -.1 -.74 -.05L-.8 .3Z',
    beanie: 'M-.98 .3C-1.05 -.5 -.7 -.8 0 -.8C.7 -.8 1.05 -.5 .98 .3L.74 -.05L.5 .0L.36 -.3L.1 .02L-.12 -.3L-.42 .03L-.6 -.25L-.78 .0Z',
    afro: 'M-.96 0C-1 -.7 -.6 -1 0 -1C.6 -1 1 -.7 .96 0C.85 -.3 .7 -.42 .5 -.4C.35 -.55 .15 -.55 0 -.45C-.15 -.55 -.35 -.55 -.5 -.4C-.7 -.42 -.85 -.3 -.96 0Z',
    twin: 'M-.98 .35C-1.1 -.75 -.6 -1.2 0 -1.2C.6 -1.2 1.1 -.75 .98 .35L.78 -.05L.55 -.12L.4 -.4L.16 -.14L0 -.42L-.18 -.14L-.4 -.4L-.55 -.12L-.78 -.05Z',
    cap: 'M-.98 .35C-1.02 -.3 -.8 -.5 0 -.5C.8 -.5 1.02 -.3 .98 .35L.76 -.05L-.3 -.2L-.55 .05L-.78 .0Z',
    crown: 'M-.98 .5C-1.1 -.75 -.6 -1.2 0 -1.2C.6 -1.2 1.1 -.75 .98 .5C.85 .1 .6 -.25 .05 -.6C-.5 -.25 -.85 .1 -.98 .5Z',
  };
  const HAT = {
    beanie(g, c, m) { shape(g, 'M-1.05 -.42C-1.1 -1.3 -.6 -1.62 0 -1.62C.6 -1.62 1.1 -1.3 1.05 -.42Z', m.tip); shape(g, 'M-1.1 -.38C-.4 -.6 .4 -.6 1.1 -.38L1.1 -.72C.4 -.95 -.4 -.95 -1.1 -.72Z', '#fff'); },
    cap(g, c, m) { shape(g, 'M-1.03 -.35C-1.1 -1.2 -.55 -1.5 0 -1.5C.6 -1.5 1.05 -1.2 1.02 -.45Z', '#1f1838'); shape(g, 'M-.7 -.42C0 -.72 .9 -.72 1.75 -.3C1.3 -.12 .3 -.2 -.7 -.42Z', c); shape(g, 'M-.1 -1.32L.36 -1.25L.3 -.8L-.16 -.86Z', m.tip, .05); },
    crown(g) { shape(g, 'M-.55 -1L-.68 -1.6L-.3 -1.35L0 -1.8L.3 -1.35L.68 -1.6L.55 -1Z', '#ffd000'); },
    note(g, c, m) { shape(g, 'M-.78 -.55L-.5 -.68L-.42 -.5L-.7 -.37Z', '#fff', .05); },
  };
  // 人物。o.full で全身、o.bust で肩まで、どちらもなければ頭だけ
  function teen(g, m, ink, o = {}) {
    const t = o.t || 0, P = Math.PI, w = .05 * Math.sin(t * 5), c = ink; g.lineCap = g.lineJoin = 'round';
    BACK[m.hair](g, c, m, w);
    if (o.full || o.bust) {
      const acc = '#1f1838';
      // 細い手足は、太い線の上に色の線を重ねて描く
      const limb = (pts, wide, color) => { const q = new Path2D(); q.moveTo(pts[0], pts[1]); q.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); g.lineWidth = wide + .17; g.strokeStyle = INK; g.stroke(q); g.lineWidth = wide; g.strokeStyle = color; g.stroke(q); };
      if (o.full) {
        for (const [a, b] of [[-.2, -.32], [.2, .38]]) { limb([a, 2.3, a * 1.1, 3, b, 3.85], .2, m.skin); limb([b * .97, 3.55, b * .98, 3.65, b, 3.8], .22, '#fff'); const s = Math.sign(a); shape(g, `M${b - s * .17} 3.78L${b - s * .17} 4.16L${b + s * .5} 4.16C${b + s * .52} 3.95 ${b + s * .32} 3.92 ${b + s * .17} 3.74Z`, ink); shape(g, `M${b - s * .2} 4.14L${b + s * .54} 4.14L${b + s * .52} 4.28L${b - s * .2} 4.28Z`, '#fff', .06); }
        shape(g, 'M-.44 2.05L-.5 2.82L-.06 2.82L0 2.5L.08 2.82L.52 2.82L.44 2.05Z', '#3b2f63');
      }
      const L = [-.42, 1.18, -.86, 1.6, -.6, 2.14], R = o.sing ? [.42, 1.18, 1, 1.62, 1.08, .98] : [.42, 1.18, .84, 1.62, .72, 2.28];
      for (const q of [L, R]) { ell(g, q[4] + (q === R && o.sing ? .02 : 0), q[5] + (q === R && o.sing ? -.2 : .14), .14, .15); paint(g, m.skin); limb(q, .27, m.top); }
      shape(g, 'M-.4 .92C-.58 1.02 -.5 1.6 -.52 2.24C-.2 2.34 .2 2.34 .52 2.24C.5 1.6 .58 1.02 .4 .92Z', m.top); shape(g, 'M-.22 1.82C-.08 1.78 .08 1.78 .22 1.82L.3 2.12L-.3 2.12Z', m.top, .05);
      shape(g, 'M-.42 .88C-.26 1.28 .26 1.28 .42 .88C.26 1 -.26 1 -.42 .88Z', acc, .06); g.beginPath(); g.moveTo(-.12, 1.16); g.lineTo(-.14, 1.56); g.moveTo(.12, 1.16); g.lineTo(.14, 1.48); g.lineWidth = .055; g.strokeStyle = acc; g.stroke();
    }
    // 顔：耳 → 輪郭 → 影 → 目 → 鼻と口 → 前髪
    const mix = m.shade || 'rgba(150,40,80,.22)', E = m.e || [.04, 0, 0];
    for (const s of [-1, 1]) { ell(g, s * .83, .22, .12, .2, s * .15); paint(g, m.skin, .06); }
    const FACE = 'M-.82 -.3C-.85 .1 -.8 .4 -.64 .6C-.48 .8 -.2 .98 0 1.01C.2 .98 .48 .8 .64 .6C.8 .4 .85 .1 .82 -.3C.75 -1.05 -.75 -1.05 -.82 -.3Z';
    shape(g, FACE, m.skin, .075); g.save(); g.clip(new Path2D(FACE)); g.fillStyle = mix;
    g.save(); g.translate(.03, .17); g.fill(new Path2D(BANGS[m.hair])); g.restore(); g.fill(new Path2D('M.9 .05C.74 .5 .4 .84 -.12 1.03L.6 1.2L1 .6Z')); g.restore();
    const blink = (t % 3.3) < .12 && !o.sing, closed = o.happy || blink;
    for (const s of [-1, 1]) { const [tilt, drop, round] = E; g.save(); g.translate(s * .385, .09); g.scale(s, 1);
      if (closed) shape(g, 'M-.25 .22C-.14 -.04 .14 -.06 .27 .16L.36 .12L.31 .24C.14 .08 -.1 .08 -.25 .22Z', INK, .03);
      else {
        const ball = new Path2D(`M-.24 .16C-.2 ${-.1 - round} .08 ${-.17 - round} .27 ${-.03 - tilt}C.3 .18 .2 .4 .02 .41C-.13 .41 -.23 .32 -.24 .16Z`); g.fillStyle = '#fff'; g.fill(ball); g.save(); g.clip(ball);
        const ir = g.createLinearGradient(0, -.12, 0, .42); ir.addColorStop(0, INK); ir.addColorStop(.38, m.eye); ir.addColorStop(1, '#fff'); ell(g, .0, .14, .175, .27); g.fillStyle = ir; g.fill(); g.lineWidth = .035; g.strokeStyle = INK; g.stroke(); ell(g, 0, .13, .075, .13); g.fillStyle = INK; g.fill();
        g.fillStyle = 'rgba(43,18,72,.22)'; g.fillRect(-.4, -.3, .8, .32 + drop); g.fillStyle = '#fff'; ell(g, -s * .065, .03 + drop * .6, .065, .075); g.fill(); ell(g, s * .075, .26, .035, .04); g.fill(); g.restore();
        // 上まぶたは外側へ太く、まつげを跳ねる。下まぶたは外側だけ細く
        g.fillStyle = INK; g.fill(new Path2D(`M-.28 .2C-.22 ${-.14 - round} .08 ${-.25 - round} .28 ${-.1 - tilt}L.42 ${-.17 - tilt}L.35 ${-.02 - tilt}L.42 ${.0 - tilt}L.3 ${.1 - tilt}C.2 ${-.06 - tilt * .6 + drop} -.06 ${-.1 - round * .7 + drop} -.28 .2Z`));
        g.beginPath(); g.moveTo(.27, .2); g.quadraticCurveTo(.2, .38, .04, .41); g.lineWidth = .035; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(-.14, -.17 - round); g.quadraticCurveTo(.05, -.3 - round, .24, -.22 - tilt); g.lineWidth = .025; g.stroke();
      }
      const up = o.sing || o.happy ? -.07 : 0; g.fillStyle = INK; g.fill(new Path2D(`M-.2 ${-.3 + up}C-.05 ${-.4 + up} .16 ${-.45 - tilt + up} .34 ${-.36 - tilt + up}C.16 ${-.38 - tilt + up} -.02 ${-.32 + up} -.19 ${-.2 + up}Z`)); g.restore(); }
    g.fillStyle = mix; g.fill(new Path2D('M.0 .42L.1 .53L-.03 .55Z')); g.beginPath(); g.moveTo(-.03, .55); g.lineTo(.05, .555); g.lineWidth = .035; g.strokeStyle = INK; g.stroke();
    if (o.sing || o.happy) { const q = 'M-.25 .665C-.1 .7 .12 .7 .27 .645C.27 .84 .14 .92 .02 .92C-.12 .92 -.23 .83 -.25 .665Z'; g.fillStyle = '#8f0d33'; g.fill(new Path2D(q)); g.save(); g.clip(new Path2D(q)); ell(g, .03, .93, .16, .09); g.fillStyle = '#ff7f9b'; g.fill(); g.fillStyle = '#fff'; g.fill(new Path2D('M-.3 .6L.3 .6L.25 .735C.1 .765 -.1 .765 -.24 .74Z')); g.restore(); g.lineWidth = .05; g.strokeStyle = INK; g.stroke(new Path2D(q)); }
    else { g.fillStyle = INK; g.fill(new Path2D('M-.17 .72C-.02 .765 .13 .75 .27 .66C.17 .79 -.02 .82 -.17 .72Z')); g.fillStyle = mix; g.fill(new Path2D('M-.05 .84C.02 .86 .08 .86 .14 .83L.08 .88Z')); }
    // 前髪：下側を暗く、つやと毛筋を入れる
    const B = new Path2D(BANGS[m.hair]); g.fillStyle = c; g.fill(B); g.save(); g.clip(B); g.fillStyle = 'rgba(43,18,72,.2)'; g.fill(new Path2D('M-1.2 -.28C-.5 -.62 .5 -.62 1.2 -.28L1.2 1L-1.2 1Z'));
    if (!/beanie|cap/.test(m.hair)) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(new Path2D('M-.74 -.66C-.5 -.95 -.1 -1.06 .3 -1C.1 -.98 .02 -.9 -.02 -.86L-.1 -.95L-.2 -.8L-.28 -.9L-.42 -.7L-.48 -.8Z')); }
    g.lineWidth = .04; g.strokeStyle = INK; for (const d of STRANDS[m.hair] || []) g.stroke(new Path2D(d)); g.restore(); g.lineWidth = .075; g.strokeStyle = INK; g.stroke(B);
    HAT[m.hair]?.(g, c, m);
  }
  const STRANDS = {
    note: ['M.3 -1.15C.5 -.95 .5 -.7 .42 -.45', 'M-.1 -.85C-.15 -.6 -.25 -.42 -.32 -.3', 'M.75 -.9C.88 -.6 .86 -.4 .8 -.22'],
    buns: ['M-.3 -.7L-.34 -.2', 'M.12 -.75L.1 -.2', 'M.5 -.65L.52 -.2'], spikes: ['M.1 -.95L.34 -.45', 'M-.2 -.9L-.18 -.48', 'M.55 -.85L.74 -.32'],
    pony: ['M.4 -1.05C.35 -.85 .28 -.72 .2 -.62', 'M0 -1C-.1 -.7 -.35 -.4 -.6 -.25'], beanie: ['M.3 -.7L.36 -.3', 'M-.15 -.7L-.12 -.3', 'M-.6 -.6L-.6 -.25'],
    twin: ['M.35 -.85L.4 -.4', 'M0 -.9L0 -.42', 'M-.35 -.85L-.4 -.4'], cap: ['M.1 -.45L.15 -.16', 'M-.5 -.45L-.55 0'], crown: ['M.3 -1C.5 -.7 .75 -.4 .85 -.1', 'M-.25 -1C-.45 -.7 -.7 -.4 -.82 -.1'], afro: [],
  };
  const HERO = { hair: 'note', e: [.06, 0, .03], skin: '#ffd9bd', eye: '#12b8e0', top: '#6a4bff', tip: '#12e0e6' };
  function monster(g, i, x, y, r, o = {}) { const t = o.t || 0, k = r * .325, // r は全身の高さの半分
       b = Math.sin(t * 4) * .02; g.save(); g.translate(x, y - r * .4); g.rotate(o.sing ? Math.sin(t * 6) * .04 : 0); g.scale(k * .94 * (1 - b), k * (1 + b)); teen(g, MON[i % 8], INKS[i % 8][1], { ...o, t, full: true }); g.restore(); }
  // 主人公ソル：音符の旗の形に髪を立て、ヘッドホンをつけた子。r は頭の大きさ
  function hero(g, x, y, r, o = {}) {
    const t = o.t || 0; g.save(); g.translate(x, y); g.rotate(SJ.clamp(o.tilt || 0, -.5, .5)); g.scale(r, r); teen(g, HERO, o.fever ? `hsl(${t * 300 % 360} 95% 60%)` : o.ink || '#ff2d9b', { ...o, t });
    g.beginPath(); g.ellipse(0, -.1, 1.0, 1.16, 0, Math.PI * 1.03, Math.PI * 1.97); g.lineWidth = .27; g.strokeStyle = INK; g.stroke(); g.lineWidth = .12; g.strokeStyle = '#e6ff2e'; g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * .98 - .17, -.2, .34, .62, .14); paint(g, '#e6ff2e', .09); g.beginPath(); g.roundRect(s * .98 - .06, -.06, .12, .34, .06); g.fillStyle = INK; g.fill(); } g.restore();
  }

  // ---- 会場の色 [自分の色, パートナーの色] と、音に合わせて光るLEDの壁
  const INKS = [['#ff2d9b', '#12e0e6'], ['#ff7a00', '#6a4bff'], ['#d9ff1f', '#9a3bff'], ['#12e0e6', '#ff3b6b'], ['#ffd000', '#ff2d9b'], ['#39f07a', '#ff2d9b'], ['#ff5a1f', '#12c8ff'], ['#d9ff1f', '#ff2d9b']], WALL = '#1b1430';
  // 止まった絵で使う壁。[x, y, 幅, 高さ, 色] の並び
  const bars = (w, h, a, b, seed, step = 20) => Array.from({ length: Math.ceil(w / step) }, (_, i) => { const e = Math.abs(i / (w / step) - .5) * 2, n = Math.max(1, Math.round((.18 + .62 * e + .2 * Math.abs(Math.sin(i * 1.7 + seed))) * h / 12)); return Array.from({ length: n }, (_, k) => [i * step + 2, h - 12 * (k + 1) + 2, step - 4, 9, k > n * .55 ? b : a]); }).flat();
  const svg = (w, h, bg, body) => `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax slice"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`)}')`;
  const rects = list => list.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${c}"/>`).join('');
  const wall = i => { const [a, b] = INKS[i % 8]; return `background:${svg(400, 200, WALL, `<g opacity=".85">${rects(bars(400, 200, a, b, i))}</g>`)} center bottom/cover`; };
  const page = () => { const q = document.documentElement.style; q.setProperty('--page', svg(160, 160, '#dcff3a', '<path fill="#d0f524" d="M0 160L160 0H80L0 80ZM160 160V80L80 160Z"/>')); q.setProperty('--head', svg(728, 78, WALL, `<g opacity=".38">${rects(bars(728, 66, '#ff2d9b', '#12e0e6', 2, 14))}</g>`)); };

  // 画面に置いた <canvas data-mon="0"> などを1枚絵で描く
  function paintAll(root) { root.querySelectorAll('canvas[data-mon],canvas[data-hero]').forEach(c => { const w = c.clientWidth || 64, h = c.clientHeight || 64, k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); if (c.dataset.hero !== undefined) hero(g, w * .5, h * (h > 80 ? .345 : .62), h * (h > 80 ? .148 : .27), { full: h > 80, t: 1, sing: c.dataset.sing === '1', happy: c.dataset.happy === '1' }); else { monster(g, +c.dataset.mon, w / 2, h * .5, h * .48, { t: 1, ko: c.dataset.ko === '1', sing: c.dataset.sing === '1' }); if (c.dataset.lock === '1') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#5b4a78'; g.fillRect(0, 0, w, h); } } }); }
  Object.assign(SJ, { INKS, WALL, bars, wall, page, MON, monster, hero, paintAll, INK });
})();
