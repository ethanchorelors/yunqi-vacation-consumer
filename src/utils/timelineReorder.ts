import { BookingOrder, ItineraryStep, ThemeKey } from '../types/resort';
import { DateRange, getStepDayOffset, getStepSchedule } from './itineraryHelpers';

export interface TimelineNodeItem {
  uid: string;
  orderId: string;
  orderTitle: string;
  orderTheme: ThemeKey;
  stepId: string;
  stepTitle: string;
  merchant: string;
  dateYmd: string;
  originalTime: string;
  originalMinutes: number;
  verified: boolean;
  stepIndex: number;
}

export interface TimelineConflictPair {
  dateYmd: string;
  nodeA: TimelineNodeItem;
  nodeB: TimelineNodeItem;
  gapMinutes: number;
}

export interface SelectedRangeConflictReport {
  hasConflict: boolean;
  conflictDates: string[];
  primaryConflictDate: string | null;
  conflictPairs: TimelineConflictPair[];
  conflictNodeUids: string[];
  nodesByDate: Record<string, TimelineNodeItem[]>;
}

export const CONFLICT_THRESHOLD_MINUTES = 60;
export const PREFERRED_GAP_MINUTES = 90;

export function hasExplicitClockTime(timeStr: string): boolean {
  return /(\d{1,2}):(\d{2})/.test(timeStr);
}

export function parseClockToMinutes(timeStr: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return null;
  const hh = Math.min(23, Math.max(0, Number(m[1])));
  const mm = Math.min(59, Math.max(0, Number(m[2])));
  return hh * 60 + mm;
}

export function formatMinutesToClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function findPairsInConflict<
  T extends { uid: string; verified: boolean; minutes: number }
>(items: T[], thresholdMinutes = CONFLICT_THRESHOLD_MINUTES): Array<{ a: T; b: T; gapMinutes: number }> {
  const pairs: Array<{ a: T; b: T; gapMinutes: number }> = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      if (a.verified && b.verified) continue;
      const gapMinutes = Math.abs(a.minutes - b.minutes);
      if (gapMinutes <= thresholdMinutes) {
        pairs.push({ a, b, gapMinutes });
      }
    }
  }
  return pairs;
}

export function analyzeSelectedRangeConflicts(
  orders: BookingOrder[],
  range: DateRange | null
): SelectedRangeConflictReport {
  if (!range) {
    return {
      hasConflict: false,
      conflictDates: [],
      primaryConflictDate: null,
      conflictPairs: [],
      conflictNodeUids: [],
      nodesByDate: {},
    };
  }

  const nodesByDate: Record<string, TimelineNodeItem[]> = {};

  orders.forEach((order) => {
    // 本地演示时间仅用于预览，不应推断为真实行程冲突。
    if (
      order.status === 'cancelled' ||
      order.status === 'refunded' ||
      order.isDemoOrder
    ) {
      return;
    }
    order.steps.forEach((step, stepIndex) => {
      if (!hasExplicitClockTime(step.time)) return;
      const sch = getStepSchedule(order, step);
      if (!sch) return;
      if (sch.dateYmd < range.start || sch.dateYmd > range.end) return;
      const minutes = parseClockToMinutes(sch.timeStr);
      if (minutes === null) return;

      const item: TimelineNodeItem = {
        uid: `${order.id}:${step.id}`,
        orderId: order.id,
        orderTitle: order.packageTitle,
        orderTheme: order.theme,
        stepId: step.id,
        stepTitle: step.title,
        merchant: step.merchant,
        dateYmd: sch.dateYmd,
        originalTime: sch.timeStr,
        originalMinutes: minutes,
        verified: step.verified,
        stepIndex,
      };
      if (!nodesByDate[sch.dateYmd]) {
        nodesByDate[sch.dateYmd] = [];
      }
      nodesByDate[sch.dateYmd].push(item);
    });
  });

  const conflictDates: string[] = [];
  const conflictPairs: TimelineConflictPair[] = [];
  const conflictUidSet = new Set<string>();

  Object.keys(nodesByDate)
    .sort()
    .forEach((ymd) => {
      const dayNodes = nodesByDate[ymd].sort(
        (a, b) => a.originalMinutes - b.originalMinutes || a.stepIndex - b.stepIndex
      );
      if (dayNodes.length < 2) return;

      const rawPairs = findPairsInConflict(
        dayNodes.map((n) => ({
          uid: n.uid,
          verified: n.verified,
          minutes: n.originalMinutes,
          node: n,
        }))
      );

      if (rawPairs.length > 0) {
        conflictDates.push(ymd);
        rawPairs.forEach(({ a, b, gapMinutes }) => {
          conflictUidSet.add(a.uid);
          conflictUidSet.add(b.uid);
          conflictPairs.push({
            dateYmd: ymd,
            nodeA: a.node,
            nodeB: b.node,
            gapMinutes,
          });
        });
      }
    });

  return {
    hasConflict: conflictPairs.length > 0,
    conflictDates,
    primaryConflictDate: conflictDates[0] ?? null,
    conflictPairs,
    conflictNodeUids: Array.from(conflictUidSet),
    nodesByDate,
  };
}

/**
 * 为单日内的节点计算错峰重排建议时间（已核销节点固定时间不变，其余节点优先保留原时段或向后错峰间隔 >= 90 分钟）
 */
export function computeSuggestedMinutesMap(
  nodes: TimelineNodeItem[],
  preferredGap = PREFERRED_GAP_MINUTES
): Record<string, number> {
  const result: Record<string, number> = {};
  const occupied: number[] = [];

  // 已核销节点作为固定锚点
  nodes.forEach((n) => {
    if (n.verified) {
      result[n.uid] = n.originalMinutes;
      occupied.push(n.originalMinutes);
    }
  });

  const unverified = nodes
    .filter((n) => !n.verified)
    .sort((a, b) => a.originalMinutes - b.originalMinutes || a.stepIndex - b.stepIndex);

  const isSlotClear = (candidate: number, gap: number) =>
    occupied.every((used) => Math.abs(used - candidate) >= gap);

  const minAllowed = 7 * 60 + 30;
  const maxAllowed = 22 * 60 + 30;

  unverified.forEach((node) => {
    const gapsToTry = [preferredGap, 75, 65];
    let chosen: number | null = null;

    for (const gap of gapsToTry) {
      if (isSlotClear(node.originalMinutes, gap)) {
        chosen = node.originalMinutes;
        break;
      }

      const startForward = Math.ceil(node.originalMinutes / 30) * 30;
      for (let t = startForward; t <= maxAllowed; t += 30) {
        if (isSlotClear(t, gap)) {
          chosen = t;
          break;
        }
      }
      if (chosen !== null) break;

      const startBackward = Math.floor(node.originalMinutes / 30) * 30;
      for (let t = startBackward; t >= minAllowed; t -= 30) {
        if (isSlotClear(t, gap)) {
          chosen = t;
          break;
        }
      }
      if (chosen !== null) break;
    }

    const finalMinutes = chosen ?? node.originalMinutes;
    result[node.uid] = finalMinutes;
    occupied.push(finalMinutes);
  });

  return result;
}

/**
 * 将同日重排后的时间映射应用到订单步骤，并按天次与时刻重新排序同单节点
 */
export function buildReorderedOrderSteps(
  order: BookingOrder,
  updatedTimeByStepId: Map<string, string>
): ItineraryStep[] {
  const indexMap = new Map<string, number>();
  order.steps.forEach((s, idx) => indexMap.set(s.id, idx));

  const nextSteps = order.steps.map((step) => {
    const nextTime = updatedTimeByStepId.get(step.id);
    if (!nextTime) return step;
    return { ...step, time: nextTime };
  });

  return [...nextSteps].sort((a, b) => {
    const dayDiff = getStepDayOffset(a.day) - getStepDayOffset(b.day);
    if (dayDiff !== 0) return dayDiff;
    const minA = parseClockToMinutes(a.time);
    const minB = parseClockToMinutes(b.time);
    if (minA !== null && minB !== null && minA !== minB) {
      return minA - minB;
    }
    return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0);
  });
}
