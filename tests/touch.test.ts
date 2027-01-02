import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { EventBus } from '../src/core/events';
import { Input } from '../src/input/input';
import { Touch, type Reach } from '../src/input/touch';
import { AREA_FILES } from '../src/data/area_files.gen';
import { filesFor } from '../src/render/prefetch';
import { assets } from '../src/render/assets';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Arena } from './helpers/arena';

/** 够 Touch 用的一点点 DOM：类名、尺寸、按类找祖先 */
class El {
  dataset: Record<string, string> = {}; style = { setProperty() {} } as Record<string, unknown>; kids: El[] = []; up: El | null = null; rect = [0, 0, 0, 0]; set = new Set<string>(); textContent = ''; innerHTML = ''; on: Record<string, () => void> = {};
  classList = { add: (c: string) => this.set.add(c), remove: (c: string) => this.set.delete(c), contains: (c: string) => this.set.has(c), toggle: (c: string, v?: boolean) => { const x = v ?? !this.set.has(c); if (x) this.set.add(c); else this.set.delete(c); return x; } };
  constructor(public tag = 'div') {} set className(c: string) { this.set = new Set(c.split(' ').filter(Boolean)); } get className(): string { return [...this.set].join(' '); }
  appendChild(e: El): El { e.up = this; this.kids.push(e); return e; } append(...l: El[]): void { l.forEach((e) => this.appendChild(e)); } addEventListener(k: string, f: () => void): void { this.on[k] = f; } setAttribute(): void {}
  getBoundingClientRect(): object { const [l = 0, t = 0, w = 0, h = 0] = this.rect; return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; }
  querySelectorAll(q: string): El[] { return q === '.sl' ? this.kids.filter((k) => k.set.has('sl')) : []; } querySelector(q: string): El | null { return q.startsWith('kbd') ? (this.kids[0] ?? null) : null; }
  closest(q: string): El | null { for (let e: El | null = this; e; e = e.up) if (q.split(',').some((s) => (s[0] === '.' ? e!.set.has(s.slice(1)) : s === e!.tag))) return e; return null; }
}
let on: Record<string, (e: object) => void>, hud: El, input: Input, touch: Touch, live = true, near = true, reach: Reach | null;
const at = { primary: [700, 300, 80, 80], core: [640, 240, 58, 58], ultimate: [700, 180, 64, 64], dodge: [780, 240, 58, 58], potion: [800, 180, 46, 46] } as const;
beforeEach(() => {
  on = {}; live = near = true; reach = { kind: 'dir', range: 6, r: 1 }; hud = new El(); hud.className = 'hud'; for (const [a, r] of Object.entries(at)) { const s = new El(); s.className = 'sl'; s.rect = [...r]; const k = new El('kbd'); k.dataset.g = a; s.appendChild(k); hud.appendChild(s); }
  const doc = { body: new El(), createElement: (t: string) => new El(t), addEventListener: (k: string, f: (e: object) => void) => { on[k] = f; }, hidden: false }; vi.stubGlobal('document', doc); vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('navigator', { getGamepads: () => [] });
  const bus = new EventBus(); input = new Input(new El() as unknown as HTMLElement, bus); touch = new Touch(hud as unknown as HTMLElement, input, bus, { live: () => live, near: () => near, reach: () => reach });
}); afterEach(() => vi.unstubAllGlobals());
const fire = (k: string, ...l: [number, number, number][]): void => on[k]!({ changedTouches: l.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY, target: hud })), preventDefault() {} }); const take = () => input.take(0, 0, 0), mid = (a: keyof typeof at): [number, number] => [at[a][0] + at[a][2] / 2, at[a][1] + at[a][3] / 2];

describe('手指变成出手', () => {
  it('摇杆在按下处起，推右就往右，松手即停', () => { fire('touchstart', [1, 120, 250]); fire('touchmove', [1, 180, 250]); let i = take(); expect(i.moveX).toBeCloseTo(1); expect(i.moveZ).toBeCloseTo(0); expect(i.assist).toBe(true); fire('touchend', [1, 180, 250]); i = take(); expect(i.moveX).toBe(0); });
  it('拖过头再回推一点，立刻转向', () => { fire('touchstart', [1, 120, 250]); fire('touchmove', [1, 320, 250]); fire('touchmove', [1, 250, 250]); expect(take().moveX).toBeLessThan(0); });
  it('三指同时有效：走着、按住普攻、再放战技', () => { reach = null; fire('touchstart', [1, 120, 250]); fire('touchmove', [1, 60, 250]); fire('touchstart', [2, ...mid('primary')]); take(); fire('touchstart', [3, ...mid('core')]); const i = take(); expect(i.moveX).toBeCloseTo(-1); expect(i.held[0]).toBe(true); expect(i.pressed[1]).toBe(true); });
  it('长按普攻一直算按着，松手即止', () => { fire('touchstart', [2, ...mid('primary')]); for (let k = 0; k < 200; k++) expect(take().held[0]).toBe(true); fire('touchend', [2, ...mid('primary')]); expect(take().held[0]).toBe(false); });
  it('有方向的招：点一下自动找人，拖开照指的放，拖到取消区作罢', () => {
    const [x, y] = mid('core'), no = hud.kids.find((k) => k.set.has('tk-no'))!; no.rect = [420, 120, 112, 72]; fire('touchstart', [3, x, y]); expect(take().pressed[1]).toBe(false); fire('touchend', [3, x, y]); let i = take(); expect(i.pressed[1]).toBe(true); expect(i.exact).toBeFalsy();
    fire('touchstart', [3, x, y]); fire('touchmove', [3, x - 60, y]); expect(touch.mark).toMatchObject({ kind: 'dir', off: false }); fire('touchend', [3, x - 60, y]); i = take(); expect(i.pressed[1]).toBe(true); expect(i.exact).toBe(true); expect(i.aimX).toBeLessThan(-3); expect(Math.abs(i.aimZ)).toBeLessThan(0.01);
    input.finger.aim = null; fire('touchstart', [3, x, y]); fire('touchmove', [3, 470, 150]); expect(touch.mark!.off).toBe(true); fire('touchend', [3, 470, 150]); i = take(); expect(i.pressed[1]).toBe(false); expect(i.exact).toBeFalsy(); });
  it('闪避按下就闪，不等松手；药也是', () => { fire('touchstart', [4, ...mid('dodge')]); expect(take().dodge).toBe(true); fire('touchstart', [5, ...mid('potion')]); expect(take().potion).toBe(true); });
  it('键外偏一点仍算按中', () => { const [x, y] = mid('primary'); fire('touchstart', [2, x + 44, y + 20]); expect(take().held[0]).toBe(true); expect(input.take(0, 0, 0).pressed[1]).toBe(false); });
  it('面板开着不吃手指；切走时手指全当抬起', () => { live = false; fire('touchstart', [2, ...mid('primary')]); expect(take().held[0]).toBe(false); live = true; fire('touchstart', [1, 120, 250]); fire('touchmove', [1, 200, 250]); fire('touchstart', [2, ...mid('primary')]); touch.drop(); const i = take(); expect([i.moveX, i.held[0]]).toEqual([0, false]); });
  it('交互键只在眼前有东西时按得到', () => { const use = hud.kids.find((k) => k.set.has('tk-use'))!; use.rect = [560, 160, 54, 54]; near = false; touch.update(1); fire('touchstart', [6, 587, 187]); expect(take().interact).toBeNull(); near = true; touch.update(1); fire('touchstart', [7, 587, 187]); expect(take().interact).toEqual({ kind: 'near', id: 0 }); });
});
describe('照手指的方向放', () => {
  it('拖向无人处，就朝无人处放，不被身边的怪吸过去', () => { const a = new Arena('sword'); a.dummy(3, 0); const it = Object.assign(emptyIntent(), { assist: true, aimed: true, exact: true, aimX: a.ox - 6, aimZ: a.oz }); it.pressed[1] = true; a.sim.step(it); expect(Math.sin(a.p.facing)).toBeLessThan(-0.95); });
});
describe('边玩边下的名单', () => {
  it('每一区都有名单，写的都是真有的文件，且含那一派的身子', async () => { vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) })); await assets.init(); for (const id of DB.areas.keys()) { expect(AREA_FILES[id], id).toBeTruthy(); const l = filesFor([id], 'monk'); expect(l.length, id).toBe((AREA_FILES[id] ?? '').split(' ').length + 2); for (const f of l) expect(existsSync('public/assets/' + f), f).toBe(true); } });
});
