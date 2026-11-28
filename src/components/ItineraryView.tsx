import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  CreditCard,
  Gift,
  Heart,
  Loader2,
  Lock,
  MoreHorizontal,
  Navigation,
  QrCode,
  Receipt,
  Scale,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedVerifyIcon, MotionSheet } from './MotionPrimitives';
import { buildOrderSettlementChain } from '../data/w2AccountData';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import {
  BookingOrder,
  BookingReview,
  ButlerServiceCategory,
  ButlerServiceRequest,
  CollabInviteSession,
  CollabVerifyToast,
  ItineraryStep,
  OrderMemoryPhoto,
  PackageItem,
  ServiceItem,
  StepPersonalMemo,
  ThemeKey,
} from '../types/resort';
import { backupOrderJsonToLocal } from '../utils/backupOrderJson';
import {
  CommuteEstimate,
  computeSuggestedDepartureTime,
  fetchSimulatedCommuteEstimate,
} from '../utils/commuteEstimator';
import { exportItineraryIcs } from '../utils/exportItineraryIcs';
import { exportItineraryPdf } from '../utils/exportItineraryPdf';
import {
  DateRange,
  formatYmd,
  getStepSchedule,
  isOrderCompleted,
  parseDateParts,
  TimeConflict,
} from '../utils/itineraryHelpers';
import {
  formatMonthHeading,
  ItineraryLocale,
  translateDayLabel,
  translateGuests,
  translateMerchant,
  translatePackageTitle,
  translateStepTitle,
  translateThemeName,
  WEEKDAYS_BY_LOCALE,
} from '../utils/itineraryI18n';
import { buildUserTravelPreferences } from '../utils/userPreferences';
import { buildItineraryLocalGuide } from '../utils/localVacationGuide';
import { readLocalOrderReviewDraft } from '../utils/localOrderReviewDrafts';
import {
  playOrderCompletionFireworksSound,
  triggerHapticFeedback,
} from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import {
  CalendarSpecialDay,
  detectCalendarSpecialDay,
} from '../utils/holidayAtmosphere';
import {
  DESTINATION_WEATHER_PROFILES,
  SevereWeatherAlert,
} from '../utils/weatherForecast';
import type { OrderCardSecondarySectionProps } from './OrderCardSecondarySection';
import {
  analyzeSelectedRangeConflicts,
  buildReorderedOrderSteps,
} from '../utils/timelineReorder';
import { ItineraryActionModals } from './ItineraryActionModals';
import { ItineraryStepDrawer } from './ItineraryStepDrawer';
import { OrderCompletionFireworks } from './OrderCompletionFireworks';
import { OrderCountdownBanner } from './OrderCountdownBanner';
import { OrderRouteMinimap } from './OrderRouteMinimap';
import { TimelineReorderModal } from './TimelineReorderModal';

const LazyOrderCardSecondarySection = lazy(() =>
  import('./OrderCardSecondarySection').then((m) => ({
    default: m.OrderCardSecondarySection,
  }))
);
const LazyAiStepOptimizeModal = lazy(() =>
  import('./AiStepOptimizeModal').then((m) => ({
    default: m.AiStepOptimizeModal,
  }))
);
const LazyItineraryRouteMapModal = lazy(() =>
  import('./ItineraryRouteMapModal').then((m) => ({
    default: m.ItineraryRouteMapModal,
  }))
);
const LazyOrderPosterModal = lazy(() =>
  import('./OrderPosterModal').then((m) => ({
    default: m.OrderPosterModal,
  }))
);
const LazyWeatherAdjustmentModal = lazy(() =>
  import('./WeatherAdjustmentModal').then((m) => ({
    default: m.WeatherAdjustmentModal,
  }))
);

interface ItineraryViewProps {
  bookings: BookingOrder[];
  savedPackageIds: string[];
  focusedOrderId?: string | null;
  newlyActivatedOrderId?: string | null;
  onDismissNewlyActivated?: () => void;
  reviewOrderRequest?: { orderId: string; nonce: number } | null;
  collabSession?: CollabInviteSession | null;
  collabCompanionName?: string;
  onChangeCollabCompanionName?: (name: string) => void;
  collabVerifyToastByOrder?: Record<string, CollabVerifyToast>;
  onDismissCollabVerifyToast?: (orderId: string) => void;
  isOnline: boolean;
  powerSavingMode?: boolean;
  aiFeaturesEnabled?: boolean;
  locale?: ItineraryLocale;
  autoScrollEnabled?: boolean;
  hideFloatingBroadcast?: boolean;
  onToggleStepVerified: (
    orderId: string,
    stepId: string,
    actorName?: string
  ) => void;
  onCancelOrder: (orderId: string) => void;
  onArchiveCompletedOrder?: (orderId: string) => void;
  onDeleteOrder?: (orderId: string) => void;
  onRescheduleStep: (
    orderId: string,
    stepId: string,
    newDate: string,
    newTime: string
  ) => void;
  onUpdateOrderSteps?: (
    orderId: string,
    nextSteps: ItineraryStep[],
    customMessage?: string
  ) => void;
  onSubmitReview: (orderId: string, review: BookingReview) => boolean;
  onAddOrderPhoto: (orderId: string, photo: OrderMemoryPhoto) => void;
  onUpdateOrderPhoto: (
    orderId: string,
    photoId: string,
    patch: Partial<Pick<OrderMemoryPhoto, 'day' | 'caption'>>
  ) => void;
  onDeleteOrderPhoto: (orderId: string, photoId: string) => void;
  onSaveStepMemo?: (
    orderId: string,
    stepId: string,
    memo: StepPersonalMemo | null
  ) => void;
  onCreateCollabInvite: (
    order: BookingOrder,
    inviterName?: string
  ) => CollabInviteSession & { url: string };
  onPreviewCollabLink: (session: CollabInviteSession) => void;
  onExitCollabSession: () => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onOpenQrModal: (order: BookingOrder) => void;
  onOpenPayModal?: (order: BookingOrder) => void;
  onOpenRefundModal?: (order: BookingOrder) => void;
  onOpenInvoiceModal?: (order: BookingOrder) => void;
  butlerRequests?: ButlerServiceRequest[];
  onOpenButlerModal?: (options?: {
    orderId?: string | null;
    stepId?: string | null;
    category?: ButlerServiceCategory;
  }) => void;
  onDispatchButlerRequest?: (payload: {
    order?: BookingOrder | null;
    stepId?: string;
    category: ButlerServiceCategory;
    title: string;
    note: string;
    scheduledTime?: string;
  }) => ButlerServiceRequest;
  onSelectPackage?: (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrder?: BookingOrder
  ) => void;
  onBackToDiscover: () => void;
  onGoToInspiration?: () => void;
  onOpenAiPlanner?: () => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const REVIEW_PRESET_TAGS = [
  '一码核销顺畅',
  '管家贴心',
  '餐饮惊艳',
  '风景绝佳',
  '亲子友好',
  '节奏舒适',
];

const RATING_LABELS: Record<number, string> = {
  1: '有待提升',
  2: '体验一般',
  3: '整体不错',
  4: '很满意',
  5: '超预期推荐',
};

function findMatchingServiceForStep(
  pkg: PackageItem | null | undefined,
  step: ItineraryStep
): ServiceItem | null {
  if (!pkg || pkg.services.length === 0) return null;
  const exactMatch = pkg.services.find(
    (s) => s.merchant === step.merchant && s.title === step.title
  );
  if (exactMatch) return exactMatch;
  const merchantMatch = pkg.services.find(
    (s) => s.merchant === step.merchant
  );
  if (merchantMatch) return merchantMatch;
  const stepTokens = step.title.replace(/[&+\s·、，。]/g, '').slice(0, 4);
  if (stepTokens.length >= 2) {
    const titleMatch = pkg.services.find((s) =>
      s.title.replace(/[&+\s·、，。]/g, '').includes(stepTokens)
    );
    if (titleMatch) return titleMatch;
  }
  return null;
}

function addDaysYmd(baseDate: Date, days: number): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + days
  );
  return formatYmd(d.getFullYear(), d.getMonth(), d.getDate());
}

function normalizeDateRange(a: string, b: string): DateRange {
  return a <= b ? { start: a, end: b } : { start: b, end: a };
}

function countDaysInclusive(range: DateRange): number {
  const startParts = parseDateParts(range.start);
  const endParts = parseDateParts(range.end);
  if (!startParts || !endParts) return 1;
  const startMs = Date.UTC(startParts.year, startParts.month, startParts.day);
  const endMs = Date.UTC(endParts.year, endParts.month, endParts.day);
  return Math.max(1, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1);
}

function formatRangeLabel(range: DateRange, locale: ItineraryLocale = 'zh'): string {
  if (range.start === range.end) return range.start;
  const days = countDaysInclusive(range);
  return locale === 'en'
    ? `${range.start.slice(5)} to ${range.end.slice(5)} (${days}d)`
    : `${range.start.slice(5)} 至 ${range.end.slice(5)}（${days}天）`;
}

const CARD_REFRESH_VARIANTS = {
  hidden: { opacity: 0.12, y: 14, scale: 0.985 },
  visible: (idx: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.3,
      delay: Math.min(idx * 0.065, 0.3),
      ease: APPLE_EASE,
    },
  }),
};

interface OrderCardBodySkeletonProps {
  stepCount: number;
  isCompact: boolean;
}

const OrderCardBodySkeleton: React.FC<OrderCardBodySkeletonProps> = ({
  stepCount,
  isCompact,
}) => {
  const rows = Math.min(Math.max(stepCount, 1), isCompact ? 2 : 4);
  return (
    <div aria-hidden="true" className="space-y-3 animate-pulse">
      {!isCompact && (
        <div className="space-y-2.5 pb-1">
          <div className="h-7 w-48 rounded-xl bg-[var(--bg)] border border-[var(--line)]" />
          <div className="min-h-[154px] rounded-2xl bg-[var(--pri-xl)]/40 border border-[var(--line)] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-36 rounded bg-[var(--line)]/80" />
              <div className="h-5 w-16 rounded-lg bg-[var(--card)] border border-[var(--line2)]" />
            </div>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[0, 1, 2].map((col) => (
                <div
                  key={col}
                  className="h-[74px] rounded-xl bg-[var(--card)] border border-[var(--line2)]"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="h-4 w-36 rounded bg-[var(--line)]/75" />
        <div className="h-6 w-28 rounded-lg bg-[var(--bg)] border border-[var(--line)]" />
      </div>

      <div className="divide-y divide-[var(--line2)]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="py-3 flex items-start justify-between gap-2.5"
          >
            <div className="flex items-start gap-2.5 flex-1">
              <div className="w-5 h-5 rounded-full bg-[var(--line)]/80 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3 w-32 rounded bg-[var(--line2)]" />
                <div className="h-3.5 w-44 rounded bg-[var(--line)]/75" />
                {!isCompact && (
                  <div className="h-2.5 w-28 rounded bg-[var(--line2)]" />
                )}
              </div>
            </div>
            <div className="space-y-1.5 shrink-0 flex flex-col items-end">
              <div className="h-6 w-14 rounded-lg bg-[var(--pri-xl)]/70" />
              <div className="h-6 w-14 rounded-lg bg-[var(--bg)] border border-[var(--line)]" />
            </div>
          </div>
        ))}
      </div>

      {!isCompact && (
        <div className="min-h-[82px] rounded-2xl bg-[var(--bg)]/75 border border-[var(--line2)]" />
      )}

      <div className="pt-2.5 border-t border-[var(--line2)] flex items-center justify-between">
        <div className="h-3.5 w-32 rounded bg-[var(--line2)]" />
        <div className="h-7 w-16 rounded-full bg-[var(--bg)] border border-[var(--line)]" />
      </div>
    </div>
  );
};

interface DeferredOrderCardBodyProps extends OrderCardSecondarySectionProps {
  eager: boolean;
}

const DeferredOrderCardBody: React.FC<DeferredOrderCardBodyProps> = ({
  eager,
  ...sectionProps
}) => {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(eager);

  useEffect(() => {
    if (eager) {
      setHydrated(true);
      return;
    }
    if (hydrated) return;

    const el = sentinelRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setHydrated(true);
            observer?.disconnect();
          }
        },
        { rootMargin: '320px 0px' }
      );
      observer.observe(el);
    }

    // 浏览器空闲时自动预水合视口外次要订单卡片，兼顾首帧响应与平滑滚动
    const idleTimer = window.setTimeout(() => {
      setHydrated(true);
    }, 420);

    return () => {
      observer?.disconnect();
      window.clearTimeout(idleTimer);
    };
  }, [eager, hydrated]);

  return (
    <div ref={sentinelRef}>
      {eager || hydrated ? (
        <Suspense
          fallback={
            <OrderCardBodySkeleton
              stepCount={sectionProps.order.steps.length}
              isCompact={sectionProps.isCompactCard}
            />
          }
        >
          <LazyOrderCardSecondarySection {...sectionProps} />
        </Suspense>
      ) : (
        <OrderCardBodySkeleton
          stepCount={sectionProps.order.steps.length}
          isCompact={sectionProps.isCompactCard}
        />
      )}
    </div>
  );
};

export const ItineraryView: React.FC<ItineraryViewProps> = ({
  bookings,
  savedPackageIds,
  focusedOrderId,
  newlyActivatedOrderId,
  onDismissNewlyActivated,
  reviewOrderRequest,
  collabSession,
  collabCompanionName = '小夏',
  onChangeCollabCompanionName,
  collabVerifyToastByOrder = {},
  onDismissCollabVerifyToast,
  isOnline,
  powerSavingMode = false,
  aiFeaturesEnabled = true,
  locale = 'zh',
  autoScrollEnabled = true,
  onToggleStepVerified,
  onCancelOrder,
  onArchiveCompletedOrder,
  onDeleteOrder,
  onRescheduleStep,
  onUpdateOrderSteps,
  onSubmitReview,
  onAddOrderPhoto,
  onUpdateOrderPhoto,
  onDeleteOrderPhoto,
  onSaveStepMemo,
  onCreateCollabInvite,
  onPreviewCollabLink,
  onExitCollabSession,
  onNotify,
  onOpenQrModal,
  onOpenPayModal,
  onOpenRefundModal,
  onOpenInvoiceModal,
  onOpenButlerModal,
  onDispatchButlerRequest,
  onSelectPackage,
  onBackToDiscover,
  onGoToInspiration,
  onOpenAiPlanner,
}) => {
  const isEn = locale === 'en';

  const packageById = useMemo(() => {
    const map = new Map<string, PackageItem>();
    PACKAGES.forEach((pkg) => map.set(pkg.id, pkg));
    return map;
  }, []);

  const userPreferences = useMemo(
    () => buildUserTravelPreferences(bookings, savedPackageIds),
    [bookings, savedPackageIds]
  );

  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cardDetailOverrides, setCardDetailOverrides] = useState<
    Record<string, 'compact' | 'full'>
  >({});
  const [insightTabByOrder, setInsightTabByOrder] = useState<
    Record<string, 'weather' | 'health' | 'safety'>
  >({});
  const [toolboxOrder, setToolboxOrder] = useState<BookingOrder | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [hasDateInteracted, setHasDateInteracted] = useState(false);
  const [dragRangePreview, setDragRangePreview] = useState<DateRange | null>(null);
  const dragPreviewRef = useRef<DateRange | null>(null);
  const dragAnchorRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const isDraggingRange = Boolean(dragRangePreview);

  useEffect(() => {
    if (dateRange) {
      setHasDateInteracted(true);
    }
  }, [dateRange]);
  const [now, setNow] = useState<Date>(() => new Date());
  const [toastDismissedKey, setToastDismissedKey] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem('yunqi_itinerary_conflict_dismissed_v1');
    } catch {
      return null;
    }
  });
  const [conflictSheetOpen, setConflictSheetOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<{
    order: BookingOrder;
    step: ItineraryStep;
    dateYmd: string;
    timeStr: string;
  } | null>(null);
  const [draftDate, setDraftDate] = useState('');
  const [draftTime, setDraftTime] = useState('10:00');

  const [reviewTarget, setReviewTarget] = useState<BookingOrder | null>(null);
  const [draftRating, setDraftRating] = useState<number>(5);
  const [draftComment, setDraftComment] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [mapTarget, setMapTarget] = useState<{
    order: BookingOrder;
    stepId: string;
    initialTab?: 'map' | 'guide';
  } | null>(null);
  const [inviteModalData, setInviteModalData] = useState<{
    order: BookingOrder;
    session: CollabInviteSession & { url: string };
    inviterName: string;
    copied: boolean;
  } | null>(null);
  const [exportingOrderId, setExportingOrderId] = useState<string | null>(null);
  const [stepWorkspaceTarget, setStepWorkspaceTarget] = useState<{
    orderId: string;
    stepId: string;
    focusSection?: 'memo' | 'concierge';
  } | null>(null);
  const [workspaceCategory, setWorkspaceCategory] = useState<
    'all' | 'route' | 'ai' | 'concierge' | 'memo'
  >('all');
  const [dispatchedConciergeKey, setDispatchedConciergeKey] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!stepWorkspaceTarget) return;
    setDispatchedConciergeKey(null);
    setWorkspaceCategory(
      stepWorkspaceTarget.focusSection === 'memo'
        ? 'memo'
        : stepWorkspaceTarget.focusSection === 'concierge'
        ? 'concierge'
        : 'all'
    );
  }, [stepWorkspaceTarget]);
  const [aiOptimizeTarget, setAiOptimizeTarget] = useState<{
    order: BookingOrder;
    step: ItineraryStep;
  } | null>(null);
  const [weatherAdviceTarget, setWeatherAdviceTarget] = useState<{
    order: BookingOrder;
    alert: SevereWeatherAlert;
  } | null>(null);
  const [backingUpOrderId, setBackingUpOrderId] = useState<string | null>(null);
  const [posterOrderTarget, setPosterOrderTarget] = useState<BookingOrder | null>(null);
  const [highlightedStepId, setHighlightedStepId] = useState<string | null>(null);
  const [commuteEstimates, setCommuteEstimates] = useState<Record<string, CommuteEstimate>>({});
  const [commuteLoadingKeys, setCommuteLoadingKeys] = useState<Record<string, boolean>>({});
  const [snapshotTagsByOrder, setSnapshotTagsByOrder] = useState<Record<string, string[]>>({});
  const [snapshotLoadingId, setSnapshotLoadingId] = useState<string | null>(null);
  const [reorgLoadingId, setReorgLoadingId] = useState<string | null>(null);
  const [reorgResultByOrder, setReorgResultByOrder] = useState<
    Record<
      string,
      {
        reorderedStepIds: string[];
        skippedStepIds: string[];
        timeSavedNote: string;
        efficiencyReason: string;
        stepNotesById: Array<{
          stepId: string;
          suggestedTime?: string;
          rationale: string;
        }>;
      }
    >
  >({});
  const [timelineReorderDate, setTimelineReorderDate] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const prevOrderStatusRef = useRef<Record<string, BookingOrder['status']>>({});
  const prevOrderCompletedRef = useRef<Record<string, boolean>>({});
  const hasInitializedCompletionRef = useRef(false);
  const localActivationTimersRef = useRef<Record<string, number>>({});
  const [localActivatedMap, setLocalActivatedMap] = useState<Record<string, boolean>>({});
  const [fireworkBurstByOrder, setFireworkBurstByOrder] = useState<
    Record<string, number>
  >({});

  useEffect(() => {
    const prevMap = prevOrderStatusRef.current;
    const prevCompletedMap = prevOrderCompletedRef.current;
    const newlyFlipped: string[] = [];
    const newlyCompletedIds: string[] = [];
    const nextMap: Record<string, BookingOrder['status']> = {};
    const nextCompletedMap: Record<string, boolean> = {};

    bookings.forEach((b) => {
      nextMap[b.id] = b.status;
      const completedNow = isOrderCompleted(b);
      nextCompletedMap[b.id] = completedNow;

      if (prevMap[b.id] === 'pending_payment' && b.status === 'active') {
        newlyFlipped.push(b.id);
      }

      if (
        hasInitializedCompletionRef.current &&
        prevCompletedMap[b.id] === false &&
        completedNow &&
        (b.status === 'completed' || prevMap[b.id] === 'active')
      ) {
        newlyCompletedIds.push(b.id);
      }
    });

    prevOrderStatusRef.current = nextMap;
    prevOrderCompletedRef.current = nextCompletedMap;
    hasInitializedCompletionRef.current = true;

    if (newlyFlipped.length > 0) {
      setLocalActivatedMap((prev) => {
        const next = { ...prev };
        newlyFlipped.forEach((id) => {
          next[id] = true;
        });
        return next;
      });
      newlyFlipped.forEach((id) => {
        if (localActivationTimersRef.current[id]) {
          window.clearTimeout(localActivationTimersRef.current[id]);
        }
        localActivationTimersRef.current[id] = window.setTimeout(() => {
          setLocalActivatedMap((prev) => {
            if (!prev[id]) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
          delete localActivationTimersRef.current[id];
        }, 5200);
      });
    }

    if (newlyCompletedIds.length > 0) {
      const burstStamp = Date.now();
      setFireworkBurstByOrder((prev) => {
        const next = { ...prev };
        newlyCompletedIds.forEach((id) => {
          next[id] = burstStamp;
        });
        return next;
      });
      triggerHapticFeedback('verify', !powerSavingMode, { silentAudio: true });
      playOrderCompletionFireworksSound({ muted: powerSavingMode });
    }
  }, [bookings, powerSavingMode]);

  const handleToggleStepVerifiedWithCelebration = (
    orderId: string,
    stepId: string,
    overrideActorName?: string
  ) => {
    const targetOrder = bookings.find((b) => b.id === orderId);
    if (
      targetOrder &&
      (targetOrder.status === 'active' || targetOrder.status === 'completed')
    ) {
      const targetStep = targetOrder.steps.find((s) => s.id === stepId);
      const willCompleteOrder =
        Boolean(targetStep && !targetStep.verified) &&
        targetStep?.voucherStatus !== 'frozen' &&
        targetStep?.voucherStatus !== 'refunded' &&
        targetOrder.steps.every((s) => s.id === stepId || s.verified);

      if (willCompleteOrder) {
        playOrderCompletionFireworksSound({ muted: powerSavingMode });
        setFireworkBurstByOrder((prev) => ({
          ...prev,
          [orderId]: Date.now(),
        }));
        onNotify(
          targetOrder.isDemoOrder
            ? isEn
              ? `Demo steps for "${translatePackageTitle(targetOrder.packageTitle, locale)}" are marked complete; no real payment or merchant verification occurred.`
              : `「${targetOrder.packageTitle}」的演示节点已全部标记完成；未发生实际支付、核销或商家履约。`
            : isEn
            ? `All vouchers verified! "${translatePackageTitle(targetOrder.packageTitle, locale)}" is now completed.`
            : `「${targetOrder.packageTitle}」全部子券核销完成，订单已转为已完成！`
        );
      }
    }
    onToggleStepVerified(orderId, stepId, overrideActorName);
  };

  const dismissOrderActivationHighlight = (orderId: string) => {
    if (localActivationTimersRef.current[orderId]) {
      window.clearTimeout(localActivationTimersRef.current[orderId]);
      delete localActivationTimersRef.current[orderId];
    }
    setLocalActivatedMap((prev) => {
      if (!prev[orderId]) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
    if (newlyActivatedOrderId === orderId) {
      onDismissNewlyActivated?.();
    }
  };

  useEffect(() => {
    // 并行预取首卡懒加载分片，缩短首个订单卡片水合等待时间
    void import('./OrderCardSecondarySection');
    void import('./PreTripPrepHub');
    const localTimers = localActivationTimersRef.current;
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      Object.values(localTimers).forEach((t) => window.clearTimeout(t));
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleCardDetailMode = (orderId: string) => {
    setCardDetailOverrides((prev) => {
      const current = prev[orderId] ?? 'full';
      const next: 'compact' | 'full' = current === 'compact' ? 'full' : 'compact';
      return { ...prev, [orderId]: next };
    });
  };

  useEffect(() => {
    if (!toolboxOrder && !stepWorkspaceTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (stepWorkspaceTarget) setStepWorkspaceTarget(null);
      else if (toolboxOrder) setToolboxOrder(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toolboxOrder, stepWorkspaceTarget]);

  const handleFetchSnapshotTags = async (order: BookingOrder) => {
    if (snapshotLoadingId) return;
    if (!isOnline) {
      onNotify('离线状态暂无法调用 Gemini 生成行程快照', 'warning');
      return;
    }
    setSnapshotLoadingId(order.id);
    try {
      const res = await fetch('/api/itinerary/snapshot-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: {
            destination: order.destination,
            packageTitle: order.packageTitle,
            guests: order.guests,
            steps: order.steps.map((s) => ({ title: s.title, day: s.day })),
          },
        }),
      });
      const json = (await res.json()) as { tags?: string[]; error?: string };
      if (!res.ok) throw new Error(json.error || '行程快照标签生成失败');
      if (Array.isArray(json.tags) && json.tags.length > 0) {
        setSnapshotTagsByOrder((prev) => ({ ...prev, [order.id]: json.tags! }));
        onNotify(`已提炼「${order.packageTitle}」核心行程快照`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '行程快照提炼失败', 'warning');
    } finally {
      setSnapshotLoadingId(null);
    }
  };

  const handleReorganizeOrder = async (order: BookingOrder) => {
    if (reorgLoadingId) return;
    if (!isOnline) {
      onNotify('当前处于离线状态，联网后可使用 AI 行程智能重组', 'warning');
      return;
    }
    const unverified = order.steps.filter((s) => !s.verified);
    if (unverified.length === 0) {
      onNotify('当前订单已全部核销，无需重组');
      return;
    }
    setReorgLoadingId(order.id);
    try {
      const fallbackProfile =
        DESTINATION_WEATHER_PROFILES[order.destination] ??
        DESTINATION_WEATHER_PROFILES['上海'];
      const userLocation = await new Promise<{
        lat: number;
        lon: number;
        label: string;
      }>((resolve) => {
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          let settled = false;
          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve({
                lat: fallbackProfile.lat,
                lon: fallbackProfile.lon,
                label: `${order.destination}度假片区`,
              });
            }
          }, 1400);
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                resolve({
                  lat: pos.coords.latitude,
                  lon: pos.coords.longitude,
                  label: '用户实时定位',
                });
              }
            },
            () => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                resolve({
                  lat: fallbackProfile.lat,
                  lon: fallbackProfile.lon,
                  label: `${order.destination}度假片区`,
                });
              }
            },
            { timeout: 1300 }
          );
        } else {
          resolve({
            lat: fallbackProfile.lat,
            lon: fallbackProfile.lon,
            label: `${order.destination}度假片区`,
          });
        }
      });

      const lastStep = order.steps[order.steps.length - 1];
      const lastSch = lastStep ? getStepSchedule(order, lastStep) : null;
      const remainingHours = lastSch
        ? Math.max(3, Math.min(48, Math.round((lastSch.dateObj.getTime() - Date.now()) / 3600000)))
        : 12;

      const res = await fetch('/api/itinerary/reorganize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: {
            id: order.id,
            destination: order.destination,
            packageTitle: order.packageTitle,
            checkInDate: order.checkInDate,
            steps: order.steps.map((s) => ({
              id: s.id,
              day: s.day,
              time: s.time,
              title: s.title,
              merchant: s.merchant,
              location: s.location,
              verified: s.verified,
            })),
          },
          remainingHours,
          userLocation,
        }),
      });
      const json = (await res.json()) as {
        reorderedStepIds?: string[];
        skippedStepIds?: string[];
        timeSavedNote?: string;
        efficiencyReason?: string;
        stepNotesById?: Array<{
          stepId: string;
          suggestedTime?: string;
          rationale: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'AI 行程智能重组失败');
      }
      setReorgResultByOrder((prev) => ({
        ...prev,
        [order.id]: {
          reorderedStepIds: json.reorderedStepIds ?? [],
          skippedStepIds: json.skippedStepIds ?? [],
          timeSavedNote: json.timeSavedNote || '预计提升流线效率 25%',
          efficiencyReason:
            json.efficiencyReason || '已结合位置与剩余时间完成动线优化',
          stepNotesById: json.stepNotesById ?? [],
        },
      }));
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'AI 行程智能重组失败',
        'warning'
      );
    } finally {
      setReorgLoadingId(null);
    }
  };

  const applyReorganizedOrder = (order: BookingOrder) => {
    const plan = reorgResultByOrder[order.id];
    if (!plan || !onUpdateOrderSteps) return;
    const verifiedSteps = order.steps.filter((s) => s.verified);
    const pendingMap = new Map(
      order.steps.filter((s) => !s.verified).map((s) => [s.id, s])
    );
    const noteMap = new Map(plan.stepNotesById.map((n) => [n.stepId, n]));
    const skippedSet = new Set(plan.skippedStepIds);

    const nextPending: ItineraryStep[] = [];
    plan.reorderedStepIds.forEach((id) => {
      const orig = pendingMap.get(id);
      if (!orig) return;
      if (skippedSet.has(id) && plan.reorderedStepIds.length > 2) {
        return;
      }
      const note = noteMap.get(id);
      nextPending.push({
        ...orig,
        time: note?.suggestedTime || orig.time,
      });
      pendingMap.delete(id);
    });
    pendingMap.forEach((leftover) => {
      if (!skippedSet.has(leftover.id)) {
        nextPending.push(leftover);
      }
    });

    onUpdateOrderSteps(order.id, [...verifiedSteps, ...nextPending]);
    setReorgResultByOrder((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
  };

  const jumpToStepRow = (stepId: string) => {
    const el = document.getElementById(`step-row-${stepId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedStepId(stepId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedStepId((curr) => (curr === stepId ? null : curr));
    }, 2200);
  };

  const handleExportOrderPdf = async (order: BookingOrder, appliedTheme: ThemeKey) => {
    if (exportingOrderId) return;
    setExportingOrderId(order.id);
    try {
      await exportItineraryPdf(order, appliedTheme);
      onNotify(
        isEn
          ? `Exported mobile PDF for "${translatePackageTitle(order.packageTitle, 'en')}"`
          : `已生成「${order.packageTitle}」移动端 PDF 行程单`
      );
    } catch {
      onNotify(
        isEn ? 'Failed to export PDF. Please retry.' : '生成 PDF 行程单失败，请稍后重试',
        'warning'
      );
    } finally {
      setExportingOrderId(null);
    }
  };

  const handleAddToCalendar = (order: BookingOrder) => {
    try {
      const { eventCount } = exportItineraryIcs(order);
      onNotify(
        isEn
          ? `Generated .ics file with ${eventCount} events for Apple / Google Calendar`
          : `已生成包含 ${eventCount} 项活动日程的 .ics 文件，可直接导入 Apple / Google 日历`
      );
    } catch {
      onNotify(
        isEn ? 'Failed to export calendar file.' : '日历文件生成失败，请稍后重试',
        'warning'
      );
    }
  };

  const handleLocalBackup = async (order: BookingOrder) => {
    if (backingUpOrderId) return;
    setBackingUpOrderId(order.id);
    try {
      const res = await backupOrderJsonToLocal(order);
      if (res.status === 'cancelled') {
        onNotify(isEn ? 'Local backup cancelled' : '已取消本地文件保存');
      } else if (res.method === 'fs-access') {
        onNotify(
          isEn
            ? `Saved offline JSON backup: ${res.fileName}`
            : `已通过文件系统接口将「${order.packageTitle}」JSON 备份保存至本地`
        );
      } else {
        onNotify(
          isEn
            ? `Downloaded offline JSON backup: ${res.fileName}`
            : `已导出「${order.packageTitle}」离线容灾备份 JSON 文件`
        );
      }
    } catch {
      onNotify(
        isEn ? 'Local backup failed. Please retry.' : '本地备份导出失败，请重试',
        'warning'
      );
    } finally {
      setBackingUpOrderId(null);
    }
  };

  const handleCalculateCommute = async (
    order: BookingOrder,
    prevStep: ItineraryStep,
    step: ItineraryStep
  ) => {
    const key = `${order.id}:${step.id}`;
    if (commuteLoadingKeys[key]) return;

    setCommuteLoadingKeys((prev) => ({ ...prev, [key]: true }));
    try {
      const estimate = await fetchSimulatedCommuteEstimate({
        order,
        prevStep,
        currentStep: step,
        isOnline,
      });
      setCommuteEstimates((prev) => ({ ...prev, [key]: estimate }));

      const departAt = computeSuggestedDepartureTime(
        step.time,
        estimate.durationMinutes,
        estimate.bufferMinutes
      );
      onNotify(
        isEn
          ? `Estimated ~${estimate.durationMinutes}m (${estimate.distanceLabel})${
              departAt ? ` · Depart by ${departAt}` : ''
            }`
          : `通勤估算约 ${estimate.durationMinutes} 分钟（${estimate.distanceLabel}）${
              departAt ? ` · 建议 ${departAt} 出发` : ''
            }`
      );
    } finally {
      setCommuteLoadingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const dismissCommuteEstimate = (orderId: string, stepId: string) => {
    const key = `${orderId}:${stepId}`;
    setCommuteEstimates((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const hasPendingPaymentOrder = bookings.some(
    (b) => b.status === 'pending_payment'
  );

  useEffect(() => {
    const intervalMs = hasPendingPaymentOrder ? 1000 : 30000;
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [hasPendingPaymentOrder]);

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status !== 'cancelled' && b.status !== 'refunded'
      ),
    [bookings]
  );
  const localGuideOrder = useMemo(() => {
    const candidates = activeBookings
      .filter((order) => order.status === 'active' || order.status === 'pending_payment')
      .slice()
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
    return candidates.find((order) => order.id === focusedOrderId) ?? candidates[0] ?? null;
  }, [activeBookings, focusedOrderId]);
  const localGuidePackage = localGuideOrder
    ? PACKAGES.find((pkg) => pkg.id === localGuideOrder.packageId)
    : undefined;
  const localItineraryGuide = localGuideOrder
    ? buildItineraryLocalGuide(localGuideOrder, localGuidePackage)
    : null;

  // 实时检测过期未核销或跨订单时间重叠的行程活动
  const conflicts = useMemo(() => {
    const list: TimeConflict[] = [];
    const scheduledUnverified: {
      order: BookingOrder;
      step: ItineraryStep;
      dateYmd: string;
      timeStr: string;
      dateObj: Date;
    }[] = [];

    activeBookings.forEach((order) => {
      if (order.isDemoOrder) return;
      order.steps.forEach((step) => {
        if (step.verified) return;
        const sch = getStepSchedule(order, step);
        if (!sch) return;
        scheduledUnverified.push({ order, step, ...sch });

        if (sch.dateObj.getTime() < now.getTime()) {
          list.push({
            orderId: order.id,
            orderTitle: order.packageTitle,
            stepId: step.id,
            stepTitle: step.title,
            scheduledDateYmd: sch.dateYmd,
            scheduledTime: sch.timeStr,
            scheduledAt: sch.dateObj,
            kind: 'overdue',
            reason: isEn
              ? `Past scheduled time (${sch.dateYmd.slice(5)} ${sch.timeStr}) and unverified`
              : `已过预约时间 (${sch.dateYmd.slice(5)} ${sch.timeStr}) 且未核销`,
          });
        }
      });
    });

    // 检测不同订单之间 <= 60 分钟的时间冲突
    for (let i = 0; i < scheduledUnverified.length; i++) {
      for (let j = i + 1; j < scheduledUnverified.length; j++) {
        const a = scheduledUnverified[i];
        const b = scheduledUnverified[j];
        if (a.order.id === b.order.id) continue;
        const diffMin = Math.abs(a.dateObj.getTime() - b.dateObj.getTime()) / 60000;
        if (diffMin <= 60) {
          if (!list.some((c) => c.stepId === b.step.id)) {
            list.push({
              orderId: b.order.id,
              orderTitle: b.order.packageTitle,
              stepId: b.step.id,
              stepTitle: b.step.title,
              scheduledDateYmd: b.dateYmd,
              scheduledTime: b.timeStr,
              scheduledAt: b.dateObj,
              kind: 'overlap',
              reason: isEn
                ? `Overlaps with "${translatePackageTitle(a.order.packageTitle, 'en')}" (${b.dateYmd.slice(5)} ${b.timeStr})`
                : `与「${a.order.packageTitle}」时段重叠 (${b.dateYmd.slice(5)} ${b.timeStr})`,
            });
          }
        }
      }
    }

    return list;
  }, [activeBookings, now, isEn]);

  const conflictMap = useMemo(() => {
    const map = new Map<string, TimeConflict>();
    conflicts.forEach((c) => map.set(c.stepId, c));
    return map;
  }, [conflicts]);

  const workspaceContext = useMemo(() => {
    if (!stepWorkspaceTarget) return null;
    const order = bookings.find((b) => b.id === stepWorkspaceTarget.orderId);
    if (!order) return null;
    const stepIndex = order.steps.findIndex(
      (s) => s.id === stepWorkspaceTarget.stepId
    );
    if (stepIndex < 0) return null;
    const step = order.steps[stepIndex];
    const prevStep = stepIndex > 0 ? order.steps[stepIndex - 1] : null;
    const conflict = conflictMap.get(step.id);
    const commuteKey = `${order.id}:${step.id}`;
    const commuteEstimate = commuteEstimates[commuteKey];
    const isCommuteLoading = Boolean(commuteLoadingKeys[commuteKey]);
    const suggestedDeparture = commuteEstimate
      ? computeSuggestedDepartureTime(
          step.time,
          commuteEstimate.durationMinutes,
          commuteEstimate.bufferMinutes
        )
      : null;
    const matchedPkg = packageById.get(order.packageId) ?? null;
    const matchedService = findMatchingServiceForStep(matchedPkg, step);
    return {
      order,
      step,
      prevStep,
      conflict,
      commuteEstimate,
      isCommuteLoading,
      suggestedDeparture,
      matchedPkg,
      matchedService,
      focusSection: stepWorkspaceTarget.focusSection,
    };
  }, [
    stepWorkspaceTarget,
    bookings,
    conflictMap,
    commuteEstimates,
    commuteLoadingKeys,
    packageById,
  ]);

  const conflictSignature = conflicts
    .map((c) => `${c.stepId}:${c.scheduledDateYmd}:${c.scheduledTime}`)
    .join('|');

  useEffect(() => {
    if (conflicts.length === 0) {
      setConflictSheetOpen(false);
      return;
    }
    if (
      conflictSignature &&
      toastDismissedKey !== conflictSignature &&
      !reviewOrderRequest &&
      !rescheduleTarget &&
      !stepWorkspaceTarget &&
      !timelineReorderDate
    ) {
      setConflictSheetOpen(true);
    }
  }, [
    conflicts.length,
    conflictSignature,
    toastDismissedKey,
    reviewOrderRequest,
    rescheduleTarget,
    stepWorkspaceTarget,
    timelineReorderDate,
  ]);

  const dismissConflictSheet = () => {
    setConflictSheetOpen(false);
    if (conflictSignature) {
      setToastDismissedKey(conflictSignature);
      try {
        window.sessionStorage.setItem(
          'yunqi_itinerary_conflict_dismissed_v1',
          conflictSignature
        );
      } catch {
        // ignore storage errors
      }
    }
  };

  const initialMonth = useMemo(() => {
    const firstOrder =
      activeBookings.find((b) => b.id === focusedOrderId) ?? activeBookings[0];
    const parsed = firstOrder ? parseDateParts(firstOrder.checkInDate) : null;
    return parsed
      ? { year: parsed.year, month: parsed.month }
      : { year: now.getFullYear(), month: now.getMonth() };
  }, [activeBookings, focusedOrderId, now]);

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    initialMonth
  );

  // 日期 -> 订单映射（涵盖入住日与各活动节点所在日）
  const bookingsByDate = useMemo(() => {
    const map = new Map<string, BookingOrder[]>();
    activeBookings.forEach((order) => {
      const coveredDates = new Set<string>([order.checkInDate]);
      order.steps.forEach((step) => {
        const sch = getStepSchedule(order, step);
        if (sch) coveredDates.add(sch.dateYmd);
      });
      coveredDates.forEach((ymd) => {
        const list = map.get(ymd) ?? [];
        list.push(order);
        map.set(ymd, list);
      });
    });
    return map;
  }, [activeBookings]);

  const activeFilterRange = useMemo(
    () =>
      dragRangePreview
        ? normalizeDateRange(dragRangePreview.start, dragRangePreview.end)
        : dateRange,
    [dragRangePreview, dateRange]
  );

  const settledRangeKey = dateRange
    ? `${dateRange.start}_${dateRange.end}`
    : 'all';

  const scopedBookings = useMemo(() => {
    return collabSession
      ? bookings.filter((b) => b.id === collabSession.orderId)
      : bookings;
  }, [bookings, collabSession]);

  const activeScopedBookings = useMemo(
    () =>
      scopedBookings.filter(
        (b) => b.status !== 'cancelled' && b.status !== 'refunded'
      ),
    [scopedBookings]
  );

  // 统计每一天的「已完成」与「待出行」节点分布
  const stepStatsByDate = useMemo(() => {
    const map = new Map<
      string,
      { completed: number; pending: number; total: number }
    >();
    activeScopedBookings.forEach((order) => {
      order.steps.forEach((step) => {
        const sch = getStepSchedule(order, step);
        const ymd = sch?.dateYmd ?? order.checkInDate;
        const entry = map.get(ymd) ?? { completed: 0, pending: 0, total: 0 };
        if (step.verified) {
          entry.completed += 1;
        } else {
          entry.pending += 1;
        }
        entry.total += 1;
        map.set(ymd, entry);
      });
    });
    return map;
  }, [activeScopedBookings]);

  const hasPendingOrders = useMemo(
    () =>
      scopedBookings.some(
        (order) =>
          (order.status === 'active' || order.status === 'pending_payment') &&
          !isOrderCompleted(order)
      ),
    [scopedBookings]
  );

  const shouldShowExploreNextCta =
    scopedBookings.length === 0 || !hasPendingOrders;

  const filteredBookings = useMemo(() => {
    if (!activeFilterRange) return scopedBookings;
    const { start, end } = activeFilterRange;
    return scopedBookings.filter((order) => {
      if (order.checkInDate >= start && order.checkInDate <= end) {
        return true;
      }
      return order.steps.some((step) => {
        const sch = getStepSchedule(order, step);
        return sch ? sch.dateYmd >= start && sch.dateYmd <= end : false;
      });
    });
  }, [scopedBookings, activeFilterRange]);

  const selectedRangeConflictReport = useMemo(
    () => analyzeSelectedRangeConflicts(activeScopedBookings, activeFilterRange),
    [activeScopedBookings, activeFilterRange]
  );

  const handleApplyTimelineReorder = (
    dateYmd: string,
    updatedTimeByOrderAndStep: Map<string, Map<string, string>>,
    changedCount: number
  ) => {
    if (changedCount === 0 || updatedTimeByOrderAndStep.size === 0) {
      setTimelineReorderDate(null);
      return;
    }
    updatedTimeByOrderAndStep.forEach((stepTimeMap, orderId) => {
      const targetOrder = bookings.find((b) => b.id === orderId);
      if (!targetOrder) return;
      if (onUpdateOrderSteps) {
        const nextSteps = buildReorderedOrderSteps(targetOrder, stepTimeMap);
        onUpdateOrderSteps(orderId, nextSteps, '');
      } else {
        stepTimeMap.forEach((newTime, stepId) => {
          onRescheduleStep(orderId, stepId, dateYmd, newTime);
        });
      }
    });
    setTimelineReorderDate(null);
    onNotify(
      isEn
        ? `Updated ${dateYmd} timeline (${changedCount} node(s) rescheduled)`
        : `已应用 ${dateYmd} 时间线重排，共调整 ${changedCount} 项节点时段`
    );
  };

  const dateSelectionContext = useMemo(() => {
    if (!activeFilterRange) return null;
    const { start, end } = activeFilterRange;
    const isSingleDay = start === end;
    const todayStr = formatYmd(now.getFullYear(), now.getMonth(), now.getDate());
    const isPastDate = end < todayStr;

    const startParts = parseDateParts(start);
    const endParts = parseDateParts(end);
    const spanDays =
      startParts && endParts
        ? Math.max(
            1,
            Math.round(
              (new Date(endParts.year, endParts.month, endParts.day).getTime() -
                new Date(
                  startParts.year,
                  startParts.month,
                  startParts.day
                ).getTime()) /
                86400000
            ) + 1
          )
        : 1;

    const matchingLiveOrders = filteredBookings.filter(
      (o) => o.status === 'active' || o.status === 'completed'
    );
    const pendingOrders = matchingLiveOrders.filter(
      (o) => !isOrderCompleted(o)
    );
    const pendingPaymentOrders = filteredBookings.filter(
      (o) => o.status === 'pending_payment'
    );
    const refundingOrRefundedOrders = filteredBookings.filter(
      (o) => o.status === 'refunding' || o.status === 'refunded'
    );
    const completedOrders = matchingLiveOrders.filter((o) =>
      isOrderCompleted(o)
    );
    const unreviewedCompleted = completedOrders.filter((o) => !o.review);
    const refundOnly =
      matchingLiveOrders.length === 0 &&
      pendingPaymentOrders.length === 0 &&
      refundingOrRefundedOrders.length > 0;
    const cancelledOnly =
      matchingLiveOrders.length === 0 &&
      pendingPaymentOrders.length === 0 &&
      refundingOrRefundedOrders.length === 0 &&
      filteredBookings.length > 0;

    let stepsInRangeCount = 0;
    let completedStepsInRangeCount = 0;
    let pendingStepsInRangeCount = 0;
    let focusOrder: BookingOrder | null = pendingOrders[0] ?? null;
    let focusStep: ItineraryStep | null = null;

    matchingLiveOrders.forEach((order) => {
      order.steps.forEach((st) => {
        const sch = getStepSchedule(order, st);
        const inRange = sch
          ? sch.dateYmd >= start && sch.dateYmd <= end
          : order.checkInDate >= start && order.checkInDate <= end;
        if (inRange) {
          stepsInRangeCount += 1;
          if (st.verified) {
            completedStepsInRangeCount += 1;
          } else {
            pendingStepsInRangeCount += 1;
            if (!focusStep) {
              focusOrder = order;
              focusStep = st;
            }
          }
        }
      });
    });

    if (focusOrder && !focusStep) {
      focusStep =
        focusOrder.steps.find((s) => !s.verified) ?? focusOrder.steps[0] ?? null;
    }

    const otherPendingOrders = scopedBookings.filter(
      (o) => o.status === 'active' && !isOrderCompleted(o)
    );

    const kind:
      | 'pending'
      | 'pending_payment'
      | 'completed_unreviewed'
      | 'completed_done'
      | 'refund_only'
      | 'cancelled_only'
      | 'empty_past'
      | 'empty_future' =
      pendingOrders.length > 0
        ? 'pending'
        : pendingPaymentOrders.length > 0
        ? 'pending_payment'
        : unreviewedCompleted.length > 0
        ? 'completed_unreviewed'
        : completedOrders.length > 0
        ? 'completed_done'
        : refundOnly
        ? 'refund_only'
        : cancelledOnly
        ? 'cancelled_only'
        : isPastDate
        ? 'empty_past'
        : 'empty_future';

    return {
      kind,
      start,
      end,
      isSingleDay,
      spanDays,
      isPastDate,
      pendingOrders,
      pendingPaymentOrders,
      refundingOrRefundedOrders,
      completedOrders,
      unreviewedCompleted,
      otherPendingOrders,
      stepsInRangeCount,
      completedStepsInRangeCount,
      pendingStepsInRangeCount,
      focusOrder,
      focusStep,
    };
  }, [activeFilterRange, filteredBookings, scopedBookings, now]);

  useEffect(() => {
    if (!focusedOrderId) return;
    setDateRange(null);
    const target = bookings.find((b) => b.id === focusedOrderId);
    if (target) {
      const parsed = parseDateParts(target.checkInDate);
      if (parsed) {
        setViewMonth({ year: parsed.year, month: parsed.month });
      }
    }
    const scrollTarget = () => {
      const el = document.getElementById(`order-card-${focusedOrderId}`);
      if (el) {
        el.scrollIntoView({
          behavior: powerSavingMode ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    };
    const rafId = window.requestAnimationFrame(scrollTarget);
    const followUpTimer = window.setTimeout(scrollTarget, 160);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(followUpTimer);
    };
  }, [focusedOrderId, bookings, powerSavingMode]);

  useEffect(() => {
    if (!reviewOrderRequest) return;
    const targetOrder = bookings.find((b) => b.id === reviewOrderRequest.orderId);
    if (!targetOrder) return;
    setDateRange(null);
    const el = document.getElementById(`order-card-${targetOrder.id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (targetOrder.status === 'completed') {
      const existingDraft = readLocalOrderReviewDraft(targetOrder.id) ?? targetOrder.review;
      setDraftRating(existingDraft?.rating ?? 5);
      setDraftComment(existingDraft?.comment ?? '');
      setDraftTags(existingDraft?.tags ?? []);
      setReviewError(null);
      setReviewTarget(targetOrder);
    }
  }, [reviewOrderRequest, bookings]);

  // 监听日历拖动区间选择（兼容鼠标与触屏）
  useEffect(() => {
    if (!isDraggingRange) return;

    const handlePointerMove = (e: PointerEvent) => {
      const anchor = dragAnchorRef.current;
      if (!anchor) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest<HTMLElement>('[data-ymd]');
      const hoveredYmd = cell?.dataset.ymd;
      if (!hoveredYmd) return;

      if (hoveredYmd !== anchor) {
        dragMovedRef.current = true;
      }
      if (dragPreviewRef.current?.end === hoveredYmd) return;
      const nextPreview = { start: anchor, end: hoveredYmd };
      dragPreviewRef.current = nextPreview;
      setDragRangePreview(nextPreview);
    };

    const finishDrag = () => {
      const anchor = dragAnchorRef.current;
      const currentPreview = dragPreviewRef.current;
      dragAnchorRef.current = null;
      dragPreviewRef.current = null;
      setDragRangePreview(null);

      if (anchor && currentPreview) {
        const normalized = normalizeDateRange(
          currentPreview.start,
          currentPreview.end
        );
        if (dragMovedRef.current && normalized.start !== normalized.end) {
          setDateRange(normalized);
        } else {
          // 单击：切换选中单日或取消筛选
          setDateRange((prev) =>
            prev && prev.start === anchor && prev.end === anchor
              ? null
              : { start: anchor, end: anchor }
          );
        }
      }
      dragMovedRef.current = false;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [isDraggingRange]);

  // 计算当月日历网格
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewMonth.year, viewMonth.month, 1).getDay();
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  }, [viewMonth.year, viewMonth.month]);

  // 当月「已完成」与「待出行」节点分布统计（供日历格、图例及选中日联动占比高亮使用）
  const monthDistribution = useMemo(() => {
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    let monthCompletedTotal = 0;
    let monthPendingTotal = 0;
    let selectedCompletedInMonth = 0;
    let selectedPendingInMonth = 0;
    let hasSelectionInViewMonth = false;

    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = formatYmd(viewMonth.year, viewMonth.month, d);
      const stats = stepStatsByDate.get(ymd);
      if (activeFilterRange && ymd >= activeFilterRange.start && ymd <= activeFilterRange.end) {
        hasSelectionInViewMonth = true;
        if (stats) {
          selectedCompletedInMonth += stats.completed;
          selectedPendingInMonth += stats.pending;
        }
      }
      if (stats) {
        monthCompletedTotal += stats.completed;
        monthPendingTotal += stats.pending;
      }
    }

    const monthTotal = monthCompletedTotal + monthPendingTotal;
    return {
      monthCompletedTotal,
      monthPendingTotal,
      monthTotal,
      hasSelectionInViewMonth,
      selectedCompletedInMonth,
      selectedPendingInMonth,
      selectedCompletedPct:
        monthCompletedTotal > 0
          ? Math.round((selectedCompletedInMonth / monthCompletedTotal) * 100)
          : 0,
      selectedPendingPct:
        monthPendingTotal > 0
          ? Math.round((selectedPendingInMonth / monthPendingTotal) * 100)
          : 0,
    };
  }, [viewMonth.year, viewMonth.month, stepStatsByDate, activeFilterRange]);

  // 识别行程或备忘录中包含的个人纪念日（周年 / 生日 / 蜜月 / 纪念）
  const personalSpecialDayByDate = useMemo(() => {
    const map = new Map<string, CalendarSpecialDay>();
    const specialRegex = /纪念|周年|生日|蜜月|求婚|anniversary|birthday|honeymoon/i;
    activeScopedBookings.forEach((order) => {
      const orderMatches = specialRegex.test(order.packageTitle);
      if (orderMatches) {
        map.set(order.checkInDate, {
          key: `personal-${order.id}`,
          name: '专属纪念日',
          nameEn: 'Special Anniversary',
          category: 'anniversary',
          greeting: `「${order.packageTitle}」专属纪念旅程 · 为重要日子保留仪式感`,
          greetingEn: `Special occasion trip: ${order.packageTitle}`,
          primaryColor: '#e11d48',
          secondaryColor: '#fde047',
        });
      }
      order.steps.forEach((step) => {
        const memoText = order.stepMemos?.[step.id]?.reminderNote ?? '';
        if (specialRegex.test(step.title) || specialRegex.test(memoText)) {
          const sch = getStepSchedule(order, step);
          const ymd = sch?.dateYmd ?? order.checkInDate;
          if (!map.has(ymd)) {
            map.set(ymd, {
              key: `personal-step-${step.id}`,
              name: '专属纪念日',
              nameEn: 'Special Anniversary',
              category: 'anniversary',
              greeting: `「${step.title}」特别纪念安排 · 祝旅途难忘`,
              greetingEn: `Special milestone scheduled: ${step.title}`,
              primaryColor: '#e11d48',
              secondaryColor: '#fde047',
            });
          }
        }
      });
    });
    return map;
  }, [activeScopedBookings]);

  const specialDaysInSelectedRange = useMemo(() => {
    if (!activeFilterRange) return [] as CalendarSpecialDay[];
    const startParts = parseDateParts(activeFilterRange.start);
    const endParts = parseDateParts(activeFilterRange.end);
    if (!startParts || !endParts) return [] as CalendarSpecialDay[];

    const result: CalendarSpecialDay[] = [];
    const seen = new Set<string>();
    const startDate = new Date(startParts.year, startParts.month, startParts.day);
    const endDate = new Date(endParts.year, endParts.month, endParts.day);
    const maxScanDays = 60;

    for (
      let i = 0, cur = new Date(startDate);
      i < maxScanDays && cur.getTime() <= endDate.getTime();
      i += 1, cur.setDate(cur.getDate() + 1)
    ) {
      const ymd = formatYmd(cur.getFullYear(), cur.getMonth(), cur.getDate());
      const special =
        detectCalendarSpecialDay(ymd) ?? personalSpecialDayByDate.get(ymd) ?? null;
      if (special && !seen.has(special.key)) {
        seen.add(special.key);
        result.push(special);
      }
    }
    return result;
  }, [activeFilterRange, personalSpecialDayByDate]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const openRescheduleFor = (order: BookingOrder, step: ItineraryStep) => {
    const sch = getStepSchedule(order, step);
    const tomorrowYmd = addDaysYmd(now, 1);
    setDraftDate(
      sch && sch.dateObj.getTime() >= now.getTime() ? sch.dateYmd : tomorrowYmd
    );
    setDraftTime(sch ? sch.timeStr : '10:00');
    setRescheduleTarget({
      order,
      step,
      dateYmd: sch?.dateYmd ?? order.checkInDate,
      timeStr: sch?.timeStr ?? step.time,
    });
  };

  const openRescheduleFromConflict = (conflict: TimeConflict) => {
    const order = activeBookings.find((o) => o.id === conflict.orderId);
    const step = order?.steps.find((s) => s.id === conflict.stepId);
    if (order && step) {
      openRescheduleFor(order, step);
    }
  };

  const openReviewModal = (order: BookingOrder) => {
    if (order.status !== 'completed') {
      onNotify('行程/订单完成后，才可撰写评价草稿。', 'warning');
      return;
    }
    const existingDraft = readLocalOrderReviewDraft(order.id) ?? order.review;
    setDraftRating(existingDraft?.rating ?? 5);
    setDraftComment(existingDraft?.comment ?? '');
    setDraftTags(existingDraft?.tags ?? []);
    setReviewError(null);
    setReviewTarget(order);
  };

  const toggleDraftTag = (tag: string) => {
    setDraftTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const openInviteModal = (order: BookingOrder) => {
    const defaultName = '林栖';
    const session = onCreateCollabInvite(order, defaultName);
    setInviteModalData({
      order,
      session,
      inviterName: defaultName,
      copied: false,
    });
  };

  const formatExpiryLabel = (expiresAt: number) => {
    const d = new Date(expiresAt);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${mi}`;
  };

  const todayYmd = formatYmd(now.getFullYear(), now.getMonth(), now.getDate());
  const quickPresets = [
    {
      label: isEn ? 'Tomorrow 10:00' : '明日 10:00',
      date: addDaysYmd(now, 1),
      time: '10:00',
    },
    {
      label: isEn ? 'Tomorrow 14:30' : '明日 14:30',
      date: addDaysYmd(now, 1),
      time: '14:30',
    },
    {
      label: isEn ? '+3 Days 10:00' : '3天后 10:00',
      date: addDaysYmd(now, 3),
      time: '10:00',
    },
  ];

  return (
    <div className="w-full min-w-0 py-4 space-y-6">
      <div className="flex items-center justify-between gap-3 min-w-0">
        <h1 className="text-[18px] font-bold text-[var(--tx)] leading-tight truncate min-w-0">
          {isEn ? 'My Itinerary' : '行程助手'}
        </h1>

        {conflicts.length > 0 && (
          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setConflictSheetOpen(true);
            }}
            aria-label={
              isEn
                ? `Open schedule conflict check (${conflicts.length})`
                : `打开行程冲突检查（${conflicts.length} 项）`
            }
            className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-950/75 text-[11px] font-bold text-amber-900 dark:text-amber-200 shrink-0 cursor-pointer transition-colors"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="tabular-nums whitespace-nowrap">
              {isEn
                ? `Conflicts (${conflicts.length})`
                : `冲突检查 · ${conflicts.length}`}
            </span>
          </button>
        )}
      </div>

      {localGuideOrder && localItineraryGuide && (
        <section aria-label={isEn ? 'Local itinerary assistant demo' : '行程小管家本地演示'} className="rounded-2xl border border-[var(--pri)]/25 bg-gradient-to-br from-[var(--pri-xl)]/80 to-[var(--card)] p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--pri-d)] text-white"><Sparkles className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-[12px] font-extrabold text-[var(--tx)]">行程小管家 · {localGuideOrder.isDemoOrder ? '演示样例' : '本地建议'}</h2>
                <span className="rounded-full border border-[var(--pri)]/25 bg-[var(--card)] px-2 py-0.5 text-[9px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">本地规则演示</span>
              </div>
              <p className="mt-1 text-[9.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">{localGuideOrder.packageTitle} · {localGuideOrder.guests} · {localGuideOrder.checkInDate}</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--tx2)]">
                {localGuideOrder.checkInDate < todayYmd
                  ? '这笔行程日期已过。下面仅演示小管家如何把同行场景、套餐权益和行程节点串在一起，不代表实际履约或服务状态。'
                  : `按「${localItineraryGuide.sceneLabel}」为你整理：先看 ${localGuideOrder.status === 'pending_payment' ? '待确认信息' : localItineraryGuide.nextStepTitle}，再核对节点与权益安排。`}
              </p>
              <div className="mt-2 grid gap-1.5 rounded-xl border border-[var(--line2)] bg-[var(--card)]/80 px-2.5 py-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <div className="text-[9px] font-extrabold text-[var(--tx)]">当前套餐权益</div>
                  <div className="mt-0.5 truncate text-[9px] text-[var(--tx2)]">{localItineraryGuide.serviceSummary}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] font-extrabold text-[var(--tx)]">示例中的下一节点</div>
                  <div className="mt-0.5 truncate text-[9px] text-[var(--tx2)]">{localItineraryGuide.nextStepTime}</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {localItineraryGuide.tips.map((tip) => <span key={tip} className="inline-flex items-start gap-1 text-[9px] leading-relaxed text-[var(--tx2)]"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[var(--pri)]" />{tip}</span>)}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line2)] pt-2">
                <p className="text-[8.5px] leading-relaxed text-[var(--tx3)]">只使用本机行程与套餐资料生成提示 · 不查询在线天气、实时库存或在线 AI</p>
                {localGuidePackage && onSelectPackage && (
                  <button type="button" onClick={() => onSelectPackage(localGuidePackage, localGuideOrder.checkInDate, localGuideOrder)} className="inline-flex min-h-[31px] shrink-0 items-center gap-1 rounded-full bg-[var(--pri-d)] px-2.5 text-[9px] font-extrabold text-white">回看套餐权益 <ArrowRight className="h-3 w-3" /></button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 同伴协同核销模式横幅 */}
      {collabSession && (
        <section
          aria-label={isEn ? 'Shared companion mode' : '同伴协同管理提示'}
          className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/35 p-3.5 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <Users className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[var(--pri-d)]">
                  {isEn ? 'Companion Co-Manage Active' : '同伴协同管理中'}
                </div>
                <p className="text-[11px] text-[var(--tx2)] mt-0.5 leading-snug">
                  {isEn
                    ? `Shared by ${collabSession.inviterName} · View steps, verify passes & reschedule (valid until `
                    : `由「${collabSession.inviterName}」分享 · 您可查看行程节点并同步核销与调期（链接有效至 `}
                  <span className="tabular-nums font-semibold">
                    {formatExpiryLabel(collabSession.expiresAt)}
                  </span>
                  {isEn ? ')' : '）'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onExitCollabSession}
              className="px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx)] shrink-0 cursor-pointer"
            >
              {isEn ? 'Exit' : '退出协同'}
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--pri)]/15 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-bold text-[var(--tx2)]">
                {isEn ? 'Acting as:' : '当前同伴身份：'}
              </span>
              {['小夏', '陈默', '阿泽'].map((preset) => {
                const active = collabCompanionName === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeCollabCompanionName?.(preset)}
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--pri-d)] text-white'
                        : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx2)]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
              <input
                type="text"
                maxLength={10}
                value={collabCompanionName}
                onChange={(e) => onChangeCollabCompanionName?.(e.target.value)}
                aria-label={isEn ? 'Companion name' : '当前协同同伴名称'}
                className="w-16 px-2 py-0.5 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx)]"
              />
            </div>

            {(() => {
              const sharedOrder = bookings.find(
                (b) => b.id === collabSession.orderId
              );
              const nextPending = sharedOrder?.steps.find((s) => !s.verified);
              if (!sharedOrder || !nextPending) return null;
              return (
                <button
                  type="button"
                  onClick={() =>
                    handleToggleStepVerifiedWithCelebration(
                      sharedOrder.id,
                      nextPending.id,
                      collabCompanionName || '小夏'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-extrabold cursor-pointer hover:bg-emerald-700 transition-colors"
                >
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span>
                    {isEn
                      ? 'Verify Next Step'
                      : `${collabCompanionName || '小夏'}核销下一项`}
                  </span>
                </button>
              );
            })()}
          </div>
        </section>
      )}

      {/* 月视图行程日历 */}
      <section
        aria-label={isEn ? 'Monthly itinerary calendar' : '行程月视图日历'}
        onPointerDown={(e) => e.stopPropagation()}
        className="bg-[var(--card)] rounded-3xl p-4 space-y-4 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 flex items-center justify-center shrink-0">
              <Calendar className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
            </span>
            <h2 className="text-sm font-bold text-[var(--tx)] tabular-nums">
              {formatMonthHeading(viewMonth.year, viewMonth.month, locale)}
            </h2>
          </div>

          <div className="flex items-center gap-1">
            {dateRange && (
              <button
                type="button"
                onClick={() => setDateRange(null)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] text-[11px] font-bold mr-1 cursor-pointer"
              >
                <span>{isEn ? 'Clear' : '清除筛选'}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label={isEn ? 'Previous month' : '上一月'}
              className="w-8 h-8 rounded-full bg-[var(--bg)] hover:bg-[var(--pri-l)] flex items-center justify-center text-[var(--tx2)] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label={isEn ? 'Next month' : '下一月'}
              className="w-8 h-8 rounded-full bg-[var(--bg)] hover:bg-[var(--pri-l)] flex items-center justify-center text-[var(--tx2)] cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 星期表头 */}
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--tx3)]">
          {WEEKDAYS_BY_LOCALE[locale].map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        {/* 日期格子（支持点按单日与按住拖动连续日期区间） */}
        <div className="grid grid-cols-7 gap-1 touch-none select-none">
          {calendarDays.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-10" />;
            }

            const ymd = formatYmd(viewMonth.year, viewMonth.month, day);
            const dayOrders = bookingsByDate.get(ymd) ?? [];
            const dayStats = stepStatsByDate.get(ymd);
            const hasOrder = dayOrders.length > 0;
            const hasSteps = Boolean(dayStats && dayStats.total > 0);
            const isRangeStart = Boolean(
              activeFilterRange && ymd === activeFilterRange.start
            );
            const isRangeEnd = Boolean(
              activeFilterRange && ymd === activeFilterRange.end
            );
            const isRangeEndpoint = isRangeStart || isRangeEnd;
            const isInRange = Boolean(
              activeFilterRange &&
                ymd >= activeFilterRange.start &&
                ymd <= activeFilterRange.end
            );
            const isToday = ymd === todayYmd;
            const specialDay =
              detectCalendarSpecialDay(ymd) ??
              personalSpecialDayByDate.get(ymd) ??
              null;
            const isFestiveSelected = Boolean(isInRange && specialDay);

            return (
              <button
                key={ymd}
                type="button"
                data-ymd={ymd}
                title={
                  specialDay
                    ? `${ymd} · ${isEn ? specialDay.nameEn : specialDay.name}`
                    : undefined
                }
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button !== 0 && e.pointerType === 'mouse') return;
                  dragAnchorRef.current = ymd;
                  dragMovedRef.current = false;
                  const nextPreview = { start: ymd, end: ymd };
                  dragPreviewRef.current = nextPreview;
                  setDragRangePreview(nextPreview);
                }}
                onClick={(e) => {
                  // 仅处理键盘 Enter/Space 触发（鼠标与触摸已在 pointerup 处理）
                  if (e.detail !== 0) return;
                  setDateRange((prev) =>
                    prev && prev.start === ymd && prev.end === ymd
                      ? null
                      : { start: ymd, end: ymd }
                  );
                }}
                aria-label={`${viewMonth.month + 1}月${day}日${
                  specialDay
                    ? `，${isEn ? specialDay.nameEn : specialDay.name}`
                    : ''
                }${
                  dayStats && dayStats.total > 0
                    ? `，已完成 ${dayStats.completed} 项、待出行 ${dayStats.pending} 项`
                    : hasOrder
                    ? `，关联 ${dayOrders.length} 笔行程`
                    : ''
                }`}
                aria-pressed={isInRange}
                className={`relative h-10 rounded-xl flex flex-col items-center justify-center text-xs tabular-nums transition-all cursor-pointer ${
                  isRangeEndpoint
                    ? `bg-[var(--pri-d)] text-white font-extrabold shadow-xs z-10 ${
                        isFestiveSelected
                          ? 'ring-1 ring-white/55'
                          : 'ring-2 ring-[var(--pri)]/50 ring-offset-1 ring-offset-[var(--card)]'
                      }`
                    : isInRange
                    ? 'bg-[var(--pri-l)] text-[var(--pri-d)] font-extrabold border border-[var(--pri)]/45 z-10'
                    : hasOrder
                    ? `bg-[var(--pri-xl)]/85 text-[var(--pri-d)] font-extrabold border border-[var(--pri)]/30 ${
                        activeFilterRange ? 'opacity-65 hover:opacity-100' : ''
                      }`
                    : specialDay
                    ? `bg-rose-50/75 dark:bg-rose-950/25 text-[var(--tx)] font-bold border border-rose-200/80 dark:border-rose-700/45 ${
                        activeFilterRange ? 'opacity-80 hover:opacity-100' : ''
                      }`
                    : isToday
                    ? 'bg-[var(--bg)] text-[var(--tx)] font-bold border border-[var(--line)]'
                    : `text-[var(--tx2)] font-medium hover:bg-[var(--bg)] ${
                        activeFilterRange ? 'opacity-70 hover:opacity-100' : ''
                      }`
                }`}
              >
                {/* 选中节假日或特殊纪念日时的轻微呼吸发光层 */}
                {isFestiveSelected && specialDay && (
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={
                      powerSavingMode
                        ? { opacity: 0.72 }
                        : {
                            opacity: [0.46, 0.94, 0.46],
                            scale: [0.98, 1.045, 0.98],
                          }
                    }
                    transition={
                      powerSavingMode
                        ? undefined
                        : {
                            duration: 2.5,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }
                    }
                    className="pointer-events-none absolute -inset-[2px] rounded-[13px] z-0"
                    style={{
                      background: `radial-gradient(circle at 50% 35%, ${specialDay.secondaryColor}42 0%, ${specialDay.primaryColor}22 65%, transparent 100%)`,
                      boxShadow: `0 0 12px 2px ${specialDay.primaryColor}58, 0 0 22px 4px ${specialDay.secondaryColor}38, inset 0 0 8px ${specialDay.secondaryColor}40`,
                      border: `1.5px solid ${specialDay.primaryColor}B8`,
                    }}
                  />
                )}

                {/* 节假日/纪念日角落微型图标标识（明确区分法定节假、传统礼遇与纪念日） */}
                {specialDay && (() => {
                  const IconComponent =
                    specialDay.category === 'anniversary'
                      ? Heart
                      : specialDay.category === 'festival'
                      ? Gift
                      : Sparkles;
                  return (
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={
                        powerSavingMode
                          ? {
                              y: 0,
                              rotate: 0,
                              scale: isFestiveSelected ? 1.1 : 1,
                              opacity: isFestiveSelected ? 1 : 0.9,
                            }
                          : {
                              y: [0.5, -2, 0.5],
                              rotate: [-4, 4, -4],
                              scale: isFestiveSelected
                                ? [1.1, 1.18, 1.1]
                                : [0.96, 1.05, 0.96],
                              opacity: isFestiveSelected
                                ? [0.95, 1, 0.95]
                                : [0.85, 1, 0.85],
                            }
                      }
                      transition={
                        powerSavingMode
                          ? undefined
                          : {
                              duration: 2.6,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: (day % 4) * 0.25,
                            }
                      }
                      className="pointer-events-none absolute top-[2px] right-[2px] z-10 inline-flex items-center justify-center rounded-full"
                      style={{
                        color: isRangeEndpoint
                          ? specialDay.secondaryColor
                          : specialDay.primaryColor,
                      }}
                    >
                      <IconComponent
                        className={`w-2.5 h-2.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)] ${
                          specialDay.category === 'anniversary'
                            ? 'fill-current'
                            : ''
                        }`}
                      />
                    </motion.span>
                  );
                })()}

                <span className="relative z-10 leading-none">{day}</span>
                {hasSteps && dayStats ? (
                  <span className="relative z-10 mt-0.5 flex items-center justify-center gap-0.5 leading-none">
                    {dayStats.completed > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isRangeEndpoint
                            ? 'bg-emerald-300'
                            : 'bg-emerald-500'
                        }`}
                      />
                    )}
                    {dayStats.pending > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isRangeEndpoint ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                      />
                    )}
                    {dayStats.total > 1 && (
                      <span className="text-[8px] leading-none font-extrabold">
                        {dayStats.total}
                      </span>
                    )}
                  </span>
                ) : hasOrder ? (
                  <span className="relative z-10 mt-0.5 flex items-center gap-0.5">
                    {dayOrders.slice(0, 3).map((ord, dotIdx) => (
                      <span
                        key={`${ord.id}-${dotIdx}`}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: isRangeEndpoint
                            ? '#FFFFFF'
                            : THEME_LIBRARY[ord.theme].swatch,
                        }}
                      />
                    ))}
                  </span>
                ) : isToday ? (
                    <span
                      className={`relative z-10 mt-0.5 text-[8px] leading-none font-bold ${
                        isRangeEndpoint ? 'text-white/90' : 'text-[var(--tx3)]'
                      }`}
                    >
                      {isEn ? 'Now' : '今'}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--tx3)]">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="inline-flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>
                {isEn
                  ? `Done ${monthDistribution.monthCompletedTotal}`
                  : `已完成 ${monthDistribution.monthCompletedTotal}`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
              <span>
                {isEn
                  ? `Upcoming ${monthDistribution.monthPendingTotal}`
                  : `待出行 ${monthDistribution.monthPendingTotal}`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
              <span>{isEn ? 'Special Day' : '节假/纪念日'}</span>
            </span>
          </div>
          {activeFilterRange ? (
            <span className="font-bold text-[var(--pri-d)] tabular-nums truncate">
              {formatRangeLabel(activeFilterRange, locale)}
            </span>
          ) : (
            <span className="tabular-nums">
              {isEn
                ? `${activeBookings.length} trips`
                : `共 ${activeBookings.length} 笔行程`}
            </span>
          )}
        </div>

        {/* 选中日期后的动态场景响应条：根据是否有未出行行程展示差异化文案、月内节点占比与快捷入口 */}
        <AnimatePresence initial={false}>
          {dateSelectionContext && (
            <motion.div
              key={`${dateSelectionContext.kind}-${dateSelectionContext.start}-${dateSelectionContext.end}`}
              initial={powerSavingMode ? { opacity: 0.9 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -2 }}
              transition={{ duration: powerSavingMode ? 0.1 : 0.18 }}
              className={`rounded-2xl p-4 space-y-3 ${
                dateSelectionContext.kind === 'pending'
                  ? 'bg-[var(--pri-xl)]/70 dark:bg-teal-950/35'
                  : dateSelectionContext.kind === 'pending_payment' ||
                    dateSelectionContext.kind === 'completed_unreviewed'
                  ? 'bg-amber-50/85 dark:bg-amber-950/35'
                  : 'bg-[var(--bg)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--tx)]">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        dateSelectionContext.kind === 'pending'
                          ? 'bg-[var(--pri-d)] text-white'
                          : dateSelectionContext.kind === 'pending_payment' ||
                            dateSelectionContext.kind === 'completed_unreviewed'
                          ? 'bg-amber-600 text-white'
                          : dateSelectionContext.kind === 'completed_done'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--card)] text-[var(--tx2)]'
                      }`}
                    >
                      {dateSelectionContext.kind === 'pending'
                        ? isEn
                          ? dateSelectionContext.focusOrder?.isDemoOrder ? 'Demo itinerary preview' : 'Upcoming Trip'
                          : dateSelectionContext.focusOrder?.isDemoOrder ? '演示行程预览' : '待出行行程'
                        : dateSelectionContext.kind === 'pending_payment'
                        ? isEn
                          ? dateSelectionContext.pendingPaymentOrders[0]?.isDemoOrder ? 'Demo awaiting confirmation' : 'Awaiting Payment'
                          : dateSelectionContext.pendingPaymentOrders[0]?.isDemoOrder ? '待确认演示' : '待支付锁单'
                        : dateSelectionContext.kind === 'completed_unreviewed'
                        ? isEn
                          ? dateSelectionContext.unreviewedCompleted[0]?.isDemoOrder ? 'Demo steps marked · no service' : 'Ready for Review'
                          : dateSelectionContext.unreviewedCompleted[0]?.isDemoOrder ? '演示节点已标记 · 未实际履约' : '已核销 · 待评价'
                        : dateSelectionContext.kind === 'completed_done'
                        ? isEn
                          ? dateSelectionContext.completedOrders[0]?.isDemoOrder ? 'Demo flow ended' : 'Completed Memory'
                          : dateSelectionContext.completedOrders[0]?.isDemoOrder ? '演示流程已结束' : '已圆满完成'
                        : dateSelectionContext.kind === 'refund_only'
                        ? isEn
                          ? 'After-Sales Record'
                          : '售后记录'
                        : dateSelectionContext.kind === 'cancelled_only'
                        ? isEn
                          ? 'Cancelled'
                          : '已失效行程'
                        : dateSelectionContext.kind === 'empty_past'
                        ? isEn
                          ? 'Past Free Date'
                          : '往日空白日期'
                        : isEn
                        ? 'Open Window'
                        : '暂无安排 · 可规划出发'}
                    </span>
                    <span className="tabular-nums text-[var(--pri-d)] dark:text-[var(--pri)]">
                      {formatRangeLabel(
                        {
                          start: dateSelectionContext.start,
                          end: dateSelectionContext.end,
                        },
                        locale
                      )}
                    </span>

                    {specialDaysInSelectedRange.map((sp) => (
                      <span
                        key={sp.key}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-[var(--tx)]"
                        style={{
                          backgroundColor: `${sp.primaryColor}1F`,
                        }}
                      >
                        <Sparkles
                          className="w-3 h-3 shrink-0"
                          style={{ color: sp.primaryColor }}
                        />
                        <span>{isEn ? sp.nameEn : sp.name}</span>
                      </span>
                    ))}

                    {monthDistribution.hasSelectionInViewMonth &&
                      monthDistribution.monthTotal > 0 && (
                        <span className="inline-flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {isEn
                              ? `Done ${monthDistribution.selectedCompletedInMonth}/${monthDistribution.monthCompletedTotal} (${monthDistribution.selectedCompletedPct}%)`
                              : `已完成 ${monthDistribution.selectedCompletedInMonth}/${monthDistribution.monthCompletedTotal} 项`}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            {isEn
                              ? `Upcoming ${monthDistribution.selectedPendingInMonth}/${monthDistribution.monthPendingTotal} (${monthDistribution.selectedPendingPct}%)`
                              : `待出行 ${monthDistribution.selectedPendingInMonth}/${monthDistribution.monthPendingTotal} 项`}
                          </span>
                        </span>
                      )}
                  </div>

                  {specialDaysInSelectedRange.length > 0 && (
                    <p className="inline-flex items-start gap-1 text-[11px] font-bold leading-snug text-rose-700 dark:text-rose-300">
                      <Sparkles
                        className="w-3 h-3 shrink-0 mt-0.5"
                        style={{ color: specialDaysInSelectedRange[0].primaryColor }}
                      />
                      <span>
                        {isEn
                          ? specialDaysInSelectedRange[0].greetingEn
                          : specialDaysInSelectedRange[0].greeting}
                      </span>
                    </p>
                  )}

                  <p className="text-xs font-normal text-[var(--tx2)] leading-relaxed">
                    {dateSelectionContext.kind === 'pending' &&
                    dateSelectionContext.focusOrder
                      ? isEn
                        ? dateSelectionContext.focusOrder.isDemoOrder
                          ? `Local demo itinerary preview for "${translatePackageTitle(dateSelectionContext.focusOrder.packageTitle, 'en')}"; service and voucher status is illustrative only.`
                          : `"${translatePackageTitle(dateSelectionContext.focusOrder.packageTitle, 'en')}" has ${dateSelectionContext.pendingStepsInRangeCount || dateSelectionContext.focusOrder.steps.filter((s) => !s.verified).length} pending services${dateSelectionContext.focusStep ? ` · Next: ${dateSelectionContext.focusStep.time} ${translateStepTitle(dateSelectionContext.focusStep.title, 'en')}` : ''}.`
                        : dateSelectionContext.focusOrder.isDemoOrder
                        ? `「${dateSelectionContext.focusOrder.packageTitle}」为本地演示行程，服务与凭证状态仅作示意，未获商家确认。`
                        : `「${dateSelectionContext.focusOrder.packageTitle}」${
                            dateSelectionContext.pendingStepsInRangeCount > 0
                              ? `在所选日期有 ${dateSelectionContext.pendingStepsInRangeCount} 项待核销服务`
                              : '仍有未核销履约节点'
                          }${
                            dateSelectionContext.focusStep
                              ? `，下一站 ${dateSelectionContext.focusStep.time} ${dateSelectionContext.focusStep.title}。`
                              : '。'
                          }`
                      : dateSelectionContext.kind === 'pending_payment' &&
                        dateSelectionContext.pendingPaymentOrders[0]
                      ? isEn
                        ? `"${translatePackageTitle(dateSelectionContext.pendingPaymentOrders[0].packageTitle, 'en')}" is a demo order awaiting confirmation. Complete the preview flow to see a sample QR pass.`
                        : `「${dateSelectionContext.pendingPaymentOrders[0].packageTitle}」为待确认演示订单；完成演示流程后可查看核销码样式。`
                      : dateSelectionContext.kind === 'completed_unreviewed'
                      ? isEn
                        ? dateSelectionContext.unreviewedCompleted[0].isDemoOrder
                          ? `Local demo steps for "${translatePackageTitle(dateSelectionContext.unreviewedCompleted[0].packageTitle, 'en')}" are marked complete; no real payment or merchant service occurred.`
                          : `"${translatePackageTitle(dateSelectionContext.unreviewedCompleted[0].packageTitle, 'en')}" is fully verified — add a quick review or share memories.`
                        : dateSelectionContext.unreviewedCompleted[0].isDemoOrder
                        ? `「${dateSelectionContext.unreviewedCompleted[0].packageTitle}」的演示节点已全部标记完成；未发生真实支付或商家履约。`
                        : `「${dateSelectionContext.unreviewedCompleted[0].packageTitle}」已全部核销完毕，现在点评本次入住体验可留存旅途纪念。`
                      : dateSelectionContext.kind === 'completed_done'
                      ? isEn
                        ? dateSelectionContext.completedOrders[0].isDemoOrder
                          ? `The local demo flow for "${translatePackageTitle(dateSelectionContext.completedOrders[0].packageTitle, 'en')}" has ended; no real payment or service occurred.`
                          : `All trips on this date are completed. Revisit your travel poster or start planning your next escape.`
                        : dateSelectionContext.completedOrders[0].isDemoOrder
                        ? `「${dateSelectionContext.completedOrders[0].packageTitle}」本地演示流程已结束，未发生真实支付或商家服务。`
                        : `所选日期的「${dateSelectionContext.completedOrders[0].packageTitle}」已圆满收官，可以重温订单海报或挑选下一段度假旅程。`
                      : dateSelectionContext.kind === 'refund_only'
                      ? isEn
                        ? 'This date has after-sales records. Demo records are local previews only and do not represent a real refund; related vouchers may be frozen or void.'
                        : '该日期关联售后记录；演示订单仅为本地预览，不代表真实退款，相关凭证可能已冻结或作废。'
                      : dateSelectionContext.kind === 'cancelled_only'
                      ? isEn
                        ? 'The booking on this date has been cancelled. Clear filters or pick a new package.'
                        : '该日期关联订单已取消失效，您可以清除筛选查看其他有效行程，或重新挑选套餐。'
                      : dateSelectionContext.kind === 'empty_past'
                      ? isEn
                        ? 'No historical itinerary records on this past date. Return to all trips or browse upcoming escapes.'
                        : '该日期已是过往日期且无历史出行记录，您可以回到全部行程或挑个近期周末去「发现」看看。'
                      : dateSelectionContext.otherPendingOrders.length > 0
                      ? isEn
                        ? `${dateSelectionContext.isSingleDay ? 'This date is open' : `${dateSelectionContext.spanDays} days open`} — you still have ${dateSelectionContext.otherPendingOrders.length} upcoming trip(s) on other dates.`
                        : `${
                            dateSelectionContext.isSingleDay
                              ? '这一天暂无行程安排'
                              : `这 ${dateSelectionContext.spanDays} 天行程空白`
                          }（您另有 ${dateSelectionContext.otherPendingOrders.length} 笔未出行订单），可以直接趁这段空档去看看新目的地。`
                      : isEn
                      ? `${dateSelectionContext.isSingleDay ? 'This date is completely free' : `${dateSelectionContext.spanDays} consecutive days open`} — ideal to book a resort package or ask AI to tailor a plan.`
                      : `${
                          dateSelectionContext.isSingleDay
                            ? '这一天行程完全空闲'
                            : `这 ${dateSelectionContext.spanDays} 天正好凑成小长假`
                        }，非常适合按此时段挑一套一价全包套餐，或由 AI 为您定制专属路线。`}
                  </p>
                </div>
              </div>

              {/* 基于日期与出行状态的差异化快捷入口 */}
              <div className="flex flex-wrap items-center gap-2">
                {dateSelectionContext.kind === 'pending' &&
                  dateSelectionContext.focusOrder && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          onOpenQrModal(dateSelectionContext.focusOrder!);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-d)] text-white text-[11px] font-extrabold cursor-pointer min-h-[34px]"
                      >
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Show QR Pass' : '立即亮码核销'}</span>
                      </button>

                      {dateSelectionContext.focusStep && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            jumpToStepRow(dateSelectionContext.focusStep!.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer min-h-[34px]"
                        >
                          <Navigation className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                          <span>{isEn ? 'Jump to Step' : '定位当日节点'}</span>
                        </button>
                      )}
                    </>
                  )}

                {dateSelectionContext.kind === 'pending_payment' &&
                  dateSelectionContext.pendingPaymentOrders[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        const unpaid = dateSelectionContext.pendingPaymentOrders[0];
                        if (onOpenPayModal) {
                          onOpenPayModal(unpaid);
                        } else {
                          document
                            .getElementById(`order-card-${unpaid.id}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-white text-[11px] font-extrabold cursor-pointer min-h-[34px]"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {dateSelectionContext.pendingPaymentOrders[0].isDemoOrder
                          ? isEn ? 'Continue Demo' : '继续演示流程'
                          : isEn ? 'Complete Payment' : '立即去支付解锁'}
                      </span>
                    </button>
                  )}

                {dateSelectionContext.kind === 'refund_only' &&
                  dateSelectionContext.refundingOrRefundedOrders[0] &&
                  onOpenRefundModal && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        onOpenRefundModal(
                          dateSelectionContext.refundingOrRefundedOrders[0]
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer min-h-[34px]"
                    >
                      <Scale className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                      <span>
                        {dateSelectionContext.refundingOrRefundedOrders[0].isDemoOrder
                          ? isEn ? 'View Demo Record' : '查看演示售后记录'
                          : isEn ? 'View After-Sales Status' : '查看售后进度'}
                      </span>
                    </button>
                  )}

                {dateSelectionContext.kind === 'completed_unreviewed' &&
                  dateSelectionContext.unreviewedCompleted[0] &&
                  (() => {
                    const targetOrder =
                      dateSelectionContext.unreviewedCompleted[0];
                    const settlement = buildOrderSettlementChain(targetOrder);
                    const canInvoice =
                      !targetOrder.isDemoOrder &&
                      Boolean(onOpenInvoiceModal) &&
                      (settlement.invoiceEligible ||
                        Boolean(targetOrder.invoiceRecord));
                    return (
                      <>
                        {!targetOrder.isDemoOrder && <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('save', !powerSavingMode);
                            openReviewModal(targetOrder);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 text-white text-[11px] font-extrabold cursor-pointer min-h-[34px]"
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-200 shrink-0" />
                          <span>
                            {isEn ? 'Review Stay' : '立即评价本次行程'}
                          </span>
                        </button>}
                        {canInvoice && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHapticFeedback('tap', !powerSavingMode);
                              onOpenInvoiceModal?.(targetOrder);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--pri)]/35 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[34px] tabular-nums"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {targetOrder.invoiceRecord
                                ? isEn
                                  ? 'View Invoice'
                                  : '查看发票'
                                : isEn
                                ? 'Apply Invoice'
                                : `申请开票 · ¥${settlement.invoiceableAmount.toLocaleString()}`}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            onBackToDiscover();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer min-h-[34px]"
                        >
                          <Compass className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                          <span>
                            {isEn ? 'Explore Next Trip' : '顺便逛逛新旅程'}
                          </span>
                        </button>
                      </>
                    );
                  })()}

                {dateSelectionContext.kind === 'completed_done' &&
                  dateSelectionContext.completedOrders[0] &&
                  (() => {
                    const targetOrder = dateSelectionContext.completedOrders[0];
                    const settlement = buildOrderSettlementChain(targetOrder);
                    const canInvoice =
                      !targetOrder.isDemoOrder &&
                      Boolean(onOpenInvoiceModal) &&
                      (settlement.invoiceEligible ||
                        Boolean(targetOrder.invoiceRecord));
                    return (
                      <>
                        {canInvoice && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHapticFeedback('tap', !powerSavingMode);
                              onOpenInvoiceModal?.(targetOrder);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--pri)]/35 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[34px] tabular-nums"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {targetOrder.invoiceRecord
                                ? isEn
                                  ? 'View Invoice'
                                  : '查看发票'
                                : isEn
                                ? 'Apply Invoice'
                                : `申请开票 · ¥${settlement.invoiceableAmount.toLocaleString()}`}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            setPosterOrderTarget(targetOrder);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-d)] text-white text-[11px] font-extrabold cursor-pointer min-h-[34px]"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn
                            ? targetOrder.isDemoOrder ? 'Demo poster preview' : 'Trip Poster'
                            : targetOrder.isDemoOrder ? '生成演示海报' : '生成纪念海报'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            onBackToDiscover();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer min-h-[34px]"
                        >
                          <Compass className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                          <span>
                            {isEn ? 'Explore New Trip' : '探索新旅程'}
                          </span>
                        </button>
                      </>
                    );
                  })()}

                {(dateSelectionContext.kind === 'empty_future' ||
                  dateSelectionContext.kind === 'empty_past' ||
                  dateSelectionContext.kind === 'refund_only' ||
                  dateSelectionContext.kind === 'cancelled_only') && (
                  <>
                    {dateSelectionContext.otherPendingOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          const target =
                            dateSelectionContext.otherPendingOrders[0];
                          setDateRange(null);
                          window.setTimeout(() => {
                            document
                              .getElementById(`order-card-${target.id}`)
                              ?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                          }, 80);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-d)] text-white text-[11px] font-extrabold cursor-pointer min-h-[34px]"
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? `View Upcoming (${dateSelectionContext.otherPendingOrders.length})`
                            : `看未出行行程 (${dateSelectionContext.otherPendingOrders.length})`}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        if (!dateSelectionContext.isPastDate) {
                          onNotify(
                            isEn
                              ? `Switched to Discover — pick a resort for ${dateSelectionContext.start}`
                              : `已切换至「发现」，为您挑选 ${dateSelectionContext.start} 出发的度假套餐`
                          );
                        }
                        onBackToDiscover();
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer min-h-[34px] ${
                        dateSelectionContext.otherPendingOrders.length === 0
                          ? 'bg-[var(--pri-d)] text-white'
                          : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx)]'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {dateSelectionContext.isPastDate
                          ? isEn
                            ? 'Plan Future Trip'
                            : '去「发现」规划未来假期'
                          : isEn
                          ? 'Pick Package in Discover'
                          : '去「发现」选套餐'}
                      </span>
                    </button>

                    {!dateSelectionContext.isPastDate && onGoToInspiration && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticFeedback('tap', !powerSavingMode);
                          onGoToInspiration();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer min-h-[34px]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--acc-d)] dark:text-[var(--acc)] shrink-0" />
                        <span>{isEn ? 'Inspiration' : '去「灵感」找攻略'}</span>
                      </button>
                    )}

                    {!dateSelectionContext.isPastDate &&
                      aiFeaturesEnabled &&
                      onOpenAiPlanner && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback('tap', !powerSavingMode);
                            onOpenAiPlanner();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--acc-l)]/55 border border-[var(--acc)]/35 text-[11px] font-extrabold text-[var(--acc-d)] dark:text-amber-300 cursor-pointer min-h-[34px]"
                        >
                          <Wand2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? 'AI Plan Dates' : 'AI 定制该时段行程'}</span>
                        </button>
                      )}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 订单列表 */}
      {scopedBookings.length === 0 ? (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-8 text-center space-y-2.5">
          <QrCode className="w-9 h-9 mx-auto text-[var(--tx3)]" />
          <div className="text-sm font-bold text-[var(--tx)]">
            {isEn ? 'No Trips Yet' : '暂无度假行程订单'}
          </div>
          <p className="text-xs text-[var(--tx2)]">
            {isEn
              ? 'Book any all-inclusive package to unlock a unified QR pass and daily schedule.'
              : '预订任意一价全包套餐后，这里会自动生成多商家统一核销码与分日出行时间轴。'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeFilterRange && (
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="font-bold text-[var(--tx2)] tabular-nums">
                {formatRangeLabel(activeFilterRange, locale)} ·{' '}
                {(() => {
                  const matchingStepTotal = filteredBookings.reduce(
                    (sum, ord) =>
                      sum +
                      ord.steps.filter((st) => {
                        const sch = getStepSchedule(ord, st);
                        const ymd = sch?.dateYmd ?? ord.checkInDate;
                        return (
                          ymd >= activeFilterRange.start &&
                          ymd <= activeFilterRange.end
                        );
                      }).length,
                    0
                  );
                  if (isEn) {
                    return `${filteredBookings.length} trip(s) · ${matchingStepTotal} day step(s)`;
                  }
                  return `命中 ${filteredBookings.length} 笔行程 · ${matchingStepTotal} 项当日节点`;
                })()}
              </span>
              <button
                type="button"
                onClick={() => setDateRange(null)}
                className="font-bold text-[var(--pri-d)] underline cursor-pointer shrink-0 ml-2"
              >
                {isEn ? 'Show All' : '显示全部'}
              </button>
            </div>
          )}

          {/* 选中日期内存在多个节点时间冲突时，在卡片上方展示微小的“时间线调整建议”入口 */}
          <AnimatePresence initial={false}>
            {activeFilterRange &&
              filteredBookings.length > 0 &&
              selectedRangeConflictReport.hasConflict &&
              selectedRangeConflictReport.primaryConflictDate && (
                <motion.div
                  key={`timeline-conflict-entry-${selectedRangeConflictReport.primaryConflictDate}`}
                  initial={powerSavingMode ? { opacity: 0.9 } : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: powerSavingMode ? 0.1 : 0.2, ease: APPLE_EASE }}
                  className="flex items-center justify-end"
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setTimelineReorderDate(
                        selectedRangeConflictReport.primaryConflictDate
                      );
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-2 px-3 py-1.5 rounded-xl bg-amber-50/90 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 border border-amber-300/75 dark:border-amber-700/50 text-[11px] font-bold text-amber-900 dark:text-amber-200 cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="truncate tabular-nums">
                        {isEn
                          ? `${selectedRangeConflictReport.conflictPairs.length} time overlap(s) on selected date`
                          : `当日 ${selectedRangeConflictReport.conflictNodeUids.length} 项节点时段冲突`}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-extrabold text-[var(--pri-d)] dark:text-amber-300 shrink-0 whitespace-nowrap">
                      <span>{isEn ? 'Timeline Suggestions' : '时间线调整建议'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </motion.div>
              )}
          </AnimatePresence>

          <div className="relative space-y-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredBookings.length === 0 ? (
                <motion.div
                  key="itinerary-empty-filter"
                  id="itinerary-empty-filter"
                  initial={powerSavingMode ? { opacity: 0.9 } : { opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: powerSavingMode ? 0.1 : 0.28,
                      delay: powerSavingMode ? 0 : 0.05,
                      ease: APPLE_EASE,
                    },
                  }}
                  exit={
                    powerSavingMode
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : { opacity: 0, y: -4, transition: { duration: 0.2 } }
                  }
                  className="w-full scroll-mt-16 bg-[var(--card)] border border-[var(--line)] rounded-3xl p-6 text-center space-y-2.5"
                >
                  <Calendar className="w-8 h-8 mx-auto text-[var(--tx3)]" />
                  <div className="text-xs font-extrabold text-[var(--tx)] tabular-nums">
                    {activeFilterRange
                      ? `${formatRangeLabel(activeFilterRange, locale)} · `
                      : ''}
                    {dateSelectionContext?.isPastDate
                      ? isEn
                        ? 'No Historical Trips on This Date'
                        : '该往日暂无历史行程'
                      : isEn
                      ? 'Free & Open for New Travel'
                      : '所选日期暂无既定行程'}
                  </div>
                  <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                    {dateSelectionContext?.isPastDate
                      ? isEn
                        ? 'Switch back to all bookings or tap highlighted trip dates on the calendar.'
                        : '可点此恢复显示全部行程，或点选日历中带主题圆点高亮的出行日期。'
                      : isEn
                      ? 'Tap the quick entries above to pick a package in Discover, browse Inspiration, or restore all trips.'
                      : '可直接使用上方入口去「发现」或「灵感」安排新旅程，或返回查看全部已有订单。'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDateRange(null);
                    }}
                    className="mt-1 px-4 py-2 rounded-full text-xs font-bold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    {isEn
                      ? `View All Bookings (${scopedBookings.length})`
                      : `查看全部订单 (${scopedBookings.length})`}
                  </button>
                </motion.div>
              ) : (
                filteredBookings.map((order, orderIndex) => {
                  const verifiedCount = order.steps.filter((s) => s.verified).length;
                  const isVerificationComplete =
                    order.steps.length > 0 && verifiedCount === order.steps.length;
                  const isCancelled =
                    order.status === 'cancelled' || order.status === 'refunded';
                  const isPendingPayment = order.status === 'pending_payment';
                  const isRefunding = order.status === 'refunding';
                  const isDemoOrder = Boolean(order.isDemoOrder);
                  const isCompleted = isOrderCompleted(order);
                  const orderTheme = order.theme;
                  const meta = THEME_LIBRARY[order.theme];
                  const isFocused = focusedOrderId === order.id;
                  const isNewlyActivated =
                    order.status === 'active' &&
                    (newlyActivatedOrderId === order.id ||
                      Boolean(localActivatedMap[order.id]));
                  const collabVerifyToast = collabVerifyToastByOrder[order.id];
                  const cardDetailMode = cardDetailOverrides[order.id] ?? 'full';
                  const isCompactCard = cardDetailMode === 'compact';
                  const heightTransitionClass = powerSavingMode
                    ? 'duration-150'
                    : 'duration-300';
                  const showHealthTab = aiFeaturesEnabled && !isCancelled;
                  const activeInsightTab =
                    insightTabByOrder[order.id] === 'health' && !showHealthTab
                      ? 'weather'
                      : insightTabByOrder[order.id] ?? 'weather';

                  const isFireworkCelebrating = Boolean(fireworkBurstByOrder[order.id]);

                  return (
                    <motion.div
                      key={order.id}
                      layout={!powerSavingMode ? 'position' : false}
                      initial={
                        powerSavingMode
                          ? { opacity: 0.9 }
                          : { opacity: 0, y: 10, scale: 0.985 }
                      }
                      animate={{
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        transition: {
                          duration: powerSavingMode ? 0.12 : 0.28,
                          ease: APPLE_EASE,
                        },
                      }}
                      exit={
                        powerSavingMode
                          ? { opacity: 0, transition: { duration: 0.1 } }
                          : {
                              opacity: 0,
                              scale: 0.97,
                              y: -6,
                              transition: {
                                duration: 0.3,
                                ease: [0.4, 0, 0.2, 1],
                              },
                            }
                      }
                      className="w-full"
                    >
                      <motion.div
                        key={settledRangeKey}
                        variants={CARD_REFRESH_VARIANTS}
                        custom={orderIndex}
                        initial={
                          !powerSavingMode &&
                          (hasDateInteracted || Boolean(dateRange))
                            ? 'hidden'
                            : false
                        }
                        animate="visible"
                        className="space-y-2.5"
                      >
              <motion.div
                data-theme={orderTheme}
                animate={
                  isNewlyActivated && !powerSavingMode
                    ? { scale: [0.972, 1.012, 1], rotateX: [0, 4, -2, 0] }
                    : isFireworkCelebrating && !powerSavingMode
                    ? { scale: [1, 1.012, 1] }
                    : { scale: 1, rotateX: 0 }
                }
                transition={
                  powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
                }
                className={`rounded-3xl p-[1.5px] transition-shadow duration-300 ${
                  isCancelled ? 'opacity-85' : ''
                } ${
                  isFireworkCelebrating
                    ? 'ring-4 ring-amber-400/60 dark:ring-amber-300/45 shadow-[0_18px_44px_-10px_rgba(251,191,36,0.38)]'
                    : isNewlyActivated
                    ? 'ring-4 ring-emerald-400/50 dark:ring-emerald-400/35 shadow-[0_18px_40px_-12px_rgba(16,185,129,0.34)]'
                    : isFocused
                    ? 'ring-4 ring-[var(--pri-l)] shadow-[0_14px_32px_-12px_rgba(15,23,42,0.22)]'
                    : 'shadow-[0_8px_24px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.45)]'
                }`}
                style={{
                  background: isFireworkCelebrating
                    ? 'linear-gradient(135deg, #fbbf24, #34d399 50%, #38bdf8)'
                    : isNewlyActivated || isFocused
                    ? 'linear-gradient(135deg, var(--pri), var(--acc) 55%, var(--pri-d))'
                    : 'linear-gradient(135deg, color-mix(in srgb, var(--pri) 38%, var(--line)), var(--line) 46%, color-mix(in srgb, var(--acc) 26%, var(--line)))',
                }}
              >
              <section
                id={`order-card-${order.id}`}
                className="relative scroll-mt-16 bg-[var(--card)] rounded-[22.5px] overflow-clip"
              >
                {/* 全部子券核销完成 · 迷你烟花庆贺层 */}
                <OrderCompletionFireworks
                  burstKey={fireworkBurstByOrder[order.id] ?? null}
                  powerSavingMode={powerSavingMode}
                  isEn={isEn}
                  onFinish={() =>
                    setFireworkBurstByOrder((prev) => {
                      if (!prev[order.id]) return prev;
                      const next = { ...prev };
                      delete next[order.id];
                      return next;
                    })
                  }
                />
                {/* 同伴实时核销节点：卡片内悬浮 Toast 提示 */}
                <div className="sticky top-[60px] z-20 h-0 overflow-visible pointer-events-none">
                  <AnimatePresence>
                    {collabVerifyToast && (
                      <motion.div
                        key={collabVerifyToast.id}
                        initial={{ opacity: 0, y: -10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={
                          powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                        }
                        role="status"
                        aria-live="polite"
                        className="pointer-events-auto mx-3 pt-2"
                      >
                        <div className="rounded-2xl bg-emerald-600 text-white px-3 py-2.5 shadow-xl border border-emerald-400/45 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                              <UserCheck className="w-3.5 h-3.5 text-white" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold leading-tight truncate">
                                {isEn
                                  ? `${collabVerifyToast.actorName} verified this node`
                                  : `${collabVerifyToast.actorName} 已核销该节点`}
                              </div>
                              <div className="text-[10.5px] text-white/90 truncate">
                                {translateStepTitle(
                                  collabVerifyToast.stepTitle,
                                  locale
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDismissCollabVerifyToast?.(order.id)}
                            aria-label={isEn ? 'Dismiss notice' : '关闭提示'}
                            className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 行程起始时间动态倒计时横幅 */}
                {!isCancelled && (
                  <OrderCountdownBanner
                    order={order}
                    locale={locale}
                    nowMs={now.getTime()}
                    powerSavingMode={powerSavingMode}
                  />
                )}

                <div className="theme-g1 relative overflow-hidden p-4 text-white">
                  {/* PENDING -> ACTIVE 卡片重绘镜面扫光 */}
                  {isNewlyActivated && !powerSavingMode && (
                    <motion.div
                      key={`card-redraw-sheen-${order.id}`}
                      aria-hidden="true"
                      initial={{ x: '-115%', opacity: 0 }}
                      animate={{ x: '135%', opacity: [0, 0.45, 0.45, 0] }}
                      transition={{ duration: 0.78, ease: APPLE_EASE }}
                      className="pointer-events-none absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-semibold text-white/95">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                      />
                      <span className="truncate">
                        {isEn
                          ? `${translateThemeName(order.theme, meta.name, locale)} Theme`
                          : `${meta.name}主题`}
                      </span>
                      <AnimatePresence mode="wait" initial={false}>
                        {order.status === 'pending_payment' ? (
                          <motion.span
                            key="badge-pending"
                            initial={powerSavingMode ? false : { opacity: 0, scale: 0.85 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                            transition={{ duration: 0.16, ease: APPLE_EASE }}
                            className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-bold"
                          >
                            {order.isDemoOrder
                              ? isEn ? 'Demo pending' : '待确认演示'
                              : isEn ? 'Unpaid' : '待支付'}
                          </motion.span>
                        ) : isNewlyActivated ? (
                          <motion.span
                            key="badge-issued"
                            initial={powerSavingMode ? false : { opacity: 0, scale: 0.78, y: 3 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                            transition={
                              powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[11px] font-bold shadow-xs"
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>{isEn
                              ? isDemoOrder ? 'Demo pass preview' : 'Pass Issued'
                              : isDemoOrder ? '演示凭证样式 · 不可核销' : '凭证已签发'}</span>
                          </motion.span>
                        ) : order.status === 'refunding' ? (
                          <motion.span
                            key="badge-refunding"
                            initial={false}
                            animate={{ opacity: 1 }}
                            className="px-2 py-0.5 rounded bg-rose-500/85 text-white text-[11px] font-bold"
                          >
                            {isEn
                              ? isDemoOrder ? 'Demo after-sales' : 'Refunding'
                              : isDemoOrder ? '售后演示中' : '售后中'}
                          </motion.span>
                        ) : order.status === 'refunded' ? (
                          <motion.span
                            key="badge-refunded"
                            initial={false}
                            animate={{ opacity: 1 }}
                            className="px-2 py-0.5 rounded bg-black/45 text-[11px] font-bold"
                          >
                            {isEn
                              ? isDemoOrder ? 'Demo ended' : 'Refunded'
                              : isDemoOrder ? '演示流程已结束' : '已退款'}
                          </motion.span>
                        ) : isCancelled ? (
                          <motion.span
                            key="badge-cancelled"
                            initial={false}
                            animate={{ opacity: 1 }}
                            className="px-2 py-0.5 rounded bg-black/35 text-[11px] font-bold"
                          >
                            {isEn
                              ? isDemoOrder ? 'Demo ended' : 'Expired'
                              : isDemoOrder ? '演示流程已结束' : '已失效'}
                          </motion.span>
                        ) : isCompleted ? (
                          <motion.span
                            key="badge-completed"
                            initial={false}
                            animate={{ opacity: 1 }}
                            className="px-2 py-0.5 rounded bg-emerald-500/80 text-[11px] font-bold"
                          >
                            {isDemoOrder
                              ? isEn ? 'Demo steps marked' : '演示节点已标记'
                              : isEn ? 'Completed' : '已完成'}
                          </motion.span>
                        ) : null}
                      </AnimatePresence>
                    </span>
                    <span className="tabular-nums opacity-90 text-[11px] shrink-0">
                      {order.id}
                    </span>
                  </div>

                  <div className="mt-2 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {(() => {
                        const matchedPkg = packageById.get(order.packageId);
                        if (matchedPkg && onSelectPackage) {
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectPackage(matchedPkg, order.checkInDate, order)
                              }
                              aria-label={
                                isEn
                                  ? `View package details for ${translatePackageTitle(order.packageTitle, locale)}`
                                  : `查看「${order.packageTitle}」原套餐详情`
                              }
                              className="group inline-flex items-center gap-1 max-w-full text-left cursor-pointer rounded-lg -mx-1 px-1 py-0.5 hover:bg-white/10 active:bg-white/15 transition-colors focus-visible:outline-2 focus-visible:outline-white"
                            >
                              <h2 className="font-editorial text-xl font-bold leading-snug">
                                {translatePackageTitle(order.packageTitle, locale)}
                              </h2>
                              <ChevronRight className="w-4 h-4 text-white/80 shrink-0 transition-transform group-hover:translate-x-0.5" />
                            </button>
                          );
                        }
                        return (
                          <h2 className="font-editorial text-xl font-bold leading-snug">
                            {translatePackageTitle(order.packageTitle, locale)}
                          </h2>
                        );
                      })()}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/90 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{order.checkInDate}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            {translateGuests(order.guests, locale)}
                            {order.travelers && order.travelers.length > 0
                              ? ` · ${order.travelers.map((t) => t.name).join('、')}`
                              : ''}
                          </span>
                        </span>
                        <span className="tabular-nums">
                          {isEn
                            ? `${isDemoOrder ? 'Demo progress' : 'Verified'} ${verifiedCount}/${order.steps.length}`
                            : `${isDemoOrder ? '演示进度' : '已核销'} ${verifiedCount}/${order.steps.length}`}
                        </span>
                      </div>
                    </div>

                    {/* 卡片右上角 D3 极简行程路径缩略图 */}
                    <OrderRouteMinimap
                      steps={order.steps}
                      isCancelled={isCancelled}
                      locale={locale}
                      powerSavingMode={powerSavingMode}
                      onClick={() => {
                        const targetStep =
                          order.steps.find((s) => !s.verified) ?? order.steps[0];
                        if (targetStep) {
                          setMapTarget({
                            order,
                            stepId: targetStep.id,
                            initialTab: 'map',
                          });
                        }
                      }}
                    />
                  </div>

                  <div className="relative z-10 mt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <AnimatePresence mode="wait" initial={false}>
                        {isPendingPayment && onOpenPayModal ? (
                          <motion.button
                            key="cta-pay"
                            type="button"
                            initial={powerSavingMode ? false : { opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.16, ease: APPLE_EASE }}
                            onClick={() => onOpenPayModal(order)}
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold shadow-xs cursor-pointer min-h-[42px] hover:bg-amber-200 transition-colors"
                          >
                            <CreditCard className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">
                              {isDemoOrder
                                ? isEn
                                  ? `Continue demo · ¥${order.totalPrice.toLocaleString()}`
                                  : `继续演示 · ¥${order.totalPrice.toLocaleString()}`
                                : isEn
                                ? `Pay ¥${order.totalPrice.toLocaleString()}`
                                : `立即支付 ¥${order.totalPrice.toLocaleString()}`}
                            </span>
                          </motion.button>
                        ) : isRefunding && onOpenRefundModal ? (
                          <motion.button
                            key="cta-refund"
                            type="button"
                            initial={false}
                            animate={{ opacity: 1 }}
                            onClick={() => onOpenRefundModal(order)}
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-rose-700 text-xs font-bold shadow-xs cursor-pointer min-h-[42px] hover:bg-white/95 transition-colors"
                          >
                            <Scale className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">
                              {isEn
                                ? isDemoOrder ? 'Demo Progress' : 'Refund Tracker'
                                : isDemoOrder ? '演示售后进度' : '退款进度 / 撤回'}
                            </span>
                          </motion.button>
                        ) : order.status === 'refunded' && onOpenRefundModal ? (
                          <motion.button
                            key="cta-refunded"
                            type="button"
                            initial={false}
                            animate={{ opacity: 1 }}
                            onClick={() => onOpenRefundModal(order)}
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/90 text-slate-800 text-xs font-bold shadow-xs cursor-pointer min-h-[42px] hover:bg-white transition-colors"
                          >
                            <Scale className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">
                              {isEn
                                ? isDemoOrder ? 'Demo Record' : 'Refund Receipt'
                                : isDemoOrder ? '查看演示记录' : '退款明细'}
                            </span>
                          </motion.button>
                        ) : isCancelled ? (
                          <motion.span
                            key="cta-voided"
                            initial={false}
                            animate={{ opacity: 1 }}
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-black/25 text-white/90 text-xs font-bold min-h-[42px]"
                          >
                            <Lock className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">
                              {isEn
                                ? isDemoOrder ? 'Demo pass void · closed' : 'Voided · Closed'
                                : isDemoOrder ? '演示凭证已作废' : '凭证已作废'}
                            </span>
                          </motion.span>
                        ) : (
                          <motion.button
                            key="cta-qr"
                            type="button"
                            initial={
                              isNewlyActivated && !powerSavingMode
                                ? { opacity: 0, scale: 0.84, y: 4 }
                                : false
                            }
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                            transition={
                              powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
                            }
                            onClick={() => onOpenQrModal(order)}
                            className={`shrink-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-[var(--pri-d)] text-xs font-bold shadow-xs cursor-pointer min-h-[42px] hover:bg-white/95 transition-colors ${
                              isNewlyActivated ? 'ring-2 ring-emerald-300/90' : ''
                            }`}
                          >
                            <QrCode className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">
                              {isEn
                                ? isDemoOrder ? 'View demo pass' : 'Unified QR'
                                : isDemoOrder ? '查看演示码样式' : '出示核销码'}
                            </span>
                          </motion.button>
                        )}
                      </AnimatePresence>

                      {!isCancelled && (
                        <button
                          type="button"
                          onClick={() => openInviteModal(order)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/20 hover:bg-white/28 text-white text-[11px] font-bold cursor-pointer min-h-[42px] shrink-0 transition-colors"
                        >
                          <UserPlus className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Invite' : '邀同伴'}</span>
                        </button>
                      )}

                      {aiFeaturesEnabled &&
                        !isCancelled &&
                        !isPendingPayment &&
                        !isRefunding &&
                        !isCompleted &&
                        order.steps.some((s) => !s.verified) && (
                          <button
                            type="button"
                            disabled={reorgLoadingId === order.id}
                            onClick={() => void handleReorganizeOrder(order)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-400/95 hover:bg-amber-300 text-slate-950 text-[11px] font-bold cursor-pointer min-h-[42px] disabled:opacity-60 shadow-xs shrink-0 transition-colors"
                          >
                            {reorgLoadingId === order.id ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            ) : (
                              <Wand2 className="w-4 h-4 shrink-0" />
                            )}
                            <span>{isEn ? 'AI Reorg' : 'AI 重组'}</span>
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => setToolboxOrder(order)}
                        aria-haspopup="dialog"
                        aria-expanded={toolboxOrder?.id === order.id}
                        aria-label={isEn ? 'Open more order actions' : '打开更多工具菜单'}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/20 hover:bg-white/28 text-white text-[11px] font-bold cursor-pointer min-h-[42px] shrink-0 transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'More' : '更多'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* PENDING <-> ACTIVE 凭证生成与解锁状态可视化面板 */}
                  <AnimatePresence mode="wait" initial={false}>
                    {isPendingPayment ? (
                      <motion.div
                        key={`voucher-pending-${order.id}`}
                        initial={powerSavingMode ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          powerSavingMode
                            ? { opacity: 0 }
                            : { opacity: 0, y: -4, transition: { duration: 0.16, ease: APPLE_EASE } }
                        }
                        transition={{ duration: 0.2, ease: APPLE_EASE }}
                        className="rounded-2xl bg-amber-50/85 dark:bg-amber-950/30 px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                            <Lock className="w-4 h-4 shrink-0" />
                            <span>
                              {order.isDemoOrder
                                ? isEn ? 'Demo pass preview · no real voucher issued' : '演示凭证预览 · 不会签发真实凭证'
                                : isEn
                                ? 'Vouchers Locked · Complete Payment to Mint'
                                : '凭证待签发 · 完成支付后立即解锁'}
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-800/85 dark:text-amber-300/85 tabular-nums truncate">
                            {order.isDemoOrder
                              ? isEn ? 'No real inventory is held or merchant voucher issued' : '不占用真实库存，也不会签发商家核销凭证'
                              : isEn
                              ? `Will generate 1 Unified QR + ${order.steps.length} merchant sub-vouchers`
                              : `付款后将生成 1 枚统一通码 + ${order.steps.length} 张商户核销子券`}
                          </div>
                        </div>
                        {onOpenPayModal && (
                          <button
                            type="button"
                            onClick={() => onOpenPayModal(order)}
                            className="shrink-0 px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                          >
                            {order.isDemoOrder
                              ? isEn ? 'View Demo' : '继续演示'
                              : isEn ? 'Unlock' : '去解锁'}
                          </button>
                        )}
                      </motion.div>
                    ) : isNewlyActivated ? (
                      <motion.div
                        key={`voucher-issued-${order.id}`}
                        initial={
                          powerSavingMode
                            ? { opacity: 0.85 }
                            : { opacity: 0, height: 0, y: -6 }
                        }
                        animate={
                          powerSavingMode
                            ? { opacity: 1 }
                            : {
                                opacity: 1,
                                height: 'auto',
                                y: 0,
                                transition: {
                                  height: { duration: 0.28, ease: APPLE_EASE },
                                  opacity: { duration: 0.22, delay: 0.04, ease: APPLE_EASE },
                                  y: { duration: 0.24, ease: APPLE_EASE },
                                },
                              }
                        }
                        exit={
                          powerSavingMode
                            ? { opacity: 0, transition: { duration: 0.12 } }
                            : {
                                opacity: 0,
                                height: 0,
                                transition: {
                                  height: { duration: 0.22, ease: APPLE_EASE },
                                  opacity: { duration: 0.14, ease: APPLE_EASE },
                                },
                              }
                        }
                        className="overflow-hidden"
                      >
                        <div className="rounded-2xl bg-gradient-to-br from-emerald-50/95 via-[var(--pri-xl)]/75 to-[var(--card)] dark:from-emerald-950/45 dark:via-teal-950/35 dark:to-[var(--card)] border border-emerald-300/80 dark:border-emerald-700/55 p-3 space-y-2.5 shadow-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AnimatedVerifyIcon verified sizeClass="w-4 h-4 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-[11.5px] font-extrabold text-emerald-900 dark:text-emerald-200 truncate">
                                  {isEn
                                    ? isDemoOrder ? 'Demo complete · no real payment or passes' : 'Payment Confirmed · Vouchers Issued'
                                    : isDemoOrder ? '演示流程已完成 · 未发生支付或签发真实凭证' : '付款已确认 · 核销凭证已签发生效'}
                                </div>
                                <div className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80 truncate tabular-nums">
                                  {isEn
                                    ? isDemoOrder ? 'Sample code only · cannot be used for verification' : `Unified QR minted → ${order.steps.length} merchant sub-vouchers active`
                                    : isDemoOrder ? '仅供样式预览 · 不可用于实际核销' : `已生成统一通行码 → 同步下发 ${order.steps.length} 项商户子券`}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => dismissOrderActivationHighlight(order.id)}
                              aria-label={isEn
                                ? isDemoOrder ? 'Dismiss demo notice' : 'Dismiss notice'
                                : isDemoOrder ? '收起演示提示' : '收起签发提示'}
                              className="w-6 h-6 rounded-full bg-white/75 dark:bg-black/25 flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* 统一通码签发条 */}
                          <motion.div
                            initial={powerSavingMode ? false : { opacity: 0, scale: 0.94 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={
                              powerSavingMode
                                ? { duration: 0.1 }
                                : { ...APPLE_SPRING_SNAPPY, delay: 0.08 }
                            }
                            className="rounded-xl bg-[var(--card)] px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
                                <QrCode className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-[11px] font-semibold text-[var(--tx3)]">
                                  {isEn
                                    ? isDemoOrder ? 'Demo unified pass preview' : 'Unified QR Pass'
                                    : isDemoOrder ? '演示统一码样式' : '全包统一核销码'}
                                </div>
                                <div className="text-xs font-bold font-mono text-[var(--tx)] tracking-wide truncate tabular-nums">
                                  {order.qrPassCode}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenQrModal(order)}
                              className="px-3 py-1.5 rounded-full bg-[var(--pri-d)] text-white text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              {isEn
                                ? isDemoOrder ? 'View demo' : 'Show QR'
                                : isDemoOrder ? '查看演示码' : '出示核销'}
                            </button>
                          </motion.div>

                          {/* 商户子券阶梯生成序列 */}
                          <div className="flex flex-wrap gap-2">
                            {order.steps.map((st, idx) => (
                              <motion.span
                                key={st.id}
                                initial={
                                  powerSavingMode
                                    ? false
                                    : { opacity: 0, y: 5, scale: 0.9 }
                                }
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={
                                  powerSavingMode
                                    ? { duration: 0.1 }
                                    : {
                                        duration: 0.22,
                                        delay: Math.min(0.14 + idx * 0.06, 0.44),
                                        ease: APPLE_EASE,
                                      }
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--card)] text-[11px] font-semibold text-[var(--tx)] tabular-nums"
                              >
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-mono text-[var(--pri-d)] dark:text-[var(--pri)]">
                                  {isDemoOrder ? `演示码 ${st.code}` : st.code}
                                </span>
                                <span className="text-[var(--tx3)] truncate max-w-[92px]">
                                  {translateMerchant(st.merchant, locale)}
                                </span>
                              </motion.span>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                  {/* Gemini 提炼的行程快照核心标签 */}
                  {snapshotTagsByOrder[order.id] &&
                    snapshotTagsByOrder[order.id].length > 0 && (
                      <div className="rounded-2xl bg-[var(--pri-xl)] p-3 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-[var(--pri-d)] mr-1">
                          行程快照
                        </span>
                        {snapshotTagsByOrder[order.id].map((tg) => (
                          <span
                            key={tg}
                            className="px-2.5 py-0.5 rounded-full bg-[var(--card)] text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]"
                          >
                            {tg}
                          </span>
                        ))}
                      </div>
                    )}

                  {/* AI 行程智能重组建议结果预览与应用 */}
                  {reorgResultByOrder[order.id] && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-950">
                            <Wand2 className="w-3.5 h-3.5 text-amber-700" />
                            <span>AI 行程智能重组方案</span>
                          </div>
                          <div className="text-[11px] font-bold text-amber-800">
                            {reorgResultByOrder[order.id].timeSavedNote}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setReorgResultByOrder((prev) => {
                              const next = { ...prev };
                              delete next[order.id];
                              return next;
                            })
                          }
                          aria-label="收起重组建议"
                          className="w-6 h-6 rounded-full bg-white/80 flex items-center justify-center text-amber-900 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-[11px] text-amber-950/90 leading-relaxed">
                        {reorgResultByOrder[order.id].efficiencyReason}
                      </p>

                      <div className="space-y-1">
                        {reorgResultByOrder[order.id].reorderedStepIds.map(
                          (sid, idx) => {
                            const st = order.steps.find((s) => s.id === sid);
                            const note = reorgResultByOrder[
                              order.id
                            ].stepNotesById.find((n) => n.stepId === sid);
                            if (!st) return null;
                            const isSkipped =
                              reorgResultByOrder[
                                order.id
                              ].skippedStepIds.includes(sid);
                            return (
                              <div
                                key={sid}
                                className={`rounded-xl px-2.5 py-1.5 text-[10.5px] flex items-center justify-between gap-2 ${
                                  isSkipped
                                    ? 'bg-white/50 text-amber-800 line-through'
                                    : 'bg-white text-[var(--tx)]'
                                }`}
                              >
                                <span className="truncate font-bold">
                                  {idx + 1}. {st.title}
                                  {note?.rationale ? `（${note.rationale}）` : ''}
                                </span>
                                <span className="tabular-nums font-extrabold text-[var(--pri-d)] shrink-0">
                                  {note?.suggestedTime || st.time}
                                </span>
                              </div>
                            );
                          }
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => applyReorganizedOrder(order)}
                          className="px-4 py-2 rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold cursor-pointer min-h-[36px]"
                        >
                          应用重组顺序
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 次要细节与核销列表：通过 React.Suspense + 懒加载渐进水合，避免阻塞首屏仪表盘动画与视口渲染 */}
                  <DeferredOrderCardBody
                    eager={
                      orderIndex === 0 ||
                      isFocused ||
                      isNewlyActivated ||
                      Boolean(activeFilterRange)
                    }
                    order={order}
                    locale={locale}
                    isOnline={isOnline}
                    powerSavingMode={powerSavingMode}
                    aiFeaturesEnabled={aiFeaturesEnabled}
                    isCancelled={isCancelled}
                    isNewlyActivated={isNewlyActivated}
                    isVerificationComplete={isVerificationComplete}
                    isCompactCard={isCompactCard}
                    heightTransitionClass={heightTransitionClass}
                    todayYmd={todayYmd}
                    nowMs={now.getTime()}
                    activeFilterRange={activeFilterRange}
                    onClearDateFilter={() => setDateRange(null)}
                    activeInsightTab={activeInsightTab}
                    onChangeInsightTab={(tab) =>
                      setInsightTabByOrder((prev) => ({
                        ...prev,
                        [order.id]: tab,
                      }))
                    }
                    conflictMap={conflictMap}
                    highlightedStepId={highlightedStepId}
                    commuteEstimates={commuteEstimates}
                    confirmCancelId={confirmCancelId}
                    onSetConfirmCancelId={setConfirmCancelId}
                    onToggleCardDetailMode={() => toggleCardDetailMode(order.id)}
                    onToggleStepVerified={handleToggleStepVerifiedWithCelebration}
                    onOpenStepWorkspace={(stepId, focusSection) =>
                      setStepWorkspaceTarget({
                        orderId: order.id,
                        stepId,
                        focusSection,
                      })
                    }
                    onOpenReschedule={(step) => openRescheduleFor(order, step)}
                    onJumpToStep={jumpToStepRow}
                    onOpenAiOptimize={(step) =>
                      setAiOptimizeTarget({ order, step })
                    }
                    onOpenReviewModal={() => openReviewModal(order)}
                    onCancelOrder={() => {
                      onCancelOrder(order.id);
                      setConfirmCancelId(null);
                    }}
                    onOpenPayModal={
                      onOpenPayModal ? () => onOpenPayModal(order) : undefined
                    }
                    onOpenRefundModal={
                      onOpenRefundModal
                        ? () => onOpenRefundModal(order)
                        : undefined
                    }
                    onOpenInvoiceModal={
                      onOpenInvoiceModal
                        ? () => onOpenInvoiceModal(order)
                        : undefined
                    }
                    onAddOrderPhoto={onAddOrderPhoto}
                    onUpdateOrderPhoto={onUpdateOrderPhoto}
                    onDeleteOrderPhoto={onDeleteOrderPhoto}
                    onOpenWeatherAdvice={
                      !isCancelled && !isCompleted
                        ? (alert) => setWeatherAdviceTarget({ order, alert })
                        : undefined
                    }
                    onNotify={onNotify}
                  />
                </div>
              </section>
              </motion.div>
                      </motion.div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* 无订单或订单全部完成时：卡片列表区域下方「探索新旅程」与「灵感」转化引导 */}
      {shouldShowExploreNextCta && (
        <motion.section
          initial={powerSavingMode ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: APPLE_EASE }}
          aria-label={isEn ? 'Explore Next Journey' : '探索新旅程引导'}
          className="rounded-3xl border border-[var(--line)] bg-gradient-to-br from-[var(--card)] via-[var(--card)] to-[var(--pri-xl)]/70 dark:to-teal-950/35 p-5 shadow-xs space-y-3.5"
        >
          <div className="space-y-1 text-center">
            <div className="text-sm font-extrabold text-[var(--tx)]">
              {scopedBookings.length === 0
                ? isEn
                  ? 'Start Your Next Escape'
                  : '准备开启一段新旅程'
                : isEn
                ? 'All Trips Completed!'
                : '当前行程已全部圆满完成'}
            </div>
            <p className="text-xs text-[var(--tx2)] leading-relaxed">
              {scopedBookings.length === 0
                ? isEn
                  ? 'Browse curated all-inclusive stays in Discover, or spark ideas from guest travelogues.'
                  : '前往「发现」精选目的地套餐，或去「灵感」看看旅友们的真实度假指南。'
                : isEn
                ? 'Ready for your next getaway? Discover new resorts or explore traveler stories for inspiration.'
                : '休息整顿好心情，去「发现」挑选下一站目的地，或在「灵感」探索更多小众玩法。'}
            </p>
          </div>

          <div className="space-y-2.5">
            <motion.button
              type="button"
              whileTap={powerSavingMode ? undefined : { scale: 0.98 }}
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                onBackToDiscover();
              }}
              className="w-full min-h-[50px] py-3.5 px-5 rounded-2xl text-sm font-extrabold text-white shadow-md hover:brightness-105 cursor-pointer flex items-center justify-center gap-2 transition-all"
              style={{
                background:
                  'linear-gradient(135deg, var(--pri-d), var(--pri))',
              }}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Explore New Journey' : '探索新旅程'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </motion.button>

            {onGoToInspiration && (
              <motion.button
                type="button"
                whileTap={powerSavingMode ? undefined : { scale: 0.98 }}
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onGoToInspiration();
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/55 border border-[var(--line)] text-xs font-extrabold text-[var(--tx)] cursor-pointer flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[var(--acc-d)] dark:text-[var(--acc)] shrink-0" />
                <span>
                  {isEn ? 'Browse Inspiration Feed' : '前往「灵感」寻找出行灵感'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--tx3)] shrink-0" />
              </motion.button>
            )}
          </div>
        </motion.section>
      )}

      {/* 行程操作弹窗组（快速调期 / 完成评价 / 同伴协同邀请 / 行程工具箱） */}
      <ItineraryActionModals
        locale={locale}
        todayYmd={todayYmd}
        powerSavingMode={powerSavingMode}
        aiFeaturesEnabled={aiFeaturesEnabled}
        rescheduleTarget={rescheduleTarget}
        draftDate={draftDate}
        draftTime={draftTime}
        quickPresets={quickPresets}
        onChangeDraftDate={setDraftDate}
        onChangeDraftTime={setDraftTime}
        onCloseReschedule={() => setRescheduleTarget(null)}
        onRescheduleStep={onRescheduleStep}
        reviewTarget={reviewTarget}
        draftRating={draftRating}
        draftComment={draftComment}
        draftTags={draftTags}
        reviewError={reviewError}
        onChangeDraftRating={setDraftRating}
        onChangeDraftComment={setDraftComment}
        onToggleDraftTag={toggleDraftTag}
        onSetReviewError={setReviewError}
        onCloseReview={() => setReviewTarget(null)}
        onSubmitReview={onSubmitReview}
        inviteModalData={inviteModalData}
        onSetInviteModalData={setInviteModalData}
        onCreateCollabInvite={onCreateCollabInvite}
        onPreviewCollabLink={onPreviewCollabLink}
        formatExpiryLabel={formatExpiryLabel}
        bookings={bookings}
        toolboxOrder={toolboxOrder}
        exportingOrderId={exportingOrderId}
        backingUpOrderId={backingUpOrderId}
        snapshotLoadingId={snapshotLoadingId}
        onCloseToolbox={() => setToolboxOrder(null)}
        onToolboxOpenConcierge={(targetOrder, stepId) =>
          setStepWorkspaceTarget({
            orderId: targetOrder.id,
            stepId,
            focusSection: 'concierge',
          })
        }
        onExportOrderPdf={handleExportOrderPdf}
        onAddToCalendar={handleAddToCalendar}
        onLocalBackup={handleLocalBackup}
        onOpenPosterOrder={setPosterOrderTarget}
        onFetchSnapshotTags={(targetOrder) =>
          void handleFetchSnapshotTags(targetOrder)
        }
        onArchiveCompletedOrder={onArchiveCompletedOrder}
        onOpenPayModal={onOpenPayModal}
        onOpenQrModal={onOpenQrModal}
        onOpenRefundModal={onOpenRefundModal}
        onDeleteOrder={onDeleteOrder}
        onNotify={onNotify}
      />
      {/* 模拟行程路线地图与优化路线导览模态框 */}
      <AnimatePresence>
        {mapTarget && (
          <Suspense fallback={null}>
            <LazyItineraryRouteMapModal
              key={`${mapTarget.order.id}-${mapTarget.stepId}-${mapTarget.initialTab ?? 'map'}`}
              order={mapTarget.order}
              initialStepId={mapTarget.stepId}
              initialTab={mapTarget.initialTab}
              isOnline={isOnline}
              appliedTheme={mapTarget.order.theme}
              onClose={() => setMapTarget(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>



      {/* AI 智能优化建议模态框 */}
      <AnimatePresence>
        {aiOptimizeTarget && (
          <Suspense fallback={null}>
            <LazyAiStepOptimizeModal
              key={`${aiOptimizeTarget.order.id}-${aiOptimizeTarget.step.id}`}
              order={aiOptimizeTarget.order}
              step={aiOptimizeTarget.step}
              appliedTheme={aiOptimizeTarget.order.theme}
              preferences={userPreferences}
              isOnline={isOnline}
              onApplySuggestedTime={onRescheduleStep}
              onNotify={onNotify}
              onClose={() => setAiOptimizeTarget(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* 实时严重天气预警 Gemini 行程调整建议弹窗 */}
      <AnimatePresence>
        {weatherAdviceTarget && (
          <Suspense fallback={null}>
            <LazyWeatherAdjustmentModal
              key={`${weatherAdviceTarget.order.id}-${weatherAdviceTarget.alert.id}`}
              order={weatherAdviceTarget.order}
              alert={weatherAdviceTarget.alert}
              isOnline={isOnline}
              powerSavingMode={powerSavingMode}
              locale={locale}
              onApplySuggestedTime={onRescheduleStep}
              onRequestRescheduleStep={(targetOrder, targetStep) =>
                openRescheduleFor(targetOrder, targetStep)
              }
              onRequestConcierge={(targetOrder, targetStep) => {
                setWeatherAdviceTarget(null);
                setStepWorkspaceTarget({
                  orderId: targetOrder.id,
                  stepId: targetStep.id,
                  focusSection: 'concierge',
                });
              }}
              onNotify={onNotify}
              onClose={() => setWeatherAdviceTarget(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* 分享订单海报模态框 */}
      <AnimatePresence>
        {posterOrderTarget && (
          <Suspense fallback={null}>
            <LazyOrderPosterModal
              key={posterOrderTarget.id}
              order={posterOrderTarget}
              appliedTheme={posterOrderTarget.theme}
              onNotify={onNotify}
              onClose={() => setPosterOrderTarget(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* 节点侧滑式『功能工作区』抽屉 */}
      <ItineraryStepDrawer
        workspaceContext={workspaceContext}
        locale={locale}
        isOnline={isOnline}
        powerSavingMode={powerSavingMode}
        aiFeaturesEnabled={aiFeaturesEnabled}
        workspaceCategory={workspaceCategory}
        onChangeCategory={setWorkspaceCategory}
        dispatchedConciergeKey={dispatchedConciergeKey}
        onSetDispatchedConciergeKey={setDispatchedConciergeKey}
        onClose={() => setStepWorkspaceTarget(null)}
        onOpenMap={(targetOrder, targetStepId) =>
          setMapTarget({
            order: targetOrder,
            stepId: targetStepId,
            initialTab: 'map',
          })
        }
        onCalculateCommute={handleCalculateCommute}
        onDismissCommute={dismissCommuteEstimate}
        onOpenReschedule={openRescheduleFor}
        onOpenAiOptimize={(targetOrder, targetStep) =>
          setAiOptimizeTarget({ order: targetOrder, step: targetStep })
        }
        onSwitchWorkspaceStep={(orderId, stepId, focusSection) =>
          setStepWorkspaceTarget({ orderId, stepId, focusSection })
        }
        onSelectPackage={onSelectPackage}
        onSaveStepMemo={onSaveStepMemo}
        onToggleStepVerified={handleToggleStepVerifiedWithCelebration}
        onOpenQrModal={onOpenQrModal}
        onDispatchButlerRequest={onDispatchButlerRequest}
        onOpenButlerModal={onOpenButlerModal}
        onNotify={onNotify}
      />

      {/* 选中日期多节点冲突时的简洁时间重排面板 */}
      <AnimatePresence>
        {timelineReorderDate && selectedRangeConflictReport.hasConflict && (
          <TimelineReorderModal
            report={selectedRangeConflictReport}
            initialDateYmd={timelineReorderDate}
            locale={locale}
            powerSavingMode={powerSavingMode}
            onClose={() => setTimelineReorderDate(null)}
            onApply={handleApplyTimelineReorder}
          />
        )}
      </AnimatePresence>

      {/* 行程冲突检查底部弹窗（支持单手快速定位与一键调整时间） */}
      <AnimatePresence>
        {conflictSheetOpen && conflicts.length > 0 && (
          <MotionSheet
            key="itinerary-conflict-sheet"
            onClose={dismissConflictSheet}
            ariaLabel={isEn ? 'Schedule Conflict Check' : '行程冲突检查'}
            powerSavingMode={powerSavingMode}
            sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[82vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
          >
            <div className="px-4 sm:px-6 pt-2 pb-3 border-b border-[var(--line2)] flex items-start justify-between gap-2 shrink-0">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-extrabold text-[var(--tx)]">
                      {isEn ? 'Schedule Conflict Check' : '行程冲突检查'}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/45 text-[10.5px] font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                      {isEn
                        ? `${conflicts.length} item(s)`
                        : `共 ${conflicts.length} 项待处理`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--tx2)] mt-0.5 leading-snug">
                    {isEn
                      ? 'Quickly locate affected orders or reschedule overlapping steps.'
                      : '可直接在下方一键定位对应订单，或快速微调预约时段。'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={dismissConflictSheet}
                aria-label={isEn ? 'Close conflict check' : '关闭冲突检查'}
                className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3.5 space-y-2.5">
              {conflicts.map((conflict) => (
                <div
                  key={`${conflict.orderId}:${conflict.stepId}`}
                  className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-700/45 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            conflict.kind === 'overdue'
                              ? 'bg-amber-200/80 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200'
                              : 'bg-orange-200/80 dark:bg-orange-900/60 text-orange-950 dark:text-orange-200'
                          }`}
                        >
                          {conflict.kind === 'overdue'
                            ? isEn
                              ? 'Past Due'
                              : '超时未核销'
                            : isEn
                            ? 'Time Overlap'
                            : '时段重叠'}
                        </span>
                        <span className="text-[10.5px] font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                          {conflict.scheduledDateYmd.slice(5)}{' '}
                          {conflict.scheduledTime}
                        </span>
                      </div>

                      <div className="text-xs font-extrabold text-[var(--tx)] leading-snug">
                        {translatePackageTitle(conflict.orderTitle, locale)} ·{' '}
                        {translateStepTitle(conflict.stepTitle, locale)}
                      </div>
                      <p className="text-[11px] font-medium text-amber-900/90 dark:text-amber-200/90 leading-snug">
                        {conflict.reason}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        dismissConflictSheet();
                        setDateRange(null);
                        window.setTimeout(() => {
                          const el = document.getElementById(
                            `order-card-${conflict.orderId}`
                          );
                          el?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                        }, 120);
                      }}
                      className="min-h-[40px] py-2 px-3 rounded-full text-[11px] font-bold bg-[var(--card)] border border-amber-300 dark:border-amber-700/60 text-amber-950 dark:text-amber-100 cursor-pointer inline-flex items-center justify-center gap-1 active:scale-[0.98] transition-transform"
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Locate Order' : '定位订单'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dismissConflictSheet();
                        openRescheduleFromConflict(conflict);
                      }}
                      className="min-h-[40px] py-2 px-3 rounded-full text-[11px] font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1 shadow-xs active:scale-[0.98] transition-transform"
                      style={{ backgroundColor: 'var(--pri-d)' }}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Reschedule' : '快速调整时间'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 sm:px-6 pt-2.5 pb-4 border-t border-[var(--line2)] bg-[var(--card)] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10.5px] text-[var(--tx3)]">
                {isEn
                  ? 'Tap "Conflicts" at top anytime to reopen'
                  : '关闭后可随时点击右上角「冲突检查」重新查看'}
              </span>
              <button
                type="button"
                onClick={dismissConflictSheet}
                className="min-h-[38px] px-4 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer shrink-0"
              >
                {isEn ? 'Dismiss' : '暂不提醒'}
              </button>
            </div>
          </MotionSheet>
        )}
      </AnimatePresence>
    </div>
  );
};
