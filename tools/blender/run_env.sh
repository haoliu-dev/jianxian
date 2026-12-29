#!/bin/sh
# 生成并出联系表：run_env.sh <脚本> <前缀_> <列> <px> [ids...]
export FXTMP="${FXTMP:-/tmp/claude-501/fxe}"; D="$(cd "$(dirname "$0")" && pwd)"; S=$1; P=$2; C=$3; X=$4; shift 4
"$D/go.sh" "$S" "$@" | grep -v "^\[glb\]\|^  tris"; if [ $# -gt 0 ]; then L=""; for i in "$@"; do L="$L $P$i"; done; else L=$P; fi; "$D/go.sh" sheet_items.py "${O:-t.jpg}" $C px=$X $L
