import { EventBus } from './core/events';
import { createAudio, type GameAudio } from './audio';
import { assets } from './render/assets';
import { Renderer } from './render/renderer';
import { dropGround } from './render/terrain';
import type { Quality } from './render/globals';
import { TitleStage, type Look } from './render/title_stage';
import { CLASS_IDS, type ClassId } from './data/types';
import { DB, need } from './data/registry';
import { applyScale } from './ui/theme';
import { DEFAULTS, loadSettings, storeSettings, type Settings } from './ui/settings';
import { meta, titleView } from './ui/title';
import { filesFor } from './render/prefetch';
import { portrait } from './ui/portrait';
import { Input, type Action } from './input/input';
import { PHONE } from './input/device';
import { Touch, type Reach } from './input/touch';
import { Hud } from './ui/hud';
import { prepareIcons, warmIcons } from './ui/icons';
import { switchOpen } from './sim/switch';
import { refreshGlyphs } from './ui/glyph';
import { FullScreen } from './ui/screen';
import type { Bot } from './sim/bot';
import { DT, Sim } from './sim/sim';
import { skillDef } from './sim/hero';
import type { Shape, SkillDef } from './data/types';
import { emptyIntent } from './sim/player';
import { deserialize, saveSlot, type SaveData } from './sim/save';

const START = 'qingming_road';
export interface GameOpts { canvas: HTMLCanvasElement; ui: HTMLElement; progress(k: number, text: string): void; fresh?: boolean; seed?: number; quality?: Quality; noSave?: boolean }

/** 键 → 招式格 */
const SLOT_KEYS = { primary: 0, core: 1, ultimate: 2 } as const;
/** 一招落地那一圈有多大：取定义里头一个圆 */
const blast = (d: SkillDef): number => { const find = (v: unknown): number => { if (!v || typeof v !== 'object') return 0; const s = v as Partial<Extract<Shape, { kind: 'circle' }>>; if (s.kind === 'circle' && typeof s.r === 'number') return s.r; for (const x of Object.values(v)) { const r = find(x); if (r) return r; } return 0; }; return Math.min(8, find(d.stages) || 1.2); };

/** 循环与装配：60Hz 固定步 sim + 插值渲染。 */
export class Game {
  readonly bus = new EventBus(); sim: Sim; readonly view: Renderer; readonly input: Input; readonly hud: Hud; readonly audio: GameAudio; settings: Settings;
  private acc = 0; private last = 0; private running = false; private saveT = 0; private loading = false;
  /** 调试：manual=不自动推进；bot=自动打怪 */
  manual = false; bot: Bot | null = null;
  readonly perf = { fps: 0, sim: 0, cpu: 0, samples: [] as number[] }; private fpsN = 0; private fpsT = 0;

  private screen: FullScreen; private readonly touch: Touch;
  constructor(private o: GameOpts) {
    this.settings = loadSettings(); if (o.quality) this.settings.quality = o.quality;
    this.sim = new Sim(this.bus, o.seed ?? Date.now()); this.view = new Renderer(o.canvas, this.bus, this.settings.quality); this.input = new Input(o.canvas, this.bus); this.audio = createAudio(this.bus);
    this.stage = new TitleStage(this.view.gl); const hooks = { get: <K extends keyof Settings>(k: K): Settings[K] => this.settings[k], set: <K extends keyof Settings>(k: K, v: Settings[K]): void => this.set(k, v), reset: () => { this.settings = structuredClone(DEFAULTS); this.applyAll(); storeSettings(this.settings); }, toTitle: () => void this.toTitle(), resetTutorial: () => this.hud.tutorial.reset(), screen: () => this.screen, swap: (c: ClassId) => this.swap(c) };
    this.hud = new Hud(o.ui, () => this.sim, this.bus, this.input, this.view.rig, hooks, () => this.doll()); this.title = titleView(this.hud.ui, { play: (n, d) => void this.play(n, d), create: (n, c, name) => void this.create(n, c, name), stage: (c) => this.stage.show(c) });
    this.screen = new FullScreen(o.ui, this.hud.ui, this.input, { want: () => this.settings.full, save: (on) => this.set('full', on) });
    this.touch = new Touch(this.hud.root, this.input, this.bus, { live: () => this.inPlay && !this.loading && !this.input.blocked, near: () => !this.sim.player.dead && !this.sim.cine && !!this.sim.atHand(), reach: (a) => this.reach(a) });
    this.input.onAction = (a) => this.action(a); this.input.onWheel = (d) => { if (this.inPlay && !this.input.blocked) this.view.rig.zoom(d * 0.9); }; this.applyAll();
    /* 触屏：切走、来电、竖过来就停在暂停页，回来不会站在怪堆里 */ const rest = (): void => { if (this.input.device === 'touch' && this.inPlay && !this.loading && !this.hud.ui.any) this.hud.ui.open('menu'); }; document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); }); if (PHONE) matchMedia('(orientation: portrait)').addEventListener('change', (e) => { this.touch.drop(); if (e.matches) rest(); });
    addEventListener('beforeunload', () => this.save()); addEventListener('pagehide', () => this.save()); o.canvas.addEventListener('webglcontextlost', () => this.ctxLost()); o.canvas.addEventListener('webglcontextrestored', () => void this.ctxBack()); document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (document.hidden) this.save(); else if (this.lost) this.ctxLost(); });
    this.sim.onExit = (a, at) => void this.enter(a, undefined, at); this.bus.on('checkpoint', () => this.save());
  }
  /** 换人：先等那一派的身子、图标备齐（平时早已备好），再在一帧里换过去。换不成返回缘由。 */
  async swap(c: ClassId): Promise<string | null> { const s = this.sim, bar = this.loading ? '这会儿换不得人' : s.switchBar(c); if (bar) return bar; await Promise.all([this.view.standby(c), prepareIcons(c)]); if (this.loading || this.sim !== s) return '这会儿换不得人'; const r = s.switchClass(c); if (!r.ok) return r.reason; this.saveT = Math.max(this.saveT, 27); return null; }
  /** 能换人了：另两派的图标、音效趁空备好。身子随下次进区一起备（现载会顿一下）；等不及当场就换的，在换人界面后面备 */
  private standby(): void { for (const c of CLASS_IDS) if (c !== this.sim.hero.cls) { this.audio.warmClass(c); warmIcons(c); } }
  private set<K extends keyof Settings>(k: K, v: Settings[K]): void { this.settings[k] = v; this.apply(k); storeSettings(this.settings); }
  private applyAll(): void { for (const k of Object.keys(this.settings) as (keyof Settings)[]) this.apply(k); }
  private apply(k: keyof Settings): void {
    const s = this.settings; switch (k) {
      case 'quality': if (this.view.quality !== s.quality) { if (this.view.terrain) this.view.setQuality(s.quality); else this.view.quality = s.quality; } break; case 'fps': this.hud.showFps = s.fps; break; case 'keyHint': this.hud.might.hints = s.keyHint; break; case 'upAt': this.hud.upAt = s.upAt / 100; break; case 'uiScale': applyScale(s.uiScale / 100); break; case 'sub': document.documentElement.style.setProperty('--sub', `${(+s.sub / 19.2).toFixed(3)}rem`); break; case 'colorblind': document.body.toggleAttribute('data-cb', s.colorblind); break; case 'keys': this.input.keys = structuredClone(s.keys); refreshGlyphs(); break; case 'pad': this.input.pad = { ...s.pad }; refreshGlyphs(); break; case 'glyphs': this.input.glyphs = s.glyphs; refreshGlyphs(); break; case 'keep': this.sim.hero.keep = s.keep; break; case 'tutorial': this.hud.tutorial.enabled = s.tutorial; break; case 'wasd': this.input.wasd = s.wasd; break; case 'numbers': this.view.numbers.enabled = s.numbers; break; case 'vibration': this.input.vibration = s.vibration; break; case 'dynRes': this.view.dynamicRes = s.dynRes; break; case 'full': break; case 'shake': this.view.rig.shakeScale = s.shake / 100; break;
      default: this.bus.emit('settings:change', { key: k, value: s[k] / 100 });
    }
  }
  private action(a: Action): void {
    const P = this.hud.ui; if (a === 'full') { this.screen.toggle(); return; } if (a === 'menu') { if (P.onScreen && !P.any) return; if (P.any) { if (P.modal) P.verb('back'); else P.closeAll(); } else if (!this.loading) P.open('menu'); return; } if (!this.inPlay || this.loading || P.modal) return; if (a === 'minimap') { this.hud.toggleOverlay(); return; } if (a === 'wear') { if (P.any) return; this.hud.wear(); return; }
    if (a === 'guide') { if (P.any) return; this.hud.tutorial.did('guide'); if (this.view.guide.ping()) this.bus.emit('ui:sound', { id: 'confirm' }); else if (this.sim.world.riftNext()) P.open('rift'); else this.hud.notice('眼下没有要去的地方', 'info'); return; } if (a === 'portal') { if (P.any) return; const r = this.sim.world.recall(); if (!r.ok) this.hud.notice(r.reason, 'bad'); return; } const id = a === 'char' ? 'bag' : a; if (P.has(id)) P.toggle(id);
  }
  /** 触屏拖着瞄：这个键上的招够多远、落点多大；原地放的招没有指示 */
  private reach(a: Action): Reach | null { const l = this.sim.hero.slots[(SLOT_KEYS as Partial<Record<Action, number>>)[a] ?? -1]; if (!l) return null; const d = skillDef(this.sim, l.skill); return d.targeting === 'self' ? null : { kind: d.targeting === 'point' ? 'point' : 'dir', range: Math.max(3, d.range), r: blast(d) }; }
  /** 行囊人像：当前穿戴的立绘；模型缺席时用墨绘头像 */
  private doll(): string { const h = this.sim.hero, look = (s: 'weapon' | 'chest' | 'bracer' | 'boots' | 'head'): number => { const i = h.equip[s]; return i ? need(DB.itemBases, i.base).look : 1; }; const L: Look = { robe: look('chest'), bracer: look('bracer'), boots: look('boots'), crown: look('head'), weapon: look('weapon') }; const u = this.stage.doll(h.cls, L, () => { if (this.hud.ui.isOpen('bag')) this.hud.ui.invalidate(); }); return u ? `<img class="d3" src="${u}" alt="">` : assets.has('hero_' + h.cls) ? '' : `<img src="${portrait('hero_' + h.cls)}" alt="">`; }
  private slot = 0; private inPlay = false; readonly stage: TitleStage; private title: ReturnType<typeof titleView>;
  async start(): Promise<void> {
    await assets.init(); this.last = performance.now(); this.running = true; if (this.o.fresh) { this.sim.newHero('sword'); await this.begin(this.o.seed); } else { this.showTitle(); this.o.progress(1, ''); } this.last = performance.now(); requestAnimationFrame(this.loop);
  }
  private showTitle(): void { this.inPlay = false; this.hud.show(false); this.stage.enter(); this.hud.ui.show(this.title); /* 在标题上就先取要去的那一区 */ const m = [0, 1, 2, 3, 4, 5].map(meta).reduce((a, b) => (b && (!a || b.d.savedAt > a.d.savedAt) ? b : a), null); assets.ahead(filesFor([m?.area && DB.areas.has(m.area) ? m.area : START], m?.cls ?? 'sword')); this.bus.emit('ui:panel', { panel: 'title', open: true }); }
  /** 存档并回到标题 */
  async toTitle(): Promise<void> { this.save(); this.showTitle(); }
  private async play(slot: number, d: SaveData): Promise<void> { if (this.loading) return; this.slot = slot; deserialize(this.sim, d); /* 渊里那局打完才存的档，人改回进来的地方：地形种子也得是那边的 */ await this.begin(this.sim.hero.area === d.hero.area ? d.areaSeed : undefined); }
  private async create(slot: number, cls: ClassId, name: string): Promise<void> { if (this.loading) return; this.slot = slot; this.sim.newHero(cls, name); if (!DB.cinematics.has('opening')) return this.begin(this.o.seed);
    /* 开场绘卷盖着载入画面放：看画的工夫路就铺好了；跳得快，露出来的是载入进度 */ const veil = document.body.classList, off = this.bus.on('cinematic', (e) => { if (e.phase === 'end') { off(); veil.remove('veiled'); } }); veil.add('veiled'); this.bus.emit('cinematic', { id: 'opening', phase: 'start' }); await this.begin(this.o.seed); }
  private async begin(seed?: number): Promise<void> { this.sim.hero.keep = this.settings.keep; this.audio.setClass(this.sim.hero.cls); this.loading = true; const area = this.sim.hero.area && DB.areas.has(this.sim.hero.area) ? this.sim.hero.area : START; this.o.progress(0.02, DB.areas.get(area)?.name ?? ''); await new Promise((r) => setTimeout(r, 30)); this.stage.leave(); this.hud.ui.show(null); await this.enter(area, seed, 'cp'); }
  async enter(area: string, seed?: number, at?: string): Promise<void> { this.loading = true; this.inPlay = false; assets.ahead([]); const name = DB.areas.get(area)?.name ?? '', l0 = assets.loaded; let top = 0; const prog = (k: number): void => { top = Math.max(top, Math.min(k, 0.99)); this.o.progress(top, name); }; prog(0.05); const tick = setInterval(() => prog(0.05 + (0.68 * (assets.loaded - l0)) / Math.max(assets.total - l0, 24)), 90); await new Promise((r) => setTimeout(r, 30)); this.sim.enterArea(area, seed, at); try { await Promise.all([this.view.load(this.sim, prog, (c) => this.audio.prepare(c.map((d) => d.id))), prepareIcons(this.sim.hero.cls)]); } finally { clearInterval(tick); } this.loading = false; this.inPlay = true; this.acc = 0; this.last = performance.now(); this.hud.show(true); this.hud.arrived(); this.save(true); await this.smooth(); this.o.progress(1, name); if (switchOpen(this.sim.hero)) this.standby(); this.scout(); }
  /** 取下一程要用的：眼下任务去处、相邻各区、镇子。排在眼前这一区后头，只占剩下的带宽 */
  private scout(): void { const s = this.sim, here = s.map.def.id, next = s.world.guides().find((g) => g.tracked)?.next?.area; assets.ahead(filesFor([next, ...s.map.def.exits.map((e) => e.to), 'qixia_town', ...(s.world.rift().unlocked ? ['rift'] : [])].filter((a): a is string => !!a && a !== here), s.hero.cls)); }
  /** 开头几帧要铺界面、算路标，比平时重：在载入画面后面走完，等连着两帧顺了再拉开，最多等四分之一秒。 */
  private smooth(): Promise<void> { return new Promise((ok) => { const t0 = performance.now(); let last = t0, good = 0; const end = setTimeout(ok, 400), f = (n: number): void => { good = n - last < 22 ? good + 1 : 0; last = n; if (good > 1 || n - t0 > 250) { clearTimeout(end); ok(); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
  save(quiet = false): void { if (this.o.noSave || !this.inPlay || !this.sim.map) return; const ok = saveSlot(this.sim, this.slot); if (!quiet || !ok) this.bus.emit('game:save', { slot: this.slot, ok }); }
  /** 切后台后系统可能收走显卡上下文（iPad 常见）：停住战局并存档，等它回来重铺画面；久等不来就重开页面，从存档继续。 */
  private lost = false; private lostT = 0;
  private ctxLost(): void { if (!this.lost) { this.lost = true; this.input.release(); this.save(true); } clearTimeout(this.lostT); if (!document.hidden) this.lostT = window.setTimeout(() => { if (this.lost && !document.hidden) location.reload(); }, 6000); }
  private async ctxBack(): Promise<void> {
    clearTimeout(this.lostT); while (this.loading) await new Promise((r) => setTimeout(r, 100)); dropGround();
    if (this.inPlay) { this.loading = true; const n = DB.areas.get(this.sim.hero.area)?.name ?? ''; try { await this.view.load(this.sim, (k) => this.o.progress(Math.min(k, 0.99), n)); } finally { this.loading = false; this.o.progress(1, n); } }
    this.lost = false; this.acc = 0; this.last = performance.now();
  }
  private loop = (now: number): void => { if (!this.running) return; requestAnimationFrame(this.loop); const real = Math.min(0.25, Math.max(0.0001, (now - this.last) / 1000)); this.last = now; if (this.loading && !this.lost && this.hud.ui.isOpen('cinematic')) { this.input.poll(real); this.hud.ui.update(real); } if (this.loading || this.lost) return; if (this.stage.active) { this.input.poll(real); this.stage.frame(real); this.audio.update(real); this.hud.update(real); return; } if (!this.manual) this.frame(real); };
  /** 推进并绘制一帧 */
  frame(real: number): void {
    this.view.numbers.bar = this.hud.barZone(); const t0 = performance.now(), s = this.sim, hold = Math.min(real, 0.1), paused = this.hud.panels.paused; this.input.poll(real);
    if (!paused) { s.tickSlow(hold); this.acc += hold * s.timeScale; let n = 0; while (this.acc >= DT && n++ < 6) { this.tick(); this.acc -= DT; } if (n > 6) this.acc = 0; } const t1 = performance.now();
    const p = s.player, aim = this.input.aim, kbm = this.input.device === 'kbm'; if (kbm) { this.view.pick(s, this.input.mouse.x, this.input.mouse.y, aim); this.input.object = aim.hover ? null : this.objectAt(aim.x, aim.z); } else { aim.x = p.x + Math.sin(p.facing) * 3; aim.z = p.z + Math.cos(p.facing) * 3; aim.hover = 0; } this.view.monsters.hover = kbm ? aim.hover : 0; this.view.aim = this.touch.mark;
    this.view.frame(s, paused ? 1 : this.acc / DT, paused ? 0 : hold * s.timeScale, aim.x, aim.z, real); this.audio.setListener(p.x, p.z, 1, 0); this.audio.update(real); this.hud.update(real); this.touch.update(real); this.sample(real, t1 - t0, performance.now() - t0); if ((this.saveT += real) > 30) { this.saveT = 0; this.save(); }
  }
  private sample(real: number, sim: number, cpu: number): void { const P = this.perf; P.sim = P.sim * 0.95 + sim * 0.05; P.cpu = P.cpu * 0.95 + cpu * 0.05; P.samples.push(real * 1000); if (P.samples.length > 7200) P.samples.shift(); this.fpsN++; this.fpsT += real; if (this.fpsT >= 0.5) { P.fps = Math.round(this.fpsN / this.fpsT); this.hud.setFps(P.fps); this.fpsN = this.fpsT = 0; } }
  private objectAt(x: number, z: number): Input['object'] { let best: Input['object'] = null, bd = 0.9; for (const o of this.sim.objects) { if (o.used || o.kind === 'breakable') continue; const d = Math.hypot(o.x - x, o.z - z) - o.radius; if (d < bd) { bd = d; best = { kind: 'object', id: o.id }; } } return best; }
  tick(): void { const s = this.sim, p = s.player; s.step(this.bot ? this.bot.next(s) : this.manual ? emptyIntent() : this.input.take(p.x, p.z, p.facing)); }
}
