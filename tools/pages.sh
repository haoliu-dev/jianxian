#!/bin/bash
# 把检查全过的成品发布到 GitHub Pages。用法: tools/pages.sh <成品目录> <版本名>
# 成品目录 = 打包用的干净副本，里面要有 REV、dist，以及两份检查日志 verify.log(末行 ALLPASS)、cand.log。检查没过就拒绝发布。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; SRC="$(cd "$1" && pwd)"; VER="$2"; P="$ROOT/.tmp/pages/jianxian"; URL=https://haoliu-dev.github.io/jianxian
die() { echo "不发布: $*" >&2; exit 1; }
REV=$(cat "$SRC/REV"); [ -f "$SRC/dist/index.html" ] || die "没有成品"
[ "$(tail -1 "$SRC/verify.log")" = ALLPASS ] || die "全套测试没过"
grep -q '^== prod' "$SRC/cand.log" || die "正式构建检查没跑完"; grep -q FAIL "$SRC/cand.log" && die "正式构建检查有失败项"
if grep -rIlE '/Users/|@gmail\.com' "$SRC/dist" | grep -q .; then die "成品里有本机路径或邮箱"; fi
git -C "$P" rev-parse --abbrev-ref HEAD | grep -qx gh-pages || die "发布副本不在 gh-pages 分支"
rsync -a --delete --exclude .git --exclude .nojekyll "$SRC/dist/" "$P/"; touch "$P/.nojekyll"
perl -pi -e "s#<head>#<head><meta name=\"build\" content=\"$VER · ${REV:0:7}\">#" "$P/index.html"; echo "$VER ${REV:0:7}" > "$P/version.txt"
git -C "$P" add -A; git -C "$P" commit -qm "发布 $VER (${REV:0:7})"; git -C "$P" push -q git@github.com:haoliu-dev/jianxian.git gh-pages
for _ in $(seq 40); do [ "$(curl -fsS "$URL/version.txt?$RANDOM" 2>/dev/null || true)" = "$VER ${REV:0:7}" ] && { ok=1; break; }; sleep 10; done; [ "${ok:-}" ] || die "已推送，但线上 400 秒内没有换成新版，去看 Pages 状态"
bad=$(cd "$P" && find . -type f -not -path './.git/*' -not -name .nojekyll -print0 | xargs -0 -n 1 -P 8 sh -c 'c=$(curl -s -o /dev/null -w "%{http_code} %{size_download}" "'$URL'/${1#./}"); [ "$c" = "200 $(stat -f %z "$1")" ] || echo "$1 $c"' _)
[ -z "$bad" ] || { echo "$bad"; die "线上有文件对不上"; }
echo "已发布 $VER: $URL/"
