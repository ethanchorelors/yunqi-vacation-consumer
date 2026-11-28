import { CouponItem, PackageItem } from '../types/resort';

const COUPONS_STORAGE_KEY = 'yunqi_coupons_v1';

function getRelativeDateYmd(offsetDays: number): string {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offsetDays
  );
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${target.getFullYear()}-${mm}-${dd}`;
}

export function getCouponExpiryInfo(
  coupon: CouponItem,
  nowDate: Date = new Date()
): {
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  urgencyLabel: string | null;
} {
  if (coupon.status === 'used') {
    return {
      daysRemaining: null,
      isExpired: false,
      isExpiringSoon: false,
      urgencyLabel: null,
    };
  }

  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(coupon.validUntil.trim());
  if (!m) {
    return {
      daysRemaining: null,
      isExpired: coupon.status === 'expired',
      isExpiringSoon: false,
      urgencyLabel: null,
    };
  }

  const todayStart = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const expiryDayStart = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3])
  ).getTime();
  const daysRemaining = Math.round(
    (expiryDayStart - todayStart) / (1000 * 60 * 60 * 24)
  );

  const isExpired = coupon.status === 'expired' || daysRemaining < 0;
  const isExpiringSoon =
    !isExpired &&
    coupon.status === 'available' &&
    daysRemaining >= 0 &&
    daysRemaining < 7;

  let urgencyLabel: string | null = null;
  if (isExpiringSoon) {
    if (daysRemaining === 0) urgencyLabel = '今日到期';
    else if (daysRemaining === 1) urgencyLabel = '明日到期';
    else urgencyLabel = `仅剩 ${daysRemaining} 天`;
  }

  return {
    daysRemaining,
    isExpired,
    isExpiringSoon,
    urgencyLabel,
  };
}

export const INITIAL_COUPONS: CouponItem[] = [
  {
    id: 'cpn-flash-160',
    code: 'AUTUMN160',
    title: '晚秋山海倒计时立减券',
    subtitle: '满 ¥1,500 立减 ¥160 · 7 天内过期，预订即时抵扣',
    discountType: 'amount',
    discountValue: 160,
    minSpend: 1500,
    validUntil: getRelativeDateYmd(4),
    status: 'available',
    scopeLabel: '全场套餐通用',
  },
  {
    id: 'cpn-autumn-300',
    code: 'AUTUMN300',
    title: '金秋山海全包立减券',
    subtitle: '满 ¥2,000 立减 ¥300 · 住食玩行核销通用',
    discountType: 'amount',
    discountValue: 300,
    minSpend: 2000,
    validUntil: '2026-12-31',
    status: 'available',
    scopeLabel: '全场套餐通用',
  },
  {
    id: 'cpn-member-90',
    code: 'MEMBER90',
    title: '云栖会员 9 折礼遇券',
    subtitle: '9 折专享（最高抵扣 ¥380）· 满 ¥1,200 可用',
    discountType: 'percent',
    discountValue: 90,
    minSpend: 1200,
    maxDiscount: 380,
    validUntil: '2026-12-20',
    status: 'available',
    scopeLabel: '会员专享 · 亲子/情侣可用',
    applicableScenes: ['family', 'couple', 'private'],
  },
  {
    id: 'cpn-newcomer-120',
    code: 'YUNQI120',
    title: '一价全包无门槛体验券',
    subtitle: '任意一价全包度假套餐直减 ¥120',
    discountType: 'amount',
    discountValue: 120,
    minSpend: 0,
    validUntil: '2026-12-31',
    status: 'available',
    scopeLabel: '无门槛通用',
  },
  {
    id: 'cpn-used-summer',
    code: 'SUMMER180',
    title: '初夏海岛早鸟满减券',
    subtitle: '满 ¥1,800 减 ¥180 · 已用于历史行程核销',
    discountType: 'amount',
    discountValue: 180,
    minSpend: 1800,
    validUntil: '2026-10-31',
    status: 'used',
    scopeLabel: '全场套餐通用',
    usedOrderId: 'YQ-20261012-7741',
    usedAt: '2026-10-12',
  },
  {
    id: 'cpn-expired-spring',
    code: 'SPRING150',
    title: '踏青赏花季专享券',
    subtitle: '满 ¥1,500 减 ¥150 · 仅限春季赏花主题',
    discountType: 'amount',
    discountValue: 150,
    minSpend: 1500,
    validUntil: '2026-06-30',
    status: 'expired',
    scopeLabel: '已过有效期',
  },
];

export const CLAIMABLE_PROMO_CATALOG: Record<
  string,
  Omit<CouponItem, 'status'>
> = {
  YUNQI88: {
    id: 'cpn-promo-yunqi88',
    code: 'YUNQI88',
    title: '云栖密友 88 折专属礼券',
    subtitle: '88 折立抵（最高减 ¥420）· 满 ¥1,500 可用',
    discountType: 'percent',
    discountValue: 88,
    minSpend: 1500,
    maxDiscount: 420,
    validUntil: '2026-12-31',
    scopeLabel: '密友口令专享',
  },
  VIP200: {
    id: 'cpn-promo-vip200',
    code: 'VIP200',
    title: '贵宾专享立减 ¥200 券',
    subtitle: '满 ¥1,600 减 ¥200 · 可与套餐立省叠加',
    discountType: 'amount',
    discountValue: 200,
    minSpend: 1600,
    validUntil: '2026-12-31',
    scopeLabel: '贵宾权益通用',
  },
  SEA2026: {
    id: 'cpn-promo-sea2026',
    code: 'SEA2026',
    title: '山海避世减 ¥260 礼券',
    subtitle: '满 ¥2,200 减 ¥260 · 私享/团建/亲子通用',
    discountType: 'amount',
    discountValue: 260,
    minSpend: 2200,
    validUntil: '2026-12-31',
    scopeLabel: '山海季限定',
  },
};

function normalizeCouponStatuses(list: CouponItem[]): CouponItem[] {
  return list.map((cpn) => {
    const info = getCouponExpiryInfo(cpn);
    if (cpn.status === 'available' && info.isExpired) {
      return { ...cpn, status: 'expired' };
    }
    return cpn;
  });
}

export function loadInitialCoupons(): CouponItem[] {
  if (typeof window === 'undefined') return INITIAL_COUPONS;
  try {
    const raw = window.localStorage.getItem(COUPONS_STORAGE_KEY);
    if (!raw) return normalizeCouponStatuses(INITIAL_COUPONS);
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return normalizeCouponStatuses(INITIAL_COUPONS);
    }
    const existing = parsed as CouponItem[];
    const flashSeed = INITIAL_COUPONS.find((c) => c.id === 'cpn-flash-160');
    const merged =
      flashSeed && !existing.some((c) => c.id === flashSeed.id)
        ? [flashSeed, ...existing]
        : existing;
    return normalizeCouponStatuses(merged);
  } catch {
    return normalizeCouponStatuses(INITIAL_COUPONS);
  }
}

export function saveCoupons(coupons: CouponItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(coupons));
  } catch {
    // ignore storage errors
  }
}

export function calculateCouponDiscount(
  coupon: CouponItem,
  subtotal: number,
  pkg?: PackageItem
): { eligible: boolean; reason?: string; discount: number } {
  const expiryInfo = getCouponExpiryInfo(coupon);
  if (coupon.status !== 'available' || expiryInfo.isExpired) {
    return {
      eligible: false,
      reason: coupon.status === 'used' ? '已使用' : '已过期',
      discount: 0,
    };
  }

  if (
    pkg &&
    coupon.applicableScenes &&
    coupon.applicableScenes.length > 0 &&
    !coupon.applicableScenes.some((sc) => pkg.scenes.includes(sc))
  ) {
    return {
      eligible: false,
      reason: `仅限${coupon.scopeLabel}`,
      discount: 0,
    };
  }

  if (subtotal < coupon.minSpend) {
    const gap = Math.max(1, coupon.minSpend - subtotal);
    return {
      eligible: false,
      reason: `差 ¥${gap.toLocaleString()} 满 ¥${coupon.minSpend.toLocaleString()} 可用`,
      discount: 0,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'amount') {
    discount = Math.min(subtotal, coupon.discountValue);
  } else {
    const rawOff = Math.round(subtotal * (1 - coupon.discountValue / 100));
    discount = coupon.maxDiscount ? Math.min(rawOff, coupon.maxDiscount) : rawOff;
    discount = Math.min(subtotal, Math.max(0, discount));
  }

  return { eligible: discount > 0, discount };
}

export function findBestAvailableCoupon(
  coupons: CouponItem[],
  subtotal: number,
  pkg?: PackageItem
): { coupon: CouponItem; discount: number } | null {
  let best: { coupon: CouponItem; discount: number } | null = null;
  coupons.forEach((cpn) => {
    const evalRes = calculateCouponDiscount(cpn, subtotal, pkg);
    if (evalRes.eligible && (!best || evalRes.discount > best.discount)) {
      best = { coupon: cpn, discount: evalRes.discount };
    }
  });
  return best;
}
