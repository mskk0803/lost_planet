export const ROCK_SPRITE_SIZE = 32;

const ROCK_PALETTE: Record<number, string> = {
  1: '#2a2444',
  2: '#554d75',
  3: '#7c739e',
  4: '#a79fc7',
  5: '#d6d0ed',
};

/**
 * Generates the shared 32x32 pixel-art core asteroid sprite used by both
 * live gameplay (`PlayerRock`) and planet showcase / PNG exports.
 */
export function createPixelRockSprite(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ROCK_SPRITE_SIZE;
  canvas.height = ROCK_SPRITE_SIZE;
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

  const grid: number[][] = Array.from({ length: ROCK_SPRITE_SIZE }, () =>
    Array.from({ length: ROCK_SPRITE_SIZE }, () => 0)
  );

  for (let y = 0; y < ROCK_SPRITE_SIZE; y++) {
    for (let x = 0; x < ROCK_SPRITE_SIZE; x++) {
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

  for (let y = 1; y < ROCK_SPRITE_SIZE - 1; y++) {
    for (let x = 1; x < ROCK_SPRITE_SIZE - 1; x++) {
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
  for (let y = 0; y < ROCK_SPRITE_SIZE; y++) {
    for (let x = 0; x < ROCK_SPRITE_SIZE; x++) {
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
