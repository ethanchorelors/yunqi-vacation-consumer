import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import type { PackageItem } from '../types/resort';
import type { BrowsingHistoryEntry } from './browsingHistory';
import type { UserTravelPreferences } from './userPreferences';

export interface LocalDemoItineraryDay {
  dayLabel: string;
  themeTitle: string;
  morning: string;
  afternoon: string;
  evening: string;
  stayNote: string;
}

export interface LocalDemoItineraryPlan {
  matchedPackageId: string;
  destination: string;
  planTitle: string;
  analysisSummary: string;
  estimatedBudget: string;
  highlights: string[];
  days: LocalDemoItineraryDay[];
  source: 'local-demo';
}

interface BuildLocalDemoItineraryOptions {
  browsingHistory: BrowsingHistoryEntry[];
  preferences: UserTravelPreferences;
  savedPackageIds: string[];
  request?: string;
  avoidPackageId?: string;
}

const INTENT_RULES: Array<{ pattern: RegExp; score: (pkg: PackageItem) => number }> = [
  {
    pattern: /亲子|家庭|带娃|孩子|儿童|小朋友/,
    score: (pkg) => (pkg.scenes.includes('family') ? 5 : -1),
  },
  {
    pattern: /情侣|闺蜜|双人|纪念日/,
    score: (pkg) => (pkg.scenes.includes('couple') ? 5 : -1),
  },
  {
    pattern: /团建|团队|公司|年会|同事/,
    score: (pkg) => (pkg.scenes.includes('team') ? 6 : -2),
  },
  {
    pattern: /定制|私享|小团|包团/,
    score: (pkg) => (pkg.scenes.includes('private') ? 3 : 0),
  },
  {
    pattern: /海边|海岛|看海|海钓|日落|赶海/,
    score: (pkg) => (pkg.theme === 'ocean' ? 6 : 0),
  },
  {
    pattern: /山林|森林|竹海|徒步|山谷/,
    score: (pkg) => (pkg.theme === 'forest' ? 5 : 0),
  },
  {
    pattern: /滑雪|雪景|温泉|冬天|雪域/,
    score: (pkg) => (pkg.theme === 'snow' ? 6 : 0),
  },
  {
    pattern: /草原|骑马|蒙古包/,
    score: (pkg) => (pkg.theme === 'grassland' ? 6 : 0),
  },
  {
    pattern: /古镇|徽州|古村|手作/,
    score: (pkg) => (pkg.theme === 'heritage' ? 6 : 0),
  },
  {
    pattern: /城市|屋顶|夜景|都市/,
    score: (pkg) => (pkg.theme === 'city' ? 6 : 0),
  },
];

function packageDayCount(pkg: PackageItem): number {
  const match = /(\d+)\s*天/.exec(pkg.duration);
  const count = match ? Number(match[1]) : 3;
  return Number.isFinite(count) ? Math.max(2, Math.min(4, count)) : 3;
}

function parseRequestedNightCount(request: string): number | undefined {
  const match = /(1|2|3|一|二|两|三)\s*晚/.exec(request);
  if (!match) return undefined;
  const parsed = Number(match[1]);
  if (Number.isFinite(parsed)) return parsed;
  return ({ 一: 1, 二: 2, 两: 2, 三: 3 } as const)[match[1] as '一' | '二' | '两' | '三'];
}

function describeService(service: PackageItem['services'][number] | undefined, fallback: string): string {
  if (!service) return fallback;
  const time = service.timeHint ? ` · ${service.timeHint}` : '';
  return `${service.title}${time}`;
}

export function buildLocalDemoItineraryPlan({
  browsingHistory,
  preferences,
  savedPackageIds,
  request = '',
  avoidPackageId,
}: BuildLocalDemoItineraryOptions): LocalDemoItineraryPlan {
  const normalizedRequest = request.trim();
  const requestedNights = parseRequestedNightCount(normalizedRequest);
  const historyText = browsingHistory.slice(0, 8)
    .map((item) => `${item.title} ${item.destination ?? ''}`)
    .join(' ');
  const budgetMatch = /(?:预算\s*|¥\s*|￥\s*)(\d{3,6})|\b(\d{3,6})\s*(?:元|块)/.exec(normalizedRequest);
  const budget = budgetMatch ? Number(budgetMatch[1] ?? budgetMatch[2]) : undefined;
  const savedIds = new Set(savedPackageIds);
  const recentDestinations = new Set(preferences.recentDestinations);
  const historyDestinations = new Set(
    browsingHistory.slice(0, 8).map((item) => item.destination).filter((value): value is string => Boolean(value))
  );
  const preferredThemeNames = new Set(preferences.preferredThemes);

  const ranked = PACKAGES.map((pkg) => {
    let score = 0;
    if (savedIds.has(pkg.id)) score += 3;
    if (recentDestinations.has(pkg.destination)) score += 5;
    if (historyDestinations.has(pkg.destination)) score += 7;
    if (`${normalizedRequest} ${historyText}`.includes(pkg.destination)) score += 3;
    if (preferredThemeNames.has(THEME_LIBRARY[pkg.theme].name)) score += 2;
    if (preferences.preferredScenes.some((label) => /亲子|家庭/.test(label)) && pkg.scenes.includes('family')) score += 2;
    if (preferences.preferredScenes.some((label) => /情侣|双人|闺蜜/.test(label)) && pkg.scenes.includes('couple')) score += 2;
    if (preferences.preferredScenes.some((label) => /团建|团队/.test(label)) && pkg.scenes.includes('team')) score += 2;
    for (const rule of INTENT_RULES) {
      if (rule.pattern.test(normalizedRequest)) score += rule.score(pkg);
    }
    if (budget !== undefined) score += pkg.price <= budget ? 3 : -6;
    if (requestedNights !== undefined) {
      const packageNights = packageDayCount(pkg) - 1;
      score += packageNights === requestedNights ? 14 : -8 * Math.abs(packageNights - requestedNights);
    }
    return { pkg, score };
  }).sort((a, b) =>
    b.score - a.score || b.pkg.rating - a.pkg.rating || b.pkg.reviewCount - a.pkg.reviewCount
  );

  const preferred = ranked.find(({ pkg }) => pkg.id !== avoidPackageId) ?? ranked[0];
  const pkg = preferred.pkg;
  const transport = pkg.services.filter((service) => service.category === '行');
  const stays = pkg.services.filter((service) => service.category === '住');
  const meals = pkg.services.filter((service) => service.category === '食');
  const activities = pkg.services.filter((service) => service.category === '玩');
  const dayCount = packageDayCount(pkg);
  const days = Array.from({ length: dayCount }, (_, index) => {
    const dayNumber = index + 1;
    const activity = activities[index % Math.max(activities.length, 1)];
    const meal = meals[index % Math.max(meals.length, 1)];
    const stay = stays[index % Math.max(stays.length, 1)];
    const transfer = transport[index % Math.max(transport.length, 1)];
    return {
      dayLabel: `Day ${dayNumber}`,
      themeTitle: `${pkg.destination} · ${THEME_LIBRARY[pkg.theme].name}主题`,
      morning: dayNumber === 1
        ? describeService(transfer ?? activity, '抵达后先留出休整时间')
        : describeService(activity ?? transfer, '按体力安排一段轻松体验'),
      afternoon: describeService(activity ?? meal, '自由探索目的地，节奏可自行调整'),
      evening: describeService(meal ?? stay, '晚间自由活动，按需提前预约'),
      stayNote: describeService(stay, '住宿与返程安排请以套餐详情为准'),
    };
  });

  const requestSummary = normalizedRequest
    ? `按你的需求「${normalizedRequest}」`
    : '结合近期浏览、收藏与已保存的出行偏好';
  const sceneHint = pkg.sceneTag ? `，并优先匹配${pkg.sceneTag}场景` : '';

  return {
    matchedPackageId: pkg.id,
    destination: pkg.destination,
    planTitle: `${pkg.destination} · ${pkg.duration}慢游建议`,
    analysisSummary: `${requestSummary}${sceneHint}。此方案从本机套餐与服务目录组合生成，可作为灵感预览；预算仅按套餐目录起价粗略匹配，日期、余量与服务时间需另行确认。`,
    estimatedBudget: `套餐参考 ¥${pkg.price.toLocaleString()} 起`,
    highlights: [pkg.sceneTag, ...pkg.highlights.slice(0, 2)].filter(Boolean),
    days,
    source: 'local-demo',
  };
}
