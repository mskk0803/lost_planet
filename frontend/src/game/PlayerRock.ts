import type { DriftingDebris } from './DebrisField';
import { PARTS_BY_KEY, type PartKey } from './partsCatalog';
import { PART_SPRITE_SIZE, PartSpriteRegistry } from './PartSpriteRegistry';
import type { PlanetPartData, Vec2 } from './types';

export interface AttachedPart {
  id: number;
  partKey: PartKey;
  /** Local angle around the planet center (radians) */
  angle: number;
  /** Distance from the planet center (CSS px) */
  distance: number;
  /** Local sprite rotation so the part sticks outward naturally */
  rotation: number;
  scale: number;
  /** Seconds elapsed since snapping onto the planet */
  popAge: number;
  glowPhase: number;
}

interface AbsorbingPart {
  id: number;
  partKey: PartKey;
  startAngle: number;
  startDistance: number;
  startRotation: number;
  targetAngle: number;
  targetDistance: number;
  targetRotation: number;
  targetScale: number;
  elapsed: number;
  duration: number;
  glowPhase: number;
}

export interface AttachPopEvent {
  partKey: PartKey;
  worldPos: Vec2;
  accentColor?: string;
}

const SPRITE_SIZE = 32;
const RENDER_SCALE = 2; // 32x32 pixel art rendered sharply at 64x64 CSS px
const CORE_RADIUS = 24;
const BASE_GRAVITY_RADIUS = 92;

const BASE_ATTACH_DISTANCE = CORE_RADIUS + 13; // ~80% of 32x32*2 part sticks out past rock edge
const MIN_ATTACH_SPACING = 20;
const ATTACH_RADIAL_STEP = 7;
const MAX_ATTACH_DISTANCE = 152;
const ABSORB_DURATION_SEC = 0.21;
const POP_BOUNCE_DURATION_SEC = 0.3;
const ROCK_BOUNCE_DURATION_SEC = 0.22;

const MAX_SPEED = 720; // px/sec
const INERTIA_DAMPING = 1.85; // Exponential decay rate (gentle cosmic drift)
const STOP_SPEED_EPSILON = 2; // px/sec
const BASE_SPIN_SPEED = 0.14; // rad/sec
const RELEASE_VELOCITY_BOOST = 1.05;
const STALE_DRAG_MS = 90;

const ROCK_PALETTE: Record<number, string> = {
  1: '#2a2444',
  2: '#554d75',
  3: '#7c739e',
  4: '#a79fc7',
  5: '#d6d0ed',
};

function normalizeAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) {
    diff -= Math.PI * 2;
  } else if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

function computePopScale(popAge: number): number {
  if (popAge >= POP_BOUNCE_DURATION_SEC) {
    return 1;
  }
  const t = Math.max(0, popAge / POP_BOUNCE_DURATION_SEC);
  if (t < 0.34) {
    // Quick elastic "shupon!" swell
    const k = t / 0.34;
    return 0.78 + 0.54 * (1 - Math.pow(1 - k, 2));
  }
  if (t < 0.72) {
    // Slight squash settle
    const k = (t - 0.34) / 0.38;
    return 1.32 - 0.39 * k;
  }
  // Gentle rebound to 1.0
  const k = (t - 0.72) / 0.28;
  return 0.93 + 0.07 * k;
}

/**
 * Player entity: a small floating rock with inertial drift, a dynamic gravity field,
 * and attached space debris sticking out around its silhouette.
 */
export class PlayerRock {
  public readonly position: Vec2 = { x: 0, y: 0 };
  public readonly velocity: Vec2 = { x: 0, y: 0 };
  public readonly coreRadius = CORE_RADIUS;
  public gravityRadius = BASE_GRAVITY_RADIUS;

  private rotation = 0;
  private pulseTime = 0;
  private rockBounceAge = ROCK_BOUNCE_DURATION_SEC;
  private isDragging = false;
  private dragVelocity: Vec2 = { x: 0, y: 0 };
  private lastDragTimestamp = 0;

  private readonly attachedParts: AttachedPart[] = [];
  private readonly absorbingParts: AbsorbingPart[] = [];
  private readonly sprite: HTMLCanvasElement;

  constructor() {
    this.sprite = this.createPixelRockSprite();
  }

  public getRotation(): number {
    return this.rotation;
  }

  public getAttachedParts(): readonly AttachedPart[] {
    return this.attachedParts;
  }

  public getAttachedPartCount(): number {
    return this.attachedParts.length;
  }

  /**
   * Exports attached parts in the exact `planets.parts_data` schema from docs/design.md.
   */
  public exportPartsData(): PlanetPartData[] {
    return this.attachedParts.map((part) => ({
      part_key: part.partKey,
      angle: Number(part.angle.toFixed(4)),
      distance: Number(part.distance.toFixed(2)),
      rotation: Number(part.rotation.toFixed(4)),
      scale: Number(part.scale.toFixed(3)),
    }));
  }

  public resetPlanet(): void {
    this.attachedParts.length = 0;
    this.absorbingParts.length = 0;
    this.gravityRadius = BASE_GRAVITY_RADIUS;
    this.position.x = 0;
    this.position.y = 0;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.rotation = 0;
  }

  /**
   * Captures a drifting debris item inside the gravity field and begins its
   * smooth suction animation toward a stick-out slot on the planet surface.
   */
  public absorbDebris(debris: DriftingDebris): void {
    const dx = debris.position.x - this.position.x;
    const dy = debris.position.y - this.position.y;

    const startWorldAngle = Math.atan2(dy, dx);
    const startAngle = startWorldAngle - this.rotation;
    const startDistance = Math.hypot(dx, dy);
    const startRotation = debris.rotation - this.rotation;

    const targetAngle = startAngle;
    const targetDistance = this.computeStickOutDistance(targetAngle);
    // Point sprite "up" (-PI/2) radially outward (+angle) with slight organic tilt
    const organicTilt = (Math.random() - 0.5) * 0.26;
    const targetRotation = targetAngle + Math.PI * 0.5 + organicTilt;
    const targetScale = 0.96 + Math.random() * 0.1;

    this.absorbingParts.push({
      id: debris.id,
      partKey: debris.partKey,
      startAngle,
      startDistance,
      startRotation,
      targetAngle,
      targetDistance,
      targetRotation,
      targetScale,
      elapsed: 0,
      duration: ABSORB_DURATION_SEC,
      glowPhase: debris.glowPhase,
    });
  }

  public getAttachedPartWorldPosition(part: Readonly<AttachedPart>): Vec2 {
    const worldAngle = this.rotation + part.angle;
    return {
      x: this.position.x + Math.cos(worldAngle) * part.distance,
      y: this.position.y + Math.sin(worldAngle) * part.distance,
    };
  }

  public beginDrag(timestamp: number): void {
    this.isDragging = true;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.dragVelocity.x = 0;
    this.dragVelocity.y = 0;
    this.lastDragTimestamp = timestamp;
  }

  public applyDrag(
    deltaX: number,
    deltaY: number,
    dtSec: number,
    timestamp: number
  ): void {
    if (!this.isDragging) {
      return;
    }

    const worldDx = -deltaX;
    const worldDy = -deltaY;

    this.position.x += worldDx;
    this.position.y += worldDy;

    const safeDt = Math.max(dtSec, 1 / 120);
    const instantVx = worldDx / safeDt;
    const instantVy = worldDy / safeDt;

    const smoothing = 0.35;
    this.dragVelocity.x =
      this.dragVelocity.x * (1 - smoothing) + instantVx * smoothing;
    this.dragVelocity.y =
      this.dragVelocity.y * (1 - smoothing) + instantVy * smoothing;
    this.lastDragTimestamp = timestamp;
  }

  public endDrag(timestamp: number): void {
    if (!this.isDragging) {
      return;
    }
    this.isDragging = false;

    const sinceLastMoveMs = Math.max(0, timestamp - this.lastDragTimestamp);
    if (sinceLastMoveMs > STALE_DRAG_MS) {
      this.velocity.x = 0;
      this.velocity.y = 0;
      return;
    }

    const freshness = 1 - sinceLastMoveMs / STALE_DRAG_MS;
    let vx = this.dragVelocity.x * RELEASE_VELOCITY_BOOST * freshness;
    let vy = this.dragVelocity.y * RELEASE_VELOCITY_BOOST * freshness;

    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) {
      const scale = MAX_SPEED / speed;
      vx *= scale;
      vy *= scale;
    }

    this.velocity.x = vx;
    this.velocity.y = vy;
  }

  public update(dt: number, onAttachPop?: (event: AttachPopEvent) => void): void {
    this.pulseTime += dt;
    this.rockBounceAge = Math.min(ROCK_BOUNCE_DURATION_SEC, this.rockBounceAge + dt);

    if (!this.isDragging) {
      this.position.x += this.velocity.x * dt;
      this.position.y += this.velocity.y * dt;

      const dampingFactor = Math.exp(-INERTIA_DAMPING * dt);
      this.velocity.x *= dampingFactor;
      this.velocity.y *= dampingFactor;

      if (Math.hypot(this.velocity.x, this.velocity.y) < STOP_SPEED_EPSILON) {
        this.velocity.x = 0;
        this.velocity.y = 0;
      }
    }

    const driftSpin = (this.velocity.x / MAX_SPEED) * 0.45;
    this.rotation += (BASE_SPIN_SPEED + driftSpin) * dt;

    // Advance pop-in bounce on attached parts
    for (const part of this.attachedParts) {
      if (part.popAge < POP_BOUNCE_DURATION_SEC) {
        part.popAge = Math.min(POP_BOUNCE_DURATION_SEC, part.popAge + dt);
      }
    }

    // Advance suction animations and snap finished debris onto the planet
    for (let i = this.absorbingParts.length - 1; i >= 0; i--) {
      const item = this.absorbingParts[i];
      if (!item) {
        continue;
      }

      item.elapsed += dt;
      if (item.elapsed >= item.duration) {
        this.absorbingParts.splice(i, 1);

        const attached: AttachedPart = {
          id: item.id,
          partKey: item.partKey,
          angle: item.targetAngle,
          distance: item.targetDistance,
          rotation: item.targetRotation,
          scale: item.targetScale,
          popAge: 0,
          glowPhase: item.glowPhase,
        };
        this.attachedParts.push(attached);
        this.rockBounceAge = 0;

        if (onAttachPop) {
          const partDef = PARTS_BY_KEY[attached.partKey];
          onAttachPop({
            partKey: attached.partKey,
            worldPos: this.getAttachedPartWorldPosition(attached),
            accentColor: partDef.glowColor,
          });
        }
      }
    }

    // Gently expand the gravity field as the planet grows larger
    let maxAttachedDistance = this.coreRadius;
    for (const part of this.attachedParts) {
      if (part.distance > maxAttachedDistance) {
        maxAttachedDistance = part.distance;
      }
    }
    const targetGravityRadius = Math.max(
      BASE_GRAVITY_RADIUS,
      maxAttachedDistance + 54
    );
    this.gravityRadius +=
      (targetGravityRadius - this.gravityRadius) * (1 - Math.exp(-5 * dt));
  }

  public render(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    sprites: PartSpriteRegistry
  ): void {
    const drawX = Math.round(screenX);
    const drawY = Math.round(screenY);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    this.renderGravityField(ctx, drawX, drawY);
    this.renderAbsorbingParts(ctx, drawX, drawY, sprites);
    this.renderAttachedParts(ctx, drawX, drawY, sprites);
    this.renderRockSprite(ctx, drawX, drawY);

    ctx.restore();
  }

  private computeStickOutDistance(targetAngle: number): number {
    const existingSlots: Array<{ x: number; y: number }> = [];

    for (const part of this.attachedParts) {
      existingSlots.push({
        x: Math.cos(part.angle) * part.distance,
        y: Math.sin(part.angle) * part.distance,
      });
    }
    for (const item of this.absorbingParts) {
      existingSlots.push({
        x: Math.cos(item.targetAngle) * item.targetDistance,
        y: Math.sin(item.targetAngle) * item.targetDistance,
      });
    }

    let distance = BASE_ATTACH_DISTANCE;
    const dirX = Math.cos(targetAngle);
    const dirY = Math.sin(targetAngle);

    while (distance < MAX_ATTACH_DISTANCE) {
      const cx = dirX * distance;
      const cy = dirY * distance;

      const overlaps = existingSlots.some(
        (slot) => Math.hypot(cx - slot.x, cy - slot.y) < MIN_ATTACH_SPACING
      );
      if (!overlaps) {
        break;
      }
      distance += ATTACH_RADIAL_STEP;
    }

    return distance;
  }

  private renderAbsorbingParts(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    sprites: PartSpriteRegistry
  ): void {
    if (this.absorbingParts.length === 0) {
      return;
    }

    const baseSize = PART_SPRITE_SIZE * RENDER_SCALE;

    for (const item of this.absorbingParts) {
      const t = Math.min(1, item.elapsed / item.duration);
      // Fast accelerating pull into the planet ("shuu-pon!")
      const pullEase = t * t * (1.8 - 0.8 * t);
      const angle =
        this.rotation +
        item.startAngle +
        normalizeAngleDiff(item.startAngle, item.targetAngle) * pullEase;
      const distance =
        item.startDistance + (item.targetDistance - item.startDistance) * pullEase;
      const rotation =
        this.rotation +
        item.startRotation +
        normalizeAngleDiff(item.startRotation, item.targetRotation) * pullEase;

      // Subtle stretch/compress as it pulls in
      const scale = item.targetScale * (1 - 0.14 * Math.sin(t * Math.PI));

      const px = Math.round(centerX + Math.cos(angle) * distance);
      const py = Math.round(centerY + Math.sin(angle) * distance);
      const partDef = PARTS_BY_KEY[item.partKey];
      const sprite = sprites.getSprite(item.partKey);

      this.drawPartAt(ctx, sprite, px, py, rotation, baseSize * scale, partDef.glowColor, item.glowPhase);
    }
  }

  private renderAttachedParts(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    sprites: PartSpriteRegistry
  ): void {
    if (this.attachedParts.length === 0) {
      return;
    }

    const baseSize = PART_SPRITE_SIZE * RENDER_SCALE;

    // Draw outer layers first, then inner layers, then the core rock on top
    // so every part's base tucks naturally behind the rock silhouette ("nyoki!")
    const ordered = [...this.attachedParts].sort((a, b) => b.distance - a.distance);

    for (const part of ordered) {
      const worldAngle = this.rotation + part.angle;
      let distance = part.distance;
      let extraRotation = 0;

      // Special life detail from docs/design.md: the alien wiggles happily on the planet
      if (part.partKey === 'alien') {
        const hopPhase = this.pulseTime * 3.8 + part.glowPhase;
        distance += Math.abs(Math.sin(hopPhase)) * 3.5;
        extraRotation = Math.sin(hopPhase * 0.5) * 0.12;
      }

      const px = Math.round(centerX + Math.cos(worldAngle) * distance);
      const py = Math.round(centerY + Math.sin(worldAngle) * distance);
      const worldRotation = this.rotation + part.rotation + extraRotation;
      const popScale = computePopScale(part.popAge);
      const drawSize = baseSize * part.scale * popScale;

      const partDef = PARTS_BY_KEY[part.partKey];
      const sprite = sprites.getSprite(part.partKey);

      this.drawPartAt(
        ctx,
        sprite,
        px,
        py,
        worldRotation,
        drawSize,
        partDef.glowColor,
        part.glowPhase
      );
    }
  }

  private drawPartAt(
    ctx: CanvasRenderingContext2D,
    sprite: CanvasImageSource,
    x: number,
    y: number,
    rotation: number,
    drawSize: number,
    glowColor: string | undefined,
    glowPhase: number
  ): void {
    ctx.save();

    if (glowColor) {
      const pulse = 0.85 + 0.15 * Math.sin(this.pulseTime * 2.2 + glowPhase);
      const glowRadius = drawSize * 0.48 * pulse;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, glowRadius);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.imageSmoothingEnabled = false;
    const roundedSize = Math.round(drawSize);
    ctx.drawImage(
      sprite,
      -roundedSize / 2,
      -roundedSize / 2,
      roundedSize,
      roundedSize
    );
    ctx.restore();
  }

  private renderGravityField(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 1.6);
    const ringRadius = this.gravityRadius;

    const aura = ctx.createRadialGradient(
      centerX,
      centerY,
      this.coreRadius * 0.6,
      centerX,
      centerY,
      ringRadius
    );
    aura.addColorStop(0, 'rgba(154, 144, 224, 0.09)');
    aura.addColorStop(0.75, 'rgba(130, 118, 206, 0.04)');
    aura.addColorStop(1, 'rgba(130, 118, 206, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
    ctx.fill();

    const dotCount = Math.max(36, Math.round(ringRadius * 0.42));
    const ringRotation = -this.pulseTime * 0.12;
    ctx.fillStyle = '#b9b1ee';
    ctx.globalAlpha = 0.22 + pulse * 0.12;

    for (let i = 0; i < dotCount; i++) {
      const angle = ringRotation + (i / dotCount) * Math.PI * 2;
      const dotX = Math.round(centerX + Math.cos(angle) * ringRadius);
      const dotY = Math.round(centerY + Math.sin(angle) * ringRadius);
      ctx.fillRect(dotX - 1, dotY - 1, 2, 2);
    }

    ctx.globalAlpha = 1;
  }

  private renderRockSprite(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number
  ): void {
    const bounceT = Math.min(1, this.rockBounceAge / ROCK_BOUNCE_DURATION_SEC);
    const rockScale = 1 + Math.sin(bounceT * Math.PI) * 0.07;
    const drawSize = Math.round(SPRITE_SIZE * RENDER_SCALE * rockScale);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(this.rotation);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  private createPixelRockSprite(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_SIZE;
    canvas.height = SPRITE_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return canvas;
    }

    const cx = 15.5;
    const cy = 15.5;
    const craters = [
      { x: 11.5, y: 12.5, r: 2.4 },
      { x: 19.5, y: 17.5, r: 2.9 },
      { x: 14.5, y: 20.5, r: 1.7 },
      { x: 18.5, y: 10.5, r: 1.5 },
    ];

    const grid: number[][] = Array.from({ length: SPRITE_SIZE }, () =>
      Array.from({ length: SPRITE_SIZE }, () => 0)
    );

    for (let y = 0; y < SPRITE_SIZE; y++) {
      for (let x = 0; x < SPRITE_SIZE; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const angle = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);

        const lump =
          Math.sin(angle * 3 + 0.4) * 1.15 +
          Math.cos(angle * 5 - 0.8) * 0.65 +
          Math.sin(angle * 2 + 1.9) * 0.55;
        const radius = 11.4 + lump;

        if (dist <= radius) {
          const light = (-dx * 0.7 - dy * 0.7) / Math.max(radius, 1);
          let colorIdx = 3;
          if (light > 0.36) {
            colorIdx = 4;
          } else if (light < -0.22) {
            colorIdx = 2;
          }

          if (light > 0.66 && dist > radius - 2.4) {
            colorIdx = 5;
          }

          for (const crater of craters) {
            const cdx = x - crater.x;
            const cdy = y - crater.y;
            const cdist = Math.hypot(cdx, cdy);
            if (cdist < crater.r * 0.78) {
              colorIdx = 2;
            } else if (cdist < crater.r && cdx + cdy > 0.3) {
              colorIdx = 4;
            }
          }

          const row = grid[y];
          if (row) {
            row[x] = colorIdx;
          }
        }
      }
    }

    for (let y = 1; y < SPRITE_SIZE - 1; y++) {
      for (let x = 1; x < SPRITE_SIZE - 1; x++) {
        if (grid[y]?.[x] !== 0) {
          continue;
        }
        const touchesBody =
          grid[y - 1]?.[x] !== 0 ||
          grid[y + 1]?.[x] !== 0 ||
          grid[y]?.[x - 1] !== 0 ||
          grid[y]?.[x + 1] !== 0;
        if (touchesBody) {
          const row = grid[y];
          if (row) {
            row[x] = 1;
          }
        }
      }
    }

    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < SPRITE_SIZE; y++) {
      for (let x = 0; x < SPRITE_SIZE; x++) {
        const idx = grid[y]?.[x] ?? 0;
        if (idx === 0) {
          continue;
        }
        const color = ROCK_PALETTE[idx];
        if (!color) {
          continue;
        }
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    return canvas;
  }
}
