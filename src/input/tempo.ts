/**
 * 连按还是停下来想过了？只看确认键（手柄 A、回车、空格、交谈键、点界面）两下之间歇了多久：满 1 秒才算停过手。
 * 按帧累计，一帧至多算 50 毫秒：画面顿住的那一下收不到按键，不能当成玩家停了手。
 * 用在两处：一路按 A 跳话的人不会顺手开铺；说着话弹出来的面板，停手前按的确认不执行。
 */
export class Tempo {
  static readonly REST = 1; private quiet = 99; private gap = 99; private story = false; private moved = false; private fresh = '';
  /** 每帧一次（秒） */
  tick(dt: number): void { this.quiet += Math.min(dt, 0.05); }
  /** 每按一下确认都记，不论界面还是场上 */
  press(): void { this.gap = this.quiet; this.quiet = 0; if (this.gap >= Tempo.REST) this.story = false; }
  /** 眼下这一下是停手之后按的（或者根本没按，鼠标点的场上） */
  private get rested(): boolean { return this.gap >= Tempo.REST || this.quiet >= Tempo.REST; }
  begin(): void { this.moved = false; } /** 任务动了 */ quest(): void { this.moved = true; } /** 过场放完 */ film(): void { this.story = true; }
  /** 对白说完：能不能顺手开铺。推进了任务、或从任务对白和过场一路按过来的，不开 */
  end(id: string): boolean { if (this.moved) this.story = true; if (this.story) return false; this.fresh = id; return true; }
  /** 玩家来问：能不能开。停过手的直接开，不加等待；还在连按的，刚看完任务或过场就不开，平时开了也先不认确认 */
  ask(id: string): boolean { if (this.rested) { this.story = false; this.fresh = ''; return true; } if (this.story) return false; this.fresh = id; return true; }
  /** 面板 id 上按了确认：放不放行 */
  pass(id: string): boolean { if (id !== this.fresh) return true; if (this.gap < Tempo.REST) return false; this.fresh = ''; return true; }
  /** 面板 id 还在等停手：按钮先暗着 */
  waiting(id: string): boolean { return id === this.fresh && this.quiet < Tempo.REST; }
}
