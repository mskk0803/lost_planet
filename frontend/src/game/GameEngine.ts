import { SpaceBackground } from './SpaceBackground';
import type { PointerState, ViewportSize } from './types';

const MAX_DELTA_SEC = 0.05;

/**
 * Standalone HTML5 Canvas 2D game loop engine.
 * Owns animation timing, viewport sizing, Pointer Events, and rendering
 * completely outside React's state lifecycle.
 */
export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly background: SpaceBackground;

  private animationFrameId: number | null = null;
  private lastTimestamp = 0;
  private isRunning = false;
  private resizeObserver: ResizeObserver | null = null;

  private viewport: ViewportSize = { width: 0, height: 0 };
  private dpr = 1;

  private readonly pointer: PointerState = {
    isDown: false,
    pointerId: null,
    position: { x: 0, y: 0 },
    previousPosition: { x: 0, y: 0 },
    delta: { x: 0, y: 0 },
  };

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire 2D rendering context');
    }

    this.canvas = canvas;
    this.ctx = context;
    this.background = new SpaceBackground();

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

  private readonly loop = (timestamp: number): void => {
    if (!this.isRunning) {
      return;
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SEC);

    this.update(dt);
    this.render();

    // Reset per-frame pointer delta after physics/input update
    this.pointer.delta.x = 0;
    this.pointer.delta.y = 0;

    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.background.update(dt);
  }

  private render(): void {
    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    this.background.render(this.ctx, this.viewport);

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
  }

  private readonly handleWindowResize = (): void => {
    this.resize();
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.pointer.isDown) {
      return;
    }

    const pos = this.getCanvasCoords(event);
    this.pointer.isDown = true;
    this.pointer.pointerId = event.pointerId;
    this.pointer.position.x = pos.x;
    this.pointer.position.y = pos.y;
    this.pointer.previousPosition.x = pos.x;
    this.pointer.previousPosition.y = pos.y;
    this.pointer.delta.x = 0;
    this.pointer.delta.y = 0;

    if (this.canvas.setPointerCapture) {
      this.canvas.setPointerCapture(event.pointerId);
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (!this.pointer.isDown || this.pointer.pointerId !== event.pointerId) {
      return;
    }

    const pos = this.getCanvasCoords(event);
    const dx = pos.x - this.pointer.position.x;
    const dy = pos.y - this.pointer.position.y;

    this.pointer.previousPosition.x = this.pointer.position.x;
    this.pointer.previousPosition.y = this.pointer.position.y;
    this.pointer.position.x = pos.x;
    this.pointer.position.y = pos.y;
    this.pointer.delta.x += dx;
    this.pointer.delta.y += dy;
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.pointer.pointerId !== event.pointerId) {
      return;
    }

    if (
      this.canvas.hasPointerCapture &&
      this.canvas.hasPointerCapture(event.pointerId)
    ) {
      this.canvas.releasePointerCapture(event.pointerId);
    }

    this.pointer.isDown = false;
    this.pointer.pointerId = null;
  };

  private getCanvasCoords(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }
}
