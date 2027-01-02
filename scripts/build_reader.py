"""楽譜の読み取り用の部品 omr/ を作る。
使い方: pip install 'homr[cpu]==1.0.0' onnx && homr --init && python scripts/build_reader.py
ONNX Runtime Web の3ファイル（ort.wasm.min.js、ort-wasm-simd-threaded.mjs と .wasm）は、npm の onnxruntime-web 1.31.1 の dist/ から写す。"""
import json, os, shutil
from homr.transformer.configs import Config
from homr.transformer.vocabulary import Vocabulary
from onnxruntime.quantization import QuantType, quantize_dynamic

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'omr')
p = Config().filepaths
# 行列の掛け算だけを8ビットに。53MB → 17MB、約2倍速くなり、読み取り結果はほぼ変わらない
quantize_dynamic(p.encoder_path, out + '/enc.onnx', op_types_to_quantize=['MatMul', 'Gemm'], weight_type=QuantType.QInt8, per_channel=True)
shutil.copy(p.decoder_path, out + '/dec.onnx')
v = Vocabulary()
names = lambda d: [k for k, _ in sorted(d.items(), key=lambda x: x[1])]
json.dump({k: names(getattr(v, k)) for k in ('rhythm', 'pitch', 'lift', 'slur')}, open(out + '/vocab.json', 'w'), separators=(',', ':'))
