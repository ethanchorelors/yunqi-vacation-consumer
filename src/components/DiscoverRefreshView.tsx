import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Baby,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  MapPin,
  Search,
  Scale,
  Sparkles,
  Star,
  Sun,
  Users,
} from 'lucide-react';
import { DESTINATIONS, PACKAGES } from '../data/resortData';
import { getResortCover } from '../data/resortImagery';
import type {
  BookingOrder,
  CouponItem,
  PackageItem,
  SceneId,
  ThemeKey,
} from '../types/resort';
import type { BrowsingHistoryEntry } from '../utils/browsingHistory';
import type { HolidaySpec } from '../utils/holidayAtmosphere';
import { formatLocalDate, getTripSceneLabel } from '../utils/localVacationGuide';
import { PackageCompareSheet } from './PackageCompareSheet';
import type { VacationPersonaResult } from './VacationPersonalityModule';
import './DiscoverRefreshView.css';

type SearchPreset = {
  scene?: SceneId;
  destination?: string;
  theme?: ThemeKey;
  date?: string;
  guests?: string;
};
type TripIntent = 'all' | 'weekend' | 'family' | 'duo';

interface DiscoverRefreshViewProps {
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
  onSelectPackage: (pkg: PackageItem, preferredDate?: string, preferredGuests?: string) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onOpenSearch: (preset?: SearchPreset) => void;
  onGoToItinerary: () => void;
  onOpenAiPlanner: () => void;
  onShareProductPoster: (pkg: PackageItem) => void;
}

const FEATURED_IDS = [
  'pkg-dongji-listen',
  'pkg-moganshan-cloud',
  'pkg-huizhou-slow',
  'pkg-changbai-snow',
  'pkg-hulun-grass',
  'pkg-tengger-desert',
];
const THEME_FILTERS: Array<{ key: ThemeKey | 'all'; label: string; note: string }> = [
  { key: 'all', label: '全部灵感', note: '为假期找个好去处' },
  { key: 'ocean', label: '海岛听风', note: '潮声与日落' },
  { key: 'forest', label: '山野慢住', note: '竹海与云雾' },
  { key: 'heritage', label: '古村寻味', note: '烟火与手作' },
  { key: 'snow', label: '雪境温泉', note: '粉雪与热汤' },
];
const GUEST_OPTIONS = ['2位成人', '2大1小亲子', '4位成人小团'];
const TRIP_INTENTS: Array<{
  key: Exclude<TripIntent, 'all'>;
  label: string;
  note: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { key: 'weekend', label: '周末短假', note: '2–3天，不赶行程', Icon: Sun },
  { key: 'family', label: '亲子同行', note: '住食玩行都省心', Icon: Baby },
  { key: 'duo', label: '双人假期', note: '情侣或闺蜜出发', Icon: Heart },
];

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
const DISCOVERY_SESSION_KEY = 'yunqi.discover.state.v1';
const DISCOVERY_SCROLL_KEY = 'yunqi.discover.scroll.v1';
const DISCOVERY_SCROLL_PRESERVE_KEY = 'yunqi.discover.scroll.preserve.v1';
type DiscoverInitialState = {
  destinationQuery: string;
  departureDate: string;
  guestSpec: string;
  activeTheme: ThemeKey | 'all';
  activeIntent: TripIntent;
  activeHeroIndex: number;
  comparePackageIds: string[];
};
function readInitialDiscoverState(): DiscoverInitialState {
  const defaults: DiscoverInitialState = {
    destinationQuery: '',
    departureDate: dateInTwoWeeks(),
    guestSpec: GUEST_OPTIONS[0],
    activeTheme: 'all',
    activeIntent: 'all',
    activeHeroIndex: 0,
    comparePackageIds: [],
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.sessionStorage.getItem(DISCOVERY_SESSION_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<DiscoverInitialState>;
    const today = toYmd(new Date());
    const savedDate = typeof saved.departureDate === 'string' ? saved.departureDate : '';
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(savedDate) && savedDate >= today;
    const validIds = new Set(PACKAGES.filter(isConsumerPackage).map((pkg) => pkg.id));
    const comparePackageIds = Array.isArray(saved.comparePackageIds)
      ? saved.comparePackageIds
          .filter((id): id is string => typeof id === 'string' && validIds.has(id))
          .slice(0, 3)
      : [];
    return {
      destinationQuery: typeof saved.destinationQuery === 'string' ? saved.destinationQuery.slice(0, 80) : defaults.destinationQuery,
      departureDate: validDate ? savedDate : defaults.departureDate,
      guestSpec: typeof saved.guestSpec === 'string' && GUEST_OPTIONS.includes(saved.guestSpec) ? saved.guestSpec : defaults.guestSpec,
      activeTheme: typeof saved.activeTheme === 'string' && THEME_FILTERS.some((item) => item.key === saved.activeTheme)
        ? saved.activeTheme as ThemeKey | 'all'
        : defaults.activeTheme,
      activeIntent: typeof saved.activeIntent === 'string' && ['all', 'weekend', 'family', 'duo'].includes(saved.activeIntent)
        ? saved.activeIntent as TripIntent
        : defaults.activeIntent,
      activeHeroIndex: Number.isInteger(saved.activeHeroIndex) && (saved.activeHeroIndex ?? 0) >= 0
        ? saved.activeHeroIndex as number
        : defaults.activeHeroIndex,
      comparePackageIds,
    };
  } catch {
    return defaults;
  }
}
function money(value: number) {
  return new Intl.NumberFormat('zh-CN').format(value);
}
function isConsumerPackage(pkg: PackageItem) {
  return !pkg.scenes.includes('team');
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

const PackageTile: React.FC<{
  pkg: PackageItem;
  saved: boolean;
  preferredDate: string;
  preferredGuests: string;
  comparing: boolean;
  onSelect: (pkg: PackageItem, date?: string, guests?: string) => void;
  onToggleSave: (pkgId: string, rect?: DOMRect) => void;
  onToggleCompare: (pkg: PackageItem) => void;
  onShare: (pkg: PackageItem) => void;
}> = ({ pkg, saved, preferredDate, preferredGuests, comparing, onSelect, onToggleSave, onToggleCompare, onShare }) => {
  const included = Array.from(new Set(pkg.services.map((service) => service.category))).slice(0, 4);
  return (
    <article
      className="yunqi-package-tile"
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
    >
      <div className="yunqi-package-tile__image-wrap">
        <img className="yunqi-package-tile__image" src={getResortCover(pkg.theme)} alt={`${pkg.destination}目的地氛围图（示意）`} loading="lazy" />
        <div className="yunqi-package-tile__image-shade" />
        <span className="yunqi-package-tile__destination"><MapPin size={13} />{pkg.destination}</span>
        <span className="yunqi-package-tile__availability">库存待商家确认</span>
        <button
          className={`yunqi-package-tile__save${saved ? ' is-saved' : ''}`}
          type="button"
          aria-label={saved ? '取消收藏' : '收藏套餐'}
          aria-pressed={saved}
          onClick={(event) => {
            event.stopPropagation();
            onToggleSave(pkg.id, event.currentTarget.getBoundingClientRect());
          }}
        >
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="yunqi-package-tile__body">
        <div className="yunqi-package-tile__eyebrow">
          <span className="yunqi-package-tile__audience">{audienceLabel(pkg)}</span>
          <span className="yunqi-dot" />
          <span>{pkg.duration}</span>
          <span className="yunqi-dot" />
          <span className="yunqi-rating"><Star size={13} fill="currentColor" />示例评分 {pkg.rating.toFixed(1)}</span>
        </div>
        <h3>{pkg.title}</h3>
        <p className="yunqi-package-tile__subtitle">{pkg.subtitle || pkg.summary}</p>
        <div className="yunqi-package-tile__included" aria-label="包含服务">
          {included.map((item) => <span key={item}><Check size={12} />{item}</span>)}
          <small>{pkg.serviceCount}项权益</small>
        </div>
        {pkg.highlights[0] && <p className="yunqi-package-tile__highlight"><Sparkles size={13} />{pkg.highlights[0]}</p>}
        <div className="yunqi-package-tile__footer">
          <div className="yunqi-package-tile__price">
            {pkg.originalPrice && <del>¥{money(pkg.originalPrice)}</del>}
            <div><strong>¥{money(pkg.price)}</strong><span>{pkg.unit}</span></div>
            <small>参考基价 · 按日期与人数试算</small>
          </div>
          <div className="yunqi-package-tile__actions">
            <button
              className="yunqi-package-tile__share"
              type="button"
              aria-label={comparing ? `从套餐对比中移除${pkg.title}` : `将${pkg.title}加入套餐对比`}
              aria-pressed={comparing}
              title={comparing ? '已加入对比' : '加入套餐对比'}
              style={comparing ? { backgroundColor: 'var(--pri-d)', color: '#fff', borderColor: 'var(--pri-d)' } : undefined}
              onClick={(event) => { event.stopPropagation(); onToggleCompare(pkg); }}
            ><Scale size={16} /></button>
            <button
              className="yunqi-package-tile__share"
              type="button"
              aria-label="分享套餐海报"
              onClick={(event) => { event.stopPropagation(); onShare(pkg); }}
            ><ArrowUpRight size={16} /></button>
            <button className="yunqi-package-tile__cta" type="button" onClick={(event) => { event.stopPropagation(); onSelect(pkg, preferredDate || undefined, preferredGuests); }}>
              看套餐 <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export const DiscoverRefreshView: React.FC<DiscoverRefreshViewProps> = (props) => {
  const {
    savedPackageIds,
    activeCouponIntent = null,
    onSetCouponIntent,
    isCompactSearch = false,
    onSelectPackage,
    onToggleSave,
    onOpenSearch,
    onGoToItinerary,
    onOpenAiPlanner,
    onShareProductPoster,
  } = props;
  const [initialState] = React.useState(readInitialDiscoverState);
  const [destinationQuery, setDestinationQuery] = useState(initialState.destinationQuery);
  const [departureDate, setDepartureDate] = useState(initialState.departureDate);
  const [guestSpec, setGuestSpec] = useState(initialState.guestSpec);
  const [activeTheme, setActiveTheme] = useState<ThemeKey | 'all'>(initialState.activeTheme);
  const [activeIntent, setActiveIntent] = useState<TripIntent>(initialState.activeIntent);
  const [activeHeroIndex, setActiveHeroIndex] = useState(initialState.activeHeroIndex);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>(initialState.comparePackageIds);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const heroTouchStartX = useRef<number | null>(null);

  const consumerPackages = useMemo(() => PACKAGES.filter(isConsumerPackage), []);
  const heroPackages = useMemo(() => {
    const byId = new Map(consumerPackages.map((pkg) => [pkg.id, pkg]));
    const featured = FEATURED_IDS.slice(0, 4).map((id) => byId.get(id)).filter((pkg): pkg is PackageItem => Boolean(pkg));
    return featured.length > 0 ? featured : consumerPackages.slice(0, 4);
  }, [consumerPackages]);
  const comparisonPackages = useMemo(
    () => selectedCompareIds.map((id) => consumerPackages.find((pkg) => pkg.id === id)).filter((pkg): pkg is PackageItem => Boolean(pkg)),
    [consumerPackages, selectedCompareIds]
  );
  const filteredPackages = useMemo(() => {
    const query = destinationQuery.trim().toLowerCase();
    const byId = new Map(consumerPackages.map((pkg) => [pkg.id, pkg]));
    const ordered = FEATURED_IDS.map((id) => byId.get(id)).filter((pkg): pkg is PackageItem => Boolean(pkg));
    const additional = consumerPackages.filter((pkg) => !FEATURED_IDS.includes(pkg.id)).sort((a, b) => b.soldCount - a.soldCount);
    return [...ordered, ...additional].filter((pkg) => {
      const matchesTheme = activeTheme === 'all' || pkg.theme === activeTheme;
      const haystack = `${pkg.destination} ${pkg.title} ${pkg.subtitle || ''} ${pkg.summary}`.toLowerCase();
      return matchesTheme && matchesIntent(pkg, activeIntent) && (!query || haystack.includes(query));
    });
  }, [activeIntent, activeTheme, consumerPackages, destinationQuery]);

  const heroPackage = heroPackages[activeHeroIndex] ?? heroPackages[0] ?? consumerPackages[0];
  const heroHeadline = (heroPackage.subtitle || heroPackage.title).split(/[，,]/);
  const heroHeadlineLead = heroHeadline[0] || heroPackage.title;
  const heroHeadlineAccent = heroHeadline.slice(1).join('，') || heroPackage.title;
  const visiblePackages = filteredPackages.slice(0, 6);
  const destinations = DESTINATIONS.filter((item) => ['东极岛', '莫干山', '宏村', '长白山'].includes(item.name));
  const intentCounts = useMemo(() => ({
    weekend: consumerPackages.filter((pkg) => matchesIntent(pkg, 'weekend')).length,
    family: consumerPackages.filter((pkg) => matchesIntent(pkg, 'family')).length,
    duo: consumerPackages.filter((pkg) => matchesIntent(pkg, 'duo')).length,
  }), [consumerPackages]);
  const localGuidePackage = filteredPackages[0];
  const localSceneLabel = getTripSceneLabel(activeIntent, guestSpec, localGuidePackage);
  const localGuideReason = activeIntent === 'family'
    ? '优先看看适合亲子同行的套餐，出发前再逐项核对年龄、预约和雨天安排。'
    : activeIntent === 'duo'
      ? '优先看看适合两人慢游的套餐，把接驳和预约安排好，也给假期留点空白。'
      : activeIntent === 'weekend'
        ? '按短假节奏优先匹配 2–3 天套餐，尽量把路上和现场衔接做得省心。'
        : '先用你选的日期、人数和目的地筛选，再从套餐包含的权益里找适合的假期。';
  const localGuideServices = localGuidePackage
    ? Array.from(new Set(localGuidePackage.services.map((service) => service.category))).join(' · ')
    : '';

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    onOpenSearch({
      destination: destinationQuery.trim() || undefined,
      date: departureDate,
      guests: guestSpec,
    });
  };
  const changeHero = (direction: number) => {
    setActiveHeroIndex((current) => (current + direction + heroPackages.length) % heroPackages.length);
  };
  const handleHeroTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const startX = heroTouchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    if (startX !== null && typeof endX === 'number' && Math.abs(startX - endX) > 48) {
      changeHero(startX > endX ? 1 : -1);
    }
    heroTouchStartX.current = null;
  };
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
    setSelectedCompareIds((current) => current.includes(pkg.id) || current.length >= 3 ? current : [...current, pkg.id]);
    setCompareNotice(`已加入「${pkg.title}」；可在对比清单中查看差异。`);
  };
  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(DISCOVERY_SESSION_KEY, JSON.stringify({
        destinationQuery,
        departureDate,
        guestSpec,
        activeTheme,
        activeIntent,
        activeHeroIndex,
        comparePackageIds: selectedCompareIds,
      }));
    } catch {
      // Private browsing can disable session storage; the current page remains usable.
    }
  }, [activeHeroIndex, activeIntent, activeTheme, departureDate, destinationQuery, guestSpec, selectedCompareIds]);
  React.useEffect(() => {
    let savedScrollY = 0;
    try {
      const saved = Number(window.sessionStorage.getItem(DISCOVERY_SCROLL_KEY));
      if (Number.isFinite(saved) && saved > 0) savedScrollY = saved;
    } catch {
      // Scroll memory is optional when browser storage is unavailable.
    }
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (savedScrollY > 0) window.scrollTo({ top: savedScrollY, behavior: 'auto' });
        try {
          window.sessionStorage.setItem(DISCOVERY_SCROLL_KEY, String(savedScrollY));
          window.sessionStorage.removeItem(DISCOVERY_SCROLL_PRESERVE_KEY);
        } catch {
          // Ignore disabled storage.
        }
      });
    });
    const rememberScroll = () => {
      try {
        if (window.sessionStorage.getItem(DISCOVERY_SCROLL_PRESERVE_KEY) === '1') return;
        window.sessionStorage.setItem(DISCOVERY_SCROLL_KEY, String(window.scrollY));
      } catch {
        // Ignore disabled storage.
      }
    };
    window.addEventListener('scroll', rememberScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', rememberScroll);
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
      rememberScroll();
    };
  }, []);

  return (
    <main className="yunqi-discover">
      <div className="yunqi-discover__inner">
        <header className="yunqi-discover__intro">
          <div>
            <div className="yunqi-kicker"><span className="yunqi-kicker__mark">Y</span> YUNQI JOURNEYS <span>·</span> 云栖度假</div>
            <p>好好度假，剩下的交给我们</p>
          </div>
          <div className="yunqi-discover__quick-actions">
            <button type="button" onClick={onOpenAiPlanner}><Sparkles size={15} />灵感规划</button>
            <button type="button" onClick={onGoToItinerary}><CalendarDays size={15} />我的行程</button>
          </div>
        </header>

        <section
          className="yunqi-hero"
          aria-label="精选套餐主题轮播图"
          onTouchStart={(event) => { heroTouchStartX.current = event.touches[0]?.clientX ?? null; }}
          onTouchEnd={handleHeroTouchEnd}
        >
          <img key={heroPackage.id} className="yunqi-hero__photo" src={getResortCover(heroPackage.theme)} alt={`${heroPackage.destination}目的地氛围示意图`} />
          <div className="yunqi-hero__scrim" />
          <div className="yunqi-hero__content" aria-live="polite">
            <span className="yunqi-hero__eyebrow"><Compass size={14} /> 精选旅程 · {heroPackage.destination}</span>
            <h1>{heroHeadlineLead}<br /><em>{heroHeadlineAccent}</em></h1>
            <p>{heroPackage.summary}</p>
            <div className="yunqi-hero__meta">
              <span><Check size={14} />{heroPackage.duration}</span>
              <span><Check size={14} />{heroPackage.serviceCount}项服务权益</span>
              <span><Star size={14} fill="currentColor" />示例评分 {heroPackage.rating.toFixed(1)}</span>
            </div>
            <button className="yunqi-hero__cta" type="button" onClick={() => onSelectPackage(heroPackage, departureDate, guestSpec)}>
              看套餐详情 <ArrowRight size={17} />
            </button>
          </div>
          <div className="yunqi-hero__price-card">
            <span>双人参考基价</span><strong>¥{money(heroPackage.price)}</strong><small>{heroPackage.unit} · 日期与人数可试算</small>
          </div>
          <span className="yunqi-hero__photo-note">主题灵感图 · 非实景承诺</span>
          <div className="yunqi-hero__carousel-controls" aria-label="轮播控制">
            <button type="button" aria-label="上一组精选套餐" onClick={() => changeHero(-1)}><ChevronLeft size={17} /></button>
            <div className="yunqi-hero__dots" role="tablist" aria-label="选择精选套餐">
              {heroPackages.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-label={`第${index + 1}组：${item.title}`}
                  aria-selected={index === activeHeroIndex}
                  className={index === activeHeroIndex ? 'is-active' : ''}
                  onClick={() => setActiveHeroIndex(index)}
                />
              ))}
            </div>
            <span className="yunqi-hero__count">{String(activeHeroIndex + 1).padStart(2, '0')} / {String(heroPackages.length).padStart(2, '0')}</span>
            <button type="button" aria-label="下一组精选套餐" onClick={() => changeHero(1)}><ChevronRight size={17} /></button>
          </div>
        </section>

        <form
          className={`yunqi-search-panel${isCompactSearch ? ' is-collapsed' : ''}`}
          aria-hidden={isCompactSearch || undefined}
          onSubmit={submitSearch}
        >
          <label className="yunqi-search-field yunqi-search-field--destination">
            <span><MapPin size={16} /> 想去哪里</span>
            <input disabled={isCompactSearch} value={destinationQuery} onChange={(event) => setDestinationQuery(event.target.value)} placeholder="试试：东极岛、莫干山、宏村" />
          </label>
          <label className="yunqi-search-field">
            <span><CalendarDays size={16} /> 出发日期</span>
            <input disabled={isCompactSearch} aria-label="出发日期" type="date" min={toYmd(new Date())} value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} />
          </label>
          <label className="yunqi-search-field">
            <span><Users size={16} /> 出行人数</span>
            <select disabled={isCompactSearch} value={guestSpec} onChange={(event) => setGuestSpec(event.target.value)}>
              {GUEST_OPTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <button disabled={isCompactSearch} className="yunqi-search-panel__submit" type="submit"><Search size={18} />开始找度假</button>
        </form>

        {activeCouponIntent && (
          <div className="yunqi-coupon-intent">
            <Sparkles size={16} /><span>已选「{activeCouponIntent.title}」，可用套餐与优惠价会在详情中核算</span>
            <button type="button" onClick={() => onSetCouponIntent?.(null)} aria-label="清除优惠意图">清除</button>
          </div>
        )}

        <section className="yunqi-guide-card" aria-label="本地演示智能度假建议">
          <div className="yunqi-guide-card__icon"><Sparkles size={18} /></div>
          <div className="yunqi-guide-card__copy">
            <div className="yunqi-guide-card__heading">
              <strong>小管家，按你的想法找假期</strong>
              <span>本地规则演示</span>
            </div>
            <p>
              {localGuidePackage
                ? `${localSceneLabel} · ${formatLocalDate(departureDate)} · ${guestSpec}${destinationQuery.trim() ? ` · 想去${destinationQuery.trim()}` : ''}`
                : `当前条件下暂时没有匹配套餐 · ${formatLocalDate(departureDate)} · ${guestSpec}`}
            </p>
            <small>
              {localGuidePackage
                ? `${localGuideReason}${localGuideServices ? ` 当前候选「${localGuidePackage.title}」覆盖 ${localGuideServices}。` : ''}`
                : '可以放宽目的地或主题筛选；不会为凑结果编造推荐。'}
            </small>
          </div>
          {localGuidePackage ? (
            <button
              className="yunqi-guide-card__action"
              type="button"
              onClick={() => onSelectPackage(localGuidePackage, departureDate, guestSpec)}
            >看这款匹配 <ArrowRight size={14} /></button>
          ) : (
            <button
              className="yunqi-guide-card__action"
              type="button"
              onClick={() => { setDestinationQuery(''); setActiveTheme('all'); setActiveIntent('all'); }}
            >放宽条件 <ArrowRight size={14} /></button>
          )}
          <div className="yunqi-guide-card__footnote">基于当前筛选和套餐资料生成 · 未连接在线 AI</div>
        </section>

        <section className="yunqi-section yunqi-destinations" aria-labelledby="yunqi-destination-title">
          <div className="yunqi-section__heading">
            <div><span className="yunqi-section__eyebrow">GO SOMEWHERE GOOD</span><h2 id="yunqi-destination-title">想去哪儿，先选一种心情</h2><p>从海岛、山林、古村和雪境开始，把选目的地变简单</p></div>
            <button className="yunqi-text-link" type="button" onClick={() => onOpenSearch()}>浏览全部目的地 <ArrowRight size={15} /></button>
          </div>
          <div className="yunqi-destination-grid">
            {destinations.map((destination, index) => (
              <button className={`yunqi-destination-card yunqi-destination-card--${index + 1}`} key={destination.id} type="button" onClick={() => onOpenSearch({ destination: destination.name, theme: destination.theme, date: departureDate, guests: guestSpec })}>
                <img src={getResortCover(destination.theme)} alt={`${destination.name}目的地灵感图（示意）`} loading="lazy" />
                <span className="yunqi-destination-card__shade" />
                <span className="yunqi-destination-card__copy"><small>{destination.region} · 精选套餐</small><strong>{destination.name}</strong><em>{destination.tagline}</em></span>
                <span className="yunqi-destination-card__arrow"><ArrowUpRight size={18} /></span>
              </button>
            ))}
          </div>
        </section>

        <section className="yunqi-section yunqi-packages" aria-labelledby="yunqi-packages-title">
          <div className="yunqi-section__heading yunqi-section__heading--packages">
            <div><span className="yunqi-section__eyebrow">CURATED GETAWAYS</span><h2 id="yunqi-packages-title">为你挑好的度假套餐</h2><p>先按同行的人筛选，再看每趟假期住、食、玩、行安排</p></div>
            <button className="yunqi-outline-link" type="button" onClick={() => onOpenSearch({ theme: activeTheme === 'all' ? undefined : activeTheme, date: departureDate, guests: guestSpec })}>更多精选 <ChevronRight size={16} /></button>
          </div>

          <div className="yunqi-trip-intents" role="tablist" aria-label="按出行场景筛选套餐">
            <button
              type="button"
              role="tab"
              aria-selected={activeIntent === 'all'}
              className={`yunqi-trip-intent${activeIntent === 'all' ? ' is-active' : ''}`}
              onClick={() => setActiveIntent('all')}
            >
              <span className="yunqi-trip-intent__icon"><Compass size={17} /></span>
              <span className="yunqi-trip-intent__copy"><strong>全部灵感</strong><small>先随便逛逛</small></span>
              <span className="yunqi-trip-intent__count">{consumerPackages.length}</span>
            </button>
            {TRIP_INTENTS.map(({ key, label, note, Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeIntent === key}
                className={`yunqi-trip-intent${activeIntent === key ? ' is-active' : ''}`}
                onClick={() => setActiveIntent(key)}
              >
                <span className="yunqi-trip-intent__icon"><Icon size={17} /></span>
                <span className="yunqi-trip-intent__copy"><strong>{label}</strong><small>{note}</small></span>
                <span className="yunqi-trip-intent__count">{intentCounts[key]}</span>
              </button>
            ))}
          </div>

          <div className="yunqi-theme-filters" role="tablist" aria-label="按度假主题筛选">
            {THEME_FILTERS.map((item) => {
              const selected = activeTheme === item.key;
              return <button key={item.key} role="tab" aria-selected={selected} className={selected ? 'is-active' : ''} type="button" onClick={() => setActiveTheme(item.key)}>
                <span className="yunqi-theme-filter__label">{item.label}</span><small>{item.note}</small>
              </button>;
            })}
          </div>
          {selectedCompareIds.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--pri)]/20 bg-[var(--pri-xl)] px-3 py-2.5" role="status" aria-live="polite">
              <div className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--tx2)]">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/70 text-[var(--pri-d)]"><Scale size={15} /></span>
                <span className="min-w-0"><strong className="text-[var(--pri-d)]">已选 {selectedCompareIds.length}/3 款</strong><small className="ml-1.5 block text-[9px] sm:inline">{compareNotice || '日期和人数沿用上方条件'}</small></span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" onClick={() => setCompareOpen(true)} className="min-h-9 rounded-full bg-[var(--pri-d)] px-3 text-[10px] font-extrabold text-white">查看差异</button>
                <button type="button" onClick={() => { setSelectedCompareIds([]); setCompareNotice(null); }} className="min-h-9 rounded-full px-2 text-[10px] font-bold text-[var(--tx3)]">清空</button>
              </div>
            </div>
          )}
          <div className="yunqi-result-meta" aria-live="polite">当前为你找到 <strong>{filteredPackages.length}</strong> 款{activeIntent === 'all' ? '消费度假' : TRIP_INTENTS.find((item) => item.key === activeIntent)?.label}灵感</div>
          {visiblePackages.length > 0 ? (
            <div className="yunqi-package-grid">
              {visiblePackages.map((pkg) => <PackageTile key={pkg.id} pkg={pkg} saved={savedPackageIds.includes(pkg.id)} comparing={selectedCompareIds.includes(pkg.id)} preferredDate={departureDate} preferredGuests={guestSpec} onSelect={onSelectPackage} onToggleSave={onToggleSave} onToggleCompare={toggleComparison} onShare={onShareProductPoster} />)}
            </div>
          ) : (
            <div className="yunqi-empty-state"><Search size={24} /><strong>还没找到匹配的假期</strong><span>换个目的地或主题，云栖再帮你找找。</span><button type="button" onClick={() => { setDestinationQuery(''); setActiveTheme('all'); setActiveIntent('all'); }}>清空筛选</button></div>
          )}
        </section>

        <section className="yunqi-included-band" aria-label="云栖度假服务说明">
          <div className="yunqi-included-band__copy"><span className="yunqi-section__eyebrow">ONE PRICE, MORE HOLIDAY</span><h2>一口价，更轻松的假期</h2><p>不只是房间。把出行前、中、后的细节也安排好。</p></div>
          <div className="yunqi-included-band__steps">
            {[['01', '选好日期', '按日期查看参考估价'], ['02', '确认权益', '住宿餐饮逐项看清'], ['03', '提交待确认', '商家核实余量与规则'], ['04', '安心出发', '行程服务统一核销']].map(([number, title, note]) => <div className="yunqi-step" key={number}><span>{number}</span><strong>{title}</strong><small>{note}</small></div>)}
          </div>
        </section>

        <footer className="yunqi-discover__footnote">
          <span className="yunqi-discover__footnote-icon"><Check size={15} /></span>
          <p><strong>预订信息透明说明</strong><br />页面价格为套餐基价的参考估算，当前预览未连接实时房态；最终价格、余量、取消规则及可能产生的节假日/房型差价，以商家确认后的付款页为准。图片为目的地氛围示意图。</p>
          <button type="button" onClick={onOpenAiPlanner}><Sparkles size={15} />帮我规划</button>
        </footer>
      </div>
      {compareOpen && (
        <PackageCompareSheet
          packages={comparisonPackages}
          departureDate={departureDate}
          guests={guestSpec}
          onClose={() => setCompareOpen(false)}
          onRemove={(packageId) => {
            setSelectedCompareIds((current) => current.filter((id) => id !== packageId));
            if (comparisonPackages.length <= 1) setCompareOpen(false);
          }}
          onSelectPackage={(pkg) => {
            setCompareOpen(false);
            onSelectPackage(pkg, departureDate || undefined, guestSpec);
          }}
        />
      )}
    </main>
  );
};
