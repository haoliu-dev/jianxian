import { EventBus } from './core/events';
import { createAudio, type GameAudio } from './audio';
import { assets } from './render/assets';
import { Renderer } from './render/renderer';
import type { Quality } from './render/globals';
import { Input, type Action } from './input/input';
import { Hud } from './ui/hud';
import type { Bot } from './sim/bot';
import { DT, Sim } from './sim/sim';
import { emptyIntent } from './sim/player';
import { deleteSlot, deserialize, readSlot, saveSlot } from './sim/save';

const START = 'qingming_road';
export type Settings = { quality: Quality; wasd: boolean; numbers: boolean; vibration: boolean; dynRes: boolean; shake: number; volMaster: number; volMusic: number; volSfx: number; volAmbience: number };
const DEF: Settings = { quality: 'high', wasd: false, numbers: true, vibration: true, dynRes: true, shake: 100, volMaster: 80, volMusic: 70, volSfx: 90, volAmbience: 70 };
export interface GameOpts { canvas: HTMLCanvasElement; ui: HTMLElement; progress(k: number, text: string): void; fresh?: boolean; seed?: number; quality?: Quality; noSave?: boolean }

/** 循环与装配：60Hz 固定步 sim + 插值渲染。 */
export class Game {
  readonly bus = new EventBus(); sim: Sim; readonly view: Renderer; readonly input: Input; readonly hud: Hud; readonly audio: GameAudio; settings: Settings;
  private acc = 0; private last = 0; private running = false; private saveT = 0; private loading = false;
  /** 调试：manual=不自动推进；bot=自动打怪 */
  manual = false; bot: Bot | null = null;
  readonly perf = { fps: 0, sim: 0, cpu: 0, samples: [] as number[] }; private fpsN = 0; private fpsT = 0;

  constructor(private o: GameOpts) {
    this.settings = { ...DEF }; try { Object.assign(this.settings, JSON.parse(localStorage.getItem('jinxiaolu.settings') ?? '{}')); } catch { /* 设置损坏则用默认 */ } if (o.quality) this.settings.quality = o.quality;
    this.sim = new Sim(this.bus, o.seed ?? Date.now()); this.view = new Renderer(o.canvas, this.bus, this.settings.quality); this.input = new Input(o.canvas, this.bus); this.audio = createAudio(this.bus);
    this.hud = new Hud(o.ui, () => this.sim, this.bus, this.input, this.view.rig, { resume: () => this.hud.panels.closeAll(), newGame: () => { deleteSlot(0); this.o.noSave = true; location.reload(); }, get: (k) => this.settings[k as keyof Settings], set: (k, v) => this.set(k as keyof Settings, v) });
    this.input.onAction = (a) => this.action(a); this.input.onWheel = (d) => this.view.rig.zoom(d * 0.9); for (const k of Object.keys(this.settings) as (keyof Settings)[]) this.apply(k);
    addEventListener('beforeunload', () => this.save()); document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (document.hidden) this.save(); });
    this.sim.onExit = (a) => void this.enter(a); this.bus.on('checkpoint', () => this.save());
  }
  private set(k: keyof Settings, v: string | number | boolean): void { (this.settings as Record<string, unknown>)[k] = v; this.apply(k); try { localStorage.setItem('jinxiaolu.settings', JSON.stringify(this.settings)); } catch { /* 隐私模式不落盘 */ } }
  private apply(k: keyof Settings): void {
    const s = this.settings; switch (k) {
      case 'quality': if (this.view.quality !== s.quality) this.view.setQuality(s.quality); break; case 'wasd': this.input.wasd = s.wasd; break; case 'numbers': this.view.numbers.enabled = s.numbers; break; case 'vibration': this.input.vibration = s.vibration; break; case 'dynRes': this.view.dynamicRes = s.dynRes; break; case 'shake': this.view.rig.shakeScale = s.shake / 100; break;
      default: this.bus.emit('settings:change', { key: k, value: s[k] / 100 });
    }
  }
  private action(a: Action): void { const P = this.hud.panels; if (a === 'menu') { if (!P.closeTop()) P.open('menu'); return; } if (a === 'minimap') { this.hud.toggleOverlay(); return; } if (a === 'labels') { if (this.input.device === 'pad') this.hud.showAll = !this.hud.showAll; return; } const id = a === 'char' ? 'bag' : a; if (P.has(id)) P.toggle(id); }
  async start(): Promise<void> {
    await assets.init(); const d = this.o.fresh ? null : readSlot(0); if (d) deserialize(this.sim, d); else this.sim.newHero('sword'); this.audio.setClass(this.sim.hero.cls);
    await this.enter(this.sim.hero.area || START, this.o.seed ?? d?.areaSeed); this.running = true; this.last = performance.now(); requestAnimationFrame(this.loop);
  }
  async enter(area: string, seed = Math.floor(Math.random() * 1e9)): Promise<void> { this.loading = true; this.sim.enterArea(area, seed); await this.view.load(this.sim, this.o.progress); this.loading = false; this.acc = 0; this.last = performance.now(); this.save(); }
  save(): void { if (!this.o.noSave && this.sim.map) saveSlot(this.sim, 0); }
  private loop = (now: number): void => { if (!this.running) return; requestAnimationFrame(this.loop); const real = Math.min(0.25, Math.max(0.0001, (now - this.last) / 1000)); this.last = now; if (!this.manual && !this.loading) this.frame(real); };
  /** 推进并绘制一帧 */
  frame(real: number): void {
    const t0 = performance.now(), s = this.sim, hold = Math.min(real, 0.1), paused = this.hud.panels.paused; this.input.poll(real);
    if (!paused) { s.tickSlow(hold); this.acc += hold * s.timeScale; let n = 0; while (this.acc >= DT && n++ < 6) { this.tick(); this.acc -= DT; } if (n > 6) this.acc = 0; } const t1 = performance.now();
    const p = s.player, aim = this.input.aim, kbm = this.input.device === 'kbm'; if (kbm) { this.view.pick(s, this.input.mouse.x, this.input.mouse.y, aim); this.input.object = aim.hover ? null : this.objectAt(aim.x, aim.z); } else { aim.x = p.x + Math.sin(p.facing) * 3; aim.z = p.z + Math.cos(p.facing) * 3; aim.hover = 0; } this.view.monsters.hover = kbm ? aim.hover : 0;
    this.view.frame(s, paused ? 1 : this.acc / DT, paused ? 0 : hold * s.timeScale, aim.x, aim.z, real); this.audio.setListener(p.x, p.z, 1, 0); this.audio.update(real); this.hud.update(real); this.sample(real, t1 - t0, performance.now() - t0); if ((this.saveT += real) > 30) { this.saveT = 0; this.save(); }
  }
  private sample(real: number, sim: number, cpu: number): void { const P = this.perf; P.sim = P.sim * 0.95 + sim * 0.05; P.cpu = P.cpu * 0.95 + cpu * 0.05; P.samples.push(real * 1000); if (P.samples.length > 7200) P.samples.shift(); this.fpsN++; this.fpsT += real; if (this.fpsT >= 0.5) { P.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = this.fpsT = 0; } }
  private objectAt(x: number, z: number): Input['object'] { let best: Input['object'] = null, bd = 0.9; for (const o of this.sim.objects) { if (o.used || o.kind === 'breakable') continue; const d = Math.hypot(o.x - x, o.z - z) - o.radius; if (d < bd) { bd = d; best = { kind: 'object', id: o.id }; } } return best; }
  tick(): void { const s = this.sim, p = s.player; const near = this.input.device === 'pad' && s.combatT <= 0 && !!s.nearestInteract(p.x, p.z, 1.6); s.step(this.bot ? this.bot.next(s) : this.manual ? emptyIntent() : this.input.take(p.x, p.z, p.facing, near)); }
}
