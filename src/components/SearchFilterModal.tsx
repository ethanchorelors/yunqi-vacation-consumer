import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MotionSheet } from './MotionPrimitives';
import {
  DESTINATIONS,
  PACKAGES,
  SCENES,
  THEME_LIBRARY,
} from '../data/resortData';
import { PackageItem, SceneId, ThemeKey } from '../types/resort';
import { getPackageMetrics } from '../utils/productMetrics';
import { PackageCard } from './PackageCard';

type SortOption = 'default' | 'favorite' | 'sold' | 'rating' | 'priceAsc';

const HOT_KEYWORDS = ['东极岛', '海钓', '滑雪', '温泉', '非遗', '露台'];

const SEMANTIC_INTEREST_TAGS: Array<{
  id: string;
  phrase: string;
}> = [
  { id: 'sem-sea', phrase: '去海边放空' },
  { id: 'sem-parents', phrase: '带父母看山景' },
  { id: 'sem-hotspring', phrase: '泡私汤避寒' },
  { id: 'sem-kids', phrase: '带娃轻徒步' },
  { id: 'sem-tea', phrase: '古村喝茶写生' },
  { id: 'sem-escape', phrase: '周末逃离城市' },
  { id: 'sem-star', phrase: '星空露营篝火' },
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
  savedPackageIds?: string[];
  clickBoosts?: Record<string, number>;
  onToggleSave?: (pkgId: string, originRect?: DOMRect) => void;
  onSelectPackage: (
    pkg: PackageItem,
    preferredDate?: string,
    preferredGuests?: string
  ) => void;
  onSharePoster?: (pkg: PackageItem) => void;
  onClose: () => void;
}

export const SearchFilterModal: React.FC<SearchFilterModalProps> = ({
  initialPreset,
  isOnline = true,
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

  const [semanticResult, setSemanticResult] =
    useState<SemanticMatchResult | null>(null);
  const [isSemanticLoading, setIsSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);

  const semanticCacheRef = useRef<Map<string, SemanticMatchResult>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);

  const catalogPayload = useMemo(
    () =>
      PACKAGES.filter((p) => !p.scenes.includes('team')).map((p) => ({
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
        setSemanticError('当前处于离线状态，暂无法使用 Gemini 语义匹配。');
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

  // 输入描述性短语或常规词无直接命中时，自动防抖调用后端 Gemini 语义解析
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const baseList = isSemanticActive && semanticResult
      ? semanticResult.matches
          .map((m) => PACKAGES.find((pkg) => pkg.id === m.packageId))
          .filter(
            (pkg): pkg is PackageItem =>
              pkg !== undefined && !pkg.scenes.includes('team')
          )
          .filter((pkg) => {
            if (selectedTheme !== 'all' && pkg.theme !== selectedTheme) return false;
            if (selectedScene !== 'all' && !pkg.scenes.includes(selectedScene)) return false;
            if (selectedDest !== 'all' && pkg.destination !== selectedDest) return false;
            return true;
          })
      : PACKAGES.filter((pkg) => {
          if (pkg.scenes.includes('team')) return false;
          if (selectedTheme !== 'all' && pkg.theme !== selectedTheme) return false;
          if (selectedScene !== 'all' && !pkg.scenes.includes(selectedScene)) return false;
          if (selectedDest !== 'all' && pkg.destination !== selectedDest) return false;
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
    if (sortBy === 'sold') {
      return [...baseList].sort((a, b) => b.soldCount - a.soldCount);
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
    sortBy,
    savedPackageIds,
    clickBoosts,
  ]);

  const handleToggleSemanticTag = (phrase: string) => {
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
  };

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="搜索与筛选度假套餐"
      showHandle={false}
      sheetClassName="bg-[var(--bg)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
      <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 pt-2.5 pb-3.5 space-y-3 shrink-0">
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto" />

        <div className="flex items-center gap-2">
          <div className="flex-1 min-h-[44px] flex items-center gap-2 bg-[var(--bg)] border border-[var(--line)] focus-within:border-[var(--pri)] rounded-full pl-3.5 pr-1.5 py-1.5">
            <Search className="w-4 h-4 text-[var(--pri)] shrink-0" />
            <input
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
                  void runSemanticMatch(query);
                }
              }}
              placeholder="搜关键词或输入短语，如“去海边放空”"
              className="w-full min-w-0 bg-transparent text-xs text-[var(--tx)] placeholder:text-[var(--tx3)] focus:outline-none"
            />
            {query && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    abortControllerRef.current?.abort();
                    setQuery('');
                    setSelectedSemanticTag(null);
                    setSemanticResult(null);
                    setSemanticError(null);
                    setIsSemanticLoading(false);
                  }}
                  aria-label="清除搜索词"
                  className="text-[var(--tx3)] hover:text-[var(--tx)] p-1 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void runSemanticMatch(query)}
                  disabled={isSemanticLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--pri-xl)] hover:bg-[var(--pri-l)] border border-[var(--pri)]/25 text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {isSemanticLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[var(--acc)]" />
                  )}
                  <span>语义匹配</span>
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭搜索"
            className="w-10 h-10 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 语义化兴趣标签选择器 */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
            <Sparkles className="w-3 h-3 text-[var(--acc)]" />
            <span>兴趣短语</span>
          </span>
          {SEMANTIC_INTEREST_TAGS.map((tag) => {
            const active = selectedSemanticTag === tag.phrase;
            return (
              <button
                key={tag.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleToggleSemanticTag(tag.phrase)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
                  active
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-xs'
                    : 'bg-[var(--pri-xl)]/65 hover:bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--pri)]/20'
                }`}
              >
                {tag.phrase}
              </button>
            );
          })}
        </div>

        {/* 热门搜索词快捷填充 */}
        {!query && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
              热搜
            </span>
            {HOT_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  setSelectedSemanticTag(null);
                  setSemanticResult(null);
                  setSemanticError(null);
                  setQuery(kw);
                }}
                className="px-2.5 py-0.5 rounded-full bg-[var(--bg)] hover:bg-[var(--pri-xl)] text-[10.5px] font-semibold text-[var(--tx2)] hover:text-[var(--pri-d)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {kw}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
              主题
            </span>
            <button
              type="button"
              onClick={() => setSelectedTheme('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTheme === 'all'
                  ? 'bg-[var(--pri-d)] text-white'
                  : 'bg-[var(--bg)] text-[var(--tx2)]'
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
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--pri-d)] text-white'
                      : 'bg-[var(--bg)] text-[var(--tx2)]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: meta.swatch }}
                  />
                  <span>{meta.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
              目的地
            </span>
            <button
              type="button"
              onClick={() => setSelectedDest('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDest === 'all'
                  ? 'bg-[var(--pri-d)] text-white'
                  : 'bg-[var(--bg)] text-[var(--tx2)]'
              }`}
            >
              不限
            </button>
            {DESTINATIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDest(d.name)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDest === d.name
                    ? 'bg-[var(--pri-d)] text-white'
                    : 'bg-[var(--bg)] text-[var(--tx2)]'
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
              人群
            </span>
            <button
              type="button"
              onClick={() => setSelectedScene('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                selectedScene === 'all'
                  ? 'bg-[var(--pri-d)] text-white'
                  : 'bg-[var(--bg)] text-[var(--tx2)]'
              }`}
            >
              全部
            </button>
            {SCENES.filter((s) => s.id !== 'team' && s.id !== 'welfare').map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedScene(s.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedScene === s.id
                    ? 'bg-[var(--pri-d)] text-white'
                    : 'bg-[var(--bg)] text-[var(--tx2)]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Gemini 语义解析状态条 */}
        {isSemanticLoading && (
          <div className="rounded-2xl bg-[var(--pri-xl)]/70 border border-[var(--pri)]/25 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>正在结合语义意图匹配「{query.trim()}」专属度假方案…</span>
          </div>
        )}

        {!isSemanticLoading && semanticError && (
          <div className="rounded-2xl bg-red-500/10 border border-red-400/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{semanticError}</span>
          </div>
        )}

        {!isSemanticLoading && isSemanticActive && semanticResult && (
          <div className="rounded-2xl bg-[var(--pri-xl)]/75 border border-[var(--pri)]/25 px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                <span>语义匹配结果</span>
              </span>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                {semanticResult.inferredKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--line)] text-[10px] font-semibold text-[var(--tx2)]"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>
            {semanticResult.intentSummary && (
              <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                {semanticResult.intentSummary}
              </p>
            )}
          </div>
        )}

        {selectedDest !== 'all' &&
          (() => {
            const destMeta = DESTINATIONS.find((d) => d.name === selectedDest);
            if (!destMeta) return null;
            const themeInfo = THEME_LIBRARY[destMeta.theme];
            return (
              <div
                data-theme={destMeta.theme}
                className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--pri-d)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: themeInfo.swatch }}
                    />
                    <span>
                      {destMeta.region} · {themeInfo.name}专题
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDest('all')}
                    className="text-[10.5px] font-bold text-[var(--pri-d)] underline underline-offset-2 cursor-pointer"
                  >
                    查看全部目的地
                  </button>
                </div>
                <div className="font-editorial text-lg font-bold text-[var(--tx)]">
                  {destMeta.name}目的地专题
                </div>
                <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                  {destMeta.tagline} · {themeInfo.description}
                </p>
              </div>
            );
          })()}

        {/* 结果计数 + 排序切换 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--tx2)]">
            <span className="font-semibold tabular-nums">
              共 {filtered.length} 个一价全包套餐
            </span>
            {(query ||
              selectedSemanticTag ||
              selectedTheme !== 'all' ||
              selectedScene !== 'all' ||
              selectedDest !== 'all' ||
              sortBy !== 'default') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-[var(--pri-d)] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>重置</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
              <ArrowUpDown className="w-3 h-3" />
              <span>排序</span>
            </span>
            {(
              [
                {
                  key: 'default',
                  label: isSemanticActive ? '语义契合度' : '综合推荐',
                },
                { key: 'favorite', label: '当前热门' },
                { key: 'sold', label: '销量最高' },
                { key: 'rating', label: '口碑优先' },
                { key: 'priceAsc', label: '价格从低到高' },
              ] as { key: SortOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortBy(opt.key)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  sortBy === opt.key
                    ? 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border border-[var(--pri)]/35'
                    : 'bg-[var(--card)] text-[var(--tx2)] border border-[var(--line)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 && !isSemanticLoading ? (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-2.5">
            <div className="text-xs font-bold text-[var(--tx)]">
              暂无符合当前筛选的套餐
            </div>
            <div className="flex items-center justify-center gap-2">
              {query.trim() && !isSemanticActive && (
                <button
                  type="button"
                  onClick={() => void runSemanticMatch(query)}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[var(--pri-xl)] border border-[var(--pri)]/30 text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[40px]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--acc)]" />
                  <span>试试语义模糊匹配</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-full bg-[var(--pri-d)] text-xs font-bold text-white cursor-pointer min-h-[40px]"
              >
                重置全部条件
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((pkg) => {
              const semanticMatch = isSemanticActive
                ? activeSemanticMatchMap.get(pkg.id)
                : undefined;
              return (
                <div key={pkg.id} className="space-y-1">
                  {semanticMatch && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-[var(--pri-xl)]/65 border border-[var(--pri)]/20 text-[10.5px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] min-w-0 truncate">
                        <Sparkles className="w-3 h-3 text-[var(--acc)] shrink-0" />
                        <span className="truncate">{semanticMatch.matchReason}</span>
                      </span>
                      <span className="font-extrabold tabular-nums text-[var(--acc)] shrink-0">
                        契合 {semanticMatch.matchScore}%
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
                      onClose();
                      onSelectPackage(item, initialPreset?.date, initialPreset?.guests);
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </MotionSheet>
  );
};

