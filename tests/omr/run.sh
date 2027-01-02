#!/bin/sh
# 条件ごとに並列で評価する。使い方: tests/omr/run.sh <onnxruntime-node のある node_modules> <画像フォルダ>
cd "$(dirname "$0")/../.." || exit 1
for k in scan photo hard; do node tests/omr/eval.cjs "$1" "$2" "$k" > "$2/$k.log" 2>&1 & done; wait
for k in scan photo hard; do cat "$2/$k.log"; done
