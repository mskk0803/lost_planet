import type { GameMode } from '../game/types';

interface TitleOverlayProps {
  discoveredCount: number;
  totalPartsCount: number;
  onSelectMode: (mode: GameMode) => void;
  onOpenDex: () => void;
}

export function TitleOverlay({
  discoveredCount,
  totalPartsCount,
  onSelectMode,
  onOpenDex,
}: TitleOverlayProps) {
  return (
    <section className="overlay-backdrop" aria-label="タイトル画面">
      <div className="title-card">
        <p className="title-eyebrow">SPACE DEBRIS PLANET MAKER</p>
        <h1 className="title-heading">LOST PLANET</h1>
        <p className="title-catchcopy">宇宙のごみが、宝物になる。</p>
        <p className="title-subcopy">
          静かな宇宙を漂うデブリを集めて、自分だけの小さな惑星をつくろう。
        </p>

        <div className="mode-grid">
          <button
            type="button"
            className="mode-button mode-button--timed"
            onClick={() => onSelectMode('timed')}
          >
            <span className="mode-badge">60 SEC</span>
            <span className="mode-title">60秒モード</span>
            <span className="mode-desc">
              限られた時間の中で、偶然出会ったデブリで星を編む
            </span>
          </button>

          <button
            type="button"
            className="mode-button mode-button--endless"
            onClick={() => onSelectMode('endless')}
          >
            <span className="mode-badge">ENDLESS</span>
            <span className="mode-title">無限漂流モード</span>
            <span className="mode-desc">
              時間を忘れてゆっくり漂い、好きなタイミングで完成させる
            </span>
          </button>
        </div>

        <div className="title-secondary-row">
          <button
            type="button"
            className="hud-button hud-button--ghost title-dex-button"
            onClick={onOpenDex}
          >
            <span>パーツ図鑑を見る</span>
            <span className="title-dex-count">
              {discoveredCount} / {totalPartsCount}
            </span>
          </button>
        </div>

        <div className="title-hints" aria-label="操作ガイド">
          <span>ドラッグ / スワイプ：宇宙を移動</span>
          <span className="hint-dot">・</span>
          <span>パーツを外へドラッグ：弾き飛ばす</span>
        </div>
      </div>
    </section>
  );
}
