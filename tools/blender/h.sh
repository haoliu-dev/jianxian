#!/bin/sh
# 开发用： h.sh <fu.py|wu.py> <hero id> <weapon id> [--fast]  重建主角 + 定稿联系表 /tmp/claude-501/fx/h_<id>.jpg（逐个排队）
D="$(cd "$(dirname "$0")" && pwd)"; export LOCK_WAIT="${LOCK_WAIT:-7200}"   # 每次 Blender 由 run.sh 各自走 blender 道，不整批占锁
"$D/go.sh" $1 $4 2>&1 | grep -E "tris|lint|Error|error|KB|line " | cut -c1-420; "$D/go.sh" sheet_v2.py $2 $3 2 /tmp/claude-501/fx/h_$2.jpg 2>&1 | grep -E "sheet|Error|line " | tail -3; rm -rf "$D/__pycache__" "$D/fx/__pycache__"
