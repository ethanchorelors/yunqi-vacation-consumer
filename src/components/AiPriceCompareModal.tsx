import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Scale,
  Sparkles,
  TrendingDown,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PackageItem } from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { triggerHapticFeedback } from '../utils/haptics';
import {
  get14DayPackageSchedule,
  getPackageDatePrice,
  getPackageMarketBenchmark,
} from '../utils/priceEngine';

interface PriceCurvePoint {
  tierLabel: string;
  windowTag: string;
  dateOffsetDays: number;
  price: number;
  marketAvgPrice: number;
  valueScore: number;
  isDip: boolean;
  strategyTitle: string;
  strategyDetail: string;
}

interface AiPriceCompareResponse {
  packageId: string;
  marketBenchmarkPrice: number;
  currentPrice: number;
  valueScore: number;
  valueRatioPct: number;
  valueVerdict: string;
  habitMatchSummary: string;
  bestDipSummary: string;
  priceCurvePoints: PriceCurvePoint[];
}

interface AiPriceCompareModalProps {
  pkg: PackageItem | null;
  bookings: BookingOrder[];
  savedPackageIds: string[];
  browsingHistory: BrowsingHistoryEntry[];
  isOnline: boolean;
  onClose: () => void;
  onBookWithStrategy: (pkg: PackageItem, preferredDateYmd?: string) => void;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function addDaysToYmd(offsetDays: number): { ymd: string; display: string } {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + Math.max(1, offsetDays)
  );
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return {
    ymd: `${yyyy}-${mm}-${dd}`,
    display: `${target.getMonth() + 1}月${target.getDate()}日（${WEEKDAY_LABELS[target.getDay()]}）`,
  };
}

export const AiPriceCompareModal: React.FC<AiPriceCompareModalProps> = ({
  pkg,
  bookings,
  savedPackageIds,
  browsingHistory,
  isOnline,
  onClose,
  onBookWithStrategy,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AiPriceCompareResponse | null>(null);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(0);
  const [displayMode, setDisplayMode] = useState<'chart' | 'table'>('chart');
  const [strategyDrawerExpanded, setStrategyDrawerExpanded] = useState(true);

  const userHabitsPayload = useMemo(() => {
    const validOrders = bookings.filter(
      (b) => b.status === 'active' || b.status === 'completed'
    );
    const avgOrderPrice =
      validOrders.length > 0
        ? Math.round(
            validOrders.reduce((sum, b) => sum + b.totalPrice, 0) /
              validOrders.length
          )
        : undefined;
    const weekdayCount = validOrders.filter((b) => {
      const d = new Date(b.checkInDate);
      if (Number.isNaN(d.getTime())) return false;
      const wd = d.getDay();
      return wd >= 1 && wd <= 4;
    }).length;
    const weekdayRatio =
      validOrders.length > 0 ? weekdayCount / validOrders.length : 0.6;
    const recentDestinations = Array.from(
      new Set(
        browsingHistory
          .map((h) => h.destination)
          .filter((d): d is string => Boolean(d))
      )
    ).slice(0, 4);

    return {
      avgOrderPrice,
      bookedCount: validOrders.length,
      weekdayRatio,
      recentDestinations,
      savedCount: savedPackageIds.length,
    };
  }, [bookings, browsingHistory, savedPackageIds.length]);

  const fetchComparison = useCallback(
    async (target: PackageItem, signal?: AbortSignal) => {
      if (!isOnline) {
        setError('当前处于离线模式，请联网后再次使用 AI 比价分析。');
        setReport(null);
        return;
      }

      setLoading(true);
      setError(null);
      setReport(null);

      const peerPackages = PACKAGES.filter(
        (p) =>
          p.id !== target.id &&
          (p.destination === target.destination ||
            p.theme === target.theme ||
            p.duration === target.duration)
      )
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          title: p.title,
          destination: p.destination,
          theme: p.theme,
          duration: p.duration,
          price: p.price,
          originalPrice: p.originalPrice,
          rating: p.rating,
          serviceCount: p.serviceCount,
        }));

      try {
        const res = await fetch('/api/discover/ai-price-compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            targetPkg: {
              id: target.id,
              title: target.title,
              destination: target.destination,
              theme: target.theme,
              duration: target.duration,
              price: target.price,
              originalPrice: target.originalPrice,
              rating: target.rating,
              soldCount: target.soldCount,
              serviceCount: target.serviceCount,
              highlights: target.highlights,
            },
            peerPackages,
            userHabits: userHabitsPayload,
          }),
        });

        const data = (await res.json()) as AiPriceCompareResponse & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data?.error || `比价服务暂不可用（HTTP ${res.status}）`);
        }

        const schedule = get14DayPackageSchedule(target);
        const engineMarketBenchmark = getPackageMarketBenchmark(target);
        const rawPts = Array.isArray(data.priceCurvePoints)
          ? data.priceCurvePoints
          : [];
        const syncedPts: PriceCurvePoint[] = rawPts.map((pt, idx) => {
          const offset = Math.max(1, pt.dateOffsetDays || idx + 2);
          const dateObj = new Date();
          dateObj.setDate(dateObj.getDate() + offset);
          const ymd = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
          const unifiedPrice =
            schedule.find((s) => s.dateYmd === ymd)?.estimatedPrice ??
            getPackageDatePrice(target, ymd);
          return {
            ...pt,
            price: idx === 2 ? target.price : unifiedPrice,
            marketAvgPrice: engineMarketBenchmark,
          };
        });
        const bestSavingsPct = Math.max(
          0,
          Math.round(
            ((engineMarketBenchmark - target.price) /
              Math.max(1, engineMarketBenchmark)) *
              100
          )
        );
        const firstDipIdx = syncedPts.findIndex((p) => p.isDip);
        setReport({
          ...data,
          currentPrice: target.price,
          marketBenchmarkPrice: engineMarketBenchmark,
          valueRatioPct: bestSavingsPct,
          priceCurvePoints: syncedPts,
        });
        setSelectedPointIdx(firstDipIdx >= 0 ? firstDipIdx : 0);
        setStrategyDrawerExpanded(true);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        // 统一价格引擎兜底曲线，确保比价入口与 14 日日历口径零偏差
        const schedule = get14DayPackageSchedule(target);
        const engineMarketBenchmark = getPackageMarketBenchmark(target);
        const sortedByPrice = schedule
          .slice()
          .sort((a, b) => a.estimatedPrice - b.estimatedPrice);
        const bestDip = sortedByPrice[0] ?? schedule[0];
        const peakSlot = sortedByPrice[sortedByPrice.length - 1] ?? schedule[schedule.length - 1];
        const flatSlot =
          schedule.find((s) => !s.isDip && !s.isPeak) ?? schedule[3] ?? schedule[0];

        const calcDayOffset = (ymd: string) => {
          const [y, m, d] = ymd.split('-').map(Number);
          const diff = Math.round(
            (new Date(y, m - 1, d).getTime() - new Date().setHours(0, 0, 0, 0)) /
              86400000
          );
          return Math.max(1, diff);
        };

        const fallbackPts: PriceCurvePoint[] = [
          {
            tierLabel: '最佳洼地日',
            windowTag: `${bestDip.shortDate} ${bestDip.weekdayLabel}`,
            dateOffsetDays: calcDayOffset(bestDip.dateYmd),
            price: bestDip.estimatedPrice,
            marketAvgPrice: engineMarketBenchmark,
            valueScore: 95,
            isDip: true,
            strategyTitle: `锁定 ${bestDip.shortDate} 周中价差`,
            strategyDetail: `统一价格引擎监测该周中档期享约${Math.round(bestDip.multiplier * 100)}折，比市场基准立省 ¥${(engineMarketBenchmark - bestDip.estimatedPrice).toLocaleString()}。`,
          },
          {
            tierLabel: '平峰错峰档',
            windowTag: `${flatSlot.shortDate} ${flatSlot.weekdayLabel}`,
            dateOffsetDays: calcDayOffset(flatSlot.dateYmd),
            price: flatSlot.estimatedPrice,
            marketAvgPrice: engineMarketBenchmark,
            valueScore: 86,
            isDip: false,
            strategyTitle: '兼顾行程弹性的平峰优选',
            strategyDetail: '非周五周六入住人流更轻，含餐食与管家核心权益无缩水。',
          },
          {
            tierLabel: '当前标价',
            windowTag: '基准双人档',
            dateOffsetDays: 5,
            price: target.price,
            marketAvgPrice: engineMarketBenchmark,
            valueScore: 82,
            isDip: false,
            strategyTitle: '一价全包打包直降',
            strategyDetail: '可叠加账户优惠券与会员积分抵扣，最终实付价以收银台快照为准。',
          },
          {
            tierLabel: '周末旺季',
            windowTag: `${peakSlot.shortDate} ${peakSlot.weekdayLabel}`,
            dateOffsetDays: calcDayOffset(peakSlot.dateYmd),
            price: peakSlot.estimatedPrice,
            marketAvgPrice: engineMarketBenchmark,
            valueScore: 71,
            isDip: false,
            strategyTitle: '周五/六高峰溢价档',
            strategyDetail: '适合假期受限人群，若可调休提前 1-2 天出发可立即节省百元以上。',
          },
          {
            tierLabel: '同级市场均价',
            windowTag: '单买与门市参考',
            dateOffsetDays: 7,
            price: engineMarketBenchmark,
            marketAvgPrice: engineMarketBenchmark,
            valueScore: 60,
            isDip: false,
            strategyTitle: '单项拆分采购参考线',
            strategyDetail: '住宿与门票/餐食分开下单总成本显著高于全包套餐。',
          },
        ];
        const ratioPct = Math.max(
          0,
          Math.round(
            ((engineMarketBenchmark - target.price) /
              Math.max(1, engineMarketBenchmark)) *
              100
          )
        );
        setReport({
          packageId: target.id,
          marketBenchmarkPrice: engineMarketBenchmark,
          currentPrice: target.price,
          valueScore: 88,
          valueRatioPct: ratioPct,
          valueVerdict: `已按统一价格引擎校准：${bestDip.shortDate}为近期最低洼地 ¥${bestDip.estimatedPrice.toLocaleString()}`,
          habitMatchSummary: `结合您的 ${userHabitsPayload.bookedCount} 笔历史订单与周中偏好，建议优先锁定低峰期并叠加优惠券。`,
          bestDipSummary: `${bestDip.shortDate}（${bestDip.weekdayLabel}）入手比市场基准省 ¥${bestDip.savingsAmount.toLocaleString()}`,
          priceCurvePoints: fallbackPts,
        });
        setError(null);
        setSelectedPointIdx(0);
        setStrategyDrawerExpanded(true);
      } finally {
        setLoading(false);
      }
    },
    [isOnline, userHabitsPayload]
  );

  useEffect(() => {
    if (!pkg) return;
    const controller = new AbortController();
    void fetchComparison(pkg, controller.signal);
    return () => controller.abort();
  }, [pkg, fetchComparison]);

  useEffect(() => {
    if (!pkg) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pkg, onClose]);

  if (typeof document === 'undefined') return null;

  const points = report?.priceCurvePoints ?? [];
  const activePoint = points[selectedPointIdx] ?? points[0] ?? null;
  const activeDateInfo = activePoint
    ? addDaysToYmd(activePoint.dateOffsetDays)
    : null;

  return createPortal(
    <AnimatePresence>
      {pkg && (
        <motion.div
          key="ai-price-compare-backdrop"
          data-theme={pkg.theme}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label={`${pkg.title} AI 比价助手`}
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* 顶部弹窗标题栏 */}
            <header className="px-4 pt-3.5 pb-3 border-b border-[var(--line2)] flex items-center justify-between gap-2 shrink-0 bg-[var(--pri-xl)]/55">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                  <Scale className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                  <span>AI 比价助手 · 市场基准与洼地洞察</span>
                </div>
                <h2 className="mt-0.5 text-sm font-extrabold text-[var(--tx)] truncate">
                  {pkg.destination} · {pkg.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭 AI 比价助手"
                className="w-9 h-9 rounded-full bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {/* 内容滚动区 */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
              {loading ? (
                <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--pri-d)] dark:text-[var(--pri)]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      Gemini 正在分析{pkg.destination}同品质基准价...
                    </div>
                    <p className="text-[11px] text-[var(--tx3)] max-w-[260px]">
                      正在对照同主题同天数套餐行情与您的预订习惯，生成性价比区间与洼地策略
                    </p>
                  </div>
                </div>
              ) : error ? (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 p-4 space-y-2.5 text-center">
                  <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
                  <div className="text-xs font-bold text-rose-700 dark:text-rose-200 leading-relaxed">
                    {error}
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchComparison(pkg)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer min-h-[40px]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>重新分析比价</span>
                  </button>
                </div>
              ) : report ? (
                <>
                  {/* 1. 核心比价基准概览 */}
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-[var(--card)] border border-[var(--line2)] p-2">
                        <div className="text-[10px] font-semibold text-[var(--tx3)]">
                          当前套餐价
                        </div>
                        <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[var(--acc)]">
                          ¥{report.currentPrice.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--card)] border border-[var(--line2)] p-2">
                        <div className="text-[10px] font-semibold text-[var(--tx3)]">
                          同级市场基准
                        </div>
                        <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[var(--tx)] line-through decoration-[var(--tx3)]/70">
                          ¥{report.marketBenchmarkPrice.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-2">
                        <div className="text-[10px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
                          性价比评分
                        </div>
                        <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[var(--pri-d)] dark:text-[var(--pri)]">
                          {report.valueScore}分 · 省{report.valueRatioPct}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-1.5 text-[11px] font-bold text-[var(--tx)] leading-snug">
                      <TrendingDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{report.valueVerdict}</span>
                    </div>
                  </div>

                  {/* 2. 用户预订习惯契合洞察 */}
                  <div className="rounded-2xl bg-[var(--pri-xl)]/65 border border-[var(--pri)]/20 px-3 py-2.5 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                        结合您的预订习惯分析
                      </div>
                      <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                        {report.habitMatchSummary}
                      </p>
                    </div>
                  </div>

                  {/* 3. 性价比区间视图切换（折线图 / 价格梯队表） */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--tx)]">
                        性价比区间对比（点击节点看策略）
                      </span>
                      <div
                        role="tablist"
                        aria-label="比价展示形式"
                        className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg)] border border-[var(--line)]"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={displayMode === 'chart'}
                          onClick={() => setDisplayMode('chart')}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                            displayMode === 'chart'
                              ? 'bg-[var(--pri-d)] text-white'
                              : 'text-[var(--tx2)]'
                          }`}
                        >
                          折线图
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={displayMode === 'table'}
                          onClick={() => setDisplayMode('table')}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                            displayMode === 'table'
                              ? 'bg-[var(--pri-d)] text-white'
                              : 'text-[var(--tx2)]'
                          }`}
                        >
                          价格梯队表
                        </button>
                      </div>
                    </div>

                    {displayMode === 'chart' && points.length > 0 && (
                      <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-2.5 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-[var(--tx3)] px-1">
                          <span>虚线：同级市场基准 ¥{report.marketBenchmarkPrice.toLocaleString()}</span>
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            绿色圆点为价格洼地
                          </span>
                        </div>
                        <div className="w-full h-[176px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                              data={points}
                              margin={{ top: 10, right: 12, left: -12, bottom: 2 }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="var(--line)"
                                vertical={false}
                              />
                              <XAxis
                                dataKey="tierLabel"
                                tick={{ fontSize: 10, fill: 'var(--tx2)' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                tick={{ fontSize: 10, fill: 'var(--tx3)' }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(v) => `¥${v}`}
                                domain={['auto', 'auto']}
                              />
                              <Tooltip
                                contentStyle={{
                                  borderRadius: 12,
                                  border: '1px solid var(--line)',
                                  backgroundColor: 'var(--card)',
                                  color: 'var(--tx)',
                                  fontSize: 11,
                                }}
                                formatter={(val, name) => [
                                  `¥${Number(val ?? 0).toLocaleString()}`,
                                  String(name ?? ''),
                                ]}
                              />
                              <ReferenceLine
                                y={report.marketBenchmarkPrice}
                                stroke="var(--acc)"
                                strokeDasharray="4 4"
                                strokeWidth={1.5}
                              />
                              <Line
                                type="monotone"
                                dataKey="price"
                                name="梯队实付价"
                                stroke="var(--pri-d)"
                                strokeWidth={2.5}
                                dot={(dotProps) => {
                                  const { cx, cy, index, payload } = dotProps;
                                  if (
                                    typeof cx !== 'number' ||
                                    typeof cy !== 'number'
                                  ) {
                                    return <g key={`empty-${index}`} />;
                                  }
                                  const isSelected = index === selectedPointIdx;
                                  const pt = payload as PriceCurvePoint | undefined;
                                  const fillColor = pt?.isDip
                                    ? '#10b981'
                                    : 'var(--pri-d)';
                                  return (
                                    <g
                                      key={`dot-${index}`}
                                      onClick={() => {
                                        triggerHapticFeedback('tap');
                                        setSelectedPointIdx(index);
                                        setStrategyDrawerExpanded(true);
                                      }}
                                      style={{ cursor: 'pointer' }}
                                    >
                                      {isSelected && (
                                        <circle
                                          cx={cx}
                                          cy={cy}
                                          r={9}
                                          fill={fillColor}
                                          fillOpacity={0.22}
                                        />
                                      )}
                                      <circle
                                        cx={cx}
                                        cy={cy}
                                        r={isSelected ? 5.5 : 4}
                                        fill={fillColor}
                                        stroke="#ffffff"
                                        strokeWidth={1.5}
                                      />
                                    </g>
                                  );
                                }}
                                activeDot={{ r: 6, strokeWidth: 2 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>

                        {/* 快捷梯队节点点击条（确保触控精确点击） */}
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
                        >
                          {points.map((pt, idx) => {
                            const selected = idx === selectedPointIdx;
                            return (
                              <button
                                key={`${pt.tierLabel}-${idx}`}
                                type="button"
                                onClick={() => {
                                  triggerHapticFeedback('tap');
                                  setSelectedPointIdx(idx);
                                  setStrategyDrawerExpanded(true);
                                }}
                                className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] inline-flex items-center gap-1 tabular-nums ${
                                  selected
                                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                                    : pt.isDip
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/70'
                                    : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)]'
                                }`}
                              >
                                <span>{pt.tierLabel}</span>
                                <span>¥{pt.price.toLocaleString()}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 价格梯队表（在梯队表视图展示完整表，或在图表下方也可切换查看） */}
                    {displayMode === 'table' && points.length > 0 && (
                      <div className="rounded-2xl border border-[var(--line)] overflow-hidden bg-[var(--card)]">
                        <div className="grid grid-cols-12 px-3 py-2 bg-[var(--bg)] border-b border-[var(--line2)] text-[10px] font-extrabold text-[var(--tx3)]">
                          <span className="col-span-4">价格梯队</span>
                          <span className="col-span-3 text-right">估算实付</span>
                          <span className="col-span-3 text-right">省市场价</span>
                          <span className="col-span-2 text-right">策略</span>
                        </div>
                        <div className="divide-y divide-[var(--line2)]">
                          {points.map((pt, idx) => {
                            const selected = idx === selectedPointIdx;
                            const diff = report.marketBenchmarkPrice - pt.price;
                            return (
                              <button
                                key={`row-${pt.tierLabel}-${idx}`}
                                type="button"
                                onClick={() => {
                                  triggerHapticFeedback('tap');
                                  setSelectedPointIdx(idx);
                                  setStrategyDrawerExpanded(true);
                                }}
                                className={`w-full grid grid-cols-12 items-center px-3 py-2.5 text-left transition-colors cursor-pointer min-h-[44px] ${
                                  selected
                                    ? 'bg-[var(--pri-xl)]'
                                    : 'hover:bg-[var(--bg)]'
                                }`}
                              >
                                <div className="col-span-4 min-w-0 pr-1">
                                  <div className="flex items-center gap-1">
                                    <span className="text-[11px] font-extrabold text-[var(--tx)] truncate">
                                      {pt.tierLabel}
                                    </span>
                                    {pt.isDip && (
                                      <span className="px-1 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[9px] font-extrabold shrink-0">
                                        洼地
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[9.5px] text-[var(--tx3)] truncate">
                                    {pt.windowTag}
                                  </div>
                                </div>
                                <div className="col-span-3 text-right text-xs font-extrabold tabular-nums text-[var(--tx)]">
                                  ¥{pt.price.toLocaleString()}
                                </div>
                                <div
                                  className={`col-span-3 text-right text-[11px] font-bold tabular-nums ${
                                    diff > 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-[var(--tx3)]'
                                  }`}
                                >
                                  {diff > 0 ? `-¥${diff.toLocaleString()}` : '持平'}
                                </div>
                                <div className="col-span-2 text-right text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                                  {selected ? '查看中' : '查看'}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. 价格洼地预订策略详情卡（点击节点或梯队表行可即时展开/切换） */}
                  {activePoint && (
                    <div className="rounded-2xl border border-[var(--acc)]/35 bg-[var(--acc-l)]/55 p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStrategyDrawerExpanded((prev) => !prev)
                        }
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold text-[var(--acc)]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {activePoint.isDip ? '推荐价格洼地预订策略' : '当前档位预订策略'} ·{' '}
                              {activePoint.tierLabel}
                            </span>
                          </div>
                          <h3 className="mt-0.5 text-xs font-extrabold text-[var(--tx)]">
                            {activePoint.strategyTitle}
                          </h3>
                        </div>
                        <span className="text-[11px] font-extrabold tabular-nums text-[var(--acc)] shrink-0">
                          ¥{activePoint.price.toLocaleString()}
                        </span>
                      </button>

                      {strategyDrawerExpanded && (
                        <div className="space-y-2 pt-1 border-t border-[var(--acc)]/20">
                          <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                            {activePoint.strategyDetail}
                          </p>
                          {activeDateInfo && (
                            <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[var(--tx)] bg-[var(--card)]/90 rounded-xl px-2.5 py-2 border border-[var(--line2)]">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
                                <span>建议锁定入住：{activeDateInfo.display}</span>
                              </span>
                              <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                                性价比 {activePoint.valueScore} 分
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* 底部 CTA 操作栏 */}
            <footer className="px-4 py-3 border-t border-[var(--line2)] bg-[var(--card)] flex items-center justify-between gap-2.5 shrink-0">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-[var(--tx3)]">
                  {THEME_LIBRARY[pkg.theme].name}主题 · {pkg.duration}
                </div>
                <div className="text-sm font-extrabold tabular-nums text-[var(--acc)]">
                  {activePoint
                    ? `洼地参考 ¥${activePoint.price.toLocaleString()}`
                    : `¥${pkg.price.toLocaleString()}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('verify');
                  onBookWithStrategy(pkg, activeDateInfo?.ymd);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-extrabold text-white shadow-sm active:scale-95 transition-transform cursor-pointer min-h-[44px]"
                style={{ backgroundColor: 'var(--acc)' }}
              >
                <span>按此策略去预订</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
