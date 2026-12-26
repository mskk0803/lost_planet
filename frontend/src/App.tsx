import { useCallback, useMemo, useRef, useState } from 'react';
import { DexModal } from './components/DexModal';
import { GameCanvas } from './components/GameCanvas';
import { PlanetShowcaseModal } from './components/PlanetShowcaseModal';
import { PlayHud } from './components/PlayHud';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine, TIMED_MODE_DURATION_SEC } from './game/GameEngine';
import { PARTS_CATALOG, type PartKey } from './game/partsCatalog';
import type {
  CompletedPlanetSnapshot,
  GameHudSnapshot,
  GameMode,
} from './game/types';
import {
  loadDiscoveredParts,
  recordDiscoveredPart,
  type DiscoveredPartsMap,
} from './storage/dexStorage';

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
  const [discoveredParts, setDiscoveredParts] = useState<DiscoveredPartsMap>(() =>
    loadDiscoveredParts()
  );
  const [isNewDiscovery, setIsNewDiscovery] = useState(false);
  const [isDexOpen, setIsDexOpen] = useState(false);

  const handleEngineReady = useCallback((engine: GameEngine | null) => {
    engineRef.current = engine;
  }, []);

  const engineCallbacks = useMemo(
    () => ({
      onHudChange: (snapshot: GameHudSnapshot) => {
        setHud(snapshot);
      },
      onPartCollected: (partKey: PartKey) => {
        setDiscoveredParts((current) => {
          const { updated, isNew } = recordDiscoveredPart(current, partKey);
          setIsNewDiscovery(isNew);
          return updated;
        });
      },
      onComplete: (result: CompletedPlanetSnapshot) => {
        setCompletedResult(result);
      },
    }),
    []
  );

  const handleStartMode = useCallback((mode: GameMode) => {
    setIsDexOpen(false);
    setIsNewDiscovery(false);
    setCompletedResult(null);
    engineRef.current?.startGame(mode);
  }, []);

  const handleCompleteNow = useCallback(() => {
    engineRef.current?.completeGame();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setIsDexOpen(false);
    setIsNewDiscovery(false);
    setCompletedResult(null);
    engineRef.current?.returnToTitle();
  }, []);

  const discoveredCount = Object.keys(discoveredParts).length;
  const totalPartsCount = PARTS_CATALOG.length;

  return (
    <main className="app-shell">
      <GameCanvas onEngineReady={handleEngineReady} callbacks={engineCallbacks} />

      {hud.phase === 'title' && (
        <TitleOverlay
          discoveredCount={discoveredCount}
          totalPartsCount={totalPartsCount}
          onSelectMode={handleStartMode}
          onOpenDex={() => setIsDexOpen(true)}
        />
      )}

      {hud.phase === 'playing' && (
        <PlayHud
          hud={hud}
          isNewDiscovery={isNewDiscovery}
          onComplete={handleCompleteNow}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {hud.phase === 'completed' && completedResult && (
        <PlanetShowcaseModal
          result={completedResult}
          discoveredCount={discoveredCount}
          totalPartsCount={totalPartsCount}
          onOpenDex={() => setIsDexOpen(true)}
          onReplay={handleStartMode}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {isDexOpen && (
        <DexModal
          discoveredParts={discoveredParts}
          onClose={() => setIsDexOpen(false)}
        />
      )}
    </main>
  );
}
