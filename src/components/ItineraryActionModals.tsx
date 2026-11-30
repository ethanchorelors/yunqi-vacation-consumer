import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileDown,
  GitBranch,
  HardDriveDownload,
  Headphones,
  Link2,
  RefreshCw,
  Share2,
  Star,
  Tag,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookingOrder,
  BookingReview,
  BookingReviewDimensions,
  CollabInviteSession,
  ItineraryStep,
  ThemeKey,
} from '../types/resort';
import { BookingOrderLifecycle } from '../utils/bookingOrderLifecycle';
import { triggerHapticFeedback } from '../utils/haptics';
import {
  ItineraryLocale,
  RATING_LABELS_BY_LOCALE,
  REVIEW_TAGS_BY_LOCALE,
  translatePackageTitle,
  translateStepTitle,
} from '../utils/itineraryI18n';
import {
  APPLE_EASE,
  APPLE_SPRING_GENTLE,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import { MotionDialog, MotionSheet } from './MotionPrimitives';
import { OrderLifecycleModal } from './OrderLifecycleModal';
import { StarBurstRating } from './StarBurstRating';

export interface RescheduleTargetState {
  order: BookingOrder;
  step: ItineraryStep;
  dateYmd: string;
  timeStr: string;
}

export interface InviteModalState {
  order: BookingOrder;
  session: CollabInviteSession & { url: string };
  inviterName: string;
  copied: boolean;
}

interface ItineraryActionModalsProps {
  locale: ItineraryLocale;
  todayYmd: string;
  powerSavingMode: boolean;
  aiFeaturesEnabled: boolean;
  // Reschedule drawer
  rescheduleTarget: RescheduleTargetState | null;
  draftDate: string;
  draftTime: string;
  quickPresets: Array<{ label: string; date: string; time: string }>;
  onChangeDraftDate: (val: string) => void;
  onChangeDraftTime: (val: string) => void;
  onCloseReschedule: () => void;
  onRescheduleStep: (
    orderId: string,
    stepId: string,
    newDate: string,
    newTime: string
  ) => void;
  // Review modal
  reviewTarget: BookingOrder | null;
  draftRating: number;
  draftDimensions?: BookingReviewDimensions;
  draftComment: string;
  draftTags: string[];
  reviewError: string | null;
  onChangeDraftRating: (rating: number) => void;
  onChangeDraftDimensions?: (dims: BookingReviewDimensions) => void;
  onChangeDraftComment: (comment: string) => void;
  onToggleDraftTag: (tag: string) => void;
  onSetReviewError: (err: string | null) => void;
  onCloseReview: () => void;
  onSubmitReview: (orderId: string, review: BookingReview) => void;
  // Invite companion modal
  inviteModalData: InviteModalState | null;
  onSetInviteModalData: React.Dispatch<
    React.SetStateAction<InviteModalState | null>
  >;
  onCreateCollabInvite: (
    order: BookingOrder,
    inviterName?: string
  ) => CollabInviteSession & { url: string };
  onPreviewCollabLink: (session: CollabInviteSession) => void;
  formatExpiryLabel: (expiresAt: number) => string;
  // Toolbox drawer
  bookings: BookingOrder[];
  toolboxOrder: BookingOrder | null;
  exportingOrderId: string | null;
  backingUpOrderId: string | null;
  snapshotLoadingId: string | null;
  onCloseToolbox: () => void;
  onToolboxOpenConcierge: (order: BookingOrder, stepId: string) => void;
  onExportOrderPdf: (order: BookingOrder, theme: ThemeKey) => void;
  onAddToCalendar: (order: BookingOrder) => void;
  onLocalBackup: (order: BookingOrder) => void;
  onOpenPosterOrder: (order: BookingOrder) => void;
  onFetchSnapshotTags: (order: BookingOrder) => void;
  onArchiveCompletedOrder?: (orderId: string) => void;
  onOpenPayModal?: (order: BookingOrder) => void;
  onOpenQrModal?: (order: BookingOrder) => void;
  onOpenRefundModal?: (order: BookingOrder) => void;
  onDeleteOrder?: (orderId: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

export const ItineraryActionModals: React.FC<ItineraryActionModalsProps> = ({
  locale,
  todayYmd,
  powerSavingMode,
  aiFeaturesEnabled,
  rescheduleTarget,
  draftDate,
  draftTime,
  quickPresets,
  onChangeDraftDate,
  onChangeDraftTime,
  onCloseReschedule,
  onRescheduleStep,
  reviewTarget,
  draftRating,
  draftDimensions,
  draftComment,
  draftTags,
  reviewError,
  onChangeDraftRating,
  onChangeDraftDimensions,
  onChangeDraftComment,
  onToggleDraftTag,
  onSetReviewError,
  onCloseReview,
  onSubmitReview,
  inviteModalData,
  onSetInviteModalData,
  onCreateCollabInvite,
  onPreviewCollabLink,
  formatExpiryLabel,
  bookings,
  toolboxOrder,
  exportingOrderId,
  backingUpOrderId,
  snapshotLoadingId,
  onCloseToolbox,
  onToolboxOpenConcierge,
  onExportOrderPdf,
  onAddToCalendar,
  onLocalBackup,
  onOpenPosterOrder,
  onFetchSnapshotTags,
  onArchiveCompletedOrder,
  onOpenPayModal,
  onOpenQrModal,
  onOpenRefundModal,
  onDeleteOrder,
  onNotify,
}) => {
  const isEn = locale === 'en';
  const [deleteConfirmOrder, setDeleteConfirmOrder] =
    useState<BookingOrder | null>(null);
  const [lifecycleOrderId, setLifecycleOrderId] = useState<string | null>(null);
  const lifecycleOrder = lifecycleOrderId
    ? bookings.find((b) => b.id === lifecycleOrderId) ?? null
    : null;
  const [isReviewSublimating, setIsReviewSublimating] = useState(false);
  const reviewCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsReviewSublimating(false);
    if (reviewCloseTimerRef.current !== null) {
      window.clearTimeout(reviewCloseTimerRef.current);
      reviewCloseTimerRef.current = null;
    }
    return () => {
      if (reviewCloseTimerRef.current !== null) {
        window.clearTimeout(reviewCloseTimerRef.current);
        reviewCloseTimerRef.current = null;
      }
    };
  }, [reviewTarget?.id]);

  return (
    <>
      {/* 快速调整活动时间底部抽屉 */}
      <AnimatePresence>
        {rescheduleTarget && (
          <MotionSheet
            key="reschedule-sheet"
            onClose={onCloseReschedule}
            ariaLabel={isEn ? 'Reschedule Activity' : '快速调整活动时间'}
            powerSavingMode={powerSavingMode}
            sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 shadow-2xl border-t border-[var(--line)]"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draftDate || !draftTime) return;
                onRescheduleStep(
                  rescheduleTarget.order.id,
                  rescheduleTarget.step.id,
                  draftDate,
                  draftTime
                );
                onCloseReschedule();
              }}
              className="space-y-4 mt-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[var(--tx)]">
                    {isEn ? 'Reschedule Activity' : '快速调整活动时间'}
                  </h2>
                  <p className="text-[11px] text-[var(--tx2)] mt-0.5">
                    {translatePackageTitle(
                      rescheduleTarget.order.packageTitle,
                      locale
                    )}{' '}
                    · {translateStepTitle(rescheduleTarget.step.title, locale)}
                  </p>
                  <p className="text-[10.5px] text-amber-800 dark:text-amber-300 font-semibold mt-0.5 tabular-nums">
                    {isEn ? 'Original:' : '原定时间：'} {rescheduleTarget.dateYmd}{' '}
                    {rescheduleTarget.timeStr}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseReschedule}
                  aria-label={isEn ? 'Close' : '关闭'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--tx2)]">
                  {isEn ? 'Quick Slots' : '一键顺延至可用时段'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {quickPresets.map((preset) => {
                    const active =
                      draftDate === preset.date && draftTime === preset.time;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onChangeDraftDate(preset.date);
                          onChangeDraftTime(preset.time);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--pri-xl)] text-[var(--pri-d)] border-transparent'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="reschedule-date"
                    className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                  >
                    {isEn ? 'New Date' : '新日期'}
                  </label>
                  <input
                    id="reschedule-date"
                    type="date"
                    required
                    value={draftDate}
                    onChange={(e) => onChangeDraftDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold bg-[var(--bg)] border border-[var(--line)] rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reschedule-time"
                    className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                  >
                    {isEn ? 'New Time' : '新时段'}
                  </label>
                  <input
                    id="reschedule-time"
                    type="time"
                    required
                    value={draftTime}
                    onChange={(e) => onChangeDraftTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold bg-[var(--bg)] border border-[var(--line)] rounded-xl tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[44px]"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                {isEn ? 'Confirm & Sync with Merchant' : '确认调整并同步商家排期'}
              </button>
            </form>
          </MotionSheet>
        )}
      </AnimatePresence>

      {/* 已核销行程评价模态框 */}
      <AnimatePresence>
        {reviewTarget && (
          <MotionSheet
            key="review-sheet"
            onClose={() => {
              if (!isReviewSublimating) onCloseReview();
            }}
            closeOnEscape={!isReviewSublimating}
            dataTheme={reviewTarget.theme}
            ariaLabel="评价已完成行程"
            powerSavingMode={powerSavingMode}
            sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 shadow-2xl border-t border-[var(--line)]"
          >
            <motion.form
              animate={
                isReviewSublimating
                  ? powerSavingMode
                    ? { opacity: 0.25 }
                    : { opacity: 0, y: -14, scale: 0.965 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={
                isReviewSublimating
                  ? powerSavingMode
                    ? { duration: 0.1 }
                    : { ...APPLE_SPRING_GENTLE, delay: 0.15 }
                  : { duration: 0.18, ease: APPLE_EASE }
              }
              onSubmit={(e) => {
                e.preventDefault();
                if (isReviewSublimating) return;
                const trimmed = draftComment.trim();
                if (draftRating < 1 || draftRating > 5) {
                  onSetReviewError(
                    isEn ? 'Please select a star rating' : '请点击星级完成评分'
                  );
                  return;
                }
                if (!trimmed) {
                  onSetReviewError(
                    isEn
                      ? 'Please write a brief review of your trip'
                      : '请简单写下本次度假的体验点评'
                  );
                  return;
                }
                triggerHapticFeedback('verify');
                onSubmitReview(reviewTarget.id, {
                  rating: draftRating,
                  comment: trimmed,
                  tags: draftTags,
                  dimensions: draftDimensions ?? {
                    service: draftRating,
                    environment: draftRating,
                    transport: draftRating,
                    facilities: draftRating,
                  },
                  createdAt: todayYmd,
                });
                setIsReviewSublimating(true);
                reviewCloseTimerRef.current = window.setTimeout(() => {
                  reviewCloseTimerRef.current = null;
                  setIsReviewSublimating(false);
                  onCloseReview();
                }, powerSavingMode ? 110 : 340);
              }}
              className="space-y-4 mt-2 will-change-transform"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <motion.span
                    animate={
                      isReviewSublimating
                        ? powerSavingMode
                          ? { scale: 1.04 }
                          : {
                              rotate: [0, -14, 20, 0],
                              scale: [1, 1.16, 1.04],
                            }
                        : { rotate: 0, scale: 1 }
                    }
                    transition={{
                      duration: powerSavingMode ? 0.1 : 0.34,
                      ease: APPLE_EASE,
                    }}
                    className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 transition-colors ${
                      isReviewSublimating
                        ? 'bg-emerald-50 dark:bg-emerald-950/55 border-emerald-300 dark:border-emerald-700/60 text-emerald-600 dark:text-emerald-300'
                        : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-700/45 text-amber-500'
                    }`}
                  >
                    {isReviewSublimating ? (
                      <CheckCircle2 className="w-4.5 h-4.5" />
                    ) : (
                      <Star className="w-4.5 h-4.5 fill-amber-400 text-amber-500" />
                    )}
                  </motion.span>
                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold text-[var(--tx)]">
                      {isReviewSublimating
                        ? isEn
                          ? 'Review Published'
                          : '好评已记录'
                        : isEn
                        ? 'Rate Your Resort Stay'
                        : '评价本次度假行程'}
                    </h2>
                    <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums truncate">
                      {translatePackageTitle(reviewTarget.packageTitle, locale)} ·{' '}
                      {reviewTarget.checkInDate}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isReviewSublimating}
                  onClick={onCloseReview}
                  aria-label={isEn ? 'Close review dialog' : '关闭评价窗口'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                className={`rounded-2xl border p-3.5 text-center space-y-2 transition-colors duration-200 ${
                  isReviewSublimating
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/55'
                    : draftRating === 5
                    ? 'bg-amber-50/45 dark:bg-amber-950/20 border-amber-200/75 dark:border-amber-700/40'
                    : 'bg-[var(--bg)] border-[var(--line)]'
                }`}
              >
                <div className="flex items-center justify-center">
                  <StarBurstRating
                    value={draftRating}
                    onChange={(star) => {
                      onChangeDraftRating(star);
                      onSetReviewError(null);
                    }}
                    disabled={isReviewSublimating}
                    celebrateActive={isReviewSublimating}
                    powerSavingMode={powerSavingMode}
                    size="md"
                    isEn={isEn}
                  />
                </div>
                <motion.div
                  key={`${draftRating}-${locale}`}
                  initial={powerSavingMode ? false : { opacity: 0.65, y: 3, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY}
                  className="text-xs font-extrabold text-[var(--tx)] tabular-nums"
                >
                  {draftRating}.0 {isEn ? 'Stars' : '分'} ·{' '}
                  <span
                    className={
                      draftRating === 5
                        ? 'text-amber-600 dark:text-amber-300'
                        : 'text-[var(--pri-d)]'
                    }
                  >
                    {RATING_LABELS_BY_LOCALE[locale][draftRating]}
                  </span>
                </motion.div>
              </div>

              {draftDimensions && onChangeDraftDimensions && (
                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[var(--tx2)]">
                    {isEn
                      ? 'Dimension Scores (Service · Environment · Transport · Facilities)'
                      : '四维体验分项打分（同步套餐口碑雷达图）'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'service', label: isEn ? 'Service' : '服务' },
                        { key: 'environment', label: isEn ? 'Env' : '环境' },
                        { key: 'transport', label: isEn ? 'Transit' : '交通' },
                        { key: 'facilities', label: isEn ? 'Facilities' : '设施' },
                      ] as Array<{
                        key: keyof BookingReviewDimensions;
                        label: string;
                      }>
                    ).map((dim) => {
                      const val = draftDimensions[dim.key];
                      return (
                        <div
                          key={dim.key}
                          className="flex items-center justify-between gap-1.5 rounded-xl bg-[var(--card)] border border-[var(--line2)] px-2.5 py-1.5"
                        >
                          <span className="text-[11px] font-bold text-[var(--tx)]">
                            {dim.label}
                          </span>
                          <div
                            className="inline-flex items-center gap-0.5"
                            role="group"
                            aria-label={`${dim.label}`}
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                disabled={isReviewSublimating}
                                aria-label={`${dim.label} ${n}`}
                                onClick={() => {
                                  triggerHapticFeedback('tap', !powerSavingMode);
                                  onChangeDraftDimensions({
                                    ...draftDimensions,
                                    [dim.key]: n,
                                  });
                                }}
                                className="p-0.5 cursor-pointer disabled:opacity-50"
                              >
                                <Star
                                  className={`w-3 h-3 ${
                                    n <= val
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-[var(--line)]'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--tx2)]">
                  {isEn ? 'Highlights (Optional)' : '行程亮点标签（可选）'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REVIEW_TAGS_BY_LOCALE[locale].map((tag) => {
                    const selected = draftTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={isReviewSublimating}
                        onClick={() => onToggleDraftTag(tag)}
                        aria-pressed={selected}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="order-review-comment"
                    className="text-[11px] font-bold text-[var(--tx2)]"
                  >
                    {isEn ? 'Your Review' : '撰写点评'}
                  </label>
                  <span className="text-[10.5px] text-[var(--tx3)] tabular-nums">
                    {draftComment.length}/200
                  </span>
                </div>
                <textarea
                  id="order-review-comment"
                  rows={3}
                  maxLength={200}
                  disabled={isReviewSublimating}
                  value={draftComment}
                  onChange={(e) => {
                    onChangeDraftComment(e.target.value);
                    if (reviewError) onSetReviewError(null);
                  }}
                  placeholder={
                    isEn
                      ? 'Share your thoughts on stay, dining, or concierge service...'
                      : '聊聊这次一价全包假期的住宿、餐食或管家服务体验...'
                  }
                  className="w-full px-3 py-2.5 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-2xl resize-none focus:outline-none focus:border-[var(--pri)]"
                />
                {reviewError && (
                  <p className="text-[11px] font-bold text-red-700">
                    {reviewError}
                  </p>
                )}
              </div>

              <motion.button
                type="submit"
                disabled={isReviewSublimating}
                whileTap={
                  powerSavingMode || isReviewSublimating
                    ? undefined
                    : { scale: 0.975 }
                }
                className="w-full py-3 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: isReviewSublimating
                    ? '#059669'
                    : 'var(--pri-d)',
                }}
              >
                <motion.span
                  animate={
                    isReviewSublimating
                      ? powerSavingMode
                        ? { scale: 1 }
                        : { rotate: [0, -18, 12, 0], scale: [1, 1.2, 1] }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.28, ease: APPLE_EASE }}
                  className="inline-flex items-center justify-center shrink-0"
                >
                  {isReviewSublimating ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-200" />
                  )}
                </motion.span>
                <span>
                  {isReviewSublimating
                    ? isEn
                      ? 'Review Saved'
                      : '已好评闭环'
                    : isEn
                    ? 'Submit Review'
                    : '提交评价'}
                </span>
              </motion.button>
            </motion.form>
          </MotionSheet>
        )}
      </AnimatePresence>

      {/* 邀请同伴协同管理链接生成弹窗 */}
      <AnimatePresence>
        {inviteModalData && (
          <MotionSheet
            key="invite-companion-sheet"
            onClose={() => onSetInviteModalData(null)}
            dataTheme={inviteModalData.order.theme}
            ariaLabel="邀请同伴协同管理行程"
            powerSavingMode={powerSavingMode}
            sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-4 shadow-2xl border-t border-[var(--line)]"
          >

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)]">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Temporary Invite Link · Valid 24h'
                        : '临时协同链接 · 24 小时有效'}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
                    {isEn ? 'Invite Companion to Co-Manage' : '邀请同伴共同管理行程'}
                  </h2>
                  <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums">
                    {translatePackageTitle(inviteModalData.order.packageTitle, locale)} ·{' '}
                    {inviteModalData.order.checkInDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSetInviteModalData(null)}
                  aria-label={isEn ? 'Close invite dialog' : '关闭邀请窗口'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label
                  htmlFor="invite-inviter-name"
                  className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                >
                  {isEn
                    ? 'Your Name (visible to companions)'
                    : '您的称呼（同伴打开链接后可见）'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="invite-inviter-name"
                    type="text"
                    maxLength={16}
                    value={inviteModalData.inviterName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      const refreshed = onCreateCollabInvite(
                        inviteModalData.order,
                        nextName
                      );
                      onSetInviteModalData((prev) =>
                        prev
                          ? {
                              ...prev,
                              inviterName: nextName,
                              session: refreshed,
                              copied: false,
                            }
                          : null
                      );
                    }}
                    placeholder={isEn ? 'e.g. Alex' : '例如：林栖'}
                    className="flex-1 px-3 py-2 text-xs font-semibold bg-[var(--bg)] border border-[var(--line)] rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const refreshed = onCreateCollabInvite(
                        inviteModalData.order,
                        inviteModalData.inviterName
                      );
                      onSetInviteModalData((prev) =>
                        prev ? { ...prev, session: refreshed, copied: false } : null
                      );
                      onNotify(
                        isEn
                          ? 'Generated a fresh temporary invite link'
                          : '已重新生成新的临时分享链接'
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx2)] cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Refresh' : '刷新'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)]">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Co-Manage Link' : '专属临时分享链接'}</span>
                  </span>
                  <span className="text-[var(--tx3)] tabular-nums">
                    {isEn ? 'Expires' : '有效至'}{' '}
                    {formatExpiryLabel(inviteModalData.session.expiresAt)}
                  </span>
                </div>

                <input
                  type="text"
                  readOnly
                  value={inviteModalData.session.url}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={isEn ? 'Temporary share URL' : '临时分享链接'}
                  className="w-full px-2.5 py-2 text-[11px] font-mono bg-[var(--card)] border border-[var(--line)] rounded-xl text-[var(--tx)] select-all"
                />

                <p className="text-[10.5px] text-[var(--tx2)] leading-relaxed">
                  {isEn
                    ? `Companions can view all steps, route map, verify passes & reschedule "${translatePackageTitle(inviteModalData.order.packageTitle, 'en')}" in sync.`
                    : `同伴打开此链接后，可直接查看「${inviteModalData.order.packageTitle}」全部服务步骤、地图路线并协同操作核销与调期，变更状态将在各端同步。`}
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        inviteModalData.session.url
                      );
                    } catch {
                      // 剪贴板权限受限时的兜底提示
                    }
                    onSetInviteModalData((prev) =>
                      prev ? { ...prev, copied: true } : null
                    );
                    onNotify(
                      isEn
                        ? 'Copied invite link! Share it with your travel companions.'
                        : '已复制临时邀请链接，快发给同行伙伴吧'
                    );
                  }}
                  className="w-full py-3 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  {inviteModalData.copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{isEn ? 'Link Copied' : '已复制分享链接'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>{isEn ? 'Copy Invite Link' : '复制临时分享链接'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const targetSession = inviteModalData.session;
                    onSetInviteModalData(null);
                    onPreviewCollabLink(targetSession);
                  }}
                  className="w-full py-2.5 rounded-full text-xs font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--pri-d)] cursor-pointer min-h-[40px] inline-flex items-center justify-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? 'Preview Companion View'
                      : '模拟同伴打开链接（协同核销视角）'}
                  </span>
                </button>
              </div>
          </MotionSheet>
        )}
      </AnimatePresence>

      {/* 通用「行程工具箱」弹出菜单 */}
      <AnimatePresence>
        {toolboxOrder && (
          <MotionSheet
            key="itinerary-toolbox-sheet"
            onClose={onCloseToolbox}
            dataTheme={toolboxOrder.theme}
            ariaLabel={isEn ? 'Itinerary Toolbox' : '行程工具箱'}
            powerSavingMode={powerSavingMode}
            sheetClassName="bg-white dark:bg-[#131d1b] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-6 space-y-4 shadow-2xl border-t border-[var(--line)] will-change-transform"
          >

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)]">
                    <Wrench className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Order Utilities' : '更多工具与便携服务'}</span>
                  </div>
                  <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5">
                    {isEn ? 'More Order Actions' : '更多订单操作'}
                  </h2>
                  <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate tabular-nums">
                    {translatePackageTitle(toolboxOrder.packageTitle, locale)} ·{' '}
                    {toolboxOrder.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseToolbox}
                  aria-label={isEn ? 'Close toolbox' : '关闭工具箱'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {(
                  [
                    {
                      key: 'lifecycle',
                      icon: GitBranch,
                      title: isEn ? 'Order Lifecycle' : '订单生命周期',
                      desc: (() => {
                        const info = BookingOrderLifecycle.inspect(
                          toolboxOrder,
                          Date.now(),
                          locale
                        );
                        return isEn
                          ? `${info.stageTitleEn} · ${info.deadline.remainingTextEn}`
                          : `${info.stageTitleZh} · ${
                              info.deadline.hasDeadline
                                ? `${info.deadline.labelZh} ${info.deadline.remainingTextZh}`
                                : info.deadline.remainingTextZh
                            }`;
                      })(),
                      disabled: false,
                      onClick: () => {
                        const id = toolboxOrder.id;
                        onCloseToolbox();
                        setLifecycleOrderId(id);
                      },
                    },
                    {
                      key: 'concierge',
                      icon: Headphones,
                      title: isEn ? 'Contact Concierge' : '联系礼宾',
                      desc: isEn
                        ? 'Butler shuttle, luggage transfer & instant support'
                        : '预约礼宾接驳车、行李托运与履约管家沟通',
                      disabled: toolboxOrder.steps.length === 0,
                      onClick: () => {
                        const targetOrder = toolboxOrder;
                        const defaultStep =
                          targetOrder.steps.find((s) => s.verified) ??
                          targetOrder.steps[0];
                        onCloseToolbox();
                        if (defaultStep) {
                          onToolboxOpenConcierge(targetOrder, defaultStep.id);
                        }
                      },
                    },
                    {
                      key: 'export-pdf',
                      icon: FileDown,
                      title:
                        exportingOrderId === toolboxOrder.id
                          ? isEn
                            ? 'Exporting PDF...'
                            : '正在生成行程单...'
                          : isEn
                          ? 'Export Itinerary PDF'
                          : '导出行程单',
                      desc: isEn
                        ? 'Generate printable PDF with QR codes & schedule'
                        : '生成包含核销节点与时间轴的离线行程文档',
                      disabled: exportingOrderId === toolboxOrder.id,
                      onClick: () => {
                        const targetOrder = toolboxOrder;
                        onCloseToolbox();
                        onExportOrderPdf(targetOrder, targetOrder.theme);
                      },
                    },
                    {
                      key: 'add-calendar',
                      icon: CalendarPlus,
                      title: isEn ? 'Add to Calendar' : '一键添加至日历',
                      desc: isEn
                        ? 'Download .ics reminders for all itinerary nodes'
                        : '导出标准 .ics 日程文件至系统日历提醒',
                      disabled: false,
                      onClick: () => {
                        const targetOrder = toolboxOrder;
                        onCloseToolbox();
                        onAddToCalendar(targetOrder);
                      },
                    },
                    {
                      key: 'local-backup',
                      icon: HardDriveDownload,
                      title:
                        backingUpOrderId === toolboxOrder.id
                          ? isEn
                            ? 'Backing up JSON...'
                            : '备份保存中...'
                          : isEn
                          ? 'Local Backup (JSON)'
                          : '本地备份',
                      desc: isEn
                        ? 'Save order & verification records locally'
                        : '保存订单明细与核销凭证 JSON 副本至本地',
                      disabled: backingUpOrderId === toolboxOrder.id,
                      onClick: () => {
                        const targetOrder = toolboxOrder;
                        onCloseToolbox();
                        onLocalBackup(targetOrder);
                      },
                    },
                  ] as const
                ).map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <motion.button
                      key={item.key}
                      type="button"
                      initial={
                        powerSavingMode ? false : { opacity: 0, y: 12 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        powerSavingMode
                          ? { duration: 0.1 }
                          : {
                              delay: 0.04 + idx * 0.035,
                              duration: 0.22,
                              ease: APPLE_EASE,
                            }
                      }
                      whileTap={powerSavingMode ? undefined : { scale: 0.985 }}
                      onClick={item.onClick}
                      disabled={item.disabled}
                      className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--pri-xl)] hover:border-[var(--pri)]/35 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors disabled:opacity-55"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1a2624] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0 shadow-2xs">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)]">
                            {item.title}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                    </motion.button>
                  );
                })}
              </div>

              <motion.div
                initial={powerSavingMode ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  powerSavingMode
                    ? { duration: 0.1 }
                    : { delay: 0.16, duration: 0.22, ease: APPLE_EASE }
                }
                className={`pt-2 border-t border-[var(--line2)] grid gap-2 ${
                  aiFeaturesEnabled ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    const targetOrder = toolboxOrder;
                    onCloseToolbox();
                    onOpenPosterOrder(targetOrder);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/40 text-xs font-bold text-[var(--tx)] cursor-pointer min-h-[40px]"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                  <span>{isEn ? 'Share Poster' : '分享订单海报'}</span>
                </button>

                {aiFeaturesEnabled && (
                  <button
                    type="button"
                    disabled={snapshotLoadingId === toolboxOrder.id}
                    onClick={() => {
                      const targetOrder = toolboxOrder;
                      onCloseToolbox();
                      onFetchSnapshotTags(targetOrder);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/40 text-xs font-bold text-[var(--tx)] cursor-pointer min-h-[40px] disabled:opacity-60"
                  >
                    <Tag className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                    <span>
                      {snapshotLoadingId === toolboxOrder.id
                        ? isEn
                          ? 'Extracting...'
                          : '提炼中...'
                        : isEn
                        ? 'AI Snapshot'
                        : '行程快照'}
                    </span>
                  </button>
                )}
              </motion.div>

              {onDeleteOrder &&
                (toolboxOrder.status === 'cancelled' ||
                  toolboxOrder.status === 'refunded') && (
                  <motion.div
                    initial={powerSavingMode ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      powerSavingMode
                        ? { duration: 0.1 }
                        : { delay: 0.2, duration: 0.2, ease: APPLE_EASE }
                    }
                    className="pt-2 border-t border-[var(--line2)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const target = toolboxOrder;
                        onCloseToolbox();
                        setDeleteConfirmOrder(target);
                      }}
                      className="w-full p-3 rounded-2xl border border-rose-200 dark:border-rose-800/55 bg-rose-50/85 hover:bg-rose-100/80 dark:bg-rose-950/35 dark:hover:bg-rose-950/55 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800/60 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0 shadow-2xs">
                          <Trash2 className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-rose-700 dark:text-rose-200">
                            {isEn ? 'Delete Order' : '删除订单'}
                          </div>
                          <div className="text-[10.5px] text-rose-600/85 dark:text-rose-300/80 truncate mt-0.5">
                            {isEn
                              ? 'Remove voided record and stale vouchers'
                              : '移除已作废订单与陈旧凭证记录'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
                    </button>
                  </motion.div>
                )}
          </MotionSheet>
        )}
      </AnimatePresence>

      {/* 作废订单二次确认删除弹窗（Apple 居中弹性缩放模态） */}
      <AnimatePresence>
        {deleteConfirmOrder && (
          <MotionDialog
            key={`delete-confirm-${deleteConfirmOrder.id}`}
            onClose={() => setDeleteConfirmOrder(null)}
            dataTheme={deleteConfirmOrder.theme}
            ariaLabel={isEn ? 'Confirm delete order' : '确认删除订单'}
            powerSavingMode={powerSavingMode}
            dialogClassName="bg-[var(--card)]/95 backdrop-blur-xl text-[var(--tx)] w-full max-w-[344px] rounded-[26px] p-5 space-y-4 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.42)] border border-[var(--line)]"
          >
            <div className="flex flex-col items-center text-center space-y-2.5 pt-0.5">
              <motion.span
                initial={powerSavingMode ? false : { scale: 0.72, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={
                  powerSavingMode
                    ? { duration: 0.1 }
                    : { ...APPLE_SPRING_SNAPPY, delay: 0.04 }
                }
                className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/55 border border-rose-200/90 dark:border-rose-800/60 flex items-center justify-center text-rose-600 dark:text-rose-300 shadow-xs"
              >
                <AlertTriangle className="w-5 h-5" />
              </motion.span>
              <div className="space-y-1">
                <h2 className="text-[15px] font-extrabold text-[var(--tx)] tracking-tight">
                  {isEn ? 'Delete Voided Order?' : '确认删除该作废订单？'}
                </h2>
                <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                  {isEn
                    ? `This will permanently remove "${translatePackageTitle(deleteConfirmOrder.packageTitle, 'en')}" and its voided vouchers from your history.`
                    : `将从订单记录中永久移除「${deleteConfirmOrder.packageTitle}」及作废核销凭证，删除后无法恢复。`}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line2)] px-3 py-2 flex items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="text-[var(--tx3)] truncate">
                {deleteConfirmOrder.checkInDate} · {deleteConfirmOrder.id}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-300 font-bold text-[10px] shrink-0">
                {deleteConfirmOrder.status === 'refunded'
                  ? isEn
                    ? 'Refunded'
                    : '已退款'
                  : isEn
                  ? 'Cancelled'
                  : '已取消'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                onClick={() => setDeleteConfirmOrder(null)}
                className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer transition-colors hover:bg-[var(--line2)]/40"
              >
                {isEn ? 'Cancel' : '再想想'}
              </motion.button>
              <motion.button
                type="button"
                whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                onClick={() => {
                  const id = deleteConfirmOrder.id;
                  setDeleteConfirmOrder(null);
                  onDeleteOrder?.(id);
                }}
                className="min-h-[44px] py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Delete Order' : '确认删除'}</span>
              </motion.button>
            </div>
          </MotionDialog>
        )}
      </AnimatePresence>

      {/* 独立订单生命周期详情弹窗 */}
      <AnimatePresence>
        {lifecycleOrder && (
            <OrderLifecycleModal
              order={lifecycleOrder}
              locale={locale}
              powerSavingMode={powerSavingMode}
              onClose={() => setLifecycleOrderId(null)}
              onArchiveCompletedOrder={onArchiveCompletedOrder}
              onOpenPayModal={onOpenPayModal}
              onOpenQrModal={onOpenQrModal}
              onOpenRefundModal={onOpenRefundModal}
              onRequestDeleteOrder={
                onDeleteOrder ? (target) => setDeleteConfirmOrder(target) : undefined
              }
            />
        )}
      </AnimatePresence>
    </>
  );
};
