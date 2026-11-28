import React, { useEffect, useMemo, useState } from 'react';
import { curveCatmullRom, line } from 'd3-shape';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Route,
  Sparkles,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BookingOrder, ThemeKey } from '../types/resort';
import { MotionSheet } from './MotionPrimitives';

interface ItineraryRouteMapModalProps {
  order: BookingOrder;
  initialStepId: string;
  appliedTheme: ThemeKey;
  initialTab?: 'map' | 'guide';
  isOnline?: boolean;
  onClose: () => void;
}

interface RouteGuideResponse {
  optimizedSequence: Array<{
    stepId: string;
    orderIndex: number;
    title: string;
    merchant: string;
    location: string;
    transitNote: string;
  }>;
  savedMinutes: number;
  distanceSavedLabel: string;
  routeSummary: string;
}

const routeGuideCache = new Map<string, RouteGuideResponse>();

interface MapCoordinate {
  x: number;
  y: number;
  distanceLabel: string;
  transitLabel: string;
}

interface RouteTransitionState {
  fromId: string;
  toId: string;
  key: number;
  isPreview?: boolean;
}

// 预置流畅的景区点位布局，确保 2~6 个合作点在 360x240 画布内不重叠且动线清晰
const ROUTE_WAYPOINTS: MapCoordinate[] = [
  { x: 64, y: 184, distanceLabel: '抵达集散点', transitLabel: '行程起点 · 专车接驳' },
  { x: 138, y: 120, distanceLabel: '距上站 2.4 km', transitLabel: '接驳车约 8 分钟' },
  { x: 236, y: 146, distanceLabel: '距上站 1.8 km', transitLabel: '观景步道约 12 分钟' },
  { x: 292, y: 74, distanceLabel: '距上站 3.1 km', transitLabel: '短途车程约 10 分钟' },
  { x: 214, y: 52, distanceLabel: '距上站 1.5 km', transitLabel: '步行约 9 分钟' },
  { x: 102, y: 66, distanceLabel: '距上站 2.2 km', transitLabel: '车程约 7 分钟' },
];

export const ItineraryRouteMapModal: React.FC<ItineraryRouteMapModalProps> = ({
  order,
  initialStepId,
  appliedTheme,
  initialTab = 'map',
  isOnline = true,
  onClose,
}) => {
  const [selectedStepId, setSelectedStepId] = useState<string>(initialStepId);
  const [activeTab, setActiveTab] = useState<'map' | 'guide'>(initialTab);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [routeGuide, setRouteGuide] = useState<RouteGuideResponse | null>(
    () => routeGuideCache.get(`${order.id}:${initialStepId}`) ?? null
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const fetchRouteGuide = async () => {
    const cacheKey = `${order.id}:${selectedStepId}`;
    const cached = routeGuideCache.get(cacheKey);
    if (cached) {
      setRouteGuide(cached);
      setGuideError(null);
      return;
    }
    if (!isOnline) {
      setGuideError('当前处于离线状态，联网后可调用 Gemini 生成行程优化路线导览。');
      return;
    }

    setGuideLoading(true);
    setGuideError(null);
    try {
      const res = await fetch('/api/itinerary/route-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: {
            destination: order.destination,
            packageTitle: order.packageTitle,
            steps: order.steps.map((s) => ({
              id: s.id,
              day: s.day,
              time: s.time,
              title: s.title,
              merchant: s.merchant,
              location: s.location,
            })),
          },
          focusStepId: selectedStepId,
        }),
      });
      const json = (await res.json()) as Partial<RouteGuideResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || '路线导览生成失败，请重试');
      }
      const normalized = json as RouteGuideResponse;
      routeGuideCache.set(cacheKey, normalized);
      setRouteGuide(normalized);
    } catch (err) {
      setGuideError(err instanceof Error ? err.message : String(err));
    } finally {
      setGuideLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'guide' && !routeGuide && !guideLoading) {
      void fetchRouteGuide();
    }
  }, [activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const mapWidth = 360;
  const mapHeight = 236;

  const stops = useMemo(() => {
    return order.steps.map((step, idx) => {
      const wp = ROUTE_WAYPOINTS[idx % ROUTE_WAYPOINTS.length];
      return {
        step,
        index: idx,
        x: wp.x,
        y: wp.y,
        distanceLabel: idx === 0 ? '目的地首站' : wp.distanceLabel,
        transitLabel: idx === 0 ? `抵达 ${order.destination}` : wp.transitLabel,
      };
    });
  }, [order.steps, order.destination]);

  const [transitionRoute, setTransitionRoute] = useState<RouteTransitionState | null>(() => {
    if (stops.length < 2) return null;
    const initIdx = Math.max(
      0,
      stops.findIndex((s) => s.step.id === initialStepId)
    );
    if (initIdx === 0) {
      return {
        fromId: stops[0].step.id,
        toId: stops[1].step.id,
        key: 1,
        isPreview: true,
      };
    }
    return {
      fromId: stops[initIdx - 1].step.id,
      toId: stops[initIdx].step.id,
      key: 1,
    };
  });

  const switchToStep = (nextStepId: string) => {
    if (nextStepId === selectedStepId) return;
    const prevId = selectedStepId;
    setSelectedStepId(nextStepId);
    setTransitionRoute((curr) => ({
      fromId: prevId,
      toId: nextStepId,
      key: (curr?.key ?? 0) + 1,
      isPreview: false,
    }));
  };

  const pathGenerator = useMemo(
    () =>
      line<{ x: number; y: number }>()
        .x((d) => d.x)
        .y((d) => d.y)
        .curve(curveCatmullRom.alpha(0.55)),
    []
  );

  const routeGeometry = useMemo(() => {
    const fullPath = stops.length >= 2 ? pathGenerator(stops) ?? '' : '';

    // 连续分段线（区分已完成路段与待履约路段）
    const segments = stops.slice(0, -1).map((from, idx) => {
      const to = stops[idx + 1];
      const completed = from.step.verified && to.step.verified;
      const segPath = pathGenerator([from, to]) ?? `M${from.x},${from.y} L${to.x},${to.y}`;
      const midX = (from.x + to.x) / 2;
      const midY = (from.y + to.y) / 2;
      const angleDeg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
      return {
        id: `${from.step.id}-${to.step.id}`,
        completed,
        segPath,
        midX,
        midY,
        angleDeg,
      };
    });

    return { fullPath, segments };
  }, [stops, pathGenerator]);

  // 基于 d3-shape 计算“出发点 -> 目标点”切换移动轨迹，确保路径方向始终与节点切换方向一致
  const transitionData = useMemo(() => {
    if (!transitionRoute || stops.length < 2) return null;
    const fromIdx = stops.findIndex((s) => s.step.id === transitionRoute.fromId);
    const toIdx = stops.findIndex((s) => s.step.id === transitionRoute.toId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return null;

    const orderedStops =
      fromIdx < toIdx
        ? stops.slice(fromIdx, toIdx + 1)
        : stops.slice(toIdx, fromIdx + 1).reverse();

    const path = pathGenerator(orderedStops) ?? '';
    if (!path) return null;

    return {
      key: transitionRoute.key,
      isPreview: Boolean(transitionRoute.isPreview),
      fromStop: stops[fromIdx],
      toStop: stops[toIdx],
      path,
    };
  }, [transitionRoute, stops, pathGenerator]);

  const selectedIndex = Math.max(
    0,
    stops.findIndex((s) => s.step.id === selectedStepId)
  );
  const activeStop = stops[selectedIndex] ?? stops[0];

  const goPrev = () => {
    if (selectedIndex > 0) {
      switchToStep(stops[selectedIndex - 1].step.id);
    }
  };

  const goNext = () => {
    if (selectedIndex < stops.length - 1) {
      switchToStep(stops[selectedIndex + 1].step.id);
    }
  };

  return (
    <MotionSheet
      key="route-map-sheet"
      onClose={onClose}
      dataTheme={appliedTheme}
      ariaLabel={`${order.destination} 行程合作点路线地图`}
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-3.5 shadow-2xl border-t border-[var(--line)] max-h-[88vh] overflow-y-auto"
    >

        {/* 标题栏 */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)]">
              <Route className="w-3.5 h-3.5 shrink-0" />
              <span>{order.destination} · 全程移动动线</span>
            </div>
            <h2 className="text-base font-extrabold text-[var(--tx)] truncate mt-0.5">
              {order.packageTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭路线地图"
            className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 切换：移动动线地图 vs AI 行程优化路线导览 */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              activeTab === 'map'
                ? 'bg-[var(--pri-d)] text-white shadow-2xs'
                : 'text-[var(--tx2)]'
            }`}
          >
            合作点动线图
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('guide');
              if (!routeGuide && !guideLoading) void fetchRouteGuide();
            }}
            className={`inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              activeTab === 'guide'
                ? 'bg-[var(--acc)] text-white shadow-2xs'
                : 'text-[var(--tx2)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>行程优化路线导览</span>
          </button>
        </div>

        {activeTab === 'guide' ? (
          <div className="space-y-3">
            {guideLoading && (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs font-bold text-[var(--pri-d)]">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>Gemini 正在分析合作点地理坐标与顺路路径...</span>
              </div>
            )}

            {guideError && !guideLoading && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{guideError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchRouteGuide()}
                  className="px-4 py-1.5 rounded-full bg-amber-900 text-white text-xs font-bold cursor-pointer"
                >
                  重新生成导览
                </button>
              </div>
            )}

            {routeGuide && !guideLoading && (
              <>
                <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--pri-d)]">
                      <Clock className="w-3.5 h-3.5 text-[var(--acc)]" />
                      <span>预计节省 {routeGuide.savedMinutes} 分钟</span>
                    </span>
                    <span className="text-[10.5px] font-bold text-[var(--acc)] tabular-nums">
                      {routeGuide.distanceSavedLabel}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--tx)] leading-relaxed">
                    {routeGuide.routeSummary}
                  </p>
                </div>

                <div className="space-y-2">
                  {routeGuide.optimizedSequence.map((item) => {
                    const isFocus = item.stepId === selectedStepId;
                    return (
                      <button
                        key={item.stepId}
                        type="button"
                        onClick={() => {
                          switchToStep(item.stepId);
                          setActiveTab('map');
                        }}
                        className={`w-full rounded-2xl border p-3 text-left transition-colors cursor-pointer space-y-1 ${
                          isFocus
                            ? 'bg-[var(--acc-l)] border-[var(--acc)]/40'
                            : 'bg-[var(--bg)] border-[var(--line)] hover:border-[var(--pri)]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--pri-d)] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shrink-0">
                              {item.orderIndex}
                            </span>
                            <span>{item.title}</span>
                          </span>
                          <span className="text-[10px] font-bold text-[var(--pri-d)] shrink-0">
                            地图定位 →
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] pl-6.5">
                          {item.merchant} · {item.location}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[var(--pri-d)] pl-6.5">
                          衔接建议：{item.transitNote}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
        <>
        {/* 模拟矢量地图画布 */}
        <div className="relative rounded-2xl border border-[var(--line)] overflow-hidden bg-[var(--pri-xl)]">
          {/* 目的地地标水印与指北针 */}
          <div className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border border-[var(--line)] text-[10.5px] font-extrabold text-[var(--pri-d)] shadow-xs">
            <MapPin className="w-3 h-3 text-[var(--acc)]" />
            <span>目的地：{order.destination}</span>
          </div>

          <div
            className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/95 border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] shadow-xs"
            title="上北下南"
          >
            <Compass className="w-3.5 h-3.5 text-[var(--pri-d)]" />
          </div>

          {transitionData && (
            <div className="absolute bottom-9 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-[var(--line)] text-[10px] font-bold text-[var(--tx)] shadow-xs max-w-[calc(100%-20px)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--acc)] shrink-0" />
              <span className="truncate tabular-nums">
                {transitionData.isPreview ? '动线预览' : '移动轨迹'}：第{' '}
                {transitionData.fromStop.index + 1} 站 → 第{' '}
                {transitionData.toStop.index + 1} 站
              </span>
            </div>
          )}

          <svg
            width="100%"
            viewBox={`0 0 ${mapWidth} ${mapHeight}`}
            className="block select-none"
            role="img"
            aria-label={`${order.destination} 模拟地图与 ${stops.length} 个合作点连线`}
          >
            {/* 地图底纹网格 */}
            <defs>
              <pattern
                id="sim-map-grid"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 28 0 L 0 0 0 28"
                  fill="none"
                  stroke="var(--line)"
                  strokeWidth="0.7"
                  strokeOpacity="0.65"
                />
              </pattern>
            </defs>
            <rect width={mapWidth} height={mapHeight} fill="url(#sim-map-grid)" />

            {/* 模拟地形等高线与水域/山脊装饰 */}
            <path
              d="M -10 212 Q 86 172 178 198 T 370 176 L 370 245 L -10 245 Z"
              fill="var(--pri-l)"
              fillOpacity="0.65"
            />
            <path
              d="M 190 -8 Q 250 56 368 42 L 368 -8 Z"
              fill="var(--pri-l)"
              fillOpacity="0.55"
            />
            <path
              d="M 24 88 Q 112 42 204 72 T 346 64"
              fill="none"
              stroke="var(--pri)"
              strokeOpacity="0.14"
              strokeWidth="10"
              strokeLinecap="round"
            />

            {/* 整体平滑路径底轨 */}
            {routeGeometry.fullPath && (
              <path
                d={routeGeometry.fullPath}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.85"
                strokeWidth={7}
                strokeLinecap="round"
              />
            )}

            {/* 分段连线与方向箭头 */}
            {routeGeometry.segments.map((seg) => (
              <g key={seg.id}>
                <path
                  d={seg.segPath}
                  fill="none"
                  stroke={seg.completed ? 'var(--pri-d)' : 'var(--pri)'}
                  strokeWidth={seg.completed ? 3 : 2.5}
                  strokeDasharray={seg.completed ? undefined : '6 4'}
                  strokeOpacity={0.62}
                  strokeLinecap="round"
                />
                <g
                  transform={`translate(${seg.midX}, ${seg.midY}) rotate(${seg.angleDeg})`}
                >
                  <circle
                    r={6.5}
                    fill="#FFFFFF"
                    stroke="var(--pri)"
                    strokeWidth={1.2}
                  />
                  <path
                    d="M-2 -2.5 L2.5 0 L-2 2.5"
                    fill="none"
                    stroke="var(--pri-d)"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            ))}

            {/* 节点切换时的 d3-shape 呼吸感虚线轨迹动画 */}
            {transitionData && (
              <g key={`transition-flow-${transitionData.key}`} pointerEvents="none">
                {/* 呼吸感柔光晕轨 */}
                <motion.path
                  d={transitionData.path}
                  fill="none"
                  stroke="var(--acc)"
                  strokeLinecap="round"
                  initial={{ strokeOpacity: 0.14, strokeWidth: 8 }}
                  animate={
                    prefersReducedMotion
                      ? { strokeOpacity: 0.22, strokeWidth: 9 }
                      : {
                          strokeOpacity: [0.12, 0.34, 0.12],
                          strokeWidth: [8, 13, 8],
                        }
                  }
                  transition={{
                    duration: 2.4,
                    repeat: prefersReducedMotion ? 0 : Infinity,
                    ease: 'easeInOut',
                  }}
                />

                {/* 切换瞬间的路径描边扫过高亮 */}
                {!prefersReducedMotion && (
                  <motion.path
                    d={transitionData.path}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={4.5}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.92 }}
                    animate={{ pathLength: 1, opacity: 0 }}
                    transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}

                {/* 流动呼吸虚线主轨迹 */}
                <path
                  d={transitionData.path}
                  fill="none"
                  stroke="var(--acc-d)"
                  strokeLinecap="round"
                  strokeWidth={3}
                  strokeDasharray="7 6"
                  className="route-flow-dash"
                />

                {/* 起始点呼吸涟漪提示 */}
                <motion.circle
                  cx={transitionData.fromStop.x}
                  cy={transitionData.fromStop.y}
                  fill="none"
                  stroke="var(--acc)"
                  strokeWidth={1.6}
                  initial={{ r: 12, opacity: 0.75 }}
                  animate={
                    prefersReducedMotion
                      ? { r: 15, opacity: 0.35 }
                      : { r: [12, 20], opacity: [0.7, 0] }
                  }
                  transition={{
                    duration: 1.8,
                    repeat: prefersReducedMotion ? 0 : Infinity,
                    ease: 'easeOut',
                  }}
                />

                {/* 沿 d3-shape 轨迹游动的方向信标 */}
                {!prefersReducedMotion && (
                  <g>
                    <circle
                      r={4.2}
                      fill="var(--acc-d)"
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                    />
                    <animateMotion
                      path={transitionData.path}
                      dur="2.1s"
                      repeatCount="indefinite"
                      rotate="auto"
                    />
                  </g>
                )}
              </g>
            )}

            {/* 各个行程合作点坐标标记 */}
            {stops.map(({ step, index, x, y }) => {
              const isSelected = activeStop?.step.id === step.id;
              const isOrigin =
                transitionData?.fromStop.step.id === step.id &&
                transitionData.toStop.step.id !== step.id;
              const isVerified = step.verified;
              const labelYOffset = y < 86 ? 24 : -19;

              return (
                <g
                  key={step.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => switchToStep(step.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`第${index + 1}站 ${step.merchant}，${step.location}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      switchToStep(step.id);
                    }
                  }}
                >
                  {/* 选中呼吸脉冲光环 */}
                  {isSelected && (
                    <motion.circle
                      r={18}
                      fill="var(--acc)"
                      stroke="var(--acc)"
                      strokeWidth={1.5}
                      initial={{ scale: 0.92, fillOpacity: 0.22, strokeOpacity: 0.6 }}
                      animate={
                        prefersReducedMotion
                          ? { scale: 1, fillOpacity: 0.18, strokeOpacity: 0.5 }
                          : {
                              scale: [0.95, 1.18, 0.95],
                              fillOpacity: [0.22, 0.1, 0.22],
                              strokeOpacity: [0.65, 0.25, 0.65],
                            }
                      }
                      transition={{
                        duration: 2.2,
                        repeat: prefersReducedMotion ? 0 : Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                  )}

                  {/* 上一站出发标记外圈 */}
                  {isOrigin && !isSelected && (
                    <circle
                      r={14.5}
                      fill="none"
                      stroke="var(--acc)"
                      strokeWidth={1.4}
                      strokeDasharray="3 2.5"
                      strokeOpacity={0.75}
                    />
                  )}

                  {/* 阴影圆盘 */}
                  <circle
                    r={isSelected ? 12.5 : 10.5}
                    fill={
                      isSelected
                        ? 'var(--acc-d)'
                        : isVerified
                        ? 'var(--pri-d)'
                        : '#FFFFFF'
                    }
                    stroke={
                      isSelected
                        ? '#FFFFFF'
                        : isVerified
                        ? '#FFFFFF'
                        : 'var(--pri-d)'
                    }
                    strokeWidth={2.2}
                  />

                  <text
                    x={0}
                    y={3.6}
                    textAnchor="middle"
                    fontSize={isSelected ? '11' : '10'}
                    fontWeight="800"
                    fill={isSelected || isVerified ? '#FFFFFF' : 'var(--pri-d)'}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {index + 1}
                  </text>

                  {/* 合作点气泡名称 */}
                  <g transform={`translate(0, ${labelYOffset})`}>
                    <rect
                      x={-44}
                      y={-10}
                      width={88}
                      height={18}
                      rx={9}
                      fill={isSelected ? 'var(--tx)' : '#FFFFFF'}
                      fillOpacity={isSelected ? 0.94 : 0.92}
                      stroke={isSelected ? 'var(--tx)' : 'var(--line)'}
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={2.5}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill={isSelected ? '#FFFFFF' : 'var(--tx)'}
                    >
                      {step.merchant.length > 7
                        ? `${step.merchant.slice(0, 7)}…`
                        : step.merchant}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* 底部图例 */}
          <div className="px-3 py-1.5 bg-white/90 border-t border-[var(--line2)] flex items-center justify-between text-[10px] text-[var(--tx3)]">
            <span className="inline-flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 border-t-2 border-[var(--pri-d)] inline-block" />
                <span>已走路段</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 border-t-2 border-dashed border-[var(--pri)] inline-block" />
                <span>待行路线</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--acc-d)] font-semibold">
                <span className="w-3 border-t-2 border-dashed border-[var(--acc-d)] inline-block" />
                <span>流动轨迹</span>
              </span>
            </span>
            <span className="tabular-nums font-semibold">
              共 {stops.length} 个合作点
            </span>
          </div>
        </div>

        {/* 合作点快捷切换序列 */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {stops.map(({ step, index }) => {
            const active = activeStop?.step.id === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => switchToStep(step.id)}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                    : 'bg-[var(--bg)] text-[var(--tx2)] border-transparent'
                }`}
              >
                {index + 1}. {step.merchant}
              </button>
            );
          })}
        </div>

        {/* 当前选中点位详情与路段交通提示 */}
        {activeStop && (
          <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)] tabular-nums">
                  <span>
                    第 {activeStop.index + 1}/{stops.length} 站
                  </span>
                  <span>·</span>
                  <span>
                    {activeStop.step.day} {activeStop.step.time}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-[var(--tx)] mt-0.5">
                  {activeStop.step.title}
                </div>
                <div className="text-[11px] text-[var(--tx2)] mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[var(--acc)] shrink-0" />
                  <span>
                    {activeStop.step.merchant} · {activeStop.step.location}
                  </span>
                </div>
              </div>

              {activeStop.step.verified ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  已核销
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-[var(--pri-xl)] text-[var(--pri-d)] text-[10px] font-bold shrink-0">
                  待前往
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx2)] tabular-nums">
                <Navigation className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                <span>
                  {activeStop.distanceLabel} · {activeStop.transitLabel}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={selectedIndex <= 0}
                  aria-label="上一合作点"
                  className="w-8 h-8 rounded-full bg-white border border-[var(--line)] flex items-center justify-center text-[var(--tx)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={selectedIndex >= stops.length - 1}
                  aria-label="下一合作点"
                  className="w-8 h-8 rounded-full bg-white border border-[var(--line)] flex items-center justify-center text-[var(--tx)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
        </>
        )}
    </MotionSheet>
  );
};
