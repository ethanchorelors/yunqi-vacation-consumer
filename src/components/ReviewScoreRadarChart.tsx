import React, { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import 'd3-transition';
import { ReviewDimensionSummary } from '../data/packageReviewsData';

interface ReviewScoreRadarChartProps {
  dimensions: ReviewDimensionSummary[];
  activeKey?: ReviewDimensionSummary['key'] | null;
  onSelectKey?: (key: ReviewDimensionSummary['key'] | null) => void;
  powerSavingMode?: boolean;
}

const VIEWBOX_SIZE = 228;
const CENTER = VIEWBOX_SIZE / 2;
const MAX_RADIUS = 64;
const GRID_LEVELS = [2, 3, 4, 5];

export const ReviewScoreRadarChart: React.FC<ReviewScoreRadarChartProps> = ({
  dimensions,
  activeKey = null,
  onSelectKey,
  powerSavingMode = false,
}) => {
  const areaPathRef = useRef<SVGPathElement | null>(null);

  const rScale = useMemo(
    () => d3.scaleLinear().domain([0, 5]).range([0, MAX_RADIUS]),
    []
  );

  const axisMeta = useMemo(() => {
    const count = Math.max(1, dimensions.length);
    return dimensions.map((dim, idx) => {
      const angle = (idx * 2 * Math.PI) / count;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const outerR = rScale(5);
      const valR = rScale(Math.max(0, Math.min(5, dim.score)));
      const labelR = outerR + 24;

      // 文本锚点：正上/正下居中，右侧左对齐，左侧右对齐
      let textAnchor: 'start' | 'middle' | 'end' = 'middle';
      if (sin > 0.35) textAnchor = 'start';
      else if (sin < -0.35) textAnchor = 'end';

      // 微调正上/正下 y 偏移避免贴边
      const labelX = CENTER + labelR * sin;
      const labelY =
        CENTER -
        labelR * cos +
        (cos > 0.75 ? -2 : cos < -0.75 ? 6 : 2);

      return {
        dim,
        angle,
        axisEndX: CENTER + outerR * sin,
        axisEndY: CENTER - outerR * cos,
        pointX: CENTER + valR * sin,
        pointY: CENTER - valR * cos,
        labelX,
        labelY,
        textAnchor,
      };
    });
  }, [dimensions, rScale]);

  const radialLineGenerator = useMemo(
    () =>
      d3
        .lineRadial<{ angle: number; value: number }>()
        .angle((d) => d.angle)
        .radius((d) => rScale(d.value))
        .curve(d3.curveLinearClosed),
    [rScale]
  );

  const gridPaths = useMemo(
    () =>
      GRID_LEVELS.map((level) => ({
        level,
        d:
          radialLineGenerator(
            axisMeta.map((a) => ({ angle: a.angle, value: level }))
          ) ?? '',
        labelY: CENTER - rScale(level),
      })),
    [axisMeta, radialLineGenerator, rScale]
  );

  const targetAreaPath = useMemo(
    () =>
      radialLineGenerator(
        axisMeta.map((a) => ({
          angle: a.angle,
          value: Math.max(0, Math.min(5, a.dim.score)),
        }))
      ) ?? '',
    [axisMeta, radialLineGenerator]
  );

  const baselineAreaPath = useMemo(
    () =>
      radialLineGenerator(
        axisMeta.map((a) => ({
          angle: a.angle,
          value: 0.4,
        }))
      ) ?? '',
    [axisMeta, radialLineGenerator]
  );

  useEffect(() => {
    const pathEl = areaPathRef.current;
    if (!pathEl) return;

    const sel = d3.select(pathEl);
    sel.interrupt();

    if (powerSavingMode) {
      sel.attr('d', targetAreaPath);
      return;
    }

    sel
      .attr('d', baselineAreaPath)
      .transition()
      .duration(460)
      .ease(d3.easeCubicOut)
      .attr('d', targetAreaPath);
  }, [targetAreaPath, baselineAreaPath, powerSavingMode]);

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg
        viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        className="w-full max-w-[216px] h-auto select-none overflow-visible"
        role="img"
        aria-label={`四维评分雷达图：${dimensions
          .map((d) => `${d.label} ${d.score.toFixed(1)} 分`)
          .join('，')}`}
      >
        <defs>
          <radialGradient id="pdp-radar-fill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="var(--pri)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--pri-d)" stopOpacity="0.16" />
          </radialGradient>
        </defs>

        {/* 同心基准多边形网格（2 / 3 / 4 / 5 分） */}
        <g transform={`translate(${CENTER}, ${CENTER})`}>
          {gridPaths.map((grid) => (
            <path
              key={grid.level}
              d={grid.d}
              fill={grid.level === 5 ? 'var(--card)' : 'none'}
              fillOpacity={grid.level === 5 ? 0.55 : 0}
              stroke="var(--line)"
              strokeWidth={grid.level === 5 ? 1.15 : 0.85}
              strokeDasharray={grid.level === 5 ? undefined : '2.5 2.5'}
            />
          ))}
        </g>

        {/* 轴线辐条 */}
        {axisMeta.map((axis) => {
          const isActive = activeKey === axis.dim.key;
          return (
            <line
              key={`spoke-${axis.dim.key}`}
              x1={CENTER}
              y1={CENTER}
              x2={axis.axisEndX}
              y2={axis.axisEndY}
              stroke={isActive ? 'var(--pri)' : 'var(--line)'}
              strokeWidth={isActive ? 1.4 : 0.9}
              strokeOpacity={isActive ? 0.95 : 0.75}
            />
          );
        })}

        {/* 刻度数字（右侧斜上方微弱标注） */}
        {GRID_LEVELS.filter((lvl) => lvl >= 3).map((lvl) => (
          <text
            key={`tick-${lvl}`}
            x={CENTER + 4}
            y={CENTER - rScale(lvl) + 3}
            fontSize="8"
            fontWeight="600"
            fill="var(--tx3)"
            className="tabular-nums pointer-events-none"
          >
            {lvl}
          </text>
        ))}

        {/* D3 驱动的综合分布面积多边形 */}
        <g transform={`translate(${CENTER}, ${CENTER})`}>
          <path
            ref={areaPathRef}
            d={targetAreaPath}
            fill="url(#pdp-radar-fill)"
            stroke="var(--pri-d)"
            strokeWidth={2}
            strokeLinejoin="round"
            className="dark:stroke-[var(--pri)]"
          />
        </g>

        {/* 交互顶点与维度标签 */}
        {axisMeta.map((axis) => {
          const isActive = activeKey === axis.dim.key;
          return (
            <g
              key={`vertex-${axis.dim.key}`}
              className="cursor-pointer"
              onMouseEnter={() => onSelectKey?.(axis.dim.key)}
              onMouseLeave={() => onSelectKey?.(null)}
              onClick={() =>
                onSelectKey?.(isActive ? null : axis.dim.key)
              }
            >
              {/* 扩大触控热区 */}
              <circle
                cx={axis.pointX}
                cy={axis.pointY}
                r={14}
                fill="transparent"
              />
              <circle
                cx={axis.pointX}
                cy={axis.pointY}
                r={isActive ? 5.2 : 3.8}
                fill={isActive ? 'var(--acc)' : 'var(--pri-d)'}
                stroke="var(--card)"
                strokeWidth={1.6}
                className={!isActive ? 'dark:fill-[var(--pri)]' : undefined}
              />

              <text
                x={axis.labelX}
                y={axis.labelY - 5}
                textAnchor={axis.textAnchor}
                fontSize="11"
                fontWeight={isActive ? '800' : '700'}
                fill={isActive ? 'var(--pri-d)' : 'var(--tx)'}
                className={isActive ? 'dark:fill-[var(--pri)]' : undefined}
              >
                {axis.dim.label}
              </text>
              <text
                x={axis.labelX}
                y={axis.labelY + 8}
                textAnchor={axis.textAnchor}
                fontSize="10.5"
                fontWeight="800"
                fill={isActive ? 'var(--acc)' : 'var(--pri-d)'}
                className={`tabular-nums ${
                  !isActive ? 'dark:fill-[var(--pri)]' : ''
                }`}
              >
                {axis.dim.score.toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
