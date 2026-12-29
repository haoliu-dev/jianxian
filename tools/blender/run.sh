#!/bin/sh
# 用法: tools/blender/run.sh hero.py [args...]   串行(tools/lock.sh)执行 headless Blender
D="$(cd "$(dirname "$0")" && pwd)"; S="$D/$1"; shift
B=/Applications/Blender.app/Contents/MacOS/Blender
L=""; [ -x "$D/../lock.sh" ] && L="$D/../lock.sh"
exec $L $B -b --factory-startup -noaudio --python-exit-code 1 -P "$S" -- "$@"
