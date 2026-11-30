import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UserCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { calculateCouponDiscount } from '../data/couponsData';
import { BookingOrder, CouponItem, PackageItem, ThemeKey } from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { HolidaySpec } from '../utils/holidayAtmosphere';
import { getPackageMetrics } from '../utils/productMetrics';
import {
  BUDGET_MAX_BOUND,
  BUDGET_MIN_BOUND,
  DEFAULT_BUDGET_RANGE,
  DynamicSceneFilter,
} from './InspirationCenterModal';
import { LazyPackageCard } from './LazyPackageCard';
import { VacationPersonaResult } from './VacationPersonalityModule';
import { APPLE_EASE } from '../utils/motionPrimitives';

interface DiscoverDiscoveryHubProps {
  searchQuery: string;
  selectedPrefKeyword: string | null;
  selectedThemePreset?: ThemeKey | null;
  selectedSceneChips: DynamicSceneFilter[];
  personaOnlyMode: boolean;
  budgetRange?: [number, number];
  isOnline?: boolean;
  vacationPersona?: VacationPersonaResult | null;
  activeCouponIntent?: CouponItem | null;
  holidayIntent?: HolidaySpec | null;
  powerSavingMode?: boolean;
  dynamicTagsById?: Record<string, { tag: string; reason: string }>;
  browsingHistory: BrowsingHistoryEntry[];
  savedPackageIds: string[];
  bookings: BookingOrder[];
  clickBoosts: Record<string, number>;
  onResetAllFilters: () => void;
  onSelectPackage: (pkg: PackageItem) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onSharePoster: (pkg: PackageItem) => void;
  onOpenPriceCompare?: (pkg: PackageItem) => void;
}

const HOLIDAY_PREFERRED_THEMES: Record<HolidaySpec['key'], ThemeKey[]> = {
  new_year: ['snow', 'heritage', 'city', 'forest'],
  spring_festival: ['snow', 'heritage', 'blossom', 'city'],
  qingming: ['blossom', 'forest', 'heritage', 'ocean'],
  labor_day: ['ocean', 'forest', 'grassland', 'desert'],
  dragon_boat: ['forest', 'ocean', 'grassland', 'heritage'],
  mid_autumn: ['autumn', 'heritage', 'city', 'forest'],
  national_day: ['autumn', 'grassland', 'desert', 'snow'],
};

function matchesDynamicScene(pkg: PackageItem, filter: DynamicSceneFilter): boolean {
  if (filter === 'hot') return true;
  if (filter === 'family') return pkg.scenes.includes('family');
  if (filter === 'couple') return pkg.scenes.includes('couple');
  if (filter === 'team') return pkg.scenes.includes('team');
  if (filter === 'allInclusive') return pkg.serviceCount >= 7;
  if (filter === 'secluded') {
    return (
      pkg.theme === 'forest' ||
      pkg.theme === 'heritage' ||
      pkg.theme === 'desert' ||
      pkg.theme === 'autumn'
    );
  }
  return true;
}

export const DiscoverDiscoveryHub: React.FC<DiscoverDiscoveryHubProps> = ({
  searchQuery,
  selectedPrefKeyword,
  selectedThemePreset,
  selectedSceneChips,
  personaOnlyMode,
  budgetRange = DEFAULT_BUDGET_RANGE,
  isOnline = true,
  vacationPersona,
  activeCouponIntent = null,
  holidayIntent = null,
  powerSavingMode = false,
  dynamicTagsById = {},
  savedPackageIds,
  clickBoosts,
  onResetAllFilters,
  onSelectPackage,
  onToggleSave,
  onSharePoster,
  onOpenPriceCompare,
}) => {
  const activeQuery = (selectedPrefKeyword ?? searchQuery).trim().toLowerCase();
  const [minBudget, maxBudget] = budgetRange;
  const hasBudgetFilter =
    minBudget > BUDGET_MIN_BOUND || maxBudget < BUDGET_MAX_BOUND;
  const hasActiveFilter =
    Boolean(activeQuery) ||
    Boolean(selectedThemePreset) ||
    Boolean(activeCouponIntent) ||
    Boolean(holidayIntent) ||
    selectedSceneChips.length > 0 ||
    hasBudgetFilter ||
    (personaOnlyMode && Boolean(vacationPersona));

  const sectionRef = useRef<HTMLElement | null>(null);
  const prevHasActiveFilterRef = useRef(false);

  useEffect(() => {
    const wasActive = prevHasActiveFilterRef.current;
    prevHasActiveFilterRef.current = hasActiveFilter;
    if (!wasActive && hasActiveFilter) {
      const timer = window.setTimeout(() => {
        sectionRef.current?.scrollIntoView({
          behavior: powerSavingMode ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }, 90);
      return () => window.clearTimeout(timer);
    }
  }, [hasActiveFilter, powerSavingMode]);

  const [serverMatchedIds, setServerMatchedIds] = useState<string[] | null>(
    null
  );
  const [filteredOutCount, setFilteredOutCount] = useState(0);

  const personaRankMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!vacationPersona) return map;
    vacationPersona.recommendations.forEach((rec, idx) => {
      map.set(rec.packageId, 200 - idx * 20);
    });
    return map;
  }, [vacationPersona]);

  const catalogPayload = useMemo(
    () =>
      PACKAGES.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        destination: p.destination,
        theme: p.theme,
        sceneTag: p.sceneTag,
        summary: p.summary,
        price: p.price,
        serviceCount: p.serviceCount,
        scenes: p.scenes,
        highlights: p.highlights,
        services: p.services.map((s) => ({ title: s.title, detail: s.detail })),
      })),
    []
  );

  useEffect(() => {
    if (!hasActiveFilter || !isOnline || activeCouponIntent || holidayIntent) {
      setServerMatchedIds(null);
      setFilteredOutCount(0);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/discover/budget-filter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            minBudget,
            maxBudget,
            query: activeQuery,
            themePreset: selectedThemePreset ?? null,
            sceneChips: selectedSceneChips,
            personaOnlyMode,
            personaIdealTheme: vacationPersona?.idealTheme ?? null,
            personaPackageIds:
              vacationPersona?.recommendations.map((r) => r.packageId) ?? [],
            packages: catalogPayload,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          matchedPackageIds?: string[];
          filteredOutCount?: number;
        };
        if (Array.isArray(data.matchedPackageIds)) {
          setServerMatchedIds(data.matchedPackageIds);
          setFilteredOutCount(Number(data.filteredOutCount) || 0);
        }
      } catch {
        // Silent fallback to local filtering
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    hasActiveFilter,
    isOnline,
    activeCouponIntent,
    minBudget,
    maxBudget,
    activeQuery,
    selectedThemePreset,
    selectedSceneChips,
    personaOnlyMode,
    vacationPersona,
    catalogPayload,
  ]);

  const filteredList = useMemo(() => {
    if (!hasActiveFilter) return [];

    const baseList =
      isOnline && serverMatchedIds !== null && !activeCouponIntent && !holidayIntent
        ? (() => {
            const allowed = new Set(serverMatchedIds);
            return PACKAGES.filter((pkg) => allowed.has(pkg.id));
          })()
        : PACKAGES.filter((pkg) => {
            if (holidayIntent) {
              const preferred = HOLIDAY_PREFERRED_THEMES[holidayIntent.key] ?? [];
              const fitsHoliday =
                preferred.includes(pkg.theme) || pkg.serviceCount >= 8;
              if (!fitsHoliday) return false;
            }
            if (activeCouponIntent) {
              const evalRes = calculateCouponDiscount(
                activeCouponIntent,
                pkg.price,
                pkg
              );
              if (!evalRes.eligible) return false;
            }
            if (pkg.price < minBudget || pkg.price > maxBudget) return false;
            if (selectedThemePreset && pkg.theme !== selectedThemePreset) {
              return false;
            }
            if (personaOnlyMode && vacationPersona) {
              const matchesPersona =
                personaRankMap.has(pkg.id) ||
                pkg.theme === vacationPersona.idealTheme;
              if (!matchesPersona) return false;
            }
            if (activeQuery) {
              const sceneLabels = pkg.scenes
                .map((sid) => SCENES.find((s) => s.id === sid)?.label ?? sid)
                .join(' ');
              const hay = [
                pkg.title,
                pkg.subtitle ?? '',
                pkg.destination,
                pkg.summary,
                pkg.sceneTag,
                THEME_LIBRARY[pkg.theme].name,
                sceneLabels,
                ...pkg.highlights,
                ...pkg.services.map((s) => `${s.title} ${s.detail}`),
              ]
                .join(' ')
                .toLowerCase();
              if (!hay.includes(activeQuery)) return false;
            }
            for (const chip of selectedSceneChips) {
              if (!matchesDynamicScene(pkg, chip)) return false;
            }
            return true;
          });

    const list = baseList.map((pkg) => {
      const personaScore = vacationPersona
        ? (personaRankMap.get(pkg.id) ?? 0) +
          (pkg.theme === vacationPersona.idealTheme ? 100 : 0)
        : 0;
      const couponSavings = activeCouponIntent
        ? calculateCouponDiscount(activeCouponIntent, pkg.price, pkg).discount
        : 0;
      return {
        pkg,
        personaScore,
        couponSavings,
        metrics: getPackageMetrics(pkg.id, savedPackageIds, clickBoosts),
      };
    });

    list.sort((a, b) => {
      if (activeCouponIntent && b.couponSavings !== a.couponSavings) {
        return b.couponSavings - a.couponSavings;
      }
      if (b.personaScore !== a.personaScore) {
        return b.personaScore - a.personaScore;
      }
      if (selectedSceneChips.includes('hot')) {
        return b.metrics.favoriteCount - a.metrics.favoriteCount;
      }
      return b.metrics.trendScore - a.metrics.trendScore;
    });
    return list;
  }, [
    hasActiveFilter,
    isOnline,
    serverMatchedIds,
    activeCouponIntent,
    holidayIntent,
    minBudget,
    maxBudget,
    selectedThemePreset,
    personaOnlyMode,
    vacationPersona,
    personaRankMap,
    activeQuery,
    selectedSceneChips,
    savedPackageIds,
    clickBoosts,
  ]);

  return (
    <AnimatePresence mode="popLayout">
      {hasActiveFilter && (
        <motion.section
          ref={sectionRef}
          key="discover-inline-filter-results"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          aria-label="筛选结果列表"
          className="rounded-3xl bg-[var(--card)] surface-card p-3.5 sm:p-4 space-y-3.5 scroll-mt-28"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="font-extrabold text-[var(--tx)] flex items-center gap-1.5 min-w-0">
              <span className="truncate">
                {activeCouponIntent
                  ? `适用「${activeCouponIntent.title}」的 ${filteredList.length} 个套餐`
                  : holidayIntent
                  ? `「${holidayIntent.name}」假期优选 · ${filteredList.length} 个可约套餐`
                  : `为您筛选出 ${filteredList.length} 个度假产品`}
              </span>
              {activeCouponIntent ? (
                <span className="text-[10px] font-bold text-[var(--acc)] shrink-0">
                  · 下单自动立减
                </span>
              ) : holidayIntent ? (
                <span
                  className="text-[10px] font-bold shrink-0"
                  style={{ color: holidayIntent.primaryColor }}
                >
                  · 假期档期推荐
                </span>
              ) : hasBudgetFilter && filteredOutCount > 0 ? (
                <span className="text-[10px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 tabular-nums">
                  · 已过滤 {filteredOutCount} 个超预算
                </span>
              ) : vacationPersona ? (
                <span className="text-[10px] font-bold text-[var(--acc)] shrink-0">
                  · 契合{vacationPersona.personaTag}置顶
                </span>
              ) : selectedSceneChips.includes('hot') ? (
                <span className="text-[10px] font-bold text-[var(--acc)] shrink-0">
                  · 按收藏热度优先
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onResetAllFilters}
              className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
              <span>收起</span>
            </button>
          </div>

          {filteredList.length === 0 ? (
            <div className="py-5 text-center text-xs text-[var(--tx2)]">
              暂无同时满足以上条件的产品，试试在智能灵感中心减少一个筛选标签。
            </div>
          ) : (
            <div className="grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
              {filteredList.map(({ pkg, personaScore, couponSavings, metrics }, idx) => (
                <motion.div
                  key={pkg.id}
                  layout
                  initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: powerSavingMode ? 0.12 : 0.34,
                    delay: powerSavingMode ? 0 : Math.min(idx, 5) * 0.045,
                    ease: APPLE_EASE,
                  }}
                >
                  {(couponSavings > 0 || (personaScore > 0 && vacationPersona)) && (
                    <div className="mb-1 flex items-center justify-between gap-2 text-[10.5px] font-extrabold">
                      {couponSavings > 0 ? (
                        <span className="text-[var(--acc)] tabular-nums">
                          用券预估实付 ¥{Math.max(0, pkg.price - couponSavings).toLocaleString()}（立减 ¥{couponSavings.toLocaleString()}）
                        </span>
                      ) : (
                        <span className="text-[var(--acc)] flex items-center gap-1">
                          <UserCheck className="w-3 h-3 shrink-0" />
                          <span>契合「{vacationPersona?.personaName}」优先推荐</span>
                        </span>
                      )}
                    </div>
                  )}
                  <LazyPackageCard
                    pkg={pkg}
                    appliedTheme={pkg.theme}
                    isSaved={savedPackageIds.includes(pkg.id)}
                    favoriteCount={metrics.favoriteCount}
                    dynamicTrendTag={dynamicTagsById[pkg.id]?.tag}
                    dynamicTrendReason={dynamicTagsById[pkg.id]?.reason}
                    highlightQuery={activeQuery}
                    onToggleSave={onToggleSave}
                    onSelect={onSelectPackage}
                    onSharePoster={onSharePoster}
                    onOpenPriceCompare={onOpenPriceCompare}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
};

