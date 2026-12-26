import { PARTS_BY_KEY, type PartKey } from '../game/partsCatalog';

const STORAGE_KEY = 'lost_planet_discovered_parts_v1';

export type DiscoveredPartsMap = Partial<Record<PartKey, string>>;

function isValidPartKey(key: string): key is PartKey {
  return Object.prototype.hasOwnProperty.call(PARTS_BY_KEY, key);
}

/**
 * Temporary Phase 1 localStorage store for discovered parts.
 * Designed to map cleanly to `user_parts (part_id, discovered_at)` in Phase 2.
 */
export function loadDiscoveredParts(): DiscoveredPartsMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {};
    }

    const result: DiscoveredPartsMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isValidPartKey(key) && typeof value === 'string') {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveDiscoveredParts(map: DiscoveredPartsMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function recordDiscoveredPart(
  current: DiscoveredPartsMap,
  key: PartKey
): { updated: DiscoveredPartsMap; isNew: boolean } {
  if (current[key]) {
    return { updated: current, isNew: false };
  }
  const updated: DiscoveredPartsMap = {
    ...current,
    [key]: new Date().toISOString(),
  };
  saveDiscoveredParts(updated);
  return { updated, isNew: true };
}
