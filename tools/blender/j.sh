#!/bin/sh
# 开发用：女剑仙重建 + 定稿联系表（逐个排队）
D="$(cd "$(dirname "$0")" && pwd)"; export LOCK_WAIT="${LOCK_WAIT:-7200}"   # 每次 Blender 由 run.sh 各自走 blender 道，不整批占锁
L=/tmp/claude-501/fx/jian.log; "$D/go.sh" jian_sword.py > $L 2>&1; "$D/go.sh" jian.py $1 >> $L 2>&1; grep -E "tris|lint|Error|KB|line" $L | cut -c1-420; "$D/go.sh" sheet_v2.py hero_sword weapon_sword_t2 2 /tmp/claude-501/fx/v2.jpg | tail -3; rm -rf "$D/__pycache__" "$D/fx/__pycache__"
