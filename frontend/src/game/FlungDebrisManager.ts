import { PARTS_BY_KEY, type PartKey } from './partsCatalog';
import { PART_SPRITE_SIZE, PartSpriteRegistry } from './PartSpriteRegistry';
import type { Vec2, ViewportSize } from './types';

interface TrailDot {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  color: string;
}

interface FlungItem {
  partKey: PartKey;
  position: Vec2;
  velocity: Vec2;
  rotation: number;
  angularVelocity: number;
  scale: number;
  age: number;
  maxAge: number;
  trailTimer: number;
  trails: TrailDot[];
}

const DEBRIS_RENDER_SCALE = 2;
const FLING_LIFETIME_SEC = 1.35;
const TRAIL_INTERVAL_SEC = 0.032;

/**
 * Simulates and renders detached parts flung away into deep space
 * (never re-captured by gravity), including a playful reaction for the alien.
 */
export class FlungDebrisManager {
  private readonly sprites: PartSpriteRegistry;
  private readonly items: FlungItem[] = [];

  constructor(sprites: PartSpriteRegistry) {
    this.sprites = sprites;
  }

  public spawn(
    partKey: PartKey,
    worldPos: Readonly<Vec2>,
    velocity: Readonly<Vec2>,
    rotation: number,
    scale: number
  ): void {
    const spinDirection = velocity.x >= 0 ? 1 : -1;
    const isAlien = partKey === 'alien';
    const angularVelocity =
      spinDirection * (isAlien ? 11.5 : 6.5 + Math.random() * 4.5);

    this.items.push({
      partKey,
      position: { x: worldPos.x, y: worldPos.y },
      velocity: { x: velocity.x, y: velocity.y },
      rotation,
      angularVelocity,
      scale,
      age: 0,
      maxAge: isAlien ? 1.55 : FLING_LIFETIME_SEC,
      trailTimer: 0,
      trails: [],
    });
  }

  public clear(): void {
    this.items.length = 0;
  }

  public update(dt: number): void {
    const gentleDrag = Math.exp(-0.55 * dt);

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (!item) {
        continue;
      }

      item.age += dt;
      if (item.age >= item.maxAge) {
        this.items.splice(i, 1);
        continue;
      }

      item.position.x += item.velocity.x * dt;
      item.position.y += item.velocity.y * dt;
      item.velocity.x *= gentleDrag;
      item.velocity.y *= gentleDrag;
      item.rotation += item.angularVelocity * dt;

      // Leave crisp pixel trail dots behind the flung debris
      item.trailTimer += dt;
      if (item.trailTimer >= TRAIL_INTERVAL_SEC && item.age < item.maxAge * 0.72) {
        item.trailTimer = 0;
        const partDef = PARTS_BY_KEY[item.partKey];
        item.trails.push({
          x: item.position.x + (Math.random() - 0.5) * 6,
          y: item.position.y + (Math.random() - 0.5) * 6,
          age: 0,
          maxAge: 0.34,
          color:
            item.partKey === 'alien'
              ? '#a4f5a8'
              : (partDef.glowColor ?? '#d6cef7'),
        });
      }

      for (let j = item.trails.length - 1; j >= 0; j--) {
        const dot = item.trails[j];
        if (!dot) {
          continue;
        }
        dot.age += dt;
        if (dot.age >= dot.maxAge) {
          item.trails.splice(j, 1);
        }
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    worldToScreen: (pos: Readonly<Vec2>) => Vec2,
    viewport: Readonly<ViewportSize>
  ): void {
    if (this.items.length === 0) {
      return;
    }

    const baseSize = PART_SPRITE_SIZE * DEBRIS_RENDER_SCALE;
    const cullMargin = baseSize + 40;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    for (const item of this.items) {
      // Draw pixel trail first
      for (const dot of item.trails) {
        const dotAlpha = Math.max(0, 1 - dot.age / dot.maxAge) * 0.75;
        const dotPos = worldToScreen(dot);
        ctx.globalAlpha = dotAlpha;
        ctx.fillStyle = dot.color;
        ctx.fillRect(Math.round(dotPos.x) - 1, Math.round(dotPos.y) - 1, 3, 3);
      }

      const screenPos = worldToScreen(item.position);
      if (
        screenPos.x < -cullMargin ||
        screenPos.x > viewport.width + cullMargin ||
        screenPos.y < -cullMargin ||
        screenPos.y > viewport.height + cullMargin
      ) {
        continue;
      }

      const t = Math.min(1, item.age / item.maxAge);
      // Shrink gently into the distance and fade out near the end
      const distanceScale = 1 - 0.72 * Math.pow(t, 1.35);
      const alpha = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
      const drawSize = Math.max(4, Math.round(baseSize * item.scale * distanceScale));
      const cx = Math.round(screenPos.x);
      const cy = Math.round(screenPos.y);

      const sprite = this.sprites.getSprite(item.partKey);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(item.rotation);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();

      // Special reaction for the alien from docs/design.md when flicked away!
      if (item.partKey === 'alien' && item.age < 0.95) {
        this.renderAlienReaction(ctx, cx, cy - 28, item.age / 0.95);
      }
    }

    ctx.restore();
  }

  private renderAlienReaction(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number
  ): void {
    const floatY = Math.round(y - progress * 16);
    const alpha = progress < 0.65 ? 1 : Math.max(0, 1 - (progress - 0.65) / 0.35);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;

    // Tiny pixel speech badge
    const bx = Math.round(x - 12);
    const by = Math.round(floatY - 8);
    ctx.fillStyle = '#1b1630';
    ctx.fillRect(bx - 1, by - 1, 26, 16);
    ctx.fillStyle = '#eaffd6';
    ctx.fillRect(bx, by, 24, 14);
    ctx.fillStyle = '#1b1630';
    ctx.fillRect(bx + 1, by + 1, 22, 12);

    // Pixel "!?" glyph inside badge
    ctx.fillStyle = '#a4f5a8';
    // "!"
    ctx.fillRect(bx + 6, by + 3, 2, 5);
    ctx.fillRect(bx + 6, by + 9, 2, 2);
    // "?"
    ctx.fillRect(bx + 12, by + 3, 5, 2);
    ctx.fillRect(bx + 15, by + 5, 2, 2);
    ctx.fillRect(bx + 13, by + 6, 3, 2);
    ctx.fillRect(bx + 13, by + 9, 2, 2);

    ctx.restore();
  }
}
