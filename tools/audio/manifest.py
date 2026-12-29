"""完整流程（venv 需 numpy scipy matplotlib）：
  python tools/audio/music.py [曲组…]; python tools/audio/sfx.py [包…]   # 渲染到 .tmp/audio/queue
  python tools/audio/encode.py; python tools/audio/manifest.py; python tools/audio/loopfix.py   # 编码(沙箱外才有 Apple AAC)、写清单、校循环点
  python tools/audio/qa.py music|sfx; tools/lock.sh node tools/audio/browser_test.mjs   # 质检
由 .tmp/audio/*.json 生成 public/assets/audio/audio.json，并只替换 assets/manifest.json 的 audio 字段。"""
import glob, json, os, re
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); T = os.path.join(R, '.tmp/audio'); A = os.path.join(R, 'public/assets')
GAIN = {'town': .85, 'dungeon': .95}  # 曲目间微调，其余由响度归一保证
OLD = json.load(open(A + '/audio/audio.json')) if os.path.exists(A + '/audio/audio.json') else {}; audio, packs = OLD.get('audio', {}), OLD.get('packs', {})  # 只重渲一部分时保留其余
for p in sorted(glob.glob(T + '/music_*.json')):
    for k, I in json.load(open(p)).items():
        audio[k] = dict(file=f'audio/music/{k}.m4a', bus='music', loop=I['loop'], gain=GAIN.get(k, 1), region=[I['start'], round(I['length'], 6)])
for k, I in (json.load(open(T + '/amb.json')) if os.path.exists(T + '/amb.json') else {}).items(): audio['amb_' + k] = dict(file=f'audio/amb/{k}.m4a', bus='amb', loop=True, gain=1, region=[I['start'], round(I['length'], 6)])
for p in sorted(glob.glob(T + '/sfx_*.json')):
    n = os.path.basename(p)[4:-5]; I = json.load(open(p)); audio = {k: v for k, v in audio.items() if v.get('pack') != n}; packs[n] = dict(file=f'audio/sfx/{n}.m4a', mark=I['mark'])
    for k, c in I['clips'].items(): audio[k] = dict(pack=n, file=packs[n]['file'], bus='ui' if k.startswith('ui_') else 'sfx', loop=False, gain=1, clips=c)
LIVE = set(re.findall(r"S\(f?'[^']+', '(\w+)'|fam\('\w+', '(\w+)'", open(os.path.join(R, 'tools/audio/sfx.py')).read())); LIVE = {a or b for a, b in LIVE}  # 源码里已删的包，连文件一起清掉
for n in [n for n in packs if n not in LIVE]: audio = {k: v for k, v in audio.items() if v.get('pack') != n}; os.path.exists(f := os.path.join(A, packs.pop(n)['file'])) and os.unlink(f)
for v in audio.values(): assert os.path.exists(os.path.join(A, v['file'])), v['file']
def put(path, obj):
    with open(path + '.tmp', 'w') as f: json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(path + '.tmp', path)
put(A + '/audio/audio.json', dict(version=1, packs=packs, audio=audio))
m = A + '/manifest.json'; M = json.load(open(m)) if os.path.exists(m) else {}; M['audio'] = {k: {q: v[q] for q in ('file', 'bus', 'loop', 'gain')} for k, v in audio.items()}  # 清单只放概要，变体切片在 audio/audio.json
with open(m + '.tmp', 'w') as f: json.dump(M, f, ensure_ascii=False, indent=1)
os.replace(m + '.tmp', m)
print(len(audio), '项', sum(len(v.get('clips', [1])) for v in audio.values()), '段', round(sum(os.path.getsize(f) for f in glob.glob(A + '/audio/**/*.m4a', recursive=True)) / 1e6, 2), 'MB')
