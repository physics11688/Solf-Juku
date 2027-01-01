#!/bin/sh
# 書体ごとに並列で評価する。使い方: tests/omr/run.sh <画像フォルダ>
cd "$(dirname "$0")/../.." || exit 1
for k in scan photo hard; do node tests/omr/eval.cjs "$1" "$k" > "$1/$k.log" 2>&1 & done; wait
for k in scan photo hard; do cat "$1/$k.log"; done
