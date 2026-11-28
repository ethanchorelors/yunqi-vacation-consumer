import { ThemeKey } from '../types/resort';

export interface BrowsingHistoryEntry {
  id: string;
  kind: 'package' | 'destination' | 'story' | 'search';
  title: string;
  destination?: string;
  theme?: ThemeKey;
  sceneTag?: string;
  viewedAt: number;
  dwellMs?: number;
  viewCount?: number;
}

const STORAGE_KEY = 'yunqi_browsing_history_v1';
const MAX_HISTORY_ITEMS = 12;

export function loadBrowsingHistory(): BrowsingHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BrowsingHistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch {
    return [];
  }
}

export function saveBrowsingHistory(entries: BrowsingHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function appendBrowsingHistory(
  current: BrowsingHistoryEntry[],
  entry: Omit<BrowsingHistoryEntry, 'viewedAt'>
): BrowsingHistoryEntry[] {
  const existing = current.find(
    (item) => item.kind === entry.kind && item.id === entry.id
  );
  const nextItem: BrowsingHistoryEntry = {
    ...entry,
    viewedAt: Date.now(),
    dwellMs: (existing?.dwellMs ?? 0) + (entry.dwellMs ?? 0),
    viewCount: (existing?.viewCount ?? 0) + (entry.viewCount ?? 1),
  };
  const deduped = current.filter(
    (item) => !(item.kind === nextItem.kind && item.id === nextItem.id)
  );
  const next = [nextItem, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  saveBrowsingHistory(next);
  return next;
}

export function recordBrowsingDwellTime(
  current: BrowsingHistoryEntry[],
  kind: BrowsingHistoryEntry['kind'],
  id: string,
  deltaMs: number
): BrowsingHistoryEntry[] {
  const clampedDelta = Math.min(Math.max(0, Math.round(deltaMs)), 30 * 60 * 1000);
  if (clampedDelta < 400) return current;

  let changed = false;
  const next = current.map((item) => {
    if (item.kind === kind && item.id === id) {
      changed = true;
      return {
        ...item,
        dwellMs: (item.dwellMs ?? 0) + clampedDelta,
        viewedAt: Date.now(),
      };
    }
    return item;
  });

  if (changed) {
    saveBrowsingHistory(next);
  }
  return changed ? next : current;
}
