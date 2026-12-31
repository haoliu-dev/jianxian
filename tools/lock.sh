#!/bin/bash
# 全机互斥地运行一个重命令（浏览器 / Blender）。用法: tools/lock.sh <cmd> [args...]
#   LOCK_WAIT  最长排队秒数(默认 2400)   LOCK_MAX  命令最长运行秒数(默认 1800，超时连子进程一起杀掉)
#   安静时段: date -v+12M +%s > .tmp/quiet.new && mv .tmp/quiet.new .tmp/quiet 后，除 QUIET_OK=1 的命令外，新命令都等到该时刻过去(过期自动失效)，用于测帧率
#   LOCK_NAME  锁名(默认：命令含 Blender 走 blender 道，其余走 heavy 道)
# 锁是 .tmp/locks/<name>/ 目录(mkdir 原子)；持有者每 5s 写心跳，心跳停 60s 视为陈旧，自动清理。
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIR="$ROOT/.tmp/locks"; LANE=heavy; case "$*" in *Blender*) LANE=blender; renice -n 10 $$ >/dev/null 2>&1;; esac  # 两条道：Blender 与浏览器各限一个
LOCK="$DIR/${LOCK_NAME:-$LANE}"
WAIT="${LOCK_WAIT:-2400}"; MAX="${LOCK_MAX:-1800}"; STALE=60
[ $# -gt 0 ] || { echo "usage: tools/lock.sh <cmd> [args...]" >&2; exit 64; }
# 已在锁内(嵌套调用)则直接执行
if [ "${XIAN_LOCK_HELD:-}" = "$LOCK" ]; then exec "$@"; fi
mkdir -p "$DIR"
start=$(date +%s); said=0
# 先到先得：每个等待者一张号票(文件名=到达时刻.pid，内容=心跳)，只有最前的有效号才去抢锁；15s 没心跳的号作废
QUEUE="$DIR/queue.${LOCK_NAME:-$LANE}"; mkdir -p "$QUEUE"; TICKET="$start.$$"
trap 'rm -f "$QUEUE/$TICKET"' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM HUP
my_turn() {
  local t b n q; n=$(date +%s)
  if [ -z "${QUIET_OK:-}" ]; then q=; if [ -f "$ROOT/.tmp/quiet" ]; then q=$(cat "$ROOT/.tmp/quiet" 2>/dev/null); [ -n "$q" ] || return 1; fi; case "$q" in ''|*[!0-9]*) ;; *) if [ "$n" -lt "$q" ]; then rm -f "$QUEUE/$TICKET"; return 1; fi;; esac; fi
  echo "$n" > "$QUEUE/$TICKET"
  for t in $(ls "$QUEUE" | sort -t. -k1,1n -k2,2n); do
    [ "$t" = "$TICKET" ] && return 0
    b=$(cat "$QUEUE/$t" 2>/dev/null); [ -n "$b" ] || b=$n
    if [ $((n - b)) -gt 15 ]; then rm -f "$QUEUE/$t"; else return 1; fi
  done
}
while ! { my_turn && mkdir "$LOCK" 2>/dev/null; }; do
  now=$(date +%s)
  if [ $((now - start)) -gt "$WAIT" ]; then echo "[lock] 等待超时 ${WAIT}s，持有者: $(cat "$LOCK/info" 2>/dev/null)" >&2; exit 75; fi
  [ -d "$LOCK" ] || { sleep 0.5; continue; }  # 锁空着但没轮到自己
  beat=$(cat "$LOCK/beat" 2>/dev/null || true)
  if [ -z "$beat" ]; then
    # 刚创建还没写心跳，给它 3 秒
    sleep 3; beat=$(cat "$LOCK/beat" 2>/dev/null || echo 0)
  fi
  if [ $((now - beat)) -gt $STALE ]; then
    # 用 mv 原子地抢占清理权，避免两个等待者互删对方的新锁
    grave="$DIR/stale.$$.$RANDOM"
    if mv "$LOCK" "$grave" 2>/dev/null; then echo "[lock] 清理陈旧锁: $(cat "$grave/info" 2>/dev/null)" >&2; rm -rf "$grave"; fi
    continue
  fi
  if [ $said -eq 0 ]; then echo "[lock] 等待: $(cat "$LOCK/info" 2>/dev/null)" >&2; said=1; fi
  sleep 1
done
date +%s > "$LOCK/beat"; echo "$$" > "$LOCK/owner"; echo "pid $$ | $(date '+%H:%M:%S') | $*" > "$LOCK/info"
rm -f "$QUEUE/$TICKET"
hb=; cmd=
# 连子孙一起收: 只杀 sh -c 的话, 里面的测试会变成孤儿继续占 CPU
tree() { local c; for c in $(pgrep -P "$1" 2>/dev/null); do tree "$c"; done; echo "$1"; }
release() {
  [ -n "$cmd" ] && kill -TERM $(tree "$cmd") 2>/dev/null
  [ -n "$hb" ] && kill "$hb" 2>/dev/null
  [ "$(cat "$LOCK/owner" 2>/dev/null)" = "$$" ] && rm -rf "$LOCK"
}
trap release EXIT; trap 'exit 130' INT; trap 'exit 143' TERM HUP
( while kill -0 $$ 2>/dev/null && [ "$(cat "$LOCK/owner" 2>/dev/null)" = "$$" ]; do date +%s > "$LOCK/beat" 2>/dev/null; sleep 5; done ) </dev/null >/dev/null 2>&1 &
hb=$!
XIAN_LOCK_HELD="$LOCK" "$@" &
cmd=$!; t0=$(date +%s)
while kill -0 "$cmd" 2>/dev/null; do
  if [ $(( $(date +%s) - t0 )) -gt "$MAX" ]; then
    echo "[lock] 命令超过 ${MAX}s，终止: $*" >&2; ks=$(tree "$cmd"); kill -TERM $ks 2>/dev/null; sleep 3; kill -KILL $ks 2>/dev/null; cmd=; exit 124
  fi
  sleep 0.3
done
wait "$cmd"; rc=$?; cmd=
exit $rc
