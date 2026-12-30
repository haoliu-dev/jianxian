"""《烬霄录》配乐。
"余烬"主题(记作 D 羽)：
  E1 问 D A C'| Bb A G A   —— 五度跃起、触到小七度后叹息下落（火星升起又坠）
  E2 答 F G A | G F C D
  E3 扬 A C D | F E D C
  E4 落 Bb A G F | E F D
各曲以移调/增值/变形引用：明=同一旋律改配宫调和声(Bb/F、C/G)，暗=羽调原和声。镇=大调化(愈合)，幕一野外=G 宫清晨，幕二=降五度(腐化)，司命=增值钟声，Boss3=完整合唱。
用法: python music.py [曲名...]"""
import sys, json
from score import *

E1 = 'D4:1.5 A4:.5 C5:2v | Bb4:.5 A4:.5 G4:1 A4:2 |'
E2 = 'F4:1.5 G4:.5 A4:2v | G4:.5 F4:.5 C4:1 D4:2 |'
E3 = 'A4:1.5 C5:.5 D5:2v | F5:.5 E5:.5 D5:1 C5:2 |'
E4 = 'Bb4:1.5 A4:.5 G4:1 F4:1 | E4:.5 F4:.5 D4:3v |'
H12 = 'D2m:4 G2m9:2 D2m:2 | F2M:4 | C2s2:2 D2m:2 '
H34 = 'F2M:4 | Bb1M7:4 | G2m:2 Bb1M:2 | A1s4:1 D2m:3 '
def aug(s, k): return re.sub(r':([\d.]*\d)', lambda m: ':' + format(float(m[1]) * k, '.4g'), s)

da = lambda v, i: drum('da', v, i); tang = lambda v, i: drum('tang', v, i); tom = lambda v, i: drum('tom', v, i); hua = lambda v, i: drum('hua', v, i); sub = lambda v, i: drum('sub', v, i)
rm = lambda v, i: rim(v, i); xl = lambda v, i: gong('xiao', v, i); sh = lambda v, i: shaker(v, .09, i); mu = lambda v, i: wood(620 + 14 * i, v, i); mu2 = lambda v, i: wood(980 + 10 * i, v, i)

def title():
    T = Track('title', 58, 4, 28, 'valley', -18, 1.1, 1)
    T.put(gong('tam', .45, 1), 0, .22, 0, .5, 'gong'); T.pad('D2:8 D2:8 D2:8 D2:8 D2:8', 0, drone, .34, .3, vel=.5, bright=.12)
    T.pl('D3,D2:3 A3:1hp | D4:2h A3:2sv |', 0, g=.5); T.pl(E1 + E2 + E1 + 'F4:1.5 G4:.5g A4:2v | C5:.5 A4:.5 G4:1f D4:2v |', 2, g=.62, tr=-12, vel=.8, pan=-.1)
    T.pl('D2:4 G2:2 D2:2 F2:4 C2:2 D2:2 D2:4 G2:2 D2:2 F2:4 C2:2 D2:2', 2, g=.42, vel=.6, pan=.12)
    T.pl('r:3 A4:.5hp D5:.5hp r:4 r:3 A4:.5hp C5:.5hp r:4 r:3 A4:.5hp D5:.5hp r:4 r:6 D5:2hp', 2, g=.26, pan=.35, send=.6)
    # B 箫唱主题，弦乐承接和声
    T.pad(H12 + H34, 10, strings, .40, .45, vel=.55, bright=.2, att=1.4, rel=1.8)
    T.mel(E1 + E2 + E3 + E4, 10, 'xiao', .30, -.15, .65)
    T.pl('D2,A2:2 F3:1 A3:1 | G2:2 D3:2 | F2,C3:2 A3:1 C4:1 | C2:2 D2:2 | F2:2 C3:1 A3:1 | Bb1:2 F2:1 D3:1 | G2:2 Bb2:2 | A2:1 D2:3 ', 10, g=.40, pan=.15)
    # C 高潮：人声与二胡，大鼓远雷
    T.pad('Bb1M7:4 F2M:4 G2m9:4 D2m:4 Bb1M:4 A1s4:2 A1M:2', 18, choir, .85, .55, tr=12, vel=.75, vow='o', to='a', att=1.0, rel=1.8)
    T.pad('Bb1M:4 F2M:4 G2m:4 D2m:4 Bb1M:4 A1s4:4', 18, strings, .5, .4, vel=.75, bright=.45, att=.8, rel=1.4); T.pad('Bb1:4 F1:4 G1:4 D2:4 Bb1:4 A1:4', 18, strings, .5, .15, reg='low', vel=.8, bright=.2, voices=4, pick=(0, 1))
    T.mel('D5:1.5 A5:.5 C6:2v | Bb5:.5 A5:.5 F5:1 A5:2v | G5:1.5 A5:.5 Bb5:1 A5:1 | F5:.5 G5:.5 D5:3v | F5:1.5 E5:.5 D5:1 F5:1 | E5:1 D5:1 E5:1.5v C#5:.5, |', 18, 'erhu', .30, .12, .6, tr=-12)
    T.pat('X...o...|O.......|X...o...|O..o..o.|X...o...|X.x.xxoX', da, 18, .5, .42, 0, .4); T.put(gong('da', .5, 2), 72, .24, .1, .5, 'gong'); T.put(cymbal(.4, 3.5, 3, 2.0), 72 - 2, .10, .2, .5, 'cym'); T.put(boom(.8), 96, .4, 0, .35, 'boom')
    # 尾：泛音碎片，回到空
    T.pad('D2m:8 D2s2:8', 24, strings, .30, .5, vel=.4, bright=.1, att=1.5, rel=3)
    T.pl('D3,D2:2 A3:1 C4:1v | Bb3:1 A3:1 G3:2s | r:1 D4:1h A4:2h | D5:4h', 24, g=.5, vel=.6); T.mel('r:8 A4:1.5p G4:.5p D4:4pv', 24, 'xiao', .2, -.2, .8)
    return {'title': T}

def broken(T, ch, bar, pat, g=.3, kind='zheng', pan=.3, step=.5, vel=.55, send=.4, ring=2.4, tr=12):
    """随和弦的分解音型。pat 为和弦音序号(0 根 1 五 2 八 3 三/色彩 4 高五)，-1 休止"""
    for t, d, r, ms in chords(ch)[0]:
        tones = [r + tr, ms[1] + tr, ms[2] + tr, ms[3] + tr, ms[1] + tr + 12]
        for i in range(int(round(d / step))):
            q = pat[i % len(pat)]
            if q >= 0: T.k += 1; T.put(pluck(tones[q], ring, vel + .14 * (i % 4 == 0) + T.r.uniform(-.05, .05), kind, '', T.k % 24), bar * T.bpb + t + i * step, g, pan, send, kind, T.hum(7))
def gliss(T, beat, lo, hi, g=.22, pan=.2, dur=.7, scale=(0, 2, 4, 7, 9), root=67):
    """古筝刮奏：沿五声音阶扫弦，落在 beat 上"""
    ns = [m for m in range(lo, hi + 1) if (m - root) % 12 in scale]; ns = ns if dur > 0 else ns[::-1]
    for i, m in enumerate(ns): T.put(pluck(m, 1.6, .35 + .4 * i / len(ns), 'zheng', '', i), beat, g, pan, .5, 'zheng', -abs(dur) * (1 - (i / len(ns)) ** .8))
def town():
    T = Track('town', 76, 4, 30, 'yard', -21, 1.0, 2, air=4)  # 栖霞镇：傍晚金色暖阳。F 宫，筝铺水面、笛唱主题、弦乐托底、二胡道不舍
    har = 'F2M:4 D2m7:4 Bb1M7:4 C2s4:2 C2M:2 F2M:4 D2m7:4 G2m7:4 C2s4:2 C2M:2 '; harB = 'Bb1M7:4 F2M:4 G2m7:4 D2m7:4 Bb1M:4 F2M:2 D2m:2 G2m7:4 C2s4:2 C2M:2 '
    broken(T, 'F2M:4 Bb1M7:4 ' + har, 0, [0, 1, 2, 3, 4, 3, 2, 1], .32); broken(T, har, 10, [0, 1, 2, 4, 3, 2, 1, 2], .27); broken(T, harB, 18, [0, 1, 3, 2, 4, 2, 3, 1], .28)
    gliss(T, 8, 60, 84, .15, root=65); gliss(T, 40, 60, 89, .18, root=65); gliss(T, 72, 60, 86, .16, root=65)
    A = 'F4:1.5 C5:.5 D5:2 | C5:.5 A4:.5 G4:1 A4:2 | F4:1 G4:.5 A4:.5 D5:1.5 C5:.5 | A4:.5 G4:.5 F4:1 G4:2, | F4:1.5 C5:.5 D5:2v | F5:.5 D5:.5 C5:1 A4:2 | Bb4:1 A4:.5 G4:.5 F4:1 D4:1 | G4:1.5 A4:.5 F4:2v, |'.replace(',', '')
    T.pl(A, 2, 'zheng', g=.50, vel=.7, pan=-.15); T.mel(A.replace('D5:2 |', 'D5:2g |'), 10, 'dizi', .20, -.2, .55, vel=.72, tr=12); T.pl(A, 10, 'pipa', g=.16, vel=.5, pan=.4)
    B = 'D5:1.5 C5:.5 A4:2 | C5:1 A4:.5 G4:.5 F4:2 | G4:1 Bb4:1 D5:1.5g C5:.5 | A4:3v r:1 | D5:1 F5:1 D5:1 C5:1 | A4:1 C5:1 F4:1 A4:1 | G4:1.5 F4:.5 D4:1 F4:1 | G4:3v r:1 |'
    T.mel(B, 18, 'erhu', .24, .1, .5, vel=.68); T.mel('r:8 r:8 r:3 A5:.5 C6:.5 | D6:2 C6:1 A5:1 | C6:1.5 A5:.5 F5:1 A5:1 | Bb5:1.5 A5:.5 G5:1 F5:1 | G5:3v r:1 |'.replace('r:8 r:8 r:3', 'r:8 r:7'), 18, 'dizi', .15, -.3, .6, vel=.62)
    T.pad('F2M:4 Bb1M7:4 ' + har + har + harB, 0, strings, .34, .45, tr=12, vel=.46, bright=.32, att=1.1, rel=1.6); T.pad(har + harB, 10, strings, .20, .5, tr=24, vel=.4, bright=.4, att=1.3, rel=1.7, pick=(1, 3))
    T.pl(('F2:2 C3:2 D2:2 A2:2 Bb1:2 F2:2 C2:2 G2:2 F2:2 C3:2 D2:2 A2:2 G2:2 D3:2 C2:2 G2:2 ' * 2) + 'Bb1:2 F2:2 F2:2 C3:2 G2:2 D3:2 D2:2 A2:2 Bb1:2 F2:2 F2:2 D2:2 G2:2 D3:2 C2:2 G2:2', 2, 'bass', .36, 0, .15, vel=.6)
    T.pat('..x...x.', sh, 6, .5, .10, .4, .3, 20); T.pat('x.......', mu2, 6, .5, .05, -.4, .5, 20)
    for b, m in ((2, 77), (6, 81), (10, 84), (14, 79), (18, 77), (22, 81), (26, 84)): T.put(qing(m, .4, seed=b), b * 4 + 2, .10, .45, .7, 'qing')
    # 尾：余烬原形落在明亮的和声上 —— 火没有灭
    E = 'D4:1.5 A4:.5 C5:2v | Bb4:.5 A4:.5 G4:1 A4:2 |'
    T.pad('Bb1M7:4 F2M:4 G2m7:2 C2s4:2 F2M:4', 26, strings, .34, .5, tr=12, vel=.46, bright=.3, att=1., rel=2); broken(T, 'Bb1M7:4 F2M:4 G2m7:2 C2s4:2 F2M:4', 26, [0, 1, 2, 3, 4, 3, 2, 1], .26)
    T.mel(E, 26, 'xiao', .28, .1, .6, vel=.7); T.pl('G4:1 A4:1 C5:1 D5:1 | F5,C5,A4:4 |', 28, 'zheng', g=.42, vel=.6, pan=-.1); T.pl('Bb1:4 F2:4 G2:2 C2:2 F2:4', 26, 'bass', .36, 0, .15, vel=.55)
    return {'town': T}

def act1():
    bpm = 92; X = Track('act1_explore', bpm, 4, 36, 'valley', -21, 1.0, 3, air=4); C = Track('act1_combat', bpm, 4, 36, 'hall', -18, .6, 4, air=3.2)  # G 宫，雨后清晨的青冥山道
    up = 2; hI = 'G2s2:8 C2M7:8 '; hA = 'C2M7:4 G2M:4 E2m7:4 D2M:2 C2M:2 C2M7:4 G2M:4 A1m7:4 D2s4:2 G1M:2 '
    hB = 'C2M:4 D2M:4 B1m7:4 E2m7:4 C2M:4 D2M:4 G2M:4 D2s4:2 D2M:2 '; hC = 'A1m7:4 B1m7:2 E2m7:2 C2M7:4 D2s4:2 D2M:2 A1m7:4 D2M:2 G2M:2 C2M7:4 D2s4:4 '
    form = hI + hA + hB + hC + hA  # 4+8+8+8+8
    th = E1 + E2 + E1 + E3; roll = [0, 1, 2, 3, 4, 3, 2, 3]
    # —— 探索：筝如溪水，弦乐如晨光铺开，笛声在远处
    broken(X, hI, 0, [0, 1, 2, 4, 3, 4, 2, 1], .30, step=.5); broken(X, hA, 4, roll, .27, step=.5); broken(X, hB, 12, [0, 1, 2, 3, 4, 3, 2, 1] * 2, .22, step=.25, vel=.46, ring=1.6); broken(X, hC, 20, [0, -1, 2, 3, -1, 4, 3, -1], .28, step=.5); broken(X, hA, 28, roll, .24, step=.5)
    gliss(X, 16, 62, 91, .17); gliss(X, 48, 62, 93, .20); gliss(X, 112, 62, 91, .18)
    X.mel('r:4 B5:1 D6:.5 E6:2.5v | r:2 D6:.5 B5:.5 A5:1 | G5:3v r:1 |', 0, 'dizi', .16, -.35, .8, vel=.6)
    X.mel(th, 4, 'dizi', .23, -.15, .6, tr=up + 12, vel=.78); X.pl(th, 4, 'zheng', g=.30, vel=.62, pan=.15, tr=up)
    X.mel('G5:2 E5:1 D5:1 | F#5:1.5 E5:.5 D5:2v | D5:1 B4:1 A4:1 B4:1 | B4:3v r:1 | E5:1.5 G5:.5 E5:1 C5:1 | D5:1.5 E5:.5 F#5:1 A5:1 | G5:3g D5:1 | A4:3v r:1 |', 12, 'erhu', .25, .12, .6, vel=.78)
    X.mel('r:12 r:2 G5:.5 A5:.5 B5:1 | r:4 | r:3 A5:.5 D6:.5 | B5:2v D6:1 B5:1 | A5:3v r:1 |', 12, 'dizi', .14, -.35, .7, vel=.62)
    X.mel(E4 + E1, 20, 'xiao', .30, .1, .7, tr=up); X.mel('E5:1.5 D5:.5 C5:1 B4:1 | A4:1 F#4:1 G4:2v | B4:1.5 A4:.5 G4:1 E4:1 | A4:3v r:1 |', 24, 'xiao', .30, .1, .7); X.pl('r:2 E5:.5hp B5:.5hp D6:1hp | r:4 | r:2 G5:.5hp A5:.5hp B5:1hp | r:4 ', 22, g=.2, pan=-.4, send=.7)
    X.mel(th, 28, 'dizi', .20, -.15, .6, tr=up + 12, vel=.74); X.mel(th, 28, 'erhu', .17, .2, .6, tr=up, vel=.7)
    X.pad(form, 0, strings, .34, .5, tr=12, vel=.48, bright=.34, att=1., rel=1.5); X.pad(hB + hC, 12, strings, .22, .5, tr=24, vel=.42, bright=.42, att=1.1, rel=1.6, pick=(1, 3)); X.pad(hA, 28, strings, .26, .5, tr=24, vel=.46, bright=.45, att=1., rel=1.5, pick=(1, 3))
    bass = lambda h: ' '.join(f'{k.split(":")[0].rstrip("M").replace("M7", "").replace("m7", "").replace("s4", "").replace("s2", "")}:{k.split(":")[1]}' for k in h.split())
    X.pl(bass(form), 0, 'bass', .40, 0, .15, vel=.6); X.pat('..x...x.', sh, 4, .5, .11, .4, .3, 32); X.pat('x.....x.........', mu2, 4, .25, .05, -.45, .5, 32)
    for b, m in ((0, 86), (4, 83), (12, 91), (20, 88), (28, 91), (32, 86)): X.put(qing(m, .4, seed=b), b * 4 + 2, .10, .5, .8, 'qing')
    # —— 战斗：同和声加速成十六分弓，堂鼓切分带骨气，号角与弦乐高唱主题。明亮、利落、往前冲
    a16 = [1, .5, .65, .85, .5, .65, .9, .55]
    C.ost(form, [0, 0, 12, 0, 7, 0, 12, 7], 0, .25, .66, -.12, .15, a16, 12, .2); C.ost(hA + hB, [12, 7, 14, 7, 12, 19, 14, 7], 4, .25, .24, .4, .25, a16, 12, .16, 'mid'); C.ost(hA, [12, 7, 14, 7, 12, 19, 14, 7], 28, .25, .26, .4, .25, a16, 12, .16, 'mid')
    C.pat('X.....x.X.x.....', da, 0, .25, .50, 0, .2, 4); C.pat('X..x..x.X..x.x..', da, 4, .25, .52, 0, .2, 16); C.pat('X.......X.....x.', da, 20, .25, .50, 0, .25, 7); C.pat('X.x.X.x.XxXxXXXX', da, 27, .25, .46, 0, .2); C.pat('X..x..x.X..x.x.o', da, 28, .25, .55, 0, .2, 8)
    C.pat('..x.x.xx..x.xxx.', tang, 0, .25, .28, .3, .22, 4); C.pat('x.xxX.xxx.xxX.xo', tang, 4, .25, .36, .25, .22, 16); C.pat('....X.......X.xx', tang, 20, .25, .34, .25, .25, 8); C.pat('x.xxX.xxx.xxXxxo', tang, 28, .25, .38, .25, .22, 8)
    C.pat('x.x.x.x.x.x.x.xx', rm, 4, .25, .08, -.4, .2, 16); C.pat('x.x.x.x.x.x.x.xx', rm, 28, .25, .09, -.4, .2, 8); C.pat('..x...x...x...x.', sh, 0, .25, .12, .45, .2, 36)
    for b in (0, 4, 8, 12, 16, 20, 28, 32): C.put(cymbal(.55, 1.8, b), b * 4, .10, -.3, .3, 'cym'); C.put(gong('xiao', .55, b), b * 4, .10, .3, .3, 'gong')
    hero = 'E3:1.5 B3:.5 D4:2 C4:.5 B3:.5 A3:1 B3:2 G3:1.5 A3:.5 B3:2 A3:.5 G3:.5 D3:1 E3:2 E3:1.5 B3:.5 D4:2 C4:.5 B3:.5 A3:1 B3:2 B3:1.5 D4:.5 E4:2 G4:.5 F#4:.5 E4:1 D4:2'  # E1 E2 E1 E3
    C.pad(hero, 4, horn, .52, .35, pick=(0,), vel=.8, att=.05, rel=.2); C.pad(hero, 28, horn, .58, .35, pick=(0, 2), vel=.92, att=.05, rel=.2)
    C.pad(hB, 12, horn, .42, .35, tr=12, pick=(0, 1), vel=.8, att=.08, rel=.3); C.pad(hB + hC, 12, strings, .42, .3, tr=24, vel=.7, bright=.65, att=.1, rel=.4, trem=11, pick=(0, 1, 3)); C.pad(hA, 28, strings, .40, .3, tr=24, vel=.75, bright=.7, att=.08, rel=.4, trem=11, pick=(0, 1, 3)); C.pad(hI + hA, 0, strings, .26, .3, tr=24, vel=.6, bright=.6, att=.12, rel=.4, trem=11, pick=(1, 3))
    C.pl('E5:.5 G5:.5 A5:.5 B5:.5 D6:1t B5:.5 A5:.5 | B5:1t A5:.5 G5:.5 E5:1t D5:1t | ' * 2 + 'A5:.5 G5:.5 E5:.5 G5:.5 A5:1t B5:1t | A5:.5 B5:.5 D6:1t A5:2t | E5:.5 G5:.5 A5:.5 B5:.5 G5:1t E5:1t | D5:.5 E5:.5 G5:.5 A5:.5 D5:2t |', 20, 'pipa', .30, .35, .25, vel=.85)
    C.pad(hA, 28, choir, .55, .45, tr=12, vel=.75, vow='a', att=.2, rel=.6); C.put(boom(.8, seed=1), 48, .30, 0, .3, 'boom'); C.put(boom(.85, seed=2), 112, .32, 0, .3, 'boom'); C.put(cymbal(.7, 2.6, 7, 1.2), 112, .12, 0, .3, 'cym', -1.2)
    return {'act1_explore': X, 'act1_combat': C}

def act2():
    X = Track('act2_explore', 168, 6, 48, 'cave', -21, 1.2, 5); C = Track('act2_combat', 168, 6, 48, 'cave', -18, .6, 6)  # A 弗里几亚+降五，6/8
    hA = 'A1m:12 Bb1M:12 A1m:12 G1m:12 '; hB = 'F1M7:12 Eb2M:12 Bb1M:12 A1b2:12 '; hC = 'D2m:12 Bb1M7:12 Eb2M:12 A1s4:12 '
    form = hA + hA + hC + hB + hA + hB  # 6*8 = 48 小节
    # 滴水般的古筝，微失谐
    d1 = 'A3:2 E4:1 Bb3:3 | r:1 C4:2 E4:3p | F3:2 D4:1 Bb3:3 | r:1 F4:2 E4:3p | A3:2 C4:1 E4:3 | r:1 Bb3:2 A3:3p | G3:2 D4:1 Bb3:3 | r:3 Bb3:1 A3:2p | '
    X.pl(d1 + d1, 0, 'zheng', .34, .3, .55, .5, tr=.18, ring=3); X.pl(d1, 32, 'zheng', .32, .3, .55, .5, tr=.18, ring=3)
    X.pl('A1:12 Bb1:12 A1:12 G1:12 ' * 2 + 'D2:12 Bb1:12 Eb2:12 A1:12 F1:12 Eb2:12 Bb1:12 A1:12 ' + 'A1:12 Bb1:12 A1:12 G1:12 F1:12 Eb2:12 Bb1:12 A1:12 ', 0, 'guqin', .5, -.1, .4, .7)
    # 腐化的余烬：五度跃起后落在降五度上
    M = 'A3:4 E4:2 G4:6v | F4:2 E4:1 Eb4:3f E4:6v | C4:4 D4:2 E4:6 | D4:2 Bb3:1 A3:3 Bb3:3f A3:3v |'.replace('|', '')
    X.mel(M, 8, 'xun', .42, -.2, .75); X.mel('D4:4 A4:2 C5:6v Bb4:2 A4:1 F4:3 D4:6 Eb4:4 G4:2 Bb4:6v A4:3f G4:3 E4:6v', 16, 'xiao', .25, -.25, .8, tr=0); X.mel('C5:4 E5:2 A4:6v G4:3 Bb4:3 Eb4:6v F4:4 D4:2 Bb3:6 Bb3:3f A3:9v', 24, 'erhu', .20, .2, .7)
    X.mel(M, 32, 'xun', .36, .2, .8, tr=0); X.mel('A2:4 E3:2 G3:6v F3:2 E3:1 Eb3:3f E3:6v C3:6 Bb2:6 A2:12v', 40, 'cello', .34, 0, .5)
    X.pad('A1:24 A1:24 A1:24 A1:24 D2:24 Eb2:12 A1:12 F1:12 Eb2:12 Bb1:12 A1:12 A1:24 A1:24 F1:12 Eb2:12 Bb1:12 A1:12', 0, drone, .27, .35, vel=.5, bright=.07)
    X.pad([(i * 24, 20, 57, [57, 58, 64]) for i in (1, 3, 9)], 0, choir, .8, .7, vel=.4, vow='u', to='m', att=2.5, rel=2.5); X.pad(hC + hB, 16, strings, .26, .5, tr=12, vel=.4, bright=.08, att=1.6, rel=2); X.pad(hB, 40, choir, .7, .7, tr=12, vel=.42, vow='u', att=2, rel=2.5)
    for i, b in enumerate((0, 6, 12, 19, 25, 31, 36, 43)): X.put(bowl([69, 70, 64, 75][i % 4] - 12, .4, 7, b), b * 6 + 3, .20, (-1) ** i * .5, .8, 'bowl')
    for i in range(26): X.put(pluck(81 + X.r.choice([0, 1, 3, 7, 6]), 1.2, .3, 'zheng', 'h', i), X.r.uniform(0, 288), .10, X.r.uniform(-.8, .8), 1., 'drip')
    X.pat('x.....x...........', mu, 0, 1, .09, .55, .7, 16)
    # 战斗：6/8 花鼓、琵琶轮指、滑音锣
    ac = [1, .5, .6, .85, .5, .65]
    C.ost(form, [0, 0, 12, 0, 1, 0], 0, 1, .6, -.1, .15, ac, 12); C.ost(hC + hB, [12, 15, 19, 12, 19, 15], 16, 1, .24, .4, .3, ac, 12, .22, 'mid'); C.ost(hB, [12, 13, 19, 12, 18, 13], 40, 1, .24, .4, .3, ac, 12, .22, 'mid')
    C.pat('X..x.o|X.oxoo', tom, 0, 1, .6, 0, .2, 24); C.pat('X.....|o....x|X.....|o..X.X', da, 0, 1, .55, 0, .25, 12); C.pat('.xx.xo.xxoxx', hua, 8, 1, .26, .35, .25, 20); C.pat('..x..x', mu2, 0, 1, .09, -.5, .2, 48); C.pat('xx.xx.xx.xxx', sh, 16, 1, .22, -.35, .1, 16)
    P = 'A4:4t E5:2 | G5:3t F5:3 | E5:2 Eb5:1 E5:3t | C5:3 Bb4:3t | A4:4t C5:2 | Bb4:3t G4:3 | A4:2 Bb4:1 G4:3t | A4:6t | '
    C.pl(P, 8, 'pipa', .34, .3, .3); C.pl(P, 32, 'pipa', .36, .3, .3); C.pl('D5:4t A5:2 | C6:3t Bb5:3 | A5:2 F5:1 D5:3t | F5:6t | G5:4t Eb5:2 | Bb5:3t G5:3 | A5:3t E5:3 | D5:6t | ', 16, 'pipa', .32, -.3, .3, tr=0)
    C.pad(hC + hB, 16, choir, .85, .45, tr=12, vel=.75, vow='a', to='o', att=.4, rel=.8); C.pad(hA, 0, strings, .3, .3, tr=12, vel=.65, bright=.5, att=.3, rel=.4, trem=8.4); C.pad(hA + hB, 32, strings, .34, .3, tr=12, vel=.7, bright=.55, att=.3, rel=.4, trem=8.4)
    C.pad('A1:4 E2:2 G2:6 F2:3 Eb2:3 E2:6 A1:4 E2:2 G2:6 F2:3 Eb2:3 A1:6', 32, horn, .6, .35, pick=(0, 2), vel=.9, growl=.25); C.pad('F1:12 Eb2:12 Bb1:12 A1:12', 40, horn, .5, .35, pick=(0, 1), vel=.8, att=.5, growl=.2)
    for b in (0, 8, 16, 20, 24, 32, 36, 40, 44): C.put(gong('xiao', .7, b), b * 6, .17, .35, .4, 'gong'); C.put(cymbal(.45, 2, b), b * 6, .10, -.3, .3, 'cym')
    C.put(boom(.9), 96, .4, 0, .3, 'boom'); C.put(boom(.9, seed=3), 192, .4, 0, .3, 'boom'); C.pat('xxoxooooXoXX', hua, 30, 1, .3, 0, .3); C.pat('xxoxooooXoXX', hua, 46, 1, .3, 0, .3)
    return {'act2_explore': X, 'act2_combat': C}

def act3():
    X = Track('act3_explore', 76, 4, 32, 'temple', -21, 1.2, 7); C = Track('act3_combat', 76, 4, 32, 'hall', -18, .7, 8); tr = -3  # B 羽，天墟
    hA = 'B1m:8 E2m9:8 D2M:8 A1s2:4 B1m:4 '; hB = 'G1M7:4 D2M:4 E2m7:4 B1m:4 G1M:4 A1M:4 F#1m:4 F#1s4:2 F#1M:2 '; hC = 'E2m9:4 B1m:4 G1M7:4 F#1s4:4 '
    form = hA + hB + hA + hC + hC
    # 编钟以两倍时值敲出主题
    X_bell = parse(aug(E1 + E2, 2), tr + 12)[0]
    for bar, g in ((0, .30), (16, .26)):
        for t, d, ms, fl in X_bell: X.put(zhong(ms[0], .6, 5, int(t)), bar * 4 + t, g, (-1) ** int(t) * .25, .75, 'zhong', X.hum()); X.mel_log.append(('zhong', (bar * 4 + t) * X.spb, 1.2, ms[0]))
    for b, m in ((3, 90), (7, 85), (9, 88), (13, 90), (15, 83), (19, 90), (23, 85), (26, 88), (29, 90), (31, 78)): X.put(qing(m, .35, seed=b), b * 4 + 2, .10, .5 * (-1) ** b, .9, 'qing')
    X.pad('B1:16 B1:16 G1:4 D2:4 E2:4 B1:4 G1:4 A1:4 F#1:8 B1:16 B1:16 E2:4 B1:4 G1:4 F#1:4 E2:4 B1:4 G1:4 F#1:4', 0, drone, .26, .35, vel=.5, bright=.1); X.pad(hA, 0, strings, .22, .6, tr=24, vel=.35, bright=.25, att=2.5, rel=2.5, pick=(1, 2)); X.pad(hA, 16, strings, .24, .6, tr=24, vel=.35, bright=.25, att=2.5, rel=2.5, pick=(1, 2, 3))
    X.pad(hB, 8, choir, .85, .7, tr=12, vel=.5, vow='u', to='o', att=1.3, rel=2); X.pad(hB, 8, strings, .28, .5, vel=.45, bright=.12, att=1.5, rel=2)
    X.mel('B3:1.5 F#4:.5 D4:2v | C#4:1 A3:1 F#3:2 | G3:1.5 B3:.5 E4:1.5 D4:.5 | B3:3v r:1 | D4:1.5 B3:.5 G3:2 | A3:1 C#4:1 E4:2v | C#4:1.5 B3:.5 A3:1 F#3:1 | F#3:2 E3:.5 F#3:1.5v |', 8, 'cello', .44, .05, .55)
    X.mel('r:4 F#4:1.5p A4:.5p B4:2pv | r:4 E4:1p F#4:1p G4:2pv | r:4 A4:1.5p F#4:.5p D4:2pv | r:4 C#4:1p E4:1p B3:2pv', 16, 'xiao', .24, -.3, .85); X.mel(E3 + E4, 24, 'xiao', .26, -.2, .8, tr=tr); X.pad(hC + hC, 24, strings, .26, .55, vel=.42, bright=.12, att=1.5, rel=2)
    X.pl('E2,B2:2 G3:1 B3:1 | B1,F#2:2 D3:2v | G2,D3:2 B3:1 F#3:1s | F#2:2 B2:1 C#3:1 | E2:2 B2:1 F#3:1s | B1:2 F#2:1 D3:1v | G2:2 D3:1h F#4:1h | F#2:2 B3:2h |', 24, g=.44, vel=.6)
    X.put(gong('tam', .35, 7), 0, .16, 0, .6, 'gong'); X.put(gong('tam', .3, 8), 64, .14, 0, .6, 'gong')
    a = [1, .55, .8, .55]
    C.ost(form, [0, 0, 12, 0, 7, 0, 10, 7], 0, .25, .55, -.1, .15, a, 12); C.ost(hB, [12, 19, 15, 19], 8, .25, .24, .4, .3, a, 12, .2, 'mid'); C.ost(hC + hC, [24, 19, 15, 19], 24, .25, .24, .4, .3, a, 0, .2, 'mid')
    C.pat('X.....o.X...o...|X.....o.X.x.o.oo', da, 0, .25, .6, 0, .3, 4); C.pat('X..o..X...o.X...|X..o..X.X.o.X.oo', da, 8, .25, .6, 0, .3, 4); C.pat('X.....o.X...o...|X.....o.X.x.o.oo', da, 16, .25, .6, 0, .3, 4); C.pat('X..o..X.o..oX.o.|X..o..X.X.X.XXoo', da, 24, .25, .62, 0, .3, 4)
    C.pat('....X.......X...', tang, 4, .25, .40, .2, .35, 28); C.pat('x.xxx.xxx.xxx.xx', rm, 8, .25, .09, -.4, .2, 24)
    C.pad('B1:3 F#2:1 A2:4 G2:1 F#2:1 E2:2 F#2:4 D2:3 E2:1 F#2:4 E2:1 D2:1 A1:2 B1:4', 0, horn, .6, .4, pick=(0, 2), vel=.85, att=.15); C.pad('B1:3 F#2:1 A2:4 G2:1 F#2:1 E2:2 F#2:4 D2:3 E2:1 F#2:4 E2:1 D2:1 A1:2 B1:4', 16, horn, .6, .4, pick=(0, 1, 2), vel=.95, att=.12)
    C.pad(hB, 8, choir, 1., .5, tr=12, vel=.85, vow='a', att=.3, rel=.8); C.pad(hC + hC, 24, choir, 1., .5, tr=12, vel=.9, vow='o', to='a', att=.3, rel=.8); C.pad(hB, 8, strings, .4, .3, tr=12, vel=.75, bright=.6, att=.2, rel=.5, trem=10); C.pad(hA, 16, strings, .36, .3, tr=12, vel=.7, bright=.6, att=.2, rel=.5, trem=10); C.pad(hC + hC, 24, strings, .4, .3, tr=12, vel=.8, bright=.65, att=.15, rel=.5, trem=10)
    C.mel(E3 + E4 + E3 + E4, 24, 'erhu', .26, .1, .45, tr=tr, vel=.95)
    for b in range(0, 32, 4): C.put(gong('da', .55, b), b * 4, .17, .1, .4, 'gong'); C.put(zhong([59, 66, 62, 57][b // 4 % 4], .8, 4, b), b * 4, .26, -.3, .5, 'zhong')
    for b in (8, 16, 24): C.put(boom(.9, seed=b), b * 4, .4, 0, .3, 'boom'); C.put(cymbal(.5, 3.2, b, 1.6), b * 4 - 1.6 / C.spb, .14, .2, .4, 'cym')
    return {'act3_explore': X, 'act3_combat': C}

def dungeon():
    T = Track('dungeon', 60, 4, 24, 'cave', -22, 1.3, 9)  # C 洛克里亚色彩；心跳、空洞
    T.pad('C2:16 Db2:16 C2:16 Ab1:16 C2:16 G1:16', 0, drone, .40, .35, vel=.55, bright=.06)
    T.pat('x.o.............', sub, 0, .25, .34, 0, .1, 24)
    T.pl('C2:4v | r:2 Gb2:2s | C2:3 Eb2:1 | Db2:4f | C2:4 | r:1 G2:1.5s Bb2:1.5v | Ab2:2 Gb2:2f | C2:4v | ' * 2 + 'Ab1:4 | r:2 Eb3:2h | Db2:4f | G2:2 Gb2:2f | C2:4v | r:4 | r:2 Db2:2f | C2:4', 0, g=.62, vel=.75, send=.55)
    T.mel('r:8 C4:3 G4:1 Bb4:4v Ab4:2 G4:1 Gb4:1f G4:4v r:8 Eb4:3 F4:1 G4:4v F4:1 Eb4:1 Db4:2f C4:4v', 4, 'xun', .30, -.25, .9, vel=.6); T.mel('r:4 Ab3:2 G3:2 Eb3:4v Db3:4f C3:8v', 16, 'cello', .32, .2, .6, vel=.6)
    T.pad([(16, 10, 48, [48, 49]), (48, 10, 48, [48, 54, 55]), (72, 14, 48, [48, 49, 55])], 0, choir, .9, .8, vel=.42, vow='m', to='u', att=3, rel=3); T.pad([(32, 12, 0, [72, 73]), (80, 12, 0, [79, 80])], 0, strings, .16, .9, vel=.3, bright=.3, att=4, rel=4)
    for i, (b, m) in enumerate(((2, 72), (9, 73), (15, 66), (22, 72), (29, 79), (37, 73), (45, 72), (53, 66), (61, 67), (70, 73), (78, 72), (87, 79))): T.put(zhong(m - 12, .35, 5, i) if i % 3 else bowl(m - 12, .4, 8, i), b + .5, .2, (-1) ** i * .5, .9, 'bell')
    for i in range(14): T.put(wood(400 + T.r.uniform(0, 300), .3, i), T.r.uniform(0, 96), .14, T.r.uniform(-.8, .8), 1., 'wood')
    T.put(gong('tam', .5, 3), 32, .2, 0, .6, 'gong'); T.put(boom(.6), 64, .3, 0, .5, 'boom')
    return {'dungeon': T}

def rift():
    T = Track('rift', 128, 4, 52, 'void', -18, .8, 10)  # F 羽；急促、无情的推进
    hA = 'F1m:16 Db2M:16 '; hB = 'Bb1m:8 Ab1M:8 Db2M:8 C2M:8 '; hC = 'F1m:8 Eb2M:8 Db2M:8 C2M:8 '; a = [1, .5, .65, .5, .85, .5, .7, .6]
    form = hA + hA + hB + hC + hA + hB + 'F1m:16 '  # 8*6+4 = 52
    T.ost(form, [0, 0, 12, 0, 0, 10, 0, 7], 0, .25, .50, -.1, .1, a, 12, .2); T.ost(hB + hC, [12, 19, 15, 24, 19, 15], 16, .25, .26, .4, .3, a, 12, .2, kind='zheng', tag='zheng'); T.ost(hA + hB, [12, 19, 15, 24, 19, 15], 32, .25, .26, .4, .3, a, 12, .2, kind='zheng', tag='zheng')
    T.pat('X...X...X...X.o.', da, 0, .25, .48, 0, .12, 16); T.pat('X..oX...X..oX.oo', da, 16, .25, .52, 0, .12, 16); T.pat('X.......X.......', da, 32, .25, .5, 0, .2, 4); T.pat('X..oX...X..oX.oo', da, 36, .25, .52, 0, .12, 16)
    T.pat('....o..x....o.xo', tang, 8, .25, .34, .2, .2, 24); T.pat('....o..x....o.xo', tang, 36, .25, .34, .2, .2, 16); T.pat('x.xxx.xxx.xxx.xx', sh, 4, .25, .22, -.4, .1, 48); T.pat('..o...o...o...oo', mu2, 0, .25, .07, .5, .3, 52)
    T.mel(aug('D4:1.5 A4:.5 C5:2v | Bb4:.5 A4:.5 G4:1 A4:2 |' + E2, 2), 8, 'erhu', .30, .1, .5, tr=3, vel=.9); T.mel('Bb4:3 C5:1 Db5:4v Eb5:2 C5:2 Ab4:4 F5:3 Eb5:1 Db5:2 F5:2 E5:4v G5:4', 16, 'erhu', .28, .1, .5, vel=.95)
    T.pad('F2:3 C3:1 Eb3:4 Db3:1 C3:1 Bb2:2 C3:4 Ab2:3 Bb2:1 C3:4 Bb2:1 Ab2:1 Eb2:2 E2:4', 24, horn, .6, .35, pick=(0, 2), vel=.95); T.pad(hB + hC, 16, choir, .95, .5, tr=12, vel=.8, vow='a', att=.25, rel=.6); T.pad(hB + 'F1m:16', 40, choir, .95, .5, tr=12, vel=.85, vow='o', to='a', att=.25, rel=.6)
    T.pad(hA, 0, strings, .28, .4, tr=12, vel=.5, bright=.35, att=1.5, rel=1.5); T.pad(hB + hC + hA + hB, 16, strings, .3, .35, tr=12, vel=.7, bright=.55, att=.2, rel=.5, trem=8.5)
    T.pl(aug(E1 + E2, 2), 32, 'guqin', .5, -.2, .5, .85, tr=-9); T.mel(aug(E3 + E4, 2), 40, 'erhu', .3, .1, .5, tr=3, vel=1.)
    for b in (0, 8, 16, 24, 32, 36, 40, 48): T.put(cymbal(.55, 2.6, b), b * 4, .12, -.2, .3, 'cym'); T.put(gong('da', .6, b), b * 4, .16, .1, .3, 'gong')
    for b in (16, 36): T.put(riser(3.6, rng(b)), b * 4 - 3.6 / T.spb, .18, 0, .4, 'riser'); T.put(boom(1, seed=b), b * 4, .4, 0, .25, 'boom')
    T.pat('ooooooooXXXXXXXX', tang, 35, .25, .3, 0, .3); T.pat('xxooxxooooXXXXXX', tang, 51, .25, .3, 0, .3)
    return {'rift': T}

def tribulation():
    T = Track('tribulation', 138, 4, 56, 'hall', -17, .8, 11)  # C→Db→D 逐级上移，3+3+2 雷鼓
    A = 'C2m:16 Ab1M:8 G1s4:8 '; sec = []; ch3 = [1, .5, .6, .95, .5, .6, .9, .6]
    B_ = 'F1m:8 C2m:8 Ab1M:8 G1M:8 '
    plan = [(0, A, 0), (8, A, 0), (16, B_, 0), (24, A, 1), (32, B_, 1), (40, A, 2), (48, B_, 2)]
    for bar, h, k in plan:
        full = bar >= 8
        T.ost(h, [0, 0, 12, 0, 0, 12, 0, 7], bar, .5, .60, -.1, .12, ch3, 12 + k, .22); T.ost(h, [12, 15, 19, 24] if h is B_ else [24, 12, 19, 12], bar, .25, .20, .4, .3, [1, .6, .8, .6], 12 + k, .16, 'mid') if full else None
        T.pat('X..X..X.', da, bar, .5, .60, 0, .2, 7); T.pat('X..X..XXX.XXXXXX' if full else 'X..X..X.', da, bar + 7, .25 if full else .5, .55, 0, .2)
        T.pat('..x..x.xo.x..xoo', tang, bar, .5, .36, .25, .25, 4)
        if full: T.pat('x.xxx.xx', rm, bar, .25, .10, -.4, .2, 16); T.pat('xxxxxxxx', sh, bar, .5, .2, .4, .1, 8)
        T.pad(h, bar, strings, .32, .3, tr=12 + k, vel=.7 if full else .5, bright=.55 if full else .3, att=.2, rel=.4, trem=9.2)
        T.pad(h, bar, choir, .95, .45, tr=12 + k, vel=.9 if full else .55, vow='a' if full else 'o', att=.2, rel=.6)
        T.put(boom(1, seed=bar), bar * 4, .42, 0, .3, 'boom'); T.put(gong('tam', .8, bar, 6), bar * 4, .2, 0, .4, 'gong'); T.put(cymbal(.6, 2.5, bar), bar * 4, .12, .3, .3, 'cym')
    h1 = 'C2:3 G2:1 Bb2:4 | Ab2:1 G2:1 F2:2 G2:4 | Eb2:3 F2:1 G2:4 | F2:1 Eb2:1 Bb1:2 C2:4 |'.replace('|', '')
    T.pad(h1, 8, horn, .65, .35, pick=(0, 2), vel=.95); T.pad(h1, 24, horn, .65, .35, tr=1, pick=(0, 1, 2), vel=1.); T.pad(h1, 40, horn, .7, .35, tr=2, pick=(0, 1, 2), vel=1.)
    S = 'F5:3 G5:1 Ab5:4v Eb5:3 D5:1 C5:4 Ab4:3 C5:1 F5:4v D5:2 B4:2 G4:4v'
    T.mel(S, 16, 'erhu', .28, .1, .4, vel=.95); T.mel(S, 32, 'erhu', .28, .1, .4, vel=1, tr=1); T.mel(aug(E3 + E4, 2).replace('D4:6v', 'E4:6v'), 48, 'erhu', .32, .1, .4, vel=1.05)
    for b in (23, 39): T.put(riser(1.7, rng(b)), b * 4, .22, 0, .4, 'riser')
    return {'tribulation': T}

def boss1():
    T = Track('boss1', 104, 4, 44, 'temple', -17, .9, 12)  # 尸解仙·葛玄同：g 小调送葬行进，道场法器
    A = 'G1m:8 Eb2M:4 D2b2:4 G1m:8 C2m:4 D2M:4 '; B_ = 'Eb2M7:4 Bb1M:4 C2m:4 G1m:4 Ab1M:4 Eb2M:4 A1dim:4 D2M:4 '; Q = 'G1m:16 Eb2M:8 D2s4:8 '
    form = A + B_ + A + Q + B_ + 'G1m:8 D2b2:8 '; a = [1, .5, .7, .5, .85, .5, .7, .6]
    T.ost(A + B_ + A, [0, None, 0, 0, 12, 0, 1, 0], 0, .25, .55, -.1, .15, a, 12); T.ost(B_ + 'G1m:8 D2b2:8 ', [0, 0, 12, 0, 7, 0, 13, 12], 32, .25, .58, -.1, .15, a, 12)
    T.pat('X...o.X.X...o.oo', da, 0, .25, .58, 0, .22, 24); T.pat('X.......o.......', da, 24, .25, .5, 0, .35, 8); T.pat('X..oo.X.X.o.X.oo', da, 32, .25, .6, 0, .22, 12)
    T.pat('o...o...o...o...', mu, 0, .25, .16, .45, .3, 44); T.pat('....X.......X...', xl, 0, .25, .13, .3, .3, 24); T.pat('....X.......X.X.', xl, 32, .25, .14, .3, .3, 12); T.pat('..x.o..x..x.o.xx', tang, 8, .25, .34, -.25, .25, 16); T.pat('..x.o..x..x.o.xx', tang, 32, .25, .36, -.25, .25, 12)
    M = 'G2:1.5 D3:.5 F3:2 Eb3:.5 D3:.5 C3:1 D3:2 Bb2:1.5 C3:.5 D3:2 C3:.5 Bb2:.5 Ab2:1 G2:2 '
    T.pad(M + M, 0, horn, .6, .35, pick=(0, 2), vel=.85, growl=.15); T.pad(M + M, 16, horn, .65, .35, pick=(0, 1, 2), vel=1, growl=.2)
    # 道士诵经：低声部同音反复
    for b in (4, 12, 20, 28, 36):
        for i in range(12): T.put(choir([43, 50, 55][:2 + (b > 20)], .25, .8, .05, .16, ['o', 'a', 'e', 'u'][i % 4], voices=4, seed=i), b * 4 + i + (.5 if i % 3 == 2 else 0), .9, 0, .4, 'chant')
    T.pad(B_, 8, choir, .95, .5, tr=12, vel=.8, vow='o', to='a', att=.35, rel=.8); T.pad(B_, 32, choir, 1., .5, tr=12, vel=.95, vow='a', att=.3, rel=.8); T.pad(B_, 8, strings, .36, .3, tr=12, vel=.7, bright=.5, att=.2, rel=.5, trem=9); T.pad(B_ + 'G1m:8 D2b2:8 ', 32, strings, .4, .3, tr=12, vel=.8, bright=.6, att=.2, rel=.5, trem=9)
    T.mel('G4:1.5 Bb4:.5 D5:2v | F5:1 D5:1 Bb4:2 | C5:1.5 D5:.5 Eb5:2 | D5:3v r:1 | Eb5:1.5 C5:.5 Ab4:2 | G4:1 Bb4:1 Eb5:2v | D5:1 C5:1 A4:1 Eb5:1 | D5:2 F#4:2v |', 8, 'erhu', .28, .1, .45, vel=.9); T.mel('G4:1.5 Bb4:.5 D5:2v | F5:1 D5:1 Bb4:2 | C5:1.5 D5:.5 Eb5:2 | D5:3v r:1 | Eb5:1.5 C5:.5 Ab4:2 | G4:1 Bb4:1 Eb5:2v | D5:1 C5:1 A4:1 Eb5:1 | D5:2 F#5:2v |', 32, 'erhu', .32, .1, .45, vel=1.)
    # 中段：纸钱落下，孤埙
    T.mel(aug(E1 + E2, 2), 24, 'xun', .27, -.15, .7, tr=5); T.pad(Q, 24, strings, .3, .5, vel=.45, bright=.1, att=1.5, rel=1.5); T.pl('G2:4 D3:4v Eb2:4 D2:4 G2:4 F2:4 Eb2:4 D2:2 Eb2:2f', 24, g=.45, vel=.8)
    for b in range(0, 44, 4): T.put(zhong(43 + 12 * (b % 8 == 4), .9, 5, b), b * 4, .34, -.2, .5, 'zhong')
    for b in (0, 8, 16, 32, 40): T.put(gong('tam', .7, b, 6), b * 4, .2, .1, .4, 'gong'); T.put(boom(.9, seed=b), b * 4, .38, 0, .3, 'boom')
    T.pat('xxxxooooooXXXXXX', da, 31, .25, .5, 0, .3)
    return {'boss1': T}

def boss2():
    T = Track('boss2', 252, 7, 60, 'cave', -17, .75, 13)  # 九婴蛊母：7/8(2+2+3)，Bb 弗里几亚；第 28 小节切阶段
    w = lambda *q: ' '.join(f'{c}:{7 * k}' for c, k in q) + ' '
    A = w(('Bb1m', 2), ('B1M', 2), ('Bb1m', 2), ('Ab1m', 2)); B_ = w(('Gb1M7', 2), ('E2M', 2), ('Eb2m', 2), ('F1M', 2)); Z = w(('Bb1b2', 4), ('E2dim', 4))
    form = A + A + B_ + w(('Eb2m', 2), ('F1b2', 2)) + Z + A + B_ + B_ ; a = [1, .5, .85, .5, .95, .55, .65]
    T.ost(A + A + B_ + w(('Eb2m', 2), ('F1b2', 2)), [0, 0, 12, 0, 13, 12, 0], 0, 1, .60, -.1, .12, a, 12, .2); T.ost(A + B_ + B_, [0, 12, 0, 13, 12, 0, 1], 36, 1, .62, -.1, .12, a, 12, .2)
    P1 = 'X.o.X.o'; P2 = 'X.oxXoo'
    T.pat(P1 + P2, tom, 0, 1, .6, 0, .18, 14); T.pat(P2 + 'X.XxXXo', tom, 36, 1, .6, 0, .18, 12); T.pat('X......X...X..', da, 0, 1, .55, 0, .22, 14); T.pat('X......X...X..', da, 36, 1, .58, 0, .22, 12)
    T.pat('.xx.xxx.xxoxxo', hua, 8, 1, .24, .35, .25, 10); T.pat('.xxoxxxoxxoxoo', hua, 36, 1, .26, .35, .25, 12); T.pat('x.x.x.x', mu2, 0, 1, .09, -.5, .25, 28); T.pat('xxxxxxx', sh, 36, 1, .2, -.4, .1, 24)
    P = 'Bb4:4t F5:3 | Ab5:4t Gb5:3 | F5:2 E5:2 F5:3t | B4:4t A#4:3 | Bb4:4t Db5:3 | F5:4t E5:3 | Eb5:2 Db5:2 B4:3t | Bb4:7t | '
    T.pl(P, 8, 'pipa', .40, .25, .3); T.pl(P, 36, 'pipa', .40, .25, .3, tr=0); T.pl('Bb3:2 B3:2 Bb3:3 | F4:2 E4:2 F4:3 | ' * 4, 0, 'pipa', .34, -.3, .3)
    T.pad(B_, 16, choir, .95, .45, tr=12, vel=.8, vow='a', to='o', att=.25, rel=.6); T.pad(B_ + B_, 44, choir, 1., .45, tr=12, vel=.92, vow='a', att=.2, rel=.6); T.pad(B_, 16, strings, .36, .3, tr=12, vel=.7, bright=.55, att=.2, rel=.4, trem=8.4); T.pad(A + B_ + B_, 36, strings, .38, .3, tr=12, vel=.78, bright=.6, att=.2, rel=.4, trem=8.4)
    H = 'Bb1:4 F2:3 Ab2:7 Gb2:4 E2:3 F2:7 Db2:4 Eb2:3 F2:7 Eb2:4 B1:3 Bb1:7 '; T.pad(H, 36, horn, .65, .35, pick=(0, 2), vel=1, growl=.3); T.pad(H, 0, horn, .5, .35, pick=(0,), vel=.8, growl=.35)
    T.mel('Db5:4 F5:3 Bb5:7v Ab5:4 E5:3 G#5:7v Gb5:4 F5:3 Eb5:7 F5:4 Eb5:3 C5:7v', 44, 'erhu', .30, .1, .45, vel=.95); T.mel('Db5:4 F5:3 Bb5:7v B5:4 Ab5:3 E5:7 Gb5:4 F5:3 Eb5:4 Gb5:3 F5:4 A5:3 F5:7v', 52, 'erhu', .32, .1, .45, vel=1.)
    # 中段：蜕壳——水下、心跳、九声叠唱
    for i in range(9): T.put(choir([58 + [0, 1, 6, 7, 12, 13, 3, 8, 15][i]], 6 * 7 * T.spb, .5, 1.2, 1.5, 'u', 'a', 3, i), 28 * 7 + i * 5, .55, (i - 4) / 5, .6, 'nine')
    T.pad(w(('Bb1', 4), ('E2', 4)), 28, drone, .4, .4, vel=.6, bright=.1); T.pat('X.o....', sub, 28, 1, .5, 0, .2, 6); T.pat('xxxxoooooXXXXX', tom, 34, 1, .55, 0, .25); lul = 'F5:4 Db5:3 F5:4 Db5:3 Eb5:2 F5:2 Eb5:3 Bb4:7 F5:4 Db5:3 Ab5:4 F5:3 Eb5:2 Db5:2 C5:3 Bb4:7'
    for t, d, ms, fl in parse(lul)[0]: T.put(choir([ms[0]], d * T.spb, .6, .1, .45, 'u', voices=2, seed=int(t)), 28 * 7 + t, .30, -.15, .7, 'theme'); T.mel_log.append(('theme', (28 * 7 + t) * T.spb, d * T.spb, ms[0]))  # 安静下来，才听清她一直在哼摇篮曲
    T.pl(lul, 28, 'zheng', .30, .3, .7, vel=.5, tr=12); T.mel(lul, 0, 'xiao', .24, -.3, .7, vel=.7)
    T.pat('x......x...x..', rat, 0, 1, .30, .5, .4, 18); T.pat('x..x.x.x..x.xx', rat, 36, 1, .26, .5, .3, 12)
    for b in (0, 8, 16, 24, 36, 44, 52): T.put(gong('xiao', .8, b), b * 7, .18, .35, .4, 'gong'); T.put(gong('da', .7, b), b * 7, .18, -.1, .35, 'gong'); T.put(cymbal(.5, 2, b), b * 7, .11, -.3, .3, 'cym')
    for b in (16, 28, 36, 52): T.put(boom(1, seed=b), b * 7, .42, 0, .3, 'boom')
    T.put(riser(3.2, rng(5)), 36 * 7 - 3.2 / T.spb, .22, 0, .4, 'riser')
    return {'boss2': T}

def boss3():
    T = Track('boss3', 92, 4, 44, 'hall', -16, .95, 14)  # 无相：余烬主题完整陈述 → 熄灭(古琴独白) → f 小调重燃
    a = [1, .5, .7, .5, .9, .5, .75, .6]; I = 'D2m:8 Bb1M:4 A1s4:4 '; H = H12 + H34; hq = 'D2m:8 G2m9:4 D2m:4 '
    T.ost(I + H + H12 + 'Bb1M:4 F2M:4 G2m:4 A1M:4 ', [0, 0, 12, 0, 7, 0, 12, 7], 0, .25, .5, -.1, .15, a, 12); T.ost(H + H12, [12, 19, 15, 24], 4, .25, .22, .4, .3, a, 12, .2, 'mid')
    T.ost(H + H34, [0, 0, 12, 0, 7, 0, 12, 7], 24, .25, .54, -.1, .15, a, 3); T.ost(H + H34, [24, 19, 15, 19], 24, .25, .24, .4, .3, a, 3, .2, 'mid')
    T.ost('D2m:8 Bb1M:4 A1M:4 ', [0, 0, 12, 0, 7, 0, 13, 12], 40, .25, .54, -.1, .15, a, 12)
    T.pat('X.......X...o...|X.......X.o.oooo', da, 0, .25, .6, 0, .3, 2); T.pat('X..o..X.X...o.o.|X..o..X.X.o.X.oo', da, 4, .25, .6, 0, .25, 8); T.pat('X..o.oX.X..oX.o.|X..o.oX.X.X.XXXX', da, 24, .25, .62, 0, .25, 8); T.pat('X.o.X.o.X.o.XXXX', da, 40, .25, .6, 0, .25, 4)
    T.pat('....X..x....X.xo', tang, 4, .25, .38, .2, .3, 16); T.pat('....X..x....X.xo', tang, 24, .25, .4, .2, .3, 20); T.pat('x.xxx.xx', rm, 12, .25, .09, -.4, .2, 16); T.pat('x.xxx.xx', rm, 24, .25, .10, -.4, .2, 40)
    T.pad(I, 0, choir, .9, .5, vel=.75, vow='m', to='a', att=.6, rel=1); T.pad(H + H12 + 'Bb1M:4 F2M:4 G2m:4 A1M:4 ', 4, choir, .8, .5, tr=12, vel=.75, vow='o', att=.3, rel=.8)
    def sing(s, bar, tr, g, vow='a', oct=True):  # 合唱齐唱主题
        for t, d, ms, fl in parse(s, tr)[0]: T.put(choir([ms[0], ms[0] - 12] if oct else ms, d * T.spb * 1.03, .95, .07 if d < 1 else .16, .3, vow, voices=8, seed=int(t * 4)), bar * 4 + t, g, 0, .5, 'theme'); T.mel_log.append(('theme', (bar * 4 + t) * T.spb, d * T.spb, ms[0]))
    T.pad('D2:1.5 A2:.5 C3:2 Bb2:.5 A2:.5 G2:1 A2:2 F2:1.5 G2:.5 A2:2 G2:.5 F2:.5 C2:1 D2:2 ', 4, horn, .7, .35, pick=(0, 1, 2), vel=1.); T.mel(E3 + E4, 8, 'erhu', .32, .1, .45, vel=1); T.pad('F2:4 Bb1:4 G2:2 Bb1:2 A1:1 D2:3 ', 8, horn, .5, .35, pick=(0, 1, 2), vel=.8, att=.3)
    sing(E1 + E2, 12, 0, 1.0); T.mel('F5:1.5 E5:.5 D5:1 F5:1 | A5:2v G5:1 F5:1 | Bb5:1.5 A5:.5 G5:1 F5:1 | E5:1 F5:.5 E5:.5 C#5:2v |', 16, 'erhu', .32, .1, .45, vel=1.05)
    # 熄灭
    T.put(gong('tam', .9, 5), 80, .3, 0, .5, 'gong'); T.put(boom(1), 80, .5, 0, .4, 'boom'); T.pl('D3:1.5 A3:.5s C4:2v | Bb3:.5 A3:.5 G3:1 A3:2v | F3:1.5 G3:.5 A3:1 D4:1h | C#4:1s E4:1 F4:1 G4:1 ', 20, g=.62, vel=.9, send=.5); T.pl('D2:4 G2:4 D2:4 A1:4', 20, g=.5, vel=.7); T.pad('D2:8 A1:8', 20, drone, .3, .4, vel=.5, bright=.08); T.pad('A1M:4', 23, strings, .4, .4, tr=12, vel=.8, bright=.7, att=2.2, rel=.3, trem=11); T.put(riser(2.6, rng(9)), 96 - 2.6 / T.spb, .24, 0, .4, 'riser'); T.pat('....xxxxooooXXXX', da, 23, .25, .5, 0, .3)
    # 重燃：升小三度
    sing(E1 + E2 + E3 + E4, 24, 3, 1.15); T.pad(H, 24, strings, .42, .35, tr=15, vel=.85, bright=.65, att=.15, rel=.5, trem=11); T.mel(E3 + E4, 28, 'erhu', .3, .1, .4, vel=1.05, tr=3)
    T.pad(H34, 32, strings, .44, .35, tr=15, vel=.9, bright=.7, att=.15, rel=.5, trem=11)
    T.pad('F2:1.5 C3:.5 Eb3:2 Db3:.5 C3:.5 Bb2:1 C3:2 Ab2:1.5 Bb2:.5 C3:2 Bb2:.5 Ab2:.5 Eb2:1 F2:2 ', 24, horn, .65, .35, pick=(0, 1), vel=1.); T.pad('Ab2:1.5 C3:.5 Eb3:2 F3:1 Eb3:1 Db3:2 Db3:1.5 C3:.5 Bb2:1 Ab2:1 G2:1 F2:3 ', 32, horn, .7, .35, pick=(0, 1), vel=1.); T.pad(H34, 32, choir, .9, .5, tr=15, vel=.95, vow='a', att=.2, rel=.7)
    sing('F5:1.5 Eb5:.5 C5:2 | Db5:1 C5:1 Ab4:2 | Bb4:1.5 Ab4:.5 G4:1 F4:1 | E4:1 G4:1 C5:2 |', 36, 0, 1.05); T.pad('F2m:4 Db2M:4 Bb1m:4 C2M:4 ', 36, choir, .85, .5, tr=12, vel=.9, vow='a', att=.2, rel=.6); T.pad('F2m:4 Db2M:4 Bb1m:4 C2M:4 ', 36, strings, .44, .35, tr=12, vel=.9, bright=.7, att=.15, rel=.4, trem=11)
    T.pad('D2m:8 Bb1M:4 A1M:4 ', 40, choir, .95, .5, tr=12, vel=.95, vow='a', to='o', att=.2, rel=.9); T.pad('D2:1.5 A2:.5 C3:2 Bb2:.5 A2:.5 G2:1 A2:2 Bb1:4 A1:4 ', 40, horn, .7, .35, pick=(0, 1, 2), vel=1.)
    for b in (0, 4, 8, 12, 16, 24, 28, 32, 36, 40): T.put(gong('tam', .8, b, 6), b * 4, .19, .1, .4, 'gong'); T.put(zhong([50, 53, 45][b // 4 % 3] + (3 if 24 <= b < 36 else 0), .9, 5, b), b * 4, .32, -.25, .5, 'zhong'); T.put(cymbal(.55, 2.6, b), b * 4, .11, .3, .3, 'cym')
    for b in (4, 12, 24, 32): T.put(boom(1, seed=b), b * 4, .42, 0, .3, 'boom')
    return {'boss3': T}

def bassline(h): return ' '.join(re.match(r'[A-G][#b]?\d', k)[0] + ':' + k.split(':')[1] for k in h.split())
rat = lambda v, i: rattle(v, i)
LULL = 'A4:2 F4:1 | A4:2 F4:1 | G4:1 A4:1 G4:1 | D4:3v | A4:2 F4:1 | C5:2 A4:1 | G4:1 F4:1 E4:1 | D4:3v |'  # 摇篮曲：小三度来回晃，像摇篮的两头

def bamboo():
    """竹海：正午。Bb 宫，笛子跳着走，竹板与竹筒打拍；战斗层加花鼓、琵琶，轻快利落"""
    X = Track('bamboo_explore', 104, 4, 40, 'valley', -21, .9, 31, air=6.4); C = Track('bamboo_combat', 104, 4, 40, 'hall', -18, .55, 32, air=3.2); up = 5
    hA = 'Bb1M:4 F2M:2 Eb2M7:2 G2m7:4 F2s4:2 F2M:2 Bb1M:4 Eb2M7:4 C2m7:4 F2s4:2 Bb1M:2 '; hB = 'Eb2M7:4 F2M:4 D2m7:4 G2m7:4 Eb2M7:4 F2M:4 Bb1M:4 F2s4:2 F2M:2 '; hC = 'G2m7:4 D2m7:4 Eb2M7:4 F2M:4 C2m7:4 D2m7:4 Eb2M7:4 F2s4:4 '
    form = hA + hA + hB + hC + hA; th = E1 + E2 + E1 + E3
    broken(X, form, 0, [0, -1, 2, 4, -1, 3, 2, -1], .26, step=.5, ring=1.2); broken(X, hB, 16, [4, 3, 2, 3, 4, -1, 3, 2] * 2, .16, step=.25, vel=.42, ring=1., pan=-.35)
    X.mel(th, 8, 'dizi', .22, -.15, .5, tr=up + 12 - 12, vel=.8); X.pl(th, 8, 'pipa', g=.2, vel=.55, pan=.3, tr=up)
    X.mel('F5:.5 G5:.5 Bb5:1 G5:.5 F5:.5 D5:1 | F5:1.5 D5:.5 C5:2v | D5:.5 F5:.5 G5:1 F5:.5 D5:.5 C5:1 | Bb4:3v r:1 | F5:.5 G5:.5 Bb5:1 C6:1 Bb5:1 | G5:1.5 F5:.5 D5:2v | C5:1 D5:.5 F5:.5 G5:1 F5:1 | Bb5:3v r:1 |', 16, 'dizi', .20, -.2, .5, vel=.78)
    X.mel('D5:2 Bb4:1 G4:1 | A4:1.5 C5:.5 D5:2v | G4:1 Bb4:1 D5:1 F5:1 | F5:1.5 D5:.5 C5:2v | Eb5:1.5 D5:.5 C5:1 G4:1 | F4:1 A4:1 D5:2v | Eb5:1 D5:1 C5:1 Bb4:1 | C5:3v r:1 |', 24, 'xiao', .30, .1, .6, vel=.75)
    X.mel(th, 32, 'dizi', .20, -.15, .5, tr=up, vel=.8); X.mel(E1 + E2 + E1 + E3, 32, 'erhu', .15, .2, .5, tr=up, vel=.65); X.mel('r:4 r:2 F5:.5 G5:.5 Bb5:1v | r:4 r:2 D5:.5 F5:.5 G5:1v | r:8 r:8', 0, 'dizi', .14, -.35, .7, vel=.6)
    X.pad(form, 0, strings, .28, .45, tr=12, vel=.45, bright=.36, att=.9, rel=1.4); X.pad(hB + hC, 16, strings, .18, .5, tr=24, vel=.4, bright=.45, att=1., rel=1.5, pick=(1, 3)); X.pl(bassline(form), 0, 'bass', .38, 0, .15, vel=.6)
    bam = lambda v, i: wood(430 + 55 * (i % 4), v, i); X.pat('x..x..x.....x.x.', bam, 0, .25, .11, .45, .4, 40); X.pat('....x.......x...', mu2, 8, .25, .05, -.45, .4, 32); X.pat('..x...x.', sh, 8, .5, .10, .4, .3, 32)
    for b, m in ((0, 82), (8, 89), (16, 86), (24, 82), (32, 89)): X.put(qing(m, .4, seed=b), b * 4 + 2, .09, .5, .7, 'qing')
    for b in (16, 32): gliss(X, b * 4, 65, 94, .17, root=70)
    a = [1, .5, .65, .85, .5, .65, .9, .55]
    C.ost(form, [0, 0, 12, 0, 7, 12, 0, 7], 0, .25, .6, -.12, .15, a, 12, .18); C.ost(hB + hC, [12, 19, 14, 7, 12, 19, 14, 19], 16, .25, .24, .4, .25, a, 12, .15, 'mid'); C.ost(hA, [12, 19, 14, 7, 12, 19, 14, 19], 32, .25, .26, .4, .25, a, 12, .15, 'mid')
    C.pat('X..x..X...x.X...', da, 0, .25, .50, 0, .2, 16); C.pat('X..x..X.X.x.X.x.', da, 16, .25, .52, 0, .2, 8); C.pat('X.......X...x...', da, 24, .25, .5, 0, .2, 7); C.pat('X.x.X.xxX.xxXXXX', da, 31, .25, .46, 0, .2); C.pat('X..x..X.X.x.X.xo', da, 32, .25, .54, 0, .2, 8)
    C.pat('x.xxo.xxx.xxo.xo', hua, 0, .25, .30, .3, .2, 40); C.pat('x.x.x.xxx.x.x.xx', bam, 0, .25, .10, -.4, .25, 40); C.pat('....X.......X.xx', tang, 8, .25, .32, .2, .22, 32); C.pat('..x...x...x...x.', sh, 0, .25, .12, .45, .2, 40)
    C.pl('Bb4:.5 D5:.5 F5:.5 G5:.5 Bb5:1t G5:.5 F5:.5 | G5:1t F5:.5 D5:.5 C5:1t D5:1t | Bb4:.5 D5:.5 F5:.5 G5:.5 F5:1t D5:1t | C5:.5 D5:.5 F5:1t C5:2t | ' * 2, 8, 'pipa', .30, .35, .25, vel=.85); C.pl('G5:.5 Bb5:.5 G5:.5 F5:.5 D5:1t G4:1t | A4:.5 C5:.5 D5:.5 F5:.5 D5:2t | Eb5:.5 G5:.5 Bb5:1t G5:1t D5:1t | C5:.5 F5:.5 G5:.5 F5:.5 C5:2t | ' * 2, 24, 'pipa', .30, .35, .25, vel=.85)
    C.pad(hB, 16, horn, .44, .35, tr=12, pick=(0, 1), vel=.82, att=.08, rel=.3); hero = 'G3:1.5 D4:.5 F4:2 Eb4:.5 D4:.5 C4:1 D4:2 Bb3:1.5 C4:.5 D4:2 C4:.5 Bb3:.5 F3:1 G3:2 G3:1.5 D4:.5 F4:2 Eb4:.5 D4:.5 C4:1 D4:2 D4:1.5 F4:.5 G4:2 Bb4:.5 A4:.5 G4:1 F4:2'; C.pad(hero, 32, horn, .52, .35, pick=(0,), vel=.88, att=.05, rel=.2)
    C.pad(hA + hB + hC, 8, strings, .34, .3, tr=24, vel=.65, bright=.65, att=.1, rel=.4, trem=11, pick=(1, 3)); C.pad(hA, 32, strings, .40, .3, tr=24, vel=.75, bright=.7, att=.08, rel=.4, trem=11, pick=(0, 1, 3))
    for b in range(0, 40, 8): C.put(cymbal(.55, 1.8, b), b * 4, .10, -.3, .3, 'cym'); C.put(gong('xiao', .55, b), b * 4, .11, .3, .3, 'gong')
    C.put(boom(.8, seed=1), 64, .3, 0, .3, 'boom'); C.put(boom(.85, seed=2), 128, .32, 0, .3, 'boom')
    return {'bamboo_explore': X, 'bamboo_combat': C}

def snow():
    """断天雪岭：晴雪。C 宫，磬与泛音如冰晶，箫声空旷，弦乐高悬；战斗层马蹄般的大鼓与号角翻山"""
    X = Track('snow_explore', 84, 4, 34, 'valley', -21, 1.3, 33, air=7); C = Track('snow_combat', 84, 4, 34, 'hall', -18, .75, 34, air=3.2); up = -5
    hI = 'C2s2:8 '; hA = 'C2M:4 G2M:4 A1m7:4 F2M7:2 G2s4:2 C2M:4 E2m7:4 F2M7:4 G2s4:2 G2M:2 '; hB = 'F2M7:4 G2M:4 E2m7:4 A1m7:4 D2m7:4 G2M:4 C2M:4 G2s4:4 '; form = hI + hA + hB + hA + hB; th = E1 + E2 + E1 + E3
    broken(X, hI + hA, 0, [0, -1, 1, -1, 2, -1, 4, -1], .28, step=.5, ring=3.); broken(X, hB, 10, [0, 1, 2, 3, 4, 3, 2, 1], .24, step=.5, ring=2.8); broken(X, hA + hB, 18, [0, -1, 2, 4, 3, -1, 2, 1], .26, step=.5, ring=2.8)
    X.mel(th, 2, 'xiao', .30, -.1, .8, tr=up + 12, vel=.72); X.pl(th, 2, 'zheng', g=.16, vel=.45, pan=.3, tr=up + 12, send=.7)
    X.mel('A5:1.5 G5:.5 E5:2v | D5:1.5 E5:.5 G5:2v | B4:1 D5:1 E5:1 G5:1 | E5:3v r:1 | F5:1.5 E5:.5 D5:1 A4:1 | B4:1 D5:1 G5:2v | E5:1.5 D5:.5 C5:2v | D5:3v r:1 |', 10, 'erhu', .24, .12, .7, vel=.7)
    X.mel(th, 18, 'dizi', .17, -.2, .8, tr=up + 12, vel=.7); X.mel(th, 18, 'cello', .26, .15, .6, tr=up, vel=.6); X.mel('A5:1.5 G5:.5 E5:2v | D5:1.5 E5:.5 G5:2v | B5:1 G5:1 E5:1 G5:1 | A5:3v r:1 | F5:1.5 E5:.5 D5:1 A5:1 | B5:1 A5:1 G5:2v | E5:1.5 D5:.5 C5:2v | D5:3v r:1 |', 26, 'xiao', .28, -.1, .8, vel=.7)
    X.pl('r:3 G5:.5h C6:.5h r:4 r:3 E5:.5h A5:.5h r:4 r:2 D5:.5h G5:.5h B5:1h r:4 r:3 A5:.5h C6:.5h r:4 ' * 1, 10, g=.26, pan=-.4, send=.8); X.pl('r:3 G5:.5h C6:.5h r:4 r:3 E5:.5h A5:.5h r:4 r:2 D5:.5h G5:.5h B5:1h r:4 r:3 A5:.5h C6:.5h r:4 ', 26, g=.26, pan=.4, send=.8)
    X.pad(form, 0, strings, .28, .55, tr=12, vel=.42, bright=.3, att=1.4, rel=2.); X.pad(form, 0, strings, .22, .6, tr=24, vel=.4, bright=.5, att=1.6, rel=2.2, pick=(1, 3)); X.pad(hB, 26, choir, .4, .7, tr=24, vel=.45, vow='u', to='a', att=1., rel=1.6, pick=(0, 1)); X.pl(bassline(form), 0, 'bass', .34, 0, .2, vel=.55)
    for i in range(17): X.put(qing([84, 91, 88, 95, 86][i % 5], .35, seed=i), i * 8 + [2, 3, 2.5][i % 3], .10, .6 * (-1) ** i, .9, 'qing')
    for b in (2, 10, 18, 26): gliss(X, b * 4, 72, 98, .13, root=72, dur=1.)
    a = [1, .5, .8, .55]
    C.ost(form, [0, 0, 12, 0, 7, 0, 12, 7], 0, .25, .58, -.1, .15, a, 12, .2); C.ost(hA + hB + hA + hB, [12, 7, 19, 7, 14, 7, 19, 7], 2, .25, .24, .4, .28, a, 12, .17, 'mid')
    gal = 'X..xX...X..xX.x.'; C.pat(gal, da, 0, .25, .52, 0, .22, 17); C.pat('X.x.X.x.XxXxXXXX', da, 17, .25, .48, 0, .22); C.pat(gal, da, 18, .25, .55, 0, .22, 16); C.pat('..xx..xx..xx..xx', rm, 2, .25, .10, -.4, .2, 32); C.pat('....X..x....X.xx', tang, 2, .25, .36, .25, .25, 32); C.pat('x...x...x...x...', sh, 0, .25, .12, .45, .2, 34)
    hero = 'A3:1.5 E4:.5 G4:2 F4:.5 E4:.5 D4:1 E4:2 C4:1.5 D4:.5 E4:2 D4:.5 C4:.5 G3:1 A3:2 A3:1.5 E4:.5 G4:2 F4:.5 E4:.5 D4:1 E4:2 E4:1.5 G4:.5 A4:2 C5:.5 B4:.5 A4:1 G4:2'
    C.pad(hero, 2, horn, .54, .4, pick=(0,), vel=.85, att=.05, rel=.25); C.pad(hero, 18, horn, .60, .4, pick=(0, 1), vel=.95, att=.05, rel=.25); C.pad(hB, 10, horn, .42, .4, tr=12, pick=(0, 1), vel=.8, att=.1, rel=.3); C.pad(hB, 26, horn, .46, .4, tr=12, pick=(0, 1, 2), vel=.9, att=.1, rel=.3)
    C.pad(form, 0, strings, .36, .35, tr=24, vel=.7, bright=.7, att=.1, rel=.4, trem=10, pick=(0, 1, 3)); C.pad(hA + hB, 18, choir, .6, .45, tr=12, vel=.8, vow='a', att=.2, rel=.7); C.mel(th, 18, 'erhu', .24, .1, .45, tr=up + 12, vel=.95)
    for b in (2, 6, 10, 14, 18, 22, 26, 30): C.put(cymbal(.55, 2.2, b), b * 4, .11, -.3, .3, 'cym'); C.put(gong('xiao' if b % 8 else 'da', .5, b), b * 4, .11, .3, .3, 'gong')
    for b in (2, 18, 26): C.put(boom(.9, seed=b), b * 4, .34, 0, .3, 'boom')
    return {'snow_explore': X, 'snow_combat': C}

def sky():
    """天宫残垣：黎明金光。D 宫，编钟领奏、琴声阔步、人声如云；战斗层三连音推进，恢弘明亮"""
    X = Track('sky_explore', 72, 4, 28, 'temple', -21, 1.1, 35, air=6.4); C = Track('sky_combat', 72, 4, 28, 'hall', -18, .75, 36, air=3.2); up = -3
    hA = 'D2M:4 A1M:4 B1m7:4 G1M7:2 A1s4:2 D2M:4 F#2m7:4 G2M7:4 A1s4:2 A1M:2 '; hB = 'G2M7:4 A1M:4 F#2m7:4 B1m7:4 G2M7:4 A1M:4 '; hC = 'D2M:4 G1M7:4 D2M:4 A1s4:4 '; form = hC[:18].strip() + ' ' + hA + hB + hA + hC; form = 'D2M:4 G1M7:4 ' + hA + hB + hA + hC; th = E1 + E2 + E1 + E3
    broken(X, 'D2M:4 G1M7:4 ' + hA, 0, [0, 1, 2, 3, 4, 3, 2, 1], .28, step=.5, ring=3.); broken(X, hB, 10, [0, 1, 2, 4, 3, 4, 2, 3] * 2, .20, step=.25, vel=.45, ring=2.); broken(X, hA + hC, 16, [0, 1, 2, 3, 4, 3, 2, 1], .28, step=.5, ring=3.)
    for bar in (2, 16):
        for t, d, ms, fl in parse(th, up + 12)[0]:
            if d >= 1: X.put(zhong(ms[0], .55, 4, int(t)), bar * 4 + t, .24, (-1) ** int(t) * .3, .7, 'zhong', X.hum()); X.mel_log.append(('zhong', (bar * 4 + t) * X.spb, 1., ms[0]))
    X.mel(th, 2, 'xiao', .22, -.1, .7, tr=up + 12, vel=.65); X.mel('B5:1.5 A5:.5 F#5:2v | E5:1.5 F#5:.5 A5:2v | C#5:1 E5:1 F#5:1 A5:1 | F#5:3v r:1 | G5:1.5 F#5:.5 E5:1 B4:1 | C#5:1 E5:1 A5:2v |', 10, 'erhu', .24, .12, .6, vel=.75); X.mel(th, 16, 'dizi', .20, -.15, .65, tr=up + 12, vel=.78); X.mel('A5:3v F#5:1 | E5:2 D5:2v | F#5:3v D5:1 | E5:4v |', 24, 'dizi', .18, -.2, .7, vel=.65)
    X.pad(form, 0, strings, .32, .5, tr=12, vel=.48, bright=.34, att=1.1, rel=1.8); X.pad(hB + hA, 10, strings, .24, .55, tr=24, vel=.45, bright=.45, att=1.2, rel=1.8, pick=(0, 1, 3)); X.pad(hB, 10, choir, .6, .6, tr=12, vel=.5, vow='o', to='a', att=1., rel=1.6); X.pad(hA + hC, 16, choir, .5, .65, tr=12, vel=.5, vow='a', att=1., rel=1.8, pick=(1, 2, 3)); X.pad('D2:4 G1:4 ' + bassline(hA), 0, horn, .22, .6, pick=(0,), vel=.4, att=.6, rel=.8); X.pl(bassline(form), 0, 'bass', .38, 0, .2, vel=.6)
    for b, m in ((0, 86), (2, 90), (10, 86), (16, 93), (24, 90)): X.put(qing(m, .4, seed=b), b * 4 + 2, .10, .5, .8, 'qing'); gliss(X, b * 4, 66, 93, .15, root=62, dur=.9)
    a = [1, .55, .7, .85, .55, .7]; S = 1 / 3
    C.ost(form, [0, 0, 12, 7, 12, 7], 0, S / 2 * 2, .6, -.1, .15, a, 12, .22); C.ost(hA + hB + hA + hC, [12, 16 - 4, 19, 24, 19, 12], 2, S, .24, .4, .28, a, 12, .18, 'mid')
    C.pat('X..o..X.xo.o', da, 0, S, .54, 0, .25, 27); C.pat('X.xX.xXxxXXX', da, 27, S, .5, 0, .25); C.pat('...X..x..X.x', tang, 2, S, .38, .25, .28, 25); C.pat('x.xx.xx.xx.x', rm, 2, S, .10, -.4, .2, 26); C.pat('.xx.xx.xx.xx', sh, 0, S, .11, .45, .2, 28)
    hero = 'B3:1.5 F#4:.5 A4:2 G4:.5 F#4:.5 E4:1 F#4:2 D4:1.5 E4:.5 F#4:2 E4:.5 D4:.5 A3:1 B3:2 B3:1.5 F#4:.5 A4:2 G4:.5 F#4:.5 E4:1 F#4:2 F#4:1.5 A4:.5 B4:2 D5:.5 C#5:.5 B4:1 A4:2'
    C.pad(hero, 2, horn, .56, .4, pick=(0,), vel=.88, att=.05, rel=.25); C.pad(hero, 16, horn, .62, .4, pick=(0, 1), vel=.95, att=.05, rel=.25); C.pad(hB, 10, horn, .46, .4, tr=12, pick=(0, 1), vel=.85, att=.08, rel=.3); C.pad(form, 0, strings, .38, .35, tr=24, vel=.72, bright=.68, att=.1, rel=.4, trem=9, pick=(0, 1, 3))
    C.pad(hB + hA + hC, 10, choir, .75, .5, tr=12, vel=.82, vow='a', att=.2, rel=.8); C.mel(th, 16, 'erhu', .26, .1, .45, tr=up + 12, vel=1.)
    for b in range(0, 28, 2): C.put(zhong([62, 69, 66, 57][b // 2 % 4], .7, 3, b), b * 4, .2, -.3, .45, 'zhong')
    for b in (0, 2, 6, 10, 13, 16, 20, 24): C.put(cymbal(.55, 2.2, b), b * 4, .11, -.3, .3, 'cym'); C.put(gong('da', .5, b), b * 4, .13, .2, .35, 'gong')
    for b in (2, 10, 16): C.put(boom(.9, seed=b), b * 4, .36, 0, .3, 'boom')
    return {'sky_explore': X, 'sky_combat': C}

def nest():
    """蛊母巢：3/4 摇篮曲。女声哼、八音似的泛音、拨浪鼓，温柔得不对劲；战斗层只加鼓与低弦，不盖住哼唱"""
    X = Track('nest_explore', 72, 3, 40, 'cave', -21, 1.2, 37); C = Track('nest_combat', 72, 3, 40, 'cave', -19, .7, 38)
    hA = 'D2m:3 D2m:3 G1m:3 D2m:3 D2m:3 F2M:3 A1s4:3 D2m:3 '; hB = 'Bb1M7:3 Bb1M7:3 D2m:3 D2m:3 G1m9:3 Eb2M7:3 A1b2:3 A1s4:3 '; form = hA + hA + hB + hA + hB
    X.pad(form, 0, drone, .26, .4, vel=.45, bright=.08, pick=(0, 1)); X.pad(form, 0, strings, .22, .6, tr=12, vel=.35, bright=.16, att=1.3, rel=1.8)
    def hum(score, bar, g, tr=0, vow='m', v=1):
        for t, d, ms, fl in parse(score, tr)[0]: X.put(choir([ms[0]], d * X.spb, .55, .12, .5, vow, 'u' if vow == 'm' else None, voices=v, seed=int(t * 2 + bar)), bar * 3 + t, g, -.1, .8, 'theme'); X.mel_log.append(('theme', (bar * 3 + t) * X.spb, d * X.spb, ms[0]))
    hum(LULL, 8, .34); hum(LULL, 24, .34, 0, 'u', 2); hum(LULL, 24, .2, 12, 'u', 2)
    for bar, g in ((0, .34), (8, .22), (24, .30)): X.pl(' '.join(k if k == '|' else k + 'h' for k in LULL.replace('v', '').split()), bar, 'zheng', g, .25, .7, vel=.5, tr=12, ring=3.)
    X.mel('D5:3 Bb4:2 A4:1 | F4:3v D4:3v | Bb4:2 A4:1 G4:3 | Bb4:2 A4:1 G4:1 E4:2v'.replace('|', ''), 16, 'xun', .28, -.2, .8, vel=.6); X.mel('F5:3 D5:3 | A4:2 F4:1 D4:3v | G4:2 Bb4:1 D5:3 | Bb4:3 A4:3v'.replace('|', ''), 32, 'xiao', .24, .2, .8, vel=.6)
    for b in range(0, 40, 2): X.put(rattle(.6, b), b * 3 + (2 if b % 4 else 0), .13, .5 * (-1) ** (b // 2), .7, 'wood'); 
    for i in range(20): X.put(modes([hz(62)], [1], [.06], .1, rng(i), glide=lambda t: .7 + 9 * t), X.r.uniform(0, 120), .04, X.r.uniform(-.8, .8), 1., 'drip')
    X.pat('x..', sub, 0, 1, .22, 0, .1, 40)
    C.ost(form, [0, None, 12, 0, 13, 12], 0, .5, .55, -.1, .2, [1, .6, .7, .85, .55, .7], 12, .2); C.pat('X..x.x|X.xo.o', tom, 0, .5, .55, 0, .2, 20); C.pat('X.....|X...x.', da, 0, .5, .5, 0, .22, 20); C.pat('x.xx.x', rat, 0, .5, .20, .4, .3, 40); C.pat('.x.x.x.xx.xx', hua, 8, .25 * 2, .22, -.35, .25, 16)
    C.pad(hB, 16, horn, .5, .4, pick=(0, 2), vel=.85, att=.3, growl=.2); C.pad(hB, 32, horn, .5, .4, pick=(0, 2), vel=.9, att=.3, growl=.2); C.pad(form, 0, strings, .3, .35, tr=12, vel=.6, bright=.5, att=.2, rel=.5, trem=9)
    for b in (0, 8, 16, 24, 32): C.put(gong('xiao', .6, b), b * 3, .14, .3, .4, 'gong'); C.put(boom(.8, seed=b), b * 3, .3, 0, .3, 'boom')
    return {'nest_explore': X, 'nest_combat': C}

def wuxiang():
    """无相战前两段(第三段即 boss3 的完整主题)。一段：借来的脸——主题被不同乐器轮流"戴上"，和声空着；二段：天帝之威——编钟、号角、全套鼓"""
    A = Track('boss3a', 92, 4, 24, 'temple', -18.5, 1., 41); B = Track('boss3b', 92, 4, 24, 'hall', -17, .8, 42); H = H12 + H34; a = [1, .5, .7, .5, .9, .5, .75, .6]
    A.ost(H + H + H, [0, None, 12, None, 0, 7, None, 12], 0, .25, .5, -.1, .2, a, 12); A.pat('X.........o.....|X.....x...o..x..', da, 0, .25, .5, 0, .3, 12); A.pat('..x...x...x.x...', rm, 8, .25, .09, -.4, .3, 16); A.pat('x.......', sub, 0, .5, .4, 0, .1, 24)
    A.pad(H + H + H, 0, strings, .24, .6, tr=12, vel=.42, bright=.2, att=.8, rel=1.2, pick=(0, 1)); A.pad('D2:16 D2:16 ' * 3, 0, drone, .28, .4, vel=.5, bright=.1)
    A.mel(E1 + E2, 0, 'xun', .32, -.2, .7, vel=.8); A.pl(E3 + E4, 4, 'pipa', g=.36, vel=.8, pan=.3); A.mel(E1 + E2, 8, 'erhu', .30, .15, .6, vel=.8); A.pl(E3 + E4, 12, 'zheng', g=.42, vel=.75, pan=-.2, tr=12)
    A.mel(E1 + E2 + E3 + E4, 16, 'xiao', .26, -.15, .7, vel=.85); A.pl(E1 + E2 + E3 + E4, 16, 'guqin', g=.40, vel=.8, pan=.15, tr=1 - 1)
    A.pad(H, 16, choir, .8, .6, tr=12, vel=.55, vow='m', to='u', att=.8, rel=1.2)
    for b in (0, 8, 16): A.put(gong('tam', .6, b, 6), b * 4, .16, 0, .5, 'gong'); A.put(zhong([50, 53, 45][b // 8], .8, 5, b), b * 4, .3, -.2, .5, 'zhong')
    B.ost(H + H + H, [0, 0, 12, 0, 7, 0, 12, 7], 0, .25, .54, -.1, .15, a, 12); B.ost(H + H + H, [12, 19, 15, 24], 0, .25, .22, .4, .3, a, 12, .2, 'mid'); B.pat('X..o..X.X...o.o.|X..o..X.X.o.X.oo', da, 0, .25, .6, 0, .25, 12); B.pat('....X..x....X.xo', tang, 0, .25, .38, .2, .3, 24); B.pat('x.xxx.xx', rm, 8, .25, .09, -.4, .2, 32)
    hero = 'D3:1.5 A3:.5 C4:2 Bb3:.5 A3:.5 G3:1 A3:2 F3:1.5 G3:.5 A3:2 G3:.5 F3:.5 C3:1 D3:2 A3:1.5 C4:.5 D4:2 F4:.5 E4:.5 D4:1 C4:2 Bb3:1.5 A3:.5 G3:1 F3:1 E3:.5 F3:.5 D3:3'
    B.pad(hero, 0, horn, .6, .4, pick=(0, 1), vel=.95, att=.05, rel=.25); B.pad(hero, 16, horn, .66, .4, pick=(0, 1), vel=1., att=.05, rel=.25); B.mel(E3 + E4 + E1 + E2, 8, 'erhu', .32, .1, .45, vel=1., tr=0); B.mel(E1 + E2 + E3 + E4, 16, 'erhu', .24, .1, .45, vel=1., tr=12)
    B.pad(H + H + H, 0, strings, .38, .35, tr=12, vel=.78, bright=.6, att=.15, rel=.5, trem=11); B.pad(H, 8, choir, .8, .5, tr=12, vel=.75, vow='o', att=.3, rel=.8); B.pad(H, 16, choir, .9, .5, tr=12, vel=.85, vow='a', att=.25, rel=.8)
    for b in range(0, 24, 4): B.put(zhong([50, 57, 53, 45][b // 4 % 4], .85, 4, b), b * 4, .3, -.25, .5, 'zhong'); B.put(cymbal(.55, 2.4, b), b * 4, .11, .3, .3, 'cym'); B.put(gong('da', .6, b), b * 4, .16, .1, .4, 'gong')
    for b in (0, 8, 16): B.put(boom(1, seed=b), b * 4, .4, 0, .3, 'boom')
    return {'boss3a': A, 'boss3b': B}

def stingers():
    V = Track('victory', 72, 4, 2, 'hall', -17, 1.1, 20, False, 3.2)
    V.put(gong('da', .7, 1), 0, .3, 0, .4, 'gong'); V.put(boom(.8), 0, .4, 0, .3, 'boom'); V.pad('D2:1.5 A2:.5 D3:4', 0, horn, .6, .5, pick=(0, 1, 2), vel=.95); V.pad('D2M:2 G2M:1 D2M:4', 0, strings, .5, .5, tr=12, vel=.85, bright=.5, att=.15, rel=2.); V.pad('D2M:2 G2M:1 D2M:4', 0, choir, .9, .6, tr=12, vel=.85, vow='o', to='a', att=.2, rel=2.)
    for i, m in enumerate((74, 81, 86, 90)): V.put(zhong(m - 12, .7, 4, i), [0, 1.5, 2, 3][i], .3, .2, .6, 'zhong')
    V.pl('D3,A3,D4,F#4:2 r:1 A4:.5h D5:.5h F#5:2h', 0, 'zheng', .5, -.2, .5, strum=.05)
    D = Track('death', 60, 4, 1, 'void', -18, 1.2, 21, False, 5.0)
    D.put(boom(1), 0, .6, 0, .4, 'boom'); D.put(gong('tam', .5, 2), .05, .25, 0, .5, 'gong'); D.pl('A3:.7 F3:.7 Eb3:.9f D3,D2:3v', 0, g=.8, vel=.85, send=.6); D.pad('D2b2:5', 0, choir, .9, .7, vel=.6, vow='a', to='m', att=.4, rel=3); D.mel('A4:1.4 Ab4:.6f D4:3vp', .5, 'xun', .3, -.1, .8)
    return {'victory': V, 'death': D}

SUITES = dict(title=title, town=town, act1=act1, act2=act2, act3=act3, dungeon=dungeon, rift=rift, tribulation=tribulation, boss1=boss1, boss2=boss2, boss3=boss3, bamboo=bamboo, snow=snow, sky=sky, nest=nest, wuxiang=wuxiang, stingers=stingers)
PAD = .25; KBPS = 56; NEW = {'bamboo', 'snow', 'sky', 'nest', 'wuxiang', 'act2', 'act3', 'dungeon', 'rift', 'tribulation', 'boss1', 'boss2', 'boss3'}; LEAN = {'nest_combat': 36}
def rate(k, name):
    """码率：55=32 kHz/56k 截止约 11 kHz，44=32 kHz/44k 截止约 9.5 kHz。探索曲与地宫 10k 以上低于 -55 dB，用 44；标题、镇与重打击的战斗/首领曲用 55；幕一 48 kHz/56k"""
    if k in LEAN: return LEAN[k]
    if name in {'title', 'town', 'act2', 'act3', 'rift', 'tribulation', 'boss1', 'boss2', 'boss3'} and not k.endswith('_explore'): return 55
    return 44 if name in NEW else KBPS
def render(name):
    import time; t0 = time.time(); info = {}
    for k, T in SUITES[name]().items():
        x = T.finish(low=.85 if T.target > -19 else 1.05); L = x.shape[1]
        os.makedirs(TMP, exist_ok=True); np.save(f'{TMP}/{k}.npy', x.astype(np.float16))
        # 循环文件首尾各多编码 PAD 秒的环绕内容，编码器延迟因此不影响接缝
        y = np.concatenate([x[:, -n(PAD):], x, x[:, :n(PAD)]], 1) if T.loop else x
        encode(y, f'{OUT}/music/{k}.m4a', rate(k, name)); tot = sum(T.en.values())
        info[k] = dict(loop=T.loop, start=PAD if T.loop else 0, length=L / SR, bpm=60 / T.spb, bpb=T.bpb, chords=T.ch_log, mel=[(i, round(a, 3), round(b, 3), m) for i, a, b, m in T.mel_log], energy={q: round(10 * np.log10(v / tot + 1e-9), 1) for q, v in sorted(T.en.items(), key=lambda z: -z[1])})
        print(f"{k}: {L / SR:.2f}s LUFS {lufs(x):.1f} TP {true_peak(x):.1f} | {info[k]['energy']} [{time.time() - t0:.0f}s]", flush=True)
    json.dump(info, open(f'{TMP}/music_{name}.json', 'w'))
def fanout(script, todo, workers=3):
    """每首一个子进程并行（沙箱内不可用 multiprocessing 信号量）"""
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(workers) as ex: rc = list(ex.map(lambda q: subprocess.call([sys.executable, script, '--one', q], env={**os.environ, 'OMP_NUM_THREADS': '1'}), todo))
    if any(rc): sys.exit('失败: ' + ', '.join(q for q, c in zip(todo, rc) if c))
if __name__ == '__main__':
    if sys.argv[1:2] == ['--one']: render(sys.argv[2])
    else: fanout(__file__, sys.argv[1:] or list(SUITES))
