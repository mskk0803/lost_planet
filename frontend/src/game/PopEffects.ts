import type { Vec2 } from './types';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

interface PopBurst {
  origin: Vec2;
  age: number;
  duration: number;
  ringMaxRadius: number;
  ringColor: string;
  sparks: SparkParticle[];
}

const DEFAULT_RING_COLOR = '#e4dcff';
const DETACH_RING_COLOR = '#ffd6a8';
const SPARK_PALETTE = ['#ffffff', '#e6ddff', '#ffe9a8', '#b8f0ff'];

/**
 * Renders lightweight pixel-art "shupon!" attach pops and detach flick sparks
 * in world space.
 */
export class PopEffects {
  private readonly bursts: PopBurst[] = [];

  public spawnAttachPop(worldPos: Readonly<Vec2>, accentColor?: string): void {
    const sparks: SparkParticle[] = [];
    const sparkCount = 6;
    const baseAngle = Math.random() * Math.PI * 2;

    for (let i = 0; i < sparkCount; i++) {
      const angle =
        baseAngle + (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 42 + Math.random() * 54;
      sparks.push({
        x: worldPos.x,
        y: worldPos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: i % 2 === 0 ? 3 : 2,
        color:
          accentColor && i % 2 === 0
            ? accentColor
            : (SPARK_PALETTE[i % SPARK_PALETTE.length] ?? '#ffffff'),
      });
    }

    this.bursts.push({
      origin: { x: worldPos.x, y: worldPos.y },
      age: 0,
      duration: 0.42,
      ringMaxRadius: 28,
      ringColor: accentColor ?? DEFAULT_RING_COLOR,
      sparks,
    });
  }

  public spawnDetachPop(
    worldPos: Readonly<Vec2>,
    outwardDir: Readonly<Vec2>,
    accentColor?: string
  ): void {
    const sparks: SparkParticle[] = [];
    const sparkCount = 5;
    const baseAngle = Math.atan2(outwardDir.y, outwardDir.x);

    for (let i = 0; i < sparkCount; i++) {
      const spread = (i / (sparkCount - 1) - 0.5) * 1.4;
      const angle = baseAngle + spread;
      const speed = 64 + Math.random() * 72;
      sparks.push({
        x: worldPos.x,
        y: worldPos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: i % 2 === 0 ? 3 : 2,
        color:
          accentColor && i % 2 === 0
            ? accentColor
            : (SPARK_PALETTE[i % SPARK_PALETTE.length] ?? '#ffffff'),
      });
    }

    this.bursts.push({
      origin: { x: worldPos.x, y: worldPos.y },
      age: 0,
      duration: 0.34,
      ringMaxRadius: 20,
      ringColor: accentColor ?? DETACH_RING_COLOR,
      sparks,
    });
  }

  public clear(): void {
    this.bursts.length = 0;
  }

  public update(dt: number): void {
    const drag = Math.exp(-5.2 * dt);

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      if (!burst) {
        continue;
      }

      burst.age += dt;
      if (burst.age >= burst.duration) {
        this.bursts.splice(i, 1);
        continue;
      }

      for (const spark of burst.sparks) {
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.vx *= drag;
        spark.vy *= drag;
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    worldToScreen: (pos: Readonly<Vec2>) => Vec2
  ): void {
    if (this.bursts.length === 0) {
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    for (const burst of this.bursts) {
      const t = Math.min(1, burst.age / burst.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const alpha = 1 - t;
      const center = worldToScreen(burst.origin);

      const radius = 6 + easeOut * burst.ringMaxRadius;
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = burst.ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(center.x), Math.round(center.y), radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = Math.min(1, alpha * 1.2);
      for (const spark of burst.sparks) {
        const pos = worldToScreen(spark);
        ctx.fillStyle = spark.color;
        ctx.fillRect(
          Math.round(pos.x - spark.size * 0.5),
          Math.round(pos.y - spark.size * 0.5),
          spark.size,
          spark.size
        );
      }
    }

    ctx.restore();
  }
}
