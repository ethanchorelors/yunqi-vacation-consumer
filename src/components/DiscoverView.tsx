import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flame,
  Heart,
  MapPin,
  Mic,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TicketPercent,
  TrendingUp,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BEST_SELLER_IDS,
  DESTINATIONS,
  FLOOR_ALL_INCLUSIVE_IDS,
  FLOOR_FAMILY_IDS,
  FLOOR_TEAM_IDS,
  HERO_SLIDES,
  PACKAGES,
  THEME_LIBRARY,
  TOP_RATED_IDS,
} from '../data/resortData';
import {
  findBestAvailableCoupon,
  getCouponExpiryInfo,
} from '../data/couponsData';
import {
  BookingOrder,
  CouponItem,
  DestinationItem,
  PackageItem,
  SceneId,
  ThemeKey,
} from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { HolidaySpec } from '../utils/holidayAtmosphere';
import {
  buildPreferenceTagCloud,
  getPackageMetrics,
} from '../utils/productMetrics';
import { AiPriceCompareModal } from './AiPriceCompareModal';
import { DiscoverDiscoveryHub } from './DiscoverDiscoveryHub';
import { HolidayAtmosphereRenderer } from './HolidayAtmosphereRenderer';
import {
  BUDGET_MAX_BOUND,
  BUDGET_MIN_BOUND,
  DEFAULT_BUDGET_RANGE,
  DynamicSceneFilter,
  INSPIRATION_SCENE_CHIPS,
  InspirationCenterModal,
} from './InspirationCenterModal';
import { get14DayPackageSchedule } from '../utils/priceEngine';
import { LazyPackageCard } from './LazyPackageCard';
import {
  SegmentedSlidePill,
  StaggerRevealItem,
  useScrollReveal,
} from './MotionPrimitives';
import { PackageCard } from './PackageCard';
import { RegionalCustomsSection } from './RegionalCustomsSection';
import { SolarTermGuideCard } from './SolarTermGuideCard';
import { StatutoryHolidayCountdown } from './StatutoryHolidayCountdown';
import { ThemeArtwork } from './ThemeArtwork';
import type { VacationPersonaResult } from './VacationPersonalityModule';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

type CuratedFloorTab = 'allInclusive' | 'family' | 'team';
type RankBoardTab = 'bestseller' | 'toprated' | 'trending';
type MoreFeedFilter = 'all' | 'weekend' | 'slow';

interface DiscoverViewProps {
  bookings: BookingOrder[];
  savedPackageIds: string[];
  coupons?: CouponItem[];
  browsingHistory: BrowsingHistoryEntry[];
  vacationPersona?: VacationPersonaResult | null;
  activeCouponIntent?: CouponItem | null;
  onSetCouponIntent?: (coupon: CouponItem | null) => void;
  isOnline: boolean;
  powerSavingMode?: boolean;
  aiFeaturesEnabled?: boolean;
  clickBoosts: Record<string, number>;
  autoStatutoryHoliday?: HolidaySpec | null;
  statutoryHoliday?: HolidaySpec | boolean | null;
  isCompactSearch?: boolean;
  hideFloatingSearch?: boolean;
  onSelectPackage: (pkg: PackageItem, preferredDate?: string) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onOpenSearch: (preset?: {
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
  }) => void;
  onSwitchToEnterprise: () => void;
  onGoToItinerary: () => void;
  onOpenAiPlanner: () => void;
  onShareProductPoster: (pkg: PackageItem) => void;
}

const RECENT_SEARCH_STORAGE_KEY = 'yunqi_recent_search_keywords_v1';
const DEFAULT_RECENT_KEYWORDS = ['东极岛', '莫干山', '温泉'];
const PERSONA_STORAGE_KEY = 'yunqi_vacation_persona_v1';
const BUDGET_RANGE_STORAGE_KEY = 'yunqi_budget_range_v1';

function loadInitialBudgetRange(): [number, number] {
  if (typeof window === 'undefined') return DEFAULT_BUDGET_RANGE;
  try {
    const raw = window.localStorage.getItem(BUDGET_RANGE_STORAGE_KEY);
    if (!raw) return DEFAULT_BUDGET_RANGE;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 2) return DEFAULT_BUDGET_RANGE;
    const min = Math.max(BUDGET_MIN_BOUND, Math.min(BUDGET_MAX_BOUND, Number(parsed[0])));
    const max = Math.max(min, Math.min(BUDGET_MAX_BOUND, Number(parsed[1])));
    if (!Number.isFinite(min) || !Number.isFinite(max)) return DEFAULT_BUDGET_RANGE;
    return [min, max];
  } catch {
    return DEFAULT_BUDGET_RANGE;
  }
}

function loadInitialPersona(): VacationPersonaResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VacationPersonaResult;
    return parsed?.personaName ? parsed : null;
  } catch {
    return null;
  }
}

function loadRecentKeywords(): string[] {
  if (typeof window === 'undefined') return DEFAULT_RECENT_KEYWORDS;
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT_KEYWORDS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_RECENT_KEYWORDS;
    const cleaned = parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim())
      .slice(0, 6);
    return cleaned.length > 0 ? cleaned : DEFAULT_RECENT_KEYWORDS;
  } catch {
    return DEFAULT_RECENT_KEYWORDS;
  }
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  bookings,
  savedPackageIds,
  coupons = [],
  browsingHistory,
  vacationPersona: propVacationPersona,
  activeCouponIntent = null,
  onSetCouponIntent,
  isOnline,
  powerSavingMode = false,
  aiFeaturesEnabled = true,
  clickBoosts,
  autoStatutoryHoliday = null,
  statutoryHoliday: propStatutoryHoliday,
  isCompactSearch = false,
  hideFloatingSearch = false,
  onSelectPackage,
  onToggleSave,
  onOpenSearch,
  onSwitchToEnterprise,
  onGoToItinerary,
  onOpenAiPlanner,
  onShareProductPoster,
}) => {
  const browsingHistoryCount = browsingHistory.length;
  const [heroIdx, setHeroIdx] = useState(0);
  const [isInteractingHero, setIsInteractingHero] = useState(false);
  const [activeRankTab, setActiveRankTab] =
    useState<RankBoardTab>('bestseller');
  const [activeFloorTab, setActiveFloorTab] =
    useState<CuratedFloorTab>('allInclusive');
  const [moreFeedFilter, setMoreFeedFilter] =
    useState<MoreFeedFilter>('all');
  const [showAllFeed, setShowAllFeed] = useState(false);
  const [selectedThemeFilter, setSelectedThemeFilter] =
    useState<ThemeKey | null>(null);
  const [inlineSearchQuery, setInlineSearchQuery] = useState('');
  const [selectedPrefKeyword, setSelectedPrefKeyword] = useState<string | null>(
    null
  );
  const [selectedSceneChips, setSelectedSceneChips] = useState<
    DynamicSceneFilter[]
  >([]);
  const [personaOnlyMode, setPersonaOnlyMode] = useState(false);
  const [budgetRange, setBudgetRange] = useState<[number, number]>(() =>
    loadInitialBudgetRange()
  );
  const [inspirationModalOpen, setInspirationModalOpen] = useState(false);
  const [inspirationAutoVoice, setInspirationAutoVoice] = useState(false);
  const [recentKeywords, setRecentKeywords] = useState<string[]>(() =>
    loadRecentKeywords()
  );
  const [localFallbackPersona] = useState<VacationPersonaResult | null>(() =>
    loadInitialPersona()
  );
  const vacationPersona =
    propVacationPersona !== undefined ? propVacationPersona : localFallbackPersona;
  const [dynamicTagsById, setDynamicTagsById] = useState<
    Record<string, { tag: string; reason: string }>
  >({});
  const [priceComparePkg, setPriceComparePkg] = useState<PackageItem | null>(
    null
  );
  const [holidayFilterIntent, setHolidayFilterIntent] =
    useState<HolidaySpec | null>(null);
  const [feedShuffleSeed, setFeedShuffleSeed] = useState(0);
  const [heroDirection, setHeroDirection] = useState<1 | -1>(1);
  const trendTagsFetchedRef = useRef(false);

  const activeHoliday = autoStatutoryHoliday;
  const statutoryHoliday =
    propStatutoryHoliday !== undefined ? propStatutoryHoliday : autoStatutoryHoliday;

  const persistRecentKeywords = (next: string[]) => {
    try {
      window.localStorage.setItem(
        RECENT_SEARCH_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage quota errors
    }
  };

  const recordRecentKeyword = (rawKeyword: string) => {
    const clean = rawKeyword.trim();
    if (!clean) return;
    setRecentKeywords((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, 6);
      persistRecentKeywords(next);
      return next;
    });
  };

  const removeRecentKeyword = (keyword: string) => {
    setRecentKeywords((prev) => {
      const next = prev.filter((item) => item !== keyword);
      persistRecentKeywords(next);
      return next;
    });
  };

  const clearRecentKeywords = () => {
    setRecentKeywords([]);
    persistRecentKeywords([]);
  };

  const updateBudgetRange = (next: [number, number]) => {
    setBudgetRange(next);
    try {
      window.localStorage.setItem(BUDGET_RANGE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const resetAllFilters = () => {
    setInlineSearchQuery('');
    setSelectedPrefKeyword(null);
    setSelectedThemeFilter(null);
    setSelectedSceneChips([]);
    setPersonaOnlyMode(false);
    setHolidayFilterIntent(null);
    updateBudgetRange(DEFAULT_BUDGET_RANGE);
    onSetCouponIntent?.(null);
  };

  useEffect(() => {
    const clean = inlineSearchQuery.trim();
    if (clean.length < 2) return;
    const timer = window.setTimeout(() => {
      recordRecentKeyword(clean);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [inlineSearchQuery]);

  const heroSwipeStartXRef = useRef<number | null>(null);
  const heroSwipedRef = useRef(false);

  useEffect(() => {
    if (isInteractingHero || powerSavingMode) return;
    const timer = window.setInterval(() => {
      setHeroDirection(1);
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isInteractingHero, powerSavingMode]);

  useEffect(() => {
    if (!isOnline || trendTagsFetchedRef.current) return;
    trendTagsFetchedRef.current = true;
    let cancelled = false;
    const payload = PACKAGES.map((pkg) => {
      const m = getPackageMetrics(pkg.id, savedPackageIds, clickBoosts);
      return {
        id: pkg.id,
        title: pkg.title,
        destination: pkg.destination,
        theme: pkg.theme,
        price: pkg.price,
        soldCount: pkg.soldCount,
        rating: pkg.rating,
        clickCount: m.weeklyClicks,
        favoriteCount: m.favoriteCount,
      };
    });

    fetch('/api/discover/trend-tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packages: payload }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tagsById?: Array<{ id: string; tag: string; reason: string }> } | null) => {
        if (cancelled || !data?.tagsById) return;
        const map: Record<string, { tag: string; reason: string }> = {};
        data.tagsById.forEach((item) => {
          map[item.id] = { tag: item.tag, reason: item.reason };
        });
        setDynamicTagsById(map);
      })
      .catch(() => {
        // Silent optional tag enrichment failure
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline, savedPackageIds, clickBoosts]);

  const {
    pkgMap,
    featuredPkg,
    floorAllInclusive,
    floorFamily,
    floorTeam,
    bestSellers,
    topRated,
  } = useMemo(() => {
    const map = new Map(PACKAGES.map((p) => [p.id, p]));
    return {
      pkgMap: map,
      featuredPkg: PACKAGES.find((p) => p.isFeatured) ?? PACKAGES[1],
      floorAllInclusive: FLOOR_ALL_INCLUSIVE_IDS.map((id) => map.get(id)!).filter(
        Boolean
      ),
      floorFamily: FLOOR_FAMILY_IDS.map((id) => map.get(id)!).filter(Boolean),
      floorTeam: FLOOR_TEAM_IDS.map((id) => map.get(id)!).filter(Boolean),
      bestSellers: BEST_SELLER_IDS.map((id) => map.get(id)!).filter(Boolean),
      topRated: TOP_RATED_IDS.map((id) => map.get(id)!).filter(Boolean),
    };
  }, []);

  const preferredThemes = useMemo<ThemeKey[]>(() => {
    const score = new Map<ThemeKey, number>();
    savedPackageIds.forEach((id) => {
      const p = pkgMap.get(id);
      if (p) score.set(p.theme, (score.get(p.theme) ?? 0) + 3);
    });
    bookings
      .filter((b) => b.status !== 'cancelled')
      .forEach((b) => score.set(b.theme, (score.get(b.theme) ?? 0) + 2));
    browsingHistory.slice(0, 8).forEach((h) => {
      if (h.theme) score.set(h.theme, (score.get(h.theme) ?? 0) + 1);
    });
    return [...score.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t)
      .slice(0, 3);
  }, [savedPackageIds, bookings, browsingHistory, pkgMap]);

  const upcomingOrder = useMemo(() => {
    return bookings
      .filter((b) => b.status === 'active')
      .slice()
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))[0];
  }, [bookings]);

  const trendingTopList = useMemo(() => {
    return PACKAGES.map((pkg) => ({
      pkg,
      metrics: getPackageMetrics(pkg.id, savedPackageIds, clickBoosts),
    }))
      .sort((a, b) => b.metrics.trendScore - a.metrics.trendScore)
      .slice(0, 5)
      .map((item) => item.pkg);
  }, [savedPackageIds, clickBoosts]);

  const offPeakDeals = useMemo(() => {
    return PACKAGES.map((pkg) => {
      const schedule = get14DayPackageSchedule(pkg);
      const dipSlots = schedule.filter((s) => s.isDip);
      const candidates = dipSlots.length > 0 ? dipSlots : schedule;
      const bestDip = candidates.reduce((best, curr) =>
        curr.estimatedPrice < best.estimatedPrice ? curr : best
      );
      const bestCoupon = findBestAvailableCoupon(
        coupons,
        bestDip.estimatedPrice,
        pkg
      );
      const couponDiscount = bestCoupon?.discount ?? 0;
      const netDipPrice = Math.max(0, bestDip.estimatedPrice - couponDiscount);

      return {
        pkg,
        bestDip,
        couponDiscount,
        netDipPrice,
      };
    })
      .slice(0, 6);
  }, [coupons]);

  const moreFeedPackages = useMemo(() => {
    const filtered = PACKAGES.filter((pkg) => {
      if (moreFeedFilter === 'weekend') return pkg.duration.includes('2天');
      if (moreFeedFilter === 'slow') return !pkg.duration.includes('2天');
      return true;
    });
    const sorted = filtered
      .map((pkg) => ({
        pkg,
        metrics: getPackageMetrics(pkg.id, savedPackageIds, clickBoosts),
      }))
      .sort((a, b) => b.metrics.trendScore - a.metrics.trendScore);

    if (feedShuffleSeed === 0 || sorted.length <= 1) return sorted;
    const offset = (feedShuffleSeed * 3) % sorted.length;
    return [...sorted.slice(offset), ...sorted.slice(0, offset)];
  }, [moreFeedFilter, savedPackageIds, clickBoosts, feedShuffleSeed]);

  const visibleFeedItems = useMemo(() => {
    if (moreFeedFilter !== 'all' || showAllFeed) return moreFeedPackages;
    return moreFeedPackages.slice(0, 6);
  }, [moreFeedFilter, showAllFeed, moreFeedPackages]);

  const topTrendingHighlight = useMemo(() => {
    const topPkg = trendingTopList[0];
    if (!topPkg) return null;
    const metrics = getPackageMetrics(topPkg.id, savedPackageIds, clickBoosts);
    const dynamicTag = dynamicTagsById[topPkg.id]?.tag;
    return {
      pkg: topPkg,
      metrics,
      tag: dynamicTag || `热度 +${metrics.favoriteGrowthPct}%`,
    };
  }, [trendingTopList, savedPackageIds, clickBoosts, dynamicTagsById]);

  const preferenceCloud = useMemo(
    () =>
      buildPreferenceTagCloud(browsingHistory, savedPackageIds, bookings).slice(
        0,
        5
      ),
    [browsingHistory, savedPackageIds, bookings]
  );

  const handleDestClick = (dest: DestinationItem) => {
    onOpenSearch({ destination: dest.name });
  };

  const activeTokens = useMemo(() => {
    const tokens: string[] = [];
    if (holidayFilterIntent) {
      tokens.push(`${holidayFilterIntent.name}假期档期`);
    }
    if (activeCouponIntent) {
      tokens.push(`券·${activeCouponIntent.title}`);
    }
    if (selectedPrefKeyword || inlineSearchQuery.trim()) {
      tokens.push(selectedPrefKeyword || inlineSearchQuery.trim());
    }
    if (selectedThemeFilter) {
      tokens.push(`${THEME_LIBRARY[selectedThemeFilter].name}主题`);
    }
    if (personaOnlyMode && vacationPersona) {
      tokens.push(vacationPersona.personaTag);
    }
    selectedSceneChips.forEach((chip) => {
      const label = INSPIRATION_SCENE_CHIPS.find((c) => c.key === chip)?.label;
      if (label) tokens.push(label);
    });
    if (
      budgetRange[0] > BUDGET_MIN_BOUND ||
      budgetRange[1] < BUDGET_MAX_BOUND
    ) {
      tokens.push(
        `¥${budgetRange[0].toLocaleString()}–¥${budgetRange[1].toLocaleString()}`
      );
    }
    return tokens;
  }, [
    holidayFilterIntent,
    activeCouponIntent,
    selectedPrefKeyword,
    inlineSearchQuery,
    selectedThemeFilter,
    personaOnlyMode,
    vacationPersona,
    selectedSceneChips,
    budgetRange,
  ]);

  const expiringSoonCoupon = useMemo(() => {
    return (
      coupons
        .filter((c) => getCouponExpiryInfo(c).isExpiringSoon)
        .sort(
          (a, b) =>
            (getCouponExpiryInfo(a).daysRemaining ?? 99) -
            (getCouponExpiryInfo(b).daysRemaining ?? 99)
        )[0] ?? null
    );
  }, [coupons]);

  const lastViewedPackage = useMemo(() => {
    const entry = browsingHistory.find((h) => h.kind === 'package');
    return entry ? pkgMap.get(entry.id) ?? null : null;
  }, [browsingHistory, pkgMap]);

  const greetingText = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 11) return '早安，林栖';
    if (hr < 14) return '午安，林栖';
    if (hr < 18) return '下午好，林栖';
    return '夜安，林栖';
  }, []);

  const hasAnyFilter = activeTokens.length > 0;
  const isHotActive = selectedSceneChips.includes('hot');
  const shouldHideStickyBar =
    isCompactSearch && (hideFloatingSearch || inspirationModalOpen);
  const morphTransition = powerSavingMode
    ? 'transition-all duration-150 ease-out'
    : 'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';

  const coverReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const destReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const floorReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const rankReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const offPeakReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const moreFeedReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });

  return (
    <div className="w-full min-w-0 pb-8">
      {/* 0.5 节日氛围感渲染器（仅法定假日展示） */}
      <HolidayAtmosphereRenderer
        activeHoliday={activeHoliday}
        autoStatutoryHoliday={autoStatutoryHoliday}
        accentTheme={
          selectedThemeFilter ??
          HERO_SLIDES[heroIdx]?.theme ??
          preferredThemes[0] ??
          'forest'
        }
        powerSavingMode={powerSavingMode}
      />

      {/* 0.8 法定假期动态倒计时（检测到 statutoryHoliday 为真时展示，点击直达假期可约方案） */}
      {Boolean(statutoryHoliday) && (
        <StatutoryHolidayCountdown
          statutoryHoliday={statutoryHoliday}
          isFilterActive={Boolean(holidayFilterIntent)}
          powerSavingMode={powerSavingMode}
          onExploreHoliday={(spec) =>
            setHolidayFilterIntent((prev) =>
              prev?.key === spec.key ? null : spec
            )
          }
        />
      )}

      {/* 1A. 智能灵感聚合中心顶部标题行（随滚动淡出） */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`mt-2 rounded-t-3xl border-x border-t border-[var(--line)] bg-[var(--card)] px-4 sm:px-5 pt-4 pb-2 ${morphTransition} ${
          isCompactSearch
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 min-w-0">
          <div className="min-w-0 flex items-center gap-3">
            <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)] whitespace-nowrap shrink-0">
              找到下一段好假期
            </h2>
            <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[var(--tx2)] truncate tabular-nums">
              <MapPin className="w-[18px] h-[18px] text-[var(--pri)] shrink-0" strokeWidth={1.5} />
              <span className="truncate">
                {DESTINATIONS.length} 个目的地 · {PACKAGES.length} 款套餐
              </span>
            </span>
          </div>

          {hasAnyFilter ? (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              重置 ({activeTokens.length})
            </button>
          ) : upcomingOrder ? (
            <button
              type="button"
              data-theme={upcomingOrder.theme}
              onClick={onGoToItinerary}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
              <span>待出行</span>
              <ChevronRight className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
            </button>
          ) : null}
        </div>
      </div>

      {/* 1B. 统一粘性变形搜索槽位（滑动时隐藏，停止滑动后恢复；紧贴 top-[56px] 消除透底缝隙） */}
      <div
        aria-hidden={shouldHideStickyBar || undefined}
        onPointerDown={(e) => e.stopPropagation()}
        className={`sticky top-[56px] z-30 h-14 flex items-center will-change-transform ${morphTransition} ${
          isCompactSearch
            ? 'bg-gradient-to-b from-[var(--bg)] via-[var(--bg)]/85 to-transparent px-1 pt-1'
            : 'bg-[var(--card)] border-x border-[var(--line)] px-4 sm:px-5'
        } ${
          shouldHideStickyBar
            ? 'opacity-0 -translate-y-3 pointer-events-none'
            : 'opacity-100 translate-y-0'
        }`}
      >
        <div
          onClick={() => {
            setInspirationAutoVoice(false);
            setInspirationModalOpen(true);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setInspirationAutoVoice(false);
              setInspirationModalOpen(true);
            }
          }}
          aria-label="打开智能灵感中心进行标签搜索、查看历史记录与实时语义联想"
          className={`w-full flex items-center gap-2 cursor-pointer ${morphTransition} ${
            isCompactSearch
              ? 'h-11 rounded-full bg-[var(--card)]/95 backdrop-blur-md ring-1 ring-[var(--pri)]/30 hover:ring-[var(--pri)] pl-4 pr-2 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)]'
              : 'h-11 rounded-2xl bg-[var(--bg)] pl-3 pr-2 shadow-none'
          }`}
        >
          <Search
            className={`shrink-0 text-[var(--pri)] ${morphTransition} ${
              isCompactSearch ? 'w-4 h-4' : 'w-[18px] h-[18px]'
            }`}
            strokeWidth={1.65}
          />
          <span
            className={`flex-1 min-w-0 text-xs truncate ${
              hasAnyFilter
                ? 'font-semibold text-[var(--tx)]'
                : 'font-normal text-[var(--tx3)]'
            }`}
          >
            {hasAnyFilter
              ? activeTokens.join(' · ')
              : isCompactSearch && topTrendingHighlight
              ? `热搜：${topTrendingHighlight.pkg.destination} · 搜灵感...`
              : '搜目的地、偏好标签或场景...'}
          </span>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetAllFilters();
              }}
              aria-label="清空已选条件"
              className={`flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer shrink-0 ${morphTransition} ${
                isCompactSearch
                  ? 'w-7 h-7 rounded-full bg-[var(--bg)]'
                  : 'w-8 h-8 rounded-xl bg-[var(--card)]'
              }`}
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInspirationAutoVoice(true);
              setInspirationModalOpen(true);
            }}
            aria-label="打开语音搜索"
            className={`w-8 h-8 bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-l)] flex items-center justify-center cursor-pointer shrink-0 ${morphTransition} ${
              isCompactSearch ? 'rounded-full' : 'rounded-xl'
            }`}
          >
            <Mic className="w-4 h-4" strokeWidth={1.65} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSearch();
            }}
            aria-label="打开多维筛选"
            className={`w-8 h-8 bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--pri-d)] flex items-center justify-center shrink-0 cursor-pointer ${morphTransition} ${
              isCompactSearch ? 'rounded-full' : 'rounded-xl'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.65} />
          </button>
        </div>
      </div>

      {/* 1C. 合并式智能快捷芯片与感知行（去内嵌灰框） */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`rounded-b-3xl border-x border-b border-[var(--line)] bg-[var(--card)] px-4 sm:px-5 pt-2 pb-4 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.32)] ${morphTransition} ${
          isCompactSearch
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            aria-pressed={isHotActive}
            onClick={() =>
              setSelectedSceneChips((prev) =>
                prev.includes('hot')
                  ? prev.filter((c) => c !== 'hot')
                  : [...prev, 'hot']
              )
            }
            className={`min-h-[36px] px-3 py-1 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              isHotActive
                ? 'bg-[var(--acc)] text-white'
                : 'bg-[var(--bg)] text-[var(--tx)] hover:bg-[var(--pri-xl)]'
            }`}
          >
            <Flame
              className={`w-[18px] h-[18px] shrink-0 ${
                isHotActive ? 'text-white' : 'text-[var(--acc)]'
              }`}
              strokeWidth={1.5}
            />
            <span>本周热度</span>
          </button>

          {aiFeaturesEnabled && (
            <button
              type="button"
              onClick={onOpenAiPlanner}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-[var(--pri-xl)] hover:bg-[var(--pri-l)] text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Sparkles className="w-[18px] h-[18px] text-[var(--acc)] shrink-0" strokeWidth={1.5} />
              <span>
                AI 规划
                {browsingHistoryCount > 0 ? ` (${browsingHistoryCount})` : ''}
              </span>
            </button>
          )}

          {preferenceCloud.slice(0, 4).map((item) => {
            const isSelected = selectedPrefKeyword === item.keyword;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    setSelectedPrefKeyword(null);
                    setInlineSearchQuery('');
                    setSelectedThemeFilter(null);
                  } else {
                    setSelectedPrefKeyword(item.keyword);
                    setInlineSearchQuery(item.keyword);
                    setSelectedThemeFilter(item.theme ?? null);
                  }
                }}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[var(--pri-d)] text-white'
                    : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* 动态智能感知行（去嵌套盒） */}
        {(() => {
          if (activeCouponIntent && onSetCouponIntent) {
            return (
              <div className="pt-1 flex items-center justify-between gap-2 text-[12px]">
                <span className="inline-flex items-center gap-2 min-w-0 font-semibold text-[var(--acc)]">
                  <TicketPercent className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
                  <span className="truncate">
                    已按「{activeCouponIntent.title}」自动筛选适用套餐并计算券后价
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onSetCouponIntent(null)}
                  className="px-3 py-1 rounded-lg bg-[var(--bg)] text-[12px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
                >
                  退出选券
                </button>
              </div>
            );
          }

          if (expiringSoonCoupon && onSetCouponIntent) {
            const expInfo = getCouponExpiryInfo(expiringSoonCoupon);
            return (
              <div className="pt-1 flex items-center justify-between gap-2 text-[12px]">
                <span className="inline-flex items-center gap-2 min-w-0 text-red-600 dark:text-red-400 font-semibold">
                  <Clock className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
                  <span className="truncate">
                    {greetingText} · 「{expiringSoonCoupon.title}」
                    {expInfo.urgencyLabel || '即将到期'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onSetCouponIntent(expiringSoonCoupon)}
                  className="px-3 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-[12px] font-semibold text-red-600 dark:text-red-400 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  选适用套餐
                </button>
              </div>
            );
          }

          if (lastViewedPackage) {
            const themeName = THEME_LIBRARY[lastViewedPackage.theme].name;
            return (
              <div className="pt-1 flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-[var(--tx2)]">
                  <span className="font-semibold text-[var(--tx)]">接着逛：</span>
                  {lastViewedPackage.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedThemeFilter(lastViewedPackage.theme)}
                    className="px-3 py-1 rounded-lg bg-[var(--bg)] text-[12px] font-medium text-[var(--tx2)] cursor-pointer whitespace-nowrap"
                  >
                    相似{themeName}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPackage(lastViewedPackage)}
                    className="px-3 py-1 rounded-lg bg-[var(--pri-xl)] text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap"
                  >
                    继续看
                  </button>
                </div>
              </div>
            );
          }

          if (vacationPersona) {
            return (
              <div className="pt-1 flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-[var(--tx2)]">
                  <span className="font-semibold text-[var(--tx)]">{greetingText}</span>
                  {' · '}已记下你的「{vacationPersona.personaTag}」偏好
                </span>
                <button
                  type="button"
                  onClick={() => setPersonaOnlyMode((v) => !v)}
                  className={`px-3 py-1 rounded-lg text-[12px] font-semibold shrink-0 cursor-pointer whitespace-nowrap ${
                    personaOnlyMode
                      ? 'bg-[var(--pri-d)] text-white'
                      : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                  }`}
                >
                  {personaOnlyMode ? '已匹配契合' : '只看契合'}
                </button>
              </div>
            );
          }

          const topTheme = preferredThemes[0] ?? 'forest';
          return (
            <div className="pt-1 flex items-center justify-between gap-2 text-[12px]">
              <span className="min-w-0 truncate text-[var(--tx2)]">
                <span className="font-semibold text-[var(--tx)]">{greetingText}</span>
                {' · '}猜你偏爱「{THEME_LIBRARY[topTheme].name}」松弛感度假
              </span>
              <button
                type="button"
                onClick={() => setSelectedThemeFilter(topTheme)}
                className="px-3 py-1 rounded-lg bg-[var(--pri-xl)] text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 cursor-pointer whitespace-nowrap"
              >
                猜我想去
              </button>
            </div>
          );
        })()}
      </div>

      <div className="mt-8 flex flex-col gap-8">
        {/* 仅当已从灵感中心或热度入口选中条件时，呈现匹配结果列表 */}
        <DiscoverDiscoveryHub
          searchQuery={inlineSearchQuery}
          selectedPrefKeyword={selectedPrefKeyword}
          selectedThemePreset={selectedThemeFilter}
          selectedSceneChips={selectedSceneChips}
          personaOnlyMode={personaOnlyMode}
          budgetRange={budgetRange}
          isOnline={isOnline}
          vacationPersona={vacationPersona}
          activeCouponIntent={activeCouponIntent}
          holidayIntent={holidayFilterIntent}
          powerSavingMode={powerSavingMode}
          dynamicTagsById={dynamicTagsById}
          browsingHistory={browsingHistory}
          savedPackageIds={savedPackageIds}
          bookings={bookings}
          clickBoosts={clickBoosts}
          onResetAllFilters={resetAllFilters}
          onSelectPackage={onSelectPackage}
          onToggleSave={onToggleSave}
          onSharePoster={onShareProductPoster}
          onOpenPriceCompare={setPriceComparePkg}
        />

      {/* 2. 平台主推轮播 */}
      <section aria-label="平台主推" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[18px] sm:text-[20px] font-semibold tracking-tight text-[var(--tx)]">
            平台主推
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setHeroDirection(-1);
                setHeroIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                );
              }}
              aria-label="上一帧"
              className="w-10 h-10 rounded-full bg-[var(--card)] surface-subtle flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] active:scale-90 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setHeroDirection(1);
                setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
              }}
              aria-label="下一帧"
              className="w-10 h-10 rounded-full bg-[var(--card)] surface-subtle flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] active:scale-90 transition-all cursor-pointer"
            >
              <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            heroSwipeStartXRef.current = e.clientX;
            heroSwipedRef.current = false;
            setIsInteractingHero(true);
          }}
          onPointerUp={(e) => {
            setIsInteractingHero(false);
            const startX = heroSwipeStartXRef.current;
            heroSwipeStartXRef.current = null;
            if (startX === null) return;
            const deltaX = e.clientX - startX;
            if (Math.abs(deltaX) > 36) {
              heroSwipedRef.current = true;
              triggerHapticFeedback('tap', !powerSavingMode);
              if (deltaX < 0) {
                setHeroDirection(1);
                setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
              } else {
                setHeroDirection(-1);
                setHeroIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                );
              }
            }
          }}
          onPointerCancel={() => {
            heroSwipeStartXRef.current = null;
            setIsInteractingHero(false);
          }}
          onMouseEnter={() => setIsInteractingHero(true)}
          onMouseLeave={() => setIsInteractingHero(false)}
          className="group relative rounded-3xl overflow-hidden bg-[var(--card)] surface-hero h-[304px] sm:h-[328px] lg:h-[344px] touch-pan-y select-none"
        >
          {HERO_SLIDES.map((slide, idx) => {
            const active = idx === heroIdx;
            const themeMeta = THEME_LIBRARY[slide.theme];
            const linkedPkg = pkgMap.get(slide.packageId);

            return (
              <motion.div
                key={slide.id}
                data-theme={slide.theme}
                aria-hidden={!active}
                initial={false}
                animate={
                  powerSavingMode
                    ? { opacity: active ? 1 : 0 }
                    : {
                        opacity: active ? 1 : 0,
                        x: active ? 0 : heroDirection * 18,
                        scale: active ? 1 : 0.985,
                      }
                }
                transition={{
                  duration: powerSavingMode ? 0.15 : 0.42,
                  ease: APPLE_EASE,
                }}
                onClick={() => {
                  if (heroSwipedRef.current) {
                    heroSwipedRef.current = false;
                    return;
                  }
                  if (active && linkedPkg) onSelectPackage(linkedPkg);
                }}
                className={`absolute inset-0 cursor-pointer ${
                  active ? 'z-10' : 'z-0 pointer-events-none'
                }`}
              >
                <motion.div
                  aria-hidden="true"
                  animate={{
                    scale: active && !powerSavingMode ? 1.04 : 1,
                  }}
                  transition={{
                    duration: active && !powerSavingMode ? 5.2 : 0.4,
                    ease: 'easeOut',
                  }}
                  className="w-full h-full will-change-transform"
                >
                  <ThemeArtwork
                    theme={slide.theme}
                    gradient={slide.gradient}
                    className="w-full h-full"
                  />
                </motion.div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/30 to-black/10" />

                <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-white text-[12px] font-medium">
                  <span className="inline-flex items-center gap-2 bg-black/35 backdrop-blur-sm border border-white/15 px-3 py-1 rounded-full">
                    <span
                      className="w-2 h-2 rounded-full border border-white/80"
                      style={{ backgroundColor: themeMeta.swatch }}
                    />
                    <span>{themeMeta.name}主题</span>
                  </span>
                  <span className="inline-flex items-center gap-1 bg-black/35 backdrop-blur-sm border border-white/15 px-3 py-1 rounded-full">
                    <MapPin className="w-[14px] h-[14px]" strokeWidth={1.5} />
                    <span>{slide.location}</span>
                  </span>
                </div>

                <motion.div
                  animate={
                    powerSavingMode
                      ? { opacity: active ? 1 : 0 }
                      : { opacity: active ? 1 : 0, y: active ? 0 : 8 }
                  }
                  transition={{ duration: 0.36, ease: APPLE_EASE }}
                  className="absolute inset-x-0 bottom-0 p-5 pr-20 text-white"
                >
                  <h2 className="font-editorial text-[22px] font-semibold leading-snug whitespace-pre-line text-balance">
                    {slide.title}
                  </h2>

                  <div className="mt-4">
                    <button
                      type="button"
                      tabIndex={active ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHapticFeedback('tap', !powerSavingMode);
                        if (linkedPkg) onSelectPackage(linkedPkg);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-semibold text-white hover:brightness-105 active:scale-[0.97] transition-all cursor-pointer min-h-[40px]"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      <span className="tabular-nums">{slide.priceLabel}</span>
                      <span>· 立即预订</span>
                      <ArrowRight className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })}

          {/* 单一共享分帧进度圆点指示器 */}
          <div className="absolute bottom-5 right-4 z-20 flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-black/28 backdrop-blur-xs border border-white/12">
            {HERO_SLIDES.map((s, dotIdx) => {
              const isDotActive = dotIdx === heroIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`切换到第 ${dotIdx + 1} 张`}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setHeroDirection(dotIdx >= heroIdx ? 1 : -1);
                    setHeroIdx(dotIdx);
                  }}
                  className={`relative h-1.5 rounded-full overflow-hidden transition-all cursor-pointer ${
                    isDotActive ? 'w-6 bg-white/35' : 'w-1.5 bg-white/50 hover:bg-white/75'
                  }`}
                >
                  {isDotActive && (
                    <motion.span
                      key={`hero-dot-progress-${heroIdx}-${isInteractingHero || powerSavingMode ? 'paused' : 'run'}`}
                      aria-hidden="true"
                      initial={{ scaleX: isInteractingHero || powerSavingMode ? 1 : 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: isInteractingHero || powerSavingMode ? 0.15 : 5.2,
                        ease: 'linear',
                      }}
                      className="absolute inset-0 bg-white rounded-full origin-left"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 季节内容后置，让搜索后的第一屏更快进入主推套餐 */}
      <SolarTermGuideCard
        selectedThemeFilter={selectedThemeFilter}
        powerSavingMode={powerSavingMode}
        onSelectThemeFilter={(theme) => setSelectedThemeFilter(theme)}
        onSelectPackage={onSelectPackage}
      />

      {/* 4. 本期封面 */}
      <section
        ref={coverReveal.ref}
        aria-label="本期封面"
        className="flex flex-col gap-3"
      >
        <motion.div
          initial={coverReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
          animate={
            coverReveal.isRevealed
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 10 }
          }
          transition={{
            duration: coverReveal.shouldReduce ? 0.1 : 0.34,
            ease: APPLE_EASE,
          }}
          className="flex items-center justify-between gap-2"
        >
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)]">
            本期封面
          </h2>
          <button
            type="button"
            onClick={() => onOpenSearch()}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px] shrink-0"
          >
            <span>全部精选</span>
            <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
              <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
          </button>
        </motion.div>

        <StaggerRevealItem
          revealed={coverReveal.isRevealed}
          index={0}
          baseDelay={0.06}
          yOffset={16}
          powerSavingMode={powerSavingMode}
        >
        <article
          data-theme={featuredPkg.theme}
          onClick={() => onSelectPackage(featuredPkg)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectPackage(featuredPkg);
            }
          }}
          className="group bg-[var(--card)] surface-card-interactive rounded-3xl overflow-hidden cursor-pointer active:scale-[0.99] sm:grid sm:grid-cols-[196px_1fr] lg:grid-cols-[232px_1fr] sm:items-stretch"
        >
          <div className="relative h-40 sm:h-full sm:min-h-[212px] overflow-hidden">
            <ThemeArtwork
              theme={featuredPkg.theme}
              gradient={featuredPkg.gradient}
              className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-[12px] font-medium">
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                  style={{
                    backgroundColor: THEME_LIBRARY[featuredPkg.theme].swatch,
                  }}
                />
                <span className="truncate">{THEME_LIBRARY[featuredPkg.theme].name}主题</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{featuredPkg.destination}</span>
              </span>
              <span className="tabular-nums sm:hidden shrink-0">
                已售 {featuredPkg.soldCount}
              </span>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between min-w-0">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)]">
                <span>{featuredPkg.sceneTag}</span>
                <span aria-hidden="true">·</span>
                <span>{featuredPkg.duration}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  ★ {featuredPkg.rating.toFixed(1)}
                </span>
              </div>

              <h3 className="mt-2 font-editorial text-[20px] font-semibold text-[var(--tx)] leading-snug">
                {featuredPkg.title}
              </h3>
              <p className="mt-2 text-[14px] text-[var(--tx2)] font-normal leading-relaxed line-clamp-2 sm:line-clamp-3">
                {featuredPkg.summary}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <div>
                {featuredPkg.originalPrice && (
                  <div className="text-[12px] text-[var(--tx3)] line-through tabular-nums">
                    ¥{featuredPkg.originalPrice.toLocaleString()}
                  </div>
                )}
                <div className="flex items-baseline gap-1">
                  <span className="text-[24px] font-bold tabular-nums text-[var(--acc)]">
                    ¥{featuredPkg.price.toLocaleString()}
                  </span>
                  <span className="text-[12px] text-[var(--tx2)] font-normal">
                    {featuredPkg.unit}
                  </span>
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-[12px] font-semibold text-white whitespace-nowrap shrink-0 group-hover:brightness-105 transition-all"
                style={{ backgroundColor: 'var(--acc)' }}
              >
                <span>立即预订</span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <ArrowRight className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} />
                </span>
              </span>
            </div>
          </div>
        </article>
        </StaggerRevealItem>
      </section>

      {/* 4.5 地域与异域风情（展示不同目的地特色文化、地标建筑与时令景观，含悬浮文化指数层） */}
      <RegionalCustomsSection
        powerSavingMode={powerSavingMode}
        onSelectPackage={onSelectPackage}
        onSelectDestination={(destName) => onOpenSearch({ destination: destName })}
        onOpenAll={() => onOpenSearch()}
      />

      {/* 5. 去哪儿（紧凑两行目的地快捷直达宫格） */}
      <section ref={destReveal.ref} aria-label="目的地灵感" className="flex flex-col gap-3">
        <motion.div
          initial={destReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
          animate={
            destReveal.isRevealed
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 10 }
          }
          transition={{
            duration: destReveal.shouldReduce ? 0.1 : 0.34,
            ease: APPLE_EASE,
          }}
          className="flex items-center justify-between gap-2"
        >
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)]">
            去哪儿
          </h2>
          <button
            type="button"
            onClick={() => onOpenSearch()}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px] shrink-0"
          >
            <span>全部</span>
            <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
              <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
          </button>
        </motion.div>

        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="w-full min-w-0 grid grid-rows-2 grid-flow-col auto-cols-[156px] sm:auto-cols-[172px] lg:auto-cols-[188px] gap-3 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]"
        >
          {DESTINATIONS.map((dest, destIdx) => {
            const meta = THEME_LIBRARY[dest.theme];
            return (
              <StaggerRevealItem
                key={dest.id}
                revealed={destReveal.isRevealed}
                index={Math.floor(destIdx / 2)}
                staggerStep={0.045}
                baseDelay={0.03}
                yOffset={12}
                powerSavingMode={powerSavingMode}
                className="snap-start flex"
              >
                <button
                  type="button"
                  data-theme={dest.theme}
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    handleDestClick(dest);
                  }}
                  className="group w-full min-h-[64px] rounded-2xl bg-[var(--card)] surface-subtle hover:border-[var(--pri)]/50 px-4 py-3 text-left cursor-pointer active:scale-[0.98] transition-all flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                      />
                      <span className="text-[14px] font-semibold text-[var(--tx)] truncate">
                        {dest.name}
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--tx2)] truncate tabular-nums">
                      {dest.region} · {dest.packageCount}套
                    </div>
                  </div>
                  <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                    <ChevronRight
                      className="w-[18px] h-[18px] text-[var(--tx3)] group-hover:text-[var(--pri-d)] dark:group-hover:text-[var(--pri)] group-hover:translate-x-0.5 transition-all"
                      strokeWidth={1.5}
                    />
                  </span>
                </button>
              </StaggerRevealItem>
            );
          })}
        </div>
      </section>

      {/* 5.5 精选主题专题 */}
      <section
        ref={floorReveal.ref}
        aria-label="精选主题专题"
        className="flex flex-col gap-3"
      >
        <motion.div
          initial={floorReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
          animate={
            floorReveal.isRevealed
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 10 }
          }
          transition={{
            duration: floorReveal.shouldReduce ? 0.1 : 0.34,
            ease: APPLE_EASE,
          }}
          className="flex items-center justify-between gap-2"
        >
          <h2 className="min-w-0 pr-2 text-[18px] font-semibold tracking-tight text-[var(--tx)]">
            精选主题专题
            {activeHoliday && (
              <span
                className="ml-2 text-[12px] font-semibold"
                style={{ color: activeHoliday.primaryColor }}
              >
                · {activeHoliday.name}精选
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={() =>
              activeFloorTab === 'team'
                ? onSwitchToEnterprise()
                : onOpenSearch({
                    scene: activeFloorTab === 'family' ? 'family' : 'couple',
                  })
            }
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 cursor-pointer min-h-[36px]"
          >
            <span>{activeFloorTab === 'team' ? '企业专区' : '更多'}</span>
            <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
              <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
          </button>
        </motion.div>

        <div
          role="tablist"
          aria-label="精选专题分类"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--card)] surface-subtle"
        >
          {(
            [
              { key: 'allInclusive', label: '两天一夜全包' },
              { key: 'family', label: '亲子不累' },
              { key: 'team', label: '团队包场' },
            ] as Array<{ key: CuratedFloorTab; label: string }>
          ).map((tab) => {
            const active = activeFloorTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) triggerHapticFeedback('tap', !powerSavingMode);
                  setActiveFloorTab(tab.key);
                }}
                className={`relative min-w-0 truncate py-2 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'text-[var(--tx)]' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill
                    layoutId="discover-floor-pill"
                    className="bg-[var(--bg)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeFloorTab}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={
              powerSavingMode
                ? { opacity: 0, transition: { duration: 0.08 } }
                : { opacity: 0, y: -6, transition: { duration: 0.12, ease: APPLE_EASE } }
            }
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]"
          >
            {(activeFloorTab === 'allInclusive'
              ? floorAllInclusive
              : activeFloorTab === 'family'
              ? floorFamily
              : floorTeam
            ).map((pkg, idx) => (
              <StaggerRevealItem
                key={`${activeFloorTab}-${pkg.id}`}
                revealed={floorReveal.isRevealed}
                index={idx}
                powerSavingMode={powerSavingMode}
                className="w-[216px] sm:w-[232px] lg:w-[244px] shrink-0 snap-start flex"
              >
                <PackageCard
                  pkg={pkg}
                  appliedTheme={pkg.theme}
                  isSaved={savedPackageIds.includes(pkg.id)}
                  favoriteCount={
                    getPackageMetrics(pkg.id, savedPackageIds, clickBoosts)
                      .favoriteCount
                  }
                  dynamicTrendTag={
                    activeFloorTab === 'allInclusive'
                      ? dynamicTagsById[pkg.id]?.tag
                      : undefined
                  }
                  dynamicTrendReason={
                    activeFloorTab === 'allInclusive'
                      ? dynamicTagsById[pkg.id]?.reason
                      : undefined
                  }
                  holidaySpec={activeHoliday}
                  onToggleSave={onToggleSave}
                  onSelect={onSelectPackage}
                  onSharePoster={onShareProductPoster}
                  onOpenPriceCompare={setPriceComparePkg}
                  compact
                />
              </StaggerRevealItem>
            ))}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 7. 度假风向榜 */}
      <section
        ref={rankReveal.ref}
        aria-label="度假风向榜"
        className="flex flex-col gap-3"
      >
        <motion.div
          initial={rankReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
          animate={
            rankReveal.isRevealed
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 10 }
          }
          transition={{
            duration: rankReveal.shouldReduce ? 0.1 : 0.34,
            ease: APPLE_EASE,
          }}
          className="flex items-center justify-between gap-2"
        >
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)]">
            度假风向榜
          </h2>
          <button
            type="button"
            onClick={() => onOpenSearch()}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px] shrink-0"
          >
            <span>全部榜单</span>
            <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
              <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
          </button>
        </motion.div>

        <div
          role="tablist"
          aria-label="度假风向榜维度"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--card)] surface-subtle"
        >
          {(
            [
              { key: 'bestseller', label: '热销榜' },
              { key: 'toprated', label: '口碑 4.8+' },
              { key: 'trending', label: '飙升榜' },
            ] as Array<{ key: RankBoardTab; label: string }>
          ).map((tab) => {
            const active = activeRankTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) triggerHapticFeedback('tap', !powerSavingMode);
                  setActiveRankTab(tab.key);
                }}
                className={`relative min-w-0 truncate py-2 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'text-[var(--tx)]' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill
                    layoutId="discover-rank-pill"
                    className="bg-[var(--bg)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeRankTab}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={
              powerSavingMode
                ? { opacity: 0, transition: { duration: 0.08 } }
                : { opacity: 0, y: -6, transition: { duration: 0.12, ease: APPLE_EASE } }
            }
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]"
          >
            {(activeRankTab === 'bestseller'
              ? bestSellers
              : activeRankTab === 'toprated'
              ? topRated
              : trendingTopList
            ).map((pkg, index) => {
              const metrics = getPackageMetrics(
                pkg.id,
                savedPackageIds,
                clickBoosts
              );
              return (
                <StaggerRevealItem
                  key={`${activeRankTab}-${pkg.id}`}
                  revealed={rankReveal.isRevealed}
                  index={index}
                  powerSavingMode={powerSavingMode}
                  className="w-[196px] sm:w-[208px] lg:w-[220px] shrink-0 snap-start flex"
                >
                  <PackageCard
                    pkg={pkg}
                    appliedTheme={pkg.theme}
                    isSaved={savedPackageIds.includes(pkg.id)}
                    favoriteCount={metrics.favoriteCount}
                    trendBadge={
                      activeRankTab === 'trending'
                        ? `+${metrics.favoriteGrowthPct}% 增速 · ${metrics.clickRatePct}% 点击`
                        : undefined
                    }
                    dynamicTrendTag={dynamicTagsById[pkg.id]?.tag}
                    dynamicTrendReason={dynamicTagsById[pkg.id]?.reason}
                    holidaySpec={activeHoliday}
                    onToggleSave={onToggleSave}
                    onSelect={onSelectPackage}
                    onSharePoster={onShareProductPoster}
                    onOpenPriceCompare={setPriceComparePkg}
                    rankIndex={
                      activeRankTab === 'bestseller' || activeRankTab === 'trending'
                        ? index
                        : undefined
                    }
                    showRating={activeRankTab === 'toprated'}
                    compact
                  />
                </StaggerRevealItem>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 8. 未来两周错峰日期参考 */}
      {offPeakDeals.length > 0 && (
        <section ref={offPeakReveal.ref} aria-label="未来两周错峰日期参考" className="flex flex-col gap-3">
          <motion.div
            initial={offPeakReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
            animate={
              offPeakReveal.isRevealed
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 10 }
            }
            transition={{
              duration: offPeakReveal.shouldReduce ? 0.1 : 0.34,
              ease: APPLE_EASE,
            }}
            className="flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)]">
                错峰日期参考
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--tx2)]">
                价格为日期估算，最终金额以所选日期、人数和结算页为准。
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSearch()}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px] shrink-0"
            >
              <span>全部套餐</span>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </span>
            </button>
          </motion.div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]"
          >
            {offPeakDeals.map(
              (
                {
                  pkg,
                  bestDip,
                  couponDiscount,
                  netDipPrice,
                },
                dealIdx
              ) => {
                const themeMeta = THEME_LIBRARY[pkg.theme];
                const isSaved = savedPackageIds.includes(pkg.id);
                return (
                  <StaggerRevealItem
                    key={pkg.id}
                    revealed={offPeakReveal.isRevealed}
                    index={dealIdx}
                    powerSavingMode={powerSavingMode}
                    className="w-[228px] sm:w-[244px] lg:w-[260px] shrink-0 snap-start flex"
                  >
                  <article
                    data-theme={pkg.theme}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      onSelectPackage(pkg, bestDip.dateYmd);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerHapticFeedback('tap', !powerSavingMode);
                        onSelectPackage(pkg, bestDip.dateYmd);
                      }
                    }}
                    className="group w-full rounded-2xl bg-[var(--card)] surface-card-interactive active:scale-[0.985] overflow-hidden text-left cursor-pointer flex flex-col"
                  >
                    <div className="relative h-28 w-full overflow-hidden shrink-0">
                      <ThemeArtwork
                        theme={pkg.theme}
                        gradient={pkg.gradient}
                        compact
                        className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                      <span
                        className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold text-white tabular-nums"
                        style={{ backgroundColor: 'var(--acc)' }}
                      >
                        日期价估算
                      </span>
                      <button
                        type="button"
                        aria-pressed={isSaved}
                        aria-label={isSaved ? `取消收藏 ${pkg.title}` : `收藏 ${pkg.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHapticFeedback(isSaved ? 'tap' : 'save', !powerSavingMode);
                          onToggleSave(pkg.id, e.currentTarget.getBoundingClientRect());
                        }}
                        className={`absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          isSaved
                            ? 'bg-rose-500 text-white'
                            : 'bg-black/35 text-white/90 hover:bg-black/55 backdrop-blur-xs'
                        }`}
                      >
                        <Heart
                          className={`w-[18px] h-[18px] ${isSaved ? 'fill-current' : ''}`}
                          strokeWidth={1.5}
                        />
                      </button>
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white text-[12px] font-medium">
                        <span className="inline-flex items-center gap-2 truncate">
                          <span
                            className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                            style={{ backgroundColor: themeMeta.swatch }}
                          />
                          <span className="truncate">{pkg.destination}</span>
                        </span>
                        <span className="opacity-90 shrink-0">{pkg.duration}</span>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <h3 className="text-[14px] font-semibold text-[var(--tx)] line-clamp-1">
                          {pkg.title}
                        </h3>
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--pri-d)] dark:text-[var(--pri)] truncate tabular-nums">
                            <Calendar className="w-[14px] h-[14px] shrink-0" strokeWidth={1.5} />
                            <span>
                              {bestDip.shortDate} {bestDip.weekdayLabel} · 参考日期
                            </span>
                          </span>
                          {couponDiscount > 0 && (
                            <span className="font-semibold text-[var(--acc)] shrink-0 tabular-nums">
                              估算含券 -¥{couponDiscount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1 min-w-0">
                          <span className="text-[11px] text-[var(--tx2)]">估算</span>
                          <span className="text-[18px] font-bold tabular-nums text-[var(--acc)]">
                            ¥{netDipPrice.toLocaleString()}
                          </span>
                          <span className="text-[12px] text-[var(--tx2)] font-normal">
                            {pkg.unit}
                          </span>
                        </div>
                        <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                          <ArrowRight className="w-[18px] h-[18px] text-[var(--tx3)] group-hover:text-[var(--pri-d)] dark:group-hover:text-[var(--pri)] group-hover:translate-x-0.5 transition-all" strokeWidth={1.5} />
                        </span>
                      </div>
                    </div>
                  </article>
                  </StaggerRevealItem>
                );
              }
            )}
          </div>
        </section>
      )}

      {/* 9. 更多精选（移动端单列 / 宽屏双列网格发现流） */}
      <section ref={moreFeedReveal.ref} aria-label="更多精选" className="flex flex-col gap-3">
        <motion.div
          initial={moreFeedReveal.shouldReduce ? false : { opacity: 0, y: 10 }}
          animate={
            moreFeedReveal.isRevealed
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 10 }
          }
          transition={{
            duration: moreFeedReveal.shouldReduce ? 0.1 : 0.34,
            ease: APPLE_EASE,
          }}
          className="flex items-center justify-between gap-2"
        >
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)]">
            更多精选
          </h2>

          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setFeedShuffleSeed((s) => s + 1);
            }}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:opacity-80 cursor-pointer min-h-[36px] shrink-0"
          >
            <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
              <RefreshCw className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
            <span>换一批</span>
          </button>
        </motion.div>

        <div
          role="tablist"
          aria-label="更多精选时长筛选"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--card)] surface-subtle"
        >
          {(
            [
              { key: 'all', label: '全部' },
              { key: 'weekend', label: '周末2日' },
              { key: 'slow', label: '3天+慢游' },
            ] as Array<{ key: MoreFeedFilter; label: string }>
          ).map((tab) => {
            const active = moreFeedFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setMoreFeedFilter(tab.key);
                  }
                }}
                className={`relative min-w-0 truncate py-2 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'text-[var(--tx)]' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill
                    layoutId="discover-more-feed-pill"
                    className="bg-[var(--bg)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-4 items-stretch">
          {visibleFeedItems.map(({ pkg, metrics }, feedIdx) => {
            const isPersonaMatch =
              vacationPersona &&
              (vacationPersona.idealTheme === pkg.theme ||
                vacationPersona.recommendations.some(
                  (rec) => rec.packageId === pkg.id
                ));
            const isPreferredTheme = preferredThemes.includes(pkg.theme);
            const matchNote = isPersonaMatch
              ? `契合「${vacationPersona?.personaTag}」偏好`
              : isPreferredTheme
              ? `基于你常看的${THEME_LIBRARY[pkg.theme].name}主题`
              : undefined;

            return (
              <StaggerRevealItem
                key={`${moreFeedFilter}-${feedShuffleSeed}-${pkg.id}`}
                index={feedIdx % 2}
                staggerStep={0.065}
                baseDelay={0.02}
                yOffset={18}
                powerSavingMode={powerSavingMode}
                className="h-full"
              >
                <LazyPackageCard
                  pkg={pkg}
                  appliedTheme={pkg.theme}
                  isSaved={savedPackageIds.includes(pkg.id)}
                  favoriteCount={metrics.favoriteCount}
                  trendBadge={matchNote}
                  dynamicTrendTag={dynamicTagsById[pkg.id]?.tag}
                  dynamicTrendReason={dynamicTagsById[pkg.id]?.reason}
                  holidaySpec={activeHoliday}
                  onToggleSave={onToggleSave}
                  onSelect={onSelectPackage}
                  onSharePoster={onShareProductPoster}
                  onOpenPriceCompare={setPriceComparePkg}
                  compact
                />
              </StaggerRevealItem>
            );
          })}
        </div>

        {moreFeedFilter === 'all' && moreFeedPackages.length > 6 && (
          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setShowAllFeed((prev) => !prev);
            }}
            className="mt-1 w-full min-h-[44px] rounded-2xl bg-[var(--card)] surface-subtle hover:border-[var(--pri)]/45 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center justify-center gap-1 active:scale-[0.985] transition-all cursor-pointer"
          >
            {showAllFeed ? (
              <>
                <span>收起部分套餐</span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <ChevronUp className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </>
            ) : (
              <>
                <span>
                  展开其余 {moreFeedPackages.length - 6} 个一价全包套餐
                </span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <ChevronDown className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </>
            )}
          </button>
        )}
      </section>
      </div>

      {/* 统一『智能灵感中心』弹窗（整合搜索框、偏好标签云、快捷入口、历史记录与实时语义联想） */}
      <InspirationCenterModal
        open={inspirationModalOpen}
        autoStartVoice={inspirationAutoVoice}
        isOnline={isOnline}
        powerSavingMode={powerSavingMode}
        aiFeaturesEnabled={aiFeaturesEnabled}
        query={inlineSearchQuery}
        selectedPrefKeyword={selectedPrefKeyword}
        selectedThemePreset={selectedThemeFilter}
        selectedSceneChips={selectedSceneChips}
        personaOnlyMode={personaOnlyMode}
        budgetRange={budgetRange}
        recentKeywords={recentKeywords}
        vacationPersona={vacationPersona}
        dynamicTagsById={dynamicTagsById}
        browsingHistory={browsingHistory}
        savedPackageIds={savedPackageIds}
        bookings={bookings}
        clickBoosts={clickBoosts}
        onChangeQuery={(next) => {
          setInlineSearchQuery(next);
          if (!next.trim()) {
            setSelectedPrefKeyword(null);
            setSelectedThemeFilter(null);
          }
        }}
        onSelectPrefTag={(kw, theme) => {
          setSelectedPrefKeyword(kw);
          if (kw) {
            setInlineSearchQuery(kw);
          } else {
            setInlineSearchQuery('');
          }
          setSelectedThemeFilter(kw ? theme ?? null : null);
        }}
        onToggleSceneChip={(chip) =>
          setSelectedSceneChips((prev) =>
            prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
          )
        }
        onClearSceneChips={() => setSelectedSceneChips([])}
        onTogglePersonaOnly={() => setPersonaOnlyMode((prev) => !prev)}
        onChangeBudgetRange={updateBudgetRange}
        onResetBudgetRange={() => updateBudgetRange(DEFAULT_BUDGET_RANGE)}
        onCommitSearch={recordRecentKeyword}
        onRemoveRecentKeyword={removeRecentKeyword}
        onClearRecentKeywords={clearRecentKeywords}
        onResetAllFilters={resetAllFilters}
        onSelectPackage={onSelectPackage}
        onToggleSave={onToggleSave}
        onSharePoster={onShareProductPoster}
        onOpenPriceCompare={setPriceComparePkg}
        onOpenAdvancedFilter={(preset) => onOpenSearch(preset)}
        onOpenAiPlanner={onOpenAiPlanner}
        onSwitchToEnterprise={onSwitchToEnterprise}
        onClose={() => {
          setInspirationModalOpen(false);
          setInspirationAutoVoice(false);
        }}
      />
      {/* AI 比价助手弹窗 */}
      <AiPriceCompareModal
        pkg={priceComparePkg}
        bookings={bookings}
        savedPackageIds={savedPackageIds}
        browsingHistory={browsingHistory}
        isOnline={isOnline}
        onClose={() => setPriceComparePkg(null)}
        onBookWithStrategy={(pkg, preferredDateYmd) => {
          setPriceComparePkg(null);
          onSelectPackage(pkg, preferredDateYmd);
        }}
      />
    </div>
  );
};
