import type { PartKey } from './partsCatalog';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PointerState {
  isDown: boolean;
  pointerId: number | null;
  position: Vec2;
  previousPosition: Vec2;
  delta: Vec2;
  lastMoveTime: number;
}

/**
 * Matches the `planets.mode` values defined in docs/design.md.
 */
export type GameMode = 'timed' | 'endless';

export type GamePhase = 'title' | 'playing' | 'completed';

/**
 * Matches the `planets.parts_data` JSONB schema defined in docs/design.md.
 */
export interface PlanetPartData {
  part_key: PartKey;
  angle: number;
  distance: number;
  rotation: number;
  scale: number;
}

/**
 * Low-frequency snapshot emitted to React only when discrete HUD values change
 * (never per-frame).
 */
export interface GameHudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  remainingSeconds: number;
  attachedCount: number;
  lastCollectedPartName: string | null;
}

export interface CompletedPlanetSnapshot {
  mode: GameMode;
  partsData: PlanetPartData[];
  elapsedSeconds: number;
}
