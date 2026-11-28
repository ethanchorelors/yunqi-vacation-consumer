import {
  BookingOrder,
  OrderLifecycleCoreState,
  OrderLifecycleDeadlineKind,
  OrderLifecycleSnapshot,
  OrderLifecycleTransitionEntry,
  OrderStatus,
} from '../types/resort';
import { computeTripDayCount } from './weatherForecast';

export const ORDER_LIFECYCLE_CORE_FLOW: readonly OrderLifecycleCoreState[] = [
  'pending_payment',
  'active',
  'completed',
  'cancelled',
] as const;

export const ORDER_LIFECYCLE_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  pending_payment: ['active', 'cancelled'],
  active: ['completed', 'cancelled', 'refunding'],
  completed: ['cancelled', 'active', 'refunding'],
  refunding: ['refunded', 'active', 'completed'],
  refunded: ['cancelled'],
  cancelled: [],
};

export interface OrderLifecycleCoreNode {
  state: OrderLifecycleCoreState;
  labelZh: string;
  labelEn: string;
  stepStatus: 'done' | 'current' | 'upcoming' | 'branched';
}

export interface OrderLifecycleDeadlineInfo {
  hasDeadline: boolean;
  kind: OrderLifecycleDeadlineKind;
  deadlineAt?: number;
  labelZh: string;
  labelEn: string;
  remainingTextZh: string;
  remainingTextEn: string;
  deadlineDateText?: string;
  remainingMs: number;
  totalWindowMs: number;
  remainingPct: number;
  isUrgent: boolean;
  isExpired: boolean;
}

export interface OrderLifecycleInspection {
  currentState: OrderStatus;
  previousState?: OrderStatus;
  stageBadgeZh: string;
  stageBadgeEn: string;
  stageTitleZh: string;
  stageTitleEn: string;
  stageDescZh: string;
  stageDescEn: string;
  coreNodes: OrderLifecycleCoreNode[];
  isAfterSalesBranch: boolean;
  allowedNextStates: readonly OrderStatus[];
  deadline: OrderLifecycleDeadlineInfo;
  transitions: OrderLifecycleTransitionEntry[];
  enteredAt: string;
  createdAt: string;
}

export const ORDER_STATUS_LABELS: Record<
  OrderStatus,
  { zh: string; en: string; shortZh: string; shortEn: string }
> = {
  pending_payment: {
    zh: '待支付锁单',
    en: 'Pending Payment',
    shortZh: '待支付',
    shortEn: 'Pay',
  },
  active: {
    zh: '已生效履约中',
    en: 'Active · Fulfilling',
    shortZh: '生效中',
    shortEn: 'Active',
  },
  completed: {
    zh: '已核销完成',
    en: 'Completed',
    shortZh: '已完成',
    shortEn: 'Done',
  },
  cancelled: {
    zh: '已取消关闭',
    en: 'Cancelled',
    shortZh: '已取消',
    shortEn: 'Closed',
  },
  refunding: {
    zh: '售后退款处理中',
    en: 'Refunding',
    shortZh: '退款中',
    shortEn: 'Refunding',
  },
  refunded: {
    zh: '已退款关闭',
    en: 'Refunded',
    shortZh: '已退款',
    shortEn: 'Refunded',
  },
};

const PAYMENT_LOCK_WINDOW_MS = 15 * 60 * 1000;
const FULFILLMENT_GRACE_WINDOW_MS = 14 * 24 * 3600 * 1000;
const POST_TRIP_RETENTION_WINDOW_MS = 30 * 24 * 3600 * 1000;
const REFUND_SLA_WINDOW_MS = 48 * 3600 * 1000;

function parseYmdToDate(ymd: string, hour = 14, min = 0, sec = 0): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour, min, sec);
}

function parseOrderCreatedIso(order: BookingOrder, nowMs: number): string {
  if (order.lifecycle?.createdAt) return order.lifecycle.createdAt;
  if (order.priceSnapshot?.snapshotAt) return order.priceSnapshot.snapshotAt;
  if (order.paidAt) {
    const paidMs = Date.parse(order.paidAt);
    if (Number.isFinite(paidMs)) {
      return new Date(paidMs - 2 * 60 * 1000).toISOString();
    }
  }
  const idMatch = /YQ-(\d{4})(\d{2})(\d{2})-/.exec(order.id);
  if (idMatch) {
    const d = new Date(
      Number(idMatch[1]),
      Number(idMatch[2]) - 1,
      Number(idMatch[3]),
      10,
      0,
      0
    );
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString();
    }
  }
  const checkIn = parseYmdToDate(order.checkInDate, 10, 0, 0);
  if (checkIn) return checkIn.toISOString();
  return new Date(nowMs).toISOString();
}

function computeTripCheckoutEndMs(order: BookingOrder, fallbackMs: number): number {
  const startDt = parseYmdToDate(order.checkInDate, 14, 0, 0);
  if (!startDt) return fallbackMs + 2 * 24 * 3600 * 1000;
  const days = computeTripDayCount(order);
  const endDt = new Date(
    startDt.getFullYear(),
    startDt.getMonth(),
    startDt.getDate() + Math.max(1, days),
    23,
    59,
    59
  );
  return endDt.getTime();
}

function resolveDeadlineForState(
  order: BookingOrder,
  state: OrderStatus,
  enteredAtMs: number,
  nowMs: number
): { deadlineAt?: number; deadlineKind: OrderLifecycleDeadlineKind } {
  if (state === 'pending_payment') {
    if (order.isDemoOrder && order.paymentStatusUnknown) {
      return { deadlineAt: undefined, deadlineKind: 'unknown_payment' };
    }
    const exp =
      typeof order.paymentExpiresAt === 'number'
        ? order.paymentExpiresAt
        : enteredAtMs + PAYMENT_LOCK_WINDOW_MS;
    return { deadlineAt: exp, deadlineKind: 'payment_lock' };
  }

  if (state === 'active') {
    const checkoutEndMs = computeTripCheckoutEndMs(order, enteredAtMs);
    const startDt = parseYmdToDate(order.checkInDate, 14, 0, 0);
    const startMs = startDt ? startDt.getTime() : enteredAtMs;
    const graceEndMs = Math.max(
      checkoutEndMs,
      startMs + FULFILLMENT_GRACE_WINDOW_MS
    );
    const deadlineAt =
      nowMs < checkoutEndMs ? checkoutEndMs : graceEndMs;
    return { deadlineAt, deadlineKind: 'fulfillment_window' };
  }

  if (state === 'completed') {
    const checkoutEndMs = computeTripCheckoutEndMs(order, enteredAtMs);
    const baseMs = Math.max(enteredAtMs, checkoutEndMs);
    return {
      deadlineAt: baseMs + POST_TRIP_RETENTION_WINDOW_MS,
      deadlineKind: 'post_trip_window',
    };
  }

  if (state === 'refunding') {
    const submittedMs = order.refundRecord?.submittedAt
      ? Date.parse(order.refundRecord.submittedAt)
      : enteredAtMs;
    const baseMs = Number.isFinite(submittedMs) ? submittedMs : enteredAtMs;
    return {
      deadlineAt: baseMs + REFUND_SLA_WINDOW_MS,
      deadlineKind: 'refund_sla',
    };
  }

  return { deadlineAt: undefined, deadlineKind: 'closed' };
}

function buildSynthesizedTransitions(
  order: BookingOrder,
  createdAt: string
): OrderLifecycleTransitionEntry[] {
  const createdMs = Date.parse(createdAt);
  const safeCreatedMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const entries: OrderLifecycleTransitionEntry[] = [
    {
      id: `${order.id}-lc-init`,
      from: null,
      to: 'pending_payment',
      at: new Date(safeCreatedMs).toISOString(),
      reason: '创建演示待支付订单；房态待商家确认，未锁定真实库存',
      actor: '交易引擎',
    },
  ];

  if (order.status === 'pending_payment') {
    return entries;
  }

  if (order.status === 'cancelled' && !order.paidAt) {
    entries.push({
      id: `${order.id}-lc-cancelled`,
      from: 'pending_payment',
      to: 'cancelled',
      at: new Date(safeCreatedMs + PAYMENT_LOCK_WINDOW_MS).toISOString(),
      reason: '待支付订单取消或超时关闭，权益已释放',
      actor: '状态机',
    });
    return entries;
  }

  const paidAtIso =
    order.paidAt || new Date(safeCreatedMs + 2 * 60 * 1000).toISOString();
  entries.push({
    id: `${order.id}-lc-active`,
    from: 'pending_payment',
    to: 'active',
    at: paidAtIso,
    reason: '支付确认完成，统一核销码与商户子券已签发',
    actor: '支付网关',
  });

  if (order.status === 'active') {
    return entries;
  }

  const verifiedTimes = order.steps
    .map((s) => (s.verifiedAt ? Date.parse(s.verifiedAt) : NaN))
    .filter((t) => Number.isFinite(t));
  const latestVerifiedMs =
    verifiedTimes.length > 0
      ? Math.max(...verifiedTimes)
      : computeTripCheckoutEndMs(order, safeCreatedMs);

  if (
    order.status === 'completed' ||
    (order.steps.length > 0 && order.steps.every((s) => s.verified))
  ) {
    entries.push({
      id: `${order.id}-lc-completed`,
      from: 'active',
      to: 'completed',
      at: new Date(latestVerifiedMs).toISOString(),
      reason: '全包行程子券核销完成，订单进入结算归档期',
      actor: '核销引擎',
    });
  }

  if (order.status === 'refunding' || order.status === 'refunded') {
    const prevBeforeRefund: OrderStatus =
      order.steps.length > 0 && order.steps.every((s) => s.verified)
        ? 'completed'
        : 'active';
    entries.push({
      id: `${order.id}-lc-refunding`,
      from: prevBeforeRefund,
      to: 'refunding',
      at: order.refundRecord?.submittedAt || new Date().toISOString(),
      reason: order.refundRecord?.reason || '发起售后退款申请，相关子券已冻结',
      actor: '售后中心',
    });
    if (order.status === 'refunded') {
      entries.push({
        id: `${order.id}-lc-refunded`,
        from: 'refunding',
        to: 'refunded',
        at:
          order.refundRecord?.creditedAt ||
          order.refundRecord?.updatedAt ||
          new Date().toISOString(),
        reason: '退款清算已原路到账，售后闭环',
        actor: '清算系统',
      });
    }
    return entries;
  }

  if (order.status === 'cancelled') {
    const prevState = entries[entries.length - 1]?.to ?? 'active';
    entries.push({
      id: `${order.id}-lc-closed`,
      from: prevState,
      to: 'cancelled',
      at: new Date().toISOString(),
      reason: '订单已手动关闭归档',
      actor: '用户操作',
    });
  }

  return entries;
}

export function formatRemainingDuration(
  remainingMs: number,
  locale: 'zh' | 'en' = 'zh',
  kind: OrderLifecycleDeadlineKind = 'fulfillment_window'
): string {
  const isEn = locale === 'en';
  if (remainingMs <= 0) {
    return isEn ? 'Expired' : '已到时限';
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  if (kind === 'payment_lock' || totalSec < 3600) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (isEn) {
      return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }
    return `${String(mins).padStart(2, '0')}分${String(secs).padStart(2, '0')}秒`;
  }
  const totalHours = Math.floor(totalSec / 3600);
  if (totalHours < 48) {
    const remMins = Math.floor((totalSec % 3600) / 60);
    if (isEn) return `${totalHours}h ${remMins}m`;
    return `${totalHours}小时${remMins > 0 ? `${remMins}分` : ''}`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (isEn) return `${days}d ${remHours}h`;
  return `${days}天${remHours > 0 ? `${remHours}小时` : ''}`;
}

function formatDeadlineDateShort(ms: number): string {
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export class BookingOrderLifecycle {
  static readonly CORE_FLOW = ORDER_LIFECYCLE_CORE_FLOW;
  static readonly TRANSITIONS = ORDER_LIFECYCLE_TRANSITIONS;

  static canTransition(from: OrderStatus, to: OrderStatus): boolean {
    if (from === to) return false;
    return ORDER_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
  }

  static getAllowedNextStates(status: OrderStatus): readonly OrderStatus[] {
    return ORDER_LIFECYCLE_TRANSITIONS[status] ?? [];
  }

  static create(
    order: Omit<BookingOrder, 'lifecycle'>,
    options?: { reason?: string; actor?: string; nowMs?: number }
  ): BookingOrder {
    const nowMs = options?.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const initialState: OrderStatus = order.status ?? 'pending_payment';
    const deadlineMeta = resolveDeadlineForState(
      order as BookingOrder,
      initialState,
      nowMs,
      nowMs
    );

    const lifecycle: OrderLifecycleSnapshot = {
      currentState: initialState,
      enteredAt: nowIso,
      createdAt: nowIso,
      deadlineAt: deadlineMeta.deadlineAt,
      deadlineKind: deadlineMeta.deadlineKind,
      transitions: [
        {
          id: `${order.id}-lc-0`,
          from: null,
          to: initialState,
          at: nowIso,
          reason:
            options?.reason ??
            (initialState === 'pending_payment'
              ? '创建待支付演示订单；房态与最终报价待商家确认'
              : '创建度假订单'),
          actor: options?.actor ?? '交易引擎',
        },
      ],
    };

    return {
      ...order,
      status: initialState,
      lifecycle,
    };
  }

  static normalize(
    order: BookingOrder,
    nowMs: number = Date.now()
  ): BookingOrder {
    const existing = order.lifecycle;
    if (existing && existing.currentState === order.status) {
      const enteredMs = Date.parse(existing.enteredAt);
      const safeEnteredMs = Number.isFinite(enteredMs) ? enteredMs : nowMs;
      const resolved = resolveDeadlineForState(
        order,
        order.status,
        safeEnteredMs,
        nowMs
      );
      if (
        existing.deadlineKind === resolved.deadlineKind &&
        existing.deadlineAt === resolved.deadlineAt
      ) {
        return order;
      }
      return {
        ...order,
        lifecycle: {
          ...existing,
          deadlineAt: resolved.deadlineAt,
          deadlineKind: resolved.deadlineKind,
        },
      };
    }

    const createdAt = parseOrderCreatedIso(order, nowMs);
    const transitions =
      existing?.transitions && existing.transitions.length > 0
        ? [...existing.transitions]
        : buildSynthesizedTransitions(order, createdAt);

    if (
      transitions.length > 0 &&
      transitions[transitions.length - 1].to !== order.status
    ) {
      transitions.push({
        id: `${order.id}-lc-sync-${transitions.length}`,
        from: transitions[transitions.length - 1].to,
        to: order.status,
        at: new Date(nowMs).toISOString(),
        reason: `状态同步至 ${ORDER_STATUS_LABELS[order.status].zh}`,
        actor: '状态机',
      });
    }

    const lastEntry = transitions[transitions.length - 1];
    const enteredAt = lastEntry?.at ?? createdAt;
    const enteredMs = Date.parse(enteredAt);
    const safeEnteredMs = Number.isFinite(enteredMs) ? enteredMs : nowMs;
    const resolved = resolveDeadlineForState(
      order,
      order.status,
      safeEnteredMs,
      nowMs
    );

    return {
      ...order,
      lifecycle: {
        currentState: order.status,
        previousState: lastEntry?.from ?? existing?.previousState,
        enteredAt,
        createdAt,
        deadlineAt: resolved.deadlineAt,
        deadlineKind: resolved.deadlineKind,
        transitions,
      },
    };
  }

  static transition(
    rawOrder: BookingOrder,
    targetState: OrderStatus,
    options?: {
      reason?: string;
      actor?: string;
      nowMs?: number;
      patch?: Partial<BookingOrder>;
    }
  ): { changed: boolean; order: BookingOrder; error?: string } {
    const nowMs = options?.nowMs ?? Date.now();
    const order = BookingOrderLifecycle.normalize(rawOrder, nowMs);
    const current = order.status;

    if (!BookingOrderLifecycle.canTransition(current, targetState)) {
      return {
        changed: false,
        order,
        error: `非法状态流转：${current} -> ${targetState}`,
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const mergedOrder: BookingOrder = {
      ...order,
      ...(options?.patch ?? {}),
      status: targetState,
    };

    const resolvedDeadline = resolveDeadlineForState(
      mergedOrder,
      targetState,
      nowMs,
      nowMs
    );

    const prevTransitions = order.lifecycle?.transitions ?? [];
    const nextEntry: OrderLifecycleTransitionEntry = {
      id: `${order.id}-lc-${prevTransitions.length}-${nowMs.toString(36)}`,
      from: current,
      to: targetState,
      at: nowIso,
      reason:
        options?.reason ??
        `${ORDER_STATUS_LABELS[current].shortZh} → ${ORDER_STATUS_LABELS[targetState].shortZh}`,
      actor: options?.actor ?? '状态机',
    };

    return {
      changed: true,
      order: {
        ...mergedOrder,
        lifecycle: {
          currentState: targetState,
          previousState: current,
          enteredAt: nowIso,
          createdAt: order.lifecycle?.createdAt ?? nowIso,
          deadlineAt: resolvedDeadline.deadlineAt,
          deadlineKind: resolvedDeadline.deadlineKind,
          transitions: [...prevTransitions, nextEntry],
        },
      },
    };
  }

  static isDeadlineExpired(
    rawOrder: BookingOrder,
    nowMs: number = Date.now()
  ): boolean {
    const order = BookingOrderLifecycle.normalize(rawOrder, nowMs);
    if (order.status !== 'pending_payment') return false;
    if (order.isDemoOrder && order.paymentStatusUnknown) return false;
    const deadlineAt = order.paymentExpiresAt ?? order.lifecycle?.deadlineAt;
    return typeof deadlineAt === 'number' && nowMs >= deadlineAt;
  }

  static inspect(
    rawOrder: BookingOrder,
    nowMs: number = Date.now(),
    locale: 'zh' | 'en' = 'zh'
  ): OrderLifecycleInspection {
    const isEn = locale === 'en';
    const order = BookingOrderLifecycle.normalize(rawOrder, nowMs);
    const lc = order.lifecycle!;
    const current = order.status;

    const verifiedCount = order.steps.filter((s) => s.verified).length;
    const totalSteps = order.steps.length;

    const enteredMs = Date.parse(lc.enteredAt);
    const safeEnteredMs = Number.isFinite(enteredMs) ? enteredMs : nowMs;
    const resolved = resolveDeadlineForState(order, current, safeEnteredMs, nowMs);
    const deadlineAt =
      resolved.deadlineKind === 'unknown_payment'
        ? undefined
        : resolved.deadlineAt ?? lc.deadlineAt;
    const deadlineKind = resolved.deadlineKind;

    let totalWindowMs = PAYMENT_LOCK_WINDOW_MS;
    if (deadlineKind === 'fulfillment_window') {
      totalWindowMs = Math.max(
        24 * 3600 * 1000,
        (deadlineAt ?? nowMs) - safeEnteredMs
      );
    } else if (deadlineKind === 'post_trip_window') {
      totalWindowMs = POST_TRIP_RETENTION_WINDOW_MS;
    } else if (deadlineKind === 'refund_sla') {
      totalWindowMs = REFUND_SLA_WINDOW_MS;
    }

    const hasDeadline =
      typeof deadlineAt === 'number' &&
      deadlineKind !== 'closed' &&
      deadlineKind !== 'unknown_payment';
    const rawRemainingMs = hasDeadline && deadlineAt ? deadlineAt - nowMs : 0;
    const remainingMs = Math.max(0, rawRemainingMs);
    const isExpired = hasDeadline && rawRemainingMs <= 0;
    const remainingPct = hasDeadline
      ? Math.max(
          0,
          Math.min(100, Math.round((remainingMs / Math.max(1, totalWindowMs)) * 100))
        )
      : 0;

    const isUrgent =
      hasDeadline &&
      !isExpired &&
      ((deadlineKind === 'payment_lock' && remainingMs <= 3 * 60 * 1000) ||
        (deadlineKind === 'fulfillment_window' &&
          remainingMs <= 48 * 3600 * 1000) ||
        (deadlineKind === 'post_trip_window' &&
          remainingMs <= 72 * 3600 * 1000) ||
        (deadlineKind === 'refund_sla' && remainingMs <= 6 * 3600 * 1000));

    let labelZh = '操作时限';
    let labelEn = 'Deadline';
    if (deadlineKind === 'payment_lock') {
      labelZh = '剩余支付锁单时限';
      labelEn = 'Payment hold left';
    } else if (deadlineKind === 'unknown_payment') {
      labelZh = '本地演练状态';
      labelEn = 'Local demo status';
    } else if (deadlineKind === 'fulfillment_window') {
      const checkoutEndMs = computeTripCheckoutEndMs(order, safeEnteredMs);
      if (nowMs < checkoutEndMs) {
        labelZh = '剩余履约核销时限';
        labelEn = 'Fulfillment window';
      } else {
        labelZh = '补核销/改期剩余时限';
        labelEn = 'Grace / reschedule left';
      }
    } else if (deadlineKind === 'post_trip_window') {
      labelZh = '开票与售后保留时限';
      labelEn = 'Invoice & after-sales left';
    } else if (deadlineKind === 'refund_sla') {
      labelZh = '退款审核打款时限';
      labelEn = 'Refund SLA left';
    } else {
      labelZh = '生命周期状态';
      labelEn = 'Lifecycle status';
    }

    const remainingTextZh =
      deadlineKind === 'unknown_payment'
        ? '演练结果未知 · 已暂停自动过期'
        : hasDeadline
        ? isExpired
          ? deadlineKind === 'payment_lock'
            ? '支付锁单已超时'
            : deadlineKind === 'fulfillment_window'
            ? '标准履约期已届满'
            : '保留时限已届满'
          : formatRemainingDuration(remainingMs, 'zh', deadlineKind)
        : '已闭环 · 无待办时限';

    const remainingTextEn =
      deadlineKind === 'unknown_payment'
        ? 'Demo result unknown · auto-expiry paused'
        : hasDeadline
        ? isExpired
          ? 'Window elapsed'
          : formatRemainingDuration(remainingMs, 'en', deadlineKind)
        : 'Closed · No active deadline';

    const isAfterSalesBranch =
      current === 'refunding' || current === 'refunded';

    const coreIndexMap: Record<OrderLifecycleCoreState, number> = {
      pending_payment: 0,
      active: 1,
      completed: 2,
      cancelled: 3,
    };

    const currentCoreIndex =
      current === 'refunding'
        ? order.steps.every((s) => s.verified) && totalSteps > 0
          ? 2
          : 1
        : current === 'refunded'
        ? 3
        : coreIndexMap[current];

    const coreNodes: OrderLifecycleCoreNode[] = ORDER_LIFECYCLE_CORE_FLOW.map(
      (state, idx) => {
        const meta = ORDER_STATUS_LABELS[state];
        let stepStatus: OrderLifecycleCoreNode['stepStatus'] = 'upcoming';

        if (isAfterSalesBranch) {
          if (state === 'cancelled' && current === 'refunded') {
            stepStatus = 'branched';
          } else if (idx < currentCoreIndex) {
            stepStatus = 'done';
          } else if (idx === currentCoreIndex) {
            stepStatus = 'branched';
          } else {
            stepStatus = 'upcoming';
          }
        } else if (current === 'cancelled') {
          const hadPaid =
            Boolean(order.paidAt) ||
            lc.transitions.some((t) => t.to === 'active');
          const hadCompleted =
            lc.transitions.some((t) => t.to === 'completed') ||
            lc.previousState === 'completed';

          if (state === 'cancelled') {
            stepStatus = 'current';
          } else if (state === 'pending_payment') {
            stepStatus = 'done';
          } else if (state === 'active') {
            stepStatus = hadPaid ? 'done' : 'upcoming';
          } else if (state === 'completed') {
            stepStatus = hadCompleted ? 'done' : 'upcoming';
          }
        } else {
          if (idx < currentCoreIndex) stepStatus = 'done';
          else if (idx === currentCoreIndex) stepStatus = 'current';
          else stepStatus = 'upcoming';
        }

        return {
          state,
          labelZh: meta.shortZh,
          labelEn: meta.shortEn,
          stepStatus,
        };
      }
    );

    let stageDescZh = '';
    let stageDescEn = '';
    if (current === 'pending_payment') {
      if (order.isDemoOrder && order.paymentStatusUnknown) {
        stageDescZh =
          '本地支付演练结果未知；已暂停重复确认与自动过期。原型未发送支付请求，也未接入真实支付查询，请勿将演练状态当作真实交易结果。';
        stageDescEn =
          'Local demo result is unknown; repeat confirmation and auto-expiry are paused. No payment request was sent, and no live payment lookup is connected.';
      } else {
        stageDescZh =
          '演示订单待确认；房态与最终报价待商家确认，完成演示流程后仅展示核销码样式。';
        stageDescEn =
          'Demo order awaiting confirmation. Availability and final price are pending merchant confirmation; the preview flow only displays a sample voucher.';
      }
    } else if (current === 'active') {
      stageDescZh = `凭证已生效，当前已核销 ${verifiedCount}/${totalSteps} 项服务，可在履约窗口内出示通码或改期。`;
      stageDescEn = `Vouchers active (${verifiedCount}/${totalSteps} verified). Show QR or reschedule within window.`;
    } else if (current === 'completed') {
      stageDescZh =
        '全部服务已核销完成，可开具电子发票、撰写评价或归档关闭订单。';
      stageDescEn =
        'All services verified. Ready for e-invoice, review, or final archival.';
    } else if (current === 'cancelled') {
      stageDescZh =
        lc.previousState === 'completed'
          ? '订单已完成履约并关闭归档，记录可保留查阅或删除。'
          : '订单已取消关闭，原锁定的优惠券与积分已退回账户。';
      stageDescEn =
        lc.previousState === 'completed'
          ? 'Order fulfilled and archived closed.'
          : 'Order closed; locked coupons and points released.';
    } else if (current === 'refunding') {
      stageDescZh =
        '售后退款处理中，未核销或争议子券已冻结，正按进度原路清算。';
      stageDescEn =
        'After-sales refund in progress; frozen sub-vouchers awaiting payout.';
    } else {
      stageDescZh = '退款已原路到账并闭环，历史记录可删除清理。';
      stageDescEn = 'Refund credited and closed; record can be removed.';
    }

    const statusMeta = ORDER_STATUS_LABELS[current];

    return {
      currentState: current,
      previousState: lc.previousState,
      stageBadgeZh: statusMeta.shortZh,
      stageBadgeEn: statusMeta.shortEn,
      stageTitleZh: statusMeta.zh,
      stageTitleEn: statusMeta.en,
      stageDescZh: isEn ? stageDescEn : stageDescZh,
      stageDescEn,
      coreNodes,
      isAfterSalesBranch,
      allowedNextStates: BookingOrderLifecycle.getAllowedNextStates(current),
      deadline: {
        hasDeadline,
        kind: deadlineKind,
        deadlineAt,
        labelZh,
        labelEn,
        remainingTextZh,
        remainingTextEn,
        deadlineDateText:
          hasDeadline && deadlineAt ? formatDeadlineDateShort(deadlineAt) : undefined,
        remainingMs,
        totalWindowMs,
        remainingPct,
        isUrgent,
        isExpired,
      },
      transitions: lc.transitions,
      enteredAt: lc.enteredAt,
      createdAt: lc.createdAt,
    };
  }
}
