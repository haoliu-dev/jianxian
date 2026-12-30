import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface ClipInfo { name: string; duration: number; loop: boolean; events: Record<string, number[]>; speed?: number }
export interface ModelInfo { file: string; clips?: ClipInfo[]; sockets?: string[]; height?: number; radius?: number; kind?: string; shade?: string; tier?: number; tip?: [number, number, number]; base?: [number, number, number]; attach?: Record<string, string>; tiers?: { common: string[]; parts: string[]; pattern: string } }
export interface Model { id: string; info: ModelInfo; scene: THREE.Group; clips: Map<string, { clip: THREE.AnimationClip; info: ClipInfo }> }

/** 资产清单 + GLB 缓存。清单里没有的模型返回 null，调用方换占位体。 */
class Assets {
  private manifest: { models: Record<string, ModelInfo>; textures?: Record<string, { col: string }> } = { models: {} }; private cache = new Map<string, Promise<Model | null>>(); private loader = new GLTFLoader();
  readonly base = import.meta.env.BASE_URL + 'assets/'; loaded = 0; total = 0;
  async init(): Promise<void> { try { const r = await fetch(this.base + 'manifest.json', { cache: 'no-cache' }); if (r.ok) this.manifest = { models: {}, ...((await r.json()) as object) }; } catch { /* 无清单时全部用占位体 */ } }
  has(id: string): boolean { return id in this.manifest.models; }
  info(id: string): ModelInfo | undefined { return this.manifest.models[id]; }
  /** 地表贴图（manifest.textures），原始数值不做色彩转换。 */
  async texture(id: string): Promise<THREE.Texture | null> { const t = this.manifest.textures?.[id]; if (!t) return null; try { const x = await new THREE.TextureLoader().loadAsync(this.base + t.col); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.premultiplyAlpha = false; return x; } catch (e) { console.warn(`[assets] 贴图 ${id} 加载失败`, e); return null; } }
  /** 放掉一个模型的贴图与缓存；再用时重新载入。主角模型与装扮共用，不放。 */
  release(id: string): void { const p = this.cache.get(id); if (!p || this.firm.has(id) || id.startsWith('hero_')) return; this.cache.delete(id); void p.then((m) => m?.scene.traverse((o) => { const k = o as THREE.Mesh; if (!k.isMesh) return; k.geometry.dispose(); for (const mt of Array.isArray(k.material) ? k.material : [k.material]) { for (const v of Object.values(mt)) if (v instanceof THREE.Texture) { v.dispose(); (v.image as ImageBitmap | undefined)?.close?.(); } mt.dispose(); } })); }
  private firm = new Set<string>();
  /** loose: 随区更替、可以 release 的(场景件与怪)；其余一经取用便常驻。 */
  model(id: string, loose = false): Promise<Model | null> {
    if (!loose) this.firm.add(id);
    let p = this.cache.get(id); if (p) return p; const info = this.manifest.models[id]; if (!info) return Promise.resolve(null); this.total++;
    p = this.loader.loadAsync(this.base + info.file).then((g): Model => { this.loaded++; const clips = new Map<string, { clip: THREE.AnimationClip; info: ClipInfo }>(); for (const c of g.animations) { const ci = info.clips?.find((x) => x.name === c.name); clips.set(c.name, { clip: c, info: ci ?? { name: c.name, duration: c.duration, loop: /idle|run|channel|stun/.test(c.name), events: {} } }); } return { id, info, scene: g.scene, clips }; }).catch((e: unknown) => { console.warn(`[assets] ${id} 加载失败，使用占位体`, e); return null; });
    this.cache.set(id, p); return p;
  }
}
export const assets = new Assets();
