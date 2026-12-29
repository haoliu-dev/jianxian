"""半卡通预览材质：两阶半明暗 + 冷影 + 边缘光 + 丝绸高光 + 反壳描边。参数与 src/render/toon 一致"""
import bpy, numpy as np
from .view import reset
P = dict(t0=.18, t1=.34, t2=.62, t3=.72, shadow=(.46, .52, .74), mid=(.86, .90, .97), rim=.55, line=.0026)
MOOD = dict(neutral=dict(lit=(1.04, 1.02, .99), mid=(.90, .94, 1.0), shadow=(.60, .67, .92), rc=(.55, .72, .95), bg=(.30, .40, .50), g=((.20, .27, .34), (.23, .30, .37))), dawn=dict(lit=(1.12, 1.04, .90), mid=(.95, .92, .90), shadow=(.64, .70, .94), rc=(.95, .80, .52), bg=(.36, .56, .66), g=((.085, .20, .050), (.30, .40, .115))), crypt=dict(lit=(.80, .74, .68), mid=(.46, .52, .66), shadow=(.17, .22, .36), rc=(.50, .80, 1.10), bg=(.006, .010, .016), g=((.010, .013, .018), (.028, .032, .040))))
def stage(res, mood='neutral'):
    M = MOOD[mood]; P.update({k: M[k] for k in ('lit', 'mid', 'shadow', 'rc')})
    s = reset(res, sun=1.9, gcol=(.020, .024, .030)); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.eevee.taa_render_samples = 24; n = s.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*M['bg'], 1); n.inputs[1].default_value = 1.; g = bpy.data.objects['GROUND']
    if 1:
        gm = g.data.materials[0]; nt = gm.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); a = N('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 1.6; a.inputs['Detail'].default_value = 5; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .40; r.color_ramp.elements[1].position = .62; r.color_ramp.elements[0].color = (*M['g'][0], 1); r.color_ramp.elements[1].color = (*M['g'][1], 1); L(tc.outputs['Object'], a.inputs['Vector']); L(a.outputs[0], r.inputs[0]); d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); t = N('ShaderNodeShaderToRGB'); w = N('ShaderNodeRGBToBW'); q = N('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .2; q.color_ramp.elements[1].position = .45; q.color_ramp.elements[0].color = (*M['shadow'], 1); q.color_ramp.elements[1].color = (*M['lit'], 1); L(d.outputs[0], t.inputs[0]); L(t.outputs[0], w.inputs[0]); L(w.outputs[0], q.inputs[0]); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L(r.outputs[0], x.inputs[6]); L(q.outputs[0], x.inputs[7]); e = N('ShaderNodeEmission'); L(x.outputs[2], e.inputs[0]); o = N('ShaderNodeOutputMaterial'); L(e.outputs[0], o.inputs[0])
    return s
def _mat(m):
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None or m.get('toon'): return
    m['toon'] = 1; src = lambda k: (b.inputs[k].links[0].from_socket if b.inputs[k].links else None); col, mt, nr, em = src('Base Color'), src('Metallic'), src('Normal'), src('Emission Color'); out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    def mk(t, **k): n = N.new(t); [setattr(n, a, v) for a, v in k.items()]; return n
    def mul(a, c, f=1., op='MULTIPLY'): n = mk('ShaderNodeMix', data_type='RGBA', blend_type=op); n.inputs[0].default_value = f; (L.new(a, n.inputs[6]) if hasattr(a, 'node') else setattr(n.inputs[6], 'default_value', (*a, 1))); (L.new(c, n.inputs[7]) if hasattr(c, 'node') else setattr(n.inputs[7], 'default_value', (*c, 1))); return n
    d = mk('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); s = mk('ShaderNodeShaderToRGB'); L.new(d.outputs[0], s.inputs[0]); bw = mk('ShaderNodeRGBToBW'); L.new(s.outputs[0], bw.inputs[0]); r = mk('ShaderNodeValToRGB'); L.new(bw.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].position = P['t0']; e[0].color = (*P['shadow'], 1); e[1].position = P['t1']; e[1].color = (*P['mid'], 1); q = e.new(P['t2']); q.color = (*P['mid'], 1); q = e.new(P['t3']); q.color = (*P['lit'], 1)
    if 'head' in m.name:
        gn = mk('ShaderNodeNewGeometry'); vd = mk('ShaderNodeVectorMath', operation='DOT_PRODUCT'); vd.inputs[1].default_value = (-.34, -.62, .71); L.new(gn.outputs['Normal'], vd.inputs[0]); mr = mk('ShaderNodeMath', operation='MULTIPLY_ADD'); mr.inputs[1].default_value = .55; mr.inputs[2].default_value = .36; L.new(vd.outputs['Value'], mr.inputs[0]); L.new(mr.outputs[0], r.inputs[0])
    if col is None: rgb = mk('ShaderNodeRGB'); rgb.outputs[0].default_value = b.inputs['Base Color'].default_value; col = rgb.outputs[0]
    o = mul(col, r.outputs[0]).outputs[2]
    gl = mk('ShaderNodeBsdfAnisotropic'); gl.inputs['Roughness'].default_value = .30; gs = mk('ShaderNodeShaderToRGB'); L.new(gl.outputs[0], gs.inputs[0]); gb = mk('ShaderNodeRGBToBW'); L.new(gs.outputs[0], gb.inputs[0]); gr = mk('ShaderNodeValToRGB'); L.new(gb.outputs[0], gr.inputs[0]); gr.color_ramp.elements[0].position = .30; gr.color_ramp.elements[1].position = .75; gm = mul(col, gr.outputs[0]); f = mk('ShaderNodeMath', operation='MULTIPLY_ADD'); f.inputs[1].default_value = 1.1; f.inputs[2].default_value = .10
    if mt: L.new(mt, f.inputs[0])
    else: f.inputs[0].default_value = 0
    a = mul(o, gm.outputs[2], 1., 'ADD'); L.new(f.outputs[0], a.inputs[0]); o = a.outputs[2]
    fr = mk('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .28; fc = mk('ShaderNodeValToRGB'); L.new(fr.outputs['Facing'], fc.inputs[0]); fc.color_ramp.elements[0].position = .42; fc.color_ramp.elements[1].position = .62; fc.color_ramp.elements[1].color = (*P['rc'], 1); rm_ = mul(col, fc.outputs[0]); a = mul(o, rm_.outputs[2], P['rim'], 'ADD'); o = a.outputs[2]
    if em: a = mul(o, em, .9, 'ADD'); o = a.outputs[2]
    if nr:
        for k in (d, gl): L.new(nr, k.inputs['Normal'])
    E = mk('ShaderNodeEmission'); L.new(o, E.inputs[0]); L.new(E.outputs[0], out.inputs[0]); m.use_backface_culling = True
def toon(objs, line=True):
    lm = bpy.data.materials.get('LINE')
    if lm is None: lm = bpy.data.materials.new('LINE'); lm.use_nodes = True; nt = lm.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (.022, .030, .070, 1); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0]); lm.use_backface_culling = True; lm.use_backface_culling_shadow = True
    for ob in objs:
        for sl in ob.material_slots: _mat(sl.material)
        if line: ob.data.materials.append(lm); k = ob.modifiers.new('line', 'SOLIDIFY'); k.thickness = P['line']; k.offset = 1; k.use_flip_normals = True; k.use_rim = False; k.material_offset = len(ob.data.materials) - 1
