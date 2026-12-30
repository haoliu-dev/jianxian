"""对白头像：游戏内同一模型的半身像 -> public/assets/portraits/<id>.webp (360x432 透明底)。 run.sh portraits.py [id...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; from fx.toon import toon, stage; import json, subprocess
MAN = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models']; OUT = f'{ROOT}/public/assets/portraits'; os.makedirs(OUT, exist_ok=True)
# id: (模型, 剪辑, 时刻, 机位偏航, 取景高(米/1.8m 身高), 头顶上移, 武器)
S = {k: ('npc_' + k, 'idle', .6, 24, .62, 0) for k in ('wumu', 'ouyecan', 'baizhi', 'qianbanxian', 'weidu', 'hanshiqi', 'xiaoman', 'aheng')}
S['xiaoman'] = ('npc_xiaoman', 'idle', .6, 20, .82, .13)
S.update(asheng=('npc_villager', 'talk', .7, 30, .60, 0), villager=('npc_villager', 'talk', 1.5, -20, .60, 0), yapo=('npc_villager_old', 'idle', .6, 24, .60, 0), hero_sword=('hero_sword', 'idle', .8, 20, .66, .02), hero_talisman=('hero_talisman', 'idle', .8, 20, .66, .02), hero_monk=('hero_monk', 'idle', .8, 20, .74, 0),
    boss_corpse_immortal=('boss_corpse_immortal', 'idle', .6, 20, .74, .03), mb_bandit=('mb_bandit', 'special', .75, -26, .86, .02), mb_papermaker=('mb_papermaker', 'idle', .6, 26, .92, .12), mb_terracotta=('mb_terracotta', 'idle', .6, 24, .90, .10), boss_nine_infant=('boss_nine_infant', 'idle', .6, 14, 1., 0), snake_archer=('snake_archer', 'idle', .6, 22, .66, 0), boss_wuxiang=('boss_wuxiang', 'idle', .6, 20, .86, .04), boss_wuxiang_b=('boss_wuxiang_b', 'idle', .6, 20, .86, .04), boss_wuxiang_c=('boss_wuxiang_c', 'idle', .6, 20, .90, .08))
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; T = []
for id in (A or S):
    mdl, clip, t, yaw, span, up = S[id]
    if mdl not in MAN: print('缺模型', mdl); continue
    hi = f'{ROOT}/.tmp/hires/{MAN[mdl]["file"]}'; src = hi if os.path.exists(hi) else f'{ROOT}/public/assets/{MAN[mdl]["file"]}'
    s = stage((720, 864), 'neutral'); s.render.film_transparent = True; bpy.data.objects['GROUND'].hide_render = True; o = load(src); a = arm(o); play(a, clip, t)
    if id.startswith('hero_'): show(o, ['body', 'head', 'hair'] + [f'{p}_t2' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')])
    toon([x for x in o if x.type == 'MESH' and not x.hide_render]); bpy.context.view_layer.update(); h = a.matrix_world @ a.pose.bones['head'].matrix.translation; h = (h[0], h[2], -h[1]); z = MAN[mdl].get('height', 1.8) / 1.8 if not id == 'xiaoman' else 1.05; at = (h[0], h[1] + (-.10 + up) * z, h[2]); d = 3.2 * z; y = np.radians(yaw)
    look((at[0] + d * np.sin(y), at[1] + .16 * z, at[2] + d * np.cos(y)), at, float(np.degrees(2 * np.arctan(span * z / 2 / d)))); s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; p = shot()
    for q in (84, 76, 66, 56):
        f = f'{OUT}/{id}.webp'; subprocess.run(['cwebp', '-quiet', '-q', str(q), '-alpha_q', '80', '-m', '6', '-resize', '360', '432', p, '-o', f], check=True)
        if os.path.getsize(f) <= 40960: break
    print('[portrait]', id, os.path.getsize(f) // 1024, 'KB', flush=True); T.append(p)
if T: sheet(T, 6, f'{TMP}/portraits.jpg')
