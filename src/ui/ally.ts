import { DB } from '../data/registry';
import type { CameraRig } from '../render/camera';
import type { Actor } from '../sim/actor';
import type { Sim } from '../sim/sim';
import { css, cls, text } from './dom';

/** 任务里要护着的人：小满、末班天兵、河灯、奇遇里救下的人。召出来的帮手不算。 */
export const isWard = (a: Actor): boolean => a.good && a.kind === 'minion' && !a.dead && (DB.npcs.has(a.defId) || a.defId === 'river_lamp');
interface Tag { el: HTMLElement; bar: HTMLElement; name: HTMLElement; x: number; z: number; on: boolean }
/** 护送的人头顶：青绿的名字、血条和向下的尖角。末班天兵和敌方空甲长得像，混战里全靠它认人。 */
export class AllyTags {
  private tags = new Map<number, Tag>(); private p = { x: 0, y: 0 };
  constructor(private root: HTMLElement) {}
  /** 这一处头顶占了多高：同一人说的话往上让 */
  at(x: number, z: number): number { for (const t of this.tags.values()) if (t.on && Math.hypot(t.x - x, t.z - z) < 1.6) return t.el.offsetHeight; return 0; }
  update(s: Sim, cam: CameraRig): void {
    for (const [id, t] of this.tags) { const a = s.byId.get(id); if (!a || !isWard(a)) { t.el.remove(); this.tags.delete(id); } }
    for (const a of s.actors) {
      if (!isWard(a)) continue; let t = this.tags.get(a.id); if (!t) { const el = document.createElement('div'); el.className = 'ally'; el.innerHTML = '<b></b><div class="hb"><i class="v"></i></div><u></u>'; this.root.appendChild(el); t = { el, name: el.querySelector('b')!, bar: el.querySelector<HTMLElement>('.v')!, x: 0, z: 0, on: false }; this.tags.set(a.id, t); }
      t.x = a.x; t.z = a.z; cam.project(a.x, s.map.height(a.x, a.z) + a.y + a.height * a.scale + 0.25, a.z, innerWidth, innerHeight, this.p); t.on = !s.cine && !a.hidden && Math.hypot(a.x - s.player.x, a.z - s.player.z) < 30 && this.p.x > 0 && this.p.x < innerWidth && this.p.y > 0 && this.p.y < innerHeight; cls(t.el, 'on', t.on); if (!t.on) continue;
      text(t.name, a.name); css(t.bar, 'transform', `scaleX(${Math.max(0, a.life / a.maxLife).toFixed(3)})`); css(t.el, 'transform', `translate(${Math.round(this.p.x)}px,${Math.round(this.p.y)}px) translate(-50%,-100%)`);
    }
  }
}
