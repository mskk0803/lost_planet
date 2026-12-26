import { useEffect, useMemo, useRef, useState } from 'react';
import { PARTS_BY_KEY, type PartKey } from '../game/partsCatalog';
import { PlanetPreviewRenderer } from '../game/PlanetPreviewRenderer';
import type { CompletedPlanetSnapshot, GameMode } from '../game/types';

interface PlanetShowcaseModalProps {
  result: CompletedPlanetSnapshot;
  discoveredCount: number;
  totalPartsCount: number;
  onOpenDex: () => void;
  onReplay: (mode: GameMode) => void;
  onReturnTitle: () => void;
}

const POETIC_PREFIXES = [
  '夜更けの',
  '星屑の',
  '月明かりの',
  '誰かの',
  '静かな',
  '漂う',
  '眠る',
  '小さな',
];

const POETIC_SUFFIXES = ['惑星', '小惑星', '星', 'よりみち星', '標本星'];

function suggestPlanetName(result: CompletedPlanetSnapshot): string {
  const prefix =
    POETIC_PREFIXES[Math.floor(Math.random() * POETIC_PREFIXES.length)] ??
    '星屑の';
  const suffix =
    POETIC_SUFFIXES[Math.floor(Math.random() * POETIC_SUFFIXES.length)] ??
    '星';

  if (result.partsData.length === 0) {
    return `${prefix}小さな岩`;
  }

  const picked =
    result.partsData[Math.floor(Math.random() * result.partsData.length)];
  const partName = picked ? PARTS_BY_KEY[picked.part_key].name : 'かけら';
  const shortPartName = partName.replace(/（.*?）/g, '');
  return `${prefix}${shortPartName}${suffix}`;
}

function buildSafeFilename(title: string): string {
  const trimmed = title.trim() || 'nameless-planet';
  const sanitized = trimmed
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '-')
    .slice(0, 40);
  return `lost-planet-${sanitized}.png`;
}

export function PlanetShowcaseModal({
  result,
  discoveredCount,
  totalPartsCount,
  onOpenDex,
  onReplay,
  onReturnTitle,
}: PlanetShowcaseModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PlanetPreviewRenderer | null>(null);

  const [planetTitle, setPlanetTitle] = useState('');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const partSummary = useMemo(() => {
    const counts = new Map<PartKey, number>();
    for (const item of result.partsData) {
      counts.set(item.part_key, (counts.get(item.part_key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([key, count]) => ({
      key,
      name: PARTS_BY_KEY[key].name,
      count,
    }));
  }, [result.partsData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const renderer = new PlanetPreviewRenderer(canvas, result.partsData);
    rendererRef.current = renderer;
    renderer.start();

    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [result.partsData]);

  const handleRandomName = () => {
    setPlanetTitle(suggestPlanetName(result));
    setDownloadNotice(null);
  };

  const handleDownloadPng = () => {
    const renderer = rendererRef.current;
    if (!renderer) {
      return;
    }

    const dataUrl = renderer.exportPngDataUrl(planetTitle, result.mode);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = buildSafeFilename(planetTitle);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadNotice('PNG画像を保存しました');
  };

  const modeLabel = result.mode === 'timed' ? '60秒モード' : '無限漂流モード';

  return (
    <section
      className="showcase-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="惑星完成・鑑賞モーダル"
    >
      <div className="showcase-modal">
        <div className="showcase-preview-pane">
          <div className="showcase-canvas-frame">
            <canvas
              ref={canvasRef}
              aria-label="完成した惑星の自転プレビュー"
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                touchAction: 'none',
              }}
            />
          </div>
          <p className="showcase-preview-hint">
            ドラッグで惑星をくるくる回せます
          </p>
        </div>

        <div className="showcase-info-pane">
          <p className="showcase-eyebrow">PLANET COMPLETE</p>
          <h2 className="showcase-title">あなたの星ができました</h2>
          <p className="showcase-stats">
            {modeLabel} ・ パーツ {result.partsData.length} 個 ・ 漂流{' '}
            {result.elapsedSeconds} 秒
          </p>

          <div className="showcase-field">
            <div className="showcase-field-header">
              <label htmlFor="planet-title-input" className="showcase-label">
                惑星の名前
              </label>
              <button
                type="button"
                className="showcase-suggest-btn"
                onClick={handleRandomName}
              >
                おまかせ命名
              </button>
            </div>
            <input
              id="planet-title-input"
              type="text"
              className="showcase-input"
              maxLength={30}
              value={planetTitle}
              onChange={(event) => {
                setPlanetTitle(event.target.value);
                setDownloadNotice(null);
              }}
              placeholder="例：ネオンの眠る星"
            />
          </div>

          <div className="showcase-parts-section">
            <p className="showcase-label">くっついたデブリ</p>
            {partSummary.length > 0 ? (
              <ul className="showcase-part-chips">
                {partSummary.map((item) => (
                  <li key={item.key} className="showcase-part-chip">
                    <span>{item.name}</span>
                    {item.count > 1 && (
                      <span className="showcase-part-count">×{item.count}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="showcase-empty-parts">
                静かな小さな岩のまま、宇宙に佇んでいます。
              </p>
            )}
          </div>

          <div className="showcase-actions">
            <button
              type="button"
              className="hud-button hud-button--primary showcase-download-btn"
              onClick={handleDownloadPng}
            >
              PNG画像をダウンロード
            </button>

            {downloadNotice && (
              <p className="showcase-notice" role="status">
                {downloadNotice}
              </p>
            )}

            <div className="showcase-secondary-actions">
              <button
                type="button"
                className="hud-button hud-button--ghost"
                onClick={() => onReplay(result.mode)}
              >
                もう一度あそぶ
              </button>
              <button
                type="button"
                className="hud-button hud-button--ghost"
                onClick={onOpenDex}
              >
                図鑑 ({discoveredCount}/{totalPartsCount})
              </button>
              <button
                type="button"
                className="hud-button hud-button--ghost"
                onClick={onReturnTitle}
              >
                タイトルへ
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
