import type { Quality } from '../render/globals';
import { DEFAULT_KEYS, DEFAULT_PAD, OLD_PAD, type Keys, type PadMap } from '../input/input';
export type Keep = 'auto' | 'rare' | 'legendary';
/** 玩家设置，独立于存档。音量/百分比一律 0–100。 */
export interface Settings { quality: Quality; dynRes: boolean; fps: boolean; numbers: boolean; shake: number; uiScale: number; colorblind: boolean; volMaster: number; volMusic: number; volSfx: number; volAmbience: number; wasd: boolean; keys: Keys; pad: PadMap; /** 手柄键位版次；没有即旧版 */ padV: number; glyphs: 'auto' | 'xbox' | 'ps'; vibration: boolean; keep: Keep; /** 提升达到百分之几才弹「更强」卡片 */ upAt: number; tutorial: boolean }
export const DEFAULTS: Settings = { quality: 'high', dynRes: true, fps: false, numbers: true, shake: 100, uiScale: 100, colorblind: false, volMaster: 80, volMusic: 70, volSfx: 90, volAmbience: 70, wasd: false, keys: DEFAULT_KEYS, pad: DEFAULT_PAD, padV: 2, glyphs: 'auto', vibration: true, keep: 'auto', upAt: 8, tutorial: true };
const KEY = 'jinxiaolu.settings';
export function loadSettings(): Settings { const s = structuredClone(DEFAULTS); try { const d = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>; for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (typeof d[k] === typeof s[k]) Object.assign(s, { [k]: k === 'keys' ? { ...s.keys, ...only(d.keys!, DEFAULT_KEYS) } : k === 'pad' ? upgradePad(only(d.pad!, { ...DEFAULT_PAD, stand: 0 }), d.padV ?? 1) : d[k] }); } catch { /* 设置损坏则用默认 */ } return s; }
/** 旧默认整套换成新默认；玩家自己改过的不动，只补当时还没有的动作：渡劫给空着的 L3，交互与招式四同键 */
export function upgradePad(p: PadMap, v: number): PadMap {
  if (v >= 2) return p.guide === undefined && !Object.values(p).includes(DEFAULT_PAD.guide!) ? { ...p, guide: DEFAULT_PAD.guide! } : p; const all = { ...p, trial: p.trial ?? OLD_PAD.trial! }; if (Object.entries(OLD_PAD).every(([k, i]) => all[k as keyof PadMap] === i)) return { ...DEFAULT_PAD };
  const q = { ...p }; if (q.trial === undefined && !Object.values(q).includes(DEFAULT_PAD.trial!)) q.trial = DEFAULT_PAD.trial!; if (q.guide === undefined && !Object.values(q).includes(DEFAULT_PAD.guide!)) q.guide = DEFAULT_PAD.guide!; if (q.interact === undefined) q.interact = q.skill4 ?? DEFAULT_PAD.interact!; return q;
}
const only = <T extends object>(d: T, ref: object): T => Object.fromEntries(Object.entries(d).filter(([k]) => k in ref)) as T;
export function storeSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 隐私模式不落盘 */ } }
