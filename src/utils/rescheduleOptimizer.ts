import { BookingOrder, ItineraryStep } from '../types/resort';

export interface OptimalReschedulePlan {
  date: string;
  time: string;
  estimatedOverheadMinutes: number;
  gapDescription: string;
  reason: string;
}

function addDaysYmd(ymd: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function getOrderStepDateYmd(checkInDate: string, dayLabel: string): string {
  const match = /(\d+)/.exec(dayLabel);
  const offset = match ? Math.max(0, Number(match[1]) - 1) : 0;
  return addDaysYmd(checkInDate, offset);
}

function parseMinutes(timeStr: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function formatMinutes(totalMin: number): string {
  const clamped = Math.max(8 * 60, Math.min(21 * 60 + 30, Math.round(totalMin)));
  const hh = Math.floor(clamped / 60);
  const mm = Math.round((clamped % 60) / 15) * 15;
  const finalH = mm === 60 ? hh + 1 : hh;
  const finalM = mm === 60 ? 0 : mm;
  return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
}

function dateDiffDays(aYmd: string, bYmd: string): number {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(aYmd);
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bYmd);
  if (!a || !b) return 0;
  const aMs = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const bMs = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((bMs - aMs) / (24 * 60 * 60 * 1000));
}

function shareLocationPrefix(locA: string, locB: string): boolean {
  const a = locA.trim();
  const b = locB.trim();
  if (!a || !b) return false;
  return a === b || a.slice(0, 2) === b.slice(0, 2);
}

interface OccupiedBlock {
  orderId: string;
  title: string;
  location: string;
  startMin: number;
  endMin: number;
}

/**
 * 分析目标订单后续节点的时间间隙及跨订单占用情况，
 * 自动挑选耗时（时间偏移 + 额外等待/折返成本）最少且无冲突的空闲窗口。
 */
export function findOptimalRescheduleWindow(params: {
  targetOrder: BookingOrder;
  targetStep: ItineraryStep;
  otherActiveOrders: BookingOrder[];
  requestedDate: string;
  requestedTime: string;
}): OptimalReschedulePlan {
  const {
    targetOrder,
    targetStep,
    otherActiveOrders,
    requestedDate,
    requestedTime,
  } = params;

  const requestedMin = parseMinutes(requestedTime) ?? 10 * 60;

  // 收集目标订单自身剩余节点（除当前调整节点外）按日期分布
  const ownStepsByDate = new Map<string, OccupiedBlock[]>();
  targetOrder.steps.forEach((st) => {
    if (st.id === targetStep.id) return;
    const ymd = getOrderStepDateYmd(targetOrder.checkInDate, st.day);
    const startMin = parseMinutes(st.time);
    if (startMin === null) return;
    const list = ownStepsByDate.get(ymd) ?? [];
    list.push({
      orderId: targetOrder.id,
      title: st.title,
      location: st.location,
      startMin,
      endMin: startMin + 75,
    });
    ownStepsByDate.set(ymd, list);
  });

  // 收集其他有效订单节点按日期分布
  const otherStepsByDate = new Map<string, OccupiedBlock[]>();
  otherActiveOrders.forEach((other) => {
    let hasStepOnCheckIn = false;
    other.steps.forEach((st) => {
      const ymd = getOrderStepDateYmd(other.checkInDate, st.day);
      if (ymd === other.checkInDate) hasStepOnCheckIn = true;
      const startMin = parseMinutes(st.time);
      if (startMin === null) return;
      const list = otherStepsByDate.get(ymd) ?? [];
      list.push({
        orderId: other.id,
        title: st.title,
        location: st.location,
        startMin,
        endMin: startMin + 90,
      });
      otherStepsByDate.set(ymd, list);
    });
    if (!hasStepOnCheckIn) {
      const list = otherStepsByDate.get(other.checkInDate) ?? [];
      list.push({
        orderId: other.id,
        title: `${other.packageTitle} 入住`,
        location: other.destination,
        startMin: 14 * 60,
        endMin: 15 * 60 + 30,
      });
      otherStepsByDate.set(other.checkInDate, list);
    }
  });

  // 候选日期优先涵盖目标日期起未来 7 天 + 本订单现有行程覆盖日
  const candidateDatesSet = new Set<string>();
  for (let offset = 0; offset <= 7; offset++) {
    candidateDatesSet.add(addDaysYmd(requestedDate, offset));
  }
  ownStepsByDate.forEach((_, ymd) => {
    if (ymd >= requestedDate) candidateDatesSet.add(ymd);
  });
  const candidateDates = Array.from(candidateDatesSet).sort();

  interface CandidateScore {
    date: string;
    time: string;
    totalScore: number;
    overheadMinutes: number;
    gapDescription: string;
    reason: string;
  }

  let best: CandidateScore | null = null;

  const baseSlots = [
    9 * 60,
    10 * 60,
    11 * 60,
    12 * 60 + 30,
    14 * 60,
    15 * 60 + 30,
    17 * 60,
    18 * 60 + 30,
    20 * 60,
  ];

  for (const candDate of candidateDates) {
    const ownBlocks = (ownStepsByDate.get(candDate) ?? [])
      .slice()
      .sort((a, b) => a.startMin - b.startMin);
    const otherBlocks = (otherStepsByDate.get(candDate) ?? [])
      .slice()
      .sort((a, b) => a.startMin - b.startMin);

    // 根据该订单当日节点之间的真实时间间隙，额外注入精确中点槽位
    const dynamicSlots = new Set<number>(baseSlots);
    for (let i = 0; i < ownBlocks.length - 1; i++) {
      const gapStart = ownBlocks[i].endMin;
      const gapEnd = ownBlocks[i + 1].startMin;
      if (gapEnd - gapStart >= 75) {
        dynamicSlots.add(Math.round((gapStart + gapEnd) / 2));
      }
    }
    if (ownBlocks.length > 0) {
      const first = ownBlocks[0];
      if (first.startMin - 90 >= 8 * 60 + 30) {
        dynamicSlots.add(first.startMin - 90);
      }
      const last = ownBlocks[ownBlocks.length - 1];
      if (last.endMin + 30 <= 20 * 60 + 30) {
        dynamicSlots.add(last.endMin + 30);
      }
    }

    for (const slotMin of dynamicSlots) {
      if (slotMin < 8 * 60 + 30 || slotMin > 21 * 60) continue;

      // 1. 严格避开其他订单占用时段（>= 105 分钟安全间隔）
      const clearOfOther = otherBlocks.every(
        (b) => Math.abs(b.startMin - slotMin) >= 105
      );
      if (!clearOfOther) continue;

      // 2. 严格避开本订单自身其他节点（>= 75 分钟活动间隔）
      const clearOfOwn = ownBlocks.every(
        (b) => Math.abs(b.startMin - slotMin) >= 75
      );
      if (!clearOfOwn) continue;

      const dayShift = Math.max(0, dateDiffDays(requestedDate, candDate));
      const withinTripDays =
        dateDiffDays(targetOrder.checkInDate, candDate) >= 0 &&
        dateDiffDays(targetOrder.checkInDate, candDate) <= 3;

      // 计算时间间隙贴合度与额外通勤/等待耗时
      let transitionOverhead = 15;
      let gapDescription = `${candDate.slice(5)} ${formatMinutes(slotMin)} 空闲时段`;
      let reason = `已避开跨订单重叠，当前窗口耗时成本最低`;

      const prevOwn = [...ownBlocks]
        .reverse()
        .find((b) => b.endMin <= slotMin);
      const nextOwn = ownBlocks.find((b) => b.startMin >= slotMin + 60);

      if (prevOwn && nextOwn) {
        const gapSpan = nextOwn.startMin - prevOwn.endMin;
        const idleWait = Math.max(10, Math.round((gapSpan - 75) * 0.35));
        const sameZoneBonus =
          shareLocationPrefix(prevOwn.location, targetStep.location) ||
          shareLocationPrefix(nextOwn.location, targetStep.location);
        transitionOverhead = Math.max(10, idleWait - (sameZoneBonus ? 8 : 0));
        gapDescription = `嵌入「${prevOwn.title}」与「${nextOwn.title}」间隙`;
        reason = `利用本单 ${formatMinutes(prevOwn.endMin)}–${formatMinutes(
          nextOwn.startMin
        )} 现有空档无缝衔接，额外耗时仅约 ${transitionOverhead} 分钟`;
      } else if (prevOwn) {
        const waitAfterPrev = Math.max(15, slotMin - prevOwn.endMin);
        const sameZone = shareLocationPrefix(
          prevOwn.location,
          targetStep.location
        );
        transitionOverhead = Math.min(
          45,
          Math.max(12, Math.round(waitAfterPrev * 0.4) - (sameZone ? 10 : 0))
        );
        gapDescription = `紧接本单「${prevOwn.title}」之后`;
        reason = `衔接前序节点动线${
          sameZone ? '且同片区免折返' : ''
        }，预计额外等待/通勤仅 ${transitionOverhead} 分钟`;
      } else if (nextOwn) {
        const waitBeforeNext = Math.max(15, nextOwn.startMin - (slotMin + 60));
        const sameZone = shareLocationPrefix(
          nextOwn.location,
          targetStep.location
        );
        transitionOverhead = Math.min(
          45,
          Math.max(12, Math.round(waitBeforeNext * 0.4) - (sameZone ? 10 : 0))
        );
        gapDescription = `排入本单「${nextOwn.title}」之前空闲位`;
        reason = `前置完成核销后平滑衔接后续行程，新增衔接耗时仅约 ${transitionOverhead} 分钟`;
      } else {
        transitionOverhead = dayShift === 0 ? 15 : 20;
        gapDescription =
          dayShift === 0
            ? '当日无干扰空闲窗口'
            : `最近空闲日（+${dayShift}天）`;
        reason =
          dayShift === 0
            ? `同日错峰避开冲突，无需跨日改签，耗时开销最低`
            : `顺延至最近无重叠加班/冲突的空闲窗口，单次完成平顺调整`;
      }

      const timeDeltaMin = Math.abs(slotMin - requestedMin);
      const totalScore =
        dayShift * 260 +
        transitionOverhead * 3.2 +
        timeDeltaMin * 0.45 -
        (withinTripDays ? 35 : 0);

      if (!best || totalScore < best.totalScore) {
        best = {
          date: candDate,
          time: formatMinutes(slotMin),
          totalScore,
          overheadMinutes: transitionOverhead,
          gapDescription,
          reason,
        };
      }
    }
  }

  if (best) {
    return {
      date: best.date,
      time: best.time,
      estimatedOverheadMinutes: best.overheadMinutes,
      gapDescription: best.gapDescription,
      reason: best.reason,
    };
  }

  const fallbackDate = addDaysYmd(requestedDate, 1);
  return {
    date: fallbackDate,
    time: requestedTime,
    estimatedOverheadMinutes: 20,
    gapDescription: '顺延次日同档空闲窗口',
    reason: '当前日期各节点排期较满，自动顺延至次日最近空闲时段',
  };
}
