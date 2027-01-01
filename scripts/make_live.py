"""Beat Paradise の音源から、かけあいライブの伴奏と旋律（js/livedata.js）を作る。
録音の響き（クロマ）を小節ごとに調べ、仲間の小節と自分の小節の両方でよく合う音の並びを選ぶ。
必要なもの: ffmpeg、pip install numpy librosa
使い方: python3 scripts/make_live.py <Beat-Paradise のフォルダ>"""
import concurrent.futures as cf, itertools, json, pathlib, subprocess, sys
import numpy as np
root = pathlib.Path(__file__).resolve().parent.parent
SCALE = [0, 2, 4, 5, 7, 9, 11]
# 曲名, 会場, 元の調号(実音), 小節数, 音の範囲, リズム
SET = [
    ('Quiet Rain', '放課後の教室', 2, 20, range(0, 5), [[2, 2]]),
    ('Dub Harbor', '港の広場', -2, 22, range(0, 5), [[2, 2], [2, 1, 1]]),
    ('Moonlight Letters', '月夜の屋上', -1, 24, range(0, 8), [[2, 2], [1, 1, 2]]),
    ('Night Bus Beats', '夜のバス停', 2, 24, range(0, 8), [[1, 1, 2], [2, 1, 1]]),
    ('First Steps', '朝の校門', 0, 26, range(-1, 8), [[1, 1, 2], [2, 2], [1, 1, 1, 1]]),
    ('Sunshine Station', '駅前ステージ', 1, 28, range(-3, 8), [[1, 1, 2], [2, 1, 1], [1, 1, 1, 1]]),
    ('Tropical Beach', '南の島', -3, 28, range(-3, 9), [[1, 2, 1], [1, 1, 2], [1, 1, 1, 1]]),
    ('Carnival Drums', '文化祭の大ホール', -1, 30, range(-3, 10), [[1, 1, 1, 1], [1, .5, .5, 2], [1, 1, .5, .5, 1]]),
]
# 吹奏楽で使う♭系の調（実音B♭・E♭・F・A♭）へ、録音を何半音動かすか。速さも一緒に変わるが、音質と拍は崩れない。
SHIFT = {'Quiet Rain': 1, 'Night Bus Beats': 1, 'First Steps': -2, 'Sunshine Station': 1}

def make(args):
    import librosa
    n, (title, venue, fifths, bars, degs, rhythms), t, base = args
    src = pathlib.Path(base) / 'docs/audio' / t['file']; bar = 240 / t['bpm']
    y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)[:int(22050 * bar * (bars + 1))]
    tuning = float(librosa.estimate_tuning(y=y, sr=22050))
    C = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y, margin=2), sr=22050, tuning=tuning, hop_length=512); times = np.arange(C.shape[1]) * 512 / 22050
    tonic = fifths * 7 % 12
    def fit(b, pos, ln, deg):  # その区間で一番強い音を1としたときの強さ
        w = C[:, (times >= (b + pos / 4) * bar) & (times < (b + (pos + ln) / 4) * bar)].mean(1); return w[(tonic + SCALE[deg % 7]) % 12] / w.max()
    phrases, fits, prev = [], [], None
    for k, b in enumerate(range(2, bars - 1, 2)):
        rh = rhythms[0] if k < 2 else rhythms[k % len(rhythms)]; pos = np.cumsum([0, *rh[:-1]]); best = None
        E = [{d: min(fit(b, p, l, d), fit(b + 1, p, l, d)) + .4 * (fit(b, p, l, d) + fit(b + 1, p, l, d)) for d in degs} for p, l in zip(pos, rh)]
        for q in itertools.product(degs, repeat=len(rh)):
            gaps = [abs(a - c) for a, c in zip(q, q[1:])]
            if 0 in gaps or max(gaps) > 4 or (len(q) > 3 and sum(g > 2 for g in gaps) > 1): continue
            v = sum(E[i][d] * l ** .5 for i, (d, l) in enumerate(zip(q, rh))) - .07 * sum(g > 1 for g in gaps) - (.6 if q == prev else 0) - .03 * abs(q[0] - (prev[-1] if prev else 2))
            if best is None or v > best[0]: best = (v, q)
        prev = best[1]; phrases.append([b + 1, [[d, l] for d, l in zip(prev, rh)]])
        fits += [(fit(b, p, l, d) + fit(b + 1, p, l, d)) / 2 for p, l, d in zip(pos, rh, prev)]
    move = SHIFT.get(title, 0); k = 2 ** (move / 12); fifths += {0: 0, 1: -5, -2: -2}[move]; bar /= k
    out = root / 'assets/live' / f'{n + 1}.mp3'; end = bars * bar
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-af', f'aresample=44100,asetrate={44100 * k:.3f},aresample=44100,afade=t=out:st={end:.3f}:d=3', '-t', f'{end + 3:.3f}', '-ac', '2', '-b:a', '112k', '-map_metadata', '-1', str(out)], check=True)
    return dict(id=n + 1, title=title, venue=venue, bpm=round(t['bpm'] * k, 4), fifths=fifths, a4=round(440 * 2 ** (tuning / 12), 1), bars=bars, file=f'assets/live/{n + 1}.mp3', phrases=phrases), float(np.mean(fits)), float(np.min(fits))

if __name__ == '__main__':
    base = sys.argv[1]; man = {t['title']: t for t in json.load(open(pathlib.Path(base) / 'docs/audio/manifest.json'))['tracks']}
    with cf.ProcessPoolExecutor(4) as ex: res = list(ex.map(make, [(i, s, man[s[0]], base) for i, s in enumerate(SET)]))
    for d, m, lo in res: print(d['title'], d['a4'], f"{sum(len(p[1]) for p in d['phrases'])}音 響きの一致 平均{m:.2f} 最低{lo:.2f}", d['phrases'][:3])
    (root / 'js/livedata.js').write_text('// scripts/make_live.py が作るファイル。伴奏は Beat Paradise の音源（ACE Music で生成）。\n// phrases = [自分が歌う小節, [[音階の番号, 拍数], ...]]。仲間はその1小節前に同じものを歌う。\nglobalThis.SJ=globalThis.SJ||{};SJ.LIVES=' + json.dumps([d for d, _, _ in res], ensure_ascii=False) + ';\n')
