import { PARTS_CATALOG, type PartKey } from './partsCatalog';

export const PART_SPRITE_SIZE = 32;

const OUTLINE_COLOR = '#1b1630';

/**
 * Helper drawing context for building 32x32 pixel-art placeholder sprites
 * on a consistent integer pixel grid.
 */
class PixelArtBuilder {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = PART_SPRITE_SIZE;
    this.canvas.height = PART_SPRITE_SIZE;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create offscreen 2D context for sprite');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  public px(x: number, y: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    this.ctx.fillStyle = color;
    while (true) {
      this.ctx.fillRect(ix0, iy0, 1, 1);
      if (ix0 === ix1 && iy0 === iy1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public disc(cx: number, cy: number, radius: number, color: string): void {
    this.ctx.fillStyle = color;
    const r2 = radius * radius;
    const minX = Math.max(1, Math.floor(cx - radius));
    const maxX = Math.min(PART_SPRITE_SIZE - 2, Math.ceil(cx + radius));
    const minY = Math.max(1, Math.floor(cy - radius));
    const maxY = Math.min(PART_SPRITE_SIZE - 2, Math.ceil(cy + radius));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) {
          this.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  public diamond(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string
  ): void {
    this.ctx.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (Math.abs(x - cx) / rx + Math.abs(y - cy) / ry <= 1) {
          this.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  /**
   * Adds a crisp 1px dark outline around all non-transparent pixels
   * so sprites stand out clearly against the deep blue-violet space.
   */
  public applyOutline(outlineColor: string = OUTLINE_COLOR): HTMLCanvasElement {
    const img = this.ctx.getImageData(0, 0, PART_SPRITE_SIZE, PART_SPRITE_SIZE);
    const src = img.data;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = PART_SPRITE_SIZE;
    outCanvas.height = PART_SPRITE_SIZE;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) {
      return this.canvas;
    }

    outCtx.imageSmoothingEnabled = false;
    outCtx.fillStyle = outlineColor;

    const isOpaque = (x: number, y: number): boolean => {
      if (x < 0 || y < 0 || x >= PART_SPRITE_SIZE || y >= PART_SPRITE_SIZE) {
        return false;
      }
      return (src[(y * PART_SPRITE_SIZE + x) * 4 + 3] ?? 0) > 10;
    };

    for (let y = 0; y < PART_SPRITE_SIZE; y++) {
      for (let x = 0; x < PART_SPRITE_SIZE; x++) {
        if (isOpaque(x, y)) {
          continue;
        }
        if (
          isOpaque(x - 1, y) ||
          isOpaque(x + 1, y) ||
          isOpaque(x, y - 1) ||
          isOpaque(x, y + 1)
        ) {
          outCtx.fillRect(x, y, 1, 1);
        }
      }
    }

    outCtx.drawImage(this.canvas, 0, 0);
    return outCanvas;
  }
}

function drawPlaceholderSprite(key: PartKey): HTMLCanvasElement {
  const b = new PixelArtBuilder();

  switch (key) {
    // 1. 岩石系 (rock)
    case 'moon_piece': {
      b.disc(16, 16, 8, '#c8c3d9');
      b.disc(14, 14, 6, '#e2ddf2');
      b.disc(19, 19, 4.5, '#9d97b5');
      // Craters
      b.disc(13, 13, 2, '#9b95b3');
      b.px(12, 12, '#f5f2ff');
      b.disc(19, 17, 2.2, '#8680a1');
      b.px(18, 16, '#c8c3d9');
      b.disc(14, 20, 1.3, '#8680a1');
      break;
    }

    case 'ice_piece': {
      b.diamond(16, 16, 8, 9, '#7bd3f6');
      b.diamond(15, 14, 6, 7, '#b5ecff');
      b.rect(12, 11, 3, 6, '#e8fbff');
      b.line(18, 12, 21, 18, '#4ba5d4');
      b.line(11, 18, 17, 23, '#4ba5d4');
      b.px(13, 10, '#ffffff');
      b.px(19, 15, '#ffffff');
      break;
    }

    case 'moss_stone': {
      b.disc(16, 17, 7.5, '#7e7d8f');
      b.disc(14, 16, 5.5, '#9d9cb0');
      b.disc(19, 20, 4, '#5e5d70');
      // Soft green moss cap on top
      b.disc(14, 12, 4, '#569c5b');
      b.disc(18, 13, 3.2, '#6cb868');
      b.rect(12, 10, 5, 2, '#92d97e');
      b.px(11, 14, '#447d4b');
      b.px(20, 15, '#447d4b');
      break;
    }

    // 2. 鉱石系 (gem)
    case 'amethyst': {
      // Crystal cluster
      b.rect(13, 9, 6, 15, '#9f5cf5');
      b.rect(14, 7, 4, 3, '#c792ff');
      b.rect(15, 6, 2, 2, '#f1dcff');
      b.rect(16, 10, 3, 14, '#7338c4');
      // Side crystals
      b.rect(9, 14, 4, 10, '#8446db');
      b.rect(10, 12, 2, 3, '#c792ff');
      b.rect(19, 13, 4, 11, '#7338c4');
      b.rect(20, 11, 2, 3, '#b578ff');
      // Sparkle
      b.px(14, 11, '#ffffff');
      b.px(10, 15, '#f1dcff');
      break;
    }

    case 'diamond': {
      // Classic faceted brilliant cut
      b.rect(11, 10, 10, 4, '#b8f2ff');
      b.rect(9, 13, 14, 3, '#89dcfa');
      b.rect(11, 16, 10, 3, '#67c2ed');
      b.rect(13, 19, 6, 3, '#4da3d6');
      b.rect(15, 22, 2, 2, '#3d86bf');
      // Facet highlights
      b.rect(12, 10, 4, 3, '#ffffff');
      b.rect(13, 13, 3, 3, '#e3fbff');
      b.line(11, 14, 16, 22, '#e3fbff');
      b.line(20, 14, 16, 22, '#3d86bf');
      break;
    }

    case 'ruby': {
      b.diamond(16, 16, 7.5, 9, '#d92b5a');
      b.diamond(15, 15, 5, 6.5, '#ff4f7e');
      b.rect(13, 11, 3, 5, '#ff99b5');
      b.px(13, 11, '#fff0f5');
      b.line(18, 14, 21, 17, '#99183e');
      b.line(16, 21, 20, 18, '#99183e');
      break;
    }

    case 'sapphire': {
      b.diamond(16, 16, 7.5, 8.5, '#2d6ce0');
      b.diamond(15, 15, 5, 6, '#579eff');
      b.rect(13, 11, 3, 4, '#a6d2ff');
      b.px(13, 11, '#f0f8ff');
      b.line(19, 14, 21, 17, '#1b4299');
      b.line(16, 21, 20, 18, '#1b4299');
      break;
    }

    case 'bismuth': {
      // Stepped rainbow hopper crystal
      b.rect(8, 8, 16, 16, '#59e0c7');
      b.rect(10, 10, 12, 12, '#a366ff');
      b.rect(12, 12, 8, 8, '#ff7ec4');
      b.rect(14, 14, 4, 4, '#ffe478');
      b.rect(15, 15, 2, 2, '#322b59');
      // Corner step highlights
      b.rect(8, 8, 16, 1, '#b8fff0');
      b.rect(10, 10, 12, 1, '#dabaff');
      b.rect(12, 12, 8, 1, '#ffc4e5');
      break;
    }

    // 3. 看板系 (sign)
    case 'neon_sign': {
      // Dark metal frame with glowing pink/cyan neon tube
      b.rect(6, 10, 20, 12, '#2d274d');
      b.rect(7, 11, 18, 10, '#3e3566');
      // Glowing border
      b.rect(7, 11, 18, 1, '#ff66cc');
      b.rect(7, 20, 18, 1, '#ff66cc');
      b.rect(7, 11, 1, 10, '#ff66cc');
      b.rect(24, 11, 1, 10, '#ff66cc');
      // Neon glyphs (abstract retro lettering)
      b.rect(9, 14, 3, 4, '#66f5ff');
      b.px(10, 15, '#2d274d');
      b.rect(14, 14, 3, 4, '#ff94de');
      b.rect(19, 14, 3, 4, '#66f5ff');
      b.px(20, 16, '#2d274d');
      // Mounting pole stub
      b.rect(15, 22, 2, 4, '#7d7a96');
      break;
    }

    case 'arrow_sign': {
      // Blue traffic direction sign with crisp white arrow
      b.rect(7, 9, 18, 12, '#2864b8');
      b.rect(8, 10, 16, 10, '#3a7ee0');
      b.rect(8, 10, 16, 1, '#d9ecff');
      b.rect(8, 19, 16, 1, '#d9ecff');
      // White arrow pointing right
      b.rect(11, 14, 8, 2, '#ffffff');
      b.rect(17, 12, 2, 6, '#ffffff');
      b.rect(19, 13, 2, 4, '#ffffff');
      b.rect(21, 14, 1, 2, '#ffffff');
      // Sign post
      b.rect(15, 21, 2, 5, '#9ea4b8');
      break;
    }

    case 'bar_sign': {
      // Warm hanging tavern wooden board + glowing cocktail glass
      b.rect(7, 9, 18, 13, '#6e402c');
      b.rect(8, 10, 16, 11, '#8c553b');
      b.rect(8, 10, 16, 1, '#ffd275');
      // Hanging chain stubs
      b.rect(10, 7, 1, 2, '#b0adc4');
      b.rect(21, 7, 1, 2, '#b0adc4');
      // Glowing amber cocktail glass icon
      b.rect(13, 12, 6, 2, '#ffd670');
      b.rect(14, 14, 4, 2, '#ffb347');
      b.rect(15, 16, 2, 3, '#fff0c2');
      b.rect(13, 19, 6, 1, '#fff0c2');
      b.px(18, 11, '#ff7a90');
      break;
    }

    case 'traffic_light': {
      b.rect(11, 6, 10, 19, '#3e4254');
      b.rect(12, 7, 8, 17, '#52576e');
      // Red, Yellow, Green lamps
      b.rect(14, 8, 4, 4, '#ff5964');
      b.px(15, 9, '#ffc2c6');
      b.rect(14, 13, 4, 4, '#ffd15c');
      b.px(15, 14, '#fff4c4');
      b.rect(14, 18, 4, 4, '#59e8a0');
      b.px(15, 19, '#ccffe6');
      // Post
      b.rect(15, 25, 2, 3, '#888da3');
      break;
    }

    // 4. 宇宙飛行の破片 (space)
    case 'rocket': {
      // Nose cone
      b.rect(15, 6, 2, 2, '#e84a5f');
      b.rect(14, 8, 4, 2, '#e84a5f');
      // White hull
      b.rect(13, 10, 6, 11, '#e8edf5');
      b.rect(17, 10, 2, 11, '#b8c3d9');
      // Porthole window
      b.rect(14, 12, 4, 4, '#52b2ff');
      b.px(15, 13, '#d9f2ff');
      // Side fins
      b.rect(10, 17, 3, 5, '#e84a5f');
      b.rect(19, 17, 3, 5, '#c7364c');
      // Thruster nozzle & faint ember
      b.rect(14, 21, 4, 2, '#62687d');
      b.rect(15, 23, 2, 2, '#ffb74d');
      b.px(15, 25, '#ffe57f');
      break;
    }

    case 'satellite': {
      // Solar wings
      b.rect(5, 12, 7, 8, '#3875cc');
      b.rect(20, 12, 7, 8, '#3875cc');
      b.line(8, 12, 8, 19, '#7bb8ff');
      b.line(23, 12, 23, 19, '#7bb8ff');
      b.line(5, 16, 11, 16, '#7bb8ff');
      b.line(20, 16, 26, 16, '#7bb8ff');
      // Central foil body
      b.rect(13, 11, 6, 10, '#d9b45b');
      b.rect(14, 12, 4, 8, '#f5d77f');
      // Dish antenna
      b.rect(15, 8, 2, 3, '#c8d0e0');
      b.rect(13, 7, 6, 1, '#e8eef7');
      break;
    }

    case 'gps_satellite': {
      // Angled gold body + teal solar arrays + blinking signal dot
      b.rect(6, 11, 6, 9, '#2b8a99');
      b.rect(20, 11, 6, 9, '#2b8a99');
      b.rect(7, 13, 4, 2, '#66e0eb');
      b.rect(21, 13, 4, 2, '#66e0eb');
      b.rect(7, 17, 4, 2, '#66e0eb');
      b.rect(21, 17, 4, 2, '#66e0eb');
      // Hex-like core
      b.rect(12, 12, 8, 8, '#d4a346');
      b.rect(13, 13, 6, 6, '#f2cc6b');
      // Signal emitter below
      b.rect(14, 20, 4, 2, '#b8c4d9');
      b.rect(15, 22, 2, 2, '#73f0ff');
      b.px(15, 9, '#73f0ff');
      b.px(16, 9, '#73f0ff');
      break;
    }

    case 'probe': {
      // Voyager-inspired deep-space dish probe
      b.disc(16, 13, 6, '#dfe6f2');
      b.disc(16, 13, 4, '#b8c4db');
      b.rect(15, 11, 2, 4, '#6a748c');
      b.px(15, 9, '#ffdf78');
      // Boom & magnetometer arms
      b.line(16, 19, 16, 25, '#8a94ad');
      b.line(16, 19, 9, 23, '#b8c4db');
      b.line(16, 19, 23, 23, '#b8c4db');
      b.rect(13, 18, 6, 4, '#c79f4a');
      break;
    }

    // 5. 漂流物 (drift)
    case 'alien': {
      // Cute tiny green space visitor with antennae
      b.rect(12, 7, 1, 3, '#7de08b');
      b.rect(19, 7, 1, 3, '#7de08b');
      b.px(12, 6, '#c7ff9e');
      b.px(19, 6, '#c7ff9e');
      // Head
      b.disc(16, 14, 5.5, '#7de08b');
      b.disc(15, 13, 3.5, '#a4f5a8');
      // Big curious dark eyes with shine
      b.rect(12, 13, 3, 3, '#1e1938');
      b.rect(17, 13, 3, 3, '#1e1938');
      b.px(13, 13, '#ffffff');
      b.px(18, 13, '#ffffff');
      // Tiny body & waving arms
      b.rect(13, 19, 6, 5, '#5ec472');
      b.rect(10, 19, 3, 2, '#7de08b');
      b.rect(19, 19, 3, 2, '#7de08b');
      b.rect(13, 24, 2, 2, '#4ba660');
      b.rect(17, 24, 2, 2, '#4ba660');
      break;
    }

    case 'record': {
      // Vinyl disc with warm coral center label
      b.disc(16, 16, 8.5, '#252236');
      b.disc(16, 16, 6.5, '#332f4a');
      b.disc(16, 16, 5.5, '#252236');
      // Subtle vinyl sheen
      b.line(10, 11, 13, 14, '#565078');
      b.line(19, 18, 22, 21, '#565078');
      // Label & spindle hole
      b.disc(16, 16, 3.2, '#e86f68');
      b.px(15, 14, '#ffd4b8');
      b.rect(15, 15, 2, 2, '#1b1630');
      break;
    }

    case 'glowing_bottle': {
      // Cork stopper
      b.rect(14, 7, 4, 3, '#b87d4b');
      // Bottle neck & glass body
      b.rect(14, 10, 4, 3, '#a8e2f5');
      b.rect(11, 13, 10, 12, '#86cbe8');
      b.rect(12, 14, 8, 10, '#bceeff');
      // Warm glowing light inside
      b.rect(13, 17, 6, 6, '#ffe885');
      b.rect(14, 18, 4, 4, '#fff8c9');
      // Glass specular highlight
      b.rect(12, 15, 1, 7, '#ffffff');
      break;
    }

    case 'boombox': {
      // Handle
      b.rect(10, 9, 12, 2, '#9ca3b8');
      b.rect(10, 11, 2, 2, '#9ca3b8');
      b.rect(20, 11, 2, 2, '#9ca3b8');
      // Retro metallic chassis
      b.rect(6, 13, 20, 10, '#6a7087');
      b.rect(7, 14, 18, 8, '#8a91ab');
      // Left & right speakers
      b.disc(10, 18, 2.7, '#2c2940');
      b.px(10, 18, '#626885');
      b.disc(22, 18, 2.7, '#2c2940');
      b.px(22, 18, '#626885');
      // Center cassette deck
      b.rect(14, 15, 4, 5, '#34314a');
      b.rect(15, 16, 2, 2, '#ff8f70');
      // Top tuner dial
      b.rect(13, 13, 6, 1, '#7cf2d4');
      break;
    }
  }

  return b.applyOutline();
}

/**
 * Manages 32x32 pixel-art sprites for all 20 parts.
 * Automatically switches from procedural placeholders to custom PNG images
 * whenever `/assets/parts/{key}.png` (in `frontend/public/assets/parts/`) exists.
 */
export class PartSpriteRegistry {
  private readonly placeholders = new Map<PartKey, HTMLCanvasElement>();
  private readonly loadedImages = new Map<PartKey, HTMLImageElement>();
  private readonly loadListeners = new Set<() => void>();

  constructor() {
    for (const part of PARTS_CATALOG) {
      this.placeholders.set(part.key, drawPlaceholderSprite(part.key));
      this.tryLoadCustomImage(part.key, part.imagePath);
    }
  }

  public subscribeImageLoads(listener: () => void): () => void {
    this.loadListeners.add(listener);
    return () => {
      this.loadListeners.delete(listener);
    };
  }

  public getSprite(key: PartKey): CanvasImageSource {
    const customImage = this.loadedImages.get(key);
    if (customImage) {
      return customImage;
    }
    const placeholder = this.placeholders.get(key);
    if (placeholder) {
      return placeholder;
    }
    const fallback = drawPlaceholderSprite(key);
    this.placeholders.set(key, fallback);
    return fallback;
  }

  private tryLoadCustomImage(key: PartKey, imagePath: string): void {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.loadedImages.set(key, img);
        for (const listener of this.loadListeners) {
          listener();
        }
      }
    };
    img.onerror = () => {
      // Asset PNG not placed yet; keep procedural placeholder silently.
    };
    img.src = imagePath;
  }
}
