import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  Bookmark,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Coins,
  CreditCard,
  FileCheck2,
  Film,
  GitBranch,
  MapPin,
  MoreHorizontal,
  Phone,
  QrCode,
  Receipt,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  TicketPercent,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BUTLER_STATUS_META,
  resolveButlerForContext,
} from '../data/butlerData';
import {
  CLAIMABLE_PROMO_CATALOG,
  getCouponExpiryInfo,
} from '../data/couponsData';
import {
  buildOrderSettlementChain,
  getOrderInvoiceableInfo,
} from '../data/w2AccountData';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import {
  BookingOrder,
  ButlerServiceCategory,
  ButlerServiceRequest,
  CouponItem,
  InvoiceTitle,
  PackageItem,
  TeamBuildingProposal,
} from '../types/resort';
import { CouponModule } from './CouponModule';
import { InvoiceTitleManager } from './InvoiceTitleManager';
import { isOrderCompleted } from '../utils/itineraryHelpers';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { getPackageMetrics } from '../utils/productMetrics';
import { AnnualSpendingDashboard } from './AnnualSpendingDashboard';
import { BudgetDistributionRadar } from './BudgetDistributionRadar';
import { EnterpriseTeamModal } from './EnterpriseTeamModal';
import { EnterpriseView } from './EnterpriseView';
import { PackageCard } from './PackageCard';
import {
  RadarDimensionPoint,
  ResortRatingRadarChart,
} from './ResortRatingRadarChart';
import { TravelFootprintMap } from './TravelFootprintMap';
import { VacationMemoryModal } from './VacationMemoryModal';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import {
  MotionDialog,
  MotionSheet,
  SegmentedSlidePill,
} from './MotionPrimitives';
import { OrderLifecycleModal } from './OrderLifecycleModal';
import {
  BookingOrderLifecycle,
  ORDER_STATUS_LABELS,
} from '../utils/bookingOrderLifecycle';
import type { VacationPersonaResult } from './VacationPersonalityModule';

type InsightTabKey = 'rating' | 'spending' | 'budget';
type OrderFilterTab =
  | 'all'
  | 'pending_pay'
  | 'pending'
  | 'completed'
  | 'aftersales';

interface ProfileViewProps {
  bookings: BookingOrder[];
  savedPackageIds: string[];
  coupons?: CouponItem[];
  pointsBalance?: number;
  unreadNotificationsCount?: number;
  travelersCount?: number;
  issuedInvoicesCount?: number;
  invoiceableOrdersCount?: number;
  invoiceTitles?: InvoiceTitle[];
  butlerRequests?: ButlerServiceRequest[];
  vacationPersona?: VacationPersonaResult | null;
  clickBoosts?: Record<string, number>;
  isOnline: boolean;
  powerSavingMode?: boolean;
  newlyActivatedOrderId?: string | null;
  aiFeaturesEnabled?: boolean;
  isDarkMode?: boolean;
  itineraryLocale?: ItineraryLocale;
  enterpriseOpenTrigger?: number;
  onOpenSettings?: () => void;
  onOpenNotifications?: () => void;
  onOpenTravelers?: () => void;
  onOpenInvoiceModal?: (orderId?: string) => void;
  onOpenButlerModal?: (options?: {
    orderId?: string | null;
    category?: ButlerServiceCategory;
  }) => void;
  onSaveInvoiceTitle?: (title: InvoiceTitle) => void;
  onDeleteInvoiceTitle?: (id: string) => void;
  onSetDefaultInvoiceTitle?: (id: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onSelectPackage: (pkg: PackageItem) => void;
  onToggleSave?: (pkgId: string, originRect?: DOMRect) => void;
  onSharePoster?: (pkg: PackageItem) => void;
  onGoToItinerary: (orderId?: string) => void;
  onGoToDiscover?: () => void;
  onUseCoupon?: (coupon: CouponItem) => void;
  onOpenQrModal?: (order: BookingOrder) => void;
  onOpenPayModal?: (order: BookingOrder) => void;
  onCancelOrder?: (orderId: string) => void;
  onOpenRefundModal?: (order: BookingOrder) => void;
  onArchiveCompletedOrder?: (orderId: string) => void;
  onDeleteOrder?: (orderId: string) => void;
  onOpenReview?: (orderId: string) => void;
  onClaimCouponCode?: (code: string) => boolean;
}

const TEAM_PROPOSALS_STORAGE_KEY = 'yunqi_team_proposals_v1';

function loadInitialTeamProposals(): TeamBuildingProposal[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TEAM_PROPOSALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as TeamBuildingProposal[]).slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

const clampScore = (val: number) => Math.min(5, Math.max(1, Number(val.toFixed(1))));

const DEMO_ORDER_STAGE_LABELS: Record<BookingOrder['status'], string> = {
  pending_payment: '待确认演示 · 未扣款',
  active: '演示进行中 · 未锁库存',
  completed: '演示流程完成',
  cancelled: '演示已结束 · 未发生交易',
  refunding: '演示售后处理中',
  refunded: '演示流程结束 · 未发生实际退款',
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  bookings,
  savedPackageIds,
  coupons = [],
  pointsBalance = 0,
  unreadNotificationsCount = 0,
  travelersCount = 0,
  issuedInvoicesCount = 0,
  invoiceableOrdersCount = 0,
  invoiceTitles = [],
  butlerRequests = [],
  vacationPersona = null,
  clickBoosts = {},
  isOnline,
  powerSavingMode = false,
  newlyActivatedOrderId = null,
  aiFeaturesEnabled = true,
  isDarkMode = false,
  itineraryLocale = 'zh',
  enterpriseOpenTrigger = 0,
  onOpenSettings,
  onOpenNotifications,
  onOpenTravelers,
  onOpenInvoiceModal,
  onOpenButlerModal,
  onSaveInvoiceTitle,
  onDeleteInvoiceTitle,
  onSetDefaultInvoiceTitle,
  onNotify,
  onSelectPackage,
  onToggleSave,
  onSharePoster,
  onGoToItinerary,
  onGoToDiscover,
  onUseCoupon,
  onOpenQrModal,
  onOpenPayModal,
  onCancelOrder,
  onOpenRefundModal,
  onArchiveCompletedOrder,
  onDeleteOrder,
  onOpenReview,
  onClaimCouponCode,
}) => {
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [enterpriseDrawerOpen, setEnterpriseDrawerOpen] = useState(false);
  const [teamCustomModalOpen, setTeamCustomModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] =
    useState<TeamBuildingProposal | null>(null);
  const [submittedProposals, setSubmittedProposals] = useState<
    TeamBuildingProposal[]
  >(() => loadInitialTeamProposals());
  const [activeInsightTab, setActiveInsightTab] =
    useState<InsightTabKey>('rating');
  const [orderFilterTab, setOrderFilterTab] = useState<OrderFilterTab>('all');
  const [showAllOrdersExpanded, setShowAllOrdersExpanded] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [moreMenuOrder, setMoreMenuOrder] = useState<BookingOrder | null>(null);
  const [lifecycleOrderId, setLifecycleOrderId] = useState<string | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] =
    useState<BookingOrder | null>(null);
  const [pendingCancelConfirmOrder, setPendingCancelConfirmOrder] =
    useState<BookingOrder | null>(null);

  const detailOrder = detailOrderId
    ? bookings.find((b) => b.id === detailOrderId) ?? null
    : null;

  const lifecycleOrder = lifecycleOrderId
    ? bookings.find((b) => b.id === lifecycleOrderId) ?? null
    : null;

  const handleRequestCancelOrder = (order: BookingOrder) => {
    setDetailOrderId(null);
    setMoreMenuOrder(null);
    if (order.status === 'pending_payment') {
      setPendingCancelConfirmOrder(order);
      return;
    }
    if (onCancelOrder) {
      onCancelOrder(order.id);
      return;
    }
    onOpenRefundModal?.(order);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TEAM_PROPOSALS_STORAGE_KEY,
        JSON.stringify(submittedProposals)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [submittedProposals]);

  useEffect(() => {
    if (enterpriseOpenTrigger > 0) {
      setEnterpriseDrawerOpen(true);
    }
  }, [enterpriseOpenTrigger]);

  useEffect(() => {
    if (!enterpriseDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEnterpriseDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterpriseDrawerOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('memory') === '1') {
      setMemoryModalOpen(true);
    }
  }, []);

  const savedPackages = PACKAGES.filter((p) => savedPackageIds.includes(p.id));
  const packageById = useMemo(
    () => new Map(PACKAGES.map((p) => [p.id, p])),
    []
  );
  const nonCancelledBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'active' || b.status === 'completed'
      ),
    [bookings]
  );
  const pendingPayOrders = useMemo(
    () => bookings.filter((b) => b.status === 'pending_payment'),
    [bookings]
  );
  const pendingOrders = useMemo(
    () =>
      bookings.filter((b) => b.status === 'active' && !isOrderCompleted(b)),
    [bookings]
  );
  const completedOrders = useMemo(
    () => bookings.filter((b) => isOrderCompleted(b)),
    [bookings]
  );
  const aftersalesOrders = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'refunding' ||
          b.status === 'refunded' ||
          b.status === 'cancelled'
      ),
    [bookings]
  );
  const activeCount = pendingOrders.length;
  const completedCount = completedOrders.length;
  const filteredOrders = useMemo(() => {
    if (orderFilterTab === 'pending_pay') return pendingPayOrders;
    if (orderFilterTab === 'pending') return pendingOrders;
    if (orderFilterTab === 'completed') return completedOrders;
    if (orderFilterTab === 'aftersales') return aftersalesOrders;
    return bookings;
  }, [
    orderFilterTab,
    bookings,
    pendingPayOrders,
    pendingOrders,
    completedOrders,
    aftersalesOrders,
  ]);
  const visibleOrders = showAllOrdersExpanded
    ? filteredOrders
    : filteredOrders.slice(0, 3);
  const availableCoupons = useMemo(
    () =>
      coupons.filter(
        (c) => c.status === 'available' && !getCouponExpiryInfo(c).isExpired
      ),
    [coupons]
  );
  const expiringSoonCoupons = useMemo(
    () => coupons.filter((c) => getCouponExpiryInfo(c).isExpiringSoon),
    [coupons]
  );
  const unclaimedPromoCodes = useMemo(() => {
    const owned = new Set(coupons.map((c) => c.code.toUpperCase()));
    return Object.values(CLAIMABLE_PROMO_CATALOG).filter(
      (item) => !owned.has(item.code.toUpperCase())
    );
  }, [coupons]);
  const verifiedStepsCount = nonCancelledBookings.reduce(
    (sum, b) => sum + b.steps.filter((s) => s.verified).length,
    0
  );
  const totalOrdersAmount = nonCancelledBookings.reduce(
    (sum, b) => sum + b.totalPrice,
    0
  );

  // 聚合用户历史度假订单与已提交评价，生成「服务、环境、设施、性价比」平均维度分
  const radarDimensions = useMemo<RadarDimensionPoint[]>(() => {
    const sample = nonCancelledBookings;
    if (sample.length === 0) {
      return [
        { key: 'service', label: '服务', value: 4.8, benchmark: 4.6, note: '管家与一码核销履约稳定' },
        { key: 'environment', label: '环境', value: 4.9, benchmark: 4.7, note: '自然景观与私密选址优秀' },
        { key: 'facilities', label: '设施', value: 4.6, benchmark: 4.5, note: '宿集配套与亲子设施齐备' },
        { key: 'value', label: '性价比', value: 4.7, benchmark: 4.4, note: '全包打包价平均省约 26%' },
      ];
    }

    let svcTotal = 0;
    let envTotal = 0;
    let facTotal = 0;
    let valTotal = 0;

    sample.forEach((order) => {
      const pkg = PACKAGES.find((p) => p.id === order.packageId);
      const base = order.review?.rating ?? pkg?.rating ?? 4.8;
      const tags = order.review?.tags ?? [];

      const hasSteward = pkg?.services.some((s) => s.category === '管家');
      const discountRatio =
        pkg?.originalPrice && pkg.originalPrice > pkg.price
          ? (pkg.originalPrice - pkg.price) / pkg.originalPrice
          : 0.24;

      const svcBoost =
        (tags.includes('管家贴心') || tags.includes('一码核销顺畅') ? 0.15 : 0) +
        (hasSteward ? 0.08 : 0);
      const envBoost =
        (tags.includes('风景绝佳') ? 0.15 : 0) +
        ((pkg?.recommendRate ?? 96) >= 97 ? 0.08 : 0);
      const facBoost =
        (tags.includes('亲子友好') || tags.includes('餐饮惊艳') ? 0.12 : 0) +
        ((pkg?.serviceCount ?? 6) >= 8 ? 0.04 : -0.1);
      const valBoost = discountRatio >= 0.25 ? 0.1 : -0.05;

      svcTotal += clampScore(base + svcBoost);
      envTotal += clampScore(base + envBoost);
      facTotal += clampScore(base + facBoost);
      valTotal += clampScore(base + valBoost);
    });

    const n = sample.length;
    return [
      {
        key: 'service',
        label: '服务',
        value: clampScore(svcTotal / n),
        benchmark: 4.6,
        note: '管家响应与多商家一码核销体验',
      },
      {
        key: 'environment',
        label: '环境',
        value: clampScore(envTotal / n),
        benchmark: 4.7,
        note: '目的地自然风光与宿集私密选址',
      },
      {
        key: 'facilities',
        label: '设施',
        value: clampScore(facTotal / n),
        benchmark: 4.5,
        note: '客房品质、餐饮与在地玩乐配置',
      },
      {
        key: 'value',
        label: '性价比',
        value: clampScore(valTotal / n),
        benchmark: 4.4,
        note: '一价全包组合相对单项预订省费比例',
      },
    ];
  }, [nonCancelledBookings]);

  return (
    <div className="w-full min-w-0 py-4 space-y-6">
      {/* 个人名片 */}
      <section className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--pri-d)] flex items-center justify-center text-white text-lg font-extrabold shrink-0">
            林
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-base font-extrabold text-[var(--tx)] truncate">
                林栖 · 云栖会员
              </h1>
              {vacationPersona && (
                <span className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] truncate shrink-0">
                  · {vacationPersona.personaTag}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2">
              <span>
                已核销 {verifiedStepsCount} 项 · 累计度假 ¥{totalOrdersAmount.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700 dark:text-emerald-300">
                <Coins className="w-3 h-3 shrink-0" />
                <span>{pointsBalance.toLocaleString()} 积分</span>
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setOrderFilterTab('all');
              document
                .getElementById('profile-all-orders')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] font-extrabold cursor-pointer tabular-nums text-center whitespace-nowrap"
          >
            全部订单 ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => onGoToItinerary()}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 text-[var(--tx)] font-bold cursor-pointer tabular-nums text-center whitespace-nowrap transition-colors"
          >
            待出行 ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => {
              document
                .getElementById('profile-saved-packages')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 text-[var(--tx2)] hover:text-[var(--pri-d)] font-bold text-center tabular-nums cursor-pointer whitespace-nowrap transition-colors"
          >
            已收藏 ({savedPackages.length})
          </button>
        </div>

        {(onOpenNotifications ||
          onOpenTravelers ||
          onOpenInvoiceModal ||
          onOpenButlerModal) && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--line2)] text-[11px]">
            {onOpenButlerModal && (
              <button
                type="button"
                onClick={() => onOpenButlerModal()}
                className="min-h-[52px] px-2.5 py-2 rounded-xl bg-[var(--pri-xl)]/65 hover:bg-[var(--pri-xl)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>智能管家</span>
                </span>
                <span className="text-[10px] text-[var(--tx2)] tabular-nums">
                  {(() => {
                    const activeReqCount = butlerRequests.filter(
                      (r) =>
                        r.status !== 'completed' && r.status !== 'cancelled'
                    ).length;
                    const primaryOrder =
                      bookings.find((b) => b.status === 'active') ?? bookings[0];
                    const butler = resolveButlerForContext({
                      order: primaryOrder,
                    });
                    return activeReqCount > 0
                      ? `${butler.name}值守 · ${activeReqCount} 单处理中`
                      : `${butler.name} · ${butler.responseMinutes}分钟响应`;
                  })()}
                </span>
              </button>
            )}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="min-h-[52px] px-2 py-2 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--tx)]">
                  <Bell className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <span>消息中心</span>
                </span>
                <span
                  className={`text-[10px] tabular-nums ${
                    unreadNotificationsCount > 0
                      ? 'font-extrabold text-[var(--acc)]'
                      : 'text-[var(--tx3)]'
                  }`}
                >
                  {unreadNotificationsCount > 0
                    ? `${unreadNotificationsCount} 条未读`
                    : '全部已读'}
                </span>
              </button>
            )}
            {onOpenTravelers && (
              <button
                type="button"
                onClick={onOpenTravelers}
                className="min-h-[52px] px-2 py-2 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--tx)]">
                  <Users className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <span>常用出行人</span>
                </span>
                <span className="text-[10px] text-[var(--tx3)] tabular-nums">
                  {travelersCount} 位档案
                </span>
              </button>
            )}
            {onOpenInvoiceModal && (
              <button
                type="button"
                onClick={() => onOpenInvoiceModal()}
                className="min-h-[52px] px-2 py-2 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/50 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--tx)]">
                  <Receipt className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  <span>个人发票</span>
                </span>
                <span className="text-[10px] text-[var(--tx3)] tabular-nums">
                  {invoiceableOrdersCount > 0
                    ? `${invoiceableOrdersCount} 单可开`
                    : `已开 ${issuedInvoicesCount} 份`}
                </span>
              </button>
            )}
          </div>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[44px] pt-3 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[var(--tx)]">
                  偏好设置
                </div>
                <p className="text-[10.5px] text-[var(--tx3)] truncate">
                  {powerSavingMode
                    ? '智能省电中（强制暗黑）'
                    : isDarkMode
                    ? '全局深色主题'
                    : '浅色主题'}{' '}
                  · {itineraryLocale === 'en' ? 'English' : '中文'} · 礼仪速查
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--tx3)] group-hover:text-[var(--pri)] shrink-0" />
          </button>
        )}

        {/* 我的优惠券入口：平滑定位至专属优惠券模块 */}
        <button
          type="button"
          onClick={() => {
            document
              .getElementById('profile-coupons')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="w-full min-h-[44px] pt-3 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--acc-l)] text-[var(--acc-d)] dark:text-[var(--acc)] flex items-center justify-center shrink-0">
              <TicketPercent className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                  我的优惠券
                </span>
                <span className="text-[10.5px] font-bold text-[var(--acc)] tabular-nums shrink-0">
                  · {availableCoupons.length} 张可用
                </span>
                {expiringSoonCoupons.length > 0 && (
                  <span className="text-[10.5px] font-extrabold text-red-600 dark:text-red-400 tabular-nums shrink-0">
                    · {expiringSoonCoupons.length} 张即将过期
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-[var(--tx3)] truncate">
                {unclaimedPromoCodes.length > 0
                  ? `预订立减自动匹配 · 另有 ${unclaimedPromoCodes.length} 张口令券待领取`
                  : '预订立减自动匹配 · 支持口令兑换与退订自动返还'}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--tx3)] group-hover:text-[var(--pri)] shrink-0" />
        </button>

        {/* 发票抬头管理入口：平滑定位至个人发票抬头增删改查模块 */}
        <button
          type="button"
          onClick={() => {
            document
              .getElementById('profile-invoice-titles')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="w-full min-h-[44px] pt-3 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                  发票抬头管理
                </span>
                <span className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums shrink-0">
                  · {invoiceTitles.length} 个常用抬头
                </span>
                {invoiceableOrdersCount > 0 && (
                  <span className="text-[10.5px] font-bold text-[var(--acc)] tabular-nums shrink-0">
                    · {invoiceableOrdersCount} 单可开票
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-[var(--tx3)] truncate">
                {(() => {
                  const defaultTitle =
                    invoiceTitles.find((t) => t.isDefault) ?? invoiceTitles[0];
                  return defaultTitle
                    ? `默认：${defaultTitle.name}（${
                        defaultTitle.titleType === 'company' ? '企业' : '个人'
                      }）· 支持增删改查`
                    : '添加个人或企业抬头，完成订单一键申请开票';
                })()}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--tx3)] group-hover:text-[var(--pri)] shrink-0" />
        </button>

        {/* 统一企业级入口：整合 AI 方案定制、预算测算、员工福利发码与已提交方案 */}
        <button
          type="button"
          onClick={() => setEnterpriseDrawerOpen(true)}
          className="w-full min-h-[44px] pt-3 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                  企业团建与员工福利
                </span>
                {submittedProposals.length > 0 && (
                  <span className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums shrink-0">
                    · {submittedProposals.length} 份方案
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-[var(--tx3)] truncate">
                AI 方案定制 · 预算测算 · 对公发码与员工兑换
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--tx3)] group-hover:text-[var(--pri)] shrink-0" />
        </button>
      </section>

      {/* 全部订单（支持按待出行 / 已完成 / 已退订筛选，并一键核销、定位行程或评价） */}
      <section
        id="profile-all-orders"
        aria-label="全部订单"
        className="scroll-mt-16 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ClipboardList className="w-4 h-4 text-[var(--pri)] shrink-0" />
            <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
              全部订单
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums shrink-0">
            共 {bookings.length} 笔
          </span>
        </div>

        <div
          role="tablist"
          aria-label="订单状态筛选"
          className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-x-auto no-scrollbar"
        >
          {(
            [
              { key: 'all', label: `全部 (${bookings.length})` },
              ...(pendingPayOrders.length > 0
                ? [
                    {
                      key: 'pending_pay' as OrderFilterTab,
                      label: `待支付 (${pendingPayOrders.length})`,
                    },
                  ]
                : []),
              { key: 'pending', label: `待出行 (${pendingOrders.length})` },
              { key: 'completed', label: `已完成 (${completedOrders.length})` },
              {
                key: 'aftersales',
                label: `售后/退 (${aftersalesOrders.length})`,
              },
            ] as Array<{ key: OrderFilterTab; label: string }>
          ).map((tab) => {
            const active = orderFilterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setOrderFilterTab(tab.key);
                  setShowAllOrdersExpanded(false);
                }}
                className={`relative flex-1 min-w-fit shrink-0 min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'text-white'
                    : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill
                    layoutId="profile-orders-filter"
                    className="bg-[var(--pri-d)] shadow-2xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {visibleOrders.length === 0 ? (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 text-center space-y-1.5">
            <div className="text-xs font-bold text-[var(--tx2)]">
              {orderFilterTab === 'pending_pay'
                ? '当前暂无待支付订单'
                : orderFilterTab === 'pending'
                ? '当前暂无待出行订单'
                : orderFilterTab === 'completed'
                ? '暂无已核销完成的订单'
                : orderFilterTab === 'aftersales'
                ? '暂无退款或售后记录'
                : '暂无订单记录，去发现页挑选心仪度假套餐吧'}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <AnimatePresence mode="popLayout" initial={false}>
              {visibleOrders.map((order) => {
                const isNewlyActivated = newlyActivatedOrderId === order.id;
                const isPendingPay = order.status === 'pending_payment';
                const isRefunding = order.status === 'refunding';
                const isRefunded = order.status === 'refunded';
                const isDemoOrder = Boolean(order.isDemoOrder);
                const isCancelled = order.status === 'cancelled' || isRefunded;
                const isCompleted = isOrderCompleted(order);
                const totalSteps = order.steps.length;
                const verifiedSteps = order.steps.filter((s) => s.verified).length;
                const progressPct =
                  totalSteps > 0 ? Math.round((verifiedSteps / totalSteps) * 100) : 0;
                const matchedPkg = packageById.get(order.packageId);
                const themeMeta = THEME_LIBRARY[order.theme];

                return (
                  <motion.article
                    key={order.id}
                    layout={!powerSavingMode ? 'position' : false}
                    initial={false}
                    animate={{
                      opacity: isCancelled ? 0.78 : 1,
                      y: 0,
                      scale: isNewlyActivated && !powerSavingMode ? [0.98, 1.015, 1] : 1,
                      rotateX: isNewlyActivated && !powerSavingMode ? [0, 4, -2, 0] : 0,
                    }}
                    transition={
                      powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
                    }
                    exit={
                      powerSavingMode
                        ? { opacity: 0, transition: { duration: 0.1 } }
                        : { opacity: 0, scale: 0.96, y: -6, transition: { duration: 0.2 } }
                    }
                    data-theme={order.theme}
                    onClick={() => setDetailOrderId(order.id)}
                    className={`rounded-3xl p-3.5 space-y-2.5 cursor-pointer transition-colors relative overflow-hidden ${
                      isNewlyActivated
                        ? 'bg-[var(--card)] border-2 border-emerald-400/90 ring-4 ring-emerald-400/40 shadow-[0_16px_36px_-8px_rgba(16,185,129,0.35)]'
                        : 'bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45'
                    }`}
                  >
                  {isNewlyActivated && !powerSavingMode && (
                    <motion.div
                      initial={{ x: '-120%', opacity: 0 }}
                      animate={{ x: '160%', opacity: [0, 0.45, 0.45, 0] }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent z-10"
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx2)] tabular-nums">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: themeMeta.swatch }}
                        />
                        <span>{order.destination}</span>
                        <span aria-hidden="true">·</span>
                        <Calendar className="w-3 h-3 shrink-0 text-[var(--tx3)]" />
                        <span>{order.checkInDate}</span>
                      </div>
                      <h3 className="text-sm font-extrabold text-[var(--tx)] truncate">
                        {order.packageTitle}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailOrderId(order.id);
                      }}
                      aria-label={`查看 ${order.packageTitle} 订单详情`}
                      className={`inline-flex items-center gap-0.5 text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                        isNewlyActivated
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : isPendingPay
                          ? 'text-amber-600 dark:text-amber-300'
                          : isRefunding
                          ? 'text-rose-600 dark:text-rose-300'
                          : isRefunded || isCancelled
                          ? 'text-[var(--tx3)]'
                          : isCompleted
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                      }`}
                    >
                      <span>
                        {isNewlyActivated
                          ? isDemoOrder ? '演示已确认 · 未锁库存' : '已生效 · 凭证已签发'
                          : isPendingPay
                          ? isDemoOrder ? '待确认演示' : '待支付'
                          : isRefunding
                          ? isDemoOrder ? '演示售后处理中' : '退款处理中'
                          : isRefunded
                          ? isDemoOrder ? '演示流程已结束' : '已退款'
                          : isCancelled
                          ? isDemoOrder ? '演示已结束' : '已取消'
                          : isCompleted
                          ? isDemoOrder ? '演示节点已标记' : '已完成'
                          : isDemoOrder ? '演示待出行 · 未锁库存' : '待出行'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                    </button>
                  </div>

                  {isNewlyActivated && (
                    <motion.div
                      initial={powerSavingMode ? false : { opacity: 0, y: -4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={APPLE_SPRING_SNAPPY}
                      className="px-2.5 py-1.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-200"
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{isDemoOrder ? '演示通行码样式 · 不可核销' : '数字核销凭证已就绪'}</span>
                      </div>
                      <span className="font-mono text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                        {order.qrPassCode || 'YQ-PASS-OK'}
                      </span>
                    </motion.div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--tx2)]">
                    <span className="truncate tabular-nums">
                      {order.guests}
                      {order.travelers && order.travelers.length > 0
                        ? ` (${order.travelers.map((t) => t.name).join('、')})`
                        : ''}{' '}
                      ·{' '}
                      <span className="font-mono text-[10.5px] text-[var(--tx3)]">
                        {order.id}
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                      {order.couponDiscount && order.couponDiscount > 0 ? (
                        <span className="text-[10px] font-bold text-[var(--acc)]">
                          {isDemoOrder ? '优惠预览' : '券减'}¥{order.couponDiscount.toLocaleString()}
                        </span>
                      ) : null}
                      <span className="text-xs font-extrabold text-[var(--tx)]">
                        {isDemoOrder ? '演示 ¥' : '¥'}{order.totalPrice.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {!isCancelled && !isPendingPay && totalSteps > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--tx3)] tabular-nums">
                        <span>{isDemoOrder ? '演示服务进度' : '全包服务核销进度'}</span>
                        <span className="font-bold text-[var(--tx2)]">
                          {verifiedSteps}/{totalSteps} 项
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isCompleted
                              ? 'bg-emerald-500'
                              : isRefunding
                              ? 'bg-rose-500'
                              : 'bg-[var(--pri)]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {isCompleted &&
                    !isDemoOrder &&
                    !isCancelled &&
                    !isRefunding &&
                    (() => {
                      const settlement = buildOrderSettlementChain(order);
                      return (
                        <div className="px-2.5 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line2)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10.5px] text-[var(--tx2)] tabular-nums">
                          <span>
                            结算实付{' '}
                            <strong className="text-[var(--tx)] font-extrabold">
                              ¥{settlement.invoiceableAmount.toLocaleString()}
                            </strong>{' '}
                            · {settlement.paymentMethodLabel}
                          </span>
                          <span className="text-[var(--tx3)]">
                            核销 {settlement.verifiedStepsCount}/
                            {settlement.totalStepsCount} 项（
                            {settlement.merchantCount}家商户）
                            {settlement.pointsEarned > 0
                              ? ` · 返+${settlement.pointsEarned}分`
                              : ''}
                          </span>
                        </div>
                      );
                    })()}

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="pt-2 border-t border-[var(--line2)] flex flex-wrap items-center justify-end gap-2"
                  >
                    {isPendingPay && onOpenPayModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPayModal(order);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-full text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                        style={{ backgroundColor: 'var(--acc)' }}
                      >
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>{isDemoOrder ? '继续演示流程' : '立即支付'}</span>
                      </button>
                    )}

                    {(isRefunding || isRefunded) && onOpenRefundModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRefundModal(order);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Scale className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isDemoOrder
                            ? isRefunding ? '演示售后进度' : '查看演示记录'
                            : isRefunding ? '退款进度' : '退款明细'}
                        </span>
                      </button>
                    )}

                    {!isDemoOrder && onOpenInvoiceModal &&
                      (getOrderInvoiceableInfo(order).eligible ||
                        order.invoiceRecord) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenInvoiceModal(order.id);
                          }}
                          className={`min-h-[38px] px-3 py-1.5 rounded-full border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                            isCompleted && !order.invoiceRecord
                              ? 'bg-[var(--pri-xl)] border-[var(--pri)]/35 font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]'
                              : 'bg-[var(--bg)] border-[var(--line)] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)]'
                          }`}
                        >
                          <Receipt className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {order.invoiceRecord ? '查看发票' : '申请开票'}
                          </span>
                        </button>
                      )}

                    {!isCancelled &&
                      !isPendingPay &&
                      !isRefunding &&
                      !isCompleted &&
                      onOpenQrModal && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenQrModal(order);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 shrink-0" />
                          <span>{isDemoOrder ? '演示码样式' : '核销码'}</span>
                        </button>
                      )}

                    {isCompleted && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenReview) {
                            onOpenReview(order.id);
                          } else {
                            onGoToItinerary(order.id);
                          }
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                        <span>
                          {order.review
                            ? `已评 ${order.review.rating}.0 分`
                            : '去评价'}
                        </span>
                      </button>
                    )}

                    {(isCompleted || isCancelled) && matchedPkg && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPackage(matchedPkg);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer"
                      >
                        {isCancelled ? '重新预订' : '再次预订'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onGoToItinerary(order.id);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-full bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] font-bold text-[var(--tx)] inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <span>{isCancelled ? '查看记录' : '查看行程'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--tx3)]" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMoreMenuOrder(order);
                      }}
                      aria-haspopup="dialog"
                      aria-label="更多订单操作"
                      className="min-h-[38px] px-2.5 py-1.5 rounded-full bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--tx)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>更多</span>
                    </button>
                  </div>
                </motion.article>
              );
            })}
            </AnimatePresence>

            {filteredOrders.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllOrdersExpanded((v) => !v)}
                className="w-full min-h-[42px] py-2 rounded-2xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer hover:bg-[var(--bg)] transition-colors"
              >
                {showAllOrdersExpanded
                  ? '收起部分订单'
                  : `展开其余 ${filteredOrders.length - 3} 笔订单`}
              </button>
            )}
          </div>
        )}
      </section>

      {/* 优惠券专属模块（展示所有持有券的面额、有效期、使用状态与口令兑换） */}
      <section
        id="profile-coupons"
        aria-label="优惠券"
        className="scroll-mt-16 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <TicketPercent className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
              优惠券
            </h2>
          </div>
          <span className="text-[11px] font-bold tabular-nums shrink-0 flex items-center gap-1.5">
            {expiringSoonCoupons.length > 0 && (
              <span className="text-red-600 dark:text-red-400 font-extrabold">
                {expiringSoonCoupons.length} 张即将过期 ·
              </span>
            )}
            <span className="text-[var(--acc)]">
              {availableCoupons.length} 张可用 · 共 {coupons.length} 张
            </span>
          </span>
        </div>

        <CouponModule
          coupons={coupons}
          mode="profile"
          onClaimCouponCode={onClaimCouponCode}
          onUseCoupon={onUseCoupon}
          onGoToDiscover={onGoToDiscover}
          onGoToOrder={(orderId) => onGoToItinerary(orderId)}
          onNotify={onNotify}
        />
      </section>

      {/* 专属度假管家模块（值守管家名片、快捷派单与服务工单进度） */}
      {onOpenButlerModal &&
        (() => {
          const primaryOrder =
            bookings.find((b) => b.status === 'active') ?? bookings[0];
          const primaryButler = resolveButlerForContext({
            order: primaryOrder,
          });
          const activeTickets = butlerRequests.filter(
            (r) => r.status !== 'completed' && r.status !== 'cancelled'
          );
          const latestTicket = activeTickets[0] ?? butlerRequests[0] ?? null;

          return (
            <section
              id="profile-butler"
              aria-label="专属度假管家"
              className="scroll-mt-16 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-4 h-4 text-[var(--pri)] shrink-0" />
                  <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
                    智能管家
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenButlerModal({ orderId: primaryOrder?.id ?? null })}
                  className="text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {activeTickets.length > 0
                    ? `查看 ${activeTickets.length} 项服务进展`
                    : '进入管家服务台'}
                </button>
              </div>

              <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                      }}
                    >
                      {primaryButler.avatarInitials}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-extrabold text-[var(--tx)] truncate">
                        {primaryButler.name} · {primaryButler.title}
                      </div>
                      <p className="text-[11px] text-[var(--tx2)] truncate tabular-nums">
                        {primaryButler.station} · 平均 {primaryButler.responseMinutes} 分钟响应
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenButlerModal({ orderId: primaryOrder?.id ?? null })
                    }
                    className="min-h-[36px] px-3 py-1.5 rounded-xl text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    联系管家
                  </button>
                </div>

                <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                  {primaryButler.greeting}
                </p>

                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {(
                    [
                      { category: 'shuttle' as ButlerServiceCategory, label: '预约接驳车' },
                      { category: 'luggage' as ButlerServiceCategory, label: '行李直送' },
                      { category: 'dining' as ButlerServiceCategory, label: '膳食忌口' },
                    ]
                  ).map((item) => (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() =>
                        onOpenButlerModal({
                          orderId: primaryOrder?.id ?? null,
                          category: item.category,
                        })
                      }
                      className="min-h-[40px] px-2 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 font-bold text-[var(--tx)] cursor-pointer text-center whitespace-nowrap transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {latestTicket && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenButlerModal({
                        orderId: latestTicket.orderId ?? primaryOrder?.id ?? null,
                      })
                    }
                    className="w-full p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-between gap-2 text-left cursor-pointer hover:border-[var(--pri)]/45 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-extrabold text-[var(--tx)] truncate">
                        最新服务：{latestTicket.title}
                      </div>
                      <p className="text-[10.5px] text-[var(--tx2)] truncate">
                        {latestTicket.dispatchSummary ?? latestTicket.note}
                      </p>
                    </div>
                    <span
                      className={`text-[10.5px] font-extrabold whitespace-nowrap shrink-0 ${
                        BUTLER_STATUS_META[latestTicket.status].badgeClass
                      }`}
                    >
                      {BUTLER_STATUS_META[latestTicket.status].label}
                    </span>
                  </button>
                )}
              </div>
            </section>
          );
        })()}

      {/* 个人发票抬头管理模块（支持增删改查、默认抬头设定与跳转开票） */}
      {onSaveInvoiceTitle &&
        onDeleteInvoiceTitle &&
        onSetDefaultInvoiceTitle && (
          <InvoiceTitleManager
            invoiceTitles={invoiceTitles}
            invoiceableOrdersCount={invoiceableOrdersCount}
            issuedInvoicesCount={issuedInvoicesCount}
            onSaveTitle={onSaveInvoiceTitle}
            onDeleteTitle={onDeleteInvoiceTitle}
            onSetDefaultTitle={onSetDefaultInvoiceTitle}
            onOpenInvoiceModal={
              onOpenInvoiceModal ? () => onOpenInvoiceModal() : undefined
            }
            onNotify={onNotify}
          />
        )}

      {submittedProposals.length > 0 && (
        <section
          aria-label="已提交的团建定制方案"
          className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileCheck2 className="w-4 h-4 text-[var(--pri)] shrink-0" />
              <h2 className="text-sm font-extrabold text-[var(--tx)] truncate">
                我的团建定制方案
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedProposal(null);
                setTeamCustomModalOpen(true);
              }}
              className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap shrink-0"
            >
              新建定制
            </button>
          </div>

          <div className="divide-y divide-[var(--line2)]">
            {submittedProposals.slice(0, 3).map((proposal) => (
              <button
                key={proposal.id}
                type="button"
                onClick={() => {
                  setSelectedProposal(proposal);
                  setTeamCustomModalOpen(true);
                }}
                className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-left cursor-pointer group"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                    {proposal.aiQuote.proposalTitle}
                  </div>
                  <div className="text-[10.5px] text-[var(--tx3)] truncate tabular-nums">
                    {proposal.companyName} · {proposal.companyTypeLabel} ·{' '}
                    {proposal.participants}人 · {proposal.days}天 ·{' '}
                    {proposal.preferredStyleLabel}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold text-[var(--acc)] tabular-nums">
                    ¥{proposal.aiQuote.estimatedTotalMin.toLocaleString()} 起
                  </div>
                  <div className="text-[10px] text-[var(--tx3)] font-mono">
                    {proposal.id}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 整合看板：旅行与消费洞察（体验评分 / 年度开支 / 预算分布） */}
      <section
        aria-label="旅行与消费洞察"
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <BarChart3 className="w-4 h-4 text-[var(--pri)] shrink-0" />
            <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
              旅行洞察
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="旅行洞察分类"
            className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-0.5 rounded-xl bg-[var(--card)] border border-[var(--line)] shrink-0"
          >
            {(
              [
                { key: 'rating', label: '体验评分' },
                { key: 'spending', label: '年度开支' },
                { key: 'budget', label: '预算分布' },
              ] as Array<{ key: InsightTabKey; label: string }>
            ).map((tab) => {
              const active = activeInsightTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveInsightTab(tab.key)}
                  className={`relative shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {active && (
                    <SegmentedSlidePill
                      layoutId="profile-insight-filter"
                      className="bg-[var(--pri-d)] rounded-lg shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeInsightTab === 'rating' && (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
                <div className="text-sm font-extrabold text-[var(--tx)] tabular-nums">
                  {completedCount}/{nonCancelledBookings.length}
                </div>
                <div className="text-[10px] text-[var(--tx3)] mt-0.5">已完成核销</div>
              </div>
              <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
                <div className="text-sm font-extrabold text-[var(--tx)] tabular-nums">
                  {verifiedStepsCount} 项
                </div>
                <div className="text-[10px] text-[var(--tx3)] mt-0.5">累计核销服务</div>
              </div>
              <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
                <div className="text-sm font-extrabold text-[var(--pri-d)] tabular-nums">
                  ¥{totalOrdersAmount.toLocaleString()}
                </div>
                <div className="text-[10px] text-[var(--tx3)] mt-0.5">行程总消费</div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--line2)]">
              <ResortRatingRadarChart dimensions={radarDimensions} />
            </div>
          </div>
        )}

        {activeInsightTab === 'spending' && (
          <AnnualSpendingDashboard
            bookings={bookings}
            onJumpToItinerary={onGoToItinerary}
          />
        )}

        {activeInsightTab === 'budget' && (
          <BudgetDistributionRadar bookings={bookings} />
        )}
      </section>

      {/* 度假足迹地图与路线轨迹视频生成器 */}
      <TravelFootprintMap
        bookings={bookings}
        isOnline={isOnline}
        powerSavingMode={powerSavingMode}
        onNotify={onNotify}
        onGoToItinerary={onGoToItinerary}
      />

      {/* 度假记忆生成器（Gemini 分析订单照片与记录合成动态幻灯片） */}
      <section
        aria-label="度假记忆生成器"
        className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Film className="w-4 h-4 text-[var(--acc)] shrink-0" />
              <span>度假记忆生成器</span>
            </div>
            <p className="text-[11px] text-[var(--tx2)] mt-1 leading-relaxed">
              调用 Gemini 分析您 {nonCancelledBookings.length} 笔行程与{' '}
              {nonCancelledBookings.reduce((s, b) => s + (b.photos?.length ?? 0), 0)}{' '}
              张旅拍照片，自动合成带模拟原声配乐的动态幻灯片视频并生成分享链接。
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMemoryModalOpen(true)}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[44px]"
          style={{
            background: 'linear-gradient(135deg, var(--pri-d), var(--acc))',
          }}
        >
          <Sparkles className="w-4 h-4 text-amber-200 shrink-0" />
          <span>一键生成我的度假记忆短片</span>
        </button>
      </section>

      {/* 收藏夹 */}
      <section id="profile-saved-packages" className="scroll-mt-16 space-y-3">
        <div className="flex items-center gap-1.5">
          <Bookmark className="w-4 h-4 text-[var(--pri)]" />
          <h2 className="text-[16px] font-extrabold text-[var(--tx)]">收藏的度假套餐</h2>
        </div>

        {savedPackages.length === 0 ? (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 text-center text-xs text-[var(--tx2)]">
            还没有收藏套餐，在首页卡片或详情页点击书签即可收藏。
          </div>
        ) : (
          <div className="space-y-3">
            {savedPackages.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                appliedTheme={pkg.theme}
                isSaved={savedPackageIds.includes(pkg.id)}
                favoriteCount={
                  getPackageMetrics(pkg.id, savedPackageIds, clickBoosts)
                    .favoriteCount
                }
                onToggleSave={onToggleSave}
                onSharePoster={onSharePoster}
                onSelect={onSelectPackage}
              />
            ))}
          </div>
        )}
      </section>

      <AnimatePresence>
        {memoryModalOpen && (
          <VacationMemoryModal
            bookings={bookings}
            isOnline={isOnline}
            onNotify={onNotify}
            onClose={() => setMemoryModalOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {teamCustomModalOpen && (
          <EnterpriseTeamModal
            isOnline={isOnline}
            powerSavingMode={powerSavingMode}
            aiFeaturesEnabled={aiFeaturesEnabled}
            initialProposal={selectedProposal}
            onSubmittedProposal={(proposal) => {
              setSubmittedProposals((prev) => [
                proposal,
                ...prev.filter((item) => item.id !== proposal.id),
              ]);
            }}
            onSelectPackage={onSelectPackage}
            onOpenSettings={onOpenSettings}
            onNotify={onNotify}
            onClose={() => {
              setTeamCustomModalOpen(false);
              setSelectedProposal(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* 企业团建与福利二级抽屉（整合 AI 定制与快速预算测算） */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {enterpriseDrawerOpen && (
              <MotionSheet
                key="enterprise-drawer-sheet"
                onClose={() => setEnterpriseDrawerOpen(false)}
                ariaLabel="企业团建与员工福利"
                powerSavingMode={powerSavingMode}
                showHandle={false}
                sheetClassName="bg-[var(--bg)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
              >
                <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEnterpriseDrawerOpen(false)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[40px]"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>返回个人中心</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnterpriseDrawerOpen(false)}
                    aria-label="关闭企业服务"
                    className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain px-4">
                  <EnterpriseView
                    savedPackageIds={savedPackageIds}
                    clickBoosts={clickBoosts}
                    submittedProposals={submittedProposals}
                    onOpenAiTeamBuilder={(proposal) => {
                      setEnterpriseDrawerOpen(false);
                      setSelectedProposal(proposal ?? null);
                      setTeamCustomModalOpen(true);
                    }}
                    onSelectPackage={(pkg) => {
                      setEnterpriseDrawerOpen(false);
                      onSelectPackage(pkg);
                    }}
                    onToggleSave={onToggleSave}
                    onSharePoster={
                      onSharePoster
                        ? (pkg) => {
                            setEnterpriseDrawerOpen(false);
                            onSharePoster(pkg);
                          }
                        : undefined
                    }
                    onNotify={onNotify}
                  />
                </div>
              </MotionSheet>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* 个人中心：订单详情、订单「更多」菜单、生命周期详情与取消/删除二次确认弹窗 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {detailOrder &&
              (() => {
                const isPendingPay = detailOrder.status === 'pending_payment';
                const isRefunding = detailOrder.status === 'refunding';
                const isRefunded = detailOrder.status === 'refunded';
                const isDemoOrder = Boolean(detailOrder.isDemoOrder);
                const isCancelled =
                  detailOrder.status === 'cancelled' || isRefunded;
                const isCompleted = isOrderCompleted(detailOrder);
                const settlement = buildOrderSettlementChain(detailOrder);
                const invoiceInfo = getOrderInvoiceableInfo(detailOrder);
                const lifecycleInfo = BookingOrderLifecycle.inspect(
                  detailOrder,
                  Date.now(),
                  itineraryLocale
                );
                const matchedPkg = packageById.get(detailOrder.packageId);
                const verifiedCount = detailOrder.steps.filter(
                  (s) => s.verified
                ).length;

                return (
                  <MotionSheet
                    key={`profile-order-detail-${detailOrder.id}`}
                    onClose={() => setDetailOrderId(null)}
                    dataTheme={detailOrder.theme}
                    ariaLabel="订单详情"
                    powerSavingMode={powerSavingMode}
                    sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[88dvh] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-6 flex flex-col shadow-2xl border-t border-[var(--line)]"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--line2)] shrink-0">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold ${
                              isPendingPay
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                : isRefunding
                                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                : isCancelled
                                ? 'bg-[var(--bg)] text-[var(--tx3)]'
                                : isCompleted
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                            }`}
                          >
                            {isPendingPay
                              ? isDemoOrder ? '待确认演示' : '待支付'
                              : isRefunding
                              ? isDemoOrder ? '演示售后处理中' : '退款处理中'
                              : isRefunded
                              ? isDemoOrder ? '演示流程已结束' : '已退款'
                              : isCancelled
                              ? isDemoOrder ? '演示已结束' : '已取消'
                              : isCompleted
                              ? isDemoOrder ? '演示节点已全部标记' : '已完成'
                              : isDemoOrder ? '演示待出行 · 未锁库存' : '待出行'}
                          </span>
                          <span className="font-mono text-[10.5px] text-[var(--tx3)] truncate tabular-nums">
                            {detailOrder.id}
                          </span>
                        </div>
                        <h2 className="text-[15px] font-extrabold text-[var(--tx)] leading-snug">
                          {detailOrder.packageTitle}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--tx2)] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[var(--pri)] shrink-0" />
                            {detailOrder.destination}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[var(--tx3)] shrink-0" />
                            入住 {detailOrder.checkInDate}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{detailOrder.guests}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailOrderId(null)}
                        aria-label="关闭订单详情"
                        className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto overscroll-contain pt-3 space-y-3">
                      {/* 生命周期入口条 */}
                      <button
                        type="button"
                        onClick={() => {
                          const id = detailOrder.id;
                          setDetailOrderId(null);
                          setLifecycleOrderId(id);
                        }}
                        className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--pri)]/45 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                            <GitBranch className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[var(--tx)]">
                              {isDemoOrder
                                ? DEMO_ORDER_STAGE_LABELS[detailOrder.status]
                                : lifecycleInfo.stageTitleZh}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx2)] truncate tabular-nums">
                              {lifecycleInfo.deadline.hasDeadline
                                ? `${isDemoOrder ? '演示时限' : lifecycleInfo.deadline.labelZh}：${lifecycleInfo.deadline.remainingTextZh}`
                                : lifecycleInfo.deadline.remainingTextZh}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] inline-flex items-center gap-0.5 shrink-0">
                          生命周期
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </button>

                      {isDemoOrder && (
                        <div role="note" className="rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
                          本地演示订单：不代表实际支付、库存锁定或商家确认；凭证仅供预览，售后模拟不会产生真实退款。
                        </div>
                      )}

                      {/* 费用明细与支付信息 */}
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2 text-[11.5px] tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[var(--tx)]">
                            {isDemoOrder ? '费用与演示估价' : '费用与结算明细'}
                          </span>
                          <span className="text-[10.5px] text-[var(--tx3)]">
                            {isDemoOrder
                              ? '演示记录 · 未发生真实支付'
                              : isPendingPay
                              ? '尚未支付'
                              : `${settlement.paymentMethodLabel} · ${settlement.paidAtDisplay}`}
                          </span>
                        </div>
                        <div className="space-y-1.5 text-[11px] text-[var(--tx2)]">
                          <div className="flex items-center justify-between">
                            <span>
                              套餐小计
                              {detailOrder.priceSnapshot?.dateFactorLabel
                                ? `（${detailOrder.priceSnapshot.dateFactorLabel}）`
                                : ''}
                            </span>
                            <span className="font-semibold text-[var(--tx)]">
                              ¥{settlement.dateAdjustedSubtotal.toLocaleString()}
                            </span>
                          </div>
                          {settlement.couponDiscount > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="truncate pr-2">
                                {isDemoOrder ? '优惠券优惠预览' : '优惠券抵扣'}
                                {settlement.couponTitle
                                  ? `（${settlement.couponTitle}）`
                                  : ''}
                              </span>
                              <span className="font-bold text-[var(--acc)] shrink-0">
                                -¥{settlement.couponDiscount.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {settlement.pointsDiscount > 0 && (
                            <div className="flex items-center justify-between">
                              <span>
                                {isDemoOrder ? '积分优惠预览' : '积分抵扣'}（{settlement.pointsUsed.toLocaleString()} 积分）
                              </span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                -¥{settlement.pointsDiscount.toLocaleString()}
                              </span>
                            </div>
                          )}
                          <div className="pt-1.5 border-t border-[var(--line2)] flex items-center justify-between text-xs font-extrabold text-[var(--tx)]">
                            <span>
                              {isDemoOrder
                                ? '演示估价'
                                : isPendingPay ? '待付金额' : '实付金额'}
                            </span>
                            <span className="text-sm">
                              ¥{settlement.finalPayable.toLocaleString()}
                            </span>
                          </div>
                          {settlement.pointsEarned > 0 && !isCancelled && !isDemoOrder && (
                            <div className="flex items-center justify-between text-[10.5px] text-emerald-700 dark:text-emerald-300">
                              <span>订单返赠积分</span>
                              <span className="font-bold">
                                +{settlement.pointsEarned} 积分
                              </span>
                            </div>
                          )}
                          {!isDemoOrder && detailOrder.invoiceRecord ? (
                            <div className="flex items-center justify-between text-[10.5px] text-[var(--tx2)]">
                              <span>电子发票</span>
                              <span className="font-bold">
                                {detailOrder.invoiceRecord.status === 'voided'
                                  ? '已随全额退款作废'
                                  : `已开具 · ${detailOrder.invoiceRecord.titleName}`}
                              </span>
                            </div>
                          ) : !isDemoOrder && invoiceInfo.eligible ? (
                            <div className="flex items-center justify-between text-[10.5px] text-[var(--tx3)]">
                              <span>电子发票</span>
                              <span>可开具 ¥{invoiceInfo.amount.toLocaleString()}</span>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* 出行人及联系信息 */}
                      {((detailOrder.travelers &&
                        detailOrder.travelers.length > 0) ||
                        detailOrder.contactPhone) && (
                        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-extrabold text-[var(--tx)]">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-[var(--pri)]" />
                              出行人信息
                            </span>
                            {detailOrder.contactPhone && (
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--tx2)] tabular-nums">
                                <Phone className="w-3 h-3 text-[var(--tx3)]" />
                                {detailOrder.contactPhone}
                              </span>
                            )}
                          </div>
                          {detailOrder.travelers &&
                            detailOrder.travelers.length > 0 && (
                              <div className="space-y-1.5">
                                {detailOrder.travelers.map((t) => (
                                  <div
                                    key={t.id}
                                    className="flex items-center justify-between text-[11px] text-[var(--tx2)] tabular-nums"
                                  >
                                    <span className="font-bold text-[var(--tx)]">
                                      {t.name}
                                    </span>
                                    <span className="text-[10.5px] text-[var(--tx3)]">
                                      {t.idType} {t.idMask}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                        </div>
                      )}

                      {/* 行程服务清单与核销凭证 */}
                      {detailOrder.steps.length > 0 && (
                        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[var(--tx)]">
                              {isDemoOrder ? '包含服务与演示凭证' : '包含服务与凭证'}（{verifiedCount}/
                              {detailOrder.steps.length}）
                            </span>
                            {!isCancelled && !isPendingPay && (
                              <span className="font-mono text-[10px] text-[var(--tx3)]">
                                {detailOrder.isDemoOrder ? '演示通行码样式 ' : '通行码 '}
                                {detailOrder.qrPassCode}
                              </span>
                            )}
                          </div>
                          <div className="space-y-2">
                            {detailOrder.steps.map((step) => {
                              const stepVoided =
                                isCancelled ||
                                step.voucherStatus === 'refunded';
                              const stepFrozen =
                                isRefunding || step.voucherStatus === 'frozen';
                              return (
                                <div
                                  key={step.id}
                                  className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--line2)] flex items-start justify-between gap-2"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[var(--tx3)] tabular-nums">
                                      <Clock className="w-3 h-3 shrink-0" />
                                      <span>
                                        {step.day} {step.time}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate">
                                        {step.merchant}
                                      </span>
                                    </div>
                                    <div className="text-xs font-bold text-[var(--tx)] truncate">
                                      {step.title}
                                    </div>
                                    <div className="text-[10.5px] text-[var(--tx3)] truncate">
                                      {step.location} · {isDemoOrder ? '演示券码' : '券码'}{' '}
                                      <span className="font-mono">
                                        {step.code}
                                      </span>
                                    </div>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-0.5 text-[10.5px] font-bold shrink-0 ${
                                      step.verified
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : stepVoided
                                        ? 'text-[var(--tx3)]'
                                        : stepFrozen
                                        ? 'text-rose-600 dark:text-rose-300'
                                        : 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                                    }`}
                                  >
                                    {step.verified ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                                        <span>{isDemoOrder ? '演示已核销' : '已核销'}</span>
                                      </>
                                    ) : stepVoided ? (
                                      <span>{isDemoOrder ? '演示凭证已作废' : '已作废'}</span>
                                    ) : stepFrozen ? (
                                      <span>{isDemoOrder ? '演示冻结中' : '冻结中'}</span>
                                    ) : (
                                      <span>{isDemoOrder ? '待演示核销' : '待核销'}</span>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 退款或评价摘录 */}
                      {detailOrder.refundRecord && (
                        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-rose-50/70 dark:bg-rose-950/30 p-3 space-y-1 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between font-extrabold text-rose-700 dark:text-rose-300">
                            <span>
                              {isDemoOrder ? '演示售后记录' : '退款单'} {detailOrder.refundRecord.refundId}
                            </span>
                            <span>
                              {isDemoOrder ? '模拟金额 ¥' : '预退 ¥'}
                              {detailOrder.refundRecord.estimatedRefundAmount.toLocaleString()}
                            </span>
                          </div>
                          <div className="text-[var(--tx2)]">
                            {isDemoOrder ? '演示原因：' : '原因：'}
                            {detailOrder.refundRecord.reason}
                          </div>
                        </div>
                      )}

                      {detailOrder.review && (
                        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-1 text-[11px]">
                          <div className="flex items-center gap-1.5 font-extrabold text-[var(--tx)]">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            <span>已评价 {detailOrder.review.rating}.0 分</span>
                          </div>
                          {detailOrder.review.comment && (
                            <p className="text-[var(--tx2)] leading-relaxed">
                              {detailOrder.review.comment}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 底部上下文动作区 */}
                    <div className="pt-3 mt-3 border-t border-[var(--line2)] flex flex-wrap items-center justify-end gap-2 shrink-0">
                      {isPendingPay && (
                        <>
                          {(onCancelOrder || onOpenRefundModal) && (
                            <button
                              type="button"
                              onClick={() => handleRequestCancelOrder(detailOrder)}
                              className="min-h-[42px] px-4 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] hover:border-rose-300 text-xs font-bold text-rose-600 dark:text-rose-300 cursor-pointer"
                            >
                              {isDemoOrder ? '结束本地演示' : '取消订单'}
                            </button>
                          )}
                          {onOpenPayModal && (
                            <button
                              type="button"
                              onClick={() => {
                                const target = detailOrder;
                                setDetailOrderId(null);
                                onOpenPayModal(target);
                              }}
                              className="min-h-[42px] px-4 py-2 rounded-full text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                              style={{ backgroundColor: 'var(--acc)' }}
                            >
                              <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>{isDemoOrder ? '继续演示流程' : '立即支付'}</span>
                            </button>
                          )}
                        </>
                      )}

                      {!isCancelled &&
                        !isPendingPay &&
                        !isRefunding &&
                        !isCompleted && (
                          <>
                            {(onCancelOrder || onOpenRefundModal) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRequestCancelOrder(detailOrder)
                                }
                                className="min-h-[42px] px-4 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] hover:border-rose-300 text-xs font-bold text-rose-600 dark:text-rose-300 cursor-pointer"
                              >
                                {isDemoOrder ? '结束本地演示' : '取消订单'}
                              </button>
                            )}
                            {onOpenQrModal && (
                              <button
                                type="button"
                                onClick={() => {
                                  const target = detailOrder;
                                  setDetailOrderId(null);
                                  onOpenQrModal(target);
                                }}
                                className="min-h-[42px] px-4 py-2 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5 shrink-0" />
                                <span>{isDemoOrder ? '查看演示码样式' : '出示核销码'}</span>
                              </button>
                            )}
                          </>
                        )}

                      {(isRefunding || isRefunded) && onOpenRefundModal && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = detailOrder;
                            setDetailOrderId(null);
                            onOpenRefundModal(target);
                          }}
                          className="min-h-[42px] px-4 py-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isDemoOrder
                              ? isRefunding ? '演示售后进度' : '查看演示记录'
                              : isRefunding ? '退款进度 / 撤回' : '退款明细'}
                          </span>
                        </button>
                      )}

                      {isCompleted && onOpenRefundModal && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = detailOrder;
                            setDetailOrderId(null);
                            onOpenRefundModal(target);
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx2)] cursor-pointer"
                        >
                          {isDemoOrder ? '售后演示' : '售后申诉'}
                        </button>
                      )}

                      {!isDemoOrder && onOpenInvoiceModal &&
                        (invoiceInfo.eligible || detailOrder.invoiceRecord) && (
                          <button
                            type="button"
                            onClick={() => {
                              const id = detailOrder.id;
                              setDetailOrderId(null);
                              onOpenInvoiceModal(id);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {detailOrder.invoiceRecord ? '查看发票' : '申请开票'}
                            </span>
                          </button>
                        )}

                      {isCompleted && !isDemoOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            const id = detailOrder.id;
                            setDetailOrderId(null);
                            if (onOpenReview) {
                              onOpenReview(id);
                            } else {
                              onGoToItinerary(id);
                            }
                          }}
                          className="min-h-[42px] px-4 py-2 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                          <span>{detailOrder.review ? '修改评价' : '去评价'}</span>
                        </button>
                      )}

                      {isCancelled && onDeleteOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = detailOrder;
                            setDetailOrderId(null);
                            setDeleteConfirmOrder(target);
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs font-bold text-rose-600 dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>删除订单</span>
                        </button>
                      )}

                      {isCancelled && matchedPkg && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailOrderId(null);
                            onSelectPackage(matchedPkg);
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer"
                        >
                          重新预订
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const id = detailOrder.id;
                          setDetailOrderId(null);
                          onGoToItinerary(id);
                        }}
                        className="min-h-[42px] px-4 py-2 rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isCancelled ? '行程记录' : '前往行程页'}</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </MotionSheet>
                );
              })()}

            {moreMenuOrder && (
              <MotionSheet
                key={`profile-more-menu-${moreMenuOrder.id}`}
                onClose={() => setMoreMenuOrder(null)}
                dataTheme={moreMenuOrder.theme}
                ariaLabel="更多订单操作"
                powerSavingMode={powerSavingMode}
                sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-6 space-y-3 shadow-2xl border-t border-[var(--line)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--tx3)] tabular-nums">
                      {moreMenuOrder.isDemoOrder
                        ? DEMO_ORDER_STAGE_LABELS[moreMenuOrder.status]
                        : ORDER_STATUS_LABELS[moreMenuOrder.status].zh} ·{' '}
                      {moreMenuOrder.id}
                    </div>
                    <h2 className="text-sm font-extrabold text-[var(--tx)] truncate mt-0.5">
                      {moreMenuOrder.packageTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMoreMenuOrder(null)}
                    aria-label="关闭菜单"
                    className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = moreMenuOrder.id;
                      setMoreMenuOrder(null);
                      setDetailOrderId(id);
                    }}
                    className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--pri)]/40 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                        <ClipboardList className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[var(--tx)]">
                          查看订单详情
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] truncate tabular-nums">
                          {moreMenuOrder.isDemoOrder
                            ? '演示估价、出行人、码样式与本地服务状态'
                            : '费用明细、出行人、凭证码与服务状态'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const id = moreMenuOrder.id;
                      setMoreMenuOrder(null);
                      setLifecycleOrderId(id);
                    }}
                    className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--pri)]/40 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                        <GitBranch className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[var(--tx)]">
                          订单生命周期
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] truncate tabular-nums">
                          {(() => {
                            const info = BookingOrderLifecycle.inspect(
                              moreMenuOrder,
                              Date.now(),
                              itineraryLocale
                            );
                            const stageLabel = moreMenuOrder.isDemoOrder
                              ? DEMO_ORDER_STAGE_LABELS[moreMenuOrder.status]
                              : info.stageTitleZh;
                            return `${stageLabel} · ${
                              info.deadline.hasDeadline
                                ? `${moreMenuOrder.isDemoOrder ? '演示时限' : info.deadline.labelZh} ${info.deadline.remainingTextZh}`
                                : info.deadline.remainingTextZh
                            }`;
                          })()}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const id = moreMenuOrder.id;
                      setMoreMenuOrder(null);
                      onGoToItinerary(id);
                    }}
                    className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--pri)]/40 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <span className="text-xs font-extrabold text-[var(--tx)]">
                      前往行程页查看记录
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                  </button>

                  {(onCancelOrder || onOpenRefundModal) &&
                    (moreMenuOrder.status === 'pending_payment' ||
                      (moreMenuOrder.status === 'active' &&
                        !isOrderCompleted(moreMenuOrder))) && (
                      <button
                        type="button"
                        onClick={() => handleRequestCancelOrder(moreMenuOrder)}
                        className="w-full p-3 rounded-2xl border border-rose-200 dark:border-rose-800/55 bg-rose-50/75 hover:bg-rose-100/75 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-rose-700 dark:text-rose-200">
                            {moreMenuOrder.isDemoOrder ? '结束本地演示' : '取消订单'}
                          </div>
                          <div className="text-[10.5px] text-rose-600/85 dark:text-rose-300/80 truncate">
                            {moreMenuOrder.isDemoOrder
                              ? moreMenuOrder.status === 'pending_payment'
                                ? '结束本地演示订单，不会发生真实扣款或占用库存'
                                : '发起本地售后演示，不会产生实际退款'
                              : moreMenuOrder.status === 'pending_payment'
                              ? '取消待支付订单，退回锁定的优惠券与积分'
                              : '申请退订并按未核销分项核算退款金额'}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
                      </button>
                    )}

                  {onOpenRefundModal &&
                    isOrderCompleted(moreMenuOrder) &&
                    moreMenuOrder.status !== 'cancelled' &&
                    moreMenuOrder.status !== 'refunded' && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = moreMenuOrder;
                          setMoreMenuOrder(null);
                          onOpenRefundModal(target);
                        }}
                        className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-rose-300 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)]">
                            {moreMenuOrder.isDemoOrder ? '售后流程演示' : '售后申诉'}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate">
                            {moreMenuOrder.isDemoOrder
                              ? '查看本地模拟状态，不会联系商家或产生退款'
                              : '如遇服务质量争议可发起分项仲裁申诉'}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                      </button>
                    )}

                  {onDeleteOrder &&
                    (moreMenuOrder.status === 'cancelled' ||
                      moreMenuOrder.status === 'refunded') && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = moreMenuOrder;
                        setMoreMenuOrder(null);
                        setDeleteConfirmOrder(target);
                      }}
                      className="w-full p-3 rounded-2xl border border-rose-200 dark:border-rose-800/55 bg-rose-50/85 hover:bg-rose-100/80 dark:bg-rose-950/35 dark:hover:bg-rose-950/55 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-rose-700 dark:text-rose-200">
                            {moreMenuOrder.isDemoOrder ? '删除演示记录' : '删除订单'}
                          </div>
                          <div className="text-[10.5px] text-rose-600/85 dark:text-rose-300/80 truncate">
                            {moreMenuOrder.isDemoOrder
                              ? '清除本地演示记录与预览凭证'
                              : '清除已作废的订单记录与陈旧凭证'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
                    </button>
                  )}
                </div>
              </MotionSheet>
            )}

            {lifecycleOrder && (
              <OrderLifecycleModal
                order={lifecycleOrder}
                locale={itineraryLocale}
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

            {pendingCancelConfirmOrder && (
              <MotionDialog
                key={`profile-cancel-pending-${pendingCancelConfirmOrder.id}`}
                onClose={() => setPendingCancelConfirmOrder(null)}
                dataTheme={pendingCancelConfirmOrder.theme}
                ariaLabel="确认取消待支付订单"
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
                    className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/55 border border-amber-200/90 dark:border-amber-800/60 flex items-center justify-center text-amber-600 dark:text-amber-300 shadow-xs"
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </motion.span>
                  <div className="space-y-1">
                    <h2 className="text-[15px] font-extrabold text-[var(--tx)] tracking-tight">
                      {pendingCancelConfirmOrder.isDemoOrder
                        ? '确认结束该本地演示订单？'
                        : '确认取消该待支付订单？'}
                    </h2>
                    <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                      {pendingCancelConfirmOrder.isDemoOrder
                        ? `结束「${pendingCancelConfirmOrder.packageTitle}」演示；此流程未实际扣款、锁库存或占用权益。`
                        : `取消「${pendingCancelConfirmOrder.packageTitle}」后，本次锁定的优惠券与积分权益将立即原路退回。`}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line2)] px-3 py-2 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                  <span className="text-[var(--tx3)] truncate">
                    {pendingCancelConfirmOrder.checkInDate} ·{' '}
                    {pendingCancelConfirmOrder.id}
                  </span>
                  <span className="font-extrabold text-[var(--tx)] shrink-0">
                    {pendingCancelConfirmOrder.isDemoOrder ? '演示 ¥' : '¥'}
                    {pendingCancelConfirmOrder.totalPrice.toLocaleString()}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                    onClick={() => setPendingCancelConfirmOrder(null)}
                    className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer transition-colors hover:bg-[var(--line2)]/40"
                  >
                    继续保留
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                    onClick={() => {
                      const id = pendingCancelConfirmOrder.id;
                      setPendingCancelConfirmOrder(null);
                      onCancelOrder?.(id);
                    }}
                    className="min-h-[44px] py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors"
                  >
                    确认取消
                  </motion.button>
                </div>
              </MotionDialog>
            )}

            {deleteConfirmOrder && (
              <MotionDialog
                key={`profile-delete-confirm-${deleteConfirmOrder.id}`}
                onClose={() => setDeleteConfirmOrder(null)}
                dataTheme={deleteConfirmOrder.theme}
                ariaLabel="确认删除订单"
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
                      {deleteConfirmOrder.isDemoOrder ? '确认删除该演示记录？' : '确认删除该作废订单？'}
                    </h2>
                    <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                      {deleteConfirmOrder.isDemoOrder
                        ? `将从本地订单记录中永久移除「${deleteConfirmOrder.packageTitle}」及演示凭证样式，删除后无法恢复。`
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
                      ? '演示已结束'
                      : deleteConfirmOrder.status === 'refunded' ? '已退款' : '已取消'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                    onClick={() => setDeleteConfirmOrder(null)}
                    className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer transition-colors hover:bg-[var(--line2)]/40"
                  >
                    再想想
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
                    <span>确认删除</span>
                  </motion.button>
                </div>
              </MotionDialog>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
