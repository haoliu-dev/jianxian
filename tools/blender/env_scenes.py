"""各区小样布景。props: (id, x, z, yaw[, 缩放[, y]])；镜头在 +Z 俯视。"""
import numpy as np
from fx.core import ss, fbm
rs = np.random.RandomState
def scatter(ids, n, seed, box, avoid=(), s=(.85, 1.2), keep=None):
    r = rs(seed); o = []; t = 0
    while len(o) < n and t < n * 30:
        t += 1; x, z = r.uniform(box[0], box[1]), r.uniform(box[2], box[3])
        if any(np.hypot(x - a, z - b) < c for a, b, c in avoid) or (keep and not keep(x, z)): continue
        o.append((ids[r.randint(len(ids))], x, z, r.uniform(0, 360), r.uniform(*s)))
    return o
NIGHT = [((.50, .66, 1.), 1.5, (48, 0, -40)), ((.35, .50, .85), .5, (-60, 0, 30), False)]
SCENES = {}
SCENES['town'] = dict(ground=[('mud', 1.), ('cobble', 1.15)], mask=lambda x, z, n: ss(3.4, 2.0, np.abs(x - .3 * np.sin(z * .4)) + n * .9) + ss(5.2, 3.6, np.hypot(x - 1, (z + 2.2)) + n) + ss(2.2, 1.0, np.abs(z - 2.6 - x * .05) + n * .9), amb=(.13, .20, .32, .55), suns=NIGHT, lk=9., dist=25., at=(0, .8, -.8), heropos=(-.6, 3.6), fog=(.10, .14, .18, .5),
 props=[('town_prayer_tree', 1.2, -3.2, 0), ('town_house_b', -7.0, -5.2, 24), ('town_smithy', -7.6, 2.0, 62), ('town_apothecary', 8.2, -4.4, -28), ('town_house_c', 9.6, 3.2, -70), ('town_story_shed', 5.6, 3.6, -30), ('town_stall', -3.4, 5.2, 20), ('town_lantern_string', -2.6, .2, 14), ('town_notice_board', -3.2, -3.4, 18), ('town_stash', -3.6, 1.6, 40), ('town_brazier', 3.4, .6, 0), ('town_firewood', -4.4, 3.4, 70, .9), ('town_barrels', 4.4, -5.0, 10), ('town_table_set', 1.6, 4.9, 12), ('town_drying_rack', 4.9, -1.4, -50, .9), ('town_house_a', 1.0, -9.6, 0), ('act1_jar', -5.0, 5.0, 0), ('act1_jar', -4.6, 5.6, 40, .8), ('town_barrels', -9.2, 6.0, 200)] + scatter(['act1_grass'], 40, 1, (-12, 12, -9, 8), [(0, 0, 3.2), (1.2, -3.2, 3.6), (0, 4, 2.4)], (.5, .9)))
SCENES['gate'] = dict(ground=[('mud', 1.), ('cobble', 1.1)], mask=lambda x, z, n: ss(2.4, 1.4, np.abs(x) + n * .8), amb=(.13, .20, .32, .55), suns=NIGHT, dist=25., at=(1.5, .8, 1.0), heropos=(0, 3.4), fog=(.10, .14, .18, .5), water=(-.30, (.012, .022, .03), .92), height=lambda x, z, n: n * .08 - .02 - 1.6 * ss(5.4, 7.4, x + .35 * (z - 2) + n * .8),
 props=[('town_gate', 0, -2, 0), ('town_wall', -6.1, -2, 0), ('town_wall', -11.1, -2, 0), ('town_wall_corner', 4.8, -2, 0), ('town_dock', 9.0, 3.8, 70, .9, -.25), ('town_boat', 9.4, 7.0, 105, 1, -.45), ('act1_cart', -3.4, 1.4, -40), ('town_brazier', -2.6, .6, 0), ('town_brazier', 2.6, .6, 0), ('town_barrels', 4.2, 1.6, 20), ('act1_crate', 5.2, 2.6, 25), ('act1_crate', -5.2, .8, 10), ('act1_grave', -7.2, 3.8, -20), ('act1_spirit_banner', -5.4, 4.4, 0), ('act1_fence', -8.6, 1.4, 10), ('act1_lantern', 5.4, 5.0, 150)] + scatter(['act1_grass'], 50, 2, (-11, 6, 0, 8), [(0, 3, 1.8)], (.6, 1.)))
