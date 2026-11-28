import React, { useMemo, useState } from 'react';
import { curveLinearClosed, lineRadial, scaleLinear } from 'd3';

export interface RadarDimensionPoint {
  key: 'service' | 'environment' | 'facilities' | 'value';
  label: string;
  value: number; // 0 - 5
  benchmark: number;
  note: string;
}

interface ResortRatingRadarChartProps {
  dimensions: RadarDimensionPoint[];
}

const LEVELS = [1, 2, 3, 4, 5];

export const ResortRatingRadarChart: React.FC<ResortRatingRadarChartProps> = ({
  dimensions,
}) => {
  const [activeKey, setActiveKey] = useState<RadarDimensionPoint['key']>(
    dimensions[0]?.key ?? 'service'
  );

  const size = 224;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 68;
  const angleStep = (Math.PI * 2) / Math.max(1, dimensions.length);

  const geometry = useMemo(() => {
    const rScale = scaleLinear<number>().domain([0, 5]).range([0, maxRadius]);

    const polygonGen = lineRadial<RadarDimensionPoint>()
      .angle((_, i) => i * angleStep)
      .radius((d) => rScale(d.value))
      .curve(curveLinearClosed);

    const benchmarkGen = lineRadial<RadarDimensionPoint>()
      .angle((_, i) => i * angleStep)
      .radius((d) => rScale(d.benchmark))
      .curve(curveLinearClosed);

    // 同心正多边形网格路径
    const gridPolygons = LEVELS.map((lvl) => {
      const r = rScale(lvl);
      const pts = dimensions.map((_, i) => {
        const a = i * angleStep - Math.PI / 2;
        return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
      });
      return { level: lvl, points: pts.join(' ') };
    });

    // 轴线与顶点坐标
    const axes = dimensions.map((dim, i) => {
      const a = i * angleStep - Math.PI / 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const valR = rScale(dim.value);

      return {
        ...dim,
        axisX: cx + cos * maxRadius,
        axisY: cy + sin * maxRadius,
        labelX: cx + cos * (maxRadius + 20),
        labelY: cy + sin * (maxRadius + 18),
        nodeX: cx + cos * valR,
        nodeY: cy + sin * valR,
        textAnchor:
          Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end',
      };
    });

    return {
      gridPolygons,
      axes,
      dataPath: polygonGen(dimensions) ?? '',
      benchmarkPath: benchmarkGen(dimensions) ?? '',
    };
  }, [dimensions, angleStep, cx, cy]);

  const activeDim =
    dimensions.find((d) => d.key === activeKey) ?? dimensions[0];

  const avgScore = useMemo(() => {
    if (dimensions.length === 0) return 0;
    const sum = dimensions.reduce((acc, d) => acc + d.value, 0);
    return Number((sum / dimensions.length).toFixed(2));
  }, [dimensions]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-[var(--tx)]">
            历史度假体验四维评分雷达
          </div>
          <div className="text-[10.5px] text-[var(--tx3)] mt-0.5">
            基于历史订单与评价聚合 · 点击顶点查看详情
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-base font-extrabold text-[var(--pri-d)] tabular-nums leading-none">
            {avgScore.toFixed(1)}
          </div>
          <div className="text-[10px] text-[var(--tx3)] mt-0.5">综合均分</div>
        </div>
      </div>

      {/* D3 雷达图 SVG */}
      <div className="flex justify-center py-1">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible select-none"
          role="img"
          aria-label="服务、环境、设施、性价比四维平均评分雷达图"
        >
          {/* 同心多边形刻度网 */}
          {geometry.gridPolygons.map((grid) => (
            <polygon
              key={grid.level}
              points={grid.points}
              fill={grid.level % 2 === 0 ? 'var(--bg)' : 'none'}
              fillOpacity={0.55}
              stroke="var(--line)"
              strokeWidth={grid.level === 5 ? 1.25 : 0.9}
              strokeDasharray={grid.level === 5 ? undefined : '2 2'}
            />
          ))}

          {/* 刻度数值标注（沿顶部垂直轴） */}
          {[3, 4, 5].map((tick) => {
            const y = cy - (maxRadius * tick) / 5;
            return (
              <text
                key={tick}
                x={cx + 3}
                y={y + 3}
                fontSize="8.5"
                fontWeight="700"
                fill="var(--tx3)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tick}
              </text>
            );
          })}

          {/* 放射轴线 */}
          {geometry.axes.map((ax) => (
            <line
              key={ax.key}
              x1={cx}
              y1={cy}
              x2={ax.axisX}
              y2={ax.axisY}
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}

          {/* 平台参考均值虚线轮廓 */}
          {geometry.benchmarkPath && (
            <g transform={`translate(${cx}, ${cy})`}>
              <path
                d={geometry.benchmarkPath}
                fill="none"
                stroke="var(--tx3)"
                strokeOpacity={0.45}
                strokeWidth={1.25}
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* 用户历史订单平均评分多边形 */}
          {geometry.dataPath && (
            <g transform={`translate(${cx}, ${cy})`}>
              <path
                d={geometry.dataPath}
                fill="var(--pri)"
                fillOpacity={0.22}
                stroke="var(--pri-d)"
                strokeWidth={2.2}
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* 维度顶点与可交互标签 */}
          {geometry.axes.map((ax) => {
            const isSelected = ax.key === activeDim?.key;
            return (
              <g
                key={ax.key}
                onClick={() => setActiveKey(ax.key)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${ax.label}平均评分 ${ax.value.toFixed(1)} 分`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveKey(ax.key);
                  }
                }}
              >
                {isSelected && (
                  <circle
                    cx={ax.nodeX}
                    cy={ax.nodeY}
                    r={8}
                    fill="var(--pri-l)"
                    stroke="var(--pri)"
                    strokeOpacity={0.45}
                    strokeWidth={1.2}
                  />
                )}
                <circle
                  cx={ax.nodeX}
                  cy={ax.nodeY}
                  r={isSelected ? 4.5 : 3.5}
                  fill={isSelected ? 'var(--pri-d)' : '#FFFFFF'}
                  stroke="var(--pri-d)"
                  strokeWidth={2}
                />

                <text
                  x={ax.labelX}
                  y={ax.labelY}
                  textAnchor={ax.textAnchor as 'start' | 'middle' | 'end'}
                  dominantBaseline="central"
                  fontSize="11"
                  fontWeight={isSelected ? '800' : '700'}
                  fill={isSelected ? 'var(--pri-d)' : 'var(--tx2)'}
                >
                  {ax.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 图例 + 当前选中维度洞察 */}
      <div className="flex items-center justify-center gap-4 text-[10px] text-[var(--tx3)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--pri)]/30 border border-[var(--pri-d)] inline-block" />
          <span>我的历史均分</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 border-t border-dashed border-[var(--tx3)] inline-block" />
          <span>平台参考均值</span>
        </span>
      </div>

      {/* 四维度数值速览 */}
      <div className="grid grid-cols-4 gap-1.5">
        {dimensions.map((dim) => {
          const selected = dim.key === activeDim?.key;
          return (
            <button
              key={dim.key}
              type="button"
              onClick={() => setActiveKey(dim.key)}
              className={`rounded-xl py-2 px-1.5 text-center border transition-colors cursor-pointer ${
                selected
                  ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45 text-[var(--pri-d)]'
                  : 'bg-[var(--bg)] border-transparent text-[var(--tx2)]'
              }`}
            >
              <div className="text-[10.5px] font-bold">{dim.label}</div>
              <div className="text-xs font-extrabold tabular-nums mt-0.5">
                {dim.value.toFixed(1)}
              </div>
            </button>
          );
        })}
      </div>

      {activeDim && (
        <div className="rounded-xl bg-[var(--bg)] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--tx2)] truncate">
            <strong className="text-[var(--tx)]">{activeDim.label}：</strong>
            {activeDim.note}
          </span>
          <span className="font-extrabold text-[var(--pri-d)] tabular-nums shrink-0">
            {activeDim.value >= activeDim.benchmark
              ? `高于均值 +${(activeDim.value - activeDim.benchmark).toFixed(1)}`
              : `均值 ${activeDim.benchmark.toFixed(1)}`}
          </span>
        </div>
      )}
    </div>
  );
};
