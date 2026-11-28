import React, { useMemo } from 'react';
import { curveCatmullRom, line, scaleLinear } from 'd3';
import { ItineraryStep } from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';

interface OrderRouteMinimapProps {
  steps: ItineraryStep[];
  isCancelled: boolean;
  locale: ItineraryLocale;
  powerSavingMode?: boolean;
  onClick?: () => void;
}

interface RoutePoint {
  step: ItineraryStep;
  index: number;
  x: number;
  y: number;
  isVerified: boolean;
  isCurrent: boolean;
}

function hashStepY(step: ItineraryStep, index: number): number {
  const seed = `${step.day}-${step.location}-${step.title}`;
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) % 997;
  }
  const wave = index % 2 === 0 ? -1 : 1;
  const offset = ((h % 11) - 5) * 0.9 + wave * 4.5;
  return Math.max(8, Math.min(28, 18 + offset));
}

export const OrderRouteMinimap: React.FC<OrderRouteMinimapProps> = ({
  steps,
  isCancelled,
  locale,
  powerSavingMode = false,
  onClick,
}) => {
  const isEn = locale === 'en';
  const total = steps.length;
  const verifiedCount = steps.filter((s) => s.verified).length;
  const remainingCount = Math.max(0, total - verifiedCount);
  const remainingPct = total > 0 ? Math.round((remainingCount / total) * 100) : 0;

  const firstPendingIdx = steps.findIndex((s) => !s.verified);
  const currentStageIdx =
    total === 0 ? 0 : firstPendingIdx === -1 ? total - 1 : firstPendingIdx;

  const geometry = useMemo(() => {
    const width = 112;
    const height = 36;
    if (total === 0) {
      return {
        width,
        height,
        points: [] as RoutePoint[],
        fullPath: '',
        progressedPath: '',
      };
    }

    const xScale = scaleLinear()
      .domain([0, Math.max(1, total - 1)])
      .range(total === 1 ? [width / 2, width / 2] : [10, width - 10]);

    const points: RoutePoint[] = steps.map((step, index) => ({
      step,
      index,
      x: Number(xScale(index).toFixed(1)),
      y: Number(hashStepY(step, index).toFixed(1)),
      isVerified: step.verified,
      isCurrent: !isCancelled && firstPendingIdx !== -1 && index === firstPendingIdx,
    }));

    const pathGenerator = line<RoutePoint>()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(curveCatmullRom.alpha(0.55));

    const fullPath = points.length >= 2 ? pathGenerator(points) ?? '' : '';
    const progressedEndIdx =
      firstPendingIdx === -1 ? points.length - 1 : firstPendingIdx;
    const progressedPoints = points.slice(0, Math.max(1, progressedEndIdx + 1));
    const progressedPath =
      progressedPoints.length >= 2 ? pathGenerator(progressedPoints) ?? '' : '';

    return {
      width,
      height,
      points,
      fullPath,
      progressedPath,
    };
  }, [steps, total, isCancelled, firstPendingIdx]);

  if (total === 0) return null;

  const stageLabel = isCancelled
    ? isEn
      ? 'Void'
      : '已失效'
    : firstPendingIdx === -1
    ? isEn
      ? 'Done'
      : '已完结'
    : isEn
    ? `Stop ${currentStageIdx + 1}/${total}`
    : `第${currentStageIdx + 1}/${total}站`;

  const remainingLabel = isCancelled
    ? '--'
    : isEn
    ? `${remainingPct}% left`
    : `剩 ${remainingPct}%`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        isEn
          ? `Itinerary route thumbnail: ${stageLabel}, ${remainingLabel}`
          : `行程路径缩略图：当前处于${stageLabel}，剩余节点比例 ${remainingPct}%`
      }
      className="shrink-0 w-[124px] rounded-2xl bg-black/26 hover:bg-black/34 border border-white/25 px-2.5 py-2 text-left transition-colors cursor-pointer min-h-[44px]"
    >
      <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold text-white/85 leading-none">
        <span className="truncate">
          {isEn ? 'Route Mini' : '行程路径缩略图'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        className="w-full h-9 mt-1 overflow-visible block"
        role="img"
        aria-hidden="true"
      >
        {/* 全程几何路径底线 */}
        {geometry.fullPath && (
          <path
            d={geometry.fullPath}
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth={1.6}
            strokeDasharray="3 2.5"
            strokeLinecap="round"
          />
        )}

        {/* 已完成及当前推进阶段路径 */}
        {!isCancelled && geometry.progressedPath && (
          <path
            d={geometry.progressedPath}
            fill="none"
            stroke="#fde047"
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}

        {/* 路径节点 */}
        {geometry.points.map((pt) => {
          if (pt.isCurrent) {
            return (
              <g key={pt.step.id}>
                {!powerSavingMode && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={6}
                    fill="#fde047"
                    fillOpacity={0.28}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={3.6}
                  fill="#fde047"
                  stroke="#ffffff"
                  strokeWidth={1.3}
                />
              </g>
            );
          }

          if (pt.isVerified && !isCancelled) {
            return (
              <circle
                key={pt.step.id}
                cx={pt.x}
                cy={pt.y}
                r={2.8}
                fill="#34d399"
                stroke="#ffffff"
                strokeWidth={1}
              />
            );
          }

          return (
            <circle
              key={pt.step.id}
              cx={pt.x}
              cy={pt.y}
              r={2.6}
              fill="rgba(15, 23, 42, 0.6)"
              stroke="rgba(255, 255, 255, 0.78)"
              strokeWidth={1.1}
            />
          );
        })}
      </svg>

      <div className="mt-0.5 flex items-center justify-between gap-1 text-[9.5px] font-extrabold tabular-nums leading-none">
        <span className="text-amber-200">{stageLabel}</span>
        <span className="text-white/90">{remainingLabel}</span>
      </div>
    </button>
  );
};
