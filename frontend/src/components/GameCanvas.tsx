import { useEffect, useRef } from 'react';
import { GameEngine, type GameEngineCallbacks } from '../game/GameEngine';

interface GameCanvasProps {
  onEngineReady: (engine: GameEngine | null) => void;
  callbacks: GameEngineCallbacks;
}

/**
 * Thin React host for the HTML5 Canvas 2D GameEngine.
 * Keeps all 60fps loop and rendering work outside React state.
 */
export function GameCanvas({ onEngineReady, callbacks }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const callbacksRef = useRef<GameEngineCallbacks>(callbacks);

  callbacksRef.current = callbacks;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const engine = new GameEngine(canvas, {
      onHudChange: (snapshot) => callbacksRef.current.onHudChange?.(snapshot),
      onPartCollected: (partKey) =>
        callbacksRef.current.onPartCollected?.(partKey),
      onComplete: (result) => callbacksRef.current.onComplete?.(result),
    });

    engineRef.current = engine;
    onEngineReady(engine);
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngineReady(null);
    };
  }, [onEngineReady]);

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
