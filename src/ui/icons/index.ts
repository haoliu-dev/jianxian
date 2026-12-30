import { DB } from '../../data/registry';
import type { ItemInstance, SkillDef } from '../../data/types';
import { alpha, Ink, tone } from './ink';
import { drawGem, drawItem, drawLegGem, drawSetPiece, hasItem, MATERIAL } from './items';
import { MOTIF, motifId, type Motif } from './motifs';
/**
 * 程序化水墨图标。语法：
 *   技能  = 主色晕染圆底 + 飞白圈 + 母题（每技能一幅）
 *   符纹  = 符纸 + 朱砂单字（取自符纹名，同技能四枚各不同字）+ 技能色火印
 *   被动  = 玉牌 + 母题或单字        状态 = 方印底 + 母题（增益青框、减益朱框由 HUD 画）
 *   装备  = 器物本体（透明底，品质底色由格子画）；仙器各有独立配色/部件/点缀
 *   宝石 = 琢型按种类、层次按阶
 * 返回 <img> 字符串，首次绘制后缓存为 dataURL。
 */
const SIZE = 144; const cache = new Map<string, string>(); let cv: HTMLCanvasElement | null = null;
export const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');
function paint(key: string, f: (g: Ink) => void): string {
  let u = cache.get(key); if (u) return u; cv ??= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }); const c = cv.getContext('2d', { willReadFrequently: true })!; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SIZE, SIZE); c.save(); try { f(new Ink(c, SIZE, key)); } finally { c.restore(); } u = cv.toDataURL('image/png'); cache.set(key, u); return u;
}
const img = (u: string, cls = ''): string => `<img class="ico ${cls}" src="${u}" alt="" draggable="false">`;
/** 字体就绪后调用：清掉带字的旧图。 */
export const resetIcons = (): void => cache.clear();

function ground(g: Ink, c: number | string, a = 1): void {
  const k = g.c, q = k.createRadialGradient(42, 36, 4, 50, 50, 72); q.addColorStop(0, tone(c, -0.52)); q.addColorStop(0.55, tone(c, -0.8)); q.addColorStop(1, '#07080a'); k.globalAlpha = a; k.fillStyle = q; k.fillRect(0, 0, 100, 100); g.blot(50, 54, 38, tone(c, -0.3), 0.4, 0.3); g.blot(24 + g.r() * 50, 22 + g.r() * 50, 20, '#050608', 0.5, 0.5); g.splat(50, 50, 48, 16, alpha(c, 0.35)); k.globalAlpha = 1;
}
const vignette = (g: Ink): void => { const k = g.c, q = k.createRadialGradient(50, 50, 40, 50, 50, 74); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.75)'); k.fillStyle = q; k.fillRect(0, 0, 100, 100); };
/** 名字里最有辨识度的一字：去掉虚词，取首字。 */
const glyph = (name: string): string => [...name.replace(/[·「」的之不一]/g, '')][0] ?? name[0] ?? '印';
const motifOr = (g: Ink, id: string | undefined, name: string, c: number | string): void => { const m = motifId(id); if (m) (MOTIF[m] as Motif)(g, c); else { g.c.shadowColor = alpha(c, 1); g.c.shadowBlur = 10; g.char(glyph(name), 50, 53, 70, tone(c, 0.55)); g.c.shadowBlur = 0; } };

export const skillIcon = (s: Pick<SkillDef, 'id' | 'icon' | 'name' | 'color'>): string => img(paint('sk:' + s.id, (g) => { ground(g, s.color); g.line(g.arc(50, 50, 45, 210, 540, 20), 3, alpha(s.color, 0.32), { p: 'press', dry: 0.5 }); motifOr(g, MOTIF[s.id] ? s.id : s.icon, s.name, s.color); vignette(g); }));
/** 同技能的四枚符纹各取一字，尽量不撞。 */
function runeChar(skill: SkillDef | undefined, id: string, name: string): string { const used = new Set<string>(); for (const r of skill?.runes ?? []) { const l = [...r.name].filter((x) => !/[·之的一]/.test(x)); const ch = l.find((x) => !used.has(x)) ?? l[0]!; used.add(ch); if (r.id === id) return ch; } return glyph(name); }
export function runeIcon(skillId: string, id: string, name: string): string { const s = DB.skills.get(skillId), c = s?.color ?? 0xc9a35a, ch = runeChar(s, id, name); return img(paint('rn:' + id, (g) => { g.glow(50, 50, 48, c, 0.4); g.at(50, 50, -4 + g.r() * 8, 1, () => { const p = g.solid('M-27-46 27-45 26-30 28-10 26 20 28 45 6 46-28 45-26 18-28-14Z', 0xd8b468, { edge: 1.8 }); g.inside(p, () => { g.splat(0, 0, 44, 26, 'rgba(90,50,16,.35)'); g.line([-22, -38, 0, -41, 22, -38], 3, tone(0xb8261a, 0), { p: 'even' }); g.line([-22, 38, 0, 41, 22, 38], 3, tone(0xb8261a, 0), { p: 'even' }); g.char(ch, 0, 1, 52, tone(0xb0200f, 0)); g.blot(17, 31, 9, tone(c, 0), 0.9, 0.2); }); }); })); }
export const passiveIcon = (id: string, icon: string | undefined, name: string, c: number): string => img(paint('ps:' + id, (g) => { g.solid('M50 3 88 17 97 50 88 83 50 97 12 83 3 50 12 17Z', 0x4a4236, { ang: 45, edge: 1.4 }); g.c.save(); g.c.beginPath(); g.c.arc(50, 50, 37, 0, 7); g.c.clip(); ground(g, c); g.at(50, 50, 0, 0.74, () => { g.c.translate(-50, -50); motifOr(g, icon && icon !== 'passive' ? icon : undefined, name, c); }); g.c.restore(); g.thin('M13 50a37 37 0 1 0 74 0a37 37 0 1 0-74 0', '#0a0807', 3); g.thin('M12 50a38 38 0 1 0 76 0a38 38 0 1 0-76 0', '#d8b468', 1.4); }));
const STATUS_C: Record<string, number> = { it_tunyun: 0xffa050, it_jifeng: 0x7fe0c0, it_duopo: 0xd8402a, it_lingquan: 0x6fb4ff, it_wuxing: 0xe0c070, it_roarmark: 0xa080d8, lg_shizhan: 0xff6a4a, lg_tongchu: 0xffe0a0, lg_venom: 0x8bbf3a, set_lingxiao: 0x8fd0ff, set_duanyue: 0xff9a60, set_leiwei: 0xa8b0ff, set_xiangmo: 0xffd070, elx_might: 0xd86a3a, elx_iron: 0xa8b0b8, elx_luck: 0xffd070, elx_sage: 0x7fc8a0, mo_roar: 0xe0a040, mo_iron: 0xd8a850, form_avatar: 0xffc850 };
const STATUS_M: Record<string, string> = { it_tunyun: 'gourd', it_jifeng: 'speed', it_duopo: 'skull', it_lingquan: 'water', it_wuxing: 'cycle', it_roarmark: 'fear', lg_shizhan: 'combo', lg_tongchu: 'luck', lg_venom: 'poison', set_lingxiao: 'sw_array', set_duanyue: 'mountain', set_leiwei: 'ta_storm', set_xiangmo: 'mo_quake', elx_might: 'tiger', elx_iron: 'shield', elx_luck: 'incense', elx_sage: 'tea', mo_roar: 'mo_roar', mo_iron: 'mo_iron', form_avatar: 'mo_avatar', shrine_blood: 'blood', shrine_wind: 'wind', shrine_guard: 'guard', shrine_spring: 'spring' };
/** 同一母题先登记者独占，后来的状态改用单字，避免一排图标长得一样。 */
const owner = new Map<string, string>(); function claim(id: string, m: string | undefined): string | undefined { const k = motifId(m); if (!k || id in STATUS_M || k === id) return k; if (!owner.size) for (const v of Object.values(STATUS_M)) owner.set(motifId(v)!, ''); const o = owner.get(k); if (o === undefined) owner.set(k, id); return o === undefined || o === id ? k : undefined; }
export function statusIcon(id: string): string { const d = DB.statuses.get(id), c = STATUS_C[id] ?? d?.tint ?? (d?.kind === 'buff' ? 0x7fd8b8 : 0xe06a4a); const m = STATUS_M[id] ?? (MOTIF[id] ? id : MOTIF[id.replace(/^(ta|mo|sw)_/, '')] ? id.replace(/^(ta|mo|sw)_/, '') : d?.icon); return img(paint('st:' + id, (g) => { ground(g, c); motifOr(g, claim(id, m), d?.name ?? id, c); vignette(g); })); }
export function itemIcon(it: Pick<ItemInstance, 'base' | 'legendary' | 'set' | 'setPiece'>): string { return it.legendary ? legendaryIcon(it.legendary) : it.set ? img(paint(`it:${it.base}:${it.set}`, (g) => drawSetPiece(g, it.base, it.set!))) : baseIcon(it.base); }
export const baseIcon = (id: string): string => img(paint('it:' + id, (g) => drawItem(g, id)));
export const legendaryIcon = (id: string): string => hasItem(id) ? img(paint('it:' + id, (g) => { g.glow(50, 50, 50, 0xff8a3a, 0.16); drawItem(g, id); })) : baseIcon(DB.legendaries.get(id)?.base ?? 'ring_bronze');
export const gemIcon = (id: string, tier: number): string => img(paint(`gm:${id}:${tier}`, (g) => drawGem(g, id, tier)));
export const legGemIcon = (id: string): string => img(paint('lg:' + id, (g) => drawLegGem(g, id)));
export const matIcon = (id: string): string => img(paint('mt:' + id, (g) => (MATERIAL[id] ?? MATERIAL.gold!)(g)), 'mat');
/** 丹药/闪避等固定图标与任意母题。 */
export const icon = (id: string, color: number | string = 0xd8b468, bg = true): string => img(paint(`ic:${id}:${color}:${bg}`, (g) => { if (bg) ground(g, color); motifOr(g, id, id, color); if (bg) vignette(g); }));
const POTION_C: Record<string, number> = { basic: 0xb8301e, zhuji: 0xc86a2a, jindan: 0xe0b040, yuanying: 0xd87aa0, huashen: 0x7a9ae0, dujie: 0x8a6ad8, dacheng: 0xff8a30 };
export const potionIcon = (id: string): string => icon('potion', POTION_C[id] ?? 0xb8301e, false);
/** 空装备位的淡影 */
export const ghostIcon = (slot: string): string => baseIcon(({ weapon: 'sword_iron', offhand: 'off_box', head: 'head_crown', chest: 'chest_cloth', bracer: 'bracer_iron', belt: 'belt_jade', boots: 'boots_cloud', amulet: 'amulet_jade', ring: 'ring_bronze', ring1: 'ring_bronze', ring2: 'ring_bronze' } as Record<string, string>)[slot] ?? 'ring_bronze');
/** 进区加载时把打着打着会冒出来的图标都画好(招式、状态、宝石、本门仙器与套装)：现画一枚要 5–12ms，正打着就是一顿。画过的有缓存，只有头一回花时间。 */
export async function prepareIcons(cls: string): Promise<void> {
  const jobs: (() => unknown)[] = [() => matIcon('gold'), () => matIcon('ember')]; for (const s of DB.skills.values()) if (s.cls === cls) { jobs.push(() => skillIcon(s)); for (const r of s.runes) jobs.push(() => runeIcon(s.id, r.id, r.name)); }
  for (const d of DB.statuses.values()) if (!d.hidden) jobs.push(() => statusIcon(d.id)); for (const p of DB.potions.values()) jobs.push(() => potionIcon(p.id)); for (const b of DB.itemBases.values()) if (!b.cls || b.cls === cls) jobs.push(() => baseIcon(b.id));
  for (const l of DB.legendaries.values()) if (!l.cls || l.cls === cls) jobs.push(() => legendaryIcon(l.id)); for (const s of DB.sets.values()) if (s.cls === cls) for (const q of s.pieces) jobs.push(() => itemIcon({ base: q.base, set: s.id })); for (const g of DB.gems.values()) for (let t = 0; t < Math.min(6, g.tiers.length); t++) jobs.push(() => gemIcon(g.id, t));
  for (let t = performance.now(); jobs.length; ) { jobs.shift()!(); if (performance.now() - t > 24) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } }
}
export function warmIcons(cls: string): void { const jobs: (() => void)[] = []; for (const s of DB.skills.values()) if (s.cls === cls) { jobs.push(() => skillIcon(s)); for (const r of s.runes) jobs.push(() => runeIcon(s.id, r.id, r.name)); } for (const b of DB.itemBases.values()) if (!b.cls || b.cls === cls) jobs.push(() => baseIcon(b.id)); const run = (d?: { timeRemaining(): number }): void => { const t = performance.now(); while (jobs.length && performance.now() - t < Math.min(6, d?.timeRemaining() ?? 4)) jobs.shift()!(); if (jobs.length) idle(run); }; const idle = (f: typeof run): void => { if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 500 }); else setTimeout(f, 30); }; idle(run); }
