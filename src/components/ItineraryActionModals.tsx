import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  ImagePlus,
  Link2,
  RefreshCw,
  Share2,
  Star,
  Tag,
  Trash2,
  UserPlus,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookingOrder,
  BookingReview,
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
import { deleteLocalReviewAttachments, getLocalReviewAttachment, putLocalReviewAttachment, readLocalOrderReviewDraft } from '../utils/localOrderReviewDrafts';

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
  draftComment: string;
  draftTags: string[];
  reviewError: string | null;
  onChangeDraftRating: (rating: number) => void;
  onChangeDraftComment: (comment: string) => void;
  onToggleDraftTag: (tag: string) => void;
  onSetReviewError: (err: string | null) => void;
  onCloseReview: () => void;
  onSubmitReview: (orderId: string, review: BookingReview) => boolean;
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
  draftComment,
  draftTags,
  reviewError,
  onChangeDraftRating,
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
  const [reviewMedia, setReviewMedia] = useState<File[]>([]);
  const [reviewMediaStatus, setReviewMediaStatus] = useState('');
  const reviewCloseTimerRef = useRef<number | null>(null);
  const reviewMediaInputRef = useRef<HTMLInputElement | null>(null);
  const reviewMediaPreviews = useMemo(
    () => reviewMedia.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      id: `${file.name}-${file.lastModified}-${file.size}`,
    })),
    [reviewMedia]
  );

  useEffect(() => {
    setIsReviewSublimating(false);
    setReviewMedia([]);
    setReviewMediaStatus('');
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

  useEffect(
    () => () => reviewMediaPreviews.forEach((item) => URL.revokeObjectURL(item.url)),
    [reviewMediaPreviews]
  );

  useEffect(() => {
    let cancelled = false;
    const metadata = (reviewTarget ? readLocalOrderReviewDraft(reviewTarget.id) : null)?.attachments || reviewTarget?.review?.attachments || [];
    if (!reviewTarget || !metadata.length) return;
    void Promise.all(metadata.map(async (item) => {
      const blob = await getLocalReviewAttachment(item.id);
      return blob ? new File([blob], item.name, { type: item.mimeType }) : null;
    })).then((files) => { if (!cancelled) setReviewMedia(files.filter((file): file is File => file !== null)); })
      .catch(() => { if (!cancelled) setReviewMediaStatus(isEn ? 'Could not read saved local attachments; metadata is retained.' : '读取本机附件失败，附件信息仍保留；可重试或重新选择文件。'); });
    return () => { cancelled = true; };
  }, [reviewTarget?.id, reviewTarget?.review?.attachments, isEn]);

  const handleReviewMediaChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    const accepted: File[] = [];
    let warning = '';
    for (const file of selected) {
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        warning = '仅支持图片或视频文件。';
        continue;
      }
      const maxBytes = file.type.startsWith('video/') ? 60 * 1024 * 1024 : 12 * 1024 * 1024;
      if (file.size > maxBytes) {
        warning = file.type.startsWith('video/')
          ? '单个视频请控制在 60 MB 以内。'
          : '单张图片请控制在 12 MB 以内。';
        continue;
      }
      accepted.push(file);
    }
    const additions = accepted.slice(0, Math.max(0, 6 - reviewMedia.length));
    if (accepted.length > additions.length) warning = '最多添加 6 个图片或视频。';
    if (additions.length > 0) {
      setReviewMedia((current) => [...current, ...additions].slice(0, 6));
      setReviewMediaStatus(warning || (isEn
        ? 'Selected; files will be saved locally when you save this draft. They are not uploaded or published.'
        : `已选择 ${reviewMedia.length + additions.length} 个附件；保存草稿时写入本机，不会上传或公开发布。`));
    } else if (warning) {
      setReviewMediaStatus(warning);
    }
  };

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
                  {rescheduleTarget.order.isDemoOrder
                    ? isEn ? 'Demo time options' : '演示时段选项'
                    : isEn ? 'Quick Slots' : '一键顺延至可用时段'}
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

              {rescheduleTarget.order.isDemoOrder && (
                <p className="text-[10.5px] leading-relaxed text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/45 rounded-xl px-3 py-2">
                  {isEn
                    ? 'Demo-only change: updates this local preview only. It does not contact merchants, reserve a slot, or change a real booking.'
                    : '本地演示改期：只更新本地预览，不会联系商家、占用档期或变更真实预约。'}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[44px]"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                {rescheduleTarget.order.isDemoOrder
                  ? isEn ? 'Save demo-only time change' : '确认本地演示改期'
                  : isEn ? 'Confirm & Sync with Merchant' : '确认调整并同步商家排期'}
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
              onSubmit={async (e) => {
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
                const prior = readLocalOrderReviewDraft(reviewTarget.id)?.attachments || reviewTarget.review?.attachments || [];
                const attachments: Array<{ id: string; name: string; mimeType: string; size: number }> = [];
                try {
                  for (const file of reviewMedia) {
                    const existing = prior.find((item) => item.name === file.name && item.size === file.size && item.mimeType === file.type);
                    const id = existing?.id || `review-${reviewTarget.id}-${crypto.randomUUID()}`;
                    if (!existing) await putLocalReviewAttachment(id, file);
                    attachments.push({ id, name: file.name, mimeType: file.type, size: file.size });
                  }
                } catch (error) {
                  onSetReviewError(error instanceof Error ? error.message : (isEn ? 'Attachment save failed; nothing was saved.' : '附件保存失败，草稿未提交，请重试。'));
                  setReviewMediaStatus(error instanceof Error ? error.message : (isEn ? 'Attachment save failed.' : '附件保存失败，请检查本机存储空间或权限。'));
                  return;
                }
                triggerHapticFeedback('verify');
                const savedLocally = onSubmitReview(reviewTarget.id, {
                  rating: draftRating,
                  comment: trimmed,
                  tags: draftTags,
                  attachments,
                  createdAt: todayYmd,
                });
                if (!savedLocally) {
                  const priorIds = new Set(prior.map((item) => item.id));
                  void deleteLocalReviewAttachments(attachments.filter((item) => !priorIds.has(item.id)).map((item) => item.id));
                  onSetReviewError(
                    isEn
                      ? 'This browser could not save the local draft. Nothing was published.'
                      : '本机草稿保存失败；内容没有发布，请检查浏览器存储后重试。'
                  );
                  return;
                }
                const retainedIds = new Set(attachments.map((item) => item.id));
                void deleteLocalReviewAttachments(prior.filter((item) => !retainedIds.has(item.id)).map((item) => item.id));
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
                          ? 'Local Draft Saved'
                          : '本机草稿已保存'
                        : isEn
                        ? 'Write a Trip Review Draft'
                        : '写下本次行程体验'}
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

              <div role="note" className="rounded-xl border border-[var(--pri)]/20 bg-[var(--pri-xl)]/65 px-3 py-2 text-[10px] leading-relaxed text-[var(--tx2)]">
                {isEn
                  ? 'Completed order only. This demo saves text on this device; it is not sent to the merchant or published.'
                  : '仅已完成订单可写。当前是本机演示草稿，不会发送给商家，也不会公开发布。'}
              </div>

              <div
                className={`rounded-2xl border p-3.5 text-center space-y-2 transition-colors duration-200 ${
                  isReviewSublimating
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/55'
                    : 'bg-[var(--bg)] border-[var(--line)]'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star, idx) => {
                    const active = star <= draftRating;
                    return (
                      <button
                        key={star}
                        type="button"
                        disabled={isReviewSublimating}
                        onClick={() => {
                          onChangeDraftRating(star);
                          onSetReviewError(null);
                        }}
                        aria-label={`${star} star rating`}
                        aria-pressed={active}
                        className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                      >
                        <motion.span
                          animate={
                            isReviewSublimating && active && !powerSavingMode
                              ? {
                                  rotate: [0, -10, 14, 0],
                                  scale: [1, 1.16, 1],
                                }
                              : { rotate: 0, scale: 1 }
                          }
                          transition={{
                            duration: 0.28,
                            delay: idx * 0.025,
                            ease: APPLE_EASE,
                          }}
                          className="inline-flex items-center justify-center"
                        >
                          <Star
                            className={`w-7 h-7 transition-colors ${
                              active
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </motion.span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs font-extrabold text-[var(--tx)] tabular-nums">
                  {draftRating}.0 {isEn ? 'Stars' : '分'} ·{' '}
                  <span className="text-[var(--pri-d)]">
                    {RATING_LABELS_BY_LOCALE[locale][draftRating]}
                  </span>
                </div>
              </div>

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
                    {isEn ? 'Local draft text' : '体验内容 · 本机草稿'}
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

              <button type="button" onClick={() => {
                const title = translatePackageTitle(reviewTarget.packageTitle, locale);
                const tags = draftTags.length ? `${isEn ? 'Highlights' : '标签'}：${draftTags.join('、')}` : '';
                onChangeDraftComment([title, `${draftRating} ${isEn ? 'stars' : '星'}`, tags].filter(Boolean).join(' · ') + (isEn ? '. Please edit to reflect your actual experience.' : '。请根据本人真实体验补充修改。'));
                onSetReviewError(null);
              }} className="text-[10px] font-bold text-[var(--pri-d)] underline underline-offset-2">{isEn ? 'Generate review draft' : '智能生成评价草稿'}</button>
              <p className="text-[9px] text-[var(--tx3)]">{isEn ? 'Template uses only package name, rating and selected tags; edit based on your real experience. Never published.' : '模板仅根据套餐名、当前星级和已选标签生成，请本人按真实体验编辑；内容不会发布。'}</p>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--tx2)]">
                    {isEn ? 'Photos / short videos (saved locally)' : '照片 / 短视频（保存在本机）'}
                  </span>
                  <span className="text-[9px] text-[var(--tx3)]">最多 6 个</span>
                </div>
                <input
                  ref={reviewMediaInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  className="sr-only"
                  aria-label={isEn ? 'Choose review photos or videos' : '选择评价照片或短视频'}
                  onChange={handleReviewMediaChange}
                />
                <button
                  type="button"
                  onClick={() => reviewMediaInputRef.current?.click()}
                  disabled={reviewMedia.length >= 6 || isReviewSublimating}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-dashed border-[var(--pri)]/50 bg-[var(--bg)] px-3 text-[10px] font-extrabold text-[var(--pri-d)] disabled:opacity-45 dark:text-[var(--pri)]"
                >
                  <ImagePlus className="h-4 w-4" />
                  <Video className="h-4 w-4" />
                  {isEn ? 'Choose media' : '选择媒体'}
                </button>
                {reviewMediaPreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {reviewMediaPreviews.map(({ file, id, url }) => (
                      <div key={id} className="relative aspect-square overflow-hidden rounded-xl border border-[var(--line)] bg-black/5">
                        {file.type.startsWith('video/') ? (
                          <video src={url} controls playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`视频预览：${file.name}`} />
                        ) : (
                          <img src={url} alt={`体验照片预览：${file.name}`} className="h-full w-full object-cover" />
                        )}
                        <button
                          type="button"
                          aria-label={`移除${file.name}`}
                          onClick={() => setReviewMedia((current) => current.filter((item) => item !== file))}
                          className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white"
                        ><X className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[9.5px] leading-relaxed text-[var(--tx3)]" role="status" aria-live="polite">
                  {reviewMediaStatus || (reviewMedia.length > 0
                    ? isEn
                      ? `${reviewMedia.length} attachment${reviewMedia.length === 1 ? '' : 's'} will be saved locally with the draft.`
                      : `${reviewMedia.length} 个附件将在保存评价草稿时写入本机。`
                    : isEn
                      ? 'Add up to 6 photos or short videos. Files are stored only on this device after saving the draft.'
                      : '最多添加 6 张照片或短视频；保存草稿后仅存于本机，不会上传或公开。')}
                </p>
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
                      ? 'Local Draft Saved'
                      : '本机草稿已保存'
                    : isEn
                    ? 'Save Local Draft'
                    : '保存本机草稿'}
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
                        if (toolboxOrder.isDemoOrder) {
                          const demoStageLabels = isEn
                            ? {
                                pending_payment: 'Demo pending · no charge',
                                active: 'Demo confirmed · no inventory held',
                                completed: 'Demo flow completed',
                                cancelled: 'Demo ended · no transaction',
                                refunding: 'Demo after-sales in progress',
                                refunded: 'Demo ended · no refund issued',
                              }
                            : {
                                pending_payment: '待确认演示 · 未扣款',
                                active: '演示已确认 · 未锁库存',
                                completed: '演示流程完成',
                                cancelled: '演示已结束 · 未发生交易',
                                refunding: '售后演示处理中',
                                refunded: '演示流程结束 · 未发生实际退款',
                              };
                          const timerText = info.deadline.hasDeadline
                            ? `${isEn ? 'Demo timer' : '演示时限'} ${
                                isEn
                                  ? info.deadline.remainingTextEn
                                  : info.deadline.remainingTextZh
                              }`
                            : isEn ? 'No active timer' : '无待办时限';
                          return `${demoStageLabels[toolboxOrder.status]} · ${timerText}`;
                        }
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
                {deleteConfirmOrder.isDemoOrder
                  ? isEn
                    ? 'Demo ended'
                    : '演示已结束'
                  : deleteConfirmOrder.status === 'refunded'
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
