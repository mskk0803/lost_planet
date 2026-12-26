import { useEffect, useMemo, useState } from 'react';
import {
  PARTS_CATALOG,
  type PartCategory,
  type PartDefinition,
  type PartKey,
  type PartRarity,
} from '../game/partsCatalog';
import { PartSpriteRegistry } from '../game/PartSpriteRegistry';
import type { DiscoveredPartsMap } from '../storage/dexStorage';
import { PartSpriteIcon } from './PartSpriteIcon';

interface DexModalProps {
  discoveredParts: DiscoveredPartsMap;
  onClose: () => void;
}

type CategoryFilter = 'all' | PartCategory;

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'rock', label: '岩石系' },
  { id: 'gem', label: '鉱石系' },
  { id: 'sign', label: '看板系' },
  { id: 'space', label: '宇宙飛行の破片' },
  { id: 'drift', label: '漂流物' },
];

const CATEGORY_LABELS: Record<PartCategory, string> = {
  rock: '岩石系',
  gem: '鉱石系',
  sign: '看板系',
  space: '宇宙飛行の破片',
  drift: '漂流物',
};

const RARITY_LABELS: Record<PartRarity, string> = {
  1: '★ コモン',
  2: '★★ レア',
  3: '★★★ 激レア',
};

function formatDiscoveredDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function DexModal({ discoveredParts, onClose }: DexModalProps) {
  const sprites = useMemo(() => new PartSpriteRegistry(), []);
  const [imageRevision, setImageRevision] = useState(0);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [selectedKey, setSelectedKey] = useState<PartKey>(PARTS_CATALOG[0]!.key);

  useEffect(() => {
    return sprites.subscribeImageLoads(() => {
      setImageRevision((rev) => rev + 1);
    });
  }, [sprites]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const discoveredCount = Object.keys(discoveredParts).length;
  const totalCount = PARTS_CATALOG.length;
  const completionPct = Math.round((discoveredCount / totalCount) * 100);

  const visibleParts = useMemo<readonly PartDefinition[]>(() => {
    if (activeCategory === 'all') {
      return PARTS_CATALOG;
    }
    return PARTS_CATALOG.filter((part) => part.category === activeCategory);
  }, [activeCategory]);

  const selectedPart = useMemo(() => {
    const found = visibleParts.find((part) => part.key === selectedKey);
    return found ?? visibleParts[0] ?? PARTS_CATALOG[0]!;
  }, [visibleParts, selectedKey]);

  const selectedDiscoveredAt = discoveredParts[selectedPart.key];
  const isSelectedDiscovered = Boolean(selectedDiscoveredAt);

  return (
    <section
      className="dex-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="パーツ図鑑"
    >
      <div className="dex-modal">
        <header className="dex-header">
          <div>
            <p className="dex-eyebrow">DEBRIS ARCHIVE</p>
            <h2 className="dex-title">パーツ図鑑</h2>
          </div>

          <div className="dex-header-right">
            <div className="dex-progress-box">
              <span className="dex-progress-text">
                {discoveredCount} / {totalCount} 発見 ({completionPct}%)
              </span>
              <div className="dex-progress-track" aria-hidden="true">
                <div
                  className="dex-progress-fill"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              className="hud-button hud-button--ghost"
              onClick={onClose}
            >
              閉じる
            </button>
          </div>
        </header>

        <nav className="dex-tabs" aria-label="カテゴリ絞り込み">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`dex-tab ${
                activeCategory === tab.id ? 'dex-tab--active' : ''
              }`}
              onClick={() => setActiveCategory(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="dex-body">
          <div className="dex-grid" role="list">
            {visibleParts.map((part) => {
              const discovered = Boolean(discoveredParts[part.key]);
              const isSelected = selectedPart.key === part.key;

              return (
                <button
                  key={part.key}
                  type="button"
                  role="listitem"
                  className={`dex-item ${
                    discovered ? 'dex-item--discovered' : 'dex-item--unknown'
                  } ${isSelected ? 'dex-item--selected' : ''}`}
                  onClick={() => setSelectedKey(part.key)}
                >
                  <div
                    className="dex-item-icon"
                    style={
                      discovered && part.glowColor
                        ? {
                            boxShadow: `inset 0 0 22px ${part.glowColor}`,
                          }
                        : undefined
                    }
                  >
                    <PartSpriteIcon
                      partKey={part.key}
                      sprites={sprites}
                      discovered={discovered}
                      size={64}
                      imageRevision={imageRevision}
                    />
                  </div>
                  <span className="dex-item-name">
                    {discovered ? part.name : '？？？'}
                  </span>
                  <span className="dex-item-stars" aria-label={`レア度 ${part.rarity}`}>
                    {'★'.repeat(part.rarity)}
                  </span>
                </button>
              );
            })}
          </div>

          <aside className="dex-detail" aria-live="polite">
            <div
              className="dex-detail-icon"
              style={
                isSelectedDiscovered && selectedPart.glowColor
                  ? {
                      boxShadow: `0 0 28px ${selectedPart.glowColor}`,
                    }
                  : undefined
              }
            >
              <PartSpriteIcon
                partKey={selectedPart.key}
                sprites={sprites}
                discovered={isSelectedDiscovered}
                size={96}
                imageRevision={imageRevision}
              />
            </div>

            <div className="dex-detail-badges">
              <span className="dex-detail-badge">
                {CATEGORY_LABELS[selectedPart.category]}
              </span>
              <span className="dex-detail-badge dex-detail-badge--rarity">
                {RARITY_LABELS[selectedPart.rarity]}
              </span>
            </div>

            <h3 className="dex-detail-name">
              {isSelectedDiscovered ? selectedPart.name : '未発見のデブリ'}
            </h3>

            <p className="dex-detail-desc">
              {isSelectedDiscovered
                ? selectedPart.description
                : '静かな宇宙のどこかを漂っているらしい。探してみよう。'}
            </p>

            {selectedDiscoveredAt && (
              <p className="dex-detail-date">
                初回発見: {formatDiscoveredDate(selectedDiscoveredAt)}
              </p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
