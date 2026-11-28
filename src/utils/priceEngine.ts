import { PACKAGES } from '../data/resortData';
import {
  BookingOrder,
  OrderPriceSnapshot,
  PackageItem,
} from '../types/resort';

export const POINTS_PER_YUAN = 100;
export const POINTS_EARN_DIVISOR = 10; // 每实付 ¥10 返 1 积分
export const MAX_POINTS_RATIO = 0.2; // 积分至多抵扣实付金额的 20%
export const INITIAL_POINTS_BALANCE = 2400;

export const GUEST_SPEC_OPTIONS = [
  { label: '2位成人', multiplier: 1 },
  { label: '2大1小亲子', multiplier: 1.25 },
  { label: '4位成人小团', multiplier: 1.9 },
] as const;

export interface DatePriceFactor {
  multiplier: number;
  label: string;
  isDip: boolean;
  isPeak: boolean;
}

export interface PackageScheduleSlot {
  dateYmd: string;
  shortDate: string;
  weekdayLabel: string;
  estimatedPrice: number;
  marketAvgPrice: number;
  savingsAmount: number;
  multiplier: number;
  isDip: boolean;
  isPeak: boolean;
  label: string;
}

export interface CheckoutPricingResult {
  snapshot: OrderPriceSnapshot;
  pointsEarned: number;
  maxUsablePoints: number;
  maxPointsDiscount: number;
  baseSavings: number;
  totalSavings: number;
}

export interface RefundQuoteResult {
  mode: 'full' | 'partial' | 'disputed';
  totalPaid: number;
  totalStepsCount: number;
  verifiedStepsCount: number;
  unusedStepsCount: number;
  disputedCount: number;
  perStepValue: number;
  verifiedDeduction: number;
  serviceFee: number;
  disputedAmount: number;
  estimatedRefundAmount: number;
  couponReturnable: boolean;
  returnedPoints: number;
  deductedEarnedPoints: number;
  stepBreakdown: Array<{
    stepId: string;
    title: string;
    merchant: string;
    verified: boolean;
    disputed: boolean;
    unitValue: number;
    refundableValue: number;
    tag: string;
  }>;
}

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export function getGuestMultiplier(guestsLabel: string): number {
  const matched = GUEST_SPEC_OPTIONS.find((opt) => opt.label === guestsLabel);
  if (matched) return matched.multiplier;
  if (guestsLabel.includes('4') || guestsLabel.includes('小团')) return 1.9;
  if (guestsLabel.includes('1小') || guestsLabel.includes('亲子')) return 1.25;
  return 1;
}

export function getDatePriceFactor(dateYmd: string): DatePriceFactor {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd);
  if (!match) {
    return { multiplier: 1, label: '标准档期价', isDip: false, isPeak: false };
  }
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const wd = d.getDay();
  const dayNum = d.getDate();

  if (wd === 5 || wd === 6) {
    return {
      multiplier: 1.12,
      label: '周末高峰',
      isDip: false,
      isPeak: true,
    };
  }
  if (wd >= 2 && wd <= 4) {
    const dipMultiplier = Number((0.86 + (dayNum % 3) * 0.02).toFixed(2));
    return {
      multiplier: dipMultiplier,
      label: '周中价格洼地',
      isDip: true,
      isPeak: false,
    };
  }
  return {
    multiplier: 0.96,
    label: '平峰错峰价',
    isDip: false,
    isPeak: false,
  };
}

export function getPackageMarketBenchmark(pkg: PackageItem): number {
  const peerPkgs = PACKAGES.filter(
    (p) =>
      p.id !== pkg.id &&
      (p.theme === pkg.theme || p.duration === pkg.duration)
  );
  if (pkg.originalPrice) {
    const peerAvg =
      peerPkgs.length > 0
        ? peerPkgs.reduce(
            (s, p) => s + (p.originalPrice ?? p.price * 1.28),
            0
          ) / peerPkgs.length
        : pkg.originalPrice;
    return Math.round((pkg.originalPrice + peerAvg) / 2);
  }
  return Math.round(pkg.price * 1.32);
}

export function getPackageDatePrice(pkg: PackageItem, dateYmd: string): number {
  const factor = getDatePriceFactor(dateYmd);
  return Math.round((pkg.price * factor.multiplier) / 10) * 10;
}

export function get14DayPackageSchedule(
  pkg: PackageItem,
  now = new Date()
): PackageScheduleSlot[] {
  const marketAvgPrice = getPackageMarketBenchmark(pkg);
  const slots: PackageScheduleSlot[] = [];

  for (let i = 1; i <= 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateYmd = `${d.getFullYear()}-${mm}-${dd}`;
    const wd = d.getDay();
    const factor = getDatePriceFactor(dateYmd);
    const estimatedPrice = getPackageDatePrice(pkg, dateYmd);
    const savingsAmount = Math.max(0, marketAvgPrice - estimatedPrice);

    slots.push({
      dateYmd,
      shortDate: `${d.getMonth() + 1}/${d.getDate()}`,
      weekdayLabel: `周${WEEKDAY_NAMES[wd]}`,
      estimatedPrice,
      marketAvgPrice,
      savingsAmount,
      multiplier: factor.multiplier,
      isDip: factor.isDip,
      isPeak: factor.isPeak,
      label: factor.isDip ? '价格洼地' : factor.isPeak ? '周末高峰' : '平峰',
    });
  }

  return slots;
}

export function computeCheckoutPricing(params: {
  pkg: PackageItem;
  checkInDate: string;
  guestsLabel: string;
  couponDiscount?: number;
  availablePoints?: number;
  usePoints?: boolean;
}): CheckoutPricingResult {
  const {
    pkg,
    checkInDate,
    guestsLabel,
    couponDiscount = 0,
    availablePoints = 0,
    usePoints = false,
  } = params;

  const guestMultiplier = getGuestMultiplier(guestsLabel);
  const subtotalBeforeDateFactor = Math.round(pkg.price * guestMultiplier);
  const dateFactor = getDatePriceFactor(checkInDate);
  const dateAdjustedSubtotal =
    Math.round((subtotalBeforeDateFactor * dateFactor.multiplier) / 10) * 10;
  const safeCouponDiscount = Math.min(dateAdjustedSubtotal, Math.max(0, couponDiscount));
  const afterCoupon = Math.max(0, dateAdjustedSubtotal - safeCouponDiscount);

  const maxDiscountByCap = Math.floor(afterCoupon * MAX_POINTS_RATIO);
  const maxUsableByBalance = Math.floor(Math.max(0, availablePoints) / POINTS_PER_YUAN) * POINTS_PER_YUAN;
  const maxPointsDiscount = Math.min(
    maxDiscountByCap,
    Math.floor(maxUsableByBalance / POINTS_PER_YUAN)
  );
  const maxUsablePoints = maxPointsDiscount * POINTS_PER_YUAN;

  const pointsDiscount = usePoints ? maxPointsDiscount : 0;
  const pointsUsed = usePoints ? maxUsablePoints : 0;
  const finalPayable = Math.max(0, afterCoupon - pointsDiscount);
  const pointsEarned = Math.max(10, Math.floor(finalPayable / POINTS_EARN_DIVISOR));

  const scaledMarketBenchmark = Math.round(
    getPackageMarketBenchmark(pkg) * guestMultiplier
  );
  const baseSavings = Math.max(0, scaledMarketBenchmark - dateAdjustedSubtotal);
  const totalSavings = baseSavings + safeCouponDiscount + pointsDiscount;

  return {
    snapshot: {
      packageBasePrice: pkg.price,
      guestMultiplier,
      subtotalBeforeDateFactor,
      dateFactorMultiplier: dateFactor.multiplier,
      dateFactorLabel: dateFactor.label,
      dateAdjustedSubtotal,
      couponDiscount: safeCouponDiscount,
      pointsUsed,
      pointsDiscount,
      finalPayable,
      marketBenchmarkPrice: scaledMarketBenchmark,
      snapshotAt: new Date().toISOString(),
    },
    pointsEarned,
    maxUsablePoints,
    maxPointsDiscount,
    baseSavings,
    totalSavings,
  };
}

export function getFallbackPriceSnapshot(order: BookingOrder): OrderPriceSnapshot {
  if (order.priceSnapshot) return order.priceSnapshot;
  const pkg = PACKAGES.find((p) => p.id === order.packageId);
  const couponDiscount = order.couponDiscount ?? 0;
  const pointsDiscount = order.pointsDiscount ?? 0;
  const pointsUsed = order.pointsUsed ?? 0;
  const finalPayable = Math.max(0, order.totalPrice);
  const dateAdjustedSubtotal = finalPayable + couponDiscount + pointsDiscount;
  const guestMultiplier = getGuestMultiplier(order.guests);
  const basePrice = pkg?.price ?? Math.round(dateAdjustedSubtotal / guestMultiplier);
  const marketBenchmarkPrice = pkg
    ? Math.round(getPackageMarketBenchmark(pkg) * guestMultiplier)
    : Math.round(dateAdjustedSubtotal * 1.28);

  return {
    packageBasePrice: basePrice,
    guestMultiplier,
    subtotalBeforeDateFactor: Math.round(basePrice * guestMultiplier),
    dateFactorMultiplier: 1,
    dateFactorLabel: '锁定下单快照价',
    dateAdjustedSubtotal,
    couponDiscount,
    pointsUsed,
    pointsDiscount,
    finalPayable,
    marketBenchmarkPrice,
    snapshotAt: order.paidAt || `${order.checkInDate}T09:00:00.000Z`,
  };
}

export function calculateOrderRefundQuote(
  order: BookingOrder,
  disputedStepIds: string[] = []
): RefundQuoteResult {
  const snapshot = getFallbackPriceSnapshot(order);
  const totalPaid = snapshot.finalPayable;
  const steps = order.steps;
  const totalStepsCount = Math.max(1, steps.length);
  const perStepValue = Math.round(totalPaid / totalStepsCount);

  const verifiedSteps = steps.filter((s) => s.verified);
  const disputedSet = new Set(
    disputedStepIds.filter((id) => verifiedSteps.some((s) => s.id === id))
  );
  const undisputedVerifiedCount = verifiedSteps.filter(
    (s) => !disputedSet.has(s.id)
  ).length;
  const disputedCount = disputedSet.size;
  const unusedStepsCount = steps.length - verifiedSteps.length;

  let verifiedDeduction = 0;
  if (undisputedVerifiedCount > 0) {
    if (undisputedVerifiedCount === steps.length) {
      verifiedDeduction = totalPaid;
    } else {
      verifiedDeduction = Math.min(
        totalPaid,
        Math.round((totalPaid * undisputedVerifiedCount) / totalStepsCount)
      );
    }
  }

  const disputedAmount =
    disputedCount > 0
      ? Math.min(
          Math.max(0, totalPaid - verifiedDeduction),
          Math.round((totalPaid * disputedCount) / totalStepsCount)
        )
      : 0;

  // 若已全部未核销或有争议项，免收平台退改协调费；仅当部分无争议核销时按剩余未消费部分收 3% 服务成本费
  const remainingUnconsumed = Math.max(0, totalPaid - verifiedDeduction - disputedAmount);
  const serviceFee =
    undisputedVerifiedCount > 0 && unusedStepsCount > 0
      ? Math.min(remainingUnconsumed, Math.round(remainingUnconsumed * 0.03))
      : 0;

  const baseUnverifiedRefund = Math.max(0, remainingUnconsumed - serviceFee);
  // 争议仲裁阶段暂先把无争议未核销款与争议仲裁备用额透明列出，仲裁通过后退还总额 = baseUnverifiedRefund + disputedAmount
  const estimatedRefundAmount = baseUnverifiedRefund + disputedAmount;

  const mode: 'full' | 'partial' | 'disputed' =
    disputedCount > 0
      ? 'disputed'
      : verifiedSteps.length === 0
      ? 'full'
      : 'partial';

  const couponReturnable = Boolean(order.couponId) && verifiedSteps.length === 0;
  const refundRatio = totalPaid > 0 ? estimatedRefundAmount / totalPaid : 1;
  const returnedPoints =
    snapshot.pointsUsed > 0
      ? verifiedSteps.length === 0
        ? snapshot.pointsUsed
        : Math.round(snapshot.pointsUsed * refundRatio)
      : 0;
  const earnedPoints = order.pointsEarned ?? Math.floor(totalPaid / POINTS_EARN_DIVISOR);
  const deductedEarnedPoints =
    order.paidAt || order.status !== 'pending_payment'
      ? Math.round(earnedPoints * refundRatio)
      : 0;

  const stepBreakdown = steps.map((step, idx) => {
    const isLast = idx === steps.length - 1;
    const stepUnit = isLast
      ? Math.max(0, totalPaid - perStepValue * (steps.length - 1))
      : perStepValue;
    const isDisputed = disputedSet.has(step.id);

    if (!step.verified) {
      return {
        stepId: step.id,
        title: step.title,
        merchant: step.merchant,
        verified: false,
        disputed: false,
        unitValue: stepUnit,
        refundableValue: stepUnit,
        tag: '未核销 · 100%可退',
      };
    }
    if (isDisputed) {
      return {
        stepId: step.id,
        title: step.title,
        merchant: step.merchant,
        verified: true,
        disputed: true,
        unitValue: stepUnit,
        refundableValue: stepUnit,
        tag: '申诉冻结 · 待仲裁全退',
      };
    }
    return {
      stepId: step.id,
      title: step.title,
      merchant: step.merchant,
      verified: true,
      disputed: false,
      unitValue: stepUnit,
      refundableValue: 0,
      tag: '已核销消费 · 不可退',
    };
  });

  return {
    mode,
    totalPaid,
    totalStepsCount: steps.length,
    verifiedStepsCount: verifiedSteps.length,
    unusedStepsCount,
    disputedCount,
    perStepValue,
    verifiedDeduction,
    serviceFee,
    disputedAmount,
    estimatedRefundAmount,
    couponReturnable,
    returnedPoints,
    deductedEarnedPoints,
    stepBreakdown,
  };
}
