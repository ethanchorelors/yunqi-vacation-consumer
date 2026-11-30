import type { BookingOrder, PackageItem } from '../types/resort';

export type TripSceneIntent = 'all' | 'weekend' | 'family' | 'duo';

export function getTripSceneLabel(
  intent: TripSceneIntent,
  guests: string,
  pkg?: PackageItem
): string {
  if (intent === 'family' || /亲子|家庭|带娃/.test(guests)) return '亲子同行';
  if (intent === 'duo') return '情侣 / 闺蜜双人假期';
  if (pkg?.scenes.includes('family')) return '亲子友好';
  if (pkg?.scenes.includes('couple')) return '双人慢游';
  if (pkg?.scenes.includes('private')) return '小团出发';
  if (intent === 'weekend') return '周末短假';
  return '轻松度假';
}

export function formatLocalDate(dateYmd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd);
  if (!match) return '日期待选';
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12
  );
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
  return `${Number(match[2])}月${Number(match[3])}日 周${weekday}`;
}

export interface PackageLocalGuide {
  sceneLabel: string;
  dateLabel: string;
  serviceSummary: string;
  reason: string;
  nextStep: string;
}

export function buildPackageLocalGuide(
  pkg: PackageItem,
  dateYmd: string,
  guests: string
): PackageLocalGuide {
  const sceneLabel = getTripSceneLabel('all', guests, pkg);
  const dateLabel = formatLocalDate(dateYmd);
  const categories = Array.from(
    new Set(pkg.services.map((service) => service.category))
  );
  const serviceSummary =
    categories.length > 0 ? categories.join(' · ') : '套餐服务';
  const highlight = pkg.highlights[0] || pkg.summary;
  const reason = `已结合「${sceneLabel}」、${dateLabel}与${
    guests || '同行人数待定'
  }匹配，围绕「${highlight}」与${serviceSummary}权益串联全程节奏。`;
  const nextStep =
    /亲子|家庭|带娃/.test(guests) || pkg.scenes.includes('family')
      ? '出发前先核对儿童适用年龄、项目预约时段和雨天替代安排。'
      : pkg.scenes.includes('couple') || pkg.scenes.includes('private')
        ? '把接驳时间与预约项目对齐，再留一段自由时间，节奏会更松弛。'
        : '先确认集合地点、开始时间，以及是否有需自理或另行预约的项目。';
  return { sceneLabel, dateLabel, serviceSummary, reason, nextStep };
}

export interface ItineraryLocalGuide {
  sceneLabel: string;
  serviceSummary: string;
  nextStepTitle: string;
  nextStepTime: string;
  tips: string[];
}

export function buildItineraryLocalGuide(
  order: BookingOrder,
  pkg: PackageItem | undefined
): ItineraryLocalGuide {
  const sceneLabel = getTripSceneLabel('all', order.guests, pkg);
  const categories = pkg
    ? Array.from(new Set(pkg.services.map((service) => service.category)))
    : [];
  const serviceSummary =
    categories.length > 0 ? categories.join(' · ') : '接驳 · 入住 · 活动';
  const nextStep = order.steps.find((step) => !step.verified);
  const nextStepTitle = nextStep?.title || '查看套餐权益与出行安排';
  const nextStepTime = nextStep
    ? `${nextStep.day} ${nextStep.time} · ${nextStep.location}`
    : '当前日程节点已全部核销';
  const childFriendly =
    /亲子|家庭|儿童/.test(order.guests) || pkg?.scenes.includes('family');
  const tips = childFriendly
    ? [
        '出发前核对适用年龄、预约时段与雨天备选。',
        '把集合地点、接驳时间和孩子休息节奏放在一起确认。',
      ]
    : [
        '先对齐集合地点、接驳时间与第一项预约。',
        '把需自理或另行预约的权益提前标出来。',
      ];
  return { sceneLabel, serviceSummary, nextStepTitle, nextStepTime, tips };
}
