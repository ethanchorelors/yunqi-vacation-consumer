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
    issuerLevel: 'platform',
    issuerName: '云栖度假平台（演示）',
    applicableProducts: ['云栖度假全场一价全包套餐'],
    usageTimeLimit: '在有效期内下单时使用，需满足满 ¥1,500 门槛。',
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
    issuerLevel: 'tenant',
    issuerName: '云栖精选度假计划（示例租户）',
    applicableProducts: ['云栖精选山海度假套餐（示例范围）'],
    usageTimeLimit: '在有效期内下单时使用，需满足满 ¥2,000 门槛。',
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
    issuerLevel: 'platform',
    issuerName: '云栖度假平台（演示）',
    applicableProducts: ['亲子主题套餐', '情侣主题套餐', '私享度假套餐'],
    usageTimeLimit: '在有效期内下单时使用，需满足满 ¥1,200 门槛，最高抵扣 ¥380。',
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
    issuerLevel: 'platform',
    issuerName: '云栖度假平台（演示）',
    applicableProducts: ['云栖度假全场一价全包套餐'],
    usageTimeLimit: '在有效期内下单时使用，无消费门槛。',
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
    issuerLevel: 'merchant',
    issuerName: '海岛度假合作商家（示例商家）',
    applicableProducts: ['海岛早鸟度假套餐（示例范围）'],
    usageTimeLimit: '仅演示已使用记录；原规则为有效期内下单并满足满 ¥1,800 门槛。',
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
    issuerLevel: 'merchant',
    issuerName: '云栖山野旅居合作商家（示例商家）',
    applicableProducts: ['春季赏花主题套餐（示例范围）'],
    usageTimeLimit: '仅限券面有效期内预订；当前演示状态为已失效。',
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
    issuerLevel: 'platform',
    issuerName: '云栖度假平台（演示）',
    applicableProducts: ['云栖度假全场一价全包套餐'],
    usageTimeLimit: '领取后在有效期内下单，需满足满 ¥1,500 门槛，最高抵扣 ¥420。',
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
    issuerLevel: 'tenant',
    issuerName: '云栖精选度假计划（示例租户）',
    applicableProducts: ['云栖精选度假套餐（示例范围）'],
    usageTimeLimit: '领取后在有效期内下单，需满足满 ¥1,600 门槛。',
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
    issuerLevel: 'merchant',
    issuerName: '山海度假合作商家（示例商家）',
    applicableProducts: ['私享度假套餐', '团建套餐', '亲子套餐'],
    usageTimeLimit: '领取后在有效期内下单，需满足满 ¥2,200 门槛。',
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
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parseLocalDay = (value?: string): Date | null => {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;
    const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return parsed.getFullYear() === Number(match[1]) &&
      parsed.getMonth() === Number(match[2]) - 1 &&
      parsed.getDate() === Number(match[3])
      ? parsed
      : null;
  };

  if (coupon.status === 'used') {
    return { eligible: false, reason: '已使用', discount: 0 };
  }
  const validFrom = coupon.validFrom ? parseLocalDay(coupon.validFrom) : null;
  if (coupon.validFrom && !validFrom) {
    return { eligible: false, reason: '生效日期信息无效', discount: 0 };
  }
  if (validFrom && validFrom > todayStart) {
    return { eligible: false, reason: `${coupon.validFrom} 起生效`, discount: 0 };
  }
  const validUntil = parseLocalDay(coupon.validUntil);
  if (!validUntil) {
    return { eligible: false, reason: '有效期信息无效', discount: 0 };
  }
  if (coupon.status === 'expired' || validUntil < todayStart) {
    return { eligible: false, reason: '已过期', discount: 0 };
  }
  if (coupon.status !== 'available') {
    return { eligible: false, reason: '当前不可使用', discount: 0 };
  }

  if (coupon.applicableProducts?.length) {
    if (!pkg) {
      return { eligible: false, reason: '请先选择套餐以核对适用范围', discount: 0 };
    }
    const matchesProduct = coupon.applicableProducts.some((scope) => {
      const rule = scope.trim();
      if (!rule) return false;
      // 精确套餐名/ID；自然语言仅支持明确列出的演示规则。
      if (rule === pkg.id || rule === pkg.title) return true;
      if (/一价全包/.test(rule)) {
        return /一价全包/.test(`${pkg.title} ${pkg.subtitle ?? ''} ${pkg.summary}`);
      }
      const sceneRule: Record<string, PackageItem['scenes'][number]> = {
        '亲子主题套餐': 'family',
        '亲子套餐': 'family',
        '情侣主题套餐': 'couple',
        '情侣套餐': 'couple',
        '私享度假套餐': 'private',
        '团建套餐': 'team',
      };
      const requiredScene = sceneRule[rule];
      return requiredScene ? pkg.scenes.includes(requiredScene) : false;
    });
    if (!matchesProduct) {
      return { eligible: false, reason: `不适用于「${pkg.title}」`, discount: 0 };
    }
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

  if (
    pkg &&
    coupon.applicableThemes?.length &&
    !coupon.applicableThemes.includes(pkg.theme)
  ) {
    return { eligible: false, reason: '不适用于该度假主题', discount: 0 };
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
