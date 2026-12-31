import type { Quality } from '../render/globals';
import { DEFAULT_KEYS, DEFAULT_PAD, type Keys, type PadMap } from '../input/input';
export type Keep = 'rare' | 'legendary';
/** 玩家设置，独立于存档。音量/百分比一律 0–100。 */
export interface Settings { quality: Quality; dynRes: boolean; fps: boolean; numbers: boolean; shake: number; uiScale: number; /** 字幕与头顶气泡的字号，按 1080p 计 */ sub: '32' | '38' | '46'; colorblind: boolean; volMaster: number; volMusic: number; volSfx: number; volAmbience: number; wasd: boolean; keys: Keys; pad: PadMap; /** 手柄键位版次：3=五键。更旧的布局招式数都不同，直接换成新默认 */ padV: number; glyphs: 'auto' | 'xbox' | 'ps'; vibration: boolean; keep: Keep; /** 提升达到百分之几才弹「更强」卡片 */ upAt: number; tutorial: boolean; /** 上次选的是全屏 */ full: boolean }
export const DEFAULTS: Settings = { quality: 'high', dynRes: true, fps: false, numbers: true, shake: 100, uiScale: 100, sub: '32', colorblind: false, volMaster: 80, volMusic: 70, volSfx: 90, volAmbience: 70, wasd: false, keys: DEFAULT_KEYS, pad: DEFAULT_PAD, padV: 3, glyphs: 'auto', vibration: true, keep: 'legendary', upAt: 8, tutorial: true, full: false };
const KEY = 'jinxiaolu.settings';
export function loadSettings(): Settings { const s = structuredClone(DEFAULTS); try { const d = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>, five = (d.padV ?? 1) >= 3; for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (typeof d[k] === typeof s[k]) Object.assign(s, { [k]: k === 'keys' ? { ...s.keys, ...only(d.keys!, DEFAULT_KEYS) } : k === 'padV' ? 3 : k === 'pad' ? (five ? only(d.pad!, { ...DEFAULT_PAD, stand: 0 }) : s.pad) : d[k] }); if (!['32', '38', '46'].includes(s.sub)) s.sub = '32'; if (s.keep !== 'rare') s.keep = 'legendary'; } catch { /* 设置损坏则用默认 */ } return s; }
const only = <T extends object>(d: T, ref: object): T => Object.fromEntries(Object.entries(d).filter(([k]) => k in ref)) as T;
export function storeSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 隐私模式不落盘 */ } }
