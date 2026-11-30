import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Luggage,
  MapPin,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  TicketPercent,
  UserCheck,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  APPLE_DURATION,
  APPLE_EASE,
  APPLE_SPRING_SHEET,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import {
  AnimatedNumber,
  ExpandableCollapse,
  MotionDialog,
  SegmentedSlidePill,
} from './MotionPrimitives';
import { resolveButlerForContext } from '../data/butlerData';
import {
  getPackageLiveSummary,
  loadDirectPackageReviews,
  PackageReviewItem,
  REVIEWS_UPDATED_EVENT,
} from '../data/packageReviewsData';
import { THEME_LIBRARY } from '../data/resortData';
import { getPackageGallery } from '../data/resortImagery';
import {
  calculateCouponDiscount,
  findBestAvailableCoupon,
  getCouponExpiryInfo,
} from '../data/couponsData';
import { checkBookingConflicts } from '../utils/bookingConflicts';
import {
  CheckoutPricingResult,
  computeCheckoutPricing,
  getDatePriceFactor,
  GUEST_SPEC_OPTIONS,
} from '../utils/priceEngine';
import {
  buildTravelerSnapshots,
  getRequiredTravelerCount,
  maskIdNumber,
} from '../data/w2AccountData';
import {
  BookingOrder,
  CouponItem,
  OrderTravelerSnapshot,
  PackageItem,
  ServiceItem,
  ThemeKey,
  TravelerProfile,
} from '../types/resort';
import { ThemeArtwork } from './ThemeArtwork';
import { CouponModule } from './CouponModule';
import { PreTripPrepHub } from './PreTripPrepHub';
import {
  PackageServiceDrawer,
  PackageServiceRow,
} from './PackageServiceDrawer';
import { PackageReviewsSection } from './PackageReviewsSection';
import { ProductMediaViewerModal } from './ProductMediaViewerModal';
import { isStaticDemo } from '../utils/staticDemo';

interface ProductDetailModalProps {
  pkg: PackageItem;
  appliedTheme: ThemeKey;
  isSaved: boolean;
  favoriteCount?: number;
  initialCheckInDate?: string;
  initialGuests?: string;
  initialTab?: 'details' | 'reviews';
  bookedOrder?: BookingOrder;
  bookings?: BookingOrder[];
  coupons?: CouponItem[];
  pointsBalance?: number;
  travelers?: TravelerProfile[];
  preferredCouponId?: string | null;
  isOnline?: boolean;
  powerSavingMode?: boolean;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onClaimCouponCode?: (code: string) => boolean;
  onAddTraveler?: (traveler: TravelerProfile) => void;
  onOpenButlerModal?: (pkg: PackageItem) => void;
  onOpenOrderReview?: (orderId: string) => void;
  onSyncDirectReview?: (review: PackageReviewItem) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
  onBook: (
    pkg: PackageItem,
    checkInDate: string,
    guests: string,
    pricing: CheckoutPricingResult,
    appliedCoupon?: { id: string; title: string; discount: number },
    selectedTravelers?: OrderTravelerSnapshot[]
  ) => void;
  onClose: () => void;
}

const GUEST_OPTIONS = GUEST_SPEC_OPTIONS;

function addDaysYmdLocal(base: Date, days: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function diffDaysYmd(a: string, b: string): number | null {
  const ma = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
  const mb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
  if (!ma || !mb) return null;
  const da = Date.UTC(Number(ma[1]), Number(ma[2]) - 1, Number(ma[3]));
  const db = Date.UTC(Number(mb[1]), Number(mb[2]) - 1, Number(mb[3]));
  return Math.round((da - db) / (24 * 60 * 60 * 1000));
}

function findNextFreeSafeDate(
  destination: string,
  duration: string,
  activeBookings: BookingOrder[],
  startOffsetDays = 5
): string {
  const base = new Date();
  for (let offset = startOffsetDays; offset < startOffsetDays + 45; offset++) {
    const candidate = addDaysYmdLocal(base, offset);
    const hasOverlap = activeBookings.some((o) => {
      const diff = diffDaysYmd(candidate, o.checkInDate);
      return diff !== null && Math.abs(diff) <= 2;
    });
    if (hasOverlap) continue;
    const report = checkBookingConflicts(destination, candidate, duration);
    if (!report.hasConflict) return candidate;
  }
  return addDaysYmdLocal(base, startOffsetDays + 7);
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  pkg,
  appliedTheme,
  isSaved,
  favoriteCount,
  initialCheckInDate,
  initialGuests,
  initialTab = 'details',
  bookedOrder,
  bookings = [],
  coupons = [],
  pointsBalance = 0,
  travelers = [],
  preferredCouponId = null,
  isOnline = true,
  powerSavingMode = false,
  onToggleSave,
  onClaimCouponCode,
  onAddTraveler,
  onOpenButlerModal,
  onOpenOrderReview,
  onSyncDirectReview,
  onNotify,
  onBook,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);
  const exitDuration = shouldReduceMotion ? 0.12 : APPLE_DURATION.sheetExit;
  const activeOrders = useMemo(
    () => bookings.filter((b) => b.status === 'active' || b.status === 'pending_payment'),
    [bookings]
  );
  const [checkInDate, setCheckInDate] = useState(
    () =>
      initialCheckInDate ||
      bookedOrder?.checkInDate ||
      findNextFreeSafeDate(pkg.destination, pkg.duration, activeOrders, 5)
  );
  const [guestIdx, setGuestIdx] = useState(() => {
    const preferredGuestLabel = bookedOrder?.guests ?? initialGuests;
    if (!preferredGuestLabel) return 0;
    const matchedIdx = GUEST_OPTIONS.findIndex(
      (opt) => opt.label === preferredGuestLabel
    );
    if (matchedIdx >= 0) return matchedIdx;
    if (/儿童|孩子|亲子/.test(preferredGuestLabel)) return 1;
    const adultCount = Number(/(\d+)\s*(?:位)?成人/.exec(preferredGuestLabel)?.[1] ?? 0);
    return adultCount >= 3 ? 2 : 0;
  });
  const [packingExpanded, setPackingExpanded] = useState(false);
  const [bookingReviewOpen, setBookingReviewOpen] = useState(false);
  const [couponPickerOpen, setCouponPickerOpen] = useState(false);
  const [selectedCouponId, setSelectedCouponId] = useState<string | null | 'auto'>(
    () => preferredCouponId || 'auto'
  );
  const [usePoints, setUsePoints] = useState(false);
  const [selectedTravelerIds, setSelectedTravelerIds] = useState<string[]>(() => {
    const def = travelers.find((t) => t.isDefault) ?? travelers[0];
    return def ? [def.id] : [];
  });
  const [quickTravelerOpen, setQuickTravelerOpen] = useState(false);
  const [quickTrvName, setQuickTrvName] = useState('');
  const [quickTrvIdNo, setQuickTrvIdNo] = useState('');
  const [quickTrvPhone, setQuickTrvPhone] = useState('');
  const [activeService, setActiveService] = useState<ServiceItem | null>(null);
  const [detailTab, setDetailTab] = useState<'details' | 'reviews'>(initialTab);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(0);
  const [mediaViewerState, setMediaViewerState] = useState<{
    mode: 'photo' | 'reel';
    index: number;
    initialZoom?: number;
  } | null>(null);
  const [directReviews, setDirectReviews] = useState<PackageReviewItem[]>(
    () => loadDirectPackageReviews()
  );
  useEffect(() => {
    const refresh = () => setDirectReviews(loadDirectPackageReviews());
    window.addEventListener(REVIEWS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(REVIEWS_UPDATED_EVENT, refresh);
  }, []);
  useEffect(() => {
    setDetailTab(initialTab);
  }, [pkg.id, initialTab]);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMountedPhotoRef = useRef(false);
  const safePhotoIdxRef = useRef(0);
  const didDragPhotoRef = useRef(false);
  const heroPinchRef = useRef<{ startDist: number; currentScale: number } | null>(null);
  const trackAnimationRef = useRef<ReturnType<typeof animate> | null>(null);
  const todayYmd = useMemo(() => addDaysYmdLocal(new Date(), 0), []);

  const trackX = useMotionValue(0);
  const swipeContainerScale = useMotionValue(1);

  const { scrollY } = useScroll({ container: scrollContainerRef });
  const rawParallaxY = useTransform(scrollY, [0, 260], [0, -20]);
  const rawParallaxScale = useTransform(scrollY, [0, 260], [1, 1.085]);
  const parallaxY = useSpring(rawParallaxY, {
    stiffness: 280,
    damping: 32,
    mass: 0.65,
  });
  const parallaxScale = useSpring(rawParallaxScale, {
    stiffness: 280,
    damping: 32,
    mass: 0.65,
  });

  const galleryPhotos = useMemo(() => getPackageGallery(pkg), [pkg]);
  const safePhotoIdx =
    galleryPhotos.length > 0 ? activePhotoIdx % galleryPhotos.length : 0;
  const activePhoto = galleryPhotos[safePhotoIdx];
  safePhotoIdxRef.current = safePhotoIdx;

  useLayoutEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    const syncWidth = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0) {
        setCarouselWidth(nextWidth);
      }
    };
    syncWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
  }, []);

  useEffect(() => {
    if (carouselWidth <= 0) return;
    trackAnimationRef.current?.stop();
    trackX.set(-safePhotoIdxRef.current * carouselWidth);
  }, [carouselWidth, trackX]);

  useEffect(() => {
    setActivePhotoIdx(0);
    safePhotoIdxRef.current = 0;
    setMediaViewerState(null);
    hasMountedPhotoRef.current = false;
    trackAnimationRef.current?.stop();
    trackX.set(0);
    swipeContainerScale.set(1);
  }, [pkg.id, trackX, swipeContainerScale]);

  const handleSyncViewerIndex = useCallback(
    (idx: number) => {
      setActivePhotoIdx(idx);
      safePhotoIdxRef.current = idx;
      const width = carouselWidth || carouselRef.current?.clientWidth || 0;
      if (width > 0) {
        trackAnimationRef.current?.stop();
        trackX.set(-idx * width);
      }
    },
    [carouselWidth, trackX]
  );

  useEffect(() => {
    if (!hasMountedPhotoRef.current) {
      hasMountedPhotoRef.current = true;
      return;
    }
    thumbnailRefs.current[safePhotoIdx]?.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [safePhotoIdx, shouldReduceMotion]);

  const snapTrackToIndex = (targetIdx: number, pulseScale = false) => {
    const width = carouselWidth || carouselRef.current?.clientWidth || 0;
    trackAnimationRef.current?.stop();
    if (shouldReduceMotion || width <= 0) {
      trackX.set(-targetIdx * width);
      swipeContainerScale.set(1);
      return;
    }
    trackAnimationRef.current = animate(
      trackX,
      -targetIdx * width,
      APPLE_SPRING_SNAPPY
    );
    if (pulseScale) {
      swipeContainerScale.set(1.028);
    }
    animate(swipeContainerScale, 1, APPLE_SPRING_SNAPPY);
  };

  const goToPhoto = (nextIdx: number) => {
    const total = galleryPhotos.length;
    if (total <= 1) return;
    const normalized = ((nextIdx % total) + total) % total;
    setActivePhotoIdx(normalized);
    safePhotoIdxRef.current = normalized;
    snapTrackToIndex(normalized, true);
  };

  const liveRatingSummary = useMemo(
    () => getPackageLiveSummary(pkg, bookings, directReviews),
    [pkg, bookings, directReviews]
  );
  const tabReviewCount = liveRatingSummary.totalReviews;

  const switchDetailTab = (nextTab: 'details' | 'reviews') => {
    setDetailTab(nextTab);
    requestAnimationFrame(() => {
      scrollContainerRef.current?.scrollTo({
        top: 0,
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
    });
  };

  const openReviewsTab = () => {
    switchDetailTab('reviews');
  };

  const meta = THEME_LIBRARY[pkg.theme];
  const selectedGuest = GUEST_OPTIONS[guestIdx];
  const requiredTravelerCount = getRequiredTravelerCount(selectedGuest.label);
  const resolvedSelectedTravelers = useMemo(() => {
    const validSelected = travelers.filter((t) =>
      selectedTravelerIds.includes(t.id)
    );
    if (validSelected.length >= requiredTravelerCount) {
      return validSelected.slice(0, requiredTravelerCount);
    }
    const remaining = travelers.filter(
      (t) => !selectedTravelerIds.includes(t.id)
    );
    return [...validSelected, ...remaining].slice(0, requiredTravelerCount);
  }, [travelers, selectedTravelerIds, requiredTravelerCount]);

  const handleSelectGuestSpec = (idx: number) => {
    setGuestIdx(idx);
    const nextLabel = GUEST_OPTIONS[idx].label;
    const nextCap = getRequiredTravelerCount(nextLabel);
    const isFamilySpec = /家庭|亲子/.test(nextLabel);

    setSelectedTravelerIds((prev) => {
      const def = travelers.find((t) => t.isDefault) ?? travelers[0];
      // 若切换至家庭/亲子规格，系统智能优先补齐含儿童或家人关系的同行人
      if (isFamilySpec) {
        const sortedCandidates = [...travelers].sort((a, b) => {
          const score = (t: TravelerProfile) => {
            if (t.isDefault) return 0;
            if (/儿童|宝宝|护栏|安全座椅/.test(t.dietaryOrNeed ?? '')) return 1;
            if (t.relation === '家人') return 2;
            if (t.relation === '伴侣') return 3;
            return 4;
          };
          return score(a) - score(b);
        });
        const baseIds = prev.filter((id) =>
          sortedCandidates.some((t) => t.id === id)
        );
        const seed =
          baseIds.length > 0 && baseIds.length <= nextCap
            ? baseIds
            : def
            ? [def.id]
            : [];
        const extras = sortedCandidates
          .filter((t) => !seed.includes(t.id))
          .map((t) => t.id);
        return [...seed, ...extras].slice(0, nextCap);
      }

      const base = prev.length > 0 ? prev.slice(0, nextCap) : [];
      if (base.length < nextCap) {
        const extra = travelers
          .filter((t) => !base.includes(t.id))
          .slice(0, nextCap - base.length)
          .map((t) => t.id);
        return [...base, ...extra];
      }
      return base;
    });
  };

  const toggleTravelerSelection = (id: string) => {
    setSelectedTravelerIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= requiredTravelerCount) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleQuickAddTraveler = () => {
    const cleanName = quickTrvName.trim();
    const cleanId = quickTrvIdNo.trim().toUpperCase();
    const cleanPhone = quickTrvPhone.trim();
    if (!cleanName || cleanId.length < 6 || cleanPhone.length < 7) {
      onNotify?.('请完整填写新增出行人的姓名、证件号与手机号', 'warning');
      return;
    }
    const newProfile: TravelerProfile = {
      id: `trv-${Date.now()}`,
      name: cleanName,
      relation: '朋友',
      idType: '身份证',
      idNumber: cleanId,
      phone: cleanPhone,
    };
    onAddTraveler?.(newProfile);
    setSelectedTravelerIds((prev) =>
      prev.length >= requiredTravelerCount
        ? [...prev.slice(1), newProfile.id]
        : [...prev, newProfile.id]
    );
    setQuickTrvName('');
    setQuickTrvIdNo('');
    setQuickTrvPhone('');
    setQuickTravelerOpen(false);
    onNotify?.(`已添加常用出行人「${cleanName}」并自动勾选带入`);
  };
  const dateFactor = useMemo(() => getDatePriceFactor(checkInDate), [checkInDate]);
  const preCouponPricing = useMemo(
    () =>
      computeCheckoutPricing({
        pkg,
        checkInDate,
        guestsLabel: selectedGuest.label,
        couponDiscount: 0,
        availablePoints: pointsBalance,
        usePoints: false,
      }),
    [pkg, checkInDate, selectedGuest.label, pointsBalance]
  );
  const computedPrice = preCouponPricing.snapshot.dateAdjustedSubtotal;
  const bestCouponMatch = findBestAvailableCoupon(coupons, computedPrice, pkg);
  const explicitPickedIneligibleReason = (() => {
    if (!selectedCouponId || selectedCouponId === 'auto') return null;
    const picked = coupons.find((c) => c.id === selectedCouponId);
    if (!picked) return null;
    const res = calculateCouponDiscount(picked, computedPrice, pkg);
    return res.eligible ? null : res.reason || '当前规格/日期暂不满足该券门槛';
  })();
  const activeCouponEval = (() => {
    if (selectedCouponId === null) return null;
    if (selectedCouponId === 'auto') return bestCouponMatch;
    const picked = coupons.find((c) => c.id === selectedCouponId);
    if (!picked) return bestCouponMatch;
    const res = calculateCouponDiscount(picked, computedPrice, pkg);
    return res.eligible ? { coupon: picked, discount: res.discount } : bestCouponMatch;
  })();
  const couponDiscount = activeCouponEval?.discount ?? 0;
  const checkoutPricing = useMemo(
    () =>
      computeCheckoutPricing({
        pkg,
        checkInDate,
        guestsLabel: selectedGuest.label,
        couponDiscount,
        availablePoints: pointsBalance,
        usePoints,
      }),
    [pkg, checkInDate, selectedGuest.label, couponDiscount, pointsBalance, usePoints]
  );
  const finalPrice = checkoutPricing.snapshot.finalPayable;
  const totalSavings = checkoutPricing.totalSavings;
  const submitBooking = () => {
    setBookingReviewOpen(false);
    onBook(
      pkg,
      checkInDate,
      selectedGuest.label,
      checkoutPricing,
      activeCouponEval
        ? {
            id: activeCouponEval.coupon.id,
            title: activeCouponEval.coupon.title,
            discount: activeCouponEval.discount,
          }
        : undefined,
      resolvedSelectedTravelers.length > 0
        ? buildTravelerSnapshots(resolvedSelectedTravelers)
        : undefined
    );
  };
  const availableCoupons = coupons.filter(
    (c) => c.status === 'available' && !getCouponExpiryInfo(c).isExpired
  );
  const activeCouponExpiring = activeCouponEval
    ? getCouponExpiryInfo(activeCouponEval.coupon).isExpiringSoon
    : false;

  const overlappingOrder = useMemo(() => {
    return (
      activeOrders.find((o) => {
        const diff = diffDaysYmd(checkInDate, o.checkInDate);
        return diff !== null && Math.abs(diff) <= 2;
      }) ?? null
    );
  }, [activeOrders, checkInDate]);

  const dateConflictReport = useMemo(
    () => checkBookingConflicts(pkg.destination, checkInDate, pkg.duration),
    [pkg.destination, pkg.duration, checkInDate]
  );

  const smartSuggestedDate = useMemo(() => {
    if (!overlappingOrder && !dateConflictReport.hasConflict) return null;
    return findNextFreeSafeDate(pkg.destination, pkg.duration, activeOrders, 6);
  }, [overlappingOrder, dateConflictReport.hasConflict, pkg.destination, pkg.duration, activeOrders]);

  const upgradeCouponHint = useMemo(() => {
    if (guestIdx >= GUEST_OPTIONS.length - 1) return null;
    for (let nextIdx = guestIdx + 1; nextIdx < GUEST_OPTIONS.length; nextIdx++) {
      const nextPrice = computeCheckoutPricing({
        pkg,
        checkInDate,
        guestsLabel: GUEST_OPTIONS[nextIdx].label,
      }).snapshot.dateAdjustedSubtotal;
      const nextBest = findBestAvailableCoupon(coupons, nextPrice, pkg);
      if (nextBest && nextBest.discount > couponDiscount + 40) {
        return {
          nextIdx,
          guestLabel: GUEST_OPTIONS[nextIdx].label,
          couponTitle: nextBest.coupon.title,
          nextDiscount: nextBest.discount,
          extraSave: nextBest.discount - couponDiscount,
        };
      }
    }
    return null;
  }, [guestIdx, pkg, checkInDate, coupons, couponDiscount]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mediaViewerState) {
        setMediaViewerState(null);
        return;
      }
      if (couponPickerOpen) {
        setCouponPickerOpen(false);
        return;
      }
      if (!activeService) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mediaViewerState, couponPickerOpen, activeService, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop, ease: APPLE_EASE }}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <motion.div
        data-theme={appliedTheme}
        initial={shouldReduceMotion ? { opacity: 0 } : { y: 44, opacity: 0.72 }}
        animate={{ y: 0, opacity: 1 }}
        exit={
          shouldReduceMotion
            ? { opacity: 0, transition: { duration: 0.1 } }
            : {
                y: 36,
                opacity: 0,
                transition: { duration: exitDuration, ease: APPLE_EASE },
              }
        }
        transition={shouldReduceMotion ? { duration: 0.12 } : APPLE_SPRING_SHEET}
        onClick={(e) => e.stopPropagation()}
        className="relative bg-[var(--card)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl will-change-transform"
      >
        {/* 顶部手势滑动图片轮播 Carousel 容器（含视差滚动、手势微缩放反馈与右下角计数徽章） */}
        <div
          ref={carouselRef}
          role="region"
          aria-roledescription="carousel"
          aria-label={`${pkg.title} 实景图片轮播，共 ${galleryPhotos.length} 张`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (galleryPhotos.length <= 1) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              goToPhoto(safePhotoIdx - 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              goToPhoto(safePhotoIdx + 1);
            }
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const t0 = e.touches[0];
              const t1 = e.touches[1];
              const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
              heroPinchRef.current = { startDist: Math.max(1, dist), currentScale: 1 };
              didDragPhotoRef.current = true;
            }
          }}
          onTouchMove={(e) => {
            const pinch = heroPinchRef.current;
            if (!pinch || e.touches.length < 2) return;
            const t0 = e.touches[0];
            const t1 = e.touches[1];
            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
            const nextScale = Math.min(2.2, Math.max(1, dist / pinch.startDist));
            pinch.currentScale = nextScale;
            if (!shouldReduceMotion) {
              swipeContainerScale.set(nextScale);
            }
          }}
          onTouchEnd={(e) => {
            const pinch = heroPinchRef.current;
            if (!pinch || e.touches.length >= 2) return;
            const finalScale = pinch.currentScale;
            heroPinchRef.current = null;
            if (!shouldReduceMotion) {
              animate(swipeContainerScale, 1, APPLE_SPRING_SNAPPY);
            } else {
              swipeContainerScale.set(1);
            }
            if (finalScale > 1.24) {
              setMediaViewerState({
                mode: 'photo',
                index: safePhotoIdx,
                initialZoom: Math.min(3, Math.max(1.8, Number(finalScale.toFixed(1)))),
              });
            }
            requestAnimationFrame(() => {
              didDragPhotoRef.current = false;
            });
          }}
          onTouchCancel={() => {
            heroPinchRef.current = null;
            swipeContainerScale.set(1);
          }}
          className="group relative h-56 sm:h-64 shrink-0 overflow-hidden bg-[#16171a] select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : { y: parallaxY, scale: parallaxScale }
            }
            className="absolute inset-0 will-change-transform"
          >
            <motion.div
              style={
                shouldReduceMotion
                  ? undefined
                  : { scale: swipeContainerScale }
              }
              className="w-full h-full will-change-transform"
            >
              <motion.div
                style={{ x: trackX }}
                drag={galleryPhotos.length > 1 ? 'x' : false}
                dragConstraints={{
                  left:
                    -Math.max(0, galleryPhotos.length - 1) *
                    (carouselWidth || 390),
                  right: 0,
                }}
                dragElastic={shouldReduceMotion ? 0.04 : 0.18}
                dragMomentum={false}
                dragDirectionLock
                onDragStart={() => {
                  didDragPhotoRef.current = false;
                  trackAnimationRef.current?.stop();
                }}
                onDrag={(_, info) => {
                  if (Math.abs(info.offset.x) > 8) {
                    didDragPhotoRef.current = true;
                  }
                  if (shouldReduceMotion) return;
                  const progress = Math.min(1, Math.abs(info.offset.x) / 140);
                  swipeContainerScale.set(1 + progress * 0.036);
                }}
                onDragEnd={(_, info) => {
                  const width =
                    carouselWidth || carouselRef.current?.clientWidth || 360;
                  const threshold = Math.max(36, width * 0.16);
                  let targetIdx = safePhotoIdx;
                  if (
                    info.offset.x < -threshold ||
                    info.velocity.x < -380
                  ) {
                    targetIdx = Math.min(
                      galleryPhotos.length - 1,
                      safePhotoIdx + 1
                    );
                  } else if (
                    info.offset.x > threshold ||
                    info.velocity.x > 380
                  ) {
                    targetIdx = Math.max(0, safePhotoIdx - 1);
                  }
                  setActivePhotoIdx(targetIdx);
                  safePhotoIdxRef.current = targetIdx;
                  snapTrackToIndex(targetIdx, false);
                  requestAnimationFrame(() => {
                    didDragPhotoRef.current = false;
                  });
                }}
                className={`flex w-full h-full touch-pan-y will-change-transform ${
                  galleryPhotos.length > 1
                    ? 'cursor-grab active:cursor-grabbing'
                    : 'cursor-zoom-in'
                }`}
              >
                {galleryPhotos.map((photo, idx) => (
                  <div
                    key={`${pkg.id}-${photo.src}-${idx}`}
                    aria-hidden={idx !== safePhotoIdx}
                    onClick={() => {
                      if (didDragPhotoRef.current) return;
                      setMediaViewerState({ mode: 'photo', index: idx });
                    }}
                    className="w-full basis-full h-full shrink-0 relative overflow-hidden"
                  >
                    <ThemeArtwork
                      theme={pkg.theme}
                      gradient={pkg.gradient}
                      photoSrc={photo.src}
                      alt={photo.alt || `${pkg.destination}目的地风光`}
                      eager={Math.abs(idx - safePhotoIdx) <= 1 || idx === 0}
                      showLoadingIndicator
                      reduceMotion={shouldReduceMotion}
                      className="w-full h-full pointer-events-none"
                    />
                  </div>
                ))}
              </motion.div>
            </motion.div>
          </motion.div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/28 to-black/20" />

          {/* 底部抽屉抓手 */}
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/60 z-10" />

          <div className="absolute top-2.5 left-3.5 right-2.5 flex items-center justify-between z-10 pointer-events-none">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-white text-[11px] font-medium whitespace-nowrap shrink-0">
              <span
                className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                style={{ backgroundColor: meta.swatch }}
              />
              <span>{meta.name}主题</span>
            </span>

            <div className="flex items-center gap-0.5 pointer-events-auto">
              <button
                type="button"
                onClick={() =>
                  setMediaViewerState({ mode: 'reel', index: safePhotoIdx })
                }
                aria-label="播放实景影集短片"
                className="min-h-[44px] px-1 flex items-center justify-center cursor-pointer"
              >
                <span className="h-9 px-2.5 rounded-full bg-black/50 hover:bg-black/68 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shadow-sm transition-colors">
                  <Play className="w-3 h-3 fill-current shrink-0" strokeWidth={1.5} />
                  <span>实景</span>
                </span>
              </button>
              <button
                type="button"
                onClick={(e) =>
                  onToggleSave(pkg.id, e.currentTarget.getBoundingClientRect())
                }
                aria-label={isSaved ? '取消收藏' : '收藏套餐'}
                className="w-11 h-11 flex items-center justify-center cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/95 text-[var(--tx)] flex items-center justify-center shadow-sm">
                  <Bookmark
                    className={`w-[18px] h-[18px] ${
                      isSaved ? 'fill-current text-[var(--acc)]' : 'text-[var(--tx2)]'
                    }`}
                    strokeWidth={1.5}
                  />
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭详情"
                className="w-11 h-11 flex items-center justify-center cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/95 text-[var(--tx)] flex items-center justify-center shadow-sm">
                  <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </button>
            </div>
          </div>

          {galleryPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goToPhoto(safePhotoIdx - 1);
                }}
                aria-label="上一张实景图"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 flex items-center justify-center cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              >
                <span className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center">
                  <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goToPhoto(safePhotoIdx + 1);
                }}
                aria-label="下一张实景图"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 flex items-center justify-center cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              >
                <span className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center">
                  <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </button>
            </>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-white z-10 flex items-end justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/90 font-medium">
                <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                <span>{pkg.destination}</span>
                <span>·</span>
                <span>{pkg.duration}</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={openReviewsTab}
                  title="点击打开住客评价与图文好评面板"
                  aria-label={`查看 ${liveRatingSummary.averageRating.toFixed(1)} 分 ${tabReviewCount} 条评价`}
                  className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors tabular-nums cursor-pointer"
                >
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span>
                    {liveRatingSummary.averageRating.toFixed(1)} ({tabReviewCount}) · {pkg.recommendRate}% 推荐
                  </span>
                  <ChevronRight className="w-3 h-3 opacity-85" />
                </button>
                {typeof favoriteCount === 'number' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 tabular-nums text-amber-200">
                      <Bookmark className="w-3 h-3 fill-current" />
                      <span>{favoriteCount}</span>
                    </span>
                  </>
                )}
              </div>

              <h2
                id="pdp-title"
                className="font-editorial text-[19px] sm:text-[20px] font-bold leading-snug text-balance"
              >
                {pkg.title}
              </h2>
            </div>

            {galleryPhotos.length > 1 && activePhoto && (
              <div className="shrink-0 flex flex-col items-end gap-1.5 pb-0.5 pointer-events-auto">
                <div
                  aria-hidden="true"
                  className="flex items-center gap-1 px-1"
                >
                  {galleryPhotos.map((photo, idx) => (
                    <span
                      key={`${photo.src}-dot-${idx}`}
                      className={`h-1 rounded-full transition-all duration-200 ${
                        idx === safePhotoIdx
                          ? 'w-3.5 bg-white'
                          : 'w-1 bg-white/45'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMediaViewerState({
                      mode: 'photo',
                      index: safePhotoIdx,
                      initialZoom: 2,
                    })
                  }
                  aria-live="polite"
                  aria-label={`点击放大查看第 ${safePhotoIdx + 1} 张细节，共 ${galleryPhotos.length} 张`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white tabular-nums shadow-xs whitespace-nowrap cursor-pointer transition-colors"
                >
                  <ZoomIn className="w-3 h-3 text-white/90 shrink-0" strokeWidth={1.7} />
                  <span className="text-white/85 font-medium">
                    {safePhotoIdx === 0 ? '点图放大' : activePhoto.caption}
                  </span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span className="font-bold">
                    {safePhotoIdx + 1}/{galleryPhotos.length}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 多图实景缩略图条（点击快速切换风物、住宿、餐食、体验视角） */}
        {galleryPhotos.length > 1 && (
          <div
            role="tablist"
            aria-label="切换套餐实景图片"
            className="px-4 pt-2.5 pb-1 bg-[var(--card)] flex items-center gap-2 overflow-x-auto no-scrollbar scroll-px-4 shrink-0"
          >
            {galleryPhotos.map((photo, idx) => {
              const selected = idx === safePhotoIdx;
              return (
                <button
                  key={`${photo.src}-${idx}`}
                  ref={(el) => {
                    thumbnailRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`${photo.caption}（第 ${idx + 1} 张）`}
                  onClick={() => goToPhoto(idx)}
                  className={`relative shrink-0 min-h-[44px] flex items-center gap-2 py-1.5 pl-1.5 pr-3 rounded-xl cursor-pointer transition-all ${
                    selected
                      ? 'bg-[var(--pri-xl)] ring-1.5 ring-[var(--pri)]'
                      : 'bg-[var(--bg)] opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="w-11 h-8 rounded-lg overflow-hidden shrink-0 bg-[#1e3530]">
                    <ThemeArtwork
                      theme={pkg.theme}
                      gradient={pkg.gradient}
                      photoSrc={photo.src}
                      alt={photo.alt}
                      compact
                      className="w-full h-full"
                    />
                  </div>
                  <span
                    className={`text-[11px] whitespace-nowrap ${
                      selected
                        ? 'font-semibold text-[var(--pri-d)] dark:text-[var(--tx)]'
                        : 'font-medium text-[var(--tx2)]'
                    }`}
                  >
                    {photo.caption}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 详情 / 评价 独立分段 Tab */}
        <div className="px-4 py-2.5 bg-[var(--card)] shrink-0">
          <div
            role="tablist"
            aria-label="套餐详情与住客评价切换"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]"
          >
            {[
              { id: 'details' as const, label: '套餐详情' },
              { id: 'reviews' as const, label: `评价 (${tabReviewCount})` },
            ].map((tabItem) => {
              const active = detailTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchDetailTab(tabItem.id)}
                  className={`relative min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors flex items-center justify-center gap-1.5 tabular-nums ${
                    active
                      ? 'text-white dark:text-[#0b0c0e]'
                      : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {active && (
                    <SegmentedSlidePill
                      layoutId="pdp-main-tab-pill"
                      className="bg-[var(--pri-d)] dark:bg-[var(--pri)] shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{tabItem.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 滚动内容区 */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-4"
        >
          <AnimatePresence mode="wait" initial={false}>
            {detailTab === 'details' ? (
              <motion.div
                key="pdp-tab-details"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{
                  duration: shouldReduceMotion ? 0.08 : 0.16,
                  ease: APPLE_EASE,
                }}
                className="space-y-5"
              >
          {bookedOrder && (
            <div className="p-3 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/20 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-extrabold text-[var(--pri-d)]">
                  当前正在查看已预订行程关联套餐
                </div>
                <div className="text-[11px] font-semibold text-[var(--tx2)] tabular-nums">
                  订单 {bookedOrder.id} · {bookedOrder.checkInDate} · {bookedOrder.guests}
                </div>
                <div className="text-[10.5px] text-[var(--tx2)] leading-snug">
                  现场履约与核销权益以下方「一价全包清单」为准；如需再次预订或为同伴加订，可在底部下单。
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-extrabold text-[var(--tx)]">套餐亮点</h3>
            <ul className="space-y-1.5">
              {pkg.highlights.map((hl, i) => (
                <li
                  key={i}
                  className="p-2.5 rounded-xl bg-[var(--pri-xl)] text-[11.5px] font-semibold text-[var(--pri-d)] flex items-start gap-2 leading-snug"
                >
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[var(--tx)]">
                一价全包清单（{pkg.merchantCount}家商家 · {pkg.serviceCount}项）
              </h3>
              <span className="text-[10.5px] font-semibold text-[var(--tx3)] whitespace-nowrap">
                点击单元看商户·位置·流程
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] divide-y divide-[var(--line2)] overflow-hidden">
              {pkg.services.map((srv) => (
                <PackageServiceRow
                  key={srv.id}
                  service={srv}
                  destination={pkg.destination}
                  isActive={activeService?.id === srv.id}
                  onSelect={(clicked) =>
                    setActiveService((prev) =>
                      prev?.id === clicked.id ? null : clicked
                    )
                  }
                />
              ))}
            </div>
          </div>

          {(() => {
            const localButler = resolveButlerForContext({ pkg });
            return (
              <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl text-white text-[11px] font-extrabold flex items-center justify-center shrink-0"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                    }}
                  >
                    {localButler.avatarInitials}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                      {localButler.name} · {localButler.title}
                    </div>
                    <p className="text-[10.5px] text-[var(--tx2)] truncate">
                      {localButler.specialty} · 平均 {localButler.responseMinutes}{' '}
                      分钟响应
                    </p>
                  </div>
                </div>
                {onOpenButlerModal && (
                  <button
                    type="button"
                    onClick={() => onOpenButlerModal(pkg)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Bot className="w-3.5 h-3.5 shrink-0" />
                    <span>智能管家</span>
                  </button>
                )}
              </div>
            );
          })()}

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="pdp-date"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx2)]"
                >
                  <Calendar className="w-3.5 h-3.5 text-[var(--pri)]" />
                  <span>出发日期</span>
                </label>
                <span
                  className={`text-[10.5px] font-extrabold tabular-nums ${
                    dateFactor.isDip
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : dateFactor.isPeak
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                  }`}
                >
                  {dateFactor.label} · ×{dateFactor.multiplier.toFixed(2)}
                </span>
              </div>
              <input
                id="pdp-date"
                type="date"
                min={todayYmd}
                value={checkInDate}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next && next < todayYmd) {
                    onNotify?.('出发日期不能早于今日，已为您保持当前可选日期', 'warning');
                    setCheckInDate(todayYmd);
                    return;
                  }
                  setCheckInDate(next);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold bg-[var(--card)] text-[var(--tx)] border border-[var(--line)] rounded-xl tabular-nums"
              />
              {overlappingOrder ? (
                <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/45 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="inline-flex items-center gap-1 text-amber-900 dark:text-amber-200 font-semibold min-w-0 truncate">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      与「{overlappingOrder.packageTitle}」({overlappingOrder.checkInDate}) 接近
                    </span>
                  </span>
                  {smartSuggestedDate && (
                    <button
                      type="button"
                      onClick={() => setCheckInDate(smartSuggestedDate)}
                      className="text-[10.5px] font-extrabold text-amber-800 dark:text-amber-300 underline cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      错峰至 {smartSuggestedDate.slice(5)}
                    </button>
                  )}
                </div>
              ) : dateConflictReport.hasConflict ? (
                <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/45 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="inline-flex items-center gap-1 text-amber-900 dark:text-amber-200 font-semibold min-w-0 truncate">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {dateConflictReport.conflicts[0]?.title}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckInDate(
                        dateConflictReport.recommendedSafeDate || smartSuggestedDate || checkInDate
                      )
                    }
                    className="text-[10.5px] font-extrabold text-amber-800 dark:text-amber-300 underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    切至优选日
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="w-3 h-3 shrink-0" />
                  <span>日期空闲 · 与现有行程无冲突，气温客流适宜</span>
                </div>
              )}
            </div>

            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx2)] mb-1.5">
                <Users className="w-3.5 h-3.5 text-[var(--pri)]" />
                <span>出行规格</span>
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {GUEST_OPTIONS.map((opt, idx) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleSelectGuestSpec(idx)}
                    className={`min-h-[40px] py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer text-center ${
                      guestIdx === idx
                        ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                        : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {initialGuests && (
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--tx3)]">
                  搜索同行条件：{initialGuests}。当前价格按「{selectedGuest.label}」静态演示规格估算，儿童年龄规则未接入。
                </p>
              )}
            </div>

            {travelers.length > 0 && (
              <div className="pt-2 border-t border-[var(--line2)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx2)]">
                    <UserCheck className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                    <span>
                      出行人实名带入（已选 {resolvedSelectedTravelers.length}/
                      {requiredTravelerCount} 位）
                    </span>
                  </span>
                  {onAddTraveler && (
                    <button
                      type="button"
                      onClick={() => setQuickTravelerOpen((v) => !v)}
                      className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{quickTravelerOpen ? '收起' : '新增出行人'}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {travelers.map((t) => {
                    const checked = resolvedSelectedTravelers.some(
                      (s) => s.id === t.id
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTravelerSelection(t.id)}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          checked
                            ? 'bg-[var(--pri-xl)] border-[var(--pri)]/55 text-[var(--pri-d)] dark:text-[var(--pri)]'
                            : 'bg-[var(--card)] border-[var(--line)] text-[var(--tx2)]'
                        }`}
                      >
                        <Check
                          className={`w-3 h-3 shrink-0 ${
                            checked ? 'opacity-100' : 'opacity-25'
                          }`}
                        />
                        <span>{t.name}</span>
                        <span className="text-[10px] font-mono text-[var(--tx3)]">
                          {maskIdNumber(t.idNumber).slice(-4)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <ExpandableCollapse
                  open={quickTravelerOpen}
                  powerSavingMode={powerSavingMode}
                >
                  <div className="rounded-xl bg-[var(--card)] border border-[var(--line)] p-2.5 space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={quickTrvName}
                        onChange={(e) => setQuickTrvName(e.target.value)}
                        placeholder="姓名（与证件一致）"
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[11px] text-[var(--tx)]"
                      />
                      <input
                        type="tel"
                        value={quickTrvPhone}
                        onChange={(e) => setQuickTrvPhone(e.target.value)}
                        placeholder="联系电话"
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[11px] text-[var(--tx)] tabular-nums"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={quickTrvIdNo}
                        onChange={(e) => setQuickTrvIdNo(e.target.value)}
                        placeholder="身份证 / 护照号码"
                        className="flex-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[11px] text-[var(--tx)] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddTraveler}
                        className="min-h-[36px] px-3 py-1 rounded-lg text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
                        style={{ backgroundColor: 'var(--pri-d)' }}
                      >
                        保存带入
                      </button>
                    </div>
                  </div>
                </ExpandableCollapse>
              </div>
            )}

            {(coupons.length > 0 || onClaimCouponCode) && (
              <div className="pt-2 border-t border-[var(--line2)] space-y-1.5">
                <button
                  type="button"
                  onClick={() => setCouponPickerOpen(true)}
                  aria-haspopup="dialog"
                  aria-expanded={couponPickerOpen}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx)] min-w-0">
                    <TicketPercent className="w-4 h-4 text-[var(--acc)] shrink-0" />
                    <span className="truncate">
                      {activeCouponEval
                        ? activeCouponEval.coupon.title
                        : '选择优惠券'}
                    </span>
                    {activeCouponExpiring && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-red-600 dark:text-red-400 shrink-0">
                        <Clock className="w-2.5 h-2.5" />
                        <span>临期优先</span>
                      </span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold shrink-0 tabular-nums">
                    {activeCouponEval ? (
                      <span className="text-[var(--acc)]">
                        -¥{activeCouponEval.discount.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-[var(--tx3)]">
                        {bestCouponMatch
                          ? `最高可减 ¥${bestCouponMatch.discount}`
                          : `${availableCoupons.length} 张可用`}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--tx3)] -rotate-90" />
                  </span>
                </button>

                {explicitPickedIneligibleReason && (
                  <div className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-700/40 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                    原选优惠券「{coupons.find((c) => c.id === selectedCouponId)?.title}」暂不可用（
                    {explicitPickedIneligibleReason}），
                    {activeCouponEval
                      ? `已自动切换最优券「${activeCouponEval.coupon.title}」`
                      : '当前暂无其他可叠加优惠券'}
                  </div>
                )}

                {upgradeCouponHint && (
                  <div className="flex items-center justify-between gap-2 px-2 text-[10.5px] text-[var(--tx2)]">
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <Sparkles className="w-3 h-3 text-[var(--acc)] shrink-0" />
                      <span className="truncate">
                        选「{upgradeCouponHint.guestLabel}」可解锁更高抵扣（多省 ¥{upgradeCouponHint.extraSave}）
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectGuestSpec(upgradeCouponHint.nextIdx)}
                      className="text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      切换试算
                    </button>
                  </div>
                )}
              </div>
            )}

            {checkoutPricing.maxPointsDiscount > 0 && (
              <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--tx)] truncate">
                      会员积分抵现（可用 {pointsBalance.toLocaleString()} 分）
                    </div>
                    <div className="text-[10px] text-[var(--tx3)] tabular-nums">
                      消耗 {checkoutPricing.maxUsablePoints.toLocaleString()} 分抵扣 ¥
                      {checkoutPricing.maxPointsDiscount}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={usePoints}
                  onClick={() => setUsePoints((v) => !v)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer shrink-0 ${
                    usePoints
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)]'
                  }`}
                >
                  {usePoints
                    ? `已减 ¥${checkoutPricing.maxPointsDiscount}`
                    : '使用积分'}
                </button>
              </div>
            )}

            <div className="flex items-start gap-1.5 text-[10.5px] text-[var(--tx2)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--pri)] shrink-0 mt-0.5" />
              <span>
                {isStaticDemo
                  ? '静态演示：权益与退改信息为样例，不会真实锁房、签发核销码或受理退款'
                  : '一价全包权益锁定 · 预订即生成多商家统一核销码，未核销支持随时退'}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] overflow-hidden">
            <button
              type="button"
              onClick={() => setPackingExpanded((v) => !v)}
              aria-expanded={packingExpanded}
              className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--tx)]">
                <Luggage className="w-4 h-4 text-[var(--pri)] shrink-0" />
                <span>行前准备指南（天气 · 穿搭 · 行囊）</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--tx3)] shrink-0 transition-transform duration-200 ${
                  packingExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ExpandableCollapse
              open={packingExpanded}
              powerSavingMode={powerSavingMode}
            >
              <div className="px-3 pb-3 pt-1 border-t border-[var(--line2)]">
                <PreTripPrepHub
                  mode="preview"
                  pkg={pkg}
                  checkInDate={checkInDate}
                  isOnline={isOnline}
                />
              </div>
            </ExpandableCollapse>
          </div>
              </motion.div>
            ) : (
              <motion.div
                key="pdp-tab-reviews"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{
                  duration: shouldReduceMotion ? 0.08 : 0.16,
                  ease: APPLE_EASE,
                }}
              >
                <PackageReviewsSection
                  pkg={pkg}
                  bookings={bookings}
                  powerSavingMode={powerSavingMode}
                  onOpenOrderReview={onOpenOrderReview}
                  onNotify={onNotify}
                  onReviewAdded={(newReview) => {
                    setDirectReviews(loadDirectPackageReviews());
                    onSyncDirectReview?.(newReview);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 底部购买栏 */}
        <div className="px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom,12px))] border-t border-[var(--line)] bg-[var(--card)] flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-[var(--acc)] tabular-nums">
                <AnimatedNumber
                  value={finalPrice}
                  prefix="¥"
                  powerSavingMode={powerSavingMode}
                />
              </span>
              {(couponDiscount > 0 || checkoutPricing.snapshot.pointsDiscount > 0) && (
                <span className="text-[11px] text-[var(--tx3)] line-through tabular-nums">
                  <AnimatedNumber
                    value={computedPrice}
                    prefix="¥"
                    powerSavingMode={powerSavingMode}
                  />
                </span>
              )}
              <span className="text-[10.5px] text-[var(--tx3)] font-semibold">
                实付 · 返+{checkoutPricing.pointsEarned}分
              </span>
            </div>
            <div className="mt-1 max-w-[210px] text-[9.5px] leading-snug text-[var(--tx3)]">
              {checkInDate} · {selectedGuest.label} · {isStaticDemo ? '演示参考总价' : '当前应付'}
              {isStaticDemo && <div>附加费用、实时库存与退改政策尚未核验</div>}
            </div>
            {totalSavings > 0 && (
              <div className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {[
                  couponDiscount > 0 ? `券减¥${couponDiscount}` : null,
                  checkoutPricing.snapshot.pointsDiscount > 0
                    ? `积分减¥${checkoutPricing.snapshot.pointsDiscount}`
                    : null,
                  `共省¥${totalSavings.toLocaleString()}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>

          <div className="relative shrink-0">
            <motion.button
              type="button"
              onClick={() => isStaticDemo ? setBookingReviewOpen(true) : submitBooking()}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
              transition={APPLE_SPRING_SNAPPY}
              className="relative px-5 py-2.5 rounded-full bg-[var(--acc)] text-xs font-extrabold text-white shadow-sm cursor-pointer min-h-[44px] whitespace-nowrap"
            >
              {isStaticDemo ? '复核演示订单' : bookedOrder ? '再次预订 · 去支付' : '提交订单 · 去支付'}
            </motion.button>
          </div>
        </div>

        {/* 预订优惠券选择抽屉（复用统一『优惠券』模块选择可用券进行抵扣） */}
        <AnimatePresence>
          {couponPickerOpen && (
            <motion.div
              key="pdp-coupon-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop, ease: APPLE_EASE }}
              onClick={() => setCouponPickerOpen(false)}
              className="absolute inset-0 z-30 bg-black/45 backdrop-blur-[2px] flex items-end justify-center"
              role="dialog"
              aria-modal="true"
              aria-label="选择可用优惠券"
            >
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { y: '100%' }}
                animate={{ y: 0, opacity: 1 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : { y: '100%', transition: { duration: exitDuration, ease: APPLE_EASE } }
                }
                transition={shouldReduceMotion ? { duration: 0.12 } : APPLE_SPRING_SHEET}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[82%] bg-[var(--bg)] border-t border-[var(--line)] rounded-t-3xl flex flex-col overflow-hidden shadow-2xl will-change-transform"
              >
                <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--tx)]">
                      <TicketPercent className="w-4 h-4 text-[var(--acc)] shrink-0" />
                      <span>选择可用优惠券</span>
                    </div>
                    <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums">
                      当前订单小计 ¥{computedPrice.toLocaleString()} · 选中后立即抵扣
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCouponPickerOpen(false)}
                    aria-label="关闭优惠券选择"
                    className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-4">
                  <CouponModule
                    coupons={coupons}
                    mode="checkout"
                    pkg={pkg}
                    subtotal={computedPrice}
                    selectedCouponId={activeCouponEval?.coupon.id ?? null}
                    onSelectCoupon={(picked) => {
                      setSelectedCouponId(picked ? picked.id : null);
                      setCouponPickerOpen(false);
                    }}
                    onClaimCouponCode={onClaimCouponCode}
                    onNotify={onNotify}
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 一价全包服务节点底部抽屉式详情卡片 */}
        <AnimatePresence>
          {activeService && (
            <PackageServiceDrawer
              service={activeService}
              pkg={pkg}
              guestsLabel={selectedGuest.label}
              powerSavingMode={powerSavingMode}
              onSelectService={(next) => setActiveService(next)}
              onClose={() => setActiveService(null)}
            />
          )}
        </AnimatePresence>

        {/* 全屏查看大图 & 实景影集短片播放器 */}
        <AnimatePresence>
          {mediaViewerState && (
            <ProductMediaViewerModal
              title={pkg.title}
              destination={pkg.destination}
              theme={pkg.theme}
              gradient={pkg.gradient}
              photos={galleryPhotos}
              initialIndex={mediaViewerState.index}
              initialMode={mediaViewerState.mode}
              initialZoom={mediaViewerState.initialZoom}
              powerSavingMode={powerSavingMode}
              onSyncIndex={handleSyncViewerIndex}
              onClose={() => setMediaViewerState(null)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {bookingReviewOpen && isStaticDemo && (
            <MotionDialog
              key={`static-booking-review-${pkg.id}`}
              onClose={() => setBookingReviewOpen(false)}
              dataTheme={pkg.theme}
              ariaLabel="演示订单价格与信息复核"
              powerSavingMode={powerSavingMode}
              backdropClassName="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
              dialogClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[380px] rounded-3xl p-5 space-y-4 shadow-2xl border border-[var(--line)]"
            >
              <div>
                <h2 className="text-base font-extrabold">下单前复核（静态演示）</h2>
                <p className="mt-1 text-xs text-[var(--tx2)]">请核对日期、人数和本地计算的示例总价；不会查询真实房态或发起支付。</p>
              </div>
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2 text-xs">
                <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">套餐</span><b className="text-right">{pkg.title}</b></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">日期 / 人数规格</span><b className="text-right">{checkInDate} · {selectedGuest.label}</b></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--tx2)]">演示参考总价</span><b className="text-base text-[var(--acc)]">¥{finalPrice.toLocaleString()}</b></div>
                <div className="pt-2 border-t border-[var(--line)] leading-relaxed text-[10.5px] text-[var(--tx3)]">额外费用、实时库存和取消/变更规则未连接核验；如需更改日期或规格，请返回修改，金额会重新试算。当前不会创建支付请求。</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setBookingReviewOpen(false)} className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--bg)] text-xs font-bold">返回调整</button>
                <button type="button" onClick={submitBooking} className="min-h-[44px] rounded-full bg-[var(--acc)] text-white text-xs font-extrabold">生成本机演示订单</button>
              </div>
            </MotionDialog>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};
