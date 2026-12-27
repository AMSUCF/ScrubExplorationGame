import { stage } from '../three/stage';
import { pair } from '../three/gesture';
import { PlayView, targetKey } from '../three/play';
// Shared play loop for the outdoor scrub and the pod interior: tap-to-go, tap-to-act radial menus,
// keyboard support, wordless feedback, and saving. Subclasses describe their space and objects.
import Phaser from 'phaser';
import { BATTERY_DRIVE_DRAIN, REACH, TILE } from '../config';
import { tileCenter, zoneAtPx } from '../data/map';
import { audio } from '../audio';
import { playActionSound } from '../audio/actions';
import { Robot, floatIcon } from '../entities/Robot';
import { services } from '../services';
import { ICON } from '../data/icons';
import { Action, ActionResult, Minigame, Target, getActions, performAction, result, withCredit } from '../systems/actions';
import { CareEvent } from '../systems/progress';
import { logGuests, planBurrow } from '../systems/minigames/burrowScope';
import { digOut } from '../systems/minigames/rhizome';
import { recordPortrait } from '../systems/minigames/portrait';
import { bagContents, finishSort } from '../systems/minigames/sorting';
import { frostThisWinter, WEATHER } from '../systems/weather';
import { showBurrowScope } from '../ui/minigames/burrowScope';
import { showFireLine } from '../ui/minigames/fireLine';
import { showPortrait } from '../ui/minigames/portrait';
import { showRhizomeDig } from '../ui/minigames/rhizome';
import { showSorting } from '../ui/minigames/sorting';
import { drain } from '../systems/battery';
import { Grid, Tile, findPath } from '../systems/pathfind';
import { clearSave, saveGame } from '../systems/save';
import { GameState, isAnimal, newGame } from '../systems/state';
import { vineHost } from '../data/visuals';
import { showVineCare } from '../ui/vineCare';
import { targetInfo } from '../ui/targetInfo';
import { keyVector, setKeyHandlers } from '../ui/input';
import { chooseBeginning, isOverlayOpen, showBoard, showDiscovery, showFieldGuide, showLevelUp, showMenu, showMonitor } from '../ui/overlays';
import { RadialMenu } from '../ui/radial';
import { Pointer, noteTutorial, tutorialActive } from '../systems/tutorial';
import { TutorialPointer } from './tutorialPointer';

export interface Interactable {
  target: Target;
  x: number;
  y: number;
  /** Tap radius in world px. */
  r: number;
  /** How close the robot's feet must be to use it. */
  reach?: number;
  /** Art bounds can extend well above a small walkable trunk footprint. */
  bounds?: { x: number; y: number; w: number; h: number };
}

const TAP_SLOP = 8;
const DRAG_START = 14;
/** Small things (an anole, a can) still get a finger-sized touch target, in world px. */
const MIN_HIT = 28;

function touchBox(b: { x: number; y: number; w: number; h: number }) {
  const w = Math.max(b.w, MIN_HIT), h = Math.max(b.h, MIN_HIT);
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}

export abstract class PlayScene extends Phaser.Scene {
  protected state!: GameState;
  protected view?: PlayView;
  protected robot!: Robot;
  protected menu!: RadialMenu;
  protected menuTarget: Interactable | null = null;
  protected busy = false;
  protected sparkles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hoverRing!: Phaser.GameObjects.Graphics;
  private hovered: Interactable | null = null;
  private saveTimer: number | null = null;
  private nextHudUpdate = 0;
  private fingers = new Map<number, { x: number; y: number }>();
  private pinching = false;
  protected down: { x: number; y: number; steering: boolean } | null = null;
  private tutorHand?: TutorialPointer;
  private moveFrom = { x: 0, y: 0 };
  private handCache: { key: string; at: number; it: Interactable | null } = { key: '', at: 0, it: null };

  // --- what subclasses provide -------------------------------------------------------------
  protected abstract grid(): Grid;
  protected abstract interactables(): Interactable[];
  /** Re-sync sprites with state after something changed. */
  protected abstract refreshViews(): void;
  protected abstract robotSpeed(): number;
  /** The tile the robot would plant on. */
  protected abstract plantSpot(): Tile | null;
  /** Scene-specific results: entering/exiting the pod, sleeping. Return true if handled. */
  protected abstract handleTransition(res: ActionResult): boolean;

  // --- setup -------------------------------------------------------------------------------
  protected setupPlay(): void {
    this.nextHudUpdate = 0;
    if (this.view) {
      this.cameras.main.setAlpha(0);
      this.view.robot = this.robot;
      this.events.once('shutdown', () => { this.view = undefined; });
    } else if (stage) stage.display();
    this.menu = new RadialMenu(services.hud!.layer);
    this.hoverRing = this.add.graphics().setDepth(0.6);
    this.sparkles = this.add.particles(0, 0, 'sparkle', {
      speed: { min: 30, max: 90 },
      lifespan: 650,
      scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 },
      gravityY: -40,
      emitting: false,
    });
    this.sparkles.setDepth(100000);
    this.tutorHand = this.view ? undefined : new TutorialPointer(this);
    this.moveFrom = { x: this.robot.x, y: this.robot.y };
    this.handCache = { key: '', at: 0, it: null };

    const cancelTouch = () => {
      if (this.down?.steering) this.robot.stop();
      this.down = null;
      this.fingers.clear();
      this.pinching = false;
    };
    cancelTouch();
    window.addEventListener('blur', cancelTouch);
    document.addEventListener('visibilitychange', cancelTouch);
    this.events.once('shutdown', () => {
      window.removeEventListener('blur', cancelTouch);
      document.removeEventListener('visibilitychange', cancelTouch);
    });
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);
    this.input.on('pointerupoutside', this.onPointerUp, this);

    setKeyHandlers({
      interact: () => this.keyInteract(),
      choose: (i) => this.menu.open && this.menu.pick(i),
      cancel: () => services.hud?.controlsHidden ? services.hud.hideControls(false) : this.closeMenu(),
      toggleControls: () => {
        if (this.busy) return;
        this.closeMenu();
        services.hud?.hideControls(!services.hud.controlsHidden);
      },
      guide: () => void this.openGuide(),
    });

    const save = () => this.saveNow();
    document.addEventListener('visibilitychange', save);
    window.addEventListener('pagehide', save);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', save);
      window.removeEventListener('pagehide', save);
      this.menu.hide();
      this.menu.destroy();
      setKeyHandlers(null);
      // Scenes are reused: forget the pending save too, or saveSoon() would wait on it forever.
      // (Transitions save straight away, and the next scene saves as it opens.)
      if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    });
    services.hud?.setVisible(true);
  }

  // --- pointer -----------------------------------------------------------------------------

  private hitTest(wx: number, wy: number): Interactable | 'robot' | null {
    const robotD = Math.hypot(wx - this.robot.x, wy - (this.robot.y - 4));
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables()) {
      const b = it.bounds && touchBox(it.bounds);
      const d = b ? Math.hypot((wx - b.x - b.w / 2) / (b.w / 2), (wy - b.y - b.h / 2) / (b.h / 2)) : Math.hypot(wx - it.x, wy - it.y) / (it.r + TAP_SLOP);
      const inside = b ? wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h : d < 1;
      if (inside && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    if (robotD < 18) {
      // The robot wins, unless it is only standing beside the thing tapped: a tap nearer that
      // thing's middle than the robot's means the thing (the robot often parks right next to it).
      const c = best?.bounds ? { x: best.bounds.x + best.bounds.w / 2, y: best.bounds.y + best.bounds.h / 2 } : best;
      if (!c || Math.hypot(wx - c.x, wy - c.y) >= robotD) return 'robot';
    }
    return best;
  }

  private pointerHit(p: Phaser.Input.Pointer) {
    if (!this.view) return { landmark: undefined, point: { x: p.worldX, y: p.worldY }, hit: this.hitTest(p.worldX, p.worldY) };
    const dpr = this.registry.get('dpr') as number;
    const x = p.x / dpr, y = p.y / dpr;
    const id = this.view.pick(x, y, p.wasTouch);
    const hit = id === 'robot' ? 'robot' as const : id && this.interactables().find((it) => targetKey(it.target) === id);
    return { point: this.view.ground(x, y), hit, landmark: id && this.view.landmarks.get(id) };
  }

  protected visit(it: Interactable): void {
    if (this.busy || isOverlayOpen()) return;
    this.openMenu(it);
    this.approach(it);
  }

  private onPointerDown(p: Phaser.Input.Pointer): void {
    if (this.busy || isOverlayOpen()) return;
    if (p.rightButtonDown()) return;
    // When a reading panel has been enlarged, let the browser finish a
    // pan or pinch even if the panel closes over the play surface. A tap
    // still generates its ordinary compatibility mouse click in that mode.
    if (p.wasTouch && document.documentElement.classList.contains('page-zoom')) return;
    if (this.view?.canOrbit && p.wasTouch) {
      // Commit a touch tap on release. The second finger of a camera gesture
      // must not leave a walk path or an action menu from the first finger.
      this.fingers.set(p.id, { x: p.x, y: p.y });
      if (this.fingers.size > 1) {
        this.pinching = true;
        if (this.down?.steering) this.robot.stop();
        this.down = null;
      } else this.down = { x: p.x, y: p.y, steering: false };
      return;
    }
    this.tap(p);
  }

  private tap(p: Phaser.Input.Pointer) {
    const { hit, point, landmark } = this.pointerHit(p);
    if (landmark) {
      this.closeMenu();
      landmark();
      return;
    }
    if (hit === 'robot') {
      this.openMenu(this.selfInteractable());
      return;
    }
    if (hit) {
      this.visit(hit);
      return;
    }
    this.closeMenu();
    if (!point) return;
    this.down = { x: p.x, y: p.y, steering: false };
    this.walkToPoint(point.x, point.y);
    audio.sfx('tap', { vol: 0.6 });
    if (this.view) this.view.ping(point.x, point.y);
    else this.tapMarker(point.x, point.y);
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    if (this.busy || isOverlayOpen()) { this.down = null; return; }
    const prev = this.fingers.get(p.id);
    if (prev && this.pinching) {
      const next = { x: p.x, y: p.y };
      const other = [...this.fingers.values()].find(f => f !== prev);
      if (other && this.view) {
        const a = pair(prev, other), b = pair(next, other);
        this.view.orbit(b.x - a.x, a.span / b.span);
      }
      this.fingers.set(p.id, next);
      return;
    }
    // A second finger can join partway through a drive. Its first pinch
    // must start where the steering finger is now, not at its touch-down.
    if (prev) { prev.x = p.x; prev.y = p.y; }
    if (this.down && p.isDown) {
      if (!this.down.steering && Math.hypot(p.x - this.down.x, p.y - this.down.y) > DRAG_START) {
        this.down.steering = true;
        this.closeMenu();
      }
      if (this.down.steering) {
        // Steering needs a point on the ground. Skip hit testing every
        // plant, critter and station on every raw pointer move.
        const point = this.view ? this.view.ground(p.x, p.y) : { x: p.worldX, y: p.worldY };
        if (point) this.robot.steer(point.x, point.y);
      }
      return;
    }
    // Mouse hover highlight (desktop).
    if (p.wasTouch || isOverlayOpen()) return;
    const { hit, landmark } = this.pointerHit(p);
    this.hovered = hit && hit !== 'robot' ? hit : null;
    this.game.canvas.style.cursor = hit || landmark ? 'pointer' : 'default';
  }

  private onPointerUp(p: Phaser.Input.Pointer): void {
    if (this.fingers.delete(p.id)) {
      if (this.pinching) {
        if (!this.fingers.size) this.pinching = false;
        return;
      }
      if (this.down && !this.down.steering && !p.wasCanceled && !this.busy && !isOverlayOpen()) this.tap(p);
    }
    if (this.down?.steering) this.robot.stop();
    this.down = null;
  }

  private tapMarker(x: number, y: number): void {
    const g = this.add.graphics().setDepth(0.7);
    g.lineStyle(2, 0xfffaf0, 0.9);
    g.strokeCircle(0, 0, 8);
    g.setPosition(x, y);
    this.tweens.add({ targets: g, scale: 1.8, alpha: 0, duration: 380, onComplete: () => g.destroy() });
  }

  // --- movement ----------------------------------------------------------------------------

  private toTile(x: number, y: number): Tile {
    return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
  }

  private center(t: Tile): { x: number; y: number } {
    return { x: t.tx * TILE + TILE / 2, y: t.ty * TILE + TILE / 2 };
  }

  /** Path the robot's feet to within `reach` of a point, then run `then`. */
  protected walkNear(x: number, y: number, reach: number, then?: () => void): void {
    const feet = this.robot.feet;
    if (Math.hypot(feet.x - x, feet.y - y) <= reach) {
      this.robot.stop();
      then?.();
      return;
    }
    const grid = this.grid();
    const start = this.toTile(feet.x, feet.y);
    const path = findPath(
      grid,
      start,
      (t) => {
        const c = this.center(t);
        return Math.hypot(c.x - x, c.y - y) <= reach;
      },
      this.toTile(x, y),
    );
    if (!path) {
      this.robot.emote('❓');
      return;
    }
    // Pathfinding tests tile centers. At the far edge of a goal tile the robot
    // can still be out of reach, so finish that last short roll before acting.
    if (path.length === 0) path.push(start);
    this.robot.walk(path.map((t) => this.center(t)), then);
  }

  private walkToPoint(x: number, y: number): void {
    const grid = this.grid();
    const goal = this.toTile(x, y);
    if (goal.tx < 0 || goal.ty < 0 || goal.tx >= grid.w || goal.ty >= grid.h) return;
    const feet = this.robot.feet;
    const path = findPath(grid, this.toTile(feet.x, feet.y), (t) => Math.abs(t.tx - goal.tx) <= (grid.blocked(goal.tx, goal.ty) ? 1 : 0) && Math.abs(t.ty - goal.ty) <= (grid.blocked(goal.tx, goal.ty) ? 1 : 0), goal);
    if (!path) return;
    const points = path.map((t) => this.center(t));
    // Finish exactly where tapped when that spot is walkable.
    if (!grid.blocked(goal.tx, goal.ty)) {
      if (points.length > 0) points[points.length - 1] = { x, y };
      else points.push({ x, y });
    }
    this.robot.walk(points);
  }

  private approach(it: Interactable, then?: () => void): void {
    if (it.target.type === 'self') {
      then?.();
      return;
    }
    this.walkNear(it.x, it.y, (it.reach ?? REACH) - 6, then);
  }

  private inReach(it: Interactable): boolean {
    if (it.target.type === 'self') return true;
    const feet = this.robot.feet;
    return Math.hypot(feet.x - it.x, feet.y - it.y) <= (it.reach ?? REACH);
  }

  // --- menu --------------------------------------------------------------------------------

  protected selfInteractable(): Interactable {
    return { target: { type: 'self', spot: this.plantSpot() }, x: this.robot.x, y: this.robot.y - 6, r: 18 };
  }

  protected openMenu(it: Interactable): void {
    const actions = getActions(this.state, it.target);
    if (actions.length === 0) {
      this.closeMenu();
      this.approach(it);
      return;
    }
    services.hud?.hideControls(false);
    this.menuTarget = it;
    this.hovered = null;
    this.menu.show(actions, (a) => this.choose(a), targetInfo(this.state, it.target), () => this.closeMenu());
    this.view?.highlight(it.target, this.menu.inset);
    audio.sfx('open');
  }

  protected closeMenu(): void {
    this.menuTarget = null;
    this.view?.highlight();
    this.menu.hide();
  }

  /** Live interactable for the current menu target (animals move; entities may be gone). */
  protected liveMenuTarget(): Interactable | null {
    const mt = this.menuTarget;
    if (!mt) return null;
    if (mt.target.type === 'self') return this.selfInteractable();
    if (mt.target.type === 'entity') {
      const e = mt.target.entity;
      if (!this.state.entities.includes(e)) return null;
      return isAnimal(e) ? { ...mt, x: e.x, y: e.y - 6 } : mt;
    }
    if (mt.target.type === 'fire') {
      const { tx, ty } = mt.target;
      return this.state.fires.some(f => f.tx === tx && f.ty === ty) ? mt : null;
    }
    return mt;
  }

  private choose(a: Action): void {
    if (this.busy || isOverlayOpen()) return;
    const it = this.liveMenuTarget();
    if (!it) return this.closeMenu();
    const instant = a.verb === 'info' || a.verb === 'goHome' || a.verb === 'board' || a.verb === 'monitor' || a.verb === 'watchFire';
    if (instant || this.inReach(it)) {
      void this.perform(a, it);
    } else {
      this.approach(it, () => {
        const live = this.liveMenuTarget();
        if (live && this.inReach(live)) void this.perform(a, live);
      });
    }
  }

  private keyInteract(): void {
    if (this.busy || isOverlayOpen()) return;
    if (this.menu.open) return this.closeMenu();
    const feet = this.robot.feet;
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables()) {
      const d = Math.hypot(feet.x - it.x, feet.y - it.y);
      if (d <= (it.reach ?? REACH) && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    this.openMenu(best ?? this.selfInteractable());
  }

  // --- doing -------------------------------------------------------------------------------

  protected async perform(a: Action, it: Interactable): Promise<void> {
    // Re-resolve the action against current state (things may have changed while walking).
    const fresh = getActions(this.state, it.target).find((x) => x.verb === a.verb && x.param === a.param);
    if (!fresh) return;
    if (a.verb === 'goHome') {
      this.closeMenu();
      this.goHome();
      return;
    }
    if (!fresh.enabled) return;
    const vine = a.verb === 'rescue'
      ? this.state.entities.find(e => e.kind === 'invasivePlant' && e.species === 'airpotato' && String(e.id) === a.param)
      : it.target.type === 'entity' && it.target.entity.kind === 'invasivePlant' && it.target.entity.species === 'airpotato' && a.verb === 'remove' ? it.target.entity : undefined;
    if (vine?.kind === 'invasivePlant') {
      this.busy = true; this.robot.stop(); this.down = null; this.menu.hide();
      let complete = false;
      const frost = this.state.weather.kind === 'cold' || frostThisWinter(this.state.seed, this.state.day);
      try {
        complete = await showVineCare(vine, vineHost(this.state, vine), () => this.saveNow(), this.state.day, frost);
      }
      finally { this.busy = false; }
      if (!complete) { this.refreshViews(); this.openMenu(it); return; }
    } else if (a.verb === 'remove') {
      this.busy = true; this.robot.stop();
      const name = targetInfo(this.state, it.target).name;
      const duration = it.target.type === 'entity' && it.target.entity.kind === 'hazard' && it.target.entity.hp === 1 ? 260 : 410;
      services.hud?.setWork(`${a.icon} ${a.label} · ${name}`, duration);
      await new Promise<void>(resolve => this.time.delayedCall(duration, () => resolve()));
      services.hud?.setWork(null);
      this.busy = false;
    }
    const hpBefore = it.target.type === 'entity' && 'hp' in it.target.entity ? it.target.entity.hp : 0;
    const res = performAction(this.state, fresh);
    playActionSound(fresh, res, hpBefore);
    this.feedback(res);
    if (!res.ok) return;
    noteTutorial(this.state, fresh.verb);
    if (vine) noteTutorial(this.state, 'vine');
    if (this.handleTransition(res)) {
      this.closeMenu();
      this.saveSoon();
      return;
    }
    this.refreshViews();
    this.saveSoon();
    await this.celebrate(res);
    if (res.play) {
      await this.runMinigame(res.play, fresh);
      return;
    }

    if (res.scanned) {
      services.unseenGuide++;
      await showDiscovery(res.scanned);
    }
    if (res.open === 'guide') await showFieldGuide(this.state, res.guideId);
    if (res.open === 'monitor' || res.open === 'board') {
      // Finished reading the wall display? Return to the whole pod so
      // the next station and its shortcut are both in reach.
      this.closeMenu();
      await (res.open === 'monitor' ? showMonitor(this.state) : showBoard(this.state));
      return;
    }

    // A planted spot is now occupied. Let the player see what grew and move on.
    if (res.ok && a.verb === 'plant') return this.closeMenu();

    // Keep the menu up for repeat taps (e.g. cutting pepper ×3) while there's still something to do.
    const live = this.liveMenuTarget();
    if (live && this.menuTarget) {
      const next = getActions(this.state, live.target);
      if (next.length && next.some((n) => n.enabled)) {
        this.menu.show(next, (action) => this.choose(action), targetInfo(this.state, live.target), () => this.closeMenu());
      }
      else this.closeMenu();
    } else {
      this.closeMenu();
    }
  }

  /** Overridden outdoors: drive back to the pod. */
  protected goHome(): void {}

  /** Play a close-up activity, then apply its outcome to the world. */
  protected async runMinigame(kind: Minigame, a: Action): Promise<void> {
    this.busy = true;
    this.robot.stop();
    this.down = null;
    this.menu.hide();
    const s = this.state;
    const t = a.target;
    const e = t.type === 'entity' ? t.entity : null;
    let out: ActionResult | null = null;
    try {
      switch (kind) {
        case 'photo': {
          if (e?.kind !== 'nativeAnimal') break;
          const shot = await showPortrait(e.species, e.id);
          const rec = recordPortrait(s, e.species, shot.stars, shot.print);
          out = result({ fx: shot.stars ? 'sparkle' : 'none', at: { x: e.x, y: e.y - 10 }, mood: shot.stars >= 2 ? 'love' : 'happy', gains: rec.reward ? [{ icon: ICON.parts, n: rec.reward }] : [] });
          out.note = shot.stars === 0 ? undefined : rec.improved ? `A ${shot.stars}-star portrait, pinned to your corkboard.` : `Nice shot! Your best is still ${rec.best} stars.`;
          withCredit(out, s, [['photo', shot.stars >= 2 ? 1 : 0, shot.stars * 3]]);
          break;
        }
        case 'dig': {
          if (e?.kind !== 'invasivePlant') break;
          const dig = await showRhizomeDig(e.id * 7919 + s.day);
          const { removed, rescued } = digOut(s, e, dig.complete);
          out = result({ fx: 'pop', at: tileCenter(e.tx, e.ty), rescued, mood: dig.complete ? 'proud' : 'happy', note: dig.complete ? `Roots and all! ${removed} clump${removed === 1 ? '' : 's'} lifted for good.` : 'Clump lifted. A few runners stayed behind.' });
          const events: [CareEvent, number?, number?][] = [['dig', 1, 4 + dig.stars * 3], ['clear', removed]];
          if (rescued.length) events.push(['rescue', rescued.length]);
          withCredit(out, s, events);
          break;
        }
        case 'scope': {
          if (e?.kind !== 'burrow') break;
          const { seen } = await showBurrowScope(planBurrow(s, e));
          const { fresh, parts } = logGuests(s, seen);
          services.unseenGuide += fresh.length;
          out = result({ fx: 'sparkle', mood: fresh.length ? 'surprise' : 'happy', gains: parts ? [{ icon: ICON.parts, n: parts }] : [], note: fresh.length ? `New in your field guide: ${fresh.length} burrow neighbor${fresh.length === 1 ? '' : 's'}!` : seen.length ? 'Everyone is snug and safe down there.' : undefined });
          withCredit(out, s, [['scope', 1, 4 + seen.length * 2]]);
          break;
        }
        case 'sort': {
          const placed = await showSorting(bagContents(s));
          const sorted = finishSort(s, placed);
          out = result({ fx: 'sparkle', mood: 'proud', gains: [{ icon: ICON.parts, n: sorted.parts }], note: sorted.bonus ? `Careful sorting: +${sorted.bonus} bonus part${sorted.bonus === 1 ? '' : 's'}.` : undefined });
          withCredit(out, s, [['sort', 1, sorted.correct], ['recycle', sorted.total]]);
          break;
        }
        case 'fireLine': {
          if (t.type !== 'fire') break;
          const line = await showFireLine(s, { tx: t.tx, ty: t.ty });
          if (line.contained) {
            s.fireToday.contained++;
            s.stats.contained = (s.stats.contained ?? 0) + 1;
            out = result({ mood: 'proud', note: line.lost ? `Fire contained. ${line.lost} young plant${line.lost === 1 ? ' was' : 's were'} lost.` : 'Fire contained, and every native in reach is safe.' });
            withCredit(out, s, [['contain', 1, 6 + line.stars * 3]]);
          } else {
            out = result({ mood: 'surprise', note: 'The fire is still moving. Let it run, or try again from another side.' });
          }
          break;
        }
      }
    } finally {
      this.busy = false;
    }
    if (!out) return;
    this.feedback(out);
    this.refreshViews();
    this.saveSoon();
    await this.celebrate(out);
    const live = this.liveMenuTarget();
    if (!live) this.closeMenu();
    else this.openMenu(live);
  }

  /** Goals finished, care points, and new levels. */
  protected async celebrate(res: ActionResult): Promise<void> {
    if (res.xp && res.xp > 0) {
      this.time.delayedCall(res.gains.length * 180 + 120, () => floatIcon(this, this.robot.x + 4, this.robot.y - 34, `+${res.xp}${ICON.level}`));
    }
    const done = res.tasks ?? [];
    if (done.length) {
      audio.sfx('task', { delay: 0.2 });
      const goals = done.map((t) => `${t.label} (+${t.reward} ${t.reward === 1 ? 'part' : 'parts'})`).join(' · ');
      services.hud?.toast(res.allDone ? `All of today’s goals done! ${goals} · +2 bonus parts` : `Goal complete! ${goals}`);
    }
    if (res.levelUps?.length) await showLevelUp(res.levelUps);
  }

  protected feedback(res: ActionResult): void {
    if (res.note) services.hud?.toast(res.note);
    if (res.mood) this.robot.emote(res.mood);
    const at = res.at ?? { x: this.robot.x, y: this.robot.y - 10 };
    res.gains.forEach((g, i) => {
      this.time.delayedCall(i * 180, () => {
        floatIcon(this, at.x - 6, at.y - 16, `+${g.n}${g.icon}`, g.tex);
        audio.sfx('gain', { vol: 0.7 });
      });
    });
    if (this.view && res.fx !== 'none') this.view.ping(at.x, at.y);
    if (!this.view) switch (res.fx) {
      case 'hit':
        this.sparkles.explode(3, at.x, at.y);
        this.cameras.main.shake(60, 0.002);
        break;
      case 'pop':
      case 'capture':
        this.sparkles.explode(10, at.x, at.y);
        break;
      case 'sparkle':
        this.sparkles.explode(14, at.x, at.y - 6);
        break;
      case 'scan': {
        const ring = this.add.image(at.x, at.y, 'ring').setScale(0.2).setDepth(100001);
        this.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
        break;
      }
      case 'none':
        break;
    }
    if (res.rescued.length) audio.sfx('rescue', { delay: 0.25 });
    for (const r of res.rescued) {
      const c = { x: r.tx * TILE + 16, y: r.ty * TILE + 10 };
      this.time.delayedCall(250, () => {
        this.sparkles.explode(18, c.x, c.y);
        floatIcon(this, c.x - 6, c.y - 20, '💚');
      });
    }
  }

  async openPause(): Promise<void> {
    if (isOverlayOpen() || this.busy) return;
    this.closeMenu();
    const action = await showMenu(this.state);
    if (action !== 'new') {
      if (action === 'hide') services.hud?.hideControls(true);
      this.saveSoon();
      return;
    }
    const tutorial = await chooseBeginning();
    if (tutorial === null) return;
    clearSave();
    services.hud?.resetForNewGame();
    services.unseenGuide = 0;
    this.scene.start('Intro', { state: newGame(undefined, { tutorial }) });
  }

  /** Something the tutorial listens for happened outside the action tray (the Today list, the monitor…). */
  tutorialMoment(moment: string): void {
    noteTutorial(this.state, moment);
    this.saveSoon();
  }

  async openGuide(): Promise<void> {
    if (isOverlayOpen() || this.busy) return;
    this.tutorialMoment('guide');
    services.unseenGuide = 0;
    this.closeMenu();
    await showFieldGuide(this.state);
  }

  // --- saving ------------------------------------------------------------------------------

  protected saveSoon(): void {
    if (this.saveTimer !== null) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 800);
  }

  protected abstract recordPosition(): void;

  protected saveNow(): void {
    if (!this.robot) return;
    this.recordPosition();
    saveGame(this.state);
  }

  // --- tutorial ----------------------------------------------------------------------------

  /** Keep the coach up to date and move its hand to whatever it points at. */
  private syncCoach(delta: number): void {
    const coach = services.coach;
    if (!coach) return;
    const outside = this.state.location === 'outside';
    if (outside && this.state.tutorial && !this.state.tutorial.did.move && Math.hypot(this.robot.x - this.moveFrom.x, this.robot.y - this.moveFrom.y) > 56) {
      noteTutorial(this.state, 'move');
    }
    const hidden = services.hud?.controlsHidden;
    const { pointer, changed } = coach.sync(this.state, { overlay: isOverlayOpen() || !!hidden, robot: outside ? { x: this.robot.x, y: this.robot.y } : undefined });
    if (changed) this.saveSoon();
    const show = pointer && !hidden && !this.busy && !(this.menu.open && this.isMenuTarget(pointer));
    if (this.view) {
      const it = show && pointer.kind !== 'point' && pointer.kind !== 'self' ? this.pointerTarget(pointer) : null;
      const target = !show ? null : pointer.kind === 'point' ? pointer : pointer.kind === 'self' ? 'robot' : it && targetKey(it.target);
      const active = tutorialActive(this.state);
      this.view.guideTo(target, active, coach.topInset(), active ? coach.coverHeight() : 0, () => {
        if (!pointer || this.busy || isOverlayOpen()) return;
        if (pointer.kind === 'point') {
          this.closeMenu();
          this.walkToPoint(pointer.x, pointer.y);
          this.view?.ping(pointer.x, pointer.y);
          audio.sfx('tap', { vol: 0.6 });
        } else if (pointer.kind === 'self') this.openMenu(this.selfInteractable());
        else if (it) this.visit(it);
      });
      return;
    }
    if (outside) {
      // While the coach covers the top of the view, the camera eases up so the robot sits a little
      // lower and more of the scrub ahead stays in sight.
      const cam = this.cameras.main;
      const dpr = (this.registry.get('dpr') as number) ?? 1;
      const want = (coach.coverHeight() / 2) * (dpr / cam.zoom);
      const cur = cam.followOffset.y;
      if (Math.abs(want - cur) > 0.5) cam.setFollowOffset(0, cur + (want - cur) * Math.min(1, delta / 350));
    }
    // Once the tray for that very thing is open, its glowing button takes over from the hand.
    const spot = show ? this.pointerSpot(pointer) : null;
    this.tutorHand?.update(spot, spot ? coach.topInset() : 0, delta);
  }

  /** The interactable a pointer means (re-found a few times a second; animals keep their live spot). */
  private pointerTarget(p: Pointer): Interactable | null {
    const key = JSON.stringify(p);
    const now = this.time.now;
    if (key !== this.handCache.key || now - this.handCache.at > 200) {
      const it = this.interactables().find((i) => {
        const t = i.target;
        switch (p.kind) {
          case 'entity': return t.type === 'entity' && t.entity.id === p.id;
          case 'station': return t.type === 'station' && t.station.kind === p.station;
          case 'home': return t.type === 'home' && t.item.kind === p.item && (p.index === undefined || t.item.index === p.index);
          case 'fire': return t.type === 'fire' && t.tx === p.tx && t.ty === p.ty;
          default: return false;
        }
      }) ?? null;
      this.handCache = { key, at: now, it };
    }
    return this.handCache.it;
  }

  private pointerSpot(p: Pointer): { x: number; y: number } | null {
    if (p.kind === 'self') return { x: this.robot.x, y: this.robot.y - 8 };
    if (p.kind === 'point') return p;
    const it = this.pointerTarget(p);
    if (!it) return null;
    const b = it.bounds;
    const e = it.target.type === 'entity' ? it.target.entity : null;
    if (e && isAnimal(e)) {
      // Animals wander: keep the hand on the middle of their box, wherever they are now.
      const dy = b ? b.y + b.h / 2 - (it.y + 6) : -6;
      return { x: e.x, y: e.y + dy };
    }
    return b ? { x: b.x + b.w / 2, y: b.y + b.h * 0.6 } : { x: it.x, y: it.y - 4 };
  }

  private isMenuTarget(p: Pointer): boolean {
    const t = this.menuTarget?.target;
    if (!t) return false;
    if (p.kind === 'self') return t.type === 'self';
    const it = p.kind === 'point' ? null : this.pointerTarget(p);
    if (!it) return false;
    const a = it.target;
    if (a.type === 'entity' && t.type === 'entity') return a.entity.id === t.entity.id;
    if (a.type === 'station' && t.type === 'station') return a.station.kind === t.station.kind;
    if (a.type === 'home' && t.type === 'home') return a.item.kind === t.item.kind && a.item.index === t.item.index;
    if (a.type === 'fire' && t.type === 'fire') return a.tx === t.tx && a.ty === t.ty;
    return false;
  }

  // --- frame -------------------------------------------------------------------------------

  protected updatePlay(delta: number): void {
    this.syncCoach(delta);
    if (isOverlayOpen()) { this.down = null; this.robot.stop(); audio.motor(0); return; }
    const dt = Math.min(delta, 100);
    const keys = this.busy ? { x: 0, y: 0 } : keyVector();
    const mag = this.robot.update(dt, this.view?.movement(keys) ?? keys, this.robotSpeed(), !!this.state.crate);
    audio.motor(mag);
    // Hot days drain the battery faster outdoors.
    const weather = this.state.location === 'outside' ? WEATHER[this.state.weather.kind].drain : 1;
    if (mag > 0.05) drain(this.state, (BATTERY_DRIVE_DRAIN * mag * dt * weather) / 1000);

    const ring = this.menu.open ? this.liveMenuTarget() : this.hovered;
    if (this.menu.open && !ring) this.closeMenu();
    const g = this.hoverRing;
    g.clear();
    if (this.view) {
      this.view.working = this.busy && this.menu.open;
      this.view.highlight(ring?.target, this.menu.open ? this.menu.inset : undefined);
    } else if (ring && ring.target.type !== 'self') {
      const pulse = 0.6 + Math.sin(this.time.now / 220) * 0.2;
      g.lineStyle(2, 0xfff2b0, pulse);
      g.fillStyle(0xfff2b0, pulse * 0.35);
      const w = Math.max(30, ring.r * 1.6);
      const y = ring.target.type === 'entity' && isAnimal(ring.target.entity) ? ring.y + 2 : ring.y + 8;
      g.fillEllipse(ring.x, y, w, w * 0.42);
      g.strokeEllipse(ring.x, y, w, w * 0.42);
    }

    // Keep the controls current without refreshing readouts at the render rate.
    if (this.time.now >= this.nextHudUpdate) {
      this.nextHudUpdate = this.time.now + 100;
      const zone = this.state.location === 'home' ? 'base' : zoneAtPx(this.robot.x, this.robot.y);
      services.hud?.update(this.state, zone, services.unseenGuide);
    }
  }
}
