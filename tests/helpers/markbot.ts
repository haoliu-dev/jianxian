import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import type { ClassId } from '../../src/data/types';
import { CameraRig } from '../../src/render/camera';
import type { Actor } from '../../src/sim/actor';
import { Bot } from '../../src/sim/bot';
import { emptyIntent, type Intent } from '../../src/sim/player';
import { Sim } from '../../src/sim/sim';
import { mainGuide } from '../../src/ui/guides';
import { MarkSpot, straight, way } from '../../src/ui/way';

const W = 1600, H = 900, U = 16, hyp = Math.hypot;
/**
 * 只看屏幕标记的玩家：摇杆往箭头在屏幕上的方向推，不寻路、不按 V、不看小地图。
 * 看得见的怪就打；标记收起后走向看得见的目标，搜寻圈里看不见就乱走。old=改前的直线标记，作对照。
 */
export class MarkBot extends Bot {
  readonly rig = new CameraRig(); readonly spot = new MarkSpot(); private k = 0; private wa = 0; private ox = 0; private oz = 0; private wt = 0; /** 推着摇杆却三秒没挪出一米的秒数 */ jam = 0; /** 箭头一下子转过 100 度以上的次数(没换目标) */ flips = 0; private la = NaN; private lk = ''; push = false;
  constructor(readonly old = false) { super(); this.rig.resize(W / H); }
  protected override foe(sim: Sim): Actor | undefined { const p = sim.player; let b: Actor | undefined, bd = 9; for (const a of sim.enemiesIn(p, p.x, p.z, 9)) { const d = hyp(a.x - p.x, a.z - p.z); if (d < bd && !(a.invuln > 1) && !a.hidden && straight(sim.map.grid, p, a)) { bd = d; b = a; } } return b; }
  look(sim: Sim, dt: number, snap = false): void { const p = sim.player, y = sim.map.height(p.x, p.z); if (snap) this.rig.snap(p.x, y, p.z); this.rig.update(p.x, y, p.z, p.x + Math.sin(p.facing) * 4, p.z + Math.cos(p.facing) * 4, dt); }
  override next(sim: Sim): Intent {
    const w = sim.world, p = sim.player, it = emptyIntent(); this.k++; this.push = false; while (w.asking) { const d = DB.dialogues.get(w.asking)!; w.asking = w.finishDialogue(d, d.choices ? 0 : -1); } if (p.dead || sim.cine) return it;
    const v = way(sim); if (this.foe(sim)) { this.ox = 1e9; return super.next(sim); } const g = this.old ? mainGuide(sim) : v?.g; if (!g) return it; const d = hyp(g.x - p.x, g.z - p.z);
    if ((g.what === 'talk' || g.what === 'use' || g.what === 'exit')) { const o = sim.objects.find((k) => k.id === g.id); if (o && hyp(o.x - p.x, o.z - p.z) < (g.what === 'talk' ? 2.4 : 3)) { if (g.what === 'talk') { const q = w.dialogueFor(o.def); if (q) { w.asking = q.id; return it; } } if (this.k % 15 === 0) it.interact = { kind: 'object', id: o.id }; return it; } }
    let a = NaN; const on = this.old ? g.what !== 'stay' && d > Math.max(6, g.r) : v!.on;
    if (on) { if (this.old) this.spot.toward(sim, this.rig, (g.x - p.x) / d, (g.z - p.z) / d, W, H, U); else this.spot.aim(sim, this.rig, v!, W, H, U); a = this.spot.angle; const k = g.quest + g.id + g.what; let t = a - this.la; t -= Math.round(t / 6.2832) * 6.2832; if (k === this.lk && Math.abs(t) > 1.75) this.flips++; this.la = a; this.lk = k; }
    else { this.la = NaN; const o = g.r && g.what === 'use' ? sim.objects.find((k) => k.id === g.id && hyp(k.x - p.x, k.z - p.z) < 9 && straight(sim.map.grid, p, k)) : g.what === 'stay' && d < 2.5 ? null : g.r && g.kind === 'search' ? undefined : g; if (o === null) return it; if (o) a = Math.atan2(o.z - p.z, o.x - p.x); else { if (this.k % 70 === 1) this.wa = sim.rng.range(0, 6.28); a = this.wa; } }
    it.moveX = Math.cos(a); it.moveZ = Math.sin(a); this.push = true; if (++this.wt >= 180) { if (hyp(p.x - this.ox, p.z - this.oz) < 1) this.jam += 3; this.wt = 0; this.ox = p.x; this.oz = p.z; } return it;
  }
}
export interface MarkRun { steps: { id: string; t: number }[]; doors: number[]; stuck: number; flips: number; end: string; t: number }
/** 新档从开局走到裘三倒下；某一步超过 limit 秒就算没走通。 */
export function markRun(seed: string, old = false, limit = 300, cls: ClassId = 'sword', log?: (s: Sim, b: MarkBot) => void): MarkRun {
  const s = new Sim(new EventBus(), seed), b = new MarkBot(old); s.newHero(cls); s.debug.god = true; const go: { to: [string, string | undefined] | null } = { to: null }; s.onExit = (a, p) => { go.to = [a, p]; }; s.enterArea('qingming_road'); b.look(s, 0.1, true);
  const out: MarkRun = { steps: [], doors: [], stuck: 0, flips: 0, end: '', t: 0 }; let key = '', t0 = 0, prog = 0;
  for (;;) {
    s.step(b.next(s)); b.look(s, 1 / 60); if (go.to) { const [a, p] = go.to; go.to = null; s.enterArea(a, undefined, p); b.look(s, 0.1, true); } log?.(s, b);
    const id = s.hero.quests.m1_2?.done ? 'm1_2' : s.hero.quests.m1_1?.done ? 'm1_2' : 'm1_1', S = s.hero.quests[id], k = S ? `${id}#${S.step}` : key; if (k !== key) { if (key) out.steps.push({ id: key, t: s.time - t0 }); key = k; t0 = s.time; prog = 0; }
    if (k === 'm1_2#0' && S!.progress !== prog) { prog = S!.progress; out.doors.push(s.time - t0); } if (k === 'm1_2#4') { out.end = 'ok'; break; } if (s.time - t0 > limit) { out.end = `${k} 卡住`; break; }
  }
  out.stuck = b.jam; out.flips = b.flips; out.t = s.time; return out;
}
