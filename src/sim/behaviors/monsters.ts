import type { Element } from '../../data/types';
import { EL, circle, dmg } from '../../data/monsterkit';
import { dirOf, dx, dz, hyp } from '../../core/math';
import { damage, push } from '../combat';
import { runEffects } from '../effects';
import { castMonster } from '../ai';
import { SLOT } from '../hero';
import { dropEmber, spawnDrop } from '../loot';
import type { Actor } from '../actor';
import type { Sim } from '../sim';
import type { Behavior } from './index';
import { guarded } from '../autoguard';
import { airtime, chatter, hush } from '../chatter';

/** 怪物喊话（头顶气泡）。谁能开口、多久能重说，由 chatter.ts 管。 */
export const BARK: Record<string, string[]> = {
  paper_shield: ['替我挡一挡。纸的，不疼。', '还有几张，都站起来。'],
  gang_rally: ['弟兄们，肥羊！', '并肩子上！', '大哥看着呢，都卖点力！'],
  gang_rout: ['大哥没了！风紧，扯呼——', '跑啊！账还没分呢！', '我上有老下有小！'],
  chief_whirl: ['都让开！我自己也停不住！', '看斧！——哪个是前头？'],
  weasel_beg: ['您看我，像人，还是像神？', '劳驾，您瞧我像不像个人？'],
  weasel_blessed: ['承您吉言！', '没骂我，就是夸我。'],
  arrow_back: ['我的箭……怎么认了你？', '还、还给我？！'],
  toad_gulp: ['咕咚。', '呱——人，不值钱。'],
  toad_burst: ['呕——都还你！钱也还你！', '不干不净，吃了要命！'],
  crab_flip: ['扶我起来！这是军令！', '谁！谁动了本将的天！'],
  koi_beach: ['水！水！', '我保佑你！我保佑你还不行吗！'],
  bamboo_cut: ['才砍一节？我有一千节！', '疼。……还剩好多。', '别看我矮，根还在！'],
  liu_cups: ['三杯。一杯都不许剩。', '不喝？那便泼在你身上。'],
  liu_drunk: ['都……喝了？你、你好酒量……'],
  ape_stuck: ['吱？拔、拔不出来……', '门闩！我的门闩！'],
  ape_ice: ['……脚下怎么响？', '吱——？'],
  drill_thrust: ['刺——！', '一、二，刺！', '听令！'],
  mirror_copy: ['这一招，我见过。', '你看，是不是你？'],
  bamboo_hold: ['根——扎稳了——', '我不动，你试试。'], crab_raise: ['本将要出钳了！', '钳来——！'], toad_swell: ['呱……呱……鼓……', '憋着呢，别惹我。'],
  ape_beat: ['咚！咚！', '吱——嗷！'], remnant_plant: ['立——定——', '顿枪！'], mirror_gather: ['光，都到我这儿来。', '照得见你，照得穿你。'],
  double_ult: ['这一招，你最得意吧？', '学得像不像？'],
  mirror_break: ['还没、还没照完——', '碎了……哪一片是我？'],
  immortal_fall: ['谁占了我的云头！', '我是仙……我是……哎哟。'],
  colossus_one: ['一。'], colossus_two: ['二。'], colossus_three: ['三——'],
  lamp_crave: ['亮……好亮……', '就看一眼……就一眼……'],
  weasel_spurn: ['三百年道行！你赔！', '不说就不说，打人做什么！'],
};
const said = new WeakMap<Sim, Map<string, number>>();
/** 小头目数拍子、报杀招的那几句是节奏提示，照旧每次都喊；到了烬渊人人都守一句只说一次的规矩。 */
export function bark(sim: Sim, a: Actor, key: string, gap = 9): void {
  if (!(a.boss || a.mini) || sim.map.def.kind === 'rift') { chatter(sim, a.x, a.z, BARK[key]!); return; }
  let m = said.get(sim); if (!m) said.set(sim, (m = new Map())); if ((m.get(key) ?? -99) + gap > sim.time) return; m.set(key, sim.time); const text = sim.rng.pick(BARK[key]!); hush(sim, sim.time + airtime(text)); sim.bus.emit('bark', { x: a.x, z: a.z, text });
}
/** 从 (x,z) 朝 u 走到不撞墙的最远处，至多 d */
function reach(sim: Sim, x: number, z: number, u: number, d: number): { x: number; z: number } { let k = 0; while (k < d && sim.map.grid.dist(x + dx(u) * (k + 0.4), z + dz(u) * (k + 0.4)) > 0.35) k += 0.4; return { x: x + dx(u) * k, z: z + dz(u) * k }; }
const puff = (sim: Sim, id: string, a: Actor, scale = 1): void => sim.bus.emit('fx', { id, x: a.x, z: a.z, y: 0, dir: a.facing, scale, actor: a.id });

export const behaviors: Record<string, Behavior> = {
  /** 把主角拖向自己；闪避中的主角拖不动 */
  pull_player(sim, c, a) { const p = c.target?.good ? c.target : sim.player, s = c.src; if (p.invuln > 0 || p.dead) return; const x = a.origin ? c.x : s.x, z = a.origin ? c.z : s.z, L = hyp(x - p.x, z - p.z); if (L < 0.5 || L > Number(a.max ?? 99)) return; push(p, (x - p.x) / L, (z - p.z) / L, Math.max(0, Math.min(Number(a.dist), L - (a.origin ? 0.3 : 1.4)))); if (a.link) s.links.push({ to: p, kind: String(a.link), until: sim.time + 0.45 }); },
  /** 不分敌我的爆炸：主角按倍率受伤，怪按最大气血比例受伤（记在主角名下） */
  bomb(sim, c, a) { const r = Number(a.r), el = String(a.el ?? 'poison') as Element; runEffects(sim, [{ kind: 'fx', id: String(a.fx ?? 'mob_burst'), anchor: 'origin', scale: r, params: { el, ...EL[el] } }, { kind: 'strike', anchor: 'origin', shape: circle(r), damage: dmg(Number(a.coef), el, { knock: 2.2 }) }, { kind: 'shake', strength: 0.3 }], c); for (const o of sim.alliesIn(c.src, c.x, c.z, r + 0.6)) if (o !== c.src && !o.boss && o.kind === 'monster') damage(sim, sim.player, o, o.maxLife * Number(a.pct) * (o.elite ? 0.2 : 1), { skill: 'bomb', crit: false, element: el, weight: 'heavy', dir: dirOf(o.x - c.x, o.z - c.z), x: o.x, z: o.z, dot: false, blocked: false, combo: 2, byPlayer: true, depth: 2 }, 2.4); },
  /** 场上同类召唤物不超过 max，才召 count 个到 r 处 */
  /** 小头目换气：气血每过一道坎(66%/33%)就喊人挡刀，喽啰死光他就露出破绽。一波爆发跳不过这道坎 */
  mob_gate(sim, c, a) { const s = c.src, m = s.ai!.mem, g = m.gate ?? 0, at = g ? 0.33 : 0.66; if (g > 1 || s.dead || s.life / s.maxLife > at) return; m.gate = g + 1; s.life = Math.max(s.life, s.maxLife * at); sim.cancelAction(s, true); bark(sim, s, String(a.key), 2); sim.bus.emit('fx', { id: 'shout', x: s.x, z: s.z, y: 0, dir: 0, scale: 5, actor: s.id, params: { color: 0xffc040 } }); behaviors.summon_cap!(sim, c, { unit: String(a.unit), n: Number(a.n) + g * 2, max: Number(a.n) + 4, r: Number(a.r ?? 2.4) }); sim.addStatus(s, s, 'mob_shield'); },
  mob_shield_check(sim, c) { const s = c.src; if (sim.actors.some((o) => !o.dead && o.owner === s.id && hyp(o.x - s.x, o.z - s.z) < 14)) return; sim.removeStatus(s, 'mob_shield'); sim.addStatus(s, s, 'exposed', 2.4); },
  summon_cap(sim, c, a) { const have = sim.actors.filter((o) => !o.dead && o.owner === c.src.id && o.defId === String(a.unit)).length; const n = Math.min(Number(a.n), Number(a.max) - have); if (n > 0) runEffects(sim, [{ kind: 'summon', unit: String(a.unit), count: n, radius: Number(a.r ?? 2), anchor: a.at === 'origin' ? 'origin' : 'self' }], c); },
  /** 抡着兵刃转：一圈红跟着他亮到停手，每转一下烧亮一次，圈多大就打多大；圈灭即停。斧光收在圈里，别盖住圈边 */
  whirl(sim, c, a) {
    const s = c.src, r = Number(a.r), n = Number(a.n), gap = Number(a.gap), g = sim.addTelegraph({ shape: circle(r), x: s.x, z: s.z, dir: s.facing, time: gap + 0.1, src: s, skill: c.skill, lethal: false, follow: true });
    const beat = (i: number): void => { if (s.dead || g.dead) return; g.t = 0; if (i === n - 1) g.dead = true; runEffects(sim, [{ kind: 'strike', shape: circle(r), damage: dmg(Number(a.coef), 'physical', { knock: Number(a.knock) }) }, { kind: 'fx', id: 'claw_arc', scale: r * 0.68, params: { angle: 340, color: 0xffd0a0 } }], { ...c, x: s.x, z: s.z, dir: s.facing, shown: !g.quiet }); };
    beat(0); for (let i = 1; i < n; i++) sim.after(gap * i, () => beat(i));
  },
  /** 自尽（自爆前摇走完） */
  suicide(sim, c) { const s = c.src; if (!s.dead) { s.shield = 0; sim.kill(s, s, { skill: 'suicide', crit: false, element: 'poison', weight: 'heavy', dir: s.facing, x: s.x, z: s.z, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 3 }, 1, 1); } },
  /** 蓄势走完：炸开。开着护身只吃三成半，也不会被掀翻 */
  /** 蓄势时身子一点点鼓起来，散了或炸了就瘪回去 */
  swell(sim, c, a) {
    const s = c.src, base = s.scale, t0 = sim.time, k = Number(a.k); const step = (): void => { const q = s.status('brace'); if (s.dead || !q) { s.scale = base; return; } s.scale = base * (1 + k * Math.min(1, (sim.time - t0) / 2.2)); sim.after(0.05, step); }; sim.after(0.05, step);
  },
  brace_burst(sim, c, a) {
    const s = c.src, p = sim.player, r = Number(a.r), el = String(a.el) as Element, held = guarded(sim) && hyp(p.x - s.x, p.z - s.z) < r + p.radius, coef = Number(a.coef) * (held ? 0.35 : 1); sim.removeStatus(s, 'brace');
    if (s.ai?.mem.teach && !held) { // 头一回没应对，当是教一次：疼，但最多掉当时气血的三成，打不死人
      runEffects(sim, [{ kind: 'fx', id: 'brace_blast', scale: r, params: { el, ...EL[el] } }, { kind: 'shake', strength: 0.6 }], c);
      if (!p.dead && p.invuln <= 0 && hyp(p.x - s.x, p.z - s.z) < r + p.radius) { const u = dirOf(p.x - s.x, p.z - s.z); damage(sim, s, p, p.life * 0.3, { skill: c.skill, crit: false, element: el, weight: 'massive', dir: u, x: p.x, z: p.z, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 }, 0); push(p, dx(u), dz(u), 2.6); } return;
    }
    runEffects(sim, [{ kind: 'fx', id: 'brace_blast', scale: r, params: { el, ...EL[el] } }, { kind: 'strike', shape: circle(r), damage: { ...dmg(coef, el, { knock: held ? 0 : 2.6 }), weight: held ? 'medium' : 'massive' } }, { kind: 'shake', strength: 0.6 }], { ...c, shown: true }); if (held && !p.dead) sim.bus.emit('fx', { id: 'ward_open', x: p.x, z: p.z, y: 0, dir: 0, scale: 3, actor: p.id });
  },
  /** 头一回见蓄势：一句话说清怎么破 */
  brace_tip(sim) {
    const h = sim.hero, guard = !!h.slots[SLOT.guard], first = !h.seen['tip:brace']; if (sim.player.dead || !first && (!guard || h.seen['tip:brace_guard'])) return; h.seen['tip:brace'] = true; if (guard) h.seen['tip:brace_guard'] = true; // 护身没学会就先不提，学会后再遇上补说一次
    sim.bus.emit('notice', { text: first ? `它在蓄势，普攻敲不动：按 {core} 用范围招打散${guard ? '，或按 {guard} 护身顶住' : ''}` : '蓄势打不散时，按 {guard} 护身也顶得住', tone: 'info' });
  },
  bark(sim, c, a) { bark(sim, c.src, String(a.key)); },
  /** 立刻放出自己的某一招（受击反应用）：打断手上的动作；被控时放不出 */
  cast_skill(sim, c, a) { const s = c.src, k = s.def?.skills.find((q) => q.id === a.id); if (!k || !s.canAct || s.spawnT > 0 || s.dash) return; sim.cancelAction(s, true); castMonster(sim, s, k, sim.player); },
  /** 头目倒下：同伙扔下铜钱四散而逃，几秒后才回过神。还有别的头目在场就不散 */
  gang_rout(sim, c) {
    const s = c.src; if (!s.elite && !s.status('gang_leader')) return; const l = sim.actors.filter((o) => !o.dead && o !== s && o.defId === s.defId && o.pack === s.pack && !o.good && hyp(o.x - s.x, o.z - s.z) < 18); if (!l.length || l.some((o) => o.elite || o.status('gang_leader'))) return;
    bark(sim, l[0]!, 'gang_rout', 4); for (const o of l) sim.after(sim.rng.range(0.05, 0.4), () => { if (o.dead) return; sim.addStatus(o, o, 'rout', sim.rng.range(3.6, 5)); });
  },
  /** 讨封：立起来作揖。等它说完，得谢礼（按击杀结算，另送一颗灵珠与一把钱）；打它就翻脸 */
  weasel_beg(sim, c, a) { sim.addStatus(c.src, c.src, 'begging', Number(a.time)); bark(sim, c.src, 'weasel_beg', 5); },
  weasel_blessed(sim, c) { const s = c.src; if (s.dead || !s.status('begging')) return; sim.removeStatus(s, 'begging'); bark(sim, s, 'weasel_blessed', 3); puff(sim, 'weasel_thanks', s); if (!s.noLoot) { spawnDrop(sim, { kind: 'orb', name: '精血' }, s.x, s.z); dropEmber(sim, s.level, 0.8, 3, s.x, s.z, 1); } sim.kill(s, sim.player, { skill: 'blessing', crit: false, element: 'holy', weight: 'light', dir: s.facing + Math.PI, x: s.x, z: s.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 3 }, 0, 0); s.deadT = 2e8; },
  weasel_spurn(sim, c) { const s = c.src; if (s.dead || !s.status('begging')) return; sim.removeStatus(s, 'begging'); sim.cancelAction(s, true); sim.addStatus(s, s, 'spurned'); bark(sim, s, 'weasel_spurn', 3); puff(sim, 'shout', s, 3); },
  /** 死后化回原形：一阵白烟，地上只剩一只小兽/一朵蘑菇 */
  true_form(sim, c, a) { c.src.scale *= Number(a.k); puff(sim, 'true_form', c.src); },
  /** 灯笼：被打死时顺着力道飞出去再炸；自爆则原地炸 */
  lantern_fling(sim, c, a) { const s = c.src, self = s.lastSkill === 'suicide' || !c.target?.good, T = Number(a.time), r = Number(a.r); const p = self ? { x: s.x, z: s.z } : reach(sim, s.x, s.z, s.deathDir, Number(a.dist)), t = self ? 0.12 : T; sim.bus.emit('fx', { id: 'lantern_fly', x: s.x, z: s.z, y: 0, dir: 0, scale: r, actor: s.id, params: { tx: p.x, tz: p.z, time: t } }); runEffects(sim, [{ kind: 'telegraph', anchor: 'origin', shape: circle(r), time: t, heavy: true, do: [{ kind: 'call', fn: 'bomb', args: { r, coef: Number(a.coef), pct: Number(a.pct), el: 'fire', fx: 'lantern_blast' } }] }], { ...c, x: p.x, z: p.z }); },
  /** 折纸：先在地上撒出纸样（看得见落点），片刻后站起来 */
  fold_dolls(sim, c, a) { const s = c.src, unit = String(a.unit), have = sim.actors.filter((o) => !o.dead && o.owner === s.id && o.defId === unit).length, n = Math.min(Number(a.n), Number(a.max) - have), T = Number(a.time), P = sim.player, u0 = sim.rng.range(0, 6.28); for (let i = 0; i < n; i++) { const u = u0 + (i / n) * 6.283, g = sim.map.grid.nearest(P.x + dx(u) * Number(a.r), P.z + dz(u) * Number(a.r), 0.4, 4); if (!g) continue; sim.bus.emit('fx', { id: 'paper_fold', x: g.x, z: g.z, y: 0, dir: u, scale: 1, actor: s.id, params: { time: T } }); sim.after(T, () => { if (!s.dead) runEffects(sim, [{ kind: 'summon', unit, count: 1, radius: 0, anchor: 'origin' }], { ...c, x: g.x, z: g.z }); }); } },
};
