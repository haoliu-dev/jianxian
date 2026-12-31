import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dressHero } from '../src/render/toon';

const hero = (): THREE.Group => { const g = new THREE.Group(), hand = new THREE.Bone(); hand.name = 'hand_r'; g.add(hand); for (const n of ['head', 'robe_t1']) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.name = n; g.add(m); } return g; };
const look = (g: THREE.Object3D): string[] => { const l: string[] = []; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) l.push([m.name, (m.material as THREE.Material).uuid, m.renderOrder, m.castShadow, m.receiveShadow].join(' ')); }); return l; };

describe('换门派再换回来, 主角还是原来的样子', () => {
  it('同一份模型穿两遍: 网格、材质、描边都不变', () => {
    const g = hero(); let n = 0; const patch = (m: THREE.Material): THREE.Material => { n++; return m.clone(); };
    dressHero(g, true, patch); const first = look(g); expect(first).toHaveLength(6); expect(n).toBe(2);
    dressHero(g, true, patch); dressHero(g, true, patch); expect(n).toBe(2); expect(look(g)).toEqual(first);
  });
  it('手里已经拿着剑: 剑不会被当成身子再上材质、加描边', () => {
    const g = hero(), sword = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), mat = sword.material; dressHero(g, true, (m) => m.clone()); sword.name = 'blade'; g.getObjectByName('hand_r')!.add(sword);
    dressHero(g, true, (m) => m.clone()); expect(sword.material).toBe(mat); expect(g.getObjectByName('blade_line')).toBeUndefined(); expect(g.getObjectByName('blade_ghost')).toBeUndefined();
  });
  it('描边壳只画轮廓、不投影', () => { const g = hero(); dressHero(g, true, (m) => m.clone()); const l = g.getObjectByName('head_line') as THREE.Mesh; expect((l.material as THREE.MeshBasicMaterial).side).toBe(THREE.BackSide); expect(l.castShadow).toBe(false); expect((g.getObjectByName('head') as THREE.Mesh).receiveShadow).toBe(false); });
});
