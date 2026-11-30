/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  RefreshCw,
  Rocket,
  Sparkles,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { animate, AnimatePresence, motion, MotionConfig, type PanInfo, useMotionValue } from 'motion/react';
import type { AiDiscoveryPlanResponse } from './components/AiDiscoveryPlannerModal';
import { BookmarkFlyItem, BookmarkFlyOverlay } from './components/BookmarkFlyOverlay';
import {
  ButlerServiceModal,
  ButlerStatusPreviewBubble,
  ButlerStatusPreviewItem,
  resolveButlerStatusPreviewCandidates,
} from './components/ButlerServiceModal';
import {
  ButlerReactionFaceSvg,
  ButlerReactionOverlayParticles,
} from './components/ButlerReactionSvgLibrary';
import {
  BUTLER_REACTION_CONFIGS,
  ButlerReactionKind,
  getButlerReactionConfig,
} from './data/butlerReactionConfig';
import {
  ContentSkeleton,
  GlobalSkeletonOverlay,
  GlobalSkeletonVariant,
} from './components/ContentSkeleton';
import type { AppThemeSetting } from './components/ThemePreviewCarousel';
import { TopBar } from './components/TopBar';
import { MotionSheet } from './components/MotionPrimitives';

const AiDiscoveryPlannerModal = lazy(() =>
  import('./components/AiDiscoveryPlannerModal').then((m) => ({
    default: m.AiDiscoveryPlannerModal,
  }))
);
const CheckoutPayModal = lazy(() =>
  import('./components/CheckoutPayModal').then((m) => ({
    default: m.CheckoutPayModal,
  }))
);
const PaymentSuccessFlipModal = lazy(() =>
  import('./components/PaymentSuccessFlipModal').then((m) => ({
    default: m.PaymentSuccessFlipModal,
  }))
);
const InvoiceModal = lazy(() =>
  import('./components/InvoiceModal').then((m) => ({
    default: m.InvoiceModal,
  }))
);
const NotificationCenterModal = lazy(() =>
  import('./components/NotificationCenterModal').then((m) => ({
    default: m.NotificationCenterModal,
  }))
);
const PosterShareModal = lazy(() =>
  import('./components/PosterShareModal').then((m) => ({
    default: m.PosterShareModal,
  }))
);
const ProductDetailModal = lazy(() =>
  import('./components/ProductDetailModal').then((m) => ({
    default: m.ProductDetailModal,
  }))
);
const QrPassModal = lazy(() =>
  import('./components/QrPassModal').then((m) => ({
    default: m.QrPassModal,
  }))
);
const RefundModal = lazy(() =>
  import('./components/RefundModal').then((m) => ({
    default: m.RefundModal,
  }))
);
const SearchFilterModal = lazy(() =>
  import('./components/SearchFilterModal').then((m) => ({
    default: m.SearchFilterModal,
  }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({
    default: m.SettingsModal,
  }))
);
const StoryComposerModal = lazy(() =>
  import('./components/StoryModal').then((m) => ({
    default: m.StoryComposerModal,
  }))
);
const StoryDetailModal = lazy(() =>
  import('./components/StoryModal').then((m) => ({
    default: m.StoryDetailModal,
  }))
);
const TravelersModal = lazy(() =>
  import('./components/TravelersModal').then((m) => ({
    default: m.TravelersModal,
  }))
);
import {
  APPLE_EASE,
  APPLE_SPRING_BOUNCY,
  APPLE_SPRING_SNAPPY,
} from './utils/motionPrimitives';
import {
  applyRubberBandDrag,
  startBouncyThrowSimulation,
  triggerSquashImpulse,
} from './utils/bouncyPhysics';
import type { VacationPersonaResult } from './components/VacationPersonalityModule';
import { AiProductPosterSpec } from './utils/posterEngine';
import {
  detectStatutoryHoliday,
  detectUpcomingStatutoryHoliday,
} from './utils/holidayAtmosphere';
import {
  calculateOrderRefundQuote,
  CheckoutPricingResult,
  INITIAL_POINTS_BALANCE,
} from './utils/priceEngine';
import {
  getInitialItineraryLocale,
  ItineraryLocale,
  saveItineraryLocale,
} from './utils/itineraryI18n';
import {
  getPackageMetrics,
  loadClickBoosts,
  recordPackageClickBoost,
} from './utils/productMetrics';
import {
  findOptimalRescheduleWindow,
  OptimalReschedulePlan,
} from './utils/rescheduleOptimizer';
import {
  buildSmartButlerReply,
  BUTLER_STATUS_META,
  loadInitialButlerRequests,
  resolveButlerForContext,
  saveButlerRequests,
} from './data/butlerData';
import {
  CLAIMABLE_PROMO_CATALOG,
  getCouponExpiryInfo,
  loadInitialCoupons,
  saveCoupons,
} from './data/couponsData';
import {
  getOrderInvoiceableInfo,
  loadInitialInvoiceTitles,
  loadInitialNotifications,
  loadInitialTravelers,
  saveInvoiceTitles,
  saveNotifications,
  saveTravelers,
} from './data/w2AccountData';
import {
  PackageReviewItem,
  syncBookingsReviewsSnapshot,
  syncCloudPackageReviewsSnapshot,
} from './data/packageReviewsData';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGooglePopup,
  signOutUser,
} from './firebase';
import {
  ensureCloudUserDocuments,
  publishPublicPackageReviewToCloud,
  subscribePublicPackageReviews,
  subscribeUserAccountSnapshots,
  syncBookingsDeltaToCloud,
  syncButlerRequestsDeltaToCloud,
  syncInvoiceTitlesDeltaToCloud,
  syncPrivatePersonaToCloud,
  syncTravelersDeltaToCloud,
  syncUserProfileToCloud,
} from './utils/firestoreSync';
import {
  INITIAL_BOOKINGS,
  INITIAL_STORIES,
  PACKAGES,
  SCENES,
  THEME_LIBRARY,
} from './data/resortData';
import {
  AppNotification,
  BookingOrder,
  BookingReview,
  ButlerRequestStatus,
  ButlerServiceCategory,
  ButlerServiceRequest,
  CollabInviteSession,
  CollabVerifyToast,
  CouponItem,
  GuestStory,
  InvoiceTitle,
  ItineraryStep,
  OrderInvoiceRecord,
  OrderMemoryPhoto,
  OrderRefundRecord,
  OrderTravelerSnapshot,
  PackageItem,
  PaymentMethod,
  SceneId,
  StepPersonalMemo,
  TabId,
  ThemeKey,
  TravelerProfile,
} from './types/resort';
import {
  appendBrowsingHistory,
  BrowsingHistoryEntry,
  loadBrowsingHistory,
  recordBrowsingDwellTime,
} from './utils/browsingHistory';
import { fetchButlerServiceAdvisory } from './utils/butlerAiEngine';
import {
  BookingConflictReport,
  checkBookingConflicts,
} from './utils/bookingConflicts';
import {
  getSoundMuted,
  playRocketIgnitionChargeSound,
  playRocketLaunchSound,
  setSoundMuted,
  triggerHapticFeedback,
} from './utils/haptics';
import { BookingOrderLifecycle } from './utils/bookingOrderLifecycle';
import { isOrderCompleted } from './utils/itineraryHelpers';
import {
  fetchDestinationForecast,
  weatherForecastCache,
} from './utils/weatherForecast';
import { isStaticDemo } from './utils/staticDemo';

const DiscoverView = lazy(() =>
  import('./components/DiscoverView').then((m) => ({ default: m.DiscoverView }))
);
const InspirationView = lazy(() =>
  import('./components/InspirationView').then((m) => ({ default: m.InspirationView }))
);
const ItineraryView = lazy(() =>
  import('./components/ItineraryView').then((m) => ({ default: m.ItineraryView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);

const BOOKINGS_STORAGE_KEY = 'yunqi_collab_bookings_v1';
const COLLAB_CHANNEL_NAME = 'yunqi-itinerary-collab';
const COLLAB_COMPANION_NAME_SESSION_KEY = 'yunqi_collab_companion_name_v1';
const COLLAB_LAST_VERIFY_STORAGE_KEY = 'yunqi_collab_last_verify_v1';
const POWER_SAVING_STORAGE_KEY = 'yunqi_power_saving_v1';
const DARK_MODE_PREF_STORAGE_KEY = 'yunqi_dark_mode_pref_v1';
const APP_THEME_STORAGE_KEY = 'yunqi_app_theme_v1';
const AUTO_SCROLL_STORAGE_KEY = 'yunqi_auto_scroll_v1';
const AI_FEATURES_STORAGE_KEY = 'yunqi_ai_features_v1';
const PERSONA_STORAGE_KEY = 'yunqi_vacation_persona_v1';
const POINTS_BALANCE_STORAGE_KEY = 'yunqi_points_balance_v1';
const BUTLER_EDGE_DOCKED_STORAGE_KEY = 'yunqi_butler_edge_docked_v1';
const BUTLER_FLOATING_POS_STORAGE_KEY = 'yunqi_butler_floating_pos_v1';
const BUTLER_IDLE_STANDBY_MS = 10 * 60 * 1000;

interface ButlerFloatingPos {
  side: 'left' | 'right';
  yRatio: number;
}

function loadInitialButlerPos(): ButlerFloatingPos {
  if (typeof window === 'undefined') return { side: 'right', yRatio: 0.92 };
  try {
    const raw = window.localStorage.getItem(BUTLER_FLOATING_POS_STORAGE_KEY);
    if (!raw) return { side: 'right', yRatio: 0.92 };
    const parsed = JSON.parse(raw) as Partial<ButlerFloatingPos>;
    const side = parsed.side === 'left' ? 'left' : 'right';
    const yRatio =
      typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
        ? Math.max(0, Math.min(1, parsed.yRatio))
        : 0.92;
    return { side, yRatio };
  } catch {
    return { side: 'right', yRatio: 0.92 };
  }
}

interface ButlerContainerBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
}

function getButlerViewportWidth() {
  if (typeof document !== 'undefined' && document.documentElement?.clientWidth) {
    return document.documentElement.clientWidth;
  }
  return typeof window !== 'undefined' ? window.innerWidth : 390;
}

function getButlerParentBounds(
  containerEl?: HTMLElement | null
): ButlerContainerBounds {
  const vw = getButlerViewportWidth();
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
  const rect = containerEl?.getBoundingClientRect();
  if (!rect || rect.width <= 0) {
    return { left: 0, right: vw, top: 0, bottom: vh, width: vw };
  }
  const left = Math.max(0, Math.round(rect.left));
  const right = Math.min(vw, Math.round(rect.right));
  const safeRight = right > left + 120 ? right : vw;
  const top = Math.max(0, Math.round(rect.top));
  const bottom = Math.min(vh, Math.round(rect.bottom));
  return {
    left,
    right: safeRight,
    top,
    bottom: bottom > top + 180 ? bottom : vh,
    width: safeRight - left,
  };
}

function getButlerVerticalBounds(
  hasBottomProgressBar = false,
  containerEl?: HTMLElement | null
) {
  if (typeof window === 'undefined') return { minY: 72, maxY: 640 };
  const parent = getButlerParentBounds(containerEl);
  const minY = Math.max(72, parent.top + 12);
  const bottomClearance = hasBottomProgressBar ? 196 : 124;
  const maxY = Math.max(minY, parent.bottom - bottomClearance);
  return { minY, maxY };
}

function computeButlerSnappedCoords(
  side: 'left' | 'right',
  yRatio: number,
  docked: boolean,
  hasBottomProgressBar = false,
  containerEl?: HTMLElement | null
) {
  if (typeof window === 'undefined') return { x: 320, y: 560 };
  const parent = getButlerParentBounds(containerEl);
  const { minY, maxY } = getButlerVerticalBounds(
    hasBottomProgressBar,
    containerEl
  );
  const clampedRatio = Math.max(0, Math.min(1, yRatio));
  const y = Math.round(minY + clampedRatio * (maxY - minY));
  if (docked) {
    const dockWidth = 44;
    return {
      x:
        side === 'left'
          ? parent.left
          : Math.max(parent.left, parent.right - dockWidth),
      y,
    };
  }
  const inset = 16;
  const orbWidth = 48;
  return {
    x:
      side === 'left'
        ? parent.left + inset
        : Math.max(parent.left + inset, parent.right - orbWidth - inset),
    y,
  };
}

function loadInitialPointsBalance(): number {
  if (typeof window === 'undefined') return INITIAL_POINTS_BALANCE;
  try {
    const raw = window.localStorage.getItem(POINTS_BALANCE_STORAGE_KEY);
    if (!raw) return INITIAL_POINTS_BALANCE;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : INITIAL_POINTS_BALANCE;
  } catch {
    return INITIAL_POINTS_BALANCE;
  }
}

function loadInitialPersonaState(): VacationPersonaResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VacationPersonaResult;
    return parsed?.personaName ? parsed : null;
  } catch {
    return null;
  }
}

const REVIEW_REWARDED_PKGS_STORAGE_KEY = 'yunqi_review_rewarded_pkgs_v1';

function loadInitialRewardedReviewPackages(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REVIEW_REWARDED_PKGS_STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list)
      ? list.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function loadInitialBookings(): BookingOrder[] {
  if (typeof window === 'undefined') {
    return INITIAL_BOOKINGS.map((o) => BookingOrderLifecycle.normalize(o));
  }
  try {
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) {
      return INITIAL_BOOKINGS.map((o) => BookingOrderLifecycle.normalize(o));
    }
    const parsed = JSON.parse(raw) as BookingOrder[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_BOOKINGS.map((o) => BookingOrderLifecycle.normalize(o));
    }
    // 确保预置示例订单存在（保留本地协同变更优先）并统一同步显式生命周期状态机
    const existingIds = new Set(parsed.map((o) => o.id));
    const missingDefaults = INITIAL_BOOKINGS.filter((o) => !existingIds.has(o.id));
    return [...parsed, ...missingDefaults].map((o) =>
      BookingOrderLifecycle.normalize(o)
    );
  } catch {
    return INITIAL_BOOKINGS.map((o) => BookingOrderLifecycle.normalize(o));
  }
}

const TAB_ORDER: TabId[] = ['discover', 'inspiration', 'itinerary', 'profile'];

function TabViewLoadingFallback({ activeTab }: { activeTab: TabId }) {
  const [timedOutTab, setTimedOutTab] = useState<TabId | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setTimedOutTab(activeTab), 8_000);
    return () => window.clearTimeout(timeout);
  }, [activeTab]);

  if (timedOutTab !== activeTab) {
    return <ContentSkeleton activeTab={activeTab} />;
  }

  return (
    <div
      role="alert"
      className="mx-auto my-10 max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--card)] p-5 text-center shadow-sm"
    >
      <p className="text-sm font-extrabold text-[var(--tx)]">页面加载超时</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--tx2)]">
        这一页的本地演示模块暂未就绪。当前演示不连接交易或云端 API；可刷新后重试。
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-4 min-h-[40px] rounded-full bg-[var(--pri-d)] px-5 text-xs font-extrabold text-white"
      >
        重新加载页面
      </button>
    </div>
  );
}

const pageVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 14 : -14,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -10 : 10,
  }),
};

interface RescheduleConflictPrompt {
  orderId: string;
  orderTitle: string;
  stepId: string;
  stepTitle: string;
  requestedDate: string;
  requestedTime: string;
  conflictOrderTitle: string;
  conflictOrderDate: string;
  conflictStepsSummary: string;
  hasCloseTimeOverlap: boolean;
  suggestedDate: string;
  suggestedTime: string;
  suggestionReason: string;
  altDate?: string;
  altTime?: string;
  optimalPlan: OptimalReschedulePlan;
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function getOrderStepDateYmd(checkInDate: string, dayLabel: string): string {
  const match = /(\d+)/.exec(dayLabel);
  const offset = match ? Math.max(0, Number(match[1]) - 1) : 0;
  return addDaysToYmd(checkInDate, offset);
}

function parseTimeToMinutes(timeStr: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('discover');
  const activeTabRef = useRef<TabId>('discover');
  activeTabRef.current = activeTab;
  const prevTabRef = useRef<TabId>('discover');
  const tabScrollPositionsRef = useRef<Record<TabId, number>>({
    discover: 0,
    inspiration: 0,
    itinerary: 0,
    profile: 0,
  });
  const pendingTabScrollRestoreRef = useRef<TabId | null>(null);
  const prepareTabScrollRestore = (nextTab: TabId) => {
    const currentTab = activeTabRef.current;
    if (currentTab === nextTab) return;
    tabScrollPositionsRef.current[currentTab] = Math.max(0, window.scrollY);
    pendingTabScrollRestoreRef.current = nextTab;
  };
  const [tabDirection, setTabDirection] = useState(1);
  const [enterpriseOpenTrigger, setEnterpriseOpenTrigger] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const loadingTimerRef = useRef<number | null>(null);
  const [globalSkeleton, setGlobalSkeleton] = useState<{
    variant: GlobalSkeletonVariant;
    label: string;
  } | null>(null);
  const globalSkeletonTimerRef = useRef<number | null>(null);
  const bookingCloseTimerRef = useRef<number | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isRocketLaunching, setIsRocketLaunching] = useState(false);
  const [isRocketCharging, setIsRocketCharging] = useState(false);
  const rocketLaunchRef = useRef(false);
  const rocketLaunchTimerRef = useRef<number | null>(null);
  const rocketChargeStageTimerRef = useRef<number | null>(null);
  const rocketChargeAutoTimerRef = useRef<number | null>(null);
  const rocketChargeStartRef = useRef<{ x: number; y: number } | null>(null);
  const rocketSuppressClickRef = useRef(false);
  const rocketStopChargeAudioRef = useRef<(() => void) | null>(null);
  const butlerSuppressClickRef = useRef(false);
  const [butlerFloatingPos, setButlerFloatingPos] = useState<ButlerFloatingPos>(
    loadInitialButlerPos
  );
  const [isButlerDragging, setIsButlerDragging] = useState(false);
  const [isButlerHolding, setIsButlerHolding] = useState(false);
  const [floatingButlerReaction, setFloatingButlerReaction] = useState<{
    kind: ButlerReactionKind;
    nonce: number;
    escalated?: boolean;
  } | null>(null);
  const butlerHoldTimerRef = useRef<number | null>(null);
  const butlerReactionClearTimerRef = useRef<number | null>(null);
  const butlerReactionIndexRef = useRef(0);
  const butlerLastReactionKindRef = useRef<ButlerReactionKind | null>(null);
  const cancelButlerPhysicsRef = useRef<(() => void) | null>(null);
  const [isButlerStandby, setIsButlerStandby] = useState(false);
  const butlerIdleTimerRef = useRef<number | null>(null);
  const butlerLastInteractionAtRef = useRef<number>(Date.now());
  const wakeButlerFromStandbyRef = useRef<() => void>(() => {});

  const clearButlerHoldTimers = () => {
    if (butlerHoldTimerRef.current !== null) {
      window.clearTimeout(butlerHoldTimerRef.current);
      butlerHoldTimerRef.current = null;
    }
    setIsButlerHolding(false);
  };

  const initialButlerCoords = useMemo(
    () =>
      computeButlerSnappedCoords(
        butlerFloatingPos.side,
        butlerFloatingPos.yRatio,
        typeof window !== 'undefined' &&
          window.localStorage.getItem(BUTLER_EDGE_DOCKED_STORAGE_KEY) === '1'
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const butlerPosX = useMotionValue(initialButlerCoords.x);
  const butlerPosY = useMotionValue(initialButlerCoords.y);
  const butlerScaleX = useMotionValue(1);
  const butlerScaleY = useMotionValue(1);
  const butlerBubbleOffsetX = useMotionValue(0);
  const butlerBubbleOffsetY = useMotionValue(0);
  const butlerParentContainerRef = useRef<HTMLDivElement | null>(null);
  const butlerReactionBubbleRef = useRef<HTMLDivElement | null>(null);
  const hasBottomButlerBarRef = useRef(false);
  const butlerDragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    dragging: boolean;
    lastClientX: number;
    lastClientY: number;
    latestClientX: number;
    latestClientY: number;
    lastTime: number;
    vx: number;
    vy: number;
    rafPending: number | null;
    parentLeft: number;
    parentRight: number;
    minY: number;
    maxY: number;
    minDragX: number;
    maxDragX: number;
  } | null>(null);

  const handleButlerDragPointerDown = (
    e: React.PointerEvent,
    currentlyDocked: boolean
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    wakeButlerFromStandbyRef.current();
    butlerSuppressClickRef.current = false;
    clearButlerHoldTimers();
    cancelButlerPhysicsRef.current?.();
    cancelButlerPhysicsRef.current = null;

    if (!currentlyDocked) {
      setIsButlerHolding(true);
      const HOLD_DURATION_MS = 380;

      butlerHoldTimerRef.current = window.setTimeout(() => {
        clearButlerHoldTimers();
        butlerSuppressClickRef.current = true;
        const kinds: ButlerReactionKind[] = BUTLER_REACTION_CONFIGS.map(
          (c) => c.id
        );
        const kind =
          kinds[butlerReactionIndexRef.current % kinds.length] ?? 'singing';
        const isEscalated =
          kind === 'pouty' && butlerLastReactionKindRef.current === 'pouty';
        butlerReactionIndexRef.current += 1;
        butlerLastReactionKindRef.current = kind;

        const cfg = getButlerReactionConfig(kind);
        triggerHapticFeedback(cfg.haptic, !powerSavingMode);
        cfg.playAudio({ muted: powerSavingMode || getSoundMuted() });
        if (!powerSavingMode) {
          triggerSquashImpulse(butlerScaleX, butlerScaleY, 'y', 950);
        }
        setFloatingButlerReaction({
          kind,
          nonce: Date.now(),
          escalated: isEscalated,
        });

        if (butlerReactionClearTimerRef.current !== null) {
          window.clearTimeout(butlerReactionClearTimerRef.current);
        }
        butlerReactionClearTimerRef.current = window.setTimeout(() => {
          setFloatingButlerReaction(null);
          butlerReactionClearTimerRef.current = null;
        }, 5200);
      }, HOLD_DURATION_MS);
    }

    // 在 pointerdown 时一次性缓存父容器矩形与安全边界，避免高频 pointermove 触发布局回流
    const parentEl = butlerParentContainerRef.current;
    const parentBounds = getButlerParentBounds(parentEl);
    const { minY, maxY } = getButlerVerticalBounds(
      hasBottomButlerBarRef.current,
      parentEl
    );
    const orbWidth = currentlyDocked ? 44 : 48;
    const minDragX = currentlyDocked
      ? parentBounds.left
      : parentBounds.left + 8;
    const maxDragX = currentlyDocked
      ? Math.max(parentBounds.left, parentBounds.right - orbWidth)
      : Math.max(parentBounds.left + 8, parentBounds.right - orbWidth - 8);

    butlerDragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: butlerPosX.get(),
      startPosY: butlerPosY.get(),
      dragging: false,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      latestClientX: e.clientX,
      latestClientY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vy: 0,
      rafPending: null,
      parentLeft: parentBounds.left,
      parentRight: parentBounds.right,
      minY,
      maxY,
      minDragX,
      maxDragX,
    };

    const flushDragFrame = () => {
      const session = butlerDragSessionRef.current;
      if (!session) return;
      session.rafPending = null;
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - session.lastTime) / 1000);
      const instVx = (session.latestClientX - session.lastClientX) / dtSec;
      const instVy = (session.latestClientY - session.lastClientY) / dtSec;
      // 指数平滑瞬时速度，过滤触控采样的抖动尖峰
      session.vx = session.vx * 0.45 + instVx * 0.55;
      session.vy = session.vy * 0.45 + instVy * 0.55;
      session.lastClientX = session.latestClientX;
      session.lastClientY = session.latestClientY;
      session.lastTime = now;

      const dx = session.latestClientX - session.startClientX;
      const dy = session.latestClientY - session.startClientY;
      const nextX = applyRubberBandDrag(
        session.startPosX + dx,
        session.minDragX,
        session.maxDragX,
        24
      );
      const nextY = applyRubberBandDrag(
        session.startPosY + dy,
        session.minY,
        session.maxY,
        20
      );
      butlerPosX.set(nextX);
      butlerPosY.set(nextY);
    };

    const handleWindowMove = (ev: PointerEvent) => {
      const session = butlerDragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;
      session.latestClientX = ev.clientX;
      session.latestClientY = ev.clientY;
      const dx = ev.clientX - session.startClientX;
      const dy = ev.clientY - session.startClientY;

      if (!session.dragging && Math.hypot(dx, dy) > 9) {
        clearButlerHoldTimers();
        session.dragging = true;
        butlerWasDraggedRef.current = true;
        butlerSuppressClickRef.current = true;
        setIsButlerDragging(true);
      }

      // 将高频 pointermove 合并至单帧 rAF，降低高刷屏下 CPU 占用
      if (session.dragging && session.rafPending === null) {
        session.rafPending = window.requestAnimationFrame(flushDragFrame);
      }
    };

    const finishDrag = (ev: PointerEvent) => {
      const session = butlerDragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;
      if (session.rafPending !== null) {
        window.cancelAnimationFrame(session.rafPending);
        session.rafPending = null;
        if (session.dragging) {
          flushDragFrame();
        }
      }
      clearButlerHoldTimers();
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      butlerDragSessionRef.current = null;

      if (session.dragging) {
        setIsButlerDragging(false);
        const {
          parentLeft,
          parentRight,
          minY: cachedMinY,
          maxY: cachedMaxY,
        } = session;
        const parentMidX = (parentLeft + parentRight) / 2;
        const currentX = butlerPosX.get();
        const currentY = butlerPosY.get();
        const width = currentlyDocked ? 44 : 48;
        const centerX = currentX + width / 2;
        const initialSide: 'left' | 'right' =
          centerX < parentMidX ? 'left' : 'right';

        let nextDocked = currentlyDocked;
        if (!currentlyDocked) {
          const pushedPastEdge =
            (initialSide === 'left' &&
              (currentX <= parentLeft + 4 ||
                (session.vx < -460 && currentX < parentLeft + 48))) ||
            (initialSide === 'right' &&
              (currentX >= parentRight - width - 4 ||
                (session.vx > 460 && currentX > parentRight - 96)));
          nextDocked = pushedPastEdge;
        } else {
          const pulledInside =
            (butlerFloatingPos.side === 'left' &&
              currentX > parentLeft + 22) ||
            (butlerFloatingPos.side === 'right' &&
              currentX < parentRight - 66);
          if (pulledInside) nextDocked = false;
        }

        const commitFinalSnap = (
          finalX: number,
          finalY: number,
          finalDocked: boolean
        ) => {
          const finalCenterX = finalX + (finalDocked ? 22 : 24);
          const nextSide: 'left' | 'right' =
            finalCenterX < parentMidX ? 'left' : 'right';
          const nextYRatio =
            cachedMaxY > cachedMinY
              ? Math.max(
                  0,
                  Math.min(1, (finalY - cachedMinY) / (cachedMaxY - cachedMinY))
                )
              : 0.92;

          setButlerFloatingPos({ side: nextSide, yRatio: nextYRatio });
          setIsButlerEdgeDocked(finalDocked);
          const target = computeButlerSnappedCoords(
            nextSide,
            nextYRatio,
            finalDocked,
            hasBottomButlerBarRef.current,
            butlerParentContainerRef.current
          );
          if (powerSavingMode) {
            butlerPosX.set(target.x);
            butlerPosY.set(target.y);
          } else {
            animate(butlerPosX, target.x, APPLE_SPRING_BOUNCY);
            animate(butlerPosY, target.y, APPLE_SPRING_BOUNCY);
            triggerSquashImpulse(
              butlerScaleX,
              butlerScaleY,
              'x',
              Math.max(420, Math.abs(session.vx))
            );
            butlerBubbleOffsetX.set(nextSide === 'left' ? -10 : 10);
            animate(butlerBubbleOffsetX, 0, APPLE_SPRING_BOUNCY);
            animate(butlerBubbleOffsetY, 0, APPLE_SPRING_BOUNCY);
          }
          triggerHapticFeedback('tap', !powerSavingMode);

          window.setTimeout(() => {
            butlerWasDraggedRef.current = false;
            butlerSuppressClickRef.current = false;
          }, 80);
        };

        // 省电模式或主动贴边停靠时直接弹性吸附至父容器两侧；常规自由拖抛则启用父容器边界内的 2D Bouncy 碰撞模拟
        if (powerSavingMode || nextDocked) {
          commitFinalSnap(currentX, currentY, nextDocked);
        } else {
          const inset = 16;
          const minBoundX = parentLeft + inset;
          const maxBoundX = Math.max(minBoundX, parentRight - 48 - inset);
          cancelButlerPhysicsRef.current = startBouncyThrowSimulation({
            posX: butlerPosX,
            posY: butlerPosY,
            scaleX: butlerScaleX,
            scaleY: butlerScaleY,
            bubbleOffsetX: butlerBubbleOffsetX,
            initialVx: session.vx,
            initialVy: session.vy,
            bounds: {
              minX: minBoundX,
              maxX: maxBoundX,
              minY: cachedMinY,
              maxY: cachedMaxY,
            },
            restitution: 0.56,
            friction: 3.7,
            stopSpeed: 185,
            maxDurationMs: 680,
            onBoundaryImpact: () => {
              triggerHapticFeedback('tap', !powerSavingMode);
            },
            onSettle: (res) => {
              cancelButlerPhysicsRef.current = null;
              commitFinalSnap(res.x, res.y, false);
            },
          });
        }
      }
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  };

  const [isTabBarHidden, setIsTabBarHidden] = useState(false);
  const isTabBarHiddenRef = useRef(false);
  const [isDiscoverCompact, setIsDiscoverCompact] = useState(false);
  const isDiscoverCompactRef = useRef(false);
  const showBackToTopRef = useRef(false);
  const tabFadeResetTimerRef = useRef<number | null>(null);
  const tabFadeRestoreRafRef = useRef<number | null>(null);
  const tabHideRafRef = useRef<number | null>(null);
  const lastScrollYRef = useRef<number>(
    typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0
  );
  const scrollBurstTravelRef = useRef<number>(0);
  const suppressTabFadeUntilRef = useRef<number>(0);

  const [stories, setStories] = useState<GuestStory[]>(INITIAL_STORIES);
  const [bookings, setBookings] = useState<BookingOrder[]>(loadInitialBookings);
  const bookingsRef = useRef<BookingOrder[]>(bookings);
  bookingsRef.current = bookings;
  const skipNextBroadcastRef = useRef(false);
  const tabSenderIdRef = useRef(
    `tab-${Math.random().toString(36).slice(2, 10)}`
  );
  const lastHandledVerifyEventIdRef = useRef<string | null>(null);
  const verifyToastTimersRef = useRef<Record<string, number>>({});
  const [savedPackageIds, setSavedPackageIds] = useState<string[]>([
    'pkg-huizhou-slow',
    'pkg-moganshan-cloud',
  ]);
  const [coupons, setCoupons] = useState<CouponItem[]>(loadInitialCoupons);
  const [pointsBalance, setPointsBalance] = useState<number>(loadInitialPointsBalance);
  const [notifications, setNotifications] = useState<AppNotification[]>(
    loadInitialNotifications
  );
  const [travelers, setTravelers] = useState<TravelerProfile[]>(
    loadInitialTravelers
  );
  const [invoiceTitles, setInvoiceTitles] = useState<InvoiceTitle[]>(
    loadInitialInvoiceTitles
  );
  const [butlerRequests, setButlerRequests] = useState<ButlerServiceRequest[]>(
    () => loadInitialButlerRequests(bookings)
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [travelersOpen, setTravelersOpen] = useState(false);
  const [invoiceModalState, setInvoiceModalState] = useState<{
    orderId?: string | null;
  } | null>(null);
  const [butlerModalState, setButlerModalState] = useState<{
    orderId?: string | null;
    stepId?: string | null;
    pkg?: PackageItem | null;
    category?: ButlerServiceCategory;
    tab?: 'ai' | 'dispatch' | 'tickets';
    ticketId?: string | null;
    aiPrompt?: string;
    nonce?: number;
  } | null>(null);
  const [butlerWeatherTick, setButlerWeatherTick] = useState(0);
  const [dismissedButlerPreviewKeys, setDismissedButlerPreviewKeys] = useState<
    string[]
  >([]);
  const [isButlerEdgeDocked, setIsButlerEdgeDocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(BUTLER_EDGE_DOCKED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const butlerWasDraggedRef = useRef(false);
  const [vacationPersona, setVacationPersona] =
    useState<VacationPersonaResult | null>(loadInitialPersonaState);
  const [activeCouponIntent, setActiveCouponIntent] =
    useState<CouponItem | null>(null);
  const [checkoutOrderId, setCheckoutOrderId] = useState<string | null>(null);
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [newlyActivatedOrderId, setNewlyActivatedOrderId] = useState<string | null>(null);
  const [paymentSuccessOrder, setPaymentSuccessOrder] = useState<{
    order: BookingOrder;
    earnedPoints: number;
    mintedPassCode: string;
    method: PaymentMethod;
  } | null>(null);
  const activationTimerRef = useRef<number | null>(null);
  const [reviewFeedbackPulse, setReviewFeedbackPulse] = useState<{
    id: number;
    theme: ThemeKey | 'neutral';
    rating: number;
  } | null>(null);
  const reviewFeedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveCoupons(coupons);
  }, [coupons]);

  useEffect(() => {
    saveNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    saveTravelers(travelers);
  }, [travelers]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        BUTLER_EDGE_DOCKED_STORAGE_KEY,
        isButlerEdgeDocked ? '1' : '0'
      );
    } catch {
      // ignore storage errors
    }
  }, [isButlerEdgeDocked]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        BUTLER_FLOATING_POS_STORAGE_KEY,
        JSON.stringify(butlerFloatingPos)
      );
    } catch {
      // ignore storage errors
    }
  }, [butlerFloatingPos]);

  useEffect(() => {
    saveInvoiceTitles(invoiceTitles);
  }, [invoiceTitles]);

  useEffect(() => {
    saveButlerRequests(butlerRequests);
  }, [butlerRequests]);

  // Firebase Auth + Firestore 云端跨设备同步状态
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const [asyncCloudError, setAsyncCloudError] = useState<Error | null>(null);
  const [rewardedReviewPackages, setRewardedReviewPackages] = useState<string[]>(
    loadInitialRewardedReviewPackages
  );

  if (asyncCloudError) {
    throw asyncCloudError;
  }

  const cloudHydratedUidRef = useRef<string | null>(null);
  const remoteBookingStatusMapRef = useRef<Map<string, BookingOrder['status']>>(
    new Map()
  );
  const remoteBookingSigMapRef = useRef<Map<string, string>>(new Map());
  const remoteTravelerIdsRef = useRef<Set<string>>(new Set());
  const remoteTravelerSigMapRef = useRef<Map<string, string>>(new Map());
  const remoteTitleIdsRef = useRef<Set<string>>(new Set());
  const remoteTitleSigMapRef = useRef<Map<string, string>>(new Map());
  const remoteButlerStatusMapRef = useRef<
    Map<string, ButlerServiceRequest['status']>
  >(new Map());
  const remoteButlerSigMapRef = useRef<Map<string, string>>(new Map());

  const travelersRef = useRef(travelers);
  travelersRef.current = travelers;
  const invoiceTitlesRef = useRef(invoiceTitles);
  invoiceTitlesRef.current = invoiceTitles;
  const butlerRequestsRef = useRef(butlerRequests);
  butlerRequestsRef.current = butlerRequests;
  const savedPackageIdsRef = useRef(savedPackageIds);
  savedPackageIdsRef.current = savedPackageIds;
  const pointsBalanceRef = useRef(pointsBalance);
  pointsBalanceRef.current = pointsBalance;
  const rewardedReviewPackagesRef = useRef(rewardedReviewPackages);
  rewardedReviewPackagesRef.current = rewardedReviewPackages;
  const vacationPersonaRef = useRef(vacationPersona);
  vacationPersonaRef.current = vacationPersona;
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;

  useEffect(() => {
    if (isStaticDemo) return;
    try {
      const unsub = subscribePublicPackageReviews((reviews) => {
        syncCloudPackageReviewsSnapshot(reviews);
      });
      return () => unsub();
    } catch (err) {
      setAsyncCloudError(err instanceof Error ? err : new Error(String(err)));
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (isStaticDemo) {
      setAuthReady(true);
      return;
    }
    let userUnsub: (() => void) | null = null;
    let activeSession = true;

    const authUnsub = onAuthStateChanged(auth, (user) => {
      userUnsub?.();
      userUnsub = null;
      cloudHydratedUidRef.current = null;
      setAuthReady(true);

      if (!user) {
        setFirebaseUser(null);
        setCloudSyncing(false);
        return;
      }

      setFirebaseUser(user);
      setCloudSyncing(true);

      void ensureCloudUserDocuments({
        user,
        localPointsBalance: pointsBalanceRef.current,
        localSavedPackageIds: savedPackageIdsRef.current,
        localRewardedPackages: rewardedReviewPackagesRef.current,
        localBookings: bookingsRef.current,
        localTravelers: travelersRef.current,
        localInvoiceTitles: invoiceTitlesRef.current,
        localButlerRequests: butlerRequestsRef.current,
        vacationPersonaTag: vacationPersonaRef.current?.personaTag,
      })
        .then((hydrated) => {
          if (!activeSession) return;
          setPointsBalance(hydrated.profile.pointsBalance);
          setSavedPackageIds(hydrated.profile.savedPackageIds);
          setRewardedReviewPackages(hydrated.profile.rewardedReviewPackages);
          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(
                REVIEW_REWARDED_PKGS_STORAGE_KEY,
                JSON.stringify(hydrated.profile.rewardedReviewPackages)
              );
            } catch {
              // ignore storage quota errors
            }
          }
          remoteBookingStatusMapRef.current = hydrated.remoteBookingStatusMap;
          remoteBookingSigMapRef.current = hydrated.remoteBookingSigMap;
          remoteTravelerIdsRef.current = hydrated.remoteTravelerIds;
          remoteTravelerSigMapRef.current = hydrated.remoteTravelerSigMap;
          remoteTitleIdsRef.current = hydrated.remoteTitleIds;
          remoteTitleSigMapRef.current = hydrated.remoteTitleSigMap;
          remoteButlerStatusMapRef.current = hydrated.remoteButlerStatusMap;
          remoteButlerSigMapRef.current = hydrated.remoteButlerSigMap;

          setBookings(hydrated.bookings);
          setTravelers(hydrated.travelers);
          setInvoiceTitles(hydrated.invoiceTitles);
          setButlerRequests(hydrated.butlerRequests);

          userUnsub = subscribeUserAccountSnapshots(user.uid, {
            getLocalBookings: () => bookingsRef.current,
            onProfile: (profile) => {
              setPointsBalance((curr) =>
                curr === profile.pointsBalance ? curr : profile.pointsBalance
              );
              setSavedPackageIds((curr) =>
                JSON.stringify(curr) === JSON.stringify(profile.savedPackageIds)
                  ? curr
                  : profile.savedPackageIds
              );
              setRewardedReviewPackages((curr) =>
                JSON.stringify(curr) ===
                JSON.stringify(profile.rewardedReviewPackages)
                  ? curr
                  : profile.rewardedReviewPackages
              );
            },
            onBookings: (remoteBookings, statusMap, sigMap) => {
              remoteBookingStatusMapRef.current = statusMap;
              remoteBookingSigMapRef.current = sigMap;
              if (remoteBookings.length > 0) {
                setBookings((curr) => {
                  const currById = new Map(curr.map((o) => [o.id, o]));
                  const merged = remoteBookings.map((ro) => {
                    const local = currById.get(ro.id);
                    return local
                      ? {
                          ...ro,
                          photos: local.photos,
                          stepMemos: local.stepMemos,
                          travelers: local.travelers,
                          priceSnapshot: local.priceSnapshot,
                          paymentExpiresAt: local.paymentExpiresAt,
                        }
                      : ro;
                  });
                  return merged;
                });
              }
            },
            onTravelers: (remoteTravelers, ids, sigMap) => {
              remoteTravelerIdsRef.current = ids;
              remoteTravelerSigMapRef.current = sigMap;
              if (remoteTravelers.length > 0) {
                setTravelers(remoteTravelers);
              }
            },
            onInvoiceTitles: (remoteTitles, ids, sigMap) => {
              remoteTitleIdsRef.current = ids;
              remoteTitleSigMapRef.current = sigMap;
              if (remoteTitles.length > 0) {
                setInvoiceTitles(remoteTitles);
              }
            },
            onButlerRequests: (remoteRequests, statusMap, sigMap) => {
              remoteButlerStatusMapRef.current = statusMap;
              remoteButlerSigMapRef.current = sigMap;
              if (remoteRequests.length > 0) {
                setButlerRequests(remoteRequests);
              }
            },
          });

          cloudHydratedUidRef.current = user.uid;
          setCloudSyncing(false);
          setCloudSyncedAt(
            new Date().toLocaleTimeString('zh-CN', {
              hour: '2-digit',
              minute: '2-digit',
            })
          );
        })
        .catch((err) => {
          setCloudSyncing(false);
          setAsyncCloudError(
            err instanceof Error ? err : new Error(String(err))
          );
        });
    });

    return () => {
      activeSession = false;
      userUnsub?.();
      authUnsub();
    };
  }, []);

  const markCloudSyncedNow = () => {
    setCloudSyncedAt(
      new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  };

  useEffect(() => {
    if (!firebaseUser || cloudHydratedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncBookingsDeltaToCloud(
        firebaseUser.uid,
        bookings,
        remoteBookingStatusMapRef.current,
        remoteBookingSigMapRef.current
      )
        .then(markCloudSyncedNow)
        .catch((err) =>
          setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
        );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [bookings, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || cloudHydratedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncTravelersDeltaToCloud(
        firebaseUser.uid,
        travelers,
        remoteTravelerIdsRef.current,
        remoteTravelerSigMapRef.current
      )
        .then(markCloudSyncedNow)
        .catch((err) =>
          setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
        );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [travelers, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || cloudHydratedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncInvoiceTitlesDeltaToCloud(
        firebaseUser.uid,
        invoiceTitles,
        remoteTitleIdsRef.current,
        remoteTitleSigMapRef.current
      )
        .then(markCloudSyncedNow)
        .catch((err) =>
          setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
        );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [invoiceTitles, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || cloudHydratedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncButlerRequestsDeltaToCloud(
        firebaseUser.uid,
        butlerRequests,
        remoteButlerStatusMapRef.current,
        remoteButlerSigMapRef.current
      )
        .then(markCloudSyncedNow)
        .catch((err) =>
          setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
        );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [butlerRequests, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || cloudHydratedUidRef.current !== firebaseUser.uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncUserProfileToCloud(firebaseUser.uid, {
        displayName: firebaseUser.displayName || '云栖旅人',
        photoURL: firebaseUser.photoURL || undefined,
        pointsBalance,
        savedPackageIds,
        rewardedReviewPackages,
      })
        .then(markCloudSyncedNow)
        .catch((err) =>
          setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
        );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [pointsBalance, savedPackageIds, rewardedReviewPackages, firebaseUser]);

  useEffect(() => {
    if (
      !firebaseUser ||
      cloudHydratedUidRef.current !== firebaseUser.uid ||
      !vacationPersona?.personaTag
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncPrivatePersonaToCloud(
        firebaseUser.uid,
        firebaseUser.email || '',
        vacationPersona.personaTag
      ).catch((err) =>
        setAsyncCloudError(err instanceof Error ? err : new Error(String(err)))
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [vacationPersona, firebaseUser]);

  const pushNotification = (
    payload: Omit<AppNotification, 'id' | 'createdAt' | 'read'> & {
      id?: string;
    }
  ) => {
    setNotifications((prev) => {
      if (payload.id && prev.some((n) => n.id === payload.id)) {
        return prev;
      }
      const nextItem: AppNotification = {
        id: payload.id ?? `ntf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        createdAt: new Date().toISOString(),
        read: false,
        category: payload.category,
        title: payload.title,
        message: payload.message,
        orderId: payload.orderId,
        actionType: payload.actionType,
        actionLabel: payload.actionLabel,
      };
      return [nextItem, ...prev].slice(0, 60);
    });
  };

  useEffect(() => {
    const expiringCoupons = coupons.filter(
      (c) => c.status === 'available' && getCouponExpiryInfo(c).isExpiringSoon
    );
    if (expiringCoupons.length === 0) return;
    setNotifications((prev) => {
      const existingIds = new Set(prev.map((n) => n.id));
      const newAlerts: AppNotification[] = [];
      expiringCoupons.forEach((c) => {
        const alertId = `ntf-coupon-exp-${c.id}`;
        if (!existingIds.has(alertId)) {
          const info = getCouponExpiryInfo(c);
          newAlerts.push({
            id: alertId,
            category: 'coupon',
            title: `优惠券即将到期提醒：${c.title}`,
            message: `「${c.title}」剩余不足 ${Math.max(1, info.daysRemaining ?? 7)} 天失效（有效期至 ${c.validUntil}），预订度假套餐时可自动匹配立减。`,
            createdAt: new Date().toISOString(),
            read: false,
            actionType: 'open_coupons',
            actionLabel: '查看优惠券卡包',
          });
        }
      });
      return newAlerts.length > 0 ? [...newAlerts, ...prev].slice(0, 60) : prev;
    });
  }, [coupons]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        POINTS_BALANCE_STORAGE_KEY,
        String(Math.max(0, Math.round(pointsBalance)))
      );
    } catch {
      // ignore storage errors
    }
  }, [pointsBalance]);

  const [selectedPkg, setSelectedPkg] = useState<PackageItem | null>(null);
  const [selectedPkgInitialDate, setSelectedPkgInitialDate] = useState<
    string | undefined
  >(undefined);
  const [selectedPkgInitialGuests, setSelectedPkgInitialGuests] = useState<
    string | undefined
  >(undefined);
  const [selectedPkgBookingContext, setSelectedPkgBookingContext] =
    useState<BookingOrder | null>(null);
  const [selectedPkgInitialTab, setSelectedPkgInitialTab] = useState<
    'details' | 'reviews'
  >('details');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPreset, setSearchPreset] = useState<{
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
    date?: string;
    guests?: string;
  }>();
  const [selectedStory, setSelectedStory] = useState<GuestStory | null>(null);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [qrModalOrderId, setQrModalOrderId] = useState<string | null | undefined>(
    undefined
  );
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [reviewOrderRequest, setReviewOrderRequest] = useState<{
    orderId: string;
    nonce: number;
  } | null>(null);
  const [collabSession, setCollabSession] = useState<CollabInviteSession | null>(
    null
  );
  const [collabCompanionName, setCollabCompanionName] = useState<string>(() => {
    if (typeof window === 'undefined') return '小夏';
    try {
      return (
        window.sessionStorage.getItem(COLLAB_COMPANION_NAME_SESSION_KEY) ||
        '小夏'
      );
    } catch {
      return '小夏';
    }
  });
  const [collabVerifyToastByOrder, setCollabVerifyToastByOrder] = useState<
    Record<string, CollabVerifyToast>
  >({});
  const [rescheduleConflictPrompt, setRescheduleConflictPrompt] =
    useState<RescheduleConflictPrompt | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [browsingHistory, setBrowsingHistory] = useState<BrowsingHistoryEntry[]>(
    loadBrowsingHistory
  );
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [cachedAiDiscoveryPlan, setCachedAiDiscoveryPlan] =
    useState<AiDiscoveryPlanResponse | null>(null);
  const [posterTargetPkg, setPosterTargetPkg] = useState<PackageItem | null>(
    null
  );
  const [productPosterCache, setProductPosterCache] = useState<
    Record<string, AiProductPosterSpec>
  >({});
  const [clickBoosts, setClickBoosts] = useState<Record<string, number>>(
    loadClickBoosts
  );
  const [flyBookmarks, setFlyBookmarks] = useState<BookmarkFlyItem[]>([]);
  const flySeqRef = useRef(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'default' | 'warning'>('default');
  const [powerSavingMode, setPowerSavingMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(POWER_SAVING_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [darkModePreference, setDarkModePreference] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(DARK_MODE_PREF_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  // 省电模式开启时强制进入暗黑主题以降低屏幕功耗
  const isDarkMode = powerSavingMode || darkModePreference;
  const [appTheme, setAppTheme] = useState<AppThemeSetting>(() => {
    if (typeof window === 'undefined') return 'neutral';
    try {
      const saved = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
      if (
        saved === 'neutral' ||
        (saved && saved in THEME_LIBRARY)
      ) {
        return saved as AppThemeSetting;
      }
      return 'neutral';
    } catch {
      return 'neutral';
    }
  });
  const [themeCrossfade, setThemeCrossfade] = useState<{
    id: number;
    fromSwatch: string;
    toSwatch: string;
  } | null>(null);
  const themeClassTimerRef = useRef<number | null>(null);
  const themeVeilTimerRef = useRef<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [itineraryLocale, setItineraryLocale] = useState<ItineraryLocale>(() =>
    getInitialItineraryLocale()
  );
  const [autoScrollEnabled, setAutoScrollEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(AUTO_SCROLL_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [aiFeaturesEnabled, setAiFeaturesEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(AI_FEATURES_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [isMuted, setIsMuted] = useState<boolean>(() => getSoundMuted());
  const [personaEnabled, setPersonaEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem('yunqi_persona_enabled') !== '0';
    } catch {
      return true;
    }
  });
  const [recommendationEngineEnabled, setRecommendationEngineEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem('yunqi_rec_engine_enabled') !== '0';
    } catch {
      return true;
    }
  });
  const autoStatutoryHoliday = useMemo(() => detectStatutoryHoliday(new Date()), []);
  const upcomingStatutoryHoliday = useMemo(
    () => detectUpcomingStatutoryHoliday(new Date(), 45),
    []
  );
  const [pendingBookingConflict, setPendingBookingConflict] = useState<{
    pkg: PackageItem;
    checkInDate: string;
    guests: string;
    pricing: CheckoutPricingResult;
    appliedCoupon?: { id: string; title: string; discount: number };
    selectedTravelers?: OrderTravelerSnapshot[];
    report: BookingConflictReport;
  } | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', isDarkMode);
    root.classList.toggle('power-saving', powerSavingMode);
    try {
      window.localStorage.setItem(
        POWER_SAVING_STORAGE_KEY,
        powerSavingMode ? '1' : '0'
      );
      window.localStorage.setItem(
        DARK_MODE_PREF_STORAGE_KEY,
        darkModePreference ? '1' : '0'
      );
    } catch {
      // ignore storage errors
    }
  }, [isDarkMode, powerSavingMode, darkModePreference]);

  const triggerLoading = (durationMs = 240) => {
    if (loadingTimerRef.current !== null) {
      window.clearTimeout(loadingTimerRef.current);
    }
    setIsLoading(true);
    loadingTimerRef.current = window.setTimeout(() => {
      setIsLoading(false);
      loadingTimerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    lastScrollYRef.current = Math.max(0, window.scrollY);

    // 缓存页面几何尺寸，避免高频滚动每帧触发 document.documentElement.scrollHeight 强制重排 (layout thrashing)
    const docMetrics = {
      scrollH: 1600,
      viewportH: 800,
      maxScrollY: 800,
      lastChecked: 0,
    };

    const getDocMetrics = (force = false) => {
      const now = Date.now();
      if (!force && now - docMetrics.lastChecked < 260) {
        return docMetrics;
      }
      const viewportH = window.innerHeight || 800;
      const scrollH = document.documentElement.scrollHeight || 1600;
      const maxScrollY = Math.max(0, scrollH - viewportH);
      docMetrics.scrollH = scrollH;
      docMetrics.viewportH = viewportH;
      docMetrics.maxScrollY = maxScrollY;
      docMetrics.lastChecked = now;
      return docMetrics;
    };

    const clearTabFadeTimer = () => {
      if (tabFadeResetTimerRef.current !== null) {
        window.clearTimeout(tabFadeResetTimerRef.current);
        tabFadeResetTimerRef.current = null;
      }
      if (tabFadeRestoreRafRef.current !== null) {
        window.cancelAnimationFrame(tabFadeRestoreRafRef.current);
        tabFadeRestoreRafRef.current = null;
      }
    };

    // 初始测量
    getDocMetrics(true);

    const evaluateScroll = () => {
      tabHideRafRef.current = null;
      const rawY = Math.max(0, window.scrollY);
      const { viewportH, scrollH, maxScrollY } = getDocMetrics();
      const clampedY = Math.min(rawY, maxScrollY);
      tabScrollPositionsRef.current[activeTabRef.current] = clampedY;
      const signedDelta = clampedY - lastScrollYRef.current;
      lastScrollYRef.current = clampedY;

      // 顶部紧凑态比对去重（仅在状态实际翻转时调用 setState，减轻低端机渲染负载）
      if (rawY >= 64 && !isDiscoverCompactRef.current) {
        isDiscoverCompactRef.current = true;
        setIsDiscoverCompact(true);
      } else if (rawY <= 20 && isDiscoverCompactRef.current) {
        isDiscoverCompactRef.current = false;
        setIsDiscoverCompact(false);
      }

      // 仅当页面总内容超出 2 屏（> 2.15 屏）且滚动进度超出阈值（约 1.6 屏）时显示小火箭
      const hasOverTwoScreensContent = scrollH > viewportH * 2.15;
      if (!hasOverTwoScreensContent) {
        if (!rocketLaunchRef.current && showBackToTopRef.current) {
          showBackToTopRef.current = false;
          setShowBackToTop(false);
        }
      } else {
        const enterThreshold = Math.min(
          viewportH * 1.6,
          Math.max(viewportH * 1.05, maxScrollY * 0.78)
        );
        const exitThreshold = Math.max(0, enterThreshold - viewportH * 0.15);
        const shouldShow = rocketLaunchRef.current
          ? true
          : showBackToTopRef.current
          ? clampedY >= exitThreshold
          : clampedY >= enterThreshold;

        if (showBackToTopRef.current !== shouldShow) {
          showBackToTopRef.current = shouldShow;
          setShowBackToTop(shouldShow);
        }
      }

      if (Date.now() < suppressTabFadeUntilRef.current) {
        return;
      }

      // 页面无可滚动空间时保持底部 Tab、智能管家常显
      if (maxScrollY <= 40) {
        clearTabFadeTimer();
        scrollBurstTravelRef.current = 0;
        if (isTabBarHiddenRef.current) {
          isTabBarHiddenRef.current = false;
          setIsTabBarHidden(false);
        }
        return;
      }

      // 保持底部 Tab、搜索入口与智能管家在移动端滚动时常显。
      if (Math.abs(signedDelta) >= 2) {
        scrollBurstTravelRef.current = 0;
      }

      // 停止滑动后防抖动恢复：使用 280ms 防抖延时结合 rAF 在下一帧统一渲染，确保低性能设备无掉帧
      clearTabFadeTimer();
      tabFadeResetTimerRef.current = window.setTimeout(() => {
        tabFadeRestoreRafRef.current = window.requestAnimationFrame(() => {
          tabFadeRestoreRafRef.current = null;
          scrollBurstTravelRef.current = 0;
          getDocMetrics(true);
          if (isTabBarHiddenRef.current) {
            isTabBarHiddenRef.current = false;
            setIsTabBarHidden(false);
          }
          tabFadeResetTimerRef.current = null;
        });
      }, 280);
    };

    // requestAnimationFrame 频率限制：单帧内至多排队执行一次重算
    const handleScroll = () => {
      if (tabHideRafRef.current !== null) return;
      tabHideRafRef.current = window.requestAnimationFrame(evaluateScroll);
    };

    let resizeDebounceTimer: number | null = null;
    const handleResize = () => {
      if (resizeDebounceTimer !== null) window.clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = window.setTimeout(() => {
        getDocMetrics(true);
        resizeDebounceTimer = null;
      }, 150);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (tabHideRafRef.current !== null) {
        window.cancelAnimationFrame(tabHideRafRef.current);
        tabHideRafRef.current = null;
      }
      if (resizeDebounceTimer !== null) {
        window.clearTimeout(resizeDebounceTimer);
      }
      clearTabFadeTimer();
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (globalSkeletonTimerRef.current !== null) {
        window.clearTimeout(globalSkeletonTimerRef.current);
      }
      if (bookingCloseTimerRef.current !== null) {
        window.clearTimeout(bookingCloseTimerRef.current);
      }
      if (rocketLaunchTimerRef.current !== null) {
        window.clearTimeout(rocketLaunchTimerRef.current);
      }
      if (rocketChargeStageTimerRef.current !== null) {
        window.clearTimeout(rocketChargeStageTimerRef.current);
      }
      if (rocketChargeAutoTimerRef.current !== null) {
        window.clearTimeout(rocketChargeAutoTimerRef.current);
      }
      rocketStopChargeAudioRef.current?.();
      if (tabFadeRestoreRafRef.current !== null) {
        window.cancelAnimationFrame(tabFadeRestoreRafRef.current);
      }
      if (tabHideRafRef.current !== null) {
        window.cancelAnimationFrame(tabHideRafRef.current);
      }
      if (activationTimerRef.current !== null) {
        window.clearTimeout(activationTimerRef.current);
      }
      if (reviewFeedbackTimerRef.current !== null) {
        window.clearTimeout(reviewFeedbackTimerRef.current);
      }
      clearButlerHoldTimers();
      cancelButlerPhysicsRef.current?.();
      cancelButlerPhysicsRef.current = null;
      if (butlerReactionClearTimerRef.current !== null) {
        window.clearTimeout(butlerReactionClearTimerRef.current);
      }
      if (themeClassTimerRef.current !== null) {
        window.clearTimeout(themeClassTimerRef.current);
      }
      if (themeVeilTimerRef.current !== null) {
        window.clearTimeout(themeVeilTimerRef.current);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('theme-crossfade-active');
      }
    };
  }, []);

  const cancelRocketCharge = (suppressNextClick = false) => {
    if (rocketChargeStageTimerRef.current !== null) {
      window.clearTimeout(rocketChargeStageTimerRef.current);
      rocketChargeStageTimerRef.current = null;
    }
    if (rocketChargeAutoTimerRef.current !== null) {
      window.clearTimeout(rocketChargeAutoTimerRef.current);
      rocketChargeAutoTimerRef.current = null;
    }
    rocketStopChargeAudioRef.current?.();
    rocketStopChargeAudioRef.current = null;
    rocketChargeStartRef.current = null;
    if (suppressNextClick) {
      rocketSuppressClickRef.current = true;
    }
    setIsRocketCharging(false);
  };

  const handleScrollToTop = () => {
    if (rocketLaunchRef.current) return;
    triggerHapticFeedback('verify', !powerSavingMode, { silentAudio: true });
    suppressTabFadeUntilRef.current = Date.now() + 650;
    scrollBurstTravelRef.current = 0;
    if (tabFadeResetTimerRef.current !== null) {
      window.clearTimeout(tabFadeResetTimerRef.current);
      tabFadeResetTimerRef.current = null;
    }
    if (tabFadeRestoreRafRef.current !== null) {
      window.cancelAnimationFrame(tabFadeRestoreRafRef.current);
      tabFadeRestoreRafRef.current = null;
    }
    isTabBarHiddenRef.current = false;
    isDiscoverCompactRef.current = false;
    showBackToTopRef.current = false;
    setIsTabBarHidden(false);
    setIsDiscoverCompact(false);
    window.scrollTo({
      top: 0,
      behavior: powerSavingMode ? 'auto' : 'smooth',
    });

    if (powerSavingMode) {
      setShowBackToTop(false);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!isMuted && !prefersReducedMotion) {
      playRocketLaunchSound({ muted: isMuted });
    }

    rocketLaunchRef.current = true;
    setIsRocketLaunching(true);
    if (rocketLaunchTimerRef.current !== null) {
      window.clearTimeout(rocketLaunchTimerRef.current);
    }
    rocketLaunchTimerRef.current = window.setTimeout(() => {
      rocketLaunchRef.current = false;
      setIsRocketLaunching(false);
      showBackToTopRef.current = false;
      setShowBackToTop(false);
      rocketLaunchTimerRef.current = null;
    }, 580);
  };

  useEffect(() => {
    const applyDeepLinkParams = () => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const orderParam = params.get('order');
      const pkgParam = params.get('pkg');
      const sceneParam = params.get('scene');
      const destParam = params.get('dest');
      const qrParam = params.get('qr');
      const inviteParam = params.get('invite');
      const expParam = params.get('exp');
      const inviterParam = params.get('inviter');

      let requestedTab: TabId = 'discover';
      if (inviteParam && orderParam) {
        requestedTab = 'itinerary';
      } else if (tabParam === 'enterprise') {
        requestedTab = 'profile';
      } else if (tabParam && TAB_ORDER.includes(tabParam as TabId)) {
        requestedTab = tabParam as TabId;
      } else if (orderParam) {
        requestedTab = 'itinerary';
      }

      if (requestedTab !== activeTabRef.current) {
        const previousTab = activeTabRef.current;
        prepareTabScrollRestore(requestedTab);
        const prevIdx = TAB_ORDER.indexOf(previousTab);
        const nextIdx = TAB_ORDER.indexOf(requestedTab);
        setTabDirection(nextIdx >= prevIdx ? 1 : -1);
        prevTabRef.current = requestedTab;
        setActiveTab(requestedTab);
      }

      if (tabParam === 'enterprise') {
        setEnterpriseOpenTrigger((n) => n + 1);
      }

      if (inviteParam && orderParam) {
        let storedInvite: {
          order?: BookingOrder;
          inviterName?: string;
          expiresAt?: number;
        } | null = null;
        try {
          const rawInvite = window.localStorage.getItem(
            `yunqi_invite_${inviteParam}`
          );
          if (rawInvite) storedInvite = JSON.parse(rawInvite);
        } catch {
          storedInvite = null;
        }

        const expiresAt = expParam
          ? Number(expParam)
          : storedInvite?.expiresAt ?? Date.now() + 24 * 60 * 60 * 1000;

        if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
          setCollabSession(null);
          setToastTone('warning');
          setToastMsg('该临时邀请链接已过期，请联系发起人重新分享');
        } else {
          if (storedInvite?.order) {
            const sharedOrder = storedInvite.order;
            setBookings((prev) =>
              prev.some((b) => b.id === sharedOrder.id)
                ? prev
                : [sharedOrder, ...prev]
            );
          }
          setFocusedOrderId(orderParam);
          setCollabSession({
            token: inviteParam,
            orderId: orderParam,
            inviterName:
              inviterParam || storedInvite?.inviterName || '林栖（主出行人）',
            expiresAt,
          });
          setToastTone('default');
          setToastMsg('已加入同伴协同行程，可共同查看节点与管理核销');
        }
      } else {
        setCollabSession(null);
      }

      if (orderParam) {
        const latestBookings = loadInitialBookings();
        const matchedOrder = latestBookings.find(
          (b) => b.id === orderParam || b.qrPassCode === orderParam
        );
        if (matchedOrder) {
          setFocusedOrderId(matchedOrder.id);
          if (qrParam === '1' || qrParam === 'true') {
            openQrPassModal(matchedOrder.id);
          }
          if (!inviteParam) {
            setToastMsg(`已定位订单 ${matchedOrder.id}`);
          }
        } else if (!inviteParam) {
          setFocusedOrderId(null);
          setToastMsg(`未找到订单 ${orderParam}`);
        }
      } else {
        setFocusedOrderId(null);
      }

      if (pkgParam) {
        const matchedPkg = PACKAGES.find((p) => p.id === pkgParam);
        if (matchedPkg) {
          setSelectedPkg(matchedPkg);
        }
      }

      if (sceneParam || destParam) {
        const validScene = SCENES.some((s) => s.id === sceneParam)
          ? (sceneParam as SceneId)
          : undefined;
        setSearchPreset({
          scene: validScene,
          destination: destParam || undefined,
        });
        setSearchOpen(true);
      }
    };

    applyDeepLinkParams();
    triggerLoading(380);

    window.addEventListener('popstate', applyDeepLinkParams);
    return () => {
      window.removeEventListener('popstate', applyDeepLinkParams);
      if (loadingTimerRef.current !== null) {
        window.clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  // 同步预订状态至 localStorage 与跨标签页 BroadcastChannel，支持同伴打开链接协同核销
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipNextBroadcastRef.current) {
      skipNextBroadcastRef.current = false;
      return;
    }
    try {
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      // ignore storage quota errors
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(COLLAB_CHANNEL_NAME);
      ch.postMessage({
        type: 'BOOKINGS_SYNC',
        senderTabId: tabSenderIdRef.current,
        bookings,
      });
      ch.close();
    }
    syncBookingsReviewsSnapshot(bookings);
  }, [bookings]);

  const dismissCollabVerifyToast = (orderId: string) => {
    const existingTimer = verifyToastTimersRef.current[orderId];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete verifyToastTimersRef.current[orderId];
    }
    setCollabVerifyToastByOrder((prev) => {
      if (!prev[orderId]) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const pushCollabVerifyToast = (toast: CollabVerifyToast) => {
    if (!toast?.id || lastHandledVerifyEventIdRef.current === toast.id) return;
    lastHandledVerifyEventIdRef.current = toast.id;

    setCollabVerifyToastByOrder((prev) => ({
      ...prev,
      [toast.orderId]: toast,
    }));

    const existingTimer = verifyToastTimersRef.current[toast.orderId];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }
    verifyToastTimersRef.current[toast.orderId] = window.setTimeout(() => {
      dismissCollabVerifyToast(toast.orderId);
    }, 4800);
  };

  const handleChangeCollabCompanionName = (name: string) => {
    setCollabCompanionName(name);
    try {
      window.sessionStorage.setItem(COLLAB_COMPANION_NAME_SESSION_KEY, name);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const detectNewlyVerifiedFromSync = (incoming: BookingOrder[]) => {
      const prevBookings = bookingsRef.current;
      incoming.forEach((nextOrder) => {
        const prevOrder = prevBookings.find((o) => o.id === nextOrder.id);
        if (!prevOrder) return;
        nextOrder.steps.forEach((nextStep) => {
          const prevStep = prevOrder.steps.find((s) => s.id === nextStep.id);
          if (
            nextStep.verified &&
            (!prevStep || !prevStep.verified) &&
            nextStep.verifiedBy
          ) {
            pushCollabVerifyToast({
              id: `${nextOrder.id}:${nextStep.id}:${nextStep.verifiedAt ?? ''}`,
              orderId: nextOrder.id,
              stepId: nextStep.id,
              stepTitle: nextStep.title,
              actorName: nextStep.verifiedBy,
              timestamp: Date.now(),
            });
          }
        });
      });
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === BOOKINGS_STORAGE_KEY && e.newValue) {
        try {
          const next = JSON.parse(e.newValue) as BookingOrder[];
          if (Array.isArray(next)) {
            const normalized = next.map((o) => BookingOrderLifecycle.normalize(o));
            detectNewlyVerifiedFromSync(normalized);
            skipNextBroadcastRef.current = true;
            setBookings(normalized);
          }
        } catch {
          // ignore
        }
      } else if (e.key === COLLAB_LAST_VERIFY_STORAGE_KEY && e.newValue) {
        try {
          const payload = JSON.parse(e.newValue) as CollabVerifyToast & {
            senderTabId?: string;
          };
          if (
            payload?.orderId &&
            payload.actorName &&
            payload.senderTabId !== tabSenderIdRef.current
          ) {
            pushCollabVerifyToast(payload);
          }
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(COLLAB_CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'BOOKINGS_SYNC' && Array.isArray(ev.data.bookings)) {
          const normalized = (ev.data.bookings as BookingOrder[]).map((o) =>
            BookingOrderLifecycle.normalize(o)
          );
          if (ev.data.senderTabId !== tabSenderIdRef.current) {
            detectNewlyVerifiedFromSync(normalized);
          }
          skipNextBroadcastRef.current = true;
          setBookings(normalized);
        } else if (
          ev.data?.type === 'COLLAB_STEP_VERIFIED' &&
          ev.data.toast &&
          ev.data.senderTabId !== tabSenderIdRef.current
        ) {
          pushCollabVerifyToast(ev.data.toast as CollabVerifyToast);
        }
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
      Object.values(verifyToastTimersRef.current).forEach((timerId) =>
        window.clearTimeout(timerId)
      );
    };
  }, []);

  const notify = (msg: string, tone: 'default' | 'warning' = 'default') => {
    setToastTone(tone);
    setToastMsg(msg);
  };

  const openPayModal = (orderId: string) => {
    if (isStaticDemo) {
      notify('静态演示版未接入真实支付；没有扣款或启用订单。', 'warning');
      return;
    }
    setCheckoutOrderId(orderId);
  };

  const openQrPassModal = (orderId: string | null) => {
    if (isStaticDemo) {
      notify('演示核销码不可用于真实核销。', 'warning');
      return;
    }
    setQrModalOrderId(orderId);
  };

  const openInvoiceModal = (orderId?: string | null) => {
    if (isStaticDemo) {
      notify('静态演示版未接入真实开票，未提交申请。', 'warning');
      return;
    }
    setInvoiceModalState({ orderId: orderId ?? null });
  };

  const openRefundModal = (orderId: string) => {
    setRefundOrderId(orderId);
  };

  // 检测网络在线/离线状态并在断网时通过 Toast 提示离线缓存降级方案
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      setIsOnline(false);
      setToastTone('warning');
      setToastMsg(isStaticDemo ? '当前离线：可查看已缓存的静态页面与本机演示订单；实时库存、支付、核销和云同步不可用。' : '当前网络已断开，核销码验证等部分实时数据将暂时使用离线缓存方案');
    };

    const handleOnline = () => {
      setIsOnline(true);
      setToastTone('default');
      setToastMsg(isStaticDemo ? '网络已恢复；演示订单仍仅保存在本机，未向云端同步。' : '网络已恢复，离线缓存与实时服务状态已重新同步');
    };

    if (!navigator.onLine) {
      handleOffline();
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const handleRetryConnection = () => {
    window.location.reload();
  };

  const switchTab = (nextTab: TabId) => {
    if (nextTab === activeTab) return;
    prepareTabScrollRestore(nextTab);
    const prevIdx = TAB_ORDER.indexOf(activeTabRef.current);
    const nextIdx = TAB_ORDER.indexOf(nextTab);
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    prevTabRef.current = nextTab;
    setActiveTab(nextTab);
    setFocusedOrderId(null);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', nextTab);
    url.searchParams.delete('order');
    if (nextTab !== 'profile') {
      url.searchParams.delete('memory');
    }
    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
    // 本地 Tab 切换无需强制假加载；Suspense 仅在懒加载真正等待时显示骨架。
    suppressTabFadeUntilRef.current = Date.now() + 500;
    scrollBurstTravelRef.current = 0;
    if (tabFadeResetTimerRef.current !== null) {
      window.clearTimeout(tabFadeResetTimerRef.current);
      tabFadeResetTimerRef.current = null;
    }
    if (tabFadeRestoreRafRef.current !== null) {
      window.cancelAnimationFrame(tabFadeRestoreRafRef.current);
      tabFadeRestoreRafRef.current = null;
    }
    isTabBarHiddenRef.current = false;
    showBackToTopRef.current = false;
    isDiscoverCompactRef.current = false;
    setIsTabBarHidden(false);
    setShowBackToTop(false);
    setIsDiscoverCompact(false);
  };

  useEffect(() => {
    const targetTab = pendingTabScrollRestoreRef.current;
    if (targetTab !== activeTab || isLoading) return;

    const targetY = Math.max(0, tabScrollPositionsRef.current[targetTab] ?? 0);
    let attempts = 0;
    let animationFrame = 0;
    let cancelled = false;

    const restoreScroll = () => {
      if (cancelled) return;
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (targetY <= maxScrollY || attempts >= 90) {
        const restoredY = Math.min(targetY, maxScrollY);
        window.scrollTo({ top: restoredY, behavior: 'auto' });
        tabScrollPositionsRef.current[targetTab] = restoredY;
        lastScrollYRef.current = restoredY;
        const compact = restoredY >= 64;
        isDiscoverCompactRef.current = compact;
        setIsDiscoverCompact(compact);
        isTabBarHiddenRef.current = false;
        setIsTabBarHidden(false);
        pendingTabScrollRestoreRef.current = null;
        return;
      }
      attempts += 1;
      animationFrame = window.requestAnimationFrame(restoreScroll);
    };

    animationFrame = window.requestAnimationFrame(restoreScroll);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
    };
  }, [activeTab, isLoading]);

  const openEnterpriseInProfile = () => {
    if (activeTab !== 'profile') {
      switchTab('profile');
    }
    setEnterpriseOpenTrigger((n) => n + 1);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const duration =
      toastTone === 'warning' ? (!isOnline ? 6500 : 4200) : 2400;
    const t = window.setTimeout(() => setToastMsg(null), duration);
    return () => window.clearTimeout(t);
  }, [toastMsg, toastTone, isOnline]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedPkg) {
        setSelectedPkg(null);
        setSelectedPkgInitialDate(undefined);
        setSelectedPkgInitialGuests(undefined);
        setSelectedPkgBookingContext(null);
      }
      else if (posterTargetPkg) setPosterTargetPkg(null);
      else if (aiPlannerOpen) setAiPlannerOpen(false);
      else if (searchOpen) setSearchOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (selectedStory) setSelectedStory(null);
      else if (storyComposerOpen) setStoryComposerOpen(false);
      else if (checkoutOrderId) setCheckoutOrderId(null);
      else if (refundOrderId) setRefundOrderId(null);
      else if (notificationsOpen) setNotificationsOpen(false);
      else if (travelersOpen) setTravelersOpen(false);
      else if (invoiceModalState) setInvoiceModalState(null);
      else if (qrModalOrderId !== undefined) setQrModalOrderId(undefined);
      else if (rescheduleConflictPrompt) setRescheduleConflictPrompt(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedPkg,
    posterTargetPkg,
    aiPlannerOpen,
    searchOpen,
    settingsOpen,
    selectedStory,
    storyComposerOpen,
    checkoutOrderId,
    refundOrderId,
    notificationsOpen,
    travelersOpen,
    invoiceModalState,
    qrModalOrderId,
    rescheduleConflictPrompt,
  ]);

  const handleSelectPackage = (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrderOrGuests?: BookingOrder | string,
    explicitGuests?: string,
    initialTab: 'details' | 'reviews' = 'details'
  ) => {
    const bookedOrder =
      typeof bookedOrderOrGuests === 'object' && bookedOrderOrGuests !== null
        ? bookedOrderOrGuests
        : undefined;
    const preferredGuests =
      explicitGuests ??
      (typeof bookedOrderOrGuests === 'string'
        ? bookedOrderOrGuests
        : undefined);
    setClickBoosts((prev) => recordPackageClickBoost(prev, pkg.id));
    setBrowsingHistory((prev) =>
      appendBrowsingHistory(prev, {
        id: pkg.id,
        kind: 'package',
        title: pkg.title,
        destination: pkg.destination,
        theme: pkg.theme,
        sceneTag: pkg.sceneTag,
      })
    );
    setSelectedPkgInitialDate(preferredDate ?? bookedOrder?.checkInDate);
    setSelectedPkgInitialGuests(preferredGuests ?? bookedOrder?.guests);
    setSelectedPkgBookingContext(bookedOrder ?? null);
    setSelectedPkgInitialTab(initialTab);
    setSelectedPkg(pkg);
  };

  const handleSelectStory = (story: GuestStory) => {
    setBrowsingHistory((prev) =>
      appendBrowsingHistory(prev, {
        id: story.id,
        kind: 'story',
        title: story.title,
        theme: story.theme,
      })
    );
    setSelectedStory(story);
  };

  // 记录用户在套餐详情页与住客故事页的实际停留时长，用于智能管家权重评分
  useEffect(() => {
    if (!selectedPkg) return;
    const pkgId = selectedPkg.id;
    const openedAt = Date.now();
    return () => {
      const elapsedMs = Date.now() - openedAt;
      if (elapsedMs >= 400) {
        setBrowsingHistory((prev) =>
          recordBrowsingDwellTime(prev, 'package', pkgId, elapsedMs)
        );
      }
    };
  }, [selectedPkg]);

  useEffect(() => {
    if (!selectedStory) return;
    const storyId = selectedStory.id;
    const openedAt = Date.now();
    return () => {
      const elapsedMs = Date.now() - openedAt;
      if (elapsedMs >= 400) {
        setBrowsingHistory((prev) =>
          recordBrowsingDwellTime(prev, 'story', storyId, elapsedMs)
        );
      }
    };
  }, [selectedStory]);

  const handleOpenSearch = (preset?: {
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
    date?: string;
    guests?: string;
  }) => {
    if (preset?.destination || preset?.scene || preset?.theme) {
      setBrowsingHistory((prev) =>
        appendBrowsingHistory(prev, {
          id: preset.destination || preset.scene || preset.theme || 'preset',
          kind: preset.destination ? 'destination' : 'search',
          title:
            preset.destination ||
            (preset.scene
              ? SCENES.find((s) => s.id === preset.scene)?.label ?? preset.scene
              : undefined) ||
            (preset.theme
              ? THEME_LIBRARY[preset.theme]?.name ?? preset.theme
              : '搜索探索'),
          destination: preset.destination,
          theme: preset.theme,
        })
      );
    }
    setSearchPreset(preset);
    setSearchOpen(true);
  };

  const handleToggleSave = (pkgId: string, originRect?: DOMRect) => {
    triggerHapticFeedback('save');
    const isCurrentlySaved = savedPackageIds.includes(pkgId);
    if (!isCurrentlySaved && originRect && typeof document !== 'undefined') {
      const targetEl = document.querySelector<HTMLElement>(
        '[data-bookmark-target="true"]'
      );
      const targetRect = targetEl?.getBoundingClientRect();
      const endX = targetRect
        ? targetRect.left + targetRect.width / 2
        : window.innerWidth / 2 + 120;
      const endY = targetRect
        ? targetRect.top + targetRect.height / 2
        : window.innerHeight - 28;
      const pkg = PACKAGES.find((p) => p.id === pkgId);
      const swatch = pkg ? THEME_LIBRARY[pkg.theme].swatch : '#1F5C4E';

      flySeqRef.current += 1;
      const flyId = flySeqRef.current;
      setFlyBookmarks((prev) => [
        ...prev,
        {
          id: flyId,
          startX: originRect.left + originRect.width / 2,
          startY: originRect.top + originRect.height / 2,
          endX,
          endY,
          color: swatch,
        },
      ]);
    }

    setSavedPackageIds((prev) => {
      const exists = prev.includes(pkgId);
      notify(exists ? '已从收藏夹移除' : '已加入我的收藏，收藏热度同步+1');
      return exists ? prev.filter((id) => id !== pkgId) : [...prev, pkgId];
    });
  };

  const handleClaimCouponCode = (rawCode: string): boolean => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) return false;
    const preset = CLAIMABLE_PROMO_CATALOG[normalized];
    if (!preset) {
      notify('口令码无效，可尝试输入 YUNQI88、VIP200 或 SEA2026', 'warning');
      return false;
    }
    const alreadyOwned = coupons.some(
      (c) => c.code.toUpperCase() === normalized || c.id === preset.id
    );
    if (alreadyOwned) {
      notify(`您已领取过「${preset.title}」`, 'warning');
      return false;
    }
    const newCoupon: CouponItem = { ...preset, status: 'available' };
    setCoupons((prev) => [newCoupon, ...prev]);
    notify(`领取成功！已将「${preset.title}」放入我的优惠券`);
    return true;
  };

  const handleUseCouponFromProfile = (coupon: CouponItem) => {
    setActiveCouponIntent(coupon);
    switchTab('discover');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    notify(`已为您筛选可用「${coupon.title}」的度假套餐`);
  };

  const expireOrCancelOrder = (orderId: string, reasonLabel: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      !BookingOrderLifecycle.canTransition(targetOrder.status, 'cancelled')
    ) {
      return;
    }

    const wasPendingPayment = targetOrder.status === 'pending_payment';
    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const result = BookingOrderLifecycle.transition(order, 'cancelled', {
          reason: reasonLabel,
          actor: reasonLabel.includes('超时') ? '超时调度器' : '用户操作',
          patch: {
            paymentExpiresAt: undefined,
            steps: wasPendingPayment
              ? order.steps.map((st) => ({
                  ...st,
                  voucherStatus: 'refunded',
                }))
              : order.steps,
          },
        });
        return result.order;
      })
    );
    if (wasPendingPayment && targetOrder.couponId) {
      setCoupons((prev) =>
        prev.map((c) =>
          c.id === targetOrder.couponId
            ? { ...c, status: 'available', usedOrderId: undefined, usedAt: undefined }
            : c
        )
      );
    }
    if (wasPendingPayment && targetOrder.pointsUsed && targetOrder.pointsUsed > 0) {
      setPointsBalance((prev) => prev + targetOrder.pointsUsed!);
    }
    if (checkoutOrderId === orderId) {
      setCheckoutOrderId(null);
    }
    setNotifications((prev) =>
      prev.map((n) =>
        n.orderId === orderId && n.actionType === 'open_pay' && !n.read
          ? { ...n, read: true }
          : n
      )
    );
    pushNotification({
      category: 'trade',
      title: `订单已关闭：${targetOrder.packageTitle}`,
      message: reasonLabel,
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '查看订单记录',
    });
    notify(reasonLabel, wasPendingPayment ? 'warning' : 'default');
  };

  const handleArchiveCompletedOrder = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      targetOrder.status !== 'completed' ||
      !BookingOrderLifecycle.canTransition(targetOrder.status, 'cancelled')
    ) {
      notify('仅已完成订单支持关闭归档', 'warning');
      return;
    }
    expireOrCancelOrder(
      orderId,
      `已完成订单 ${orderId} 已主动关闭归档，历史凭证与流转记录保留可查`
    );
  };

  useEffect(() => {
    if (isStaticDemo) return;
    const checkExpiredPendingOrders = () => {
      const now = Date.now();
      const expired = bookingsRef.current.filter((b) =>
        BookingOrderLifecycle.isDeadlineExpired(b, now)
      );
      if (expired.length === 0) return;
      expired.forEach((o) =>
        expireOrCancelOrder(
          o.id,
          `待付订单 ${o.id} 已超 15 分钟关闭，锁定的优惠券与积分已退回`
        )
      );
    };
    checkExpiredPendingOrders();
    const timer = window.setInterval(checkExpiredPendingOrders, 15000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finalizeBookPackage = (
    pkg: PackageItem,
    checkInDate: string,
    guests: string,
    pricing: CheckoutPricingResult,
    appliedCoupon?: { id: string; title: string; discount: number },
    selectedTravelers?: OrderTravelerSnapshot[]
  ) => {
    if (globalSkeletonTimerRef.current !== null) {
      window.clearTimeout(globalSkeletonTimerRef.current);
      globalSkeletonTimerRef.current = null;
    }
    if (bookingCloseTimerRef.current !== null) {
      window.clearTimeout(bookingCloseTimerRef.current);
      bookingCloseTimerRef.current = null;
    }
    setSelectedPkg(null);
    setSelectedPkgInitialDate(undefined);
    setSelectedPkgBookingContext(null);

    const orderId = `YQ-${checkInDate.replace(/-/g, '')}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    const nowMs = Date.now();
    const newOrder: BookingOrder = BookingOrderLifecycle.create(
      {
        id: orderId,
        packageId: pkg.id,
        packageTitle: pkg.title,
        destination: pkg.destination,
        theme: pkg.theme,
        checkInDate,
        guests,
        totalPrice: pricing.snapshot.finalPayable,
        status: 'pending_payment',
        paymentExpiresAt: isStaticDemo ? undefined : nowMs + 15 * 60 * 1000,
        qrPassCode: `YQ-LOCK-${orderId.slice(-4)}`,
        couponId: appliedCoupon?.id,
        couponTitle: appliedCoupon?.title,
        couponDiscount: appliedCoupon?.discount,
        priceSnapshot: pricing.snapshot,
        pointsUsed: pricing.snapshot.pointsUsed,
        pointsDiscount: pricing.snapshot.pointsDiscount,
        pointsEarned: pricing.pointsEarned,
        travelers: selectedTravelers,
        contactPhone: selectedTravelers?.[0]?.phone,
        steps: pkg.services.map((srv, idx) => ({
          id: `${orderId}-st-${idx}`,
          day: srv.timeHint?.startsWith('D2') ? '第2天' : '第1天',
          time: srv.timeHint || '待预约',
          title: srv.title,
          merchant: srv.merchant,
          location: `${pkg.destination} · 合作履约点`,
          verified: false,
          voucherStatus: 'unused',
          code: `VRF-${1020 + idx}`,
        })),
      },
      {
        nowMs,
        reason: isStaticDemo
          ? `创建本地演示订单「${pkg.title}」，未核验实际房态或价格`
          : `已锁定「${pkg.title}」${checkInDate} 房态与优惠价，待 15 分钟内支付`,
        actor: isStaticDemo ? '静态演示' : '交易引擎',
      }
    );

    const modalFadeMs = powerSavingMode ? 120 : 240;
    bookingCloseTimerRef.current = window.setTimeout(() => {
      bookingCloseTimerRef.current = null;
      setGlobalSkeleton({
        variant: 'booking',
        label: isStaticDemo
          ? `正在生成「${pkg.title}」本地演示订单...`
          : `正在生成价格快照并锁定「${pkg.title}」房态...`,
      });

      globalSkeletonTimerRef.current = window.setTimeout(() => {
        setBookings((prev) => [newOrder, ...prev]);
        if (appliedCoupon) {
          setCoupons((prev) =>
            prev.map((c) =>
              c.id === appliedCoupon.id
                ? {
                    ...c,
                    status: 'used',
                    usedOrderId: orderId,
                    usedAt: new Date().toISOString().slice(0, 10),
                  }
                : c
            )
          );
          if (activeCouponIntent?.id === appliedCoupon.id) {
            setActiveCouponIntent(null);
          }
        }
        if (pricing.snapshot.pointsUsed > 0) {
          setPointsBalance((prev) =>
            Math.max(0, prev - pricing.snapshot.pointsUsed)
          );
        }
        setFocusedOrderId(orderId);
        setGlobalSkeleton(null);
        globalSkeletonTimerRef.current = null;
        if (isStaticDemo) {
          switchTab('itinerary');
        } else {
          setCheckoutOrderId(orderId);
        }
        pushNotification({
          category: 'trade',
          title: isStaticDemo
            ? `演示订单已生成：${pkg.title}`
            : `待支付订单已锁价：${pkg.title}`,
          message: isStaticDemo
            ? '该订单仅保存在当前浏览器，未提交真实预订；示例价格与库存未经核验。'
            : `已为您锁定 ${checkInDate} 房态与 ¥${pricing.snapshot.finalPayable.toLocaleString()} 优惠价，请在 15 分钟内完成支付。`,
          orderId,
          actionType: isStaticDemo ? 'open_itinerary' : 'open_pay',
          actionLabel: isStaticDemo ? '查看演示订单' : '立即去支付',
        });
        notify(
          isStaticDemo
            ? '本地演示订单已生成，未提交真实预订或付款。'
            : '订单已创建并锁价 15 分钟，请在收银台完成支付',
          isStaticDemo ? 'warning' : 'default'
        );
      }, 260);
    }, modalFadeMs);
  };

  const handleBookPackage = (
    pkg: PackageItem,
    checkInDate: string,
    guests: string,
    pricing: CheckoutPricingResult,
    appliedCoupon?: { id: string; title: string; discount: number },
    selectedTravelers?: OrderTravelerSnapshot[]
  ) => {
    const report = checkBookingConflicts(pkg.destination, checkInDate, pkg.duration);
    if (report.hasConflict) {
      setPendingBookingConflict({
        pkg,
        checkInDate,
        guests,
        pricing,
        appliedCoupon,
        selectedTravelers,
        report,
      });
      return;
    }
    finalizeBookPackage(
      pkg,
      checkInDate,
      guests,
      pricing,
      appliedCoupon,
      selectedTravelers
    );
  };

  const handleConfirmPayment = (orderId: string, method: PaymentMethod) => {
    if (isStaticDemo) {
      notify('静态演示版未接入支付；没有扣款或启用订单。', 'warning');
      setCheckoutOrderId(null);
      return;
    }
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      !BookingOrderLifecycle.canTransition(targetOrder.status, 'active')
    ) {
      return;
    }
    if (BookingOrderLifecycle.isDeadlineExpired(targetOrder)) {
      expireOrCancelOrder(
        orderId,
        `待付订单 ${orderId} 已超时关闭，锁定的优惠券与积分已退回`
      );
      return;
    }

    const nowMs = Date.now();
    const paidAt = new Date(nowMs).toISOString();
    const earned = targetOrder.pointsEarned ?? 0;
    const mintedPassCode =
      !targetOrder.qrPassCode || targetOrder.qrPassCode.startsWith('YQ-LOCK-')
        ? `YQ-PASS-${Math.floor(1000 + Math.random() * 9000)}`
        : targetOrder.qrPassCode;

    const transitionResult = BookingOrderLifecycle.transition(targetOrder, 'active', {
      nowMs,
      actor: '支付网关',
      reason: `实付 ¥${targetOrder.totalPrice.toLocaleString()} 成功，统一码 ${mintedPassCode} 与 ${targetOrder.steps.length} 张商户子券已签发`,
      patch: {
        paidAt,
        paymentMethod: method,
        paymentExpiresAt: undefined,
        qrPassCode: mintedPassCode,
        steps: targetOrder.steps.map((st, idx) => ({
          ...st,
          verified: false,
          voucherStatus: 'unused',
          code: st.code || `VRF-${1020 + idx}`,
        })),
      },
    });
    const activatedOrder: BookingOrder = transitionResult.order;

    setBookings((prev) =>
      prev.map((order) => (order.id === orderId ? activatedOrder : order))
    );

    if (earned > 0) {
      setPointsBalance((prev) => prev + earned);
    }

    setNotifications((prev) =>
      prev.map((n) =>
        n.orderId === orderId && n.actionType === 'open_pay' && !n.read
          ? { ...n, read: true }
          : n
      )
    );

    if (activationTimerRef.current !== null) {
      window.clearTimeout(activationTimerRef.current);
    }
    setNewlyActivatedOrderId(orderId);
    activationTimerRef.current = window.setTimeout(() => {
      setNewlyActivatedOrderId((curr) => (curr === orderId ? null : curr));
      activationTimerRef.current = null;
    }, 5200);

    setCheckoutOrderId(null);

    // 触发支付成功后的卡片翻转与凭证签发全景动效
    if (activatedOrder) {
      setPaymentSuccessOrder({
        order: activatedOrder,
        earnedPoints: earned,
        mintedPassCode,
        method,
      });
    }
    prepareTabScrollRestore('itinerary');
    tabScrollPositionsRef.current.itinerary = 0;
    const prevIdx = TAB_ORDER.indexOf(activeTabRef.current);
    const nextIdx = TAB_ORDER.indexOf('itinerary');
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    prevTabRef.current = 'itinerary';
    setActiveTab('itinerary');
    setFocusedOrderId(orderId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'itinerary');
      url.searchParams.set('order', orderId);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    pushNotification({
      category: 'trade',
      title: `支付成功：${targetOrder.packageTitle}`,
      message: `订单 ${orderId} 已实付 ¥${targetOrder.totalPrice.toLocaleString()}，统一核销码 ${mintedPassCode} 已签发生效${
        earned > 0 ? `，并返赠 +${earned} 会员积分` : ''
      }。`,
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '查看核销行程',
    });
    notify(
      earned > 0
        ? `支付成功！已签发统一核销码，并返赠 +${earned} 会员积分`
        : '支付成功！已生成全包统一核销码与商户子券'
    );
  };

  const handlePayLater = (orderId: string) => {
    setCheckoutOrderId(null);
    prepareTabScrollRestore('itinerary');
    const prevIdx = TAB_ORDER.indexOf(activeTabRef.current);
    const nextIdx = TAB_ORDER.indexOf('itinerary');
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    prevTabRef.current = 'itinerary';
    setActiveTab('itinerary');
    setFocusedOrderId(orderId);
    notify('已为您保留待支付订单 15 分钟，可在行程页或个人中心随时继续支付');
  };

  const handleToggleStepVerified = (
    orderId: string,
    stepId: string,
    overrideActorName?: string
  ) => {
    triggerHapticFeedback('verify');
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      targetOrder.status === 'pending_payment' ||
      targetOrder.status === 'refunding' ||
      targetOrder.status === 'refunded' ||
      targetOrder.status === 'cancelled'
    ) {
      notify('当前订单状态暂不可进行子券核销', 'warning');
      return;
    }
    const targetStep = targetOrder.steps.find((s) => s.id === stepId);
    if (targetStep?.voucherStatus === 'frozen' || targetStep?.voucherStatus === 'refunded') {
      notify('该子券已冻结或已退款，无法核销', 'warning');
      return;
    }
    const nextVerified = targetStep ? !targetStep.verified : true;
    const actorName =
      overrideActorName?.trim() ||
      (collabSession ? collabCompanionName.trim() || '同行伙伴' : '林栖');
    const verifiedAt = new Date().toISOString();

    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const nextSteps = order.steps.map((st) =>
          st.id === stepId
            ? {
                ...st,
                verified: nextVerified,
                voucherStatus: nextVerified ? ('used' as const) : ('unused' as const),
                verifiedBy: nextVerified ? actorName : undefined,
                verifiedAt: nextVerified ? verifiedAt : undefined,
              }
            : st
        );
        const allVerified =
          nextSteps.length > 0 && nextSteps.every((st) => st.verified);
        const nextStatus =
          order.status === 'active' || order.status === 'completed'
            ? allVerified
              ? ('completed' as const)
              : ('active' as const)
            : order.status;

        if (
          nextStatus !== order.status &&
          BookingOrderLifecycle.canTransition(order.status, nextStatus)
        ) {
          const result = BookingOrderLifecycle.transition(order, nextStatus, {
            actor: actorName,
            reason:
              nextStatus === 'completed'
                ? `全部 ${nextSteps.length} 项子券核销完成，订单流转至已完成`
                : '取消单项核销，订单回退至生效履约中',
            patch: { steps: nextSteps },
          });
          return result.order;
        }
        return {
          ...order,
          steps: nextSteps,
        };
      })
    );

    if (nextVerified && targetStep) {
      const toastPayload: CollabVerifyToast = {
        id: `${orderId}:${stepId}:${verifiedAt}`,
        orderId,
        stepId,
        stepTitle: targetStep.title,
        actorName,
        timestamp: Date.now(),
      };

      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(COLLAB_CHANNEL_NAME);
        ch.postMessage({
          type: 'COLLAB_STEP_VERIFIED',
          senderTabId: tabSenderIdRef.current,
          toast: toastPayload,
        });
        ch.close();
      }
      try {
        window.localStorage.setItem(
          COLLAB_LAST_VERIFY_STORAGE_KEY,
          JSON.stringify({
            ...toastPayload,
            senderTabId: tabSenderIdRef.current,
          })
        );
      } catch {
        // ignore storage errors
      }

      if (collabSession?.orderId === orderId) {
        pushCollabVerifyToast(toastPayload);
      }
    }

    if (!isOnline) {
      notify(
        '离线状态：核销码验证已切换至本地离线缓存，恢复网络后自动同步',
        'warning'
      );
    }
  };

  const handleCancelOrder = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (targetOrder?.status === 'pending_payment') {
      expireOrCancelOrder(
        orderId,
        isStaticDemo
          ? '已清除本机演示订单；仅回退当前浏览器内的样例券与积分记录'
          : '待支付订单已取消，锁定的优惠券与积分已退回'
      );
      return;
    }
    setRefundOrderId(orderId);
  };

  const handleDeleteOrder = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      (targetOrder.status !== 'cancelled' && targetOrder.status !== 'refunded')
    ) {
      notify('仅支持删除已取消或已退款的作废订单', 'warning');
      return;
    }

    setBookings((prev) => prev.filter((order) => order.id !== orderId));
    setNotifications((prev) => prev.filter((n) => n.orderId !== orderId));
    setButlerRequests((prev) => prev.filter((r) => r.orderId !== orderId));

    if (focusedOrderId === orderId) setFocusedOrderId(null);
    if (qrModalOrderId === orderId) setQrModalOrderId(undefined);
    if (checkoutOrderId === orderId) setCheckoutOrderId(null);
    if (refundOrderId === orderId) setRefundOrderId(null);
    if (invoiceModalState?.orderId === orderId) setInvoiceModalState(null);
    if (butlerModalState?.orderId === orderId) setButlerModalState(null);
    if (reviewOrderRequest?.orderId === orderId) setReviewOrderRequest(null);
    if (collabSession?.orderId === orderId) setCollabSession(null);
    if (newlyActivatedOrderId === orderId) {
      if (activationTimerRef.current !== null) {
        window.clearTimeout(activationTimerRef.current);
        activationTimerRef.current = null;
      }
      setNewlyActivatedOrderId(null);
    }
    dismissCollabVerifyToast(orderId);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.get('order') === orderId) {
        url.searchParams.delete('order');
        url.searchParams.delete('qr');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }

    notify(`已删除作废订单记录「${targetOrder.packageTitle}」`);
  };

  const handleSubmitRefund = (
    orderId: string,
    payload: { reason: string; disputedStepIds: string[] }
  ) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (
      !targetOrder ||
      targetOrder.status === 'pending_payment' ||
      targetOrder.status === 'cancelled' ||
      targetOrder.status === 'refunded' ||
      targetOrder.status === 'refunding'
    ) {
      return;
    }
    const quote = calculateOrderRefundQuote(targetOrder, payload.disputedStepIds);
    const nowIso = new Date().toISOString();
    const disputedTitles = targetOrder.steps
      .filter((s) => payload.disputedStepIds.includes(s.id))
      .map((s) => s.title);

    const record: OrderRefundRecord = {
      refundId: `RF-${orderId.slice(-4)}-${Math.floor(100 + Math.random() * 899)}`,
      reason: payload.reason,
      stage: payload.disputedStepIds.length > 0 ? 'disputed' : 'reviewing',
      mode: quote.mode,
      totalPaid: quote.totalPaid,
      verifiedStepsCount: quote.verifiedStepsCount,
      totalStepsCount: quote.totalStepsCount,
      verifiedDeduction: quote.verifiedDeduction,
      serviceFee: quote.serviceFee,
      disputedAmount: quote.disputedAmount,
      disputedStepIds: payload.disputedStepIds,
      disputedStepTitles: disputedTitles,
      estimatedRefundAmount: quote.estimatedRefundAmount,
      returnedCouponTitle: quote.couponReturnable ? targetOrder.couponTitle : undefined,
      returnedPoints: quote.returnedPoints,
      deductedEarnedPoints: quote.deductedEarnedPoints,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };

    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const nextSteps = order.steps.map((st) => {
          if (payload.disputedStepIds.includes(st.id) || !st.verified) {
            return { ...st, voucherStatus: 'frozen' as const };
          }
          return { ...st, voucherStatus: 'used' as const };
        });
        const result = BookingOrderLifecycle.transition(order, 'refunding', {
          actor: '售后中心',
          reason:
            payload.disputedStepIds.length > 0
              ? `发起争议仲裁与售后退款（冻结 ${payload.disputedStepIds.length} 项子券）`
              : `发起售后退款申请：${payload.reason}`,
          patch: {
            refundRecord: record,
            steps: nextSteps,
          },
        });
        return result.order;
      })
    );
    pushNotification({
      category: 'trade',
      title:
        payload.disputedStepIds.length > 0
          ? `已立案争议仲裁：${targetOrder.packageTitle}`
          : `退款申请已受理：${targetOrder.packageTitle}`,
      message: `退款单号 ${record.refundId}，预计原路退回 ¥${quote.estimatedRefundAmount.toLocaleString()}。`,
      orderId,
      actionType: 'open_refund',
      actionLabel: '查看退款进度',
    });
    notify(
      payload.disputedStepIds.length > 0
        ? `已提交争议仲裁与售后申请（冻结 ${payload.disputedStepIds.length} 项子券，预退 ¥${quote.estimatedRefundAmount.toLocaleString()}）`
        : `退款申请已受理，预计退回 ¥${quote.estimatedRefundAmount.toLocaleString()}`
    );
  };

  const handleWithdrawRefund = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status !== 'refunding') return;
    const rec = targetOrder.refundRecord;
    if (rec && (rec.stage === 'processing' || rec.stage === 'credited')) {
      notify('退款已进入原路打款清算阶段，当前不可撤回取消', 'warning');
      return;
    }
    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const allVerified =
          order.steps.length > 0 && order.steps.every((s) => s.verified);
        const restoredStatus = allVerified ? 'completed' : 'active';
        const result = BookingOrderLifecycle.transition(order, restoredStatus, {
          actor: '用户操作',
          reason: '撤回退款申请，子券解冻并恢复履约状态',
          patch: {
            refundRecord: undefined,
            steps: order.steps.map((st) => ({
              ...st,
              voucherStatus: st.verified ? ('used' as const) : ('unused' as const),
            })),
          },
        });
        return result.order;
      })
    );
    setRefundOrderId(null);
    setNotifications((prev) =>
      prev.map((n) =>
        n.orderId === orderId && n.actionType === 'open_refund' && !n.read
          ? { ...n, read: true }
          : n
      )
    );
    pushNotification({
      category: 'itinerary',
      title: `已撤回退款恢复出行：${targetOrder?.packageTitle ?? orderId}`,
      message: '子券已解冻并恢复正常核销权限，祝您旅途愉快。',
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '返回行程',
    });
    notify('已撤回退款申请，子券已解冻并恢复正常出行核销');
  };

  const handleAdvanceRefund = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    const rec = targetOrder?.refundRecord;
    if (!targetOrder || !rec) return;
    const nowIso = new Date().toISOString();

    if (rec.stage === 'submitted' || rec.stage === 'reviewing' || rec.stage === 'disputed') {
      setBookings((prev) =>
        prev.map((order) =>
          order.id === orderId && order.refundRecord
            ? {
                ...order,
                refundRecord: {
                  ...order.refundRecord,
                  stage: 'processing',
                  updatedAt: nowIso,
                },
              }
            : order
        )
      );
      pushNotification({
        category: 'trade',
        title: `退款复核通过进入打款：${targetOrder.packageTitle}`,
        message: `退款单 ${rec.refundId} 已进入原路打款清算，预计退回 ¥${rec.estimatedRefundAmount.toLocaleString()}。`,
        orderId,
        actionType: 'open_refund',
        actionLabel: '追踪打款进度',
      });
      notify('平台与商户复核通过，已进入原路打款清算阶段');
      return;
    }

    if (rec.stage === 'processing') {
      const disputedSet = new Set(rec.disputedStepIds);
      const nextRefundedRecord = {
        ...rec,
        stage: 'credited' as const,
        updatedAt: nowIso,
        creditedAt: nowIso,
      };
      const simulatedOrder: BookingOrder = {
        ...targetOrder,
        status: 'refunded',
        refundRecord: nextRefundedRecord,
      };
      const shouldVoidInvoice = Boolean(
        targetOrder.invoiceRecord &&
          !getOrderInvoiceableInfo(simulatedOrder).eligible
      );

      setBookings((prev) =>
        prev.map((order) => {
          if (order.id !== orderId || !order.refundRecord) return order;
          const result = BookingOrderLifecycle.transition(order, 'refunded', {
            actor: '清算系统',
            reason: `退款 ¥${rec.estimatedRefundAmount.toLocaleString()} 已原路到账闭环${
              shouldVoidInvoice ? '，原电子发票已自动冲红作废' : ''
            }`,
            patch: {
              steps: order.steps.map((st) =>
                !st.verified || disputedSet.has(st.id)
                  ? { ...st, voucherStatus: 'refunded' as const }
                  : st
              ),
              refundRecord: {
                ...order.refundRecord,
                stage: 'credited',
                updatedAt: nowIso,
                creditedAt: nowIso,
              },
              invoiceRecord:
                shouldVoidInvoice && order.invoiceRecord
                  ? { ...order.invoiceRecord, status: 'voided' }
                  : order.invoiceRecord,
            },
          });
          return result.order;
        })
      );

      if (rec.returnedCouponTitle && targetOrder.couponId) {
        setCoupons((prev) =>
          prev.map((c) =>
            c.id === targetOrder.couponId
              ? { ...c, status: 'available', usedOrderId: undefined, usedAt: undefined }
              : c
          )
        );
      }

      const netPointsDelta = rec.returnedPoints - rec.deductedEarnedPoints;
      if (netPointsDelta !== 0) {
        setPointsBalance((prev) => Math.max(0, prev + netPointsDelta));
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.orderId === orderId && n.actionType === 'open_refund' && !n.read
            ? { ...n, read: true }
            : n
        )
      );

      pushNotification({
        category: 'trade',
        title: `退款已原路到账 ¥${rec.estimatedRefundAmount.toLocaleString()}`,
        message: `订单 ${targetOrder.packageTitle} 售后已闭环${
          rec.returnedCouponTitle ? `，「${rec.returnedCouponTitle}」已退回卡包` : ''
        }${shouldVoidInvoice ? '，原电子发票已自动冲红作废' : ''}。`,
        orderId,
        actionType: 'open_refund',
        actionLabel: '查看退款明细',
      });
      notify(
        `退款 ¥${rec.estimatedRefundAmount.toLocaleString()} 已原路到账${
          rec.returnedCouponTitle ? '，优惠券已退回卡包' : ''
        }${shouldVoidInvoice ? '，原发票已冲红' : ''}`
      );
    }
  };

  const handleUpdateOrderSteps = (
    orderId: string,
    nextSteps: ItineraryStep[],
    customMessage?: string
  ) => {
    setBookings((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, steps: nextSteps } : order
      )
    );
    if (customMessage !== '') {
      notify(customMessage ?? '已按 AI 智能重组顺序更新剩余行程节点');
    }
  };

  const applyReschedule = (
    orderId: string,
    stepId: string,
    newDate: string,
    newTime: string
  ) => {
    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;

        const baseMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(order.checkInDate);
        const nextMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(newDate);
        let nextCheckIn = order.checkInDate;
        let nextDayLabel = '第1天';

        if (baseMatch && nextMatch) {
          const baseDate = new Date(
            Number(baseMatch[1]),
            Number(baseMatch[2]) - 1,
            Number(baseMatch[3])
          );
          const targetDate = new Date(
            Number(nextMatch[1]),
            Number(nextMatch[2]) - 1,
            Number(nextMatch[3])
          );
          const dayDiff = Math.round(
            (targetDate.getTime() - baseDate.getTime()) / (24 * 60 * 60 * 1000)
          );

          if (dayDiff >= 0 && dayDiff <= 3) {
            nextDayLabel = `第${dayDiff + 1}天`;
          } else {
            nextCheckIn = newDate;
            nextDayLabel = '第1天';
          }
        } else {
          nextCheckIn = newDate;
        }

        return {
          ...order,
          checkInDate: nextCheckIn,
          steps: order.steps.map((st) =>
            st.id === stepId
              ? { ...st, day: nextDayLabel, time: newTime }
              : st
          ),
        };
      })
    );
    pushNotification({
      category: 'itinerary',
      title: '行程时间已微调',
      message: `订单 ${orderId} 服务节点已成功改期至 ${newDate} ${newTime}。`,
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '查看最新行程',
    });
    notify(`已调整行程时间至 ${newDate} ${newTime}`);
  };

  const handleRescheduleStep = (
    orderId: string,
    stepId: string,
    newDate: string,
    newTime: string
  ) => {
    const targetOrder = bookings.find((b) => b.id === orderId);
    const targetStep = targetOrder?.steps.find((s) => s.id === stepId);
    const otherActiveOrders = bookings.filter(
      (b) =>
        b.id !== orderId &&
        b.status !== 'cancelled' &&
        b.status !== 'refunded'
    );

    // 收集其他已有订单覆盖的日期与该日期上的服务时间点
    const overlappingOrders: {
      order: BookingOrder;
      sameDateSteps: { title: string; time: string; minutes: number | null }[];
    }[] = [];

    otherActiveOrders.forEach((other) => {
      const sameDateSteps = other.steps
        .filter((st) => getOrderStepDateYmd(other.checkInDate, st.day) === newDate)
        .map((st) => ({
          title: st.title,
          time: st.time,
          minutes: parseTimeToMinutes(st.time),
        }));

      if (other.checkInDate === newDate || sameDateSteps.length > 0) {
        overlappingOrders.push({ order: other, sameDateSteps });
      }
    });

    if (overlappingOrders.length > 0 && targetOrder && targetStep) {
      const primaryOverlap = overlappingOrders[0];
      const requestedMin = parseTimeToMinutes(newTime);
      const occupiedMinutesOnDate = overlappingOrders
        .flatMap((item) => item.sameDateSteps.map((s) => s.minutes))
        .filter((m): m is number => m !== null);

      const hasCloseTimeOverlap =
        requestedMin !== null &&
        occupiedMinutesOnDate.some((m) => Math.abs(m - requestedMin) <= 90);

      // 1) 计算同日安全错峰时段（距同日其他订单节点 >= 120 分钟）
      const candidateTimes = ['09:00', '10:30', '13:30', '16:00', '19:30', '20:30'];
      const sameDaySafeTime = candidateTimes.find((cand) => {
        const candMin = parseTimeToMinutes(cand);
        if (candMin === null) return false;
        return occupiedMinutesOnDate.every((m) => Math.abs(m - candMin) >= 120);
      });

      // 2) 计算最近一个无任何已存在订单重叠的空闲日期
      const allOtherDates = new Set<string>();
      otherActiveOrders.forEach((other) => {
        allOtherDates.add(other.checkInDate);
        other.steps.forEach((st) => {
          allOtherDates.add(getOrderStepDateYmd(other.checkInDate, st.day));
        });
      });

      let nextFreeDate = addDaysToYmd(newDate, 1);
      for (let offset = 1; offset <= 14; offset++) {
        const candDate = addDaysToYmd(newDate, offset);
        if (!allOtherDates.has(candDate)) {
          nextFreeDate = candDate;
          break;
        }
      }

      const useSameDayPrimary = hasCloseTimeOverlap && Boolean(sameDaySafeTime);
      const suggestedDate = useSameDayPrimary ? newDate : nextFreeDate;
      const suggestedTime = useSameDayPrimary && sameDaySafeTime ? sameDaySafeTime : newTime;
      const suggestionReason = useSameDayPrimary
        ? `同日错峰微调，与已有节点间隔 2 小时以上`
        : `顺延至最近无其他订单冲突的空闲日期`;

      const conflictStepsSummary =
        primaryOverlap.sameDateSteps.length > 0
          ? primaryOverlap.sameDateSteps
              .map((s) => `${s.time} ${s.title}`)
              .slice(0, 2)
              .join('、')
          : `${primaryOverlap.order.checkInDate} 入住首日`;

      const optimalPlan = findOptimalRescheduleWindow({
        targetOrder,
        targetStep,
        otherActiveOrders,
        requestedDate: newDate,
        requestedTime: newTime,
      });

      setRescheduleConflictPrompt({
        orderId,
        orderTitle: targetOrder.packageTitle,
        stepId,
        stepTitle: targetStep.title,
        requestedDate: newDate,
        requestedTime: newTime,
        conflictOrderTitle: primaryOverlap.order.packageTitle,
        conflictOrderDate: primaryOverlap.order.checkInDate,
        conflictStepsSummary,
        hasCloseTimeOverlap,
        suggestedDate,
        suggestedTime,
        suggestionReason,
        altDate: useSameDayPrimary ? nextFreeDate : undefined,
        altTime: useSameDayPrimary ? newTime : undefined,
        optimalPlan,
      });
      return;
    }

    applyReschedule(orderId, stepId, newDate, newTime);
  };

  const awardReviewBonusForPackage = (packageId: string): boolean => {
    if (typeof window === 'undefined') return false;
    try {
      const current = rewardedReviewPackagesRef.current;
      if (current.includes(packageId)) return false;
      const next = [...current, packageId];
      setRewardedReviewPackages(next);
      window.localStorage.setItem(
        REVIEW_REWARDED_PKGS_STORAGE_KEY,
        JSON.stringify(next)
      );
      setPointsBalance((prev) => prev + 30);
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmitOrderReview = (orderId: string, review: BookingReview) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    const pulseTheme: ThemeKey | 'neutral' = targetOrder?.theme ?? appTheme;
    const isFirstOrderReview = Boolean(targetOrder && !targetOrder.review);

    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        if (
          order.status !== 'completed' &&
          BookingOrderLifecycle.canTransition(order.status, 'completed')
        ) {
          return BookingOrderLifecycle.transition(order, 'completed', {
            actor: '度假旅客',
            reason: `提交 ${review.rating}.0 星度假评价，行程正式完结归档`,
            patch: { review },
          }).order;
        }
        return {
          ...order,
          review,
        };
      })
    );

    if (reviewFeedbackTimerRef.current !== null) {
      window.clearTimeout(reviewFeedbackTimerRef.current);
    }
    setReviewFeedbackPulse({
      id: Date.now(),
      theme: pulseTheme,
      rating: review.rating,
    });
    reviewFeedbackTimerRef.current = window.setTimeout(() => {
      reviewFeedbackTimerRef.current = null;
      setReviewFeedbackPulse(null);
    }, powerSavingMode ? 320 : 1450);

    const grantedBonus =
      isFirstOrderReview && targetOrder
        ? awardReviewBonusForPackage(targetOrder.packageId)
        : false;
    notify(
      grantedBonus
        ? '评价已提交并同步榜单 · 赠送 +30 云栖积分'
        : '评价已提交，您的度假偏好与推荐榜单已同步更新'
    );
  };

  const handleSyncDirectReview = (review: PackageReviewItem) => {
    const completedUnreviewed = bookingsRef.current.find(
      (b) =>
        b.packageId === review.packageId &&
        b.status !== 'cancelled' &&
        isOrderCompleted(b) &&
        !b.review
    );
    if (completedUnreviewed) {
      const syncedReview: BookingReview = {
        rating: review.rating,
        comment: review.comment,
        tags: review.aspectTags,
        dimensions: {
          service: review.dimensions.service,
          environment: review.dimensions.environment,
          transport: review.dimensions.transport ?? review.dimensions.service,
          facilities: review.dimensions.facilities,
        },
        companionType: review.companionType,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setBookings((prev) =>
        prev.map((order) => {
          if (order.id !== completedUnreviewed.id) return order;
          if (
            order.status !== 'completed' &&
            BookingOrderLifecycle.canTransition(order.status, 'completed')
          ) {
            return BookingOrderLifecycle.transition(order, 'completed', {
              actor: '度假旅客',
              reason: `详情页评价同步回写 ${review.rating}.0 星，行程完结归档`,
              patch: { review: syncedReview },
            }).order;
          }
          return { ...order, review: syncedReview };
        })
      );
    }
    const grantedBonus = awardReviewBonusForPackage(review.packageId);
    if (grantedBonus) {
      notify('评价已同步全站评分 · 赠送 +30 云栖积分');
    }
    const activeUser = firebaseUserRef.current;
    if (activeUser && cloudHydratedUidRef.current === activeUser.uid) {
      void publishPublicPackageReviewToCloud(activeUser.uid, review).catch(
        (err) =>
          setAsyncCloudError(
            err instanceof Error ? err : new Error(String(err))
          )
      );
    }
  };

  const handleAddOrderPhoto = (orderId: string, photo: OrderMemoryPhoto) => {
    setBookings((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              photos: [photo, ...(order.photos ?? [])],
            }
          : order
      )
    );
  };

  const handleUpdateOrderPhoto = (
    orderId: string,
    photoId: string,
    patch: Partial<Pick<OrderMemoryPhoto, 'day' | 'caption'>>
  ) => {
    setBookings((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              photos: (order.photos ?? []).map((ph) =>
                ph.id === photoId ? { ...ph, ...patch } : ph
              ),
            }
          : order
      )
    );
  };

  const handleDeleteOrderPhoto = (orderId: string, photoId: string) => {
    setBookings((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              photos: (order.photos ?? []).filter((ph) => ph.id !== photoId),
            }
          : order
      )
    );
  };

  const handleSaveStepMemo = (
    orderId: string,
    stepId: string,
    memo: StepPersonalMemo | null
  ) => {
    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const nextMemos = { ...(order.stepMemos ?? {}) };
        if (memo === null) {
          delete nextMemos[stepId];
        } else {
          nextMemos[stepId] = memo;
        }
        return {
          ...order,
          stepMemos: Object.keys(nextMemos).length > 0 ? nextMemos : undefined,
        };
      })
    );
    notify(
      memo === null
        ? itineraryLocale === 'en'
          ? 'Step memo cleared'
          : '已清空节点个人备忘录'
        : itineraryLocale === 'en'
        ? 'Step memo saved to order'
        : '个人备忘录已保存至订单元数据'
    );
  };

  const handleCreateCollabInvite = (
    order: BookingOrder,
    inviterName = '林栖'
  ): CollabInviteSession & { url: string } => {
    const token = `INV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    const cleanInviter = inviterName.trim() || '林栖';

    try {
      window.localStorage.setItem(
        `yunqi_invite_${token}`,
        JSON.stringify({
          token,
          orderId: order.id,
          inviterName: cleanInviter,
          expiresAt,
          order,
        })
      );
    } catch {
      // ignore storage quota errors
    }

    const urlObj = new URL(window.location.href);
    urlObj.searchParams.set('tab', 'itinerary');
    urlObj.searchParams.set('order', order.id);
    urlObj.searchParams.set('invite', token);
    urlObj.searchParams.set('exp', String(expiresAt));
    urlObj.searchParams.set('inviter', cleanInviter);

    return {
      token,
      orderId: order.id,
      inviterName: cleanInviter,
      expiresAt,
      url: urlObj.toString(),
    };
  };

  const handlePreviewCollabLink = (session: CollabInviteSession) => {
    const urlObj = new URL(window.location.href);
    urlObj.searchParams.set('tab', 'itinerary');
    urlObj.searchParams.set('order', session.orderId);
    urlObj.searchParams.set('invite', session.token);
    urlObj.searchParams.set('exp', String(session.expiresAt));
    urlObj.searchParams.set('inviter', session.inviterName);
    window.history.replaceState(
      null,
      '',
      `${urlObj.pathname}${urlObj.search}${urlObj.hash}`
    );

    prepareTabScrollRestore('itinerary');
    const prevIdx = TAB_ORDER.indexOf(activeTabRef.current);
    const nextIdx = TAB_ORDER.indexOf('itinerary');
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    prevTabRef.current = 'itinerary';
    setActiveTab('itinerary');
    setFocusedOrderId(session.orderId);
    setCollabSession(session);
    notify(`已切换至「${session.inviterName}」邀请的同伴协同视图`);
  };

  const handleExitCollabSession = () => {
    const urlObj = new URL(window.location.href);
    urlObj.searchParams.delete('invite');
    urlObj.searchParams.delete('exp');
    urlObj.searchParams.delete('inviter');
    window.history.replaceState(
      null,
      '',
      `${urlObj.pathname}${urlObj.search}${urlObj.hash}`
    );
    setCollabSession(null);
    setFocusedOrderId(null);
    notify('已退出同伴协同视角，恢复全部个人行程');
  };

  const handleToggleStoryLike = (storyId: string) => {
    setStories((prev) =>
      prev.map((st) =>
        st.id === storyId
          ? {
              ...st,
              liked: !st.liked,
              likes: st.liked ? st.likes - 1 : st.likes + 1,
            }
          : st
      )
    );
    setSelectedStory((curr) =>
      curr && curr.id === storyId
        ? {
            ...curr,
            liked: !curr.liked,
            likes: curr.liked ? curr.likes - 1 : curr.likes + 1,
          }
        : curr
    );
  };

  const handlePublishStory = (story: GuestStory) => {
    setStories((prev) => [story, ...prev]);
    notify('游记已发布到「他们去过」');
  };

  const activeBookingCount = bookings.filter((b) => b.status === 'active').length;
  const currentTabIndex = TAB_ORDER.indexOf(activeTab);
  const canSwipePrev = currentTabIndex > 0;
  const canSwipeNext = currentTabIndex < TAB_ORDER.length - 1;
  const activeCheckoutOrder = useMemo(
    () =>
      checkoutOrderId
        ? bookings.find((b) => b.id === checkoutOrderId) ?? null
        : null,
    [checkoutOrderId, bookings]
  );
  const activeRefundOrder = useMemo(
    () =>
      refundOrderId
        ? bookings.find((b) => b.id === refundOrderId) ?? null
        : null,
    [refundOrderId, bookings]
  );
  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const issuedInvoicesCount = useMemo(
    () => bookings.filter((b) => Boolean(b.invoiceRecord)).length,
    [bookings]
  );
  const invoiceableOrdersCount = useMemo(
    () =>
      bookings.filter(
        (b) => !b.invoiceRecord && getOrderInvoiceableInfo(b).eligible
      ).length,
    [bookings]
  );

  const handleSaveTraveler = (profile: TravelerProfile) => {
    setTravelers((prev) => {
      const exists = prev.some((t) => t.id === profile.id);
      const next = exists
        ? prev.map((t) => (t.id === profile.id ? profile : t))
        : [...prev, profile];
      return next;
    });
    notify(`已保存常用出行人「${profile.name}」`);
  };

  const handleDeleteTraveler = (id: string) => {
    setTravelers((prev) => prev.filter((t) => t.id !== id));
    notify('已移除该常用出行人档案');
  };

  const handleSetDefaultTraveler = (id: string) => {
    setTravelers((prev) =>
      prev.map((t) => ({ ...t, isDefault: t.id === id }))
    );
    notify('已更新默认下单出行人');
  };

  const handleIssueInvoice = (orderId: string, record: OrderInvoiceRecord) => {
    const target = bookingsRef.current.find((b) => b.id === orderId);
    setBookings((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, invoiceRecord: record } : o))
    );
    setNotifications((prev) =>
      prev.map((n) =>
        n.orderId === orderId && n.actionType === 'open_invoice' && !n.read
          ? { ...n, read: true }
          : n
      )
    );
    pushNotification({
      category: 'invoice',
      title: `电子普通发票已开具：¥${record.amount.toLocaleString()}`,
      message: `订单 ${target?.packageTitle ?? orderId} 发票（No.${record.invoiceNo.slice(-6)}）已开具，PDF 版式已发送至 ${record.email}。`,
      orderId,
      actionType: 'open_invoice',
      actionLabel: '查看电子发票',
    });
    notify(`电子发票已开具并发送至 ${record.email}`);
  };

  const handleSaveInvoiceTitle = (title: InvoiceTitle) => {
    const existed = invoiceTitles.some((t) => t.id === title.id);
    setInvoiceTitles((prev) => {
      const existsInPrev = prev.some((t) => t.id === title.id);
      const shouldBeDefault = Boolean(title.isDefault) || prev.length === 0;
      if (existsInPrev) {
        return prev.map((t) => {
          if (t.id === title.id) {
            return { ...title, isDefault: shouldBeDefault || t.isDefault };
          }
          return shouldBeDefault ? { ...t, isDefault: false } : t;
        });
      }
      const next = shouldBeDefault
        ? prev.map((t) => ({ ...t, isDefault: false }))
        : prev;
      return [{ ...title, isDefault: shouldBeDefault }, ...next].slice(0, 20);
    });
    notify(
      existed
        ? `已更新发票抬头「${title.name}」`
        : `已新增发票抬头「${title.name}」`
    );
  };

  const handleDeleteInvoiceTitle = (id: string) => {
    const target = invoiceTitles.find((t) => t.id === id);
    setInvoiceTitles((prev) => {
      const removed = prev.find((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      if (removed?.isDefault && next.length > 0 && !next.some((t) => t.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next;
    });
    if (target) {
      notify(`已删除发票抬头「${target.name}」`);
    }
  };

  const handleSetDefaultInvoiceTitle = (id: string) => {
    const target = invoiceTitles.find((t) => t.id === id);
    setInvoiceTitles((prev) =>
      prev.map((t) => ({
        ...t,
        isDefault: t.id === id,
      }))
    );
    if (target) {
      notify(`已将「${target.name}」设为默认开票抬头`);
    }
  };

  const handleDispatchButlerRequest = (payload: {
    order?: BookingOrder | null;
    pkg?: PackageItem | null;
    stepId?: string;
    category: ButlerServiceCategory;
    title: string;
    note: string;
    scheduledTime?: string;
  }): ButlerServiceRequest => {
    const targetOrder = payload.order ?? null;
    const targetPkg = targetOrder ? null : payload.pkg ?? null;
    const butler = resolveButlerForContext({
      order: targetOrder,
      pkg: targetPkg,
      bookings: bookingsRef.current,
      browsingHistory,
      vacationPersona,
    });
    const matchedStep =
      targetOrder && payload.stepId
        ? targetOrder.steps.find((s) => s.id === payload.stepId)
        : undefined;
    const nowIso = new Date().toISOString();
    const reply = buildSmartButlerReply({
      butler,
      category: payload.category,
      userText: payload.note,
      order: targetOrder,
      pkg: targetPkg,
      travelers,
      bookings: bookingsRef.current,
      browsingHistory,
      vacationPersona,
      currentTheme: appTheme === 'neutral' ? undefined : appTheme,
    });

    const destination =
      targetOrder?.destination ??
      targetPkg?.destination ??
      butler.destinations[0];
    const requestId = `btl-${Date.now()}-${Math.floor(Math.random() * 999)}`;

    const newRequest: ButlerServiceRequest = {
      id: requestId,
      butlerId: butler.id,
      butlerName: butler.name,
      orderId: targetOrder?.id,
      packageId: targetOrder?.packageId ?? targetPkg?.id,
      packageTitle: targetOrder?.packageTitle ?? targetPkg?.title,
      destination,
      stepId: matchedStep?.id,
      stepTitle: matchedStep?.title,
      category: payload.category,
      title: payload.title,
      note: payload.note,
      status: 'in_progress',
      scheduledTime: payload.scheduledTime ?? reply.scheduledTime,
      dispatchSummary: isStaticDemo
        ? '本机演示记录 · 未联系商家或安排真实服务'
        : reply.dispatchSummary,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [
        {
          id: `bm-u-${Date.now()}`,
          sender: 'user',
          text: payload.note,
          createdAt: nowIso,
        },
        {
          id: `bm-b-${Date.now() + 1}`,
          sender: 'butler',
          text: isStaticDemo
            ? `${reply.replyText}\n\n静态演示：这条请求仅保存在本机，尚未联系商家或安排真实服务。`
            : reply.replyText,
          createdAt: new Date(Date.now() + 1000).toISOString(),
          tag: isStaticDemo ? '本机演示记录' : '正在安排调度',
          emotion:
            payload.category === 'dining'
              ? 'warm'
              : payload.category === 'photo'
              ? 'enthusiastic'
              : payload.category === 'consult'
              ? 'thoughtful'
              : 'reassuring',
          emotionLabel:
            payload.category === 'dining'
              ? '温情伴候'
              : payload.category === 'photo'
              ? '欣喜筹备'
              : payload.category === 'consult'
              ? '细致规划'
              : '稳妥受理',
        },
      ],
    };

    setButlerRequests((prev) => [newRequest, ...prev].slice(0, 30));
    pushNotification({
      category: 'itinerary',
      title: isStaticDemo
        ? `演示服务请求已保存：${payload.title}`
        : `管家 ${butler.name} 已接单：${payload.title}`,
      message: isStaticDemo
        ? '仅保存在本机演示数据中；未联系商家或安排真实服务。'
        : reply.dispatchSummary,
      orderId: targetOrder?.id,
      actionType: 'open_butler',
      actionLabel: isStaticDemo ? '查看演示记录' : '查看管家进度',
    });
    notify(
      isStaticDemo
        ? '演示请求已保存到本机；未联系商家或安排真实服务。'
        : `已派单给驻地管家 ${butler.name}：${reply.dispatchSummary}`
    );

    // 异步调用服务端 Gemini API 获取目的地实时天气、交通状况分析与应对建议
    void fetchButlerServiceAdvisory({
      destination,
      theme: targetOrder?.theme ?? targetPkg?.theme ?? butler.theme,
      category: payload.category,
      userNote: payload.note,
      packageTitle: targetOrder?.packageTitle ?? targetPkg?.title,
      checkInDate: targetOrder?.checkInDate,
      scheduledTime: payload.scheduledTime ?? reply.scheduledTime,
      butlerName: butler.name,
      vacationPersona,
      travelers,
    })
      .then((advisory) => {
        const tsIso = new Date().toISOString();
        setButlerRequests((prev) =>
          prev.map((req) =>
            req.id === requestId
              ? {
                  ...req,
                  updatedAt: tsIso,
                  messages: [
                    ...req.messages,
                    {
                      id: `bm-ai-${Date.now()}`,
                      sender: 'butler',
                      text: advisory.advisoryText,
                      createdAt: tsIso,
                      tag: '实时气象与交通研判',
                      emotion: advisory.emotion || 'attentive',
                      emotionLabel: advisory.emotionLabel || '贴心叮嘱',
                    },
                  ],
                }
              : req
          )
        );
      })
      .catch((err) => {
        const errMsg =
          err instanceof Error
            ? err.message
            : '实时气象与交通研判服务暂不可用';
        const tsIso = new Date().toISOString();
        setButlerRequests((prev) =>
          prev.map((req) =>
            req.id === requestId
              ? {
                  ...req,
                  updatedAt: tsIso,
                  messages: [
                    ...req.messages,
                    {
                      id: `bm-ai-err-${Date.now()}`,
                      sender: 'butler',
                      text: `【实时气象与交通研判暂未连线】：${errMsg}`,
                      createdAt: tsIso,
                      tag: '实时研判提示',
                      emotion: 'attentive',
                      emotionLabel: '轻声提示',
                    },
                  ],
                }
              : req
          )
        );
      });

    return newRequest;
  };

  const handleReplyButlerRequest = (requestId: string, text: string) => {
    const nowIso = new Date().toISOString();
    const target = butlerRequests.find((r) => r.id === requestId);
    if (!target) return;
    const order = target.orderId
      ? bookingsRef.current.find((b) => b.id === target.orderId) ?? null
      : null;
    const pkg =
      !order && target.packageId
        ? PACKAGES.find((p) => p.id === target.packageId) ?? null
        : null;
    const butler = resolveButlerForContext({
      order,
      pkg,
      destination: target.destination,
      bookings: bookingsRef.current,
      browsingHistory,
      vacationPersona,
    });
    const followUp = buildSmartButlerReply({
      butler,
      category: target.category,
      userText: text,
      order,
      pkg,
      travelers,
      bookings: bookingsRef.current,
      browsingHistory,
      vacationPersona,
      currentTheme: appTheme === 'neutral' ? undefined : appTheme,
    });

    setButlerRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        return {
          ...req,
          status: req.status === 'accepted' ? 'in_progress' : req.status,
          dispatchSummary: isStaticDemo
            ? '本机演示记录 · 未联系商家或安排真实服务'
            : followUp.dispatchSummary,
          updatedAt: nowIso,
          messages: [
            ...req.messages,
            {
              id: `bm-u-${Date.now()}`,
              sender: 'user',
              text,
              createdAt: nowIso,
            },
            {
              id: `bm-b-${Date.now() + 1}`,
              sender: 'butler',
              text: isStaticDemo
                ? `${followUp.replyText}\n\n静态演示：建议仅作参考，未向商家发送或安排实际服务。`
                : followUp.replyText,
              createdAt: new Date(Date.now() + 900).toISOString(),
              tag: isStaticDemo ? '本机演示回复' : '管家实时回复',
              emotion:
                target.category === 'dining'
                  ? 'warm'
                  : target.category === 'photo'
                  ? 'enthusiastic'
                  : 'reassuring',
              emotionLabel:
                target.category === 'dining'
                  ? '温情关切'
                  : target.category === 'photo'
                  ? '欣喜筹备'
                  : '稳妥跟进',
            },
          ],
        };
      })
    );
    notify(
      isStaticDemo
        ? '演示管家已在本机生成参考回复，未向商家发送需求。'
        : `管家 ${butler.name} 已回复您的补充需求`
    );

    if (
      !isStaticDemo &&
      /天气|雨|交通|路况|车|接驳|怎么去|几点|路线|建议|风|降温/.test(text)
    ) {
      void fetchButlerServiceAdvisory({
        destination: target.destination,
        theme: order?.theme ?? pkg?.theme ?? butler.theme,
        category: target.category,
        userNote: text,
        packageTitle: target.packageTitle,
        checkInDate: order?.checkInDate,
        scheduledTime: target.scheduledTime,
        butlerName: butler.name,
        vacationPersona,
        travelers,
      })
        .then((advisory) => {
          const tsIso = new Date().toISOString();
          setButlerRequests((prev) =>
            prev.map((req) =>
              req.id === requestId
                ? {
                    ...req,
                    updatedAt: tsIso,
                    messages: [
                      ...req.messages,
                      {
                        id: `bm-ai-followup-${Date.now()}`,
                        sender: 'butler',
                        text: advisory.advisoryText,
                        createdAt: tsIso,
                        tag: '实时气象与交通研判',
                        emotion: advisory.emotion || 'attentive',
                        emotionLabel: advisory.emotionLabel || '贴心叮嘱',
                      },
                    ],
                  }
                : req
            )
          );
        })
        .catch(() => {
          // 追问附加研判失败时不打断已有回复
        });
    }
  };

  const handleUpdateButlerRequestStatus = (
    requestId: string,
    status: ButlerRequestStatus
  ) => {
    const target = butlerRequests.find((r) => r.id === requestId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const statusLabel = BUTLER_STATUS_META[status].label;
    const autoNote =
      isStaticDemo
        ? `演示状态已切换为「${statusLabel}」。此操作仅更新本机样例记录，不代表商家已确认或服务已履约。`
        : status === 'ready'
        ? `您的「${target.title}」已全部安排妥当，服务车队与合作点位均已就位，届时直接出示核销码即可。`
        : status === 'completed'
        ? `本次管家服务已确认完成，祝您在${target.destination}度假愉快！`
        : status === 'cancelled'
        ? `已按您的要求撤回本次服务请求，如需重新预约随时呼叫我。`
        : `已进入调度流程，正在为您协调${target.destination}现场资源。`;

    setButlerRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        return {
          ...req,
          status,
          updatedAt: nowIso,
          dispatchSummary:
            isStaticDemo
              ? `本机演示状态：${statusLabel} · 未发生真实服务履约`
              : status === 'ready'
              ? `${req.destination}现场点位已就绪`
              : status === 'completed'
              ? '已确认履约完成'
              : status === 'cancelled'
              ? '用户已撤回'
              : req.dispatchSummary,
          messages: [
            ...req.messages,
            {
              id: `bm-sys-${Date.now()}`,
              sender: 'butler',
              text: autoNote,
              createdAt: nowIso,
              tag: statusLabel,
              emotion:
                status === 'ready'
                  ? 'reassuring'
                  : status === 'completed'
                  ? 'happy'
                  : status === 'cancelled'
                  ? 'warm'
                  : 'reassuring',
              emotionLabel:
                status === 'ready'
                  ? '专业就绪'
                  : status === 'completed'
                  ? '圆满完结'
                  : status === 'cancelled'
                  ? '温情回应'
                  : '调度跟进',
            },
          ],
        };
      })
    );

    if (status === 'ready') {
      pushNotification({
        category: 'itinerary',
        title: isStaticDemo
          ? `演示状态已更新：${target.title}`
          : `管家安排已就绪：${target.title}`,
        message: autoNote,
        orderId: target.orderId,
        actionType: 'open_butler',
        actionLabel: '查看管家详情',
      });
    }
    notify(
      isStaticDemo
        ? `${target.title}：已更新本机演示状态，未发生真实服务履约。`
        : `${target.title}：${statusLabel}`
    );
  };

  const handleNotificationAction = (item: AppNotification) => {
    setNotificationsOpen(false);
    const linkedOrder = item.orderId
      ? bookingsRef.current.find((b) => b.id === item.orderId)
      : undefined;

    switch (item.actionType) {
      case 'open_pay': {
        if (linkedOrder && linkedOrder.status === 'pending_payment') {
          openPayModal(linkedOrder.id);
        } else {
          if (linkedOrder) setFocusedOrderId(linkedOrder.id);
          switchTab('itinerary');
          if (item.orderId && !linkedOrder) {
            notify('该待付订单已取消或移除', 'warning');
          }
        }
        break;
      }
      case 'open_refund':
        if (
          linkedOrder &&
          (linkedOrder.status === 'refunding' || linkedOrder.status === 'refunded')
        ) {
          openRefundModal(linkedOrder.id);
        } else if (linkedOrder) {
          setFocusedOrderId(linkedOrder.id);
          switchTab('itinerary');
          notify('该订单退款申请已撤回或已恢复履约，已定位至当前行程');
        } else {
          switchTab('profile');
        }
        break;
      case 'open_invoice':
        openInvoiceModal(linkedOrder ? linkedOrder.id : null);
        break;
      case 'open_butler':
        setButlerModalState({ orderId: linkedOrder ? linkedOrder.id : null });
        break;
      case 'open_coupons':
        switchTab('profile');
        window.setTimeout(() => {
          document
            .getElementById('profile-coupons')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 260);
        break;
      case 'open_itinerary':
      default:
        if (linkedOrder) setFocusedOrderId(linkedOrder.id);
        switchTab('itinerary');
        break;
    }
  };

  const anyModalOpen = Boolean(
    selectedPkg ||
      posterTargetPkg ||
      aiPlannerOpen ||
      searchOpen ||
      settingsOpen ||
      notificationsOpen ||
      travelersOpen ||
      invoiceModalState ||
      butlerModalState ||
      selectedStory ||
      storyComposerOpen ||
      activeCheckoutOrder ||
      activeRefundOrder ||
      paymentSuccessOrder ||
      qrModalOrderId !== undefined ||
      rescheduleConflictPrompt ||
      pendingBookingConflict
  );

  const activeButlerCount = useMemo(
    () =>
      butlerRequests.filter(
        (r) => r.status !== 'completed' && r.status !== 'cancelled'
      ).length,
    [butlerRequests]
  );

  // 服务履约期判定：存在进行中管家工单，或存在生效履约中/售后中的订单
  const isInServiceFulfillmentPeriod = useMemo(
    () =>
      !isStaticDemo &&
      (activeButlerCount > 0 ||
        bookings.some(
          (b) => b.status === 'active' || b.status === 'refunding'
        )),
    [activeButlerCount, bookings]
  );

  // 智能管家「低功耗待机」状态：非服务履约期且用户超过 10 分钟无交互时自动半透明化并缩小 20%，点击或滑动即恢复常态
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const clearIdleTimer = () => {
      if (butlerIdleTimerRef.current !== null) {
        window.clearTimeout(butlerIdleTimerRef.current);
        butlerIdleTimerRef.current = null;
      }
    };

    const canEnterStandbyNow = () =>
      !isInServiceFulfillmentPeriod &&
      !anyModalOpen &&
      !globalSkeleton &&
      !isButlerDragging &&
      !isButlerHolding &&
      !floatingButlerReaction;

    const scheduleIdleStandby = () => {
      clearIdleTimer();
      if (!canEnterStandbyNow()) return;
      const elapsed = Date.now() - butlerLastInteractionAtRef.current;
      const remaining = Math.max(0, BUTLER_IDLE_STANDBY_MS - elapsed);
      butlerIdleTimerRef.current = window.setTimeout(() => {
        butlerIdleTimerRef.current = null;
        if (canEnterStandbyNow()) {
          setIsButlerStandby(true);
        }
      }, remaining);
    };

    const markUserActive = () => {
      butlerLastInteractionAtRef.current = Date.now();
      setIsButlerStandby((prev) => (prev ? false : prev));
      scheduleIdleStandby();
    };

    wakeButlerFromStandbyRef.current = markUserActive;

    if (!canEnterStandbyNow()) {
      clearIdleTimer();
      setIsButlerStandby(false);
      return;
    }

    let lastThrottleAt = 0;
    const handlePassiveInteraction = () => {
      const now = Date.now();
      if (now - lastThrottleAt < 250) return;
      lastThrottleAt = now;
      markUserActive();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (
        canEnterStandbyNow() &&
        Date.now() - butlerLastInteractionAtRef.current >= BUTLER_IDLE_STANDBY_MS
      ) {
        setIsButlerStandby(true);
      } else {
        scheduleIdleStandby();
      }
    };

    scheduleIdleStandby();

    window.addEventListener('pointerdown', markUserActive, { passive: true });
    window.addEventListener('touchstart', markUserActive, { passive: true });
    window.addEventListener('touchmove', handlePassiveInteraction, { passive: true });
    window.addEventListener('wheel', handlePassiveInteraction, { passive: true });
    window.addEventListener('scroll', handlePassiveInteraction, { passive: true });
    window.addEventListener('keydown', markUserActive);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearIdleTimer();
      window.removeEventListener('pointerdown', markUserActive);
      window.removeEventListener('touchstart', markUserActive);
      window.removeEventListener('touchmove', handlePassiveInteraction);
      window.removeEventListener('wheel', handlePassiveInteraction);
      window.removeEventListener('scroll', handlePassiveInteraction);
      window.removeEventListener('keydown', markUserActive);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    isInServiceFulfillmentPeriod,
    anyModalOpen,
    globalSkeleton,
    isButlerDragging,
    isButlerHolding,
    floatingButlerReaction,
  ]);

  // 后台轻量化同步在途订单实时气象，以便管家边缘状态预览气泡即时感知极端天气
  useEffect(() => {
    if (!isOnline || powerSavingMode) return;
    const activeDests = Array.from(
      new Set(
        bookings
          .filter((b) => b.status === 'active' || b.status === 'pending_payment')
          .map((b) => b.destination)
      )
    );
    const pendingDests = activeDests.filter(
      (dest) => !weatherForecastCache.has(dest)
    );
    if (pendingDests.length === 0) return;

    let mounted = true;
    const controller = new AbortController();
    Promise.all(
      pendingDests.map((dest) =>
        fetchDestinationForecast(dest, controller.signal)
      )
    ).then((results) => {
      if (mounted && results.some(Boolean)) {
        setButlerWeatherTick((n) => n + 1);
      }
    });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [bookings, isOnline, powerSavingMode]);

  const butlerStatusPreviewCandidates = useMemo(
    () => resolveButlerStatusPreviewCandidates(bookings, butlerRequests),
    [bookings, butlerRequests, butlerWeatherTick]
  );

  const visibleButlerStatusPreviews = useMemo(
    () =>
      butlerStatusPreviewCandidates.filter(
        (cand) => !dismissedButlerPreviewKeys.includes(cand.key)
      ),
    [butlerStatusPreviewCandidates, dismissedButlerPreviewKeys]
  );

  const hasBottomButlerProgressBar =
    !isStaticDemo &&
    !anyModalOpen &&
    !globalSkeleton &&
    !isTabBarHidden &&
    visibleButlerStatusPreviews.length > 0;
  hasBottomButlerBarRef.current = hasBottomButlerProgressBar;

  const clampFloatingBubbleIntoParentBounds = () => {
    const bubbleEl = butlerReactionBubbleRef.current;
    const parentEl = butlerParentContainerRef.current;
    if (!bubbleEl) return;
    const parentBounds = getButlerParentBounds(parentEl);
    const bubbleRect = bubbleEl.getBoundingClientRect();
    const minLeft = parentBounds.left + 8;
    const maxRight = parentBounds.right - 8;
    const minTop = Math.max(68, parentBounds.top + 8);
    const maxBottom = parentBounds.bottom - 76;

    let deltaX = 0;
    if (bubbleRect.left < minLeft) {
      deltaX = minLeft - bubbleRect.left;
    } else if (bubbleRect.right > maxRight) {
      deltaX = maxRight - bubbleRect.right;
    }

    let deltaY = 0;
    if (bubbleRect.top < minTop) {
      deltaY = minTop - bubbleRect.top;
    } else if (bubbleRect.bottom > maxBottom) {
      deltaY = maxBottom - bubbleRect.bottom;
    }

    const nextX = butlerBubbleOffsetX.get() + deltaX;
    const nextY = butlerBubbleOffsetY.get() + deltaY;

    if (deltaX !== 0 || deltaY !== 0) {
      if (powerSavingMode) {
        butlerBubbleOffsetX.set(nextX);
        butlerBubbleOffsetY.set(nextY);
      } else {
        animate(butlerBubbleOffsetX, nextX, APPLE_SPRING_BOUNCY);
        animate(butlerBubbleOffsetY, nextY, APPLE_SPRING_BOUNCY);
      }
    }
  };

  useEffect(() => {
    if (!floatingButlerReaction) {
      butlerBubbleOffsetX.set(0);
      butlerBubbleOffsetY.set(0);
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      clampFloatingBubbleIntoParentBounds();
    });
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floatingButlerReaction, butlerFloatingPos.side, butlerFloatingPos.yRatio]);

  useEffect(() => {
    if (typeof window === 'undefined' || isButlerDragging) return;
    const target = computeButlerSnappedCoords(
      butlerFloatingPos.side,
      butlerFloatingPos.yRatio,
      isButlerEdgeDocked,
      hasBottomButlerProgressBar,
      butlerParentContainerRef.current
    );
    if (powerSavingMode) {
      butlerPosX.set(target.x);
      butlerPosY.set(target.y);
    } else {
      animate(butlerPosX, target.x, APPLE_SPRING_SNAPPY);
      animate(butlerPosY, target.y, APPLE_SPRING_SNAPPY);
    }
  }, [
    butlerFloatingPos.side,
    butlerFloatingPos.yRatio,
    isButlerEdgeDocked,
    isButlerDragging,
    hasBottomButlerProgressBar,
    powerSavingMode,
    butlerPosX,
    butlerPosY,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncToParentBounds = () => {
      if (butlerDragSessionRef.current?.dragging) return;
      const target = computeButlerSnappedCoords(
        butlerFloatingPos.side,
        butlerFloatingPos.yRatio,
        isButlerEdgeDocked,
        hasBottomButlerBarRef.current,
        butlerParentContainerRef.current
      );
      if (powerSavingMode) {
        butlerPosX.set(target.x);
        butlerPosY.set(target.y);
      } else {
        animate(butlerPosX, target.x, APPLE_SPRING_BOUNCY);
        animate(butlerPosY, target.y, APPLE_SPRING_BOUNCY);
      }
      clampFloatingBubbleIntoParentBounds();
    };
    syncToParentBounds();
    window.addEventListener('resize', syncToParentBounds);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && butlerParentContainerRef.current) {
      ro = new ResizeObserver(syncToParentBounds);
      ro.observe(butlerParentContainerRef.current);
    }
    return () => {
      window.removeEventListener('resize', syncToParentBounds);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    butlerFloatingPos.side,
    butlerFloatingPos.yRatio,
    isButlerEdgeDocked,
    powerSavingMode,
    butlerPosX,
    butlerPosY,
  ]);

  const handleJumpButlerStatusPreview = (item: ButlerStatusPreviewItem) => {
    setIsButlerEdgeDocked(false);
    setButlerModalState({
      orderId: item.orderId,
      category: item.serviceCategory ?? 'shuttle',
      tab: item.targetTab,
      ticketId: item.ticketId,
      aiPrompt: item.aiPrompt,
      nonce: Date.now(),
    });
  };

  const handleOpenGlobalButler = () => {
    const focused =
      activeTab === 'itinerary' && focusedOrderId
        ? bookings.find((b) => b.id === focusedOrderId) ?? null
        : null;
    const primaryOrder =
      focused ??
      bookings.find(
        (b) => b.status === 'active' || b.status === 'pending_payment'
      ) ??
      bookings[0] ??
      null;
    setButlerModalState({
      orderId: primaryOrder?.id ?? null,
      category: primaryOrder ? 'shuttle' : 'consult',
      nonce: Date.now(),
    });
  };

  const handleTabDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (anyModalOpen || isLoading) return;
    if (Math.abs(info.offset.x) < Math.abs(info.offset.y) * 1.15) return;

    if ((info.offset.x < -55 || info.velocity.x < -380) && canSwipeNext) {
      switchTab(TAB_ORDER[currentTabIndex + 1]);
    } else if ((info.offset.x > 55 || info.velocity.x > 380) && canSwipePrev) {
      switchTab(TAB_ORDER[currentTabIndex - 1]);
    }
  };

  const handleTogglePowerSaving = () => {
    setPowerSavingMode((prev) => {
      const next = !prev;
      notify(
        next
          ? '已开启智能省电模式：强制进入暗黑主题、降低动效并暂停非关键刷新'
          : darkModePreference
          ? '已关闭智能省电模式，按您的偏好继续保持深色主题'
          : '已关闭智能省电模式，已恢复浅色主题与标准动效'
      );
      return next;
    });
  };

  const handleToggleDarkModePreference = () => {
    setDarkModePreference((prev) => {
      const next = !prev;
      if (powerSavingMode) {
        notify(
          next
            ? '已保存全局深色模式偏好（省电模式期间持续锁定暗黑主题）'
            : '已保存浅色模式偏好；省电模式开启期间仍强制暗黑以降低功耗',
          'warning'
        );
      } else {
        notify(
          next
            ? '已切换为全局深色主题，保护夜间视觉与降低屏幕功耗'
            : '已切换为浅色日间主题'
        );
      }
      return next;
    });
  };

  const handleApplyAppTheme = (nextTheme: AppThemeSetting) => {
    if (nextTheme === appTheme) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!powerSavingMode && !prefersReducedMotion && typeof document !== 'undefined') {
      const fromSwatch =
        appTheme === 'neutral' ? '#8e8e93' : THEME_LIBRARY[appTheme].swatch;
      const toSwatch =
        nextTheme === 'neutral' ? '#8e8e93' : THEME_LIBRARY[nextTheme].swatch;

      document.documentElement.classList.add('theme-crossfade-active');
      if (themeClassTimerRef.current !== null) {
        window.clearTimeout(themeClassTimerRef.current);
      }
      themeClassTimerRef.current = window.setTimeout(() => {
        document.documentElement.classList.remove('theme-crossfade-active');
        themeClassTimerRef.current = null;
      }, 450);

      setThemeCrossfade({
        id: Date.now(),
        fromSwatch,
        toSwatch,
      });
      if (themeVeilTimerRef.current !== null) {
        window.clearTimeout(themeVeilTimerRef.current);
      }
      themeVeilTimerRef.current = window.setTimeout(() => {
        setThemeCrossfade(null);
        themeVeilTimerRef.current = null;
      }, 460);
    }

    setAppTheme(nextTheme);
    try {
      window.localStorage.setItem(APP_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage errors
    }
    notify(
      nextTheme === 'neutral'
        ? '已恢复默认中性主题配色'
        : `已应用「${THEME_LIBRARY[nextTheme].name}」主题配色`
    );
  };

  const handleChangeItineraryLocale = (nextLocale: ItineraryLocale) => {
    if (nextLocale === itineraryLocale) return;
    setItineraryLocale(nextLocale);
    saveItineraryLocale(nextLocale);
    notify(
      nextLocale === 'en'
        ? 'Switched itinerary view to English'
        : '已切换为中文行程视图'
    );
  };

  const handleToggleAutoScroll = () => {
    setAutoScrollEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_SCROLL_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      notify(next ? '已开启筛选自动滚动定位' : '已关闭筛选自动滚动定位');
      return next;
    });
  };

  const handleToggleAiFeatures = () => {
    setAiFeaturesEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AI_FEATURES_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      notify(
        next
          ? '已启用 AI 智能规划、选品助手与行程优化建议'
          : '已关闭 AI 智能辅助入口，界面切换至极简模式'
      );
      return next;
    });
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      notify(
        next
          ? '已开启静音模式，火箭升空与交互微音效已静默'
          : '已关闭静音模式，已恢复轻柔交互与升空音效'
      );
      return next;
    });
  };

  const handleTogglePersona = () => {
    setPersonaEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('yunqi_persona_enabled', next ? '1' : '0');
      } catch {}
      notify(next ? '已开启度假人格画像引擎' : '已暂停度假人格画像同步');
      return next;
    });
  };

  const handleToggleRecommendationEngine = () => {
    setRecommendationEngineEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('yunqi_rec_engine_enabled', next ? '1' : '0');
      } catch {}
      notify(next ? '已开启个性化推荐引擎排序' : '已关闭个性化推荐，采用标准榜单');
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion={powerSavingMode ? 'always' : 'user'}>
      <div
        data-theme={appTheme}
        className={`min-h-screen transition-colors px-0 sm:px-6 md:px-10 lg:px-16 ${
          isDarkMode ? 'bg-[#060a09]' : 'bg-[#dfe4e2]'
        } text-[var(--tx)]`}
      >
        <div
          ref={butlerParentContainerRef}
          className="mx-auto w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[1280px] min-h-screen bg-[var(--bg)] shadow-2xl lg:shadow-none pb-16 relative overflow-x-clip sm:border-x sm:border-[var(--line)]/60 lg:border-x-0"
          style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {/* 全局 AppThemeSetting 切换时的柔和环境光交叉淡入淡出过渡层 */}
          <AnimatePresence>
            {themeCrossfade && !powerSavingMode && (
              <motion.div
                key={themeCrossfade.id}
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.24, 0] }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.46,
                  times: [0, 0.35, 1],
                  ease: APPLE_EASE,
                }}
                className="pointer-events-none fixed inset-0 z-[60]"
                style={{
                  background: `radial-gradient(circle at 50% 18%, ${themeCrossfade.toSwatch}55 0%, ${themeCrossfade.fromSwatch}24 45%, transparent 82%)`,
                }}
              />
            )}
          </AnimatePresence>
          <TopBar
            activeTab={activeTab}
            onSelectTab={switchTab}
            onOpenQr={() => {
              openQrPassModal(null);
              if (!isOnline) {
                notify(
                  '当前处于断网状态，核销码展示与验证将暂时使用离线缓存方案',
                  'warning'
                );
              }
            }}
            onQuickOpenItineraryQr={() => {
              const earliestActive = bookings
                .filter((b) => b.status === 'active')
                .slice()
                .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))[0];
              openQrPassModal(earliestActive ? earliestActive.id : null);
              if (!isOnline) {
                notify(
                  '当前处于断网状态，核销码展示与验证将暂时使用离线缓存方案',
                  'warning'
                );
              }
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            unreadNotificationCount={unreadNotificationsCount}
            activeBookingCount={activeBookingCount}
            powerSavingMode={powerSavingMode}
            isDarkMode={isDarkMode}
            isTabBarHidden={anyModalOpen ? false : isTabBarHidden}
          />

          <AnimatePresence>
            {!isOnline && (
              <motion.div
                key="offline-retry-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
                role="alert"
                className="px-4 sm:px-6 lg:px-8 pt-2.5"
              >
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-700/50 px-3 py-2 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                    <span className="text-[11px] font-bold text-amber-950 dark:text-amber-100 leading-snug">
                      当前网络已断开，暂由离线缓存保障浏览
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetryConnection}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-xl bg-amber-900 text-amber-50 dark:bg-amber-400 dark:text-amber-950 text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    <RefreshCw className="w-3 h-3 shrink-0" />
                    <span>重试连接</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="w-full min-w-0 px-4 sm:px-6 lg:px-8">
            <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
              {isLoading ? (
                <motion.div
                  key={`skeleton-${activeTab}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: APPLE_EASE }}
                  className="w-full min-w-0"
                >
                  <ContentSkeleton activeTab={activeTab} />
                </motion.div>
              ) : (
                <motion.div
                  key={activeTab}
                  custom={tabDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{
                    duration: 0.2,
                    ease: APPLE_EASE,
                  }}
                  drag={anyModalOpen ? false : 'x'}
                  dragDirectionLock
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{
                    left: canSwipeNext ? 0.22 : 0.05,
                    right: canSwipePrev ? 0.22 : 0.05,
                  }}
                  onDragEnd={handleTabDragEnd}
                  className="w-full min-w-0"
                  style={{ touchAction: 'pan-y' }}
                >
                  <Suspense fallback={<TabViewLoadingFallback activeTab={activeTab} />}>
                  {activeTab === 'itinerary' && (
                    <ItineraryView
                      bookings={bookings}
                      savedPackageIds={savedPackageIds}
                      focusedOrderId={focusedOrderId}
                      newlyActivatedOrderId={newlyActivatedOrderId}
                      onDismissNewlyActivated={() => {
                        if (activationTimerRef.current !== null) {
                          window.clearTimeout(activationTimerRef.current);
                          activationTimerRef.current = null;
                        }
                        setNewlyActivatedOrderId(null);
                      }}
                      reviewOrderRequest={reviewOrderRequest}
                      collabSession={collabSession}
                      collabCompanionName={collabCompanionName}
                      onChangeCollabCompanionName={handleChangeCollabCompanionName}
                      collabVerifyToastByOrder={collabVerifyToastByOrder}
                      onDismissCollabVerifyToast={dismissCollabVerifyToast}
                      isOnline={isOnline}
                      powerSavingMode={powerSavingMode}
                      aiFeaturesEnabled={aiFeaturesEnabled}
                      locale={itineraryLocale}
                      autoScrollEnabled={autoScrollEnabled}
                      hideFloatingBroadcast={anyModalOpen}
                      statutoryHoliday={autoStatutoryHoliday ?? upcomingStatutoryHoliday}
                      onToggleStepVerified={handleToggleStepVerified}
                      onCancelOrder={handleCancelOrder}
                      onArchiveCompletedOrder={handleArchiveCompletedOrder}
                      onDeleteOrder={handleDeleteOrder}
                      onRescheduleStep={handleRescheduleStep}
                      onUpdateOrderSteps={handleUpdateOrderSteps}
                      onSubmitReview={handleSubmitOrderReview}
                      onAddOrderPhoto={handleAddOrderPhoto}
                      onUpdateOrderPhoto={handleUpdateOrderPhoto}
                      onDeleteOrderPhoto={handleDeleteOrderPhoto}
                      onSaveStepMemo={handleSaveStepMemo}
                      onCreateCollabInvite={handleCreateCollabInvite}
                      onPreviewCollabLink={handlePreviewCollabLink}
                      onExitCollabSession={handleExitCollabSession}
                      onNotify={notify}
                      onOpenQrModal={(order) => {
                        openQrPassModal(order.id);
                        if (!isOnline) {
                          notify(
                            '当前处于断网状态，核销码展示与验证将暂时使用离线缓存方案',
                            'warning'
                          );
                        }
                      }}
                      onOpenPayModal={(order) => openPayModal(order.id)}
                      onOpenRefundModal={(order) => openRefundModal(order.id)}
                      onOpenInvoiceModal={(order) => openInvoiceModal(order.id)}
                      butlerRequests={butlerRequests}
                      onOpenButlerModal={(opts) =>
                        setButlerModalState(opts ?? {})
                      }
                      onDispatchButlerRequest={handleDispatchButlerRequest}
                      onSelectPackage={handleSelectPackage}
                      onBackToDiscover={() => switchTab('discover')}
                      onGoToInspiration={() => switchTab('inspiration')}
                      onOpenAiPlanner={() => setAiPlannerOpen(true)}
                    />
                  )}

                  {activeTab === 'discover' && (
                    <DiscoverView
                      bookings={bookings}
                      savedPackageIds={savedPackageIds}
                      coupons={coupons}
                      browsingHistory={browsingHistory}
                      vacationPersona={vacationPersona}
                      activeCouponIntent={activeCouponIntent}
                      onSetCouponIntent={setActiveCouponIntent}
                      isOnline={isOnline}
                      powerSavingMode={powerSavingMode}
                      aiFeaturesEnabled={aiFeaturesEnabled}
                      clickBoosts={clickBoosts}
                      isCompactSearch={isDiscoverCompact}
                      hideFloatingSearch={anyModalOpen || isTabBarHidden}
                      autoStatutoryHoliday={autoStatutoryHoliday}
                      statutoryHoliday={autoStatutoryHoliday ?? upcomingStatutoryHoliday}
                      onSelectPackage={handleSelectPackage}
                      onToggleSave={handleToggleSave}
                      onOpenSearch={handleOpenSearch}
                      onSwitchToEnterprise={openEnterpriseInProfile}
                      onGoToItinerary={() => switchTab('itinerary')}
                      onOpenAiPlanner={() => setAiPlannerOpen(true)}
                      onShareProductPoster={(pkg) => setPosterTargetPkg(pkg)}
                    />
                  )}

                  {activeTab === 'inspiration' && (
                    <InspirationView
                      stories={stories}
                      bookings={bookings}
                      savedPackageIds={savedPackageIds}
                      browsingHistory={browsingHistory}
                      vacationPersona={vacationPersona}
                      onPersonaChange={setVacationPersona}
                      isOnline={isOnline}
                      powerSavingMode={powerSavingMode}
                      aiFeaturesEnabled={aiFeaturesEnabled}
                      clickBoosts={clickBoosts}
                      hideFloatingPlanner={anyModalOpen}
                      onSelectPackage={handleSelectPackage}
                      onToggleSave={handleToggleSave}
                      onOpenSearch={handleOpenSearch}
                      onSelectStory={handleSelectStory}
                      onToggleStoryLike={handleToggleStoryLike}
                      onOpenStoryComposer={() => setStoryComposerOpen(true)}
                      onOpenEnterprise={openEnterpriseInProfile}
                      onOpenAiPlanner={() => setAiPlannerOpen(true)}
                      onShareProductPoster={(pkg) => setPosterTargetPkg(pkg)}
                    />
                  )}

                  {activeTab === 'profile' && (
                    <ProfileView
                      bookings={bookings}
                      savedPackageIds={savedPackageIds}
                      coupons={coupons}
                      pointsBalance={pointsBalance}
                      unreadNotificationsCount={unreadNotificationsCount}
                      travelersCount={travelers.length}
                      issuedInvoicesCount={issuedInvoicesCount}
                      invoiceableOrdersCount={invoiceableOrdersCount}
                      invoiceTitles={invoiceTitles}
                      butlerRequests={butlerRequests}
                      vacationPersona={vacationPersona}
                      clickBoosts={clickBoosts}
                      isOnline={isOnline}
                      powerSavingMode={powerSavingMode}
                      newlyActivatedOrderId={newlyActivatedOrderId}
                      aiFeaturesEnabled={aiFeaturesEnabled}
                      isDarkMode={isDarkMode}
                      itineraryLocale={itineraryLocale}
                      enterpriseOpenTrigger={enterpriseOpenTrigger}
                      onOpenSettings={() => setSettingsOpen(true)}
                      onOpenNotifications={() => setNotificationsOpen(true)}
                      onOpenTravelers={() => setTravelersOpen(true)}
                      onOpenInvoiceModal={(orderId) => openInvoiceModal(orderId ?? null)}
                      onOpenButlerModal={(opts) =>
                        setButlerModalState(opts ?? {})
                      }
                      onSaveInvoiceTitle={handleSaveInvoiceTitle}
                      onDeleteInvoiceTitle={handleDeleteInvoiceTitle}
                      onSetDefaultInvoiceTitle={handleSetDefaultInvoiceTitle}
                      onSelectPackage={handleSelectPackage}
                      onToggleSave={handleToggleSave}
                      onSharePoster={(pkg) => setPosterTargetPkg(pkg)}
                      onGoToItinerary={(orderId) => {
                        if (orderId) setFocusedOrderId(orderId);
                        switchTab('itinerary');
                      }}
                      onGoToDiscover={() => switchTab('discover')}
                      onUseCoupon={handleUseCouponFromProfile}
                      onOpenQrModal={(order) => {
                        openQrPassModal(order.id);
                        if (!isOnline) {
                          notify(
                            '当前处于断网状态，核销码展示与验证将暂时使用离线缓存方案',
                            'warning'
                          );
                        }
                      }}
                      onOpenPayModal={(order) => openPayModal(order.id)}
                      onCancelOrder={handleCancelOrder}
                      onOpenRefundModal={(order) => openRefundModal(order.id)}
                      onArchiveCompletedOrder={handleArchiveCompletedOrder}
                      onDeleteOrder={handleDeleteOrder}
                      onOpenReview={(orderId) => {
                        setFocusedOrderId(orderId);
                        switchTab('itinerary');
                        setReviewOrderRequest({ orderId, nonce: Date.now() });
                      }}
                      onClaimCouponCode={handleClaimCouponCode}
                      cloudUser={
                        firebaseUser
                          ? {
                              uid: firebaseUser.uid,
                              displayName: firebaseUser.displayName || '云栖旅人',
                              email: firebaseUser.email || '',
                              photoURL: firebaseUser.photoURL || undefined,
                            }
                          : null
                      }
                      authReady={authReady}
                      cloudSyncing={cloudSyncing}
                      cloudSyncedAt={cloudSyncedAt}
                      onGoogleSignIn={isStaticDemo ? undefined : () => {
                        setCloudSyncing(true);
                        void signInWithGooglePopup()
                          .then((user) => {
                            notify(
                              `已登录 ${user.displayName || user.email || 'Google 账号'}，正在同步云端数据`
                            );
                          })
                          .catch((err) => {
                            setCloudSyncing(false);
                            const msg =
                              err instanceof Error ? err.message : String(err);
                            if (
                              msg.includes('popup-closed-by-user') ||
                              msg.includes('cancelled-popup-request')
                            ) {
                              notify('已取消 Google 登录', 'warning');
                              return;
                            }
                            notify(`Google 登录失败：${msg}`, 'warning');
                          });
                      }}
                      onGoogleSignOut={isStaticDemo ? undefined : () => {
                        void signOutUser()
                          .then(() => {
                            notify('已退出云端账号，当前数据保留在本地');
                          })
                          .catch((err) => {
                            notify(
                              `退出登录失败：${
                                err instanceof Error ? err.message : String(err)
                              }`,
                              'warning'
                            );
                          });
                      }}
                      onManualCloudSync={isStaticDemo ? undefined : () => {
                        if (!firebaseUser) return;
                        setCloudSyncing(true);
                        void Promise.all([
                          syncUserProfileToCloud(firebaseUser.uid, {
                            displayName:
                              firebaseUser.displayName || '云栖旅人',
                            photoURL: firebaseUser.photoURL || undefined,
                            pointsBalance,
                            savedPackageIds,
                            rewardedReviewPackages,
                          }),
                          syncBookingsDeltaToCloud(
                            firebaseUser.uid,
                            bookings,
                            remoteBookingStatusMapRef.current,
                            remoteBookingSigMapRef.current
                          ),
                          syncTravelersDeltaToCloud(
                            firebaseUser.uid,
                            travelers,
                            remoteTravelerIdsRef.current,
                            remoteTravelerSigMapRef.current
                          ),
                          syncInvoiceTitlesDeltaToCloud(
                            firebaseUser.uid,
                            invoiceTitles,
                            remoteTitleIdsRef.current,
                            remoteTitleSigMapRef.current
                          ),
                          syncButlerRequestsDeltaToCloud(
                            firebaseUser.uid,
                            butlerRequests,
                            remoteButlerStatusMapRef.current,
                            remoteButlerSigMapRef.current
                          ),
                        ])
                          .then(() => {
                            markCloudSyncedNow();
                            setCloudSyncing(false);
                            notify('云端订单、出行人、抬头与积分已全部同步');
                          })
                          .catch((err) => {
                            setCloudSyncing(false);
                            setAsyncCloudError(
                              err instanceof Error
                                ? err
                                : new Error(String(err))
                            );
                          });
                      }}
                      onNotify={notify}
                    />
                  )}
                  </Suspense>
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <footer className="px-4 sm:px-6 lg:px-8 py-7 text-center text-[10.5px] text-[var(--tx3)] tracking-widest">
            — 已 经 到 底 了 —
          </footer>

          <GlobalSkeletonOverlay
            visible={Boolean(globalSkeleton)}
            variant={globalSkeleton?.variant ?? 'general'}
            label={globalSkeleton?.label}
          />
        </div>

        {/* 底部停靠智能进度条（多条活跃服务/行程节点时支持左右滑动切换进展） */}
        <div
          style={{
            bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))',
          }}
          className="fixed left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] px-3 sm:px-6 lg:px-8 pointer-events-none z-30"
        >
          <AnimatePresence>
            {hasBottomButlerProgressBar && (
              <ButlerStatusPreviewBubble
                key="screen-bottom-smart-progress-bar"
                items={visibleButlerStatusPreviews}
                powerSavingMode={powerSavingMode}
                placement="screen-bottom"
                onJump={handleJumpButlerStatusPreview}
                onDismissItem={(dismissedKey) =>
                  setDismissedButlerPreviewKeys((prev) =>
                    prev.includes(dismissedKey) ? prev : [...prev, dismissedKey]
                  )
                }
                className="pointer-events-auto"
              />
            )}
          </AnimatePresence>
        </div>

        {/* 右下角「回到顶部」火箭按钮（独立锚定，避免与可自由拖拽的智能管家及底部进度条位置冲突） */}
        <div
          className={`fixed left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] px-4 sm:px-6 lg:px-8 pointer-events-none z-30 flex flex-col items-end overflow-x-clip transition-[bottom] duration-200 ${
            hasBottomButlerProgressBar ? 'bottom-[150px]' : 'bottom-[136px]'
          }`}
        >
          <AnimatePresence>
            {((showBackToTop && !isTabBarHidden) || isRocketLaunching) &&
              !anyModalOpen &&
              !globalSkeleton && (
              <motion.button
                key="back-to-top-btn"
                type="button"
                initial={{ opacity: 0, y: 14, scale: 0.88 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: isRocketCharging ? 1.06 : 1,
                }}
                exit={{ opacity: 0, y: 16, scale: 0.86 }}
                transition={{
                  y: {
                    duration: powerSavingMode ? 0.14 : 0.28,
                    ease: [0.22, 1, 0.36, 1],
                  },
                  opacity: {
                    duration: powerSavingMode ? 0.12 : 0.22,
                    ease: [0.22, 1, 0.36, 1],
                  },
                  scale: {
                    duration: powerSavingMode ? 0.12 : 0.24,
                    ease: [0.22, 1, 0.36, 1],
                  },
                }}
                whileTap={
                  powerSavingMode || isRocketLaunching || isRocketCharging
                    ? undefined
                    : { scale: 0.92 }
                }
                whileHover={
                  powerSavingMode || isRocketLaunching || isRocketCharging
                    ? undefined
                    : { y: -2 }
                }
                onPointerDown={(e) => {
                  if (
                    (e.button !== 0 && e.pointerType === 'mouse') ||
                    rocketLaunchRef.current
                  ) {
                    return;
                  }
                  rocketChargeStartRef.current = { x: e.clientX, y: e.clientY };
                  rocketSuppressClickRef.current = false;

                  rocketChargeStageTimerRef.current = window.setTimeout(() => {
                    rocketChargeStageTimerRef.current = null;
                    setIsRocketCharging(true);
                    triggerHapticFeedback('tap', !powerSavingMode, {
                      silentAudio: true,
                    });
                    if (!powerSavingMode && !isMuted) {
                      rocketStopChargeAudioRef.current =
                        playRocketIgnitionChargeSound({ muted: isMuted });
                    }
                  }, 110);

                  rocketChargeAutoTimerRef.current = window.setTimeout(() => {
                    rocketChargeAutoTimerRef.current = null;
                    cancelRocketCharge(true);
                    handleScrollToTop();
                  }, 660);
                }}
                onPointerMove={(e) => {
                  if (!rocketChargeStartRef.current) return;
                  const dx = Math.abs(e.clientX - rocketChargeStartRef.current.x);
                  const dy = Math.abs(e.clientY - rocketChargeStartRef.current.y);
                  if (dx > 14 || dy > 14) {
                    cancelRocketCharge(true);
                  }
                }}
                onPointerUp={() => {
                  cancelRocketCharge(false);
                }}
                onPointerCancel={() => {
                  cancelRocketCharge(true);
                }}
                onPointerLeave={() => {
                  if (isRocketCharging) {
                    cancelRocketCharge(true);
                  } else {
                    cancelRocketCharge(false);
                  }
                }}
                onClick={() => {
                  if (rocketSuppressClickRef.current) {
                    rocketSuppressClickRef.current = false;
                    return;
                  }
                  handleScrollToTop();
                }}
                aria-label="回到顶部（长按点火蓄力升空）"
                title="点击回顶 · 长按蓄力点火升空"
                className={`pointer-events-auto cursor-pointer relative overflow-visible w-11 h-11 rounded-full backdrop-blur-md border shadow-lg flex items-center justify-center transition-colors select-none ${
                  isRocketLaunching || isRocketCharging
                    ? 'bg-[var(--pri-xl)]/95 border-amber-400/80 text-[var(--pri-d)] shadow-[0_8px_22px_-4px_rgba(245,158,11,0.45)]'
                    : 'bg-[var(--card)]/95 border-[var(--line)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:border-[var(--pri)]'
                }`}
              >
                {/* 长按点火蓄力进度环 */}
                {isRocketCharging && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 48 48"
                    className="pointer-events-none absolute -inset-1 w-[52px] h-[52px] -rotate-90 z-20"
                  >
                    <circle
                      cx="24"
                      cy="24"
                      r="21"
                      fill="none"
                      stroke="rgba(245, 158, 11, 0.22)"
                      strokeWidth="2.5"
                    />
                    <motion.circle
                      cx="24"
                      cy="24"
                      r="21"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="132"
                      initial={{ strokeDashoffset: powerSavingMode ? 0 : 132 }}
                      animate={{ strokeDashoffset: 0 }}
                      transition={{
                        duration: powerSavingMode ? 0.12 : 0.54,
                        ease: 'linear',
                      }}
                    />
                  </svg>
                )}

                {/* 点火冲击波光环 */}
                {isRocketLaunching && !powerSavingMode && (
                  <>
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0.7, opacity: 0.85 }}
                      animate={{ scale: 1.65, opacity: 0 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--pri)]"
                    />
                    <motion.span
                      aria-hidden="true"
                      initial={{ opacity: 0.95, y: 2, x: -4, scale: 0.7 }}
                      animate={{ opacity: 0, y: 15, x: -10, scale: 1.4 }}
                      transition={{ duration: 0.42, ease: 'easeOut' }}
                      className="pointer-events-none absolute bottom-1.5 w-2 h-2 rounded-full bg-amber-400/80 blur-[1px]"
                    />
                    <motion.span
                      aria-hidden="true"
                      initial={{ opacity: 0.95, y: 2, x: 4, scale: 0.7 }}
                      animate={{ opacity: 0, y: 15, x: 10, scale: 1.4 }}
                      transition={{ duration: 0.42, ease: 'easeOut' }}
                      className="pointer-events-none absolute bottom-1.5 w-2 h-2 rounded-full bg-orange-400/80 blur-[1px]"
                    />
                  </>
                )}

                <motion.span
                  aria-hidden="true"
                  className="relative inline-flex flex-col items-center justify-center"
                  animate={
                    isRocketLaunching && !powerSavingMode
                      ? {
                          y: [0, 3, -38, -82],
                          scale: [1, 0.9, 1.15, 0.88],
                          opacity: [1, 1, 1, 0],
                        }
                      : isRocketCharging && !powerSavingMode
                      ? {
                          x: [-1, 1.2, -1.2, 1, -0.8, 0.8],
                          y: [0, 1.5, 0.5, 1.8, 0.6, 1.4],
                          scale: 0.96,
                        }
                      : { x: 0, y: 0, scale: 1, opacity: 1 }
                  }
                  transition={
                    isRocketLaunching && !powerSavingMode
                      ? {
                          duration: 0.56,
                          times: [0, 0.16, 0.55, 1],
                          ease: [0.22, 1, 0.36, 1],
                        }
                      : isRocketCharging && !powerSavingMode
                      ? {
                          duration: 0.22,
                          repeat: Infinity,
                          ease: 'linear',
                        }
                      : { duration: 0.2 }
                  }
                >
                  <Rocket className="w-[18px] h-[18px] -rotate-45 relative z-10" />
                  {(isRocketLaunching || isRocketCharging) && !powerSavingMode && (
                    <motion.span
                      initial={{ scaleY: 0.35, opacity: 0.45 }}
                      animate={
                        isRocketCharging && !isRocketLaunching
                          ? {
                              scaleY: [0.45, 0.95, 0.65, 1.05],
                              opacity: [0.75, 1, 0.82, 0.98],
                            }
                          : {
                              scaleY: [0.7, 1.45, 1.05, 1.55],
                              opacity: [0.95, 1, 0.9, 0.6],
                            }
                      }
                      transition={{ duration: 0.34, repeat: Infinity }}
                      className="w-2 h-3.5 -mt-0.5 rounded-b-full bg-gradient-to-b from-amber-300 via-orange-500 to-transparent blur-[0.4px] origin-top"
                    />
                  )}
                </motion.span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* 全屏自由拖拽 + Bouncy 边界碰撞反弹 + 自动贴边「智能管家」悬浮层 */}
        <motion.div
          style={{
            x: butlerPosX,
            y: butlerPosY,
            scaleX: butlerScaleX,
            scaleY: butlerScaleY,
            pointerEvents: isTabBarHidden ? 'none' : 'auto',
          }}
          className="fixed top-0 left-0 z-30 will-change-transform"
        >
          <AnimatePresence mode="wait">
            {!anyModalOpen && !globalSkeleton && !isButlerEdgeDocked && (
              <motion.div
                key="global-smart-butler-expanded"
                aria-hidden={isTabBarHidden || undefined}
                initial={
                  powerSavingMode
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.86 }
                }
                animate={{
                  opacity: isTabBarHidden
                    ? 0
                    : isButlerStandby && !isButlerDragging
                    ? 0.45
                    : 1,
                  scale: isButlerDragging
                    ? 1.06
                    : isTabBarHidden
                    ? 0.88
                    : isButlerStandby
                    ? 0.8
                    : 1,
                }}
                exit={
                  powerSavingMode
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : { opacity: 0, scale: 0.86, transition: { duration: 0.16 } }
                }
                transition={{
                  opacity: {
                    duration: powerSavingMode
                      ? 0.12
                      : isTabBarHidden
                      ? 0.18
                      : isButlerStandby
                      ? 0.35
                      : 0.24,
                    ease: APPLE_EASE,
                  },
                  scale: powerSavingMode
                    ? { duration: 0.12 }
                    : isTabBarHidden
                    ? { duration: 0.2, ease: APPLE_EASE }
                    : isButlerStandby
                    ? APPLE_SPRING_SNAPPY
                    : APPLE_SPRING_BOUNCY,
                }}
                className="relative flex items-center"
              >
                {/* 长按盲盒彩蛋反应对话气泡（支持弹性边界推拽反弹与碰撞惯性滞后） */}
                <AnimatePresence>
                  {floatingButlerReaction && !isButlerDragging && (() => {
                    const reactionCfg = getButlerReactionConfig(
                      floatingButlerReaction.kind
                    );
                    const speechTitle =
                      floatingButlerReaction.escalated &&
                      reactionCfg.escalatedSpeechText
                        ? reactionCfg.escalatedSpeechText
                        : reactionCfg.speechText;
                    const speechSub =
                      floatingButlerReaction.escalated &&
                      reactionCfg.escalatedSubText
                        ? reactionCfg.escalatedSubText
                        : reactionCfg.subText;
                    return (
                      <motion.div
                        ref={butlerReactionBubbleRef}
                        key={`floating-butler-bubble-${floatingButlerReaction.nonce}`}
                        style={{ x: butlerBubbleOffsetX, y: butlerBubbleOffsetY }}
                        drag={!powerSavingMode}
                        dragElastic={0.34}
                        dragTransition={{ bounceStiffness: 430, bounceDamping: 14 }}
                        onDragEnd={(_, info) => {
                          const bubbleEl = butlerReactionBubbleRef.current;
                          const parentBounds = getButlerParentBounds(
                            butlerParentContainerRef.current
                          );
                          if (!bubbleEl) return;
                          const rect = bubbleEl.getBoundingClientRect();
                          const minLeft = parentBounds.left + 8;
                          const maxRight = parentBounds.right - 8;
                          const parentMidX =
                            (parentBounds.left + parentBounds.right) / 2;

                          // 若气泡移出父容器左右边缘或带速度向边缘滑动，通过弹簧动效锁定在父容器可视区左右两侧
                          let targetDeltaX = 0;
                          if (rect.left <= minLeft) {
                            targetDeltaX = minLeft - rect.left;
                          } else if (rect.right >= maxRight) {
                            targetDeltaX = maxRight - rect.right;
                          } else if (Math.abs(info.velocity.x) > 320) {
                            const targetSide =
                              info.velocity.x < 0 ||
                              rect.left + rect.width / 2 < parentMidX
                                ? 'left'
                                : 'right';
                            targetDeltaX =
                              targetSide === 'left'
                                ? minLeft - rect.left
                                : maxRight - rect.right;
                          }

                          const minTop = Math.max(68, parentBounds.top + 8);
                          const maxBottom = parentBounds.bottom - 76;
                          let targetDeltaY = 0;
                          if (rect.top < minTop) {
                            targetDeltaY = minTop - rect.top;
                          } else if (rect.bottom > maxBottom) {
                            targetDeltaY = maxBottom - rect.bottom;
                          }

                          if (targetDeltaX !== 0 || targetDeltaY !== 0) {
                            const finalX =
                              butlerBubbleOffsetX.get() + targetDeltaX;
                            const finalY =
                              butlerBubbleOffsetY.get() + targetDeltaY;
                            if (powerSavingMode) {
                              butlerBubbleOffsetX.set(finalX);
                              butlerBubbleOffsetY.set(finalY);
                            } else {
                              animate(
                                butlerBubbleOffsetX,
                                finalX,
                                APPLE_SPRING_BOUNCY
                              );
                              animate(
                                butlerBubbleOffsetY,
                                finalY,
                                APPLE_SPRING_BOUNCY
                              );
                              triggerHapticFeedback('tap', !powerSavingMode);
                            }
                          }
                        }}
                        initial={
                          powerSavingMode
                            ? { opacity: 0 }
                            : { opacity: 0, y: 12, scale: 0.82 }
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={
                          powerSavingMode
                            ? { opacity: 0, transition: { duration: 0.12 } }
                            : {
                                opacity: 0,
                                y: 6,
                                scale: 0.9,
                                transition: { duration: 0.15 },
                              }
                        }
                        transition={
                          powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_BOUNCY
                        }
                        whileTap={powerSavingMode ? undefined : { scale: 0.96 }}
                        onClick={() => {
                          setFloatingButlerReaction(null);
                          handleOpenGlobalButler();
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`${speechTitle}，点击唤起智能管家`}
                        className={`absolute z-20 w-[216px] rounded-2xl border border-white/45 dark:border-white/15 shadow-xl p-2.5 cursor-pointer text-left ${
                          powerSavingMode
                            ? 'bg-[var(--card)]/92'
                            : 'bg-[var(--card)]/78 dark:bg-[#16171a]/82 backdrop-blur-xl'
                        } ${
                          butlerFloatingPos.yRatio < 0.22
                            ? 'top-[54px]'
                            : 'bottom-[54px]'
                        } ${
                          butlerFloatingPos.side === 'left' ? 'left-0' : 'right-0'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${reactionCfg.badgeClass}`}
                          >
                            {reactionCfg.badge}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFloatingButlerReaction(null);
                            }}
                            aria-label="收起彩蛋气泡"
                            className="w-5 h-5 rounded-full text-[var(--tx3)] hover:text-[var(--tx)] flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="mt-1 text-[11.5px] font-extrabold text-[var(--tx)] leading-snug">
                          {speechTitle}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--tx2)] leading-snug">
                          {speechSub}
                        </div>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileHover={powerSavingMode || isButlerDragging ? undefined : { y: -2 }}
                  whileTap={powerSavingMode || isButlerDragging ? undefined : { scale: 0.92 }}
                  onPointerDown={(e) => handleButlerDragPointerDown(e, false)}
                  onClick={() => {
                    wakeButlerFromStandbyRef.current();
                    if (butlerWasDraggedRef.current) return;
                    if (butlerSuppressClickRef.current) {
                      butlerSuppressClickRef.current = false;
                      return;
                    }
                    handleOpenGlobalButler();
                  }}
                  aria-label={
                    isStaticDemo
                      ? '智能管家（静态演示对话仅保存在本机，点击打开）'
                      : isButlerStandby
                      ? '智能管家（低功耗待机中，点击或滑动即可恢复常态）'
                      : activeButlerCount > 0
                      ? `智能管家（${activeButlerCount} 项服务进行中，点击打开、长按触发彩蛋、拖拽可物理弹跳停靠）`
                      : '智能管家（点击打开、长按触发彩蛋、拖拽可物理弹跳停靠）'
                  }
                  title={
                    isStaticDemo
                      ? '静态演示 · 对话记录仅保存在本机'
                      : isButlerStandby
                      ? '低功耗待机中 · 点击或滑动即可唤醒恢复常态'
                      : '点击唤起智能管家 · 长按触发盲盒表情 · 拖拽抛掷弹性停靠'
                  }
                  className="touch-none relative z-30 w-12 h-12 min-w-[48px] min-h-[48px] rounded-full text-white border border-white/30 dark:border-white/15 flex items-center justify-center cursor-grab active:cursor-grabbing select-none transition-shadow"
                  style={(() => {
                    const isHoldingActive = isButlerHolding && !isButlerDragging;
                    const reactionCfg = isHoldingActive
                      ? getButlerReactionConfig('pouty')
                      : floatingButlerReaction
                      ? getButlerReactionConfig(floatingButlerReaction.kind)
                      : null;
                    return {
                      background: reactionCfg
                        ? reactionCfg.bgGradient
                        : 'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                      boxShadow: reactionCfg
                        ? `0 12px 28px -4px ${reactionCfg.shadowColor}`
                        : '0 12px 28px -6px rgba(13,148,136,0.48)',
                    };
                  })()}
                >
                  {/* 长按蓄力环形进度环（GPU pathLength 驱动，零 setState 轮询） */}
                  {isButlerHolding && !isButlerDragging && (
                    <svg
                      viewBox="0 0 56 56"
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 w-14 h-14 -rotate-90 z-20"
                    >
                      <circle
                        cx="28"
                        cy="28"
                        r="25"
                        fill="none"
                        stroke="rgba(255,255,255,0.32)"
                        strokeWidth="2.5"
                      />
                      <motion.circle
                        cx="28"
                        cy="28"
                        r="25"
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.38, ease: 'linear' }}
                      />
                    </svg>
                  )}

                  {/* 长按蓄力态与彩蛋反应外圈呼吸光环及粒子爆发 */}
                  {((isButlerHolding && !isButlerDragging) ||
                    floatingButlerReaction) &&
                    !powerSavingMode &&
                    (() => {
                      const activeKind: ButlerReactionKind =
                        isButlerHolding && !isButlerDragging
                          ? 'pouty'
                          : floatingButlerReaction!.kind;
                      const activeCfg = getButlerReactionConfig(activeKind);
                      const auraKey =
                        isButlerHolding && !isButlerDragging
                          ? 'floating-aura-holding-pouty'
                          : `floating-aura-${floatingButlerReaction!.kind}-${floatingButlerReaction!.nonce}`;
                      return (
                        <motion.span
                          key={auraKey}
                          aria-hidden="true"
                          initial={{ scale: 0.9, opacity: 0.6 }}
                          animate={{
                            scale: [0.96, 1.24, 0.98],
                            opacity: [0.55, 0.16, 0.45],
                          }}
                          transition={{
                            duration: 1.5,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className="pointer-events-none absolute -inset-1.5 rounded-full z-0"
                          style={{
                            border: `2px solid ${activeCfg.accentColor}`,
                            boxShadow: `0 0 14px ${activeCfg.shadowColor}`,
                          }}
                        />
                      );
                    })()}

                  {((isButlerHolding && !isButlerDragging) ||
                    floatingButlerReaction) && (
                    <ButlerReactionOverlayParticles
                      key={
                        isButlerHolding && !isButlerDragging
                          ? 'floating-particles-holding-pouty'
                          : `floating-particles-${floatingButlerReaction!.kind}-${floatingButlerReaction!.nonce}`
                      }
                      reactionId={
                        isButlerHolding && !isButlerDragging
                          ? 'pouty'
                          : floatingButlerReaction!.kind
                      }
                      compact
                      powerSavingMode={powerSavingMode}
                    />
                  )}

                  {isButlerHolding && !isButlerDragging ? (
                    <ButlerReactionFaceSvg
                      reactionId="pouty"
                      accentColor={getButlerReactionConfig('pouty').accentColor}
                      powerSavingMode={powerSavingMode}
                      morphSpeed="hold"
                      variant="header"
                      className="w-6 h-6 shrink-0 relative z-10"
                    />
                  ) : floatingButlerReaction ? (
                    <ButlerReactionFaceSvg
                      reactionId={floatingButlerReaction.kind}
                      accentColor={
                        getButlerReactionConfig(floatingButlerReaction.kind)
                          .accentColor
                      }
                      powerSavingMode={powerSavingMode}
                      variant="header"
                      className="w-6 h-6 shrink-0 relative z-10"
                    />
                  ) : (
                    <Bot className="w-[22px] h-[22px] shrink-0" />
                  )}
                  {!isStaticDemo && activeButlerCount > 0 && (
                    <span
                      className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums leading-none border-2 border-[var(--bg)] shadow-xs"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      {activeButlerCount > 9 ? '9+' : activeButlerCount}
                    </span>
                  )}
                </motion.button>
              </motion.div>
            )}

            {!anyModalOpen && !globalSkeleton && isButlerEdgeDocked && (
              <motion.div
                key="global-smart-butler-docked-wrap"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.14 } }}
                className="relative flex items-center"
              >
                <motion.button
                  key="global-smart-butler-docked"
                  type="button"
                  aria-hidden={isTabBarHidden || undefined}
                  initial={
                    powerSavingMode
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: butlerFloatingPos.side === 'left' ? -20 : 20,
                        }
                  }
                  animate={{
                    opacity: isTabBarHidden
                      ? 0
                      : isButlerDragging
                      ? 0.86
                      : isButlerStandby
                      ? 0.24
                      : !isStaticDemo && activeButlerCount > 0
                      ? 0.56
                      : 0.4,
                    x: 0,
                    scale: isButlerDragging
                      ? 1.04
                      : isTabBarHidden
                      ? 0.9
                      : isButlerStandby
                      ? 0.8
                      : 1,
                  }}
                  exit={
                    powerSavingMode
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : {
                          opacity: 0,
                          x: butlerFloatingPos.side === 'left' ? -20 : 20,
                          transition: { duration: 0.15 },
                        }
                  }
                  whileHover={
                    powerSavingMode || isTabBarHidden || isButlerDragging
                      ? undefined
                      : {
                          opacity: 1,
                          x: butlerFloatingPos.side === 'left' ? 3 : -3,
                        }
                  }
                  whileTap={
                    powerSavingMode || isTabBarHidden || isButlerDragging
                      ? undefined
                      : { scale: 0.95 }
                  }
                  transition={{
                    opacity: {
                      duration: powerSavingMode
                        ? 0.12
                        : isTabBarHidden
                        ? 0.18
                        : isButlerStandby
                        ? 0.35
                        : 0.24,
                      ease: APPLE_EASE,
                    },
                    scale: powerSavingMode
                      ? { duration: 0.12 }
                      : isButlerStandby
                      ? APPLE_SPRING_SNAPPY
                      : { duration: 0.2, ease: APPLE_EASE },
                  }}
                  onPointerDown={(e) => handleButlerDragPointerDown(e, true)}
                  onClick={() => {
                    wakeButlerFromStandbyRef.current();
                    if (butlerWasDraggedRef.current || isTabBarHidden) return;
                    if (butlerSuppressClickRef.current) {
                      butlerSuppressClickRef.current = false;
                      return;
                    }
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setIsButlerEdgeDocked(false);
                  }}
                  aria-label={
                    isStaticDemo
                      ? '展开静态演示智能管家'
                      : isButlerStandby
                      ? '智能管家（低功耗待机中，点击或滑动恢复常态）'
                      : activeButlerCount > 0
                      ? `展开已贴边隐藏的智能管家（${activeButlerCount} 项服务进行中）`
                      : '展开已贴边隐藏的智能管家'
                  }
                  title={
                    isButlerStandby
                      ? '低功耗待机中 · 点击或滑动恢复常态'
                      : '点击展开或拖拽移动位置'
                  }
                  className={`touch-none relative w-11 h-11 text-white border border-white/30 dark:border-white/15 shadow-[0_8px_22px_-6px_rgba(13,148,136,0.42)] backdrop-blur-md flex items-center justify-center gap-1 cursor-grab active:cursor-grabbing ${
                    butlerFloatingPos.side === 'left'
                      ? 'pl-1.5 pr-2 rounded-r-full rounded-l-none border-l-0'
                      : 'pl-2 pr-1.5 rounded-l-full rounded-r-none border-r-0'
                  }`}
                  style={{
                    pointerEvents: isTabBarHidden ? 'none' : 'auto',
                    background:
                      'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                  }}
                >
                  {butlerFloatingPos.side === 'left' ? (
                    <>
                      <span className="relative inline-flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4 shrink-0" />
                        {!isStaticDemo && activeButlerCount > 0 && (
                          <span
                            className="absolute -top-1 -right-1 w-2 h-2 rounded-full border border-[var(--bg)] shadow-2xs"
                            style={{ backgroundColor: 'var(--acc)' }}
                          />
                        )}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-90 shrink-0" />
                    </>
                  ) : (
                    <>
                      <ChevronLeft className="w-3.5 h-3.5 opacity-90 shrink-0" />
                      <span className="relative inline-flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4 shrink-0" />
                        {!isStaticDemo && activeButlerCount > 0 && (
                          <span
                            className="absolute -top-1 -right-1 w-2 h-2 rounded-full border border-[var(--bg)] shadow-2xs"
                            style={{ backgroundColor: 'var(--acc)' }}
                          />
                        )}
                      </span>
                    </>
                  )}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* 移动端底部弹窗抽屉（按需懒加载隔离） */}
        <Suspense fallback={null}>
          <AnimatePresence>
            {selectedPkg && (
              <ProductDetailModal
                key={`${selectedPkg.id}-${selectedPkgInitialDate ?? 'default'}-${selectedPkgInitialGuests ?? 'default'}-${selectedPkgBookingContext?.id ?? 'browse'}-${activeCouponIntent?.id ?? 'auto'}`}
                pkg={selectedPkg}
                appliedTheme={selectedPkg.theme}
                isSaved={savedPackageIds.includes(selectedPkg.id)}
                favoriteCount={
                  getPackageMetrics(selectedPkg.id, savedPackageIds, clickBoosts)
                    .favoriteCount
                }
                initialCheckInDate={selectedPkgInitialDate}
                initialGuests={selectedPkgInitialGuests}
                initialTab={selectedPkgInitialTab}
                bookedOrder={selectedPkgBookingContext ?? undefined}
                bookings={bookings}
                coupons={coupons}
                pointsBalance={pointsBalance}
                travelers={travelers}
                preferredCouponId={activeCouponIntent?.id ?? null}
                isOnline={isOnline}
                powerSavingMode={powerSavingMode}
                onToggleSave={handleToggleSave}
                onClaimCouponCode={handleClaimCouponCode}
                onAddTraveler={handleSaveTraveler}
                onOpenButlerModal={(pkgItem) =>
                  setButlerModalState({ pkg: pkgItem, category: 'consult' })
                }
                onOpenOrderReview={(orderId) => {
                  setSelectedPkg(null);
                  setSelectedPkgInitialDate(undefined);
                  setSelectedPkgInitialGuests(undefined);
                  setSelectedPkgBookingContext(null);
                  setSelectedPkgInitialTab('details');
                  setFocusedOrderId(orderId);
                  switchTab('itinerary');
                  setReviewOrderRequest({ orderId, nonce: Date.now() });
                }}
                onSyncDirectReview={handleSyncDirectReview}
                onNotify={notify}
                onBook={handleBookPackage}
                onClose={() => {
                  setSelectedPkg(null);
                  setSelectedPkgInitialDate(undefined);
                  setSelectedPkgInitialGuests(undefined);
                  setSelectedPkgBookingContext(null);
                  setSelectedPkgInitialTab('details');
                }}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {posterTargetPkg && (
              <PosterShareModal
                key={`product-poster-${posterTargetPkg.id}`}
                mode="product"
                pkg={posterTargetPkg}
                appliedTheme={posterTargetPkg.theme}
                isOnline={isOnline}
                aiSpecCache={productPosterCache[posterTargetPkg.id] ?? null}
                onCacheAiSpec={(pkgId, spec) =>
                  setProductPosterCache((prev) => ({ ...prev, [pkgId]: spec }))
                }
                onNotify={notify}
                onClose={() => setPosterTargetPkg(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {aiPlannerOpen && (
              <AiDiscoveryPlannerModal
                key="ai-discovery-planner"
                browsingHistory={browsingHistory}
                bookings={bookings}
                savedPackageIds={savedPackageIds}
                isOnline={isOnline}
                cachedPlan={cachedAiDiscoveryPlan}
                onSavePlanCache={setCachedAiDiscoveryPlan}
                onOpenPackageDetail={handleSelectPackage}
                onClose={() => setAiPlannerOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {searchOpen && (
              <SearchFilterModal
                key="search-modal"
                initialPreset={searchPreset}
                isOnline={isOnline}
                powerSavingMode={powerSavingMode}
                savedPackageIds={savedPackageIds}
                clickBoosts={clickBoosts}
                onToggleSave={handleToggleSave}
                onSharePoster={(pkg) => setPosterTargetPkg(pkg)}
                onSelectPackage={handleSelectPackage}
                onClose={() => setSearchOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {settingsOpen && (
              <SettingsModal
                key="global-settings-modal"
                appTheme={appTheme}
                isDarkMode={isDarkMode}
                darkModePreference={darkModePreference}
                powerSavingMode={powerSavingMode}
                aiFeaturesEnabled={aiFeaturesEnabled}
                itineraryLocale={itineraryLocale}
                autoScrollEnabled={autoScrollEnabled}
                isMuted={isMuted}
                isOnline={isOnline}
                personaEnabled={personaEnabled}
                recommendationEngineEnabled={recommendationEngineEnabled}
                onApplyAppTheme={handleApplyAppTheme}
                onToggleDarkMode={handleToggleDarkModePreference}
                onTogglePowerSaving={handleTogglePowerSaving}
                onToggleAiFeatures={handleToggleAiFeatures}
                onChangeItineraryLocale={handleChangeItineraryLocale}
                onToggleAutoScroll={handleToggleAutoScroll}
                onToggleMute={handleToggleMute}
                onTogglePersona={handleTogglePersona}
                onToggleRecommendationEngine={handleToggleRecommendationEngine}
                onClose={() => setSettingsOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {selectedStory && (
              <StoryDetailModal
                key={selectedStory.id}
                story={selectedStory}
                appliedTheme={selectedStory.theme}
                onToggleLike={handleToggleStoryLike}
                onOpenPackage={handleSelectPackage}
                onClose={() => setSelectedStory(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {storyComposerOpen && (
              <StoryComposerModal
                key="story-composer"
                onPublish={handlePublishStory}
                onClose={() => setStoryComposerOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {!isStaticDemo && qrModalOrderId !== undefined && (
              <QrPassModal
                key="qr-pass-modal"
                bookings={bookings}
                focusedOrderId={qrModalOrderId ?? undefined}
                powerSavingMode={powerSavingMode}
                onToggleStepVerified={handleToggleStepVerified}
                onOpenInvoiceModal={(order) => openInvoiceModal(order.id)}
                onOpenReview={(orderId) => {
                  setQrModalOrderId(undefined);
                  setFocusedOrderId(orderId);
                  switchTab('itinerary');
                  setReviewOrderRequest({ orderId, nonce: Date.now() });
                }}
                onClose={() => setQrModalOrderId(undefined)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {!isStaticDemo && activeCheckoutOrder && (
              <CheckoutPayModal
                key={`checkout-pay-${activeCheckoutOrder.id}`}
                order={activeCheckoutOrder}
                powerSavingMode={powerSavingMode}
                onConfirmPay={handleConfirmPayment}
                onPayLater={handlePayLater}
                onExpireOrder={(id) =>
                  expireOrCancelOrder(
                    id,
                    `待付订单 ${id} 已超时关闭，锁定的优惠券与积分已退回`
                  )
                }
                onCancelPendingOrder={(id) =>
                  expireOrCancelOrder(id, '已取消待支付订单并释放锁定优惠券与积分')
                }
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {!isStaticDemo && paymentSuccessOrder && (
              <PaymentSuccessFlipModal
                key={`payment-success-flip-${paymentSuccessOrder.order.id}`}
                order={paymentSuccessOrder.order}
                earnedPoints={paymentSuccessOrder.earnedPoints}
                mintedPassCode={paymentSuccessOrder.mintedPassCode}
                paymentMethod={paymentSuccessOrder.method}
                powerSavingMode={powerSavingMode}
                onClose={() => setPaymentSuccessOrder(null)}
                onOpenQrPass={() => {
                  const ordId = paymentSuccessOrder.order.id;
                  setPaymentSuccessOrder(null);
                  openQrPassModal(ordId);
                }}
                onGoToItinerary={() => {
                  const ordId = paymentSuccessOrder.order.id;
                  setPaymentSuccessOrder(null);
                  setFocusedOrderId(ordId);
                  switchTab('itinerary');
                }}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {activeRefundOrder && (
              <RefundModal
                key={`refund-modal-${activeRefundOrder.id}`}
                order={activeRefundOrder}
                powerSavingMode={powerSavingMode}
                isStaticDemo={isStaticDemo}
                onContactSupport={() => notify('静态演示版未连接人工客服；此入口不会发送任何请求。', 'warning')}
                onSubmitRefund={handleSubmitRefund}
                onWithdrawRefund={handleWithdrawRefund}
                onAdvanceRefund={handleAdvanceRefund}
                onClose={() => setRefundOrderId(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {notificationsOpen && (
              <NotificationCenterModal
                key="notification-center-modal"
                notifications={notifications}
                powerSavingMode={powerSavingMode}
                onMarkRead={(id) =>
                  setNotifications((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                  )
                }
                onMarkAllRead={() => {
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  notify('已将全部通知标为已读');
                }}
                onClearRead={() => {
                  setNotifications((prev) => prev.filter((n) => !n.read));
                  notify('已清理已读消息记录');
                }}
                onTriggerAction={handleNotificationAction}
                onClose={() => setNotificationsOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {travelersOpen && (
              <TravelersModal
                key="travelers-modal"
                travelers={travelers}
                powerSavingMode={powerSavingMode}
                onSaveTraveler={handleSaveTraveler}
                onDeleteTraveler={handleDeleteTraveler}
                onSetDefaultTraveler={handleSetDefaultTraveler}
                onNotify={notify}
                onClose={() => setTravelersOpen(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <Suspense fallback={null}>
          <AnimatePresence>
            {!isStaticDemo && invoiceModalState && (
              <InvoiceModal
                key={`invoice-modal-${invoiceModalState.orderId ?? 'all'}`}
                bookings={bookings}
                invoiceTitles={invoiceTitles}
                initialOrderId={invoiceModalState.orderId}
                powerSavingMode={powerSavingMode}
                onIssueInvoice={handleIssueInvoice}
                onSaveTitle={handleSaveInvoiceTitle}
                onNotify={notify}
                onClose={() => setInvoiceModalState(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <AnimatePresence>

          {butlerModalState && (
            <ButlerServiceModal
              key={`butler-modal-${butlerModalState.orderId ?? butlerModalState.pkg?.id ?? 'default'}-${butlerModalState.nonce ?? 0}`}
              bookings={bookings}
              travelers={travelers}
              butlerRequests={butlerRequests}
              initialOrderId={butlerModalState.orderId ?? null}
              initialStepId={butlerModalState.stepId ?? null}
              initialPkg={butlerModalState.pkg ?? null}
              initialCategory={butlerModalState.category ?? 'shuttle'}
              initialTab={butlerModalState.tab ?? 'ai'}
              initialTicketId={butlerModalState.ticketId ?? null}
              initialAiPrompt={butlerModalState.aiPrompt}
              powerSavingMode={powerSavingMode}
              packages={PACKAGES}
              coupons={coupons}
              pointsBalance={pointsBalance}
              vacationPersona={vacationPersona}
              browsingHistory={browsingHistory}
              onDispatchRequest={handleDispatchButlerRequest}
              onReplyRequest={handleReplyButlerRequest}
              onUpdateRequestStatus={handleUpdateButlerRequestStatus}
              onGoToItinerary={(orderId) => {
                setFocusedOrderId(orderId);
                switchTab('itinerary');
              }}
              onToggleStepVerified={handleToggleStepVerified}
              onOpenQrModal={(order) => openQrPassModal(order.id)}
              onSelectPackage={(pkg) => setSelectedPkg(pkg)}
              onOpenInvoiceModal={(orderId) => openInvoiceModal(orderId ?? null)}
              onNotify={notify}
              onClose={() => setButlerModalState(null)}
            />
          )}

          {rescheduleConflictPrompt && (
            <MotionSheet
              key="reschedule-conflict-sheet"
              onClose={() => setRescheduleConflictPrompt(null)}
              ariaLabel="行程日期冲突提醒与自动微调建议"
              powerSavingMode={powerSavingMode}
              sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-4 shadow-2xl border-t border-[var(--line)]"
            >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-[var(--tx)]">
                        检测到行程日期重叠
                      </h2>
                      <p className="text-[11px] text-[var(--tx2)] mt-0.5 leading-snug">
                        目标时间{' '}
                        <span className="font-bold text-[var(--tx)] tabular-nums">
                          {rescheduleConflictPrompt.requestedDate}{' '}
                          {rescheduleConflictPrompt.requestedTime}
                        </span>{' '}
                        与已预订订单重叠
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRescheduleConflictPrompt(null)}
                    aria-label="关闭冲突提示"
                    className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 冲突明细卡片 */}
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 p-3 space-y-1.5 text-xs">
                  <div className="font-extrabold text-amber-950 dark:text-amber-200">
                    冲突订单：{rescheduleConflictPrompt.conflictOrderTitle}
                  </div>
                  <div className="text-[11px] text-amber-900 dark:text-amber-300/90 leading-relaxed tabular-nums">
                    当日已有安排：{rescheduleConflictPrompt.conflictStepsSummary}
                  </div>
                </div>

                {/* 最优间隙调整方案预览卡片 */}
                <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/35 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--acc)]" />
                      <span>AI 间隙最优空闲窗口</span>
                    </span>
                    <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                      额外耗时 ≈ {rescheduleConflictPrompt.optimalPlan.estimatedOverheadMinutes} 分钟
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--tx)] tabular-nums">
                      <Calendar className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                      <span>
                        {rescheduleConflictPrompt.optimalPlan.date}{' '}
                        {rescheduleConflictPrompt.optimalPlan.time}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] truncate">
                      {rescheduleConflictPrompt.optimalPlan.gapDescription}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                    {rescheduleConflictPrompt.optimalPlan.reason}
                  </p>
                </div>

                <div className="space-y-2">
                  {/* 默认高亮操作按钮：自动选择最优调整方案 */}
                  <button
                    type="button"
                    autoFocus
                    onClick={() => {
                      const { optimalPlan, orderId, stepId } =
                        rescheduleConflictPrompt;
                      applyReschedule(
                        orderId,
                        stepId,
                        optimalPlan.date,
                        optimalPlan.time
                      );
                      setRescheduleConflictPrompt(null);
                      notify(
                        `已自动移入耗时最少窗口 ${optimalPlan.date.slice(5)} ${optimalPlan.time}（${optimalPlan.gapDescription}）`
                      );
                    }}
                    className="w-full py-3 px-4 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[46px] inline-flex items-center justify-center gap-1.5 shadow-md ring-2 ring-[var(--acc)]/35 active:scale-[0.99] transition-transform"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--pri-d), var(--acc))',
                    }}
                  >
                    <Zap className="w-4 h-4 shrink-0 text-amber-200" />
                    <span>
                      自动选择最优调整方案（
                      {rescheduleConflictPrompt.optimalPlan.date.slice(5)}{' '}
                      {rescheduleConflictPrompt.optimalPlan.time}）
                    </span>
                  </button>

                  {(rescheduleConflictPrompt.suggestedDate !==
                    rescheduleConflictPrompt.optimalPlan.date ||
                    rescheduleConflictPrompt.suggestedTime !==
                      rescheduleConflictPrompt.optimalPlan.time) && (
                    <button
                      type="button"
                      onClick={() => {
                        applyReschedule(
                          rescheduleConflictPrompt.orderId,
                          rescheduleConflictPrompt.stepId,
                          rescheduleConflictPrompt.suggestedDate,
                          rescheduleConflictPrompt.suggestedTime
                        );
                        setRescheduleConflictPrompt(null);
                      }}
                      className="w-full py-2.5 rounded-full text-xs font-bold bg-[var(--pri-xl)] border border-[var(--pri)]/30 text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[40px] inline-flex items-center justify-center gap-1.5"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        备选微调至 {rescheduleConflictPrompt.suggestedDate.slice(5)}{' '}
                        {rescheduleConflictPrompt.suggestedTime}
                      </span>
                    </button>
                  )}

                  {rescheduleConflictPrompt.altDate &&
                    rescheduleConflictPrompt.altTime && (
                      <button
                        type="button"
                        onClick={() => {
                          applyReschedule(
                            rescheduleConflictPrompt.orderId,
                            rescheduleConflictPrompt.stepId,
                            rescheduleConflictPrompt.altDate!,
                            rescheduleConflictPrompt.altTime!
                          );
                          setRescheduleConflictPrompt(null);
                        }}
                        className="w-full py-2.5 rounded-full text-xs font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx)] cursor-pointer min-h-[40px]"
                      >
                        改至空闲日 {rescheduleConflictPrompt.altDate.slice(5)}{' '}
                        {rescheduleConflictPrompt.altTime}
                      </button>
                    )}

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        applyReschedule(
                          rescheduleConflictPrompt.orderId,
                          rescheduleConflictPrompt.stepId,
                          rescheduleConflictPrompt.requestedDate,
                          rescheduleConflictPrompt.requestedTime
                        );
                        setRescheduleConflictPrompt(null);
                      }}
                      className="py-2.5 rounded-full text-[11px] font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] cursor-pointer min-h-[42px]"
                    >
                      仍按原时间调整
                    </button>
                    <button
                      type="button"
                      onClick={() => setRescheduleConflictPrompt(null)}
                      className="py-2.5 rounded-full text-[11px] font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] cursor-pointer min-h-[42px]"
                    >
                      取消调整
                    </button>
                  </div>
                </div>
            </MotionSheet>
          )}

          {pendingBookingConflict && (
            <MotionSheet
              key="booking-conflict-sheet"
              onClose={() => setPendingBookingConflict(null)}
              ariaLabel="假期高峰或极端天气出行预警"
              powerSavingMode={powerSavingMode}
              sheetClassName="bg-white dark:bg-[#131d1b] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-4 shadow-2xl border-t border-[var(--line)]"
            >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-[var(--tx)]">
                        检测到假日高峰 / 极端天气预警
                      </h2>
                      <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums">
                        {pendingBookingConflict.pkg.destination} · 拟定出发{' '}
                        {pendingBookingConflict.checkInDate}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingBookingConflict(null)}
                    aria-label="关闭预警"
                    className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {pendingBookingConflict.report.conflicts.map((c, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 p-3 space-y-1"
                    >
                      <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                        {c.title}
                      </div>
                      <p className="text-[11px] text-amber-900 dark:text-amber-300/90 leading-relaxed">
                        {c.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 p-3 space-y-1">
                  <div className="text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>推荐避峰稳妥出行日</span>
                  </div>
                  <div className="text-sm font-extrabold text-[var(--tx)] tabular-nums">
                    {pendingBookingConflict.report.recommendedSafeDate}（工作日错峰体验更佳）
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const {
                        pkg,
                        guests,
                        pricing,
                        appliedCoupon,
                        selectedTravelers,
                        report,
                      } = pendingBookingConflict;
                      setPendingBookingConflict(null);
                      finalizeBookPackage(
                        pkg,
                        report.recommendedSafeDate,
                        guests,
                        pricing,
                        appliedCoupon,
                        selectedTravelers
                      );
                    }}
                    className="w-full min-h-[44px] py-3 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>
                      改期至推荐日期 ({pendingBookingConflict.report.recommendedSafeDate})
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const {
                          pkg,
                          checkInDate,
                          guests,
                          pricing,
                          appliedCoupon,
                          selectedTravelers,
                        } = pendingBookingConflict;
                        setPendingBookingConflict(null);
                        finalizeBookPackage(
                          pkg,
                          checkInDate,
                          guests,
                          pricing,
                          appliedCoupon,
                          selectedTravelers
                        );
                      }}
                      className="min-h-[44px] py-2.5 rounded-full text-[11px] font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx)] cursor-pointer"
                    >
                      仍按原日期预订
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingBookingConflict(null)}
                      className="min-h-[44px] py-2.5 rounded-full text-[11px] font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] cursor-pointer"
                    >
                      取消预订
                    </button>
                  </div>
                </div>
            </MotionSheet>
          )}
        </AnimatePresence>

        <BookmarkFlyOverlay
          items={flyBookmarks}
          onDone={(id) =>
            setFlyBookmarks((prev) => prev.filter((item) => item.id !== id))
          }
        />

        {/* 好评提交闭环：页面级温和色彩反馈光晕 */}
        <AnimatePresence>
          {reviewFeedbackPulse && (
            <motion.div
              key={reviewFeedbackPulse.id}
              data-theme={reviewFeedbackPulse.theme}
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={
                powerSavingMode
                  ? { opacity: [0, 0.55, 0], scale: 1 }
                  : {
                      opacity: [0, 0.92, 0.65, 0],
                      scale: [0.985, 1, 1.01, 1.015],
                    }
              }
              exit={{ opacity: 0 }}
              transition={{
                duration: powerSavingMode ? 0.28 : 1.35,
                ease: APPLE_EASE,
              }}
              className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] z-40 overflow-hidden will-change-transform"
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    reviewFeedbackPulse.rating >= 4
                      ? isDarkMode
                        ? 'radial-gradient(circle at 50% 24%, rgba(52, 211, 153, 0.22) 0%, rgba(251, 191, 36, 0.14) 38%, rgba(16, 185, 129, 0.04) 68%, transparent 100%)'
                        : 'radial-gradient(circle at 50% 24%, rgba(16, 185, 129, 0.18) 0%, rgba(245, 158, 11, 0.13) 38%, color-mix(in srgb, var(--pri) 8%, transparent) 68%, transparent 100%)'
                      : isDarkMode
                      ? 'radial-gradient(circle at 50% 24%, color-mix(in srgb, var(--pri) 22%, transparent) 0%, transparent 72%)'
                      : 'radial-gradient(circle at 50% 24%, color-mix(in srgb, var(--pri) 16%, transparent) 0%, transparent 72%)',
                }}
              />
              <div
                className="absolute inset-0 rounded-none border-2"
                style={{
                  borderColor:
                    reviewFeedbackPulse.rating >= 4
                      ? isDarkMode
                        ? 'rgba(52, 211, 153, 0.26)'
                        : 'rgba(16, 185, 129, 0.24)'
                      : 'color-mix(in srgb, var(--pri) 22%, transparent)',
                }}
              />
              {reviewFeedbackPulse.rating === 5 && !powerSavingMode && (
                <div className="absolute top-[22%] left-1/2 -translate-x-1/2">
                  {[
                    { dx: -68, dy: -42, size: 5, color: '#FBBF24', delay: 0.02 },
                    { dx: -38, dy: -66, size: 4, color: '#FDE68A', delay: 0.06 },
                    { dx: 0, dy: -76, size: 5.5, color: '#F59E0B', delay: 0.04 },
                    { dx: 42, dy: -62, size: 4, color: '#FBBF24', delay: 0.08 },
                    { dx: 72, dy: -36, size: 5, color: '#FDE68A', delay: 0.03 },
                    { dx: -52, dy: 24, size: 3.5, color: '#34D399', delay: 0.07 },
                    { dx: 54, dy: 26, size: 3.5, color: '#34D399', delay: 0.05 },
                    { dx: 18, dy: -38, size: 3.5, color: '#FFFFFF', delay: 0.09 },
                  ].map((dot, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                      animate={{
                        x: dot.dx,
                        y: dot.dy,
                        scale: [0.3, 1.15, 0.4],
                        opacity: [0, 0.95, 0],
                      }}
                      transition={{
                        duration: 0.85,
                        delay: dot.delay,
                        ease: APPLE_EASE,
                      }}
                      style={{
                        width: `${dot.size}px`,
                        height: `${dot.size}px`,
                        backgroundColor: dot.color,
                      }}
                      className="absolute rounded-full will-change-transform"
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {toastMsg && (
            <motion.div
              key={toastMsg}
              initial={{ opacity: 0, y: isTabBarHidden ? 56 : 12, scale: 0.96 }}
              animate={{ opacity: 1, y: isTabBarHidden ? 44 : 0, scale: 1 }}
              exit={{ opacity: 0, y: isTabBarHidden ? 52 : 8, scale: 0.96 }}
              transition={
                powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
              }
              drag={powerSavingMode ? false : 'y'}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.08, bottom: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 16 || info.velocity.y > 180) {
                  setToastMsg(null);
                }
              }}
              onClick={() => setToastMsg(null)}
              role={toastTone === 'warning' ? 'alert' : 'status'}
              aria-live={toastTone === 'warning' ? 'assertive' : 'polite'}
              className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2.5 rounded-2xl text-xs font-bold shadow-xl backdrop-blur-md overflow-hidden w-max max-w-[358px] sm:max-w-[432px] flex items-center gap-2 leading-snug cursor-pointer select-none will-change-transform ${
                toastTone === 'warning'
                  ? 'bg-amber-950/95 text-amber-50 border border-amber-500/45'
                  : 'bg-[#182625]/94 text-white border border-white/12'
              }`}
            >
              {toastTone === 'warning' ? (
                !isOnline ? (
                  <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                )
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="min-w-0 flex-1">{toastMsg}</span>
              {toastTone === 'warning' && !isOnline && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRetryConnection();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-xl bg-amber-400 text-amber-950 text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer hover:bg-amber-300 active:scale-95 transition-all"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span>重试连接</span>
                </button>
              )}
              {!powerSavingMode && (
                <motion.span
                  aria-hidden="true"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{
                    duration:
                      toastTone === 'warning' ? (!isOnline ? 6.5 : 4.2) : 2.4,
                    ease: 'linear',
                  }}
                  className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left ${
                    toastTone === 'warning'
                      ? 'bg-amber-400/75'
                      : 'bg-emerald-400/70'
                  }`}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
