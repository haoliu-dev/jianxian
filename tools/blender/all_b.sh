#!/bin/sh
# 符修/体修及武器正式精度构建
D="$(cd "$(dirname "$0")" && pwd)"; for s in weapons_b hero_talisman hero_monk; do "$D/go.sh" $s.py | grep -E "Error|glb|line"; done
