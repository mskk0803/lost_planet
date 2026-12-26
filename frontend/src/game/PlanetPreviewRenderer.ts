import { PARTS_BY_KEY } from './partsCatalog';
import { PART_SPRITE_SIZE, PartSpriteRegistry } from './PartSpriteRegistry';
import { createPixelRockSprite, ROCK_SPRITE_SIZE } from './rockSprite';
import { SpaceBackground } from './SpaceBackground';
import type { GameMode, PlanetPartData, ViewportSize } from './types';

const BASE_SPRITE_SCALE = 2; // 32x32 -> 64x64 logical units
const AUTO_SPIN_SPEED = 0.28; // rad/sec gentle showcase rotation
const MAX_DELTA_SEC = 0.05;

function computePlanetOuterExtent(partsData: readonly PlanetPartData[]): number {
  let maxExtent = 48; // Core rock + slight halo
  for (const part of partsData) {
    const partHalf = PART_SPRITE_SIZE * BASE_SPRITE_SCALE * 0.5 * part.scale;
    const extent = part.distance + partHalf;
    if (extent > maxExtent) {
      maxExtent = extent;
    }
  }
  return maxExtent;
}

function drawPlanetComposition(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  fitScale: number,
  rotation: number,
  pulseTime: number,
  partsData: readonly PlanetPartData[],
  sprites: PartSpriteRegistry,
  rockSprite: HTMLCanvasElement
): void {
  const ordered = [...partsData].sort((a, b) => b.distance - a.distance);
  const basePartSize = PART_SPRITE_SIZE * BASE_SPRITE_SCALE;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.imageSmoothingEnabled = false;

  // Soft planet rim aura behind the whole composition
  const auraRadius = Math.max(60, computePlanetOuterExtent(partsData) * fitScale * 1.12);
  const aura = ctx.createRadialGradient(0, 0, auraRadius * 0.15, 0, 0, auraRadius);
  aura.addColorStop(0, 'rgba(166, 152, 238, 0.16)');
  aura.addColorStop(0.65, 'rgba(116, 102, 198, 0.06)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < ordered.length; i++) {
    const part = ordered[i];
    if (!part) {
      continue;
    }

    const worldAngle = rotation + part.angle;
    let distance = part.distance;
    let extraRot = 0;

    if (part.part_key === 'alien') {
      const hopPhase = pulseTime * 3.8 + i * 1.3;
      distance += Math.abs(Math.sin(hopPhase)) * 3.2;
      extraRot = Math.sin(hopPhase * 0.5) * 0.12;
    }

    const px = Math.round(Math.cos(worldAngle) * distance * fitScale);
    const py = Math.round(Math.sin(worldAngle) * distance * fitScale);
    const drawSize = Math.max(8, Math.round(basePartSize * part.scale * fitScale));
    const partDef = PARTS_BY_KEY[part.part_key];
    const sprite = sprites.getSprite(part.part_key);

    ctx.save();
    if (partDef?.glowColor) {
      const pulse = 0.88 + 0.12 * Math.sin(pulseTime * 2.2 + i * 0.9);
      const glowRadius = drawSize * 0.5 * pulse;
      const glow = ctx.createRadialGradient(px, py, 3, px, py, glowRadius);
      glow.addColorStop(0, partDef.glowColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(px, py);
    ctx.rotate(rotation + part.rotation + extraRot);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  // Draw core rock on top so part bases tuck naturally behind its silhouette
  const rockSize = Math.max(16, Math.round(ROCK_SPRITE_SIZE * BASE_SPRITE_SCALE * fitScale));
  ctx.save();
  ctx.rotate(rotation);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(rockSprite, -rockSize / 2, -rockSize / 2, rockSize, rockSize);
  ctx.restore();

  ctx.restore();
}

/**
 * Standalone Canvas 2D renderer for the completed planet showcase modal
 * (and future shared planet viewing pages).
 * Runs its own 60fps rotation loop outside React state and supports Pointer Events spin.
 */
export class PlanetPreviewRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly background: SpaceBackground;
  private readonly sprites: PartSpriteRegistry;
  private readonly rockSprite: HTMLCanvasElement;
  private readonly partsData: readonly PlanetPartData[];

  private animationFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private isRunning = false;
  private lastTimestamp = 0;

  private viewport: ViewportSize = { width: 320, height: 320 };
  private dpr = 1;
  private rotation = 0;
  private angularVelocity = 0;
  private pulseTime = 0;

  private pointerId: number | null = null;
  private lastPointerAngle = 0;

  constructor(canvas: HTMLCanvasElement, partsData: readonly PlanetPartData[]) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Failed to acquire 2D context for PlanetPreviewRenderer');
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.partsData = partsData;
    this.background = new SpaceBackground();
    this.sprites = new PartSpriteRegistry();
    this.rockSprite = createPixelRockSprite();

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

  public getCurrentRotation(): number {
    return this.rotation;
  }

  /**
   * Renders an 800x800 high-resolution commemorative PNG postcard of the planet.
   */
  public exportPngDataUrl(title: string, mode: GameMode): string {
    const size = 800;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create offscreen canvas for PNG export');
    }

    ctx.imageSmoothingEnabled = false;
    this.background.render(ctx, { width: size, height: size }, { x: 24, y: 16 });

    // Subtle decorative postcard frame
    ctx.strokeStyle = 'rgba(206, 196, 250, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, size - 48, size - 48);

    // Top brand header
    ctx.fillStyle = 'rgba(182, 173, 224, 0.85)';
    ctx.font = '700 16px "Courier New", Courier, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('LOST PLANET', size / 2, 46);

    // Center planet composition fitted cleanly inside postcard area
    const outerExtent = computePlanetOuterExtent(this.partsData);
    const targetRadius = 240;
    const fitScale = Math.min(2.2, Math.max(0.95, targetRadius / outerExtent));

    drawPlanetComposition(
      ctx,
      size / 2,
      size * 0.47,
      fitScale,
      this.rotation,
      this.pulseTime,
      this.partsData,
      this.sprites,
      this.rockSprite
    );

    // Bottom title & metadata caption
    const displayTitle = title.trim() || '名もなき惑星';
    ctx.fillStyle = '#f8f5ff';
    ctx.font = '700 30px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(displayTitle, size / 2, size - 78, size - 110);

    const modeText = mode === 'timed' ? '60秒モード' : '無限漂流モード';
    ctx.fillStyle = '#c5bee6';
    ctx.font = '600 15px "Courier New", "Hiragino Kaku Gothic ProN", monospace';
    ctx.fillText(
      `${modeText}  •  PARTS ${this.partsData.length}`,
      size / 2,
      size - 46
    );

    return offscreen.toDataURL('image/png');
  }

  private readonly loop = (timestamp: number): void => {
    if (!this.isRunning) {
      return;
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SEC);

    this.pulseTime += dt;
    this.background.update(dt);

    if (this.pointerId === null) {
      this.rotation += (AUTO_SPIN_SPEED + this.angularVelocity) * dt;
      this.angularVelocity *= Math.exp(-3.4 * dt);
      if (Math.abs(this.angularVelocity) < 0.01) {
        this.angularVelocity = 0;
      }
    }

    this.render();
    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  private render(): void {
    const { width, height } = this.viewport;
    if (width <= 0 || height <= 0) {
      return;
    }

    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    this.background.render(
      this.ctx,
      this.viewport,
      { x: this.pulseTime * 5, y: this.pulseTime * 2 }
    );

    const outerExtent = computePlanetOuterExtent(this.partsData);
    const availableRadius = Math.min(width, height) * 0.4;
    const fitScale = Math.min(1.45, Math.max(0.55, availableRadius / outerExtent));

    drawPlanetComposition(
      this.ctx,
      width * 0.5,
      height * 0.5,
      fitScale,
      this.rotation,
      this.pulseTime,
      this.partsData,
      this.sprites,
      this.rockSprite
    );

    this.ctx.restore();
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : 320;
    const height = parent ? parent.clientHeight : 320;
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
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
  }

  private unbindEvents(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.pointerId !== null) {
      return;
    }
    this.pointerId = event.pointerId;
    this.angularVelocity = 0;
    this.lastPointerAngle = this.getPointerAngle(event);
    this.canvas.style.cursor = 'grabbing';
    if (this.canvas.setPointerCapture) {
      this.canvas.setPointerCapture(event.pointerId);
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId) {
      return;
    }
    const angle = this.getPointerAngle(event);
    let delta = angle - this.lastPointerAngle;
    if (delta > Math.PI) {
      delta -= Math.PI * 2;
    } else if (delta < -Math.PI) {
      delta += Math.PI * 2;
    }
    this.rotation += delta;
    this.angularVelocity = delta * 18;
    this.lastPointerAngle = angle;
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId) {
      return;
    }
    if (
      this.canvas.hasPointerCapture &&
      this.canvas.hasPointerCapture(event.pointerId)
    ) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
    this.pointerId = null;
    this.canvas.style.cursor = 'grab';
  };

  private getPointerAngle(event: PointerEvent): number {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(event.clientY - cy, event.clientX - cx);
  }
}
