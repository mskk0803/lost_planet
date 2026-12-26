import { useEffect, useRef } from 'react';
import type { PartKey } from '../game/partsCatalog';
import { PART_SPRITE_SIZE, PartSpriteRegistry } from '../game/PartSpriteRegistry';

interface PartSpriteIconProps {
  partKey: PartKey;
  sprites: PartSpriteRegistry;
  discovered: boolean;
  size: number;
  imageRevision: number;
}

const SILHOUETTE_COLOR = '#2e2754';

/**
 * Renders a crisp 32x32 pixel-art part icon (or exact pixel silhouette when undiscovered)
 * using Canvas 2D with `imageSmoothingEnabled = false`.
 */
export function PartSpriteIcon({
  partKey,
  sprites,
  discovered,
  size,
  imageRevision,
}: PartSpriteIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const sprite = sprites.getSprite(partKey);
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;

    if (discovered) {
      ctx.drawImage(sprite, 0, 0, size, size);
      return;
    }

    // Build crisp 32x32 silhouette first so pixel edges remain razor sharp
    const mask = document.createElement('canvas');
    mask.width = PART_SPRITE_SIZE;
    mask.height = PART_SPRITE_SIZE;
    const maskCtx = mask.getContext('2d');
    if (!maskCtx) {
      return;
    }

    maskCtx.imageSmoothingEnabled = false;
    maskCtx.drawImage(sprite, 0, 0, PART_SPRITE_SIZE, PART_SPRITE_SIZE);
    maskCtx.globalCompositeOperation = 'source-in';
    maskCtx.fillStyle = SILHOUETTE_COLOR;
    maskCtx.fillRect(0, 0, PART_SPRITE_SIZE, PART_SPRITE_SIZE);

    ctx.drawImage(mask, 0, 0, size, size);
  }, [partKey, sprites, discovered, size, imageRevision]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
        display: 'block',
      }}
    />
  );
}
