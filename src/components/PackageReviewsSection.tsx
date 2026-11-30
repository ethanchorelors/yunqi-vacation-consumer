import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareText,
  PenLine,
  Star,
  ThumbsUp,
  X,
  ZoomIn,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getPackageReviewAnalytics,
  loadDirectPackageReviews,
  PackageReviewItem,
  ReviewCompanionType,
  ReviewDimensionSummary,
  ReviewPhotoItem,
  ReviewSentiment,
  REVIEWS_UPDATED_EVENT,
  saveDirectPackageReview,
} from '../data/packageReviewsData';
import {
  BookingOrder,
  BookingReviewDimensions,
  PackageItem,
} from '../types/resort';
import { isOrderCompleted } from '../utils/itineraryHelpers';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { ExpandableCollapse } from './MotionPrimitives';
import { ReviewScoreRadarChart } from './ReviewScoreRadarChart';
import { ReviewSentimentDonutChart } from './ReviewSentimentDonutChart';
import { StarBurstRating } from './StarBurstRating';

interface PackageReviewsSectionProps {
  pkg: PackageItem;
  bookings?: BookingOrder[];
  powerSavingMode?: boolean;
  onOpenOrderReview?: (orderId: string) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
  onReviewAdded?: (review: PackageReviewItem) => void;
}

const HELPFUL_STORAGE_KEY = 'yunqi_helpful_reviews_v1';

const WRITE_REVIEW_TAGS = [
  '景色好',
  '管家服务贴心',
  '餐食惊艳',
  '接驳省心',
  '亲子友好',
  '性价比高',
];

const COMPANION_TYPES: ReviewCompanionType[] = [
  '情侣同行',
  '亲子家庭',
  '好友结伴',
  '企业团队',
  '独自放空',
];

const RATING_TEXT: Record<number, string> = {
  1: '有待提升',
  2: '体验一般',
  3: '整体不错',
  4: '很满意',
  5: '超预期推荐',
};

function loadHelpfulIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HELPFUL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export type ReviewFilterMode =
  | 'all'
  | 'photo'
  | 'video'
  | 'five_star'
  | `aspect:${string}`
  | `companion:${'亲子家庭' | '情侣同行' | '好友结伴'}`;

function isReviewVideo(item: ReviewPhotoItem): boolean {
  const media = item as ReviewPhotoItem & {
    type?: string;
    mediaType?: string;
    mimeType?: string;
    isVideo?: boolean;
  };
  return Boolean(
    media.isVideo ||
      /video/i.test(`${media.type ?? ''} ${media.mediaType ?? ''} ${media.mimeType ?? ''}`) ||
      /\.(mp4|webm|ogg|mov)(?:[?#].*)?$/i.test(media.url)
  );
}

export const PackageReviewsSection: React.FC<PackageReviewsSectionProps> = ({
  pkg,
  bookings = [],
  powerSavingMode = false,
  onOpenOrderReview,
  onNotify,
  onReviewAdded,
}) => {
  const [directReviews, setDirectReviews] = useState<PackageReviewItem[]>(
    loadDirectPackageReviews
  );
  useEffect(() => {
    const refresh = () => setDirectReviews(loadDirectPackageReviews());
    window.addEventListener(REVIEWS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(REVIEWS_UPDATED_EVENT, refresh);
  }, []);

  const analytics = useMemo(
    () => getPackageReviewAnalytics(pkg, bookings, directReviews),
    [pkg, bookings, directReviews]
  );

  const [filterMode, setFilterMode] = useState<ReviewFilterMode>('all');
  const [sentimentFilter, setSentimentFilter] =
    useState<ReviewSentiment | null>(null);
  const [timelineOrder, setTimelineOrder] = useState<'desc' | 'asc'>('desc');
  const [activeRadarKey, setActiveRadarKey] = useState<
    ReviewDimensionSummary['key'] | null
  >(null);
  const [expanded, setExpanded] = useState(true);
  const [helpfulIds, setHelpfulIds] = useState<string[]>(loadHelpfulIds);
  const [lightboxState, setLightboxState] = useState<{
    photos: ReviewPhotoItem[];
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!lightboxState) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setLightboxState(null);
      } else if (e.key === 'ArrowRight' && lightboxState.photos.length > 1) {
        setLightboxState((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index + 1) % prev.photos.length,
              }
            : null
        );
      } else if (e.key === 'ArrowLeft' && lightboxState.photos.length > 1) {
        setLightboxState((prev) =>
          prev
            ? {
                ...prev,
                index:
                  (prev.index - 1 + prev.photos.length) % prev.photos.length,
              }
            : null
        );
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [lightboxState]);

  // 站内「我要评价」流程（已核销订单可一键跳转 ReviewModal；无已核销订单时展开完整交互式提交步骤）
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftRating, setDraftRating] = useState(5);
  const [draftDimensions, setDraftDimensions] =
    useState<BookingReviewDimensions>({
      service: 5,
      environment: 5,
      transport: 5,
      facilities: 5,
    });
  const [dimensionsCustomized, setDimensionsCustomized] = useState(false);
  const [draftCompanion, setDraftCompanion] =
    useState<ReviewCompanionType>('情侣同行');
  const [draftTags, setDraftTags] = useState<string[]>([
    '景色好',
    '管家服务贴心',
  ]);
  const [draftComment, setDraftComment] = useState('');
  const [draftPhotos, setDraftPhotos] = useState<ReviewPhotoItem[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const completedOrderForPkg = useMemo(
    () =>
      bookings.find(
        (b) =>
          b.packageId === pkg.id &&
          b.status !== 'cancelled' &&
          isOrderCompleted(b)
      ) ?? null,
    [bookings, pkg.id]
  );

  const activeOrderForPkg = useMemo(
    () =>
      bookings.find(
        (b) =>
          b.packageId === pkg.id &&
          b.status === 'active' &&
          !isOrderCompleted(b)
      ) ?? null,
    [bookings, pkg.id]
  );

  const handleWriteReviewClick = () => {
    triggerHapticFeedback('tap', !powerSavingMode);
    if (!completedOrderForPkg) {
      onNotify?.('完成行程后即可发表评价', 'warning');
      return;
    }
    if (onOpenOrderReview) {
      onOpenOrderReview(completedOrderForPkg.id);
      return;
    }
    setComposerOpen((prev) => !prev);
    setComposerError(null);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(
      0,
      3 - draftPhotos.length
    );
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraftPhotos((prev) =>
            prev.length >= 3
              ? prev
              : [
                  ...prev,
                  {
                    url: reader.result as string,
                    caption: `${pkg.destination}实拍`,
                  },
                ]
          );
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSubmitInlineReview = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanComment = draftComment.trim();
    if (!cleanComment) {
      setComposerError('请填写几句真实的度假感受再提交');
      return;
    }

    const now = new Date();
    const dateLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} 评价`;
    const newReview: PackageReviewItem = {
      id: `direct-rev-${pkg.id}-${Date.now()}`,
      packageId: pkg.id,
      authorName: activeOrderForPkg ? '在途住客评价' : '云栖体验官',
      authorInitials: '我',
      companionType: draftCompanion,
      stayDateLabel: dateLabel,
      guestSpec: activeOrderForPkg?.guests ?? pkg.unit.replace('/', ''),
      rating: draftRating,
      dimensions: { ...draftDimensions },
      verifiedStay: Boolean(activeOrderForPkg || completedOrderForPkg),
      helpfulCount: 1,
      aspectTags: draftTags.length > 0 ? draftTags : ['景色好'],
      comment: cleanComment,
      photos: draftPhotos.length > 0 ? draftPhotos : undefined,
      isUserSubmitted: true,
      timelineTimestamp: now.getTime(),
      linkedOrderId: activeOrderForPkg?.id ?? completedOrderForPkg?.id,
    };

    saveDirectPackageReview(newReview);
    setDirectReviews((prev) => [newReview, ...prev]);
    onReviewAdded?.(newReview);
    setDraftComment('');
    setDraftPhotos([]);
    setDimensionsCustomized(false);
    setDraftDimensions({
      service: 5,
      environment: 5,
      transport: 5,
      facilities: 5,
    });
    setComposerError(null);
    setComposerOpen(false);
    setFilterMode('all');
    setSentimentFilter(null);
    setTimelineOrder('desc');
    triggerHapticFeedback('verify', !powerSavingMode);
    onNotify?.('评价已提交并置顶展示，感谢您的真实分享');
  };

  const toggleHelpful = (reviewId: string) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setHelpfulIds((prev) => {
      const next = prev.includes(reviewId)
        ? prev.filter((id) => id !== reviewId)
        : [...prev, reviewId];
      try {
        window.localStorage.setItem(HELPFUL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleToggleSentimentFilter = (nextSentiment: ReviewSentiment | null) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setSentimentFilter(nextSentiment);
  };

  const filteredReviews = useMemo<PackageReviewItem[]>(() => {
    let base = analytics.reviews;
    if (sentimentFilter) {
      base = base.filter((r) => r.sentiment === sentimentFilter);
    }
    if (filterMode === 'photo') {
      base = base.filter((r) => Boolean(r.photos?.some((media) => !isReviewVideo(media))));
    } else if (filterMode === 'video') {
      base = base.filter((r) => Boolean(r.photos?.some(isReviewVideo)));
    } else if (filterMode === 'five_star') {
      base = base.filter((r) => r.rating >= 4.8);
    } else if (filterMode.startsWith('aspect:')) {
      const tag = filterMode.slice('aspect:'.length);
      base = base.filter((r) => r.aspectTags.includes(tag));
    } else if (filterMode.startsWith('companion:')) {
      const companion = filterMode.slice('companion:'.length);
      base = base.filter((r) => r.companionType === companion);
    }
    return timelineOrder === 'asc' ? [...base].reverse() : base;
  }, [analytics.reviews, filterMode, sentimentFilter, timelineOrder]);

  const visibleReviews = expanded
    ? filteredReviews
    : filteredReviews.slice(0, 3);

  return (
    <section
      id="pdp-reviews-section"
      aria-labelledby="pdp-reviews-heading"
      className="space-y-4"
    >
      {/* 顶部标题与「我要评价」主入口按钮 */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3
            id="pdp-reviews-heading"
            className="text-sm font-extrabold text-[var(--tx)]"
          >
            评分概览
          </h3>
          <p className="text-[11px] font-medium text-[var(--tx3)] tabular-nums mt-0.5">
            {analytics.totalReviews} 条核销实住评价 · 履约率 {analytics.fulfillmentRate}%
          </p>
        </div>
        <motion.button
          type="button"
          onClick={handleWriteReviewClick}
          whileTap={powerSavingMode ? undefined : { scale: 0.96 }}
          transition={APPLE_SPRING_SNAPPY}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e] text-[12px] font-bold cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
        >
          <PenLine className="w-3.5 h-3.5 shrink-0" />
          <span>
            {completedOrderForPkg?.review ? '修改我的评价' : '我要评价'}
          </span>
        </motion.button>
      </div>

      {/* 交互式「我要评价」表单面板（无已核销完结订单时在本面板完成发表） */}
      <ExpandableCollapse open={composerOpen} powerSavingMode={powerSavingMode}>
        <form
          onSubmit={handleSubmitInlineReview}
          className="rounded-2xl border border-[var(--pri)]/45 bg-[var(--pri-xl)]/45 dark:bg-[var(--card)] p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--tx)]">
              发表「{pkg.title}」体验评价
            </span>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="收起评价表单"
              className="w-7 h-7 rounded-full bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 5星评分点击器（含五星粒子爆发反馈） */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--card)] border border-[var(--line)] px-2.5 py-1.5">
            <StarBurstRating
              value={draftRating}
              onChange={(star) => {
                setDraftRating(star);
                if (!dimensionsCustomized) {
                  setDraftDimensions({
                    service: star,
                    environment: star,
                    transport: star,
                    facilities: star,
                  });
                }
                setComposerError(null);
              }}
              powerSavingMode={powerSavingMode}
              size="sm"
            />
            <span className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums whitespace-nowrap shrink-0">
              {draftRating}.0 分 · {RATING_TEXT[draftRating]}
            </span>
          </div>

          {/* 四维独立分项打分（服务 / 环境 / 交通 / 设施） */}
          <div className="rounded-xl bg-[var(--card)] border border-[var(--line)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-bold text-[var(--tx2)]">
                分项体验打分（同步雷达图）
              </span>
              {dimensionsCustomized && (
                <button
                  type="button"
                  onClick={() => {
                    setDimensionsCustomized(false);
                    setDraftDimensions({
                      service: draftRating,
                      environment: draftRating,
                      transport: draftRating,
                      facilities: draftRating,
                    });
                  }}
                  className="text-[10px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
                >
                  跟随总分
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'service', label: '服务' },
                  { key: 'environment', label: '环境' },
                  { key: 'transport', label: '交通' },
                  { key: 'facilities', label: '设施' },
                ] as Array<{
                  key: keyof BookingReviewDimensions;
                  label: string;
                }>
              ).map((dim) => {
                const score = draftDimensions[dim.key];
                return (
                  <div
                    key={dim.key}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-[var(--bg)] px-2 py-1"
                  >
                    <span className="text-[11px] font-bold text-[var(--tx)] shrink-0">
                      {dim.label}
                    </span>
                    <div
                      className="inline-flex items-center gap-0.5"
                      role="group"
                      aria-label={`${dim.label}评分`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-label={`${dim.label} ${n} 分`}
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            setDimensionsCustomized(true);
                            setDraftDimensions((prev) => ({
                              ...prev,
                              [dim.key]: n,
                            }));
                          }}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-3 h-3 transition-colors ${
                              n <= score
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

          {/* 出行同行类型 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {COMPANION_TYPES.map((ct) => {
              const selected = draftCompanion === ct;
              return (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setDraftCompanion(ct)}
                  className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                      : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] font-medium'
                  }`}
                >
                  {ct}
                </button>
              );
            })}
          </div>

          {/* 带标签体验打标 */}
          <div className="flex flex-wrap gap-1.5">
            {WRITE_REVIEW_TAGS.map((tag) => {
              const selected = draftTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setDraftTags((prev) =>
                      prev.includes(tag)
                        ? prev.filter((t) => t !== tag)
                        : [...prev, tag]
                    )
                  }
                  className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                    selected
                      ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] font-bold'
                      : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] font-medium'
                  }`}
                >
                  {selected ? '✓ ' : ''}
                  {tag}
                </button>
              );
            })}
          </div>

          <textarea
            rows={3}
            value={draftComment}
            onChange={(e) => {
              setDraftComment(e.target.value);
              if (composerError) setComposerError(null);
            }}
            placeholder="分享景观氛围、管家服务或餐饮细节，帮助更多度假旅客参考..."
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-[12px] text-[var(--tx)] placeholder:text-[var(--tx3)] focus:outline-none focus:border-[var(--pri)] resize-none"
          />

          {/* 图文上传区 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
              {draftPhotos.length < 3 && (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-dashed border-[var(--line)] bg-[var(--card)] text-[11px] font-semibold text-[var(--tx2)] hover:border-[var(--pri)] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--pri)]" />
                  <span>晒图 ({draftPhotos.length}/3)</span>
                </button>
              )}
              {draftPhotos.map((ph, idx) => (
                <div
                  key={`${ph.url.slice(0, 24)}-${idx}`}
                  className="relative w-10 h-10 rounded-lg overflow-hidden border border-[var(--line)]"
                >
                  <img
                    src={ph.url}
                    alt={ph.caption}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="删除图片"
                    onClick={() =>
                      setDraftPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="min-h-[36px] px-4 rounded-xl bg-[var(--acc)] text-white text-[12px] font-extrabold cursor-pointer shrink-0 hover:brightness-105"
            >
              提交评价
            </button>
          </div>

          {composerError && (
            <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
              {composerError}
            </p>
          )}
        </form>
      </ExpandableCollapse>

      {/* 评分概览区：综合评分 + 星级分布 + D3 四维评分雷达图（服务/环境/交通/设施） */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-3.5">
        <div className="grid grid-cols-[auto_1fr] gap-4 items-center">
          <div className="pr-3 border-r border-[var(--line2)] text-center min-w-[84px]">
            <div className="font-editorial text-3xl font-bold text-[var(--tx)] leading-none tabular-nums">
              {analytics.averageRating.toFixed(1)}
            </div>
            <div
              className="mt-1.5 flex items-center justify-center gap-0.5"
              aria-label={`综合评分 ${analytics.averageRating.toFixed(1)} 星`}
            >
              {[1, 2, 3, 4, 5].map((idx) => (
                <Star
                  key={idx}
                  className={`w-3 h-3 ${
                    idx <= Math.round(analytics.averageRating)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[var(--line)]'
                  }`}
                />
              ))}
            </div>
            <div className="mt-1.5 text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
              {analytics.recommendRate}% 住客推荐
            </div>
            <div className="text-[10px] text-[var(--tx3)] tabular-nums">
              复购倾向 {analytics.repurchaseRate}%
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            {analytics.distribution.map((row) => (
              <div
                key={row.starLabel}
                className="grid grid-cols-[58px_1fr_62px] items-center gap-2 text-[10.5px]"
              >
                <span className="font-semibold text-[var(--tx2)] whitespace-nowrap">
                  {row.starLabel}
                </span>
                <div className="h-1.5 rounded-full bg-[var(--card)] border border-[var(--line2)] overflow-hidden">
                  <motion.div
                    initial={powerSavingMode ? false : { width: 0 }}
                    animate={{ width: `${row.percentage}%` }}
                    transition={{
                      duration: powerSavingMode ? 0.1 : 0.45,
                      ease: APPLE_EASE,
                    }}
                    className="h-full rounded-full bg-amber-400 dark:bg-amber-400/90"
                  />
                </div>
                <span className="text-right font-semibold text-[var(--tx2)] tabular-nums whitespace-nowrap">
                  {row.percentage}% ({row.count})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* D3 四维体验雷达图（服务 · 环境 · 交通 · 设施） */}
        <div className="pt-3 border-t border-[var(--line2)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[var(--tx)]">
              四维综合评分分布（服务 · 环境 · 交通 · 设施）
            </span>
            <span className="text-[10px] font-medium text-[var(--tx3)] whitespace-nowrap">
              点触顶点查看详情
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[204px_1fr] gap-3 items-center">
            <div className="rounded-xl bg-[var(--card)] border border-[var(--line2)] py-2 px-1">
              <ReviewScoreRadarChart
                dimensions={analytics.dimensions}
                activeKey={activeRadarKey}
                onSelectKey={setActiveRadarKey}
                powerSavingMode={powerSavingMode}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {analytics.dimensions.map((dim) => {
                const isActive = activeRadarKey === dim.key;
                return (
                  <button
                    key={dim.key}
                    type="button"
                    onMouseEnter={() => setActiveRadarKey(dim.key)}
                    onMouseLeave={() => setActiveRadarKey(null)}
                    onClick={() =>
                      setActiveRadarKey((prev) =>
                        prev === dim.key ? null : dim.key
                      )
                    }
                    className={`rounded-xl border px-2.5 py-2 space-y-1 text-left cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[var(--pri-xl)]/55 border-[var(--pri)]'
                        : 'bg-[var(--card)] border-[var(--line2)] hover:border-[var(--pri)]/45'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[11px] font-bold text-[var(--tx)] truncate">
                        {dim.label}
                      </span>
                      <span className="text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                        {dim.score.toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[var(--bg)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-colors ${
                          isActive ? 'bg-[var(--acc)]' : 'bg-[var(--pri)]'
                        }`}
                        style={{
                          width: `${Math.min(100, (dim.score / 5) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="text-[10px] text-[var(--tx3)] leading-tight line-clamp-2">
                      {dim.note}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* D3 评价情绪分布环形图（根据评价内容计算正面/中性/负面比例，点击扇区筛选） */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[11.5px] font-extrabold text-[var(--tx)]">
              评价情绪分布
            </h4>
            <p className="text-[10px] text-[var(--tx3)] mt-0.5">
              根据住客评价正文计算 · 点击扇区筛选对应条目
            </p>
          </div>
          {sentimentFilter && (
            <button
              type="button"
              onClick={() => handleToggleSentimentFilter(null)}
              className="min-h-[26px] px-2.5 rounded-lg border border-[var(--pri)]/40 bg-[var(--pri-xl)] text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap shrink-0"
            >
              重置筛选
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[164px_1fr] gap-3 items-center">
          <div className="rounded-xl bg-[var(--card)] border border-[var(--line2)] py-2 flex items-center justify-center">
            <ReviewSentimentDonutChart
              items={analytics.sentimentDistribution}
              selectedSentiment={sentimentFilter}
              onSelectSentiment={handleToggleSentimentFilter}
              powerSavingMode={powerSavingMode}
            />
          </div>

          <div className="space-y-2">
            {analytics.sentimentDistribution.map((item) => {
              const active = sentimentFilter === item.sentiment;
              const disabled = item.count === 0;
              return (
                <button
                  key={item.sentiment}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() =>
                    handleToggleSentimentFilter(
                      active ? null : item.sentiment
                    )
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                    disabled
                      ? 'opacity-50 cursor-not-allowed bg-[var(--card)]/60 border-[var(--line2)]'
                      : active
                        ? 'bg-[var(--pri-xl)]/55 border-[var(--pri)] cursor-pointer'
                        : 'bg-[var(--card)] border-[var(--line2)] hover:border-[var(--pri)]/45 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[var(--tx)]">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-extrabold text-[var(--tx)] tabular-nums">
                      {item.percentage}% · {item.count}条
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 交互式带标签分类筛选栏（含图文好评、景色好、管家服务贴心等） */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)]"
        role="tablist"
        aria-label="筛选住客评价标签"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'all'}
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setFilterMode('all');
          }}
          className={`min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            filterMode === 'all'
              ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
              : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
          }`}
        >
          全部精选 ({analytics.reviews.length})
        </button>

        {(['亲子家庭', '情侣同行', '好友结伴'] as const).map((companion) => {
          const mode = `companion:${companion}` as const;
          const count = analytics.reviews.filter((r) => r.companionType === companion).length;
          return (
            <button
              key={companion}
              type="button"
              role="tab"
              aria-selected={filterMode === mode}
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setFilterMode((prev) => (prev === mode ? 'all' : mode));
              }}
              className={`min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                filterMode === mode
                  ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
              }`}
            >
              {companion} ({count})
            </button>
          );
        })}

        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'photo'}
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setFilterMode((prev) => (prev === 'photo' ? 'all' : 'photo'));
          }}
          className={`inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
            filterMode === 'photo'
              ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
              : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
          }`}
        >
          <Camera className="w-3 h-3 shrink-0" />
          <span>图文好评 ({analytics.photoReviewCount})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'five_star'}
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setFilterMode((prev) =>
              prev === 'five_star' ? 'all' : 'five_star'
            );
          }}
          className={`min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            filterMode === 'five_star'
              ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
              : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
          }`}
        >
          4.8+ 高分
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'video'}
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setFilterMode((prev) => (prev === 'video' ? 'all' : 'video'));
          }}
          className={`min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${filterMode === 'video' ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold' : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] font-medium'}`}
        >
          短视频 ({analytics.reviews.filter((r) => r.photos?.some(isReviewVideo)).length})
        </button>

        {analytics.aspectCounts.map((aspect) => {
          const modeKey: ReviewFilterMode = `aspect:${aspect.label}`;
          const active = filterMode === modeKey;
          return (
            <button
              key={aspect.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setFilterMode((prev) => (prev === modeKey ? 'all' : modeKey));
              }}
              className={`min-h-[34px] px-3 rounded-xl border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                active
                  ? 'border-[var(--pri-d)] bg-[var(--pri-d)] text-white dark:border-[var(--pri)] dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
              }`}
            >
              {aspect.label} ({aspect.count})
            </button>
          );
        })}
      </div>

      {/* 时间轴标题栏（支持时间倒序/正序切换） */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--tx2)] min-w-0">
          <Clock className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
          <span className="truncate">
            住客时间轴评价
            {sentimentFilter
              ? ` · ${
                  analytics.sentimentDistribution.find(
                    (s) => s.sentiment === sentimentFilter
                  )?.label ?? ''
                } (${filteredReviews.length})`
              : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setTimelineOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
          }}
          className="inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[10.5px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer transition-colors shrink-0"
        >
          <ArrowUpDown className="w-3 h-3 text-[var(--pri-d)] dark:text-[var(--pri)]" />
          <span>{timelineOrder === 'desc' ? '最新时间优先' : '最早时间回溯'}</span>
        </button>
      </div>

      {/* 按时间轴顺序渲染住客真实评价列表 */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${filterMode}-${sentimentFilter ?? 'all'}-${timelineOrder}`}
          initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -3 }}
          transition={{ duration: powerSavingMode ? 0.1 : 0.18, ease: APPLE_EASE }}
        >
          {visibleReviews.length > 0 ? (
            <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-3 before:w-[1.5px] before:bg-[var(--line)]">
              {visibleReviews.map((review, reviewIdx) => {
                const isVoted = helpfulIds.includes(review.id);
                const displayHelpful = review.helpfulCount + (isVoted ? 1 : 0);
                const isHighlightNode = review.isUserSubmitted || reviewIdx === 0;

                return (
                  <div key={review.id} className="relative">
                    {/* 时间轴节点 */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-5 top-1 w-[11px] h-[11px] rounded-full border-2 border-[var(--card)] ${
                        isHighlightNode
                          ? 'bg-[var(--acc)] ring-2 ring-[var(--acc)]/20'
                          : 'bg-[var(--pri)]'
                      }`}
                    />

                    {/* 时间轴日期刻度 */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-extrabold text-[var(--tx2)] tabular-nums">
                        {review.stayDateLabel}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--tx3)] truncate">
                        {review.companionType} · {review.guestSpec}
                      </span>
                    </div>

                    <article className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold grid place-items-center shrink-0">
                            {review.authorInitials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                                {review.authorName}
                              </span>
                              {review.verifiedStay && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  <span>已核销实住</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx3)] truncate tabular-nums">
                              服务 {review.dimensions.service.toFixed(1)} · 环境{' '}
                              {review.dimensions.environment.toFixed(1)} · 交通{' '}
                              {(review.dimensions.transport ?? review.dimensions.service).toFixed(1)} · 设施{' '}
                              {review.dimensions.facilities.toFixed(1)}
                            </div>
                          </div>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-xs font-extrabold text-[var(--tx)]">
                            {review.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <p className="text-[12px] text-[var(--tx)] leading-relaxed">
                        {review.comment}
                      </p>

                      {/* 图文好评实拍图集（点击放大预览） */}
                      {review.photos && review.photos.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {review.photos.map((photo, idx) =>
                            isReviewVideo(photo) ? (
                              <div key={`${review.id}-media-${idx}`} className="overflow-hidden rounded-xl border border-[var(--line2)] bg-black">
                                <video src={photo.url} controls playsInline preload="metadata" aria-label={photo.caption || '住客分享的视频'} className="w-full aspect-[4/3] object-contain" />
                                {photo.caption && <p className="px-2 py-1 text-[10px] text-white/90 truncate">{photo.caption}</p>}
                              </div>
                            ) : (
                              <button
                                key={`${review.id}-ph-${idx}`}
                                type="button"
                                aria-label={`放大预览图片：${photo.caption}`}
                                onClick={() => {
                                  const images = (review.photos ?? []).filter((item) => !isReviewVideo(item));
                                  setLightboxState({ photos: images, index: images.findIndex((item) => item === photo) });
                                }}
                                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[var(--bg)] border border-[var(--line2)] text-left cursor-pointer"
                              >
                                <img src={photo.url} alt={photo.caption} referrerPolicy="no-referrer" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                <span className="pointer-events-none absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/45 text-white/90 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </span>
                                <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-2 py-1 text-[10px] text-white/95 truncate">{photo.caption}</span>
                              </button>
                            )
                          )}
                        </div>
                      )}

                      {review.merchantReply && (
                        <div className="rounded-xl bg-[var(--bg)] px-3 py-2 text-[11px] text-[var(--tx2)] leading-relaxed flex items-start gap-2">
                          <MessageSquareText className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[var(--tx)] font-bold">
                              管家回复：
                            </strong>
                            {review.merchantReply}
                          </span>
                        </div>
                      )}

                      <div className="pt-1.5 border-t border-[var(--line2)] flex items-center justify-between gap-2">
                        <div className="text-[10.5px] font-medium text-[var(--tx3)] truncate">
                          {review.aspectTags.join(' · ')}
                        </div>
                        <button
                          type="button"
                          aria-pressed={isVoted}
                          onClick={() => toggleHelpful(review.id)}
                          className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer shrink-0 transition-colors tabular-nums ${
                            isVoted
                              ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3 shrink-0" />
                          <span>有帮助 {displayHelpful}</span>
                        </button>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--line)] p-4 text-center text-[11.5px] text-[var(--tx2)] space-y-2">
              <p>{filterMode === 'video' ? '暂无住客分享的视频，后续有相关内容时会在这里展示。' : filterMode.startsWith('companion:') ? '该同行类型暂无评价，试试切换其他类型或查看全部精选。' : filterMode === 'photo' ? '暂无图片评价，切换「全部精选」查看更多住客体验。' : '该筛选下暂无评价，试试切换「全部精选」。'}</p>
              {completedOrderForPkg && <button
                type="button"
                onClick={handleWriteReviewClick}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11.5px] font-bold cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>我要评价</span>
              </button>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {filteredReviews.length > 3 && (
        <button
          type="button"
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setExpanded((prev) => !prev);
          }}
          className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] hover:border-[var(--pri)]/50 text-[11.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <span>
            {expanded
              ? '收起部分评价'
              : `查看全部 ${filteredReviews.length} 条精选实住评价`}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}

      {/* 图文实拍大图放大预览层（支持左右切换多图） */}
      <AnimatePresence>
        {lightboxState && lightboxState.photos[lightboxState.index] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxState(null)}
            className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxState.photos[lightboxState.index].caption}
          >
            <motion.div
              initial={powerSavingMode ? { opacity: 0 } : { scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={powerSavingMode ? { opacity: 0 } : { scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-[560px] w-full rounded-2xl overflow-hidden bg-[var(--card)] border border-[var(--line)] shadow-2xl"
            >
              <div className="relative bg-black flex items-center justify-center">
                <img
                  src={lightboxState.photos[lightboxState.index].url}
                  alt={lightboxState.photos[lightboxState.index].caption}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[70vh] object-contain"
                />

                {lightboxState.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="上一张图片"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index:
                                  (prev.index - 1 + prev.photos.length) %
                                  prev.photos.length,
                              }
                            : null
                        )
                      }
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="下一张图片"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: (prev.index + 1) % prev.photos.length,
                              }
                            : null
                        )
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[var(--card)]">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--tx)] truncate">
                    {lightboxState.photos[lightboxState.index].caption}
                  </div>
                  {lightboxState.photos.length > 1 && (
                    <div className="text-[10.5px] font-medium text-[var(--tx3)] tabular-nums mt-0.5">
                      第 {lightboxState.index + 1} / {lightboxState.photos.length} 张
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxState(null)}
                  aria-label="关闭大图"
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
