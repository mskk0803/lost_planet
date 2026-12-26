import { useCallback, useMemo, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { PlanetShowcaseModal } from './components/PlanetShowcaseModal';
import { PlayHud } from './components/PlayHud';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine, TIMED_MODE_DURATION_SEC } from './game/GameEngine';
import type {
  CompletedPlanetSnapshot,
  GameHudSnapshot,
  GameMode,
} from './game/types';

const INITIAL_HUD: GameHudSnapshot = {
  phase: 'title',
  mode: 'timed',
  remainingSeconds: TIMED_MODE_DURATION_SEC,
  attachedCount: 0,
  lastCollectedPartName: null,
};

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [completedResult, setCompletedResult] =
    useState<CompletedPlanetSnapshot | null>(null);

  const handleEngineReady = useCallback((engine: GameEngine | null) => {
    engineRef.current = engine;
  }, []);

  const engineCallbacks = useMemo(
    () => ({
      onHudChange: (snapshot: GameHudSnapshot) => {
        setHud(snapshot);
      },
      onComplete: (result: CompletedPlanetSnapshot) => {
        setCompletedResult(result);
      },
    }),
    []
  );

  const handleStartMode = useCallback((mode: GameMode) => {
    setCompletedResult(null);
    engineRef.current?.startGame(mode);
  }, []);

  const handleCompleteNow = useCallback(() => {
    engineRef.current?.completeGame();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setCompletedResult(null);
    engineRef.current?.returnToTitle();
  }, []);

  return (
    <main className="app-shell">
      <GameCanvas onEngineReady={handleEngineReady} callbacks={engineCallbacks} />

      {hud.phase === 'title' && <TitleOverlay onSelectMode={handleStartMode} />}

      {hud.phase === 'playing' && (
        <PlayHud
          hud={hud}
          onComplete={handleCompleteNow}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {hud.phase === 'completed' && completedResult && (
        <PlanetShowcaseModal
          result={completedResult}
          onReplay={handleStartMode}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
