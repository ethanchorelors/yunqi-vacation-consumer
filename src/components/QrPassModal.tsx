import React, { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, QrCode, Receipt, Star, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { triggerHapticFeedback } from '../utils/haptics';
import {
  AnimatedVerifyIcon,
  ExpandableCollapse,
  MotionSheet,
} from './MotionPrimitives';
import { buildOrderSettlementChain } from '../data/w2AccountData';
import { BookingOrder } from '../types/resort';

interface QrPassModalProps {
  bookings: BookingOrder[];
  focusedOrderId?: string;
  powerSavingMode?: boolean;
  onToggleStepVerified: (orderId: string, stepId: string) => void;
  onOpenReview?: (orderId: string) => void;
  onOpenInvoiceModal?: (order: BookingOrder) => void;
  onClose: () => void;
}

export const QrPassModal: React.FC<QrPassModalProps> = ({
  bookings,
  focusedOrderId,
  powerSavingMode = false,
  onToggleStepVerified,
  onOpenReview,
  onOpenInvoiceModal,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);
  const activeOrders = bookings.filter((b) => b.status === 'active');
  const [pinnedOrderId, setPinnedOrderId] = useState<string | undefined>(
    () => focusedOrderId ?? activeOrders[0]?.id
  );
  const [isHighBrightness, setIsHighBrightness] = useState(false);
  const [copiedCodeFeedback, setCopiedCodeFeedback] = useState(false);
  const qrLongPressTimerRef = useRef<number | null>(null);
  const qrBrightnessTimerRef = useRef<number | null>(null);
  const qrPointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearQrLongPress = () => {
    if (qrLongPressTimerRef.current !== null) {
      window.clearTimeout(qrLongPressTimerRef.current);
      qrLongPressTimerRef.current = null;
    }
    qrPointerStartRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearQrLongPress();
      if (qrBrightnessTimerRef.current !== null) {
        window.clearTimeout(qrBrightnessTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (focusedOrderId) {
      setPinnedOrderId(focusedOrderId);
    }
  }, [focusedOrderId]);

  const pinnedMatch = pinnedOrderId
    ? bookings.find(
        (o) =>
          o.id === pinnedOrderId &&
          (o.status === 'active' || o.status === 'completed')
      )
    : undefined;
  const focusedMatch = focusedOrderId
    ? bookings.find(
        (o) =>
          o.id === focusedOrderId &&
          (o.status === 'active' || o.status === 'completed')
      )
    : undefined;
  const currentOrder = pinnedMatch ?? focusedMatch ?? activeOrders[0];
  const switcherOrders = !focusedOrderId
    ? activeOrders.some((o) => o.id === currentOrder?.id) || !currentOrder
      ? activeOrders
      : [currentOrder, ...activeOrders]
    : [];
  const allStepsVerified = Boolean(
    currentOrder &&
      currentOrder.steps.length > 0 &&
      currentOrder.steps.every((s) => s.verified)
  );

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel={currentOrder?.isDemoOrder ? '演示通行码样式预览（不可实际核销）' : '一价全包统一核销码'}
      dataTheme={currentOrder?.theme}
      powerSavingMode={powerSavingMode}
      showHandle={false}
      backdropClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center"
      sheetClassName="qr-pass-modal-content bg-white/95 dark:bg-[#131d1b]/95 backdrop-blur-xl ring-1 ring-black/5 dark:ring-white/10 w-[calc(100%-16px)] sm:w-full max-w-[350px] sm:max-w-[400px] rounded-2xl sm:rounded-3xl my-2 sm:my-5 p-4 sm:p-5 max-h-[92dvh] overflow-y-auto flex flex-col items-center gap-y-3 sm:gap-y-4 shadow-2xl pb-[max(16px,env(safe-area-inset-bottom))]"
    >
      <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto shrink-0" />

      <div className="w-full flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[var(--tx)] truncate">
            {currentOrder?.isDemoOrder ? '演示通行码样式预览 · 不可核销' : '云栖统一核销通行证'}
          </h2>
          <p className="text-[11px] sm:text-xs text-[var(--tx2)] font-normal truncate mt-0.5">
            {currentOrder?.isDemoOrder ? '仅为本地样式示例，不代表真实支付、库存、商家确认或可实际使用' : '住宿、餐饮、船票与玩乐项目共用此码'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭核销码"
          className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={1.65} />
        </button>
      </div>

      {currentOrder?.isDemoOrder && (
        <div role="note" className="w-full rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
          演示凭证：未连接真实支付、库存或商家核销系统。请勿将此码用于实际入住、消费或核销；下方操作只会在本地模拟状态变化。
        </div>
      )}

      {!currentOrder ? (
        <div className="py-8 text-center text-xs text-[var(--tx2)]">
          当前暂无待核销行程，请先预订度假套餐。
        </div>
      ) : (
        <div className="w-full flex-1 min-h-0 flex flex-col items-center gap-y-3 sm:gap-y-4">
          {switcherOrders.length > 1 && (
            <div className="w-full flex items-center gap-2 overflow-x-auto pb-1 shrink-0 no-scrollbar">
              {switcherOrders.map((ord) => {
                const selected = ord.id === currentOrder.id;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setPinnedOrderId(ord.id)}
                    className={`min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                      selected
                        ? 'bg-[var(--pri-d)] text-white shadow-xs'
                        : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    {ord.destination} · {ord.checkInDate.slice(5)}
                  </button>
                );
              })}
            </div>
          )}
          <div
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              qrPointerStartRef.current = { x: e.clientX, y: e.clientY };
              qrLongPressTimerRef.current = window.setTimeout(() => {
                qrLongPressTimerRef.current = null;
                triggerHapticFeedback('verify', !powerSavingMode);
                setIsHighBrightness(true);
                setCopiedCodeFeedback(true);
                try {
                  void navigator.clipboard?.writeText(currentOrder.qrPassCode);
                } catch {
                  // Clipboard optional
                }
                if (qrBrightnessTimerRef.current !== null) {
                  window.clearTimeout(qrBrightnessTimerRef.current);
                }
                qrBrightnessTimerRef.current = window.setTimeout(() => {
                  setIsHighBrightness(false);
                  setCopiedCodeFeedback(false);
                  qrBrightnessTimerRef.current = null;
                }, 4500);
              }, 420);
            }}
            onPointerMove={(e) => {
              if (!qrPointerStartRef.current) return;
              const dx = Math.abs(e.clientX - qrPointerStartRef.current.x);
              const dy = Math.abs(e.clientY - qrPointerStartRef.current.y);
              if (dx > 10 || dy > 10) {
                clearQrLongPress();
              }
            }}
            onPointerUp={clearQrLongPress}
            onPointerCancel={clearQrLongPress}
            onPointerLeave={clearQrLongPress}
            title={currentOrder?.isDemoOrder ? '长按复制演示码并提亮预览' : '长按二维码复制通行码并提亮'}
            className={`relative overflow-hidden w-full max-w-[260px] sm:max-w-[280px] mx-auto p-3 sm:p-4 rounded-2xl backdrop-blur-sm flex flex-col items-center justify-center text-center shrink-0 select-none transition-all duration-200 ${
              isHighBrightness
                ? 'bg-white ring-2 ring-[var(--pri)] shadow-[0_0_28px_rgba(255,255,255,0.65)]'
                : 'bg-[var(--bg)]/85'
            }`}
          >
            <motion.div
              aria-hidden="true"
              initial={
                shouldReduceMotion ? { opacity: 0.45 } : { opacity: 0.35, scale: 0.88 }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 0.45, scale: 1 }
                  : {
                      opacity: [0.42, 0.98, 0.42],
                      scale: [0.9, 1.16, 0.9],
                    }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0.15 }
                  : {
                      duration: 2.3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
              }
              className="pointer-events-none absolute -inset-6 z-0 bg-[radial-gradient(circle_at_50%_40%,color-mix(in_srgb,var(--pri)_46%,transparent)_0%,color-mix(in_srgb,var(--pri)_22%,transparent)_38%,color-mix(in_srgb,var(--pri)_6%,transparent)_62%,transparent_76%)]"
            />
            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0.72, scale: 0.7 }}
                animate={{
                  opacity: [0.72, 0.2, 0],
                  scale: [0.7, 1.12, 1.38],
                }}
                transition={{
                  duration: 2.3,
                  repeat: Infinity,
                  ease: APPLE_EASE,
                }}
                className="pointer-events-none absolute -inset-6 z-0 bg-[radial-gradient(circle_at_50%_40%,color-mix(in_srgb,var(--pri)_54%,transparent)_0%,color-mix(in_srgb,var(--pri)_24%,transparent)_34%,transparent_64%)]"
              />
            )}

            <div key={currentOrder.id} className="relative z-10 mx-auto inline-flex items-center justify-center">
              <motion.span
                aria-hidden="true"
                initial={
                  shouldReduceMotion ? { opacity: 0.45 } : { opacity: 0, scale: 0.94 }
                }
                animate={
                  shouldReduceMotion
                    ? { opacity: 0.45, scale: 1 }
                    : {
                        opacity: [0.16, 0.52, 0.16],
                        scale: [0.99, 1.038, 0.99],
                      }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0.15 }
                    : {
                        duration: 3.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                }
                className="pointer-events-none absolute -inset-[10px] rounded-[24px] border-[0.75px] border-[var(--pri)]/30 z-0"
              />
              <motion.span
                aria-hidden="true"
                initial={
                  shouldReduceMotion ? { opacity: 0.65 } : { opacity: 0, scale: 0.95 }
                }
                animate={
                  shouldReduceMotion
                    ? { opacity: 0.65, scale: 1 }
                    : {
                        opacity: [0.45, 0.92, 0.45],
                        scale: [0.992, 1.018, 0.992],
                      }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0.15 }
                    : {
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                }
                className="pointer-events-none absolute -inset-[5px] rounded-[20px] border border-[var(--pri)]/60 shadow-[0_0_16px_1px_color-mix(in_srgb,var(--pri)_26%,transparent),inset_0_0_8px_color-mix(in_srgb,var(--pri)_10%,transparent)] z-0"
              />
              <motion.div
                initial={
                  shouldReduceMotion
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 0, scale: 0.9 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: shouldReduceMotion ? 0.12 : 0.3,
                  delay: shouldReduceMotion ? 0 : 0.04,
                  ease: APPLE_EASE,
                }}
                className="relative z-10 mx-auto p-3 sm:p-4 bg-white rounded-2xl ring-1 ring-black/5 shadow-inner"
              >
                <motion.div
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: 0, scale: 0.85 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: shouldReduceMotion ? 0.12 : 0.34,
                    delay: shouldReduceMotion ? 0 : 0.07,
                    ease: APPLE_EASE,
                  }}
                >
                  <QrCode className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 mx-auto text-[#182625]" strokeWidth={1.5} />
                </motion.div>
              </motion.div>
            </div>
            <div
              className={`relative z-10 mt-2 sm:mt-3 text-xs sm:text-sm font-extrabold font-mono tracking-wider tabular-nums text-center ${
                isHighBrightness ? 'text-slate-950' : 'text-[var(--tx)]'
              }`}
            >
              {currentOrder.qrPassCode}
            </div>
            <div
              className={`relative z-10 mt-1 text-[11px] sm:text-xs text-center truncate max-w-full px-1 ${
                isHighBrightness ? 'text-slate-600' : 'text-[var(--tx2)]'
              }`}
            >
              {currentOrder.packageTitle} · {currentOrder.checkInDate}
            </div>
            <div className="relative z-10 mt-1 min-h-[16px] flex items-center justify-center text-[11px] font-medium">
              {copiedCodeFeedback ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-500 font-semibold">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{currentOrder.isDemoOrder ? '已复制演示码 · 仅供预览' : '已复制通行码 · 已提亮核销屏'}</span>
                </span>
              ) : (
                <span className="text-[var(--tx3)]">
                  {currentOrder.isDemoOrder ? '长按可复制演示码并提亮预览' : '长按二维码可复制码号并提亮'}
                </span>
              )}
            </div>
          </div>

          <ExpandableCollapse open={allStepsVerified} className="w-full shrink-0">
            {allStepsVerified &&
              (() => {
                const settlement = buildOrderSettlementChain(currentOrder);
                return (
                  <div className="w-full rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-3 sm:p-4 space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>{currentOrder.isDemoOrder ? '本地演示节点已全部标记' : '本单全部服务已圆满核销'}</span>
                      </div>
                      <span className="text-[11px] sm:text-xs font-extrabold text-[var(--acc)] tabular-nums">
                        {currentOrder.isDemoOrder ? '演示金额' : '实付'} ¥{settlement.invoiceableAmount.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 tabular-nums leading-snug">
                      {currentOrder.isDemoOrder ? '演示流程 · 模拟状态' : `${settlement.paymentMethodLabel} · 已履约 `}{' '}
                      {settlement.verifiedStepsCount}/{settlement.totalStepsCount} 项
                      {settlement.pointsEarned > 0
                        ? currentOrder.isDemoOrder
                          ? ` · 模拟积分 +${settlement.pointsEarned}`
                          : ` · 返 +${settlement.pointsEarned} 积分`
                        : ''}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {onOpenInvoiceModal && settlement.invoiceEligible && !currentOrder.isDemoOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenInvoiceModal(currentOrder);
                          }}
                          className="flex-1 min-h-[36px] sm:min-h-[40px] px-3 py-2 rounded-full bg-white dark:bg-[#182422] text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] transition-transform"
                        >
                          <Receipt className="w-4 h-4 shrink-0" strokeWidth={1.65} />
                          <span>
                            {currentOrder.invoiceRecord ? '查看电子发票' : '申请开票'}
                          </span>
                        </button>
                      )}
                      {onOpenReview && !currentOrder.isDemoOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenReview(currentOrder.id);
                          }}
                          className="flex-1 min-h-[36px] sm:min-h-[40px] px-3 py-2 rounded-full bg-[var(--pri-d)] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] transition-transform"
                        >
                          <Star className="w-4 h-4 fill-amber-300 text-amber-300 shrink-0" />
                          <span>
                            {currentOrder.review ? '查看评价' : '去评价'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
          </ExpandableCollapse>

          <div className="w-full flex flex-col items-center gap-2 shrink-0">
            <div className="text-xs font-semibold text-[var(--tx2)] text-center shrink-0">
              {currentOrder.isDemoOrder ? '本地演示进度（点击模拟核销）' : '商家核销进度（点击模拟扫码）：'}
            </div>
            {currentOrder.steps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onToggleStepVerified(currentOrder.id, step.id)}
                className="w-full min-h-[44px] p-3 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 flex items-center justify-between gap-2 text-left cursor-pointer active:scale-[0.99] transition-all"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--tx)] truncate">
                    {step.title}
                  </div>
                  <div className="text-[11px] text-[var(--tx2)] font-normal truncate mt-0.5">
                    {step.merchant}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold shrink-0 ${
                    step.verified ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                  }`}
                >
                  <AnimatedVerifyIcon verified={step.verified} sizeClass="w-4 h-4" />
                  <span>{currentOrder.isDemoOrder
                    ? step.verified ? '演示已核销' : '待演示核销'
                    : step.verified ? '已核销' : '待扫码'}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </MotionSheet>
  );
};
