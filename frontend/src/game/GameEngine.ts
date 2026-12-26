import { DebrisField } from './DebrisField';
import { FlungDebrisManager } from './FlungDebrisManager';
import { PartSpriteRegistry } from './PartSpriteRegistry';
import { PlayerRock } from './PlayerRock';
import { PopEffects } from './PopEffects';
import { SpaceBackground } from './SpaceBackground';
import type { PointerState, Vec2, ViewportSize } from './types';

type InteractionMode = 'none' | 'pan-space' | 'pull-part';

interface PullSession {
  partId: number;
  startScreenPos: Vec2;
  velocity: Vec2;
}

const MAX_DELTA_SEC = 0.05;
const CAMERA_FOLLOW_RATE = 10;

// Detach gesture thresholds (screen px & px/sec)
const INSTANT_DETACH_OUTWARD_PX = 68;
const RELEASE_DETACH_OUTWARD_PX = 28;
const FLICK_DETACH_MIN_OUTWARD_PX = 14;
const FLICK_DETACH_OUTWARD_SPEED = 260;
const FLING_MIN_SPEED = 560;
const FLING_MAX_SPEED = 940;

/**
 * Standalone HTML5 Canvas 2D game loop engine.
 * Owns animation timing, viewport sizing, Pointer Events, physics, and rendering
 * completely outside React's state lifecycle.
 */
export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly background: SpaceBackground;
  private readonly sprites: PartSpriteRegistry;
  private readonly debrisField: DebrisField;
  private readonly player: PlayerRock;
  private readonly popEffects: PopEffects;
  private readonly flungDebris: FlungDebrisManager;

  private animationFrameId: number | null = null;
  private lastTimestamp = 0;
  private isRunning = false;
  private resizeObserver: ResizeObserver | null = null;

  private viewport: ViewportSize = { width: 0, height: 0 };
  private dpr = 1;
  private readonly camera: Vec2 = { x: 0, y: 0 };

  private interactionMode: InteractionMode = 'none';
  private pullSession: PullSession | null = null;

  private readonly pointer: PointerState = {
    isDown: false,
    pointerId: null,
    position: { x: 0, y: 0 },
    previousPosition: { x: 0, y: 0 },
    delta: { x: 0, y: 0 },
    lastMoveTime: 0,
  };

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire 2D rendering context');
    }

    this.canvas = canvas;
    this.ctx = context;
    this.background = new SpaceBackground();
    this.sprites = new PartSpriteRegistry();
    this.debrisField = new DebrisField(this.sprites);
    this.player = new PlayerRock();
    this.popEffects = new PopEffects();
    this.flungDebris = new FlungDebrisManager(this.sprites);

    this.canvas.style.cursor = 'grab';
    this.resize();
    this.bindEvents();
  }

  public start(): void {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.animationFrameId = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  public destroy(): void {
    this.stop();
    this.unbindEvents();
  }

  public getViewport(): Readonly<ViewportSize> {
    return this.viewport;
  }

  public getPointerState(): Readonly<PointerState> {
    return this.pointer;
  }

  public readonly worldToScreen = (worldPos: Readonly<Vec2>): Vec2 => ({
    x: this.viewport.width * 0.5 + (worldPos.x - this.camera.x),
    y: this.viewport.height * 0.5 + (worldPos.y - this.camera.y),
  });

  private readonly loop = (timestamp: number): void => {
    if (!this.isRunning) {
      return;
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SEC);

    this.update(dt);
    this.render();

    this.pointer.delta.x = 0;
    this.pointer.delta.y = 0;

    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.background.update(dt);
    this.player.update(dt, (event) => {
      this.popEffects.spawnAttachPop(event.worldPos, event.accentColor);
    });

    const followAlpha =
      this.interactionMode === 'pan-space'
        ? 1
        : 1 - Math.exp(-CAMERA_FOLLOW_RATE * dt);
    this.camera.x += (this.player.position.x - this.camera.x) * followAlpha;
    this.camera.y += (this.player.position.y - this.camera.y) * followAlpha;

    this.debrisField.update(
      dt,
      this.camera,
      this.player.position,
      this.player.velocity,
      this.player.gravityRadius,
      this.viewport
    );

    this.captureDebrisInGravityField();
    this.flungDebris.update(dt);
    this.popEffects.update(dt);
  }

  private captureDebrisInGravityField(): void {
    const items = this.debrisField.getItems();
    const capturedIds: number[] = [];

    for (const item of items) {
      const dist = Math.hypot(
        item.position.x - this.player.position.x,
        item.position.y - this.player.position.y
      );
      if (dist <= this.player.gravityRadius) {
        capturedIds.push(item.id);
      }
    }

    for (const id of capturedIds) {
      const removed = this.debrisField.removeById(id);
      if (removed) {
        this.player.absorbDebris(removed);
      }
    }
  }

  private render(): void {
    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    this.background.render(this.ctx, this.viewport, this.camera);
    this.debrisField.render(this.ctx, this.worldToScreen, this.viewport);

    const playerScreenPos = this.worldToScreen(this.player.position);
    this.player.render(
      this.ctx,
      playerScreenPos.x,
      playerScreenPos.y,
      this.sprites
    );

    this.flungDebris.render(this.ctx, this.worldToScreen, this.viewport);
    this.popEffects.render(this.ctx, this.worldToScreen);

    this.ctx.restore();
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewport = { width, height };
    this.dpr = dpr;

    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.imageSmoothingEnabled = false;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleWindowResize);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleWindowResize);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
  }

  private readonly handleWindowResize = (): void => {
    this.resize();
  };

  private readonly handlePointerLeave = (): void => {
    if (!this.pointer.isDown) {
      this.player.setHoveredPartId(null);
      this.canvas.style.cursor = 'grab';
    }
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.pointer.isDown) {
      return;
    }

    const now = performance.now();
    const pos = this.getCanvasCoords(event);
    this.pointer.isDown = true;
    this.pointer.pointerId = event.pointerId;
    this.pointer.position.x = pos.x;
    this.pointer.position.y = pos.y;
    this.pointer.previousPosition.x = pos.x;
    this.pointer.previousPosition.y = pos.y;
    this.pointer.delta.x = 0;
    this.pointer.delta.y = 0;
    this.pointer.lastMoveTime = now;

    // Check if the player grabbed an attached part to peel/fling it away
    const playerScreenPos = this.worldToScreen(this.player.position);
    const hitPartId = this.player.hitTestAttachedPart(pos, playerScreenPos);

    if (hitPartId !== null && this.player.beginPullPart(hitPartId)) {
      this.interactionMode = 'pull-part';
      this.pullSession = {
        partId: hitPartId,
        startScreenPos: { x: pos.x, y: pos.y },
        velocity: { x: 0, y: 0 },
      };
      this.canvas.style.cursor = 'grabbing';
    } else {
      this.interactionMode = 'pan-space';
      this.pullSession = null;
      this.player.beginDrag(now);
      this.canvas.style.cursor = 'grabbing';
    }

    if (this.canvas.setPointerCapture) {
      this.canvas.setPointerCapture(event.pointerId);
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const pos = this.getCanvasCoords(event);

    // Passive hover feedback for detachable parts
    if (!this.pointer.isDown) {
      const playerScreenPos = this.worldToScreen(this.player.position);
      const hoveredId = this.player.hitTestAttachedPart(pos, playerScreenPos);
      this.player.setHoveredPartId(hoveredId);
      this.canvas.style.cursor = hoveredId !== null ? 'pointer' : 'grab';
      return;
    }

    if (this.pointer.pointerId !== event.pointerId) {
      return;
    }

    const now = performance.now();
    const dx = pos.x - this.pointer.position.x;
    const dy = pos.y - this.pointer.position.y;
    const moveDtSec = Math.max((now - this.pointer.lastMoveTime) / 1000, 1 / 240);

    this.pointer.previousPosition.x = this.pointer.position.x;
    this.pointer.previousPosition.y = this.pointer.position.y;
    this.pointer.position.x = pos.x;
    this.pointer.position.y = pos.y;
    this.pointer.delta.x += dx;
    this.pointer.delta.y += dy;
    this.pointer.lastMoveTime = now;

    if (this.interactionMode === 'pan-space') {
      this.player.applyDrag(dx, dy, moveDtSec, now);
      return;
    }

    if (this.interactionMode === 'pull-part' && this.pullSession) {
      const instVx = dx / moveDtSec;
      const instVy = dy / moveDtSec;
      this.pullSession.velocity.x = this.pullSession.velocity.x * 0.6 + instVx * 0.4;
      this.pullSession.velocity.y = this.pullSession.velocity.y * 0.6 + instVy * 0.4;

      const totalDx = pos.x - this.pullSession.startScreenPos.x;
      const totalDy = pos.y - this.pullSession.startScreenPos.y;
      const outward = this.player.getAttachedPartOutwardDir(this.pullSession.partId);

      if (!outward) {
        this.finishPointerInteraction(event.pointerId);
        return;
      }

      const outwardPull = totalDx * outward.x + totalDy * outward.y;
      const tension = Math.min(
        1,
        Math.max(0, outwardPull / INSTANT_DETACH_OUTWARD_PX)
      );

      // Elastic resistance so the part stretches tangibly outward before snapping free
      const clampedOutward = Math.max(-8, outwardPull);
      const tangentX = totalDx - outwardPull * outward.x;
      const tangentY = totalDy - outwardPull * outward.y;
      const visualOffset: Vec2 = {
        x: outward.x * clampedOutward * 0.68 + tangentX * 0.45,
        y: outward.y * clampedOutward * 0.68 + tangentY * 0.45,
      };
      this.player.updatePullPart(visualOffset, tension);

      // Instant peel-off once pulled past the snap threshold
      if (outwardPull >= INSTANT_DETACH_OUTWARD_PX) {
        this.flingPulledPart(totalDx, totalDy, outward);
        this.finishPointerInteraction(event.pointerId);
      }
    }
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.pointer.pointerId !== event.pointerId) {
      return;
    }

    const now = performance.now();

    if (this.interactionMode === 'pan-space') {
      this.player.endDrag(now);
    } else if (this.interactionMode === 'pull-part' && this.pullSession) {
      const totalDx = this.pointer.position.x - this.pullSession.startScreenPos.x;
      const totalDy = this.pointer.position.y - this.pullSession.startScreenPos.y;
      const outward = this.player.getAttachedPartOutwardDir(this.pullSession.partId);

      if (outward) {
        const outwardPull = totalDx * outward.x + totalDy * outward.y;
        const outwardSpeed =
          this.pullSession.velocity.x * outward.x +
          this.pullSession.velocity.y * outward.y;

        const shouldDetach =
          outwardPull >= RELEASE_DETACH_OUTWARD_PX ||
          (outwardPull >= FLICK_DETACH_MIN_OUTWARD_PX &&
            outwardSpeed >= FLICK_DETACH_OUTWARD_SPEED);

        if (shouldDetach) {
          this.flingPulledPart(totalDx, totalDy, outward);
        } else {
          this.player.cancelPullPart();
        }
      } else {
        this.player.cancelPullPart();
      }
    }

    this.finishPointerInteraction(event.pointerId);
  };

  private flingPulledPart(
    pullDx: number,
    pullDy: number,
    outwardDir: Readonly<Vec2>
  ): void {
    if (!this.pullSession) {
      return;
    }

    const detached = this.player.detachPart(this.pullSession.partId);
    if (!detached) {
      return;
    }

    // Blend drag direction with outward normal so flung parts always launch cleanly away
    const pullLen = Math.hypot(pullDx, pullDy);
    const dragDirX = pullLen > 1 ? pullDx / pullLen : outwardDir.x;
    const dragDirY = pullLen > 1 ? pullDy / pullLen : outwardDir.y;

    let dirX = dragDirX * 0.7 + outwardDir.x * 0.3;
    let dirY = dragDirY * 0.7 + outwardDir.y * 0.3;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    dirX /= dirLen;
    dirY /= dirLen;

    const gestureSpeed = Math.hypot(
      this.pullSession.velocity.x,
      this.pullSession.velocity.y
    );
    const launchSpeed = Math.min(
      FLING_MAX_SPEED,
      Math.max(FLING_MIN_SPEED, gestureSpeed * 0.9 + 260)
    );

    const flingVelocity: Vec2 = {
      x: this.player.velocity.x * 0.3 + dirX * launchSpeed,
      y: this.player.velocity.y * 0.3 + dirY * launchSpeed,
    };

    this.flungDebris.spawn(
      detached.partKey,
      detached.worldPos,
      flingVelocity,
      detached.worldRotation,
      detached.scale
    );

    this.popEffects.spawnDetachPop(
      detached.worldPos,
      { x: dirX, y: dirY },
      detached.accentColor
    );
  }

  private finishPointerInteraction(pointerId: number): void {
    if (
      this.canvas.hasPointerCapture &&
      this.canvas.hasPointerCapture(pointerId)
    ) {
      this.canvas.releasePointerCapture(pointerId);
    }

    this.interactionMode = 'none';
    this.pullSession = null;
    this.pointer.isDown = false;
    this.pointer.pointerId = null;

    const playerScreenPos = this.worldToScreen(this.player.position);
    const hoveredId = this.player.hitTestAttachedPart(
      this.pointer.position,
      playerScreenPos
    );
    this.player.setHoveredPartId(hoveredId);
    this.canvas.style.cursor = hoveredId !== null ? 'pointer' : 'grab';
  }

  private getCanvasCoords(event: PointerEvent): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }
}
