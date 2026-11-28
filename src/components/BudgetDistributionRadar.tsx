import React, { useMemo } from 'react';
import { Lightbulb, Radar as RadarIcon } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { PACKAGES } from '../data/resortData';
import { BookingOrder } from '../types/resort';

interface BudgetDistributionRadarProps {
  bookings: BookingOrder[];
}

type BudgetDimensionKey = '食' | '宿' | '行' | '娱';

interface BudgetRadarDatum {
  dimension: BudgetDimensionKey;
  fullLabel: string;
  userPct: number;
  benchmarkPct: number;
  estimatedAmount: number;
}

const BENCHMARK_DISTRIBUTION: Record<BudgetDimensionKey, number> = {
  宿: 38,
  食: 24,
  行: 16,
  娱: 22,
};

const DIMENSION_DESCRIPTIONS: Record<BudgetDimensionKey, string> = {
  宿: '美宿/营地',
  食: '在地餐饮',
  行: '接驳交通',
  娱: '玩乐/管家',
};

const DIMENSION_BASE_WEIGHT: Record<'住' | '食' | '行' | '玩' | '管家', { dim: BudgetDimensionKey; weight: number }> = {
  住: { dim: '宿', weight: 3.1 },
  食: { dim: '食', weight: 1.85 },
  行: { dim: '行', weight: 1.45 },
  玩: { dim: '娱', weight: 1.75 },
  管家: { dim: '娱', weight: 1.15 },
};

export const BudgetDistributionRadar: React.FC<BudgetDistributionRadarProps> = ({
  bookings,
}) => {
  const nonCancelled = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const analysis = useMemo(() => {
    const totals: Record<BudgetDimensionKey, number> = {
      食: 0,
      宿: 0,
      行: 0,
      娱: 0,
    };

    let grandTotal = 0;

    nonCancelled.forEach((order) => {
      const pkg = PACKAGES.find((p) => p.id === order.packageId);
      const rawWeights: Record<BudgetDimensionKey, number> = {
        食: 0.4,
        宿: 0.8,
        行: 0.3,
        娱: 0.4,
      };

      if (pkg && pkg.services.length > 0) {
        pkg.services.forEach((svc) => {
          const mapRule = DIMENSION_BASE_WEIGHT[svc.category];
          if (mapRule) {
            rawWeights[mapRule.dim] += mapRule.weight;
          }
        });
      } else {
        rawWeights.宿 += 3.0;
        rawWeights.食 += 1.9;
        rawWeights.行 += 1.2;
        rawWeights.娱 += 1.6;
      }

      const sumWeight =
        rawWeights.食 + rawWeights.宿 + rawWeights.行 + rawWeights.娱;
      (Object.keys(rawWeights) as BudgetDimensionKey[]).forEach((dim) => {
        totals[dim] += order.totalPrice * (rawWeights[dim] / sumWeight);
      });
      grandTotal += order.totalPrice;
    });

    const dims: BudgetDimensionKey[] = ['食', '宿', '行', '娱'];
    const data: BudgetRadarDatum[] = dims.map((dim) => {
      const userPct =
        grandTotal > 0
          ? Math.round((totals[dim] / grandTotal) * 100)
          : BENCHMARK_DISTRIBUTION[dim];
      return {
        dimension: dim,
        fullLabel: DIMENSION_DESCRIPTIONS[dim],
        userPct,
        benchmarkPct: BENCHMARK_DISTRIBUTION[dim],
        estimatedAmount: Math.round(totals[dim]),
      };
    });

    // 确保展示比例合为 100%
    if (grandTotal > 0) {
      const sumPct = data.reduce((s, d) => s + d.userPct, 0);
      if (sumPct !== 100 && data.length > 0) {
        const maxIdx = data.reduce(
          (best, cur, idx, arr) =>
            cur.userPct > arr[best].userPct ? idx : best,
          0
        );
        data[maxIdx].userPct += 100 - sumPct;
      }
    }

    const sortedByUser = data.slice().sort((a, b) => b.userPct - a.userPct);
    const topDim = sortedByUser[0];

    let savingTitle = '保持均衡的「一价全包」度假配比';
    let savingAdvice =
      '当前四维支出结构健康，下一次度假可提前 14 天锁定早鸟连住权益，预计可再省约 10%–14%。';
    let estimatedSavePct = 12;

    if (grandTotal > 0 && topDim) {
      if (topDim.dimension === '宿') {
        const saveAmt = Math.round(topDim.estimatedAmount * 0.16);
        savingTitle = '错峰宿集连住 · 压降住宿核心成本';
        savingAdvice = `历史住宿开支占比达 ${topDim.userPct}%（约 ¥${topDim.estimatedAmount.toLocaleString()}）。建议下次优先选择周日至周四错峰入住或「2晚连住含早」套餐，单次预计可省 ¥${saveAmt.toLocaleString()}（约 16%）。`;
        estimatedSavePct = 16;
      } else if (topDim.dimension === '食') {
        const saveAmt = Math.round(topDim.estimatedAmount * 0.18);
        savingTitle = '选择含双人正餐全包档位';
        savingAdvice = `餐饮类目占比 ${topDim.userPct}%（偏高于平台均值 ${BENCHMARK_DISTRIBUTION.食}%）。下一次预订建议勾选「一价含双正餐/下午茶」套餐组合，可避免散点溢价约 ¥${saveAmt.toLocaleString()}。`;
        estimatedSavePct = 18;
      } else if (topDim.dimension === '行') {
        const saveAmt = Math.round(topDim.estimatedAmount * 0.22);
        savingTitle = '打包直达接驳车与联程船票';
        savingAdvice = `交通接驳占总支出 ${topDim.userPct}%。建议优先挑选自带「高铁站接驳 / 码头船票直通」的云栖套餐，减少分段打车与临购费用约 ¥${saveAmt.toLocaleString()}。`;
        estimatedSavePct = 22;
      } else {
        const saveAmt = Math.round(topDim.estimatedAmount * 0.15);
        savingTitle = '合并体验项目为多日联票权益';
        savingAdvice = `玩乐体验占比达 ${topDim.userPct}%。下次度假建议在下单时一次性加购「双项目联票/管家打包体验」，比现场逐项下单可省约 ¥${saveAmt.toLocaleString()}。`;
        estimatedSavePct = 15;
      }
    }

    return {
      data,
      grandTotal,
      topDim,
      savingTitle,
      savingAdvice,
      estimatedSavePct,
    };
  }, [nonCancelled]);

  return (
    <section
      aria-label="预算分布雷达图"
      className="bg-white dark:bg-[#131d1b] border border-[var(--line)] rounded-3xl p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <RadarIcon className="w-4 h-4 text-[var(--pri)] shrink-0" />
            <h2 className="text-[15px] font-extrabold text-[var(--tx)]">
              预算分布雷达图
            </h2>
          </div>
          <p className="text-[11px] text-[var(--tx3)] mt-0.5">
            实时对比「食 · 宿 · 行 · 娱」消费比例与平台均衡基准
          </p>
        </div>
        <span className="text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums shrink-0">
          {analysis.grandTotal > 0 ? '基于历史实付' : '标准模型'}
        </span>
      </div>

      {/* Recharts 四维雷达图 */}
      <div className="w-full h-[228px]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={analysis.data}>
            <PolarGrid stroke="var(--line)" />
            <PolarAngleAxis
              dataKey="dimension"
              tick={{ fill: 'var(--tx)', fontSize: 12, fontWeight: 700 }}
            />
            <PolarRadiusAxis
              angle={45}
              domain={[0, 60]}
              tick={false}
              axisLine={false}
            />
            <Radar
              name="我的开支比例"
              dataKey="userPct"
              stroke="var(--pri)"
              strokeWidth={2.2}
              fill="var(--pri)"
              fillOpacity={0.28}
            />
            <Radar
              name="平台均衡参考"
              dataKey="benchmarkPct"
              stroke="#94a3b8"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              fill="#94a3b8"
              fillOpacity={0.08}
            />
            <Tooltip
              formatter={(value, name) => [
                `${Number(value ?? 0)}%`,
                String(name ?? ''),
              ]}
              contentStyle={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--line)',
                borderRadius: '12px',
                fontSize: '11px',
                color: 'var(--tx)',
              }}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* 图例与四维占比数值 */}
      <div className="grid grid-cols-4 gap-2">
        {analysis.data.map((item) => (
          <div
            key={item.dimension}
            className="rounded-2xl bg-[var(--bg)] p-2 text-center space-y-0.5"
          >
            <div className="text-[11px] font-extrabold text-[var(--tx)]">
              {item.dimension}
              <span className="text-[9.5px] font-medium text-[var(--tx3)] ml-0.5">
                {item.fullLabel.slice(0, 2)}
              </span>
            </div>
            <div className="text-sm font-extrabold text-[var(--pri-d)] tabular-nums">
              {item.userPct}%
            </div>
            <div className="text-[9.5px] text-[var(--tx3)] tabular-nums">
              {analysis.grandTotal > 0
                ? `¥${item.estimatedAmount.toLocaleString()}`
                : `均值 ${item.benchmarkPct}%`}
            </div>
          </div>
        ))}
      </div>

      {/* 个性化省钱建议方案 */}
      <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--line)] p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)]">
            <Lightbulb className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
            <span>下一次度假省钱方案 · {analysis.savingTitle}</span>
          </div>
          <span className="text-[10.5px] font-extrabold text-[var(--acc)] tabular-nums shrink-0">
            约省 {analysis.estimatedSavePct}%
          </span>
        </div>
        <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
          {analysis.savingAdvice}
        </p>
      </div>
    </section>
  );
};
