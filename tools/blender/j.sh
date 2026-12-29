#!/bin/sh
# 开发用：女剑仙重建 + 定稿联系表（只排一次队）
D="$(cd "$(dirname "$0")" && pwd)"; [ -n "$XIAN_LOCK_HELD" ] || exec "$D/../lock.sh" "$0" "$@"
L=/tmp/claude-501/fx/jian.log; "$D/go.sh" jian_sword.py > $L 2>&1; "$D/go.sh" jian.py $1 >> $L 2>&1; grep -E "tris|lint|Error|KB|line" $L | cut -c1-420; "$D/go.sh" sheet_v2.py hero_sword_v2 weapon_sword_v2_t2 2 /tmp/claude-501/fx/v2.jpg | tail -3; rm -rf "$D/__pycache__" "$D/fx/__pycache__"
