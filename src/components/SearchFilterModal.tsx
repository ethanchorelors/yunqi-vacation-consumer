import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CalendarDays,
  Car,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ExpandableCollapse, MotionSheet, SegmentedSlidePill } from './MotionPrimitives';
import {
  DESTINATIONS,
  PACKAGES,
  SCENES,
  THEME_LIBRARY,
} from '../data/resortData';
import { BookingOrder, PackageItem, SceneId, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { getPackageMetrics } from '../utils/productMetrics';
import { PackageCard } from './PackageCard';

type SortOption = 'default' | 'favorite' | 'rating' | 'priceAsc';
type NightsFilter = 'all' | '4+' | 1 | 2 | 3;
type TransportFilter = 'any' | 'included' | 'unlisted';

interface SavedSearchPreset {
  id: string;
  label: string;
  query: string;
  theme: ThemeKey | 'all';
  scene: SceneId | 'all';
  destination: string;
  date: string;
  weekendOnly: boolean;
  nights: NightsFilter;
  adults: number;
  childAges: number[];
  maxBudget: number | null;
  maxDriveHours: number | null;
  transport: TransportFilter;
}

const SAVED_SEARCHES_KEY = 'yunqi_saved_search_filters_v1';

function loadSavedSearches(): SavedSearchPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(SAVED_SEARCHES_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && typeof item.id === 'string') : [];
  } catch {
    return [];
  }
}

function getPackageNights(pkg: PackageItem): number | null {
  const nightMatch = /(\d+)\s*晚/.exec(pkg.duration);
  if (nightMatch) return Number(nightMatch[1]);
  const dayMatch = /(\d+)\s*天/.exec(pkg.duration);
  return dayMatch ? Math.max(0, Number(dayMatch[1]) - 1) : null;
}

const DEMO_DRIVE_HOURS_FROM_HANGZHOU: Record<string, number> = {
  东极岛: 7.5,
  宏村: 4.5,
  莫干山: 3,
  长白山: 12,
  呼伦贝尔: 20,
  上海: 2.5,
  腾格里: 19,
  林芝: 28,
  喀纳斯: 38,
};

const SEMANTIC_INTEREST_TAGS: Array<{
  id: string;
  phrase: string;
}> = [
  { id: 'sem-sea', phrase: '去海边放空' },
  { id: 'sem-parents', phrase: '带父母看山景' },
  { id: 'sem-hotspring', phrase: '泡私汤避寒' },
  { id: 'sem-tea', phrase: '古村喝茶写生' },
  { id: 'sem-escape', phrase: '周末逃离城市' },
];

const FUZZY_PHRASE_HINT_REGEX =
  /去|想|带|适合|放空|发呆|看|陪|避|减压|不累|父母|爸妈|长辈|带娃|孩子|周末|逃离|安静|人少|疗愈|舒服|放松|度假/;

interface SemanticMatchItem {
  packageId: string;
  matchScore: number;
  matchReason: string;
}

interface SemanticMatchResult {
  phrase: string;
  intentSummary: string;
  inferredKeywords: string[];
  matches: SemanticMatchItem[];
}

interface SearchFilterModalProps {
  initialPreset?: {
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
    date?: string;
    guests?: string;
  };
  isOnline?: boolean;
  powerSavingMode?: boolean;
  savedPackageIds?: string[];
  clickBoosts?: Record<string, number>;
  onToggleSave?: (pkgId: string, originRect?: DOMRect) => void;
  onSelectPackage: (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrderOrGuests?: BookingOrder | string,
    explicitGuests?: string,
    initialTab?: 'details' | 'reviews'
  ) => void;
  onSharePoster?: (pkg: PackageItem) => void;
  onClose: () => void;
}

export const SearchFilterModal: React.FC<SearchFilterModalProps> = ({
  initialPreset,
  isOnline = true,
  powerSavingMode = false,
  savedPackageIds = [],
  clickBoosts = {},
  onToggleSave,
  onSelectPackage,
  onSharePoster,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedSemanticTag, setSelectedSemanticTag] = useState<string | null>(
    null
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey | 'all'>(
    initialPreset?.theme ?? 'all'
  );
  const [selectedScene, setSelectedScene] = useState<SceneId | 'all'>(
    initialPreset?.scene ?? 'all'
  );
  const [selectedDest, setSelectedDest] = useState<string>(
    initialPreset?.destination ?? 'all'
  );
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(initialPreset?.date ?? '');
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [nights, setNights] = useState<NightsFilter>('all');
  const [adults, setAdults] = useState(2);
  const [childAges, setChildAges] = useState<number[]>([]);
  const [maxBudget, setMaxBudget] = useState('');
  const [maxDriveHours, setMaxDriveHours] = useState<number | null>(null);
  const [transport, setTransport] = useState<TransportFilter>('any');
  const [savedSearches, setSavedSearches] = useState<SavedSearchPreset[]>(loadSavedSearches);

  const [semanticResult, setSemanticResult] =
    useState<SemanticMatchResult | null>(null);
  const [isSemanticLoading, setIsSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);

  const semanticCacheRef = useRef<Map<string, SemanticMatchResult>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeFilterCount =
    (selectedTheme !== 'all' ? 1 : 0) +
    (selectedDest !== 'all' ? 1 : 0) +
    (selectedScene !== 'all' ? 1 : 0) +
    (selectedDate ? 1 : 0) +
    (weekendOnly ? 1 : 0) +
    (nights !== 'all' ? 1 : 0) +
    (childAges.length > 0 ? 1 : 0) +
    (maxBudget ? 1 : 0) +
    (maxDriveHours !== null ? 1 : 0) +
    (transport !== 'any' ? 1 : 0);

  const catalogPayload = useMemo(
    () =>
      PACKAGES.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        destination: p.destination,
        theme: p.theme,
        sceneTag: p.sceneTag,
        duration: p.duration,
        summary: p.summary,
        price: p.price,
        scenes: p.scenes,
        highlights: p.highlights,
        services: p.services.map((s) => ({ title: s.title, detail: s.detail })),
      })),
    []
  );

  const literalMatchCount = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PACKAGES.length;
    return PACKAGES.filter((pkg) => {
      const haystack = [
        pkg.title,
        pkg.subtitle,
        pkg.destination,
        pkg.summary,
        pkg.sceneTag,
        THEME_LIBRARY[pkg.theme].name,
        ...pkg.highlights,
        ...pkg.services.map((s) => `${s.title} ${s.merchant} ${s.detail}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    }).length;
  }, [query]);

  const runSemanticMatch = useCallback(
    async (rawPhrase: string) => {
      const phrase = rawPhrase.trim();
      if (!phrase) {
        abortControllerRef.current?.abort();
        setSemanticResult(null);
        setSemanticError(null);
        setIsSemanticLoading(false);
        return;
      }

      if (!isOnline) {
        setSemanticError('当前处于离线状态，暂无法使用语义匹配。');
        setIsSemanticLoading(false);
        return;
      }

      const cached = semanticCacheRef.current.get(phrase);
      if (cached) {
        setSemanticResult(cached);
        setSemanticError(null);
        setIsSemanticLoading(false);
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsSemanticLoading(true);
      setSemanticError(null);

      try {
        const res = await fetch('/api/discover/semantic-tag-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            phrase,
            catalogPackages: catalogPayload,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as Partial<
          SemanticMatchResult
        > & { error?: string };

        if (!res.ok) {
          throw new Error(payload.error || '语义匹配服务暂时不可用');
        }

        const result: SemanticMatchResult = {
          phrase: payload.phrase || phrase,
          intentSummary: payload.intentSummary || '',
          inferredKeywords: Array.isArray(payload.inferredKeywords)
            ? payload.inferredKeywords
            : [],
          matches: Array.isArray(payload.matches) ? payload.matches : [],
        };

        semanticCacheRef.current.set(phrase, result);
        if (!controller.signal.aborted) {
          setSemanticResult(result);
          setSemanticError(null);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : '语义匹配请求失败';
        if (!controller.signal.aborted) {
          setSemanticError(msg);
          setSemanticResult(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSemanticLoading(false);
        }
      }
    },
    [catalogPayload, isOnline]
  );

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const clean = query.trim();
    if (!clean) {
      if (!selectedSemanticTag) {
        abortControllerRef.current?.abort();
        setSemanticResult(null);
        setSemanticError(null);
        setIsSemanticLoading(false);
      }
      return;
    }

    if (selectedSemanticTag === clean || semanticResult?.phrase === clean) {
      return;
    }

    const looksLikeFuzzyPhrase =
      clean.length >= 4 &&
      (FUZZY_PHRASE_HINT_REGEX.test(clean) || literalMatchCount === 0);

    if (!looksLikeFuzzyPhrase) {
      if (semanticResult && semanticResult.phrase !== clean) {
        setSemanticResult(null);
      }
      setSemanticError(null);
      return;
    }

    const timer = window.setTimeout(() => {
      void runSemanticMatch(clean);
    }, 480);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    query,
    selectedSemanticTag,
    literalMatchCount,
    runSemanticMatch,
    semanticResult,
  ]);

  const activeSemanticMatchMap = useMemo(() => {
    const map = new Map<string, SemanticMatchItem>();
    if (!semanticResult) return map;
    semanticResult.matches.forEach((m) => {
      map.set(m.packageId, m);
    });
    return map;
  }, [semanticResult]);

  const isSemanticActive = Boolean(
    semanticResult &&
      (selectedSemanticTag === semanticResult.phrase ||
        query.trim() === semanticResult.phrase)
  );

  const passesPreferenceFilters = (pkg: PackageItem) => {
    const packageNights = getPackageNights(pkg);
    if (weekendOnly && (packageNights === null || packageNights > 2)) return false;
    if (nights === '4+' && (packageNights === null || packageNights < 4)) return false;
    if (typeof nights === 'number' && packageNights !== nights) return false;
    if (childAges.length > 0 && !pkg.scenes.includes('family')) return false;
    const budget = Number(maxBudget);
    if (maxBudget && Number.isFinite(budget) && budget > 0 && pkg.price > budget) return false;
    if (transport === 'included' && !pkg.services.some((service) => service.category === '行')) return false;
    if (transport === 'unlisted' && pkg.services.some((service) => service.category === '行')) return false;
    if (maxDriveHours !== null) {
      const demoHours = DEMO_DRIVE_HOURS_FROM_HANGZHOU[pkg.destination];
      if (demoHours === undefined || demoHours > maxDriveHours) return false;
    }
    return true;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const baseList = isSemanticActive && semanticResult
      ? semanticResult.matches
          .map((m) => PACKAGES.find((pkg) => pkg.id === m.packageId))
          .filter((pkg): pkg is PackageItem => Boolean(pkg))
          .filter((pkg) => {
            if (selectedTheme !== 'all' && pkg.theme !== selectedTheme) return false;
            if (selectedScene !== 'all' && !pkg.scenes.includes(selectedScene)) return false;
            if (selectedDest !== 'all' && pkg.destination !== selectedDest) return false;
            return passesPreferenceFilters(pkg);
          })
      : PACKAGES.filter((pkg) => {
          if (selectedTheme !== 'all' && pkg.theme !== selectedTheme) return false;
          if (selectedScene !== 'all' && !pkg.scenes.includes(selectedScene)) return false;
          if (selectedDest !== 'all' && pkg.destination !== selectedDest) return false;
          if (!passesPreferenceFilters(pkg)) return false;
          if (q) {
            const haystack = [
              pkg.title,
              pkg.subtitle,
              pkg.destination,
              pkg.summary,
              pkg.sceneTag,
              THEME_LIBRARY[pkg.theme].name,
              ...pkg.highlights,
              ...pkg.services.map((s) => `${s.title} ${s.merchant} ${s.detail}`),
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

    if (sortBy === 'favorite') {
      return [...baseList].sort(
        (a, b) =>
          getPackageMetrics(b.id, savedPackageIds, clickBoosts).favoriteCount -
          getPackageMetrics(a.id, savedPackageIds, clickBoosts).favoriteCount
      );
    }
    if (sortBy === 'rating') {
      return [...baseList].sort(
        (a, b) => b.rating - a.rating || b.soldCount - a.soldCount
      );
    }
    if (sortBy === 'priceAsc') {
      return [...baseList].sort((a, b) => a.price - b.price);
    }
    return baseList;
  }, [
    query,
    isSemanticActive,
    semanticResult,
    selectedTheme,
    selectedScene,
    selectedDest,
    weekendOnly,
    nights,
    childAges,
    maxBudget,
    maxDriveHours,
    transport,
    sortBy,
    savedPackageIds,
    clickBoosts,
  ]);

  const handleToggleSemanticTag = (phrase: string) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    if (selectedSemanticTag === phrase) {
      setSelectedSemanticTag(null);
      setQuery('');
      setSemanticResult(null);
      setSemanticError(null);
      abortControllerRef.current?.abort();
      return;
    }
    setSelectedSemanticTag(phrase);
    setQuery(phrase);
    void runSemanticMatch(phrase);
  };

  const resetFilters = () => {
    triggerHapticFeedback('tap', !powerSavingMode);
    abortControllerRef.current?.abort();
    setQuery('');
    setSelectedSemanticTag(null);
    setSemanticResult(null);
    setSemanticError(null);
    setIsSemanticLoading(false);
    setSelectedTheme('all');
    setSelectedScene('all');
    setSelectedDest('all');
    setSortBy('default');
    setSelectedDate('');
    setWeekendOnly(false);
    setNights('all');
    setAdults(2);
    setChildAges([]);
    setMaxBudget('');
    setMaxDriveHours(null);
    setTransport('any');
  };

  const storeSavedSearches = (next: SavedSearchPreset[]) => {
    setSavedSearches(next);
    try {
      window.localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Saving is optional when browser storage is unavailable.
    }
  };

  const saveCurrentSearch = () => {
    const labelParts = [
      selectedDest !== 'all' ? selectedDest : '',
      selectedDate || '',
      weekendOnly ? '周末' : '',
      nights !== 'all' ? `${nights}晚` : '',
      childAges.length ? `带${childAges.length}名儿童` : '',
      maxBudget ? `¥${maxBudget}内` : '',
    ].filter(Boolean);
    const nextPreset: SavedSearchPreset = {
      id: `saved-${Date.now()}`,
      label: labelParts.join(' · ') || `我的筛选 ${new Date().toLocaleDateString('zh-CN')}`,
      query,
      theme: selectedTheme,
      scene: selectedScene,
      destination: selectedDest,
      date: selectedDate,
      weekendOnly,
      nights,
      adults,
      childAges,
      maxBudget: maxBudget ? Number(maxBudget) : null,
      maxDriveHours,
      transport,
    };
    storeSavedSearches([nextPreset, ...savedSearches].slice(0, 6));
  };

  const applySavedSearch = (preset: SavedSearchPreset) => {
    setQuery(preset.query || '');
    setSelectedTheme(preset.theme || 'all');
    setSelectedScene(preset.scene || 'all');
    setSelectedDest(preset.destination || 'all');
    setSelectedDate(preset.date || '');
    setWeekendOnly(Boolean(preset.weekendOnly));
    setNights(preset.nights || 'all');
    setAdults(Math.max(1, Math.min(12, preset.adults || 2)));
    setChildAges(Array.isArray(preset.childAges) ? preset.childAges : []);
    setMaxBudget(preset.maxBudget ? String(preset.maxBudget) : '');
    setMaxDriveHours(preset.maxDriveHours ?? null);
    setTransport(preset.transport || 'any');
    setFilterDrawerOpen(true);
  };

  const addChild = () => setChildAges((ages) => [...ages, 6]);
  const removeChild = () => setChildAges((ages) => ages.slice(0, -1));

  const guestSummary = `${adults}位成人${childAges.length ? `，${childAges.length}位儿童（${childAges.map((age) => `${age}岁`).join('、')}）` : ''}`;

  const rememberTravelContext = (pkg: PackageItem) => {
    try {
      window.localStorage.setItem('yunqi_recent_travel_context_v1', JSON.stringify({
        destination: pkg.destination,
        packageId: pkg.id,
        preferredDate: selectedDate || initialPreset?.date || '',
        adults,
        childAges,
        maxBudget: maxBudget ? Number(maxBudget) : null,
        theme: selectedTheme,
        scene: selectedScene,
        transport,
        updatedAt: new Date().toISOString(),
      }));
    } catch {
      // Search remains usable if local persistence is unavailable.
    }
  };

  const hasAnyActiveState = Boolean(
    query ||
      selectedSemanticTag ||
      selectedTheme !== 'all' ||
      selectedScene !== 'all' ||
      selectedDest !== 'all' ||
      selectedDate ||
      weekendOnly ||
      nights !== 'all' ||
      childAges.length > 0 ||
      maxBudget ||
      maxDriveHours !== null ||
      transport !== 'any' ||
      sortBy !== 'default'
  );

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="搜索与筛选度假套餐"
      powerSavingMode={powerSavingMode}
      showHandle={true}
      sheetClassName="bg-[var(--bg)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
      {/* 精简头部：搜索框 + 折叠筛选开关 + 最多一行快捷灵感短语 */}
      <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 sm:px-5 pt-1 pb-3 space-y-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-h-[44px] flex items-center gap-2 bg-[var(--bg)] border border-[var(--line)] focus-within:border-[var(--pri)] transition-colors rounded-xl pl-3.5 pr-2 py-1.5">
            {isSemanticLoading ? (
              <Loader2 className="w-[18px] h-[18px] text-[var(--pri)] animate-spin shrink-0" />
            ) : (
              <Search className="w-[18px] h-[18px] text-[var(--pri)] shrink-0" strokeWidth={1.6} />
            )}
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (selectedSemanticTag && next !== selectedSemanticTag) {
                  setSelectedSemanticTag(null);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  e.preventDefault();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  void runSemanticMatch(query);
                }
              }}
              placeholder="搜目的地，或输入如“带父母看山景”"
              className="w-full min-w-0 bg-transparent text-[13px] text-[var(--tx)] placeholder:text-[var(--tx3)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  abortControllerRef.current?.abort();
                  setQuery('');
                  setSelectedSemanticTag(null);
                  setSemanticResult(null);
                  setSemanticError(null);
                  setIsSemanticLoading(false);
                  inputRef.current?.focus();
                }}
                aria-label="清除搜索词"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] hover:bg-[var(--card)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.6} />
              </button>
            )}
          </div>

          <button
            type="button"
            aria-expanded={filterDrawerOpen}
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setFilterDrawerOpen((prev) => !prev);
            }}
            className={`min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
              filterDrawerOpen || activeFilterCount > 0
                ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={1.6} />
            <span>筛选</span>
            {activeFilterCount > 0 && (
              <span className="tabular-nums text-[11px] font-bold">
                ({activeFilterCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              onClose();
            }}
            aria-label="关闭搜索"
            className="w-11 h-11 rounded-xl bg-[var(--bg)] hover:bg-[var(--line2)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
        </div>

        {/* 未输入关键词且未展开多维抽屉时，仅保留一行精选语义短语 */}
        {!query && !filterDrawerOpen && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)]">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tx3)] shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[var(--acc)]" strokeWidth={1.6} />
              <span>试试</span>
            </span>
            {SEMANTIC_INTEREST_TAGS.map((tag) => {
              const active = selectedSemanticTag === tag.phrase;
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleSemanticTag(tag.phrase)}
                  className={`min-h-[32px] px-3 rounded-xl text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                    active
                      ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {tag.phrase}
                </button>
              );
            })}
          </div>
        )}

        {/* 收起态下仅回显当前已选筛选条件 */}
        {!filterDrawerOpen && activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedDest !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedDest('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
              >
                <span>目的地：{selectedDest}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedTheme !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedTheme('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
              >
                <span>主题：{THEME_LIBRARY[selectedTheme].name}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedScene !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedScene('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
              >
                <span>人群：{SCENES.find((s) => s.id === selectedScene)?.label}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedDate && (
              <button type="button" onClick={() => setSelectedDate('')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer">
                <span>日期：{selectedDate}</span><X className="w-3 h-3" />
              </button>
            )}
            {weekendOnly && <button type="button" onClick={() => setWeekendOnly(false)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer">周末短途<X className="w-3 h-3" /></button>}
            {nights !== 'all' && <button type="button" onClick={() => setNights('all')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer">{nights === '4+' ? '4晚+' : `${nights}晚`}<X className="w-3 h-3" /></button>}
            {childAges.length > 0 && <button type="button" onClick={() => setChildAges([])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer">{childAges.length}名儿童<X className="w-3 h-3" /></button>}
          </div>
        )}

        {/* 按需展开的筛选抽屉 */}
        <ExpandableCollapse open={filterDrawerOpen} powerSavingMode={powerSavingMode}>
          <div className="pt-2 border-t border-[var(--line2)] space-y-3 max-h-[52vh] overflow-y-auto overscroll-contain pr-1">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--tx3)]">主题</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTheme('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    selectedTheme === 'all'
                      ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  全部
                </button>
                {(Object.keys(THEME_LIBRARY) as ThemeKey[]).map((key) => {
                  const meta = THEME_LIBRARY[key];
                  const active = selectedTheme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedTheme(key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                          : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                      />
                      <span>{meta.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--tx3)]">目的地</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDest('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    selectedDest === 'all'
                      ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  不限
                </button>
                {DESTINATIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDest(d.name)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      selectedDest === d.name
                        ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                        : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--tx3)]">出行人群</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedScene('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    selectedScene === 'all'
                      ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  全部
                </button>
                {SCENES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedScene(s.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      selectedScene === s.id
                        ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e]'
                        : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx3)]">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>出行日期与周末</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  aria-label="出发日期"
                  type="date"
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                  className="min-h-[38px] flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px] text-[var(--tx)]"
                />
                <button
                  type="button"
                  aria-pressed={weekendOnly}
                  onClick={() => {
                    const enabled = !weekendOnly;
                    setWeekendOnly(enabled);
                    if (enabled) {
                      const date = selectedDate ? new Date(`${selectedDate}T12:00:00`) : new Date();
                      const daysUntilSaturday = (6 - date.getDay() + 7) % 7;
                      date.setDate(date.getDate() + daysUntilSaturday);
                      const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                      setSelectedDate(localDate);
                    }
                  }}
                  className={`min-h-[38px] px-3 rounded-lg text-[11px] font-semibold border cursor-pointer ${weekendOnly ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]' : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)]'}`}
                >
                  周末短途
                </button>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--tx3)]">日期会带入套餐详情；周末短途仅按 1–2 晚示例筛选，不代表实时可订库存。</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1.5">
                <span className="block text-[11px] font-semibold text-[var(--tx3)]">住宿晚数</span>
                <select value={nights} onChange={(event) => setNights(event.target.value === 'all' ? 'all' : event.target.value === '4+' ? '4+' : Number(event.target.value) as NightsFilter)} className="w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px] text-[var(--tx)]">
                  <option value="all">不限</option><option value="1">1 晚</option><option value="2">2 晚</option><option value="3">3 晚</option><option value="4+">4 晚及以上</option>
                </select>
              </label>
              <label className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1.5">
                <span className="block text-[11px] font-semibold text-[var(--tx3)]">最高参考起价（元）</span>
                <input type="number" min="0" step="100" inputMode="numeric" value={maxBudget} onChange={(event) => setMaxBudget(event.target.value)} placeholder="不限" className="w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px] text-[var(--tx)]" />
              </label>
            </div>

            <div className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
              <div className="text-[11px] font-semibold text-[var(--tx3)]">同行人数与儿童年龄</div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[var(--tx2)]">
                <div className="inline-flex items-center gap-2"><span>成人</span><button type="button" aria-label="减少成人" disabled={adults <= 1} onClick={() => setAdults((count) => Math.max(1, count - 1))} className="w-8 h-8 rounded-lg border border-[var(--line)] bg-[var(--card)] disabled:opacity-40">−</button><b className="w-4 text-center tabular-nums">{adults}</b><button type="button" aria-label="增加成人" disabled={adults >= 12} onClick={() => setAdults((count) => Math.min(12, count + 1))} className="w-8 h-8 rounded-lg border border-[var(--line)] bg-[var(--card)] disabled:opacity-40">+</button></div>
                <div className="inline-flex items-center gap-2"><span>儿童</span><button type="button" aria-label="减少儿童" disabled={childAges.length === 0} onClick={removeChild} className="w-8 h-8 rounded-lg border border-[var(--line)] bg-[var(--card)] disabled:opacity-40">−</button><b className="w-4 text-center tabular-nums">{childAges.length}</b><button type="button" aria-label="增加儿童" disabled={childAges.length >= 6} onClick={addChild} className="w-8 h-8 rounded-lg border border-[var(--line)] bg-[var(--card)] disabled:opacity-40">+</button></div>
              </div>
              {childAges.length > 0 && <div className="flex flex-wrap gap-2">{childAges.map((age, index) => <label key={`child-age-${index}`} className="inline-flex items-center gap-1.5 text-[11px] text-[var(--tx2)]"><span>儿童 {index + 1}</span><select aria-label={`儿童${index + 1}年龄`} value={age} onChange={(event) => setChildAges((ages) => ages.map((value, i) => i === index ? Number(event.target.value) : value))} className="min-h-[34px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2">{Array.from({ length: 18 }, (_, year) => <option key={year} value={year}>{year} 岁</option>)}</select></label>)}</div>}
              <p className="text-[10px] leading-relaxed text-[var(--tx3)]">人数与年龄会带入套餐详情；儿童同行时仅展示标注亲子主题的示例套餐。</p>
            </div>

            <div className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx3)]"><Car className="w-3.5 h-3.5" /><span>交通与接驳偏好</span></div>
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="接驳方式" value={transport} onChange={(event) => setTransport(event.target.value as TransportFilter)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[11px] text-[var(--tx)]"><option value="any">接驳不限</option><option value="included">套餐含接驳</option><option value="unlisted">未标注接驳</option></select>
                <select aria-label="示例自驾时长" value={maxDriveHours ?? ''} onChange={(event) => setMaxDriveHours(event.target.value ? Number(event.target.value) : null)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[11px] text-[var(--tx)]"><option value="">自驾时长不限</option><option value="4">≤4 小时</option><option value="8">≤8 小时</option><option value="12">≤12 小时</option></select>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--tx3)]">接驳按套餐服务项筛选；车程是杭州出发的静态示例值，未连接地图，不作为实际路线承诺。</p>
            </div>

            {savedSearches.length > 0 && <div className="space-y-1.5"><div className="text-[11px] font-semibold text-[var(--tx3)]">已保存的筛选（仅本机）</div><div className="flex flex-wrap gap-1.5">{savedSearches.map((preset) => <div key={preset.id} className="inline-flex items-center rounded-lg bg-[var(--bg)] border border-[var(--line)]"><button type="button" onClick={() => applySavedSearch(preset)} className="max-w-[220px] min-h-[32px] px-2.5 text-[10px] text-[var(--tx2)] truncate">{preset.label}</button><button type="button" aria-label={`删除${preset.label}`} onClick={() => storeSavedSearches(savedSearches.filter((item) => item.id !== preset.id))} className="w-8 h-8 inline-flex items-center justify-center text-[var(--tx3)]"><Trash2 className="w-3.5 h-3.5" /></button></div>)}</div></div>}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={resetFilters}
                className="text-[12px] font-medium text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
              >
                重置全部条件
              </button>
              <button type="button" onClick={saveCurrentSearch} className="px-3 py-1.5 rounded-xl border border-[var(--line)] text-[11px] font-semibold text-[var(--tx2)] inline-flex items-center gap-1 cursor-pointer">
                <BookmarkPlus className="w-3.5 h-3.5" />保存
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-[var(--acc)] text-white text-[12px] font-semibold cursor-pointer"
              >
                查看 {filtered.length} 个结果
              </button>
            </div>
          </div>
        </ExpandableCollapse>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
        <AnimatePresence mode="wait">
          {isSemanticLoading && (
            <motion.div
              key="semantic-loading"
              aria-live="polite"
              initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: APPLE_EASE }}
              className="space-y-3"
            >
              <div className="rounded-2xl bg-[var(--pri-xl)]/80 px-3.5 py-2.5 flex items-center gap-2 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>正在理解「{query.trim()}」的度假偏好…</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!isSemanticLoading && semanticError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-500/10 border border-red-400/30 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-red-700 dark:text-red-300"
          >
            <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" strokeWidth={1.5} />
            <span className="leading-relaxed">{semanticError}</span>
          </div>
        )}

        {!isSemanticLoading && isSemanticActive && semanticResult && (
          <motion.div
            initial={powerSavingMode ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: APPLE_EASE }}
            aria-live="polite"
            className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
                <Sparkles className="w-4 h-4 text-[var(--acc)] shrink-0" strokeWidth={1.6} />
                <span>已为你理解需求</span>
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--tx2)]">
                {semanticResult.inferredKeywords.slice(0, 3).map((kw, i) => (
                  <span key={kw} className="inline-flex items-center gap-1.5">
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <span>{kw}</span>
                  </span>
                ))}
              </div>
            </div>
            {semanticResult.intentSummary && (
              <p className="text-[12px] text-[var(--tx2)] leading-relaxed">
                {semanticResult.intentSummary}
              </p>
            )}
          </motion.div>
        )}

        {/* 简洁结果统计 + 四项等宽排序栏 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tx2)]">
            <span className="font-semibold tabular-nums">
              共 {filtered.length} 个一价全包套餐
            </span>
            {hasAnyActiveState && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:opacity-80 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>重置</span>
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="排序方式"
            className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line)]"
          >
            {(
              [
                {
                  key: 'default',
                  label: isSemanticActive ? '契合度' : '综合',
                },
                { key: 'favorite', label: '热门' },
                { key: 'rating', label: '口碑' },
                { key: 'priceAsc', label: '低价' },
              ] as { key: SortOption; label: string }[]
            ).map((opt) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (!active) triggerHapticFeedback('tap', !powerSavingMode);
                    setSortBy(opt.key);
                  }}
                  className={`relative py-1.5 px-2 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-[var(--pri-d)] dark:text-[var(--tx)] font-semibold'
                      : 'text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
                  }`}
                >
                  {active && (
                    <SegmentedSlidePill
                      layoutId="search-filter-sort-pill"
                      className="bg-[var(--pri-xl)] dark:bg-[var(--bg)] shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!isSemanticLoading && filtered.length === 0 ? (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-3">
            <div className="text-[13px] font-semibold text-[var(--tx)]">
              暂无符合当前条件的套餐
            </div>
            <div className="flex items-center justify-center gap-2">
              {query.trim() && !isSemanticActive && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    void runSemanticMatch(query);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--pri-xl)] text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[40px] active:scale-[0.98] transition-all"
                >
                  <Sparkles className="w-4 h-4 text-[var(--acc)]" strokeWidth={1.6} />
                  <span>试试语义匹配</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-xl bg-[var(--pri-d)] text-[12px] font-semibold text-white cursor-pointer min-h-[40px] active:scale-[0.98] transition-all"
              >
                重置条件
              </button>
            </div>
          </div>
        ) : !isSemanticLoading ? (
          <div className="space-y-3.5">
            {filtered.map((pkg, idx) => {
              const semanticMatch = isSemanticActive
                ? activeSemanticMatchMap.get(pkg.id)
                : undefined;
              return (
                <motion.div
                  key={`${isSemanticActive ? semanticResult?.phrase : 'std'}-${pkg.id}`}
                  initial={
                    powerSavingMode ? false : { opacity: 0, y: 10, scale: 0.99 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: powerSavingMode ? 0.1 : 0.28,
                    delay: powerSavingMode ? 0 : Math.min(idx, 5) * 0.035,
                    ease: APPLE_EASE,
                  }}
                  className="space-y-1.5"
                >
                  {semanticMatch && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--pri-d)] dark:text-[var(--pri)] min-w-0 truncate">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" strokeWidth={1.6} />
                        <span className="truncate">{semanticMatch.matchReason}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--acc)] shrink-0">
                        {semanticMatch.matchScore}%
                      </span>
                    </div>
                  )}
                  <PackageCard
                    pkg={pkg}
                    appliedTheme={pkg.theme}
                    isSaved={savedPackageIds.includes(pkg.id)}
                    favoriteCount={
                      getPackageMetrics(pkg.id, savedPackageIds, clickBoosts)
                        .favoriteCount
                    }
                    highlightQuery={isSemanticActive ? undefined : query}
                    onToggleSave={onToggleSave}
                    onSharePoster={
                      onSharePoster
                        ? (item) => {
                            onClose();
                            onSharePoster(item);
                          }
                        : undefined
                    }
                    onSelect={(item) => {
                      rememberTravelContext(item);
                      onClose();
                      onSelectPackage(
                        item,
                        selectedDate || initialPreset?.date,
                        guestSummary
                      );
                    }}
                    onOpenReviews={(item) => {
                      rememberTravelContext(item);
                      onClose();
                      onSelectPackage(
                        item,
                        selectedDate || initialPreset?.date,
                        guestSummary,
                        undefined,
                        'reviews'
                      );
                    }}
                  />
                </motion.div>
              );
            })}
          </div>
        ) : null}
      </div>
    </MotionSheet>
  );
};
