import type { CameraRig } from '../render/camera';
import type { Sim } from '../sim/sim';
import { css, cls, pulse, text } from './dom';
import { TONE, toneIcon } from './guides';
import { rem } from './theme';
import { MarkSpot, way } from './way';

const R0 = 30; // 更远的首领只用方向：免得投影到镜头背后翻面
/**
 * 屏幕上的任务标记：直着走得到且在画面内就悬在目标头顶；否则贴着画面边缘带箭头，指可走的路而不是直线，写剩余路程。
 * 走近六米收起，让位给目标本身的光；战斗中变淡。
 */
export class Waymark {
  readonly el = document.createElement('div'); private icon = document.createElement('i'); private arrow = document.createElement('u'); private num = document.createElement('b'); private key = ''; private x = 0; private y = 0; private a = { x: 0, y: 0 }; private spot = new MarkSpot(); private wasEdge = false;
  constructor(root: HTMLElement) { this.el.className = 'way'; this.el.append(this.arrow, this.icon, this.num); root.appendChild(this.el); }
  private put(m: number, rest: number): void { const o = this.spot; this.x += (o.x - this.x) * m; this.y += (o.y - this.y) * m; cls(this.el, 'edge', o.edge); if (o.edge) css(this.arrow, 'transform', `rotate(${o.angle.toFixed(2)}rad)`); text(this.num, `${Math.round(rest)}米`); css(this.el, 'transform', `translate(${this.x.toFixed(1)}px,${this.y.toFixed(1)}px)`); }
  /** 首领战：任务标记让位。首领在画面里就不标，退到画面外才在边上用朱红箭头指着它、写明距离。 */
  private boss(s: Sim, cam: CameraRig, b: { x: number; z: number; height: number; hidden: boolean }, dt: number): void {
    const W = innerWidth, H = innerHeight, u = rem(), p = s.player, d = Math.hypot(b.x - p.x, b.z - p.z) || 1; let seen = b.hidden; if (!seen && d < R0) { cam.project(b.x, s.map.height(b.x, b.z) + b.height * 0.6, b.z, W, H, this.a); seen = this.a.x > 0 && this.a.x < W && this.a.y > 7 * u && this.a.y < H - 14 * u; } cls(this.el, 'on', !seen); if (seen) return;
    this.spot.toward(s, cam, (b.x - p.x) / d, (b.z - p.z) / d, W, H, u); const fresh = this.key !== 'boss'; if (fresh) { this.key = 'boss'; css(this.el, '--gc', '#ff5a3a'); this.icon.innerHTML = toneIcon('main').replace(/color:[^"]*/, 'color:#ff5a3a'); } cls(this.el, 'fight', false); this.put(fresh ? 1 : Math.min(1, dt * 12), d);
  }
  update(s: Sim, cam: CameraRig, dt: number): void {
    MarkSpot.hand = document.body.dataset.device === 'touch'; const p = s.player, bs = s.cine || p.dead ? undefined : s.actors.find((a) => a.boss?.started && !a.dead); if (bs) { this.boss(s, cam, bs, dt); return; } const w = s.cine || p.dead ? null : way(s); cls(this.el, 'on', !!w?.on); if (!w?.on) return;
    const g = w.g, key = s.map.def.id + g.quest + g.kind + g.label + Math.round(g.x / 6) + ',' + Math.round(g.z / 6), fresh = key !== this.key; if (fresh) { this.key = key; css(this.el, '--gc', TONE[g.tone].css); this.icon.innerHTML = toneIcon(g.tone); pulse(this.el, 'pop'); }
    this.spot.aim(s, cam, w, innerWidth, innerHeight, rem()); const m = fresh ? 1 : Math.min(1, dt * (this.spot.edge === this.wasEdge ? 22 : 9)); this.wasEdge = this.spot.edge; cls(this.el, 'fight', s.combatT > 0); this.put(m, w.rest);
  }
}
