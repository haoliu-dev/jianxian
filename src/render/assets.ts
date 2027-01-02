import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface ClipInfo { name: string; duration: number; loop: boolean; events: Record<string, number[]>; speed?: number }
export interface ModelInfo { file: string; clips?: ClipInfo[]; sockets?: string[]; height?: number; radius?: number; kind?: string; shade?: string; tier?: number; tip?: [number, number, number]; base?: [number, number, number]; attach?: Record<string, string>; tiers?: { common: string[]; parts: string[]; pattern: string } }
export interface Model { id: string; info: ModelInfo; scene: THREE.Group; clips: Map<string, { clip: THREE.AnimationClip; info: ClipInfo }> }

/** 正式构建把模型压了一道 gzip(无损，省三成流量)，文件名不变；看头两个字节认，开发时的原件照读。 */
async function glb(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2);
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
/** 手机档：贴图边长砍半，显存降到四分之一。手机上主角只有指甲盖高，看不出差别；256 及以下的本来就小，不动。 */
const SMALL = 256;
type Img = ImageBitmap | HTMLImageElement;
async function halve(im: Img, flip: boolean): Promise<ImageBitmap | null> {
  if (Math.max(im.width, im.height) <= SMALL) return null;
  try { return await createImageBitmap(im, { resizeWidth: im.width >> 1, resizeHeight: im.height >> 1, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'from-image' }); } catch { return null; }
}
/** 一个模型里的贴图逐张换小；共用的只换一次，原图当场放掉 */
async function slimDown(root: THREE.Object3D): Promise<void> {
  const S = new Set<{ data: unknown }>(); root.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(x)) if (v instanceof THREE.Texture) S.add(v.source); });
  await Promise.all([...S].map(async (s) => { const im = s.data as Img | null; if (!im) return; const b = await halve(im, false); if (b) { s.data = b; (im as ImageBitmap).close?.(); } }));
}
/** 资产清单 + GLB 缓存。清单里没有的模型返回 null，调用方换占位体。 */
class Assets {
  private manifest: { models: Record<string, ModelInfo>; textures?: Record<string, { col: string }> } = { models: {} }; private cache = new Map<string, Promise<Model | null>>(); private loader = new GLTFLoader();
  readonly base = import.meta.env.BASE_URL + 'assets/'; loaded = 0; total = 0; /** 手机档开局即定：之后载入的贴图都砍半 */ slim = false;
  async init(): Promise<void> { try { const r = await fetch(this.base + 'manifest.json', { cache: 'no-cache' }); if (r.ok) this.manifest = { models: {}, ...((await r.json()) as object) }; } catch { /* 无清单时全部用占位体 */ } }
  has(id: string): boolean { return id in this.manifest.models; }
  info(id: string): ModelInfo | undefined { return this.manifest.models[id]; }
  /** 地表贴图（manifest.textures），原始数值不做色彩转换。 */
  async texture(id: string): Promise<THREE.Texture | null> { const t = this.manifest.textures?.[id]; if (!t) return null; this.got.add(t.col); try { const x = await new THREE.TextureLoader().loadAsync(this.base + t.col), b = this.slim ? await halve(x.image as HTMLImageElement, x.flipY) : null; if (b) (x.source as { data: unknown }).data = b; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.premultiplyAlpha = false; return x; } catch (e) { console.warn(`[assets] 贴图 ${id} 加载失败`, e); return null; } }
  /** 放掉一个模型的贴图与缓存；再用时重新载入。主角模型与装扮共用，不放。 */
  release(id: string): void { const p = this.cache.get(id); if (!p || this.firm.has(id) || id.startsWith('hero_')) return; this.cache.delete(id); void p.then((m) => m?.scene.traverse((o) => { const k = o as THREE.Mesh; if (!k.isMesh) return; k.geometry.dispose(); for (const mt of Array.isArray(k.material) ? k.material : [k.material]) { for (const v of Object.values(mt)) if (v instanceof THREE.Texture) { v.dispose(); (v.image as ImageBitmap | undefined)?.close?.(); } mt.dispose(); } })); }
  // ───── 边玩边下：只把文件取进浏览器缓存，不解析不占显存，所以不掉帧；真进那一区时照常装配，少的只是等网 ─────
  private queue: string[] = []; private busy = 0; private got = new Set<string>();
  /** 换一张待取单子(正在取的照取完)。进新区时传空单，把带宽让给眼前。 */
  ahead(files: readonly string[]): void { this.queue = files.filter((f) => !this.got.has(f)); while (this.busy < 3 && this.queue.length) void this.fetchNext(); }
  /** 一个模型或贴图在清单里的文件 */
  file(id: string): string | undefined { return this.manifest.models[id]?.file ?? this.manifest.textures?.[id]?.col; }
  private async fetchNext(): Promise<void> { const f = this.queue.shift(); if (!f || this.got.has(f)) return; this.got.add(f); this.busy++; try { await (await fetch(this.base + f, { priority: 'low' } as RequestInit)).arrayBuffer(); } catch { this.got.delete(f); } this.busy--; if (this.queue.length) void this.fetchNext(); }
  private firm = new Set<string>();
  /** loose: 随区更替、可以 release 的(场景件与怪)；其余一经取用便常驻。 */
  model(id: string, loose = false): Promise<Model | null> {
    if (!loose) this.firm.add(id);
    let p = this.cache.get(id); if (p) return p; const info = this.manifest.models[id]; if (!info) return Promise.resolve(null); this.total++; this.got.add(info.file);
    p = glb(this.base + info.file).then((b) => this.loader.parseAsync(b, this.base)).then(async (g): Promise<Model> => { if (this.slim) await slimDown(g.scene); this.loaded++; const clips = new Map<string, { clip: THREE.AnimationClip; info: ClipInfo }>(); for (const c of g.animations) { const ci = info.clips?.find((x) => x.name === c.name); clips.set(c.name, { clip: c, info: ci ?? { name: c.name, duration: c.duration, loop: /idle|run|channel|stun/.test(c.name), events: {} } }); } return { id, info, scene: g.scene, clips }; }).catch((e: unknown) => { console.warn(`[assets] ${id} 加载失败，使用占位体`, e); return null; });
    this.cache.set(id, p); return p;
  }
}
export const assets = new Assets();
