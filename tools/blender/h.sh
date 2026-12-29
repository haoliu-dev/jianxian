#!/bin/sh
# 开发用：h.sh <hero_id> [--fast] 重建并出转台/面部联系表
D="$(cd "$(dirname "$0")" && pwd)"; mkdir -p /tmp/claude-501/fx; "$D/go.sh" "$1.py" $2 > /tmp/claude-501/fx/$1.log 2>&1 || true; grep -E "tris|lint|Error|KB|line" /tmp/claude-501/fx/$1.log | cut -c1-420; "$D/go.sh" sheet_hero.py "$1" turn | tail -1; "$D/go.sh" sheet_hero.py "$1" face | tail -1
