"""GLB 瘦身(画面不变)：法线 float→int8、UV float→uint16、合并零碎 bufferView、去掉可省的默认字段。贴图与动画数值逐字节不动。
用法: python3 slim.py a.glb b.glb …   也由 build.py 导出角色时自动调用；重复运行无副作用。"""
import json, struct, sys, os
import numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16); EXT = 'KHR_mesh_quantization'

def load(d):
    n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20 + n]), d[28 + n:]

def read(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; n = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = n * t().itemsize; s = v.get('byteStride', w)
    r = np.frombuffer(b, np.uint8, count=s * (a['count'] - 1) + w, offset=o); return np.stack([r[k * s:k * s + w] for k in range(a['count'])]).reshape(-1).view(t).reshape(-1, n) if s != w else r.view(t).reshape(-1, n)

def slim(d):
    j, b = load(d)
    if EXT in j.get('extensionsUsed', []): return d
    nor, uv, idx, vtx = set(), set(), set(), set()
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): vtx.add(a); (nor if k == 'NORMAL' else uv if k.startswith('TEXCOORD') else set()).add(a)
            if 'indices' in p: idx.add(p['indices'])
    if any(read(j, b, a).min() < 0 or read(j, b, a).max() > 1 for a in uv): uv = set()   # 有平铺 UV 的整件保留浮点
    out = bytearray(); V = []
    def view(chunks, **kw):
        out.extend(b'\0' * (-len(out) % 4)); o0 = len(out); offs = []
        for c in chunks: out.extend(b'\0' * (-len(out) % 4)); offs.append(len(out) - o0); out.extend(c)
        V.append(dict(buffer=0, **({'byteOffset': o0} if o0 else {}), byteLength=len(out) - o0, **kw)); return len(V) - 1, offs
    rest = []
    for i, a in enumerate(j['accessors']):
        r = read(j, b, i)
        if i in nor and r.dtype == np.float32: q = np.zeros((len(r), 4), np.int8); q[:, :3] = np.round(r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-9) * 127); a.update(componentType=5120, normalized=True); a.pop('min', 0); a.pop('max', 0); a['bufferView'] = view([q.tobytes()], byteStride=4, target=34962)[0]; a.pop('byteOffset', 0)
        elif i in uv and r.dtype == np.float32: a.update(componentType=5123, normalized=True); a.pop('min', 0); a.pop('max', 0); a['bufferView'] = view([np.round(r * 65535).astype(np.uint16).tobytes()], target=34962)[0]; a.pop('byteOffset', 0)
        elif i in vtx or i in idx: a['bufferView'] = view([r.tobytes()], target=34963 if i in idx else 34962)[0]; a.pop('byteOffset', 0)
        else: rest.append((a, r.tobytes()))
    if rest:
        n, offs = view([c for _, c in rest])
        for (a, _), o in zip(rest, offs): a['bufferView'] = n; a.pop('byteOffset', 0); a.update({'byteOffset': o} if o else {})
    for im in j.get('images', []): v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = view([b[o:o + v['byteLength']]])[0]
    for an in j.get('animations', []):
        for s in an['samplers']:
            if s.get('interpolation') == 'LINEAR': del s['interpolation']
    out.extend(b'\0' * (-len(out) % 4)); j['bufferViews'] = V; j['buffers'] = [dict(byteLength=len(out))]
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = j.get(k, []) + [EXT]
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + bytes(out)

if __name__ == '__main__':
    A = B = 0
    for f in sys.argv[1:]:
        d = open(f, 'rb').read(); r = slim(d); A += len(d); B += len(r)
        if r is not d: open(f + '.tmp', 'wb').write(r); os.replace(f + '.tmp', f)
        print(f'{os.path.basename(f):32s} {len(d) >> 10:6d} -> {len(r) >> 10:6d} KB')
    print(f'total {A / 1048576:.2f} -> {B / 1048576:.2f} MB')
