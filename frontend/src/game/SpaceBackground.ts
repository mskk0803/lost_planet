import type { Vec2, ViewportSize } from './types';

interface DistantStar {
  /** Normalized base coordinate [0, 1] */
  nx: number;
  ny: number;
  /** Pixel size (1 or 2) */
  size: number;
  /** Depth parallax multiplier */
  parallax: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  color: string;
}

const NOISE_TILE_SIZE = 160;
const NOISE_FRAME_COUNT = 4;
const NOISE_FRAME_INTERVAL_SEC = 1 / 8; // Subtle analog film cadence (~8fps)
const STAR_COLORS = ['#dcd7f7', '#b9b4e8', '#f5e9d3', '#9db7e8'];
const PARALLAX_LAYERS = [0.12, 0.28, 0.52] as const;

function positiveMod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

/**
 * Renders the deep blue-violet night sky, parallax distant pixel stars,
 * and pre-baked analog grain noise overlay.
 */
export class SpaceBackground {
  private readonly noiseTiles: HTMLCanvasElement[] = [];
  private readonly stars: DistantStar[] = [];
  private elapsedTime = 0;
  private noiseTimer = 0;
  private noiseFrameIndex = 0;
  private noiseOffsetX = 0;
  private noiseOffsetY = 0;

  constructor() {
    this.createNoiseTiles();
    this.createDistantStars(72);
  }

  public update(dt: number): void {
    this.elapsedTime += dt;
    this.noiseTimer += dt;

    if (this.noiseTimer >= NOISE_FRAME_INTERVAL_SEC) {
      this.noiseTimer %= NOISE_FRAME_INTERVAL_SEC;
      this.noiseFrameIndex = (this.noiseFrameIndex + 1) % this.noiseTiles.length;
      this.noiseOffsetX = Math.floor(Math.random() * NOISE_TILE_SIZE);
      this.noiseOffsetY = Math.floor(Math.random() * NOISE_TILE_SIZE);
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportSize,
    cameraPosition: Readonly<Vec2> = { x: 0, y: 0 }
  ): void {
    const { width, height } = viewport;
    if (width <= 0 || height <= 0) {
      return;
    }

    ctx.imageSmoothingEnabled = false;

    this.renderSkyGradient(ctx, width, height);
    this.renderDistantStars(ctx, width, height, cameraPosition);
    this.renderAnalogNoise(ctx, width, height);
  }

  private renderSkyGradient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): void {
    // Deep blue-violet base (not pure black) for quiet cosmic warmth
    const linear = ctx.createLinearGradient(0, 0, 0, height);
    linear.addColorStop(0, '#120f2b');
    linear.addColorStop(0.55, '#19153a');
    linear.addColorStop(1, '#100d24');
    ctx.fillStyle = linear;
    ctx.fillRect(0, 0, width, height);

    // Soft nebula-like vignette glow in the center
    const centerX = width * 0.5;
    const centerY = height * 0.48;
    const radius = Math.max(width, height) * 0.65;
    const radial = ctx.createRadialGradient(
      centerX,
      centerY,
      radius * 0.05,
      centerX,
      centerY,
      radius
    );
    radial.addColorStop(0, 'rgba(62, 48, 118, 0.24)');
    radial.addColorStop(0.55, 'rgba(34, 27, 74, 0.12)');
    radial.addColorStop(1, 'rgba(8, 6, 20, 0.36)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);
  }

  private renderDistantStars(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cameraPosition: Readonly<Vec2>
  ): void {
    ctx.save();
    for (const star of this.stars) {
      const twinkle =
        0.72 + 0.28 * Math.sin(this.elapsedTime * star.twinkleSpeed + star.twinklePhase);
      ctx.globalAlpha = star.baseAlpha * twinkle;
      ctx.fillStyle = star.color;

      const x = Math.floor(
        positiveMod(star.nx * width - cameraPosition.x * star.parallax, width)
      );
      const y = Math.floor(
        positiveMod(star.ny * height - cameraPosition.y * star.parallax, height)
      );
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.restore();
  }

  private renderAnalogNoise(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): void {
    const tile = this.noiseTiles[this.noiseFrameIndex];
    if (!tile) {
      return;
    }

    const pattern = ctx.createPattern(tile, 'repeat');
    if (!pattern) {
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.055;
    ctx.translate(-this.noiseOffsetX, -this.noiseOffsetY);
    ctx.fillStyle = pattern;
    ctx.fillRect(
      this.noiseOffsetX,
      this.noiseOffsetY,
      width + NOISE_TILE_SIZE,
      height + NOISE_TILE_SIZE
    );
    ctx.restore();
  }

  private createNoiseTiles(): void {
    for (let i = 0; i < NOISE_FRAME_COUNT; i++) {
      const tile = document.createElement('canvas');
      tile.width = NOISE_TILE_SIZE;
      tile.height = NOISE_TILE_SIZE;
      const tileCtx = tile.getContext('2d');
      if (!tileCtx) {
        continue;
      }

      const imageData = tileCtx.createImageData(NOISE_TILE_SIZE, NOISE_TILE_SIZE);
      const data = imageData.data;

      // Coarse 2x2 pixel grain blocks for an analog pixel-art feel
      for (let y = 0; y < NOISE_TILE_SIZE; y += 2) {
        for (let x = 0; x < NOISE_TILE_SIZE; x += 2) {
          const lum = Math.random() > 0.5 ? 232 : 38;
          const alpha = Math.floor(80 + Math.random() * 145);

          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              const px = x + dx;
              const py = y + dy;
              const idx = (py * NOISE_TILE_SIZE + px) * 4;
              // Slightly cool-violet tinted grain
              data[idx] = lum;
              data[idx + 1] = Math.max(0, lum - 8);
              data[idx + 2] = Math.min(255, lum + 14);
              data[idx + 3] = alpha;
            }
          }
        }
      }

      tileCtx.putImageData(imageData, 0, 0);
      this.noiseTiles.push(tile);
    }
  }

  private createDistantStars(count: number): void {
    // Deterministic PRNG so the starfield feels composed and calm
    let seed = 20261226;
    const nextRand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const colorIndex = Math.floor(nextRand() * STAR_COLORS.length);
      const layerRoll = nextRand();
      const layerIndex = layerRoll < 0.55 ? 0 : layerRoll < 0.85 ? 1 : 2;
      const parallax = PARALLAX_LAYERS[layerIndex] ?? 0.12;

      this.stars.push({
        nx: nextRand(),
        ny: nextRand(),
        size: layerIndex === 2 && nextRand() > 0.45 ? 2 : 1,
        parallax,
        baseAlpha: 0.18 + layerIndex * 0.1 + nextRand() * 0.28,
        twinkleSpeed: 0.4 + nextRand() * 1.1,
        twinklePhase: nextRand() * Math.PI * 2,
        color: STAR_COLORS[colorIndex] ?? '#dcd7f7',
      });
    }
  }
}
