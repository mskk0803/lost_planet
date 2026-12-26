import { useEffect, useRef } from 'react';
import { GameEngine } from '../game/GameEngine';

/**
 * Thin React host for the HTML5 Canvas 2D GameEngine.
 * Keeps all 60fps loop and rendering work outside React state.
 */
export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const engine = new GameEngine(canvas);
    engine.start();

    return () => {
      engine.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Lost Planet space canvas"
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        touchAction: 'none',
      }}
    />
  );
}
