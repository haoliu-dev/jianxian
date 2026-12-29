#!/bin/sh
# 开发用：运行并过滤噪声日志
D="$(cd "$(dirname "$0")" && pwd)"; "$D/run.sh" "$@" 2>&1 | grep -v -e ArchWarn -e "Function:" -e "File: /Users/raul" -e "^  *Line:" -e "^Fra" -e "Baking map" -e "^Info" -e "Saved:" -e "^Time:" -e "^ Time" -e "Blender quit" -e "^Blender 4" -e "^$" -e "INFO: "
