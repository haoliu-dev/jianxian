import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import { emptyIntent, type Intent } from '../sim/player';
import { TOUCH } from './device';

export type Action = 'primary' | 'core' | 'ultimate' | 'dodge' | 'stand' | 'potion' | 'interact' | 'wear' | 'guide' | 'trial' | 'bag' | 'char' | 'skills' | 'map' | 'quests' | 'portal' | 'minimap' | 'menu' | 'full' | 'up' | 'down' | 'left' | 'right';
export type Keys = Record<Action, string[]>; export type PadMap = Partial<Record<Action, number>>;
/** 键码 → KeyboardEvent.code；鼠标用 Mouse0/1/2。可在设置里改绑。 */
export const DEFAULT_KEYS: Keys = {
  primary: [], core: ['Mouse2'], ultimate: ['Digit2'], dodge: ['Space'], stand: ['ShiftLeft', 'ShiftRight'], potion: ['KeyQ'], interact: ['KeyE'], wear: ['KeyF'], guide: ['KeyV'], trial: ['KeyR'],
  bag: ['KeyI'], char: ['KeyC'], skills: ['KeyK'], map: ['KeyM'], quests: ['KeyJ'], portal: ['KeyT'], minimap: ['Tab'], menu: ['Escape'], full: ['KeyP'], up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
};
/** 标准手柄按钮：0A 1B 2X 3Y 4LB 5RB 6LT 7RT 8Back 9Start 10L3 11R3 12↑ 13↓ 14← 15→ */
export const DEFAULT_PAD: PadMap = { primary: 2, core: 3, ultimate: 7, interact: 0, dodge: 5, potion: 4, menu: 9, map: 8, portal: 12, trial: 10, guide: 11, wear: 13, skills: 14, bag: 15 };
/** 改绑一个动作：被占的键与它对调。 */
export function rebind(p: PadMap, a: Action, i: number): PadMap { const P = { ...p }, old = P[a]; for (const x of Object.keys(P) as Action[]) if (x !== a && P[x] === i) { if (old === undefined) delete P[x]; else P[x] = old; } P[a] = i; return P; }
/** 界面动词：手柄/方向键统一翻译成这些，面板不关心设备。 */
export type Verb = 'up' | 'down' | 'left' | 'right' | 'ok' | 'okUp' | 'back' | 'alt' | 'cmp' | 'tabL' | 'tabR' | 'subL' | 'subR' | 'sel' | 'start' | 'skip';
const PAD_VERB: Verb[] = ['ok', 'back', 'alt', 'cmp', 'tabL', 'tabR', 'subL', 'subR', 'sel', 'start']; const KEY_VERB: Record<string, Verb> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'skip' };
const SLOT: Action[] = ['primary', 'core', 'ultimate'];
const PANEL: Action[] = ['bag', 'char', 'skills', 'map', 'quests', 'portal', 'minimap', 'menu', 'wear', 'guide', 'full'];
type Pad = Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } };

/** 键鼠 + 手柄 → Intent。边沿量在 take() 时清零，保证每次按下恰好进入一个 sim tick。 */
export class Input {
  keys: Keys = structuredClone(DEFAULT_KEYS); pad: PadMap = { ...DEFAULT_PAD };
  device: 'kbm' | 'pad' | 'touch' = TOUCH ? 'touch' : 'kbm'; padKind: 'xbox' | 'ps' = 'xbox'; glyphs: 'auto' | 'xbox' | 'ps' = 'auto'; wasd = false; mouse = { x: innerWidth / 2, y: innerHeight / 2 }; vibration = true;
  /** 世界瞄准，由 game 每帧 pick 写入 */
  aim = { x: 0, z: 0, hover: 0 }; 
  /** 触屏：摇杆推向、按着的键、松手那一下指定的方向或落点(相对主角)。由 touch.ts 写入，记的是手指的实情，界面开合都不清 */
  readonly finger = { x: 0, z: 0, held: new Set<Action>(), aim: null as { dx: number; dz: number; until: number } | null };
  /** 触屏按键：与手柄按下同一条路 */
  touch(a?: Action): void { this.dev('touch'); if (a) this.fire(a); }
  /** 光标下可交互物，由 game 每帧写入 */
  object: Intent['interact'] = null;
  /** 面板里判断长按：手柄某键或键盘某键此刻是否按着 */
  holding(btn: number, ...codes: string[]): boolean { return !!this.padPrev[btn] || codes.some((c) => this.down.has(c)); }
  /** 界面占用输入时为真：角色不响应，方向/确认等转为界面动词 */
  blocked = false; onAction: (a: Action) => void = () => {}; onWheel: (d: number) => void = () => {}; onUi: (v: Verb) => void = () => {}; /** 眼前是对白、绘卷、碑文：开口用的交互键这时就是翻页键 */ talking: () => boolean = () => false; onScroll: (d: number) => void = () => {};
  /** 改键时独占下一次按键；返回后自动清除。null 表示取消(Esc)。 */
  capture: { pad: boolean; done: (code: string | number | null) => void } | null = null;
  private down = new Set<string>(); private pressed = new Map<Action, number>(); private lmb = false; private lmbEdge = false; private click: Intent['interact'] = null; private padPrev: boolean[] = []; private padHeld = new Set<Action>(); private mute = new Set<number>(); private stick = { x: 0, z: 0, rx: 0, rz: 0 }; private navT = 0; private navD: Verb | null = null; private wasBlocked = false; private halt = false;
  constructor(private el: HTMLElement, private bus: EventBus) {
    document.body.dataset.device = this.device;
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space' || e.altKey || e.code === 'AltLeft' || e.code.startsWith('Arrow')) e.preventDefault(); if (this.capture) { e.preventDefault(); if (!this.capture.pad || e.code === 'Escape') this.captured(e.code === 'Escape' ? null : e.code); return; } if ((e.target as HTMLElement).tagName === 'INPUT') return; this.dev('kbm');
      const v = this.blocked ? (this.talking() && this.keys.interact.includes(e.code) ? 'skip' : KEY_VERB[e.code]) : undefined; if (v) { if (v.length > 2 && v !== 'skip') document.body.dataset.keynav = '1'; if (!e.repeat || v === 'up' || v === 'down' || v === 'left' || v === 'right') this.onUi(v); return; } if (!e.repeat) this.press(e.code);
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code.startsWith('Alt')) e.preventDefault(); if (this.blocked && (KEY_VERB[e.code] === 'ok' || KEY_VERB[e.code] === 'skip' || this.keys.interact.includes(e.code))) this.onUi('okUp'); });
    // 必须听 mouse* 而非 pointer*：已有键按住时，再按第二个键浏览器只发 mousedown，不再发 pointerdown
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.dev('touch'); if (this.capture && !this.capture.pad) e.stopPropagation(); }, true);
    addEventListener('mousedown', (e) => { if (this.capture && !this.capture.pad) { e.preventDefault(); e.stopPropagation(); if (e.button !== 0) this.captured('Mouse' + e.button); } }, true);
    el.addEventListener('mousedown', (e) => { if (e.button) e.preventDefault(); this.dev('kbm'); this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (e.button === 0) { this.lmb = this.lmbEdge = true; } this.press('Mouse' + e.button); }); addEventListener('mouseup', (e) => { if (e.button) e.preventDefault(); this.let(e.button); }, true);
    // 在窗外或弹窗上松开的键收不到 mouseup：下一次鼠标动静按 buttons 位对账，只补松开、不补按下
    const sync = (e: MouseEvent): void => { for (const [b, bit] of [[0, 1], [2, 2], [1, 4], [3, 8], [4, 16]] as const) if (!(e.buttons & bit)) this.let(b); }; addEventListener('mousemove', sync, true); document.addEventListener('mouseenter', sync);
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) { this.dev('kbm'); delete document.body.dataset.keynav; } this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('wheel', (e) => { e.preventDefault(); this.onWheel(Math.sign(e.deltaY)); }, { passive: false }); addEventListener('blur', () => { this.release(); this.halt = true; }); document.addEventListener('visibilitychange', () => { this.release(); this.halt = true; });
    addEventListener('gamepaddisconnected', () => { if (this.device === 'pad' && !this.blocked) this.onAction('menu'); });
    const buzz = (s: number, w: number, ms: number): void => this.rumble(s, w, ms); bus.on('player:hurt', (e) => buzz(Math.min(1, 0.3 + e.pct * 3), 0.4, 140)); bus.on('shake', (e) => { if (e.strength > 0.25) buzz(e.strength * 0.7, e.strength * 0.4, 120); }); bus.on('hit', (e) => { if (e.byPlayer && !e.dot && e.combo === 0 && (e.crit || e.weight === 'heavy' || e.weight === 'massive')) buzz(0.22, 0.35, 70); }); bus.on('drop:land', (e) => { if (e.quality === 'legendary' || e.quality === 'set') buzz(0.5, 0.9, 260); }); bus.on('player:level', () => buzz(0.4, 0.8, 320)); 
    // 四键四种手感：战技短而脆、绝技一记长震、身法一跳；普攻不震，命中才震
    bus.on('skill:cast', (e) => { if (e.kind !== 'player') return; const c = DB.skills.get(e.skill)?.category; if (c === 'core') buzz(0.2, 0.45, 80); else if (c === 'ultimate') buzz(0.7, 0.7, 320); else if (c === 'mobility') buzz(0, 0.7, 45); });
    bus.on('player:momentum', (e) => { if (e.filled) buzz(0.15, 0.6, 180); });
  }
  private let(b: number): void { if (b === 0) this.lmb = false; this.down.delete('Mouse' + b); }
  private captured(c: string | number | null): void { const q = this.capture; this.capture = null; this.down.clear(); q?.done(c); }
  release(): void { this.down.clear(); this.pressed.clear(); this.lmb = this.lmbEdge = false; this.padHeld.clear(); }
  /** 面板、对白刚关：界面里按着的键不算数，但关闭之后新按下的一个都不能丢；移动键按着的照走。 */
  private resume(): void { const walk = (['up', 'down', 'left', 'right', 'stand'] as const).flatMap((a) => this.keys[a]), fresh = [...this.pressed.keys()].flatMap((a) => this.keys[a]); for (const k of [...this.down]) if (!walk.includes(k) && !fresh.includes(k)) this.down.delete(k); if (!this.lmbEdge) this.lmb = false; this.padHeld.clear(); }
  private dev(d: 'kbm' | 'pad' | 'touch'): void { if (this.device === d) return; this.device = d; document.body.dataset.device = d; this.bus.emit('input:device', { device: d }); }
  get glyphSet(): 'xbox' | 'ps' { return this.glyphs === 'auto' ? this.padKind : this.glyphs; }
  private match(code: string): Action[] { return (Object.keys(this.keys) as Action[]).filter((a) => this.keys[a].includes(code)); }
  private press(code: string): void { this.down.add(code); for (const a of this.match(code)) { if (!this.wasd && (a === 'up' || a === 'down' || a === 'left' || a === 'right')) continue; this.fire(a); } }
  private fire(a: Action): void { if (PANEL.includes(a)) this.onAction(a); else if (!this.blocked) this.pressed.set(a, performance.now()); }
  held(a: Action): boolean { return this.padHeld.has(a) || this.finger.held.has(a) || this.keys[a].some((k) => this.down.has(k)); }
  /** 界面替玩家发起交互 */
  requestInteract(i: Intent['interact']): void { this.click = i; }
  private get gp(): Pad | undefined { return navigator.getGamepads?.().find((p) => !!p && p.connected !== false) as Pad | undefined; }
  rumble(strong: number, weak: number, ms: number): void { if (!this.vibration || this.device !== 'pad') return; void this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch(() => {}); }
  /** 每帧轮询手柄 */
  poll(dt: number): void {
    if (this.blocked !== this.wasBlocked) { this.wasBlocked = this.blocked; this.padPrev.forEach((b, i) => { if (b) this.mute.add(i); }); if (this.blocked) this.release(); else this.resume(); this.navT = 0.3; }
    const p = this.gp; if (!p) { this.padHeld.clear(); this.stick.x = this.stick.z = this.stick.rx = this.stick.rz = 0; return; } const dz = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const k = Math.min(1, (l - 0.18) / 0.72) / l; return [x * k, y * k]; }; [this.stick.x, this.stick.z] = dz(p.axes[0] ?? 0, p.axes[1] ?? 0); [this.stick.rx, this.stick.rz] = dz(p.axes[2] ?? 0, p.axes[3] ?? 0);
    const b = p.buttons.map((q) => q.pressed || q.value > 0.4); const edge = (i: number): boolean => !!b[i] && !this.padPrev[i];
    if (b.some((v, i) => v && !this.padPrev[i]) || Math.hypot(this.stick.x, this.stick.z) > 0.3) { const k = /054c|playstation|dualshock|dualsense|wireless controller/i.test(p.id ?? '') ? 'ps' : 'xbox'; if (k !== this.padKind) { this.padKind = k; if (this.device === 'pad') this.bus.emit('input:device', { device: 'pad' }); } this.dev('pad'); }
    for (const i of this.mute) if (!b[i]) this.mute.delete(i);
    if (this.capture?.pad) { const i = b.findIndex((v, k) => v && !this.padPrev[k]); this.padPrev = b; if (i >= 0) { this.mute.add(i); this.captured(i); } return; }
    if (this.blocked) {
      const t = this.talking() ? this.pad.interact : undefined; b.forEach((_, i) => { const v = i === t ? 'skip' : PAD_VERB[i]; if (v && edge(i)) this.onUi(v); }); for (const i of [0, t ?? 0]) if (!b[i] && this.padPrev[i]) this.onUi('okUp'); if (Math.abs(this.stick.rz) > 0.1) this.onScroll(this.stick.rz * dt * 1500);
      const sx = this.stick.x, sz = this.stick.z, h = Math.abs(sx) > Math.abs(sz); const d: Verb | null = b[12] || (!h && sz < -0.5) ? 'up' : b[13] || (!h && sz > 0.5) ? 'down' : b[14] || (h && sx < -0.5) ? 'left' : b[15] || (h && sx > 0.5) ? 'right' : null;
      if (!d) { this.navD = null; this.navT = 0; } else if (d !== this.navD && !(this.navD === null && this.navT > 0)) { this.navD = d; this.onUi(d); this.navT = 0.3; } else if ((this.navT -= dt) <= 0) { this.navD = d; this.onUi(d); this.navT = 0.085; } this.padHeld.clear();
    } else for (const [a, i] of Object.entries(this.pad) as [Action, number][]) { if (this.mute.has(i)) { this.padHeld.delete(a); continue; } if (edge(i)) this.fire(a); if (b[i] && !this.blocked) this.padHeld.add(a); else this.padHeld.delete(a); }
    this.padPrev = b;
  }
  /** 取走本 tick 意图；px/pz 主角位置与朝向。 */
  take(px: number, pz: number, facing: number): Intent {
    const it = emptyIntent(); it.halt = this.halt; this.halt = false; if (this.blocked) { this.pressed.clear(); this.lmbEdge = false; this.click = null; it.aimX = px + Math.sin(facing) * 3; it.aimZ = pz + Math.cos(facing) * 3; return it; } const P = this.pressed; for (const [a, t] of P) if (performance.now() - t > 600) P.delete(a); SLOT.forEach((a, i) => { it.held[i] = this.held(a); it.pressed[i] = P.has(a); }); it.potion = P.has('potion'); it.stand = this.held('stand'); it.dodge = P.has('dodge'); if (P.has('interact')) it.interact = { kind: 'near', id: 0 };
    if (this.device === 'pad') { it.assist = true; it.aimed = Math.hypot(this.stick.rx, this.stick.rz) > 0.25; it.moveX = it.stand ? 0 : this.stick.x; it.moveZ = it.stand ? 0 : this.stick.z; const r = Math.hypot(this.stick.rx, this.stick.rz) > 0.25, m = Math.hypot(this.stick.x, this.stick.z) > 0.15; const ax = r ? this.stick.rx : m ? this.stick.x : Math.sin(facing), az = r ? this.stick.rz : m ? this.stick.z : Math.cos(facing), l = Math.hypot(ax, az) || 1; it.aimX = px + (ax / l) * 7; it.aimZ = pz + (az / l) * 7; }
    else if (this.device === 'touch') { // 与手柄同一套自动锁敌；松手指定了方向或落点的那一下，照指的放
      const F = this.finger, A = F.aim && performance.now() < F.aim.until ? F.aim : (F.aim = null); it.assist = true; it.moveX = F.x; it.moveZ = F.z; const m = Math.hypot(F.x, F.z) > 0.15, ax = A ? A.dx : (m ? F.x : Math.sin(facing)) * 7, az = A ? A.dz : (m ? F.z : Math.cos(facing)) * 7; it.aimed = it.exact = !!A; it.aimX = px + ax; it.aimZ = pz + az;
    } else { it.aimX = this.aim.x; it.aimZ = this.aim.z; it.hover = this.aim.hover; if (this.wasd) { it.moveX = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); it.moveZ = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0); const l = Math.hypot(it.moveX, it.moveZ); if (l > 1) { it.moveX /= l; it.moveZ /= l; } it.held[0] ||= this.lmb; it.pressed[0] ||= this.lmbEdge; } else { it.smart = this.lmb; it.smartPressed = this.lmbEdge; } if (this.lmbEdge && !this.wasd && !it.stand && this.object && !this.click) this.click = this.object; if (this.click) { it.interact = this.click; if (!this.wasd) { it.smart = true; it.smartPressed = true; } } }
    P.clear(); this.lmbEdge = false; this.click = null; return it;
  }
}
