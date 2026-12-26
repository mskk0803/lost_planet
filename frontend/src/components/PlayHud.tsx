import type { GameHudSnapshot } from '../game/types';

interface PlayHudProps {
  hud: GameHudSnapshot;
  isNewDiscovery: boolean;
  onComplete: () => void;
  onReturnTitle: () => void;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PlayHud({
  hud,
  isNewDiscovery,
  onComplete,
  onReturnTitle,
}: PlayHudProps) {
  const isTimed = hud.mode === 'timed';
  const isLowTime = isTimed && hud.remainingSeconds <= 10;

  return (
    <div className="hud-layer" aria-label="プレイHUD">
      <header className="hud-top">
        <div className="hud-status-group">
          <div
            className={`hud-pill hud-timer ${isLowTime ? 'hud-timer--low' : ''}`}
            aria-live="polite"
          >
            <span className="hud-label">
              {isTimed ? 'TIME' : 'MODE'}
            </span>
            <span className="hud-value">
              {isTimed ? formatTimer(hud.remainingSeconds) : '∞ 無限漂流'}
            </span>
          </div>

          <div className="hud-pill">
            <span className="hud-label">PARTS</span>
            <span className="hud-value">{hud.attachedCount}</span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className="hud-button hud-button--primary"
            onClick={onComplete}
          >
            {isTimed ? '途中で完成する' : '星を完成させる'}
          </button>
          <button
            type="button"
            className="hud-button hud-button--ghost"
            onClick={onReturnTitle}
          >
            タイトルへ
          </button>
        </div>
      </header>

      <footer className="hud-bottom">
        {hud.lastCollectedPartName ? (
          <div
            className="hud-toast"
            key={`${hud.attachedCount}-${hud.lastCollectedPartName}`}
          >
            {isNewDiscovery && <span className="hud-new-badge">NEW</span>}
            <span>+ {hud.lastCollectedPartName}</span>
          </div>
        ) : (
          <div className="hud-guide">
            宇宙をドラッグしてデブリに近づこう ・ くっついたパーツは外へ引いてはがせます
          </div>
        )}
      </footer>
    </div>
  );
}
