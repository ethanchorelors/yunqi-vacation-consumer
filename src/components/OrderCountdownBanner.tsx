import React, { useMemo } from 'react';
import { CheckCircle2, Clock, Lock, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BookingOrder } from '../types/resort';
import { BookingOrderLifecycle } from '../utils/bookingOrderLifecycle';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { computePreTripCountdown } from '../utils/preTripEngine';

interface OrderCountdownBannerProps {
  order: BookingOrder;
  locale?: ItineraryLocale;
  nowMs?: number;
  powerSavingMode?: boolean;
  isStaticDemo?: boolean;
}

export const OrderCountdownBanner: React.FC<OrderCountdownBannerProps> = ({
  order,
  locale = 'zh',
  nowMs,
  powerSavingMode = false,
  isStaticDemo = false,
}) => {
  const isEn = locale === 'en';
  const isPendingPayment = order.status === 'pending_payment';
  const effectiveNow = nowMs ?? Date.now();

  const info = useMemo(
    () => computePreTripCountdown(order, effectiveNow),
    [order, effectiveNow]
  );

  const lifecycleInfo = useMemo(
    () => BookingOrderLifecycle.inspect(order, effectiveNow, locale),
    [order, effectiveNow, locale]
  );

  if (info.phase === 'ended' && order.status === 'completed') {
    return null;
  }

  const bannerKey = isPendingPayment
    ? 'pending-payment-lock'
    : `active-${info.phase}`;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isPendingPayment ? (
        <motion.div
          key={bannerKey}
          initial={powerSavingMode ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: powerSavingMode ? 0.1 : 0.2, ease: APPLE_EASE }}
          className="px-3.5 py-2 border-b border-amber-200/80 dark:border-amber-800/45 flex items-center justify-between gap-2 text-[11px] bg-amber-50/90 text-amber-950 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <div className="flex items-center gap-1.5 min-w-0 font-extrabold">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
            <span className="truncate">
              {isEn
                ? isStaticDemo
                  ? 'Local demo order · no hold or payment'
                  : 'Locked · Awaiting Payment'
                : isStaticDemo
                  ? '本机演示订单 · 不会锁价或扣款'
                  : '待支付锁价中 · 付款后签发凭证'}
            </span>
          </div>
          <span className="text-[10px] font-bold opacity-90 truncate tabular-nums shrink-0">
            {isStaticDemo
              ? isEn
                ? `${order.checkInDate} · demo only`
                : `${order.checkInDate} 入住 · 演示记录`
              : isEn
                ? `${order.checkInDate} · ${lifecycleInfo.deadline.remainingTextEn}`
                : `${order.checkInDate} 入住 · 剩 ${lifecycleInfo.deadline.remainingTextZh}`}
          </span>
        </motion.div>
      ) : (
        <motion.div
          key={bannerKey}
          initial={powerSavingMode ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: powerSavingMode ? 0.1 : 0.22, ease: APPLE_EASE }}
          className={`px-3.5 py-2 border-b border-[var(--line2)] flex items-center justify-between gap-2 text-[11px] ${
            info.phase === 'ongoing'
              ? 'bg-emerald-50/75 text-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200'
              : info.urgentPreTrip
              ? 'bg-amber-50/80 text-amber-950 dark:bg-amber-950/35 dark:text-amber-200'
              : 'bg-[var(--pri-xl)]/70 text-[var(--pri-d)] dark:text-[var(--pri)]'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 font-extrabold">
            {info.phase === 'ongoing' ? (
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : info.phase === 'ended' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Clock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {isEn ? info.labelEn : info.labelZh}
            </span>
          </div>

          <span className="text-[10px] font-semibold opacity-85 truncate tabular-nums shrink-0">
            {isEn ? info.subLabelEn : info.subLabelZh}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
