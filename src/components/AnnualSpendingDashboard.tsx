import React, { useMemo, useState } from 'react';
import { arc, pie, PieArcDatum, scaleLinear } from 'd3';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  PieChart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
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
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, ThemeKey } from '../types/resort';

interface AnnualSpendingDashboardProps {
  bookings: BookingOrder[];
  onJumpToItinerary?: () => void;
}

interface ThemeSpendItem {
  theme: ThemeKey;
  label: string;
  swatch: string;
  currentAmount: number;
  prevAmount: number;
  orderCount: number;
  sharePct: number;
  yoyPct: number | null; // null when prevAmount === 0
  deltaAmount: number;
}

const THEME_DISPLAY_NAMES: Record<ThemeKey, string> = {
  ocean: '海岛 · 海洋',
  forest: '山林 · 竹海',
  city: '城市 · 漫游',
  heritage: '古镇 · 非遗',
  grassland: '草原 · 牧场',
  snow: '雪域 · 温泉',
  desert: '沙海 · 绿洲',
  blossom: '花涧 · 春坞',
  autumn: '金秋 · 秘境',
};

// 上年度（2025）各主题历史消费基准，用于同比年度增长趋势对照
const PREV_YEAR_THEME_BASELINE: Partial<Record<ThemeKey, number>> = {
  ocean: 1280,
  forest: 1640,
  city: 1720,
};

interface OrderHealthPoint {
  orderId: string;
  shortLabel: string;
  destination: string;
  packageTitle: string;
  checkInDate: string;
  score: number;
  isAnomaly: boolean;
  overdueCount: number;
  unverifiedCount: number;
  tightGapCount: number;
  advice: string;
}

function parseStepDayOffset(dayStr: string): number {
  const m = /Day\s*(\d+)/i.exec(dayStr) || /第\s*(\d+)\s*天/.exec(dayStr);
  return m ? Math.max(0, Number(m[1]) - 1) : 0;
}

function parseTimeMinutes(timeStr: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function evaluateOrderHealthPoint(order: BookingOrder, now: Date): OrderHealthPoint {
  const steps = order.steps;
  if (steps.length === 0) {
    return {
      orderId: order.id,
      shortLabel: order.destination,
      destination: order.destination,
      packageTitle: order.packageTitle,
      checkInDate: order.checkInDate,
      score: 76,
      isAnomaly: false,
      overdueCount: 0,
      unverifiedCount: 0,
      tightGapCount: 0,
      advice: '暂无日程节点，可在行程页补充核销计划。',
    };
  }

  const baseParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(order.checkInDate);
  const baseDate = baseParts
    ? new Date(Number(baseParts[1]), Number(baseParts[2]) - 1, Number(baseParts[3]))
    : now;

  let overdueCount = 0;
  let unverifiedCount = 0;
  let tightGapCount = 0;
  const dayMinutesMap = new Map<number, number[]>();

  steps.forEach((step) => {
    const dayOffset = parseStepDayOffset(step.day);
    const mins = parseTimeMinutes(step.time);
    if (!step.verified) {
      unverifiedCount += 1;
      const stepDate = new Date(baseDate.getTime());
      stepDate.setDate(stepDate.getDate() + dayOffset);
      if (mins !== null) {
        stepDate.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
      } else {
        stepDate.setHours(20, 0, 0, 0);
      }
      if (stepDate.getTime() < now.getTime()) {
        overdueCount += 1;
      }
    }
    if (mins !== null) {
      const arr = dayMinutesMap.get(dayOffset) ?? [];
      arr.push(mins);
      dayMinutesMap.set(dayOffset, arr);
    }
  });

  dayMinutesMap.forEach((list) => {
    const sorted = list.slice().sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - sorted[i - 1] < 90) {
        tightGapCount += 1;
      }
    }
  });

  const verifiedRatio = (steps.length - unverifiedCount) / steps.length;
  let score = Math.round(
    74 + verifiedRatio * 24 - overdueCount * 16 - tightGapCount * 9
  );
  score = Math.max(24, Math.min(99, score));
  const isAnomaly = score < 60;

  let advice = '行程节奏舒缓、核销推进顺畅，可安心按计划出行。';
  if (isAnomaly) {
    if (overdueCount > 0) {
      advice = `存在 ${overdueCount} 项已过时未核销节点，建议前往行程页微调时段或启用「AI 行程智能重组」。`;
    } else if (tightGapCount > 0) {
      advice = `单日存在 ${tightGapCount} 处接驳间隔过紧（<90分钟），建议拉宽节点间隔提升体验健康度。`;
    } else {
      advice = `当前尚有 ${unverifiedCount} 项待核销节点，建议提前确认入园/接驳时段。`;
    }
  }

  return {
    orderId: order.id,
    shortLabel: `${order.destination}·${order.checkInDate.slice(5, 7)}/${order.checkInDate.slice(8, 10)}`,
    destination: order.destination,
    packageTitle: order.packageTitle,
    checkInDate: order.checkInDate,
    score,
    isAnomaly,
    overdueCount,
    unverifiedCount,
    tightGapCount,
    advice,
  };
}

export const AnnualSpendingDashboard: React.FC<
  AnnualSpendingDashboardProps
> = ({ bookings, onJumpToItinerary }) => {
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey | null>(null);
  const [selectedHealthOrderId, setSelectedHealthOrderId] = useState<string | null>(
    null
  );

  const nonCancelled = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const analytics = useMemo(() => {
    const currentByTheme = new Map<
      ThemeKey,
      { amount: number; count: number }
    >();

    nonCancelled.forEach((order) => {
      const prev = currentByTheme.get(order.theme) ?? { amount: 0, count: 0 };
      currentByTheme.set(order.theme, {
        amount: prev.amount + order.totalPrice,
        count: prev.count + 1,
      });
    });

    const totalCurrent = Array.from(currentByTheme.values()).reduce(
      (sum, item) => sum + item.amount,
      0
    );

    const allThemes = new Set<ThemeKey>([
      ...Array.from(currentByTheme.keys()),
      ...(Object.keys(PREV_YEAR_THEME_BASELINE) as ThemeKey[]),
    ]);

    const items: ThemeSpendItem[] = Array.from(allThemes)
      .map((theme) => {
        const curr = currentByTheme.get(theme) ?? { amount: 0, count: 0 };
        const prevAmount = PREV_YEAR_THEME_BASELINE[theme] ?? 0;
        const deltaAmount = curr.amount - prevAmount;
        const yoyPct =
          prevAmount > 0
            ? Number((((curr.amount - prevAmount) / prevAmount) * 100).toFixed(1))
            : null;
        const sharePct =
          totalCurrent > 0
            ? Number(((curr.amount / totalCurrent) * 100).toFixed(1))
            : 0;

        return {
          theme,
          label: THEME_DISPLAY_NAMES[theme] ?? THEME_LIBRARY[theme].name,
          swatch: THEME_LIBRARY[theme].swatch,
          currentAmount: curr.amount,
          prevAmount,
          orderCount: curr.count,
          sharePct,
          yoyPct,
          deltaAmount,
        };
      })
      .filter((item) => item.currentAmount > 0 || item.prevAmount > 0)
      .sort((a, b) => b.currentAmount - a.currentAmount || b.prevAmount - a.prevAmount);

    const totalPrev = items.reduce((sum, item) => sum + item.prevAmount, 0);
    const totalDelta = totalCurrent - totalPrev;
    const totalYoyPct =
      totalPrev > 0
        ? Number((((totalCurrent - totalPrev) / totalPrev) * 100).toFixed(1))
        : 0;

    return {
      items,
      donutSlices: items.filter((item) => item.currentAmount > 0),
      totalCurrent,
      totalPrev,
      totalDelta,
      totalYoyPct,
    };
  }, [nonCancelled]);

  const activeSlice = useMemo(
    () =>
      analytics.donutSlices.find((item) => item.theme === selectedTheme) ?? null,
    [analytics.donutSlices, selectedTheme]
  );

  // 使用 d3.pie 与 d3.arc 生成环形图几何路径
  const donutSize = 180;
  const donutRadius = donutSize / 2;
  const innerR = 52;
  const outerR = 80;

  const pieArcs = useMemo(() => {
    if (analytics.donutSlices.length === 0) return [];
    const pieGen = pie<ThemeSpendItem>()
      .value((d) => d.currentAmount)
      .sortValues((a, b) => b - a)
      .padAngle(0.032);

    const baseArcGen = arc<PieArcDatum<ThemeSpendItem>>()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .cornerRadius(5);

    const activeArcGen = arc<PieArcDatum<ThemeSpendItem>>()
      .innerRadius(innerR - 1)
      .outerRadius(outerR + 4)
      .cornerRadius(6);

    return pieGen(analytics.donutSlices).map((datum) => {
      const isSelected = selectedTheme === datum.data.theme;
      return {
        datum,
        isSelected,
        path: (isSelected ? activeArcGen(datum) : baseArcGen(datum)) ?? '',
      };
    });
  }, [analytics.donutSlices, selectedTheme]);

  // 使用 d3.scaleLinear 计算各主题「本年 vs 上年」横向对比条比例
  const barScale = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...analytics.items.map((item) =>
        Math.max(item.currentAmount, item.prevAmount)
      )
    );
    return scaleLinear().domain([0, maxVal]).range([0, 100]).clamp(true);
  }, [analytics.items]);

  const isPositiveGrowth = analytics.totalDelta >= 0;

  const healthSeries = useMemo<OrderHealthPoint[]>(() => {
    const now = new Date();
    return nonCancelled
      .slice()
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))
      .map((order) => evaluateOrderHealthPoint(order, now));
  }, [nonCancelled]);

  const anomalyPoints = useMemo(
    () => healthSeries.filter((p) => p.isAnomaly),
    [healthSeries]
  );

  const selectedHealthPoint = useMemo(
    () =>
      healthSeries.find((p) => p.orderId === selectedHealthOrderId) ??
      anomalyPoints[0] ??
      healthSeries[0] ??
      null,
    [healthSeries, anomalyPoints, selectedHealthOrderId]
  );

  return (
    <section
      aria-label="年度旅行开支统计"
      className="bg-white border border-[var(--line)] rounded-3xl p-4 space-y-4"
    >
      {/* 标题栏 */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <PieChart className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <h2 className="text-[15px] font-extrabold text-[var(--tx)]">
              年度旅行开支统计
            </h2>
          </div>
          <p className="text-[11px] text-[var(--tx3)] mt-0.5">
            按度假主题拆解支出比例 · 对比 2025 上年度增长趋势
          </p>
        </div>
        <span className="text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums shrink-0">
          2026 年度
        </span>
      </div>

      {/* 年度总开支 & 同比上年度增长趋势 KPI */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[var(--bg)] p-3">
          <div className="text-[10.5px] font-semibold text-[var(--tx3)]">
            2026 本年累计支出
          </div>
          <div className="text-lg font-extrabold text-[var(--tx)] tabular-nums mt-0.5">
            ¥{analytics.totalCurrent.toLocaleString()}
          </div>
          <div className="text-[10px] text-[var(--tx2)] mt-0.5 tabular-nums">
            共 {nonCancelled.length} 笔有效度假订单
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg)] p-3">
          <div className="text-[10.5px] font-semibold text-[var(--tx3)]">
            较上年度 (¥{analytics.totalPrev.toLocaleString()})
          </div>
          <div
            className={`inline-flex items-center gap-1 text-lg font-extrabold tabular-nums mt-0.5 ${
              isPositiveGrowth ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {isPositiveGrowth ? (
              <TrendingUp className="w-4 h-4 shrink-0" />
            ) : (
              <TrendingDown className="w-4 h-4 shrink-0" />
            )}
            <span>
              {analytics.totalYoyPct >= 0 ? '+' : ''}
              {analytics.totalYoyPct}%
            </span>
          </div>
          <div className="text-[10px] text-[var(--tx2)] mt-0.5 tabular-nums">
            {isPositiveGrowth ? '同比增长' : '同比减少'} ¥
            {Math.abs(analytics.totalDelta).toLocaleString()}
          </div>
        </div>
      </div>

      {/* D3 环形图 + 图例交互 */}
      {analytics.donutSlices.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--tx2)] rounded-2xl bg-[var(--bg)]">
          暂无本年度有效旅行订单，预订度假产品后即可生成主题支出环形图。
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 pt-1">
          <div className="relative flex items-center justify-center">
            <svg
              width={donutSize}
              height={donutSize}
              viewBox={`0 0 ${donutSize} ${donutSize}`}
              className="select-none overflow-visible"
              role="img"
              aria-label="不同度假主题支出比例 D3 环形图"
            >
              <g transform={`translate(${donutRadius}, ${donutRadius})`}>
                {/* 底层环形轨道 */}
                <circle
                  r={(innerR + outerR) / 2}
                  fill="none"
                  stroke="var(--bg)"
                  strokeWidth={outerR - innerR}
                />

                {pieArcs.map(({ datum, isSelected, path }) => (
                  <path
                    key={datum.data.theme}
                    d={path}
                    fill={datum.data.swatch}
                    fillOpacity={
                      selectedTheme && !isSelected ? 0.38 : 0.94
                    }
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    className="cursor-pointer transition-opacity duration-150"
                    role="button"
                    tabIndex={0}
                    aria-label={`${datum.data.label} 支出 ¥${datum.data.currentAmount.toLocaleString()}，占比 ${datum.data.sharePct}%`}
                    onClick={() =>
                      setSelectedTheme((curr) =>
                        curr === datum.data.theme ? null : datum.data.theme
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTheme((curr) =>
                          curr === datum.data.theme ? null : datum.data.theme
                        );
                      }
                    }}
                  />
                ))}
              </g>
            </svg>

            {/* 中心数值读数 */}
            <button
              type="button"
              onClick={() => setSelectedTheme(null)}
              aria-label="重置环形图选中状态"
              className="absolute inset-0 m-auto w-[96px] h-[96px] rounded-full flex flex-col items-center justify-center text-center cursor-pointer focus:outline-none"
            >
              <span className="text-[10px] font-bold text-[var(--tx3)] leading-tight px-1 truncate max-w-[88px]">
                {activeSlice ? activeSlice.label : '年度总开支'}
              </span>
              <span className="text-[15px] font-extrabold text-[var(--tx)] tabular-nums mt-0.5">
                {activeSlice
                  ? `${activeSlice.sharePct}%`
                  : `¥${analytics.totalCurrent.toLocaleString()}`}
              </span>
              <span className="text-[9.5px] font-bold text-[var(--pri-d)] tabular-nums mt-0.5">
                {activeSlice
                  ? `¥${activeSlice.currentAmount.toLocaleString()}`
                  : `${analytics.donutSlices.length} 大主题`}
              </span>
            </button>
          </div>

          <div className="text-[10px] text-[var(--tx3)]">
            点击环形扇区或下方主题条目查看该主题年度增长明细
          </div>
        </div>
      )}

      {/* 各主题支出占比与上年度（2025）增长对比条 */}
      <div className="pt-2 border-t border-[var(--line2)] divide-y divide-[var(--line2)]">
        {analytics.items.map((item) => {
          const isSelected = selectedTheme === item.theme;
          const currWidth = barScale(item.currentAmount);
          const prevWidth = barScale(item.prevAmount);
          const growthPositive = item.deltaAmount >= 0;

          return (
            <button
              key={item.theme}
              type="button"
              onClick={() =>
                setSelectedTheme((curr) =>
                  curr === item.theme ? null : item.theme
                )
              }
              className={`w-full py-2.5 px-2 rounded-xl text-left transition-colors cursor-pointer space-y-1.5 ${
                isSelected ? 'bg-[var(--pri-xl)]/70' : 'hover:bg-[var(--bg)]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span className="font-extrabold text-[var(--tx)] truncate">
                    {item.label}
                  </span>
                  <span className="text-[10.5px] font-bold text-[var(--tx3)] tabular-nums shrink-0">
                    {item.sharePct}%
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-extrabold text-[var(--tx)]">
                    ¥{item.currentAmount.toLocaleString()}
                  </span>
                  {item.yoyPct === null ? (
                    <span className="text-[10px] font-bold text-[var(--pri-d)]">
                      今年新增
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-bold ${
                        growthPositive ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.yoyPct >= 0 ? '+' : ''}
                      {item.yoyPct}%
                    </span>
                  )}
                </div>
              </div>

              {/* 2026 本年 vs 2025 上年 双轨对比条 */}
              <div className="space-y-1 pl-4">
                <div className="flex items-center gap-2 text-[9.5px] text-[var(--tx2)]">
                  <span className="w-7 shrink-0 tabular-nums">2026</span>
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(item.currentAmount > 0 ? 4 : 0, currWidth)}%`,
                        backgroundColor: item.swatch,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[9.5px] text-[var(--tx3)]">
                  <span className="w-7 shrink-0 tabular-nums">2025</span>
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-300 transition-all duration-300"
                      style={{
                        width: `${Math.max(item.prevAmount > 0 ? 4 : 0, prevWidth)}%`,
                      }}
                    />
                  </div>
                  <span className="tabular-nums shrink-0">
                    ¥{item.prevAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 行程健康度对比图 */}
      {healthSeries.length > 0 && (
        <div
          aria-label="行程健康度对比图"
          className="pt-3 border-t border-[var(--line2)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
              <Activity className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
              <span>行程健康度对比图</span>
            </div>
            {anomalyPoints.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>{anomalyPoints.length} 笔待优化 (&lt;60)</span>
              </span>
            ) : (
              <span className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                全部行程健康 (&ge;60)
              </span>
            )}
          </div>

          <div className="w-full h-[168px] rounded-2xl bg-[var(--bg)] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={healthSeries}
                margin={{ top: 12, right: 14, left: -24, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: 'var(--tx2)', fontSize: 10 }}
                  axisLine={{ stroke: 'var(--line)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[20, 100]}
                  ticks={[40, 60, 80, 100]}
                  tick={{ fill: 'var(--tx3)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={60}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  label={{
                    value: '60 分警戒线',
                    position: 'insideTopRight',
                    fill: '#d97706',
                    fontSize: 9.5,
                  }}
                />
                <Tooltip
                  formatter={(val) => {
                    const num = Number(val ?? 0);
                    return [
                      `${num} 分${num < 60 ? '（待优化 <60）' : '（健康）'}`,
                      '健康度',
                    ];
                  }}
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--line)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: 'var(--tx)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--pri)"
                  strokeWidth={2.2}
                  activeDot={{ r: 6 }}
                  dot={(props) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: OrderHealthPoint;
                    };
                    if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) {
                      return <g key="empty" />;
                    }
                    const isActive =
                      selectedHealthPoint?.orderId === payload.orderId;
                    const fillColor = payload.isAnomaly ? '#d97706' : '#0f766e';
                    return (
                      <g
                        key={payload.orderId}
                        className="cursor-pointer"
                        onClick={() => setSelectedHealthOrderId(payload.orderId)}
                      >
                        {payload.isAnomaly && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={9}
                            fill="#f59e0b"
                            fillOpacity={0.22}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 6 : 4.5}
                          fill={fillColor}
                          stroke="#ffffff"
                          strokeWidth={1.6}
                        />
                      </g>
                    );
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* 快速节点切换按钮 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {healthSeries.map((pt) => {
              const active = selectedHealthPoint?.orderId === pt.orderId;
              return (
                <button
                  key={pt.orderId}
                  type="button"
                  onClick={() => setSelectedHealthOrderId(pt.orderId)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold shrink-0 cursor-pointer border transition-colors min-h-[34px] ${
                    active
                      ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)]'
                  }`}
                >
                  <span>{pt.destination}</span>
                  <span
                    className={`tabular-nums ${
                      pt.isAnomaly ? 'text-amber-700 dark:text-amber-300' : ''
                    }`}
                  >
                    {pt.score}分{pt.isAnomaly ? ' 待优化' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 选中订单的优化引导卡片 */}
          {selectedHealthPoint && (
            <div
              className={`rounded-2xl border p-3 space-y-2 ${
                selectedHealthPoint.isAnomaly
                  ? 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-300 dark:border-amber-800'
                  : 'bg-[var(--bg)] border-[var(--line)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="font-extrabold text-[var(--tx)] truncate">
                  {selectedHealthPoint.destination} · {selectedHealthPoint.packageTitle}
                </div>
                <span
                  className={`text-[11px] font-extrabold tabular-nums shrink-0 ${
                    selectedHealthPoint.isAnomaly
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {selectedHealthPoint.score} 分
                  {selectedHealthPoint.isAnomaly ? ' · 待优化 <60' : ' · 良好'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                {selectedHealthPoint.advice}
              </p>
              {onJumpToItinerary && (
                <button
                  type="button"
                  onClick={onJumpToItinerary}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--pri-d)] cursor-pointer min-h-[36px]"
                >
                  <span>前往行程管理调整节点</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
