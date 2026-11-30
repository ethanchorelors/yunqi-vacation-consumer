import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Gift,
  Info,
  PackageCheck,
  TicketPercent,
  X,
} from 'lucide-react';
import { SegmentedSlidePill } from './MotionPrimitives';
import {
  CLAIMABLE_PROMO_CATALOG,
  calculateCouponDiscount,
  getCouponExpiryInfo,
} from '../data/couponsData';
import {
  CouponIssuerLevel,
  CouponItem,
  CouponStatus,
  PackageItem,
} from '../types/resort';

type CouponTabFilter = 'all' | CouponStatus;

interface CouponModuleProps {
  coupons: CouponItem[];
  mode: 'profile' | 'checkout';
  pkg?: PackageItem;
  subtotal?: number;
  selectedCouponId?: string | null;
  onSelectCoupon?: (coupon: CouponItem | null) => void;
  onClaimCouponCode?: (code: string) => boolean;
  onUseCoupon?: (coupon: CouponItem) => void;
  onGoToDiscover?: () => void;
  onGoToOrder?: (orderId: string) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
}

export const CouponModule: React.FC<CouponModuleProps> = ({
  coupons,
  mode,
  pkg,
  subtotal = 0,
  selectedCouponId = null,
  onSelectCoupon,
  onClaimCouponCode,
  onUseCoupon,
  onGoToDiscover,
  onGoToOrder,
  onNotify,
}) => {
  const [statusTab, setStatusTab] = useState<CouponTabFilter>(
    mode === 'checkout' ? 'available' : 'all'
  );
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [showAllExpanded, setShowAllExpanded] = useState(false);
  const [selectedCouponDetails, setSelectedCouponDetails] =
    useState<CouponItem | null>(null);

  useEffect(() => {
    if (!selectedCouponDetails) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedCouponDetails(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCouponDetails]);

  const issuerLabels: Record<CouponIssuerLevel, string> = {
    platform: '平台券',
    tenant: '租户券',
    merchant: '商家券',
  };
  const getDiscountSummary = (coupon: CouponItem) =>
    coupon.discountType === 'amount'
      ? coupon.minSpend > 0
        ? `满 ¥${coupon.minSpend.toLocaleString()} 减 ¥${coupon.discountValue.toLocaleString()}`
        : `无门槛立减 ¥${coupon.discountValue.toLocaleString()}`
      : `${(coupon.discountValue / 10).toFixed(coupon.discountValue % 10 === 0 ? 0 : 1)} 折${coupon.maxDiscount ? `，最高抵扣 ¥${coupon.maxDiscount.toLocaleString()}` : ''}${coupon.minSpend > 0 ? `，满 ¥${coupon.minSpend.toLocaleString()} 可用` : ''}`;

  const availableCoupons = useMemo(
    () =>
      coupons.filter(
        (c) => c.status === 'available' && !getCouponExpiryInfo(c).isExpired
      ),
    [coupons]
  );
  const usedCoupons = useMemo(
    () => coupons.filter((c) => c.status === 'used'),
    [coupons]
  );
  const expiredCoupons = useMemo(
    () =>
      coupons.filter(
        (c) =>
          c.status === 'expired' ||
          (c.status === 'available' && getCouponExpiryInfo(c).isExpired)
      ),
    [coupons]
  );

  const filteredCoupons = useMemo(() => {
    const base =
      statusTab === 'available'
        ? availableCoupons
        : statusTab === 'used'
        ? usedCoupons
        : statusTab === 'expired'
        ? expiredCoupons
        : coupons;

    if (mode !== 'checkout') {
      return [...base].sort((a, b) => {
        const expA = getCouponExpiryInfo(a);
        const expB = getCouponExpiryInfo(b);
        const rank = (cpn: CouponItem, exp: ReturnType<typeof getCouponExpiryInfo>) => {
          if (cpn.status === 'available' && exp.isExpiringSoon) return 0;
          if (cpn.status === 'available' && !exp.isExpired) return 1;
          if (cpn.status === 'used') return 2;
          return 3;
        };
        const rA = rank(a, expA);
        const rB = rank(b, expB);
        if (rA !== rB) return rA - rB;
        if (expA.isExpiringSoon && expB.isExpiringSoon) {
          return (expA.daysRemaining ?? 99) - (expB.daysRemaining ?? 99);
        }
        return 0;
      });
    }

    return [...base].sort((a, b) => {
      const evalA = calculateCouponDiscount(a, subtotal, pkg);
      const evalB = calculateCouponDiscount(b, subtotal, pkg);
      if (evalA.eligible !== evalB.eligible) return evalA.eligible ? -1 : 1;
      return evalB.discount - evalA.discount;
    });
  }, [
    statusTab,
    coupons,
    availableCoupons,
    usedCoupons,
    expiredCoupons,
    mode,
    subtotal,
    pkg,
  ]);

  const visibleCoupons =
    mode === 'profile' && !showAllExpanded
      ? filteredCoupons.slice(0, 3)
      : filteredCoupons;

  const unclaimedPromoCodes = useMemo(() => {
    const owned = new Set(coupons.map((c) => c.code.toUpperCase()));
    return Object.values(CLAIMABLE_PROMO_CATALOG).filter(
      (item) => !owned.has(item.code.toUpperCase())
    );
  }, [coupons]);

  return (
    <div className="space-y-3">
      {onClaimCouponCode && (
        <div className="space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!promoCodeInput.trim()) {
                onNotify?.('请输入优惠券兑换码', 'warning');
                return;
              }
              if (onClaimCouponCode(promoCodeInput)) {
                setPromoCodeInput('');
                setStatusTab(mode === 'checkout' ? 'available' : 'all');
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
              placeholder="输入口令码兑换（如 YUNQI88 / VIP200）"
              aria-label="输入优惠券兑换码"
              className="flex-1 min-w-0 min-h-[40px] px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)] placeholder:text-[var(--tx3)] uppercase"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[var(--pri-d)] text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              兑换
            </button>
          </form>

          {unclaimedPromoCodes.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--acc)] whitespace-nowrap shrink-0">
                <Gift className="w-3 h-3 shrink-0" />
                <span>限时领券：</span>
              </span>
              {unclaimedPromoCodes.map((promo) => (
                <div
                  key={promo.id}
                  className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--acc-l)] border border-[var(--acc)]/25 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (onClaimCouponCode(promo.code)) {
                        setStatusTab(mode === 'checkout' ? 'available' : 'all');
                      }
                    }}
                    className="px-2.5 py-1.5 text-[10.5px] font-bold text-[var(--acc-d)] dark:text-[var(--acc)] whitespace-nowrap cursor-pointer"
                  >
                    + 领「{promo.code}」
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCouponDetails({ ...promo, status: 'available' })
                    }
                    aria-label={`查看「${promo.title}」详情`}
                    className="px-2.5 py-1.5 border-l border-[var(--acc)]/20 text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap cursor-pointer"
                  >
                    详情
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        role="tablist"
        aria-label="优惠券使用状态筛选"
        className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-x-auto no-scrollbar"
      >
        {(
          [
            { key: 'all', label: `全部 (${coupons.length})` },
            { key: 'available', label: `可使用 (${availableCoupons.length})` },
            { key: 'used', label: `已使用 (${usedCoupons.length})` },
            { key: 'expired', label: `已失效 (${expiredCoupons.length})` },
          ] as Array<{ key: CouponTabFilter; label: string }>
        ).map((tab) => {
          const active = statusTab === tab.key;
          return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatusTab(tab.key);
                  setShowAllExpanded(false);
                }}
                className={`relative flex-1 min-w-fit min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'text-white'
                    : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill layoutId={`coupon-tab-${mode}`} />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
          );
        })}
      </div>

      {visibleCoupons.length === 0 ? (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 text-center text-xs text-[var(--tx2)]">
          {statusTab === 'available'
            ? '当前暂无可用优惠券，可输入上方口令码领取新礼券。'
            : statusTab === 'used'
            ? '暂无已使用的优惠券记录。'
            : statusTab === 'expired'
            ? '暂无已失效优惠券。'
            : '当前暂未持有优惠券。'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleCoupons.map((cpn) => {
            const expiryInfo = getCouponExpiryInfo(cpn);
            const isExpired = expiryInfo.isExpired;
            const isUsed = cpn.status === 'used';
            const isAvailable = cpn.status === 'available' && !isExpired;
            const isExpiringSoon = isAvailable && expiryInfo.isExpiringSoon;
            const evalRes =
              mode === 'checkout'
                ? calculateCouponDiscount(cpn, subtotal, pkg)
                : null;
            const isSelected = mode === 'checkout' && selectedCouponId === cpn.id;
            const statusText = isAvailable
              ? '可使用'
              : isUsed
              ? '已使用'
              : '已失效';

            return (
              <article
                key={cpn.id}
                className={`rounded-2xl border overflow-hidden flex items-stretch transition-colors ${
                  isExpiringSoon ? 'coupon-expiring-glow' : ''
                } ${
                  isSelected
                    ? 'bg-[var(--pri-xl)] border-[var(--pri-d)] shadow-xs'
                    : isExpiringSoon
                    ? 'bg-[var(--card)] border-red-400/55 dark:border-red-500/45'
                    : isAvailable
                    ? 'bg-[var(--card)] border-[var(--line)]'
                    : 'bg-[var(--card)]/75 border-[var(--line2)] opacity-75'
                }`}
              >
                {/* 左侧面额区 */}
                <div
                  className={`w-24 shrink-0 px-2 py-3 flex flex-col items-center justify-center text-center border-r border-dashed ${
                    isExpiringSoon
                      ? 'border-red-300/65 dark:border-red-500/35 bg-red-50/75 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                      : isAvailable
                      ? 'border-[var(--line)] bg-[var(--acc-l)]/55 text-[var(--acc-d)] dark:text-[var(--acc)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx3)]'
                  }`}
                >
                  <div className="text-lg font-extrabold tabular-nums leading-none">
                    {cpn.discountType === 'amount' ? (
                      <>
                        <span className="text-xs">¥</span>
                        {cpn.discountValue}
                      </>
                    ) : (
                      <>
                        {(cpn.discountValue / 10).toFixed(
                          cpn.discountValue % 10 === 0 ? 0 : 1
                        )}
                        <span className="text-xs ml-0.5">折</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] font-bold tabular-nums">
                    {cpn.minSpend > 0 ? `满¥${cpn.minSpend}` : '无门槛'}
                  </div>
                </div>

                {/* 右侧信息与状态操作区 */}
                <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-[var(--tx)] truncate">
                        {cpn.title}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isExpiringSoon && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 border border-red-200/80 dark:border-red-500/35 text-red-600 dark:text-red-400 text-[10px] font-extrabold leading-none whitespace-nowrap">
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                            <span>即将过期</span>
                          </span>
                        )}
                        <span
                          className={`text-[10.5px] font-extrabold whitespace-nowrap ${
                            isExpiringSoon
                              ? 'text-red-600 dark:text-red-400'
                              : isAvailable
                              ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                              : isUsed
                              ? 'text-[var(--tx2)]'
                              : 'text-[var(--tx3)]'
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10.5px] text-[var(--tx2)] leading-snug">
                      {cpn.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--line2)]">
                    <div
                      className={`min-w-0 text-[10px] tabular-nums truncate ${
                        isExpiringSoon
                          ? 'text-red-600 dark:text-red-400 font-bold'
                          : 'text-[var(--tx3)]'
                      }`}
                    >
                      {isUsed && cpn.usedOrderId
                        ? `用于 ${cpn.usedOrderId}`
                        : isExpired
                        ? `已于 ${cpn.validUntil} 过期`
                        : isExpiringSoon && expiryInfo.urgencyLabel
                        ? `${expiryInfo.urgencyLabel} · 有效期至 ${cpn.validUntil}`
                        : `有效期至 ${cpn.validUntil}`}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCouponDetails(cpn)}
                        aria-label={`查看「${cpn.title}」详情`}
                        className="px-2 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[10px] font-bold text-[var(--tx2)] cursor-pointer min-h-[32px] inline-flex items-center gap-1"
                      >
                        <Info className="w-3 h-3" />
                        <span>详情</span>
                      </button>
                    {mode === 'checkout' && onSelectCoupon ? (
                      evalRes?.eligible ? (
                        <button
                          type="button"
                          onClick={() => onSelectCoupon(cpn)}
                          className={`px-3 py-1 rounded-full text-[10.5px] font-extrabold cursor-pointer shrink-0 min-h-[32px] inline-flex items-center gap-1 ${
                            isSelected
                              ? 'bg-[var(--pri-d)] text-white'
                              : 'bg-[var(--acc)] text-white'
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="w-3 h-3" />}
                          <span>
                            {isSelected
                              ? `已选 -¥${evalRes.discount}`
                              : `使用 -¥${evalRes.discount}`}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-[var(--tx3)] shrink-0">
                          {evalRes?.reason || '不可用'}
                        </span>
                      )
                    ) : isAvailable && (onUseCoupon || onGoToDiscover) ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUseCoupon ? onUseCoupon(cpn) : onGoToDiscover?.()
                        }
                        className="px-3 py-1 rounded-full bg-[var(--pri-d)] text-white text-[10.5px] font-extrabold cursor-pointer shrink-0 min-h-[32px] inline-flex items-center gap-1"
                      >
                        <TicketPercent className="w-3 h-3" />
                        <span>去使用</span>
                      </button>
                    ) : isUsed && cpn.usedOrderId && onGoToOrder ? (
                      <button
                        type="button"
                        onClick={() => onGoToOrder(cpn.usedOrderId!)}
                        className="px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer shrink-0 min-h-[32px]"
                      >
                        查看订单
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-[var(--tx3)] shrink-0">
                        {cpn.scopeLabel}
                      </span>
                    )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {mode === 'profile' && filteredCoupons.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllExpanded((v) => !v)}
              className="w-full min-h-[42px] py-2 rounded-2xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer hover:bg-[var(--bg)] transition-colors"
            >
              {showAllExpanded
                ? '收起部分优惠券'
                : `展开全部 ${filteredCoupons.length} 张优惠券`}
            </button>
          )}
        </div>
      )}

      {mode === 'checkout' && onSelectCoupon && (
        <button
          type="button"
          onClick={() => onSelectCoupon(null)}
          className={`w-full min-h-[42px] px-3 py-2 rounded-2xl border text-xs font-bold text-center cursor-pointer transition-colors ${
            selectedCouponId === null
              ? 'bg-[var(--pri-xl)] border-[var(--pri-d)] text-[var(--pri-d)] dark:text-[var(--pri)]'
              : 'bg-[var(--card)] border-[var(--line)] text-[var(--tx2)]'
          }`}
        >
          暂不使用优惠券
        </button>
      )}

      {selectedCouponDetails && (() => {
        const coupon = selectedCouponDetails;
        const issuerLevel = coupon.issuerLevel ?? 'platform';
        const statusLabel =
          coupon.status === 'available'
            ? '可使用'
            : coupon.status === 'used'
            ? '已使用'
            : '已失效';
        const products =
          coupon.applicableProducts?.length
            ? coupon.applicableProducts.join('、')
            : coupon.scopeLabel;
        const period = coupon.validFrom
          ? `${coupon.validFrom} 至 ${coupon.validUntil}`
          : `领取后生效 · 有效期至 ${coupon.validUntil}`;

        return (
          <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-5">
            <button
              type="button"
              aria-label="关闭优惠券详情"
              onClick={() => setSelectedCouponDetails(null)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px] cursor-default"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="coupon-detail-title"
              className="relative w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border border-[var(--line)] bg-[var(--card)] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--acc-l)] px-2.5 py-1 text-[10px] font-extrabold text-[var(--acc-d)] dark:text-[var(--acc)]">
                    <TicketPercent className="h-3 w-3" /> 优惠券详情
                  </span>
                  <h3
                    id="coupon-detail-title"
                    className="mt-3 text-base font-extrabold leading-snug text-[var(--tx)]"
                  >
                    {coupon.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--tx2)]">
                    {coupon.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCouponDetails(null)}
                  aria-label="关闭详情"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--tx2)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--acc)]/20 bg-[var(--acc-l)]/55 p-4">
                <div className="text-[10px] font-bold text-[var(--tx2)]">券类型与门槛</div>
                <div className="mt-1 text-sm font-extrabold text-[var(--acc-d)] dark:text-[var(--acc)]">
                  {getDiscountSummary(coupon)}
                </div>
                <div className="mt-1 text-[10px] text-[var(--tx2)]">
                  优惠码：{coupon.code}
                </div>
              </div>

              <dl className="mt-3 space-y-2.5">
                <div className="flex gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/65 p-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold text-[var(--tx3)]">发放方</dt>
                    <dd className="mt-0.5 text-xs font-bold text-[var(--tx)]">
                      {issuerLabels[issuerLevel]} · {coupon.issuerName ?? '云栖度假平台（演示）'}
                    </dd>
                  </div>
                </div>
                <div className="flex gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/65 p-3">
                  <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold text-[var(--tx3)]">适用产品</dt>
                    <dd className="mt-0.5 text-xs font-bold leading-relaxed text-[var(--tx)]">
                      {products}
                    </dd>
                    {coupon.applicableScenes?.length ? (
                      <dd className="mt-1 text-[10px] text-[var(--tx2)]">
                        使用范围：{coupon.scopeLabel}
                      </dd>
                    ) : null}
                  </div>
                </div>
                <div className="flex gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/65 p-3">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold text-[var(--tx3)]">有效时间</dt>
                    <dd className="mt-0.5 text-xs font-bold text-[var(--tx)]">{period}</dd>
                    <dd className="mt-1 text-[10px] leading-relaxed text-[var(--tx2)]">
                      {coupon.usageTimeLimit ?? '请在有效期内使用，并按券面门槛及适用范围抵扣。'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/65 p-3">
                  <div>
                    <div className="text-[10px] font-bold text-[var(--tx3)]">当前状态</div>
                    <div className="mt-0.5 text-xs font-bold text-[var(--tx)]">{statusLabel}</div>
                  </div>
                  {coupon.status === 'used' && coupon.usedAt ? (
                    <span className="text-[10px] text-[var(--tx2)]">使用于 {coupon.usedAt}</span>
                  ) : null}
                </div>
              </dl>

              <p className="mt-3 flex gap-2 rounded-xl bg-[var(--bg)] px-3 py-2.5 text-[10px] leading-relaxed text-[var(--tx2)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                静态演示数据：发放方、产品范围与券规则均为示例信息，不代表真实商户承诺。
              </p>
            </section>
          </div>
        );
      })()}
    </div>
  );
};
