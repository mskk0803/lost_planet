import type { CompletedPlanetSnapshot, GameMode } from '../game/types';

interface CompletedOverlayProps {
  result: CompletedPlanetSnapshot;
  onReplay: (mode: GameMode) => void;
  onReturnTitle: () => void;
}

export function CompletedOverlay({
  result,
  onReplay,
  onReturnTitle,
}: CompletedOverlayProps) {
  const modeLabel = result.mode === 'timed' ? '60秒モード' : '無限漂流モード';

  return (
    <section className="completed-dock" aria-label="惑星完成">
      <div className="completed-card">
        <p className="completed-eyebrow">PLANET COMPLETE</p>
        <h2 className="completed-title">あなたの星ができました</h2>
        <p className="completed-meta">
          {modeLabel} ・ 集めたパーツ {result.partsData.length} 個 ・ 漂流{' '}
          {result.elapsedSeconds} 秒
        </p>

        <div className="completed-actions">
          <button
            type="button"
            className="hud-button hud-button--primary"
            onClick={() => onReplay(result.mode)}
          >
            もう一度あそぶ
          </button>
          <button
            type="button"
            className="hud-button hud-button--ghost"
            onClick={onReturnTitle}
          >
            タイトルへ戻る
          </button>
        </div>
      </div>
    </section>
  );
}
