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
    """仙器：先抽空(吸气) → 重锤落地 → 余烬动机上行(根-五-小七-八度) 编钟 + 人声绽放 + 高磬星雨"""
    t0 = .34; seq = (0, 7, 10, 14, 19) if not green else (0, 5, 7, 12, 17); P = [(suck(r, t0, 180, 5200), 0, .55), (boom(1, 2.6, i), t0, 1.), (drum('da', 1, i), t0, .8), (shing(r, .9, 2900), t0, .5), (gong('da', .8, i, 3.2), t0, .35)]
    P += [(zhong(root + q, .85, 3, j), t0 + .02 + .115 * j, .62 - .03 * j) for j, q in enumerate(seq)] + [(qing(root + 24 + q, .6, 2, j), t0 + .55 + .07 * j, .16) for j, q in enumerate((0, 7, 12, 19, 24, 31))]
    P += [(choir([root, root + 7, root + 12, root + 16 * (not green) + 17 * green], 1.7, .9, .35, 1.4, 'o', 'a', 4, i).mean(0), t0 + .1, 2.6)]
    if anc: P += [(gong('tam', 1, i, 4.5), t0, .6), (horn([root - 24, root - 12], 1.4, 1, .1, 1.2, seed=i).mean(0), t0 + .05, 1.6), (boom(1, 3, i + 5), t0 + .62, .8), (zhong(root - 12, 1, 4, 9), t0 + .62, .6)]
    return rev(M(*P), 'hall', .42, 2.)
S('land_legendary', 'loot', 3, -12.5, lambda r, i: legendary(r, i, [62, 60, 64][i])); S('land_set', 'loot', 2, -13, lambda r, i: legendary(r, i, [64, 62][i], green=True)); S('land_ancient', 'loot', 1, -11, lambda r, i: legendary(r, i, 62, True))
S('land_gold', 'loot', 4, -33, lambda r, i: M(*[(modes([J(r, 2700, .15) * q for q in (1, 1.5, 2.2)], [1, .6, .3], [.14, .1, .06], .2, r), r.uniform(0, .16), .7) for _ in range(4)]))
S('land_gem', 'loot', 3, -28, lambda r, i: M((jade(r, 2300, .4), 0, .8), (jade(r, 2950, .4), .08, .5), (jade(r, 2300, .2), .15, .3)))
S('land_material', 'loot', 3, -34, lambda r, i: M((grains(r, .15, 14, 600, 3000), 0, .7), (thump(r, 160, .5, .08), 0, .6)))
S('pick_item', 'loot', 3, -30, lambda r, i: M((paper(r, .14, hi=3500), 0, .7), (clang(r, 820, .16), .04, .35), (whoosh(r, .16, 400, 1400), 0, .4)))
S('pick_legendary', 'loot', 1, -20, lambda r, i: rev(M((shing(r, .6, 3000), 0, .6), (thump(r, 70, 2, .4), 0, .9), (zhong(74, .8, 2), .04, .5), (zhong(81, .8, 2), .16, .5)), 'hall', .35))
S('pick_gold', 'loot', 5, -33, lambda r, i: M(*[(modes([J(r, 3300 + 160 * i, .04) * q for q in (1, 1.47, 2.13)], [1, .6, .35], [.16, .11, .07], .24, r), .035 * j, .8 - .2 * j) for j in range(2)]))
S('pick_gem', 'loot', 2, -27, lambda r, i: M((jade(r, 1980, .5), 0, .8), (jade(r, 2960, .6), .07, .8)))
S('pick_material', 'loot', 3, -35, lambda r, i: M((paper(r, .1), 0, .5), (jade(r, 1300, .08), .02, .5)))
S('pick_orb', 'loot', 3, -29, lambda r, i: M((bubbles(r, .16, 5, 300, 700), 0, .6), (tone(62 + 5 * i, .5, .4), .02, .5), (whoosh(r, .22, 300, 1200), 0, .4)))
S('equip_metal', 'loot', 3, -26, lambda r, i: M((shing(r, .3, 2600), 0, .6), (clang(r, 480, .35), .1, .7), (thump(r, 90, 1, .15), .1, .6)))
S('equip_cloth', 'loot', 3, -28, lambda r, i: M((paper(r, .3, hi=2600), 0, 1), (thump(r, 110, .8, .12), .12, .5)))
S('equip_jade', 'loot', 3, -27, lambda r, i: M((jade(r, 1250, .5), 0, .7), (jade(r, 1870, .6), .05, .7), (paper(r, .1), 0, .3)))
S('salvage', 'loot', 3, -25, lambda r, i: M((clang(r, 380, .3), 0, .8), (grains(r, .5, 50, 1200, 7000, .008), .04, .6), (flame(r, .5, 500, 40), .03, .5), (thump(r, 85, 2, .25), 0, .7)))
hammer = lambda r, i, f=430: M((clang(r, f, .8, .6), 0, 1), (thump(r, 100, 1.5, .18), 0, .8), (grains(r, .25, 20, 3000, 9000, .003), 0, .3))
S('craft_forge', 'loot', 2, -21, lambda r, i: rev(M((hammer(r, i), 0, .8), (hammer(r, i, 450), .28, .9), (hammer(r, i, 410), .56, 1), (flame(r, 1.1, 380, 40), 0, .35), (blade(r, 1900, 1.4), .56, .3)), 'yard', .25))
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
    ice=lambda r: M((crack(r, 2000, 9000, .02), 0, .8), (icy(r, .25, 8), 0, .7), (thump(r, 125, 1, .09), 0, .5)))
for k, f in surf.items(): S(f'hit_{k}', 'common', 4, -24, lambda r, i, f=f: f(r))
S('hit_heavy', 'common', 4, -18, lambda r, i: M((thump(r, 58, 3, .34, .7, 2.6), 0, 1), (crack(r, 250, 2500, .035), 0, .7)))
S('hit_massive', 'common', 3, -13, lambda r, i: rev(M((thump(r, 42, 4, .65, .8, 3), 0, 1), (crack(r, 200, 4000, .07), 0, .8), (grains(r, .45, 40, 300, 3000, .01), .03, .4)), 'yard', .2, .5))
S('crit', 'common', 4, -19, lambda r, i: M((crack(r, 1800, 11000, .025), 0, .9), (blade(r, 3300, .4), 0, .6), (thump(r, 72, 3, .22), 0, .9)))
elem = dict(fire=(lambda r: flame(r, .32, 700, 40, .02), -26), lightning=(lambda r: M((lp(zap(r, .2, 130, 160), 5500), 0, 1), (crack(r, 1200, 7000, .02), 0, .8), (thump(r, 110, 2, .1), 0, .5)), -25), cold=(lambda r: M((icy(r, .4, 11), 0, .8), (band_noise(.25, 5000, 1.2, r, [(0, 1), (.25, 0)]), 0, .4)), -27),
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
S('sword_fly_hit', 'sword', 4, -21, lambda r, i: M((crack(r, 1200, 8000, .02), 0, .8), (blade(r, 2500, .55), 0, .55), (thump(r, 95, 2, .15), 0, .7)))
S('sword_wave_cast', 'sword', 3, -27, lambda r, i: M((suck(r, .2, 300, 2500), 0, .7), (blade(r, 1800, .4), .05, .3)))
S('sword_wave', 'sword', 4, -16, lambda r, i: rev(M((whoosh(r, .6, 250, 3600, 500, 1.9, .16, 1.2), 0, 1), (shing(r, .7, 2300), .02, .55), (thump(r, 52, 3.5, .5), .03, .9), (blade(r, 1400, .9), .04, .3)), 'yard', .2, .4))
S('sword_rain_cast', 'sword', 2, -19, lambda r, i: rev(M(*[(shing(r, .35, 2600 + 260 * j), .07 * j, .45) for j in range(7)], (suck(r, .6, 300, 4000), 0, .5)), 'hall', .3, .6))
S('sword_rain_hit', 'sword', 5, -22, lambda r, i: M((whoosh(r, .12, 2500, 6500, 3500, .8, .7), 0, .5), (crack(r, 700, 6000, .03), .09, .9), (blade(r, 2200 + 200 * i, .5), .09, .45), (thump(r, 85, 2.5, .18), .09, .8), (grains(r, .16, 10, 800, 4000, .005), .1, .4)))
S('sword_dash', 'sword', 3, -18, lambda r, i: M((whoosh(r, .38, 300, 4800, 900, 1.8, .25, 1.4), 0, 1), (shing(r, .5, 3000), .05, .5), (thump(r, 70, 2, .25), 0, .6)))
S('sword_wheel_start', 'sword', 2, -20, lambda r, i: M(*[(cut(r, .2, 3600 + 400 * j), .1 * j, .7) for j in range(4)], (blade(r, 1500, 1.2), 0, .4)))
S('sword_wheel_tick', 'sword', 5, -29, lambda r, i: M((whoosh(r, .2, 1300, 4200, 1600, .8, .5), 0, 1), (blade(r, 2900, .2), .06, .2)))
S('sword_array_place', 'sword', 2, -17, lambda r, i: rev(M(*[(blade(r, 1300 * 1.19 ** j, .9), .06 * j, .4) for j in range(5)], (thump(r, 48, 3, .6), .02, 1), (crack(r, 400, 5000, .05), .02, .5)), 'hall', .3, .7))
S('sword_array_tick', 'sword', 5, -27, lambda r, i: M((cut(r, .16, 5000), 0, .8), (blade(r, 1950, .35), .02, .4)))
S('sword_charge', 'sword', 2, -23, lambda r, i: M((suck(r, .75, 180, 3800), 0, .8), (blade(r, 900, 1.) * np.interp(tt(1.1), [0, .7, 1.1], [0, 1, 0]).astype(f32)[:n(1.1)], 0, .5)))
S('sword_burst', 'sword', 3, -13, lambda r, i: rev(M((crack(r, 500, 9000, .06), 0, .9), (thump(r, 44, 4, .7, .7, 3), 0, 1), (shing(r, .8, 2100), .01, .7), (grains(r, .4, 30, 800, 5000, .008), .05, .4)), 'hall', .25, .6))
S('sword_ult_rise', 'sword', 1, -17, lambda r, i: rev(M((whoosh(r, .8, 250, 5200, 3000, 1.8, .7), 0, 1), (shing(r, 1., 2400), .2, .5), (choir([62, 69, 74], .6, .9, .3, .6, 'a').mean(0), .1, 2)), 'hall', .3, .6))
S('sword_ult_impact', 'sword', 2, -9.5, lambda r, i: rev(M((crack(r, 200, 8000, .12), 0, 1), (boom(1, 3, i), 0, 1.1), (thump(r, 36, 5, 1.1, .8, 3.5), 0, 1), (gong('da', 1, i, 3), 0, .4), (blade(r, 700, 2.2), .02, .5), (grains(r, .9, 90, 250, 4000, .012), .06, .5), (thunder(r, 2.2, .4), .1, .4)), 'hall', .35, 1.4))
S('sword_intent', 'sword', 2, -24, lambda r, i: M(*[(blade(r, 2000 * 1.26 ** j, .8), .05 * j, .5) for j in range(3)], (suck(r, .15), 0, .2)))

# ============ 符修 ============
fu = lambda r: paper(r, .16, 34, 6500)
S('fu_flick', 'talisman', 4, -28, lambda r, i: M((fu(r), 0, 1), (whoosh(r, .18, 700, 2500), .02, .5)))
S('fire_shot', 'talisman', 4, -22, lambda r, i: M((fu(r), 0, .35), (flame(r, .42, 620, 35, .05), .02, 1), (thump(r, 95, 2, .15), .02, .5)))
S('fire_hit', 'talisman', 4, -19, lambda r, i: M((flame(r, .5, 480, 60, .015), 0, 1), (thump(r, 68, 3, .28), 0, .9), (crack(r, 400, 4000, .03), 0, .5)))
bolt = lambda r, k=1.: M((crack(r, 1200, 13000, .04), 0, 1), (zap(r, .3 * k, 95, 150), .005, .8), (thump(r, 78, 3, .22), 0, .7))
S('bolt', 'talisman', 5, -20, lambda r, i: bolt(r))
S('thunder_cast', 'talisman', 3, -25, lambda r, i: M((zap(r, .4, 70, 70) * np.linspace(.1, 1, n(.4), dtype=f32), 0, 1), (fu(r), 0, .5), (suck(r, .35, 400, 5000), 0, .4)))
S('chain_thunder', 'talisman', 4, -15, lambda r, i: rev(M((bolt(r, 1.6), 0, 1), (bolt(r), .09, .6), (bolt(r), .19, .45), (thunder(r, 1.4, .6), .02, .6)), 'hall', .2, .5))
S('frost_burst', 'talisman', 3, -17, lambda r, i: rev(M((icy(r, .9, 40, 1500, 9000), 0, .9), (whoosh(r, .5, 700, 5500, 2500, 1.6, .15), 0, .8), (thump(r, 60, 3, .4), 0, .9), (crack(r, 1500, 8000, .05), 0, .6)), 'hall', .25, .5))
S('frost_cast', 'talisman', 3, -26, lambda r, i: M((grains(r, .35, 40, 3000, 9000, .003), 0, .6), (suck(r, .3, 900, 6000), 0, .6), (icy(r, .3, 6), .1, .4)))
S('blink', 'talisman', 3, -21, lambda r, i: M((suck(r, .12, 500, 5000), 0, .6), (whoosh(r, .35, 1800, 500, 200, 1.6, .1, 1), .11, .9), (thump(r, 80, 3, .2), .11, .7), (paper(r, .3, 40), .1, .5)))
S('blink_blast', 'talisman', 3, -17, lambda r, i: M((flame(r, .6, 420, 50, .02), 0, .9), (thump(r, 50, 3.5, .5), 0, 1), (paper(r, .4, 30), .03, .4), (crack(r, 400, 5000, .05), 0, .7)))
S('seal_fall', 'talisman', 2, -21, lambda r, i: M((whoosh(r, .6, 2500, 900, 300, 1.4, .8, 1.2), 0, 1), (stonegrind(r, .5, 160), 0, .4)))
S('seal_impact', 'talisman', 3, -11, lambda r, i: rev(M((thump(r, 38, 4, .95, .8, 3), 0, 1.1), (crack(r, 200, 5000, .09), 0, 1), (grains(r, .8, 80, 250, 2600, .014), .03, .6), (zhong(43, .9, 2.5), 0, .45)), 'hall', .3, .9))
S('firerain_cast', 'talisman', 2, -18, lambda r, i: rev(M((flame(r, 1.1, 350, 40, .5), 0, 1), (suck(r, .5, 150, 2500), 0, .5), (paper(r, .5, 26), 0, .3)), 'hall', .25, .5))
S('meteor_hit', 'talisman', 5, -18, lambda r, i: M((whoosh(r, .16, 2500, 1200, 500, 1.3, .8), 0, .5), (flame(r, .6, 380, 60, .02), .13, .9), (thump(r, 52, 3, .42), .13, 1), (crack(r, 300, 3500, .05), .13, .6)))
S('doll_summon', 'talisman', 2, -22, lambda r, i: M(*[(paper(r, .28, 24), .1 * j, .7) for j in range(3)], (wood(880, .8), .32, .5), (zhong(81, .5, .9), .32, .3)))
S('doll_attack', 'talisman', 4, -30, lambda r, i: M((paper(r, .12, 0, 8000), 0, .9), (whoosh(r, .14, 1200, 3500), 0, .5)))
S('doll_poof', 'talisman', 3, -27, lambda r, i: M((paper(r, .4, 30), 0, .8), (flame(r, .4, 800, 20), 0, .5)))
S('storm_cast', 'talisman', 1, -14, lambda r, i: rev(M((thunder(r, 2.8, .5), .3, 1), (zap(r, .9, 55, 60) * np.linspace(.1, 1, n(.9), dtype=f32), 0, .6), (choir([50, 57, 63], 1.1, .9, .3, .8, 'a').mean(0), .1, 2)), 'hall', .3, .8))
S('storm_strike', 'talisman', 5, -14, lambda r, i: rev(M((bolt(r, 1.4), 0, 1), (thunder(r, 1.6, 1), 0, .8), (thump(r, 45, 4, .5), 0, .9)), 'hall', .2, .5))

# ============ 体修 ============
shout = lambda r, d=.25, f=175: voice(r, d, [(0, f), (.2, f * 1.35), (1, f * .8)], 'ao', .92, .45, .35, .25, 2.2)
S('fist1', 'monk', 4, -22, lambda r, i: M((whoosh(r, .2, 300, 1300, 400, 1.5, .35), 0, 1), (thump(r, 90, 2, .14), .05, .7)))
S('fist2', 'monk', 4, -21, lambda r, i: M((whoosh(r, .2, 350, 1600, 450, 1.5, .35), 0, 1), (thump(r, 80, 2.2, .16), .05, .8)))
S('fist3', 'monk', 4, -15, lambda r, i: M((thump(r, 46, 4, .55, .7, 3), .03, 1), (whoosh(r, .3, 250, 1500, 350, 1.8, .2), 0, .8), (crack(r, 250, 2800, .06), .03, .7), (shout(r, .22), .0, .3)))
S('palm_quake', 'monk', 4, -16, lambda r, i: M((thump(r, 48, 3.5, .5, .6, 2.8), 0, 1), (grains(r, .5, 45, 250, 2200, .012), .02, .7), (crack(r, 200, 2000, .05), 0, .7)))
S('fissure', 'monk', 3, -12.5, lambda r, i: rev(M((thump(r, 40, 4, .8, .7, 3), 0, 1), (crack(r, 200, 3500, .1), 0, .9), (stonegrind(r, .7, 190), .04, .8), (grains(r, .8, 90, 250, 2500, .013), .05, .7), (shout(r, .3), 0, .25)), 'yard', .25, .5))
S('sweep', 'monk', 4, -17, lambda r, i: M((whoosh(r, .55, 180, 1500, 250, 2., .35), 0, 1.1), (thump(r, 58, 2, .3), .14, .7), (shout(r, .28), .02, .28)))
S('rush', 'monk', 3, -18, lambda r, i: M((whoosh(r, .6, 180, 1700, 400, 2., .5), 0, 1), *[(thump(r, 75, 1.5, .12), .09 * j, .6) for j in range(5)], (shout(r, .3, 160), 0, .3)))
S('rush_hit', 'monk', 3, -13, lambda r, i: M((thump(r, 42, 4, .6, .8, 3), 0, 1), (clang(r, 230, .7), 0, .5), (crack(r, 250, 4000, .06), 0, .8)))
S('lion_roar', 'monk', 2, -12, lambda r, i: rev(M((voice(r, 1.4, [(0, 130), (.12, 215), (.5, 190), (1, 95)], 'oar', .74, .7, .6, .6, 3.5, chorus=3), 0, 1), (thump(r, 45, 2, .7), .04, .8), (whoosh(r, 1.1, 200, 1800, 300, 2.2, .2), 0, .4), (gong('da', .6, i, 2), .04, .25)), 'hall', .35, 1.))
S('iron_shirt', 'monk', 2, -19, lambda r, i: rev(M((clang(r, 300, 1., .5), 0, .8), (zhong(50, .9, 2), .01, .7), (thump(r, 65, 2, .3), 0, .7)), 'yard', .25, .4))
S('reflect', 'monk', 4, -26, lambda r, i: M((clang(r, 480, .3), 0, .9), (zhong(74, .5, .6), 0, .4)))
S('dragon_grab', 'monk', 3, -19, lambda r, i: M((suck(r, .35, 200, 2200), 0, .8), (whoosh(r, .4, 1600, 700, 250, 1.6, .2), .3, .8), (thump(r, 60, 2.5, .35), .33, .9), (shout(r, .22, 190), .28, .3)))
S('giant_on', 'monk', 1, -10, lambda r, i: rev(M((suck(r, .6, 80, 3000), 0, .7), (boom(1, 3.2), .6, 1), (zhong(38, 1, 4), .6, .7), (zhong(50, 1, 4), .6, .6), (gong('tam', 1, 3, 4.5), .6, .6), (choir([38, 45, 50, 57], 1.8, 1, .15, 1.5, 'o', 'a').mean(0), .6, 3), (shout(r, .8, 130), .6, .4)), 'hall', .4, 1.8))
S('giant_off', 'monk', 1, -20, lambda r, i: rev(M((zhong(45, .8, 2.5), 0, .7), (whoosh(r, .9, 2500, 700, 200, 1.6, .1, 1), 0, .7)), 'hall', .35, .6))
S('giant_step', 'monk', 3, -20, lambda r, i: M((thump(r, 40, 2, .4, .3), 0, 1), (grains(r, .25, 18, 250, 1500, .01), .01, .4)))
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
def fam(id, pack, f0, vow, size, rough, breath, sub, drive=2., extra=None, dur=1., loud=0, cho=1, trem=0, gain=1.):
    """extra(r, kind) 叠加种族材质声：纸响、骨响、甲胄、虫翅……"""
    K = dict(aggro=(2, .75, [(0, .8), (.35, 1.35), (1, .75)], -25), attack=(3, .38, [(0, .9), (.25, 1.3), (1, .85)], -26), hurt=(2, .26, [(0, 1.35), (1, .9)], -28), death=(3, .95, [(0, 1.3), (.2, 1.1), (1, .45)], -23))
    for k, (cnt, d, shape, l) in K.items():
        def go(r, i, k=k, d=d, shape=shape):
            v = vow[::-1] if (i % 2 and k != 'death') else vow; y = voice(r, d * dur, [(a, f0 * b) for a, b in shape], v, size, rough, breath, sub, drive, chorus=cho, trem=trem)
            return M((y, 0, gain), (extra(r, k), 0, 1.)) if extra else y
        S(f'{id}_{k}', pack, cnt, l + loud, go)
D_ = lambda k: {'aggro': .6, 'attack': .3, 'hurt': .16, 'death': .8}[k]
fam('walking_corpse', 'mob1', 88, 'orn', .86, .75, .55, .5, extra=lambda r, k: M((grains(r, D_(k), 10, 500, 2000, .008), .02, .2)))
fam('paper_doll', 'mob1', 640, 'iu', 1.35, .25, .9, 0, 1.2, trem=11, gain=.55, extra=lambda r, k: M((paper(r, D_(k), 22), 0, .9), (flame(r, .6, 700, 30), .15, .5 * (k == 'death'))))
fam('hungry_ghost', 'mob1', 330, 'iae', 1.12, .8, .6, .35, 2.6, dur=.8)
fam('yin_spearman', 'mob1', 112, 'ou', .9, .35, .9, .3, cho=2, extra=lambda r, k: M((clang(r, 540, .3), .02, .4), (clang(r, 420, .35), .16, .4 * (k in ('death', 'aggro')))))
fam('foxfire_monk', 'mob1', 105, 'mou'.replace('m', 'n'), .92, .15, .5, .2, 1.4, cho=3, extra=lambda r, k: M((flame(r, D_(k) + .1, 700, 12), 0, .5), (wood(560, .7), 0, .3 * (k == 'aggro'))))
fam('bloat_corpse', 'mob1', 68, 'uor', .7, .8, .4, .7, 2.6, extra=lambda r, k: M((bubbles(r, D_(k), 14, 130, 500), 0, .6)))
fam('soul_caller', 'mob1', 150, 'eoa', .97, .4, .5, .25, cho=2, extra=lambda r, k: M((zhong(86, .5, .6), 0, .28), (paper(r, .2, 25), .02, .3)))
fam('tomb_beast', 'mob1', 58, 'oar', .6, .8, .5, .8, 3., dur=1.3, loud=4, extra=lambda r, k: M((stonegrind(r, D_(k), 200), 0, .8), (grains(r, .7, 40, 250, 2000, .014), .1, .8 * (k == 'death'))))
fam('bamboo_fiend', 'mob2', 210, 'eia', 1.05, .7, .8, .3, gain=.5, extra=lambda r, k: M((creak(r, D_(k) + .1, 420), 0, .9), (wood(760, .8), .03, .4), (grains(r, .5, 22, 900, 4000, .006), .1, .6 * (k == 'death'))))
fam('gu_swarm', 'mob2', 235, 'ei', 1.6, .3, .3, 0, 1.6, trem=31, cho=3, gain=.7, loud=-3, extra=lambda r, k: grains(r, D_(k), 34, 2500, 8000, .003) * .5)
fam('blood_bat', 'mob2', 1500, 'ie', 1.5, .5, .5, .1, 1.8, dur=.6, trem=16, loud=-2, extra=lambda r, k: M((paper(r, D_(k), 18, 2500), 0, .6)))
fam('drowned', 'mob2', 98, 'uoa', .88, .6, .6, .4, trem=9, extra=lambda r, k: M((bubbles(r, D_(k), 16, 180, 800), 0, .8), (splash(r, .4), .02, .4 * (k != 'hurt'))))
fam('snake_archer', 'mob2', 420, 'ie', 1.15, .2, 2.4, 0, 1.3, extra=lambda r, k: band_noise(D_(k), 5200, .9, r, [(0, 0), (.04, 1), (D_(k), 0)]) * .5)
fam('puppet_brute', 'mob2', 74, 'or', .72, .5, .3, .6, dur=1.2, gain=.6, loud=2, extra=lambda r, k: M((creak(r, D_(k) + .2, 150), 0, .9), (wood(210, .9), .03, .7), (wood(260, .9), .15, .5)))
fam('venom_toad', 'mob2', 95, 'or', .8, .3, .2, .6, 2.6, trem=24, extra=lambda r, k: M((bubbles(r, D_(k), 8, 150, 500), .05, .5)))
fam('gu_shaman', 'mob2', 205, 'aei', 1.05, .5, .4, .2, extra=lambda r, k: M((grains(r, D_(k), 12, 1800, 4000, .02, tonal=.9), 0, .4)))
fam('snow_ape', 'mob3', 110, 'oae', .72, .7, .5, .6, 3., dur=1.2, loud=2)
fam('ice_bone_swordsman', 'mob3', 170, 'eu', 1., .4, 1.3, .1, gain=.45, extra=lambda r, k: M((icy(r, D_(k), 12), 0, .6), (grains(r, D_(k), 14, 900, 3500, .007, tonal=.5), 0, .9)))
fam('heaven_remnant', 'mob3', 122, 'oa', .9, .3, .5, .3, cho=3, extra=lambda r, k: M((clang(r, 420, .5), .02, .45), (zhong(57, .5, .9), 0, .3)))
fam('thunder_crow', 'mob3', 560, 'ar', 1.2, .9, .6, .5, 3., dur=.7, extra=lambda r, k: M((zap(r, D_(k), 140, 40), 0, .5)))
fam('fallen_immortal', 'mob3', 190, 'uoa', 1., .1, .7, .1, 1.3, cho=3, extra=lambda r, k: M((tone(81, .6, .5), 0, .2), (suck(r, .3, 500, 3000), 0, .3)))
fam('heaven_colossus', 'mob3', 52, 'oar', .56, .5, .4, .8, 3., dur=1.5, cho=2, loud=5, extra=lambda r, k: M((clang(r, 170, .9, .5), .02, .7), (zhong(38, .8, 1.4), 0, .4)))
fam('ember_spirit', 'mob3', 360, 'iue', 1.2, .5, 1.8, 0, 1.5, gain=.6, extra=lambda r, k: flame(r, D_(k) + .15, 800, 45, .05))
fam('faceless', 'mob3', 165, 'uai', 1., .2, 1.6, .1, 1.3, cho=2, trem=7, extra=lambda r, k: suck(r, D_(k), 300, 2500) * f32(.5))
fam('boss_corpse_immortal', 'boss', 82, 'oan', .78, .55, .6, .5, 2.4, dur=2., cho=3, loud=9, extra=lambda r, k: M((zhong(43, .9, 2 if k in ('aggro', 'death') else .6), 0, .5), (paper(r, D_(k) * 1.5, 20), 0, .3)))
fam('boss_nine_infant', 'boss', 260, 'eai', .95, .8, .7, .7, 2.8, dur=1.9, cho=4, loud=9, extra=lambda r, k: M((voice(r, D_(k) * 1.8, [(0, 60), (1, 45)], 'or', .55, .8, .5, .8, 3), 0, .8), (bubbles(r, D_(k) * 1.5, 24, 120, 600), 0, .4)))
fam('boss_wuxiang', 'boss', 65, 'oau', .7, .25, .7, .6, 2.2, dur=2.2, cho=4, loud=9.5, extra=lambda r, k: M((choir([38, 45, 51], D_(k) * 1.6, 1, .08, .8, 'a').mean(0), 0, 2), *([(gong('tam', .9, 3, 2.5), 0, .4)] if k in ('aggro', 'death') else [])))
# Boss 招式
S('boss_bell', 'boss', 2, -14, lambda r, i: rev(M((zhong([43, 42][i], 1, 4.5, i), 0, 1), (zhong([55, 54][i], .8, 3, i), 0, .4), (thump(r, 45, 2, .5), 0, .6)), 'temple', .4))
S('boss_talisman_storm', 'boss', 2, -18, lambda r, i: M(*[(paper(r, .5, 26 + 3 * j), .12 * j, .7) for j in range(5)], (whoosh(r, 1.1, 300, 2500, 500, 2), 0, .7)))
S('boss_tentacle', 'boss', 3, -14, lambda r, i: M((whoosh(r, .45, 150, 900, 250, 2, .7), 0, .7), (thump(r, 40, 4, .7, .7, 3), .3, 1), (splash(r, .6, 350), .3, .9)))
S('boss_volley', 'boss', 3, -19, lambda r, i: M(*[(splash(r, .2, 800), .09 * j, .6) for j in range(5)], (voice(r, .5, [(0, 120), (1, 200)], 'ua', .7, .7, .6, .5, 2.6), 0, .8)))
S('boss_screech', 'boss', 2, -12, lambda r, i: rev(voice(r, 1.5, [(0, 480), (.15, 980), (.6, 860), (1, 300)], 'iea', .95, .8, .8, .5, 3.2, chorus=5, trem=13), 'cave', .3, .7))
S('boss_egg', 'boss', 4, -20, lambda r, i: M((splash(r, .4, 450), 0, 1), (crack(r, 700, 4000, .04), 0, .7), (bubbles(r, .3, 12, 200, 900), .03, .6)))
S('boss_blade', 'boss', 3, -12, lambda r, i: rev(M((whoosh(r, .7, 140, 1600, 200, 2.2, .45), 0, 1), (shing(r, .9, 1500), .15, .5), (thump(r, 38, 4, .8, .7, 3), .32, 1)), 'hall', .3, .6))
S('boss_ember_rain', 'boss', 2, -15, lambda r, i: rev(M((flame(r, 1.6, 300, 90, .3), 0, 1), (thunder(r, 1.8, .2), 0, .5), (choir([50, 51, 57], .9, .8, .2, .8, 'a').mean(0), .1, 1.6)), 'hall', .3, .6))
S('boss_void', 'boss', 2, -14, lambda r, i: rev(M((suck(r, 1.4, 60, 2200), 0, 1), (voice(r, 1.4, [(0, 140), (1, 50)], 'aou', .7, .3, 1, .5, 2, chorus=3), 0, .6), (boom(1, 2.5), 1.35, 1)), 'void', .3, .8))
S('boss_silence', 'boss', 1, -16, lambda r, i: rev(M((tone(88, 2.5, 2.2), 0, .35), (tone(89, 2.5, 2.2), 0, .3), (boom(.9), 0, .9), (suck(r, .8, 3000, 200), .1, .4)), 'void', .4))
S('boss_shock', 'boss', 3, -11.5, lambda r, i: rev(M((thump(r, 36, 5, 1., .9, 3.4), 0, 1), (crack(r, 180, 5000, .1), 0, .9), (gong('da', .9, i, 2), 0, .35), (grains(r, .8, 70, 220, 2500, .014), .03, .5)), 'hall', .3, .8))
S('boss_laugh', 'boss', 2, -16, lambda r, i: rev(M(*[(voice(r, .24, [(0, 120 - 6 * j), (1, 84 - 5 * j)], 'ao', .78, .5, .5, .4, 2.4, chorus=3), .25 * j, .9 - .08 * j) for j in range(6)]), 'temple', .4))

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
amb('void', 20, lambda r, d: layers(d, bed(r, d, 90, 1., .5) * .7 + wind(r, d, 500, .5, .9) * .4, lambda L: sprinkle(r, L, 7, lambda r: bowl(int(r.choice([50, 57, 60, 62])), .5, 5), .3), lambda L: sprinkle(r, L, 60, lambda r: grains(r, .15, 4, 2000, 7000, .003), .10)))

# ============ 渲染 ============
TUNED = re.compile('land_|pick_|equip_jade|step_|mob_summon|giant_on')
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
