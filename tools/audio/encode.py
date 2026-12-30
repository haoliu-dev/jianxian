"""把 .tmp/audio/queue/**/*@<kbps>.wav 编成 public/assets/audio/**/*.m4a。
优先 Apple AAC(aac_at，低码率音质明显更好；命令沙箱内拿不到系统编解码组件，需在沙箱外运行)，否则回退 ffmpeg 自带 aac。只依赖标准库。"""
# 音乐低于 56k 时降到 32 kHz：Apple AAC 在 48 kHz 立体声下有约 64k 的下限，设更低也不会变小
import glob, os, subprocess, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); Q = os.path.join(R, '.tmp/audio/queue'); O = os.path.join(R, 'public/assets/audio')
used = {}
for w in sorted(glob.glob(Q + '/**/*.wav', recursive=True)):
    b, k = os.path.relpath(w, Q)[:-4].rsplit('@', 1); out = os.path.join(O, b + '.m4a'); os.makedirs(os.path.dirname(out), exist_ok=True)
    for c in (['aac_at', '-aac_at_mode', 'cvbr', '-aac_at_quality', '0'], ['aac', '-aac_coder', 'twoloop']):
        r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', *c, *(['-ar', '32000'] if '/music/' in w and int(k) < 56 else []), '-b:a', k + 'k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movflags', '+faststart', out], stderr=subprocess.DEVNULL)
        if r.returncode == 0: used[c[0]] = used.get(c[0], 0) + 1; os.unlink(w); break
    else: sys.exit('编码失败 ' + w)
print('已编码', used)
