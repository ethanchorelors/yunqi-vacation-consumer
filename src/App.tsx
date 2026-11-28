/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Flame,
  Heart,
  Music,
  Music2,
  RefreshCw,
  Search,
  Rocket,
  Sparkles,
  Star,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { animate, AnimatePresence, motion, MotionConfig, type PanInfo, useMotionValue } from 'motion/react';
import { AiDiscoveryPlannerModal, AiDiscoveryPlanResponse } from './components/AiDiscoveryPlannerModal';
import { BookmarkFlyItem, BookmarkFlyOverlay } from './components/BookmarkFlyOverlay';
import {
  ButlerServiceModal,
  ButlerStatusPreviewBubble,
  ButlerStatusPreviewItem,
  resolveButlerStatusPreview,
} from './components/ButlerServiceModal';
import {
  ButlerReactionFaceSvg,
  ButlerReactionOverlayParticles,
} from './components/ButlerReactionSvgLibrary';
import {
  BUTLER_REACTION_CONFIGS,
  ButlerReactionConfig,
  ButlerReactionKind,
} from './data/butlerReactionConfig';
import { CheckoutPayModal } from './components/CheckoutPayModal';
import { PaymentSuccessFlipModal } from './components/PaymentSuccessFlipModal';
import {
  ContentSkeleton,
  GlobalSkeletonOverlay,
  GlobalSkeletonVariant,
} from './components/ContentSkeleton';
import { DiscoverRefreshView as DiscoverView } from './components/DiscoverRefreshView';
import { InspirationView } from './components/InspirationView';
import { InvoiceModal } from './components/InvoiceModal';
import { ItineraryView } from './components/ItineraryView';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductPosterModal } from './components/ProductPosterModal';
import { ProfileView } from './components/ProfileView';
import { QrPassModal } from './components/QrPassModal';
import { RefundModal } from './components/RefundModal';
import { SearchFilterModal } from './components/SearchFilterModal';
import { SettingsModal } from './components/SettingsModal';
import { AppThemeSetting } from './components/ThemePreviewCarousel';
import { StoryComposerModal, StoryDetailModal } from './components/StoryModal';
import { TopBar } from './components/TopBar';
import { TravelersModal } from './components/TravelersModal';
import { MotionSheet } from './components/MotionPrimitives';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from './utils/motionPrimitives';
import type { VacationPersonaResult } from './components/VacationPersonalityModule';
import { AiProductPosterSpec } from './utils/generateProductPoster';
import {
  detectStatutoryHoliday,
  detectUpcomingStatutoryHoliday,
} from './utils/holidayAtmosphere';
import {
  calculateOrderRefundQuote,
  computeCheckoutPricing,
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
  calculateCouponDiscount,
  findBestAvailableCoupon,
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
import { saveLocalOrderReviewDraft } from './utils/localOrderReviewDrafts';
import {
  appendDemoPaymentAttempt,
  DEMO_PAYMENT_ATTEMPTS_STORAGE_KEY,
  DemoPaymentAttempt,
  getUnresolvedDemoPaymentAttempt,
  parseDemoPaymentAttempts,
  updateDemoPaymentAttempt,
} from './utils/demoPaymentAttempts';
import {
  fetchDestinationForecast,
  weatherForecastCache,
} from './utils/weatherForecast';

const BOOKINGS_STORAGE_KEY = 'yunqi_collab_bookings_v1';
const BOOKINGS_CACHE_META_KEY = 'yunqi_bookings_cache_meta_v1';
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

interface ButlerFloatingPos {
  side: 'left' | 'right';
  yRatio: number;
}

function loadInitialButlerPos(): ButlerFloatingPos {
  if (typeof window === 'undefined') return { side: 'right', yRatio: 1 };
  try {
    const raw = window.localStorage.getItem(BUTLER_FLOATING_POS_STORAGE_KEY);
    if (!raw) return { side: 'right', yRatio: 1 };
    const parsed = JSON.parse(raw) as Partial<ButlerFloatingPos>;
    const side = parsed.side === 'left' ? 'left' : 'right';
    const yRatio =
      typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
        ? Math.max(0, Math.min(1, parsed.yRatio))
        : 1;
    return { side, yRatio };
  } catch {
    return { side: 'right', yRatio: 1 };
  }
}

function getButlerVerticalBounds() {
  if (typeof window === 'undefined') return { minY: 72, maxY: 640 };
  const vh = window.innerHeight;
  const minY = 72;
  const maxY = Math.max(minY, vh - 124);
  return { minY, maxY };
}

function computeButlerSnappedCoords(
  side: 'left' | 'right',
  yRatio: number,
  docked: boolean
) {
  if (typeof window === 'undefined') return { x: 320, y: 560 };
  const vw = window.innerWidth;
  const { minY, maxY } = getButlerVerticalBounds();
  const clampedRatio = Math.max(0, Math.min(1, yRatio));
  const y = Math.round(minY + clampedRatio * (maxY - minY));
  if (docked) {
    return {
      x: side === 'left' ? 0 : Math.max(0, vw - 38),
      y,
    };
  }
  const inset = 16;
  const orbWidth = 48;
  return {
    x: side === 'left' ? inset : Math.max(inset, vw - orbWidth - inset),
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

function normalizeDemoOrder(order: BookingOrder): BookingOrder {
  return BookingOrderLifecycle.normalize({ ...order, isDemoOrder: true });
}

function loadInitialBookings(): BookingOrder[] {
  if (typeof window === 'undefined') {
    return INITIAL_BOOKINGS.map(normalizeDemoOrder);
  }
  try {
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) {
      return INITIAL_BOOKINGS.map(normalizeDemoOrder);
    }
    const parsed = JSON.parse(raw) as BookingOrder[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_BOOKINGS.map((o) => BookingOrderLifecycle.normalize(o));
    }
    // 确保预置示例订单存在（保留本地协同变更优先）并统一同步显式生命周期状态机
    const existingIds = new Set(parsed.map((o) => o.id));
    const missingDefaults = INITIAL_BOOKINGS.filter((o) => !existingIds.has(o.id));
    return [...parsed, ...missingDefaults].map(normalizeDemoOrder);
  } catch {
    return INITIAL_BOOKINGS.map(normalizeDemoOrder);
  }
}

function loadInitialBookingCacheSavedAt(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BOOKINGS_CACHE_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: unknown };
    return typeof parsed.savedAt === 'string' ? parsed.savedAt : null;
  } catch {
    return null;
  }
}

function loadInitialDemoPaymentAttempts(): DemoPaymentAttempt[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseDemoPaymentAttempts(
      window.localStorage.getItem(DEMO_PAYMENT_ATTEMPTS_STORAGE_KEY)
    );
  } catch {
    return [];
  }
}

function formatBookingCacheTimestamp(savedAt: string | null): string {
  if (!savedAt) return '本机尚无订单快照时间记录';
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return '订单快照时间无法识别';
  return date.toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
}

const TAB_ORDER: TabId[] = ['discover', 'inspiration', 'itinerary', 'profile'];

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

export {
  BUTLER_REACTION_CONFIGS,
  type ButlerReactionConfig,
  type ButlerReactionKind,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('discover');
  const prevTabRef = useRef<TabId>('discover');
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
  const [activeButlerReaction, setActiveButlerReaction] = useState<{
    kind: ButlerReactionKind;
    nonce: number;
  } | null>(null);
  const [isButlerHolding, setIsButlerHolding] = useState(false);
  const [butlerHoldingProgress, setButlerHoldingProgress] = useState(0);
  const butlerReactionIndexRef = useRef(0);
  const butlerHoldingTimerRef = useRef<number | null>(null);
  const butlerProgressIntervalRef = useRef<number | null>(null);
  const butlerReactionClearTimerRef = useRef<number | null>(null);
  const butlerPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const butlerSuppressClickRef = useRef(false);
  const [butlerFloatingPos, setButlerFloatingPos] = useState<ButlerFloatingPos>(
    loadInitialButlerPos
  );
  const [isButlerDragging, setIsButlerDragging] = useState(false);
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
  const butlerDragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    dragging: boolean;
    lastClientX: number;
    lastTime: number;
    vx: number;
  } | null>(null);

  const clearButlerLongPress = () => {
    setIsButlerHolding(false);
    setButlerHoldingProgress(0);
    if (butlerProgressIntervalRef.current !== null) {
      window.clearInterval(butlerProgressIntervalRef.current);
      butlerProgressIntervalRef.current = null;
    }
    if (butlerHoldingTimerRef.current !== null) {
      window.clearTimeout(butlerHoldingTimerRef.current);
      butlerHoldingTimerRef.current = null;
    }
  };

  const startButlerLongPress = (e: React.PointerEvent) => {
    butlerPointerStartRef.current = { x: e.clientX, y: e.clientY };
    butlerSuppressClickRef.current = false;
    setIsButlerHolding(true);
    setButlerHoldingProgress(0);

    const holdStartTime = Date.now();
    const HOLD_DURATION = 380;

    if (butlerProgressIntervalRef.current !== null) {
      window.clearInterval(butlerProgressIntervalRef.current);
    }
    butlerProgressIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartTime;
      const progress = Math.min(1, elapsed / HOLD_DURATION);
      setButlerHoldingProgress(progress);
    }, 25);

    if (butlerHoldingTimerRef.current !== null) {
      window.clearTimeout(butlerHoldingTimerRef.current);
    }
    butlerHoldingTimerRef.current = window.setTimeout(() => {
      butlerHoldingTimerRef.current = null;
      if (butlerProgressIntervalRef.current !== null) {
        window.clearInterval(butlerProgressIntervalRef.current);
        butlerProgressIntervalRef.current = null;
      }
      setButlerHoldingProgress(1);
      butlerSuppressClickRef.current = true;
      setIsButlerHolding(false);

      const reactionList: ButlerReactionKind[] = [
        'pouty',
        'singing',
        'surprise',
        'playful',
        'dizzy',
        'tickle',
        'supercharge',
      ];
      const chosenKind =
        reactionList[butlerReactionIndexRef.current % reactionList.length];
      butlerReactionIndexRef.current += 1;

      const cfg =
        BUTLER_REACTION_CONFIGS.find((c) => c.id === chosenKind) ??
        BUTLER_REACTION_CONFIGS[0];

      triggerHapticFeedback(cfg.haptic, !powerSavingMode, {
        silentAudio: true,
      });
      if (!isMuted) {
        cfg.playAudio({ muted: isMuted });
      }
      setIsButlerEdgeDocked(false);
      setActiveButlerReaction({ kind: chosenKind, nonce: Date.now() });

      if (butlerReactionClearTimerRef.current !== null) {
        window.clearTimeout(butlerReactionClearTimerRef.current);
      }
      butlerReactionClearTimerRef.current = window.setTimeout(() => {
        setActiveButlerReaction(null);
        butlerReactionClearTimerRef.current = null;
      }, 5500);
    }, HOLD_DURATION);
  };

  const handleButlerDragPointerDown = (
    e: React.PointerEvent,
    currentlyDocked: boolean
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    startButlerLongPress(e);

    butlerDragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: butlerPosX.get(),
      startPosY: butlerPosY.get(),
      dragging: false,
      lastClientX: e.clientX,
      lastTime: performance.now(),
      vx: 0,
    };

    const handleWindowMove = (ev: PointerEvent) => {
      const session = butlerDragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;
      const dx = ev.clientX - session.startClientX;
      const dy = ev.clientY - session.startClientY;

      if (!session.dragging && Math.hypot(dx, dy) > 6) {
        session.dragging = true;
        butlerWasDraggedRef.current = true;
        butlerSuppressClickRef.current = true;
        clearButlerLongPress();
        setIsButlerDragging(true);
      }

      if (session.dragging) {
        const now = performance.now();
        const dt = Math.max(8, now - session.lastTime);
        session.vx = ((ev.clientX - session.lastClientX) / dt) * 1000;
        session.lastClientX = ev.clientX;
        session.lastTime = now;

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const maxDragX = currentlyDocked ? vw - 16 : vw - 24;
        const nextX = Math.max(-24, Math.min(maxDragX, session.startPosX + dx));
        const nextY = Math.max(64, Math.min(vh - 116, session.startPosY + dy));
        butlerPosX.set(nextX);
        butlerPosY.set(nextY);
      }
    };

    const finishDrag = (ev: PointerEvent) => {
      const session = butlerDragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      butlerDragSessionRef.current = null;
      clearButlerLongPress();

      if (session.dragging) {
        setIsButlerDragging(false);
        const vw = window.innerWidth;
        const { minY, maxY } = getButlerVerticalBounds();
        const currentX = butlerPosX.get();
        const currentY = butlerPosY.get();
        const width = currentlyDocked ? 38 : 48;
        const centerX = currentX + width / 2;
        const nextSide: 'left' | 'right' = centerX < vw / 2 ? 'left' : 'right';

        let nextDocked = currentlyDocked;
        if (!currentlyDocked) {
          const pushedPastEdge =
            (nextSide === 'left' && (currentX < -6 || (session.vx < -460 && currentX < 48))) ||
            (nextSide === 'right' && (currentX > vw - 42 || (session.vx > 460 && currentX > vw - 96)));
          nextDocked = pushedPastEdge;
        } else {
          const pulledInside =
            (butlerFloatingPos.side === 'left' && currentX > 22) ||
            (butlerFloatingPos.side === 'right' && currentX < vw - 60);
          if (pulledInside) nextDocked = false;
        }

        const nextYRatio =
          maxY > minY
            ? Math.max(0, Math.min(1, (currentY - minY) / (maxY - minY)))
            : 0.92;

        setButlerFloatingPos({ side: nextSide, yRatio: nextYRatio });
        setIsButlerEdgeDocked(nextDocked);
        const target = computeButlerSnappedCoords(nextSide, nextYRatio, nextDocked);
        if (powerSavingMode) {
          butlerPosX.set(target.x);
          butlerPosY.set(target.y);
        } else {
          animate(butlerPosX, target.x, APPLE_SPRING_SNAPPY);
          animate(butlerPosY, target.y, APPLE_SPRING_SNAPPY);
        }
        triggerHapticFeedback('tap', !powerSavingMode);

        window.setTimeout(() => {
          butlerWasDraggedRef.current = false;
          butlerSuppressClickRef.current = false;
        }, 80);
      }
    };

    window.addEventListener('pointermove', handleWindowMove);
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
  const [bookingCacheSavedAt, setBookingCacheSavedAt] = useState<string | null>(
    loadInitialBookingCacheSavedAt
  );
  const [bookingCachePersistError, setBookingCachePersistError] = useState(false);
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
  const [dismissedButlerPreviewKey, setDismissedButlerPreviewKey] = useState<
    string | null
  >(null);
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
  const [paymentAttempts, setPaymentAttempts] = useState<DemoPaymentAttempt[]>(
    loadInitialDemoPaymentAttempts
  );
  const paymentAttemptsRef = useRef<DemoPaymentAttempt[]>(paymentAttempts);
  paymentAttemptsRef.current = paymentAttempts;
  const paymentAttemptsRecoveryDoneRef = useRef(false);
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
  const [isConnectionChecking, setIsConnectionChecking] = useState(false);
  const [connectionCheckLabel, setConnectionCheckLabel] = useState<string | null>(null);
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

  useEffect(() => {
    if (typeof window === 'undefined' || isButlerDragging) return;
    const target = computeButlerSnappedCoords(
      butlerFloatingPos.side,
      butlerFloatingPos.yRatio,
      isButlerEdgeDocked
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
    powerSavingMode,
    butlerPosX,
    butlerPosY,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (butlerDragSessionRef.current?.dragging) return;
      const target = computeButlerSnappedCoords(
        butlerFloatingPos.side,
        butlerFloatingPos.yRatio,
        isButlerEdgeDocked
      );
      butlerPosX.set(target.x);
      butlerPosY.set(target.y);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [
    butlerFloatingPos.side,
    butlerFloatingPos.yRatio,
    isButlerEdgeDocked,
    butlerPosX,
    butlerPosY,
  ]);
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
  const [pendingBookingReprice, setPendingBookingReprice] = useState<{
    pkg: PackageItem;
    originalDate: string;
    suggestedDate: string;
    guests: string;
    previousPricing: CheckoutPricingResult;
    revisedPricing: CheckoutPricingResult;
    previousCoupon?: { id: string; title: string; discount: number };
    revisedCoupon?: { id: string; title: string; discount: number };
    selectedTravelers?: OrderTravelerSnapshot[];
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

      // 底部导航与智能管家在浏览过程中保持常显，避免滚动状态切换造成入口闪退。
      // 发现页搜索框只做视觉折叠并保留原始占位，文档高度不会随滚动突变。
      scrollBurstTravelRef.current = 0;
      clearTabFadeTimer();
      if (isTabBarHiddenRef.current) {
        isTabBarHiddenRef.current = false;
        setIsTabBarHidden(false);
      }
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
      if (butlerProgressIntervalRef.current !== null) {
        window.clearInterval(butlerProgressIntervalRef.current);
      }
      if (butlerHoldingTimerRef.current !== null) {
        window.clearTimeout(butlerHoldingTimerRef.current);
      }
      if (butlerReactionClearTimerRef.current !== null) {
        window.clearTimeout(butlerReactionClearTimerRef.current);
      }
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

      if (tabParam === 'enterprise') {
        prevTabRef.current = 'profile';
        setActiveTab('profile');
        setEnterpriseOpenTrigger((n) => n + 1);
      } else if (tabParam && TAB_ORDER.includes(tabParam as TabId)) {
        const nextTab = tabParam as TabId;
        prevTabRef.current = nextTab;
        setActiveTab(nextTab);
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
          prevTabRef.current = 'itinerary';
          setActiveTab('itinerary');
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
        if (!tabParam) {
          prevTabRef.current = 'itinerary';
          setActiveTab('itinerary');
        }
        if (matchedOrder) {
          setFocusedOrderId(matchedOrder.id);
          if (qrParam === '1' || qrParam === 'true') {
            setQrModalOrderId(matchedOrder.id);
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
      const savedAt = new Date().toISOString();
      window.localStorage.setItem(
        BOOKINGS_CACHE_META_KEY,
        JSON.stringify({ savedAt, orderCount: bookings.length })
      );
      setBookingCacheSavedAt(savedAt);
      setBookingCachePersistError(false);
    } catch {
      setBookingCachePersistError(true);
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
  }, [bookings]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        DEMO_PAYMENT_ATTEMPTS_STORAGE_KEY,
        JSON.stringify(paymentAttempts)
      );
    } catch {
      // Keep the in-memory attempt available for this tab when local storage is full.
    }
  }, [paymentAttempts]);

  useEffect(() => {
    if (paymentAttemptsRecoveryDoneRef.current) return;
    const unresolved = getUnresolvedDemoPaymentAttempt(paymentAttempts);
    if (!unresolved) {
      paymentAttemptsRecoveryDoneRef.current = true;
      return;
    }
    const order = bookings.find((item) => item.id === unresolved.orderId);
    if (order?.status === 'pending_payment') {
      if (!order.paymentStatusUnknown) {
        setBookings((prev) =>
          prev.map((item) =>
            item.id === order.id
              ? { ...item, paymentStatusUnknown: true }
              : item
          )
        );
      }
      setCheckoutOrderId(order.id);
      setToastTone('warning');
      setToastMsg('已恢复本地“结果未知”演练；这不代表真实支付状态，请勿据此判断扣款');
    }
    paymentAttemptsRecoveryDoneRef.current = true;
  }, [bookings, paymentAttempts]);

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
      } else if (e.key === DEMO_PAYMENT_ATTEMPTS_STORAGE_KEY && e.newValue) {
        const parsed = parseDemoPaymentAttempts(e.newValue);
        paymentAttemptsRef.current = parsed;
        setPaymentAttempts(parsed);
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

  const handleSimulatePaymentUnknown = (orderId: string, method: PaymentMethod) => {
    const order = bookingsRef.current.find((item) => item.id === orderId);
    if (!order || order.status !== 'pending_payment' || !order.isDemoOrder) return;
    const existing = getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, orderId);
    if (existing) {
      setCheckoutOrderId(orderId);
      notify('该订单已有未决演练记录，已暂停重复确认', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const attempt: DemoPaymentAttempt = {
      id: `DEMO-PAY-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      orderId,
      method,
      amount: order.totalPrice,
      status: 'unknown',
      createdAt: now,
      updatedAt: now,
      checkCount: 0,
      isDemo: true,
    };
    const next = appendDemoPaymentAttempt(paymentAttemptsRef.current, attempt);
    paymentAttemptsRef.current = next;
    setPaymentAttempts(next);
    setBookings((prev) =>
      prev.map((item) =>
        item.id === orderId ? { ...item, paymentStatusUnknown: true } : item
      )
    );
    setCheckoutOrderId(orderId);
    notify('已保存本地结果未知演练；没有向支付渠道发起请求或扣款', 'warning');
  };

  const handleCheckDemoPaymentStatus = (attempt: DemoPaymentAttempt) => {
    const current = getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, attempt.orderId);
    if (!current || current.id !== attempt.id) return;
    const now = new Date().toISOString();
    const next = updateDemoPaymentAttempt(paymentAttemptsRef.current, attempt.id, {
      lastCheckedAt: now,
      updatedAt: now,
      checkCount: current.checkCount + 1,
    });
    paymentAttemptsRef.current = next;
    setPaymentAttempts(next);
    notify('本地检查完成：仍为“结果未知”；原型没有真实支付网关可查询', 'warning');
  };

  const handleEndDemoPaymentAttempt = (attempt: DemoPaymentAttempt) => {
    const current = getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, attempt.orderId);
    if (!current || current.id !== attempt.id) return;
    const now = new Date().toISOString();
    const next = updateDemoPaymentAttempt(paymentAttemptsRef.current, attempt.id, {
      status: 'ended_unpaid',
      updatedAt: now,
      lastCheckedAt: now,
    });
    paymentAttemptsRef.current = next;
    setPaymentAttempts(next);
    setBookings((prev) =>
      prev.map((item) =>
        item.id === attempt.orderId
          ? { ...item, paymentStatusUnknown: false }
          : item
      )
    );
    const order = bookingsRef.current.find((item) => item.id === attempt.orderId);
    if (
      order &&
      BookingOrderLifecycle.isDeadlineExpired(
        { ...order, paymentStatusUnknown: false },
        Date.now()
      )
    ) {
      expireOrCancelOrder(
        attempt.orderId,
        `待付订单 ${attempt.orderId} 已超时关闭，锁定的优惠券与积分已退回`
      );
      return;
    }
    notify('本地演练已结束并恢复待支付操作；不代表任何真实交易结果');
  };

  const handleContactSupportForDemo = (orderId: string) => {
    setCheckoutOrderId(null);
    setButlerModalState({
      orderId,
      category: 'consult',
      tab: 'ai',
      aiPrompt: `我想了解订单 ${orderId} 的支付恢复路径。请说明：本原型只有本机演练记录，没有接入真实支付查询或人工客服；不要声称已经查询到交易结果。`,
      nonce: Date.now(),
    });
    notify('已打开本地管家问答面板；不是已送达的人工客服请求');
  };

  // 检测网络在线/离线状态并在断网时通过 Toast 提示离线缓存降级方案
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      setIsOnline(false);
      setConnectionCheckLabel(null);
      setToastTone('warning');
      setToastMsg('浏览器报告网络已断开；订单快照可读，但库存、价格与支付状态无法核验');
    };

    const handleOnline = () => {
      setIsOnline(true);
      setToastTone('default');
      setToastMsg('浏览器报告网络接口已恢复；这不代表缓存、库存、报价或支付状态已同步');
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

  const handleRetryConnection = async () => {
    if (isConnectionChecking) return;
    setIsConnectionChecking(true);
    setConnectionCheckLabel('正在检查本站页面服务；不会刷新页面或同步交易数据…');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    try {
      if (!navigator.onLine) {
        throw new Error('browser-offline');
      }
      const response = await fetch(
        `${window.location.origin}/?__connectivity_check=${Date.now()}`,
        { method: 'HEAD', cache: 'no-store', credentials: 'same-origin', signal: controller.signal }
      );
      if (!response.ok) throw new Error(`site-http-${response.status}`);
      setIsOnline(true);
      setConnectionCheckLabel('本站页面服务可访问；库存、最终价格和支付状态仍未核验。');
      notify('本站页面服务可访问；这不代表库存、价格或支付状态已更新');
    } catch {
      setIsOnline(false);
      setConnectionCheckLabel('暂时无法确认本站服务可达；仍显示本机快照，实时状态不可核验。');
      notify('本站连通性检查未通过；仍可阅读本机订单快照', 'warning');
    } finally {
      window.clearTimeout(timeoutId);
      setIsConnectionChecking(false);
    }
  };

  const switchTab = (nextTab: TabId) => {
    if (nextTab === activeTab) return;
    if (activeTab === 'discover') {
      try {
        window.sessionStorage.setItem('yunqi.discover.scroll.v1', String(window.scrollY));
        window.sessionStorage.setItem('yunqi.discover.scroll.preserve.v1', '1');
      } catch {
        // Discovery scroll restoration is optional when session storage is unavailable.
      }
    }
    const prevIdx = TAB_ORDER.indexOf(prevTabRef.current);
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
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    triggerLoading(220);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      else if (pendingBookingReprice) setPendingBookingReprice(null);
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
    pendingBookingReprice,
  ]);

  const handleSelectPackage = (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrder?: BookingOrder,
    preferredGuests?: string
  ) => {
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
    setSelectedPkgInitialGuests(preferredGuests);
    setSelectedPkgBookingContext(bookedOrder ?? null);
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
    if (getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, orderId)) {
      setCheckoutOrderId(orderId);
      notify('该订单存在未决支付演练，已暂停自动关闭；先处理本地恢复状态', 'warning');
      return;
    }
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
            paymentStatusUnknown: false,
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
    setCheckoutOrderId((current) => (current === orderId ? null : current));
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
    const checkExpiredPendingOrders = () => {
      const now = Date.now();
      const expired = bookingsRef.current.filter((b) =>
        BookingOrderLifecycle.isDeadlineExpired(b, now) &&
        !getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, b.id)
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
    setSelectedPkgInitialGuests(undefined);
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
        isDemoOrder: true,
        paymentExpiresAt: nowMs + 15 * 60 * 1000,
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
        reason: `已创建「${pkg.title}」演示待支付订单；房态待商家确认，未锁定真实库存`,
        actor: '交易引擎',
      }
    );

    const modalFadeMs = powerSavingMode ? 120 : 240;
    bookingCloseTimerRef.current = window.setTimeout(() => {
      bookingCloseTimerRef.current = null;
      setGlobalSkeleton({
        variant: 'booking',
        label: `正在生成「${pkg.title}」日期与人数演示估价...`,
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
        setCheckoutOrderId(orderId);
        pushNotification({
          category: 'trade',
          title: `演示待确认订单：${pkg.title}`,
          message: `已生成 ${checkInDate} 的费用预览（¥${pricing.snapshot.finalPayable.toLocaleString()}）；不会锁定真实房态，余量、最终价格与退改条款待商家确认。`,
          orderId,
          actionType: 'open_pay',
          actionLabel: '查看演示费用',
        });
        notify('演示订单已创建：不会锁定真实房态或扣款，请核对费用与条款');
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

  const handlePrepareSafeDateReprice = () => {
    if (!pendingBookingConflict) return;
    const {
      pkg,
      guests,
      pricing: previousPricing,
      appliedCoupon: previousCoupon,
      selectedTravelers,
      report,
    } = pendingBookingConflict;
    const suggestedDate = report.recommendedSafeDate;
    const dateOnlyPricing = computeCheckoutPricing({
      pkg,
      checkInDate: suggestedDate,
      guestsLabel: guests,
      availablePoints: pointsBalance,
      usePoints: false,
    });
    let revisedCoupon: { id: string; title: string; discount: number } | undefined;
    if (previousCoupon) {
      const selected = coupons.find((coupon) => coupon.id === previousCoupon.id);
      const selectedEval = selected
        ? calculateCouponDiscount(
            selected,
            dateOnlyPricing.snapshot.dateAdjustedSubtotal,
            pkg
          )
        : null;
      if (selected && selectedEval?.eligible) {
        revisedCoupon = {
          id: selected.id,
          title: selected.title,
          discount: selectedEval.discount,
        };
      } else {
        const alternative = findBestAvailableCoupon(
          coupons,
          dateOnlyPricing.snapshot.dateAdjustedSubtotal,
          pkg
        );
        if (alternative) {
          revisedCoupon = {
            id: alternative.coupon.id,
            title: alternative.coupon.title,
            discount: alternative.discount,
          };
        }
      }
    }
    const revisedPricing = computeCheckoutPricing({
      pkg,
      checkInDate: suggestedDate,
      guestsLabel: guests,
      couponDiscount: revisedCoupon?.discount ?? 0,
      availablePoints: pointsBalance,
      usePoints: previousPricing.snapshot.pointsUsed > 0,
    });
    setPendingBookingConflict(null);
    setPendingBookingReprice({
      pkg,
      originalDate: pendingBookingConflict.checkInDate,
      suggestedDate,
      guests,
      previousPricing,
      revisedPricing,
      previousCoupon,
      revisedCoupon,
      selectedTravelers,
    });
  };

  const handleConfirmPayment = (orderId: string, method: PaymentMethod) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (getUnresolvedDemoPaymentAttempt(paymentAttemptsRef.current, orderId)) {
      notify('该订单仍有未决支付演练，不能重复确认；请检查记录或先结束演练', 'warning');
      return;
    }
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
      actor: '本地演示流程',
      reason: `演示确认完成（未发生真实扣款）；金额 ¥${targetOrder.totalPrice.toLocaleString()} 仅为估价，通码与服务节点仅作界面预览，仍待商家正式确认`,
      patch: {
        paidAt,
        paymentMethod: method,
        paymentExpiresAt: undefined,
        paymentStatusUnknown: false,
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
    const prevIdx = TAB_ORDER.indexOf(prevTabRef.current);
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
      title: `演示流程已完成：${targetOrder.packageTitle}`,
      message: `订单 ${orderId} 的演示流程已完成，未发生真实扣款。¥${targetOrder.totalPrice.toLocaleString()} 仅为估价；房态、最终价格及服务须由商家正式确认，演示通码不可用于实际核销。${
        earned > 0 ? `积分 +${earned} 也为模拟值。` : ''
      }`,
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '查看演示行程',
    });
    notify(
      earned > 0
        ? `演示确认完成（未扣款）；通码与 +${earned} 积分仅为预览`
        : '演示确认完成（未扣款）；凭证仅为预览，需商家确认'
    );
  };

  const handlePayLater = (orderId: string) => {
    setCheckoutOrderId(null);
    const prevIdx = TAB_ORDER.indexOf(prevTabRef.current);
    const nextIdx = TAB_ORDER.indexOf('itinerary');
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    prevTabRef.current = 'itinerary';
    setActiveTab('itinerary');
    setFocusedOrderId(orderId);
    notify('已保留本地演示待确认单 15 分钟（不占真实库存）；可在行程页继续查看费用演示');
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
        '断网核销仅记入本机演示状态；不验证商家凭证，也不会自动同步，请联网后由商家现场核验',
        'warning'
      );
    }
  };

  const handleCancelOrder = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (targetOrder?.status === 'pending_payment') {
      expireOrCancelOrder(orderId, '待支付订单已取消，锁定的优惠券与积分已退回');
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
      refundId: `${targetOrder.isDemoOrder ? 'DEMO-RF' : 'RF'}-${orderId.slice(-4)}-${Math.floor(100 + Math.random() * 899)}`,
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
          actor: targetOrder.isDemoOrder ? '本地演示' : '售后中心',
          reason: targetOrder.isDemoOrder
            ? `本地演示售后流程已启动：${payload.reason}`
            : payload.disputedStepIds.length > 0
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
      title: targetOrder.isDemoOrder
        ? `演示售后流程已启动：${targetOrder.packageTitle}`
        : payload.disputedStepIds.length > 0
          ? `已立案争议仲裁：${targetOrder.packageTitle}`
          : `退款申请已受理：${targetOrder.packageTitle}`,
      message: targetOrder.isDemoOrder
        ? `演示编号 ${record.refundId}；模拟金额 ¥${quote.estimatedRefundAmount.toLocaleString()}，不会产生真实退款。`
        : `退款单号 ${record.refundId}，预计原路退回 ¥${quote.estimatedRefundAmount.toLocaleString()}。`,
      orderId,
      actionType: 'open_refund',
      actionLabel: targetOrder.isDemoOrder ? '查看演示进度' : '查看退款进度',
    });
    notify(
      targetOrder.isDemoOrder
        ? `已启动本地售后演示，模拟金额 ¥${quote.estimatedRefundAmount.toLocaleString()}；不会发生真实退款`
        : payload.disputedStepIds.length > 0
        ? `已提交争议仲裁与售后申请（冻结 ${payload.disputedStepIds.length} 项子券，预退 ¥${quote.estimatedRefundAmount.toLocaleString()}）`
        : `退款申请已受理，预计退回 ¥${quote.estimatedRefundAmount.toLocaleString()}`
    );
  };

  const handleWithdrawRefund = (orderId: string) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status !== 'refunding') return;
    const rec = targetOrder.refundRecord;
    if (rec && (rec.stage === 'processing' || rec.stage === 'credited')) {
      notify(
        targetOrder.isDemoOrder
          ? '演示流程已进入后续阶段，当前演示设置不可撤回'
          : '退款已进入原路打款清算阶段，当前不可撤回取消',
        'warning'
      );
      return;
    }
    setBookings((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const allVerified =
          order.steps.length > 0 && order.steps.every((s) => s.verified);
        const restoredStatus = allVerified ? 'completed' : 'active';
        const result = BookingOrderLifecycle.transition(order, restoredStatus, {
          actor: order.isDemoOrder ? '本地演示' : '用户操作',
          reason: order.isDemoOrder
            ? '已撤回本地售后演示，恢复此前的演示行程状态'
            : '撤回退款申请，子券解冻并恢复履约状态',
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
      title: targetOrder.isDemoOrder
        ? `已撤回演示售后流程：${targetOrder.packageTitle}`
        : `已撤回退款恢复出行：${targetOrder.packageTitle}`,
      message: targetOrder.isDemoOrder
        ? '已恢复此前的本地演示行程状态；不会影响真实订单或凭证。'
        : '子券已解冻并恢复正常核销权限，祝您旅途愉快。',
      orderId,
      actionType: 'open_itinerary',
      actionLabel: '返回行程',
    });
    notify(
      targetOrder.isDemoOrder
        ? '已撤回本地售后演示，恢复此前的演示行程状态'
        : '已撤回退款申请，子券已解冻并恢复正常出行核销'
    );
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
        title: targetOrder.isDemoOrder
          ? `演示售后流程进入下一阶段：${targetOrder.packageTitle}`
          : `退款复核通过进入打款：${targetOrder.packageTitle}`,
        message: targetOrder.isDemoOrder
          ? `演示编号 ${rec.refundId}；模拟金额 ¥${rec.estimatedRefundAmount.toLocaleString()}，不会实际打款。`
          : `退款单 ${rec.refundId} 已进入原路打款清算，预计退回 ¥${rec.estimatedRefundAmount.toLocaleString()}。`,
        orderId,
        actionType: 'open_refund',
        actionLabel: targetOrder.isDemoOrder ? '查看演示进度' : '追踪打款进度',
      });
      notify(
        targetOrder.isDemoOrder
          ? '本地售后演示已推进至下一阶段；不会进行真实打款'
          : '平台与商户复核通过，已进入原路打款清算阶段'
      );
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
      const shouldVoidInvoice = !targetOrder.isDemoOrder && Boolean(
        targetOrder.invoiceRecord &&
          !getOrderInvoiceableInfo(simulatedOrder).eligible
      );

      setBookings((prev) =>
        prev.map((order) => {
        if (order.id !== orderId || !order.refundRecord) return order;
        const result = BookingOrderLifecycle.transition(order, 'refunded', {
            actor: order.isDemoOrder ? '本地演示' : '清算系统',
            reason: order.isDemoOrder
              ? `本地售后演示流程结束（模拟金额 ¥${rec.estimatedRefundAmount.toLocaleString()}，未发生真实退款）`
              : `退款 ¥${rec.estimatedRefundAmount.toLocaleString()} 已原路到账闭环${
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
                creditedAt: order.isDemoOrder ? undefined : nowIso,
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

      if (!targetOrder.isDemoOrder && rec.returnedCouponTitle && targetOrder.couponId) {
        setCoupons((prev) =>
          prev.map((c) =>
            c.id === targetOrder.couponId
              ? { ...c, status: 'available', usedOrderId: undefined, usedAt: undefined }
              : c
          )
        );
      }

      const netPointsDelta = rec.returnedPoints - rec.deductedEarnedPoints;
      if (!targetOrder.isDemoOrder && netPointsDelta !== 0) {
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
        title: targetOrder.isDemoOrder
          ? `演示售后流程已结束：${targetOrder.packageTitle}`
          : `退款已原路到账 ¥${rec.estimatedRefundAmount.toLocaleString()}`,
        message: targetOrder.isDemoOrder
          ? `模拟金额 ¥${rec.estimatedRefundAmount.toLocaleString()}；未发生真实退款、打款或凭证核销。`
          : `订单 ${targetOrder.packageTitle} 售后已闭环${
            rec.returnedCouponTitle ? `，「${rec.returnedCouponTitle}」已退回卡包` : ''
          }${shouldVoidInvoice ? '，原电子发票已自动冲红作废' : ''}。`,
        orderId,
        actionType: 'open_refund',
        actionLabel: targetOrder.isDemoOrder ? '查看演示明细' : '查看退款明细',
      });
      notify(
        targetOrder.isDemoOrder
          ? `本地售后演示流程已结束：模拟金额 ¥${rec.estimatedRefundAmount.toLocaleString()}；未发生真实退款`
          : `退款 ¥${rec.estimatedRefundAmount.toLocaleString()} 已原路到账${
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

  const handleSubmitOrderReview = (orderId: string, review: BookingReview) => {
    const targetOrder = bookingsRef.current.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status !== 'completed') {
      notify('仅已完成的行程/订单可保存评价草稿。', 'warning');
      return false;
    }
    const saved = saveLocalOrderReviewDraft(orderId, review);
    if (!saved) {
      notify('浏览器未能保存本机草稿；内容尚未发布，请稍后重试。', 'warning');
      return false;
    }

    if (reviewFeedbackTimerRef.current !== null) {
      window.clearTimeout(reviewFeedbackTimerRef.current);
    }
    setReviewFeedbackPulse({
      id: Date.now(),
      theme: targetOrder.theme ?? appTheme,
      rating: review.rating,
    });
    reviewFeedbackTimerRef.current = window.setTimeout(() => {
      reviewFeedbackTimerRef.current = null;
      setReviewFeedbackPulse(null);
    }, powerSavingMode ? 320 : 1450);

    notify('本机评价草稿已保存；尚未发布，也未发送给商家。');
    return true;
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
    notify('游记已加入本机演示信息流；仅当前会话可见，未上传。');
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
  const activeCheckoutPaymentAttempt = activeCheckoutOrder
    ? getUnresolvedDemoPaymentAttempt(paymentAttempts, activeCheckoutOrder.id)
    : undefined;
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
      dispatchSummary: reply.dispatchSummary,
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
          text: reply.replyText,
          createdAt: new Date(Date.now() + 1000).toISOString(),
          tag: '正在安排调度',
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
      title: `管家 ${butler.name} 已接单：${payload.title}`,
      message: reply.dispatchSummary,
      orderId: targetOrder?.id,
      actionType: 'open_butler',
      actionLabel: '查看管家进度',
    });
    notify(`已派单给驻地管家 ${butler.name}：${reply.dispatchSummary}`);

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
          dispatchSummary: followUp.dispatchSummary,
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
              text: followUp.replyText,
              createdAt: new Date(Date.now() + 900).toISOString(),
              tag: '管家实时回复',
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
    notify(`管家 ${butler.name} 已回复您的补充需求`);

    if (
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
      status === 'ready'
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
            status === 'ready'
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
        title: `管家安排已就绪：${target.title}`,
        message: autoNote,
        orderId: target.orderId,
        actionType: 'open_butler',
        actionLabel: '查看管家详情',
      });
    }
    notify(`${target.title}：${statusLabel}`);
  };

  const handleNotificationAction = (item: AppNotification) => {
    setNotificationsOpen(false);
    const linkedOrder = item.orderId
      ? bookingsRef.current.find((b) => b.id === item.orderId)
      : undefined;

    switch (item.actionType) {
      case 'open_pay': {
        if (linkedOrder && linkedOrder.status === 'pending_payment') {
          setCheckoutOrderId(linkedOrder.id);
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
          setRefundOrderId(linkedOrder.id);
        } else if (linkedOrder) {
          setFocusedOrderId(linkedOrder.id);
          switchTab('itinerary');
          notify('该订单退款申请已撤回或已恢复履约，已定位至当前行程');
        } else {
          switchTab('profile');
        }
        break;
      case 'open_invoice':
        setInvoiceModalState({ orderId: linkedOrder ? linkedOrder.id : null });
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
      pendingBookingConflict ||
      pendingBookingReprice
  );

  const activeButlerCount = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return butlerRequests.filter((r) => {
      if (r.status === 'completed' || r.status === 'cancelled') return false;
      const linkedOrder = r.orderId
        ? bookings.find((booking) => booking.id === r.orderId)
        : undefined;
      if (!linkedOrder) return true;
      const checkInDay = new Date(`${linkedOrder.checkInDate}T00:00:00`);
      return Number.isNaN(checkInDay.getTime()) || checkInDay >= todayStart;
    }).length;
  }, [bookings, butlerRequests]);

  // 原型模式仅命中本机天气缓存；未命中时使用季候参考，不请求在线天气服务。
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

  const butlerStatusPreview = useMemo(
    () => resolveButlerStatusPreview(bookings, butlerRequests),
    [bookings, butlerRequests, butlerWeatherTick]
  );

  const visibleButlerStatusPreview =
    butlerStatusPreview &&
    butlerStatusPreview.key !== dismissedButlerPreviewKey
      ? butlerStatusPreview
      : null;

  const activeReactionConfig = useMemo(() => {
    if (!activeButlerReaction) return null;
    return (
      BUTLER_REACTION_CONFIGS.find(
        (c) => c.id === activeButlerReaction.kind
      ) ?? BUTLER_REACTION_CONFIGS[0]
    );
  }, [activeButlerReaction]);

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
          className="mx-auto w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[1280px] min-h-screen bg-[var(--bg)] shadow-2xl lg:shadow-none pb-16 relative overflow-x-clip sm:border-x sm:border-[var(--line)]/60 lg:border-x-0"
          style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <TopBar
            activeTab={activeTab}
            onSelectTab={switchTab}
            onOpenQr={() => {
              setQrModalOrderId(null);
              if (!isOnline) {
                notify(
                  '断网时仅可查看本机订单与演示码；支付、库存和实际核销状态无法核验',
                  'warning'
                );
              }
            }}
            onQuickOpenItineraryQr={() => {
              const earliestActive = bookings
                .filter((b) => b.status === 'active')
                .slice()
                .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))[0];
              setQrModalOrderId(earliestActive ? earliestActive.id : null);
              if (!isOnline) {
                notify(
                  '断网时仅可查看本机订单与演示码；支付、库存和实际核销状态无法核验',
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
                  <div className="flex items-start gap-2 min-w-0">
                    <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-extrabold text-amber-950 dark:text-amber-100 leading-snug">
                        离线浏览 · 本机订单快照时间：{formatBookingCacheTimestamp(bookingCacheSavedAt)}
                      </div>
                      <div className="text-[10px] leading-snug text-amber-900/85 dark:text-amber-200/85">
                        库存、最终价格、支付与核销状态无法在线核验；{bookingCachePersistError ? '本次本机保存失败。' : '快照可能已过期。'}
                      </div>
                      {connectionCheckLabel && (
                        <div className="text-[10px] leading-snug text-amber-900 dark:text-amber-200" role="status">
                          {connectionCheckLabel}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isConnectionChecking}
                    onClick={handleRetryConnection}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-xl bg-amber-900 text-amber-50 dark:bg-amber-400 dark:text-amber-950 text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 shrink-0 ${isConnectionChecking ? 'animate-spin' : ''}`} />
                    <span>{isConnectionChecking ? '检查中' : '检查本站'}</span>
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
                        setQrModalOrderId(order.id);
                        if (!isOnline) {
                          notify(
                            '断网时仅可查看本机订单与演示码；支付、库存和实际核销状态无法核验',
                            'warning'
                          );
                        }
                      }}
                      onOpenPayModal={(order) => setCheckoutOrderId(order.id)}
                      onOpenRefundModal={(order) => setRefundOrderId(order.id)}
                      onOpenInvoiceModal={(order) =>
                        setInvoiceModalState({ orderId: order.id })
                      }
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
                      autoStatutoryHoliday={autoStatutoryHoliday}
                      statutoryHoliday={autoStatutoryHoliday ?? upcomingStatutoryHoliday}
                      onSelectPackage={(pkg, preferredDate, preferredGuests) =>
                        handleSelectPackage(pkg, preferredDate, undefined, preferredGuests)
                      }
                      onToggleSave={handleToggleSave}
                      onOpenSearch={handleOpenSearch}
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
                      onOpenInvoiceModal={(orderId) =>
                        setInvoiceModalState({ orderId: orderId ?? null })
                      }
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
                        setQrModalOrderId(order.id);
                        if (!isOnline) {
                          notify(
                            '断网时仅可查看本机订单与演示码；支付、库存和实际核销状态无法核验',
                            'warning'
                          );
                        }
                      }}
                      onOpenPayModal={(order) => setCheckoutOrderId(order.id)}
                      onCancelOrder={handleCancelOrder}
                      onOpenRefundModal={(order) => setRefundOrderId(order.id)}
                      onArchiveCompletedOrder={handleArchiveCompletedOrder}
                      onDeleteOrder={handleDeleteOrder}
                      onOpenReview={(orderId) => {
                        setFocusedOrderId(orderId);
                        switchTab('itinerary');
                        setReviewOrderRequest({ orderId, nonce: Date.now() });
                      }}
                      onClaimCouponCode={handleClaimCouponCode}
                      onNotify={notify}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {activeTab === 'discover' && isDiscoverCompact && !anyModalOpen && (
            <div className="yunqi-compact-search" role="search">
              <button type="button" onClick={() => handleOpenSearch()}>
                <Search size={17} aria-hidden="true" />
                <span>搜索目的地、主题或日期</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          <footer className="px-4 sm:px-6 lg:px-8 py-7 text-center text-[10.5px] text-[var(--tx3)] tracking-widest">
            — 已 经 到 底 了 —
          </footer>

          <GlobalSkeletonOverlay
            visible={Boolean(globalSkeleton)}
            variant={globalSkeleton?.variant ?? 'general'}
            label={globalSkeleton?.label}
          />
        </div>

        {/* 右下角「回到顶部」火箭按钮（独立锚定，避免与可自由拖拽的智能管家位置冲突） */}
        <div className="fixed bottom-[136px] left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] px-4 sm:px-6 lg:px-8 pointer-events-none z-30 flex flex-col items-end overflow-x-clip">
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

        {/* 全屏自由拖拽 + 松手自动贴边「智能管家」悬浮层 */}
        <motion.div
          style={{
            x: butlerPosX,
            y: butlerPosY,
            pointerEvents: isTabBarHidden ? 'none' : 'auto',
          }}
          className="fixed top-0 left-0 z-30"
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
                  opacity: isTabBarHidden ? 0 : 1,
                  scale: isButlerDragging ? 1.06 : isTabBarHidden ? 0.88 : 1,
                }}
                exit={
                  powerSavingMode
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : { opacity: 0, scale: 0.86, transition: { duration: 0.16 } }
                }
                transition={{
                  opacity: {
                    duration: powerSavingMode ? 0.12 : isTabBarHidden ? 0.18 : 0.24,
                    ease: APPLE_EASE,
                  },
                  scale: powerSavingMode
                    ? { duration: 0.12 }
                    : isTabBarHidden
                    ? { duration: 0.2, ease: APPLE_EASE }
                    : APPLE_SPRING_SNAPPY,
                }}
                className="relative flex items-center"
              >
                {/* 实时服务 / 紧急气象研判屏幕边缘状态预览气泡（随靠边方向左右自动镜像） */}
                <AnimatePresence>
                  {visibleButlerStatusPreview &&
                    !activeButlerReaction &&
                    !isButlerDragging &&
                    !isTabBarHidden && (
                      <ButlerStatusPreviewBubble
                        key={`edge-preview-${visibleButlerStatusPreview.key}`}
                        item={visibleButlerStatusPreview}
                        powerSavingMode={powerSavingMode}
                        placement="screen-edge"
                        onJump={handleJumpButlerStatusPreview}
                        onDismiss={() =>
                          setDismissedButlerPreviewKey(
                            visibleButlerStatusPreview.key
                          )
                        }
                        className={`absolute top-1/2 -translate-y-1/2 z-20 ${
                          butlerFloatingPos.side === 'left'
                            ? 'left-14'
                            : 'right-14'
                        }`}
                      />
                    )}
                </AnimatePresence>

                {/* 智能管家长按多种搞怪与情绪彩蛋动效 */}
                <AnimatePresence>
                  {activeButlerReaction && activeReactionConfig && !isButlerDragging && (
                    <>
                      {!powerSavingMode && (
                        <>
                          {activeButlerReaction.kind === 'pouty' && (
                            <>
                              <motion.span
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.4, x: -4, y: -4 }}
                                animate={{
                                  opacity: [0, 0.9, 0],
                                  scale: [0.5, 1.25, 1.45],
                                  x: [-6, -26],
                                  y: [-6, -38],
                                }}
                                transition={{
                                  duration: 1.35,
                                  repeat: 3,
                                  ease: 'easeOut',
                                }}
                                className="pointer-events-none absolute -top-1 left-0 text-rose-400 drop-shadow-xs z-30"
                              >
                                <Cloud className="w-4 h-4 fill-rose-200/50" />
                              </motion.span>
                              <motion.span
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.4, x: 4, y: -4 }}
                                animate={{
                                  opacity: [0, 0.9, 0],
                                  scale: [0.5, 1.3, 1.5],
                                  x: [6, 26],
                                  y: [-6, -40],
                                }}
                                transition={{
                                  duration: 1.4,
                                  delay: 0.1,
                                  repeat: 3,
                                  ease: 'easeOut',
                                }}
                                className="pointer-events-none absolute -top-1 right-0 text-orange-400 drop-shadow-xs z-30"
                              >
                                <Cloud className="w-4 h-4 fill-orange-200/50" />
                              </motion.span>
                              <motion.span
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.5, y: 0 }}
                                animate={{
                                  opacity: [0, 1, 0.85, 0],
                                  scale: [0.5, 1.2, 1, 0.8],
                                  y: -30,
                                }}
                                transition={{ duration: 1.2, repeat: 3, ease: 'easeOut' }}
                                className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 font-extrabold text-rose-500 text-xs z-30 select-none"
                              >
                                💢
                              </motion.span>
                            </>
                          )}

                          {activeButlerReaction.kind === 'singing' &&
                            [
                              { Icon: Music, x: -12, y: -36, delay: 0, rot: -14 },
                              { Icon: Music2, x: 8, y: -44, delay: 0.16, rot: 12 },
                              { Icon: Music, x: -24, y: -24, delay: 0.34, rot: -10 },
                            ].map((note, idx) => {
                              const NoteIcon = note.Icon;
                              return (
                                <motion.span
                                  key={`butler-note-${idx}`}
                                  aria-hidden="true"
                                  initial={{ opacity: 0, scale: 0.5, x: 0, y: 0, rotate: 0 }}
                                  animate={{
                                    opacity: [0, 1, 1, 0],
                                    scale: [0.5, 1.08, 1, 0.8],
                                    x: note.x,
                                    y: note.y,
                                    rotate: note.rot,
                                  }}
                                  transition={{
                                    duration: 1.5,
                                    delay: note.delay,
                                    repeat: 2,
                                    repeatDelay: 0.15,
                                    ease: APPLE_EASE,
                                  }}
                                  className="pointer-events-none absolute top-0 left-3 z-30 text-[var(--pri-d)] dark:text-[var(--pri)] drop-shadow-xs"
                                >
                                  <NoteIcon className="w-4 h-4" />
                                </motion.span>
                              );
                            })}

                          {activeButlerReaction.kind === 'dizzy' &&
                            [
                              { Icon: Star, delay: 0, x: -16, y: -26 },
                              { Icon: Sparkles, delay: 0.22, x: 12, y: -30 },
                              { Icon: Star, delay: 0.44, x: -2, y: -36 },
                            ].map((s, idx) => {
                              const StarIcon = s.Icon;
                              return (
                                <motion.span
                                  key={`butler-star-${idx}`}
                                  aria-hidden="true"
                                  initial={{ opacity: 0, scale: 0.5 }}
                                  animate={{
                                    opacity: [0, 1, 1, 0],
                                    scale: [0.6, 1.2, 0.8],
                                    x: s.x,
                                    y: s.y,
                                    rotate: [0, 180, 360],
                                  }}
                                  transition={{
                                    duration: 1.4,
                                    delay: s.delay,
                                    repeat: 2,
                                    ease: 'easeInOut',
                                  }}
                                  className="pointer-events-none absolute top-0 left-4 z-30 text-amber-400 drop-shadow-xs"
                                >
                                  <StarIcon className="w-3.5 h-3.5 fill-amber-300" />
                                </motion.span>
                              );
                            })}

                          {activeButlerReaction.kind === 'tickle' &&
                            [
                              { x: -14, y: -32, rot: -12, delay: 0 },
                              { x: 14, y: -38, rot: 14, delay: 0.16 },
                              { x: 0, y: -44, rot: 0, delay: 0.32 },
                            ].map((h, idx) => (
                              <motion.span
                                key={`butler-heart-${idx}`}
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
                                animate={{
                                  opacity: [0, 1, 1, 0],
                                  scale: [0.5, 1.15, 0.85],
                                  x: h.x,
                                  y: h.y,
                                  rotate: h.rot,
                                }}
                                transition={{
                                  duration: 1.35,
                                  delay: h.delay,
                                  repeat: 2,
                                  ease: 'easeOut',
                                }}
                                className="pointer-events-none absolute top-0 left-3.5 z-30 text-pink-500 drop-shadow-xs"
                              >
                                <Heart className="w-3.5 h-3.5 fill-pink-400" />
                              </motion.span>
                            ))}

                          {activeButlerReaction.kind === 'supercharge' && (
                            <>
                              <motion.span
                                aria-hidden="true"
                                initial={{ scale: 0.8, opacity: 0.9 }}
                                animate={{ scale: 1.6, opacity: 0 }}
                                transition={{ duration: 0.9, repeat: 2, ease: 'easeOut' }}
                                className="pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400 z-30"
                              />
                              <motion.span
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.5, y: 0 }}
                                animate={{ opacity: [0, 1, 0], scale: [0.6, 1.3, 0.9], y: -30 }}
                                transition={{ duration: 1.0, repeat: 2 }}
                                className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-emerald-400 z-30"
                              >
                                <Zap className="w-4 h-4 fill-emerald-300" />
                              </motion.span>
                            </>
                          )}

                          {(activeButlerReaction.kind === 'surprise' ||
                            activeButlerReaction.kind === 'playful') && (
                            <ButlerReactionOverlayParticles
                              reactionId={activeButlerReaction.kind}
                              powerSavingMode={powerSavingMode}
                            />
                          )}
                        </>
                      )}

                      {/* 彩蛋状态对话气泡（左右侧靠边自适应翻转） */}
                      <motion.button
                        type="button"
                        initial={{
                          opacity: 0,
                          x: butlerFloatingPos.side === 'left' ? -10 : 10,
                          scale: 0.9,
                        }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{
                          opacity: 0,
                          x: butlerFloatingPos.side === 'left' ? -8 : 8,
                          scale: 0.92,
                        }}
                        transition={
                          powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
                        }
                        onClick={() => {
                          setActiveButlerReaction(null);
                          handleOpenGlobalButler();
                        }}
                        className={`absolute top-1/2 -translate-y-1/2 p-2.5 rounded-2xl bg-[var(--card)]/96 backdrop-blur-md border border-[var(--line)] shadow-xl text-left min-w-[205px] max-w-[265px] cursor-pointer hover:border-[var(--pri)] transition-all z-30 ${
                          butlerFloatingPos.side === 'left'
                            ? 'left-14'
                            : 'right-14'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${activeReactionConfig.badgeClass}`}
                          >
                            {activeReactionConfig.badge}
                          </span>
                          <span className="text-[10px] text-[var(--pri-d)] dark:text-[var(--pri)] font-bold flex items-center gap-0.5">
                            点我对话 <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                        <div className="text-[11.5px] font-extrabold text-[var(--tx)] leading-tight">
                          {activeReactionConfig.speechText}
                        </div>
                        <div className="text-[9.5px] text-[var(--tx3)] font-medium mt-0.5 truncate">
                          {activeReactionConfig.subText}
                        </div>
                      </motion.button>
                    </>
                  )}
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileHover={powerSavingMode || isButlerDragging ? undefined : { y: -2 }}
                  whileTap={powerSavingMode || isButlerDragging ? undefined : { scale: 0.92 }}
                  onPointerDown={(e) => handleButlerDragPointerDown(e, false)}
                  onClick={() => {
                    if (butlerWasDraggedRef.current) return;
                    if (butlerSuppressClickRef.current) {
                      butlerSuppressClickRef.current = false;
                      return;
                    }
                    handleOpenGlobalButler();
                  }}
                  aria-label={
                    activeButlerCount > 0
                      ? `智能管家（${activeButlerCount} 项服务进行中，可拖拽位置、松手自动贴边，长按互动）`
                      : '智能管家（可拖拽位置、松手自动贴边，长按互动）'
                  }
                  title="拖拽移动位置（松手自动贴边）· 长按互动"
                  className="touch-none relative w-12 h-12 min-w-[48px] min-h-[48px] rounded-full text-white border border-white/30 dark:border-white/15 flex items-center justify-center cursor-grab active:cursor-grabbing select-none transition-shadow"
                  style={{
                    background: activeReactionConfig
                      ? activeReactionConfig.bgGradient
                      : 'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                    boxShadow: activeReactionConfig
                      ? `0 12px 28px -6px ${activeReactionConfig.shadowColor}`
                      : '0 12px 28px -6px rgba(13,148,136,0.48)',
                  }}
                >
                  {isButlerHolding && (
                    <svg className="absolute -inset-1 w-[56px] h-[56px] pointer-events-none -rotate-90 z-20">
                      <circle
                        cx="28"
                        cy="28"
                        r="25"
                        stroke="rgba(255,255,255,0.25)"
                        strokeWidth="2.5"
                        fill="none"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r="25"
                        stroke="#2dd4bf"
                        strokeWidth="2.5"
                        fill="none"
                        strokeDasharray={157}
                        strokeDashoffset={157 * (1 - butlerHoldingProgress)}
                        strokeLinecap="round"
                      />
                    </svg>
                  )}

                  <motion.span
                    aria-hidden="true"
                    animate={
                      activeButlerReaction?.kind === 'pouty' && !powerSavingMode
                        ? {
                            x: [-2.5, 2.5, -2, 2, -1, 1, 0],
                            scale: [1, 1.15, 1.08, 1.12, 1],
                          }
                        : activeButlerReaction?.kind === 'singing' && !powerSavingMode
                        ? {
                            rotate: [0, -10, 10, -8, 6, -3, 0],
                            scale: [1, 1.08, 1.04, 1.08, 1],
                          }
                        : activeButlerReaction?.kind === 'dizzy' && !powerSavingMode
                        ? {
                            rotate: [0, 90, 180, 270, 360],
                            scale: [1, 0.94, 1.06, 0.96, 1],
                          }
                        : activeButlerReaction?.kind === 'tickle' && !powerSavingMode
                        ? {
                            y: [0, -5, 2, -3, 1, 0],
                            x: [-2, 2, -1.5, 1.5, 0],
                            scale: [1, 1.12, 0.95, 1.06, 1],
                          }
                        : activeButlerReaction?.kind === 'supercharge' && !powerSavingMode
                        ? {
                            scale: [1, 0.92, 1.2, 1],
                          }
                        : activeButlerReaction?.kind === 'surprise' && !powerSavingMode
                        ? {
                            y: [0, -6, 1, -3, 0],
                            scale: [1, 1.18, 0.96, 1.1, 1],
                          }
                        : activeButlerReaction?.kind === 'playful' && !powerSavingMode
                        ? {
                            rotate: [0, -14, 12, -8, 6, 0],
                            scale: [1, 1.1, 1.04, 1.08, 1],
                          }
                        : isButlerHolding && !powerSavingMode
                        ? { scale: 0.92 }
                        : { rotate: 0, scale: 1, x: 0, y: 0 }
                    }
                    transition={
                      activeButlerReaction && !powerSavingMode
                        ? {
                            duration:
                              activeButlerReaction.kind === 'dizzy'
                                ? 1.2
                                : activeButlerReaction.kind === 'singing'
                                ? 1.4
                                : 1.0,
                            repeat: 2,
                            ease: 'easeInOut',
                          }
                        : { duration: 0.2 }
                    }
                    className="relative inline-flex items-center justify-center"
                  >
                    {activeButlerReaction && activeReactionConfig ? (
                      <ButlerReactionFaceSvg
                        reactionId={activeButlerReaction.kind}
                        accentColor={activeReactionConfig.accentColor}
                        powerSavingMode={powerSavingMode}
                        className="w-6 h-6 shrink-0"
                        variant="header"
                      />
                    ) : (
                      <Bot className="w-[22px] h-[22px] shrink-0" />
                    )}
                    {activeButlerReaction?.kind === 'pouty' && (
                      <>
                        <span className="absolute top-[13px] -left-1 w-2 h-1 rounded-full bg-rose-300 dark:bg-rose-400 opacity-90 shadow-2xs pointer-events-none" />
                        <span className="absolute top-[13px] -right-1 w-2 h-1 rounded-full bg-rose-300 dark:bg-rose-400 opacity-90 shadow-2xs pointer-events-none" />
                      </>
                    )}
                  </motion.span>
                  {activeButlerCount > 0 && (
                    <span
                      className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums leading-none border-2 border-[var(--bg)] shadow-xs"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      {activeButlerCount > 9 ? '9+' : activeButlerCount}
                    </span>
                  )}
                </motion.button>

                {/* 一键贴边隐藏把手（左右侧靠边自适应） */}
                {!isButlerDragging && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setIsButlerEdgeDocked(true);
                    }}
                    aria-label="贴边隐藏智能管家"
                    title="贴边隐藏"
                    className={`absolute bottom-0.5 w-[22px] h-[22px] rounded-full bg-[var(--card)]/95 border border-[var(--line)] text-[var(--tx2)] hover:text-[var(--pri-d)] dark:hover:text-[var(--pri)] shadow-sm flex items-center justify-center cursor-pointer active:scale-90 transition-all z-20 ${
                      butlerFloatingPos.side === 'left'
                        ? '-left-2.5'
                        : '-right-2.5'
                    }`}
                  >
                    {butlerFloatingPos.side === 'left' ? (
                      <ChevronLeft className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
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
                <AnimatePresence>
                  {visibleButlerStatusPreview &&
                    !isButlerDragging &&
                    !isTabBarHidden && (
                      <ButlerStatusPreviewBubble
                        key={`docked-edge-preview-${visibleButlerStatusPreview.key}`}
                        item={visibleButlerStatusPreview}
                        powerSavingMode={powerSavingMode}
                        placement="screen-edge"
                        onJump={handleJumpButlerStatusPreview}
                        onDismiss={() =>
                          setDismissedButlerPreviewKey(
                            visibleButlerStatusPreview.key
                          )
                        }
                        className={`absolute top-1/2 -translate-y-1/2 z-20 ${
                          butlerFloatingPos.side === 'left'
                            ? 'left-11'
                            : 'right-11'
                        }`}
                      />
                    )}
                </AnimatePresence>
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
                    opacity: isTabBarHidden ? 0 : 0.94,
                    x: 0,
                    scale: isButlerDragging ? 1.04 : isTabBarHidden ? 0.9 : 1,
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
                      duration: powerSavingMode ? 0.12 : isTabBarHidden ? 0.18 : 0.24,
                      ease: APPLE_EASE,
                    },
                    scale: {
                      duration: powerSavingMode ? 0.12 : 0.2,
                      ease: APPLE_EASE,
                    },
                  }}
                  onPointerDown={(e) => handleButlerDragPointerDown(e, true)}
                  onClick={() => {
                    if (butlerWasDraggedRef.current || isTabBarHidden) return;
                    if (butlerSuppressClickRef.current) {
                      butlerSuppressClickRef.current = false;
                      return;
                    }
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setIsButlerEdgeDocked(false);
                  }}
                  aria-label={
                    activeButlerCount > 0
                      ? `展开已贴边隐藏的智能管家（${activeButlerCount} 项服务进行中）`
                      : '展开已贴边隐藏的智能管家'
                  }
                  title="点击展开或拖拽移动位置"
                  className={`touch-none relative w-[38px] h-11 text-white border border-white/30 dark:border-white/15 shadow-[0_8px_22px_-6px_rgba(13,148,136,0.42)] backdrop-blur-md flex items-center justify-center gap-0.5 cursor-grab active:cursor-grabbing ${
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
                      <Bot className="w-4 h-4 shrink-0" />
                      <ChevronRight className="w-3.5 h-3.5 opacity-90 shrink-0" />
                    </>
                  ) : (
                    <>
                      <ChevronLeft className="w-3.5 h-3.5 opacity-90 shrink-0" />
                      <Bot className="w-4 h-4 shrink-0" />
                    </>
                  )}
                  {activeButlerCount > 0 && (
                    <span
                      className={`absolute top-1 w-2 h-2 rounded-full border border-[var(--bg)] shadow-2xs ${
                        butlerFloatingPos.side === 'left' ? 'right-1.5' : 'left-1.5'
                      }`}
                      style={{ backgroundColor: 'var(--acc)' }}
                    />
                  )}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* 移动端底部弹窗抽屉 */}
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
              onNotify={notify}
              onBook={handleBookPackage}
              onClose={() => {
                setSelectedPkg(null);
                setSelectedPkgInitialDate(undefined);
                setSelectedPkgInitialGuests(undefined);
                setSelectedPkgBookingContext(null);
              }}
            />
          )}

          {posterTargetPkg && (
            <ProductPosterModal
              key={`product-poster-${posterTargetPkg.id}`}
              pkg={posterTargetPkg}
              isOnline={isOnline}
              cachedSpec={productPosterCache[posterTargetPkg.id]}
              onCacheSpec={(pkgId, spec) =>
                setProductPosterCache((prev) => ({ ...prev, [pkgId]: spec }))
              }
              onNotify={notify}
              onClose={() => setPosterTargetPkg(null)}
            />
          )}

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

          {searchOpen && (
            <SearchFilterModal
              key="search-modal"
              initialPreset={searchPreset}
              isOnline={isOnline}
              savedPackageIds={savedPackageIds}
              clickBoosts={clickBoosts}
              onToggleSave={handleToggleSave}
              onSharePoster={(pkg) => setPosterTargetPkg(pkg)}
              onSelectPackage={(pkg, preferredDate, preferredGuests) =>
                handleSelectPackage(pkg, preferredDate, undefined, preferredGuests)
              }
              onClose={() => setSearchOpen(false)}
            />
          )}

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

          {storyComposerOpen && (
            <StoryComposerModal
              key="story-composer"
              onPublish={handlePublishStory}
              onClose={() => setStoryComposerOpen(false)}
            />
          )}

          {qrModalOrderId !== undefined && (
            <QrPassModal
              key="qr-pass-modal"
              bookings={bookings}
              focusedOrderId={qrModalOrderId ?? undefined}
              powerSavingMode={powerSavingMode}
              onToggleStepVerified={handleToggleStepVerified}
              onOpenInvoiceModal={(order) =>
                setInvoiceModalState({ orderId: order.id })
              }
              onOpenReview={(orderId) => {
                setQrModalOrderId(undefined);
                setFocusedOrderId(orderId);
                switchTab('itinerary');
                setReviewOrderRequest({ orderId, nonce: Date.now() });
              }}
              onClose={() => setQrModalOrderId(undefined)}
            />
          )}

          {activeCheckoutOrder && (
            <CheckoutPayModal
              key={`checkout-pay-${activeCheckoutOrder.id}`}
              order={activeCheckoutOrder}
              powerSavingMode={powerSavingMode}
              onConfirmPay={handleConfirmPayment}
              onPayLater={handlePayLater}
              paymentAttempt={activeCheckoutPaymentAttempt}
              onSimulateResultUnknown={handleSimulatePaymentUnknown}
              onCheckPaymentStatus={handleCheckDemoPaymentStatus}
              onEndDemoAttempt={handleEndDemoPaymentAttempt}
              onContactSupport={handleContactSupportForDemo}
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

          {paymentSuccessOrder && (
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
                setQrModalOrderId(ordId);
              }}
              onGoToItinerary={() => {
                const ordId = paymentSuccessOrder.order.id;
                setPaymentSuccessOrder(null);
                setFocusedOrderId(ordId);
                switchTab('itinerary');
              }}
            />
          )}

          {activeRefundOrder && (
            <RefundModal
              key={`refund-modal-${activeRefundOrder.id}`}
              order={activeRefundOrder}
              powerSavingMode={powerSavingMode}
              onSubmitRefund={handleSubmitRefund}
              onWithdrawRefund={handleWithdrawRefund}
              onAdvanceRefund={handleAdvanceRefund}
              onClose={() => setRefundOrderId(null)}
            />
          )}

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

          {invoiceModalState && (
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
              onOpenQrModal={(order) => setQrModalOrderId(order.id)}
              onSelectPackage={(pkg) => setSelectedPkg(pkg)}
              onOpenInvoiceModal={(orderId) =>
                setInvoiceModalState({ orderId: orderId ?? null })
              }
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
                    onClick={handlePrepareSafeDateReprice}
                    className="w-full min-h-[44px] py-3 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>
                      查看推荐日期新估价 ({pendingBookingConflict.report.recommendedSafeDate})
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

          {pendingBookingReprice && (
            <MotionSheet
              key="booking-reprice-confirm-sheet"
              onClose={() => setPendingBookingReprice(null)}
              ariaLabel="推荐日期重新估价确认"
              powerSavingMode={powerSavingMode}
              sheetClassName="bg-white dark:bg-[#131d1b] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-4 shadow-2xl border-t border-[var(--line)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">推荐日期 · 重新估价</div>
                  <h2 className="mt-1 text-base font-extrabold text-[var(--tx)]">先核对变化，再继续预订</h2>
                  <p className="mt-1 text-[11px] text-[var(--tx2)]">日期 {pendingBookingReprice.originalDate} → {pendingBookingReprice.suggestedDate} · {pendingBookingReprice.guests}</p>
                </div>
                <button
                  type="button"
                  aria-label="关闭价格确认"
                  onClick={() => setPendingBookingReprice(null)}
                  className="w-9 h-9 rounded-full bg-[var(--bg)] text-[var(--tx2)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-[var(--bg)] p-4 space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="text-[10px] text-[var(--tx3)]">原日期估价</div>
                    <div className="text-base font-bold text-[var(--tx2)] tabular-nums">¥{pendingBookingReprice.previousPricing.snapshot.finalPayable.toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[var(--tx3)]">推荐日期新估价</div>
                    <div className="text-2xl font-extrabold text-[var(--acc)] tabular-nums">¥{pendingBookingReprice.revisedPricing.snapshot.finalPayable.toLocaleString()}</div>
                  </div>
                </div>
                <div className={`rounded-xl px-3 py-2 text-xs font-extrabold text-center ${pendingBookingReprice.revisedPricing.snapshot.finalPayable > pendingBookingReprice.previousPricing.snapshot.finalPayable ? 'bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-200' : 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-200'}`}>
                  价格差额 {pendingBookingReprice.revisedPricing.snapshot.finalPayable > pendingBookingReprice.previousPricing.snapshot.finalPayable ? '+' : pendingBookingReprice.revisedPricing.snapshot.finalPayable < pendingBookingReprice.previousPricing.snapshot.finalPayable ? '−' : ''}¥{Math.abs(pendingBookingReprice.revisedPricing.snapshot.finalPayable - pendingBookingReprice.previousPricing.snapshot.finalPayable).toLocaleString()}
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">优惠券</span><span className="text-right font-semibold text-[var(--tx)]">{pendingBookingReprice.previousCoupon?.title ?? '未使用'}（−¥{pendingBookingReprice.previousPricing.snapshot.couponDiscount.toLocaleString()}） → {pendingBookingReprice.previousCoupon ? pendingBookingReprice.revisedCoupon?.title ?? '原券不再适用' : '未使用'}（−¥{pendingBookingReprice.revisedPricing.snapshot.couponDiscount.toLocaleString()}）</span></div>
                  <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">积分抵扣</span><span className="font-semibold text-[var(--tx)]">¥{pendingBookingReprice.previousPricing.snapshot.pointsDiscount.toLocaleString()} → ¥{pendingBookingReprice.revisedPricing.snapshot.pointsDiscount.toLocaleString()}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">出行人</span><span className="font-semibold text-[var(--tx)]">保留已选 {pendingBookingReprice.selectedTravelers?.length ?? 0} 位</span></div>
                </div>
              </div>

              <div role="note" className="rounded-xl border border-amber-200 dark:border-amber-700/40 bg-amber-50 dark:bg-amber-950/30 p-3 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
                这是按原型规则重新计算的本地估价，不是实时商家报价；库存与最终价格仍待商家确认。只有确认下方按钮后才会生成订单。
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingBookingReprice(null)}
                  className="min-h-[44px] rounded-full bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] text-xs font-bold cursor-pointer"
                >
                  返回日期选择
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const choice = pendingBookingReprice;
                    setPendingBookingReprice(null);
                    finalizeBookPackage(
                      choice.pkg,
                      choice.suggestedDate,
                      choice.guests,
                      choice.revisedPricing,
                      choice.revisedCoupon,
                      choice.selectedTravelers
                    );
                  }}
                  className="min-h-[44px] rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold cursor-pointer"
                >
                  确认新估价并继续
                </button>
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
              className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[1280px] z-40 overflow-hidden will-change-transform"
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
