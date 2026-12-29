"""游戏机位合照(1600x900)： run.sh sheet_game.py <out> <dist> 项... 项= id:clip:相位:x:z:yaw[:tier][:武器]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import json
A = sys.argv[sys.argv.index('--') + 1:]; M = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models']; s = reset((1600, 900)); s.eevee.taa_render_samples = 24
import mathutils
for it in A[2:]:
    f = (it.split(':') + [''] * 8)[:8]; id = f[0]; o = load(f'{ROOT}/public/assets/{M[id]["file"]}'); x, z, yaw = map(float, f[3:6])
    if M[id]['clips']:
        a = arm(o); acts = {x_.name for x_ in bpy.data.actions}; d = next(c for c in M[id]['clips'] if c['name'] == f[1])['duration']
        act = [c for c in bpy.data.actions if (c.name == f[1] or c.name.startswith(f[1] + '_') or c.name.startswith(f[1] + '.')) and not c.get('used')][-1]
        for t in a.animation_data.nla_tracks: t.mute = True
        act2 = act.copy(); a.animation_data.action = act2; t = float(f[2]) * d * 60; t0 = 30 
        for fc in act2.fcurves:
            for k in fc.keyframe_points: k.co.x += t0 - t; k.handle_left.x += t0 - t; k.handle_right.x += t0 - t
        for c in list(bpy.data.actions):
            if c != act2 and not c.name.startswith('keep'): bpy.data.actions.remove(c)
        act2.name = 'keep'; root = a
        if id.startswith('hero'): show(o, ['body', 'head', 'hair'] + [f'{p}_t{f[6] or 2}' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')])
        if f[7]: attach(load(f'{MODELS}/{f[7]}.glb'), a, 'hand_r')
        roots = [a.parent or a]
    else: roots = [q for q in o if q.parent is None]
    for r in roots: r.rotation_mode = 'XYZ'; r.location = (x, -z, 0); r.rotation_euler[2] += np.radians(yaw)
bpy.context.scene.frame_set(30); gamecam((0, .6, 0), float(A[1])); p = shot(); sheet([p], 1, A[0] if A[0].startswith('/') else f'{TMP}/{A[0]}')
