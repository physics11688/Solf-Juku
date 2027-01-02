# 楽譜の読み取りに使う部品

| ファイル | 中身 | 使用条件 |
|---|---|---|
| `enc.onnx` `dec.onnx` | homr 1.0.0 の記号を読むモデルの重み。`enc.onnx` は重みを8ビットに圧縮して小さくした（`scripts/build_reader.py`）。`dec.onnx` は元のまま | CC BY-SA 4.0 |
| `vocab.json` | モデルが返す番号と記号の名前の対応（homr のプログラムから書き出したもの） | AGPL-3.0 と、アプリで使うための追加の許可（`licenses/homr-*`） |
| `ort*` | ONNX Runtime Web 1.31.1（モデルを動かす） | MIT（`licenses/onnxruntime-MIT.txt`） |

homr model weights by the homr contributors, https://github.com/liebharc/homr, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/legalcode). The encoder weights were changed (dynamic int8 quantization); the changed file is licensed under CC BY-SA 4.0 too.

Uses homr (https://github.com/liebharc/homr), licensed under AGPL-3.0.

ファイルを替えたら、`sw.js` の `READER` の番号と、`js/omr.js` の `SIZE` を直します。
