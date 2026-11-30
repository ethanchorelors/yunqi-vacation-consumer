import React, { useMemo, useState } from 'react';
import {
  area,
  curveMonotoneX,
  line,
  max,
  scaleBand,
  scaleLinear,
} from 'd3';
import {
  Activity,
  Bot,
  Clock,
  Smile,
  Sparkles,
} from 'lucide-react';
import { BUTLER_ROSTER } from '../data/butlerData';
import {
  classifyReviewSentiment,
  PackageReviewItem,
} from '../data/packageReviewsData';
import {
  BookingOrder,
  ButlerReplyEmotion,
  ButlerServiceCategory,
  ButlerServiceRequest,
} from '../types/resort';

interface ServiceActivityPanelProps {
  butlerRequests: ButlerServiceRequest[];
  bookings: BookingOrder[];
  directReviews: PackageReviewItem[];
  onOpenButlerModal?: (options?: {
    orderId?: string | null;
    category?: ButlerServiceCategory;
  }) => void;
}

interface CategoryStatItem {
  category: ButlerServiceCategory;
  label: string;
  color: string;
  count: number;
  avgResponseMin: number | null;
  sharePct: number;
}

interface DailyActivityPoint {
  dayKey: string;
  shortLabel: string;
  fullLabel: string;
  requestCount: number;
  avgResponseMin: number | null;
  sentimentScore: number | null;
  sentimentKind: 'positive' | 'neutral' | 'negative' | 'none';
  reviewCount: number;
  interactionCount: number;
  topCategories: string[];
  summaryNote: string;
}

const CATEGORY_META: Array<{
  category: ButlerServiceCategory;
  label: string;
  color: string;
}> = [
  { category: 'shuttle', label: '专车接驳', color: '#0d9488' },
  { category: 'luggage', label: '行李直送', color: '#0284c7' },
  { category: 'dining', label: '膳食协调', color: '#f59e0b' },
  { category: 'photo', label: '错峰机位', color: '#8b5cf6' },
  { category: 'special', label: '房型布置', color: '#ec4899' },
  { category: 'consult', label: '行程咨询', color: '#10b981' },
];

const EMOTION_SCORE_MAP: Record<ButlerReplyEmotion, number> = {
  festive: 96,
  happy: 94,
  enthusiastic: 92,
  warm: 90,
  reassuring: 88,
  playful: 89,
  attentive: 86,
  thoughtful: 85,
  surprised: 82,
};

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseTimestampMs(raw?: string): number | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
  }
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? ts : null;
}

function measureRequestResponseMinutes(req: ButlerServiceRequest): number {
  const butlerProfile = BUTLER_ROSTER.find((b) => b.id === req.butlerId);
  const slaBaseline = butlerProfile?.responseMinutes ?? 2.5;
  const msgs = req.messages ?? [];
  const deltas: number[] = [];

  for (let i = 0; i < msgs.length - 1; i++) {
    if (msgs[i].sender === 'user' && msgs[i + 1].sender === 'butler') {
      const t1 = parseTimestampMs(msgs[i].createdAt);
      const t2 = parseTimestampMs(msgs[i + 1].createdAt);
      if (t1 !== null && t2 !== null && t2 >= t1) {
        const diffMin = Math.max(0.2, Math.min(30, (t2 - t1) / 60000));
        // 本地即时 AI 响应通常在数秒内，折算并保留真实响应延迟颗粒度
        deltas.push(Number(diffMin.toFixed(1)));
      }
    }
  }

  if (deltas.length > 0) {
    const sum = deltas.reduce((a, b) => a + b, 0);
    return Number((sum / deltas.length).toFixed(1));
  }
  return slaBaseline;
}

function sentimentScoreFromReview(
  comment: string,
  rating: number
): { score: number; kind: 'positive' | 'neutral' | 'negative' } {
  const kind = classifyReviewSentiment(comment, rating);
  const clampedRating = Math.max(1, Math.min(5, rating));
  const ratingNormalized = Math.round(((clampedRating - 1) / 4) * 55 + 42);
  if (kind === 'positive') {
    return { score: Math.max(82, Math.min(99, ratingNormalized)), kind };
  }
  if (kind === 'neutral') {
    return { score: Math.max(58, Math.min(77, ratingNormalized - 8)), kind };
  }
  return { score: Math.max(24, Math.min(48, ratingNormalized - 18)), kind };
}

export const ServiceActivityPanel: React.FC<ServiceActivityPanelProps> = ({
  butlerRequests,
  bookings,
  directReviews,
  onOpenButlerModal,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<ButlerServiceCategory | null>(null);
  const [activeDayIdx, setActiveDayIdx] = useState<number>(6);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );
    const windowStartMs = todayStart.getTime() - 6 * 86_400_000;
    const windowEndMs = todayStart.getTime() + 86_400_000 - 1;

    // 构建过去 7 天日桶（含今日）
    const dayMap = new Map<
      string,
      {
        dayKey: string;
        shortLabel: string;
        fullLabel: string;
        requests: ButlerServiceRequest[];
        responseMins: number[];
        sentimentScores: number[];
        reviewCount: number;
        interactionCount: number;
      }
    >();

    const orderedKeys: string[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(todayStart.getTime() - offset * 86_400_000);
      const dayKey = toLocalYmd(d);
      orderedKeys.push(dayKey);
      dayMap.set(dayKey, {
        dayKey,
        shortLabel:
          offset === 0
            ? '今日'
            : `${String(d.getMonth() + 1).padStart(2, '0')}/${String(
                d.getDate()
              ).padStart(2, '0')}`,
        fullLabel: offset === 0 ? `今日 (${dayKey})` : dayKey,
        requests: [],
        responseMins: [],
        sentimentScores: [],
        reviewCount: 0,
        interactionCount: 0,
      });
    }

    const requests7d = butlerRequests.filter((req) => {
      const ts =
        parseTimestampMs(req.updatedAt) ?? parseTimestampMs(req.createdAt);
      return ts !== null && ts >= windowStartMs && ts <= windowEndMs;
    });

    // 若近 7 天暂无工单但历史有管家互动，保留严格 7 天口径并计算响应指标
    requests7d.forEach((req) => {
      const ts =
        parseTimestampMs(req.updatedAt) ??
        parseTimestampMs(req.createdAt) ??
        Date.now();
      const key = toLocalYmd(new Date(ts));
      const bucket = dayMap.get(key);
      const respMin = measureRequestResponseMinutes(req);
      if (bucket) {
        bucket.requests.push(req);
        bucket.responseMins.push(respMin);
        bucket.interactionCount += Math.max(1, req.messages.length);
        req.messages.forEach((msg) => {
          if (msg.sender === 'butler' && msg.emotion) {
            bucket.sentimentScores.push(EMOTION_SCORE_MAP[msg.emotion] ?? 88);
          }
        });
      }
    });

    // 聚合近 7 天订单评价与直评情绪
    const reviewedOrderIds = new Set<string>();
    bookings.forEach((order) => {
      if (!order.review) return;
      reviewedOrderIds.add(order.id);
      const ts = parseTimestampMs(order.review.createdAt);
      if (ts === null || ts < windowStartMs || ts > windowEndMs) return;
      const key = toLocalYmd(new Date(ts));
      const bucket = dayMap.get(key);
      if (!bucket) return;
      const res = sentimentScoreFromReview(
        order.review.comment,
        order.review.rating
      );
      bucket.sentimentScores.push(res.score);
      bucket.reviewCount += 1;
    });

    directReviews.forEach((rev) => {
      if (rev.linkedOrderId && reviewedOrderIds.has(rev.linkedOrderId)) return;
      if (!rev.isUserSubmitted) return;
      const ts =
        typeof rev.timelineTimestamp === 'number'
          ? rev.timelineTimestamp
          : parseTimestampMs(rev.stayDateLabel);
      if (ts === null || ts < windowStartMs || ts > windowEndMs) return;
      const key = toLocalYmd(new Date(ts));
      const bucket = dayMap.get(key);
      if (!bucket) return;
      const res = sentimentScoreFromReview(rev.comment, rev.rating);
      bucket.sentimentScores.push(res.score);
      bucket.reviewCount += 1;
    });

    // 额外将近 7 天核销行程节点视为履约触达情绪（平稳正向基准）
    bookings.forEach((order) => {
      order.steps.forEach((st) => {
        if (!st.verified || !st.verifiedAt) return;
        const ts = parseTimestampMs(st.verifiedAt);
        if (ts === null || ts < windowStartMs || ts > windowEndMs) return;
        const bucket = dayMap.get(toLocalYmd(new Date(ts)));
        if (bucket) {
          bucket.interactionCount += 1;
          bucket.sentimentScores.push(86);
        }
      });
    });

    // 请求类型统计（近 7 天）
    const totalReq7d = requests7d.length;
    const categoryStats: CategoryStatItem[] = CATEGORY_META.map((meta) => {
      const matched = requests7d.filter((r) => r.category === meta.category);
      const count = matched.length;
      const avgResponseMin =
        count > 0
          ? Number(
              (
                matched.reduce(
                  (acc, r) => acc + measureRequestResponseMinutes(r),
                  0
                ) / count
              ).toFixed(1)
            )
          : null;
      return {
        category: meta.category,
        label: meta.label,
        color: meta.color,
        count,
        avgResponseMin,
        sharePct:
          totalReq7d > 0 ? Math.round((count / totalReq7d) * 100) : 0,
      };
    });

    const dailySeries: DailyActivityPoint[] = orderedKeys.map((key) => {
      const bucket = dayMap.get(key)!;
      const filteredRequests = selectedCategory
        ? bucket.requests.filter((r) => r.category === selectedCategory)
        : bucket.requests;
      const filteredResp = selectedCategory
        ? filteredRequests.map((r) => measureRequestResponseMinutes(r))
        : bucket.responseMins;

      const avgResponseMin =
        filteredResp.length > 0
          ? Number(
              (
                filteredResp.reduce((a, b) => a + b, 0) / filteredResp.length
              ).toFixed(1)
            )
          : null;

      const sentimentScore =
        bucket.sentimentScores.length > 0
          ? Math.round(
              bucket.sentimentScores.reduce((a, b) => a + b, 0) /
                bucket.sentimentScores.length
            )
          : null;

      const sentimentKind: DailyActivityPoint['sentimentKind'] =
        sentimentScore === null
          ? 'none'
          : sentimentScore >= 78
          ? 'positive'
          : sentimentScore >= 52
          ? 'neutral'
          : 'negative';

      const topCategories = Array.from(
        new Set(
          filteredRequests.map(
            (r) =>
              CATEGORY_META.find((m) => m.category === r.category)?.label ??
              '服务咨询'
          )
        )
      );

      let summaryNote = '当日暂无管家互动或评价记录';
      if (filteredRequests.length > 0 && bucket.reviewCount > 0) {
        summaryNote = `受理 ${filteredRequests.length} 次管家请求（均响 ${avgResponseMin} 分钟），新增 ${bucket.reviewCount} 条度假评价`;
      } else if (filteredRequests.length > 0) {
        summaryNote = `受理 ${filteredRequests.length} 次「${topCategories.join('·')}」服务调度，平均响应 ${avgResponseMin} 分钟`;
      } else if (bucket.reviewCount > 0) {
        summaryNote = `提交 ${bucket.reviewCount} 条体验评价，当日情绪指数 ${sentimentScore} 分`;
      } else if (bucket.interactionCount > 0) {
        summaryNote = `完成 ${bucket.interactionCount} 次行程节点履约核销`;
      }

      return {
        dayKey: bucket.dayKey,
        shortLabel: bucket.shortLabel,
        fullLabel: bucket.fullLabel,
        requestCount: filteredRequests.length,
        avgResponseMin,
        sentimentScore,
        sentimentKind,
        reviewCount: bucket.reviewCount,
        interactionCount: bucket.interactionCount,
        topCategories,
        summaryNote,
      };
    });

    const allResponseSamples = requests7d.map((r) =>
      measureRequestResponseMinutes(r)
    );
    const overallAvgResponseMin =
      allResponseSamples.length > 0
        ? Number(
            (
              allResponseSamples.reduce((a, b) => a + b, 0) /
              allResponseSamples.length
            ).toFixed(1)
          )
        : null;

    const activeSentimentDays = dailySeries.filter(
      (d) => d.sentimentScore !== null
    );
    const overallSentimentScore =
      activeSentimentDays.length > 0
        ? Math.round(
            activeSentimentDays.reduce(
              (acc, d) => acc + (d.sentimentScore ?? 0),
              0
            ) / activeSentimentDays.length
          )
        : null;

    const totalReviews7d = dailySeries.reduce((acc, d) => acc + d.reviewCount, 0);
    const resolved7d = requests7d.filter(
      (r) => r.status === 'ready' || r.status === 'completed'
    ).length;

    return {
      totalReq7d,
      resolved7d,
      overallAvgResponseMin,
      overallSentimentScore,
      totalReviews7d,
      categoryStats,
      dailySeries,
    };
  }, [butlerRequests, bookings, directReviews, selectedCategory]);

  // D3 Chart 1: 横向分类分布柱图（6 类管家请求类型）
  const catChartGeometry = useMemo(() => {
    const width = 340;
    const height = 166;
    const margin = { top: 6, right: 44, bottom: 8, left: 62 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const yScale = scaleBand<string>()
      .domain(analytics.categoryStats.map((c) => c.category))
      .range([0, innerH])
      .padding(0.32);

    const maxCount = Math.max(
      2,
      max(analytics.categoryStats, (d) => d.count) ?? 2
    );
    const xScale = scaleLinear().domain([0, maxCount]).range([0, innerW]);

    return { width, height, margin, innerW, innerH, yScale, xScale };
  }, [analytics.categoryStats]);

  // D3 Chart 2: 过去 7 天响应时长（柱状）+ 评价情绪走势（面积平滑曲线）双轴联动图
  const trendChartGeometry = useMemo(() => {
    const width = 340;
    const height = 188;
    const margin = { top: 18, right: 30, bottom: 28, left: 32 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const xScale = scaleBand<string>()
      .domain(analytics.dailySeries.map((d) => d.dayKey))
      .range([0, innerW])
      .padding(0.36);

    const maxResp = Math.max(
      4,
      Math.ceil(
        (max(analytics.dailySeries, (d) => d.avgResponseMin ?? 0) ?? 3) + 1
      )
    );
    const yRespScale = scaleLinear().domain([0, maxResp]).range([innerH, 0]);
    const ySentScale = scaleLinear().domain([0, 100]).range([innerH, 0]);

    const sentimentPoints = analytics.dailySeries.filter(
      (d) => d.sentimentScore !== null
    );

    const lineGen = line<DailyActivityPoint>()
      .x((d) => (xScale(d.dayKey) ?? 0) + xScale.bandwidth() / 2)
      .y((d) => ySentScale(d.sentimentScore ?? 80))
      .curve(curveMonotoneX);

    const areaGen = area<DailyActivityPoint>()
      .x((d) => (xScale(d.dayKey) ?? 0) + xScale.bandwidth() / 2)
      .y0(innerH)
      .y1((d) => ySentScale(d.sentimentScore ?? 80))
      .curve(curveMonotoneX);

    return {
      width,
      height,
      margin,
      innerW,
      innerH,
      xScale,
      yRespScale,
      ySentScale,
      maxResp,
      sentimentPoints,
      linePath: sentimentPoints.length >= 2 ? lineGen(sentimentPoints) ?? '' : '',
      areaPath: sentimentPoints.length >= 2 ? areaGen(sentimentPoints) ?? '' : '',
    };
  }, [analytics.dailySeries]);

  const activeDay =
    analytics.dailySeries[activeDayIdx] ??
    analytics.dailySeries[analytics.dailySeries.length - 1];

  return (
    <section
      id="profile-service-activity"
      aria-label="服务交互活跃度"
      className="scroll-mt-16 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Activity className="w-4 h-4 text-[var(--pri)] shrink-0" />
          <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
            服务交互活跃度
          </h2>
        </div>
        <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums shrink-0">
          过去 7 天管家与体验复盘
        </span>
      </div>

      <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-4">
        {/* 顶部 3 项关键指标 */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-extrabold text-[var(--tx)] tabular-nums">
              <Bot className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
              <span>{analytics.totalReq7d} 次</span>
            </div>
            <div className="text-[10px] text-[var(--tx3)] mt-0.5 tabular-nums">
              7日服务请求 · 完结{analytics.resolved7d}
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {analytics.overallAvgResponseMin !== null
                  ? `${analytics.overallAvgResponseMin}分`
                  : '—'}
              </span>
            </div>
            <div className="text-[10px] text-[var(--tx3)] mt-0.5">
              平均响应时长
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg)] p-2.5 text-center">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              <Smile className="w-3.5 h-3.5 shrink-0" />
              <span>
                {analytics.overallSentimentScore !== null
                  ? `${analytics.overallSentimentScore}分`
                  : '待评价'}
              </span>
            </div>
            <div className="text-[10px] text-[var(--tx3)] mt-0.5 tabular-nums">
              情绪走势 · {analytics.totalReviews7d}条直评
            </div>
          </div>
        </div>

        {/* 图表一：D3 请求类型分布 */}
        <div className="pt-3 border-t border-[var(--line2)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--tx)]">
              7日管家服务请求类型分布
            </span>
            {selectedCategory ? (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
              >
                清除类型筛选
              </button>
            ) : (
              <span className="text-[10.5px] text-[var(--tx3)]">
                点击柱条筛选或快速派单
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${catChartGeometry.width} ${catChartGeometry.height}`}
            role="img"
            aria-label="过去7天管家服务请求类型分布 D3 图表"
            className="w-full h-auto overflow-visible select-none"
          >
            <g
              transform={`translate(${catChartGeometry.margin.left},${catChartGeometry.margin.top})`}
            >
              {analytics.categoryStats.map((item) => {
                const y = catChartGeometry.yScale(item.category) ?? 0;
                const bh = catChartGeometry.yScale.bandwidth();
                const barW = Math.max(
                  item.count > 0 ? 10 : 3,
                  catChartGeometry.xScale(item.count)
                );
                const isSelected = selectedCategory === item.category;
                const isDimmed = selectedCategory !== null && !isSelected;

                return (
                  <g
                    key={item.category}
                    onClick={() =>
                      setSelectedCategory((curr) =>
                        curr === item.category ? null : item.category
                      )
                    }
                    className="cursor-pointer"
                  >
                    <text
                      x={-8}
                      y={y + bh / 2}
                      textAnchor="end"
                      dominantBaseline="central"
                      fontSize="10.5"
                      fontWeight={isSelected ? '800' : '600'}
                      fill="currentColor"
                      className={
                        isSelected
                          ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                          : 'text-[var(--tx2)]'
                      }
                    >
                      {item.label}
                    </text>

                    <rect
                      x={0}
                      y={y}
                      width={catChartGeometry.innerW}
                      height={bh}
                      rx={bh / 2}
                      fill="currentColor"
                      className="text-[var(--bg)]"
                    />

                    <rect
                      x={0}
                      y={y}
                      width={barW}
                      height={bh}
                      rx={bh / 2}
                      fill={item.color}
                      opacity={isDimmed ? 0.35 : item.count > 0 ? 0.92 : 0.22}
                    />

                    <text
                      x={catChartGeometry.innerW + 6}
                      y={y + bh / 2}
                      dominantBaseline="central"
                      fontSize="10"
                      fontWeight="700"
                      fill="currentColor"
                      className="text-[var(--tx2)] tabular-nums"
                    >
                      {item.count > 0
                        ? `${item.count}次`
                        : '0次'}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* 图表二：D3 过去 7 天响应时长与评价情绪走势联动图 */}
        <div className="pt-3 border-t border-[var(--line2)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--tx)]">
              7日响应时长与评价情绪走势
            </span>
            <div className="flex items-center gap-3 text-[10px] text-[var(--tx3)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[var(--pri)]/75" />
                <span>响应(分)</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 rounded-full bg-emerald-500" />
                <span>情绪指数(0-100)</span>
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${trendChartGeometry.width} ${trendChartGeometry.height}`}
            role="img"
            aria-label="过去7天管家响应时长与评价情绪走势 D3 图表"
            className="w-full h-auto overflow-visible select-none"
          >
            <defs>
              <linearGradient
                id="service-sentiment-area-grad"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <g
              transform={`translate(${trendChartGeometry.margin.left},${trendChartGeometry.margin.top})`}
            >
              {/* 水平情绪辅助网格线（50 / 80 / 100） */}
              {[50, 80, 100].map((tick) => {
                const y = trendChartGeometry.ySentScale(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={0}
                      y1={y}
                      x2={trendChartGeometry.innerW}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray={tick === 80 ? '3 3' : undefined}
                      strokeWidth={1}
                      className="text-[var(--line2)]"
                    />
                    <text
                      x={trendChartGeometry.innerW + 6}
                      y={y}
                      dominantBaseline="central"
                      fontSize="9"
                      fill="currentColor"
                      className="text-[var(--tx3)] tabular-nums"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* 左侧响应时长基准刻度（0 / 3分SLA / max） */}
              {[0, 3, trendChartGeometry.maxResp].map((tick) => {
                const y = trendChartGeometry.yRespScale(tick);
                return (
                  <text
                    key={`resp-${tick}`}
                    x={-6}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize="9"
                    fill="currentColor"
                    className="text-[var(--tx3)] tabular-nums"
                  >
                    {tick}m
                  </text>
                );
              })}

              {/* 3 分钟管家响应 SLA 基准虚线 */}
              <line
                x1={0}
                y1={trendChartGeometry.yRespScale(3)}
                x2={trendChartGeometry.innerW}
                y2={trendChartGeometry.yRespScale(3)}
                stroke="var(--pri)"
                strokeOpacity={0.45}
                strokeDasharray="4 3"
                strokeWidth={1}
              />

              {/* 每日响应时长柱状图 */}
              {analytics.dailySeries.map((day, idx) => {
                const x = trendChartGeometry.xScale(day.dayKey) ?? 0;
                const bw = trendChartGeometry.xScale.bandwidth();
                const isActive = idx === activeDayIdx;
                const barHeight =
                  day.avgResponseMin !== null
                    ? Math.max(
                        6,
                        trendChartGeometry.innerH -
                          trendChartGeometry.yRespScale(day.avgResponseMin)
                      )
                    : 0;
                const barY = trendChartGeometry.innerH - barHeight;

                return (
                  <g
                    key={day.dayKey}
                    onClick={() => setActiveDayIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 4}
                      y={0}
                      width={bw + 8}
                      height={trendChartGeometry.innerH}
                      rx={6}
                      fill="currentColor"
                      className={
                        isActive
                          ? 'text-[var(--pri-xl)]/70'
                          : 'text-transparent hover:text-[var(--bg)]'
                      }
                    />

                    {barHeight > 0 && (
                      <rect
                        x={x}
                        y={barY}
                        width={bw}
                        height={barHeight}
                        rx={4}
                        fill="var(--pri)"
                        opacity={isActive ? 0.88 : 0.45}
                      />
                    )}

                    <text
                      x={x + bw / 2}
                      y={trendChartGeometry.innerH + 14}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isActive ? '800' : '600'}
                      fill="currentColor"
                      className={
                        isActive
                          ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                          : 'text-[var(--tx3)]'
                      }
                    >
                      {day.shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* 评价与互动情绪走势平滑面积 & 折线 */}
              {trendChartGeometry.areaPath && (
                <path
                  d={trendChartGeometry.areaPath}
                  fill="url(#service-sentiment-area-grad)"
                  className="pointer-events-none"
                />
              )}
              {trendChartGeometry.linePath && (
                <path
                  d={trendChartGeometry.linePath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={2}
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              )}

              {/* 情绪节点圆点 */}
              {analytics.dailySeries.map((day, idx) => {
                if (day.sentimentScore === null) return null;
                const cx =
                  (trendChartGeometry.xScale(day.dayKey) ?? 0) +
                  trendChartGeometry.xScale.bandwidth() / 2;
                const cy = trendChartGeometry.ySentScale(day.sentimentScore);
                const isActive = idx === activeDayIdx;
                const dotColor =
                  day.sentimentKind === 'positive'
                    ? '#10b981'
                    : day.sentimentKind === 'neutral'
                    ? '#f59e0b'
                    : '#ef4444';
                return (
                  <g
                    key={`dot-${day.dayKey}`}
                    onClick={() => setActiveDayIdx(idx)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isActive ? 5 : 3.5}
                      fill={dotColor}
                      stroke="var(--card)"
                      strokeWidth={1.8}
                    />
                  </g>
                );
              })}
            </g>
          </svg>

          {/* 当日明细复盘卡片 */}
          {activeDay && (
            <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line2)] flex items-start justify-between gap-2.5">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[var(--tx)]">
                  <span>{activeDay.fullLabel}</span>
                  {activeDay.sentimentScore !== null && (
                    <span
                      className={`text-[10px] font-extrabold ${
                        activeDay.sentimentKind === 'positive'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : activeDay.sentimentKind === 'neutral'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      · 情绪 {activeDay.sentimentScore} 分
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                  {activeDay.summaryNote}
                </p>
              </div>
              {onOpenButlerModal && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenButlerModal({
                      category: selectedCategory ?? undefined,
                    })
                  }
                  className="shrink-0 min-h-[30px] px-2.5 py-1 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>呼叫管家</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
