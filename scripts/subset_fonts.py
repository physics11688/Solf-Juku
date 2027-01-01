"""画面に出る文字だけを入れた小さなフォントを assets/ に作る。文言を変えたら実行し直す。
必要なもの: pip install fonttools brotli と、npm の @fontsource/mochiy-pop-one, @fontsource/zen-maru-gothic
使い方: python3 scripts/subset_fonts.py <node_modules>"""
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
text = ''.join(p.read_text() for p in [root / 'index.html', *sorted((root / 'js').glob('*.js'))])
chars = ''.join(sorted({c for c in text if ord(c) >= 32} | {chr(c) for c in [*range(32, 127), *range(0x3041, 0x3097), *range(0x30A1, 0x30FD)]}))
mods = pathlib.Path(sys.argv[1]) / '@fontsource'
for out, pkg, name in [('hand', 'mochiy-pop-one', 'mochiy-pop-one-japanese-400'), ('maru', 'zen-maru-gothic', 'zen-maru-gothic-japanese-500'), ('maru-bold', 'zen-maru-gothic', 'zen-maru-gothic-japanese-700')]:
    for src, dest in [(name, root / 'assets' / f'{out}.woff2'), (name.replace('japanese', 'latin'), root / 'assets' / f'{out}-latin.woff2')]:
      subprocess.run([sys.executable, '-m', 'fontTools.subset', str(mods / pkg / 'files' / f'{src}-normal.woff2'), f'--text={chars}', '--flavor=woff2', '--layout-features=*', f'--output-file={dest}'], check=True)
      print(dest.name, dest.stat().st_size)
