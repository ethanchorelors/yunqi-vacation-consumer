import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Link2,
  MapPin,
  Receipt,
  Route,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  StickyNote,
  UserCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  APPLE_EASE,
  APPLE_SPRING_GENTLE,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import {
  AnimatedVerifyIcon,
  SegmentedSlidePill,
} from './MotionPrimitives';
import {
  buildOrderSettlementChain,
  getOrderInvoiceableInfo,
} from '../data/w2AccountData';
import {
  BookingOrder,
  ItineraryStep,
  OrderMemoryPhoto,
} from '../types/resort';
import {
  CommuteEstimate,
  computeSuggestedDepartureTime,
} from '../utils/commuteEstimator';
import {
  DateRange,
  formatVerifiedClock,
  getStepSchedule,
  TimeConflict,
} from '../utils/itineraryHelpers';
import { readLocalOrderReviewDraft } from '../utils/localOrderReviewDrafts';
import {
  ItineraryLocale,
  translateDayLabel,
  translateLocation,
  translateMerchant,
  translateStepTitle,
} from '../utils/itineraryI18n';
import type { OrderStepContextMeta } from './OrderHealthIndexCard';
import type { SevereWeatherAlert } from '../utils/weatherForecast';

const LazyPreTripPrepHub = lazy(() =>
  import('./PreTripPrepHub').then((m) => ({
    default: m.PreTripPrepHub,
  }))
);
const LazyOrderHealthIndexCard = lazy(() =>
  import('./OrderHealthIndexCard').then((m) => ({
    default: m.OrderHealthIndexCard,
  }))
);
const LazyOrderSafetyAlertsCard = lazy(() =>
  import('./OrderSafetyAlertsCard').then((m) => ({
    default: m.OrderSafetyAlertsCard,
  }))
);
const LazyOrderMemoryPhotos = lazy(() =>
  import('./OrderMemoryPhotos').then((m) => ({
    default: m.OrderMemoryPhotos,
  }))
);

const InsightPanelSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="min-h-[154px] rounded-2xl bg-[var(--pri-xl)]/45 border border-[var(--line)] p-3 space-y-2.5 animate-pulse"
  >
    <div className="flex items-center justify-between gap-2">
      <div className="space-y-1.5 flex-1">
        <div className="h-3.5 w-36 rounded bg-[var(--line)]/80" />
        <div className="h-2.5 w-24 rounded bg-[var(--line2)]" />
      </div>
      <div className="h-5 w-16 rounded-lg bg-[var(--card)] border border-[var(--line2)]" />
    </div>
    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
      {[0, 1, 2].map((col) => (
        <div
          key={col}
          className="h-[74px] rounded-xl bg-[var(--card)] border border-[var(--line2)] p-2 flex flex-col items-center justify-center gap-1.5"
        >
          <div className="h-2.5 w-10 rounded bg-[var(--line2)]" />
          <div className="h-4 w-4 rounded-full bg-[var(--line)]/80" />
          <div className="h-2.5 w-12 rounded bg-[var(--line2)]" />
        </div>
      ))}
    </div>
  </div>
);

const MemoryPhotosSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="min-h-[82px] rounded-2xl bg-[var(--bg)]/75 border border-[var(--line2)] p-3 flex items-center justify-between gap-3 animate-pulse"
  >
    <div className="space-y-1.5 flex-1">
      <div className="h-3.5 w-28 rounded bg-[var(--line)]/75" />
      <div className="h-2.5 w-44 rounded bg-[var(--line2)]" />
    </div>
    <div className="h-8 w-20 rounded-xl bg-[var(--card)] border border-[var(--line2)] shrink-0" />
  </div>
);

export interface OrderCardSecondarySectionProps {
  order: BookingOrder;
  locale: ItineraryLocale;
  isOnline: boolean;
  powerSavingMode: boolean;
  aiFeaturesEnabled: boolean;
  isCancelled: boolean;
  isNewlyActivated?: boolean;
  isVerificationComplete: boolean;
  isCompactCard: boolean;
  heightTransitionClass: string;
  todayYmd: string;
  nowMs: number;
  activeFilterRange?: DateRange | null;
  onClearDateFilter?: () => void;
  activeInsightTab: 'weather' | 'health' | 'safety';
  onChangeInsightTab: (tab: 'weather' | 'health' | 'safety') => void;
  conflictMap: Map<string, TimeConflict>;
  highlightedStepId: string | null;
  commuteEstimates: Record<string, CommuteEstimate>;
  confirmCancelId: string | null;
  onSetConfirmCancelId: (orderId: string | null) => void;
  onToggleCardDetailMode: () => void;
  onToggleStepVerified: (orderId: string, stepId: string) => void;
  onOpenStepWorkspace: (stepId: string, focusSection?: 'memo') => void;
  onOpenReschedule: (step: ItineraryStep) => void;
  onJumpToStep: (stepId: string) => void;
  onOpenAiOptimize: (step: ItineraryStep) => void;
  onOpenReviewModal: () => void;
  onCancelOrder: () => void;
  onOpenPayModal?: () => void;
  onOpenRefundModal?: () => void;
  onOpenInvoiceModal?: () => void;
  onAddOrderPhoto: (orderId: string, photo: OrderMemoryPhoto) => void;
  onUpdateOrderPhoto: (
    orderId: string,
    photoId: string,
    patch: Partial<Pick<OrderMemoryPhoto, 'day' | 'caption'>>
  ) => void;
  onDeleteOrderPhoto: (orderId: string, photoId: string) => void;
  onOpenWeatherAdvice?: (alert: SevereWeatherAlert) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

export const OrderCardSecondarySection: React.FC<
  OrderCardSecondarySectionProps
> = ({
  order,
  locale,
  isOnline,
  powerSavingMode,
  aiFeaturesEnabled,
  isCancelled,
  isNewlyActivated = false,
  isVerificationComplete,
  isCompactCard,
  heightTransitionClass,
  todayYmd,
  nowMs,
  activeFilterRange = null,
  onClearDateFilter,
  activeInsightTab,
  onChangeInsightTab,
  conflictMap,
  highlightedStepId,
  commuteEstimates,
  confirmCancelId,
  onSetConfirmCancelId,
  onToggleCardDetailMode,
  onToggleStepVerified,
  onOpenStepWorkspace,
  onOpenReschedule,
  onJumpToStep,
  onOpenAiOptimize,
  onOpenReviewModal,
  onCancelOrder,
  onOpenPayModal,
  onOpenRefundModal,
  onOpenInvoiceModal,
  onAddOrderPhoto,
  onUpdateOrderPhoto,
  onDeleteOrderPhoto,
  onOpenWeatherAdvice,
  onNotify,
}) => {
  const isEn = locale === 'en';
  const localReviewDraft = readLocalOrderReviewDraft(order.id);
  const reviewToDisplay = localReviewDraft ?? order.review;
  const hasLocalReviewDraft = Boolean(reviewToDisplay);
  const showHealthTab = aiFeaturesEnabled && !isCancelled;
  const [expandedAllForRangeKey, setExpandedAllForRangeKey] = useState<
    string | null
  >(null);

  const rangeKey = activeFilterRange
    ? `${activeFilterRange.start}_${activeFilterRange.end}`
    : null;
  const isShowingAllStepsOverride = Boolean(
    rangeKey && expandedAllForRangeKey === rangeKey
  );

  const dateMatchingSteps = useMemo(() => {
    if (!activeFilterRange) return order.steps;
    const { start, end } = activeFilterRange;
    return order.steps.filter((s) => {
      const sch = getStepSchedule(order, s);
      const ymd = sch?.dateYmd ?? order.checkInDate;
      return ymd >= start && ymd <= end;
    });
  }, [order, activeFilterRange]);

  const isDateStepFilterActive = Boolean(
    activeFilterRange && !isShowingAllStepsOverride
  );
  const visibleSteps = isDateStepFilterActive
    ? dateMatchingSteps
    : order.steps;

  const stepMetaById = useMemo(() => {
    const map: Record<string, OrderStepContextMeta> = {};
    order.steps.forEach((s) => {
      const sch = getStepSchedule(order, s);
      const c = conflictMap.get(s.id);
      map[s.id] = {
        scheduledDateYmd: sch?.dateYmd ?? order.checkInDate,
        isOverdue: Boolean(!s.verified && sch && sch.dateObj.getTime() < nowMs),
        conflictReason: c?.reason,
      };
    });
    return map;
  }, [order, conflictMap, nowMs]);

  return (
    <div className="space-y-3">
      {/* 合并洞察模块组：天气预报 / 健康评估 / 安全提醒 单卡标签切换（完整模式平滑展开，紧凑模式折叠） */}
      <div
        aria-hidden={isCompactCard}
        className={`grid transition-[grid-template-rows,opacity] ${heightTransitionClass} ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCompactCard
            ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
            : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
          <div className="space-y-3 pb-1">
            <div
              role="tablist"
              aria-label={isEn ? 'Itinerary insights' : '行程洞察切换'}
              className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-1 rounded-xl bg-[var(--bg)]"
            >
              {(
                [
                  {
                    key: 'weather' as const,
                    label: isEn ? 'Pre-Trip Prep' : '行前准备',
                    visible: true,
                  },
                  {
                    key: 'health' as const,
                    label: isEn ? 'Health' : '行程健康度',
                    visible: showHealthTab,
                  },
                  {
                    key: 'safety' as const,
                    label: isEn ? 'Safety' : '安全提醒',
                    visible: true,
                  },
                ].filter((t) => t.visible)
              ).map((tab) => {
                const selected = activeInsightTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onChangeInsightTab(tab.key)}
                    className={`relative px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      selected
                        ? 'text-white'
                        : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    {selected && (
                      <SegmentedSlidePill layoutId={`order-insight-${order.id}`} />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <Suspense fallback={<InsightPanelSkeleton />}>
              {activeInsightTab === 'weather' && (
                <LazyPreTripPrepHub
                  mode="order"
                  order={order}
                  isOnline={isOnline}
                  powerSavingMode={powerSavingMode}
                  locale={locale}
                  onRequestReschedule={onOpenReschedule}
                  onOpenRefundModal={onOpenRefundModal}
                  onOpenWeatherAdvice={onOpenWeatherAdvice}
                />
              )}

              {activeInsightTab === 'health' && showHealthTab && (
                <LazyOrderHealthIndexCard
                  order={order}
                  todayYmd={todayYmd}
                  stepMetaById={stepMetaById}
                  isOnline={isOnline}
                  locale={locale}
                  onRequestReschedule={onOpenReschedule}
                  onJumpToStep={onJumpToStep}
                  onOpenAiOptimize={onOpenAiOptimize}
                />
              )}

              {activeInsightTab === 'safety' && (
                <LazyOrderSafetyAlertsCard
                  order={order}
                  isOnline={isOnline}
                  locale={locale}
                />
              )}
            </Suspense>
          </div>
        </div>
      </div>

      {/* 核销节点标题与快捷控制栏（默认展开；选中日历日期时仅显示当日相关节点） */}
      <div className="min-w-0 flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <span className="min-w-0 font-bold text-[var(--tx)] truncate">
            {isDateStepFilterActive
              ? isEn
                ? order.isDemoOrder
                  ? `Demo steps (${visibleSteps.length}/${order.steps.length})`
                  : `Steps on Selected Date (${visibleSteps.length}/${order.steps.length})`
                : order.isDemoOrder
                ? `演示节点 (${visibleSteps.length}/${order.steps.length})`
                : `当日相关节点 (${visibleSteps.length}/${order.steps.length})`
              : isCompactCard
              ? isEn
                ? order.isDemoOrder ? 'Demo steps (local only)' : 'Steps (Scroll inside)'
                : order.isDemoOrder ? '演示节点（仅本地）' : '核销节点（内侧滑动）'
              : isEn
              ? order.isDemoOrder ? 'Demo steps (tap to simulate locally)' : 'Itinerary Steps (Tap to simulate QR scan)'
              : order.isDemoOrder ? '演示节点（点击仅模拟本地核销）' : '核销节点（点击模拟商家扫码）'}
          </span>

          {activeFilterRange && order.steps.length > dateMatchingSteps.length && (
            <button
              type="button"
              onClick={() =>
                setExpandedAllForRangeKey((prev) =>
                  prev === rangeKey ? null : rangeKey
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--pri-xl)] text-[11px] font-bold text-[var(--pri-d)] cursor-pointer hover:bg-[var(--pri-l)] transition-colors"
            >
              <Calendar className="w-3 h-3 shrink-0" />
              <span>
                {isShowingAllStepsOverride
                  ? isEn
                    ? 'Filter Date Only'
                    : '只看当日节点'
                  : isEn
                  ? `Show All (${order.steps.length})`
                  : `查看全部 ${order.steps.length} 项`}
              </span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleCardDetailMode}
            aria-expanded={!isCompactCard}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--bg)] text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer transition-colors"
          >
            <span>
              {isCompactCard
                ? isEn
                  ? 'Full'
                  : '展开'
                : isEn
                ? 'Compact'
                : '收起'}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${heightTransitionClass} ${
                isCompactCard ? '' : 'rotate-180'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 行程节点列表容器 */}
      <div
        className={`transition-[max-height,padding,background-color] ${heightTransitionClass} ease-[cubic-bezier(0.16,1,0.3,1)] rounded-2xl ${
          isCompactCard
            ? 'max-h-[210px] overflow-y-auto overscroll-contain bg-[var(--bg)]/70 p-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--line)]'
            : 'max-h-[2800px] overflow-y-visible bg-transparent p-0'
        }`}
      >
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {visibleSteps.length === 0 ? (
              <motion.div
                key="empty-day-steps"
                initial={powerSavingMode ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={
                  powerSavingMode
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : { opacity: 0, transition: { duration: 0.25 } }
                }
                className="rounded-xl bg-[var(--bg)] p-3 text-center space-y-2"
              >
                <p className="text-[11px] text-[var(--tx2)]">
                  {isEn
                    ? 'This date covers check-in/booking window, with activity steps scheduled on other days.'
                    : '所选日期关联该订单入住日期，具体体验项目已排期在其他日期。'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedAllForRangeKey(rangeKey)}
                    className="px-3 py-1 rounded-full bg-[var(--pri-d)] text-white text-[11px] font-bold cursor-pointer"
                  >
                    {isEn
                      ? `Show All ${order.steps.length} Steps`
                      : `展开全部 ${order.steps.length} 项节点`}
                  </button>
                  {onClearDateFilter && (
                    <button
                      type="button"
                      onClick={onClearDateFilter}
                      className="px-3 py-1 rounded-full bg-[var(--card)] text-[11px] font-bold text-[var(--tx2)] cursor-pointer"
                    >
                      {isEn ? 'Clear Date Filter' : '清除日期筛选'}
                    </button>
                  )}
                </div>
              </motion.div>
            ) : (
              visibleSteps.map((step, stepIndex) => {
                const conflict = conflictMap.get(step.id);
                const isHighlighted = highlightedStepId === step.id;
                const commuteKey = `${order.id}:${step.id}`;
                const commuteEstimate = commuteEstimates[commuteKey];
                const suggestedDeparture = commuteEstimate
                  ? computeSuggestedDepartureTime(
                      step.time,
                      commuteEstimate.durationMinutes,
                      commuteEstimate.bufferMinutes
                    )
                  : null;
                const stepMemo = order.stepMemos?.[step.id];

                return (
                  <motion.div
                    layout={!powerSavingMode ? 'position' : false}
                    initial={
                      powerSavingMode ? false : { opacity: 0, y: 6 }
                    }
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: powerSavingMode ? 0.1 : 0.24,
                        delay: powerSavingMode
                          ? 0
                          : Math.min(stepIndex * 0.045, 0.22),
                        ease: APPLE_EASE,
                      },
                    }}
                    exit={
                      powerSavingMode
                        ? { opacity: 0, transition: { duration: 0.1 } }
                        : {
                            opacity: 0,
                            height: 0,
                            paddingTop: 0,
                            paddingBottom: 0,
                            overflow: 'hidden',
                            transition: {
                              duration: 0.26,
                              ease: APPLE_EASE,
                            },
                          }
                    }
                    id={`step-row-${step.id}`}
                    key={step.id}
                    className={`rounded-2xl transition-[padding,background-color] ${heightTransitionClass} ${
                      isCompactCard ? 'p-2 space-y-1' : 'p-3 space-y-2'
                    } ${
                      isHighlighted
                        ? 'bg-[var(--pri-xl)] ring-1 ring-[var(--pri)]/45'
                        : conflict
                        ? 'bg-amber-50/80 dark:bg-amber-950/30'
                        : isCompactCard
                        ? 'bg-[var(--card)]/75'
                        : 'bg-[var(--bg)]/80'
                    }`}
                  >
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleStepVerified(order.id, step.id)}
                      aria-label={
                        order.status === 'pending_payment'
                          ? isEn
                            ? order.isDemoOrder ? 'Confirm demo before simulated verification' : 'Pay to unlock verification'
                            : order.isDemoOrder ? '演示确认后可模拟核销' : '待支付解锁后可核销'
                          : step.verified
                          ? isEn
                            ? order.isDemoOrder ? 'Undo simulated verification' : 'Mark as unverified'
                            : order.isDemoOrder ? '撤销演示核销' : '标记为未核销'
                          : isEn
                          ? 'Simulate verification'
                          : '模拟核销'
                      }
                      className={`mt-0.5 shrink-0 transition-transform ${
                        order.status === 'pending_payment'
                          ? 'opacity-50 cursor-not-allowed'
                          : 'cursor-pointer active:scale-90'
                      }`}
                    >
                      <AnimatedVerifyIcon verified={step.verified} sizeClass="w-5 h-5" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1 text-[11px] text-[var(--tx3)] font-semibold tabular-nums">
                        <span>{translateDayLabel(step.day, locale)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{step.time}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--pri-d)] truncate">
                          {translateMerchant(step.merchant, locale)}
                        </span>
                      </div>
                      <div
                        className={`mt-1 text-xs font-bold leading-snug ${
                          step.verified
                            ? 'text-[var(--tx3)] line-through'
                            : 'text-[var(--tx)]'
                        }`}
                      >
                        {translateStepTitle(step.title, locale)}
                      </div>

                      {/* 精简状态副行（位置、冲突提醒或已测算通勤摘要） */}
                      <div
                        aria-hidden={isCompactCard}
                        className={`grid transition-[grid-template-rows,opacity] ${heightTransitionClass} ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isCompactCard
                            ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
                            : 'grid-rows-[1fr] opacity-100'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--tx2)]">
                            <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                              <MapPin className="w-3 h-3 shrink-0 text-[var(--tx3)]" />
                              <span className="truncate">
                                {translateLocation(step.location, locale)}
                              </span>
                            </span>

                            {commuteEstimate && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--pri-d)] tabular-nums">
                                <Route className="w-3 h-3 shrink-0" />
                                <span>
                                  {isEn
                                    ? `~${commuteEstimate.durationMinutes}m`
                                    : `通勤约 ${commuteEstimate.durationMinutes} 分钟`}
                                  {suggestedDeparture
                                    ? isEn
                                      ? ` · Depart ${suggestedDeparture}`
                                      : ` · ${suggestedDeparture}出发`
                                    : ''}
                                </span>
                              </span>
                            )}

                            {conflict && (
                              <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>
                                  {conflict.kind === 'overdue'
                                    ? isEn
                                      ? 'Overdue'
                                      : '已过期未核销'
                                    : isEn
                                    ? 'Time Conflict'
                                    : '活动时段冲突'}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {(() => {
                      const canToggleVoucher =
                        order.status === 'active' || order.status === 'completed';
                      const vStatus = step.voucherStatus;
                      const badgeKey =
                        vStatus === 'frozen'
                          ? 'frozen'
                          : vStatus === 'refunded' || order.status === 'refunded'
                          ? 'refunded'
                          : order.status === 'pending_payment'
                          ? 'pending-lock'
                          : step.verified
                          ? 'verified'
                          : 'issued-code';

                      return (
                        <AnimatePresence mode="wait" initial={false}>
                          {badgeKey === 'frozen' ? (
                            <motion.span
                              key="frozen"
                              initial={false}
                              animate={{ opacity: 1 }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                            >
                              {isEn
                                ? order.isDemoOrder ? 'Demo after-sales hold' : 'Frozen · Arbitration'
                                : order.isDemoOrder ? '演示售后冻结' : '仲裁冻结中'}
                            </motion.span>
                          ) : badgeKey === 'refunded' ? (
                            <motion.span
                              key="refunded"
                              initial={false}
                              animate={{ opacity: 1 }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap bg-[var(--card)] text-[var(--tx3)]"
                            >
                              {isEn
                                ? order.isDemoOrder ? 'Demo voucher void' : 'Refunded'
                                : order.isDemoOrder ? '演示凭证已作废' : '已退款失效'}
                            </motion.span>
                          ) : badgeKey === 'pending-lock' ? (
                            <motion.span
                              key="pending-lock"
                              initial={powerSavingMode ? false : { opacity: 0, scale: 0.92 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={
                                powerSavingMode
                                  ? { opacity: 0 }
                                  : {
                                      opacity: 0,
                                      scale: 0.85,
                                      transition: { duration: 0.14, ease: APPLE_EASE },
                                    }
                              }
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                            >
                              {isEn
                                ? order.isDemoOrder ? 'Demo pending' : 'Pending Pay'
                                : order.isDemoOrder ? '待确认演示' : '待支付解锁'}
                            </motion.span>
                          ) : (
                            <motion.button
                              key={badgeKey}
                              type="button"
                              disabled={!canToggleVoucher}
                              onClick={() => onToggleStepVerified(order.id, step.id)}
                              initial={
                                isNewlyActivated && !powerSavingMode
                                  ? { opacity: 0, scale: 0.78, y: 4 }
                                  : powerSavingMode
                                  ? false
                                  : { opacity: 0.7, scale: 0.94 }
                              }
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={
                                powerSavingMode
                                  ? { opacity: 0 }
                                  : { opacity: 0, scale: 0.9 }
                              }
                              transition={
                                isNewlyActivated && !powerSavingMode
                                  ? {
                                      ...APPLE_SPRING_SNAPPY,
                                      delay: Math.min(stepIndex * 0.065, 0.36),
                                    }
                                  : { duration: 0.16, ease: APPLE_EASE }
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors ${
                                step.verified
                                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200'
                                  : isNewlyActivated
                                  ? 'bg-emerald-50 text-emerald-800 ring-2 ring-emerald-400/35 dark:bg-emerald-950/45 dark:text-emerald-200'
                                  : 'bg-[var(--pri-xl)] text-[var(--pri-d)]'
                              }`}
                            >
                              {step.verified
                                ? isEn
                                  ? order.isDemoOrder ? 'Demo verified' : 'Verified'
                                  : order.isDemoOrder ? '演示已核销' : '已核销'
                                : order.isDemoOrder ? `模拟核销 · ${step.code}` : step.code}
                            </motion.button>
                          )}
                        </AnimatePresence>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => onOpenStepWorkspace(step.id)}
                      aria-label={
                        isEn
                          ? `Open feature workspace for ${translateStepTitle(step.title, locale)}`
                          : `打开「${step.title}」功能工作区`
                      }
                      className="group relative inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-lg bg-[var(--card)] hover:bg-[var(--pri-xl)]/80 text-[11px] font-bold text-[var(--tx)] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-[var(--pri-d)] shrink-0" />
                      <span>{isEn ? 'Workspace' : '功能工作区'}</span>
                      {(conflict || stepMemo) && (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            conflict ? 'bg-amber-500' : 'bg-[var(--pri)]'
                          }`}
                        />
                      )}
                      <ChevronRight className="w-3 h-3 text-[var(--tx3)] group-hover:text-[var(--pri-d)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </button>
                  </div>
                </div>

                {/* 精简备忘线索（点击直达功能工作区-备忘分段） */}
                {stepMemo && (
                  <button
                    type="button"
                    onClick={() => onOpenStepWorkspace(step.id, 'memo')}
                    className="w-full flex items-center justify-between gap-2 pt-1 text-left cursor-pointer group text-[11px] text-[var(--tx2)] hover:text-[var(--pri-d)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <StickyNote className="w-3 h-3 text-[var(--pri-d)] shrink-0" />
                      <span className="truncate">
                        {[
                          stepMemo.remindBeforeMinutes
                            ? isEn
                              ? `${stepMemo.remindBeforeMinutes}m reminder`
                              : `提前${stepMemo.remindBeforeMinutes}分提醒`
                            : null,
                          stepMemo.contactName || stepMemo.contactPhone
                            ? [stepMemo.contactName, stepMemo.contactPhone]
                                .filter(Boolean)
                                .join(' ')
                            : null,
                          stepMemo.reminderNote || stepMemo.tip || null,
                        ]
                          .filter(Boolean)
                          .join(' · ') ||
                          (isEn ? 'Saved step memo' : '已保存节点备忘')}
                      </span>
                    </span>
                    <ChevronRight className="w-3 h-3 text-[var(--tx3)] group-hover:text-[var(--pri-d)] shrink-0" />
                  </button>
                )}

                {/* 已核销操作人名称标记（增强同伴协同实时性感知） */}
                {step.verified && step.verifiedBy && (
                  <div className="flex items-center">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <UserCheck className="w-3 h-3 shrink-0" />
                      <span>
                        {isEn
                          ? `Verified by ${step.verifiedBy}`
                          : `已核销操作人：${step.verifiedBy}`}
                      </span>
                      {step.verifiedAt && (
                        <span className="opacity-75 tabular-nums">
                          · {formatVerifiedClock(step.verifiedAt)}
                        </span>
                      )}
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })
          )}
          </AnimatePresence>
        </div>
      </div>

      {/* 回忆照片区块：紧凑模式下平滑折叠 */}
      <div
        aria-hidden={isCompactCard}
        className={`grid transition-[grid-template-rows,opacity] ${heightTransitionClass} ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCompactCard
            ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
            : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
          <Suspense fallback={<MemoryPhotosSkeleton />}>
            <LazyOrderMemoryPhotos
              order={order}
              appliedTheme={order.theme}
              locale={locale}
              onAddPhoto={onAddOrderPhoto}
              onUpdatePhoto={onUpdateOrderPhoto}
              onDeletePhoto={onDeleteOrderPhoto}
              onNotify={onNotify}
            />
          </Suspense>
        </div>
      </div>

      {/* 已保存的本机评价草稿展示区 */}
      <AnimatePresence initial={false}>
        {reviewToDisplay && (
          <motion.div
            key={`review-card-${order.id}`}
            initial={
              powerSavingMode ? false : { opacity: 0, y: 8, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={
              powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_GENTLE
            }
            className="rounded-2xl bg-[var(--pri-xl)]/65 p-4 space-y-2 will-change-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--tx)]">
                  {isEn ? 'Local review draft · Not published' : '本机评价草稿 · 未发布'}
                </span>
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= reviewToDisplay.rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </span>
                <span className="text-xs font-bold text-amber-700 tabular-nums">
                  {reviewToDisplay.rating}.0
                </span>
              </div>

              <span className="text-[11px] text-[var(--tx3)] tabular-nums">
                {reviewToDisplay.createdAt}
              </span>
            </div>

            {reviewToDisplay.tags && reviewToDisplay.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {reviewToDisplay.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-md bg-[var(--card)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <p className="text-xs text-[var(--tx)] leading-relaxed">
              {reviewToDisplay.comment}
            </p>
            {!!reviewToDisplay.attachments?.length && (
              <p className="text-[10px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
                {reviewToDisplay.attachments.length} 个照片/短视频附件已保存在本机，可重新打开评价草稿预览。
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 订单完成态：业务结算链摘要与申请开票闭环入口 */}
      <AnimatePresence initial={false}>
        {isVerificationComplete &&
          !isCancelled &&
          !order.isDemoOrder &&
          order.status !== 'refunding' &&
          order.status !== 'pending_payment' && (() => {
            const settlement = buildOrderSettlementChain(order);
            return (
              <motion.div
                key="settlement-summary-card"
                initial={powerSavingMode ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
                className="rounded-2xl bg-[var(--bg)] p-4 space-y-3"
              >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--tx)]">
                  <Link2 className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
                  <span>
                    {isEn ? 'Settlement Chain Summary' : '订单完成 · 业务结算链摘要'}
                  </span>
                </span>
                <span className="text-[11px] font-bold text-[var(--acc)] tabular-nums">
                  {isEn
                    ? `Net ¥${settlement.invoiceableAmount.toLocaleString()}`
                    : `实付净额 ¥${settlement.invoiceableAmount.toLocaleString()}`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--tx2)] tabular-nums">
                <span>{settlement.paymentMethodLabel}</span>
                <span>·</span>
                <span>
                  {isEn
                    ? `${settlement.verifiedStepsCount}/${settlement.totalStepsCount} steps (${settlement.merchantCount} merchants)`
                    : `已核销 ${settlement.verifiedStepsCount}/${settlement.totalStepsCount} 项（${settlement.merchantCount} 家商户）`}
                </span>
                {settlement.couponDiscount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[var(--acc)] font-bold">
                      券减 ¥{settlement.couponDiscount.toLocaleString()}
                    </span>
                  </>
                )}
                {settlement.pointsDiscount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                      积分抵 ¥{settlement.pointsDiscount.toLocaleString()}
                    </span>
                  </>
                )}
                {settlement.pointsEarned > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                      返 +{settlement.pointsEarned} 分
                    </span>
                  </>
                )}
              </div>

              {onOpenInvoiceModal && settlement.invoiceEligible && (
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--tx3)] truncate">
                    {order.invoiceRecord
                      ? `已开具电子普票 No.${order.invoiceRecord.invoiceNo.slice(-6)}`
                      : isEn
                      ? 'Ready for VAT e-invoice issuance'
                      : '可按实付净额申请开具增值税电子普通发票'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenInvoiceModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold text-white cursor-pointer shrink-0 min-h-[32px]"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <Receipt className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {order.invoiceRecord
                        ? isEn
                          ? 'View Invoice'
                          : '查看发票'
                        : isEn
                        ? 'Apply Invoice'
                        : '申请开票'}
                    </span>
                  </button>
                </div>
              )}
            </motion.div>
            );
          })()}
      </AnimatePresence>

      {order.isDemoOrder && (
        <div role="note" className="w-full mt-3 rounded-xl border border-amber-300/70 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-[10px] leading-relaxed text-amber-950 dark:text-amber-100">
          本地演示订单 · 未发生真实扣款；房态、最终价格与商家服务尚未确认，凭证仅供预览。
        </div>
      )}

      {/* 底部状态与操作区 */}
      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={`${order.status}-${order.paymentStatusUnknown ? 'unknown' : 'clear'}-${isVerificationComplete ? 'done' : 'open'}`}
            initial={powerSavingMode ? false : { opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -3 }}
            transition={{ duration: 0.16, ease: APPLE_EASE }}
            className="text-[11px] text-[var(--tx3)] tabular-nums"
          >
            {order.status === 'pending_payment' ? (
              <span className="font-bold text-amber-800 dark:text-amber-300">
                {isEn
                  ? order.isDemoOrder
                    ? order.paymentStatusUnknown
                      ? 'Demo payment result unknown · auto-expiry paused'
                      : `Demo estimate ¥${order.totalPrice.toLocaleString()} · no real inventory held`
                    : `Pay ¥${order.totalPrice.toLocaleString()} within 15m`
                  : order.isDemoOrder
                  ? order.paymentStatusUnknown
                    ? '本地演练结果未知 · 已暂停自动过期'
                    : `演示估价 ¥${order.totalPrice.toLocaleString()} · 不占真实库存`
                  : `待支付 ¥${order.totalPrice.toLocaleString()} · 超时自动释放`}
              </span>
            ) : order.status === 'refunding' ? (
              <span className="font-bold text-rose-700 dark:text-rose-300">
                {isEn
                  ? order.isDemoOrder
                    ? 'Demo after-sales in progress'
                    : 'After-sales refund in review'
                  : order.isDemoOrder
                  ? `演示售后处理中 · 模拟 ¥${(order.refundRecord?.estimatedRefundAmount ?? order.totalPrice).toLocaleString()}`
                  : `售后处理中 · 预退 ¥${(order.refundRecord?.estimatedRefundAmount ?? order.totalPrice).toLocaleString()}`}
              </span>
            ) : order.status === 'refunded' ? (
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                {isEn
                  ? order.isDemoOrder
                    ? 'Demo after-sales ended · no refund issued'
                    : 'Refund completed · Credited'
                  : order.isDemoOrder
                  ? '演示售后流程已结束 · 未发生实际退款'
                  : `已完成退款 · ¥${(order.refundRecord?.estimatedRefundAmount ?? order.totalPrice).toLocaleString()} 已原路退回`}
              </span>
            ) : isCancelled ? (
              <span className="font-bold text-[var(--tx3)]">
                {isEn
                  ? order.isDemoOrder ? 'Demo ended · no transaction' : 'Booking cancelled · Closed'
                  : order.isDemoOrder ? '本地演示订单已结束 · 未发生真实交易' : '订单已取消关闭 · 锁定权益已释放'}
              </span>
            ) : isVerificationComplete && !order.isDemoOrder ? (
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isEn ? 'All Services Verified' : '全部服务已核销'}
              </span>
            ) : order.isDemoOrder ? (
              <span className="font-bold text-amber-800 dark:text-amber-300">
                演示金额 ¥{order.totalPrice.toLocaleString()} · 未发生真实交易
              </span>
            ) : isEn ? (
              'Free refund & itemized proration supported'
            ) : (
              `实付 ¥${order.totalPrice.toLocaleString()} · 支持未核销退/争议仲裁`
            )}
          </motion.span>
        </AnimatePresence>

        {order.status === 'pending_payment' ? (
          order.isDemoOrder && order.paymentStatusUnknown ? (
            <button
              type="button"
              onClick={() => onOpenPayModal?.()}
              className="px-4 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer min-h-[36px] shadow-xs active:scale-95 transition-transform"
              style={{ backgroundColor: 'var(--acc)' }}
            >
              {isEn ? 'Review recovery options' : '查看未知状态恢复选项'}
            </button>
          ) : confirmCancelId === order.id ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-3.5 h-3.5" />
                {order.isDemoOrder ? (isEn ? 'End demo?' : '结束本地演示？') : isEn ? 'Cancel & release?' : '取消待付并释券？'}
              </span>
              <button
                type="button"
                onClick={onCancelOrder}
                className="px-3 py-1 rounded-md text-[11px] font-bold text-white bg-rose-600 cursor-pointer"
              >
                {order.isDemoOrder ? (isEn ? 'End demo' : '确认结束演示') : isEn ? 'Confirm' : '确认'}
              </button>
              <button
                type="button"
                onClick={() => onSetConfirmCancelId(null)}
                className="px-3 py-1 rounded-md text-[11px] font-bold bg-[var(--bg)] text-[var(--tx2)] cursor-pointer"
              >
                {order.isDemoOrder ? (isEn ? 'Back' : '返回演示') : isEn ? 'Keep' : '继续支付'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {onOpenPayModal && (
                <button
                  type="button"
                  onClick={onOpenPayModal}
                  className="px-4 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer min-h-[36px] shadow-xs active:scale-95 transition-transform"
                  style={{ backgroundColor: 'var(--acc)' }}
                >
                  {isEn ? 'Preview Checkout' : order.isDemoOrder ? '查看费用演示' : '立即支付'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSetConfirmCancelId(order.id)}
                className="text-[11px] font-semibold text-[var(--tx2)] underline cursor-pointer"
              >
                {order.isDemoOrder ? (isEn ? 'End demo' : '结束演示订单') : isEn ? 'Cancel' : '取消待付'}
              </button>
            </div>
          )
        ) : order.status === 'refunding' || order.status === 'refunded' ? (
          <button
            type="button"
            onClick={() => onOpenRefundModal?.()}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer min-h-[36px] ${
              order.status === 'refunding'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'bg-[var(--bg)] text-[var(--tx2)]'
            }`}
          >
            {order.status === 'refunding'
              ? order.refundRecord?.stage === 'processing'
                ? order.isDemoOrder
                  ? isEn ? 'Demo progress' : '演示状态推进中'
                  : isEn
                  ? 'Track Payout'
                  : '打款清算中'
                : order.isDemoOrder
                ? isEn ? 'Demo after-sales progress' : '演示售后进度'
                : isEn
                ? 'Track / Withdraw'
                : '退款进度 / 撤回'
              : order.isDemoOrder
              ? isEn ? 'Demo after-sales record' : '查看演示售后记录'
              : isEn
              ? 'Refund Receipt'
              : '查看退款明细'}
          </button>
        ) : isCancelled ? (
          <span className="px-3 py-1 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx3)]">
            {isEn ? 'Closed' : '已关闭'}
          </span>
        ) : isVerificationComplete ? (
          <div className="flex items-center gap-2">
            {onOpenInvoiceModal && !order.isDemoOrder && getOrderInvoiceableInfo(order).eligible && (
              <button
                type="button"
                onClick={onOpenInvoiceModal}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer min-h-[34px]"
              >
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {order.invoiceRecord
                    ? isEn
                      ? 'Invoice'
                      : '查看发票'
                    : isEn
                    ? 'Apply Invoice'
                    : '申请开票'}
                </span>
              </button>
            )}
            {onOpenRefundModal && (
              <button
                type="button"
                onClick={onOpenRefundModal}
                className="text-[11px] font-semibold text-[var(--tx3)] underline cursor-pointer"
              >
                {order.isDemoOrder ? (isEn ? 'Demo after-sales' : '售后流程演示') : isEn ? 'Dispute' : '售后申诉'}
              </button>
            )}
            {order.status === 'completed' && (hasLocalReviewDraft ? (
              <button
                type="button"
                onClick={onOpenReviewModal}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[var(--bg)] text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px]"
              >
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? 'Continue Local Draft' : '继续编辑本机草稿'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenReviewModal}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer min-h-[36px] shadow-xs"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                <span>{isEn ? 'Write Local Draft' : '写体验草稿'}</span>
              </button>
            ))}
          </div>
        ) : (onOpenRefundModal || onOpenInvoiceModal) ? (
          <div className="flex items-center gap-3">
            {onOpenInvoiceModal && !order.isDemoOrder && getOrderInvoiceableInfo(order).eligible && (
              <button
                type="button"
                onClick={onOpenInvoiceModal}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer min-h-[34px]"
              >
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {order.invoiceRecord
                    ? isEn
                      ? 'Invoice'
                      : '查看发票'
                    : isEn
                    ? 'E-Invoice'
                    : '开具发票'}
                </span>
              </button>
            )}
            {onOpenRefundModal && (
              <button
                type="button"
                onClick={onOpenRefundModal}
                className="text-[11px] font-semibold text-[var(--tx2)] underline cursor-pointer"
              >
                {order.isDemoOrder ? (isEn ? 'Demo after-sales' : '售后流程演示') : isEn ? 'Refund / Dispute' : '退订 / 售后'}
              </button>
            )}
          </div>
        ) : confirmCancelId === order.id ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800">
              <ShieldAlert className="w-3.5 h-3.5" />
              {order.isDemoOrder ? (isEn ? 'Cancel demo?' : '确认结束演示订单？') : isEn ? 'Cancel trip?' : '确认退订？'}
            </span>
            <button
              type="button"
              onClick={onCancelOrder}
              className="px-3 py-1 rounded-md text-[11px] font-bold text-white bg-red-700 cursor-pointer"
            >
              {order.isDemoOrder ? (isEn ? 'End demo' : '确认结束演示') : isEn ? 'Confirm' : '确认'}
            </button>
            <button
              type="button"
              onClick={() => onSetConfirmCancelId(null)}
              className="px-3 py-1 rounded-md text-[11px] font-bold bg-[var(--bg)] text-[var(--tx2)] cursor-pointer"
            >
              {isEn ? 'Keep' : '取消'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onSetConfirmCancelId(order.id)}
            className="text-[11px] font-semibold text-[var(--tx2)] underline cursor-pointer"
          >
            {order.isDemoOrder ? (isEn ? 'Cancel demo booking' : '申请结束演示订单') : isEn ? 'Cancel Booking' : '申请退订'}
          </button>
        )}
      </div>
    </div>
  );
};
