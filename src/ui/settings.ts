import type { Quality } from '../render/globals';
import { DEFAULT_KEYS, DEFAULT_PAD, type Keys, type PadMap } from '../input/input';
export type Keep = 'auto' | 'rare' | 'legendary';
/** 玩家设置，独立于存档。音量/百分比一律 0–100。 */
export interface Settings { quality: Quality; dynRes: boolean; fps: boolean; numbers: boolean; shake: number; uiScale: number; colorblind: boolean; volMaster: number; volMusic: number; volSfx: number; volAmbience: number; wasd: boolean; keys: Keys; pad: PadMap; glyphs: 'auto' | 'xbox' | 'ps'; vibration: boolean; keep: Keep; /** 提升达到百分之几才弹「更强」卡片 */ upAt: number; tutorial: boolean }
export const DEFAULTS: Settings = { quality: 'high', dynRes: true, fps: false, numbers: true, shake: 100, uiScale: 100, colorblind: false, volMaster: 80, volMusic: 70, volSfx: 90, volAmbience: 70, wasd: false, keys: DEFAULT_KEYS, pad: DEFAULT_PAD, glyphs: 'auto', vibration: true, keep: 'auto', upAt: 8, tutorial: true };
const KEY = 'jinxiaolu.settings';
export function loadSettings(): Settings { const s = structuredClone(DEFAULTS); try { const d = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>; for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (typeof d[k] === typeof s[k]) Object.assign(s, { [k]: k === 'keys' ? { ...s.keys, ...only(d.keys!, DEFAULT_KEYS) } : k === 'pad' ? withNew(only(d.pad!, DEFAULT_PAD)) : d[k] }); } catch { /* 设置损坏则用默认 */ } return s; }
/** 旧设置里没有的新动作：按钮空着就补上默认 */
const withNew = (p: PadMap): PadMap => (p.trial === undefined && !Object.values(p).includes(DEFAULT_PAD.trial!) ? { ...p, trial: DEFAULT_PAD.trial! } : p);
const only = <T extends object>(d: T, ref: object): T => Object.fromEntries(Object.entries(d).filter(([k]) => k in ref)) as T;
export function storeSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 隐私模式不落盘 */ } }
