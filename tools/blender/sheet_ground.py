"""地表贴图验收：每格 12m×12m(平铺 3×3)游戏机位 + 近景。 run.sh sheet_ground.py <out>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import bpy
T = []; _a = sys.argv[sys.argv.index('--') + 1:]; O = _a[0]
for d, res in ((13., (560, 420)),):
    for k in (_a[1:] or ('mud', 'grass', 'slab', 'gravel', 'leaves', 'scorched')):
        s = reset(res, ground=False); bpy.ops.mesh.primitive_plane_add(size=16); g = bpy.context.object; m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .88; uv = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (4, 4, 1); nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
        for nm in ('col', 'nrm'):
            i = bpy.data.images.load(f'{ROOT}/public/assets/textures/ground_{k}_{nm}.webp'); i.alpha_mode = 'CHANNEL_PACKED'; t = nt.nodes.new('ShaderNodeTexImage'); t.image = i; nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
            if nm == 'col': nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
            else: i.colorspace_settings.name = 'Non-Color'; n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs['Color'], n.inputs['Color']); nt.links.new(n.outputs['Normal'], b.inputs['Normal'])
        g.data.materials.append(m); gamecam((0, 0, 0), d); T.append(shot())
sheet(T, 3, O if O.startswith('/') else f'{TMP}/{O}')
