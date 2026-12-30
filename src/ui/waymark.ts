import type { CameraRig } from '../render/camera';
import type { Sim } from '../sim/sim';
import { css, cls, text } from './dom';
import { mainGuide, metres, NEAR, TONE, toneIcon, type Guide } from './guides';
import { rem } from './theme';

const R0 = 30; // 更远的目标只用方向：免得投影到镜头背后翻面
/**
 * 屏幕上的任务标记：目标在画面内就悬在它头顶，不在就贴着画面边缘带箭头，始终写着距离。
 * 走近六米收起，让位给目标本身的光；战斗中变淡。避开舆图、技能栏和顶部血条。
 */
export class Waymark {
  readonly el = document.createElement('div'); private icon = document.createElement('i'); private arrow = document.createElement('u'); private num = document.createElement('b'); private key = ''; private x = 0; private y = 0; private a = { x: 0, y: 0 }; private b = { x: 0, y: 0 }; private wasEdge = false;
  constructor(root: HTMLElement) { this.el.className = 'way'; this.el.append(this.arrow, this.icon, this.num); root.appendChild(this.el); }
  private free(x: number, y: number, W: number, H: number, u: number): boolean { return x > 3.4 * u && y > 3.6 * u && x < W - 3.4 * u && y < H - 4.6 * u && !(x > W - 17 * u && y < 25 * u) && !(Math.abs(x - W / 2) < 28 * u && y > H - 14.5 * u) && !(Math.abs(x - W / 2) < 21 * u && y < 7.5 * u); }
  update(s: Sim, cam: CameraRig, dt: number): void {
    const g = s.trial || s.cine || s.player.dead ? null : mainGuide(s), p = s.player, d = g ? Math.hypot(g.x - p.x, g.z - p.z) : 0, on = !!g && g.what !== 'stay' && d > Math.max(NEAR, g.r); cls(this.el, 'on', on); if (!g || !on) return;
    const W = innerWidth, H = innerHeight, u = rem(), key = s.map.def.id + g.quest + g.kind + g.label + Math.round(g.x / 6) + ',' + Math.round(g.z / 6), fresh = key !== this.key; if (fresh) { this.key = key; css(this.el, '--gc', TONE[g.tone].css); this.icon.innerHTML = toneIcon(g.tone); this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); }
    const at = (x: number, z: number, h: number, o: { x: number; y: number }): void => cam.project(x, s.map.height(x, z) + h, z, W, H, o); let edge = true, tx = 0, ty = 0;
    if (d < R0) { at(g.x, g.z, tall(g), this.a); tx = this.a.x; ty = this.a.y; edge = !this.free(tx, ty, W, H, u); }
    if (edge) {
      const k = Math.min(1, 5 / d); at(p.x, p.z, 1, this.a); at(p.x + (g.x - p.x) * k, p.z + (g.z - p.z) * k, 1, this.b); const dx = this.b.x - this.a.x, dy = this.b.y - this.a.y, l = Math.hypot(dx, dy) || 1, sx = (dx / l) * 6, sy = (dy / l) * 6; tx = this.a.x; ty = this.a.y; for (let i = 0; i < 400 && this.free(tx + sx, ty + sy, W, H, u); i++) { tx += sx; ty += sy; } css(this.arrow, 'transform', `rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`);
    }
    const m = fresh ? 1 : Math.min(1, dt * (edge === this.wasEdge ? 22 : 9)); this.wasEdge = edge; this.x += (tx - this.x) * m; this.y += (ty - this.y) * m;
    cls(this.el, 'edge', edge); cls(this.el, 'fight', s.combatT > 0); text(this.num, `${metres(s, g)}米`); css(this.el, 'transform', `translate(${this.x.toFixed(1)}px,${this.y.toFixed(1)}px)`);
  }
}
const tall = (g: Guide): number => (g.kind === 'boss' ? 3.4 : g.what === 'exit' ? 3 : g.kind === 'kill' || g.kind === 'npc' || g.kind === 'escort' ? 2.7 : 2.1);
