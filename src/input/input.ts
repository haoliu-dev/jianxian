import type { EventBus } from '../core/events';
import { emptyIntent, type Intent } from '../sim/player';

export type Action = 'primary' | 'core' | 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'dodge' | 'stand' | 'potion' | 'interact' | 'labels' | 'bag' | 'char' | 'skills' | 'map' | 'quests' | 'portal' | 'minimap' | 'menu' | 'up' | 'down' | 'left' | 'right';
/** 键码 → KeyboardEvent.code；鼠标用 Mouse0/1/2。可在设置里改绑。 */
export const DEFAULT_KEYS: Record<Action, string[]> = {
  primary: [], core: ['Mouse2'], skill1: ['Digit1'], skill2: ['Digit2'], skill3: ['Digit3'], skill4: ['Digit4'], dodge: ['Space'], stand: ['ShiftLeft', 'ShiftRight'], potion: ['KeyQ'], interact: ['KeyE'], labels: ['AltLeft', 'AltRight'],
  bag: ['KeyI'], char: ['KeyC'], skills: ['KeyK'], map: ['KeyM'], quests: ['KeyJ'], portal: ['KeyT'], minimap: ['Tab'], menu: ['Escape'], up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
};
/** 标准手柄按钮：0A 1B 2X 3Y 4LB 5RB 6LT 7RT 8Back 9Start 12↑ 13↓ 14← 15→ */
export const DEFAULT_PAD: Partial<Record<Action, number>> = { primary: 2, core: 7, skill1: 1, skill2: 3, skill3: 5, skill4: 10, dodge: 0, potion: 4, stand: 6, menu: 9, map: 8, portal: 12, labels: 13, skills: 14, bag: 15 };
const SLOT: Action[] = ['primary', 'core', 'skill1', 'skill2', 'skill3', 'skill4'];
const PANEL: Action[] = ['bag', 'char', 'skills', 'map', 'quests', 'portal', 'minimap', 'menu', 'labels'];

/** 键鼠 + 手柄 → Intent。边沿量在 take() 时清零，保证每次按下恰好进入一个 sim tick。 */
export class Input {
  keys: Record<Action, string[]> = structuredClone(DEFAULT_KEYS); pad: Partial<Record<Action, number>> = { ...DEFAULT_PAD };
  device: 'kbm' | 'pad' = 'kbm'; wasd = false; mouse = { x: innerWidth / 2, y: innerHeight / 2 }; vibration = true;
  /** 世界瞄准，由 game 每帧 pick 写入 */
  aim = { x: 0, z: 0, hover: 0 };
  /** 光标下可交互物，由 game 每帧写入 */
  object: Intent['interact'] = null;
  /** UI 面板打开时只处理面板键 */
  blocked = false; onAction: (a: Action) => void = () => {}; onWheel: (d: number) => void = () => {}; onPadUi: ((a: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'alt' | 'tabL' | 'tabR') => void) | null = null;
  private down = new Set<string>(); private pressed = new Set<Action>(); private lmb = false; private lmbEdge = false; private click: Intent['interact'] = null; private padPrev: boolean[] = []; private padHeld = new Set<Action>(); private stick = { x: 0, z: 0, rx: 0, rz: 0 }; private navT = 0;
  constructor(private el: HTMLElement, private bus: EventBus) {
    addEventListener('keydown', (e) => { if (e.code === 'Tab' || e.code === 'Space' || e.altKey || e.code === 'AltLeft') e.preventDefault(); if (e.repeat || (e.target as HTMLElement).tagName === 'INPUT') return; this.dev('kbm'); this.press(e.code); }); addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code.startsWith('Alt')) e.preventDefault(); });
    el.addEventListener('pointerdown', (e) => { this.dev('kbm'); this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (e.button === 0) { this.lmb = this.lmbEdge = true; } this.press('Mouse' + e.button); }); addEventListener('pointerup', (e) => { if (e.button === 0) this.lmb = false; this.down.delete('Mouse' + e.button); }); addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) this.dev('kbm'); this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('wheel', (e) => { e.preventDefault(); this.onWheel(Math.sign(e.deltaY)); }, { passive: false }); addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => this.release());
    const buzz = (s: number, w: number, ms: number): void => this.rumble(s, w, ms); bus.on('player:hurt', (e) => buzz(Math.min(1, 0.3 + e.pct * 3), 0.4, 140)); bus.on('shake', (e) => { if (e.strength > 0.25) buzz(e.strength * 0.7, e.strength * 0.4, 120); }); bus.on('hit', (e) => { if (e.byPlayer && !e.dot && e.combo === 0 && (e.crit || e.weight === 'heavy' || e.weight === 'massive')) buzz(0.22, 0.35, 70); });
  }
  release(): void { this.down.clear(); this.lmb = false; this.padHeld.clear(); }
  private dev(d: 'kbm' | 'pad'): void { if (this.device === d) return; this.device = d; document.body.dataset.device = d; this.bus.emit('input:device', { device: d }); }
  private match(code: string): Action[] { return (Object.keys(this.keys) as Action[]).filter((a) => this.keys[a].includes(code)); }
  private press(code: string): void { this.down.add(code); for (const a of this.match(code)) { if (!this.wasd && (a === 'up' || a === 'down' || a === 'left' || a === 'right')) continue; this.fire(a); } }
  private fire(a: Action): void { if (PANEL.includes(a)) this.onAction(a); else if (!this.blocked) this.pressed.add(a); }
  held(a: Action): boolean { return this.padHeld.has(a) || this.keys[a].some((k) => this.down.has(k)); }
  /** HUD 上点击掉落名牌等 */
  requestInteract(i: Intent['interact']): void { this.click = i; }
  rumble(strong: number, weak: number, ms: number): void { if (!this.vibration || this.device !== 'pad') return; const p = navigator.getGamepads?.().find(Boolean) as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | undefined; void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch(() => {}); }
  /** 每帧轮询手柄 */
  poll(dt: number): void {
    const p = navigator.getGamepads?.().find(Boolean); if (!p) { this.padHeld.clear(); this.stick.x = this.stick.z = this.stick.rx = this.stick.rz = 0; return; } const dz = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const k = Math.min(1, (l - 0.18) / 0.72) / l; return [x * k, y * k]; }; [this.stick.x, this.stick.z] = dz(p.axes[0] ?? 0, p.axes[1] ?? 0); [this.stick.rx, this.stick.rz] = dz(p.axes[2] ?? 0, p.axes[3] ?? 0);
    const b = p.buttons.map((q) => q.pressed || q.value > 0.4); if (b.some(Boolean) || Math.hypot(this.stick.x, this.stick.z) > 0.3) this.dev('pad'); const edge = (i: number): boolean => !!b[i] && !this.padPrev[i];
    if (this.blocked && this.onPadUi) { const n = this.onPadUi; if (edge(0)) n('ok'); if (edge(1)) n('back'); if (edge(2)) n('alt'); if (edge(4)) n('tabL'); if (edge(5)) n('tabR'); this.navT -= dt; const sx = this.stick.x, sz = this.stick.z; const d = b[12] || sz < -0.6 ? 'up' : b[13] || sz > 0.6 ? 'down' : b[14] || sx < -0.6 ? 'left' : b[15] || sx > 0.6 ? 'right' : null; if (!d) this.navT = 0; else if (this.navT <= 0) { n(d); this.navT = 0.17; } if (edge(9)) this.onAction('menu'); this.padHeld.clear(); }
    else for (const [a, i] of Object.entries(this.pad) as [Action, number][]) { if (edge(i)) this.fire(a); if (b[i]) this.padHeld.add(a); else this.padHeld.delete(a); }
    this.padPrev = b;
  }
  /** 取走本 tick 意图；px/pz 主角位置与朝向，nearInteract 手柄 A 键优先交互。 */
  take(px: number, pz: number, facing: number, near: boolean): Intent {
    const it = emptyIntent(); if (this.blocked) { this.pressed.clear(); this.lmbEdge = false; this.click = null; it.aimX = px + Math.sin(facing) * 3; it.aimZ = pz + Math.cos(facing) * 3; return it; } const P = this.pressed; SLOT.forEach((a, i) => { it.held[i] = this.held(a); it.pressed[i] = P.has(a); }); it.potion = P.has('potion'); it.stand = this.held('stand'); it.dodge = P.has('dodge'); if (P.has('interact')) it.interact = { kind: 'near', id: 0 };
    if (this.device === 'pad') { it.assist = true; it.moveX = it.stand ? 0 : this.stick.x; it.moveZ = it.stand ? 0 : this.stick.z; const r = Math.hypot(this.stick.rx, this.stick.rz) > 0.25, m = Math.hypot(this.stick.x, this.stick.z) > 0.15; const ax = r ? this.stick.rx : m ? this.stick.x : Math.sin(facing), az = r ? this.stick.rz : m ? this.stick.z : Math.cos(facing), l = Math.hypot(ax, az) || 1; it.aimX = px + (ax / l) * 7; it.aimZ = pz + (az / l) * 7; if (it.dodge && near) { it.dodge = false; it.interact = { kind: 'near', id: 0 }; } }
    else { it.aimX = this.aim.x; it.aimZ = this.aim.z; it.hover = this.aim.hover; if (this.wasd) { it.moveX = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); it.moveZ = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0); const l = Math.hypot(it.moveX, it.moveZ); if (l > 1) { it.moveX /= l; it.moveZ /= l; } it.held[0] ||= this.lmb; it.pressed[0] ||= this.lmbEdge; } else { it.smart = this.lmb; it.smartPressed = this.lmbEdge; } if (this.lmbEdge && !this.wasd && !it.stand && this.object && !this.click) this.click = this.object; if (this.click) { it.interact = this.click; if (!this.wasd) { it.smart = true; it.smartPressed = true; } } }
    P.clear(); this.lmbEdge = false; this.click = null; return it;
  }
}
