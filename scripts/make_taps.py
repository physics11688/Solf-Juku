"""ドレミビートの譜面（js/tapdata.js）を作る。
リズムは Beat Paradise の譜面、高さは録音から選ぶ：その瞬間に鳴っている音のうち、歌いやすく動くものを続けてメロディにする。
必要なもの: ffmpeg、pip install numpy librosa
使い方: python3 scripts/make_taps.py <Beat Paradise の stages を書き出した JSON>
JSON は [{title, levels: {easy, normal, ...}, climax}]。levels の1音は [拍数, 音なら1, アクセントなら1, 前の音からのタイなら1]"""
import concurrent.futures as cf, json, pathlib, sys
import numpy as np
root = pathlib.Path(__file__).resolve().parent.parent
SCALE = [0, 2, 4, 5, 7, 9, 11]
# 段階：使う譜面、音の範囲（音階の番号）、音と音のいちばん短い間（拍）
LEVELS = [('easy', range(0, 3), 1), ('easy', range(0, 5), .5), ('normal', range(-3, 9), .5)]

def onsets(bars, end, gap):
    out, t = [], 0
    for bar in bars:
        for ln, on, _accent, tie, *_ in bar:
            if on and not tie and t < end and (not out or t - out[-1] >= gap - 1e-6): out.append(round(t, 4))
            t += ln
    return out

def make(v, chart):
    import librosa
    y, sr = librosa.load(root / v['file'], sr=22050); u, hop = 60 / v['bpm'], 512
    tune = 12 * np.log2(v['a4'] / 440); C = np.abs(librosa.cqt(librosa.effects.harmonic(y, margin=2), sr=sr, hop_length=hop, fmin=librosa.note_to_hz('C3'), n_bins=48, tuning=tune)); at = np.arange(C.shape[1]) * hop / sr
    P = C[:12] + C[12:24] + C[24:36] + C[36:]; tonic, end = v['fifths'] * 7 % 12, (v['bars'] - 1) * 4; pc = lambda d: (tonic + SCALE[d % 7]) % 12
    res, fits = [], []
    for kind, degs, gap in LEVELS:
        ts = onsets(chart['levels'][kind], end, gap); ends = ts[1:] + [end]; degs = list(degs); E = []
        for a, b in zip(ts, ends):
            b = min(b, a + 2); m = (at >= a * u + .03) & (at < max(b * u, a * u + .15)); w = P[:, m].mean(1); w = w / w.max(); hi = C[12:36, m].mean(1); hi = hi / hi.max()
            # 音名の強さ。半音となりがもっと強く鳴っている音はぶつかるので下げる。上の音域で実際に聞こえる高さなら少し上げる
            E.append([min(1.25, 1.6 * w[pc(d)] - .9 * max(0, max(w[(pc(d) + 1) % 12], w[(pc(d) - 1) % 12]) - w[pc(d)]) + .3 * max(hi[pc(d)], hi[pc(d) + 12])) for d in degs])
        # 動きのなめらかさ：同じ音の連打は少し減点（速い所では許す）、跳躍は大きいほど減点。同じ形の小節には前と同じ旋律を勧める
        n = len(ts); bar = [int(t // 4) for t in ts]; shape = {}; [shape.setdefault(b, []).append(k) for k, b in enumerate(bar)]
        best = np.array(E[0]) - .05 * np.abs(np.array(degs) - degs[len(degs) // 2]); back = []; D = np.array(degs); step = np.abs(D[:, None] - D[None, :])
        for k in range(1, n):
            g = ts[k] - ts[k - 1]; cost = np.where(step == 0, .28 if g >= 1 else .12, np.where(step == 1, 0, np.where(step == 2, .1, .13 * step * (1.5 if g < 1 else 1)))); M = best[None, :] - cost; j = M.argmax(1); back.append(j); best = M[np.arange(len(D)), j] + np.array(E[k])
        q = [int(best.argmax())]; [q.append(int(j[q[-1]])) for j in reversed(back)]; q = [degs[i] for i in reversed(q)]
        for b, ks in shape.items():
            for prev in (b - 4, b - 2):
                ps = shape.get(prev)
                if ps and [ts[i] % 4 for i in ps] == [ts[i] % 4 for i in ks]:
                    new = [q[i] for i in ps]; val = lambda z: sum(E[i][degs.index(d)] for i, d in zip(ks, z))
                    if val(new) > val([q[i] for i in ks]) - .3 * len(ks): [q.__setitem__(i, d) for i, d in zip(ks, new)]; break
        # 録音とぶつかる音は置かない
        keep = [i for i in range(n) if E[i][degs.index(q[i])] >= .35]; ts, q, E = [ts[i] for i in keep], [q[i] for i in keep], [E[i] for i in keep]; n = len(keep)
        sc = [E[i][degs.index(q[i])] for i in range(n)]; fits.append((n, round(n / (end * u / 60)), round(float(np.mean(sc)), 2), round(float(np.mean([s < .5 for s in sc])), 2), round(float(np.mean([a == b for a, b in zip(q, q[1:])])), 2)))
        res.append([[t, d] for t, d in zip(ts, q)])
    c = chart['climax']; hot = [c[0], c[1], end] if c[1] < end - 8 else [end - 40, end - 24, end]
    return dict(id=v['id'], hot=hot, end=end, levels=res), fits

if __name__ == '__main__':
    s = (root / 'js/livedata.js').read_text(); L = json.loads(s[s.index('SJ.LIVES=') + 9:].rstrip().rstrip(';')); C = {c['title']: c for c in json.load(open(sys.argv[1]))}
    with cf.ProcessPoolExecutor(2) as ex: R = list(ex.map(make, L, [C[v['title']] for v in L]))
    for v, (d, f) in zip(L, R): print(v['title'], d['hot'], d['end'], '（音の数, 1分あたり, 響きの一致, 合わない割合, 同じ音の続き）', *f); print('  ', [x[1] for x in d['levels'][1]][:40])
    (root / 'js/tapdata.js').write_text('// scripts/make_taps.py が作るファイル。ドレミビートの譜面。levels = 段階ごとの [始まり（拍）, 音階の番号]。hot = [サビ前, サビ, 終わり]（拍）。\nglobalThis.SJ=globalThis.SJ||{};SJ.TAPS=' + json.dumps([d for d, _ in R], ensure_ascii=False, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']') + ';\n')
