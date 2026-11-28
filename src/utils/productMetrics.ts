import { PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PackageItem, SceneId, ThemeKey } from '../types/resort';
import { BrowsingHistoryEntry } from './browsingHistory';
import {
  get14DayPackageSchedule,
  getPackageMarketBenchmark,
} from './priceEngine';

export interface ProductMetrics {
  weeklyClicks: number;
  baseFavorites: number;
  favoriteGrowthPct: number;
  clickRatePct: number;
}

const CLICK_BOOST_STORAGE_KEY = 'yunqi_pkg_click_boosts_v1';

const BASE_PRODUCT_METRICS: Record<string, ProductMetrics> = {
  'pkg-dongji-listen': {
    weeklyClicks: 1840,
    baseFavorites: 412,
    favoriteGrowthPct: 46,
    clickRatePct: 18.4,
  },
  'pkg-moganshan-cloud': {
    weeklyClicks: 2120,
    baseFavorites: 486,
    favoriteGrowthPct: 42,
    clickRatePct: 19.6,
  },
  'pkg-huizhou-slow': {
    weeklyClicks: 1590,
    baseFavorites: 368,
    favoriteGrowthPct: 39,
    clickRatePct: 16.8,
  },
  'pkg-changbai-snow': {
    weeklyClicks: 1680,
    baseFavorites: 354,
    favoriteGrowthPct: 52,
    clickRatePct: 17.5,
  },
  'pkg-kanas-autumn': {
    weeklyClicks: 1750,
    baseFavorites: 392,
    favoriteGrowthPct: 48,
    clickRatePct: 17.9,
  },
  'pkg-anji-team': {
    weeklyClicks: 1320,
    baseFavorites: 274,
    favoriteGrowthPct: 31,
    clickRatePct: 14.2,
  },
  'pkg-dongji-boat': {
    weeklyClicks: 1210,
    baseFavorites: 248,
    favoriteGrowthPct: 28,
    clickRatePct: 13.5,
  },
  'pkg-hulun-grass': {
    weeklyClicks: 1140,
    baseFavorites: 236,
    favoriteGrowthPct: 24,
    clickRatePct: 12.9,
  },
  'pkg-tengger-desert': {
    weeklyClicks: 1280,
    baseFavorites: 289,
    favoriteGrowthPct: 34,
    clickRatePct: 14.8,
  },
  'pkg-nyingchi-blossom': {
    weeklyClicks: 1190,
    baseFavorites: 265,
    favoriteGrowthPct: 27,
    clickRatePct: 13.7,
  },
  'pkg-shanghai-roof': {
    weeklyClicks: 980,
    baseFavorites: 198,
    favoriteGrowthPct: 22,
    clickRatePct: 11.4,
  },
  'pkg-huizhou-family': {
    weeklyClicks: 1050,
    baseFavorites: 224,
    favoriteGrowthPct: 29,
    clickRatePct: 12.6,
  },
  'pkg-shanghai-team': {
    weeklyClicks: 890,
    baseFavorites: 176,
    favoriteGrowthPct: 19,
    clickRatePct: 10.8,
  },
};

const INITIAL_SAVED_SET = new Set(['pkg-huizhou-slow', 'pkg-moganshan-cloud']);

export function loadClickBoosts(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CLICK_BOOST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordPackageClickBoost(
  prev: Record<string, number>,
  pkgId: string
): Record<string, number> {
  const next = { ...prev, [pkgId]: (prev[pkgId] ?? 0) + 1 };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CLICK_BOOST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getPackageFavoriteCount(
  pkgId: string,
  savedPackageIds: string[]
): number {
  const base = BASE_PRODUCT_METRICS[pkgId]?.baseFavorites ?? 180;
  const initiallySaved = INITIAL_SAVED_SET.has(pkgId);
  const currentlySaved = savedPackageIds.includes(pkgId);
  const delta = (currentlySaved ? 1 : 0) - (initiallySaved ? 1 : 0);
  return Math.max(0, base + delta);
}

export function getPackageMetrics(
  pkgId: string,
  savedPackageIds: string[],
  clickBoosts: Record<string, number> = {}
): ProductMetrics & { favoriteCount: number; trendScore: number } {
  const base = BASE_PRODUCT_METRICS[pkgId] ?? {
    weeklyClicks: 900,
    baseFavorites: 180,
    favoriteGrowthPct: 20,
    clickRatePct: 11.0,
  };
  const extraClicks = clickBoosts[pkgId] ?? 0;
  const favoriteCount = getPackageFavoriteCount(pkgId, savedPackageIds);
  const weeklyClicks = base.weeklyClicks + extraClicks;
  const trendScore =
    weeklyClicks * 0.45 +
    base.favoriteGrowthPct * 24 +
    favoriteCount * 0.65;

  return {
    ...base,
    weeklyClicks,
    favoriteCount,
    trendScore,
  };
}

export interface DailyInspiration {
  seasonLabel: string;
  theme: ThemeKey;
  maxim: string;
  subNote: string;
  previewPkg: PackageItem;
  itinerarySnippets: string[];
}

const SEASONAL_INSPIRATIONS: Record<
  'spring' | 'summer' | 'autumn' | 'winter',
  Array<{
    theme: ThemeKey;
    seasonLabel: string;
    maxim: string;
    subNote: string;
  }>
> = {
  spring: [
    {
      theme: 'blossom',
      seasonLabel: '春日花信 · 季节特辑',
      maxim: '把时钟调慢半拍，让山谷花开叫醒你的清晨。',
      subNote: '今日适合循花影与山风出发，享春茶私汤与轻徒步',
    },
    {
      theme: 'forest',
      seasonLabel: '春山新绿 · 季节特辑',
      maxim: '推窗见翠微竹海，比任何待办清单都更治愈。',
      subNote: '溪谷晨雾正清，推荐山野宿集与低强度生态慢旅',
    },
  ],
  summer: [
    {
      theme: 'ocean',
      seasonLabel: '盛夏蔚蓝 · 季节特辑',
      maxim: '不必追赶日落，潮声会在黄昏准时赴约。',
      subNote: '今日海风微凉，海岛海钓与礁石晚宴正当时',
    },
    {
      theme: 'grassland',
      seasonLabel: '草原牧歌 · 季节特辑',
      maxim: '去没有天花板的地方，把呼吸交还给无垠绿野。',
      subNote: '盛夏草原水草丰美，越野穿行与星空篝火体验最佳',
    },
  ],
  autumn: [
    {
      theme: 'autumn',
      seasonLabel: '深秋鎏金 · 季节特辑',
      maxim: '秋风把山林染成金色胶片，每一帧都值得停驻。',
      subNote: '今日推荐金色白桦林与壁炉木屋，趁晨雾赴一场秋约',
    },
    {
      theme: 'heritage',
      seasonLabel: '秋韵古村 · 季节特辑',
      maxim: '在两百年的青砖黛瓦下，一盏热茶就能安放整个上午。',
      subNote: '微凉秋意最宜慢逛徽州古巷，沉浸非遗手作与私房家宴',
    },
    {
      theme: 'snow',
      seasonLabel: '初冬汤泉 · 季节特辑',
      maxim: '风越清冽，越要钻进冒着白汽的山野暖泉里。',
      subNote: '雪季序幕已启，抢先体验早鸟滑道与户外温泉',
    },
  ],
  winter: [
    {
      theme: 'snow',
      seasonLabel: '冬日雪汤 · 季节特辑',
      maxim: '零下二十度的粉雪与四十度的暖汤，是冬天最好的和解。',
      subNote: '今日主打林海雪原滑进滑出与火山温泉慢度假',
    },
    {
      theme: 'desert',
      seasonLabel: '冬日暖阳 · 季节特辑',
      maxim: '大漠落日澄澈明亮，夜晚的银河比白天更近。',
      subNote: '避开寒潮，沙海晴空观星营地正值最佳赏星季',
    },
  ],
};

export function getTodayInspiration(
  now = new Date(),
  preferredThemes: ThemeKey[] = []
): DailyInspiration {
  const month = now.getMonth() + 1;
  const season: 'spring' | 'summer' | 'autumn' | 'winter' =
    month >= 3 && month <= 5
      ? 'spring'
      : month >= 6 && month <= 8
      ? 'summer'
      : month >= 9 && month <= 11
      ? 'autumn'
      : 'winter';

  const extraByTheme: Partial<
    Record<
      ThemeKey,
      { theme: ThemeKey; seasonLabel: string; maxim: string; subNote: string }
    >
  > = {
    ocean: SEASONAL_INSPIRATIONS.summer[0],
    grassland: SEASONAL_INSPIRATIONS.summer[1],
    blossom: SEASONAL_INSPIRATIONS.spring[0],
    forest: SEASONAL_INSPIRATIONS.spring[1],
    autumn: SEASONAL_INSPIRATIONS.autumn[0],
    heritage: SEASONAL_INSPIRATIONS.autumn[1],
    snow: SEASONAL_INSPIRATIONS.winter[0],
    desert: SEASONAL_INSPIRATIONS.winter[1],
    city: {
      theme: 'city',
      seasonLabel: '都市慢行 · 灵感特辑',
      maxim: '不必远行，站在江风露台就能重新爱上这座城。',
      subNote: '今日推荐外滩江景下午茶与老洋房美术馆漫步',
    },
  };

  const seasonalPool = SEASONAL_INSPIRATIONS[season];
  const preferredItems = preferredThemes
    .map((t) => extraByTheme[t])
    .filter(
      (
        item
      ): item is {
        theme: ThemeKey;
        seasonLabel: string;
        maxim: string;
        subNote: string;
      } => Boolean(item)
    );

  const combinedPool = [...preferredItems];
  for (const item of seasonalPool) {
    if (!combinedPool.some((x) => x.theme === item.theme)) {
      combinedPool.push(item);
    }
  }

  const pool = combinedPool.length > 0 ? combinedPool : seasonalPool;
  const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
  const chosen = pool[daySeed % pool.length];

  const previewPkg =
    PACKAGES.find((p) => p.theme === chosen.theme) ?? PACKAGES[0];
  const itinerarySnippets = previewPkg.services
    .slice(0, 3)
    .map((s) => `${s.category} · ${s.title}`);

  return {
    seasonLabel: chosen.seasonLabel,
    theme: chosen.theme,
    maxim: chosen.maxim,
    subNote: chosen.subNote,
    previewPkg,
    itinerarySnippets,
  };
}

export interface PreferenceTag {
  id: string;
  label: string;
  keyword: string;
  theme?: ThemeKey;
  scene?: SceneId;
  reason: string;
}

const THEME_TAG_MAP: Record<ThemeKey, { label: string; keyword: string }> = {
  ocean: { label: '#海岛度假', keyword: '东极岛' },
  forest: { label: '#静谧山林', keyword: '莫干山' },
  heritage: { label: '#古村慢生活', keyword: '宏村' },
  grassland: { label: '#草原撒野', keyword: '呼伦贝尔' },
  snow: { label: '#滑雪泡汤', keyword: '长白山' },
  city: { label: '#城市微度假', keyword: '上海' },
  desert: { label: '#大漠观星', keyword: '腾格里' },
  blossom: { label: '#花海旅拍', keyword: '林芝' },
  autumn: { label: '#金秋秘境', keyword: '喀纳斯' },
};

const SCENE_TAG_MAP: Record<SceneId, { label: string; keyword: string }> = {
  family: { label: '#亲子乐园', keyword: '亲子' },
  team: { label: '#团建首选', keyword: '团建' },
  welfare: { label: '#福利甄选', keyword: '包' },
  private: { label: '#私家避世', keyword: '专车' },
  couple: { label: '#情侣漫旅', keyword: '两日' },
};

export function buildPreferenceTagCloud(
  browsingHistory: BrowsingHistoryEntry[],
  savedPackageIds: string[],
  bookings: BookingOrder[]
): PreferenceTag[] {
  const themeScores = new Map<ThemeKey, number>();
  const sceneScores = new Map<SceneId, number>();

  savedPackageIds.forEach((id) => {
    const pkg = PACKAGES.find((p) => p.id === id);
    if (!pkg) return;
    themeScores.set(pkg.theme, (themeScores.get(pkg.theme) ?? 0) + 4);
    pkg.scenes.forEach((sc) =>
      sceneScores.set(sc, (sceneScores.get(sc) ?? 0) + 2)
    );
  });

  bookings
    .filter((b) => b.status !== 'cancelled')
    .forEach((order) => {
      themeScores.set(order.theme, (themeScores.get(order.theme) ?? 0) + 3);
    });

  browsingHistory.forEach((entry, idx) => {
    const recencyWeight = Math.max(1, 3 - Math.floor(idx / 3));
    if (entry.theme) {
      themeScores.set(
        entry.theme,
        (themeScores.get(entry.theme) ?? 0) + recencyWeight * 2
      );
    }
    const matchedPkg = PACKAGES.find((p) => p.id === entry.id);
    matchedPkg?.scenes.forEach((sc) =>
      sceneScores.set(sc, (sceneScores.get(sc) ?? 0) + recencyWeight)
    );
  });

  const tags: PreferenceTag[] = [];
  const sortedThemes = [...themeScores.entries()].sort((a, b) => b[1] - a[1]);
  const sortedScenes = [...sceneScores.entries()].sort((a, b) => b[1] - a[1]);

  sortedThemes.slice(0, 3).forEach(([themeKey]) => {
    const meta = THEME_TAG_MAP[themeKey];
    if (!meta) return;
    tags.push({
      id: `pref-theme-${themeKey}`,
      label: meta.label,
      keyword: meta.keyword,
      theme: themeKey,
      reason: '来自您的收藏与浏览足迹',
    });
  });

  sortedScenes.slice(0, 2).forEach(([sceneId]) => {
    const meta = SCENE_TAG_MAP[sceneId];
    if (!meta) return;
    tags.push({
      id: `pref-scene-${sceneId}`,
      label: meta.label,
      keyword: meta.keyword,
      scene: sceneId,
      reason: `高频关注${SCENES.find((s) => s.id === sceneId)?.label ?? ''}`,
    });
  });

  // 补齐默认高频探索标签，确保任何初始状态都有丰富 6 个可点标签
  const defaults: PreferenceTag[] = [
    {
      id: 'pref-def-ocean',
      label: '#海岛度假',
      keyword: '东极岛',
      theme: 'ocean',
      reason: '高人气海岛主题',
    },
    {
      id: 'pref-def-forest',
      label: '#静谧山林',
      keyword: '莫干山',
      theme: 'forest',
      reason: '松弛竹海宿集',
    },
    {
      id: 'pref-def-family',
      label: '#亲子乐园',
      keyword: '亲子',
      scene: 'family',
      reason: '带娃省心一价全包',
    },
    {
      id: 'pref-def-team',
      label: '#团建首选',
      keyword: '团建',
      scene: 'team',
      reason: '包场对公结算',
    },
    {
      id: 'pref-def-heritage',
      label: '#古村慢生活',
      keyword: '宏村',
      theme: 'heritage',
      reason: '非遗文化深度游',
    },
    {
      id: 'pref-def-snow',
      label: '#温泉雪域',
      keyword: '长白山',
      theme: 'snow',
      reason: '当季热门汤泉滑雪',
    },
  ];

  for (const def of defaults) {
    if (tags.length >= 6) break;
    if (!tags.some((t) => t.label === def.label)) {
      tags.push(def);
    }
  }

  return tags.slice(0, 6);
}

export interface SavingsCalendarSlot {
  dateYmd: string;
  shortDate: string;
  weekdayLabel: string;
  estimatedPrice: number;
  marketAvgPrice: number;
  savingsAmount: number;
  isDip: boolean;
  label: string;
}

export interface SavingsAssistantReport {
  focusPkg: PackageItem;
  focusCandidates: PackageItem[];
  marketBenchmarkPrice: number;
  savingsVsMarket: number;
  savingsPct: number;
  preferenceSummary: string;
  bestDipSlot: SavingsCalendarSlot;
  calendarSlots: SavingsCalendarSlot[];
}

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export function buildTravelSavingsReport(
  savedPackageIds: string[],
  bookings: BookingOrder[],
  browsingHistory: BrowsingHistoryEntry[],
  now = new Date(),
  preferredFocusId?: string | null
): SavingsAssistantReport {
  const savedPkgs = PACKAGES.filter((p) => savedPackageIds.includes(p.id));
  const recentOrderTheme = bookings.find(
    (b) => b.status === 'active' || b.status === 'completed'
  )?.theme;
  const recentBrowseTheme = browsingHistory.find((h) => h.theme)?.theme;

  const fallbackFocus =
    PACKAGES.find((p) => p.theme === (recentBrowseTheme || recentOrderTheme)) ??
    PACKAGES[1];
  const focusCandidates = savedPkgs.length > 0 ? savedPkgs : [fallbackFocus];
  const focusPkg: PackageItem =
    (preferredFocusId
      ? focusCandidates.find((p) => p.id === preferredFocusId)
      : undefined) ?? focusCandidates[0];

  const marketBenchmarkPrice = getPackageMarketBenchmark(focusPkg);
  const savingsVsMarket = Math.max(180, marketBenchmarkPrice - focusPkg.price);
  const savingsPct = Math.round((savingsVsMarket / marketBenchmarkPrice) * 100);

  const calendarSlots: SavingsCalendarSlot[] = get14DayPackageSchedule(
    focusPkg,
    now
  ).map((slot) => ({
    dateYmd: slot.dateYmd,
    shortDate: slot.shortDate,
    weekdayLabel: slot.weekdayLabel,
    estimatedPrice: slot.estimatedPrice,
    marketAvgPrice: slot.marketAvgPrice,
    savingsAmount: slot.savingsAmount,
    isDip: slot.isDip,
    label: slot.label,
  }));

  const bestDipSlot =
    calendarSlots
      .slice()
      .sort((a, b) => a.estimatedPrice - b.estimatedPrice)[0] ?? calendarSlots[0];

  const themeName = THEME_LIBRARY[focusPkg.theme].name;
  const preferenceSummary =
    savedPkgs.length > 0
      ? `基于您关注的「${focusPkg.title}」及${themeName}风貌偏好`
      : `结合您近期的${themeName}浏览与出行偏好`;

  return {
    focusPkg,
    focusCandidates,
    marketBenchmarkPrice,
    savingsVsMarket,
    savingsPct,
    preferenceSummary,
    bestDipSlot,
    calendarSlots,
  };
}
