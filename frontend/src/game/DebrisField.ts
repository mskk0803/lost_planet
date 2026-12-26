import {
  PARTS_BY_KEY,
  pickWeightedRandomPart,
  type PartKey,
} from './partsCatalog';
import { PART_SPRITE_SIZE, PartSpriteRegistry } from './PartSpriteRegistry';
import type { Vec2, ViewportSize } from './types';

export interface DriftingDebris {
  id: number;
  partKey: PartKey;
  position: Vec2;
  velocity: Vec2;
  rotation: number;
  angularVelocity: number;
  scale: number;
  age: number;
  glowPhase: number;
}

const MIN_ACTIVE_DEBRIS = 5;
const TARGET_ACTIVE_DEBRIS = 6;
const MAX_ACTIVE_DEBRIS = 7;

const DEBRIS_RENDER_SCALE = 2; // 32x32 pixel art -> 64x64 CSS px (matches PlayerRock pixel grid)
const MIN_DEBRIS_SPACING = 120;
const FADE_IN_DURATION_SEC = 0.65;
const SPAWN_INTERVAL_SEC = 0.45;
const DRIFT_SPEED_MIN = 6;
const DRIFT_SPEED_MAX = 18;

/**
 * Spawns, drifts, despawns, and renders floating space debris.
 * Keeps concurrent count strictly within 5-7 items to preserve quiet cosmic space.
 */
export class DebrisField {
  private readonly sprites: PartSpriteRegistry;
  private readonly items: DriftingDebris[] = [];
  private nextId = 1;
  private hasInitialized = false;
  private spawnCooldown = 0;

  constructor(sprites: PartSpriteRegistry) {
    this.sprites = sprites;
  }

  public getItems(): readonly DriftingDebris[] {
    return this.items;
  }

  public removeById(id: number): DriftingDebris | null {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) {
      return null;
    }
    const [removed] = this.items.splice(index, 1);
    return removed ?? null;
  }

  public clear(): void {
    this.items.length = 0;
    this.hasInitialized = false;
    this.spawnCooldown = 0;
  }

  public update(
    dt: number,
    cameraPos: Readonly<Vec2>,
    playerPos: Readonly<Vec2>,
    playerVelocity: Readonly<Vec2>,
    playerGravityRadius: number,
    viewport: Readonly<ViewportSize>
  ): void {
    if (viewport.width <= 0 || viewport.height <= 0) {
      return;
    }

    if (!this.hasInitialized) {
      this.spawnInitialField(cameraPos, playerPos, playerGravityRadius, viewport);
      this.hasInitialized = true;
    }

    const halfDiag = Math.hypot(viewport.width * 0.5, viewport.height * 0.5);
    const despawnRadius = halfDiag + 180;

    // Update motion & cull far-away debris
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (!item) {
        continue;
      }

      item.age += dt;
      item.position.x += item.velocity.x * dt;
      item.position.y += item.velocity.y * dt;
      item.rotation += item.angularVelocity * dt;

      const distFromCamera = Math.hypot(
        item.position.x - cameraPos.x,
        item.position.y - cameraPos.y
      );
      if (distFromCamera > despawnRadius) {
        this.items.splice(i, 1);
      }
    }

    // Gently maintain 5-7 debris items in space
    this.spawnCooldown = Math.max(0, this.spawnCooldown - dt);
    const desiredCount =
      this.items.length < MIN_ACTIVE_DEBRIS
        ? TARGET_ACTIVE_DEBRIS
        : Math.min(MAX_ACTIVE_DEBRIS, TARGET_ACTIVE_DEBRIS);

    if (this.items.length < desiredCount && this.spawnCooldown <= 0) {
      this.spawnAtPerimeter(
        cameraPos,
        playerPos,
        playerVelocity,
        playerGravityRadius,
        viewport
      );
      this.spawnCooldown = SPAWN_INTERVAL_SEC;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    worldToScreen: (pos: Readonly<Vec2>) => Vec2,
    viewport: Readonly<ViewportSize>
  ): void {
    const drawSize = PART_SPRITE_SIZE * DEBRIS_RENDER_SCALE;
    const cullMargin = drawSize + 24;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    for (const item of this.items) {
      const screenPos = worldToScreen(item.position);
      if (
        screenPos.x < -cullMargin ||
        screenPos.x > viewport.width + cullMargin ||
        screenPos.y < -cullMargin ||
        screenPos.y > viewport.height + cullMargin
      ) {
        continue;
      }

      const alpha = Math.min(1, item.age / FADE_IN_DURATION_SEC);
      const partDef = PARTS_BY_KEY[item.partKey];
      const sprite = this.sprites.getSprite(item.partKey);
      const cx = Math.round(screenPos.x);
      const cy = Math.round(screenPos.y);

      ctx.save();
      ctx.globalAlpha = alpha;

      // Subtle atmospheric glow for gems, neon signs, glowing bottles, etc.
      if (partDef.glowColor) {
        const pulse = 0.84 + 0.16 * Math.sin(item.age * 2.1 + item.glowPhase);
        const glowRadius = 30 * item.scale * pulse;
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowRadius);
        glow.addColorStop(0, partDef.glowColor);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(cx, cy);
      ctx.rotate(item.rotation);
      ctx.imageSmoothingEnabled = false;

      const scaledSize = Math.round(drawSize * item.scale);
      ctx.drawImage(
        sprite,
        -scaledSize / 2,
        -scaledSize / 2,
        scaledSize,
        scaledSize
      );

      ctx.restore();
    }

    ctx.restore();
  }

  private spawnInitialField(
    cameraPos: Readonly<Vec2>,
    playerPos: Readonly<Vec2>,
    playerGravityRadius: number,
    viewport: Readonly<ViewportSize>
  ): void {
    const safeInnerRadius = playerGravityRadius + 56;
    const maxRadius = Math.max(
      safeInnerRadius + 80,
      Math.min(viewport.width, viewport.height) * 0.45
    );

    // Spread initial 6 items calmly across angular sectors
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < TARGET_ACTIVE_DEBRIS; i++) {
      let chosenPos: Vec2 | null = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const sectorAngle =
          baseAngle +
          (i / TARGET_ACTIVE_DEBRIS) * Math.PI * 2 +
          (Math.random() - 0.5) * 0.55;
        const dist =
          safeInnerRadius + Math.random() * (maxRadius - safeInnerRadius);
        const candidate: Vec2 = {
          x: cameraPos.x + Math.cos(sectorAngle) * dist,
          y: cameraPos.y + Math.sin(sectorAngle) * dist,
        };

        if (this.hasEnoughSpacing(candidate, playerPos, safeInnerRadius)) {
          chosenPos = candidate;
          break;
        }
      }

      if (!chosenPos) {
        const fallbackAngle = baseAngle + (i / TARGET_ACTIVE_DEBRIS) * Math.PI * 2;
        chosenPos = {
          x: cameraPos.x + Math.cos(fallbackAngle) * (safeInnerRadius + 40),
          y: cameraPos.y + Math.sin(fallbackAngle) * (safeInnerRadius + 40),
        };
      }

      const driftAngle = Math.random() * Math.PI * 2;
      const driftSpeed =
        DRIFT_SPEED_MIN + Math.random() * (DRIFT_SPEED_MAX - DRIFT_SPEED_MIN);
      this.addDebrisItem(chosenPos, {
        x: Math.cos(driftAngle) * driftSpeed,
        y: Math.sin(driftAngle) * driftSpeed,
      });
    }
  }

  private spawnAtPerimeter(
    cameraPos: Readonly<Vec2>,
    playerPos: Readonly<Vec2>,
    playerVelocity: Readonly<Vec2>,
    playerGravityRadius: number,
    viewport: Readonly<ViewportSize>
  ): void {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const spawnRingRadius = Math.hypot(halfW, halfH) + 54;
    const speed = Math.hypot(playerVelocity.x, playerVelocity.y);
    const moveAngle = Math.atan2(playerVelocity.y, playerVelocity.x);

    let chosenPos: Vec2 | null = null;
    for (let attempt = 0; attempt < 14; attempt++) {
      // Bias spawns gently ahead of the player's travel direction when drifting
      const angle =
        speed > 35
          ? moveAngle + (Math.random() - 0.5) * Math.PI * 0.95
          : Math.random() * Math.PI * 2;
      const radiusJitter = spawnRingRadius + Math.random() * 56;
      const candidate: Vec2 = {
        x: cameraPos.x + Math.cos(angle) * radiusJitter,
        y: cameraPos.y + Math.sin(angle) * radiusJitter,
      };

      if (this.hasEnoughSpacing(candidate, playerPos, playerGravityRadius + 40)) {
        chosenPos = candidate;
        break;
      }
    }

    if (!chosenPos) {
      return;
    }

    // Drift gently inward/tangentially so new debris enters the quiet frame naturally
    const inwardAngle =
      Math.atan2(cameraPos.y - chosenPos.y, cameraPos.x - chosenPos.x) +
      (Math.random() - 0.5) * 1.1;
    const driftSpeed =
      DRIFT_SPEED_MIN + Math.random() * (DRIFT_SPEED_MAX - DRIFT_SPEED_MIN);

    this.addDebrisItem(chosenPos, {
      x: Math.cos(inwardAngle) * driftSpeed,
      y: Math.sin(inwardAngle) * driftSpeed,
    });
  }

  private addDebrisItem(position: Vec2, velocity: Vec2): void {
    const activeKeys = new Set<PartKey>(this.items.map((item) => item.partKey));
    const part = pickWeightedRandomPart(activeKeys);

    this.items.push({
      id: this.nextId++,
      partKey: part.key,
      position,
      velocity,
      rotation: Math.random() * Math.PI * 2,
      angularVelocity: (Math.random() - 0.5) * 0.7,
      scale: 1,
      age: 0,
      glowPhase: Math.random() * Math.PI * 2,
    });
  }

  private hasEnoughSpacing(
    candidate: Readonly<Vec2>,
    playerPos: Readonly<Vec2>,
    minPlayerDistance: number
  ): boolean {
    if (
      Math.hypot(candidate.x - playerPos.x, candidate.y - playerPos.y) <
      minPlayerDistance
    ) {
      return false;
    }

    for (const existing of this.items) {
      const dist = Math.hypot(
        candidate.x - existing.position.x,
        candidate.y - existing.position.y
      );
      if (dist < MIN_DEBRIS_SPACING) {
        return false;
      }
    }

    return true;
  }
}
