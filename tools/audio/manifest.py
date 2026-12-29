"""由 .tmp/audio/*.json 生成 public/assets/audio/audio.json，并只替换 assets/manifest.json 的 audio 字段。"""
import glob, json, os
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); T = os.path.join(R, '.tmp/audio'); A = os.path.join(R, 'public/assets')
GAIN = {'town': .85, 'dungeon': .95}  # 曲目间微调，其余由响度归一保证
audio, packs = {}, {}
for p in sorted(glob.glob(T + '/music_*.json')):
    for k, I in json.load(open(p)).items():
        audio[k] = dict(file=f'audio/music/{k}.m4a', bus='music', loop=I['loop'], gain=GAIN.get(k, 1), region=[I['start'], round(I['length'], 6)])
for k, I in json.load(open(T + '/amb.json')).items(): audio['amb_' + k] = dict(file=f'audio/amb/{k}.m4a', bus='amb', loop=True, gain=1, region=[I['start'], round(I['length'], 6)])
for p in sorted(glob.glob(T + '/sfx_*.json')):
    n = os.path.basename(p)[4:-5]; I = json.load(open(p)); packs[n] = dict(file=f'audio/sfx/{n}.m4a', mark=I['mark'])
    for k, c in I['clips'].items(): audio[k] = dict(pack=n, file=packs[n]['file'], bus='ui' if k.startswith('ui_') else 'sfx', loop=False, gain=1, clips=c)
for v in audio.values(): assert os.path.exists(os.path.join(A, v['file'])), v['file']
def put(path, obj):
    with open(path + '.tmp', 'w') as f: json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(path + '.tmp', path)
put(A + '/audio/audio.json', dict(version=1, packs=packs, audio=audio))
m = A + '/manifest.json'; M = json.load(open(m)) if os.path.exists(m) else {}; M['audio'] = {k: {q: v[q] for q in ('file', 'bus', 'loop', 'gain')} for k, v in audio.items()}  # 清单只放概要，变体切片在 audio/audio.json
with open(m + '.tmp', 'w') as f: json.dump(M, f, ensure_ascii=False, indent=1)
os.replace(m + '.tmp', m)
print(len(audio), '项', sum(len(v.get('clips', [1])) for v in audio.values()), '段', round(sum(os.path.getsize(f) for f in glob.glob(A + '/audio/**/*.m4a', recursive=True)) / 1e6, 2), 'MB')
