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
}
