import { expect, it } from 'vitest';
import { Hud } from '../src/ui/hud';

/** 进区的地名亮着时，屏幕上的任务标记让位；地名走完，标记必须回来。不论中途开面板、说话、开打、换区。 */
const cl = (...a: string[]) => { const s = new Set(a); return { add: (...k: string[]) => k.forEach((x) => s.add(x)), remove: (...k: string[]) => k.forEach((x) => s.delete(x)), contains: (k: string) => s.has(k) }; };
type H = { ui: { any: boolean }; titleT: number; voiceT: number; late: boolean; bId: number; queue: object[]; title: { classList: ReturnType<typeof cl> }; ceremonies(s: unknown, dt: number): void; hushed(): boolean };
const make = (o: Partial<H> = {}): H => Object.assign(Object.create(Hud.prototype) as object, { ui: { any: false }, queue: [], cur: null, voiceT: -1, titleT: 4.2, stageT: 0, late: false, news: 0, bId: 0, bus: { emit() {} }, title: { classList: cl('on') }, stage: { className: 'stage', innerHTML: '', classList: cl(), style: { setProperty() {} } } }, o) as unknown as H;
const run = (h: H, sec: number, combatT = 0): void => { for (let i = 0; i < sec / 0.05; i++) h.ceremonies({ combatT }, 0.05); }, on = (h: H): boolean => h.title.classList.contains('on');
const back = (h: H): void => { expect(h.hushed()).toBe(false); expect(on(h)).toBe(false); };
it('地名亮着时让位，走完就回来', () => { const h = make(); run(h, 3); expect(h.hushed()).toBe(true); run(h, 1.5); back(h); });
it('亮到一半开面板或说话：合上立刻回来', () => { const h = make(); run(h, 1); h.ui.any = true; run(h, 3); expect(h.hushed()).toBe(true); h.ui.any = false; back(h); });
it('亮到一半开打、来横幅、来字幕，都不会卡住', () => {
  const a = make(); run(a, 1); run(a, 0.1, 5); back(a); const b = make({ queue: [{ html: '', cls: 'realm', time: 5, pri: 4 }] }); run(b, 4.4); back(b);
  const c = make(); run(c, 1); c.voiceT = 2; run(c, 0.1); expect(c.hushed()).toBe(true); c.voiceT = -1; back(c);
});
it('首领登场的名号走完也摘；头目战里标记从不让位', () => { const h = make({ titleT: 1.7, bId: 7 }); h.title.classList.add('bossin'); expect(h.hushed()).toBe(false); run(h, 2, 5); h.bId = 0; back(h); expect(h.title.classList.contains('bossin')).toBe(false); });
it('类名就算残留，标记也不看它', () => { const h = make({ titleT: 0 }); expect(on(h)).toBe(true); expect(h.hushed()).toBe(false); });
