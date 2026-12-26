export type PartCategory = 'rock' | 'gem' | 'sign' | 'space' | 'drift';

export type PartRarity = 1 | 2 | 3;

export type PartKey =
  | 'moon_piece'
  | 'ice_piece'
  | 'moss_stone'
  | 'amethyst'
  | 'diamond'
  | 'ruby'
  | 'sapphire'
  | 'bismuth'
  | 'neon_sign'
  | 'arrow_sign'
  | 'bar_sign'
  | 'traffic_light'
  | 'rocket'
  | 'satellite'
  | 'gps_satellite'
  | 'probe'
  | 'alien'
  | 'record'
  | 'glowing_bottle'
  | 'boombox';

export interface PartDefinition {
  key: PartKey;
  name: string;
  category: PartCategory;
  rarity: PartRarity;
  description: string;
  imagePath: string;
  /** Optional soft glow aura color for gems, neon signs, glowing bottles, etc. */
  glowColor?: string;
}

export const PARTS_CATALOG: readonly PartDefinition[] = [
  // 1. 岩石系 (rock)
  {
    key: 'moon_piece',
    name: '月のかけら',
    category: 'rock',
    rarity: 1,
    description: '月の石。裏側に、誰かがいた。',
    imagePath: '/assets/parts/moon_piece.png',
  },
  {
    key: 'ice_piece',
    name: '氷のかけら',
    category: 'rock',
    rarity: 1,
    description: '宇宙の何％かは、氷のかけら漂っている',
    imagePath: '/assets/parts/ice_piece.png',
    glowColor: 'rgba(155, 226, 255, 0.25)',
  },
  {
    key: 'moss_stone',
    name: 'こけのむすまでのかけら',
    category: 'rock',
    rarity: 2,
    description: 'きっと日本から届いた石',
    imagePath: '/assets/parts/moss_stone.png',
  },

  // 2. 鉱石系 (gem)
  {
    key: 'amethyst',
    name: 'アメジスト',
    category: 'gem',
    rarity: 1,
    description: '夜更けの空を、そのまま閉じ込めたような紫。',
    imagePath: '/assets/parts/amethyst.png',
    glowColor: 'rgba(182, 118, 255, 0.36)',
  },
  {
    key: 'diamond',
    name: 'ダイアモンド',
    category: 'gem',
    rarity: 3,
    description: '誰かの約束だったのか、ただの星の涙なのか。',
    imagePath: '/assets/parts/diamond.png',
    glowColor: 'rgba(218, 246, 255, 0.42)',
  },
  {
    key: 'ruby',
    name: 'ルビー',
    category: 'gem',
    rarity: 2,
    description: '冷たい宇宙の中で、ここだけほんのり温かい。',
    imagePath: '/assets/parts/ruby.png',
    glowColor: 'rgba(255, 92, 134, 0.36)',
  },
  {
    key: 'sapphire',
    name: 'サファイヤ',
    category: 'gem',
    rarity: 2,
    description: '遠くから見た、青い地球の色に似ている。',
    imagePath: '/assets/parts/sapphire.png',
    glowColor: 'rgba(90, 166, 255, 0.36)',
  },
  {
    key: 'bismuth',
    name: 'ビスマス',
    category: 'gem',
    rarity: 3,
    description: '自然のいたずらか、誰かが組んだ小さな迷路。',
    imagePath: '/assets/parts/bismuth.png',
    glowColor: 'rgba(130, 242, 224, 0.34)',
  },

  // 3. 看板系 (sign)
  {
    key: 'neon_sign',
    name: 'ネオン看板',
    category: 'sign',
    rarity: 2,
    description: '誰かの夜を彩った、あの日の看板',
    imagePath: '/assets/parts/neon_sign.png',
    glowColor: 'rgba(255, 102, 204, 0.42)',
  },
  {
    key: 'arrow_sign',
    name: '矢印看板（交通看板）',
    category: 'sign',
    rarity: 1,
    description: '誰かの旅を喜んだ、あの日の看板',
    imagePath: '/assets/parts/arrow_sign.png',
  },
  {
    key: 'bar_sign',
    name: '酒場の看板',
    category: 'sign',
    rarity: 2,
    description: '誰かとお酒を交わした、あの日の看板',
    imagePath: '/assets/parts/bar_sign.png',
    glowColor: 'rgba(255, 192, 92, 0.38)',
  },
  {
    key: 'traffic_light',
    name: '信号機',
    category: 'sign',
    rarity: 1,
    description: '誰かの安全を祈った、あの日の看板',
    imagePath: '/assets/parts/traffic_light.png',
    glowColor: 'rgba(116, 242, 178, 0.28)',
  },

  // 4. 宇宙飛行の破片 (space)
  {
    key: 'rocket',
    name: 'ロケット',
    category: 'space',
    rarity: 2,
    description: '重力を振り切った日、たしかに夢を乗せていた。',
    imagePath: '/assets/parts/rocket.png',
  },
  {
    key: 'satellite',
    name: '人工衛星',
    category: 'space',
    rarity: 1,
    description: '役目を終えても、まだ誰かに手を振っている。',
    imagePath: '/assets/parts/satellite.png',
  },
  {
    key: 'gps_satellite',
    name: 'GPS衛星',
    category: 'space',
    rarity: 2,
    description: '迷子になったあなたの居場所を、今も探している。',
    imagePath: '/assets/parts/gps_satellite.png',
    glowColor: 'rgba(126, 224, 255, 0.26)',
  },
  {
    key: 'probe',
    name: '探査機',
    category: 'space',
    rarity: 3,
    description: 'ずっと遠くを見てきた。もう、少し休んでもいい。',
    imagePath: '/assets/parts/probe.png',
  },

  // 5. 漂流物 (drift)
  {
    key: 'alien',
    name: '宇宙人',
    category: 'drift',
    rarity: 3,
    description: 'ゴミに紛れて、しれっとくっついてきた。',
    imagePath: '/assets/parts/alien.png',
    glowColor: 'rgba(138, 245, 152, 0.3)',
  },
  {
    key: 'record',
    name: '誰かのレコード',
    category: 'drift',
    rarity: 1,
    description: '針を落とせば、懐かしい夜が回りだす。',
    imagePath: '/assets/parts/record.png',
  },
  {
    key: 'glowing_bottle',
    name: '光るガラス瓶',
    category: 'drift',
    rarity: 2,
    description: '手紙はもう読めないけれど、光だけが残った。',
    imagePath: '/assets/parts/glowing_bottle.png',
    glowColor: 'rgba(255, 240, 148, 0.44)',
  },
  {
    key: 'boombox',
    name: '古いラジカセ',
    category: 'drift',
    rarity: 2,
    description: '宇宙のノイズを拾って、ときどき歌う。',
    imagePath: '/assets/parts/boombox.png',
  },
] as const;

export const PARTS_BY_KEY: Record<PartKey, PartDefinition> = Object.fromEntries(
  PARTS_CATALOG.map((part) => [part.key, part])
) as Record<PartKey, PartDefinition>;

const RARITY_WEIGHTS: Record<PartRarity, number> = {
  1: 5,
  2: 3,
  3: 1.5,
};

const TOTAL_RARITY_WEIGHT = PARTS_CATALOG.reduce(
  (sum, part) => sum + RARITY_WEIGHTS[part.rarity],
  0
);

export function pickWeightedRandomPart(excludeKeys?: ReadonlySet<PartKey>): PartDefinition {
  const candidates =
    excludeKeys && excludeKeys.size < PARTS_CATALOG.length
      ? PARTS_CATALOG.filter((part) => !excludeKeys.has(part.key))
      : PARTS_CATALOG;

  const totalWeight =
    candidates === PARTS_CATALOG
      ? TOTAL_RARITY_WEIGHT
      : candidates.reduce((sum, part) => sum + RARITY_WEIGHTS[part.rarity], 0);

  let roll = Math.random() * totalWeight;
  for (const part of candidates) {
    roll -= RARITY_WEIGHTS[part.rarity];
    if (roll <= 0) {
      return part;
    }
  }

  return candidates[candidates.length - 1] ?? PARTS_CATALOG[0]!;
}
