import React, { useEffect, useMemo, useState } from 'react';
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
  Maximize2,
  Luggage,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  TicketPercent,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  APPLE_DURATION,
  APPLE_EASE,
  APPLE_SPRING_SHEET,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import { AnimatedNumber, ExpandableCollapse } from './MotionPrimitives';
import { resolveButlerForContext } from '../data/butlerData';
import { THEME_LIBRARY } from '../data/resortData';
import { getPackageGallery, getResortCover } from '../data/resortImagery';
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
import { CouponModule } from './CouponModule';
import { PreTripPrepHub } from './PreTripPrepHub';
import {
  PackageServiceDrawer,
  PackageServiceRow,
} from './PackageServiceDrawer';
import { ExperienceReviewSamples } from './ExperienceReviewSamples';
import { buildPackageLocalGuide } from '../utils/localVacationGuide';

interface ProductDetailModalProps {
  pkg: PackageItem;
  appliedTheme: ThemeKey;
  isSaved: boolean;
  favoriteCount?: number;
  initialCheckInDate?: string;
  initialGuests?: string;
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
    return matchedIdx >= 0 ? matchedIdx : 0;
  });
  const [packingExpanded, setPackingExpanded] = useState(false);
  const [localGuideExpanded, setLocalGuideExpanded] = useState(false);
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
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [galleryViewerOpen, setGalleryViewerOpen] = useState(false);
  const todayYmd = useMemo(() => addDaysYmdLocal(new Date(), 0), []);

  const meta = THEME_LIBRARY[pkg.theme];
  const galleryPhotos = useMemo(() => getPackageGallery(pkg), [pkg]);
  const activeGalleryPhoto = galleryPhotos[activeGalleryIndex] ?? galleryPhotos[0];
  const selectedGuest = GUEST_OPTIONS[guestIdx];
  const requiredTravelerCount = getRequiredTravelerCount(selectedGuest.label);
  const localGuide = useMemo(
    () => buildPackageLocalGuide(pkg, checkInDate, selectedGuest.label),
    [pkg, checkInDate, selectedGuest.label]
  );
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
    setActiveGalleryIndex(0);
    setGalleryViewerOpen(false);
  }, [pkg.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (galleryViewerOpen && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setGalleryViewerOpen(false);
        return;
      }
      if (galleryViewerOpen && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        setActiveGalleryIndex((current) => (current + (e.key === 'ArrowRight' ? 1 : -1) + galleryPhotos.length) % galleryPhotos.length);
        return;
      }
      if (e.key !== 'Escape') return;
      if (couponPickerOpen) {
        setCouponPickerOpen(false);
        return;
      }
      if (!activeService) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [couponPickerOpen, activeService, galleryViewerOpen, galleryPhotos.length, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop, ease: APPLE_EASE }}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center lg:items-center"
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
        className="relative bg-[var(--card)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[1100px] xl:max-w-[1180px] max-h-[90vh] rounded-t-3xl lg:rounded-3xl overflow-hidden flex flex-col shadow-2xl will-change-transform"
      >
        {/* 可切换的套餐场景主图 */}
        <div className="relative h-48 lg:h-56 shrink-0">
          <button type="button" onClick={() => setGalleryViewerOpen(true)} aria-label="放大查看当前场景示意图" className="absolute inset-0 z-0 overflow-hidden bg-black p-0 text-left cursor-zoom-in">
            <img src={activeGalleryPhoto?.src ?? getResortCover(pkg.theme)} alt={activeGalleryPhoto?.alt ?? `${pkg.destination}目的地氛围示意图`} className="w-full h-full object-cover" />
          </button>
          <div className="absolute inset-0 z-[1] pointer-events-none bg-gradient-to-t from-black/80 via-black/30 to-black/15" />

          {/* 底部抽屉抓手 */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/60" />

          <div className="absolute top-4 left-3.5 right-3.5 z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm text-white text-[11px] font-semibold">
              <span
                className="w-2 h-2 rounded-full border border-white/80"
                style={{ backgroundColor: meta.swatch }}
              />
              <span>平台预设 · {meta.name}主题</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) =>
                  onToggleSave(pkg.id, e.currentTarget.getBoundingClientRect())
                }
                aria-label={isSaved ? '取消收藏' : '收藏套餐'}
                className="w-9 h-9 rounded-full bg-white/95 text-[var(--tx)] flex items-center justify-center cursor-pointer shadow-sm"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    isSaved ? 'fill-current text-[var(--acc)]' : 'text-[var(--tx2)]'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭详情"
                className="w-9 h-9 rounded-full bg-white/95 text-[var(--tx)] flex items-center justify-center cursor-pointer shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/90 font-semibold">
              <MapPin className="w-3 h-3" />
              <span>{pkg.destination}</span>
              <span>·</span>
              <span>{pkg.duration}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span>示例评分 {pkg.rating.toFixed(1)}</span>
              </span>
              {typeof favoriteCount === 'number' && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 tabular-nums text-amber-200">
                    <Bookmark className="w-3 h-3 fill-current" />
                    <span>{favoriteCount} 收藏热度</span>
                  </span>
                </>
              )}
            </div>
            <h2 id="pdp-title" className="mt-1 font-editorial text-xl font-bold">
              {pkg.title}
            </h2>
          </div>
          <span className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-1 text-[9px] font-bold text-white backdrop-blur-sm">
            <Maximize2 className="h-3 w-3" /> 示意图 · {activeGalleryIndex + 1}/{galleryPhotos.length}
          </span>
        </div>

        {/* 滚动内容区 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 lg:p-6 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)] lg:gap-6 lg:space-y-0 lg:items-start">
          <div className="min-w-0 space-y-5">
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

          <section aria-label="套餐场景示意图库" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-[var(--tx)]">更多场景照片</h3>
                <p className="mt-0.5 text-[9px] text-[var(--tx3)]">目的地与体验示意 · 非具体商家实拍</p>
              </div>
              <button type="button" onClick={() => setGalleryViewerOpen(true)} className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 text-[10px] font-bold text-[var(--pri-d)]">
                <Maximize2 className="h-3 w-3" /> 放大浏览
              </button>
            </div>
            <div className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {galleryPhotos.map((photo, index) => (
                <button
                  key={`${photo.src}-${index}`}
                  type="button"
                  aria-label={`查看第${index + 1}张：${photo.caption}`}
                  aria-pressed={index === activeGalleryIndex}
                  onClick={() => setActiveGalleryIndex(index)}
                  className={`group relative h-[94px] w-[138px] shrink-0 snap-start overflow-hidden rounded-xl border-2 bg-[var(--line2)] text-left sm:h-[108px] sm:w-[166px] ${index === activeGalleryIndex ? 'border-[var(--pri)]' : 'border-transparent'}`}
                >
                  <img src={photo.src} alt={photo.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-4 text-[9px] font-bold text-white">{photo.caption}</span>
                </button>
              ))}
            </div>
          </section>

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

          <section className="rounded-2xl border border-[var(--pri)]/25 bg-gradient-to-br from-[var(--pri-xl)]/90 to-[var(--card)] p-3.5" aria-label="本地演示度假建议">
            <div className="flex items-start gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--pri-d)] text-white"><Bot className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-[12px] font-extrabold text-[var(--tx)]">小管家看了这次安排</h3>
                  <span className="rounded-full border border-[var(--pri)]/25 bg-[var(--card)] px-2 py-0.5 text-[9px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">本地演示</span>
                </div>
                <p className="mt-1 text-[9.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">{localGuide.sceneLabel} · {localGuide.dateLabel} · {selectedGuest.label}</p>
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--tx2)]">{localGuide.reason}</p>
                <div className="mt-2 rounded-xl border border-[var(--line2)] bg-[var(--card)]/80 px-2.5 py-2">
                  <div className="text-[9.5px] font-extrabold text-[var(--tx)]">权益速览：{localGuide.serviceSummary}</div>
                  <div className="mt-1 text-[9.5px] leading-relaxed text-[var(--tx2)]">出发前提醒：{localGuide.nextStep}</div>
                </div>
                {localGuideExpanded && (
                  <p className="mt-2 text-[9px] leading-relaxed text-[var(--tx3)]">这条建议只依据当前套餐资料、日期和出行规格进行本地规则整理；不调用在线 AI、不查询实时天气或商家库存。具体权益与时段请以清单和商家确认信息为准。</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => document.getElementById('pdp-included-services')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="inline-flex min-h-[31px] items-center gap-1 rounded-full bg-[var(--pri-d)] px-2.5 text-[9.5px] font-extrabold text-white">核对权益清单 <ChevronDown className="h-3 w-3 -rotate-90" /></button>
                  <button type="button" onClick={() => setLocalGuideExpanded((current) => !current)} aria-expanded={localGuideExpanded} className="min-h-[31px] rounded-full px-2 text-[9.5px] font-bold text-[var(--tx2)]">{localGuideExpanded ? '收起说明' : '建议依据'}</button>
                </div>
              </div>
            </div>
          </section>

          <ExperienceReviewSamples pkg={pkg} />

          <div id="pdp-included-services" className="space-y-2 scroll-mt-4">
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

          </div>
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start lg:max-h-[calc(90vh-360px)] lg:overflow-y-auto lg:overscroll-contain">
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
                  <span>与现有行程无冲突 · 余量仍需商家确认</span>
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
            </div>

            <div role="note" className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-700/35">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
              <div className="space-y-0.5">
                <div className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200">估价已按日期与规格更新，库存待确认</div>
                <div className="text-[10.5px] leading-relaxed text-amber-900/75 dark:text-amber-100/75">当前预览未连接实时房态；节假日、指定房型或额外服务如有差价，会在商家确认后的付款页说明。</div>
              </div>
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
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer shrink-0 ${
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
                产品主题色由平台运营指定（{meta.name}主题），商家不可覆盖改色。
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
          </aside>
        </div>

        {/* 底部购买栏 */}
        <div className="px-4 py-3 lg:px-6 border-t border-[var(--line)] bg-[var(--card)] flex items-center justify-between gap-3 shrink-0">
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
                参考估价 · 积分为演示值
              </span>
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
            <div className="mt-1 text-[9.5px] text-[var(--tx3)]">退改按商家条款；付款前核对最终价与附加费用</div>
          </div>

          <div className="relative shrink-0">
            <motion.button
              type="button"
              onClick={() =>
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
                )
              }
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
              transition={APPLE_SPRING_SNAPPY}
              className="relative px-5 py-2.5 rounded-full bg-[var(--acc)] text-xs font-extrabold text-white shadow-sm cursor-pointer min-h-[44px] whitespace-nowrap"
            >
              {bookedOrder ? '再次预订 · 核对费用' : '提交预订单 · 核对费用'}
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

        <AnimatePresence>
          {galleryViewerOpen && activeGalleryPhoto && (
            <motion.div
              key="package-gallery-viewer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.1 : 0.18 }}
              onClick={() => setGalleryViewerOpen(false)}
              className="absolute inset-0 z-40 flex flex-col bg-[#101311]/95 p-3 text-white backdrop-blur-sm sm:p-5"
              role="dialog"
              aria-modal="true"
              aria-label="套餐场景示意图片浏览器"
            >
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div>
                  <strong className="text-sm">{pkg.title}</strong>
                  <p className="mt-0.5 text-[10px] text-white/65">场景示意图 · 非具体商家实拍</p>
                </div>
                <button type="button" onClick={(event) => { event.stopPropagation(); setGalleryViewerOpen(false); }} aria-label="关闭图片浏览器" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center gap-1 py-3 sm:gap-3">
                <button type="button" onClick={(event) => { event.stopPropagation(); setActiveGalleryIndex((current) => (current - 1 + galleryPhotos.length) % galleryPhotos.length); }} aria-label="上一张图片" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white sm:h-11 sm:w-11">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <img src={activeGalleryPhoto.src} alt={activeGalleryPhoto.alt} className="max-h-full min-w-0 max-w-[calc(100%-96px)] rounded-xl object-contain shadow-2xl sm:max-w-[calc(100%-140px)]" />
                <button type="button" onClick={(event) => { event.stopPropagation(); setActiveGalleryIndex((current) => (current + 1) % galleryPhotos.length); }} aria-label="下一张图片" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white sm:h-11 sm:w-11">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              <div className="relative z-10 flex items-center justify-between gap-2 pb-1 text-[10px] text-white/80" aria-live="polite">
                <span className="truncate">{activeGalleryPhoto.caption}</span>
                <span className="shrink-0 tabular-nums">{activeGalleryIndex + 1} / {galleryPhotos.length}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};
