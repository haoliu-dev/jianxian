"""结尾凳子上的「你」：绘卷 leave_2 那个坐姿，减面、换成不分派的素色，导出静物。脸朝 -Z、背朝 +Z，原点在凳面正下方的地上。 run.sh seated_you.py"""
import sys, os; D = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [D, D + '/scroll']; sys.dont_write_bytecode = True
import stage as S, numpy as np
from shots import seated, low_hair, coat
S.begin(); a, B, f, r = seated(S, 180, 0, 0); S.only(S.a_objs[a.name], drop=['lk_*']); low_hair(S, a, B, f, r, 180); coat(S, a, B, f, r)
PART = dict(cap=('hair', 320), wisp=('hair', 40), tail=('hair', 300), tie=('trim', 50), coat=('coat', 320), sll=('coat', 170), slr=('coat', 170), cuffl=('trim', 60), cuffr=('trim', 60), collar=('trim', 130), belt=('trim', 100), head=('skin', 300), hand=('skin', 130), leg=('dark', 170), robe_t2=('robe', 480), boots_t2=('dark', 200)); dg = S.bpy.context.evaluated_depsgraph_get(); GEO = {}
for o in S.LAY['man'] + S.LAY['face'] + S.LAY['hair'] + S.LAY['tie'] + S.LAY['coat'] + S.LAY['edge']:
    k = o.name.split('.')[0]; e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); P = np.array([o.matrix_world @ v.co for v in me.vertices], float); T = np.array([t.vertices for t in me.loop_triangles], int); GEO[k] = (np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1), T); e.to_mesh_clear()
P, T = GEO.pop('body'); c = P[T].mean(1); hand = np.min([np.linalg.norm(c - B(f'hand_{k}'), axis=1) for k in 'lr'], axis=0) < .095; GEO['hand'], GEO['leg'] = (P, T[hand]), (P, T[~hand])   # 腿归成深色裤子，只留双手是肤色
P, T = GEO['head']; c = P[T].mean(1); GEO['head'] = (P, T[~((c[:, 2] > .035) & (c[:, 1] > 1.13))])   # 后脑有头发盖着，不留头皮
from env_lib import *
from fx.build import bl_mesh, unwrap
MT_ = dict(hair=MT.flat('yh', (.030, .028, .032), .78, var=.5), skin=MT.flat('ysk', (.62, .47, .38), .62, var=.08), robe=MT.cloth('yr', (.50, .49, .46), dirtk=.25), coat=MT.cloth('yc', (.27, .28, .30), dirtk=.2), trim=MT.cloth('yt', (.62, .60, .55), dirtk=.15), dark=MT.cloth('yd', (.14, .14, .15), dirtk=.2)); m = []
for k, (P, T) in GEO.items():
    mt, n = PART[k]; w = weld(P); u, ix = np.unique(w, return_index=True); T = w[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; ob = bl_mesh(k, P[ix], T); bpy.context.view_layer.objects.active = ob
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / max(1, len(T))); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); m.append(unwrap(ob, MT_[mt], 1., crease=60)); print(k, len(T), '->', len(m[-1].F))
out('seated_you', m, 512, 0., aodist=.25, use='结尾坐在凳上的你(静物)：脸朝 -Z、背朝 +Z，原点在凳面正下方的地上；凳面高 .46')
