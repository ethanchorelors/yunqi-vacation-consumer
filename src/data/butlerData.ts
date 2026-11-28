import {
  BookingOrder,
  ButlerProfile,
  ButlerRequestStatus,
  ButlerServiceCategory,
  ButlerServiceRequest,
  PackageItem,
  ThemeKey,
  TravelerProfile,
} from '../types/resort';
import { PACKAGES, THEME_LIBRARY } from './resortData';
import type { BrowsingHistoryEntry } from '../utils/browsingHistory';
import type { VacationPersonaResult } from '../components/VacationPersonalityModule';

const BUTLER_REQUESTS_STORAGE_KEY = 'yunqi_butler_requests_v1';

export const BUTLER_ROSTER: ButlerProfile[] = [
  {
    id: 'butler-forest',
    name: '沈青川',
    title: '山林首席度假管家',
    station: '云栖莫干山山谷管家站',
    theme: 'forest',
    destinations: ['莫干山', '安吉', '武夷山'],
    avatarInitials: '青川',
    responseMinutes: 2,
    specialty: '亲子研学动线 · 专车盘山接驳 · 溪谷错峰引导',
    greeting: '竹林山岚起时路况多变，抵离高铁站接驳、亲子加床与山野膳食都交给我来统筹。',
    serviceYears: 7,
  },
  {
    id: 'butler-heritage',
    name: '程知墨',
    title: '在地人文首席管家',
    station: '云栖徽州月沼管家站',
    theme: 'heritage',
    destinations: ['宏村', '景德镇', '平遥', '苏州'],
    avatarInitials: '知墨',
    responseMinutes: 2,
    specialty: '古村避峰机位 · 非遗工坊预约 · 行李石板路搬运',
    greeting: '古村青石板路拖箱不便，我已为您备好行李直送与晨雾无人的摄影机位时间表。',
    serviceYears: 8,
  },
  {
    id: 'butler-ocean',
    name: '苏蔚屿',
    title: '海岛航线专属管家',
    station: '云栖东极/海岛礼宾站',
    theme: 'ocean',
    destinations: ['东极岛', '三亚', '涠洲岛', '舟山'],
    avatarInitials: '蔚屿',
    responseMinutes: 3,
    specialty: '码头 VIP 登船 · 潮汐海钓调度 · 海鲜忌口协调',
    greeting: '海风与潮汐变化我每小时都在盯，码头接驳、登船优先通道与沙滩晚宴位都会提前为您锁好。',
    serviceYears: 6,
  },
  {
    id: 'butler-snow',
    name: '林寒松',
    title: '雪域汤泉履约管家',
    station: '云栖长白山雪麓管家站',
    theme: 'snow',
    destinations: ['长白山', '阿勒泰', '亚布力'],
    avatarInitials: '寒松',
    responseMinutes: 3,
    specialty: '雪具烘干托运 · 极寒防滑专车 · 错峰私汤留位',
    greeting: '雪场归来最怕冷风与排队，您的雪具烘干寄存、热姜茶与汤泉留位都会按核销时间同步就位。',
    serviceYears: 6,
  },
  {
    id: 'butler-blossom',
    name: '白听澜',
    title: '花涧旅居生活管家',
    station: '云栖大理/花坞管家站',
    theme: 'blossom',
    destinations: ['大理', '林芝', '丽江', '婺源'],
    avatarInitials: '听澜',
    responseMinutes: 2,
    specialty: '花季私汤预约 · 环湖慢行接送 · 旅拍黄金光线提醒',
    greeting: '春风与花期不等人，每日晨光与落日时分我会帮您卡好最佳机位与茶席预约。',
    serviceYears: 5,
  },
  {
    id: 'butler-grassland',
    name: '阿勒腾',
    title: '草原星野领航管家',
    station: '云栖呼伦贝尔牧野站',
    theme: 'grassland',
    destinations: ['呼伦贝尔', '乌兰布统', '伊犁'],
    avatarInitials: '勒腾',
    responseMinutes: 3,
    specialty: '越野车队调度 · 草原篝火防风布置 · 星空观测指引',
    greeting: '草原信号有起伏，离线核销凭证与牧场越野车坐标我都已帮您备份好，随时联系。',
    serviceYears: 7,
  },
  {
    id: 'butler-city',
    name: '顾闻溪',
    title: '城市隐奢策展管家',
    station: '云栖城市艺术礼宾台',
    theme: 'city',
    destinations: ['杭州', '成都', '上海', '京都'],
    avatarInitials: '闻溪',
    responseMinutes: 2,
    specialty: '主厨餐酒留座 · 展馆免排队入场 · 延时退房协调',
    greeting: '都市微度假重在松弛感，餐位留座、私享导览与延时退房我都可先帮您跟酒店对接。',
    serviceYears: 5,
  },
  {
    id: 'butler-desert',
    name: '陆星野',
    title: '大漠绿洲探险管家',
    station: '云栖敦煌沙海补给站',
    theme: 'desert',
    destinations: ['敦煌', '中卫', '吐鲁番'],
    avatarInitials: '星野',
    responseMinutes: 4,
    specialty: '沙海冲沙护航 · 营地防沙补给 · 日落驼队时间同步',
    greeting: '大漠昼夜温差大，入营防沙装备、夜间观星热饮与驼队接驳时间我都会提前为您备妥。',
    serviceYears: 8,
  },
  {
    id: 'butler-autumn',
    name: '周清晏',
    title: '金秋秘境行旅管家',
    station: '云栖秋林湖畔管家站',
    theme: 'autumn',
    destinations: ['喀纳斯', '九寨沟', '腾冲'],
    avatarInitials: '清晏',
    responseMinutes: 3,
    specialty: '晨雾观景接驳 · 木屋暖气预开 · 秋林徒步补给',
    greeting: '清晨木屋周边微凉，我已登记提前开启地暖与晨雾观景台接驳发车提醒。',
    serviceYears: 6,
  },
];

export const BUTLER_QUICK_SERVICES: Array<{
  category: ButlerServiceCategory;
  label: string;
  shortDesc: string;
  defaultTitle: string;
  defaultNote: string;
}> = [
  {
    category: 'shuttle',
    label: '礼宾专车接驳',
    shortDesc: '高铁/机场接站 · 景点短驳车',
    defaultTitle: '预约专车接驳',
    defaultNote: '请提前安排礼宾专车接站，并同步司机车牌与上车点。',
  },
  {
    category: 'luggage',
    label: '轻装行李直送',
    shortDesc: '站台交接 · 退房寄送下榻处',
    defaultTitle: '大件行李专人直送',
    defaultNote: '希望办理大件行李专人交接直送酒店/民宿，方便轻装游玩。',
  },
  {
    category: 'dining',
    label: '膳食忌口同步',
    shortDesc: '过敏源 · 儿童餐 · 低糖少辣',
    defaultTitle: '同步用餐忌口与特殊餐标',
    defaultNote: '请协助提前通知餐厅预留适配餐食，避免现场等待。',
  },
  {
    category: 'photo',
    label: '错峰机位攻略',
    shortDesc: '避开人流 · 光影时段建议',
    defaultTitle: '获取今日错峰动线与机位指引',
    defaultNote: '请帮我规划避开人流的游览顺序和推荐拍照时段。',
  },
  {
    category: 'special',
    label: '房型/纪念布置',
    shortDesc: '加床护栏 · 静音房 · 仪式感',
    defaultTitle: '房型偏好与特别布置需求',
    defaultNote: '希望能优先安排安静朝向房间，并备好同行所需洗护与加床用品。',
  },
  {
    category: 'consult',
    label: '行前/履约咨询',
    shortDesc: '核销顺延 · 天气备选 · 同伴入园',
    defaultTitle: '咨询行程细节与履约安排',
    defaultNote: '想确认当前行程节点核销时间与弹性调整预案。',
  },
];

export const BUTLER_STATUS_META: Record<
  ButlerRequestStatus,
  {
    label: string;
    badgeClass: string;
    nextStatus?: ButlerRequestStatus;
    nextActionLabel?: string;
  }
> = {
  accepted: {
    label: '管家已接单',
    badgeClass: 'text-[var(--pri-d)] dark:text-[var(--pri)]',
    nextStatus: 'in_progress',
    nextActionLabel: '查看调度进展',
  },
  in_progress: {
    label: '正在安排调度',
    badgeClass: 'text-amber-700 dark:text-amber-300',
    nextStatus: 'ready',
    nextActionLabel: '更新为已就绪',
  },
  ready: {
    label: '已安排妥当',
    badgeClass: 'text-emerald-700 dark:text-emerald-400',
    nextStatus: 'completed',
    nextActionLabel: '确认已享服务',
  },
  completed: {
    label: '服务已完成',
    badgeClass: 'text-[var(--tx3)]',
  },
  cancelled: {
    label: '已撤回请求',
    badgeClass: 'text-[var(--tx3)]',
  },
};

const DESTINATION_PROACTIVE_GUIDE: Record<
  string,
  { transitTip: string; seasonalOffer: string }
> = {
  莫干山: {
    transitTip:
      '德清高铁站至莫干山盘山段早晚多竹雾，建议优先乘驻地「绿色通道直通摆渡车」并错开 10:00-11:30 进山高峰',
    seasonalOffer:
      '赠送竹海私汤错峰时段留位 + 德清站专车接驳限时 88 折礼遇',
  },
  东极岛: {
    transitTip:
      '朱家尖蜈蚣峙码头早班客船风浪较小且登船口优先通行，建议提前 25 分钟由管家领队核验登船',
    seasonalOffer:
      '加赠东海海钓护具包 + 礁石日落晚宴免排队优先靠海席位',
  },
  宏村: {
    transitTip:
      '黄山北站换乘景区快线直达南湖入口后，青石板路拖箱不便，可交由驻地礼宾车队直送木楼厢房',
    seasonalOffer:
      '附赠清晨 07:00 月沼无人时段人文跟拍指引 + 非遗徽墨描金席位保留',
  },
  长白山: {
    transitTip:
      '长白山机场或高铁站出站后建议选乘配雪地胎的四驱防滑专车，避开傍晚冰雪路段拥堵',
    seasonalOffer:
      '含雪具烘干托运优先服务 + 聚龙火山雪地汤泉夜场暖姜茶留位',
  },
  呼伦贝尔: {
    transitTip:
      '海拉尔出城进入草原腹地部分路段信号薄弱，硬派越野领航车已离线缓存牧场坐标与核销凭证',
    seasonalOffer:
      '加赠日落牧场骑行延长 30 分钟 + 星空篝火防风围炉热奶茶',
  },
  上海: {
    transitTip:
      '建议避开晚高峰跨江地面道路，优先乘坐地铁 2/10 号线至南京东路步行至外滩设计露台，轻装更从容',
    seasonalOffer:
      '尊享次日 15:00 延迟退房 + 主厨露台餐酒优先景观位',
  },
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function parseOrderTimestamp(order: BookingOrder): number {
  const candidate =
    order.paidAt ?? order.lifecycle?.createdAt ?? order.lifecycle?.enteredAt ?? order.checkInDate;
  if (!candidate) return Date.now();
  const ts = new Date(candidate).getTime();
  return Number.isNaN(ts) ? Date.now() : ts;
}

function normalizeBrowsingEntries(
  entries?: Array<
    Partial<BrowsingHistoryEntry> & {
      destination?: string;
      title?: string;
      kind?: string;
    }
  >
): Array<{
  id: string;
  destination?: string;
  theme?: ThemeKey;
  sceneTag?: string;
  title?: string;
  dwellMs: number;
  viewCount: number;
  viewedAt: number;
}> {
  if (!Array.isArray(entries)) return [];
  const now = Date.now();
  return entries.map((item, idx) => ({
    id: item.id ?? `hist-${idx}`,
    destination: item.destination,
    theme: item.theme,
    sceneTag: item.sceneTag,
    title: item.title,
    dwellMs: typeof item.dwellMs === 'number' ? item.dwellMs : 12000,
    viewCount: typeof item.viewCount === 'number' ? item.viewCount : 1,
    viewedAt:
      typeof item.viewedAt === 'number' ? item.viewedAt : now - idx * 3600 * 1000,
  }));
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export interface ButlerWeightedMatchResult {
  recommendedPackage: PackageItem;
  matchScore: number;
  dominantDestination: string;
  dominantTheme: ThemeKey;
  topDwellDestination?: string;
  topRecentOrderDestination?: string;
  recent30dOrderCountByDest: Record<string, number>;
  bespokeCopy: string;
}

export function scoreButlerRecommendations(params: {
  bookings?: BookingOrder[];
  browsingHistory?: Array<
    Partial<BrowsingHistoryEntry> & {
      destination?: string;
      title?: string;
      kind?: string;
    }
  >;
  currentDestination?: string;
  currentTheme?: ThemeKey;
  currentSceneTag?: string;
  excludePackageId?: string;
  vacationPersona?: VacationPersonaResult | null;
  userText?: string;
  category?: ButlerServiceCategory;
  butler?: ButlerProfile;
}): ButlerWeightedMatchResult {
  const {
    bookings = [],
    browsingHistory = [],
    currentDestination,
    currentTheme,
    currentSceneTag,
    excludePackageId,
    vacationPersona = null,
    userText = '',
    category = 'consult',
    butler = BUTLER_ROSTER[0],
  } = params;

  const now = Date.now();
  const normalizedHistory = normalizeBrowsingEntries(browsingHistory);

  // 1. 最近 30 天订单目的地与主题频次（未过期/近期订单额外加权）
  const recent30dOrderCountByDest: Record<string, number> = {};
  const recent30dOrderCountByTheme: Partial<Record<ThemeKey, number>> = {};

  for (const ord of bookings) {
    if (ord.status === 'cancelled') continue;
    const ts = parseOrderTimestamp(ord);
    const isWithin30d =
      Math.abs(now - ts) <= THIRTY_DAYS_MS || ord.status === 'active';
    const weight = isWithin30d ? 1 : 0.35;
    recent30dOrderCountByDest[ord.destination] =
      (recent30dOrderCountByDest[ord.destination] ?? 0) + weight;
    recent30dOrderCountByTheme[ord.theme] =
      (recent30dOrderCountByTheme[ord.theme] ?? 0) + weight;
  }

  const topRecentOrderDestination = Object.entries(recent30dOrderCountByDest).sort(
    (a, b) => b[1] - a[1]
  )[0]?.[0];

  // 2. 浏览时长（dwellMs）+ 浏览频次（viewCount）+ 时间衰减评分
  const browseDestWeight: Record<string, number> = {};
  const browseThemeWeight: Partial<Record<ThemeKey, number>> = {};
  const browsePkgWeight: Record<string, number> = {};

  normalizedHistory.forEach((h, idx) => {
    const ageHours = Math.max(0, (now - h.viewedAt) / (1000 * 3600));
    const recencyFactor = Math.max(0.35, Math.pow(0.92, Math.min(idx + ageHours / 12, 16)));
    const dwellSeconds = Math.min(Math.max(h.dwellMs / 1000, 4), 240);
    const dwellScore = (6 + dwellSeconds * 0.48 + (h.viewCount - 1) * 5) * recencyFactor;

    if (h.destination) {
      browseDestWeight[h.destination] =
        (browseDestWeight[h.destination] ?? 0) + dwellScore;
    }
    if (h.theme) {
      browseThemeWeight[h.theme] =
        (browseThemeWeight[h.theme] ?? 0) + dwellScore * 0.75;
    }
    if (h.id) {
      browsePkgWeight[h.id] = (browsePkgWeight[h.id] ?? 0) + dwellScore;
    }
  });

  const topDwellDestination = Object.entries(browseDestWeight).sort(
    (a, b) => b[1] - a[1]
  )[0]?.[0];

  // 3. 综合套餐多维加权评分
  const personaTokens = [
    vacationPersona?.personaName ?? '',
    vacationPersona?.personaTag ?? '',
    ...(vacationPersona?.personaSubTags ?? []),
  ]
    .join(' ')
    .toLowerCase();

  const scored = PACKAGES.map((pkg) => {
    let score = pkg.rating * 4 + (pkg.isFeatured ? 5 : 0);

    // 浏览时长与停留权重
    const pkgDwellBoost = browsePkgWeight[pkg.id] ?? 0;
    const destDwellBoost = browseDestWeight[pkg.destination] ?? 0;
    const themeDwellBoost = browseThemeWeight[pkg.theme] ?? 0;
    score += pkgDwellBoost * 0.65 + destDwellBoost * 0.9 + themeDwellBoost * 0.55;

    // 最近 30 天订单目的地与主题频次权重
    const orderDestFreq = recent30dOrderCountByDest[pkg.destination] ?? 0;
    const orderThemeFreq = recent30dOrderCountByTheme[pkg.theme] ?? 0;
    score += orderDestFreq * 22 + orderThemeFreq * 11;

    // 当前目的地/主题/场景标签权重
    if (currentDestination && pkg.destination === currentDestination) {
      score += 24;
    }
    if (currentTheme && pkg.theme === currentTheme) {
      score += 15;
    }
    if (
      currentSceneTag &&
      (pkg.sceneTag.includes(currentSceneTag) ||
        currentSceneTag.includes(pkg.sceneTag))
    ) {
      score += 10;
    }

    // 度假人格画像匹配度
    if (vacationPersona) {
      if (pkg.theme === vacationPersona.idealTheme) {
        score += 24;
      }
      const personaRec = vacationPersona.recommendations?.find(
        (r) => r.packageId === pkg.id
      );
      if (personaRec) {
        score += Math.max(12, Math.round((personaRec.matchScore - 70) * 0.65));
      }
      const haystack = `${pkg.title} ${pkg.subtitle ?? ''} ${pkg.sceneTag} ${pkg.highlights.join(' ')}`.toLowerCase();
      if (
        (vacationPersona.personaSubTags ?? []).some((tag) =>
          haystack.includes(tag.slice(0, 2).toLowerCase())
        )
      ) {
        score += 9;
      }
    }

    // 用户输入文本语义直连
    const qLower = userText.toLowerCase();
    if (qLower.includes(pkg.destination.toLowerCase())) score += 28;
    if (qLower.includes(pkg.sceneTag.toLowerCase())) score += 12;

    // 避免反复推荐当前正在查看或已下单的同一套产品（仅小幅降权，若无更优仍可返回）
    if (excludePackageId && pkg.id === excludePackageId) {
      score -= 14;
    }

    return { pkg, score };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0] ?? { pkg: PACKAGES[0], score: 86 };
  const normalizedMatchScore = Math.min(
    99,
    Math.max(82, Math.round(76 + Math.min(best.score, 120) * 0.19))
  );

  const dominantDestination =
    topDwellDestination ??
    currentDestination ??
    topRecentOrderDestination ??
    best.pkg.destination;
  const dominantTheme =
    vacationPersona?.idealTheme ?? currentTheme ?? best.pkg.theme;

  // 4. 生成唯一的、贴合度假人格画像的「为您量身定制」差异化文案
  const guide = DESTINATION_PROACTIVE_GUIDE[best.pkg.destination] ?? {
    transitTip: `提前 25 分钟由${butler.station}礼宾专车接驳可避开客流峰值`,
    seasonalOffer: `享专属接驳协调与当季限时 88 折权益礼遇`,
  };
  const themeLabel = THEME_LIBRARY[best.pkg.theme]?.name ?? '山野';
  const personaName = vacationPersona?.personaName ?? '松弛慢旅探索者';
  const personaTrait =
    vacationPersona?.personaSubTags?.slice(0, 2).join(' · ') ||
    (personaTokens.includes('松弛') ? '慢节奏沉浸' : '深度在地松弛感');

  const seedNum = stableHash(
    `${butler.id}|${category}|${best.pkg.id}|${personaName}|${userText.trim()}`
  );
  const openingStyles = [
    `为您量身定制（契合您的「${personaName}」${personaTrait}度假格调）`,
    `为您量身定制（基于您「${personaName}」的审美偏爱与近期心仪足迹）`,
    `为您量身定制（贴合「${personaName}」不赶路、重体验的${themeLabel}频率）`,
  ];
  const reasonClauses: string[] = [];
  if (topDwellDestination && (browseDestWeight[topDwellDestination] ?? 0) > 12) {
    reasonClauses.push(`看得出您在「${topDwellDestination}」页面驻足良久`);
  }
  if (
    topRecentOrderDestination &&
    (recent30dOrderCountByDest[topRecentOrderDestination] ?? 0) >= 1
  ) {
    reasonClauses.push(`结合您近 30 天偏爱「${topRecentOrderDestination}」的出行惯性`);
  }
  if (currentDestination && currentDestination !== topDwellDestination) {
    reasonClauses.push(`呼应您当下关注的「${currentDestination}」${themeLabel}氛围`);
  }
  if (reasonClauses.length === 0) {
    reasonClauses.push(`依据您当前的${themeLabel}度假气质与行程节奏`);
  }

  const opening = openingStyles[seedNum % openingStyles.length];
  const bespokeCopy = `【${opening}】：${reasonClauses.join('，')}，为您优先匹配匹配度 ${normalizedMatchScore}% 的《${best.pkg.title}》（${best.pkg.destination} · ¥${best.pkg.price}${best.pkg.unit}）。${guide.transitTip}，并${guide.seasonalOffer}。`;

  return {
    recommendedPackage: best.pkg,
    matchScore: normalizedMatchScore,
    dominantDestination,
    dominantTheme,
    topDwellDestination,
    topRecentOrderDestination,
    recent30dOrderCountByDest,
    bespokeCopy,
  };
}

export function resolveButlerForContext(options: {
  order?: BookingOrder | null;
  pkg?: PackageItem | null;
  destination?: string;
  theme?: ThemeKey;
  bookings?: BookingOrder[];
  browsingHistory?: Array<
    Partial<BrowsingHistoryEntry> & {
      destination?: string;
      title?: string;
      kind?: string;
    }
  >;
  vacationPersona?: VacationPersonaResult | null;
}): ButlerProfile {
  const dest =
    options.order?.destination ?? options.pkg?.destination ?? options.destination;
  const theme = options.order?.theme ?? options.pkg?.theme ?? options.theme;

  if (dest) {
    const byDest = BUTLER_ROSTER.find((b) =>
      b.destinations.some((d) => dest.includes(d) || d.includes(dest))
    );
    if (byDest) return byDest;
  }
  if (theme) {
    const byTheme = BUTLER_ROSTER.find((b) => b.theme === theme);
    if (byTheme) return byTheme;
  }

  if (
    (options.bookings && options.bookings.length > 0) ||
    (options.browsingHistory && options.browsingHistory.length > 0) ||
    options.vacationPersona
  ) {
    const match = scoreButlerRecommendations({
      bookings: options.bookings,
      browsingHistory: options.browsingHistory,
      currentDestination: dest,
      currentTheme: theme,
      vacationPersona: options.vacationPersona,
    });
    const byWeightedDest = BUTLER_ROSTER.find((b) =>
      b.destinations.some(
        (d) =>
          match.dominantDestination.includes(d) ||
          d.includes(match.dominantDestination)
      )
    );
    if (byWeightedDest) return byWeightedDest;

    const byWeightedTheme = BUTLER_ROSTER.find(
      (b) => b.theme === match.dominantTheme
    );
    if (byWeightedTheme) return byWeightedTheme;
  }

  return BUTLER_ROSTER[0];
}

export function buildSmartButlerReply(params: {
  butler: ButlerProfile;
  category: ButlerServiceCategory;
  userText: string;
  order?: BookingOrder | null;
  pkg?: PackageItem | null;
  travelers?: TravelerProfile[];
  bookings?: BookingOrder[];
  browsingHistory?: Array<
    Partial<BrowsingHistoryEntry> & {
      destination?: string;
      title?: string;
      kind?: string;
    }
  >;
  vacationPersona?: VacationPersonaResult | null;
  currentTheme?: ThemeKey;
}): {
  replyText: string;
  dispatchSummary: string;
  scheduledTime?: string;
  recommendedPackage: PackageItem;
  bespokeCopy: string;
  matchScore: number;
} {
  const {
    butler,
    category,
    userText,
    order,
    pkg,
    travelers = [],
    bookings = [],
    browsingHistory = [],
    vacationPersona = null,
    currentTheme,
  } = params;
  const dest = order?.destination ?? pkg?.destination ?? butler.destinations[0];
  const nextStep = order?.steps.find((s) => !s.verified) ?? order?.steps[0];
  const travelerNeeds = travelers
    .map((t) => (t.dietaryOrNeed ? `${t.name}（${t.dietaryOrNeed}）` : ''))
    .filter(Boolean);
  const needsNote =
    travelerNeeds.length > 0
      ? `已同步您的出行人偏好（${travelerNeeds.slice(0, 2).join('、')}）。`
      : '';

  const weighted = scoreButlerRecommendations({
    bookings,
    browsingHistory,
    currentDestination: dest,
    currentTheme: order?.theme ?? pkg?.theme ?? currentTheme ?? butler.theme,
    currentSceneTag: pkg?.sceneTag,
    excludePackageId: order?.packageId ?? pkg?.id,
    vacationPersona,
    userText,
    category,
    butler,
  });

  const proactiveGuide =
    DESTINATION_PROACTIVE_GUIDE[weighted.recommendedPackage.destination] ??
    DESTINATION_PROACTIVE_GUIDE[dest];

  const hasHistoryOrPersonaSignals =
    browsingHistory.length > 0 ||
    bookings.length > 0 ||
    Boolean(vacationPersona);
  const shouldIncludeProactiveBlock =
    hasHistoryOrPersonaSignals ||
    category === 'consult' ||
    userText.includes('推荐') ||
    userText.includes('套餐');

  const proactiveBlock = shouldIncludeProactiveBlock
    ? `\n${weighted.bespokeCopy}`
    : '';

  switch (category) {
    case 'shuttle': {
      const targetLoc = nextStep?.location ?? `${dest}核心入住点`;
      const timeSlot = nextStep
        ? `${nextStep.day} ${nextStep.time} 前 20 分钟`
        : '抵达前 30 分钟';
      const transitHint = proactiveGuide
        ? `（交通贴士：${proactiveGuide.transitTip}）`
        : '';
      return {
        replyText: `收到！我是驻地管家${butler.name}。已为您登记${dest}礼宾专车接驳，车队将于 ${timeSlot} 在指定出口等候，直达「${targetLoc}」${transitHint}。车牌与司机联系方式将在出发前 1 小时推送至消息中心。${needsNote}${proactiveBlock}`,
        dispatchSummary: `${timeSlot} 专车接驳 · 目的地 ${targetLoc}`,
        scheduledTime: timeSlot,
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
    case 'luggage': {
      const merchant = nextStep?.merchant ?? `${dest}合作别院礼宾台`;
      return {
        replyText: `好的，${butler.name}已为您创建「轻装行李直送」工单。工作人员将在您核销首站或抵站时核对行李牌，直接送往「${merchant}」客房/前台妥善保管，您无需拖箱逛景点。${needsNote}${proactiveBlock}`,
        dispatchSummary: `行李直达「${merchant}」`,
        scheduledTime: nextStep ? `${nextStep.day} ${nextStep.time}` : '抵达当日',
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
    case 'dining': {
      const diningStep =
        order?.steps.find(
          (s) =>
            s.title.includes('宴') ||
            s.title.includes('餐') ||
            s.title.includes('茶')
        ) ?? nextStep;
      const merchantName = diningStep?.merchant ?? `${dest}合作私厨餐厅`;
      return {
        replyText: `已将您的膳食需求「${userText.slice(0, 36)}」同步至「${merchantName}」主厨台。${needsNote || '已备注提前备餐并为您预留靠窗/安静席位。'}到店出示一码通核销即可优先入座。${proactiveBlock}`,
        dispatchSummary: `餐食备注已同步「${merchantName}」`,
        scheduledTime: diningStep
          ? `${diningStep.day} ${diningStep.time}`
          : '用餐时段',
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
    case 'photo': {
      return {
        replyText: `没问题！${butler.name}帮您梳理了${dest}今日错峰动线：建议在 07:30–09:00 或 16:30–17:45 前往核心观景点，光线柔和且人流最少。如需更换当前核销节点时段，可随时点开节点抽屉微调时间或由我协助协调。${proactiveBlock}`,
        dispatchSummary: `${dest}错峰动线与黄金机位指引已发送`,
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
    case 'special': {
      return {
        replyText: `已收到您的特别安排需求！${needsNote}我已联系${dest}住宿管家预留相应房态与用品配置，并在您入住前完成房间复检与布置确认。${proactiveBlock}`,
        dispatchSummary: `房型偏好与特别布置已协调确认`,
        scheduledTime: order?.checkInDate ?? '入住当日',
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
    case 'consult':
    default: {
      const pkgLabel = order?.packageTitle ?? pkg?.title ?? `${dest}度假行程`;
      const leadSentence =
        userText.trim().length > 0
          ? `您好，我是${butler.name}（${butler.station}）。关于「${pkgLabel}」的咨询「${userText.slice(0, 36)}」我已收到：目前一码通支持分商户依次核销、未核销随时弹性改期，若遇天气变化也可由我联动商家免费顺延室内替代方案。`
          : `您好，我是${butler.name}（${butler.station}）。已结合您的近期偏好完成行程与套餐匹配，全程支持一码通分商户依次核销与天气联动备用预案。`;
      return {
        replyText: `${leadSentence}${proactiveBlock}\n还有任何细节随时留言给我。`,
        dispatchSummary: `管家 ${butler.name} · 匹配推荐《${weighted.recommendedPackage.title}》(${weighted.matchScore}%)`,
        recommendedPackage: weighted.recommendedPackage,
        bespokeCopy: weighted.bespokeCopy,
        matchScore: weighted.matchScore,
      };
    }
  }
}

export function buildSeedButlerRequests(
  bookings: BookingOrder[]
): ButlerServiceRequest[] {
  const activeOrder =
    bookings.find((b) => b.status === 'active' && b.steps.some((s) => !s.verified)) ??
    bookings.find((b) => b.status === 'active');

  if (!activeOrder) return [];

  const butler = resolveButlerForContext({ order: activeOrder });
  const nextStep =
    activeOrder.steps.find((s) => !s.verified) ?? activeOrder.steps[0];
  const now = Date.now();

  return [
    {
      id: `btl-seed-${activeOrder.id}`,
      butlerId: butler.id,
      butlerName: butler.name,
      orderId: activeOrder.id,
      packageId: activeOrder.packageId,
      packageTitle: activeOrder.packageTitle,
      destination: activeOrder.destination,
      stepId: nextStep?.id,
      stepTitle: nextStep?.title,
      category: 'shuttle',
      title: `行前接驳与同行偏好确认`,
      note: `已自动关联「${activeOrder.packageTitle}」(${activeOrder.checkInDate})，确认抵站接驳与出行人房型偏好。`,
      status: 'in_progress',
      scheduledTime: nextStep ? `${nextStep.day} ${nextStep.time}` : activeOrder.checkInDate,
      dispatchSummary: `${butler.station}已指派礼宾车队待命`,
      createdAt: new Date(now - 35 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 12 * 60 * 1000).toISOString(),
      messages: [
        {
          id: 'bm-seed-1',
          sender: 'butler',
          text: `您好！我是您「${activeOrder.packageTitle}」的驻地专属管家${butler.name}。已看到您预订了 ${activeOrder.checkInDate} 出行（${activeOrder.guests}），${butler.greeting}`,
          createdAt: new Date(now - 35 * 60 * 1000).toISOString(),
          tag: '驻地值守',
        },
        {
          id: 'bm-seed-2',
          sender: 'butler',
          text: nextStep
            ? `下一站「${nextStep.title}」位于${nextStep.location}，如需要专车接驳、行李直送或膳食忌口备注，点下方快捷服务即可一键安排。`
            : `您的接驳专车与商家履约通道已就绪，如有额外需求可随时在此联系我。`,
          createdAt: new Date(now - 12 * 60 * 1000).toISOString(),
          tag: '行前筹备中',
        },
      ],
    },
  ];
}

export function loadInitialButlerRequests(
  bookings: BookingOrder[]
): ButlerServiceRequest[] {
  if (typeof window === 'undefined') return buildSeedButlerRequests(bookings);
  try {
    const raw = window.localStorage.getItem(BUTLER_REQUESTS_STORAGE_KEY);
    if (!raw) return buildSeedButlerRequests(bookings);
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ButlerServiceRequest[]).slice(0, 30)
      : buildSeedButlerRequests(bookings);
  } catch {
    return buildSeedButlerRequests(bookings);
  }
}

export function saveButlerRequests(list: ButlerServiceRequest[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      BUTLER_REQUESTS_STORAGE_KEY,
      JSON.stringify(list.slice(0, 30))
    );
  } catch {
    // ignore storage quota errors
  }
}
