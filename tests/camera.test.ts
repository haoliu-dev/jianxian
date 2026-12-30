import { describe, expect, it } from 'vitest';
import { CameraRig, type Framed } from '../src/render/camera';

/** 首领战取景：该看见的都落在血条以下、技能栏以上。 */
const settle = (rig: CameraRig, foes: Framed[], sec = 4, x = 0, z = 0): void => { rig.foes = foes; for (let i = 0; i < sec * 60; i++) rig.update(x, 0, z, x, z - 3, 1 / 60); };
const at = (rig: CameraRig, x: number, y: number, z: number): { x: number; y: number } => { const o = { x: 0, y: 0 }; rig.project(x, y, z, 2, 2, o); return { x: o.x - 1, y: 1 - o.y }; };
const inside = (rig: CameraRig, x: number, y: number, z: number, why: string): void => { const p = at(rig, x, y, z); expect(p.y, why + ' 上沿').toBeLessThan(rig.safe.top + 0.02); expect(p.y, why + ' 下沿').toBeGreaterThan(rig.safe.bottom - 0.02); expect(Math.abs(p.x), why + ' 左右').toBeLessThan(0.9); };
const rig = (): CameraRig => { const r = new CameraRig(); r.resize(16 / 9); r.snap(0, 0, 0); return r; };
const BOSS = { 葛玄同: { height: 2.9, radius: 0.85 }, 九婴: { height: 4.3, radius: 1.9 }, 无相: { height: 3.2, radius: 0.85 } };

describe('首领战镜头', () => {
  for (const [name, b] of Object.entries(BOSS)) it(`${name}: 八方九米半以内，首领全身与主角同时在安全区`, () => {
    for (const d of [2.5, 6, 9.5]) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, x = Math.sin(a) * d, z = Math.cos(a) * d, r = rig(), why = `${d}米 方位${i}`; settle(r, [{ x, z, ...b }]); inside(r, 0, 0, 0, why + ' 主角脚'); inside(r, 0, 1.9, 0, why + ' 主角头'); inside(r, x, 0, z, why + ' 首领脚'); inside(r, x, b.height, z, why + ' 首领头'); }
  });
  it('离得太远装不下时先保主角', () => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = rig(); settle(r, [{ x: Math.sin(a) * 26, z: Math.cos(a) * 26, height: 3.2, radius: 0.85 }]); inside(r, 0, 0, 0, `方位${i} 主角脚`); inside(r, 0, 1.9, 0, `方位${i} 主角头`); expect(r.dist).toBeLessThan(30.1); } });
  it('近则近、远则远；打完平滑收回，一帧不跳', () => {
    const r = rig(); settle(r, [{ x: 0, z: -2, height: 2.9, radius: 0.85 }]); const near = r.dist; settle(r, [{ x: 0, z: -11, height: 2.9, radius: 0.85 }]); expect(r.dist).toBeGreaterThan(near + 3);
    let px = r.cam.position.clone(), step = 0; r.foes = []; for (let i = 0; i < 300; i++) { r.update(0, 0, 0, 0, -3, 1 / 60); step = Math.max(step, r.cam.position.distanceTo(px)); px = r.cam.position.clone(); } expect(step).toBeLessThan(0.35); expect(Math.abs(r.dist - r.wantDist)).toBeLessThan(0.2);
    step = 0; r.foes = [{ x: 0, z: -11, height: 2.9, radius: 0.85 }]; for (let i = 0; i < 300; i++) { r.update(0, 0, 0, 0, -3, 1 / 60); step = Math.max(step, r.cam.position.distanceTo(px)); px = r.cam.position.clone(); } expect(step).toBeLessThan(0.35);
  });
});
