import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Baby,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Heart,
  MapPin,
  Mic,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  TicketPercent,
  Users,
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
import { getResortCover } from '../data/resortImagery';
import { useLivePackageRating } from '../data/packageReviewsData';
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
  formatLocalDate,
  getTripSceneLabel,
} from '../utils/localVacationGuide';
import {
  buildPreferenceTagCloud,
  getPackageMetrics,
} from '../utils/productMetrics';
import {
  GUEST_SPEC_OPTIONS,
  get14DayPackageSchedule,
} from '../utils/priceEngine';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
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
import {
  SegmentedSlidePill,
  StaggerRevealItem,
  useScrollReveal,
} from './MotionPrimitives';
import { PackageCard } from './PackageCard';
import { PackageCompareSheet } from './PackageCompareSheet';
import { RegionalCustomsSection } from './RegionalCustomsSection';
import { SeasonalHeaderAmbient } from './SeasonalHeaderAmbient';
import { SolarTermGuideCard } from './SolarTermGuideCard';
import { ThemeArtwork } from './ThemeArtwork';
import type { VacationPersonaResult } from './VacationPersonalityModule';

type CuratedFloorTab = 'allInclusive' | 'family' | 'team';
type RankBoardTab = 'bestseller' | 'toprated' | 'trending';
type TripIntent = 'all' | 'weekend' | 'family' | 'duo';

interface SearchPreset {
  scene?: SceneId;
  destination?: string;
  theme?: ThemeKey;
  date?: string;
  guests?: string;
}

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
  onSelectPackage: (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrderOrGuests?: BookingOrder | string,
    explicitGuests?: string,
    initialTab?: 'details' | 'reviews'
  ) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onOpenSearch: (preset?: SearchPreset) => void;
  onSwitchToEnterprise: () => void;
  onGoToItinerary: () => void;
  onOpenAiPlanner: () => void;
  onShareProductPoster: (pkg: PackageItem) => void;
}

const RECENT_SEARCH_STORAGE_KEY = 'yunqi_recent_search_keywords_v1';
const DEFAULT_RECENT_KEYWORDS = ['东极岛', '莫干山', '温泉'];
const PERSONA_STORAGE_KEY = 'yunqi_vacation_persona_v1';
const BUDGET_RANGE_STORAGE_KEY = 'yunqi_budget_range_v1';
const DISCOVERY_SESSION_KEY = 'yunqi.discover.state.v1';

const FEATURED_HERO_PACKAGE_IDS = [
  'pkg-dongji-listen',
  'pkg-moganshan-cloud',
  'pkg-huizhou-slow',
  'pkg-changbai-snow',
  'pkg-hulun-grass',
  'pkg-tengger-desert',
];

const THEME_FILTERS: Array<{
  key: ThemeKey | 'all';
  label: string;
  note: string;
}> = [
  { key: 'all', label: '全部灵感', note: '好去处' },
  { key: 'ocean', label: '海岛听风', note: '潮声与日落' },
  { key: 'forest', label: '山野慢住', note: '竹海与云雾' },
  { key: 'heritage', label: '古村寻味', note: '烟火与手作' },
  { key: 'snow', label: '雪境温泉', note: '粉雪与热汤' },
  { key: 'grassland', label: '草原牧歌', note: '风吹草低' },
  { key: 'city', label: '都市摩登', note: '屋顶与微醺' },
  { key: 'desert', label: '大漠星空', note: '沙海与银河' },
];

const TRIP_INTENTS: Array<{
  key: Exclude<TripIntent, 'all'>;
  label: string;
  note: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { key: 'weekend', label: '周末短假', note: '2–3天，不赶行程', Icon: Sun },
  { key: 'family', label: '亲子同行', note: '住食玩行都省心', Icon: Baby },
  { key: 'duo', label: '双人假期', note: '情侣或闺蜜出发', Icon: Heart },
];

const GUEST_LABELS = GUEST_SPEC_OPTIONS.map((opt) => opt.label);

function toYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInTwoWeeks() {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return toYmd(date);
}

function money(value: number) {
  return new Intl.NumberFormat('zh-CN').format(value);
}

function matchesIntent(pkg: PackageItem, intent: TripIntent) {
  if (intent === 'all') return true;
  if (intent === 'weekend') {
    return /^(2|3)天/.test(pkg.duration);
  }
  if (intent === 'family') return pkg.scenes.includes('family');
  return pkg.scenes.includes('couple') || pkg.scenes.includes('private');
}

function audienceLabel(pkg: PackageItem) {
  if (pkg.scenes.includes('family')) return '亲子友好';
  if (pkg.scenes.includes('couple')) return '双人慢游';
  if (pkg.scenes.includes('private')) return '小团出发';
  return pkg.sceneTag;
}

function loadInitialBudgetRange(): [number, number] {
  if (typeof window === 'undefined') return DEFAULT_BUDGET_RANGE;
  try {
    const raw = window.localStorage.getItem(BUDGET_RANGE_STORAGE_KEY);
    if (!raw) return DEFAULT_BUDGET_RANGE;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 2) return DEFAULT_BUDGET_RANGE;
    const min = Math.max(
      BUDGET_MIN_BOUND,
      Math.min(BUDGET_MAX_BOUND, Number(parsed[0]))
    );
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
      .filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0
      )
      .map((item) => item.trim())
      .slice(0, 6);
    return cleaned.length > 0 ? cleaned : DEFAULT_RECENT_KEYWORDS;
  } catch {
    return DEFAULT_RECENT_KEYWORDS;
  }
}

function readInitialDiscoverSession() {
  const defaults = {
    departureDate: dateInTwoWeeks(),
    guestSpec: GUEST_LABELS[0] ?? '2位成人',
    activeIntent: 'all' as TripIntent,
    activeCuratedTheme: 'all' as ThemeKey | 'all',
    comparePackageIds: [] as string[],
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.sessionStorage.getItem(DISCOVERY_SESSION_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<typeof defaults>;
    const today = toYmd(new Date());
    const savedDate =
      typeof saved.departureDate === 'string' ? saved.departureDate : '';
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(savedDate) && savedDate >= today;
    const validIds = new Set(PACKAGES.map((pkg) => pkg.id));
    const comparePackageIds = Array.isArray(saved.comparePackageIds)
      ? saved.comparePackageIds
          .filter((id): id is string => typeof id === 'string' && validIds.has(id))
          .slice(0, 3)
      : [];
    return {
      departureDate: validDate ? savedDate : defaults.departureDate,
      guestSpec:
        typeof saved.guestSpec === 'string' &&
        GUEST_LABELS.includes(saved.guestSpec)
          ? saved.guestSpec
          : defaults.guestSpec,
      activeIntent:
        typeof saved.activeIntent === 'string' &&
        ['all', 'weekend', 'family', 'duo'].includes(saved.activeIntent)
          ? (saved.activeIntent as TripIntent)
          : defaults.activeIntent,
      activeCuratedTheme:
        typeof saved.activeCuratedTheme === 'string' &&
        THEME_FILTERS.some((item) => item.key === saved.activeCuratedTheme)
          ? (saved.activeCuratedTheme as ThemeKey | 'all')
          : defaults.activeCuratedTheme,
      comparePackageIds,
    };
  } catch {
    return defaults;
  }
}

interface EditorialPackageTileProps {
  pkg: PackageItem;
  saved: boolean;
  comparing: boolean;
  preferredDate: string;
  preferredGuests: string;
  powerSavingMode: boolean;
  onSelect: (
    pkg: PackageItem,
    date?: string,
    bookedOrderOrGuests?: BookingOrder | string,
    explicitGuests?: string,
    initialTab?: 'details' | 'reviews'
  ) => void;
  onToggleSave: (pkgId: string, rect?: DOMRect) => void;
  onToggleCompare: (pkg: PackageItem) => void;
  onShare: (pkg: PackageItem) => void;
}

const EditorialPackageTile: React.FC<EditorialPackageTileProps> = ({
  pkg,
  saved,
  comparing,
  preferredDate,
  preferredGuests,
  powerSavingMode,
  onSelect,
  onToggleSave,
  onToggleCompare,
  onShare,
}) => {
  const liveSummary = useLivePackageRating(pkg);
  const included = Array.from(
    new Set(pkg.services.map((service) => service.category))
  ).slice(0, 4);

  return (
    <article
      data-theme={pkg.theme}
      role="button"
      tabIndex={0}
      aria-label={`查看套餐：${pkg.title}`}
      onClick={() => onSelect(pkg, preferredDate || undefined, preferredGuests)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(pkg, preferredDate || undefined, preferredGuests);
        }
      }}
      className="group min-w-0 flex flex-col overflow-hidden rounded-[20px] bg-[var(--card)] surface-card-interactive cursor-pointer select-none text-left"
    >
      <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-[var(--line2)] shrink-0">
        <ThemeArtwork
          theme={pkg.theme}
          gradient={pkg.gradient}
          photoSrc={getResortCover(pkg.theme)}
          alt={`${pkg.destination}目的地氛围图`}
          className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/35" />

        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white">
          <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
          <span>{pkg.destination}</span>
        </span>

        <button
          type="button"
          aria-label={saved ? '取消收藏' : '收藏套餐'}
          aria-pressed={saved}
          onClick={(event) => {
            event.stopPropagation();
            triggerHapticFeedback(saved ? 'tap' : 'save', !powerSavingMode);
            onToggleSave(pkg.id, event.currentTarget.getBoundingClientRect());
          }}
          className={`absolute top-2.5 right-2.5 grid place-items-center w-9 h-9 rounded-full backdrop-blur-md border transition-all cursor-pointer ${
            saved
              ? 'bg-rose-500 border-rose-400 text-white'
              : 'bg-[var(--card)]/90 border-[var(--line)] text-[var(--tx2)] hover:text-[var(--acc)]'
          }`}
        >
          <Heart
            className={`w-[17px] h-[17px] ${saved ? 'fill-current' : ''}`}
            strokeWidth={1.6}
          />
        </button>

        <span className="absolute bottom-3 left-3 text-[11px] font-medium text-white/90">
          {pkg.serviceCount}项权益一价含
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] text-[var(--tx3)] font-medium">
            <span className="font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
              {audienceLabel(pkg)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{pkg.duration}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                triggerHapticFeedback('tap', !powerSavingMode);
                onSelect(
                  pkg,
                  preferredDate || undefined,
                  preferredGuests,
                  undefined,
                  'reviews'
                );
              }}
              aria-label={`查看 ${liveSummary.averageRating.toFixed(1)} 分 ${liveSummary.totalReviews} 条评价`}
              className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 hover:underline tabular-nums cursor-pointer"
            >
              <Star className="w-3 h-3 fill-current" />
              {liveSummary.averageRating.toFixed(1)} ({liveSummary.totalReviews})
            </button>
          </div>

          <h3 className="mt-2 font-editorial text-[17px] font-bold text-[var(--tx)] leading-snug truncate">
            {pkg.title}
          </h3>
          <p className="mt-1 text-[12px] text-[var(--tx2)] leading-relaxed line-clamp-2 min-h-[38px]">
            {pkg.subtitle || pkg.summary}
          </p>

          <div
            className="mt-2.5 flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] text-[var(--tx2)]"
            aria-label="包含服务"
          >
            {included.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-1">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-[var(--tx3)] mr-1">
                    ·
                  </span>
                )}
                <Check
                  className="w-3 h-3 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0"
                  strokeWidth={2}
                />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {pkg.highlights[0] && (
            <p className="pt-1 flex items-center gap-1.5 text-[12px] text-[var(--tx2)] truncate">
              <Sparkles
                className="w-3.5 h-3.5 text-[var(--acc)] shrink-0"
                strokeWidth={1.5}
              />
              <span className="truncate">{pkg.highlights[0]}</span>
            </p>
          )}

          <div className="pt-1 flex items-end justify-between gap-2">
            <div className="min-w-0">
              {pkg.originalPrice && (
                <del className="block text-[11px] text-[var(--tx3)] tabular-nums">
                  ¥{money(pkg.originalPrice)}
                </del>
              )}
              <div className="flex items-baseline gap-1 whitespace-nowrap">
                <strong className="text-[20px] font-bold text-[var(--tx)] tracking-tight tabular-nums">
                  ¥{money(pkg.price)}
                </strong>
                <span className="text-[11px] text-[var(--tx2)]">{pkg.unit}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={
                  comparing
                    ? `从套餐对比中移除${pkg.title}`
                    : `将${pkg.title}加入套餐对比`
                }
                aria-pressed={comparing}
                title={comparing ? '已加入对比' : '加入套餐对比'}
                onClick={(event) => {
                  event.stopPropagation();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onToggleCompare(pkg);
                }}
                className={`grid place-items-center w-9 h-9 rounded-full border transition-colors cursor-pointer ${
                  comparing
                    ? 'bg-[var(--acc)] border-[var(--acc)] text-white'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                <Scale className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                aria-label="分享套餐海报"
                onClick={(event) => {
                  event.stopPropagation();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onShare(pkg);
                }}
                className="grid place-items-center w-9 h-9 rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onSelect(pkg, preferredDate || undefined, preferredGuests);
                }}
                className="inline-flex items-center justify-center gap-1 min-h-9 px-3.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--acc)] hover:text-white text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>看套餐</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};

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
  const [initialSession] = useState(readInitialDiscoverSession);

  const [heroIdx, setHeroIdx] = useState(0);
  const [isInteractingHero, setIsInteractingHero] = useState(false);
  const [heroDirection, setHeroDirection] = useState<1 | -1>(1);

  const [departureDate, setDepartureDate] = useState(
    initialSession.departureDate
  );
  const [guestSpec, setGuestSpec] = useState<string>(initialSession.guestSpec);
  const [activeIntent, setActiveIntent] = useState<TripIntent>(
    initialSession.activeIntent
  );
  const [activeCuratedTheme, setActiveCuratedTheme] = useState<
    ThemeKey | 'all'
  >(initialSession.activeCuratedTheme);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>(
    initialSession.comparePackageIds
  );
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  const [activeRankTab, setActiveRankTab] =
    useState<RankBoardTab>('bestseller');
  const [activeFloorTab, setActiveFloorTab] =
    useState<CuratedFloorTab>('allInclusive');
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
    propVacationPersona !== undefined
      ? propVacationPersona
      : localFallbackPersona;
  const [dynamicTagsById, setDynamicTagsById] = useState<
    Record<string, { tag: string; reason: string }>
  >({});
  const [priceComparePkg, setPriceComparePkg] = useState<PackageItem | null>(
    null
  );
  const [selectedInlineDest, setSelectedInlineDest] = useState<string | null>(
    null
  );
  const [curatedExpanded, setCuratedExpanded] = useState(false);
  const [curatedShuffleSeed, setCuratedShuffleSeed] = useState(0);

  const trendTagsFetchedRef = useRef(false);
  const heroSwipeStartXRef = useRef<number | null>(null);
  const heroSwipedRef = useRef(false);
  const inlineDestSectionRef = useRef<HTMLElement | null>(null);

  const activeHoliday = autoStatutoryHoliday;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        DISCOVERY_SESSION_KEY,
        JSON.stringify({
          departureDate,
          guestSpec,
          activeIntent,
          activeCuratedTheme,
          comparePackageIds: selectedCompareIds,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    departureDate,
    guestSpec,
    activeIntent,
    activeCuratedTheme,
    selectedCompareIds,
  ]);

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
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(
        0,
        6
      );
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
      window.localStorage.setItem(
        BUDGET_RANGE_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage quota errors
    }
  };

  const resetAllFilters = () => {
    setInlineSearchQuery('');
    setSelectedPrefKeyword(null);
    setSelectedThemeFilter(null);
    setSelectedSceneChips([]);
    setSelectedInlineDest(null);
    setPersonaOnlyMode(false);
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
      .then(
        (
          data: {
            tagsById?: Array<{ id: string; tag: string; reason: string }>;
          } | null
        ) => {
          if (cancelled || !data?.tagsById) return;
          const map: Record<string, { tag: string; reason: string }> = {};
          data.tagsById.forEach((item) => {
            map[item.id] = { tag: item.tag, reason: item.reason };
          });
          setDynamicTagsById(map);
        }
      )
      .catch(() => {
        // Silent optional tag enrichment failure
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline, savedPackageIds, clickBoosts]);

  const {
    pkgMap,
    floorAllInclusive,
    floorFamily,
    floorTeam,
    bestSellers,
    topRated,
  } = useMemo(() => {
    const map = new Map(PACKAGES.map((p) => [p.id, p]));
    return {
      pkgMap: map,
      floorAllInclusive: FLOOR_ALL_INCLUSIVE_IDS.map((id) => map.get(id)!).filter(
        Boolean
      ),
      floorFamily: FLOOR_FAMILY_IDS.map((id) => map.get(id)!).filter(Boolean),
      floorTeam: FLOOR_TEAM_IDS.map((id) => map.get(id)!).filter(Boolean),
      bestSellers: BEST_SELLER_IDS.map((id) => map.get(id)!).filter(Boolean),
      topRated: TOP_RATED_IDS.map((id) => map.get(id)!).filter(Boolean),
    };
  }, []);

  const consumerPackages = useMemo(
    () => PACKAGES.filter((pkg) => !pkg.scenes.includes('team')),
    []
  );

  const comparisonPackages = useMemo(
    () =>
      selectedCompareIds
        .map((id) => PACKAGES.find((pkg) => pkg.id === id))
        .filter((pkg): pkg is PackageItem => Boolean(pkg)),
    [selectedCompareIds]
  );

  const intentCounts = useMemo(
    () => ({
      weekend: consumerPackages.filter((pkg) => matchesIntent(pkg, 'weekend'))
        .length,
      family: consumerPackages.filter((pkg) => matchesIntent(pkg, 'family'))
        .length,
      duo: consumerPackages.filter((pkg) => matchesIntent(pkg, 'duo')).length,
    }),
    [consumerPackages]
  );

  const curatedPackages = useMemo(() => {
    const query = inlineSearchQuery.trim().toLowerCase();
    const ordered = FEATURED_HERO_PACKAGE_IDS.map((id) => pkgMap.get(id)).filter(
      (pkg): pkg is PackageItem => Boolean(pkg)
    );
    const additional = consumerPackages
      .filter((pkg) => !FEATURED_HERO_PACKAGE_IDS.includes(pkg.id))
      .sort((a, b) => b.soldCount - a.soldCount);
    const base = [...ordered, ...additional].filter((pkg) => {
      const matchesTheme =
        activeCuratedTheme === 'all' || pkg.theme === activeCuratedTheme;
      const haystack =
        `${pkg.destination} ${pkg.title} ${pkg.subtitle || ''} ${pkg.summary}`.toLowerCase();
      return (
        matchesTheme &&
        matchesIntent(pkg, activeIntent) &&
        (!query || haystack.includes(query))
      );
    });
    if (curatedShuffleSeed === 0 || base.length <= 1) return base;
    const offset = (curatedShuffleSeed * 3) % base.length;
    return [...base.slice(offset), ...base.slice(0, offset)];
  }, [
    activeCuratedTheme,
    activeIntent,
    consumerPackages,
    curatedShuffleSeed,
    inlineSearchQuery,
    pkgMap,
  ]);

  const visibleCuratedPackages = useMemo(() => {
    if (curatedExpanded || activeCuratedTheme !== 'all' || activeIntent !== 'all') {
      return curatedPackages;
    }
    return curatedPackages.slice(0, 6);
  }, [activeCuratedTheme, activeIntent, curatedExpanded, curatedPackages]);

  const featuredDestinations = useMemo(
    () =>
      DESTINATIONS.filter((item) =>
        ['东极岛', '莫干山', '宏村', '长白山'].includes(item.name)
      ),
    []
  );
  const secondaryDestinations = useMemo(
    () =>
      DESTINATIONS.filter(
        (item) => !['东极岛', '莫干山', '宏村', '长白山'].includes(item.name)
      ),
    []
  );

  const inlineDestItem = useMemo(
    () =>
      selectedInlineDest
        ? DESTINATIONS.find((item) => item.name === selectedInlineDest) ?? null
        : null,
    [selectedInlineDest]
  );

  const inlineDestPackages = useMemo(() => {
    if (!selectedInlineDest) return [];
    return PACKAGES.filter((pkg) => pkg.destination === selectedInlineDest).sort(
      (a, b) => b.soldCount - a.soldCount
    );
  }, [selectedInlineDest]);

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
      const referencePrice =
        pkg.originalPrice && pkg.originalPrice > pkg.price
          ? pkg.originalPrice
          : bestDip.marketAvgPrice;
      const totalSavings = Math.max(0, referencePrice - netDipPrice);

      return {
        pkg,
        bestDip,
        couponDiscount,
        netDipPrice,
        referencePrice,
        totalSavings,
      };
    })
      .filter((item) => item.totalSavings > 0)
      .sort((a, b) => b.totalSavings - a.totalSavings)
      .slice(0, 6);
  }, [coupons]);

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

  const activeTokens = useMemo(() => {
    const tokens: string[] = [];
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
    !isCompactSearch || hideFloatingSearch || inspirationModalOpen;

  const toggleComparison = (pkg: PackageItem) => {
    if (selectedCompareIds.includes(pkg.id)) {
      setSelectedCompareIds((current) => current.filter((id) => id !== pkg.id));
      setCompareNotice(`已从对比清单移除「${pkg.title}」`);
      return;
    }
    if (selectedCompareIds.length >= 3) {
      setCompareNotice('一次最多比较 3 款；先移除一款再继续添加。');
      return;
    }
    setSelectedCompareIds((current) =>
      current.includes(pkg.id) || current.length >= 3
        ? current
        : [...current, pkg.id]
    );
    setCompareNotice(`已加入「${pkg.title}」；可在对比清单中查看差异。`);
  };

  const handleDestClick = (dest: DestinationItem) => {
    setSelectedInlineDest((prev) => (prev === dest.name ? null : dest.name));
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    triggerHapticFeedback('tap', !powerSavingMode);
    if (inlineSearchQuery.trim()) {
      recordRecentKeyword(inlineSearchQuery);
    }
    onOpenSearch({
      destination: inlineSearchQuery.trim() || undefined,
      date: departureDate,
      guests: guestSpec,
    });
  };

  const currentSlide = HERO_SLIDES[heroIdx] ?? HERO_SLIDES[0];
  const heroPackage =
    pkgMap.get(currentSlide.packageId) ??
    PACKAGES.find((p) => p.isFeatured) ??
    PACKAGES[0];
  const heroHeadlineParts = (
    heroPackage.subtitle || currentSlide.title.replace(/\n/g, '，')
  ).split(/[，,]/);
  const heroHeadlineLead = heroHeadlineParts[0] || heroPackage.title;
  const heroHeadlineAccent =
    heroHeadlineParts.slice(1).join('，') || heroPackage.destination;

  const localGuidePackage = curatedPackages[0] ?? heroPackage;
  const localSceneLabel = getTripSceneLabel(
    activeIntent,
    guestSpec,
    localGuidePackage
  );
  const localGuideReason =
    activeIntent === 'family'
      ? '优先挑选适合亲子同行的套餐，出发前核对适用年龄、预约时段和雨天安排。'
      : activeIntent === 'duo'
        ? '优先挑选适合两人慢游的套餐，把接驳与预约安排好，也给假期留白。'
        : activeIntent === 'weekend'
          ? '按短假节奏优先匹配 2–3 天套餐，让路上与现场衔接更省心。'
          : '结合所选日期、出行人数与目的地偏好，从一价全包权益里挑出顺心的假期。';

  const floorReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const rankReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });
  const offPeakReveal = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });

  return (
    <div className="w-full min-w-0 pt-3 sm:pt-5 pb-10">
      <div className="mx-auto max-w-[1260px]">
        {/* 0.5 节日氛围粒子层（顶部假期倒计时提醒已移至行程页日历） */}
        <HolidayAtmosphereRenderer
          activeHoliday={activeHoliday}
          autoStatutoryHoliday={autoStatutoryHoliday}
          accentTheme={
            selectedThemeFilter ??
            currentSlide?.theme ??
            preferredThemes[0] ??
            'forest'
          }
          powerSavingMode={powerSavingMode}
          showBanner={false}
        />

        {/* 1 & 2. 平台主推全景 Hero 轮播（顶部轻量化季节氛围 + 轮播右上角节气切换 + 重叠搜索面板） */}
        <section aria-label="平台主推" className="relative">
          <SeasonalHeaderAmbient powerSavingMode={powerSavingMode}>
            {({ seasonButton }) => (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <h1 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
                    平台主推
                  </h1>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                    {hasAnyFilter && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="min-h-8 px-2.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[11.5px] font-semibold text-[var(--acc)] hover:border-[var(--acc)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        重置 ({activeTokens.length})
                      </button>
                    )}
                    {seasonButton}
                    {upcomingOrder && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          onGoToItinerary();
                        }}
                        className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-xl border border-[var(--pri)]/30 bg-[var(--pri-xl)] text-[11.5px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:border-[var(--pri)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                        <span>待出行 · {upcomingOrder.destination}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div
            role="region"
            aria-roledescription="carousel"
            aria-label="平台主推轮播卡片"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                triggerHapticFeedback('tap', !powerSavingMode);
                setHeroDirection(-1);
                setHeroIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                );
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                triggerHapticFeedback('tap', !powerSavingMode);
                setHeroDirection(1);
                setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
              }
            }}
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
                    (prev) =>
                      (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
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
            className="group relative rounded-[24px] sm:rounded-[28px] overflow-hidden bg-[#1e3530] surface-hero min-h-[360px] sm:min-h-[416px] lg:min-h-[456px] flex items-center touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-[var(--pri)] focus-visible:outline-offset-2"
          >
            {HERO_SLIDES.map((slide, idx) => {
              const active = idx === heroIdx;
              const linkedPkg = pkgMap.get(slide.packageId) ?? heroPackage;
              const headlineParts = (
                linkedPkg.subtitle || slide.title.replace(/\n/g, '，')
              ).split(/[，,]/);
              const lead = headlineParts[0] || linkedPkg.title;
              const accent =
                headlineParts.slice(1).join('，') || linkedPkg.destination;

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
                          scale: active ? 1 : 0.99,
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
                    if (active) {
                      onSelectPackage(linkedPkg, departureDate, guestSpec);
                    }
                  }}
                  className={`absolute inset-0 flex items-center cursor-pointer ${
                    active ? 'z-10' : 'z-0 pointer-events-none'
                  }`}
                >
                  <motion.div
                    aria-hidden="true"
                    animate={{
                      scale: active && !powerSavingMode ? 1.035 : 1,
                    }}
                    transition={{
                      duration: active && !powerSavingMode ? 5.2 : 0.4,
                      ease: 'easeOut',
                    }}
                    className="absolute inset-0 will-change-transform"
                  >
                    <ThemeArtwork
                      theme={slide.theme}
                      gradient={slide.gradient}
                      photoSrc={getResortCover(slide.theme)}
                      alt={`${linkedPkg.destination}目的地氛围图`}
                      className="w-full h-full"
                    />
                  </motion.div>

                  {/* 双层可控对比度渐变遮罩 */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[linear-gradient(90deg,rgba(14,30,27,0.84)_0%,rgba(14,30,27,0.56)_45%,rgba(14,30,27,0.12)_85%)]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15"
                  />

                  {/* 左上主题标记 */}
                  <span className="absolute top-4 left-4 sm:top-5 sm:left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 backdrop-blur-md text-[11px] font-medium text-white/90">
                    <Compass className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>精选旅程 · {linkedPkg.destination}</span>
                  </span>

                  {/* 左侧主视觉文案区 */}
                  <div className="relative z-10 w-full max-w-[680px] px-5 sm:px-10 lg:px-14 pt-12 pb-16 sm:pb-14 text-white">
                    <h2 className="font-editorial text-[28px] sm:text-[38px] lg:text-[46px] font-bold leading-[1.22] tracking-wide text-balance drop-shadow-sm">
                      {lead}
                      {accent && (
                        <>
                          <br />
                          <em className="not-italic text-[#e7cfad]">{accent}</em>
                        </>
                      )}
                    </h2>

                    <p className="mt-3 max-w-[500px] text-[13px] sm:text-[14px] text-white/85 leading-relaxed line-clamp-2">
                      {linkedPkg.summary}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-white/90">
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-[#e7cfad]" />
                        {linkedPkg.duration}
                      </span>
                      <span aria-hidden="true" className="text-white/40">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-[#e7cfad]" />
                        {linkedPkg.serviceCount}项服务权益
                      </span>
                      <span aria-hidden="true" className="text-white/40">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#f2d8aa] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {linkedPkg.rating.toFixed(1)}
                      </span>
                    </div>

                    <div className="mt-5">
                      <button
                        type="button"
                        tabIndex={active ? 0 : -1}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHapticFeedback('tap', !powerSavingMode);
                          onSelectPackage(linkedPkg, departureDate, guestSpec);
                        }}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[#f3ede2] text-[#23332b] hover:bg-white active:scale-[0.98] text-[13px] font-bold transition-all cursor-pointer shadow-lg"
                      >
                        <span>看套餐详情</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>

                  {/* 右下角磨砂价格卡 */}
                  <div className="hidden sm:flex flex-col gap-0.5 absolute right-6 lg:right-10 bottom-12 min-w-[164px] px-4 py-3 rounded-2xl border border-white/30 bg-white/14 backdrop-blur-md text-white shadow-lg">
                    <span className="text-[11px] text-white/80">
                      双人参考基价
                    </span>
                    <strong className="text-[24px] font-bold tracking-tight tabular-nums leading-tight">
                      ¥{money(linkedPkg.price)}
                    </strong>
                    <small className="text-[10px] text-white/80">
                      {linkedPkg.unit} · 按条件试算
                    </small>
                  </div>
                </motion.div>
              );
            })}

            {/* 轮播右上角：轻量左右切换（不展示页码计数） */}
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-5 z-20 flex items-center gap-1.5 text-white">
              <button
                type="button"
                aria-label="上一组精选套餐"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setHeroDirection(-1);
                  setHeroIdx(
                    (prev) =>
                      (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                  );
                }}
                className="grid place-items-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/25 bg-black/35 backdrop-blur-md hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="下一组精选套餐"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setHeroDirection(1);
                  setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
                }}
                className="grid place-items-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/25 bg-black/35 backdrop-blur-md hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
              </>
            )}
          </SeasonalHeaderAmbient>

          {/* 3. 重叠式出行意图搜索条（桌面四列 / 移动双列，直接下传日期与人数） */}
          <form
            onSubmit={handleSearchSubmit}
            className="relative z-20 mx-auto -mt-9 sm:-mt-11 w-[calc(100%-16px)] sm:w-[calc(100%-44px)] max-w-[1120px] rounded-[20px] border border-[var(--line)] bg-[var(--card)] shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_36px_-10px_rgba(0,0,0,0.55)] p-2.5 sm:p-3 grid grid-cols-2 lg:grid-cols-[1.3fr_0.95fr_0.95fr_auto] gap-2 items-center"
          >
            <div className="col-span-2 lg:col-span-1 flex flex-col gap-1 px-3 py-1.5 lg:border-r lg:border-[var(--line2)] min-w-0">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="discover-dest-input"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx2)]"
                >
                  <MapPin
                    className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]"
                    strokeWidth={1.7}
                  />
                  <span>想去哪里</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setInspirationAutoVoice(false);
                    setInspirationModalOpen(true);
                  }}
                  className="text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:underline cursor-pointer"
                >
                  灵感词库
                </button>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  id="discover-dest-input"
                  value={inlineSearchQuery}
                  onChange={(e) => {
                    setInlineSearchQuery(e.target.value);
                    if (!e.target.value.trim()) {
                      setSelectedPrefKeyword(null);
                    }
                  }}
                  placeholder="试试：东极岛、莫干山、宏村"
                  className="w-full min-w-0 bg-transparent text-[13px] font-semibold text-[var(--tx)] placeholder:text-[var(--tx3)] placeholder:font-normal outline-none"
                />
                {inlineSearchQuery && (
                  <button
                    type="button"
                    aria-label="清空目的地输入"
                    onClick={() => {
                      setInlineSearchQuery('');
                      setSelectedPrefKeyword(null);
                    }}
                    className="grid place-items-center w-6 h-6 rounded-full bg-[var(--bg)] text-[var(--tx3)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <label className="flex flex-col gap-1 px-3 py-1.5 border-t border-r lg:border-t-0 border-[var(--line2)] min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx2)]">
                <CalendarDays
                  className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]"
                  strokeWidth={1.7}
                />
                <span>出发日期</span>
              </span>
              <input
                aria-label="出发日期"
                type="date"
                min={toYmd(new Date())}
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full min-w-0 bg-transparent text-[13px] font-semibold text-[var(--tx)] tabular-nums outline-none cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1 px-3 py-1.5 border-t lg:border-t-0 lg:border-r border-[var(--line2)] min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx2)]">
                <Users
                  className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]"
                  strokeWidth={1.7}
                />
                <span>出行人数</span>
              </span>
              <select
                aria-label="出行人数"
                value={guestSpec}
                onChange={(e) => setGuestSpec(e.target.value)}
                className="w-full min-w-0 bg-transparent text-[13px] font-semibold text-[var(--tx)] outline-none cursor-pointer"
              >
                {GUEST_LABELS.map((item) => (
                  <option
                    key={item}
                    value={item}
                    className="bg-[var(--card)] text-[var(--tx)]"
                  >
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <div className="col-span-2 lg:col-span-1 flex items-center gap-1.5">
              <button
                type="button"
                aria-label="打开语音搜索"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setInspirationAutoVoice(true);
                  setInspirationModalOpen(true);
                }}
                className="grid place-items-center w-11 h-11 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-l)] transition-colors shrink-0 cursor-pointer"
              >
                <Mic className="w-4 h-4" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="打开多维筛选"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onOpenSearch({
                    destination: inlineSearchQuery.trim() || undefined,
                    date: departureDate,
                    guests: guestSpec,
                  });
                }}
                className="grid place-items-center w-11 h-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)] transition-colors shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.7} />
              </button>
              <button
                type="submit"
                className="flex-1 lg:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--acc)] text-white hover:brightness-105 active:scale-[0.98] text-[13px] font-bold whitespace-nowrap transition-all cursor-pointer"
              >
                <Search className="w-4 h-4" strokeWidth={2} />
                <span>开始找度假</span>
              </button>
            </div>
          </form>
        </section>

        {/* 滚动后顶部紧凑搜索悬浮胶囊 */}
        {!shouldHideStickyBar && (
          <div
            className="fixed z-[35] top-[calc(56px+env(safe-area-inset-top,0px)+8px)] left-1/2 -translate-x-1/2 w-[min(680px,calc(100vw-28px))]"
            style={{ top: 'calc(56px + env(safe-area-inset-top, 0px) + 8px + var(--static-demo-banner-height, 0px))' }}
            role="search"
          >
            <div className="flex items-center gap-2 w-full min-h-[46px] px-3.5 rounded-full border border-[var(--line)] bg-[var(--card)]/95 backdrop-blur-md shadow-[0_8px_24px_-6px_rgba(15,23,42,0.18)]">
              <button
                type="button"
                onClick={() => {
                  setInspirationAutoVoice(false);
                  setInspirationModalOpen(true);
                }}
                className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer py-1.5"
              >
                <Search
                  className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0"
                  strokeWidth={1.8}
                />
                <span className="truncate text-[12px] font-semibold text-[var(--tx2)]">
                  {hasAnyFilter
                    ? activeTokens.join(' · ')
                    : topTrendingHighlight
                      ? `热搜：${topTrendingHighlight.pkg.destination} · 搜目的地、主题或语义短语`
                      : '搜索目的地、主题或日期'}
                </span>
              </button>
              <button
                type="button"
                aria-label="打开多维筛选"
                onClick={() =>
                  onOpenSearch({
                    destination: inlineSearchQuery.trim() || undefined,
                    date: departureDate,
                    guests: guestSpec,
                  })
                }
                className="grid place-items-center w-10 h-10 rounded-full bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 4. 小管家智能引导条 + 偏好标签云 */}
        <section
          aria-label="智能管家选品指引"
          className="mt-6 rounded-[20px] bg-[var(--card)] surface-card p-4 sm:px-5 sm:py-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="grid place-items-center w-10 h-10 rounded-2xl bg-[var(--acc)] text-white shrink-0">
                <Sparkles className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[14px] font-semibold text-[var(--tx)]">
                    小管家，按你的想法找假期
                  </strong>
                  <span className="text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)]">
                    {localSceneLabel} · {formatLocalDate(departureDate)} ·{' '}
                    {guestSpec}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--tx2)] leading-relaxed">
                  {localGuideReason}
                </p>
              </div>
            </div>

            {localGuidePackage && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onSelectPackage(localGuidePackage, departureDate, guestSpec);
                }}
                className="self-start sm:self-center inline-flex items-center gap-1.5 min-h-9 px-4 rounded-full bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e] text-[12px] font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span>看这款匹配</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            )}
          </div>

          {/* 快捷偏好标签与实时感知行 */}
          <div className="pt-1 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)]">
              <button
                type="button"
                aria-pressed={isHotActive}
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setSelectedSceneChips((prev) =>
                    prev.includes('hot')
                      ? prev.filter((c) => c !== 'hot')
                      : [...prev, 'hot']
                  );
                }}
                className={`min-h-[36px] px-3.5 rounded-xl border text-[12px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-all ${
                  isHotActive
                    ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx)] hover:border-[var(--pri)]/50 font-semibold'
                }`}
              >
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    isHotActive ? 'text-current' : 'text-[var(--acc)]'
                  }`}
                  strokeWidth={1.6}
                />
                <span>本周热度</span>
              </button>

              {aiFeaturesEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    onOpenAiPlanner();
                  }}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/50 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-all"
                >
                  <Sparkles
                    className="w-4 h-4 text-[var(--acc)] shrink-0"
                    strokeWidth={1.6}
                  />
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
                      triggerHapticFeedback('tap', !powerSavingMode);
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
                    className={`min-h-[36px] px-3.5 rounded-xl border text-[12px] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                        : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] hover:border-[var(--pri)]/50 font-medium'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {(() => {
              if (activeCouponIntent && onSetCouponIntent) {
                return (
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 min-w-0 font-semibold text-[var(--acc)]">
                      <TicketPercent className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                      <span className="truncate">
                        已按「{activeCouponIntent.title}」筛选适用套餐并计算券后价
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        onSetCouponIntent(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[11px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
                    >
                      退出选券
                    </button>
                  </div>
                );
              }
              if (expiringSoonCoupon && onSetCouponIntent) {
                const expInfo = getCouponExpiryInfo(expiringSoonCoupon);
                return (
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 min-w-0 text-red-600 dark:text-red-400 font-semibold">
                      <Clock className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                      <span className="truncate">
                        {greetingText} · 「{expiringSoonCoupon.title}」
                        {expInfo.urgencyLabel || '即将到期'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        onSetCouponIntent(expiringSoonCoupon);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-[11px] font-semibold text-red-600 dark:text-red-400 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      选适用套餐
                    </button>
                  </div>
                );
              }
              if (lastViewedPackage) {
                const themeName = THEME_LIBRARY[lastViewedPackage.theme].name;
                return (
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="min-w-0 truncate text-[var(--tx2)]">
                      <span className="font-semibold text-[var(--tx)]">
                        接着逛：
                      </span>
                      {lastViewedPackage.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          setSelectedThemeFilter(lastViewedPackage.theme);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[11px] font-medium text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer whitespace-nowrap"
                      >
                        相似{themeName}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          onSelectPackage(
                            lastViewedPackage,
                            departureDate,
                            guestSpec
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--pri-l)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap"
                      >
                        继续看
                      </button>
                    </div>
                  </div>
                );
              }
              if (vacationPersona) {
                return (
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="min-w-0 truncate text-[var(--tx2)]">
                      <span className="font-semibold text-[var(--tx)]">
                        {greetingText}
                      </span>
                      {' · '}已匹配你的「{vacationPersona.personaTag}」偏好
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        setPersonaOnlyMode((v) => !v);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer whitespace-nowrap ${
                        personaOnlyMode
                          ? 'bg-[var(--acc)] text-white'
                          : 'bg-[var(--pri-l)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                      }`}
                    >
                      {personaOnlyMode ? '已匹配契合' : '只看契合'}
                    </button>
                  </div>
                );
              }
              const topTheme = preferredThemes[0] ?? 'forest';
              return (
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="min-w-0 truncate text-[var(--tx2)]">
                    <span className="font-semibold text-[var(--tx)]">
                      {greetingText}
                    </span>
                    {' · '}猜你偏爱「{THEME_LIBRARY[topTheme].name}」松弛感度假
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setSelectedThemeFilter(topTheme);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[var(--pri-l)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    猜我想去
                  </button>
                </div>
              );
            })()}
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-8">
          {/* 5. 实时筛选匹配区（仅在激活条件时显现） */}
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
            holidayIntent={null}
            powerSavingMode={powerSavingMode}
            dynamicTagsById={dynamicTagsById}
            browsingHistory={browsingHistory}
            savedPackageIds={savedPackageIds}
            bookings={bookings}
            clickBoosts={clickBoosts}
            onResetAllFilters={resetAllFilters}
            onSelectPackage={(pkg) =>
              onSelectPackage(pkg, departureDate, guestSpec)
            }
            onToggleSave={onToggleSave}
            onSharePoster={onShareProductPoster}
            onOpenPriceCompare={setPriceComparePkg}
          />

          {/* 6. 节气度假指南 */}
          <SolarTermGuideCard
            selectedThemeFilter={selectedThemeFilter}
            powerSavingMode={powerSavingMode}
            onSelectThemeFilter={(theme) => setSelectedThemeFilter(theme)}
            onSelectPackage={(pkg) =>
              onSelectPackage(pkg, departureDate, guestSpec)
            }
          />

          {/* 7. 想去哪儿（四宫格摄影目的地灵感 + 其余目的地直达条 + 页内直达选品） */}
          <section
            ref={inlineDestSectionRef}
            aria-labelledby="yunqi-destination-title"
            className="space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="yunqi-destination-title"
                className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight"
              >
                想去哪儿
              </h2>
              {selectedInlineDest ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setSelectedInlineDest(null);
                  }}
                  className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>收起 · {selectedInlineDest}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                </button>
              ) : (
                <span className="text-[12px] font-medium text-[var(--tx3)] tabular-nums shrink-0">
                  点选看该地套餐 · {DESTINATIONS.length} 地
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {featuredDestinations.map((dest) => {
                const isSelected = selectedInlineDest === dest.name;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    data-theme={dest.theme}
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      handleDestClick(dest);
                    }}
                    className={`group relative isolate min-h-[156px] sm:min-h-[200px] overflow-hidden rounded-[20px] bg-[#2f4b41] text-white text-left cursor-pointer shadow-[0_8px_22px_-8px_rgba(15,23,42,0.28)] transition-all ${
                      isSelected
                        ? 'ring-2 ring-[var(--pri)] ring-offset-2 ring-offset-[var(--bg)]'
                        : ''
                    }`}
                  >
                    <ThemeArtwork
                      theme={dest.theme}
                      gradient={dest.gradient}
                      photoSrc={getResortCover(dest.theme)}
                      alt={`${dest.name}目的地灵感图`}
                      className="absolute inset-0 w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
                    />
                    <span className="absolute right-11 bottom-3.5 left-3.5 sm:bottom-4 sm:left-4 flex flex-col gap-0.5 min-w-0">
                      <small className="text-[10px] text-white/80 tracking-wide truncate">
                        {dest.region} · {dest.packageCount}套
                      </small>
                      <strong className="font-editorial text-[18px] sm:text-[21px] font-bold tracking-wide">
                        {dest.name}
                      </strong>
                      <em className="not-italic text-[10px] sm:text-[11px] text-white/85 truncate">
                        {dest.tagline}
                      </em>
                    </span>
                    <span
                      className={`absolute right-3 bottom-3.5 sm:right-3.5 sm:bottom-4 grid place-items-center w-7 h-7 sm:w-8 sm:h-8 rounded-full border backdrop-blur-xs transition-transform ${
                        isSelected
                          ? 'bg-[var(--pri)] border-[var(--pri)] text-[#0b0c0e]'
                          : 'border-white/30 bg-white/18 text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-4 h-4" strokeWidth={2} />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" strokeWidth={1.7} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 其余热门目的地横向速选 */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]">
              {secondaryDestinations.map((dest) => {
                const meta = THEME_LIBRARY[dest.theme];
                const isSelected = selectedInlineDest === dest.name;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    data-theme={dest.theme}
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      handleDestClick(dest);
                    }}
                    className={`inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-xl border text-[12px] text-left shrink-0 cursor-pointer active:scale-[0.97] transition-all ${
                      isSelected
                        ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                        : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx)] hover:border-[var(--pri)]/50 font-medium'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: isSelected ? 'currentColor' : meta.swatch,
                      }}
                    />
                    <span className="whitespace-nowrap">{dest.name}</span>
                    <span
                      className={`text-[11px] tabular-nums whitespace-nowrap ${
                        isSelected ? 'opacity-80' : 'text-[var(--tx3)]'
                      }`}
                    >
                      {dest.region} · {dest.packageCount}套
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 页内目的地直选套餐展开区：点击目的地即地看套餐、直达详情 */}
            <AnimatePresence initial={false}>
              {selectedInlineDest && (
                <motion.div
                  key={selectedInlineDest}
                  initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{
                    duration: powerSavingMode ? 0.1 : 0.22,
                    ease: APPLE_EASE,
                  }}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/70 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <MapPin
                          className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0"
                          strokeWidth={1.8}
                        />
                        <h3 className="font-editorial text-[16px] sm:text-[18px] font-bold text-[var(--tx)]">
                          {selectedInlineDest} · 在地精选套餐
                        </h3>
                        <span className="text-[12px] text-[var(--tx3)] tabular-nums">
                          {inlineDestPackages.length} 款
                        </span>
                      </div>
                      {inlineDestItem && (
                        <p className="mt-1 text-[12px] text-[var(--tx2)]">
                          {inlineDestItem.region} · {inlineDestItem.tagline}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        setSelectedInlineDest(null);
                      }}
                      className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>收起</span>
                    </button>
                  </div>

                  {inlineDestPackages.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                      {inlineDestPackages.map((pkg) => (
                        <EditorialPackageTile
                          key={pkg.id}
                          pkg={pkg}
                          saved={savedPackageIds.includes(pkg.id)}
                          comparing={selectedCompareIds.includes(pkg.id)}
                          preferredDate={departureDate}
                          preferredGuests={guestSpec}
                          powerSavingMode={powerSavingMode}
                          onSelect={onSelectPackage}
                          onToggleSave={onToggleSave}
                          onToggleCompare={toggleComparison}
                          onShare={onShareProductPoster}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-[var(--tx2)] py-4 text-center">
                      该目的地当前暂无可售套餐，欢迎切换其他目的地查看。
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* 8. 地域与异域风情 */}
          <RegionalCustomsSection
            powerSavingMode={powerSavingMode}
            onSelectPackage={(pkg) =>
              onSelectPackage(pkg, departureDate, guestSpec)
            }
            onSelectDestination={(destName) => {
              setSelectedInlineDest(destName);
              inlineDestSectionRef.current?.scrollIntoView({
                behavior: powerSavingMode ? 'auto' : 'smooth',
                block: 'start',
              });
            }}
          />

          {/* 9. 为你挑好的度假套餐（出行意图四卡 + 主题筛 + 编辑部三列卡 + 横向对比） */}
          <section aria-labelledby="yunqi-packages-title" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="yunqi-packages-title"
                className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight"
              >
                为你挑好的度假套餐
              </h2>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setCuratedShuffleSeed((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer whitespace-nowrap"
                >
                  <motion.span
                    animate={{
                      rotate: powerSavingMode ? 0 : curatedShuffleSeed * 180,
                    }}
                    transition={
                      powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                    }
                    className="inline-flex"
                  >
                    <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </motion.span>
                  <span>换一批</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenSearch({
                      theme:
                        activeCuratedTheme === 'all'
                          ? undefined
                          : activeCuratedTheme,
                      date: departureDate,
                      guests: guestSpec,
                    })
                  }
                  className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>筛选全部</span>
                  <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>

            {/* 出行意图四卡选择器 */}
            <div
              className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
              role="tablist"
              aria-label="按出行场景筛选套餐"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeIntent === 'all'}
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setActiveIntent('all');
                }}
                className={`flex items-center gap-2.5 min-h-[60px] px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  activeIntent === 'all'
                    ? 'border-[var(--pri)] bg-[var(--pri-xl)] shadow-[0_6px_18px_-8px_rgba(16,120,108,0.28)]'
                    : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--tx3)]/40'
                }`}
              >
                <span
                  className={`grid place-items-center w-9 h-9 rounded-xl shrink-0 ${
                    activeIntent === 'all'
                      ? 'bg-[var(--acc)] text-white'
                      : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                  }`}
                >
                  <Compass className="w-[17px] h-[17px]" strokeWidth={1.7} />
                </span>
                <span className="flex-1 min-w-0 flex flex-col">
                  <strong className="text-[12px] font-bold text-[var(--tx)] truncate">
                    全部灵感
                  </strong>
                  <small className="text-[10px] text-[var(--tx2)] truncate">
                    先随便逛逛
                  </small>
                </span>
                <span className="grid place-items-center min-w-[24px] h-6 px-1.5 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx2)] tabular-nums">
                  {consumerPackages.length}
                </span>
              </button>

              {TRIP_INTENTS.map(({ key, label, note, Icon }) => {
                const selected = activeIntent === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setActiveIntent(key);
                    }}
                    className={`flex items-center gap-2.5 min-h-[60px] px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--pri)] bg-[var(--pri-xl)] shadow-[0_6px_18px_-8px_rgba(16,120,108,0.28)]'
                        : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--tx3)]/40'
                    }`}
                  >
                    <span
                      className={`grid place-items-center w-9 h-9 rounded-xl shrink-0 ${
                        selected
                          ? 'bg-[var(--acc)] text-white'
                          : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                      }`}
                    >
                      <Icon className="w-[17px] h-[17px]" strokeWidth={1.7} />
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <strong className="text-[12px] font-bold text-[var(--tx)] truncate">
                        {label}
                      </strong>
                      <small className="text-[10px] text-[var(--tx2)] truncate">
                        {note}
                      </small>
                    </span>
                    <span className="grid place-items-center min-w-[24px] h-6 px-1.5 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx2)] tabular-nums">
                      {intentCounts[key]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 度假主题过滤条 */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)]"
              role="tablist"
              aria-label="按度假主题筛选"
            >
              {THEME_FILTERS.map((item) => {
                const selected = activeCuratedTheme === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setActiveCuratedTheme(item.key);
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl border text-[12px] whitespace-nowrap shrink-0 active:scale-[0.97] transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                        : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] hover:border-[var(--pri)]/50 font-medium'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="hidden sm:inline text-[10px] opacity-75">
                      · {item.note}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 对比清单悬浮提示条 */}
            {selectedCompareIds.length > 0 && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--pri-xl)] px-4 py-2.5"
                role="status"
                aria-live="polite"
              >
                <div className="flex min-w-0 items-center gap-2.5 text-[12px] text-[var(--tx2)]">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--card)] text-[var(--pri-d)] dark:text-[var(--pri)]">
                    <Scale className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <strong className="text-[var(--tx)] tabular-nums">
                      已选 {selectedCompareIds.length}/3 款对比
                    </strong>
                    <span className="ml-2 hidden sm:inline text-[11px]">
                      {compareNotice || '日期和人数沿用上方选择'}
                    </span>
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="min-h-9 rounded-full bg-[var(--acc)] px-4 text-[12px] font-bold text-white cursor-pointer hover:brightness-105"
                  >
                    查看差异
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCompareIds([]);
                      setCompareNotice(null);
                    }}
                    className="min-h-9 rounded-full px-2.5 text-[12px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
                  >
                    清空
                  </button>
                </div>
              </div>
            )}

            <div className="text-[12px] text-[var(--tx3)] tabular-nums" aria-live="polite">
              当前共找到 <strong className="text-[var(--tx)]">{curatedPackages.length}</strong> 款
              {activeIntent === 'all'
                ? '度假'
                : TRIP_INTENTS.find((item) => item.key === activeIntent)?.label}
              套餐
            </div>

            {visibleCuratedPackages.length > 0 ? (
              <>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${activeIntent}-${activeCuratedTheme}-${curatedShuffleSeed}`}
                    initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      powerSavingMode
                        ? { opacity: 0, transition: { duration: 0.08 } }
                        : {
                            opacity: 0,
                            y: -4,
                            transition: { duration: 0.12, ease: APPLE_EASE },
                          }
                    }
                    transition={{
                      duration: powerSavingMode ? 0.1 : 0.2,
                      ease: APPLE_EASE,
                    }}
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch"
                  >
                    {visibleCuratedPackages.map((pkg) => (
                      <EditorialPackageTile
                        key={pkg.id}
                        pkg={pkg}
                        saved={savedPackageIds.includes(pkg.id)}
                        comparing={selectedCompareIds.includes(pkg.id)}
                        preferredDate={departureDate}
                        preferredGuests={guestSpec}
                        powerSavingMode={powerSavingMode}
                        onSelect={onSelectPackage}
                        onToggleSave={onToggleSave}
                        onToggleCompare={toggleComparison}
                        onShare={onShareProductPoster}
                      />
                    ))}
                  </motion.div>
                </AnimatePresence>

                {activeIntent === 'all' &&
                  activeCuratedTheme === 'all' &&
                  curatedPackages.length > 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        setCuratedExpanded((prev) => !prev);
                      }}
                      className="w-full min-h-[44px] rounded-2xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      {curatedExpanded ? (
                        <span>收起部分套餐</span>
                      ) : (
                        <span>
                          展开其余 {curatedPackages.length - 6} 个度假套餐
                        </span>
                      )}
                    </button>
                  )}
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 py-12 px-4 rounded-2xl border border-dashed border-[var(--line)] text-center">
                <Search className="w-6 h-6 text-[var(--tx3)]" />
                <strong className="text-[14px] text-[var(--tx)]">
                  还没找到匹配的假期
                </strong>
                <span className="text-[12px] text-[var(--tx2)]">
                  换个目的地或主题，云栖再帮你找找。
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInlineSearchQuery('');
                    setActiveCuratedTheme('all');
                    setActiveIntent('all');
                  }}
                  className="mt-2 min-h-9 px-4 rounded-full bg-[var(--pri-xl)] text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
                >
                  清空筛选
                </button>
              </div>
            )}
          </section>

          {/* 10. 精选主题专题（两天一夜 / 亲子 / 团队包场） */}
          <section
            ref={floorReveal.ref}
            aria-label="精选主题专题"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial min-w-0 pr-2 text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
                精选主题专题
                {activeHoliday && (
                  <span
                    className="ml-2 text-[12px] font-semibold font-sans"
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
                        date: departureDate,
                        guests: guestSpec,
                      })
                }
                className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors shrink-0 cursor-pointer"
              >
                <span>{activeFloorTab === 'team' ? '企业专区' : '更多'}</span>
                <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="精选专题分类"
              className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid sm:min-w-[330px] gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line)]"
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
                    className={`relative min-w-0 min-h-[36px] truncate py-1.5 px-3 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'text-[var(--pri-d)] dark:text-[var(--tx)] font-semibold'
                        : 'text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
                    }`}
                  >
                    {active && (
                      <SegmentedSlidePill
                        layoutId="discover-floor-pill"
                        className="bg-[var(--pri-xl)] dark:bg-[var(--bg)] shadow-2xs"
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
                    : {
                        opacity: 0,
                        y: -6,
                        transition: { duration: 0.12, ease: APPLE_EASE },
                      }
                }
                onPointerDown={(e) => e.stopPropagation()}
                className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)] lg:[mask-image:none] lg:grid lg:grid-cols-4 lg:overflow-visible lg:pr-0"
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
                    className="w-[232px] sm:w-[248px] lg:w-auto shrink-0 snap-start flex"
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
                      onSelect={(p) =>
                        onSelectPackage(p, departureDate, guestSpec)
                      }
                      onOpenReviews={(p) =>
                        onSelectPackage(
                          p,
                          departureDate,
                          guestSpec,
                          undefined,
                          'reviews'
                        )
                      }
                      onSharePoster={onShareProductPoster}
                      onOpenPriceCompare={setPriceComparePkg}
                      compact
                    />
                  </StaggerRevealItem>
                ))}
              </motion.div>
            </AnimatePresence>
          </section>

          {/* 11. 度假风向榜 */}
          <section
            ref={rankReveal.ref}
            aria-label="度假风向榜"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
                度假风向榜
              </h2>
              <button
                type="button"
                onClick={() =>
                  onOpenSearch({ date: departureDate, guests: guestSpec })
                }
                className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer shrink-0"
              >
                <span>全部榜单</span>
                <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="度假风向榜维度"
              className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid sm:min-w-[330px] gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line)]"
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
                    className={`relative min-w-0 min-h-[36px] truncate py-1.5 px-3 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'text-[var(--pri-d)] dark:text-[var(--tx)] font-semibold'
                        : 'text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
                    }`}
                  >
                    {active && (
                      <SegmentedSlidePill
                        layoutId="discover-rank-pill"
                        className="bg-[var(--pri-xl)] dark:bg-[var(--bg)] shadow-2xs"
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
                    : {
                        opacity: 0,
                        y: -6,
                        transition: { duration: 0.12, ease: APPLE_EASE },
                      }
                }
                onPointerDown={(e) => e.stopPropagation()}
                className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)] lg:[mask-image:none] lg:grid lg:grid-cols-5 lg:overflow-visible lg:pr-0"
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
                      className="w-[216px] sm:w-[232px] lg:w-auto shrink-0 snap-start flex"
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
                        onSelect={(p) =>
                          onSelectPackage(p, departureDate, guestSpec)
                        }
                        onOpenReviews={(p) =>
                          onSelectPackage(
                            p,
                            departureDate,
                            guestSpec,
                            undefined,
                            'reviews'
                          )
                        }
                        onSharePoster={onShareProductPoster}
                        onOpenPriceCompare={setPriceComparePkg}
                        rankIndex={
                          activeRankTab === 'bestseller' ||
                          activeRankTab === 'trending'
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

          {/* 12. 本周错峰立省 */}
          {offPeakDeals.length > 0 && (
            <section
              ref={offPeakReveal.ref}
              aria-label="本周错峰立省"
              className="flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
                  本周错峰立省
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onOpenSearch({ date: departureDate, guests: guestSpec })
                  }
                  className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer shrink-0"
                >
                  <span>全部特惠</span>
                  <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
                </button>
              </div>

              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)] lg:[mask-image:none] lg:grid lg:grid-cols-3 lg:overflow-visible lg:pr-0"
              >
                {offPeakDeals.map(
                  (
                    {
                      pkg,
                      bestDip,
                      couponDiscount,
                      netDipPrice,
                      referencePrice,
                      totalSavings,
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
                        className="w-[244px] sm:w-[260px] lg:w-auto shrink-0 snap-start flex"
                      >
                        <article
                          data-theme={pkg.theme}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            onSelectPackage(pkg, bestDip.dateYmd, guestSpec);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              triggerHapticFeedback('tap', !powerSavingMode);
                              onSelectPackage(pkg, bestDip.dateYmd, guestSpec);
                            }
                          }}
                          className="group w-full rounded-2xl bg-[var(--card)] surface-card-interactive active:scale-[0.985] overflow-hidden text-left cursor-pointer flex flex-col"
                        >
                          <div className="relative h-32 w-full overflow-hidden shrink-0">
                            <ThemeArtwork
                              theme={pkg.theme}
                              gradient={pkg.gradient}
                              photoSrc={getResortCover(pkg.theme)}
                              compact
                              className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                            <span
                              className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white tabular-nums"
                              style={{ backgroundColor: 'var(--acc)' }}
                            >
                              立省 ¥{totalSavings.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              aria-pressed={isSaved}
                              aria-label={
                                isSaved
                                  ? `取消收藏 ${pkg.title}`
                                  : `收藏 ${pkg.title}`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerHapticFeedback(
                                  isSaved ? 'tap' : 'save',
                                  !powerSavingMode
                                );
                                onToggleSave(
                                  pkg.id,
                                  e.currentTarget.getBoundingClientRect()
                                );
                              }}
                              className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isSaved
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-black/40 text-white/90 hover:bg-black/60 backdrop-blur-xs'
                              }`}
                            >
                              <Heart
                                className={`w-[17px] h-[17px] ${
                                  isSaved ? 'fill-current' : ''
                                }`}
                                strokeWidth={1.6}
                              />
                            </button>
                            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-[12px] font-medium">
                              <span className="inline-flex items-center gap-2 truncate">
                                <span
                                  className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                                  style={{ backgroundColor: themeMeta.swatch }}
                                />
                                <span className="truncate">{pkg.destination}</span>
                              </span>
                              <span className="opacity-90 shrink-0">
                                {pkg.duration}
                              </span>
                            </div>
                          </div>

                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1.5">
                              <h3 className="font-editorial text-[15px] font-bold text-[var(--tx)] line-clamp-1">
                                {pkg.title}
                              </h3>
                              <div className="flex items-center justify-between gap-2 text-[12px]">
                                <span className="inline-flex items-center gap-1 font-medium text-[var(--pri-d)] dark:text-[var(--pri)] truncate tabular-nums">
                                  <Calendar
                                    className="w-3.5 h-3.5 shrink-0"
                                    strokeWidth={1.6}
                                  />
                                  <span>
                                    {bestDip.shortDate} {bestDip.weekdayLabel} 洼地
                                  </span>
                                </span>
                                {couponDiscount > 0 && (
                                  <span className="font-semibold text-[var(--acc)] shrink-0 tabular-nums">
                                    含券-¥{couponDiscount}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-baseline justify-between gap-2">
                              <div className="flex items-baseline gap-1 min-w-0">
                                <span className="text-[19px] font-bold tabular-nums text-[var(--acc)]">
                                  ¥{netDipPrice.toLocaleString()}
                                </span>
                                <span className="text-[11px] text-[var(--tx2)]">
                                  {pkg.unit}
                                </span>
                                <span className="text-[11px] text-[var(--tx3)] line-through tabular-nums truncate">
                                  ¥{referencePrice.toLocaleString()}
                                </span>
                              </div>
                              <ArrowRight
                                className="w-4 h-4 text-[var(--tx3)] group-hover:text-[var(--pri-d)] dark:group-hover:text-[var(--pri)] group-hover:translate-x-0.5 transition-all shrink-0"
                                strokeWidth={1.6}
                              />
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

          {/* 13. 一口价全包服务说明带 & 预订透明脚注 */}
          <section
            aria-label="云栖度假服务说明"
            className="rounded-[20px] bg-[var(--card)] surface-card p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[0.9fr_1.6fr] items-center gap-6"
          >
            <div>
              <h2 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
                一口价，更轻松的假期
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                ['01', '选好日期', '按日期查看实时参考价'],
                ['02', '确认权益', '住食玩行逐项看清'],
                ['03', '提交预订', '自动匹配可用礼券'],
                ['04', '一码核销', '行程服务统一出示'],
              ].map(([num, title, note]) => (
                <div
                  key={num}
                  className="flex flex-col gap-1 pt-1"
                >
                  <span className="font-serif text-[12px] font-bold tracking-widest text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                    {num}
                  </span>
                  <strong className="text-[14px] font-semibold text-[var(--tx)]">
                    {title}
                  </strong>
                  <small className="text-[12px] text-[var(--tx2)] leading-relaxed">
                    {note}
                  </small>
                </div>
              ))}
            </div>
          </section>

          <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[20px] bg-[var(--card)] surface-card px-4 py-3.5">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <span className="grid place-items-center w-7 h-7 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                <Check className="w-4 h-4" strokeWidth={2} />
              </span>
              <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                <strong className="text-[var(--tx)] font-semibold">
                  预订价格透明说明：
                </strong>
                列表展示双人基础参考价，点击套餐后可按选定出发日期、出行人数与可用优惠券自动试算最终应付金额。
              </p>
            </div>
          </footer>
        </div>
      </div>

      {/* 套餐对比抽屉 */}
      {compareOpen && comparisonPackages.length > 0 && (
        <PackageCompareSheet
          packages={comparisonPackages}
          departureDate={departureDate}
          guests={guestSpec}
          onClose={() => setCompareOpen(false)}
          onRemove={(packageId) => {
            setSelectedCompareIds((current) =>
              current.filter((id) => id !== packageId)
            );
            if (comparisonPackages.length <= 1) setCompareOpen(false);
          }}
          onSelectPackage={(pkg) => {
            setCompareOpen(false);
            onSelectPackage(pkg, departureDate || undefined, guestSpec);
          }}
        />
      )}

      {/* 统一『智能灵感中心』弹窗 */}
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
            prev.includes(chip)
              ? prev.filter((c) => c !== chip)
              : [...prev, chip]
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
        onSelectPackage={(pkg) =>
          onSelectPackage(pkg, departureDate, guestSpec)
        }
        onToggleSave={onToggleSave}
        onSharePoster={onShareProductPoster}
        onOpenPriceCompare={setPriceComparePkg}
        onOpenAdvancedFilter={(preset) =>
          onOpenSearch({ ...preset, date: departureDate, guests: guestSpec })
        }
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
          onSelectPackage(pkg, preferredDateYmd, guestSpec);
        }}
      />
    </div>
  );
};
