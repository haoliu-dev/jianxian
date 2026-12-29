#!/bin/sh
# 开发用： y.sh <yao_a.py|yao_b.py> <id...>  重建 + 联系表 /tmp/claude-501/fx/y_<id>.jpg（逐个排队）
D="$(cd "$(dirname "$0")" && pwd)"; export LOCK_WAIT="${LOCK_WAIT:-7200}"   # 每次 Blender 由 run.sh 各自走 blender 道，不整批占锁
rm -rf "$D/__pycache__"; F=$1; shift; for k in "$@"; do "$D/go.sh" $F $k 2>&1 | grep -E "tris|parts|lint|Error|error|KB|line " | cut -c1-300; "$D/go.sh" sheet_yao.py $k /tmp/claude-501/fx/y_$k.jpg 2>&1 | grep -E "sheet|Error|line " | tail -3; done; rm -rf "$D/__pycache__" "$D/fx/__pycache__"
