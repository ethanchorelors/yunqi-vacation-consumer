import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import {
  ReviewSentiment,
  SentimentDistributionItem,
} from '../data/packageReviewsData';

interface ReviewSentimentDonutChartProps {
  items: SentimentDistributionItem[];
  selectedSentiment: ReviewSentiment | null;
  onSelectSentiment: (sentiment: ReviewSentiment | null) => void;
  powerSavingMode?: boolean;
}

const SIZE = 152;
const CENTER = SIZE / 2;
const INNER_RADIUS = 40;
const OUTER_RADIUS = 62;
const ACTIVE_OUTER_RADIUS = 67;

export const ReviewSentimentDonutChart: React.FC<
  ReviewSentimentDonutChartProps
> = ({
  items,
  selectedSentiment,
  onSelectSentiment,
  powerSavingMode = false,
}) => {
  const [hoveredSentiment, setHoveredSentiment] =
    useState<ReviewSentiment | null>(null);

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.count, 0),
    [items]
  );

  const nonZeroItems = useMemo(
    () => items.filter((item) => item.count > 0),
    [items]
  );

  const pieData = useMemo(() => {
    const pieGen = d3
      .pie<SentimentDistributionItem>()
      .sort(null)
      .padAngle(nonZeroItems.length > 1 ? 0.04 : 0)
      .value((d) => d.count);
    return pieGen(nonZeroItems);
  }, [nonZeroItems]);

  const baseArcGen = useMemo(
    () =>
      d3
        .arc<d3.PieArcDatum<SentimentDistributionItem>>()
        .innerRadius(INNER_RADIUS)
        .outerRadius(OUTER_RADIUS)
        .cornerRadius(4),
    []
  );

  const activeArcGen = useMemo(
    () =>
      d3
        .arc<d3.PieArcDatum<SentimentDistributionItem>>()
        .innerRadius(INNER_RADIUS - 1)
        .outerRadius(ACTIVE_OUTER_RADIUS)
        .cornerRadius(5),
    []
  );

  const focusSentiment = hoveredSentiment ?? selectedSentiment;
  const focusItem = useMemo(() => {
    if (focusSentiment) {
      return items.find((i) => i.sentiment === focusSentiment) ?? items[0];
    }
    return items.find((i) => i.sentiment === 'positive') ?? items[0];
  }, [focusSentiment, items]);

  return (
    <div className="relative flex items-center justify-center">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-[144px] h-[144px] select-none overflow-visible"
        role="img"
        aria-label={`评价情绪分布环形图：${items
          .map((i) => `${i.label} ${i.percentage}%（${i.count}条）`)
          .join('，')}`}
      >
        {/* 底层轨道环 */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={(INNER_RADIUS + OUTER_RADIUS) / 2}
          fill="none"
          stroke="var(--line2)"
          strokeWidth={OUTER_RADIUS - INNER_RADIUS}
          opacity={0.45}
        />

        <g transform={`translate(${CENTER}, ${CENTER})`}>
          {pieData.map((arcDatum) => {
            const sentiment = arcDatum.data.sentiment;
            const isSelected = selectedSentiment === sentiment;
            const isHovered = hoveredSentiment === sentiment;
            const isActive = isSelected || isHovered;
            const isDimmed =
              selectedSentiment !== null &&
              selectedSentiment !== sentiment &&
              !isHovered;

            const pathD = isActive
              ? activeArcGen(arcDatum)
              : baseArcGen(arcDatum);

            return (
              <path
                key={sentiment}
                d={pathD ?? ''}
                fill={arcDatum.data.color}
                fillOpacity={isDimmed ? 0.34 : isActive ? 1 : 0.9}
                stroke={isSelected ? 'var(--card)' : 'none'}
                strokeWidth={isSelected ? 2 : 0}
                className={`cursor-pointer ${
                  powerSavingMode
                    ? ''
                    : 'transition-[fill-opacity,transform] duration-200'
                }`}
                role="button"
                tabIndex={0}
                aria-label={`${arcDatum.data.label} ${arcDatum.data.percentage}%（${arcDatum.data.count}条），点击筛选`}
                aria-pressed={isSelected}
                onMouseEnter={() => setHoveredSentiment(sentiment)}
                onMouseLeave={() => setHoveredSentiment(null)}
                onClick={() =>
                  onSelectSentiment(isSelected ? null : sentiment)
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSentiment(isSelected ? null : sentiment);
                  }
                }}
              />
            );
          })}
        </g>

        {/* 环形中心核心指标 */}
        <g className="pointer-events-none" textAnchor="middle">
          <text
            x={CENTER}
            y={CENTER - 4}
            fontSize="19"
            fontWeight="800"
            fill="var(--tx)"
            className="tabular-nums"
          >
            {focusItem ? `${focusItem.percentage}%` : `${totalCount}`}
          </text>
          <text
            x={CENTER}
            y={CENTER + 12}
            fontSize="10"
            fontWeight="700"
            fill={focusItem ? focusItem.color : 'var(--tx2)'}
          >
            {focusItem ? focusItem.label : '总评价'}
          </text>
          <text
            x={CENTER}
            y={CENTER + 24}
            fontSize="8.5"
            fontWeight="600"
            fill="var(--tx3)"
            className="tabular-nums"
          >
            {focusItem ? `${focusItem.count} 条样本` : `${totalCount} 条`}
          </text>
        </g>
      </svg>
    </div>
  );
};
