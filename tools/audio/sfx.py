"""《烬霄录》音效定义与打包。每个音效 = S(id, 包, 变体数, 目标瞬时响度 LUFS, 合成函数(r,i))。
打包为"音效精灵"：开头 30 ms 处有定位脉冲，运行时据此校正各浏览器 AAC 解码延迟差异。"""
import sys, json, re
from sfx_kit import *
from sfx_kit import _w
DEF = {}
def S(id, pack, k, loud, fn): assert id not in DEF, id; DEF[id] = (pack, k, loud, fn)
M = lambda *a: mix(*a)

# ============ UI：纸、玉、木、印 ============
jade = lambda r, f, d=.18: modes([J(r, f, .02) * q for q in (1, 2.68, 4.9)], [1, .4, .15], [d, d * .5, d * .25], d * 1.4, r)
S('ui_hover', 'ui', 3, -40, lambda r, i: M((paper(r, .05, hi=7000), 0, .6), (jade(r, 2100, .05), 0, .3)))
S('ui_click', 'ui', 3, -33, lambda r, i: M((wood(1150, .7, i), 0, .8), (jade(r, 1700, .09), .002, .5)))
S('ui_confirm', 'ui', 2, -29, lambda r, i: M((jade(r, 1175, .3), 0, .8), (jade(r, 1760, .5), .07, .8), (wood(700, .5, i), 0, .4)))
S('ui_back', 'ui', 2, -33, lambda r, i: M((jade(r, 1320, .15), 0, .7), (jade(r, 880, .25), .05, .7), (paper(r, .1), 0, .3)))
S('ui_open', 'ui', 3, -29, lambda r, i: M((paper(r, .38), 0, 1), (paper(r, .2), .16, .6), (wood(420, .6, i), .3, .5)))
S('ui_close', 'ui', 3, -31, lambda r, i: M((paper(r, .22), 0, 1), (wood(360, .7, i), .15, .7)))
S('ui_tab', 'ui', 3, -33, lambda r, i: M((paper(r, .16), 0, 1), (jade(r, 1500, .06), .04, .25)))
S('ui_error', 'ui', 2, -31, lambda r, i: M((wood(240, .9, i), 0, 1), (wood(200, .9, i), .09, 1)))
S('ui_equip', 'ui', 3, -28, lambda r, i: M((clang(r, 900, .22), .03, .6), (paper(r, .14, hi=3000), 0, .8), (thump(r, 120, 1, .1), .03, .6)))
S('ui_coin', 'ui', 4, -29, lambda r, i: M(*[(modes([J(r, 3100) * q for q in (1, 1.47, 2.1)], [1, .7, .4], [.22, .15, .1], .3, r), .045 * j + r.uniform(0, .015), .8) for j in range(3 + i % 2)]))
S('ui_stamp', 'ui', 2, -25, lambda r, i: M((thump(r, 90, 1.5, .22), 0, 1), (wood(300, .9, i), 0, .6), (paper(r, .12), .01, .5)))
S('ui_denied', 'ui', 3, -34, lambda r, i: M((wood(310, .6, i), 0, .9), (lp(paper(r, .08), 1500), 0, .4)))
S('ui_ready', 'ui', 2, -35, lambda r, i: M((shing(r, .16, 3600), 0, .3), (jade(r, 2350, .2), .02, .6)))
S('ui_page', 'ui', 3, -31, lambda r, i: paper(r, .34 + .06 * i))
S('ui_bagfull', 'ui', 1, -28, lambda r, i: M((wood(200, .9, i), 0, 1), (wood(200, .9, 2), .13, 1), (paper(r, .2), .05, .5)))
S('ui_quest_update', 'ui', 2, -28, lambda r, i: M((paper(r, .3), 0, .6), (pluck(62, 1.2, .7, 'guqin', 'h'), .08, .7), (pluck(69, 1.4, .7, 'guqin', 'h'), .24, .7)))
S('ui_quest_done', 'ui', 1, -23, lambda r, i: rev(M((thump(r, 80, 1.5, .3), 0, .8), (paper(r, .2), 0, .4), *[(pluck(q, 2, .8, 'zheng', '', i), .1 * i, .6) for i, q in enumerate((62, 69, 74, 76, 81))], (zhong(74, .6, 2), .42, .4)), 'yard', .3))
S('ui_lore', 'ui', 2, -26, lambda r, i: rev(M((stonegrind(r, .3), 0, .3), (pluck(50, 2.4, .7, 'guqin', 's', i), .05, .9), (blow([(0, .5, 69, .6, ''), (.5, 1.1, 67, .5, 'f')], 'xun'), .3, .3)), 'hall', .4))
S('ui_event_start', 'ui', 1, -22, lambda r, i: rev(M((drum('tang', .9), 0, .9), (drum('tang', .8, 1), .18, .7), (drum('da', 1), .36, 1), (gong('xiao', .7), .36, .35)), 'yard', .3))
S('ui_event_success', 'ui', 1, -21, lambda r, i: rev(M((drum('da', .9), 0, .8), *[(zhong(q, .7, 2.5, j), .13 * j, .5) for j, q in enumerate((62, 69, 74, 81))], (gong('da', .5, 1, 2.5), 0, .4)), 'hall', .35))
S('ui_event_fail', 'ui', 1, -23, lambda r, i: rev(M((drum('da', .7), 0, .8), (pluck(57, 1.5, .8, 'guqin', 'f'), .05, .8), (pluck(50, 2.5, .8, 'guqin', 'fv'), .45, .9)), 'hall', .35))
S('ui_notice', 'ui', 2, -30, lambda r, i: M((jade(r, 1480, .3), 0, .8), (paper(r, .15), 0, .4)))
S('ui_notice_bad', 'ui', 2, -28, lambda r, i: M((wood(260, .8, i), 0, 1), (pluck(45, 1, .7, 'guqin', 'f', i), .02, .7)))
S('ui_notice_epic', 'ui', 1, -21, lambda r, i: rev(M((boom(.8, 2), 0, .8), (gong('da', .7, 3, 3), 0, .5), (zhong(74, .7, 3), .05, .5)), 'hall', .35))
S('ui_talk', 'ui', 4, -38, lambda r, i: M((paper(r, .09), 0, .5), (wood(520 + 60 * i, .4, i), 0, .5)))
S('ui_talk_open', 'ui', 2, -30, lambda r, i: M((paper(r, .3), 0, .7), (pluck([57, 62][i], 1.4, .6, 'guqin', 's', i), .06, .8)))

# ============ 掉落 / 物品 ============
S('drop_toss', 'loot', 4, -34, lambda r, i: whoosh(r, .2, 500, 1500, 700, 1., .4))
S('land_common', 'loot', 4, -31, lambda r, i: M((thump(r, 130, 1, .12), 0, .9), (clang(r, 600, .15), .004, .35), (clang(r, 700, .08), .10, .2)))
S('land_magic', 'loot', 4, -27, lambda r, i: M((thump(r, 120, 1, .12), 0, .7), (clang(r, 760, .25), .004, .35), (zhong([74, 76, 74, 79][i], .6, 1.4, i), .02, .6)))
S('land_rare', 'loot', 3, -23, lambda r, i: rev(M((thump(r, 95, 1.5, .2), 0, .9), (clang(r, 640, .3), 0, .3), (zhong(69, .7, 2, i), .02, .7), (zhong([74, 76, 81][i], .7, 2.2, i), .13, .7), (qing(93, .5, 1.5, i), .13, .25)), 'yard', .3))
def legendary(r, i, root=62, anc=False, green=False):
    """仙器：落地即响(0.15 秒吸气)，动机与绽放在停留的 0.9 秒内说完。吸气 → 重锤落地 → 余烬动机上行(根-五-小七-八度) 编钟 + 人声绽放 + 高磬星雨"""
    t0 = .15; seq = (0, 7, 10, 14, 19) if not green else (0, 5, 7, 12, 17); P = [(suck(r, t0, 300, 5200), 0, .5), (boom(1, 2.6, i), t0, 1.), (dong(r, 46, .6), t0, .9), (drum('da', 1, i), t0, .6), (zheng(r, 2350, 1.3), t0, .4), (gong('da', .8, i, 3.2), t0, .35)]
    P += [(zhong(root + q, .85, 3, j), t0 + .02 + .115 * j, .62 - .03 * j) for j, q in enumerate(seq)] + [(qing(root + 24 + q, .6, 2, j), t0 + .55 + .07 * j, .16) for j, q in enumerate((0, 7, 12, 19, 24, 31))]
    P += [(choir([root, root + 7, root + 12, root + 16 * (not green) + 17 * green], 1.7, .9, .35, 1.4, 'o', 'a', 4, i).mean(0), t0 + .1, 2.6)]
    if anc: P += [(gong('tam', 1, i, 4.5), t0, .6), (horn([root - 24, root - 12], 1.4, 1, .1, 1.2, seed=i).mean(0), t0 + .05, 1.6), (boom(1, 3, i + 5), t0 + .62, .8), (zhong(root - 12, 1, 4, 9), t0 + .62, .6)]
    return rev(M(*P), 'hall', .42, 2.)
S('land_legendary', 'loot', 3, -12.5, lambda r, i: legendary(r, i, [62, 60, 64][i])); S('land_set', 'loot', 2, -13, lambda r, i: legendary(r, i, [64, 62][i], green=True)); S('land_ancient', 'loot', 1, -11, lambda r, i: legendary(r, i, 62, True))
S('land_gold', 'loot', 4, -33, lambda r, i: M(*[(modes([J(r, 2700, .15) * q for q in (1, 1.5, 2.2)], [1, .6, .3], [.14, .1, .06], .2, r), r.uniform(0, .16), .7) for _ in range(4)]))
S('land_gem', 'loot', 3, -28, lambda r, i: M((jade(r, 2300, .4), 0, .8), (jade(r, 2950, .4), .08, .5), (jade(r, 2300, .2), .15, .3)))
S('land_material', 'loot', 3, -34, lambda r, i: M((grains(r, .15, 14, 600, 3000), 0, .7), (thump(r, 160, .5, .08), 0, .6)))
S('pick_item', 'loot', 3, -28, lambda r, i: M((whoosh(r, .16, 500, 1800, 900), 0, .5), (thump(r, 120, 1, .1, .1), .04, .6), (jade(r, 1175, .3), .04, .5)))
S('pick_legendary', 'loot', 1, -20, lambda r, i: rev(M((shing(r, .6, 3000), 0, .6), (thump(r, 70, 2, .4), 0, .9), (zhong(74, .8, 2), .04, .5), (zhong(81, .8, 2), .16, .5)), 'hall', .35))
S('pick_gold', 'loot', 5, -30, lambda r, i: M((modes([1468 * q for q in (1, 2.01, 2.74, 4.1)], [1, .35, .3, .12], [.22, .12, .1, .05], .3, r), 0, 1), (crack(r, 3000, 9000, .006), 0, .25 + .05 * i)))  # 固定音高：chain 沿五声音阶变速上行
S('pick_gem', 'loot', 2, -27, lambda r, i: M((jade(r, 1980, .5), 0, .8), (jade(r, 2960, .6), .07, .8)))
S('pick_material', 'loot', 3, -32, lambda r, i: M((flame(r, .2, 900, 30, .02), 0, .6), (tone(74, .3, .26), .01, .6)))
S('pick_ember', 'loot', 3, -27, lambda r, i: M((flame(r, .34, 700, 45, .02), 0, .8), (thump(r, 92, 1.4, .16, .1), 0, .6), (tone(69, .55, .45), .01, .7), (tone(76, .5, .4), .05, .4)))  # 余烬入身：火星一缩，暖音一沉
S('pick_upgrade', 'loot', 1, -19, lambda r, i: rev(M((whoosh(r, .2, 400, 3000), 0, .5), (zheng(r, 2350, .6), .1, .5), (dong(r, 62, .25, 1.8), .1, .6), (zhong(69, .8, 1.6), .1, .5), (zhong(76, .8, 1.8), .2, .55), (qing(93, .5, 1.2), .2, .25)), 'yard', .3))  # 比身上强
S('pick_orb', 'loot', 3, -29, lambda r, i: M((bubbles(r, .16, 5, 300, 700), 0, .6), (tone(62 + 5 * i, .5, .4), .02, .5), (whoosh(r, .22, 300, 1200), 0, .4)))
S('equip_metal', 'loot', 3, -26, lambda r, i: M((shing(r, .3, 2600), 0, .6), (clang(r, 480, .35), .1, .7), (thump(r, 90, 1, .15), .1, .6)))
S('equip_cloth', 'loot', 3, -28, lambda r, i: M((paper(r, .3, hi=2600), 0, 1), (thump(r, 110, .8, .12), .12, .5)))
S('equip_jade', 'loot', 3, -27, lambda r, i: M((jade(r, 1250, .5), 0, .7), (jade(r, 1870, .6), .05, .7), (paper(r, .1), 0, .3)))
S('salvage', 'loot', 3, -25, lambda r, i: M((clang(r, 380, .3), 0, .8), (grains(r, .5, 50, 1200, 7000, .008), .04, .6), (flame(r, .5, 500, 40), .03, .5), (thump(r, 85, 2, .25), 0, .7)))
hammer = lambda r, i, f=430: M((clang(r, f, .8, .6), 0, 1), (thump(r, 100, 1.5, .18), 0, .8), (grains(r, .25, 20, 3000, 9000, .003), 0, .3))
S('craft_forge', 'loot', 2, -20, lambda r, i: rev(M((flame(r, .8, 420, 50, .1), 0, .4), (hammer(r, i), .02, .8), (hammer(r, i, 410), .25, 1), (dong(r, 58, .3), .25, .7), (blade(r, 1960, 1.3), .26, .35), (zhong(74, .8, 1.8), .27, .45), (zhong(81, .7, 1.8), .37, .35)), 'yard', .25))
S('craft_reforge', 'loot', 2, -23, lambda r, i: rev(M((flame(r, .7, 600, 50), 0, .7), (hammer(r, i, 520), .3, .8), (jade(r, 1560, .7), .34, .4), (suck(r, .3), 0, .3)), 'yard', .25))
S('craft_socket', 'loot', 2, -26, lambda r, i: M((stonegrind(r, .22, 900), 0, .5), (clang(r, 900, .2), .2, .6), (jade(r, 2200, .7), .21, .8)))
S('craft_extract', 'loot', 1, -19, lambda r, i: rev(M((suck(r, .9, 150, 4500), 0, .7), (blade(r, 1500, 1.6), .5, .5), (boom(.8), .9, .8), (choir([62, 69, 74], .8, .8, .3, 1.).mean(0), .5, 2), (zhong(69, .8, 2.5), .92, .6), (zhong(76, .8, 2.5), 1.03, .5)), 'hall', .4))
S('craft_gamble', 'loot', 2, -26, lambda r, i: M((grains(r, .5, 26, 900, 3200, .014, tonal=.5), 0, .9), (wood(500, .9, i), .52, .8), (jade(r, 1400, .4), .56, .5)))
S('craft_upgrade', 'loot', 1, -22, lambda r, i: rev(M((bubbles(r, .6, 18), 0, .5), (flame(r, .8, 700, 20), 0, .4), (zhong(69, .7, 2), .5, .6), (zhong(76, .7, 2), .62, .6)), 'yard', .3))

# ============ 玩家通用 ============
S('dodge', 'common', 4, -25, lambda r, i: M((whoosh(r, .34, 350, 1500, 500, 1.6, .3), 0, 1), (paper(r, .22, 28, 3000), .02, .4)))
S('potion', 'common', 2, -24, lambda r, i: M((crack(r, 1200, 5000, .015), 0, .3), (bubbles(r, .5, 16, 240, 800), .05, .8), (tone(62, 1.2, 1.), .3, .4), (tone(69, 1.2, 1.), .38, .4), (whoosh(r, .5, 300, 1400), .2, .3)))
S('heal', 'common', 2, -30, lambda r, i: M((tone(69, .8, .6), 0, .6), (tone(74, .8, .6), .07, .5), (whoosh(r, .4, 400, 1600), 0, .3)))
grunt = lambda r, i, k=1.: voice(r, .28 * k, [(0, 190), (.2, 215), (1, 120)], ['ao', 'ea', 'au', 'ar'][i % 4], .98, .35, .35, .15, 1.6)
S('hurt', 'common', 4, -23, lambda r, i: M((grunt(r, i), .01, .7), (thump(r, 85, 1.5, .16), 0, .8), (crack(r, 500, 3000, .02), 0, .4)))
S('hurt_heavy', 'common', 3, -18, lambda r, i: M((grunt(r, i, 1.5), .01, .8), (thump(r, 55, 2.5, .4), 0, 1), (crack(r, 300, 3000, .04), 0, .6), (clang(r, 300, .4), 0, .2)))
S('heartbeat', 'common', 2, -27, lambda r, i: M((thump(r, 46, .7, .2, .02, 1.3), 0, 1), (thump(r, 40, .7, .22, .02, 1.3), .23, .8)))
S('player_death', 'common', 1, -17, lambda r, i: rev(M((voice(r, 1.1, [(0, 200), (.15, 230), (1, 85)], 'aou', .95, .4, .5, .2, 1.6), 0, .7), (boom(.9), .1, .8), (thump(r, 70, 1, .3), .8, .7), (grains(r, .4, 25, 300, 2500), .8, .3)), 'hall', .35))
S('respawn', 'common', 1, -20, lambda r, i: rev(M((suck(r, .8, 200, 3500), 0, .6), (zhong(62, .7, 2.5), .8, .7), (zhong(69, .6, 2.5), .92, .5), (flame(r, .8, 500), .7, .4)), 'hall', .4))
S('levelup', 'common', 1, -14, lambda r, i: rev(M((suck(r, .25, 300, 4000), 0, .4), (drum('da', 1), .25, .9), (gong('da', .7, 2, 2.6), .25, .4), *[(zhong(62 + q, .8, 2.4, j), .25 + .09 * j, .55) for j, q in enumerate((0, 3, 7, 10, 12, 19))], (choir([62, 69, 74], 1.0, .9, .2, 1.1, 'o', 'a').mean(0), .3, 2.2), (whoosh(r, 1.1, 400, 5000, 2000, 1.6, .3), .25, .4)), 'hall', .35, 1.6))
S('skill_unlock', 'common', 1, -23, lambda r, i: rev(M((shing(r, .4, 3000), 0, .4), (pluck(74, 1.5, .8, 'zheng'), .05, .6), (pluck(81, 1.8, .8, 'zheng'), .17, .7)), 'yard', .3))
S('realm_ready', 'common', 1, -19, lambda r, i: rev(M((thunder(r, 3, .15), 0, .7), (horn([38, 45], 1.6, .8, .5, .8).mean(0), .2, 1.5), (zhong(50, .8, 3), .2, .5)), 'hall', .3))
S('realm_start', 'common', 1, -12, lambda r, i: rev(M((thunder(r, 3.6, 1), .1, 1), (boom(1), .1, .8), (gong('tam', 1, 4, 4), .1, .6), (choir([48, 55, 61], 2, .95, .3, 1, 'a').mean(0), .2, 2.2)), 'hall', .3))
S('realm_success', 'common', 1, -11, lambda r, i: rev(M((suck(r, .7, 100, 6000), 0, .7), (boom(1, 3.5), .7, 1), (thunder(r, 2.5, .8), .7, .5), (gong('tam', 1, 5, 5), .7, .6), *[(zhong(50 + q, .9, 3.6, j), .72 + .14 * j, .55) for j, q in enumerate((0, 7, 10, 14, 19, 24, 31))], (choir([50, 57, 62, 66, 69], 2.4, 1, .4, 2, 'o', 'a').mean(0), .75, 3), (horn([38, 45, 50], 2., 1, .1, 1.4).mean(0), .75, 1.8), (whoosh(r, 2., 300, 6000, 2500, 1.8, .25), .7, .5)), 'hall', .42, 2.2))
S('realm_fail', 'common', 1, -17, lambda r, i: rev(M((thunder(r, 2.6, .7), 0, .9), (pluck(50, 2.6, .9, 'guqin', 'f'), .3, .7), (pluck(45, 3, .9, 'guqin', 'fv'), .8, .8)), 'hall', .35))
S('power_full', 'common', 2, -24, lambda r, i: M((suck(r, .22, 400, 4000), 0, .4), (blade(r, 2100, .9), .2, .6), (thump(r, 75, 1.5, .3), .2, .6)))
for k, (q, l) in enumerate(((3, -28), (4, -25), (5, -22))): S(f'streak{k + 1}', 'common', 1, l, lambda r, i, q=q: rev(M((drum('tang', .8), 0, .6), *[(pluck(62 + [0, 3, 7, 10, 12][j], 1.2, .8, 'pipa', '', j), .06 * j, .7) for j in range(q)], (blade(r, 2600, .5), .06 * q, .3)), 'yard', .2))
# 脚步
S('step_mud', 'common', 5, -39, lambda r, i: M((thump(r, 95, .6, .08, .1), 0, .7), (bp(white(.1, r), 200, 1400) * decay(.1, .09, .008), 0, 2), (bubbles(r, .07, 2, 200, 500), .03, .5)))
S('step_stone', 'common', 5, -39, lambda r, i: M((thump(r, 150, .5, .05, .3), 0, .7), (crack(r, 900, 4500, .012), 0, .5), (grains(r, .08, 5, 1500, 5000, .004), .02, .3)))
S('step_snow', 'common', 5, -38, lambda r, i: M((grains(r, .16, 60, 900, 4200, .006, [(0, .3), (.05, 1), (.16, .2)]), 0, 1), (lp(white(.1, r), 300) * decay(.1, .08, .01), 0, 3)))
S('step_water', 'common', 5, -36, lambda r, i: M((splash(r, .26, 900), 0, 1), (thump(r, 90, .5, .07, .1), 0, .4)))
S('step_wood', 'common', 5, -38, lambda r, i: M((modes([J(r, 170) * q for q in (1, 2.2, 3.9)], [1, .5, .2], [.1, .06, .03], .16, r), 0, .9), (crack(r, 600, 2500, .01), 0, .4)))
S('step_grass', 'common', 5, -40, lambda r, i: M((paper(r, .13, hi=6000), 0, .8), (thump(r, 90, .5, .06, .1), 0, .5)))

# ============ 受击：材质 × 元素 × 分量 ============
surf = dict(
    flesh=lambda r: M((lp(white(.09, r), 1500) * decay(.09, .07), 0, 3), (thump(r, 105, 1.4, .12), 0, .8), (splash(r, .13, 900), .008, .35)),
    bone=lambda r: M((modes([J(r, 820, .15) * q for q in (1, 1.9, 3.1)], [1, .6, .4], [.05, .04, .02], .1, r), 0, .9), (grains(r, .14, 12, 900, 4000, .006, tonal=.4), .005, .7), (thump(r, 130, 1, .08), 0, .5)),
    paper=lambda r: M((paper(r, .16, hi=7500), 0, 1), (crack(r, 1500, 8000, .02), 0, .6), (thump(r, 170, .7, .06), 0, .35)),
    spirit=lambda r: M((band_noise(.3, [(0, 2200), (.3, 500)], .7, r, [(0, 0), (.01, 1), (.3, 0)]), 0, .7), (norm(modes([J(r, 520), J(r, 790)], [1, .7], [.3, .2], .32, r, glide=lambda t: 1 - .5 * t / .3)), 0, .5)),
    stone=lambda r: M((crack(r, 500, 3500, .03), 0, .9), (thump(r, 90, 1.2, .14), 0, .8), (grains(r, .22, 18, 500, 3000, .007), .01, .6)),
    wood=lambda r: M((modes([J(r, 330, .12) * q for q in (1, 2.1, 3.6, 5.2)], [1, .7, .5, .3], [.1, .07, .04, .03], .18, r), 0, 1), (crack(r, 900, 5000, .018), 0, .6), (grains(r, .1, 7, 1000, 4000, .004), .015, .4)),
    armor=lambda r: M((clang(r, 640, .32), 0, .85), (thump(r, 110, 1.3, .12), 0, .7), (crack(r, 1500, 8000, .01), 0, .5)),
    chitin=lambda r: M((crack(r, 1300, 6000, .02), 0, .9), (modes([J(r, 1250, .1) * q for q in (1, 1.6)], [1, .6], [.04, .03], .07, r), 0, .6), (splash(r, .12, 1200), .012, .5), (thump(r, 140, 1, .07), 0, .5)),
    ice=lambda r: M((crack(r, 2000, 9000, .02), 0, .8), (icy(r, .25, 8), 0, .7), (thump(r, 125, 1, .09), 0, .5)),
    # 妖怪材质：毛皮闷弹带毛屑、陶空脆、孢子软噗、灯笼绷纸竹骨、蝉壳薄脆中空
    fur=lambda r: M((thump(r, 125, 1.1, .12, .15), 0, 1), (lp(white(.07, r), 1000) * decay(.07, .055, .001), 0, 2.6), (paper(r, .09, hi=3800), .004, .45)),
    pottery=lambda r: M((clay(r, 540, .13, 7), 0, 1), (thump(r, 120, 1.2, .1), 0, .55)),
    spore=lambda r: M((modes([J(r, 235, .12) * q for q in (1, 1.6)], [1, .4], [.07, .04], .11, r, glide=lambda t: 1 + .7 * np.exp(-t / .018)), 0, 1), (band_noise(.2, [(0, 2600), (.2, 900)], 1.4, r, [(0, 0), (.012, 1), (.2, 0)]), .004, .55)),
    lantern=lambda r: M((modes([J(r, 390, .1) * q for q in (1, 1.52, 2.3)], [1, .6, .3], [.09, .06, .04], .13, r), 0, .8), (paper(r, .1, hi=6500), 0, .8), (wood(1050, .7, int(r.integers(9))), .003, .5), (flame(r, .16, 900, 40, .01), .01, .4)),
    husk=lambda r: M((crack(r, 1600, 7500, .012), 0, .8), (modes([J(r, 880, .1) * q for q in (1, 1.37, 2.2)], [1, .7, .4], [.07, .05, .03], .1, r), 0, .8), (grains(r, .13, 10, 2200, 7000, .004, tonal=.3), .006, .6), (thump(r, 135, 1, .08), 0, .45)))
for k, f in surf.items(): S(f'hit_{k}', 'common', 4, -24, lambda r, i, f=f: f(r))
S('hit_heavy', 'common', 5, -16.5, lambda r, i: M((dong(r, 56, .30, 2.8, 1., .9), 0, 1), (crack(r, 350, 3000, .02), 0, .4)))
S('hit_massive', 'common', 4, -12.5, lambda r, i: rev(M((dong(r, 42, .62, 3.6, 1., 1., 2.8), 0, 1), (crack(r, 250, 5000, .05), 0, .55), (grains(r, .4, 34, 300, 2600, .01), .04, .3)), 'yard', .16, .4))
# 三派招牌命中层：每次出手只响一次，叠在材质声上。剑“铮”、拳“咚”、雷“炸”
S('hit_edge', 'sword', 6, -21, lambda r, i: M((zheng(r, [2637, 2960, 2349][i % 3], .42 + .04 * i), 0, 1), (dong(r, 98, .10, 1.2, .8, .3), 0, .24)))
S('hit_fist', 'monk', 6, -18, lambda r, i: M((dong(r, 66, .20, 2.2, 1.2, 1.1), 0, 1), (lp(white(.05, r), 1400) * decay(.05, .04, .0004), 0, 1.4)))
S('crit', 'common', 4, -18, lambda r, i: M((crack(r, 1800, 11000, .012), 0, .8), (zheng(r, 3400, .28), 0, .6), (dong(r, 66, .18, 2.4, .6, .4), 0, .8)))
elem = dict(fire=(lambda r: flame(r, .32, 700, 40, .02), -26), lightning=(lambda r: M((lp(zha(r, .5, .2), 9000), 0, 1), (zap(r, .16, 130, 160), .01, .35)), -23), cold=(lambda r: M((icy(r, .4, 11), 0, .8), (band_noise(.25, 5000, 1.2, r, [(0, 1), (.25, 0)]), 0, .4)), -27),
    poison=(lambda r: M((bubbles(r, .24, 9, 200, 900), 0, .9), (band_noise(.3, [(0, 4500), (.3, 2500)], 1., r, [(0, 0), (.02, 1), (.3, 0)]), 0, .4)), -28), holy=(lambda r: M((zhong(int(r.choice([74, 76, 81])), .7, .9), 0, .8), (thump(r, 90, 1.5, .15), 0, .5)), -26))
for k, (f, l) in elem.items(): S(f'elem_{k}', 'common', 4, l, lambda r, i, f=f: f(r))
S('block', 'common', 3, -22, lambda r, i: M((clang(r, 380, .5), 0, 1), (crack(r, 1500, 9000, .015), 0, .6), (thump(r, 95, 1, .12), 0, .5)))
S('miss', 'common', 3, -33, lambda r, i: whoosh(r, .22, 700, 2600, 900, 1.))
S('immune', 'common', 2, -29, lambda r, i: M((zhong(86, .5, .7), 0, .6), (crack(r, 3000, 9000, .01), 0, .4)))
S('stagger', 'common', 3, -20, lambda r, i: M((thump(r, 50, 2.5, .4), 0, 1), (clang(r, 260, .5), 0, .5), (crack(r, 400, 3000, .05), 0, .6)))
S('status_freeze', 'common', 3, -23, lambda r, i: M((icy(r, .6, 22, 1800, 8000), 0, 1), (grains(r, .35, 40, 2500, 9000, .003), 0, .6), (thump(r, 110, 1, .15), 0, .4)))
S('status_shatter', 'common', 3, -20, lambda r, i: M((icy(r, .8, 34, 1500, 9000), 0, 1), (crack(r, 1500, 9000, .04), 0, .9), (thump(r, 75, 2, .22), 0, .8)))
S('status_stun', 'common', 2, -28, lambda r, i: M((zhong(79, .5, .8), 0, .6), (zhong(80, .5, .8), .06, .5), (thump(r, 120, 1, .12), 0, .5)))
S('status_fear', 'common', 2, -27, lambda r, i: voice(r, .7, [(0, 500), (.3, 700), (1, 350)], 'ui', 1.1, .5, 1.2, 0, 1.3, chorus=2))

# ============ 剑修 ============
cut = lambda r, d=.24, hi=4200: M((whoosh(r, d, 900, hi, 1300, 1., .2, 1.6), 0, 1), (shing(r, d * .8, 3400), .02, .28))
S('sword_slash1', 'sword', 4, -23, lambda r, i: cut(r)); S('sword_slash2', 'sword', 4, -23, lambda r, i: cut(r, .22, 5200))
S('sword_slash3', 'sword', 4, -18, lambda r, i: M((whoosh(r, .42, 400, 3200, 600, 1.7, .14), 0, 1), (shing(r, .45, 2700), .01, .45), (thump(r, 62, 2.5, .3), .03, .75)))
S('sword_thrust', 'sword', 4, -21, lambda r, i: M((shing(r, .28, 4200), 0, .7), (whoosh(r, .3, 1200, 6500, 2500, .8, .2), .02, .8), (blade(r, 3000, .5), .03, .3)))
S('sword_fly_hit', 'sword', 4, -21, lambda r, i: M((zheng(r, 2793, .5), 0, 1), (crack(r, 900, 6000, .016), 0, .5), (dong(r, 90, .13, 1.6, .8, .3), 0, .38)))
S('sword_wave_cast', 'sword', 3, -27, lambda r, i: M((suck(r, .2, 300, 2500), 0, .7), (blade(r, 1800, .4), .05, .3)))
S('sword_wave', 'sword', 4, -16, lambda r, i: rev(M((whoosh(r, .6, 250, 3600, 500, 1.9, .16, 1.2), 0, 1), (shing(r, .7, 2300), .02, .55), (thump(r, 52, 3.5, .5), .03, .9), (blade(r, 1400, .9), .04, .3)), 'yard', .2, .4))
S('sword_rain_cast', 'sword', 2, -19, lambda r, i: rev(M(*[(shing(r, .35, 2600 + 260 * j), .07 * j, .45) for j in range(7)], (suck(r, .6, 300, 4000), 0, .5)), 'hall', .3, .6))
S('sword_rain_hit', 'sword', 5, -21, lambda r, i: M((whoosh(r, .1, 2500, 6500, 3500, .8, .7), 0, .4), (zheng(r, 2093 + 260 * i, .42), .08, .7), (dong(r, 72, .2, 2.4, .9, .8), .08, .9), (grains(r, .16, 10, 800, 4000, .005), .09, .35)))
S('sword_dash', 'sword', 3, -18, lambda r, i: M((whoosh(r, .38, 300, 4800, 900, 1.8, .25, 1.4), 0, 1), (shing(r, .5, 3000), .05, .5), (thump(r, 70, 2, .25), 0, .6)))
S('sword_wheel_start', 'sword', 2, -20, lambda r, i: M(*[(cut(r, .2, 3600 + 400 * j), .1 * j, .7) for j in range(4)], (blade(r, 1500, 1.2), 0, .4)))
S('sword_wheel_tick', 'sword', 5, -29, lambda r, i: M((whoosh(r, .2, 1300, 4200, 1600, .8, .5), 0, 1), (blade(r, 2900, .2), .06, .2)))
S('sword_array_place', 'sword', 2, -17, lambda r, i: rev(M(*[(blade(r, 1300 * 1.19 ** j, .9), .06 * j, .4) for j in range(5)], (thump(r, 48, 3, .6), .02, 1), (crack(r, 400, 5000, .05), .02, .5)), 'hall', .3, .7))
S('sword_array_tick', 'sword', 5, -27, lambda r, i: M((cut(r, .16, 5000), 0, .8), (blade(r, 1950, .35), .02, .4)))
S('sword_charge', 'sword', 2, -23, lambda r, i: M((suck(r, .75, 180, 3800), 0, .8), (blade(r, 900, 1.) * np.interp(tt(1.1), [0, .7, 1.1], [0, 1, 0]).astype(f32)[:n(1.1)], 0, .5)))
S('sword_burst', 'sword', 3, -13, lambda r, i: rev(M((crack(r, 500, 9000, .06), 0, .9), (thump(r, 44, 4, .7, .7, 3), 0, 1), (shing(r, .8, 2100), .01, .7), (grains(r, .4, 30, 800, 5000, .008), .05, .4)), 'hall', .25, .6))
S('sword_ult_rise', 'sword', 1, -17, lambda r, i: rev(M((whoosh(r, .8, 250, 5200, 3000, 1.8, .7), 0, 1), (shing(r, 1., 2400), .2, .5), (choir([62, 69, 74], .6, .9, .3, .6, 'a').mean(0), .1, 2)), 'hall', .3, .6))
S('sword_ult_impact', 'sword', 2, -9.5, lambda r, i: rev(M((crack(r, 200, 8000, .12), 0, 1), (boom(1, 3, i), 0, 1.1), (thump(r, 36, 5, 1.1, .8, 3.5), 0, 1), (gong('da', 1, i, 3), 0, .4), (blade(r, 700, 2.2), .02, .5), (grains(r, .9, 90, 250, 4000, .012), .06, .5), (thunder(r, 2.2, .4), .1, .4)), 'hall', .35, 1.4))
S('drink', 'sword', 2, -20, lambda r, i: M((suck(r, .2, 350, 2600), 0, .8), (thump(r, 78, 1.8, .16, .5), .19, .8), (jade(r, [1175, 1319][i], .35), .19, .5)))  # 饮血：短吸一口，落定
S('sword_intent', 'sword', 2, -24, lambda r, i: M(*[(blade(r, 2000 * 1.26 ** j, .8), .05 * j, .5) for j in range(3)], (suck(r, .15), 0, .2)))

# ============ 符修 ============
fu = lambda r: paper(r, .16, 34, 6500)
S('fu_flick', 'talisman', 4, -28, lambda r, i: M((fu(r), 0, 1), (whoosh(r, .18, 700, 2500), .02, .5)))
S('fire_shot', 'talisman', 4, -22, lambda r, i: M((fu(r), 0, .35), (flame(r, .42, 620, 35, .05), .02, 1), (thump(r, 95, 2, .15), .02, .5)))
S('fire_hit', 'talisman', 4, -19, lambda r, i: M((flame(r, .45, 480, 60, .012), 0, .9), (dong(r, 64, .24, 2.8, .8, .5), 0, .9), (crack(r, 400, 4000, .03), 0, .5)))
bolt = lambda r, k=1.: M((zha(r, .9, .42 * k), 0, 1), (zap(r, .26 * k, 95, 150), .01, .35))
S('bolt', 'talisman', 5, -20, lambda r, i: bolt(r))
S('thunder_cast', 'talisman', 3, -25, lambda r, i: M((zap(r, .4, 70, 70) * np.linspace(.1, 1, n(.4), dtype=f32), 0, 1), (fu(r), 0, .5), (suck(r, .35, 400, 5000), 0, .4)))
S('chain_thunder', 'talisman', 4, -15, lambda r, i: rev(M((bolt(r, 1.6), 0, 1), (bolt(r), .09, .6), (bolt(r), .19, .45), (thunder(r, 1.4, .6), .02, .6)), 'hall', .2, .5))
S('frost_burst', 'talisman', 3, -17, lambda r, i: rev(M((icy(r, .9, 40, 1500, 9000), 0, .9), (whoosh(r, .5, 700, 5500, 2500, 1.6, .15), 0, .8), (thump(r, 60, 3, .4), 0, .9), (crack(r, 1500, 8000, .05), 0, .6)), 'hall', .25, .5))
S('frost_cast', 'talisman', 3, -26, lambda r, i: M((grains(r, .35, 40, 3000, 9000, .003), 0, .6), (suck(r, .3, 900, 6000), 0, .6), (icy(r, .3, 6), .1, .4)))
S('hex_full', 'talisman', 1, -17, lambda r, i: M(*[(jade(r, f, .32), .035 * j, .8) for j, f in enumerate((1175, 1480, 1760))]))  # 三枚齐鸣=凑齐了，0.18 秒后炸
S('hex_burst', 'talisman', 3, -13, lambda r, i: M((dong(r, 52, .4, 3., 1.1, .8), 0, 1.2), (flame(r, .45, 420, 50, .015), 0, .7), (crack(r, 350, 4500, .04), 0, .6)))
S('blink', 'talisman', 3, -21, lambda r, i: M((suck(r, .12, 500, 5000), 0, .6), (whoosh(r, .35, 1800, 500, 200, 1.6, .1, 1), .11, .9), (thump(r, 80, 3, .2), .11, .7), (paper(r, .3, 40), .1, .5)))
S('blink_blast', 'talisman', 3, -17, lambda r, i: M((flame(r, .6, 420, 50, .02), 0, .9), (thump(r, 50, 3.5, .5), 0, 1), (paper(r, .4, 30), .03, .4), (crack(r, 400, 5000, .05), 0, .7)))
S('seal_fall', 'talisman', 2, -21, lambda r, i: M((whoosh(r, .6, 2500, 900, 300, 1.4, .8, 1.2), 0, 1), (stonegrind(r, .5, 160), 0, .4)))
S('seal_impact', 'talisman', 3, -11, lambda r, i: rev(M((dong(r, 39, .9, 3.4, 1., 1., 2.8), 0, 1.1), (crack(r, 200, 5000, .06), 0, .7), (grains(r, .8, 80, 250, 2600, .014), .03, .6), (zhong(43, .9, 2.5), 0, .45)), 'hall', .3, .9))
S('firerain_cast', 'talisman', 2, -18, lambda r, i: rev(M((flame(r, 1.1, 350, 40, .5), 0, 1), (suck(r, .5, 150, 2500), 0, .5), (paper(r, .5, 26), 0, .3)), 'hall', .25, .5))
S('meteor_hit', 'talisman', 5, -18, lambda r, i: M((whoosh(r, .16, 2500, 1200, 500, 1.3, .8), 0, .5), (flame(r, .6, 380, 60, .02), .13, .9), (thump(r, 52, 3, .42), .13, 1), (crack(r, 300, 3500, .05), .13, .6)))
S('doll_summon', 'talisman', 2, -22, lambda r, i: M(*[(paper(r, .28, 24), .1 * j, .7) for j in range(3)], (wood(880, .8), .32, .5), (zhong(81, .5, .9), .32, .3)))
S('doll_attack', 'talisman', 4, -30, lambda r, i: M((paper(r, .12, 0, 8000), 0, .9), (whoosh(r, .14, 1200, 3500), 0, .5)))
S('doll_poof', 'talisman', 3, -27, lambda r, i: M((paper(r, .4, 30), 0, .8), (flame(r, .4, 800, 20), 0, .5)))
S('storm_cast', 'talisman', 1, -14, lambda r, i: rev(M((thunder(r, 2.8, .5), .3, 1), (zap(r, .9, 55, 60) * np.linspace(.1, 1, n(.9), dtype=f32), 0, .6), (choir([50, 57, 63], 1.1, .9, .3, .8, 'a').mean(0), .1, 2)), 'hall', .3, .8))
S('storm_strike', 'talisman', 5, -14, lambda r, i: rev(M((bolt(r, 1.4), 0, 1), (thunder(r, 1.6, 1), 0, .8), (dong(r, 44, .55, 3.4, .8, 0), 0, .9)), 'hall', .2, .5))

# ============ 体修 ============
shout = lambda r, d=.25, f=175: voice(r, d, [(0, f), (.2, f * 1.35), (1, f * .8)], 'ao', .92, .45, .35, .25, 2.2)
S('fist1', 'monk', 4, -22, lambda r, i: M((whoosh(r, .2, 300, 1300, 400, 1.5, .35), 0, 1), (thump(r, 90, 2, .14), .05, .7)))
S('fist2', 'monk', 4, -21, lambda r, i: M((whoosh(r, .2, 350, 1600, 450, 1.5, .35), 0, 1), (thump(r, 80, 2.2, .16), .05, .8)))
S('fist3', 'monk', 4, -15, lambda r, i: M((dong(r, 46, .5, 3.4, 1.1, .9, 2.8), .02, 1), (whoosh(r, .3, 250, 1500, 350, 1.8, .2), 0, .8), (crack(r, 250, 2800, .06), .03, .7), (shout(r, .22), .0, .3)))
S('palm_quake', 'monk', 4, -16, lambda r, i: M((dong(r, 47, .5, 3., 1.1, .8, 2.6), 0, 1), (grains(r, .5, 45, 250, 2200, .012), .02, .7), (crack(r, 200, 2000, .05), 0, .7)))
S('fissure', 'monk', 3, -12.5, lambda r, i: rev(M((dong(r, 41, .75, 3.4, 1., .9, 2.8), 0, 1), (crack(r, 200, 3500, .07), 0, .7), (stonegrind(r, .7, 190), .04, .8), (grains(r, .8, 90, 250, 2500, .013), .05, .7), (shout(r, .3), 0, .25)), 'yard', .25, .5))
S('sweep', 'monk', 4, -17, lambda r, i: M((whoosh(r, .55, 180, 1500, 250, 2., .35), 0, 1.1), (thump(r, 58, 2, .3), .14, .7), (shout(r, .28), .02, .28)))
S('rush', 'monk', 3, -18, lambda r, i: M((whoosh(r, .6, 180, 1700, 400, 2., .5), 0, 1), *[(thump(r, 75, 1.5, .12), .09 * j, .6) for j in range(5)], (shout(r, .3, 160), 0, .3)))
S('rush_hit', 'monk', 3, -13, lambda r, i: M((dong(r, 43, .58, 3.4, 1.1, 1., 2.8), 0, 1), (clang(r, 230, .7), 0, .5), (crack(r, 250, 4000, .06), 0, .8)))
S('lion_roar', 'monk', 2, -12, lambda r, i: rev(M((voice(r, 1.4, [(0, 130), (.12, 215), (.5, 190), (1, 95)], 'oar', .74, .7, .6, .6, 3.5, chorus=3), 0, 1), (thump(r, 45, 2, .7), .04, .8), (whoosh(r, 1.1, 200, 1800, 300, 2.2, .2), 0, .4), (gong('da', .6, i, 2), .04, .25)), 'hall', .35, 1.))
S('iron_shirt', 'monk', 2, -19, lambda r, i: rev(M((clang(r, 300, 1., .5), 0, .8), (zhong(50, .9, 2), .01, .7), (thump(r, 65, 2, .3), 0, .7)), 'yard', .25, .4))
S('reflect', 'monk', 4, -26, lambda r, i: M((clang(r, 480, .3), 0, .9), (zhong(74, .5, .6), 0, .4)))
S('dragon_grab', 'monk', 3, -19, lambda r, i: M((suck(r, .35, 200, 2200), 0, .8), (whoosh(r, .4, 1600, 700, 250, 1.6, .2), .3, .8), (thump(r, 60, 2.5, .35), .33, .9), (shout(r, .22, 190), .28, .3)))
S('giant_on', 'monk', 1, -10, lambda r, i: rev(M((suck(r, .6, 80, 3000), 0, .7), (boom(1, 3.2), .6, 1), (zhong(38, 1, 4), .6, .7), (zhong(50, 1, 4), .6, .6), (gong('tam', 1, 3, 4.5), .6, .6), (choir([38, 45, 50, 57], 1.8, 1, .15, 1.5, 'o', 'a').mean(0), .6, 3), (shout(r, .8, 130), .6, .4)), 'hall', .4, 1.8))
S('giant_off', 'monk', 1, -20, lambda r, i: rev(M((zhong(45, .8, 2.5), 0, .7), (whoosh(r, .9, 2500, 700, 200, 1.6, .1, 1), 0, .7)), 'hall', .35, .6))
S('giant_step', 'monk', 3, -20, lambda r, i: M((thump(r, 40, 2, .4, .3), 0, 1), (grains(r, .25, 18, 250, 1500, .01), .01, .4)))
S('vajra', 'monk', 2, -12.5, lambda r, i: M((dong(r, 44, .5, 3.4, 1.1, 1, 2.6), 0, 1), (zhong(41 + i, 1, 1.7), 0, 1.), (zhong(53 + i, .7, 1.3), .004, .4), (clang(r, 210, .5), 0, .35)))  # 大钟一撞，尾音 1.7 秒
S('rage_full', 'monk', 1, -21, lambda r, i: M((shout(r, .5, 120), 0, .7), (thump(r, 50, 2, .4), 0, .9), (flame(r, .7, 300, 20), 0, .5)))

# ============ 世界 ============
S('chest_common', 'world', 2, -23, lambda r, i: M((creak(r, .35, 260), 0, .7), (wood(280, .9, i), .3, .8), (grains(r, .3, 14, 2500, 5000, .01, tonal=.8), .34, .4)))
S('chest_rich', 'world', 2, -18, lambda r, i: rev(M((clang(r, 420, .3), 0, .6), (creak(r, .45, 200), .06, .7), (thump(r, 70, 1.5, .3), .45, .8), *[(zhong(q, .6, 1.8, j), .48 + .08 * j, .5) for j, q in enumerate((69, 74, 81))]), 'yard', .3))
S('chest_cursed', 'world', 1, -16, lambda r, i: rev(M((creak(r, .7, 130), 0, .8), (boom(.9), .5, .8), (voice(r, 1.2, [(0, 420), (.4, 300), (1, 180)], 'uoa', .9, .5, 1.1, .3, 2, chorus=3), .45, .6), (zhong(50, .8, 2.5), .5, .4), (zhong(51, .8, 2.5), .5, .4)), 'cave', .35))
S('chest_boss', 'world', 1, -13, lambda r, i: rev(M((stonegrind(r, .8, 170), 0, .6), (clang(r, 300, .5), .1, .5), (boom(1), .8, 1), (gong('da', .9, 2, 3), .8, .5), *[(zhong(62 + q, .8, 2.6, j), .84 + .1 * j, .5) for j, q in enumerate((0, 7, 12, 16, 19))], (choir([62, 69, 74], 1.2, .9, .2, 1.2, 'o', 'a').mean(0), .85, 2)), 'hall', .4))
S('break_jar', 'world', 5, -24, lambda r, i: M((crack(r, 900, 6000, .03), 0, .9), (grains(r, .4, 26, 900, 5000, .014, tonal=.6), .01, .9), (thump(r, 140, 1, .1), 0, .5)))
S('break_wood', 'world', 4, -23, lambda r, i: M((surf['wood'](r), 0, .8), (surf['wood'](r), .04, .7), (grains(r, .35, 24, 500, 3000, .009), .02, .8), (thump(r, 90, 1.5, .16), 0, .7)))
S('break_stone', 'world', 4, -21, lambda r, i: M((surf['stone'](r), 0, .9), (grains(r, .6, 45, 300, 2600, .012), .02, .9), (thump(r, 65, 2, .28), 0, .8)))
S('break_paper', 'world', 3, -28, lambda r, i: M((paper(r, .3), 0, 1), (crack(r, 1500, 7000, .015), .03, .5), (creak(r, .15, 700), .02, .3)))
S('knock_four', 'world', 1, -21, lambda r, i: M(*[(M((norm(modes([188, 402, 655, 1130], [1, .7, .4, .18], [.10, .07, .045, .025], .3, rng(41), glide=lambda t: 1 + .08 * np.exp(-t / .006))), 0, 1), (crack(rng(42), 500, 3200, .006), 0, .35)), .62 * j, 1) for j in range(4)]))  # 木门四下：等距等重、不加混响，要数得清(谜案四伏笔)
S('door', 'world', 2, -20, lambda r, i: rev(M((creak(r, .9, 120), 0, .6), (stonegrind(r, 1.1, 160), .1, .7), (thump(r, 55, 1.5, .5), 1.15, 1)), 'cave', .3))
S('portal_channel', 'world', 2, -25, lambda r, i: M((suck(r, 1.6, 150, 2600), 0, .7), (norm(modes([hz(50), hz(57), hz(62)], [1, .7, .5], [9, 9, 9], 1.7, r)) * np.linspace(0, 1, n(1.7), dtype=f32), 0, .5)))
S('portal_open', 'world', 1, -18, lambda r, i: rev(M((whoosh(r, 1., 300, 3000, 600, 2, .3), 0, .8), (thump(r, 48, 2.5, .7), .1, .9), (zhong(62, .7, 2.5), .12, .5), (zhong(69, .7, 2.5), .2, .4)), 'hall', .4))
S('portal_arrive', 'world', 1, -19, lambda r, i: rev(M((whoosh(r, .8, 3500, 1200, 250, 2, .15, 1), 0, .9), (thump(r, 55, 2.5, .5), .12, .9), (zhong(57, .6, 2), .14, .4)), 'hall', .35))
S('portal_cancel', 'world', 1, -29, lambda r, i: whoosh(r, .4, 1500, 700, 200, 1.6, .15, 1))
S('shrine', 'world', 2, -17, lambda r, i: rev(M((bowl([50, 53][i], .9, 3.5, i), 0, .9), (choir([62, 69], .9, .8, .3, 1, 'u', 'o').mean(0), .1, 2), (flame(r, .8, 450, 20), 0, .4), (qing(86, .5, 2, i), .1, .3)), 'hall', .4))
S('checkpoint', 'world', 1, -21, lambda r, i: rev(M((flame(r, .9, 500, 30, .1), 0, .6), (zhong(62, .7, 2.5), .06, .7), (zhong(74, .5, 2.5), .2, .4)), 'hall', .4))
S('interact', 'world', 3, -29, lambda r, i: M((wood(480, .7, i), 0, .7), (paper(r, .16), .02, .6)))
S('flame_zone', 'world', 3, -24, lambda r, i: M((flame(r, .9, 420, 50, .06), 0, 1), (thump(r, 80, 1.8, .2), 0, .4)))
S('shield_break', 'world', 2, -20, lambda r, i: M((icy(r, .5, 14, 1500, 6000), 0, .6), (clang(r, 420, .5), 0, .8), (thump(r, 70, 2, .25), 0, .7)))
S('telegraph', 'world', 3, -25, lambda r, i: M((suck(r, .34, 250, 1800), 0, .7), (drum('tang', .8, i), .0, .6), (tone(50, .5, .35), 0, .4)))
S('telegraph_lethal', 'world', 2, -15, lambda r, i: M((gong('xiao', 1, i, .9), 0, .55), (gong('xiao', 1, i + 3, .9), .16, .55), (horn([38, 39], .45, 1, .02, .25, growl=.4, seed=i).mean(0), 0, 2), (thump(r, 44, 2, .5), 0, .9)))
S('elite_blue', 'world', 2, -19, lambda r, i: rev(M((gong('da', .8, i, 2.2), 0, .6), (drum('da', .9, i), 0, .8), (voice(r, .9, [(0, 160), (.3, 260), (1, 110)], 'our', .8, .6, .6, .5, 2.5, chorus=2), .05, .6)), 'yard', .3))
S('elite_gold', 'world', 2, -15, lambda r, i: rev(M((gong('tam', 1, i, 3), 0, .7), (drum('da', 1, i), 0, .9), (drum('da', 1, i + 1), .2, .9), (horn([38, 44], .9, 1, .04, .6, growl=.3, seed=i).mean(0), .2, 2.2), (zhong(50, .9, 2), .2, .4)), 'hall', .35))
S('miniboss', 'world', 1, -13, lambda r, i: rev(M((gong('tam', 1, 7, 4), 0, .8), *[(drum('da', 1, j), .24 * j, .9) for j in range(3)], (horn([38, 45, 51], 1.5, 1, .05, .9, growl=.3).mean(0), .48, 2.4), (choir([50, 57, 63], 1.2, 1, .1, 1, 'a').mean(0), .48, 2)), 'hall', .4))
S('boss_start', 'world', 1, -10.5, lambda r, i: rev(M((boom(1, 3.5), 0, 1), (gong('tam', 1, 8, 6), 0, .9), *[(drum('da', 1, j), .3 * j, 1) for j in range(5)], (horn([26, 38, 44], 2.6, 1, .08, 1.2, growl=.35).mean(0), .1, 2.6), (choir([38, 50, 56, 57], 2.2, 1, .3, 1.4, 'o', 'a').mean(0), .3, 2.6)), 'hall', .42, 2))
S('boss_phase', 'world', 1, -11.5, lambda r, i: rev(M((suck(r, .5, 80, 4000), 0, .7), (boom(1, 3), .5, 1), (thunder(r, 2, .8), .5, .5), (gong('tam', 1, 9, 4), .5, .7), (horn([38, 39, 45], 1.4, 1, .03, .9, growl=.4).mean(0), .5, 2.4)), 'hall', .4, 1.6))
S('boss_end', 'world', 1, -11.5, lambda r, i: rev(M((boom(1, 4), 0, 1), (crack(r, 200, 6000, .1), 0, .7), (gong('tam', .9, 10, 6), 0, .7), (grains(r, 1.6, 160, 200, 3000, .015), .1, .5), (choir([50, 57, 62, 66], 1.8, .9, .5, 2, 'a', 'o').mean(0), .5, 2.2), (whoosh(r, 2.2, 2500, 900, 150, 2, .1, 1), .1, .5)), 'hall', .42, 2))
S('thunder_far', 'world', 4, -26, lambda r, i: lp(thunder(r, 4, .08), 700)); S('thunder_near', 'world', 3, -15, lambda r, i: thunder(r, 3.2, .8))
S('trib_warn', 'world', 3, -23, lambda r, i: M((zap(r, .8, 60, 50) * np.linspace(.05, 1, n(.8), dtype=f32) ** 1.5, 0, 1), (suck(r, .8, 300, 6000), 0, .5)))
S('trib_strike', 'world', 4, -11, lambda r, i: rev(M((bolt(r, 1.5), 0, 1), (thunder(r, 2.4, 1), 0, 1), (thump(r, 38, 5, .9, .9, 3.4), 0, 1), (grains(r, .5, 40, 300, 3500, .01), .04, .3)), 'hall', .25, .8))
S('waypoint', 'world', 1, -18, lambda r, i: rev(M((suck(r, .25, 300, 3000), 0, .4), (dong(r, 56, .35, 1.8), .22, .6), *[(zhong(q, .75, 2.4, j), .22 + .1 * j, .5) for j, q in enumerate((62, 69, 74, 81))]), 'hall', .35))
S('gate_open', 'world', 1, -16, lambda r, i: rev(M((clang(r, 260, .5), 0, .5), (stonegrind(r, 1.3, 150), .1, .9), (dong(r, 46, .6, 2), 1.3, 1), (zhong(62, .7, 2.5), 1.32, .4)), 'cave', .3))
S('quest_touch', 'world', 2, -24, lambda r, i: M((paper(r, .16), 0, .5), (pluck([69, 74][i], 1.3, .7, 'zheng'), .03, .7), (jade(r, 1760, .4), .1, .4)))
S('trap_fire', 'world', 2, -20, lambda r, i: M((crack(r, 900, 6000, .015), 0, .5), (flame(r, .9, 450, 60, .08), 0, 1), (dong(r, 75, .2, 1.8), 0, .5)))
S('trap_spikes', 'world', 3, -20, lambda r, i: M((clang(r, 520, .22), .01, .7), *[(zheng(r, 2400 + 300 * j, .15), .012 * j, .35) for j in range(4)], (dong(r, 80, .16, 1.6), 0, .7)))

# 脚下靠不住：先听见再看见。冰=越裂越密的下滑“啾”，坠台=三声催命磬，都在 1 秒 / 0.8 秒内走完
S('ice_warn', 'world', 2, -13, lambda r, i: M(*[(icecrack(r, 1300 + 130 * j, .16), a, .55 + .07 * j) for j, a in enumerate((0, .3, .52, .68, .79, .87, .93))], (creak(r, .9, 640), 0, .35)))
S('ice_break', 'world', 2, -14, lambda r, i: M((crack(r, 400, 8000, .07), 0, .9), (icy(r, .5, 22), 0, .7), (dong(r, 62, .3, 2.2), 0, .8), (splash(r, .6, 420), .06, .8), (icecrack(r, 1000, .3), 0, .6)))
S('ice_plunge', 'world', 3, -14.5, lambda r, i: M((splash(r, .7, 320), 0, 1), (thump(r, 58, 2.6, .35, .6), 0, 1), (lp(bubbles(r, 1., 30, 150, 800), 1400), .15, 1), (icy(r, .3, 7), .02, .3)))
S('lift_warn', 'world', 1, -12.5, lambda r, i: M(*[(norm(modes([hz(m) * q for q in (1, 1.51, 2.37, 3.03)], [1, .5, .34, .2], [.2, .14, .1, .07], .26, r, detune=.5)), a, .8 + .1 * j) for j, (a, m) in enumerate(((0, 81), (.2, 81), (.4, 84), (.56, 84), (.68, 88)))], (stonegrind(r, .8, 260) * np.linspace(.3, 1, n(.8), dtype=f32), 0, .7)))
S('lift_drop', 'world', 1, -16, lambda r, i: M((crack(r, 250, 4000, .06), 0, .8), (dong(r, 56, .3, 2), 0, .8), (whoosh(r, 1.1, 1700, 900, 110, 2., .06, 1), .03, .8), (grains(r, .7, 40, 300, 2200, .012), .02, .6)))
S('void_fall', 'world', 3, -17, lambda r, i: M((whoosh(r, .9, 2400, 1300, 180, 1.3, .08, 1), 0, 1), (norm(modes([J(r, 700, .08)], [1], [2.], .8, r, glide=lambda t: 1 - .75 * (t / .8) ** .7)) * decay(.8, .8), 0, .25)))
S('chain_cut', 'world', 1, -12, lambda r, i: rev(M((zheng(r, 2500, .5), 0, .9), (clang(r, 330, .9), .01, .9), *[(clang(r, 560 + 20 * (j % 5), .14), .05 + .032 * j, .45) for j in range(9)], (dong(r, 44, .55, 3.2, 1, 1), .28, 1.1), (clang(r, 210, 1.2), .28, .6), (grains(r, .5, 34, 300, 2600, .01), .3, .4)), 'hall', .25, 1.))
S('lamp_kindle', 'world', 1, -16, lambda r, i: rev(M((flame(r, .5, 700, 30, .04), 0, .7), (thump(r, 90, 1.4, .2, .2), 0, .5), (bowl(69, .9, 2.2), .03, .8), (qing(81, .8, 1.8), .05, .6), (zhong(57, .6, 2), .03, .4)), 'temple', .3, 1.))
# 力道三级：轻=一声脆响，中=脆响带身子，重=hit_heavy 的低频；叠在材质声下面，不看画面也分得出打实了没有
S('hit_light', 'common', 4, -25, lambda r, i: M((crack(r, 1800, 9000, .012), 0, 1), (thump(r, 230, .9, .045, .5), 0, .6)))
S('hit_medium', 'common', 4, -20.5, lambda r, i: M((dong(r, 98, .13, 2.2, 1.2, 1.1), 0, 1), (crack(r, 700, 5500, .022), 0, .7), (whoosh(r, .09, 2600, 1500, 600, 1.2, .05, 1), 0, .4)))
S('body_bowl', 'common', 4, -18, lambda r, i: M((dong(r, 84, .15, 1.8, 1.3, .5), 0, 1), (lp(white(.08, r), 900) * decay(.08, .06, .001), 0, 2.4), (dong(r, 120, .1, 1.4, 1, .4), .05, .5)))
# 断招：预警圈像薄玉一样当场崩碎；破韧：先裂后塌，头目那档再加锣与更深的低频
S('cast_break', 'common', 4, -13, lambda r, i: M((crack(r, 2200, 11000, .018), 0, .9), (icy(r, .22, 13, 2400, 7000), 0, 1), (jade(r, 1320 * [1, 1.12, .94, 1.06][i], .16), 0, .7), (grains(r, .22, 20, 2200, 8000, .005, tonal=.6), .02, .7), (thump(r, 150, 1.4, .09, .6), 0, .6)))
S('poise_break', 'common', 3, -11.5, lambda r, i: rev(M((crack(r, 500, 8000, .05), 0, 1), (clay(r, 420, .2, 14), 0, .8), (dong(r, 46, .5, 3.4, 1.1, 1, 2.8), .012, 1.2), (grains(r, .45, 40, 500, 4200, .011, tonal=.4), .03, .7), (clang(r, 300, .5), .012, .35)), 'yard', .16, .5))
S('poise_break_boss', 'common', 2, -9.5, lambda r, i: rev(M((crack(r, 350, 8000, .08), 0, 1), (clay(r, 300, .35, 20), 0, .8), (crack(r, 300, 5000, .05), .09, .8), (dong(r, 36, .85, 3.8, 1.1, 1, 3), .09, 1.4), (dong(r, 72, .3, 2.6, 1.2, 1), .09, .6), (gong('da', .9, i, 2.2), .09, .4), (grains(r, .8, 70, 300, 3800, .013, tonal=.3), .1, .7)), 'hall', .25, .9))
# ============ 怪物通用招式 ============
S('mob_swing', 'mob', 5, -27, lambda r, i: whoosh(r, .28, 350, 1500, 500, 1.4, .45)); S('mob_swing_heavy', 'mob', 4, -21, lambda r, i: M((whoosh(r, .5, 160, 900, 220, 1.9, .5), 0, 1), (thump(r, 65, 1.5, .25), .22, .5)))
S('mob_slam', 'mob', 4, -16, lambda r, i: M((thump(r, 45, 3.5, .5, .7, 2.8), 0, 1), (grains(r, .45, 34, 250, 2200, .012), .02, .6), (crack(r, 200, 2500, .05), 0, .7)))
S('mob_spear', 'mob', 4, -25, lambda r, i: M((whoosh(r, .22, 700, 3000, 1200, .9, .4), 0, .9), (clang(r, 700, .18), .06, .25)))
S('mob_arrow', 'mob', 4, -25, lambda r, i: M((pluck(43, .3, .9, 'pipa', '', i), 0, .7), (whoosh(r, .25, 1500, 4200, 1800, .7, .25), .01, .7)))
S('mob_arrow_hit', 'mob', 4, -27, lambda r, i: M((crack(r, 800, 5000, .015), 0, .9), (thump(r, 150, 1, .07), 0, .7), (creak(r, .1, 500), .01, .3)))
S('mob_ghostfire', 'mob', 4, -25, lambda r, i: M((flame(r, .5, 700, 12, .1), 0, .8), (voice(r, .4, [(0, 500), (1, 300)], 'uo', 1.1, .2, 1.4, 0, 1.2), 0, .35)))
S('mob_ghostfire_hit', 'mob', 4, -24, lambda r, i: M((flame(r, .4, 600, 25, .015), 0, 1), (thump(r, 95, 2, .16), 0, .7)))
S('mob_spit', 'mob', 4, -26, lambda r, i: M((splash(r, .22, 700), 0, .8), (voice(r, .2, [(0, 150), (1, 260)], 'ua', .9, .6, .7), 0, .5)))
S('mob_poison_pool', 'mob', 3, -27, lambda r, i: M((bubbles(r, .7, 24, 150, 700), 0, .9), (band_noise(.7, 3200, 1.3, r, [(0, 0), (.05, 1), (.7, 0)]), 0, .4)))
S('mob_explode', 'mob', 4, -14, lambda r, i: M((thump(r, 44, 4, .55, .8, 3), 0, 1), (splash(r, .5, 500), .01, .9), (crack(r, 250, 3500, .06), 0, .8), (grains(r, .4, 26, 300, 1800, .015), .03, .5)))
S('mob_fuse', 'mob', 2, -23, lambda r, i: M((voice(r, .9, [(0, 90), (1, 340)], 'uoa', .8, .6, .5, .5, 2), 0, .8), (bubbles(r, .9, 26, 200, 900), 0, .6)))
S('mob_charge', 'mob', 3, -21, lambda r, i: M(*[(thump(r, 70, 1.5, .13), .1 * j, .6 + .08 * j) for j in range(5)], (whoosh(r, .6, 200, 1200, 400, 1.8, .7), 0, .8)))
S('mob_shield', 'mob', 4, -21, lambda r, i: M((clang(r, 260, .5), 0, .9), (thump(r, 75, 2, .22), 0, .9), (wood(240, .9, i), 0, .4)))
S('mob_teleport', 'mob', 3, -24, lambda r, i: M((suck(r, .16, 700, 4000), 0, .7), (whoosh(r, .3, 2600, 800, 250, 1.4, .1, 1), .15, .9), (tone(81, .3, .25), .15, .25)))
S('mob_summon', 'mob', 3, -21, lambda r, i: rev(M((voice(r, .9, [(0, 120), (.5, 170), (1, 90)], 'oua', .85, .3, .7, .3, 1.8, chorus=3), 0, .8), (grains(r, .6, 30, 250, 1800, .013), .2, .5), (zhong(50, .6, 1.5), .1, .35)), 'cave', .3, .5))
S('mob_revive', 'mob', 2, -22, lambda r, i: rev(M((suck(r, .5, 200, 2400), 0, .6), (zhong(57, .6, 1.5), .45, .5), (zhong(58, .6, 1.5), .45, .4), (voice(r, .7, [(0, 80), (1, 150)], 'ua', .8, .6, .6), .4, .6)), 'cave', .3, .5))
S('mob_buff', 'mob', 3, -24, lambda r, i: M((drum('tom', .8, i), 0, .7), (drum('tom', .9, i), .12, .8), (voice(r, .5, [(0, 170), (1, 220)], 'ea', .95, .4, .4, chorus=2), .05, .6)))
S('mob_ice', 'mob', 4, -25, lambda r, i: M((icy(r, .4, 12), 0, .8), (whoosh(r, .3, 1500, 5000, 2500, 1.), 0, .7)))
S('mob_lightning', 'mob', 4, -21, lambda r, i: bolt(r))
S('mob_beam', 'mob', 2, -20, lambda r, i: M((zap(r, .9, 82, 60), 0, .5), (norm(modes([hz(45), hz(52), hz(57.1)], [1, .8, .6], [6] * 3, .9, r)) * env([(0, 0), (.05, 1), (.7, .8), (.9, 0)], .9), 0, .7), (whoosh(r, .9, 500, 2200, 700, 1.8, .2), 0, .5)))
S('mob_grab', 'mob', 3, -23, lambda r, i: M((splash(r, .4, 400), 0, .9), (suck(r, .25, 200, 1400), 0, .5), (thump(r, 75, 1.5, .2), .2, .8)))
S('mob_burrow', 'mob', 3, -25, lambda r, i: M((grains(r, .5, 50, 250, 1800, .012), 0, 1), (stonegrind(r, .5, 200), 0, .6)))
for k, f in dict(chain=lambda r, i: M((clang(r, 700, .25), 0, .6), (clang(r, 820, .25), .07, .6), (flame(r, .5, 500), 0, .7)), frozen=lambda r, i: M((icy(r, .6, 14), 0, .7), (suck(r, .6, 800, 6000), 0, .5)), vortex=lambda r, i: M((suck(r, .5, 120, 1800), 0, 1), (thump(r, 55, 2, .4), .48, .9)), mirror=lambda r, i: M((icy(r, .4, 10, 2500, 7000), 0, .5), (tone(86, .6, .5), 0, .4), (suck(r, .3), 0, .4)),
                  ward=lambda r, i: M((zhong(62, .7, 1.4), 0, .8), (choir([62, 69], .3, .7, .08, .5, 'o').mean(0), 0, 1.5)), wraith=lambda r, i: voice(r, .8, [(0, 600), (.3, 800), (1, 420)], 'uio', 1.15, .4, 1.4, 0, 1.4, chorus=2), leech=lambda r, i: M((suck(r, .45, 250, 1500), 0, .8), (bubbles(r, .4, 12, 200, 600), .05, .7)), thorn=lambda r, i: M((clang(r, 900, .2), 0, .8), (crack(r, 2000, 9000, .015), 0, .6))).items(): S(f'affix_{k}', 'mob', 2, -24, f)

# ============ 怪物喉音：aggro/attack/hurt/death × 种族 ============
def fam(id, pack, f0, vow, size, rough, breath, sub, drive=2., extra=None, dur=1., loud=0, cho=1, trem=0, gain=1., cnts=None):
    """extra(r, kind) 叠加种族材质声：纸响、骨响、甲胄、虫翅……"""
    K = dict(aggro=(2, .75, [(0, .8), (.35, 1.35), (1, .75)], -25), attack=(3, .38, [(0, .9), (.25, 1.3), (1, .85)], -26), hurt=(2, .26, [(0, 1.35), (1, .9)], -28), death=(3, .95, [(0, 1.3), (.2, 1.1), (1, .45)], -23))
    for k, (cnt, d, shape, l) in K.items():
        cnt = cnts[k] if cnts else cnt
        def go(r, i, k=k, d=d, shape=shape):
            v = vow[::-1] if (i % 2 and k != 'death') else vow; y = voice(r, d * dur, [(a, f0 * b) for a, b in shape], v, size, rough, breath, sub, drive, chorus=cho, trem=trem)
            return M((y, 0, gain), (extra(r, k), 0, 1.)) if extra else y
        S(f'{id}_{k}', pack, cnt, l + loud, go)
D_ = lambda k: {'aggro': .6, 'attack': .3, 'hurt': .16, 'death': .8}[k]
# 幕一：人声要像人(吆喝、惨叫)，兽声狡黠可笑，器物成精用本物的声音说话
fam('bandit_blade', 'mob1', 150, 'ao', .96, .45, .3, .15, 2., dur=.8, extra=lambda r, k: M((clang(r, 760, .16), .03, .22 * (k in ('attack', 'death')))))
fam('weasel_spirit', 'mob1', 640, 'ie', 1.3, .35, .35, 0, 1.8, dur=.62, trem=13, extra=lambda r, k: M((paper(r, .1, hi=4000), 0, .2)))
fam('mushroom_spirit', 'mob1', 300, 'uo', 1.25, .1, .5, .1, 1.3, dur=.5, extra=lambda r, k: M((surf['spore'](r), 0, .6), (surf['spore'](r), .16, .5 * (k == 'death'))))
fam('boar_brute', 'mob1', 92, 'or', .74, .85, .55, .6, 2.8, dur=.9, trem=17, loud=2)
fam('paper_doll', 'mob1', 640, 'iu', 1.35, .25, .9, 0, 1.2, trem=11, gain=.55, extra=lambda r, k: M((paper(r, D_(k), 22), 0, .9), (flame(r, .6, 700, 30), .15, .5 * (k == 'death'))))
fam('lantern_spirit', 'mob1', 520, 'ou', 1.2, .1, 1.1, 0, 1.2, dur=.7, gain=.5, extra=lambda r, k: M((flame(r, D_(k) + .1, 900, 25, .05), 0, .7), (wood(900, .8), 0, .5), (paper(r, .15, 18), .05, .4)))
fam('terracotta_guard', 'mob1', 100, 'ou', .82, .3, .5, .3, 1.8, cho=2, gain=.55, extra=lambda r, k: M((clay(r, 210, .3, 6), 0, .8), (clay(r, 330, .16, 9), .09, .6 * (k in ('death', 'aggro'))), (grains(r, .5, 34, 700, 3500, .012, tonal=.5), .1, .8 * (k == 'death'))))
fam('stone_guardian', 'mob1', 58, 'oar', .6, .8, .5, .8, 3., dur=1.3, loud=4, extra=lambda r, k: M((stonegrind(r, D_(k), 200), 0, .8), (grains(r, .7, 40, 250, 2000, .014), .1, .8 * (k == 'death'))))
fam('ge_husk', 'mob1', 118, 'nu', .95, .4, 1.3, .2, 1.8, cho=2, dur=1.1, gain=.6, loud=2, extra=lambda r, k: M((cicada(r, D_(k) + .1, 3900, 9), 0, .3), (surf['husk'](r), 0, .6), (grains(r, .6, 45, 1500, 6000, .006, tonal=.3), .05, .9 * (k == 'death'))))
fam('heart_demon', 'mob1', 265, 'uae', 1.12, .1, 1.5, 0, 1.3, cho=2, dur=1.1, extra=lambda r, k: suck(r, D_(k), 500, 3200) * f32(.35))
fam('boss_corpse_immortal', 'boss', 96, 'oan', .86, .4, .5, .4, 2.2, dur=2., cho=3, loud=9, extra=lambda r, k: M((zhong(43, .9, 2 if k in ('aggro', 'death') else .6), 0, .45), (cicada(r, D_(k) * 1.8, 4200, 7), 0, .16)))
# ============ 幕二六妖：材质先开口，喉音退到底色 ============
fam('bamboo_fiend', 'mob2', 150, 'ou', .8, .5, .8, .2, 1.8, gain=.28, extra=lambda r, k: M((zhu(r, 330), 0, 1), (zhu(r, 500), .07, .7 * (k != 'hurt')), (creak(r, D_(k) + .1, 310), 0, .55 * (k in ('aggro', 'attack'))), (split(r, 9, .5, 380), .02, 1.1 * (k == 'death')), (paper(r, .5, 18), .25, .3 * (k == 'death'))))
fam('snake_archer', 'mob2', 350, 'ie', 1.12, .2, .7, 0, 1.4, dur=.9, gain=.5, extra=lambda r, k: M((hiss(r, D_(k) + .12), 0, .75), (paper(r, .2, 24, 6500), .02, .35 * (k in ('attack', 'death')))))
fam('gold_toad', 'mob2', 84, 'oa', .7, .7, .3, .7, 2.6, dur=.85, trem=24, loud=1, gain=.55, extra=lambda r, k: M((coins(r, D_(k), {'hurt': 6, 'death': 26, 'aggro': 8, 'attack': 4}[k]), 0, 1.1), (coins(r, .5, 14, 2300), .35, .9 * (k == 'death'))))
fam('crab_general', 'mob2', 118, 'ro', .8, .7, .9, .4, 2.4, dur=.8, trem=31, loud=1, gain=.4, extra=lambda r, k: M((shell(r), 0, 1), (shell(r, 260), .085, .7 * (k in ('aggro', 'death'))), (bubbles(r, D_(k), 9, 300, 900), .03, .4), (shell(r, 150, .2), .3, .9 * (k == 'death')), (crack(r, 500, 3200, .05), .3, .5 * (k == 'death'))))
fam('moth_spirit', 'mob2', 560, 'iu', 1.3, .2, 1.4, 0, 1.2, dur=.7, gain=.35, extra=lambda r, k: M((wings(r, D_(k) + .12, 52, None, 1500), 0, 1), (paper(r, .12, 0, 8000), 0, .4 * (k == 'hurt')), (grains(r, .6, 50, 2600, 8000, .004), .1, .5 * (k == 'death'))))
fam('koi_spirit', 'mob2', 430, 'ou', 1.25, .1, .5, 0, 1.3, dur=.7, gain=.45, extra=lambda r, k: M((splash(r, D_(k) + .1), 0, .75), (thump(r, 160, 1.2, .08, .8), 0, .6), (bubbles(r, .6, 14, 260, 1300), .1, .7 * (k == 'death'))))
# 起手：听见就知道哪一种、还有多久
S('bamboo_bend', 'mob2', 3, -21, lambda r, i: M((creak(r, .55, 270) * np.linspace(.35, 1, n(.55), dtype=f32), 0, 1), (creak(r, .4, 420), .15, .5), (zhu(r, 520, .05), .44, .6)))
S('bow_tension', 'mob2', 2, -19, lambda r, i: M((creak(r, .98, 520) * np.linspace(.25, 1, n(.98), dtype=f32), 0, .8), (norm(modes([J(r, 196, .02), J(r, 294, .02), J(r, 588, .02)], [1, .6, .3], [6] * 3, .98, r, glide=lambda t: 1 + .55 * t / .98)) * np.linspace(.1, 1, n(.98), dtype=f32) ** 1.5, 0, .55), (hiss(r, .5), .45, .3)))
S('toad_gape', 'mob2', 2, -17, lambda r, i: M((suck(r, .95, 130, 1500), 0, 1), (voice(r, .9, [(0, 60), (1, 175)], 'uoa', .68, .6, .4, .7, 2.4, trem=20, am=[(0, .2), (.9, 1), (1, 0)]), 0, .8), (coins(r, .85, 12, 2500), .05, .4)))
S('toad_tongue', 'mob2', 3, -18, lambda r, i: M((whoosh(r, .2, 500, 3600, 1500, 1.1, .35), 0, .8), (splash(r, .16, 900), .1, .8), (thump(r, 150, 2, .12), .12, .9)))
S('toad_gulp', 'mob2', 2, -17, lambda r, i: M((modes([J(r, 210), J(r, 330)], [1, .5], [.12, .08], .2, r, glide=lambda t: .7 + 1.3 * t / .2), 0, .9), (dong(r, 72, .25, 2, 1, .4), .16, 1), (coins(r, .3, 5, 2200), .22, .4)))
S('toad_burst_out', 'mob2', 2, -14.5, lambda r, i: M((dong(r, 58, .4, 3, 1, .8), 0, 1), (splash(r, .45, 600), .01, .8), (voice(r, .7, [(0, 90), (.2, 240), (1, 70)], 'aor', .7, .8, .4, .6, 2.8, trem=22), .02, .7), (coins(r, .9, 34, 3000), .08, 1.1)))
S('toad_retch', 'mob2', 2, -19, lambda r, i: M(*[(voice(r, .34, [(0, 70), (.4, 150), (1, 62)], 'uar', .7, .9, .7, .7, 2.6, trem=19), a, 1) for a in (.05, .48)], (bubbles(r, .8, 12, 160, 600), 0, .4), *[(coins(r, .22, 5), a, .55) for a in (.3, .75)]))
S('coin_drop', 'mob2', 3, -24, lambda r, i: coins(r, .3, 7))
S('crab_clack', 'mob2', 2, -17, lambda r, i: M(*[(M((shell(r, 230 + 14 * j, .08), 0, 1), (crack(r, 1500, 5200, .01), 0, .8)), a, .55 + .08 * j) for j, a in enumerate((0, .2, .37, .51, .62, .70, .76))]))
S('crab_flip', 'mob2', 2, -15.5, lambda r, i: M((shell(r, 170, .2), 0, 1), (dong(r, 64, .28, 2.2), 0, .8), *[(shell(r, 250 + 22 * j, .07), .22 + a, .6 * .84 ** j) for j, a in enumerate((0, .17, .31, .42, .51, .58, .64))], (jade(r, 1568, .4), .06, .35), (jade(r, 2093, .5), .15, .35)))
S('crab_roll', 'mob2', 3, -18, lambda r, i: M(*[(shell(r, 240, .06), .055 * j, .9 * .9 ** j) for j in range(7)], (stonegrind(r, .42, 420), 0, .6), (whoosh(r, .4, 300, 1300, 500, 1.6, .3), 0, .5)))
S('crab_knock', 'mob2', 3, -15, lambda r, i: M((shell(r, 185, .18), 0, 1), (dong(r, 70, .22, 2.4, 1.2, 1), 0, .9), (crack(r, 700, 4200, .03), 0, .5)))
S('moth_flutter', 'mob2', 3, -22, lambda r, i: M((wings(r, .45, 70, [(0, .15), (.85, 1), (1, 0)], 1900), 0, 1), (suck(r, .45, 700, 3600), 0, .4)))
S('koi_gather', 'mob2', 2, -20, lambda r, i: M((bubbles(r, .5, 26, 220, 1500), 0, .9), (suck(r, .55, 180, 1700), 0, .8)))
S('koi_splash', 'mob2', 3, -20, lambda r, i: M((splash(r, .5, 500), 0, 1), (thump(r, 80, 1.8, .16, .5), 0, .6), (bubbles(r, .4, 8, 350, 1300), .15, .5)))
S('koi_flop', 'mob2', 2, -18, lambda r, i: M(*[(M((thump(r, 175, 1.1, .07, 1), 0, 1), (splash(r, .12, 1300), 0, .8)), a, g) for a, g in ((0, 1), (.19, .7), (.31, .85), (.52, .6), (.63, .7))], (jade(r, 1568, .4), .04, .3), (jade(r, 2093, .5), .13, .3)))
S('bamboo_topple', 'mob2', 3, -15.5, lambda r, i: M((split(r, 6, .2, 300), 0, .8), (creak(r, .35, 210), .05, .5), (whoosh(r, .42, 260, 1500, 500, 1.8, .8), .02, .6), (dong(r, 60, .3, 2.4, 1, .9), .4, 1), (split(r, 5, .12, 260), .4, .7), (paper(r, .5, 20, 6000), .4, .5)))
S('wine_gulp', 'mob2', 1, -20, lambda r, i: M(*[(modes([J(r, 300 + 50 * j), J(r, 470)], [1, .4], [.07, .05], .13, r, glide=lambda t: .8 + .9 * t / .13), .17 * j, .9) for j in range(3)], (clay(r, 820, .1, 2), .55, .7), (jade(r, 1175, .4), .57, .5)))
S('egg_stir', 'mob2', 3, -25, lambda r, i: M((splash(r, .16, 380), 0, .7), (thump(r, 68, 1.4, .16, .2), .02, .9), (creak(r, .18, 460), .05, .35)))
S('egg_break', 'mob2', 3, -19, lambda r, i: M((splash(r, .4, 420), 0, 1), (crack(r, 700, 4500, .025), 0, .6), (thump(r, 95, 1.8, .16), 0, .6)))
# ============ 幕三六怪：每种六段，靠播放时变调撑出变化 ============
LEAN = dict(aggro=1, attack=2, hurt=2, death=1)
def trumpet(r, dur, f=820): return voice(r, dur, [(0, f * .8), (.15, f * 1.15), (.6, f), (1, f * .7)], 'er', 1.4, .55, .35, .1, 2.2, trem=29)  # 鹤唳：气管共鸣的颤音
fam('snow_ape', 'mob3', 104, 'uoa', .78, .75, .5, .55, 2.6, dur=.9, trem=9, loud=2, cnts=LEAN, extra=lambda r, k: M(*[(dong(r, 92, .1, 1.3, 1.3, .3), .13 * j, .6) for j in range({'aggro': 4, 'death': 1}.get(k, 0))], (paper(r, .12, hi=3200), 0, .3)))
fam('heaven_remnant', 'mob3', 128, 'ou', .9, .3, 1.7, .1, 1.5, cnts=LEAN, gain=.55, extra=lambda r, k: M((clang(r, 470, .3), 0, .8), (clang(r, 610, .2), .09, .6 * (k != 'hurt')), *[(clang(r, 380 + 70 * j, .25), .2 + .13 * j, .6 * .85 ** j) for j in range(5 * (k == 'death'))]))
fam('mirror_spirit', 'mob3', 440, 'iu', 1.15, .05, 1.3, 0, 1.2, cho=2, dur=.9, cnts=LEAN, gain=.4, extra=lambda r, k: M((zhong(74, .7, 1.1), 0, .7), (zhong(75, .6, 1.), .05, .5), (icy(r, .5, 18, 1800, 6500), .04, .9 * (k == 'death'))))
fam('fallen_immortal', 'mob3', 176, 'aeo', .98, .15, .9, .1, 1.6, cho=2, dur=1.05, cnts=LEAN, extra=lambda r, k: M((qing(81, .5, .9), 0, .4), (whoosh(r, D_(k), 1500, 3200, 900, 1.2, .4), 0, .25)))
fam('heaven_colossus', 'mob3', 50, 'our', .56, .7, .5, .8, 3., dur=1.35, loud=4, cnts=LEAN, extra=lambda r, k: M((stonegrind(r, D_(k), 170), 0, .6), (zhong(38, .8, 1.4), 0, .4 * (k in ('aggro', 'death'))), (dong(r, 44, .5, 2.6), .55, .9 * (k == 'death'))))
fam('crane_swordsman', 'mob3', 760, 'er', 1.4, .5, .4, .1, 2., trem=29, dur=.75, cnts=LEAN, extra=lambda r, k: M((wings(r, D_(k) + .1, 24, None, 1700), 0, .5), (zheng(r, 2600, .2), .02, .35 * (k == 'attack'))))
S('ape_leap', 'mob3', 1, -17, lambda r, i: M(*[(dong(r, 88, .1, 1.3, 1.3, .4), a, .6 + .1 * j) for j, a in enumerate((0, .14, .26))], (voice(r, .42, [(0, 90), (.7, 210), (1, 260)], 'uoa', .78, .7, .5, .5, 2.6, am=[(0, .4), (1, 1)]), 0, .8), (whoosh(r, .72, 1900, 900, 180, 1.8, .85), .4, .9)))  # .4 离地，1.12 落地
S('remnant_thrust', 'mob3', 1, -18, lambda r, i: M((clang(r, 520, .3), 0, .8), (stonegrind(r, .7, 700), .1, .5), (norm(modes([J(r, 640), J(r, 968)], [1, .5], [4, 4], .8, r, glide=lambda t: 1 + .6 * t)) * np.linspace(.05, 1, n(.8), dtype=f32), .1, .5), (wood(520, .9), .78, .6)))
S('mirror_copy', 'mob3', 1, -17, lambda r, i: M((zhong(69, .9, .75)[::-1].copy(), 0, 1), (icy(r, .5, 14, 1500, 5000)[::-1].copy(), 0, .5), (qing(88, .9, .5), .72, .7)))
S('fallen_blink', 'mob3', 1, -18, lambda r, i: M((suck(r, .55, 500, 4200), 0, 1), *[(qing(m, .7, .5), a, .5) for a, m in ((0, 76), (.18, 81), (.36, 88))]))
S('colossus_hammer', 'mob3', 1, -14, lambda r, i: M((stonegrind(r, 1.18, 150) * np.linspace(.4, 1, n(1.18), dtype=f32), 0, .8), (whoosh(r, 1.18, 70, 520, 380, 2., .85), 0, 1), (zhong(38, .9, 1.2), 0, .5), (zheng(r, 1700, .25), .92, .6)))
S('crane_draw', 'mob3', 1, -17, lambda r, i: M((wings(r, .56, 30, [(0, 1), (.8, .5), (1, 0)], 1700), 0, .8), (paper(r, .12, hi=6500), .5, .6), (shing(r, .34, 2700), .5, .9)))  # 收翅即锁方向
S('colossus_stomp', 'mob3', 1, -15, lambda r, i: M((stonegrind(r, .45, 260), 0, .7), (dong(r, 58, .2, 2., 1.2, .5), .0, .5), (whoosh(r, .5, 900, 300, 80, 1.8, .85), .5, 1.)))  # 抬脚一顿再压下来，没有巨锤那声金铁
S('ink_mark', 'mob3', 1, -14, lambda r, i: M((suck(r, 1.2, 240, 3000), 0, .8), *[(qing(79 + 2 * j, .5, .35), a, .45 + .08 * j) for j, a in enumerate((0, .32, .58, .79, .95, 1.07, 1.16))]))  # 收紧 1.25 秒：越敲越密，冲过去
S('ink_trip', 'mob3', 1, -14, lambda r, i: M((splash(r, .3, 420), 0, .8), (thump(r, 95, 1.8, .16, .8), 0, 1), (zheng(r, 1300, .3), .03, .5), (jade(r, 1175, .5), .12, .7), (jade(r, 1760, .6), .22, .8)))  # 摔了：墨溅、剑脱手，两声上行玉磬=破绽
S('mirror_backfire', 'mob3', 1, -11.5, lambda r, i: M((crack(r, 1500, 11000, .03), 0, 1), (icy(r, .7, 40, 1800, 9000), .01, 1.1), (zhong(62, .8, 1.2), 0, .8), (dong(r, 62, .3, 2.6, 1, .9), 0, .8), (whoosh(r, .45, 900, 5200, 700, 1.4, .3), .03, .6)))
S('bar_stuck', 'mob3', 1, -12.5, lambda r, i: M((wood(150, .9), 0, 1.1), (thump(r, 82, 2, .2, .8), 0, 1), (split(r, 5, .12, 280), .01, .5), (creak(r, .45, 230), .12, .55)))
# 有个性的招式声：听见就知道该怎么应对
men = lambda r, d, f, vow, cnt=4, sp=.12: M(*[(voice(r, d * r.uniform(.85, 1.1), [(0, J(r, f0 * f[0], .05)), (.25, f0 * f[1]), (1, f0 * f[2])], vow, r.uniform(.9, 1.03), .5, .35, .15, 2.2), r.uniform(0, sp), .8) for f0 in (128, 150, 172, 196, 140)[:cnt]])
S('bandit_rally', 'mob1', 2, -18, lambda r, i: rev(M((men(r, .28, (1, 1.25, .95), 'ao'), 0, .9), (men(r, .5, (1.1, 1.45, 1.), 'oa', 5), .34, 1), (clang(r, 620, .3), .36, .3), (drum('tang', .8, i), .34, .5)), 'yard', .2, .4))
S('bandit_rout', 'mob1', 3, -21, lambda r, i: M((voice(r, .75, [(0, 250), (.15, 390), (.6, 330), (1, 210)], 'ae', 1.04, .5, .4, 0, 2., trem=7), 0, 1), *[(thump(r, 110, .8, .06, .2), .1 + .11 * j, .3) for j in range(6)]))
S('boar_snort', 'mob1', 2, -20, lambda r, i: M(*[(voice(r, .2, [(0, 80), (1, 120)], 'nr', .7, .9, 1.6, .5, 2.6), a, .9) for a in (0, .5)], *[(grains(r, .2, 30, 300, 2200, .01), a, .7) for a in (.22, .68)]))
S('boar_charge', 'mob1', 2, -18, lambda r, i: M(*[(dong(r, 78, .11, 1.4, 1., .5), .085 * j + r.uniform(0, .012), .5 + .06 * j) for j in range(9)], (voice(r, .7, [(0, 150), (.4, 260), (1, 200)], 'ea', .8, .9, .5, .5, 3., trem=15), .02, .6), (whoosh(r, .8, 200, 1200, 500, 1.8, .8), 0, .5)))
S('boar_dizzy', 'mob1', 2, -20, lambda r, i: M((voice(r, .8, [(0, 330), (.2, 420), (1, 130)], 'eo', .85, .5, .3, .2, 2., trem=6), .1, .8), (creak(r, .3, 260), 0, .5), *[(jade(r, f, .28), .25 + .13 * j, .3) for j, f in enumerate((1760, 1480, 1760, 1480, 1320))]))
S('weasel_beg', 'mob1', 2, -22, lambda r, i: M(*[(voice(r, .13, [(0, f), (1, f * 1.35)], 'ie', 1.32, .1, .25, 0, 1.4), a, .9) for a, f in ((0, 560), (.17, 620), (.38, 740))], (wood(1180, .7, i), .56, .5), (paper(r, .12, hi=4200), .56, .4)))
S('weasel_thanks', 'mob1', 1, -19, lambda r, i: M(*[(voice(r, .11, [(0, f), (1, f * 1.2)], 'ie', 1.32, .08, .2, 0, 1.3), .1 * j, .7) for j, f in enumerate((587, 659, 880, 988))], *[(pluck(q, .9, .8, 'zheng', '', j), .1 * j, .45) for j, q in enumerate((74, 76, 81, 83, 86))]))
S('weasel_spurn', 'mob1', 2, -18, lambda r, i: M((voice(r, .75, [(0, 420), (.12, 1050), (.5, 860), (1, 480)], 'iae', 1.2, .9, .6, .2, 3., trem=18), 0, 1), (thump(r, 90, 2, .2), 0, .4)))
def fart(r, i):
    d = .55 + .12 * i; N = n(d); t = np.arange(N) / SR; f = np.interp(t / d, [0, .15, .7, 1], [95, 128, 82, 58]) * (1 + .18 * _w(r, N, 16)); g = np.maximum(0, np.sin(phase(f))) ** 6
    y = bp((g * (1 + .5 * r.standard_normal(N))).astype(f32), 90, 1500) * np.interp(t / d, [0, .04, .7, 1], [0, 1, .7, 0]); return M((norm(y.astype(f32)), 0, 1), (band_noise(.7, [(0, 900), (.7, 400)], 1.8, r, [(0, 0), (.1, 1), (.7, 0)]), .12, .5))
S('weasel_fart', 'mob1', 3, -19, fart)
S('spore_lob', 'mob1', 3, -24, lambda r, i: M((modes([J(r, 180), J(r, 300)], [1, .4], [.1, .06], .16, r, glide=lambda t: 1 + 1.6 * t / .16), 0, 1), (whoosh(r, .3, 500, 1700, 900, 1.2, .5), .04, .5)))
S('spore_pop', 'mob1', 4, -19, lambda r, i: M((surf['spore'](r), 0, .8), (dong(r, 88, .14, 1.6, .8, .3), 0, .7), (band_noise(.55, [(0, 3600), (.55, 1000)], 1.7, r, [(0, 0), (.02, 1), (.2, .45), (.55, 0)]), .01, .8), (bubbles(r, .3, 7, 300, 900), .04, .35)))
S('mushroom_umbrella', 'mob1', 3, -21, lambda r, i: M((whoosh(r, .16, 1800, 700, 300, 1.4, .3), 0, .7), (modes([J(r, 145), J(r, 232)], [1, .6], [.16, .09], .2, r, glide=lambda t: 1 + .9 * np.exp(-t / .03)), .09, 1), (creak(r, .4, 330), .2, .35)))
S('lantern_fuse', 'mob1', 2, -18, lambda r, i: M((crack(r, 1500, 6000, .02), 0, .4), (flame(r, 1., 650, 70, .8), 0, .8), (norm(modes([J(r, 420, .02), J(r, 633, .02)], [1, .5], [9, 9], 1., r, glide=lambda t: 1 + .9 * t ** 1.6)) * np.linspace(.15, 1, n(1.), dtype=f32), 0, .5), *[(wood(1000 + 60 * j, .8, j), .22 * j ** .8 * 1., .45) for j in range(6)]))
S('lantern_fly', 'mob1', 3, -22, lambda r, i: M((whoosh(r, .5, 500, 2400, 1000, 1.4, .3), 0, .8), (flame(r, .55, 800, 50, .05), 0, .7), (paper(r, .4, 30), 0, .4)))
S('lantern_burst', 'mob1', 4, -14.5, lambda r, i: M((dong(r, 50, .4, 3.2, .8, .8, 2.6), 0, 1), (flame(r, .7, 520, 80, .015), 0, .8), (crack(r, 500, 6000, .04), 0, .7), (surf['lantern'](r), .01, .5), (grains(r, .5, 26, 900, 3600, .012, tonal=.5), .05, .4)))
S('guard_break', 'mob1', 3, -15, lambda r, i: M((dong(r, 60, .3, 2.4, 1., .8), 0, .9), (clay(r, 300, .35, 16), 0, 1), (clay(r, 480, .25, 14), .03, .8), (grains(r, .7, 60, 700, 4200, .014, tonal=.6), .03, .8)))
S('statue_wake', 'mob1', 2, -16, lambda r, i: rev(M((stonegrind(r, .7, 170), 0, .8), (crack(r, 400, 5000, .05), .28, .8), (crack(r, 300, 3500, .06), .5, .9), (grains(r, .9, 70, 250, 2400, .014), .3, .7), (voice(r, .8, [(0, 60), (.4, 98), (1, 62)], 'oar', .58, .8, .4, .7, 3), .45, .9)), 'cave', .2, .5))
S('maker_fold', 'mob1', 3, -21, lambda r, i: M(*[(paper(r, .09, 0, 8000), .085 * j, .7 + .08 * j) for j in range(5)], (crack(r, 1600, 8000, .012), .42, .5), (wood(980, .8, i), .43, .5)))
S('paper_horse', 'mob1', 3, -17, lambda r, i: M(*[(M((wood(420 + 60 * (j % 3), .9, j), 0, .7), (thump(r, 85, 1.4, .1), 0, .8)), [0, .07, .16, .27, .34, .43][j], .8) for j in range(6)], (paper(r, .6, 26, 6000), 0, .8), (whoosh(r, .55, 300, 1700, 600, 1.8, .6), 0, .6), (voice(r, .5, [(0, 620), (.3, 900), (1, 420)], 'ie', 1.2, .5, .8, 0, 1.8, trem=17), 0, .4)))
S('chief_whirl', 'mob1', 2, -16, lambda r, i: M(*[(whoosh(r, .36, 170, 1050, 260, 1.9, .5), .32 * j, .9) for j in range(9)], (men(r, .5, (1, 1.3, .9), 'oa', 1), 0, .6), (blade(r, 900, 1.6), .1, .12)))

# Boss 招式
S('boss_bell', 'boss', 2, -14, lambda r, i: rev(M((zhong([43, 42][i], 1, 4.5, i), 0, 1), (zhong([55, 54][i], .8, 3, i), 0, .4), (thump(r, 45, 2, .5), 0, .6)), 'temple', .4))
S('boss_talisman_storm', 'boss', 2, -18, lambda r, i: M(*[(paper(r, .5, 26 + 3 * j), .12 * j, .7) for j in range(5)], (whoosh(r, 1.1, 300, 2500, 500, 2), 0, .7)))
S('boss_blade', 'boss', 3, -12, lambda r, i: rev(M((whoosh(r, .7, 140, 1600, 200, 2.2, .45), 0, 1), (shing(r, .9, 1500), .15, .5), (thump(r, 38, 4, .8, .7, 3), .32, 1)), 'hall', .3, .6))
S('boss_shock', 'boss', 3, -11.5, lambda r, i: rev(M((thump(r, 36, 5, 1., .9, 3.4), 0, 1), (crack(r, 180, 5000, .1), 0, .9), (gong('da', .9, i, 2), 0, .35), (grains(r, .8, 70, 220, 2500, .014), .03, .5)), 'hall', .3, .8))
# 葛玄同：蝉蜕母题。壳裂=脆、振翅=低频拍动、蝉鸣=4 kHz 脉冲列
S('ge_shed', 'boss', 1, -13, lambda r, i: rev(M((creak(r, .7, 420), 0, .6), *[(crack(r, 1200, 7000, .02), a, .5) for a in (.1, .24, .34, .42, .47)], (surf['husk'](r), .5, .8), (dong(r, 48, .5, 2.6), .5, .9), (grains(r, .8, 90, 1500, 7000, .005, tonal=.3), .5, .6), (whoosh(r, .9, 2600, 1200, 300, 1.8, .1, 1), .5, .4), (cicada(r, 1.4, 4100, 5, [(0, 0), (.6, 1), (1, 0)]), .6, .35), (zhong(62, .7, 2.5), .52, .35)), 'temple', .3, 1.))
S('ge_husk_break', 'boss', 1, -12, lambda r, i: rev(M((dong(r, 46, .6, 3.2), 0, .9), (surf['husk'](r), 0, 1), (surf['husk'](r), .04, .8), (clay(r, 700, .2, 12), .01, .7), (grains(r, 1., 130, 1400, 7000, .006, tonal=.35), .02, .8), (zhong(69, .9, 2.2), .05, .45), (zhong(76, .9, 2.4), .17, .45), (voice(r, .8, [(0, 170), (.2, 260), (1, 90)], 'aon', .88, .5, .5, .2, 2.2, chorus=2), .08, .55)), 'temple', .28, 1.))
S('ge_wings', 'boss', 1, -14, lambda r, i: rev(M((wings(r, 1.8, 38, [(0, 0), (.1, 1), (.25, .3), (.5, .9), (.85, 1), (1, 0)]), 0, 1), (cicada(r, 1.8, 4300, 8, [(0, 0), (.7, 1), (1, 0)]), .1, .3), (dong(r, 50, .4), .08, .5)), 'temple', .25, .6))
S('ge_dive', 'boss', 3, -13.5, lambda r, i: M((wings(r, .75, 62, [(0, 0), (.45, 1), (1, 0)], 1500), 0, .9), (whoosh(r, .7, 320, 3400, 420, 1.8, .5, 1.3), 0, 1), (dong(r, 62, .25, 2), .32, .5)))
S('ge_screech', 'boss', 2, -14, lambda r, i: rev(M((cicada(r, 1.6, 3900, 11, [(0, 0), (.1, 1), (.75, .9), (1, 0)]), 0, .8), (cicada(r, 1.6, 2600, 7), 0, .5), (voice(r, 1.4, [(0, 300), (.2, 560), (.7, 480), (1, 200)], 'iea', .95, .6, .7, .3, 2.6, chorus=3, trem=13), 0, .8), (dong(r, 48, .5), .02, .6)), 'temple', .25, .7))
S('ge_cocoon', 'boss', 3, -12.5, lambda r, i: rev(M((dong(r, 41, .75, 3.6, 1., 1., 2.8), 0, 1), (surf['husk'](r), 0, .9), (crack(r, 300, 4500, .06), 0, .6), (grains(r, .7, 60, 900, 5000, .008, tonal=.3), .02, .6)), 'temple', .2, .5))
S('ge_hook', 'boss', 2, -17, lambda r, i: M((whoosh(r, .5, 400, 2600, 900, 1.4, .3), 0, .8), *[(clang(r, 900 + 60 * j, .12), .05 * j, .4) for j in range(8)]))

# 九婴蛊母：九个捡来的孩子。水是咕噜、火是呛咳、毒是泡沫，都夹着哭腔；母亲的铃铛就是倒计时
def sob(r, dur, f=470, vow='uae', am=None): return voice(r, dur, [(0, f * .9), (.3, f * 1.22), (.55, f), (1, f * .72)], vow, 1.32, .15, .3, 0, 1.5, trem=6, am=am)
fam('nine_head', 'boss', 430, 'uae', 1.3, .3, .4, .15, 1.9, dur=.85, loud=1, extra=lambda r, k: (splash(r, D_(k)) * f32(.35)))
fam('boss_nine_infant', 'boss', 205, 'uoa', 1.02, .25, .8, .2, 1.8, dur=2., cho=3, loud=8, extra=lambda r, k: M(*[(rattle(.8, j), a, .5) for j, a in enumerate((0, .28, .56) if k in ('aggro', 'death') else (0,))], (sob(r, 1.2, 520), .4, .45 * (k in ('aggro', 'death')))))
S('nine_water_charge', 'boss', 2, -17, lambda r, i: M((bubbles(r, .7, 34, 180, 1400) * np.linspace(.4, 1, n(.9), dtype=f32), 0, 1), (sob(r, .65, 520, 'uo', [(0, .2), (.85, 1), (1, 0)]), 0, .5), (suck(r, .68, 250, 1500), 0, .5)))
S('nine_fire_charge', 'boss', 2, -16, lambda r, i: M(*[(voice(r, .16, [(0, 300), (1, 210)], 'ea', 1.2, .8, 1.3, .1, 2.2), a, .7) for a in (0, .24)], (flame(r, 1.1, 640, 70, .95), 0, 1), (suck(r, 1.05, 160, 3800), 0, .7), (norm(modes([J(r, 220, .02), J(r, 331, .02)], [1, .6], [9, 9], 1.05, r, glide=lambda t: 1 + .9 * t ** 1.5)) * np.linspace(.05, 1, n(1.05), dtype=f32), 0, .4)))
S('nine_poison_charge', 'boss', 2, -18, lambda r, i: M((bubbles(r, .55, 16, 90, 380), 0, 1), (voice(r, .55, [(0, 120), (.7, 210), (1, 330)], 'uor', 1.1, .9, .5, .5, 2.4, trem=27), 0, .7), (hiss(r, .5, 3300), .05, .35)))
S('nine_fire_breath', 'boss', 2, -14, lambda r, i: M((flame(r, 1., 520, 90, .06), 0, 1), (dong(r, 56, .35, 2.6), 0, .8), (whoosh(r, .9, 2600, 1300, 260, 2.2, .06, 1), 0, .6)))
S('neck_sever', 'boss', 3, -12.5, lambda r, i: rev(M((zheng(r, 2100, .3), 0, .6), (crack(r, 600, 6000, .035), .004, .8), (splash(r, .4, 420), .01, .9), (dong(r, 52, .42, 3.2, 1, 1), .004, 1), (voice(r, .42, [(0, 620), (.25, 760), (1, 190)], 'iau', 1.3, .4, .4, 0, 2.), .02, .6), (zhong([62, 60, 65][i % 3], .8, 1.6), .06, .45)), 'cave', .2, .7))
S('neck_sear', 'boss', 2, -13, lambda r, i: rev(M((hiss(r, .8, 6200), 0, .7), (flame(r, .6, 700, 80, .02), 0, .7), (dong(r, 58, .35, 2.6), 0, .9), (zhong(62, .9, 2.2), .12, .6), (zhong(69, .9, 2.4), .24, .6)), 'cave', .22, .9))
S('neck_regrow', 'boss', 2, -14.5, lambda r, i: M((bubbles(r, .5, 26, 120, 620), 0, .7), (stonegrind(r, .5, 330), 0, .5), (suck(r, .5, 120, 1400), 0, .7), (dong(r, 74, .2, 2), .48, .7), (sob(r, .8, 560), .5, 1)))
# 齐噬三连：歌停 + 拨浪鼓越摇越急(1.7 秒倒计时) → 干、短、硬的咬合 ；破绽则完全相反：长、亮、上行
S('nine_hush', 'boss', 1, -10.5, lambda r, i: M(*[(rattle(1, j, 430 + 12 * j), a, 1.05 + .02 * j) for j, a in enumerate((0, .42, .76, 1.03, 1.24, 1.40, 1.52))], (suck(r, 1.66, 60, 900), 0, .7), (norm(choir([58, 59], 1.6, .8, 1.3, .06, 'm', 'a', 3, 5).mean(0)) * np.linspace(.45, 1, n(1.66), dtype=f32), 0, .5)))
S('nine_devour', 'boss', 3, -9.5, lambda r, i: M(*[(M((wood(300 + 40 * j, 1, j), 0, 1), (crack(r, 700, 8000, .05), 0, 1.4), (shell(r, 300, .07), 0, .8)), a, 1.5 * g) for j, (a, g) in enumerate(((0, 1), (.045, .9)))], (dong(r, 46, .4, 3.8, 1.2, 1, 3), .002, .75), (grains(r, .22, 24, 700, 4200, .006, tonal=.4), .05, .4)))
S('nine_open', 'boss', 1, -11, lambda r, i: rev(M((dong(r, 44, .55, 2.8), 0, .8), (splash(r, .6, 300), 0, .45), (voice(r, 1.5, [(0, 330), (.2, 392), (1, 165)], 'aou', 1.05, .1, .9, 0, 1.4, chorus=3), .1, .6), *[(zhong(m, .95, 3 - .3 * j, j), .30 + .17 * j, .75) for j, m in enumerate((62, 66, 69, 74))], (qing(86, .8, 2), .98, .5)), 'temple', .3, 1.4))
S('nine_rattle', 'boss', 2, -15, lambda r, i: M(*[(rattle(1, j, 440), .115 * j, .6 + .4 * (j % 3 == 0)) for j in range(9)], (norm(choir([65], .8, .7, .2, .3, 'u', 'o', 2, 3).mean(0)), .05, .35)))
S('nine_cradle', 'boss', 2, -15, lambda r, i: M((creak(r, .5, 150), 0, .9), (creak(r, .55, 185), .55, 1), (whoosh(r, 1.15, 90, 700, 200, 2., .85), 0, .7), *[(rattle(.8, j), a, .5) for j, a in enumerate((.0, .55, 1.02))]))

# 无相：三副嗓子一个人(按阶段变调)。借脸=一张张抢着开口、末了瓷面扣上；敕令=三声朝钟，随后每枚玉玺落下各有哨音；余烬=一口气吸尽。
# 会砸死人的(玉玺、余烬)都在落下前 0.3 秒收气一顿、亮同一声“铮”：听到它就动。落下声另做，时长由事件给的 time 对齐，见 table.ts
fam('boss_wuxiang', 'boss', 142, 'oua', .92, .2, 1.3, .3, 1.7, dur=1.8, cho=3, loud=8, cnts=LEAN, extra=lambda r, k: M((whoosh(r, D_(k) * 1.6, 300, 1100, 250, 1.8), 0, .4), (zhong(45, .7, 1.8), 0, .4 * (k in ('aggro', 'death'))), (flame(r, D_(k) + .2, 500, 30), 0, .35)))
NOW = lambda r: zheng(r, 3100, .32)
S('wx_windup', 'boss', 2, -16, lambda r, i: M((suck(r, .7, 140, 1900), 0, .9), (voice(r, .65, [(0, 120), (1, 260)], 'uo', .95, .2, 1.4, .2, 1.6, chorus=2), 0, .7), (jade(r, 1320, .15), .58, .5)))
S('wx_borrow', 'boss', 1, -13.5, lambda r, i: M(*[(voice(r, .34, [(0, f), (.4, f * 1.25), (1, f * .85)], v, z, .3, .4, .1, 1.9), a, .7 + .05 * j) for j, (a, f, v, z) in enumerate(((0, 150, 'ao', .95), (.24, 520, 'ua', 1.35), (.45, 95, 'or', .75), (.6, 330, 'ie', 1.15), (.71, 210, 'oa', 1.)))], (suck(r, 1.05, 100, 1600), 0, .6), (clay(r, 900, .1, 3), 1.08, 1.2), (jade(r, 1175, .3), 1.09, .6)))
S('wx_decree', 'boss', 1, -13, lambda r, i: M(*[(zhong(m, .95, 1.5 - a, 3), a, .7 + .1 * j) for j, (a, m) in enumerate(((0, 45), (.35, 48), (.65, 52)))], (norm(choir([45, 52, 57], 1.2, .9, 1.2, .1, 'm', 'a', 3, 7).mean(0)), 0, .6)))
S('wx_ember', 'boss', 1, -12, lambda r, i: M((flame(r, 1.22, 700, 90, 1.1), 0, .9), (suck(r, 1.24, 60, 5000), 0, .9), (norm(modes([J(r, 147, .01), J(r, 220, .01), J(r, 294, .01)], [1, .7, .5], [9] * 3, 1.25, r, glide=lambda t: 1 + .8 * t ** 1.5)) * np.linspace(.05, 1, n(1.25), dtype=f32), 0, .6), (NOW(r), 1.3, 1.6)))
S('wx_mask_break', 'boss', 1, -11, lambda r, i: M((clay(r, 760, .22, 24), 0, 1.2), (crack(r, 700, 9000, .05), 0, 1), (dong(r, 50, .45, 3.4, 1.1, 1), .004, 1), (grains(r, .5, 50, 1200, 6500, .007, tonal=.5), .03, .7)))
S('wx_seal_fall', 'boss', 1, -14, lambda r, i: M((whoosh(r, .8, 3400, 1500, 300, 1.1, .8), 0, .9), (norm(modes([J(r, 1240, .01), J(r, 1860, .01)], [1, .4], [9, 9], .8, r, glide=lambda t: 1 - .55 * t)) * np.linspace(.2, 1, n(.8), dtype=f32), 0, .5), (NOW(r), .82, 1.5)))  # 落地前 1.1 秒起
S('wx_seal_back', 'boss', 1, -11.5, lambda r, i: M((crack(r, 1800, 11000, .025), 0, 1), (icy(r, .5, 26, 1700, 8000), 0, .9), (jade(r, 1568, .4), 0, 1), (jade(r, 2093, .5), .06, .7), (whoosh(r, .45, 500, 2600, 4200, 1.3, .8), .03, .8)))
S('wx_seal_slam', 'boss', 1, -8.5, lambda r, i: M((crack(r, 600, 12000, .05), 0, 1), (dong(r, 44, .55, 3.8, 1.2, 1, 3), 0, 1.2), *[(jade(r, f, 1.1), .004 * j, .9) for j, f in enumerate((784, 1175, 1568, 2349))], (icy(r, .9, 50, 1800, 9500), .02, 1.), (zhong(50, .9, 1.6), 0, .5)))
S('wx_seal_land', 'boss', 1, -9.5, lambda r, i: rev(M((zhong(33, 1, 2.5), 0, .9), (gong('tam', 1, 9, 2.5), 0, .6), (dong(r, 38, .8, 3.8, 1.2, 1, 3), 0, 1.2), (crack(r, 300, 5000, .07), 0, .8)), 'hall', .25, .8))
S('wx_ember_burst', 'boss', 1, -9.5, lambda r, i: M((zha(r, 1., .6), 0, 1), (flame(r, 1.1, 480, 90, .02), 0, .9), (dong(r, 42, .7, 3.6, 1.1, 1, 3), .003, 1.1), (whoosh(r, 1., 3200, 1500, 220, 2.2, .05, 1), .01, .6)))

# ============ 环境循环(立体声, 无缝) ============
def amb(name, dur, fn): AMB[name] = (dur, fn)
AMB = {}
def _loop(x, f=2.): k = n(f); w = np.sqrt(np.linspace(0, 1, k, dtype=f32)); y = x[:, :-k].copy(); y[:, :k] = y[:, :k] * w + x[:, -k:] * w[::-1]; return y
def bed(r, dur, fc, bw, depth=.4, rate=.25): return np.stack([band_noise(dur, fc, bw, r) * (1 + depth * _w(r, n(dur), rate)).astype(f32) for _ in (0, 1)])
def sprinkle(r, dur, cnt, fn, g=1.):
    y = np.zeros((2, n(dur)), f32)
    for _ in range(cnt):
        x = fn(r); a = r.integers(0, y.shape[1]); p = r.uniform(.1, 1.47); v = g * r.uniform(.25, 1)
        for c, q in ((0, np.cos(p)), (1, np.sin(p))): b = np.arange(a, a + len(x)) % y.shape[1]; y[c, b] += (x * v * q).astype(f32)
    return y
def layers(dur, base, *ev): x = _loop(base); return x + sum(e(x.shape[1] / SR)[:, :x.shape[1]] if callable(e) else e for e in ev)
def _drop(r, lo=900, hi=2600): d = r.uniform(.03, .07); f = np.exp(r.uniform(np.log(lo), np.log(hi))); t = tt(d * 3); return np.sin(phase(f * (1 + .25 * t / d))) .astype(f32) * decay(d * 3, d * 2)
wind = lambda r, d, f=420, bw=1.5, dep=.7: np.stack([stft_shape(white(d, r), (lambda w: lambda fr, t: np.exp(-.5 * (np.log2(np.maximum(fr, 9) / (f * 2 ** (.9 * w(t)))) / (bw / 2)) ** 2) * (1 + dep * w(t)))((lambda xs, ys: lambda t: np.interp(t, xs, ys))(np.arange(0, d + 3, 1.3), r.uniform(-1, 1, len(np.arange(0, d + 3, 1.3)))))) for _ in (0, 1)])
amb('rain', 18, lambda r, d: layers(d, bed(r, d, 3600, 2.6, .2) * .5 + bed(r, d, 500, 2.4, .3) * .35 + wind(r, d, 260) * .4, lambda L: sprinkle(r, L, 420, lambda r: _drop(r, 1100, 5000), .28), lambda L: sprinkle(r, L, 60, lambda r: bubbles(r, .1, 2, 400, 1200), .25)))
amb('wind', 18, lambda r, d: layers(d, wind(r, d, 330) + wind(r, d, 900, .8) * .35 + bed(r, d, 120, 1.5) * .4))
amb('bamboo', 18, lambda r, d: layers(d, wind(r, d, 420) * .6 + bed(r, d, 4200, 1.5, .9, .5) * .22, lambda L: sprinkle(r, L, 16, lambda r: creak(r, r.uniform(.4, 1.1), r.uniform(250, 520)), .3), lambda L: sprinkle(r, L, 22, lambda r: wood(r.uniform(350, 800), .6), .3), lambda L: sprinkle(r, L, 50, lambda r: paper(r, .3), .12)))
amb('water', 18, lambda r, d: layers(d, bed(r, d, 380, 1.8, .4) * .5 + bed(r, d, 1500, 1.5, .5, .8) * .25 + wind(r, d, 200) * .3, lambda L: sprinkle(r, L, 70, lambda r: bubbles(r, .4, 5, 180, 700), .3), lambda L: sprinkle(r, L, 20, lambda r: rev(_drop(r), 'cave', .6, 1.), .5)))
amb('snow', 18, lambda r, d: layers(d, wind(r, d, 700, .7, .95) * .8 + wind(r, d, 260) * .8 + bed(r, d, 5200, 1.3, .8, .4) * .14))
amb('dungeon', 20, lambda r, d: layers(d, bed(r, d, 70, 1.2, .5) * .9 + wind(r, d, 180, 1., .8) * .5, lambda L: sprinkle(r, L, 12, lambda r: rev(_drop(r, 700, 1800), 'cave', .7, 2.), .55), lambda L: sprinkle(r, L, 3, lambda r: rev(stonegrind(r, .8, 150), 'cave', .6, 2.), .2), lambda L: sprinkle(r, L, 3, lambda r: rev(voice(r, 1.6, [(0, 180), (1, 120)], 'uo', .9, .2, 2., 0, 1.1, chorus=2), 'void', .8, 2.5), .15)))
amb('town', 20, lambda r, d: layers(d, wind(r, d, 300) * .45 + bed(r, d, 330, 2., .5, .6) * .25, lambda L: sprinkle(r, L, 5, lambda r: rev(hammer(r, 0, 620), 'hall', .6, 1.), .16), lambda L: sprinkle(r, L, 50, lambda r: grains(r, .2, 5, 1500, 6000, .003), .10), lambda L: sprinkle(r, L, 5, lambda r: zhong(int(r.choice([86, 88, 91])), .4, 2.), .10), lambda L: sprinkle(r, L, 4, lambda r: lp(creak(r, .7, 220), 1500), .15)))
def _bird(r, kind):
    """山道晨鸟：0 画眉(滑音短句) 1 双音应答 2 远处布谷"""
    y = np.zeros(n(1.6), f32); base = r.uniform(2600, 4200)
    ev = [(j * r.uniform(.11, .16), base * r.uniform(.8, 1.3), r.uniform(.8, 1.35), r.uniform(.05, .1)) for j in range(int(r.integers(3, 7)))] if kind == 0 else [(0, base, .92, .12), (.17, base * 1.19, .95, .16)] if kind == 1 else [(0, 700, .99, .2), (.33, 560, .98, .3)]
    for a, f, g, d in ev: t = tt(d); x = np.sin(phase(f * np.interp(t / d, [0, .4, 1], [1, (1 + g) / 2 * 1.04, g]))) * np.sin(np.pi * t / d) ** 1.2; k = n(a); y[k:k + len(x)] += x.astype(f32)[:len(y) - k]
    return y
amb('morning', 24, lambda r, d: layers(d, wind(r, d, 480, 1.4, .6) * .42 + bed(r, d, 1900, 1.6, .35, .9) * .16 + bed(r, d, 5200, 1.2, .8, .4) * .05, lambda L: sprinkle(r, L, 90, lambda r: bubbles(r, .3, 3, 500, 1700), .09), lambda L: sprinkle(r, L, 13, lambda r: rev(_bird(r, 0), 'hall', .35, .8), .22), lambda L: sprinkle(r, L, 7, lambda r: rev(_bird(r, 1), 'hall', .4, .8), .2), lambda L: sprinkle(r, L, 3, lambda r: rev(lp(_bird(r, 2), 1500), 'hall', .6, 1.2), .3)))
amb('dusk', 20, lambda r, d: layers(d, wind(r, d, 300) * .5 + bed(r, d, 170, 1.5) * .25, lambda L: sprinkle(r, L, 26, lambda r: cicada(r, r.uniform(.5, 1.1), r.uniform(4200, 5000), 14) * f32(.6), .06), lambda L: sprinkle(r, L, 80, lambda r: grains(r, .2, 5, 1200, 6000, .003), .12), lambda L: sprinkle(r, L, 5, lambda r: paper(r, .5, 12), .12), lambda L: sprinkle(r, L, 2, lambda r: rev(lp(creak(r, .8, 200), 1500), 'hall', .5, 1.), .16)))
amb('void', 20, lambda r, d: layers(d, bed(r, d, 90, 1., .5) * .7 + wind(r, d, 500, .5, .9) * .4, lambda L: sprinkle(r, L, 7, lambda r: bowl(int(r.choice([50, 57, 60, 62])), .5, 5), .3), lambda L: sprinkle(r, L, 60, lambda r: grains(r, .15, 4, 2000, 7000, .003), .10)))

# ============ 渲染 ============
TUNED = re.compile('hit_edge|hex_|knock_four|wx_(borrow|decree|ember|seal)|ink_|nine_open|nine_hush|lamp_kindle|lift_warn|weasel_thanks|land_|pick_|equip_jade|step_|mob_summon|giant_on')
def vary(x, r, i):
    """同一音效的变体拉开差异：变速(音高+时长) + 随机倾斜 EQ；有音高的音效除外"""
    q = [1, .925, 1.075, .965, 1.035][i % 5]; x = np.interp(np.arange(int(len(x) / q)) * q, np.arange(len(x)), x).astype(f32); t = [0, .22, -.2, -.3, .28][i % 5] * r.uniform(.8, 1.2)
    return eq(x, lambda f: np.clip((np.maximum(f, 40) / 700) ** t, .4, 2.5))
MARK = .03; GAP = .06
def finish(x, loud):
    x = fade(np.asarray(x, f32) - f32(np.mean(x)), .0003, .012); thr = np.abs(x).max() * .0035; k = np.nonzero(np.abs(x) > thr)[0]; x = x[max(0, k[0] - 24):k[-1] + 1]; x = hp(x, 26); x = fade(x, .0003, min(.03, len(x) / SR * .2))
    y = x * f32(db(loud - max_momentary(x))); return limiter(y, db(-1.5), .0015, .06)[0]
def build(pack):
    import zlib; parts = [np.zeros(n(.12), f32)]; parts[0][n(MARK)] = .9; pos = len(parts[0]); info = {}; clips = {}
    for id, (p, k, loud, fn) in DEF.items():
        if p != pack: continue
        L = []
        for i in range(k):
            r = rng(zlib.crc32(f'{id}#{i}'.encode())); y = fn(r, i); y = finish(vary(y, r, i) if k > 1 and pack not in ('ui',) and not TUNED.match(id) else y, loud); clips[f'{id}#{i}'] = y; L.append([round((pos - n(MARK)) / SR, 5), round(len(y) / SR, 4)]); parts += [y, np.zeros(n(GAP), f32)]; pos += len(y) + n(GAP)
        info[id] = L
    x = np.concatenate(parts); np.savez(f'{TMP}/sfx_{pack}.npz', **clips); json.dump(dict(mark=MARK, dur=len(x) / SR, clips=info), open(f'{TMP}/sfx_{pack}.json', 'w')); encode(x, f'{OUT}/sfx/{pack}.m4a', 32 if pack.startswith('mob') else 40); print(pack, len(clips), f'{len(x) / SR:.1f}s', flush=True)
def build_amb():
    info = {}
    for i, (k, (d, fn)) in enumerate(AMB.items()):
        x = fn(rng(900 + i), d); L = x.shape[1]; x = np.concatenate([x] * 3, 1); x = hp(x, 30)[:, L:2 * L]; x = x * f32(db(-30 - lufs(x))); x = limiter(np.concatenate([x[:, -n(1):], x, x[:, :n(1)]], 1), .7)[:, n(1):-n(1)]
        np.save(f'{TMP}/amb_{k}.npy', x); encode(np.concatenate([x[:, -n(.25):], x, x[:, :n(.25)]], 1), f'{OUT}/amb/{k}.m4a', 40); info[k] = dict(start=.25, length=L / SR); print('amb', k, f'{L / SR:.1f}s', flush=True)
    json.dump(info, open(f'{TMP}/amb.json', 'w'))
PACKS = list(dict.fromkeys(v[0] for v in DEF.values()))
if __name__ == '__main__':
    os.makedirs(TMP, exist_ok=True); a = sys.argv[1:]
    if a[:1] == ['--one']: build_amb() if a[1] == 'amb' else build(a[1])
    else: from music import fanout; fanout(__file__, a or PACKS + ['amb'])
